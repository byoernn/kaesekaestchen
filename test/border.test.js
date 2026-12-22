import { test } from 'node:test';
import assert from 'node:assert/strict';
import plugin from '../src/plugin/index.js';
import { createGame, applyMove, freeEdges, FREE, BORDER } from '../src/rules/rules.js';
import { topology } from '../src/rules/topology.js';
import { shapeFromCells } from '../src/rules/shape.js';
import { choose } from '../src/ai/ai.js';

const rect = (w, h) => { const c = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) c.push([x, y]); return shapeFromCells(c); };

test('Rand vorgezeichnet: Umriss gezogen, innen frei, Standard an', () => {
  const opts = plugin.options({ shape: rect(3, 3) }, { playerCount: 2 });
  assert.equal(opts.border, true);
  assert.equal(plugin.options({ shape: rect(3, 3), border: false }, { playerCount: 2 }).border, false);
  const s = plugin.setup({ options: opts, seats: [{}, {}], rng: () => 0 });
  const topo = topology(s);
  topo.edges.forEach((e, i) => assert.equal(s.edges[i], e.boxes.length === 1 ? BORDER : FREE));
  assert.equal(freeEdges(s).length, 12); // 3×3: 24 Striche, 12 am Umriss
  // Alte Partien ohne Feld border: ohne Rand, damit die Wiedergabe gleich bleibt
  const old = plugin.setup({ options: { ...opts, border: undefined }, seats: [{}, {}], rng: () => 0 });
  assert.equal(freeEdges(old).length, 24);
});

test('Eckkästchen schließt mit zwei inneren Strichen; KI spielt mit Rand', () => {
  let s = createGame({ shape: rect(2, 2), players: 2, border: true });
  const topo = topology(s);
  const inner = freeEdges(s);
  assert.equal(inner.length, 4);
  // Kästchen 0 (oben links): rechts und unten sind innen
  const [, right, bottom] = topo.boxes[0].edges;
  s = applyMove(s, 0, { e: right }).state;
  const out = applyMove(s, 1, { e: bottom });
  const st = out.state;
  assert.notEqual(st.boxes[0], FREE);
  for (let level = 1; level <= 4; level++) {
    let g = createGame({ shape: rect(4, 3), players: 2, border: true });
    let guard = 0;
    while (freeEdges(g).length && guard++ < 100) {
      const m = choose(g, g.turn, level, { rng: Math.random });
      const r = applyMove(g, g.turn, m);
      assert.ok(!r.error, r.error);
      g = r.state;
    }
    assert.ok(g.boxes.every((o) => o !== FREE));
  }
});
