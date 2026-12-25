// Rendu WebGL 2 : mêmes lumières et mêmes matériaux que Poisson.cpp, mais Blinn-Phong
// est évalué à chaque pixel, là où le pipeline fixe l'évalue à chaque sommet.
import type { Maillage, Vec3 } from './geometrie.ts';
import { produit, type Mat4 } from './matrices.ts';
import type { Piece } from './poisson.ts';

export type Affichage = 'faces' | 'fil' | 'sommets';

const SOMMETS = `#version 300 es
layout(location = 0) in vec3 position;
layout(location = 1) in vec3 normale;
layout(location = 2) in vec2 uv;
layout(location = 3) in vec4 copie; // décalage, échelle
uniform mat4 vueModele, projection;
uniform float taillePoint;
out vec3 p, n;
out vec2 st;
void main() {
  vec4 q = vueModele * vec4(position * copie.w + copie.xyz, 1.0);
  p = q.xyz;
  n = mat3(vueModele) * normale; // rotations et translations seulement
  st = uv;
  gl_Position = projection * q;
  gl_PointSize = taillePoint;
}`;

const FRAGMENTS = `#version 300 es
precision highp float;
in vec3 p, n;
in vec2 st;
uniform vec3 couleur, ambiance; // ambiance : teinte de la seconde lumière
uniform bool texturee, deuxCotes;
uniform sampler2D ecailles;
out vec4 sortie;
void main() {
  vec3 N = normalize(n), V = normalize(-p);
  if (deuxCotes ? dot(N, V) < 0.0 : !gl_FrontFacing) N = -N;

  // Le soleil : directionnel, au-dessus et du côté de la caméra
  vec3 L = normalize(vec3(0.0, 1.0, 1.0));
  float diffus = max(dot(N, L), 0.0);
  float reflet = diffus > 0.0 ? pow(max(dot(N, normalize(L + V)), 0.0), 50.0) : 0.0;
  // La lumière d'ambiance : ponctuelle, au-dessus de la caméra
  float diffus2 = max(dot(N, normalize(vec3(0.0, 5.0, 0.0) - p)), 0.0);

  vec3 c = couleur * (0.4 + diffus * vec3(0.9, 0.8, 0.6) + diffus2 * ambiance)
         + 0.4 * reflet * vec3(1.0, 1.0, 0.8);
  c = min(c, 1.0);
  if (texturee) c *= texture(ecailles, st).rgb;
  sortie = vec4(c, 1.0);
}`;

export interface Tampons {
  vao: WebGLVertexArrayObject;
  objets: WebGLBuffer[];
  triangles: number;
  lignes: number;
  sommets: number;
  copies: number;
}

function indices({ lignes, colonnes }: Maillage) {
  const triangles: number[] = [], aretes: number[] = [];
  for (let l = 0; l < lignes; l++)
    for (let c = 0; c < colonnes; c++) {
      const i = l * colonnes + c;
      if (c + 1 < colonnes) aretes.push(i, i + 1);
      if (l + 1 < lignes) aretes.push(i, i + colonnes);
      if (c + 1 < colonnes && l + 1 < lignes)
        triangles.push(i, i + 1, i + colonnes + 1, i, i + colonnes + 1, i + colonnes);
    }
  return { triangles, aretes };
}

export function compiler(gl: WebGL2RenderingContext, sommets: string, fragments: string) {
  const programme = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, sommets], [gl.FRAGMENT_SHADER, fragments]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    gl.attachShader(programme, s);
  }
  gl.linkProgram(programme);
  return programme;
}

/** Envoie un maillage et ses copies à la carte graphique. */
export function envoyer(gl: WebGL2RenderingContext, { maillage, instances }: Piece): Tampons {
  const objets: WebGLBuffer[] = [];
  const tampon = (cible: number, donnees: Float32Array<ArrayBuffer> | Uint16Array<ArrayBuffer>) => {
    const b = gl.createBuffer();
    objets.push(b);
    gl.bindBuffer(cible, b);
    gl.bufferData(cible, donnees, gl.STATIC_DRAW);
  };
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  tampon(gl.ARRAY_BUFFER, new Float32Array(maillage.sommets.flatMap((s) => [...s.position, ...s.normale, s.u, s.v])));
  [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([lieu, taille, debut]) => {
    gl.enableVertexAttribArray(lieu);
    gl.vertexAttribPointer(lieu, taille, gl.FLOAT, false, 32, debut);
  });
  tampon(gl.ARRAY_BUFFER, new Float32Array((instances ?? [[0, 0, 0, 1]]).flat()));
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(3, 1);

  // Un seul tampon d'indices : les triangles, puis les arêtes du fil de fer
  const { triangles, aretes } = indices(maillage);
  tampon(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([...triangles, ...aretes]));
  gl.bindVertexArray(null);
  return {
    vao, objets, triangles: triangles.length, lignes: aretes.length,
    sommets: maillage.sommets.length, copies: instances?.length ?? 1,
  };
}

export function liberer(gl: WebGL2RenderingContext, tampons: Tampons) {
  gl.deleteVertexArray(tampons.vao);
  for (const o of tampons.objets) gl.deleteBuffer(o);
}

export function tracer(gl: WebGL2RenderingContext, t: Tampons, affichage: Affichage) {
  gl.bindVertexArray(t.vao);
  if (affichage === 'faces') gl.drawElementsInstanced(gl.TRIANGLES, t.triangles, gl.UNSIGNED_SHORT, 0, t.copies);
  else if (affichage === 'fil') gl.drawElementsInstanced(gl.LINES, t.lignes, gl.UNSIGNED_SHORT, t.triangles * 2, t.copies);
  else gl.drawArraysInstanced(gl.POINTS, 0, t.sommets, t.copies);
}

export class Rendu {
  private gl: WebGL2RenderingContext;
  private programme: WebGLProgram;
  private uniformes = new Map<string, WebGLUniformLocation | null>();
  private pieces: { piece: Piece; tampons: Tampons }[] = [];

  constructor(gl: WebGL2RenderingContext, texture: TexImageSource) {
    this.gl = gl;
    this.programme = compiler(gl, SOMMETS, FRAGMENTS);
    for (const u of ['vueModele', 'projection', 'taillePoint', 'couleur', 'ambiance', 'texturee', 'deuxCotes'])
      this.uniformes.set(u, gl.getUniformLocation(this.programme, u));

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0); // le fond est celui de la page
  }

  /** Envoie les maillages à la carte graphique, à la place des précédents. */
  charger(pieces: Piece[]) {
    const { gl } = this;
    for (const { tampons } of this.pieces) liberer(gl, tampons);
    this.pieces = pieces.map((piece) => ({ piece, tampons: envoyer(gl, piece) }));
  }

  dessiner(o: {
    projection: Mat4; vue: Mat4; modeles: Partial<Record<string, Mat4>>;
    ambiance: Vec3; affichage: Affichage; masquees: Set<string>; densite: number;
  }) {
    const { gl } = this;
    const u = (nom: string) => this.uniformes.get(nom)!;
    gl.useProgram(this.programme);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(u('projection'), false, o.projection);
    gl.uniform3fv(u('ambiance'), o.ambiance);
    gl.uniform1f(u('taillePoint'), 2 * o.densite);

    for (const { piece, tampons: t } of this.pieces) {
      if (o.masquees.has(piece.nom)) continue;
      gl.uniformMatrix4fv(u('vueModele'), false, produit(o.vue, o.modeles[piece.nom] ?? piece.modele));
      // Réduites à leur contour, les nageoires disparaîtraient dans le noir de la texture
      const contour = piece.texture && piece.plate && o.affichage !== 'faces';
      gl.uniform3fv(u('couleur'), contour ? [0.9, 0.65, 0.4] : piece.couleur);
      gl.uniform1i(u('texturee'), piece.texture && !contour ? 1 : 0);
      gl.uniform1i(u('deuxCotes'), piece.plate || o.affichage !== 'faces' ? 1 : 0);
      tracer(gl, t, o.affichage);
    }
  }
}
