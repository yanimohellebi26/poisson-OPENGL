// Annotations de la planche : traits de cote et ligne de cote du corps, redessinés
// à chaque image à partir des points 3D projetés à l'écran.
import { rayonCorps, type Vec3 } from './geometrie.ts';
import { transformer, type Mat4 } from './matrices.ts';
import { LONGUEUR, modeleCaudale, type Ancre, type Poisson, type Reglages } from './poisson.ts';
import { LOCALES, MESSAGES, type Langue } from './textes.ts';

const NS = 'http://www.w3.org/2000/svg';
type Point = [number, number];

const GRADUATIONS = [0, 0.5, 0.6]; // valeurs de t sous le ventre

export class Planche {
  private svg: SVGSVGElement;
  private etiquettes: Map<string, HTMLElement>;
  private boites = new Map<string, { x: number; y: number; l: number; h: number }>();
  private traits = new Map<string, SVGPathElement>();
  private points = new Map<string, SVGCircleElement>();
  private retournee = false;
  private cote: SVGPathElement;
  private graduations: SVGTextElement[];

  constructor(racine: HTMLElement) {
    this.svg = racine.querySelector('svg')!;
    this.etiquettes = new Map([...racine.querySelectorAll<HTMLElement>('[data-partie]')].map((e) => [e.dataset.partie!, e]));
    const creer = <K extends keyof SVGElementTagNameMap>(nom: K, classe: string) => {
      const e = document.createElementNS(NS, nom);
      e.setAttribute('class', classe);
      this.svg.append(e);
      return e;
    };
    this.cote = creer('path', 'cote');
    this.graduations = GRADUATIONS.map(() => creer('text', 'graduation'));
    for (const nom of this.etiquettes.keys()) {
      this.traits.set(nom, creer('path', 'trait'));
      const p = creer('circle', 'repere');
      p.setAttribute('r', '2.5');
      this.points.set(nom, p);
    }
  }

  /** Réécrit les nombres et les formules qui dépendent des réglages ou de la langue. */
  formules({ rVentre, rQueue }: Reglages, poisson: Poisson, langue: Langue) {
    const nombre = (x: number) => x.toLocaleString(LOCALES[langue], { maximumFractionDigits: 2 });
    const { demiAxes, separateur } = MESSAGES[langue];
    this.graduations.forEach((g, i) => (g.textContent = (i ? '' : 't = ') + nombre(GRADUATIONS[i])));
    const ecrire = (nom: string, texte: string) => {
      this.etiquettes.get(nom)!.querySelector('.formule')!.textContent = texte;
    };
    const ecart = rVentre - rQueue;
    ecrire('corps', `r(t) = ${nombre(rQueue)} + ${nombre(ecart)} sin πt`);
    ecrire('tete', `${demiAxes} ${poisson.tete.map(nombre).join(separateur)}`);
    this.mesurer();
  }

  /** Relève la place des étiquettes : à refaire quand la taille ou le texte change. */
  mesurer() {
    const o = this.svg.getBoundingClientRect();
    for (const [nom, e] of this.etiquettes) {
      const b = e.getBoundingClientRect();
      this.boites.set(nom, { x: b.left - o.left, y: b.top - o.top, l: b.width, h: b.height });
    }
  }

  /** Tête à droite, les étiquettes changent de côté : sinon leurs traits traverseraient le poisson. */
  private retourner() {
    this.retournee = !this.retournee;
    for (const [a, b] of [['oeil', 'ecailles'], ['bouche', 'caudale'], ['tete', 'corps']]) {
      const da = this.etiquettes.get(a)!.dataset, db = this.etiquettes.get(b)!.dataset;
      [da.place, db.place] = [db.place, da.place];
    }
    this.mesurer();
  }

  dessiner(poisson: Poisson, reglages: Reglages, vue: Mat4, projection: Mat4, angleQueue: number, largeur: number, hauteur: number) {
    const ecran = (p: Vec3): Point => {
      const [x, y, z] = transformer(vue, p, 1);
      return [((projection[0] * x) / -z + 1) * 0.5 * largeur, (1 - (projection[5] * y) / -z) * 0.5 * hauteur];
    };
    // Cosinus entre la normale et la direction de la caméra : positif si la partie lui fait face
    const face = ({ position, normale }: Ancre) => {
      const q = transformer(vue, position, 1), n = transformer(vue, normale, 0);
      return -(n[0] * q[0] + n[1] * q[1] + n[2] * q[2]) / (Math.hypot(...q) * Math.hypot(...n));
    };
    // Le poisson est symétrique : le trait vise le flanc tourné vers la caméra
    const flanc = (a: Ancre): [Vec3, boolean] => {
      const oppose: Ancre = {
        position: [a.position[0], a.position[1], -a.position[2]],
        normale: [a.normale[0], a.normale[1], -a.normale[2]],
      };
      const choix = face(a) >= face(oppose) ? a : oppose;
      return [choix.position, face(choix) > -0.2]; // de profil, la bouche dépasse encore
    };

    const a = poisson.ancres;
    // Marge de 30 px : pas d'hésitation quand le poisson est vu de face
    const versDroite = ecran(a.bouche.position)[0] - ecran([0, -LONGUEUR / 2, 0])[0];
    if (this.retournee ? versDroite < -30 : versDroite > 30) this.retourner();

    const caudale: Vec3 = transformer(modeleCaudale(angleQueue), [-0.12, 0.7, 0], 1);
    const cibles: Record<string, [Vec3, boolean]> = {
      corps: flanc(a.corps),
      ecailles: flanc(a.ecailles),
      tete: flanc(a.tete),
      oeil: flanc(a.oeil),
      bouche: flanc(a.bouche),
      dorsale: [a.dorsale, true],
      caudale: [caudale, true],
    };

    for (const [nom, [position, vu]] of Object.entries(cibles)) {
      const b = this.boites.get(nom);
      if (!b) continue;
      const [x, y] = ecran(position);
      // Une tablette souligne l'étiquette du côté de la pièce, puis le trait part de son bout le plus proche
      const yTablette = y > b.y + b.h / 2 ? b.y + b.h + 3 : b.y - 3;
      const gauche = Math.abs(x - b.x) < Math.abs(x - b.x - b.l);
      const depart = gauche ? b.x : b.x + b.l, fin = gauche ? b.x + b.l : b.x;
      const trait = this.traits.get(nom)!;
      trait.setAttribute('d', `M${fin.toFixed(1)} ${yTablette.toFixed(1)}H${depart.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`);
      trait.classList.toggle('cache', !vu);
      const point = this.points.get(nom)!;
      point.setAttribute('cx', x.toFixed(1));
      point.setAttribute('cy', y.toFixed(1));
      point.classList.toggle('cache', !vu);
    }

    // Ligne de cote sous le ventre : le paramètre t le long du corps
    const bas = -(reglages.rVentre + 0.22);
    const enY = (t: number) => t * LONGUEUR - LONGUEUR / 2;
    const graduations = GRADUATIONS.map((t) => ({
      haut: ecran([-rayonCorps(reglages.rQueue, reglages.rVentre, t) - 0.07, enY(t), 0]),
      ligne: ecran([bas, enY(t), 0]),
      bout: ecran([bas - 0.07, enY(t), 0]),
    }));
    const [debut, , bout] = graduations;
    const lisible = Math.hypot(debut.ligne[0] - bout.ligne[0], debut.ligne[1] - bout.ligne[1]) > 90
      && Math.abs(debut.ligne[0] - bout.ligne[0]) > 60;
    this.cote.classList.toggle('efface', !lisible);
    this.graduations.forEach((g) => g.classList.toggle('efface', !lisible));
    if (!lisible) return;
    const xy = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;
    this.cote.setAttribute('d', graduations.map((g) => `M${xy(g.haut)}L${xy(g.bout)}`).join('') + `M${xy(debut.ligne)}L${xy(bout.ligne)}`);
    const sens = Math.sign(bout.ligne[0] - debut.ligne[0]);
    this.graduations.forEach((g, i) => {
      const [x, y] = graduations[i].bout;
      g.setAttribute('x', (x + (i === 1 ? -sens : i === 2 ? sens : 0) * 6).toFixed(1));
      g.setAttribute('y', (y + 15).toFixed(1));
    });
  }
}
