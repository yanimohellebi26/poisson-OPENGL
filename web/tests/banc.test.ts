import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Banc, BASSIN } from '../src/banc.ts';

const neuf = () => new Banc([{ espece: 0, nombre: 1, taille: 0.74 }, { espece: 1, nombre: 5, taille: 0.29 }, { espece: 2, nombre: 3, taille: 0.37 }]);

test('les poissons restent dans le bassin et gardent un cap unitaire', () => {
  const b = neuf();
  for (let i = 0; i < 60 * 180; i++) {
    b.avancer(1 / 60);
    for (const { position: [x, y, z], cap } of b.nageurs) {
      assert.ok(Math.abs(x) <= BASSIN.x + 0.61 && Math.abs(z) <= BASSIN.z + 0.41 && y > 0.2 && y <= BASSIN.haut + 0.31, `${x} ${y} ${z}`);
      assert.ok(Math.abs(Math.hypot(...cap) - 1) < 1e-6);
    }
  }
});

test('la nourriture est mangée en moins de 25 secondes', () => {
  const b = neuf();
  b.nourrir([1, 3.5, 0], 7);
  for (let i = 0; i < 60 * 24; i++) b.avancer(1 / 60);
  assert.equal(b.mangees, 7);
  assert.equal(b.miettes.length, 0);
});

test('les poissons ne se traversent presque jamais', () => {
  const b = neuf();
  let chocs = 0, mesures = 0;
  for (let i = 0; i < 60 * 120; i++) {
    b.avancer(1 / 60);
    if (i < 600) continue;
    b.nageurs.forEach((n, j) => b.nageurs.slice(j + 1).forEach((m) => {
      mesures++;
      if (Math.hypot(...n.position.map((v, k) => v - m.position[k])) < 0.6 * (n.taille + m.taille)) chocs++;
    }));
  }
  assert.ok(chocs / mesures < 0.005, `${chocs} / ${mesures}`);
});
