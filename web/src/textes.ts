// Textes de la page en deux langues. Le français est écrit dans index.html ; ce fichier
// donne l'anglais de chaque élément marqué data-t, et les textes que le programme change.

export type Langue = 'fr' | 'en';

export const LOCALES: Record<Langue, string> = { fr: 'fr-FR', en: 'en-GB' };

const estLangue = (l: unknown): l is Langue => l === 'fr' || l === 'en';

/** L'adresse (?lang=en) passe avant le choix gardé, puis viennent les langues du navigateur ; à défaut, l'anglais. */
export function choisirLangue(adresse: string | null, gardee: string | null, navigateur: readonly string[]): Langue {
  if (estLangue(adresse)) return adresse;
  if (estLangue(gardee)) return gardee;
  return navigateur.map((l) => l.slice(0, 2).toLowerCase()).find(estLangue) ?? 'en';
}

export const ANGLAIS: Record<string, string> = {
  titrePage: "3D Fish: an OpenGL lab's geometry, in the browser",
  description: 'A 3D aquarium computed from a few formulas: feed the fish, reshape your own, see the formula behind each part. A TypeScript and WebGL 2 port of a C++ and OpenGL lab.',
  titre: '3D Fish',
  vue: 'View',
  vueAquarium: 'Aquarium',
  vueFormules: 'Formulas',

  oeil: 'Eye',
  oeilFormule: 'sphere, ρ = 0.15',
  dorsale: 'Dorsal fin',
  dorsaleFormule: 'h(u) = 0.5 sin πu',
  ecailles: 'Scales',
  ecaillesFormule: 'ρ(t) = 0.05 (1 − t/2)',
  bouche: 'Mouth',
  boucheFormule: '40 cylinders',
  tete: 'Head',
  corps: 'Body',
  caudale: 'Tail fin',
  caudaleFormule: 'θ = 30° sin 1.5τ',

  rapprocher: 'Zoom in',
  eloigner: 'Zoom out',
  repliImage: 'The fish drawn by the original program',
  repli: 'The interactive view needs WebGL 2, which this browser does not provide. Here is a screenshot of the original program.',

  reglages: 'Settings',
  affichage: 'Display',
  faces: 'Faces',
  fil: 'Wireframe',
  sommets: 'Vertices',
  facettes: 'Facets around the body',
  ventre: 'Belly radius',
  queue: 'Tail radius',
  caseEcailles: 'Scales',
  animation: 'Animation',
  nourrir: 'Feed',
  retablir: 'Reset',

  origineImage: 'Window of the C++ program: the fish above a bed of pebbles, on a light blue background',
  origineTitre: 'From the C++ lab to this page',
  origineTexte: 'The fish began as a computer graphics lab, written in C++. The picture shows its window. This page reuses its geometry: a test compares its vertices and normals with those the program computes.',
  colonneOrigine: 'Original program',
  colonnePage: 'This page',
  langage: 'Language',
  dessin: 'Drawing',
  dessinOrigine: 'fixed-function pipeline, no shaders',
  dessinPage: 'hand-written shaders, no library',
  eclairage: 'Lighting',
  eclairageOrigine: 'Blinn-Phong computed per vertex',
  eclairagePage: 'Blinn-Phong computed per pixel',
  forme: 'Shape',
  formeOrigine: 'fixed in the code',
  formePage: 'adjustable, the head follows the body',
  nage: 'Swimming',
  nageOrigine: 'back and forth, without turning round',
  nagePage: 'nine fish that avoid each other and come to eat',
  decor: 'Scenery',
  decorOrigine: 'twenty pebbles',
  decorPage: 'twenty pebbles, sand and seaweed',
  touches: "The program's keys work here too, once the fish is selected: <kbd>p</kbd> <kbd>f</kbd> <kbd>s</kbd> for the display, <kbd>m</kbd> to swim (in the aquarium, it feeds the fish), <kbd>z</kbd> <kbd>Z</kbd> to zoom, and the arrow keys.",
  source: 'View the source code on GitHub',
};

const francais = {
  consigneAquarium: "Le grand poisson est le vôtre : changez sa forme avec les curseurs. Touchez l'eau pour les nourrir.",
  consignePlanche: "Chaque partie du poisson vient d'une formule. Faites-le pivoter, puis changez son profil.",
  toileAquarium: 'Aquarium en 3D : un grand poisson violet et turquoise, huit plus petits, des algues et des cailloux. Les flèches déplacent le regard, Entrée nourrit les poissons.',
  toilePlanche: "Poisson en 3D : corps violet couvert d'écailles, tête turquoise. Les flèches du clavier le font pivoter.",
  nager: 'Faire nager',
  arreter: 'Arrêter la nage',
  demiAxes: 'demi-axes',
  separateur: ' ; ', // la virgule est déjà celle des décimales
};

export const MESSAGES: Record<Langue, typeof francais> = {
  fr: francais,
  en: {
    consigneAquarium: 'The big fish is yours: reshape it with the sliders. Touch the water to feed them all.',
    consignePlanche: 'Each part of the fish comes from a formula. Turn it around, then change its profile.',
    toileAquarium: '3D aquarium: one big purple and turquoise fish, eight smaller ones, seaweed and pebbles. The arrow keys move the view, Enter feeds the fish.',
    toilePlanche: '3D fish: purple body covered in scales, turquoise head. The arrow keys turn it.',
    nager: 'Start swimming',
    arreter: 'Stop swimming',
    demiAxes: 'semi-axes',
    separateur: ', ',
  },
};
