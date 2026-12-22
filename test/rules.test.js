import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyMove, result, scores, freeEdges, replay, undoCount, removeSeat } from '../src/rules/rules.js';
import { topology } from '../src/rules/topology.js';
import { shapeFromCells, validateShape, shapeCells } from '../src/rules/shape.js';
import { randomShape, rng } from '../src/shapes/shapes.js';

const square2 = shapeFromCells([[0, 0], [1, 0], [0, 1], [1, 1]]);

test('2×2-Feld hat 12 Striche und 4 Kästchen', () => {
  const t = topology(square2);
  assert.equal(t.edges.length, 12);
  assert.equal(t.boxes.length, 4);
  const inner = t.edges.filter((e) => e.boxes.length === 2).length;
  assert.equal(inner, 4, 'innere Striche gelten für zwei Kästchen');
});

test('Loch: Striche am Lochrand grenzen an ein Kästchen', () => {
  const cells = [];
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) if (!(x === 1 && y === 1)) cells.push([x, y]);
  const shape = shapeFromCells(cells);
  assert.equal(validateShape(shape), null);
  const t = topology(shape);
  assert.equal(t.boxes.length, 8);
  assert.equal(t.edges.filter((e) => e.boxes.length === 1).length, 16);
});

test('Extrazug nach dem Schließen, sonst nächster Sitz', () => {
  let s = createGame({ shape: shapeFromCells([[0, 0], [1, 0], [2, 0], [3, 0]]), players: 2 });
  const t = topology(s);
  const box0 = t.boxes[0].edges;
  // Drei Seiten von Kästchen 0 abwechselnd setzen, dann schließt Sitz 1.
  s = applyMove(s, 0, { e: box0[0] }).state;
  assert.equal(s.turn, 1);
  s = applyMove(s, 1, { e: box0[2] }).state;
  s = applyMove(s, 0, { e: box0[3] }).state;
  const r = applyMove(s, 1, { e: box0[1] });
  assert.ok(r.events.some((e) => e.box === 0 && e.seat === 1));
  assert.equal(r.state.turn, 1, 'Extrazug');
});

test('Zugzwang verbietet Aussetzen; ohne Zugzwang endet eine Runde Aussetzen die Partie', () => {
  const a = createGame({ shape: square2, players: 3 });
  assert.equal(applyMove(a, 0, { pass: true }).error, 'pass_not_allowed');
  let b = createGame({ shape: square2, players: 3, zugzwang: false });
  b = applyMove(b, 0, { pass: true }).state;
  b = applyMove(b, 1, { pass: true }).state;
  assert.equal(result(b), null);
  const r = applyMove(b, 2, { pass: true });
  assert.equal(result(r.state).reason, 'allPassed');
});

test('Falscher Sitz und belegter Strich werden abgelehnt', () => {
  let s = createGame({ shape: square2, players: 2 });
  assert.equal(applyMove(s, 1, { e: 0 }).error, 'not_your_turn');
  s = applyMove(s, 0, { e: 0 }).state;
  assert.equal(applyMove(s, 1, { e: 0 }).error, 'edge_taken');
  assert.equal(applyMove(s, 1, { e: 999 }).error, 'invalid_move');
});

test('Zufallspartien auf Zufallsformen: jede endet, Kästchensumme stimmt, Schließen bleibt freiwillig', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const r = rng(seed * 97);
    const players = 2 + (seed % 5);
    const shape = randomShape(players * 8, seed);
    assert.equal(validateShape(shape, players), null);
    const zugzwang = seed % 3 !== 0;
    let s = createGame({ shape, players, zugzwang });
    let steps = 0;
    while (!result(s)) {
      const free = freeEdges(s);
      const move = !zugzwang && r() < 0.05 ? { pass: true } : { e: free[Math.floor(r() * free.length)] };
      const out = applyMove(s, s.turn, move);
      assert.ok(!out.error, out.error);
      s = out.state;
      assert.ok(++steps < 5000);
    }
    const res = result(s);
    const total = Object.values(scores(s)).reduce((a, b) => a + b, 0);
    if (res.reason === 'filled') assert.equal(total, shapeCells(shape).length);
    else assert.ok(total <= shapeCells(shape).length);
  }
});

test('Rang: Gleichstand teilt den Rang', () => {
  let s = createGame({ shape: square2, players: 2 });
  s = { ...s, boxes: [0, 0, 1, 1] };
  assert.deepEqual(result(s).ranking, [[0, 1]]);
});

test('Nachspielen und Rückgängig', () => {
  const initial = createGame({ shape: square2, players: 2, undo: true });
  const history = [{ seat: 0, move: { e: 0 } }, { seat: 1, move: { e: 5 } }, { seat: 0, move: { e: 7 } }];
  const s = replay(initial, history);
  assert.equal(s.edges.filter((e) => e !== -1).length, 3);
  assert.equal(undoCount(s, history, [1], 'local'), 2, 'lokal bis vor den eigenen letzten Zug');
  assert.equal(undoCount(s, history, [1], 'online'), 0, 'online nur, wenn der letzte Zug eigener war');
  assert.equal(undoCount(s, history, [0], 'online'), 1);
  const noUndo = replay(createGame({ shape: square2, players: 2 }), history);
  assert.equal(undoCount(noUndo, history, [0]), 0, 'ohne Option kein Rückgängig');
});

test('Aufgeben: Sitz wird übersprungen, bei einer Person endet die Partie', () => {
  let s = createGame({ shape: square2, players: 3 });
  s = removeSeat(s, 0);
  assert.equal(s.turn, 1);
  s = removeSeat(s, 1);
  assert.equal(result(s).reason, 'lastStanding');
});
