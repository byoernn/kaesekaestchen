import { test } from 'node:test';
import assert from 'node:assert/strict';
import { borderPaths } from '../src/ui/board.js';
import { topology } from '../src/rules/topology.js';
import { shapeFromCells } from '../src/rules/shape.js';

const cells = (w, h, skip = () => false) => { const c = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!skip(x, y)) c.push([x, y]); return shapeFromCells(c); };
const border = (topo) => (i) => topo.edges[i].boxes.length === 1;

test('Rand als durchgehende Linie: Quadrat ein geschlossener Zug mit 4 Seiten, Ring zwei Züge', () => {
  const sq = topology(cells(3, 3));
  const p = borderPaths(sq, border(sq));
  assert.equal(p.length, 1);
  assert.equal((p[0].match(/Q/g) || []).length, 4);
  assert.match(p[0], /Z$/);
  const ring = topology(cells(5, 5, (x, y) => x > 0 && x < 4 && y > 0 && y < 4));
  const r = borderPaths(ring, border(ring));
  assert.equal(r.length, 2);
  assert.ok(r.every((d) => d.endsWith('Z') && (d.match(/Q/g) || []).length === 4));
});
