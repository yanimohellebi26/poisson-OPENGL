// Le portage doit donner les mêmes sommets que geometrie.cpp.
// reference.json est écrit par le programme C++ tests/reference.cpp (make reference).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { corps, cylindre, ellipsoide, hsvVersRgb, type Maillage } from '../src/geometrie.ts';
import { construire, DEFAUT, PAS_MAX } from '../src/poisson.ts';

interface Reference {
  maillages: { fonction: string; parametres: unknown[]; lignes: number; colonnes: number; sommets: number[][] }[];
  hsv: number[][];
}

const reference: Reference = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'));
const fonctions: Record<string, (...p: never[]) => Maillage> = { corps, cylindre, ellipsoide };

function proches(obtenu: number[], attendu: number[], ecart: number, ou: string) {
  assert.equal(obtenu.length, attendu.length, ou);
  obtenu.forEach((x, i) => assert.ok(Math.abs(x - attendu[i]) <= ecart, `${ou}, valeur ${i} : ${x} au lieu de ${attendu[i]}`));
}

for (const r of reference.maillages) {
  test(`${r.fonction}(${r.parametres.join(', ')}) : mêmes sommets et normales qu'en C++`, () => {
    const m = fonctions[r.fonction](...(r.parametres as never[]));
    assert.equal(m.lignes, r.lignes);
    assert.equal(m.colonnes, r.colonnes);
    assert.equal(m.sommets.length, r.lignes * r.colonnes);
    assert.ok(r.sommets.length > 5);
    for (const [i, ...attendu] of r.sommets) {
      const s = m.sommets[i];
      proches([...s.position, ...s.normale, s.u, s.v], attendu, 1e-8, `sommet ${i}`);
    }
  });
}

test('hsvVersRgb : mêmes couleurs qu\'en C++', () => {
  // Le C++ calcule en simple précision : écart admis plus large
  for (const [h, s, v, ...rgb] of reference.hsv) proches(hsvVersRgb(h, s, v), rgb, 2e-6, `teinte ${h}`);
});

test('réglages par défaut : ceux de Poisson.cpp', () => {
  const p = construire(DEFAUT);
  const taille = (nom: string) => {
    const m = p.pieces.find((x) => x.nom === nom)!.maillage;
    return [m.lignes, m.colonnes];
  };
  assert.deepEqual(taille('corps'), [19, 37]);
  assert.deepEqual(taille('tete'), [25, 25]);
  assert.deepEqual(taille('ecailles'), [11, 21]);
  assert.equal(p.pieces.find((x) => x.nom === 'ecailles')!.instances!.length, 19 * 30);
});

test('tous les réglages donnent des nombres finis et une tête raccordée au corps', () => {
  for (const pas of [1, 2, 6, PAS_MAX])
    for (const rVentre of [0.3, 0.7, 1.1])
      for (const rQueue of [0.02, 0.3]) {
        const p = construire({ pas, rVentre, rQueue });
        for (const piece of p.pieces)
          for (const s of piece.maillage.sommets)
            assert.ok([...s.position, ...s.normale].every(Number.isFinite), piece.nom);
        const bout = p.pieces.find((x) => x.nom === 'corps')!.maillage.sommets[0].position[0];
        assert.ok(Math.abs(bout - p.tete[0]) < 0.01, `corps ${bout}, tête ${p.tete[0]}`);
      }
});
