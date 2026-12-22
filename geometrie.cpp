#include "geometrie.h"

#include <cmath>

static Point normaliser(double x, double y, double z) {
    double norme = std::sqrt(x * x + y * y + z * z);
    return {x / norme, y / norme, z / norme};
}

Maillage ellipsoide(double rX, double rY, double rZ, int div, bool demi) {
    int tranches = demi ? div : 2 * div;
    double phiMax = demi ? M_PI : 2.0 * M_PI;
    Maillage m{div + 1, tranches + 1, {}};
    m.sommets.reserve(m.lignes * m.colonnes);

    for (int l = 0; l <= div; ++l) {
        double v = (double)l / div;
        double theta = -M_PI / 2 + v * M_PI;
        for (int c = 0; c <= tranches; ++c) {
            double u = (double)c / tranches;
            double phi = u * phiMax;
            // Point de la sphère unité, puis mise à l'échelle sur chaque axe
            double x = cos(phi) * cos(theta), y = sin(phi) * cos(theta), z = sin(theta);
            m.sommets.push_back({{rX * x, rY * y, rZ * z},
                                 normaliser(x / rX, y / rY, z / rZ), u, v});
        }
    }
    return m;
}

Maillage cylindre(double rBase, double rSommet, double hauteur, int n) {
    Maillage m{2, n + 1, {}};
    for (int l = 0; l < 2; ++l) {  // du sommet vers la base
        double rayon = l == 0 ? rSommet : rBase;
        double y = l == 0 ? hauteur / 2 : -hauteur / 2;
        for (int c = 0; c <= n; ++c) {
            double theta = 2.0 * M_PI * c / n;
            m.sommets.push_back({{rayon * cos(theta), y, rayon * sin(theta)},
                                 normaliser(cos(theta), (rBase - rSommet) / hauteur, sin(theta)),
                                 (double)c / n, (double)l});
        }
    }
    return m;
}

double rayonCorps(double rQueue, double rVentre, double t) {
    return rQueue + (rVentre - rQueue) * sin(t * M_PI);
}

Maillage corps(double longueur, double rQueue, double rVentre, int segments, int anneaux, int n) {
    Maillage m{anneaux + 1, n + 1, {}};
    m.sommets.reserve(m.lignes * m.colonnes);

    for (int j = anneaux; j >= 0; --j) {  // de la tête vers la queue
        double t = (double)j / segments;
        double rayon = rayonCorps(rQueue, rVentre, t);
        double pente = (rVentre - rQueue) * M_PI * cos(t * M_PI) / longueur;  // d(rayon)/dy
        for (int c = 0; c <= n; ++c) {
            double theta = 2.0 * M_PI * c / n;
            m.sommets.push_back({{rayon * cos(theta), t * longueur - longueur / 2, rayon * sin(theta)},
                                 normaliser(cos(theta), -pente, sin(theta)),
                                 (double)c / n, (double)j / anneaux});
        }
    }
    return m;
}

void HSVtoRGB(float h, float s, float v, float *r, float *g, float *b) {
    int i = (int)(h * 6.0f);
    float f = h * 6.0f - i;
    float p = v * (1.0f - s);
    float q = v * (1.0f - f * s);
    float t = v * (1.0f - (1.0f - f) * s);

    switch (i % 6) {
    case 0: *r = v; *g = t; *b = p; break;
    case 1: *r = q; *g = v; *b = p; break;
    case 2: *r = p; *g = v; *b = t; break;
    case 3: *r = p; *g = q; *b = v; break;
    case 4: *r = t; *g = p; *b = v; break;
    case 5: *r = v; *g = p; *b = q; break;
    }
}
