import { test } from 'node:test';
import assert from 'node:assert/strict';
import { swipeStart, swipeEdge, cellsBetween } from '../src/ui/board.js';
import { topology } from '../src/rules/topology.js';
import { shapeFromCells } from '../src/rules/shape.js';

const topo = topology(shapeFromCells([[0, 0], [1, 0], [0, 1], [1, 1]]));

test('Wischen: jeder Strich in beide Richtungen, auch zu kurz oder zu weit gezogen', () => {
  topo.edges.forEach((e, i) => {
    for (const [a, b] of [[[e.x1, e.y1], [e.x2, e.y2]], [[e.x2, e.y2], [e.x1, e.y1]]]) {
      for (const f of [0.5, 1, 1.4]) assert.equal(swipeEdge(topo, a, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f), i);
    }
  });
});

test('Wischen: zu kurz, zu schräg oder aus dem Feld hinaus wählt nichts', () => {
  assert.equal(swipeEdge(topo, [1, 1], 1.3, 1), -1);
  assert.equal(swipeEdge(topo, [1, 1], 1.9, 1.8), -1);
  assert.equal(swipeEdge(topo, [0, 0], -1, 0), -1);
});

test('Wischen: beginnt nur nahe an einem Punkt', () => {
  assert.deepEqual(swipeStart(topo, 1.2, 0.8), [1, 1]);
  assert.equal(swipeStart(topo, 1.5, 1), null);
});

test('Malen im Formeditor: ein schneller Finger lässt keine Lücke', () => {
  assert.deepEqual(cellsBetween([1.5, 1.5], [1.6, 1.4]), [[1, 1]]);
  assert.deepEqual(cellsBetween([0.5, 0.5], [3.5, 0.5]), [[0, 0], [1, 0], [2, 0], [3, 0]]);
  for (const [a, b] of [[[0.5, 0.5], [9.5, 9.5]], [[9.1, 2.2], [0.3, 7.9]], [[4.2, 9.9], [4.8, 0.1]]]) {
    const c = cellsBetween(a, b);
    assert.deepEqual(c[0], a.map(Math.floor));
    assert.deepEqual(c.at(-1), b.map(Math.floor));
    for (let i = 1; i < c.length; i++) assert.equal(Math.abs(c[i][0] - c[i - 1][0]) + Math.abs(c[i][1] - c[i - 1][1]), 1);
  }
});
