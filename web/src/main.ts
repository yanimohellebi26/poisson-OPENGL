import '@fontsource-variable/sofia-sans-condensed';
import '@fontsource-variable/sofia-sans-extra-condensed';
import './style.css';

import urlEcailles from './images/ecailles.webp';
import { hsvVersRgb } from './geometrie.ts';
import { Aquarium } from './aquarium.ts';
import { perspective, produit, rotationX, rotationY, rotationZ, translation, type Mat4 } from './matrices.ts';
import { Planche } from './planche.ts';
import { construire, DEFAUT, modeleCaudale, type Reglages } from './poisson.ts';
import { Rendu, type Affichage } from './rendu.ts';
import { ANGLAIS, choisirLangue, LOCALES, MESSAGES, type Langue } from './textes.ts';

const $ = <T extends Element>(s: string) => document.querySelector<T>(s)!;

const figure = $<HTMLElement>('.figure');
const toile = $<HTMLCanvasElement>('canvas');
const boutonLangue = $<HTMLButtonElement>('.langue');
const boutonNage = $<HTMLButtonElement>('#nage');
const caseAnimation = $<HTMLInputElement>('#animation');
const caseEcailles = $<HTMLInputElement>('#ecailles');
const curseurs = {
  pas: $<HTMLInputElement>('#facettes'),
  rVentre: $<HTMLInputElement>('#ventre'),
  rQueue: $<HTMLInputElement>('#queue'),
};

const CHAMP = 45;
const MILIEU = 0.66; // ramène le milieu du poisson à l'origine, pour qu'il pivote sur lui-même
const VUE = { anglex: 28, angley: 14, zoom: 1 };
const REGARD = { lacet: -14, tangage: 9 }; // la caméra de l'aquarium
const ZOOM_MIN = 0.4, ZOOM_MAX = 2.5;

type Vue = 'aquarium' | 'planche';
const etat = { vue: 'aquarium' as Vue, ...VUE, ...REGARD, affichage: 'faces' as Affichage, nage: false, x: 0, sens: 1, cap: 0 };
let langue: Langue = 'fr'; // celle d'index.html, avant le choix fait au démarrage
let reglages: Reglages = { ...DEFAUT };
let poisson = construire(reglages);
let largeur = 1, hauteur = 1;
let secondes = 0; // horloge de l'animation, arrêtée avec elle

const planche = new Planche(figure);

function bornerZoom(z: number) {
  etat.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
}

// --- Réglages ---

function lireReglages() {
  reglages = {
    pas: curseurs.pas.valueAsNumber / 6,
    rVentre: curseurs.rVentre.valueAsNumber,
    rQueue: curseurs.rQueue.valueAsNumber,
  };
  for (const c of Object.values(curseurs))
    c.closest('label')!.querySelector('output')!.textContent = c.valueAsNumber.toLocaleString(LOCALES[langue]);
  poisson = construire(reglages);
  rendu?.charger(poisson.pieces);
  aquarium?.charger(poisson);
  planche.formules(reglages, poisson, langue);
}

// --- Langue ---

const marques = [...document.querySelectorAll<HTMLElement>('[data-t]')].map((element) => {
  const attribut = element.dataset.tAttr;
  return { element, attribut, fr: attribut ? element.getAttribute(attribut)! : element.innerHTML, en: ANGLAIS[element.dataset.t!] };
});

/** Les textes qui dépendent aussi de la vue ou de la nage. */
function ecrireMessages() {
  const m = MESSAGES[langue], bassin = etat.vue === 'aquarium';
  $('#consigne').textContent = bassin ? m.consigneAquarium : m.consignePlanche;
  toile.setAttribute('aria-label', bassin ? m.toileAquarium : m.toilePlanche);
  boutonNage.textContent = etat.nage ? m.arreter : m.nager;
}

function traduire(l: Langue) {
  langue = l;
  document.documentElement.lang = l;
  for (const { element, attribut, ...texte } of marques) {
    if (attribut) element.setAttribute(attribut, texte[l]);
    else element.innerHTML = texte[l];
  }
  boutonLangue.textContent = l === 'fr' ? 'English' : 'Français';
  boutonLangue.lang = l === 'fr' ? 'en' : 'fr';
  ecrireMessages();
  lireReglages(); // nombres et formules, avec la virgule ou le point
}

function langueGardee() {
  try {
    return localStorage.getItem('langue');
  } catch {
    return null; // stockage refusé par le navigateur
  }
}

boutonLangue.addEventListener('click', () => {
  traduire(langue === 'fr' ? 'en' : 'fr');
  try {
    localStorage.setItem('langue', langue);
  } catch { /* le choix vaut alors pour cette visite */ }
  const adresse = new URL(location.href);
  if (!adresse.searchParams.has('lang')) return;
  adresse.searchParams.set('lang', langue); // sinon l'adresse l'emporterait au rechargement
  history.replaceState(null, '', adresse);
});

// --- Vues ---

function choisirVue(v: Vue) {
  etat.vue = v;
  $<HTMLInputElement>(`input[name=vue][value=${v}]`).checked = true;
  document.documentElement.dataset.vue = v;
  ecrireMessages();
  history.replaceState(null, '', v === 'planche' ? '#planche' : location.pathname + location.search);
  if (v === 'planche') planche.mesurer();
}

/** Tourne le poisson de la planche, ou le regard dans l'aquarium, qui reste au-dessus du sable. */
function tourner(dx: number, dy: number) {
  if (etat.vue === 'planche') {
    etat.anglex += dx;
    etat.angley += dy;
  } else {
    etat.lacet = Math.min(55, Math.max(-55, etat.lacet + dx * 0.5));
    etat.tangage = Math.min(32, Math.max(-4, etat.tangage + dy * 0.5));
  }
}

function nourrir(x = (Math.random() - 0.5) * 0.9, y = 0.55) {
  aquarium?.banc.nourrir(aquarium.viser(x, y));
  if (!caseAnimation.checked) caseAnimation.checked = true;
}

function choisirAffichage(a: Affichage) {
  etat.affichage = a;
  $<HTMLInputElement>(`input[name=affichage][value=${a}]`).checked = true;
}

function basculerNage() {
  etat.nage = !etat.nage;
  if (etat.nage) caseAnimation.checked = true;
  boutonNage.setAttribute('aria-pressed', String(etat.nage));
  ecrireMessages();
}

for (const c of Object.values(curseurs)) c.addEventListener('input', lireReglages);
for (const r of document.querySelectorAll<HTMLInputElement>('input[name=affichage]'))
  r.addEventListener('change', () => choisirAffichage(r.value as Affichage));
boutonNage.addEventListener('click', basculerNage);
for (const r of document.querySelectorAll<HTMLInputElement>('input[name=vue]'))
  r.addEventListener('change', () => choisirVue(r.value as Vue));
$('#nourrir').addEventListener('click', () => nourrir());
$('#plus').addEventListener('click', () => bornerZoom(etat.zoom * 1.2));
$('#moins').addEventListener('click', () => bornerZoom(etat.zoom / 1.2));
$('#retablir').addEventListener('click', () => {
  curseurs.pas.valueAsNumber = DEFAUT.pas * 6;
  curseurs.rVentre.valueAsNumber = DEFAUT.rVentre;
  curseurs.rQueue.valueAsNumber = DEFAUT.rQueue;
  caseEcailles.checked = true;
  if (etat.nage) basculerNage();
  Object.assign(etat, VUE, REGARD, { x: 0, sens: 1, cap: 0 });
  choisirAffichage('faces');
  lireReglages();
});

// --- Souris, doigts et clavier ---

const doigts = new Map<number, { x: number; y: number }>();
let chemin = 0; // distance parcourue par le doigt : un appui sans glisser nourrit les poissons

toile.addEventListener('pointerdown', (e) => {
  toile.setPointerCapture(e.pointerId);
  chemin = doigts.size ? Infinity : 0;
  doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
});
toile.addEventListener('pointermove', (e) => {
  const avant = doigts.get(e.pointerId);
  if (!avant) return;
  const ici = { x: e.clientX, y: e.clientY };
  if (doigts.size === 1) {
    chemin += Math.hypot(ici.x - avant.x, ici.y - avant.y);
    tourner((ici.x - avant.x) * 0.5, (ici.y - avant.y) * 0.5);
  } else {
    // Deux doigts : l'écartement règle le zoom
    const autre = [...doigts].find(([id]) => id !== e.pointerId)![1];
    const d0 = Math.hypot(avant.x - autre.x, avant.y - autre.y);
    if (d0 > 0) bornerZoom((etat.zoom * Math.hypot(ici.x - autre.x, ici.y - autre.y)) / d0);
  }
  doigts.set(e.pointerId, ici);
});
for (const fin of ['pointerup', 'pointercancel'] as const)
  toile.addEventListener(fin, (e) => doigts.delete(e.pointerId));

toile.addEventListener('pointerup', (e) => {
  if (etat.vue !== 'aquarium' || chemin > 8) return;
  const b = toile.getBoundingClientRect();
  nourrir(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
});

toile.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const touches: Record<string, () => void> = {
    ArrowUp: () => tourner(0, 5),
    ArrowDown: () => tourner(0, -5),
    ArrowLeft: () => tourner(-5, 0),
    ArrowRight: () => tourner(5, 0),
    p: () => choisirAffichage('faces'),
    f: () => choisirAffichage('fil'),
    s: () => choisirAffichage('sommets'),
    m: () => (etat.vue === 'planche' ? basculerNage() : nourrir()),
    Enter: () => etat.vue === 'aquarium' && nourrir(),
    z: () => bornerZoom(etat.zoom * 1.1),
    Z: () => bornerZoom(etat.zoom / 1.1),
  };
  if (!touches[e.key]) return;
  e.preventDefault();
  touches[e.key]();
});

// --- Boucle d'affichage ---

function dimensionner() {
  const b = figure.getBoundingClientRect();
  largeur = b.width;
  hauteur = b.height;
  const densite = Math.min(devicePixelRatio, 2);
  toile.width = Math.round(largeur * densite);
  toile.height = Math.round(hauteur * densite);
  planche.mesurer();
}

/** Recule la caméra jusqu'à ce que le poisson et ses étiquettes tiennent dans la figure. */
function distance(aspect: number) {
  const tangente = Math.tan((CHAMP * Math.PI) / 360);
  const etroit = largeur < 700;
  return Math.max((etroit ? 1.9 : 1.75) / tangente, (etroit ? 2.12 : 2.9) / (tangente * aspect)) / etat.zoom;
}

function nager(dt: number, demiLargeur: number) {
  if (!etat.nage) return;
  // Même aller-retour que dans le programme, avec un demi-tour au bout, mais entre les étiquettes
  const butee = Math.min(5, Math.max(0.2, demiLargeur - 2.5));
  const capVise = etat.sens > 0 ? 0 : 180;
  if (etat.cap !== capVise) {
    const pas = 260 * dt;
    etat.cap = Math.abs(capVise - etat.cap) <= pas ? capVise : etat.cap + Math.sign(capVise - etat.cap) * pas;
    return;
  }
  etat.x += etat.sens * 1.6 * dt;
  if (etat.x * etat.sens > butee) etat.sens = -etat.sens;
}

let rendu: Rendu | null = null;
let aquarium: Aquarium | null = null;
let precedent = 0;

function image(maintenant: number) {
  requestAnimationFrame(image);
  const dt = Math.min((maintenant - precedent) / 1000, 0.1);
  precedent = maintenant;
  if (!rendu || !visible) return;

  const aspect = largeur / hauteur;
  const d = distance(aspect);
  if (etat.vue === 'aquarium') {
    if (caseAnimation.checked) {
      secondes += dt;
      aquarium?.banc.avancer(dt);
    }
    // Sur un écran étroit, reculer un peu plutôt que de ne montrer qu'un bout du bassin
    const recul = Math.min(10.5, Math.max(8.4, 10.5 / Math.sqrt(aspect))) / Math.sqrt(etat.zoom);
    aquarium?.dessiner({
      projection: perspective(CHAMP, aspect, 0.1, 100), champ: CHAMP, aspect, distance: recul,
      lacet: etat.lacet + 3 * Math.sin(secondes * 0.12), tangage: etat.tangage, temps: secondes,
      affichage: etat.affichage, ecailles: caseEcailles.checked, densite: toile.width / largeur,
    });
    return;
  }
  if (caseAnimation.checked) {
    secondes += dt;
    nager(dt, d * Math.tan((CHAMP * Math.PI) / 360) * aspect);
  }
  const angleQueue = 30 * Math.sin(secondes * 1.5);

  const projection = perspective(CHAMP, aspect, 0.1, 100);
  const vue: Mat4 = produit(
    translation(0, 0, -d),
    rotationX(etat.angley),
    rotationY(etat.anglex),
    translation(-etat.x, 0, 0), // la tête regarde vers -x
    rotationY(etat.cap),
    rotationZ(90),
    translation(0, MILIEU, 0),
  );
  rendu.dessiner({
    projection, vue,
    modeles: { caudale: modeleCaudale(angleQueue) },
    ambiance: hsvVersRgb((secondes / 20) % 1, 0.6, 0.5),
    affichage: etat.affichage,
    masquees: new Set(caseEcailles.checked ? [] : ['ecailles']),
    densite: toile.width / largeur,
  });
  planche.dessiner(poisson, reglages, vue, projection, angleQueue, largeur, hauteur);
}

// --- Démarrage ---

let visible = true;

async function demarrer() {
  const gl = toile.getContext('webgl2', { antialias: true, alpha: true });
  if (!gl) throw new Error('WebGL 2 indisponible');
  const texture = new Image();
  texture.src = urlEcailles;
  await texture.decode();

  const initialiser = () => {
    rendu = new Rendu(gl, texture);
    rendu.charger(poisson.pieces);
    aquarium = new Aquarium(gl);
    aquarium.charger(poisson);
  };
  initialiser();
  toile.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    rendu = aquarium = null;
  });
  toile.addEventListener('webglcontextrestored', initialiser);

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) caseAnimation.checked = false;
  new ResizeObserver(dimensionner).observe(figure);
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(figure);
  document.fonts.ready.then(() => planche.mesurer());
  dimensionner();
  choisirVue(location.hash === '#planche' ? 'planche' : 'aquarium');
  requestAnimationFrame(image);
}

traduire(choisirLangue(new URLSearchParams(location.search).get('lang'), langueGardee(), navigator.languages));
demarrer().catch((erreur) => {
  console.warn(erreur);
  document.documentElement.classList.add('sans-webgl');
});
