import { test } from 'node:test';
import assert from 'node:assert/strict';
import { swipeStart, swipeEdge } from '../src/ui/board.js';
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
