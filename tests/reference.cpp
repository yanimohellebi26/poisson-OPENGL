// Écrit en JSON des sommets calculés par geometrie.cpp : web/tests/ y compare le portage TypeScript.
// Usage : make reference
#include "geometrie.h"

#include <cstdio>

static bool premier = true;

// Un sommet sur `pas` : position, normale, coordonnées de texture
static void ecrire(const char *fonction, const char *parametres, const Maillage &m, int pas) {
    printf("%s\n  {\"fonction\": \"%s\", \"parametres\": [%s], \"lignes\": %d, \"colonnes\": %d, \"sommets\": [",
           premier ? "" : ",", fonction, parametres, m.lignes, m.colonnes);
    premier = false;
    for (int i = 0; i < (int)m.sommets.size(); i += pas) {
        const Sommet &s = m.sommets[i];
        printf("%s\n    [%d, %.9f, %.9f, %.9f, %.9f, %.9f, %.9f, %.9f, %.9f]", i ? "," : "", i,
               s.position.x, s.position.y, s.position.z, s.normale.x, s.normale.y, s.normale.z, s.u, s.v);
    }
    printf("]}");
}

int main() {
    printf("{\"maillages\": [");
    ecrire("corps", "3, 0.05, 0.7, 30, 18, 36", corps(3, 0.05, 0.7, 30, 18, 36), 23);
    ecrire("corps", "3, 0.2, 1.0, 5, 3, 6", corps(3, 0.2, 1.0, 5, 3, 6), 1);
    ecrire("ellipsoide", "0.67, 0.84, 0.72, 24, true", ellipsoide(0.67, 0.84, 0.72, 24, true), 23);
    ecrire("ellipsoide", "1, 1, 1, 10, false", ellipsoide(1, 1, 1, 10), 11);
    ecrire("cylindre", "0.05, 0.05, 0.05, 20", cylindre(0.05, 0.05, 0.05, 20), 5);
    ecrire("cylindre", "1, 0.5, 2, 8", cylindre(1, 0.5, 2, 8), 1);
    printf("\n], \"hsv\": [");
    for (int i = 0; i <= 12; ++i) {
        float r, g, b;
        HSVtoRGB(i / 12.0f, 0.6f, 0.5f, &r, &g, &b);
        printf("%s\n  [%.9f, 0.6, 0.5, %.6f, %.6f, %.6f]", i ? "," : "", i / 12.0f, r, g, b);
    }
    printf("\n]}\n");
    return 0;
}
