#include <cstdio>
#include <cstdlib>
#include <GL/freeglut.h>
#include <jpeglib.h>
#include <jerror.h>
#include <math.h>
#include <SOIL/SOIL.h>

#ifdef __WIN32
#pragma comment (lib, "jpeg.lib")
#endif

// Classe Point pour stocker les coordonnées et les couleurs
class Point {
public:
    double x, y, z;  // Coordonnées
    float r = 0.5, g = 0.5, b = 0.5; // Couleurs
};

// Données de texture
int largeimg = 256; // Largeur de l'image
int hautimg = 256;  // Hauteur de l'image
unsigned char image[256 * 256 * 3];          // Image brute en une dimension
unsigned char texture[256][256][3];         // Texture 2D
unsigned char texture2[512][512][3];        // Texture 2D agrandie

// Paramètres pour le cylindre
int n = 56;
int faces[56][4];
// Variables globales
char presse;
int anglex = 0, angley = 0, anglez = 0, x, y, xold, yold;
int zoom = 4;
const int MP = 40, MN = 30;
Point pSphere[MP * MN];
int fSphere[MP * MN][4];
Point points[36 * 20];  // Ajusté pour éviter les débordements
//var pour l'animation
float angleQueue = 0.0f; // Angle actuel de la queue
float vitesseQueue = 1.5f; // Vitesse d'oscillation de la queue (ajustable)
GLuint textureEcailles;
// Variables globales pour le mouvement
bool mouvementActif = false;
float positionPoissonX = 0.0f;
float vitessePoisson = 0.05f;
// Déclarations des fonctions
void HSVtoRGB(float h, float s, float v, GLfloat *r, GLfloat *g, GLfloat *b);
void chargerTextureEcailles();
void affichage();
void clavier(unsigned char touche, int x, int y);
void tournercamera(int touche, int x, int y);
void souris(int bouton, int etat, int x, int y);
void sourismouv(int x, int y);
void redim(int l, int h);
void corpsPoisson(double longueur, double largeurdroite, double largeurCentre, double largeurArriere, double hauteur, int segments, double posX, double posZ);
void Masphere(double rX, double rY, double rZ, int div);
void dessinerTetePoisson();
void dessinerNageoireCaudale(double largeur, double hauteur);
void updateQueueAnimation();
void updateMouvementPoisson();
void idle();
void loadJpegImage(char *fichier);
void dessinerNageoireDorsaleCourbe(double largeur, double hauteur, int segments);
void dessinerEcaillesSurCorpsPoisson(double longueur, double largeurdroite, double largeurVentre, double hauteur, int segments, double ecailleRayon, int nombreEcaillesParSegment, double posX, double posZ);
void dessinerYeuxPoisson();
GLuint chargerTexture(char *fichier);
void dessinerCailloux(int nombreCailloux, double rayonMin, double rayonMax, double xMin, double xMax, double zMin, double zMax, char *fichierTexture);
void dessinerBouche(double rayonBouche, double epaisseurBouche);
void moncylindre(double rBase, double rTop, double h, int n, bool caps, float scaleX , float scaleZ );

//modélisation du poisson
void corpsPoisson(double longueur, double largeurdroite, double largeurVentre, double hauteur, int segments, double posX, double posZ) {
    int n = 36; // Divisions circulaires autour du corps
    int segmentsCorps = segments * 0.6; // Ajuster pour dessiner 60% du corps seulement (à ajuster selon le rendu souhaité)

    // Générer les points pour chaque segment du corps, de la tête à l'arrêt avant la queue
    for (int j = 0; j <= segmentsCorps; ++j) {
        double progress = (double)j / segments; // pourcentage de progression le long du corps
        double largeurActuelle = largeurdroite + (largeurVentre - largeurdroite) * sin(progress * M_PI);
        double hauteurActuelle = hauteur * (1 - fabs(2 * progress - 1)); // Hauteur maximale au centre, diminue vers la tête et la queue

        for (int i = 0; i < n; ++i) {
            double theta = 2.0 * M_PI * i / n;
            double x = largeurActuelle * cos(theta);
            double z = largeurActuelle * sin(theta);
            double y = j * (longueur / segments) - (longueur / 2); // position le long de la longueur, centré

            points[i + j * n].x = x + posX;
            points[i + j * n].y = y;
            points[i + j * n].z = z + posZ;
        }
    }

  GLfloat matDiffuse[] = {0.6f, 0.2f, 0.8f, 1.0f}; // Violet profond
GLfloat matSpecular[] = {1.0f, 0.6f, 1.0f, 1.0f}; // Reflets brillants
GLfloat matShininess[] = {50.0f};                // Brillance élevée
glMaterialfv(GL_FRONT, GL_DIFFUSE, matDiffuse);
glMaterialfv(GL_FRONT, GL_SPECULAR, matSpecular);
glMaterialfv(GL_FRONT, GL_SHININESS, matShininess);




    // Dessiner les segments du corps avec GL_QUAD_STRIP pour une transition lisse
    for (int j = 0; j < segmentsCorps; ++j) {
        glBegin(GL_QUAD_STRIP);
        for (int i = 0; i <= n; ++i) {
            int idx1 = i % n + j * n;
            int idx2 = i % n + (j + 1) * n;
            glVertex3f(points[idx1].x, points[idx1].y, points[idx1].z);
            glVertex3f(points[idx2].x, points[idx2].y, points[idx2].z);
        }
        glEnd();
    }
}


void dessinerTetePoisson() {
    glPushMatrix();
     GLfloat matDiffuseHead[] = {0.2f, 0.8f, 0.9f, 1.0f}; // Bleu turquoise
GLfloat matSpecularHead[] = {0.7f, 0.9f, 1.0f, 1.0f}; // Reflets clairs
GLfloat matShininessHead[] = {40.0f};                // Brillance modérée
glMaterialfv(GL_FRONT, GL_DIFFUSE, matDiffuseHead);
glMaterialfv(GL_FRONT, GL_SPECULAR, matSpecularHead);
glMaterialfv(GL_FRONT, GL_SHININESS, matShininessHead);





    glColor3f(1.0, 0.6, 0.2);  // Couleur différente pour la tête (facultatif avec le matériau)

    glScalef(0.8, 0.6, 0.8);  // Réduit un peu la taille pour qu'elle s'ajuste à l'avant du corps

    // Dessiner la tête en utilisant `Masphere` pour un rendu sphérique
    Masphere(0.84, 1.4, 0.9, 20);  // Utilise `Masphere` avec un rayon approprié

    glPopMatrix();
}

void dessinerYeuxPoisson() {
    // Taille et position des yeux
    double tailleOeil = 0.15;    // Taille de la sphère de l'œil
    double positionX = 0.30;     // Distance de chaque œil par rapport au centre de la tête
    double positionY = 0.5;     // Position en hauteur de l'œil
    double positionZ = 0.35;     // Position en profondeur pour s'aligner sur la surface de la tête

    // Couleur des yeux
    glColor3f(0.0, 0.0, 0.0);  // Noir pour les globes oculaires

    // Œil droit
    glPushMatrix();
    glTranslatef(positionX ,positionY ,-positionZ);
    Masphere(tailleOeil, tailleOeil, tailleOeil, 10); // Dessine l'œil droit
    glPopMatrix();

    // Œil gauche
    glPushMatrix();
    glTranslatef(positionX,positionY ,positionZ);
    Masphere(tailleOeil, tailleOeil, tailleOeil, 10); // Dessine l'œil gauche
    glPopMatrix();

    // Ajouter des pupilles pour plus de détails
    double taillePupille = tailleOeil * 0.5;  // Plus petite sphère pour la pupille
    double positionPupilleZ = positionZ + tailleOeil * 0.5;  // Place la pupille légèrement en avant de l'œil

    glColor3f(1.0, 1.0, 1.0);  // Blanc pour la pupille

    // Pupille de l'œil droit
    glPushMatrix();
    glTranslatef(positionX, positionY+0.05, positionPupilleZ);
    Masphere(taillePupille, taillePupille, taillePupille, 10); // Dessine la pupille de l'œil droit
    glPopMatrix();

    // Pupille de l'œil gauche
    glPushMatrix();
    glTranslatef(positionX, positionY+0.05, -positionPupilleZ);
    Masphere(taillePupille, taillePupille, taillePupille, 10); // Dessine la pupille de l'œil gauche
    glPopMatrix();
}
void dessinerBouche(double rayonBouche, double epaisseurBouche) {
    // Positionner la bouche à l'avant de la tête du poisson
    glPushMatrix();
    glTranslatef(0.0,0.85,0.0);  // Ajuster la position en fonction de l'avant de la tête
    glRotatef(90, 1.0, 0.0, 0.0); // Tourner la bouche pour qu'elle soit orientée vers l'avant

    // Anneau pour l'intérieur de la bouche
    int tranches = 20;
    int anneaux = 10;
    glColor3f(0.8, 0.5, 0.5);  // Couleur rosée pour l'intérieur de la bouche

    for (int i = 0; i < anneaux; i++) {
        double angle1 = (i * M_PI) / (2 * anneaux);
        double angle2 = ((i + 1) * M_PI) / (2 * anneaux);
        double cosAngle1 = cos(angle1), sinAngle1 = sin(angle1);
        double cosAngle2 = cos(angle2), sinAngle2 = sin(angle2);

        glBegin(GL_QUAD_STRIP);
        for (int j = 0; j <= tranches; j++) {
            double phi = (j * 2 * M_PI) / tranches;
            double cosPhi = cos(phi), sinPhi = sin(phi);

            // Bord interne de l'anneau (bouche)
            glVertex3f(
                (rayonBouche - epaisseurBouche) * cosPhi * sinAngle1,
                (rayonBouche - epaisseurBouche) * sinPhi * sinAngle1,
                epaisseurBouche * cosAngle1
            );

            // Bord externe de l'anneau (bouche)
            glVertex3f(
                rayonBouche * cosPhi * sinAngle1,
                rayonBouche * sinPhi * sinAngle1,
                epaisseurBouche * cosAngle1
            );
        }
        glEnd();
    }
    glPopMatrix();

    // Lèvres autour de la bouche
    int nbSegments = 100;  // Nombre de segments pour faire le tour de la bouche
    double angleStep = 360.0 / nbSegments;  // Angle entre chaque segment

    // Boucle pour créer chaque segment autour de la bouche
    for (int i = 0; i < nbSegments; i++) {
        glPushMatrix();
        glColor3f(0.9, 0.3, 0.3);  // Couleur rouge rosé pour les lèvres
        glTranslatef(0.0,0.85,0.0);  // Ajuster la position en fonction de l'avant de la tête
        glRotatef(180, 1.0, 0.0, 0.0); // Tourner la bouche pour qu'elle soit orientée vers l'avant
        glRotatef(i * angleStep, 0.0, 1.0, 0.0); // Rotation pour placer le segment autour de la bouche
        glTranslatef(rayonBouche, 0.0, 0.0);  // Décalage pour placer le cylindre en position circulaire

        // Utilisation d'un cylindre pour chaque segment de lèvre
        moncylindre(0.05, 0.05, epaisseurBouche, 20, false, 1.0, 1.0);

        glPopMatrix();
    }
}
void dessinerNageoireCaudale(double largeur, double hauteur) {
    glPushMatrix();

    // Paramétrage de la texture
    glEnable(GL_TEXTURE_2D);

    // Applique le clamping pour empêcher la texture de se répéter
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);

    // Ajuste la taille de la nageoire avec un facteur de mise à l'échelle
    glScalef(largeur, hauteur, 1.0);

    glBegin(GL_TRIANGLES);

    // Premier triangle représentant la nageoire caudale
    // Application de la texture sur chaque sommet avec des coordonnées proportionnelles
    glTexCoord2f(0.5, 0.0);   // Coordonnée de texture pour le sommet central (jonction avec le corps)
    glVertex3f(0.0, 0.0, 0.0);  // Point de jonction avec le corps

    glTexCoord2f(0.0, 1.0);   // Coordonnée de texture pour le second sommet
    glVertex3f(-0.5, 1.0, 0.0);  // Point supérieur de la nageoire

    glTexCoord2f(1.0, 1.0);   // Coordonnée de texture pour le troisième sommet
    glVertex3f(0.5, 1.0, 0.0);  // Point inférieur de la nageoire

    glEnd();

    glDisable(GL_TEXTURE_2D);  // Désactive l'application de la texture

    glPopMatrix();
}
void dessinerNageoireDorsaleCourbe(double largeur, double hauteur, int segments) {
    glPushMatrix();

    // Active la texture
    glEnable(GL_TEXTURE_2D);

    glBegin(GL_QUAD_STRIP);

    for (int i = 0; i <= segments; i++) {
        // Calcule la position sur la courbe
        double x = (i / (double)segments) * largeur - (largeur / 2);
        double y = sin((i / (double)segments) * M_PI) * hauteur; // Utilise sin pour une courbe douce

        // Coordonnées de texture (u,v) basées sur la progression sur l'axe x
        double u = i / (double)segments;

        // Ajout des points avec coordonnées de texture
        glTexCoord2f(u, 0.0);  // Texture au point de base
        glVertex3f(x, 0.0, 0.0);  // Point de base

        glTexCoord2f(u, 1.0);  // Texture au point supérieur
        glVertex3f(x, y, 0.0); // Point supérieur courbé
    }

    glEnd();

    // Désactive la texture pour éviter qu'elle affecte d'autres objets
    glDisable(GL_TEXTURE_2D);

    glPopMatrix();
}
void dessinerEcaillesSurCorpsPoisson(double longueur, double largeurdroite, double largeurVentre, double hauteur, int segments, double ecailleRayon, int nombreEcaillesParSegment, double posX, double posZ) {
    int segmentsCorps = segments * 0.6; // Ajuster pour dessiner 60% du corps seulement

    // Activer la texture
    glEnable(GL_TEXTURE_2D);
    for (int j = 0; j <= segmentsCorps; ++j) {
        double progress = (double)j / segments; // pourcentage de progression le long du corps
        double largeurActuelle = largeurdroite + (largeurVentre - largeurdroite) * sin(progress * M_PI);
        double hauteurActuelle = hauteur * (1 - fabs(2 * progress - 1));
        double facteurReduction = 1.0 - progress * 0.5; // réduction progressive des écailles
        double ecailleRayonReduit = ecailleRayon * facteurReduction;

        for (int i = 0; i < nombreEcaillesParSegment; i++) {
            double theta = 2.0 * M_PI * i / nombreEcaillesParSegment;
            double x = largeurActuelle * cos(theta);
            double z = largeurActuelle * sin(theta);
            double y = j * (longueur / segments) - (longueur / 2);

            // Calcul d'angles pour la rotation
            double angleX = 15.0 * sin(theta);   // Rotation autour de l'axe X
            double angleY = 10.0 * cos(progress * M_PI); // Rotation autour de l'axe Y

            glPushMatrix();
            glTranslatef(x + posX, y, z + posZ); // Positionner l'écaille
            glRotatef(270, 1, 0, 0);  // Aligner avec l'axe du poisson
            glRotatef(angleX, 1, 0, 0); // Appliquer la rotation autour de l'axe X
            glRotatef(angleY, 0, 1, 0); // Appliquer la rotation autour de l'axe Y

            // Dessiner une écaille avec Masphere
            Masphere(ecailleRayonReduit, ecailleRayonReduit, ecailleRayonReduit, 12); // 12 divisions

            glPopMatrix();
        }
    }

    // Désactiver la texture
    glDisable(GL_TEXTURE_2D);
}
void dessinerCailloux(int nombreCailloux, double rayonMin, double rayonMax, double xMin, double xMax, double zMin, double zMax, char *fichierTexture) {
    GLuint textureID = chargerTexture(fichierTexture);
    glEnable(GL_TEXTURE_2D);
    glBindTexture(GL_TEXTURE_2D, textureID);

    srand(42);

    for (int i = 0; i < nombreCailloux; i++) {
        double rayon = rayonMin + (rand() / (double)RAND_MAX) * (rayonMax - rayonMin);
        double posX = xMin + (rand() / (double)RAND_MAX) * (xMax - xMin);
        double posZ = zMin + (rand() / (double)RAND_MAX) * (zMax - zMin);

        glPushMatrix();
        glTranslatef(posX, -3.0, posZ);
        Masphere(rayon, rayon, rayon, 10);
        glPopMatrix();
    }

    glDisable(GL_TEXTURE_2D);
}
//textures et animation
void updateQueueAnimation() {
    // Utilise la fonction sinus pour osciller l'angle entre -30° et 30°
    angleQueue = 30.0f * sin(glutGet(GLUT_ELAPSED_TIME) * 0.001 * vitesseQueue);
}
void updateMouvementPoisson() {
    if (mouvementActif) {
        positionPoissonX += vitessePoisson;
        if (positionPoissonX > 5.0f || positionPoissonX < -5.0f) {
            vitessePoisson = -vitessePoisson; // Inverse la direction
        }
    }
}
void chargerTextureEcailles() {
    textureEcailles = SOIL_load_OGL_texture("./image.jpeg", SOIL_LOAD_AUTO, SOIL_CREATE_NEW_ID, SOIL_FLAG_INVERT_Y);

    if (!textureEcailles) {
        printf("Erreur lors du chargement de la texture des écailles.\n");
    }

    // Paramètres de la texture
    glBindTexture(GL_TEXTURE_2D, textureEcailles);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_REPEAT);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_REPEAT);
}
void loadJpegImage(char *fichier)
{
  struct jpeg_decompress_struct cinfo;
  struct jpeg_error_mgr jerr;
  FILE *file;
  unsigned char *ligne;






  cinfo.err = jpeg_std_error(&jerr);
  jpeg_create_decompress(&cinfo);
#ifdef __WIN32
  if (fopen_s(&file,fichier,"rb") != 0)
    {
      fprintf(stderr,"Erreur : impossible d'ouvrir le fichier texture.jpg\n");
      exit(1);
    }
#elif __GNUC__
  if ((file = fopen(fichier,"rb")) == 0)
    {
      fprintf(stderr,"Erreur : impossible d'ouvrir le fichier texture.jpg\n");
      exit(1);
    }
#endif
  jpeg_stdio_src(&cinfo, file);
  jpeg_read_header(&cinfo, TRUE);

  if ((cinfo.image_width!=largeimg)||(cinfo.image_height!=hautimg)) {
    fprintf(stdout,"Erreur : l'image doit etre de taille 256x256\n");
    exit(1);
  }
  if (cinfo.jpeg_color_space==JCS_GRAYSCALE) {
    fprintf(stdout,"Erreur : l'image doit etre de type RGB\n");
    exit(1);
  }

  jpeg_start_decompress(&cinfo);
  ligne=image;
  while (cinfo.output_scanline<cinfo.output_height)
    {
      ligne=image+3*largeimg*cinfo.output_scanline;
      jpeg_read_scanlines(&cinfo,&ligne,1);
    }
  jpeg_finish_decompress(&cinfo);
  jpeg_destroy_decompress(&cinfo);

for (int i=0;i<largeimg;i++)
    for (int j=0;j<hautimg;j++) {
        texture[i][j][0]=image[i*largeimg*3+j*3];
        texture[i][j][1]=image[i*largeimg*3+j*3+1];
        texture[i][j][2]=image[i*largeimg*3+j*3+2]; }


  for (int i=0;i<largeimg*2;i++)
    for (int j=0;j<hautimg*2;j++) {
        if(i<largeimg && j<hautimg){
            texture2[i][j][0]=texture[i][j][0];
            texture2[i][j][1]=texture[i][j][1];
            texture2[i][j][2]=texture[i][j][2];
        }
        else if(i>largeimg && j>hautimg){
            texture2[i][j][0]=texture[i-largeimg][j-hautimg][0];
            texture2[i][j][1]=texture[i-largeimg][j-hautimg][1];
            texture2[i][j][2]=texture[i-largeimg][j-hautimg][2];}
        else{
            texture2[i][j][0]=255;
            texture2[i][j][1]=255;
            texture2[i][j][2]=255; }
    }

}
void idle() {
    // Animation de la queue
    updateQueueAnimation();
    updateMouvementPoisson();

    // Animation de la lumière dynamique
    static float hue = 0.0f; // Couleur changeante basée sur le temps
    hue += 0.01f;
    if (hue > 1.0f) hue -= 1.0f;

    // Convertir la teinte (HSV) en RGB
    GLfloat r, g, b;
    HSVtoRGB(hue, 1.0f, 1.0f, &r, &g, &b);

    GLfloat dynamicLightDiffuse[] = {r, g, b, 1.0f};
    glLightfv(GL_LIGHT4, GL_DIFFUSE, dynamicLightDiffuse);

    // Demander le redessin de la fenêtre
    glutPostRedisplay();
}
GLuint chargerTexture(char *fichier) {
    struct jpeg_decompress_struct cinfo;
    struct jpeg_error_mgr jerr;

    FILE *fichierImage;
    if ((fichierImage = fopen(fichier, "rb")) == NULL) {
        fprintf(stderr, "Erreur d'ouverture de l'image %s\n", fichier);
        return 0;
    }

    cinfo.err = jpeg_std_error(&jerr);
    jpeg_create_decompress(&cinfo);
    jpeg_stdio_src(&cinfo, fichierImage);
    jpeg_read_header(&cinfo, TRUE);
    jpeg_start_decompress(&cinfo);

    unsigned char *buffer = (unsigned char *)malloc(cinfo.output_width * cinfo.output_height * 3);
    unsigned char *p = buffer;

    while (cinfo.output_scanline < cinfo.output_height) {
        unsigned char *rowptr[1];
        rowptr[0] = p;
        jpeg_read_scanlines(&cinfo, rowptr, 1);
        p += cinfo.output_width * 3;
    }

    jpeg_finish_decompress(&cinfo);
    fclose(fichierImage);

    GLuint textureID;
    glGenTextures(1, &textureID);
    glBindTexture(GL_TEXTURE_2D, textureID);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGB, cinfo.output_width, cinfo.output_height, 0, GL_RGB, GL_UNSIGNED_BYTE, buffer);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);

    free(buffer);
    return textureID;
}

// Fonction pour convertir HSV en RGB
void HSVtoRGB(float h, float s, float v, GLfloat *r, GLfloat *g, GLfloat *b) {
    int i = (int)(h * 6.0f);
    float f = (h * 6.0f) - i;
    float p = v * (1.0f - s);
    float q = v * (1.0f - f * s);
    float t = v * (1.0f - (1.0f - f) * s);
    i = i % 6;

    if (i == 0) { *r = v; *g = t; *b = p; }
    if (i == 1) { *r = q; *g = v; *b = p; }
    if (i == 2) { *r = p; *g = v; *b = t; }
    if (i == 3) { *r = p; *g = q; *b = v; }
    if (i == 4) { *r = t; *g = p; *b = v; }
    if (i == 5) { *r = v; *g = p; *b = q; }
}

//primitives
void moncylindre(double rBase, double rTop, double h, int n, bool caps, float scaleX , float scaleZ ) {
    // Générer les points pour le cylindre
    for (int i = 0; i < n; i++) {
        double theta = 2.0 * M_PI * i / n;  // Angle divisé par le nombre de segments
        double xBase = rBase * cos(theta) * scaleX;  // Rayon de la base avec échelle en X
        double zBase = rBase * sin(theta) * scaleZ;  // Rayon de la base avec échelle en Z

        double xTop = rTop * cos(theta) * scaleX;    // Rayon du sommet avec échelle en X
        double zTop = rTop * sin(theta) * scaleZ;    // Rayon du sommet avec échelle en Z

        // Points de la base (cercle inférieur)
        points[i].x = xBase;
        points[i].y = -h / 2.0;  // Base à hauteur -h/2
        points[i].z = zBase;

        // Points du sommet (cercle supérieur)
        points[i + n].x = xTop;
        points[i + n].y = h / 2.0;  // Sommet à hauteur h/2
        points[i + n].z = zTop;
    }

    // Connecter les points pour former les faces latérales du cylindre
    for (int i = 0; i < n; i++) {
        faces[i][0] = n + i;             // Point supérieur (i)
        faces[i][1] = n + ((i + 1) % n); // Point supérieur suivant
        faces[i][2] = (i + 1) % n;       // Point inférieur suivant
        faces[i][3] = i;                 // Point inférieur (i)
    }

    // Dessiner les faces latérales
    for (int i = 0; i < n; i++) {
        glBegin(GL_QUADS);  // Utilisation de quadrilatères pour dessiner les faces

        for (int j = 0; j < 4; j++) {
            glVertex3f(points[faces[i][j]].x, points[faces[i][j]].y, points[faces[i][j]].z);
        }

        glEnd();
    }

    // Option pour dessiner les disques supérieur et inférieur (caps)
    if (caps) {
        // Dessin de la base
        glBegin(GL_POLYGON);
        for (int i = 0; i < n; i++) {
            glVertex3f(points[i].x, points[i].y, points[i].z);
        }
        glEnd();

        // Dessin du sommet
        glBegin(GL_POLYGON);
        for (int i = 0; i < n; i++) {
            glVertex3f(points[i + n].x, points[i + n].y, points[i + n].z);
        }
        glEnd();
    }
}
void Masphere(double rX, double rY, double rZ, int div) {
    int p = 0;
    const int halfMN = MN / 2;

    for (int j = 0; j < MP; j++) {
        double theta = (-M_PI / 2) + j * (M_PI / (MP - 1)); // Divise la hauteur
        double cosTheta = cos(theta);
        double sinTheta = sin(theta);
        double v = (double)j / (MP - 1); // Coordonnée V de texture

        for (int i = 0; i <= halfMN; i++) {  // Limite à la moitié droite
            double phi = i * (M_PI / halfMN);  // Phi va de 0 à π pour la moitié droite
            double cosPhi = cos(phi);
            double sinPhi = sin(phi);

            double u = (double)i / halfMN; // Coordonnée U de texture

            pSphere[p].x = rX * cosPhi * cosTheta;
            pSphere[p].y = rY * sinPhi * cosTheta;
            pSphere[p].z = rZ * sinTheta;

            glTexCoord2f(u, v); // Ajouter les coordonnées de texture
            p++;
        }
    }

    for (int j = 0; j < MP - 1; j++) {
        for (int i = 0; i < halfMN; i++) {
            glBegin(GL_TRIANGLES);

            glTexCoord2f((double)i / halfMN, (double)j / (MP - 1));
            glVertex3f(pSphere[i + j * MN].x, pSphere[i + j * MN].y, pSphere[i + j * MN].z);

            glTexCoord2f((double)i / halfMN, (double)(j + 1) / (MP - 1));
            glVertex3f(pSphere[i + (j + 1) * MN].x, pSphere[i + (j + 1) * MN].y, pSphere[i + (j + 1) * MN].z);

            glTexCoord2f((double)(i + 1) / halfMN, (double)j / (MP - 1));
            glVertex3f(pSphere[(i + 1) + j * MN].x, pSphere[(i + 1) + j * MN].y, pSphere[(i + 1) + j * MN].z);

            glTexCoord2f((double)(i + 1) / halfMN, (double)j / (MP - 1));
            glVertex3f(pSphere[(i + 1) + j * MN].x, pSphere[(i + 1) + j * MN].y, pSphere[(i + 1) + j * MN].z);

            glTexCoord2f((double)i / halfMN, (double)(j + 1) / (MP - 1));
            glVertex3f(pSphere[i + (j + 1) * MN].x, pSphere[i + (j + 1) * MN].y, pSphere[i + (j + 1) * MN].z);

            glTexCoord2f((double)(i + 1) / halfMN, (double)(j + 1) / (MP - 1));
            glVertex3f(pSphere[(i + 1) + (j + 1) * MN].x, pSphere[(i + 1) + (j + 1) * MN].y, pSphere[(i + 1) + (j + 1) * MN].z);

            glEnd();
        }
    }
}

void affichage() {
    double longueur = 3.0;      // Longueur du corps du poisson
    double largeurdroite = 0.05; // Largeur à la tête
    double largeurVentre = 0.7;  // Largeur maximale au niveau du ventre
    double hauteur = 10.0;       // Hauteur maximale du corps
    int segments = 30;           // Nombre de segments pour le corps
    double posX = 0.0, posZ = 0.0; // Position initiale du corps
    double ecailleRayon = 0.05;  // Taille initiale des écailles (ajustée pour correspondre à la petite largeur de la tête)
    int nombreEcaillesParSegment = 30; // Nombre d’écailles autour de chaque segment
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();
    gluLookAt(0.0, 0.0, 10.0 - zoom, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0);
    glRotatef(angley, 1.0, 0.0, 0.0);
    glRotatef(anglex, 0.0, 1.0, 0.0);
    glPushMatrix();
    dessinerCailloux(20, 0.2, 0.5, -5.0, 5.0, -2.0, 2.0,"./resized_texture_256x256.jpeg");
    glPopMatrix();
    // Rotation pour orienter le poisson horizontalement
    glRotatef(90.0, 0.0, 0.0, 1.0);  // Rotation de 90° autour de l'axe Z
    glTranslatef(0.0, positionPoissonX, 0.0);

    // Dessiner le corps du poisson
    corpsPoisson(longueur, largeurdroite, largeurVentre, hauteur, segments, posX, posZ);

    // Ajouter les écailles sur le corps du poisson
    dessinerEcaillesSurCorpsPoisson(longueur, largeurdroite, largeurVentre, hauteur, segments, ecailleRayon, nombreEcaillesParSegment, posX, posZ);

    // Positionner la tête du poisson
    glTranslatef(0.0, 0.2, 0.0);
    dessinerTetePoisson();
    dessinerYeuxPoisson();
    // Dessiner la nageoire caudale (queue)
    glPushMatrix(); // Sauvegarde l'état actuel de transformation
    glTranslatef(0.0, -1.6, 0.0); // Positionner la nageoire à l'arrière du poisson
    glRotatef(180.0+angleQueue, 0.0, 0.0, 1.0); // Tourner pour orienter la pointe vers la gauche
    dessinerNageoireCaudale(1.0, 1.0); // Ajuster la largeur et la hauteur
    glPopMatrix(); // Restaure l'état de transformation précédent
    //dessin nageoire dorçal courbe
    glPushMatrix();
    glTranslatef(0.4, -0.6, 0.0);
    glRotatef(-110.0,0.0,0.0,1.0);
    dessinerNageoireDorsaleCourbe(1.3, 0.5, 5);
    glPopMatrix();

    dessinerBouche(0.05,0.05);


    glutSwapBuffers();
}
int main(int argc, char **argv) {
  loadJpegImage("./resized_texture_256x256.jpeg");



    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_RGB | GLUT_DOUBLE | GLUT_DEPTH);
    glutInitWindowSize(600, 600);
    glutCreateWindow("Poisson");
glClearColor(0.4f, 0.8f, 0.9f, 1.0f); // Bleu tropical

glShadeModel(GL_SMOOTH);
    glEnable(GL_DEPTH_TEST);
    glEnable(GL_COLOR_MATERIAL);
glColorMaterial(GL_FRONT, GL_AMBIENT_AND_DIFFUSE);


   /* Parametrage du placage de textures */
  glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_NEAREST);
  glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_NEAREST);
  glTexImage2D(GL_TEXTURE_2D,0,GL_RGB,largeimg*2,hautimg*2,0,
	       GL_RGB,GL_UNSIGNED_BYTE,texture2);
  glEnable(GL_TEXTURE_2D);


    glEnable(GL_LIGHTING);  // Activer le système d'éclairage
glEnable(GL_LIGHT0);    // Activer la lumière directionnelle

// Lumière directionnelle simulant le soleil
GLfloat ambientLight[] = {0.4f, 0.4f, 0.4f, 1.0f};   // Lumière ambiante douce
GLfloat diffuseLight[] = {0.9f, 0.8f, 0.6f, 1.0f};   // Lumière diffuse jaune pâle (simule le soleil)
GLfloat specularLight[] = {1.0f, 1.0f, 0.8f, 1.0f};  // Lumière spéculaire intense
GLfloat lightDirection[] = {0.0f, -1.0f, -1.0f, 0.0f}; // Direction : vers le bas à droite

// Configurer la lumière
glLightfv(GL_LIGHT0, GL_AMBIENT, ambientLight);
glLightfv(GL_LIGHT0, GL_DIFFUSE, diffuseLight);
glLightfv(GL_LIGHT0, GL_SPECULAR, specularLight);
glLightfv(GL_LIGHT0, GL_POSITION, lightDirection);

glEnable(GL_LIGHT4); // Activer la lumière dynamique (GL_LIGHT4)

// Configuration initiale de GL_LIGHT4
GLfloat light4Position[] = {0.0f, 5.0f, 0.0f, 1.0f}; // Position de la lumière
GLfloat light4Ambient[] = {0.1f, 0.1f, 0.1f, 1.0f};  // Lumière ambiante très douce
GLfloat light4Specular[] = {1.0f, 1.0f, 1.0f, 1.0f}; // Reflets blancs brillants
glLightfv(GL_LIGHT4, GL_POSITION, light4Position);
glLightfv(GL_LIGHT4, GL_AMBIENT, light4Ambient);
glLightfv(GL_LIGHT4, GL_SPECULAR, light4Specular);



    // Charger la texture des écailles
    chargerTextureEcailles();

    // Gestion des affichages et interactions
    glutDisplayFunc(affichage);
    glutKeyboardFunc(clavier);
    glutSpecialFunc(tournercamera);
    glutMouseFunc(souris);
    glutIdleFunc(idle);
    glutMotionFunc(sourismouv);
    glutReshapeFunc(redim);

    glutMainLoop();
    return 0;
}

void redim(int l, int h) {
    glViewport(0, 0, l, h);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluPerspective(45.0, (float)l / (float)h, 0.1, 100.0);
    glMatrixMode(GL_MODELVIEW);
}

void clavier(unsigned char touche, int x, int y) {
    switch (touche) {
    case 'p': glPolygonMode(GL_FRONT_AND_BACK, GL_FILL); break;
    case 'f': glPolygonMode(GL_FRONT_AND_BACK, GL_LINE); break;
    case 's': glPolygonMode(GL_FRONT_AND_BACK, GL_POINT); break;
    case 'z': zoom++; break;
    case 'Z': zoom--; break;
    case 'm':
            mouvementActif = !mouvementActif; // Active/Désactive le mouvement
            break;
    }
    glutPostRedisplay();
}

void tournercamera(int touche, int x, int y) {
    switch (touche) {
        case GLUT_KEY_UP: angley += 5.0; break;
        case GLUT_KEY_DOWN: angley -= 5.0; break;
        case GLUT_KEY_LEFT: anglex -= 5.0; break;
        case GLUT_KEY_RIGHT: anglex += 5.0; break;
    }
    glutPostRedisplay();
}

void souris(int bouton, int etat, int x, int y) {
    if (bouton == GLUT_LEFT_BUTTON && etat == GLUT_DOWN) {
        presse = 1;
        xold = x;
        yold = y;
    }
    if (bouton == GLUT_LEFT_BUTTON && etat == GLUT_UP) presse = 0;
}

void sourismouv(int x, int y) {
    if (presse) {
        anglex += (x - xold);
        angley += (y - yold);
        glutPostRedisplay();
    }
    xold = x;
    yold = y;
}













