// Le banc : où va chaque poisson. Aucun dessin ici, pour pouvoir le tester.
import type { Vec3 } from './geometrie.ts';

export interface Nageur {
  position: Vec3;
  /** Direction de nage, unitaire */
  cap: Vec3;
  vitesse: number;
  /** Phase de l'ondulation : avance avec la vitesse */
  phase: number;
  taille: number;
  espece: number;
  /** But provisoire quand il n'y a rien à manger */
  but: Vec3;
  /** Secondes avant de changer de but */
  patience: number;
}

export interface Miette {
  position: Vec3;
  age: number;
}

/** Demi-largeur, hauteurs basse et haute, demi-profondeur de l'espace où nagent les poissons. */
export const BASSIN = { x: 6.2, bas: 1.1, haut: 4.6, z: 3.2 };
const SOL = 0.12;
const DUREE_MIETTE = 25;

const longueur = (v: Vec3) => Math.hypot(...v);
const ajoute = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
const borne = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Générateur à graine : le même bassin à chaque visite. */
export function hasard(graine: number) {
  return () => {
    graine = (graine * 1664525 + 1013904223) >>> 0;
    return graine / 4294967296;
  };
}

export class Banc {
  nageurs: Nageur[] = [];
  miettes: Miette[] = [];
  mangees = 0;
  private alea: () => number;

  constructor(especes: { espece: number; nombre: number; taille: number }[], graine = 42) {
    this.alea = hasard(graine);
    for (const { espece, nombre, taille } of especes)
      for (let i = 0; i < nombre; i++) {
        const angle = this.alea() * 2 * Math.PI;
        this.nageurs.push({
          position: espece === 0 ? [0.6, 2.7, 1] : this.lieu(),
          cap: espece === 0 ? [-1, 0, 0] : [Math.cos(angle), 0, Math.sin(angle)],
          vitesse: 0.6, phase: this.alea() * 6, taille: taille * (espece === 0 ? 1 : 0.85 + 0.3 * this.alea()),
          espece, but: this.lieu(), patience: 2 + 4 * this.alea(),
        });
      }
  }

  private lieu(): Vec3 {
    const { x, bas, haut, z } = BASSIN;
    return [(2 * this.alea() - 1) * x, bas + this.alea() * (haut - bas), (2 * this.alea() - 1) * z];
  }

  /** Une pincée de nourriture autour d'un point. */
  nourrir([x, y, z]: Vec3, nombre = 7) {
    for (let i = 0; i < nombre; i++)
      this.miettes.push({
        position: [
          borne(x + (this.alea() - 0.5) * 0.9, -BASSIN.x, BASSIN.x),
          borne(y + this.alea() * 0.5, SOL, BASSIN.haut + 0.6),
          borne(z + (this.alea() - 0.5) * 0.9, -BASSIN.z, BASSIN.z),
        ],
        age: 0,
      });
    if (this.miettes.length > 60) this.miettes.splice(0, this.miettes.length - 60);
  }

  avancer(dt: number) {
    for (const m of this.miettes) {
      m.age += dt;
      if (m.position[1] > SOL) m.position[1] = Math.max(SOL, m.position[1] - 0.32 * dt);
    }
    this.miettes = this.miettes.filter((m) => m.age < DUREE_MIETTE);
    for (const n of this.nageurs) this.diriger(n, dt);
  }

  private diriger(n: Nageur, dt: number) {
    // Le repas passe avant la promenade
    let proie: Miette | null = null, distance = Infinity;
    for (const m of this.miettes) {
      const d = longueur(ajoute(m.position, n.position, -1));
      if (d < distance) [proie, distance] = [m, d];
    }
    const bouche = ajoute(n.position, n.cap, 1.7 * n.taille);
    if (proie && longueur(ajoute(proie.position, bouche, -1)) < 0.12 + 0.45 * n.taille) {
      this.miettes.splice(this.miettes.indexOf(proie), 1);
      this.mangees++;
      proie = null;
    }
    n.patience -= dt;
    if (n.patience < 0 || longueur(ajoute(n.but, n.position, -1)) < 0.8) {
      n.but = this.lieu();
      n.patience = 4 + 6 * this.alea();
    }

    let voulu = ajoute(proie ? proie.position : n.but, n.position, -1);
    voulu = voulu.map((v) => v / Math.max(0.001, longueur(voulu))) as Vec3;
    for (const autre of this.nageurs) {
      if (autre === n) continue;
      const ecart = ajoute(n.position, autre.position, -1);
      const d = Math.max(0.01, longueur(ecart));
      const place = 2.2 * (n.taille + autre.taille);
      if (d < place) voulu = ajoute(voulu, ecart, (1.6 * (1 - d / place)) / d);
      else if (!proie && autre.espece === n.espece && d < 4) voulu = ajoute(voulu, autre.cap, 0.18); // même espèce : même cap
    }
    voulu[1] = borne(voulu[1], -0.6, 0.6);

    const virage = Math.min(1, (proie ? 3.2 : 1.5) * dt);
    let cap = ajoute(n.cap, voulu, virage);
    cap[1] = borne(cap[1], -0.5, 0.5);
    const l = longueur(cap);
    cap = l > 0.05 ? (cap.map((v) => v / l) as Vec3) : [n.cap[2], 0, -n.cap[0]]; // demi-tour exact : tourner d'abord
    n.cap = cap;

    const allure = proie ? 1.9 : 0.75;
    n.vitesse += (allure - n.vitesse) * Math.min(1, 2 * dt);
    n.phase += (2.5 + 5.5 * n.vitesse) * dt;
    const p = ajoute(n.position, cap, n.vitesse * dt);
    n.position = [borne(p[0], -BASSIN.x - 0.6, BASSIN.x + 0.6), borne(p[1], 0.75 * n.taille + 0.2, BASSIN.haut + 0.3), borne(p[2], -BASSIN.z - 0.4, BASSIN.z + 0.4)];
  }
}
