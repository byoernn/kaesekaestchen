import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPlugin } from 'truegames-core/testkit';
import { createCore } from 'truegames-core/client';
import plugin from '../src/plugin/index.js';
import { randomShape, targetBoxes, templateShape } from '../src/shapes/shapes.js';
import { createGame, applyMove, result, scores } from '../src/rules/rules.js';
import { choose, chainAfter, classify } from '../src/ai/ai.js';
import { shapeFromCells } from '../src/rules/shape.js';
import { rng as mulberry32 } from '../src/shapes/shapes.js';

test('Plugin besteht das Konformitäts-Testkit des Kerns', () => {
  const r = checkPlugin(plugin, {
    games: 12,
    playerCounts: [2, 3, 6],
    options: (n, rng) => ({ shape: randomShape(targetBoxes(n, 'small'), Math.floor(rng() * 1e9)), zugzwang: rng() < 0.6, undo: rng() < 0.3 }),
  });
  assert.deepEqual(r.failures, []);
});

test('Optionen werden geprüft', () => {
  assert.throws(() => plugin.options({}, { playerCount: 2 }), /bad_shape/);
  const tiny = shapeFromCells([[0, 0], [1, 0], [0, 1], [1, 1]]);
  assert.throws(() => plugin.options({ shape: tiny }, { playerCount: 5 }), /shape_too_small/);
  const o = plugin.options({ shape: tiny }, { playerCount: 2 });
  assert.equal(o.zugzwang, true);
  assert.equal(o.undo, false);
});

test('KI: Kette nach einem verschenkten Strich wird richtig gezählt', () => {
  // 1×4-Streifen, alle waagrechten Striche gesetzt: ein senkrechter Strich verschenkt die Kette.
  const shape = shapeFromCells([[0, 0], [1, 0], [2, 0], [3, 0]]);
  let s = createGame({ shape, players: 2 });
  const { topo } = classify(s);
  const horizontal = topo.edges.map((e, i) => (e.y1 === e.y2 ? i : -1)).filter((i) => i >= 0);
  s = { ...s, edges: s.edges.map((o, i) => (horizontal.includes(i) ? 0 : o)) };
  const leftEnd = topo.edges.findIndex((e) => e.x1 === 0 && e.x2 === 0);
  const middle = topo.edges.findIndex((e) => e.x1 === 2 && e.x2 === 2);
  assert.equal(chainAfter(s, topo, leftEnd), 4);
  assert.equal(chainAfter(s, topo, middle), 4);
});

test('KI Stufe 2 nimmt jedes schließbare Kästchen und setzt ohne Zugzwang aus, statt zu verschenken', () => {
  const shape = shapeFromCells([[0, 0], [1, 0], [2, 0], [3, 0]]);
  let s = createGame({ shape, players: 2, zugzwang: false });
  const { topo } = classify(s);
  const horizontal = topo.edges.map((e, i) => (e.y1 === e.y2 ? i : -1)).filter((i) => i >= 0);
  s = { ...s, edges: s.edges.map((o, i) => (horizontal.includes(i) ? 0 : o)) };
  assert.deepEqual(choose(s, 0, 2, { rng: mulberry32(1) }), { pass: true });
  const left = topo.edges.findIndex((e) => e.x1 === 0 && e.x2 === 0);
  s = applyMove(s, 0, { e: left }).state;
  const m = choose(s, 1, 2, { rng: mulberry32(1) });
  assert.ok(classify(s).closing.includes(m.e));
});

test('KI Stufe 2 schlägt Stufe 1 deutlich (Vorstufe des Stärketests aus M3)', () => {
  let wins = 0, games = 60;
  for (let g = 0; g < games; g++) {
    let s = createGame({ shape: randomShape(24, 1000 + g), players: 2, first: g % 2 });
    const rng = mulberry32(g);
    while (!result(s)) s = applyMove(s, s.turn, choose(s, s.turn, s.turn === 0 ? 2 : 1, { rng })).state;
    const sc = scores(s);
    if (sc[0] > sc[1]) wins++;
  }
  assert.ok(wins / games >= 0.7, `${wins}/${games}`);
});

test('Lokale Partie über den Kern: Mensch gegen KI bis zum Ende', async () => {
  const core = createCore({ plugin, room: { aiDelay: [0, 0] } });
  const room = (await core.createRoom({
    options: { shape: templateShape('square', 9) },
    seats: [{ kind: 'here', name: 'Ana' }, { kind: 'ai', level: 2, name: 'KI Sammler' }],
    seed: 4,
  })).start();
  const rng = mulberry32(9);
  const ended = new Promise((r) => room.on('ended', r));
  room.on('state', ({ active }) => {
    if (active[0] === 0) queueMicrotask(() => room.move(0, choose(room.state, 0, 1, { rng })));
  });
  const { result: r } = await ended;
  assert.equal(r.reason, 'filled');
  room.close();
});
