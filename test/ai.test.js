import { test } from 'node:test';
import assert from 'node:assert/strict';
import { choose } from '../src/ai/ai.js';
import { exactValues } from '../src/ai/exact.js';
import { deepMove } from '../src/ai/deep.js';
import { decompose, loonyValue } from '../src/ai/chains.js';
import { classify } from '../src/ai/ai.js';
import { createGame, applyMove, result, scores, freeEdges } from '../src/rules/rules.js';
import { randomShape, templateShape, rng } from '../src/shapes/shapes.js';
import { shapeFromCells } from '../src/rules/shape.js';

function randomPlay(s, r, until) {
  while (!result(s) && !until(s)) {
    const c = classify(s);
    const m = c.closing.length ? c.closing[0] : c.safe.length ? c.safe[Math.floor(r() * c.safe.length)] : c.giving[Math.floor(r() * c.giving.length)];
    s = applyMove(s, s.turn, { e: m }).state;
  }
  return s;
}

test('Ketten-Formel stimmt mit der exakten Suche überein', () => {
  let tested = 0;
  for (let g = 0; g < 600 && tested < 40; g++) {
    const s = randomPlay(createGame({ shape: randomShape(6 + (g % 6), g + 7), players: 2 }), rng(g), (x) => { const c = classify(x); return !c.safe.length && !c.closing.length; });
    if (result(s)) continue;
    const d = decompose(s, classify(s).topo);
    const vals = exactValues(s, s.turn, 20);
    if (!d || !vals) continue;
    tested++;
    assert.equal(loonyValue(d.chains.map((x) => x.n), d.loops.map((x) => x.n)), Math.max(...vals.map((x) => x.value)));
  }
  assert.ok(tested >= 20);
});

test('Tiefe Suche (Stufe 4) findet immer einen exakt besten Zug', () => {
  let tested = 0;
  for (let g = 0; g < 200 && tested < 40; g++) {
    const stop = 8 + (g % 10);
    const s = randomPlay(createGame({ shape: randomShape(6 + (g % 5), g + 3), players: 2 }), rng(g), (x) => freeEdges(x).length <= stop);
    if (result(s)) continue;
    const vals = exactValues(s, s.turn, 18);
    const d = deepMove(s, s.turn, { budgetMs: 5000, rng: rng(1) });
    if (!vals || !d) continue;
    tested++;
    assert.equal(vals.find((x) => x.move.e === d.e).value, Math.max(...vals.map((x) => x.value)));
  }
  assert.ok(tested >= 20);
});

test('Stufe 3 erkennt das Doppelkreuz: Kette geöffnet, eine zweite Kette lohnt die Kontrolle', () => {
  // Zwei Ketten aus je 4 Kästchen (Zeile 0 und Zeile 2), verbunden über das schon vergebene Kästchen (1,1).
  const cells = [[0, 0], [1, 0], [2, 0], [3, 0], [1, 1], [0, 2], [1, 2], [2, 2], [3, 2]];
  let s = createGame({ shape: shapeFromCells(cells), players: 2, first: 0 });
  const { topo } = classify(s);
  const at = (x, y) => topo.edges.findIndex((e) => e.x1 === x && e.x2 === x && e.y1 === y);
  const preset = new Set([...topo.edges.map((e, i) => (e.y1 === e.y2 ? i : -1)).filter((i) => i >= 0), at(1, 1), at(2, 1)]);
  const link = topo.boxes.findIndex((b) => b.x === 1 && b.y === 1);
  s = { ...s, edges: s.edges.map((o, i) => (preset.has(i) ? 0 : o)), boxes: s.boxes.map((o, i) => (i === link ? 0 : o)) };
  s = applyMove(s, 0, { e: at(0, 0) }).state; // Sitz 0 öffnet die obere Kette
  s = applyMove(s, 1, { e: at(1, 0) }).state; // Sitz 1 nimmt das erste Kästchen
  s = applyMove(s, 1, { e: at(2, 0) }).state; // und das zweite; zwei bleiben
  assert.equal(s.turn, 1);
  const m = choose(s, 1, 3, { rng: rng(1) });
  assert.equal(m.e, at(4, 0), 'äußerer Strich: zwei Kästchen verschenken, Kontrolle behalten');
  assert.equal(choose(s, 1, 2, { rng: rng(1) }).e, at(3, 0), 'Stufe 2 nimmt alles');
});

test('Stufe 3 teilt die letzten vier Kästchen eines Rings, wenn ein größerer Ring wartet', () => {
  // Ein Ring aus 4 und einer aus 6 Kästchen, verbunden über das schon vergebene Kästchen (2,0). Mit Rand sind beide Ringe.
  const cells = [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0], [3, 0], [4, 0], [5, 0], [3, 1], [4, 1], [5, 1]];
  let s = createGame({ shape: shapeFromCells(cells), players: 2, first: 0, border: true });
  const { topo } = classify(s);
  const link = topo.boxes.findIndex((b) => b.x === 2);
  const middle = topo.edges.findIndex((e) => e.x1 === 4 && e.x2 === 5 && e.y1 === 1 && e.y2 === 1);
  s = { ...s, edges: s.edges.map((o, i) => (topo.boxes[link].edges.includes(i) || i === middle ? 0 : o)), boxes: s.boxes.map((o, i) => (i === link ? 0 : o)) };
  const inner = freeEdges(s).filter((e) => topo.edges[e].x1 <= 2 && topo.edges[e].x2 <= 2);
  assert.equal(inner.length, 4);
  s = applyMove(s, 0, { e: inner[0] }).state;
  const m = choose(s, 1, 3, { rng: rng(1) });
  const exact = exactValues(s, 1, 20);
  assert.equal(classify(s).closing.includes(m.e), false, 'nimmt nicht, sondern teilt in der Mitte');
  assert.equal(exact.find((x) => x.move.e === m.e).value, Math.max(...exact.map((x) => x.value)));
});

test('300 ms pro Zug auch auf 400 Kästchen (alle Stufen)', () => {
  const shape = templateShape('square', 400);
  for (const level of [1, 2, 3, 4]) {
    let s = createGame({ shape, players: 2 });
    const r = rng(level);
    let slowest = 0;
    for (let i = 0; i < 40 && !result(s); i++) {
      const t = Date.now();
      s = applyMove(s, s.turn, choose(s, s.turn, level, { rng: r, budgetMs: 300 })).state;
      slowest = Math.max(slowest, Date.now() - t);
    }
    // Endphase: Feld fast voll spielen, dann messen
    s = randomPlay(s, r, (x) => classify(x).safe.length <= 20);
    for (let i = 0; i < 30 && !result(s); i++) {
      const t = Date.now();
      s = applyMove(s, s.turn, choose(s, s.turn, level, { rng: r, budgetMs: 300 })).state;
      slowest = Math.max(slowest, Date.now() - t);
    }
    assert.ok(slowest <= 400, `Stufe ${level}: ${slowest} ms`);
  }
});

for (const border of [true, false]) test(`Stärke Stufe 3 gegen 2 ${border ? 'mit' : 'ohne'} Rand (Kurzfassung des Stärketests)`, () => {
  let wins = 0;
  const N = 300;
  for (let g = 0; g < N; g++) {
    let s = createGame({ shape: randomShape(24, 5000 + g), players: 2, first: g % 2, border });
    const r = rng(g + 1);
    while (!result(s)) s = applyMove(s, s.turn, choose(s, s.turn, s.turn === 0 ? 3 : 2, { rng: r })).state;
    const sc = scores(s);
    if (sc[0] > sc[1]) wins++;
  }
  assert.ok(wins / N >= 0.7, `${wins}/${N}`);
});

test('Mehr als zwei Personen und ohne Zugzwang: alle Stufen ziehen gültig bis zum Ende', () => {
  for (const zugzwang of [true, false]) {
    let s = createGame({ shape: randomShape(30, 77), players: 4, zugzwang });
    const r = rng(3);
    let steps = 0;
    while (!result(s) && steps++ < 2000) {
      const out = applyMove(s, s.turn, choose(s, s.turn, 1 + (s.turn % 4), { rng: r, budgetMs: 100 }));
      assert.ok(!out.error, out.error);
      s = out.state;
    }
    assert.ok(result(s));
  }
});
