// Géométrie du poisson, sans dépendance à OpenGL : c'est ce module que testent tests/.
#ifndef GEOMETRIE_H
#define GEOMETRIE_H

#include <vector>

struct Point {
    double x, y, z;
};

struct Sommet {
    Point position;
    Point normale;  // unitaire, dirigée vers l'extérieur
    double u, v;    // coordonnées de texture, entre 0 et 1
};

// Grille de sommets. La face (l, c), (l, c+1), (l+1, c+1), (l+1, c) est
// orientée dans le sens direct vue de l'extérieur.
struct Maillage {
    int lignes, colonnes;
    std::vector<Sommet> sommets;

    const Sommet &at(int ligne, int colonne) const {
        return sommets[ligne * colonnes + colonne];
    }
};

// Ellipsoïde centré à l'origine ; demi = true ne garde que la moitié y >= 0.
Maillage ellipsoide(double rX, double rY, double rZ, int div, bool demi = false);

// Surface latérale d'un cylindre (ou d'un tronc de cône) d'axe y, centré à l'origine.
Maillage cylindre(double rBase, double rSommet, double hauteur, int n);

// Rayon du corps à la fraction t de sa longueur (0 = queue, 0,5 = ventre).
double rayonCorps(double rQueue, double rVentre, double t);

// Corps du poisson, d'axe y : les `anneaux` premiers segments sur `segments`.
Maillage corps(double longueur, double rQueue, double rVentre, int segments, int anneaux, int n);

// Teinte, saturation et valeur entre 0 et 1.
void HSVtoRGB(float h, float s, float v, float *r, float *g, float *b);

#endif
