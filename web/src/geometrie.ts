// Portage de geometrie.cpp : mêmes fonctions, mêmes paramètres, même ordre des sommets.
// tests/geometrie.test.ts compare les deux versions sommet par sommet.

export type Vec3 = [number, number, number];

export interface Sommet {
  position: Vec3;
  normale: Vec3; // unitaire, dirigée vers l'extérieur
  u: number;
  v: number;
}

// Grille de sommets. La face (l, c), (l, c+1), (l+1, c+1), (l+1, c) est
// orientée dans le sens direct vue de l'extérieur.
export interface Maillage {
  lignes: number;
  colonnes: number;
  sommets: Sommet[];
}

const { PI, sin, cos } = Math;

function normaliser(x: number, y: number, z: number): Vec3 {
  const norme = Math.sqrt(x * x + y * y + z * z);
  return [x / norme, y / norme, z / norme];
}

/** Ellipsoïde centré à l'origine ; `demi` ne garde que la moitié y >= 0. */
export function ellipsoide(rX: number, rY: number, rZ: number, div: number, demi = false): Maillage {
  const tranches = demi ? div : 2 * div;
  const phiMax = demi ? PI : 2 * PI;
  const sommets: Sommet[] = [];
  for (let l = 0; l <= div; l++) {
    const v = l / div;
    const theta = -PI / 2 + v * PI;
    for (let c = 0; c <= tranches; c++) {
      const u = c / tranches;
      const phi = u * phiMax;
      const x = cos(phi) * cos(theta), y = sin(phi) * cos(theta), z = sin(theta);
      sommets.push({ position: [rX * x, rY * y, rZ * z], normale: normaliser(x / rX, y / rY, z / rZ), u, v });
    }
  }
  return { lignes: div + 1, colonnes: tranches + 1, sommets };
}

/** Surface latérale d'un cylindre (ou d'un tronc de cône) d'axe y, centré à l'origine. */
export function cylindre(rBase: number, rSommet: number, hauteur: number, n: number): Maillage {
  const sommets: Sommet[] = [];
  for (let l = 0; l < 2; l++) {
    const rayon = l === 0 ? rSommet : rBase;
    const y = l === 0 ? hauteur / 2 : -hauteur / 2;
    for (let c = 0; c <= n; c++) {
      const theta = (2 * PI * c) / n;
      sommets.push({
        position: [rayon * cos(theta), y, rayon * sin(theta)],
        normale: normaliser(cos(theta), (rBase - rSommet) / hauteur, sin(theta)),
        u: c / n,
        v: l,
      });
    }
  }
  return { lignes: 2, colonnes: n + 1, sommets };
}

/** Rayon du corps à la fraction t de sa longueur (0 = queue, 0,5 = ventre). */
export function rayonCorps(rQueue: number, rVentre: number, t: number): number {
  return rQueue + (rVentre - rQueue) * sin(t * PI);
}

/** Corps du poisson, d'axe y : les `anneaux` premiers segments sur `segments`. */
export function corps(
  longueur: number, rQueue: number, rVentre: number, segments: number, anneaux: number, n: number,
): Maillage {
  const sommets: Sommet[] = [];
  for (let j = anneaux; j >= 0; j--) {
    const t = j / segments;
    const rayon = rayonCorps(rQueue, rVentre, t);
    const pente = ((rVentre - rQueue) * PI * cos(t * PI)) / longueur; // d(rayon)/dy
    for (let c = 0; c <= n; c++) {
      const theta = (2 * PI * c) / n;
      sommets.push({
        position: [rayon * cos(theta), t * longueur - longueur / 2, rayon * sin(theta)],
        normale: normaliser(cos(theta), -pente, sin(theta)),
        u: c / n,
        v: j / anneaux,
      });
    }
  }
  return { lignes: anneaux + 1, colonnes: n + 1, sommets };
}

/** Teinte, saturation et valeur entre 0 et 1. */
export function hsvVersRgb(h: number, s: number, v: number): Vec3 {
  const i = Math.trunc(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  const cas: Vec3[] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]];
  return cas[i % 6];
}
