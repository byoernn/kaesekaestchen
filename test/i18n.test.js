import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { setCatalog, t, pickLang } from '../src/i18n/i18n.js';

const de = JSON.parse(readFileSync(new URL('../src/i18n/de.json', import.meta.url)));
const en = JSON.parse(readFileSync(new URL('../src/i18n/en.json', import.meta.url)));

test('Deutsch und Englisch haben dieselben Schlüssel', () => {
  assert.deepEqual(Object.keys(de).sort(), Object.keys(en).sort());
  for (const k of Object.keys(de)) assert.equal(typeof de[k], typeof en[k], k);
});

test('Jeder im UI-Code benutzte Schlüssel steht im Katalog', () => {
  const dir = new URL('../src/ui/', import.meta.url);
  for (const f of readdirSync(dir)) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    for (const m of src.matchAll(/\bt\('([a-z][\w.]+)'/g)) assert.ok(m[1] in de, `${f}: ${m[1]}`);
  }
});

test('Mehrzahl und Platzhalter', () => {
  setCatalog('en', en);
  assert.equal(t('game.score', { count: 1 }), '1 box');
  assert.equal(t('game.score', { count: 3 }), '3 boxes');
  assert.equal(t('game.turn', { name: 'Ana' }), "Ana's turn");
});

test('Sprachwahl', () => {
  assert.equal(pickLang(null, ['en-US', 'de']), 'en');
  assert.equal(pickLang('de', ['en']), 'de');
  assert.equal(pickLang(undefined, ['fr']), 'de');
});

test('Fehlercodes, die der Kern an ein Gerät sendet, haben einen Text', () => {
  const codes = ['not_your_turn', 'invalid_move', 'plugin_crashed', 'pass_not_allowed', 'undo_not_allowed', 'bad_seat_key', 'bad_name',
    'name_taken', 'color_taken', 'seat_taken', 'already_started', 'rate_limited', 'update_required', 'unsupported'];
  for (const c of codes) assert.ok(`error.${c}` in de, c);
});
