import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkProgress } from './vendor/progress-check.mjs';
import { emptyStats, newTrack, trackMove, finish, progressFile, ACHIEVEMENTS } from '../src/ui/progress.js';
import { createGame, applyMove, result, scores } from '../src/rules/rules.js';
import { classify, choose } from '../src/ai/ai.js';
import { topology } from '../src/rules/topology.js';
import { shapeFromCells } from '../src/rules/shape.js';
import { randomShape, rng } from '../src/shapes/shapes.js';

test('Fortschrittsdatei besteht die Prüfung des Katalogs (leer und gefüllt)', () => {
  const st = emptyStats();
  let r = checkProgress(JSON.stringify(progressFile(st)));
  assert.ok(r.ok, r.errors.join('; '));
  assert.equal(r.warnings.length, 0, r.warnings.join('; '));
  for (const [id] of ACHIEVEMENTS) st.unlocked[id] = new Date().toISOString();
  st.values.partien = 12345;
  r = checkProgress(JSON.stringify(progressFile(st)));
  assert.ok(r.ok, r.errors.join('; '));
});

test('Sieg gegen KI 3 auf Zufallsform zählt; gleiche Partie zählt nur einmal; mit Rückgängig nur Partien', () => {
  const st = emptyStats();
  const game = { id: 'a', mine: [0], seats: [{ kind: 'here' }, { kind: 'ai', level: 3 }], players: 2, scores: { 0: 9, 1: 3 }, ranking: [[0], [1]], source: 'random', online: false, undo: false };
  const fresh = finish(st, newTrack(), game);
  assert.deepEqual(fresh.sort(), ['form_zufall', 'ki_3']);
  assert.equal(st.values.siege, 1);
  assert.equal(st.values.hoechste_ki, 3);
  assert.equal(st.values.kaestchen, 9);
  assert.deepEqual(finish(st, newTrack(), game), []);
  assert.equal(st.values.partien, 1);
  finish(st, newTrack(), { ...game, id: 'b', undo: true, seats: [{ kind: 'here' }, { kind: 'ai', level: 4 }] });
  assert.equal(st.values.partien, 2);
  assert.equal(st.unlocked.ki_4, undefined);
  // Gleichstand ist kein Sieg
  finish(st, newTrack(), { ...game, id: 'c', ranking: [[0, 1]], seats: [{ kind: 'here' }, { kind: 'ai', level: 4 }] });
  assert.equal(st.unlocked.ki_4, undefined);
});

test('Längste Kette und Doppelkreuz werden beim Zug erkannt', () => {
  // Zwei Ketten aus 4 Kästchen, verbunden über ein vergebenes Kästchen (wie in ai.test.js).
  const cells = [[0, 0], [1, 0], [2, 0], [3, 0], [1, 1], [0, 2], [1, 2], [2, 2], [3, 2]];
  let s = createGame({ shape: shapeFromCells(cells), players: 2, first: 0 });
  const topo = topology(s);
  const at = (x, y) => topo.edges.findIndex((e) => e.x1 === x && e.x2 === x && e.y1 === y);
  const preset = new Set([...topo.edges.map((e, i) => (e.y1 === e.y2 ? i : -1)).filter((i) => i >= 0), at(1, 1), at(2, 1)]);
  const link = topo.boxes.findIndex((b) => b.x === 1 && b.y === 1);
  s = { ...s, edges: s.edges.map((o, i) => (preset.has(i) ? 0 : o)), boxes: s.boxes.map((o, i) => (i === link ? 0 : o)) };
  const track = newTrack();
  const play = (seat, e) => {
    const out = applyMove(s, seat, { e });
    trackMove(track, { seat, closed: out.events.filter((x) => 'box' in x).length, before: s, after: out.state, topo });
    s = out.state;
  };
  play(0, at(0, 0));
  play(1, at(1, 0));
  play(1, at(2, 0));
  assert.equal(track.longest[1], 2);
  play(1, at(4, 0)); // Domino-Strich: Doppelkreuz
  assert.equal(track.doubleDeal[1], true);
  assert.equal(track.doubleDeal[0], undefined);
});

test('Ganze Partien gegen die KI: Zahlen bleiben stimmig', () => {
  const st = emptyStats();
  for (let g = 0; g < 10; g++) {
    let s = createGame({ shape: randomShape(24, 100 + g), players: 2, first: g % 2 });
    const track = newTrack();
    const r = rng(g);
    while (!result(s)) {
      const seat = s.turn;
      const m = choose(s, seat, seat === 0 ? 3 : 1, { rng: r });
      const out = applyMove(s, seat, m);
      trackMove(track, { seat, closed: out.events.filter((x) => 'box' in x).length, before: s, after: out.state, topo: classify(s).topo });
      s = out.state;
    }
    const res = result(s);
    finish(st, track, { id: `g${g}`, mine: [0], seats: [{ kind: 'here' }, { kind: 'ai', level: 1 }], players: 2, scores: scores(s), ranking: res.ranking, source: 'random', online: false, undo: false });
  }
  assert.equal(st.values.partien, 10);
  assert.ok(st.values.siege >= 7);
  assert.ok(st.values.laengste_kette >= 2);
  assert.ok(checkProgress(JSON.stringify(progressFile(st))).ok);
});
