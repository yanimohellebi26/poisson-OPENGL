// Matrices 4 × 4 rangées par colonnes, comme OpenGL. Angles en degrés, comme glRotatef.
import type { Vec3 } from './geometrie.ts';

export type Mat4 = number[];

const RAD = Math.PI / 180;

export function produit(...matrices: Mat4[]): Mat4 {
  return matrices.reduce((a, b) => {
    const r = new Array<number>(16).fill(0);
    for (let c = 0; c < 4; c++)
      for (let l = 0; l < 4; l++)
        for (let k = 0; k < 4; k++) r[c * 4 + l] += a[k * 4 + l] * b[c * 4 + k];
    return r;
  });
}

export function translation(x: number, y: number, z: number): Mat4 {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
}

export function rotationX(degres: number): Mat4 {
  const c = Math.cos(degres * RAD), s = Math.sin(degres * RAD);
  return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
}

export function rotationY(degres: number): Mat4 {
  const c = Math.cos(degres * RAD), s = Math.sin(degres * RAD);
  return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
}

export function rotationZ(degres: number): Mat4 {
  const c = Math.cos(degres * RAD), s = Math.sin(degres * RAD);
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

/** Équivalent de gluPerspective. */
export function perspective(champ: number, aspect: number, proche: number, loin: number): Mat4 {
  const f = 1 / Math.tan((champ * RAD) / 2);
  const p = 1 / (proche - loin);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (proche + loin) * p, -1, 0, 0, 2 * proche * loin * p, 0];
}

/** Image d'un point (w = 1) ou d'une direction (w = 0), sans division perspective. */
export function transformer(m: Mat4, [x, y, z]: Vec3, w: 0 | 1): Vec3 {
  return [0, 1, 2].map((l) => m[l] * x + m[4 + l] * y + m[8 + l] * z + m[12 + l] * w) as Vec3;
}
