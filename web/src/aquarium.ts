// L'aquarium : le poisson de la planche, quelques autres, un fond de sable et les vingt cailloux du TP.
import { Banc, hasard } from './banc.ts';
import { ellipsoide, type Vec3 } from './geometrie.ts';
import { produit, rotationX, rotationY, rotationZ, transformer, translation, type Mat4 } from './matrices.ts';
import { construire, modeleCaudale, type Piece, type Poisson } from './poisson.ts';
import { compiler, envoyer, liberer, tracer, type Affichage, type Tampons } from './rendu.ts';

const MILIEU = 0.66;
export const CENTRE: Vec3 = [0, 2.35, 0];

const COMMUN = `#version 300 es
precision highp float;
uniform mat4 pv;
uniform vec3 oeil;
uniform float temps;
const vec3 SOLEIL = normalize(vec3(0.25, 1.0, 0.35));
const vec3 FOND = vec3(0.030, 0.205, 0.205), HAUT = vec3(0.33, 0.72, 0.66);
// Reflets de la surface sur le fond : des lignes claires qui se croisent et bougent
float reflets(vec2 q) {
  q = mod(q * 1.15, 6.2831853) - 250.0;
  vec2 i = q;
  float c = 1.0;
  for (int k = 0; k < 4; k++) {
    float t = temps * 0.55 * (1.0 - 3.5 / float(k + 1));
    i = q + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0 / length(vec2(q.x / (sin(i.x + t) / 0.005), q.y / (cos(i.y + t) / 0.005)));
  }
  c = 1.17 - pow(c / 4.0, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}
vec3 eau(vec3 direction) {
  return mix(FOND, HAUT, smoothstep(-0.15, 0.95, direction.y) * 0.85);
}
vec3 dansEau(vec3 c, vec3 p) {
  vec3 v = p - oeil;
  float d = length(v);
  c *= exp(-d * vec3(0.018, 0.008, 0.012)); // l'eau mange d'abord le rouge
  return mix(eau(v / d), c, exp(-pow(d * 0.054, 2.4)));
}
float bruit(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  #define H(a) fract(sin(dot(a, vec2(127.1, 311.7))) * 43758.5453)
  return mix(mix(H(i), H(i + vec2(1, 0)), f.x), mix(H(i + vec2(0, 1)), H(i + vec2(1, 1)), f.x), f.y);
}
`;

const POISSON_S = `${COMMUN}
layout(location = 0) in vec3 position;
layout(location = 1) in vec3 normale;
layout(location = 2) in vec2 uv;
layout(location = 3) in vec4 copie;
uniform mat4 monde, modele;
uniform float phase, ampleur, taillePoint;
out vec3 p, n;
out vec2 st;
void main() {
  vec3 q = (modele * vec4(position * copie.w + copie.xyz, 1.0)).xyz;
  vec3 m = mat3(modele) * normale;
  // Une onde part de la tête et grandit vers la queue
  float s = max(0.0, 1.0 - q.y), a = ampleur * (0.03 + 0.05 * s * s), w = 1.7 * s - phase;
  q.z += a * sin(w);
  float pente = -(ampleur * 0.1 * s * sin(w) + a * 1.7 * cos(w));
  m = normalize(vec3(m.x, m.y - pente * m.z, m.z));
  vec4 g = monde * vec4(q, 1.0);
  p = g.xyz;
  n = mat3(monde) * m;
  st = uv;
  gl_Position = pv * g;
  gl_PointSize = taillePoint;
}`;

const POISSON_F = `${COMMUN}
in vec3 p, n;
in vec2 st;
uniform vec3 couleur;
uniform bool texturee, deuxCotes;
uniform sampler2D ecailles;
out vec4 sortie;
void main() {
  vec3 N = normalize(n), V = normalize(oeil - p);
  if (deuxCotes ? dot(N, V) < 0.0 : !gl_FrontFacing) N = -N;
  vec3 c = couleur;
  if (texturee) c *= texture(ecailles, st).rgb * 1.25;
  float d = max(dot(N, SOLEIL), 0.0), ciel = 0.5 + 0.5 * N.y;
  float r = pow(max(dot(N, normalize(SOLEIL + V)), 0.0), 60.0);
  float bord = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 lumiere = mix(vec3(0.26, 0.30, 0.30), vec3(0.62, 0.66, 0.62), ciel) + d * vec3(1.0, 0.90, 0.72);
  lumiere += reflets(p.xz + p.y * 0.3) * max(N.y, 0.0) * 0.9;
  c = c * lumiere + 0.45 * r * vec3(1.0, 1.0, 0.9) + bord * HAUT * 0.25;
  sortie = vec4(dansEau(c, p), 1.0);
}`;

// Sable et cailloux
const SOL_S = `${COMMUN}
layout(location = 0) in vec3 position;
layout(location = 1) in vec3 normale;
layout(location = 3) in vec4 copie;
uniform bool caillou;
out vec3 p, n;
flat out float grain;
float relief(vec2 q) {
  return 0.55 * bruit(q * 0.32) + 0.03 * sin(q.x * 5.0 + 3.0 * bruit(q * 0.7)) - 0.3;
}
void main() {
  grain = fract(copie.x * 7.31 + copie.z * 3.17);
  if (caillou) {
    vec3 q = position;
    float k = 1.0 + 0.34 * (bruit(q.xy * 1.7 + copie.x * 9.0) + bruit(q.zy * 1.7 + copie.z * 9.0) - 1.0);
    q *= k * vec3(1.0, 0.62, 0.85 + 0.3 * grain);
    float a = grain * 6.28;
    mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a));
    q.xz = r * q.xz;
    p = q * copie.w + vec3(copie.x, relief(copie.xz) + 0.18 * copie.w, copie.z);
    n = normalize(normale * vec3(1.0, 1.6, 1.0));
    n.xz = r * n.xz;
  } else {
    p = vec3(position.x, relief(position.xz), position.z);
    float e = 0.05;
    n = normalize(vec3(relief(p.xz - vec2(e, 0)) - relief(p.xz + vec2(e, 0)), 2.0 * e, relief(p.xz - vec2(0, e)) - relief(p.xz + vec2(0, e))));
  }
  gl_Position = pv * vec4(p, 1.0);
}`;

const SOL_F = `${COMMUN}
in vec3 p, n;
flat in float grain;
uniform bool caillou;
uniform vec4 ombres[12];
out vec4 sortie;
void main() {
  vec3 N = normalize(n);
  float g = bruit(p.xz * 42.0), t = bruit(p.xz * 6.0 + p.y * 9.0);
  vec3 c = vec3(0.74, 0.66, 0.47) * (0.80 + 0.22 * g + 0.12 * t);
  if (caillou) {
    c = mix(vec3(0.33, 0.35, 0.34), vec3(0.52, 0.42, 0.33), grain) * (0.65 + 0.5 * t + 0.15 * g);
    c = mix(c, vec3(0.20, 0.38, 0.22), smoothstep(0.45, 0.9, N.y * t * 1.5)); // un peu d'algue sur le dessus
  }
  float ombre = 1.0;
  for (int i = 0; i < 12; i++) {
    vec4 o = ombres[i]; // x, z, hauteur, taille
    if (o.w <= 0.0) continue;
    float rayon = o.w * (1.5 + 0.22 * o.z);
    float d = length(p.xz - o.xy) / rayon;
    ombre -= 0.62 * exp(-2.6 * d * d) / (1.0 + 0.35 * o.z);
  }
  if (caillou) ombre *= 0.55 + 0.45 * smoothstep(-0.1, 0.35, p.y + 0.1);
  vec3 lumiere = vec3(0.42, 0.45, 0.43) + max(ombre, 0.2) * (max(dot(N, SOLEIL), 0.0) * vec3(0.82, 0.74, 0.62) + 1.0 * reflets(p.xz) * max(N.y, 0.0));
  sortie = vec4(dansEau(c * lumiere, p), 1.0);
}`;

const ALGUE_S = `${COMMUN}
layout(location = 0) in vec3 position; // x : largeur, y : hauteur, de 0 à 1
layout(location = 3) in vec4 copie;    // pied x, z, hauteur, phase
out vec3 p, n;
out float h;
void main() {
  h = position.y;
  float a = copie.w, large = 0.085 * (1.0 - 0.75 * h * h) * (0.8 + 0.2 * sin(h * 26.0 + a));
  vec2 face = vec2(cos(a), sin(a));
  vec2 pli = vec2(sin(temps * 0.8 + a + h * 2.6), cos(temps * 0.6 + a * 1.7 + h * 2.1)) * 0.38 * h * h * copie.z * 0.4;
  float tour = h * 2.4 + a;
  face = vec2(cos(tour), sin(tour));
  p = vec3(copie.x + face.x * position.x * large + pli.x, copie.z * h - 0.15, copie.y + face.y * position.x * large + pli.y);
  n = normalize(vec3(-face.y, 0.25, face.x));
  gl_Position = pv * vec4(p, 1.0);
}`;
const ALGUE_F = `${COMMUN}
in vec3 p, n;
in float h;
out vec4 sortie;
void main() {
  vec3 N = normalize(n);
  if (dot(N, oeil - p) < 0.0) N = -N;
  vec3 c = mix(vec3(0.07, 0.20, 0.10), vec3(0.42, 0.56, 0.16), h);
  float travers = max(dot(-N, SOLEIL), 0.0);
  c *= 0.45 + 0.75 * max(dot(N, SOLEIL), 0.0) + 0.5 * travers + 0.6 * reflets(p.xz + p.y * 0.4) * h;
  sortie = vec4(dansEau(c * 1.25, p), 1.0);
}`;

// Bulles, poussières et nourriture : des points
const POINT_S = `${COMMUN}
layout(location = 0) in vec4 grain; // x, y, z, hasard
uniform int sorte;
uniform float echelle;
out float k;
flat out int s;
void main() {
  vec3 p = grain.xyz;
  k = 1.0;
  float t = 0.02;
  if (sorte == 0) { // bulles : montent par bouffées
    float v = fract(grain.y + temps * (0.10 + 0.05 * grain.w));
    float bouffee = step(0.45, bruit(vec2(floor(grain.y + temps * (0.10 + 0.05 * grain.w)), grain.x * 3.0)));
    p = vec3(grain.x + 0.10 * sin(temps * 3.0 + grain.w * 40.0) * v, v * 6.3, grain.z + 0.08 * cos(temps * 2.3 + grain.w * 30.0) * v);
    t = 0.035 + 0.05 * grain.w + 0.03 * v;
    k = bouffee * smoothstep(0.0, 0.05, v) * smoothstep(1.0, 0.9, v);
  } else if (sorte == 1) {
    p += 0.3 * vec3(sin(temps * 0.2 + grain.w * 20.0), sin(temps * 0.13 + grain.w * 9.0), cos(temps * 0.17 + grain.w * 13.0));
    t = 0.014 + 0.012 * grain.w;
    k = 0.35;
  } else t = 0.075;
  s = sorte;
  gl_Position = pv * vec4(p, 1.0);
  gl_PointSize = max(1.0, t * echelle / gl_Position.w);
}`;
const POINT_F = `${COMMUN}
in float k;
flat in int s;
out vec4 sortie;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r = length(q);
  if (r > 1.0 || k < 0.01) discard;
  if (s == 0) {
    float eclat = smoothstep(0.35, 0.0, length(q - vec2(-0.35, -0.4)));
    float a = (0.10 + 0.65 * smoothstep(0.55, 0.95, r)) * smoothstep(1.0, 0.92, r) + 0.8 * eclat;
    sortie = vec4(vec3(0.82, 0.97, 0.94) * a * k, a * k);
  } else if (s == 1) {
    float a = (1.0 - r) * k;
    sortie = vec4(vec3(0.75, 0.92, 0.86) * a, a);
  } else sortie = vec4(vec3(0.80, 0.42, 0.18) * (1.0 - 0.45 * r), 1.0);
}`;

const PLEIN_S = `${COMMUN}
out vec2 q;
void main() {
  q = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0;
  gl_Position = vec4(q, 0.9999, 1.0);
}`;
const PLEIN_F = `${COMMUN}
in vec2 q;
uniform vec3 rayonX, rayonY, rayonZ;
uniform bool rais;
out vec4 sortie;
void main() {
  vec3 d = normalize(rayonZ + q.x * rayonX + q.y * rayonY);
  if (!rais) { sortie = vec4(eau(d), 1.0); return; }
  // Rais de lumière : des bandes obliques, plus fortes près de la surface
  float a = q.x * 2.1 + (1.0 - q.y) * 0.42 + dot(rayonX, vec3(1.0)) * 0.2 + atan(rayonZ.x, -rayonZ.z) * 2.0;
  float b = bruit(vec2(a * 2.2, temps * 0.10)) * bruit(vec2(a * 5.1 + 7.0, temps * 0.16));
  float f = smoothstep(0.16, 0.62, b) * smoothstep(-0.95, 1.0, q.y) * 0.34;
  sortie = vec4(vec3(0.66, 0.95, 0.84) * f, 0.0);
}`;

interface Espece {
  poisson: Poisson;
  teintes: Partial<Record<string, Vec3>>;
  pieces: { piece: Piece; tampons: Tampons }[];
}

const TEINTES: Espece['teintes'][] = [
  {},
  { corps: [1.0, 0.50, 0.06], tete: [1.0, 0.74, 0.16] },
  { corps: [0.16, 0.42, 0.92], tete: [1.0, 0.36, 0.26] },
];

const echelle = (k: number): Mat4 => [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1];

type Programme = { p: WebGLProgram; u: (nom: string) => WebGLUniformLocation | null };

export class Aquarium {
  readonly banc = new Banc([
    { espece: 0, nombre: 1, taille: 0.74 },
    { espece: 1, nombre: 5, taille: 0.29 },
    { espece: 2, nombre: 3, taille: 0.37 },
  ]);
  private especes: Espece[];
  private gl: WebGL2RenderingContext;
  private programmes: Record<'poisson' | 'sol' | 'algue' | 'point' | 'plein', Programme>;
  private sable: Tampons;
  private cailloux: Tampons;
  private algues: Tampons;
  private bulles: { vao: WebGLVertexArrayObject; n: number };
  private poussieres: { vao: WebGLVertexArrayObject; n: number };
  private nourriture: { vao: WebGLVertexArrayObject; tampon: WebGLBuffer };
  private vide: WebGLVertexArrayObject;
  private inverse: { oeil: Vec3; base: Vec3[] } = { oeil: [0, 0, 0], base: [] };

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    const programme = (s: string, f: string): Programme => {
      const p = compiler(gl, s, f);
      const lieux = new Map<string, WebGLUniformLocation | null>();
      return { p, u: (nom) => (lieux.has(nom) || lieux.set(nom, gl.getUniformLocation(p, nom)), lieux.get(nom)!) };
    };
    this.programmes = {
      poisson: programme(POISSON_S, POISSON_F), sol: programme(SOL_S, SOL_F), algue: programme(ALGUE_S, ALGUE_F),
      point: programme(POINT_S, POINT_F), plein: programme(PLEIN_S, PLEIN_F),
    };
    this.especes = [null, { pas: 4, rVentre: 0.5, rQueue: 0.06 }, { pas: 4, rVentre: 0.88, rQueue: 0.09 }].map((r, i) => {
      const poisson = construire(r ?? { pas: 6, rVentre: 0.7, rQueue: 0.05 });
      return { poisson, teintes: TEINTES[i], pieces: this.preparer(poisson, i) };
    });

    const alea = hasard(42);
    const surface = (l: number, c: number, x: number, z: number, y = 0) => ({
      lignes: l + 1, colonnes: c + 1,
      sommets: Array.from({ length: (l + 1) * (c + 1) }, (_, i) => {
        const a = (i % (c + 1)) / c, b = Math.floor(i / (c + 1)) / l;
        return { position: (y ? [2 * a - 1, b, 0] : [(2 * a - 1) * x, 0, (2 * b - 1) * z]) as Vec3, normale: [0, 1, 0] as Vec3, u: a, v: b };
      }),
    });
    const piece = (maillage: Piece['maillage'], instances?: Piece['instances']): Piece => ({ nom: '', maillage, couleur: [1, 1, 1], modele: translation(0, 0, 0), instances });
    this.sable = envoyer(gl, piece(surface(110, 150, 20, 14)));
    // Vingt, comme dans le programme ; écartés du centre pour laisser la place de nager
    const pierres: Piece['instances'] = [];
    while (pierres.length < 20) {
      const x = (2 * alea() - 1) * 7.5, z = -5 + alea() * 7.6, r = 0.16 + 0.75 * alea() ** 2.2;
      if (z > 0.8 && r > 0.45) continue;
      if (pierres.some((o) => Math.hypot(o[0] - x, o[2] - z) < (o[3] + r) * 0.8)) continue;
      pierres.push([x, 0, z, r]);
    }
    this.cailloux = envoyer(gl, piece(ellipsoide(1, 1, 1, 18), pierres));
    const touffes = [[-6.4, -2.6, 13], [-4.6, -4.4, 10], [5.9, -3.2, 14], [3.4, -5.2, 9], [7.2, 0.2, 8], [-7.6, 0.6, 8]];
    const brins = touffes.flatMap(([x, z, n]) =>
      Array.from({ length: n }, (): [number, number, number, number] => [x + (alea() - 0.5) * 1.5, z + (alea() - 0.5) * 1.1, 1.6 + 2.9 * alea(), alea() * 6.28]));
    this.algues = envoyer(gl, piece(surface(28, 1, 1, 1, 1), brins));

    const sources = pierres.filter((o) => o[2] < 0.5).slice(0, 4);
    this.bulles = this.points(sources.flatMap((o) => Array.from({ length: 11 }, () => [o[0], alea(), o[2], alea()]).flat()));
    this.poussieres = this.points(Array.from({ length: 170 }, () => [(alea() - 0.5) * 15, alea() * 5.5, (alea() - 0.5) * 11, alea()]).flat());
    const { vao, tampon } = this.points(new Array(60 * 4).fill(0), gl.DYNAMIC_DRAW);
    this.nourriture = { vao, tampon };
    this.vide = gl.createVertexArray();
  }

  private points(donnees: number[], usage: number = this.gl.STATIC_DRAW) {
    const { gl } = this;
    const vao = gl.createVertexArray(), tampon = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(donnees), usage);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return { vao, tampon, n: donnees.length / 4 };
  }

  /** De loin, les écailles se contentent de sphères plus grossières. */
  private preparer(poisson: Poisson, espece: number) {
    const grain = ellipsoide(1, 1, 1, espece ? 4 : 7);
    return poisson.pieces.map((p) => {
      const piece = p.nom === 'ecailles' ? { ...p, maillage: grain } : p;
      return { piece, tampons: envoyer(this.gl, piece) };
    });
  }

  /** Le grand poisson prend la forme réglée par les curseurs. */
  charger(poisson: Poisson) {
    const e = this.especes[0];
    for (const { tampons } of e.pieces) liberer(this.gl, tampons);
    Object.assign(e, { poisson, pieces: this.preparer(poisson, 0) });
  }

  /** Point du bassin visé, à la distance du centre ; x et y entre -1 et 1. */
  viser(x: number, y: number): Vec3 {
    const { oeil, base: [bx, by, bz] } = this.inverse;
    const d = [0, 1, 2].map((i) => bz[i] + x * bx[i] + y * by[i]);
    const loin = Math.hypot(...oeil.map((o, i) => o - CENTRE[i]));
    return oeil.map((o, i) => o + d[i] * loin) as Vec3;
  }

  dessiner(o: {
    projection: Mat4; lacet: number; tangage: number; distance: number; champ: number; aspect: number;
    temps: number; affichage: Affichage; ecailles: boolean; densite: number;
  }) {
    const { gl } = this;
    const retour = produit(rotationY(-o.lacet), rotationX(-o.tangage));
    const recul = transformer(retour, [0, 0, o.distance], 0);
    const oeil = CENTRE.map((c, i) => c + recul[i]) as Vec3;
    oeil[1] = Math.max(0.7, oeil[1]);
    const pv = produit(o.projection, rotationX(o.tangage), rotationY(o.lacet), translation(-oeil[0], -oeil[1], -oeil[2]));
    const t = Math.tan((o.champ * Math.PI) / 360);
    const base = [transformer(retour, [t * o.aspect, 0, 0], 0), transformer(retour, [0, t, 0], 0), transformer(retour, [0, 0, -1], 0)];
    this.inverse = { oeil, base };

    const activer = ({ p, u }: Programme) => {
      gl.useProgram(p);
      gl.uniformMatrix4fv(u('pv'), false, pv);
      gl.uniform3fv(u('oeil'), oeil);
      gl.uniform1f(u('temps'), o.temps);
      return u;
    };
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const plein = (rais: boolean) => {
      const u = activer(this.programmes.plein);
      gl.uniform3fv(u('rayonX'), base[0]);
      gl.uniform3fv(u('rayonY'), base[1]);
      gl.uniform3fv(u('rayonZ'), base[2]);
      gl.uniform1i(u('rais'), rais ? 1 : 0);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(this.vide);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
    };
    plein(false);

    let u = activer(this.programmes.sol);
    const ombres = new Float32Array(48);
    this.banc.nageurs.forEach((n, i) => ombres.set([n.position[0], n.position[2], n.position[1], n.taille], i * 4));
    gl.uniform4fv(u('ombres'), ombres);
    gl.uniform1i(u('caillou'), 0);
    tracer(gl, this.sable, 'faces');
    gl.uniform1i(u('caillou'), 1);
    tracer(gl, this.cailloux, 'faces');
    activer(this.programmes.algue);
    tracer(gl, this.algues, 'faces');

    u = activer(this.programmes.poisson);
    gl.uniform1f(u('taillePoint'), 1.6 * o.densite);
    for (const n of this.banc.nageurs) {
      const { pieces, teintes } = this.especes[n.espece];
      const [cx, cy, cz] = n.cap;
      gl.uniformMatrix4fv(u('monde'), false, produit(
        translation(...n.position),
        rotationY((Math.atan2(cz, -cx) * 180) / Math.PI), // la tête regarde vers -x
        rotationZ((-Math.asin(cy) * 180) / Math.PI),
        echelle(n.taille),
        rotationZ(90),
        translation(0, MILIEU, 0),
      ));
      gl.uniform1f(u('phase'), n.phase);
      gl.uniform1f(u('ampleur'), 0.75 + 0.35 * n.vitesse);
      for (const { piece, tampons } of pieces) {
        if (piece.nom === 'ecailles' && !o.ecailles) continue;
        const contour = piece.texture && piece.plate && o.affichage !== 'faces';
        gl.uniformMatrix4fv(u('modele'), false, piece.nom === 'caudale' ? modeleCaudale(0) : piece.modele);
        gl.uniform3fv(u('couleur'), contour ? [0.9, 0.65, 0.4] : (teintes[piece.nom] ?? piece.couleur));
        gl.uniform1i(u('texturee'), piece.texture && !contour ? 1 : 0);
        gl.uniform1i(u('deuxCotes'), piece.plate || o.affichage !== 'faces' ? 1 : 0);
        tracer(gl, tampons, o.affichage);
      }
    }

    // Ce qui est transparent, sans écrire la profondeur
    u = activer(this.programmes.point);
    gl.uniform1f(u('echelle'), gl.drawingBufferHeight / t);
    const { miettes } = this.banc;
    if (miettes.length) {
      gl.bindVertexArray(this.nourriture.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.nourriture.tampon);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(miettes.flatMap((m) => [...m.position, 0])));
      gl.uniform1i(u('sorte'), 2);
      gl.drawArrays(gl.POINTS, 0, miettes.length);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    [this.bulles, this.poussieres].forEach(({ vao, n }, i) => {
      gl.uniform1i(u('sorte'), i);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.POINTS, 0, n);
    });
    plein(true);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
}
