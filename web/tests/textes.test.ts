import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ANGLAIS, choisirLangue, MESSAGES } from '../src/textes.ts';

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test("chaque texte marqué de la page a son anglais, et aucun n'est orphelin", () => {
  const cles = [...page.matchAll(/data-t="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(cles).size, cles.length, 'une clé par élément');
  assert.deepEqual(cles.toSorted(), Object.keys(ANGLAIS).toSorted());
});

test("l'anglais ne garde ni accents ni virgules décimales", () => {
  for (const texte of [...Object.values(ANGLAIS), ...Object.values(MESSAGES.en)])
    assert.doesNotMatch(texte, /[éèêàçùœ]|\d,\d/i, texte);
});

test("la langue vient de l'adresse, puis du choix gardé, puis du navigateur", () => {
  assert.equal(choisirLangue('en', 'fr', ['fr-FR']), 'en');
  assert.equal(choisirLangue(null, 'fr', ['en-US']), 'fr');
  assert.equal(choisirLangue('xx', 'xx', ['de-DE', 'fr-CH', 'en']), 'fr');
  assert.equal(choisirLangue(null, null, ['en-US', 'fr']), 'en');
  assert.equal(choisirLangue(null, null, ['ja-JP']), 'en');
});
