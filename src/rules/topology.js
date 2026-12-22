// Graph aus Strichen und Kästchen einer Form. Wird pro Form einmal berechnet und gecacht.
import { decodeCells } from './shape.js';

const cache = new Map();

/**
 * Liefert die Topologie einer Form:
 * - boxes: [{ x, y, edges: [oben, rechts, unten, links] }] als Indizes in `edges`
 * - edges: [{ x1, y1, x2, y2, boxes: [boxIndex, ...] }] nur Kanten am Feld
 *   Ein Strich zwischen zwei Feldkästchen gilt für beide. Auf dem Umriss und am Rand
 *   eines Lochs grenzt er nur an ein Feldkästchen.
 * - dots: Rasterpunkte [x, y], die an mindestens einem Feldkästchen liegen
 */
export function topology(shape) {
  const key = `${shape.w}x${shape.h}:${shape.cells}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const { w, h } = shape;
  const mask = decodeCells(w, h, shape.cells);
  const boxIndex = new Map();
  const boxes = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x]) { boxIndex.set(y * w + x, boxes.length); boxes.push({ x, y, edges: [] }); }
    }
  }
  const boxAt = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : boxIndex.get(y * w + x) ?? -1);

  const edges = [];
  const edgeKey = new Map();
  const addEdge = (x1, y1, x2, y2, a, b) => {
    const list = [a, b].filter((i) => i >= 0);
    if (list.length === 0) return -1;
    const k = `${x1},${y1},${x2},${y2}`;
    if (edgeKey.has(k)) return edgeKey.get(k);
    const id = edges.length;
    edges.push({ x1, y1, x2, y2, boxes: list });
    edgeKey.set(k, id);
    return id;
  };

  // Reihenfolge: zuerst alle waagrechten Kanten zeilenweise, dann alle senkrechten.
  for (let y = 0; y <= h; y++) {
    for (let x = 0; x < w; x++) addEdge(x, y, x + 1, y, boxAt(x, y - 1), boxAt(x, y));
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x <= w; x++) addEdge(x, y, x, y + 1, boxAt(x - 1, y), boxAt(x, y));
  }
  for (const b of boxes) {
    b.edges = [
      edgeKey.get(`${b.x},${b.y},${b.x + 1},${b.y}`),
      edgeKey.get(`${b.x + 1},${b.y},${b.x + 1},${b.y + 1}`),
      edgeKey.get(`${b.x},${b.y + 1},${b.x + 1},${b.y + 1}`),
      edgeKey.get(`${b.x},${b.y},${b.x},${b.y + 1}`),
    ];
  }
  const dotSet = new Set();
  const dots = [];
  for (const e of edges) {
    for (const [x, y] of [[e.x1, e.y1], [e.x2, e.y2]]) {
      const k = y * (w + 1) + x;
      if (!dotSet.has(k)) { dotSet.add(k); dots.push([x, y]); }
    }
  }
  const topo = { w, h, boxes, edges, dots };
  cache.set(key, topo);
  return topo;
}
