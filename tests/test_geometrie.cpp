// Tests de non-régression de la géométrie, sans OpenGL.
#include "geometrie.h"

#include <cmath>
#include <cstdio>

static int echecs = 0;

#define VERIFIER(condition)                                                    \
    do {                                                                       \
        if (!(condition)) {                                                    \
            printf("ECHEC %s:%d : %s\n", __FILE__, __LINE__, #condition);      \
            ++echecs;                                                          \
        }                                                                      \
    } while (0)

static bool proche(double a, double b) { return std::fabs(a - b) < 1e-6; }

static Point moins(Point a, Point b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static double scalaire(Point a, Point b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static Point vectoriel(Point a, Point b) {
    return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};
}

// Normales unitaires, textures dans [0, 1], et faces orientées comme leurs normales
// (sinon l'éclairage des deux côtés inverse la normale et noircit la surface).
static void verifierMaillage(const Maillage &m) {
    VERIFIER((int)m.sommets.size() == m.lignes * m.colonnes);
    int normales = 0, uv = 0, faces = 0;
    for (const Sommet &s : m.sommets) {
        if (!proche(scalaire(s.normale, s.normale), 1.0)) ++normales;
        if (s.u < 0 || s.u > 1 || s.v < 0 || s.v > 1) ++uv;
    }
    for (int l = 0; l + 1 < m.lignes; ++l)
        for (int c = 0; c + 1 < m.colonnes; ++c) {
            // Diagonales de la face : reste valable quand un côté est réduit à un pôle
            Point d1 = moins(m.at(l + 1, c + 1).position, m.at(l, c).position);
            Point d2 = moins(m.at(l + 1, c).position, m.at(l, c + 1).position);
            Point n = vectoriel(d1, d2);
            if (scalaire(n, m.at(l, c).normale) <= 0) ++faces;
        }
    VERIFIER(normales == 0);
    VERIFIER(uv == 0);
    VERIFIER(faces == 0);
}

static void testEllipsoide() {
    const double rx = 0.67, ry = 0.84, rz = 0.72;
    for (bool demi : {false, true}) {
        Maillage m = ellipsoide(rx, ry, rz, 12, demi);
        verifierMaillage(m);
        int hors = 0, sousZero = 0;
        for (const Sommet &s : m.sommets) {
            Point p = {s.position.x / rx, s.position.y / ry, s.position.z / rz};
            if (!proche(scalaire(p, p), 1.0)) ++hors;
            if (s.position.y < -1e-9) ++sousZero;
        }
        VERIFIER(hors == 0);
        VERIFIER((sousZero == 0) == demi);
    }
}

// Régression : l'ancien indice de ligne (30 au lieu de 16) reliait des points
// éloignés, d'où des sphères dentelées. Deux voisins doivent rester proches.
static void testVoisins() {
    Maillage m = ellipsoide(1, 1, 1, 10);
    double max = 0;
    for (int l = 0; l + 1 < m.lignes; ++l)
        for (int c = 0; c + 1 < m.colonnes; ++c) {
            Point a = moins(m.at(l + 1, c).position, m.at(l, c).position);
            Point b = moins(m.at(l, c + 1).position, m.at(l, c).position);
            max = std::fmax(max, std::fmax(scalaire(a, a), scalaire(b, b)));
        }
    VERIFIER(std::sqrt(max) < M_PI / 10 + 1e-9);
}

static void testCylindre() {
    verifierMaillage(cylindre(0.05, 0.05, 0.05, 20));
    Maillage cone = cylindre(1.0, 0.5, 2.0, 16);
    verifierMaillage(cone);
    VERIFIER(proche(cone.at(0, 0).position.y, 1.0) && proche(cone.at(0, 0).position.x, 0.5));
    VERIFIER(proche(cone.at(1, 0).position.y, -1.0) && proche(cone.at(1, 0).position.x, 1.0));
}

static void testCorps() {
    Maillage m = corps(3.0, 0.05, 0.7, 30, 18, 36);
    verifierMaillage(m);
    VERIFIER(proche(m.at(18, 0).position.y, -1.5));   // bout de la queue
    VERIFIER(proche(m.at(18, 0).position.x, 0.05));
    VERIFIER(proche(m.at(0, 0).position.y, 0.3));     // raccord avec la tête
    VERIFIER(proche(rayonCorps(0.05, 0.7, 0.5), 0.7));  // ventre
}

static void testHSV() {
    const struct { float h, s, v, r, g, b; } cas[] = {
        {0.0f, 1, 1, 1, 0, 0},       {1 / 3.0f, 1, 1, 0, 1, 0}, {2 / 3.0f, 1, 1, 0, 0, 1},
        {0.5f, 1, 1, 0, 1, 1},       {1.0f, 1, 1, 1, 0, 0},     {0.25f, 0, 0.5f, 0.5f, 0.5f, 0.5f},
    };
    for (const auto &c : cas) {
        float r = -1, g = -1, b = -1;
        HSVtoRGB(c.h, c.s, c.v, &r, &g, &b);
        VERIFIER(std::fabs(r - c.r) < 1e-5f && std::fabs(g - c.g) < 1e-5f && std::fabs(b - c.b) < 1e-5f);
    }
}

int main() {
    testEllipsoide();
    testVoisins();
    testCylindre();
    testCorps();
    testHSV();
    if (echecs) {
        printf("%d vérification(s) en échec\n", echecs);
        return 1;
    }
    printf("5 tests réussis\n");
    return 0;
}
