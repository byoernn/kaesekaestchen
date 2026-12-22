// Feldformen: Raster bis 24×24, Kästchen als Bitmaske (zeilenweise, Base64).
// Reine Funktionen, laufen im Browser, im Web Worker und in Node.

export const MAX_SIDE = 24;
export const MIN_BOXES = 4;
export const MAX_BOXES = 400;

/** Bitmaske aus einer Liste von Zellen [x, y] erzeugen. */
export function encodeCells(w, h, cells) {
  const bytes = new Uint8Array(Math.ceil((w * h) / 8));
  for (const [x, y] of cells) {
    const i = y * w + x;
    bytes[i >> 3] |= 1 << (i & 7);
  }
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

/** Bitmaske lesen; liefert ein Array von Booleans der Länge w*h. */
export function decodeCells(w, h, cells) {
  const bin = atob(cells);
  const out = new Array(w * h).fill(false);
  for (let i = 0; i < w * h; i++) {
    const byte = bin.charCodeAt(i >> 3) || 0;
    out[i] = (byte & (1 << (i & 7))) !== 0;
  }
  return out;
}

/** Form aus einer Liste von Zellen bauen und auf die kleinste umgebende Box zuschneiden. */
export function shapeFromCells(cells) {
  if (cells.length === 0) throw new Error('empty_shape');
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of cells) {
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const seen = new Set();
  const norm = [];
  for (const [x, y] of cells) {
    const k = (y - minY) * w + (x - minX);
    if (!seen.has(k)) { seen.add(k); norm.push([x - minX, y - minY]); }
  }
  return { w, h, cells: encodeCells(w, h, norm) };
}

/** Liste der Feldzellen [x, y] einer Form. */
export function shapeCells(shape) {
  const mask = decodeCells(shape.w, shape.h, shape.cells);
  const out = [];
  for (let y = 0; y < shape.h; y++) {
    for (let x = 0; x < shape.w; x++) if (mask[y * shape.w + x]) out.push([x, y]);
  }
  return out;
}

/**
 * Form prüfen. Liefert null, wenn sie gültig ist, sonst einen Fehlercode.
 * Regeln: höchstens 24×24, 4 bis 400 Kästchen, über Kanten zusammenhängend,
 * mindestens ein Kästchen pro Person.
 */
export function validateShape(shape, playerCount = 2) {
  if (!shape || !Number.isInteger(shape.w) || !Number.isInteger(shape.h)) return 'bad_shape';
  if (shape.w < 1 || shape.h < 1 || shape.w > MAX_SIDE || shape.h > MAX_SIDE) return 'shape_too_large';
  let cells;
  try { cells = shapeCells(shape); } catch { return 'bad_shape'; }
  if (cells.length < MIN_BOXES) return 'shape_too_small';
  if (cells.length > MAX_BOXES) return 'shape_too_large';
  if (cells.length < playerCount) return 'shape_too_small';
  if (!isConnected(shape.w, shape.h, cells)) return 'shape_not_connected';
  return null;
}

/** Hängen alle Zellen über Kanten zusammen? */
export function isConnected(w, h, cells) {
  if (cells.length === 0) return false;
  const set = new Set(cells.map(([x, y]) => y * w + x));
  const start = cells[0][1] * w + cells[0][0];
  const stack = [start];
  const seen = new Set([start]);
  while (stack.length) {
    const k = stack.pop();
    const x = k % w, y = (k - x) / w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const nk = ny * w + nx;
      if (set.has(nk) && !seen.has(nk)) { seen.add(nk); stack.push(nk); }
    }
  }
  return seen.size === set.size;
}
