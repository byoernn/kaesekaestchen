import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateShape, shapeCells, encodeCells, decodeCells, shapeFromCells } from '../src/rules/shape.js';
import { TEMPLATE_IDS, templateShape, randomShape, targetBoxes } from '../src/shapes/shapes.js';

test('Bitmaske hin und zurück', () => {
  const cells = [[0, 0], [3, 1], [2, 2]];
  const mask = decodeCells(4, 3, encodeCells(4, 3, cells));
  assert.equal(mask.filter(Boolean).length, 3);
  assert.ok(mask[1 * 4 + 3]);
});

test('Bitmaske bei 24×24 hat 96 Zeichen', () => {
  const cells = [];
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) cells.push([x, y]);
  assert.equal(shapeFromCells(cells).cells.length, 96);
});

test('Alle Vorlagen liefern gültige Formen nahe der Zielgröße', () => {
  for (const id of TEMPLATE_IDS) {
    for (const players of [2, 4, 8, 12]) {
      const target = targetBoxes(players, 'normal');
      const shape = templateShape(id, target);
      assert.equal(validateShape(shape, players), null, `${id} ${players}`);
      const n = shapeCells(shape).length;
      assert.ok(n >= target * 0.6 && n <= target * 1.5, `${id}: ${n} statt ${target}`);
    }
  }
});

test('Zufallsformen sind gültig und deterministisch', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const target = targetBoxes(2 + (seed % 11), ['small', 'normal', 'large'][seed % 3]);
    const a = randomShape(target, seed);
    assert.equal(validateShape(a, 2), null, `seed ${seed}`);
    assert.deepEqual(a, randomShape(target, seed));
  }
});

test('Server weist ungültige Formen ab', () => {
  assert.equal(validateShape(shapeFromCells([[0, 0], [1, 0], [3, 2], [3, 3]])), 'shape_not_connected');
  assert.equal(validateShape(shapeFromCells([[0, 0], [1, 0]])), 'shape_too_small');
  assert.equal(validateShape({ w: 30, h: 2, cells: '' }), 'shape_too_large');
});
