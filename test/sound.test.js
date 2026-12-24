import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chainPitch, createSound } from '../src/ui/sound.js';

test('Kettentöne steigen mit jedem Kästchen und bleiben hörbar', () => {
  for (let n = 2; n <= 15; n++) assert.ok(chainPitch(n) > chainPitch(n - 1), `${n}`);
  assert.equal(chainPitch(100), chainPitch(15));
  assert.ok(chainPitch(100) < 4000);
});

test('Ohne Web Audio oder abgeschaltet bleibt das Spiel still und wirft nicht', () => {
  for (const s of [createSound({ enabled: () => true, Ctx: null }), createSound({ enabled: () => false, Ctx: class { constructor() { throw new Error('nie'); } } })]) {
    s.unlock(); s.stroke(); s.boxes(1, 1); s.end('win'); s.pause();
  }
});
