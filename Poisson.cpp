#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>

#include <GL/freeglut.h>
#include <jpeglib.h>

#include "geometrie.h"

// Dimensions du corps
const double LONGUEUR = 3.0;
const double RAYON_QUEUE = 0.05;
const double RAYON_VENTRE = 0.7;
const int SEGMENTS = 30;
const int ANNEAUX = 18;  // le corps s'arrête à 60 % de la longueur, la tête prend la suite

// Caméra et souris
bool presse = false;
int anglex = 0, angley = 0, xold, yold;
int zoom = 4;

// Animation
const int PERIODE_MS = 16;  // environ 60 images par seconde
float angleQueue = 0.0f;
float vitesseQueue = 1.5f;
bool mouvementActif = false;
float positionPoissonX = 0.0f;
float vitessePoisson = 0.05f;

// Textures
GLuint textureEcailles, textureCailloux;

// --- Primitives ---

void dessinerMaillage(const Maillage &m) {
    for (int l = 0; l < m.lignes - 1; ++l) {
        glBegin(GL_QUAD_STRIP);
        for (int c = 0; c < m.colonnes; ++c) {
            for (int k = 1; k >= 0; --k) {
                const Sommet &s = m.at(l + k, c);
                glNormal3d(s.normale.x, s.normale.y, s.normale.z);
                glTexCoord2d(s.u, s.v);
                glVertex3d(s.position.x, s.position.y, s.position.z);
            }
        }
        glEnd();
    }
}

void dessinerSphere(double rayon) {
    static const Maillage unite = ellipsoide(1.0, 1.0, 1.0, 10);
    glPushMatrix();
    glScaled(rayon, rayon, rayon);
    dessinerMaillage(unite);
    glPopMatrix();
}

// --- Modélisation du poisson (axe y : queue en bas, tête en haut) ---

void dessinerCorps() {
    static const Maillage m = corps(LONGUEUR, RAYON_QUEUE, RAYON_VENTRE, SEGMENTS, ANNEAUX, 36);
    glColor3f(0.6f, 0.2f, 0.8f);  // Violet profond
    dessinerMaillage(m);
}

void dessinerEcailles() {
    const double rayonEcaille = 0.05;
    const int parAnneau = 30;

    glEnable(GL_TEXTURE_2D);
    glBindTexture(GL_TEXTURE_2D, textureEcailles);
    glColor3f(1.0f, 1.0f, 1.0f);
    for (int j = 0; j <= ANNEAUX; ++j) {
        double t = (double)j / SEGMENTS;
        double rayon = rayonCorps(RAYON_QUEUE, RAYON_VENTRE, t);
        for (int i = 0; i < parAnneau; i++) {
            double theta = 2.0 * M_PI * i / parAnneau;
            glPushMatrix();
            glTranslated(rayon * cos(theta), t * LONGUEUR - LONGUEUR / 2, rayon * sin(theta));
            dessinerSphere(rayonEcaille * (1.0 - t * 0.5));
            glPopMatrix();
        }
    }
    glDisable(GL_TEXTURE_2D);
}

void dessinerTete() {
    static const Maillage m = ellipsoide(0.67, 0.84, 0.72, 24, true);
    glColor3f(0.2f, 0.8f, 0.9f);  // Bleu turquoise
    dessinerMaillage(m);
}

void dessinerYeux() {
    const double tailleOeil = 0.15;
    for (int cote = -1; cote <= 1; cote += 2) {
        glPushMatrix();
        glTranslated(0.30, 0.5, cote * 0.35);
        glColor3f(0.0f, 0.0f, 0.0f);
        dessinerSphere(tailleOeil);
        glTranslated(0.0, 0.05, cote * tailleOeil * 0.5);
        glColor3f(1.0f, 1.0f, 1.0f);
        dessinerSphere(tailleOeil * 0.5);
        glPopMatrix();
    }
}

void dessinerBouche(double rayon, double epaisseur) {
    static const Maillage levre = cylindre(0.05, 0.05, epaisseur, 20);
    const int nbSegments = 40;

    glPushMatrix();
    glTranslated(0.0, 0.85, 0.0);

    // Fond de la bouche
    glColor3f(0.8f, 0.5f, 0.5f);
    glNormal3f(0.0f, 1.0f, 0.0f);
    glBegin(GL_POLYGON);
    for (int i = nbSegments - 1; i >= 0; i--) {
        double a = 2.0 * M_PI * i / nbSegments;
        glVertex3d(rayon * cos(a), 0.0, rayon * sin(a));
    }
    glEnd();

    // Lèvres : de petits cylindres disposés en cercle
    glColor3f(0.9f, 0.3f, 0.3f);
    for (int i = 0; i < nbSegments; i++) {
        glPushMatrix();
        glRotated(i * 360.0 / nbSegments, 0.0, 1.0, 0.0);
        glTranslated(rayon, 0.0, 0.0);
        dessinerMaillage(levre);
        glPopMatrix();
    }
    glPopMatrix();
}

void dessinerNageoireCaudale() {
    glEnable(GL_TEXTURE_2D);
    glBindTexture(GL_TEXTURE_2D, textureEcailles);
    glColor3f(1.0f, 1.0f, 1.0f);
    glNormal3f(0.0f, 0.0f, 1.0f);
    glBegin(GL_TRIANGLES);
    glTexCoord2f(0.5f, 0.0f); glVertex3f(0.0f, 0.0f, 0.0f);  // jonction avec le corps
    glTexCoord2f(1.0f, 1.0f); glVertex3f(0.5f, 1.0f, 0.0f);
    glTexCoord2f(0.0f, 1.0f); glVertex3f(-0.5f, 1.0f, 0.0f);
    glEnd();
    glDisable(GL_TEXTURE_2D);
}

void dessinerNageoireDorsale(double largeur, double hauteur, int segments) {
    glEnable(GL_TEXTURE_2D);
    glBindTexture(GL_TEXTURE_2D, textureEcailles);
    glColor3f(1.0f, 1.0f, 1.0f);
    glNormal3f(0.0f, 0.0f, 1.0f);
    glBegin(GL_QUAD_STRIP);
    for (int i = 0; i <= segments; i++) {
        double u = (double)i / segments;
        double x = u * largeur - largeur / 2;
        glTexCoord2d(u, 1.0); glVertex3d(x, sin(u * M_PI) * hauteur, 0.0);
        glTexCoord2d(u, 0.0); glVertex3d(x, 0.0, 0.0);
    }
    glEnd();
    glDisable(GL_TEXTURE_2D);
}

// --- Décor ---

double aleatoire(double min, double max) {
    return min + (rand() / (double)RAND_MAX) * (max - min);
}

void dessinerCailloux(int nombre) {
    glEnable(GL_TEXTURE_2D);
    glBindTexture(GL_TEXTURE_2D, textureCailloux);
    glColor3f(1.0f, 1.0f, 1.0f);
    srand(42);  // même graine à chaque image : les cailloux ne bougent pas
    for (int i = 0; i < nombre; i++) {
        double rayon = aleatoire(0.2, 0.5);
        double x = aleatoire(-5.0, 5.0);
        double z = aleatoire(-2.0, 2.0);
        glPushMatrix();
        glTranslated(x, -3.0, z);
        dessinerSphere(rayon);
        glPopMatrix();
    }
    glDisable(GL_TEXTURE_2D);
}

// --- Textures ---

GLuint chargerTexture(const char *fichier) {
    FILE *f = fopen(fichier, "rb");
    if (!f) {
        fprintf(stderr, "Erreur : impossible d'ouvrir %s (lancer le programme depuis la racine du dépôt)\n", fichier);
        exit(1);
    }

    jpeg_decompress_struct cinfo;
    jpeg_error_mgr jerr;
    cinfo.err = jpeg_std_error(&jerr);
    jpeg_create_decompress(&cinfo);
    jpeg_stdio_src(&cinfo, f);
    jpeg_read_header(&cinfo, TRUE);
    cinfo.out_color_space = JCS_RGB;
    jpeg_start_decompress(&cinfo);

    int largeur = cinfo.output_width, hauteur = cinfo.output_height;
    std::vector<unsigned char> pixels((size_t)largeur * hauteur * 3);
    while (cinfo.output_scanline < cinfo.output_height) {
        JSAMPROW ligne = &pixels[(size_t)cinfo.output_scanline * largeur * 3];
        jpeg_read_scanlines(&cinfo, &ligne, 1);
    }
    jpeg_finish_decompress(&cinfo);
    jpeg_destroy_decompress(&cinfo);
    fclose(f);

    GLuint id;
    glGenTextures(1, &id);
    glBindTexture(GL_TEXTURE_2D, id);
    glPixelStorei(GL_UNPACK_ALIGNMENT, 1);
    gluBuild2DMipmaps(GL_TEXTURE_2D, GL_RGB, largeur, hauteur, GL_RGB, GL_UNSIGNED_BYTE, pixels.data());
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    return id;
}

// --- Boucle d'affichage ---

void affichage() {
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();
    gluLookAt(0.0, 0.0, 10.0 - zoom, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0);
    glRotatef(angley, 1.0, 0.0, 0.0);
    glRotatef(anglex, 0.0, 1.0, 0.0);

    dessinerCailloux(20);

    glRotatef(90.0, 0.0, 0.0, 1.0);  // couche l'axe du poisson à l'horizontale
    glTranslatef(0.0, positionPoissonX, 0.0);
    dessinerCorps();
    dessinerEcailles();

    glTranslatef(0.0, 0.2, 0.0);
    dessinerTete();
    dessinerYeux();
    dessinerBouche(0.05, 0.05);

    glPushMatrix();
    glTranslatef(0.0, -1.6, 0.0);
    glRotatef(180.0 + angleQueue, 0.0, 0.0, 1.0);
    dessinerNageoireCaudale();
    glPopMatrix();

    glPushMatrix();
    glTranslatef(0.4, -0.6, 0.0);
    glRotatef(-110.0, 0.0, 0.0, 1.0);
    dessinerNageoireDorsale(1.3, 0.5, 16);
    glPopMatrix();

    glutSwapBuffers();
}

void animer(int) {
    float secondes = glutGet(GLUT_ELAPSED_TIME) * 0.001f;

    // La queue oscille entre -30° et 30°
    angleQueue = 30.0f * sin(secondes * vitesseQueue);

    if (mouvementActif) {
        positionPoissonX += vitessePoisson;
        if (positionPoissonX > 5.0f || positionPoissonX < -5.0f) vitessePoisson = -vitessePoisson;
    }

    // La lumière d'ambiance parcourt le cercle des teintes en 20 secondes
    GLfloat couleur[4] = {0, 0, 0, 1};
    HSVtoRGB(fmod(secondes / 20.0f, 1.0f), 0.6f, 0.5f, &couleur[0], &couleur[1], &couleur[2]);
    glLightfv(GL_LIGHT1, GL_DIFFUSE, couleur);

    glutPostRedisplay();
    glutTimerFunc(PERIODE_MS, animer, 0);
}

void redim(int l, int h) {
    if (h == 0) h = 1;
    glViewport(0, 0, l, h);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluPerspective(45.0, (float)l / (float)h, 0.1, 100.0);
    glMatrixMode(GL_MODELVIEW);
}

// --- Clavier et souris ---

void clavier(unsigned char touche, int, int) {
    switch (touche) {
    case 'p': glPolygonMode(GL_FRONT_AND_BACK, GL_FILL); break;
    case 'f': glPolygonMode(GL_FRONT_AND_BACK, GL_LINE); break;
    case 's': glPolygonMode(GL_FRONT_AND_BACK, GL_POINT); break;
    case 'z': if (zoom < 8) zoom++; break;  // au-delà, la caméra entrerait dans le poisson
    case 'Z': if (zoom > -20) zoom--; break;
    case 'm': mouvementActif = !mouvementActif; break;
    case 27: glutLeaveMainLoop(); return;  // Échap
    }
    glutPostRedisplay();
}

void tournercamera(int touche, int, int) {
    switch (touche) {
    case GLUT_KEY_UP: angley += 5; break;
    case GLUT_KEY_DOWN: angley -= 5; break;
    case GLUT_KEY_LEFT: anglex -= 5; break;
    case GLUT_KEY_RIGHT: anglex += 5; break;
    }
    glutPostRedisplay();
}

void souris(int bouton, int etat, int x, int y) {
    if (bouton != GLUT_LEFT_BUTTON) return;
    presse = etat == GLUT_DOWN;
    xold = x;
    yold = y;
}

void sourismouv(int x, int y) {
    if (presse) {
        anglex += x - xold;
        angley += y - yold;
        glutPostRedisplay();
    }
    xold = x;
    yold = y;
}

// --- Initialisation ---

void initialiserEclairage() {
    glEnable(GL_LIGHTING);
    glEnable(GL_NORMALIZE);  // glScale modifie la longueur des normales
    glLightModeli(GL_LIGHT_MODEL_TWO_SIDE, GL_TRUE);  // les nageoires se voient des deux côtés

    // Les couleurs viennent de glColor ; seuls les reflets sont fixés ici
    glEnable(GL_COLOR_MATERIAL);
    glColorMaterial(GL_FRONT_AND_BACK, GL_AMBIENT_AND_DIFFUSE);
    GLfloat reflets[] = {0.4f, 0.4f, 0.4f, 1.0f};
    glMaterialfv(GL_FRONT_AND_BACK, GL_SPECULAR, reflets);
    glMaterialf(GL_FRONT_AND_BACK, GL_SHININESS, 50.0f);

    // Lumière directionnelle (w = 0) : le soleil, au-dessus et du côté de la caméra
    GLfloat ambiante[] = {0.2f, 0.2f, 0.2f, 1.0f};
    GLfloat diffuse[] = {0.9f, 0.8f, 0.6f, 1.0f};
    GLfloat speculaire[] = {1.0f, 1.0f, 0.8f, 1.0f};
    GLfloat versSoleil[] = {0.0f, 1.0f, 1.0f, 0.0f};
    glEnable(GL_LIGHT0);
    glLightfv(GL_LIGHT0, GL_AMBIENT, ambiante);
    glLightfv(GL_LIGHT0, GL_DIFFUSE, diffuse);
    glLightfv(GL_LIGHT0, GL_SPECULAR, speculaire);
    glLightfv(GL_LIGHT0, GL_POSITION, versSoleil);

    // Lumière d'ambiance, dont animer() change la teinte
    GLfloat position[] = {0.0f, 5.0f, 0.0f, 1.0f};
    glEnable(GL_LIGHT1);
    glLightfv(GL_LIGHT1, GL_POSITION, position);
}

int main(int argc, char **argv) {
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_RGB | GLUT_DOUBLE | GLUT_DEPTH);
    glutInitWindowSize(600, 600);
    glutCreateWindow("Poisson");
    glutSetOption(GLUT_ACTION_ON_WINDOW_CLOSE, GLUT_ACTION_GLUTMAINLOOP_RETURNS);

    glClearColor(0.4f, 0.8f, 0.9f, 1.0f);  // Bleu tropical
    glShadeModel(GL_SMOOTH);
    glEnable(GL_DEPTH_TEST);
    initialiserEclairage();
    textureEcailles = chargerTexture("image.jpeg");
    textureCailloux = chargerTexture("resized_texture_256x256.jpeg");

    glutDisplayFunc(affichage);
    glutReshapeFunc(redim);
    glutKeyboardFunc(clavier);
    glutSpecialFunc(tournercamera);
    glutMouseFunc(souris);
    glutMotionFunc(sourismouv);
    glutTimerFunc(PERIODE_MS, animer, 0);

    glutMainLoop();
    return 0;
}
