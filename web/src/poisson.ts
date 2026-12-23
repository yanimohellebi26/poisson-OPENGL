// Assemblage du poisson : dimensions, couleurs et placements repris de Poisson.cpp.
// Repère du poisson : axe y de la queue vers la tête, x vers le dos.
import { corps, cylindre, ellipsoide, rayonCorps, type Maillage, type Sommet, type Vec3 } from './geometrie.ts';
import { produit, rotationZ, transformer, translation, type Mat4 } from './matrices.ts';

export const LONGUEUR = 3;
/** Position de la tête sur l'axe : le corps s'arrête à 60 % de la longueur. */
export const T_TETE = 0.6;
const DECALAGE_TETE = 0.2;

export interface Reglages {
  /** Finesse : 6 × pas facettes autour du corps. 6 donne exactement les maillages du programme. */
  pas: number;
  rVentre: number;
  rQueue: number;
}

export const DEFAUT: Reglages = { pas: 6, rVentre: 0.7, rQueue: 0.05 };
export const PAS_MAX = 12;

export interface Piece {
  nom: string;
  maillage: Maillage;
  couleur: Vec3;
  modele: Mat4;
  texture?: boolean;
  /** Surface sans épaisseur, éclairée des deux côtés */
  plate?: boolean;
  /** Copies : décalage x, y, z puis échelle */
  instances?: [number, number, number, number][];
}

export interface Ancre {
  position: Vec3;
  normale: Vec3;
}

export interface Poisson {
  pieces: Piece[];
  /** Rayons de la tête */
  tete: Vec3;
  /** Points que visent les traits de cote, sur le flanc z > 0 */
  ancres: Record<'corps' | 'ecailles' | 'tete' | 'oeil' | 'bouche', Ancre> & { dorsale: Vec3 };
}

function grille(lignes: number, colonnes: number, f: (l: number, c: number) => Omit<Sommet, 'normale'>, normale: Vec3): Maillage {
  const sommets: Sommet[] = [];
  for (let l = 0; l < lignes; l++) for (let c = 0; c < colonnes; c++) sommets.push({ ...f(l, c), normale });
  return { lignes, colonnes, sommets };
}

/** La nageoire caudale pivote autour de sa jonction avec le corps. */
export function modeleCaudale(angle: number): Mat4 {
  return produit(translation(0, DECALAGE_TETE - 1.6, 0), rotationZ(180 + angle));
}

export function construire({ pas, rVentre, rQueue }: Reglages): Poisson {
  const rayon = (t: number) => rayonCorps(rQueue, rVentre, t);
  // Le programme fixe la tête à la main (0,67 et 0,72) ; ici elle suit le profil du corps
  const echelle = (t: number) => rayon(t) / rayonCorps(DEFAUT.rQueue, DEFAUT.rVentre, t);
  const e = echelle(T_TETE);
  const tete: Vec3 = [0.67 * e, 0.84, 0.72 * e];
  const enTete = translation(0, DECALAGE_TETE, 0);
  const origine = translation(0, 0, 0);
  const sphere = ellipsoide(1, 1, 1, Math.max(3, Math.round((10 * pas) / 6)));

  const ecailles: Piece['instances'] = [];
  for (let j = 0; j <= 18; j++) {
    const t = j / 30;
    for (let i = 0; i < 30; i++) {
      const theta = (2 * Math.PI * i) / 30;
      ecailles.push([rayon(t) * Math.cos(theta), t * LONGUEUR - LONGUEUR / 2, rayon(t) * Math.sin(theta), 0.05 * (1 - t / 2)]);
    }
  }

  const levres: Piece['instances'] = [];
  for (let i = 0; i < 40; i++) {
    const a = (2 * Math.PI * i) / 40;
    levres.push([0.05 * Math.cos(a), 0.85, 0.05 * Math.sin(a), 1]);
  }

  const caudale = grille(2, 2, (l, c) => ({ position: [l * (c - 0.5), l, 0], u: l ? c : 0.5, v: l }), [0, 0, 1]);
  const dorsale = grille(2, 17, (l, c) => {
    const u = c / 16;
    return { position: [u * 1.3 - 0.65, l * Math.sin(u * Math.PI) * 0.5, 0], u, v: l };
  }, [0, 0, 1]);
  const fond = grille(2, 41, (l, c) => {
    const a = (2 * Math.PI * c) / 40;
    return { position: [l * 0.05 * Math.cos(a), 0.85, l * 0.05 * Math.sin(a)], u: 0, v: 0 };
  }, [0, 1, 0]);

  const modeleDorsale = produit(translation(0.4 * echelle(11 / 30), DECALAGE_TETE - 0.6, 0), rotationZ(-110));

  const pieces: Piece[] = [
    { nom: 'corps', maillage: corps(LONGUEUR, rQueue, rVentre, 5 * pas, 3 * pas, 6 * pas), couleur: [0.6, 0.2, 0.8], modele: origine },
    { nom: 'ecailles', maillage: sphere, couleur: [1, 1, 1], modele: origine, texture: true, instances: ecailles },
    { nom: 'tete', maillage: ellipsoide(...tete, 4 * pas, true), couleur: [0.2, 0.8, 0.9], modele: enTete },
    { nom: 'yeux', maillage: sphere, couleur: [0, 0, 0], modele: enTete, instances: [-1, 1].map((c) => [0.3 * e, 0.5, c * 0.35 * e, 0.15]) },
    { nom: 'reflets', maillage: sphere, couleur: [1, 1, 1], modele: enTete, instances: [-1, 1].map((c) => [0.3 * e, 0.55, c * (0.35 * e + 0.075), 0.075]) },
    { nom: 'bouche', maillage: fond, couleur: [0.8, 0.5, 0.5], modele: enTete, plate: true },
    { nom: 'levres', maillage: cylindre(0.05, 0.05, 0.05, 20), couleur: [0.9, 0.3, 0.3], modele: enTete, instances: levres },
    { nom: 'caudale', maillage: caudale, couleur: [1, 1, 1], modele: modeleCaudale(0), texture: true, plate: true },
    { nom: 'dorsale', maillage: dorsale, couleur: [1, 1, 1], modele: modeleDorsale, texture: true, plate: true },
  ];

  const surCorps = (t: number, degres: number): Ancre => {
    const a = (degres * Math.PI) / 180;
    const n: Vec3 = [Math.cos(a), 0, Math.sin(a)];
    return { position: [rayon(t) * n[0], t * LONGUEUR - LONGUEUR / 2, rayon(t) * n[2]], normale: n };
  };
  return {
    pieces,
    tete,
    ancres: {
      corps: surCorps(0.4, 126),
      ecailles: surCorps(9 / 30, 48),
      tete: { position: [-0.5 * tete[0], 0.45 * tete[1] + DECALAGE_TETE, 0.74 * tete[2]], normale: [-0.5, 0.45, 0.74] },
      oeil: { position: [0.3 * e, 0.5 + DECALAGE_TETE, 0.35 * e + 0.14], normale: [0.3, 0.5, 0.8] },
      bouche: { position: [0, 0.875 + DECALAGE_TETE, 0], normale: [0, 1, 0] },
      dorsale: transformer(modeleDorsale, [0.1, 0.4, 0], 1),
    },
  };
}
