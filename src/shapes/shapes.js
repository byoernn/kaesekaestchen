// Vorlagen und Zufallsgenerator für Feldformen.
import { shapeFromCells, isConnected, MAX_SIDE, MIN_BOXES, MAX_BOXES } from '../rules/shape.js';

/** Zufallsgenerator mit Startwert (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Kästchen pro Person je Größe. */
export const SIZES = { small: 8, normal: 12, large: 18 };

/** Zielzahl der Kästchen für eine Personenzahl und Größe, in den Grenzen. */
export function targetBoxes(players, size = 'normal') {
  const n = Math.max(2, players) * (SIZES[size] ?? SIZES.normal);
  return Math.max(MIN_BOXES, Math.min(MAX_BOXES, n));
}

// Vorlagen als Funktionen auf u, v in [0, 1] (Zellmitte), Raster n×m.
const TEMPLATES = {
  square: { aspect: 1, f: () => true },
  rect: { aspect: 1.6, f: () => true },
  cross: { aspect: 1, f: (u, v) => Math.abs(u - 0.5) < 0.18 || Math.abs(v - 0.5) < 0.18 },
  heart: {
    aspect: 1.1,
    f: (u, v) => {
      const x = (u - 0.5) * 2.4, y = (0.42 - v) * 2.4;
      const q = x * x + y * y - 1;
      return q * q * q - x * x * y * y * y <= 0;
    },
  },
  ring: {
    aspect: 1,
    f: (u, v) => { const d = Math.hypot(u - 0.5, v - 0.5); return d <= 0.5 && d >= 0.22; },
  },
  stairs: { aspect: 1, f: (u, v) => u + v <= 1.15 || (u <= 0.34) || (v >= 0.66) },
  dumbbell: {
    aspect: 2,
    f: (u, v) => Math.hypot((u - 0.2) * 2, v - 0.5) <= 0.45 || Math.hypot((u - 0.8) * 2, v - 0.5) <= 0.45 || Math.abs(v - 0.5) < 0.14,
  },
  star: {
    aspect: 1,
    f: (u, v) => {
      const x = u - 0.5, y = v - 0.5;
      const r = Math.hypot(x, y), a = Math.atan2(y, x) + Math.PI / 2;
      const k = Math.cos(5 * a) * 0.5 + 0.5;
      return r <= 0.2 + 0.3 * k;
    },
  },
  arrow: { aspect: 1.5, f: (u, v) => (u < 0.55 && Math.abs(v - 0.5) < 0.2) || (u >= 0.5 && Math.abs(v - 0.5) <= (1 - u) * 1.05) },
  frame: { aspect: 1.3, f: (u, v) => u < 0.25 || u > 0.75 || v < 0.28 || v > 0.72 },
};

export const TEMPLATE_IDS = Object.keys(TEMPLATES);

function rasterize(f, n, m) {
  const cells = [];
  for (let y = 0; y < m; y++) {
    for (let x = 0; x < n; x++) if (f((x + 0.5) / n, (y + 0.5) / m)) cells.push([x, y]);
  }
  return cells;
}

/** Größte zusammenhängende Teilmenge (4er-Nachbarschaft). */
function largestComponent(cells) {
  const set = new Map(cells.map((c) => [`${c[0]},${c[1]}`, c]));
  const seen = new Set();
  let best = [];
  for (const c of cells) {
    const k0 = `${c[0]},${c[1]}`;
    if (seen.has(k0)) continue;
    const comp = [];
    const stack = [c];
    seen.add(k0);
    while (stack.length) {
      const [x, y] = stack.pop();
      comp.push([x, y]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = `${x + dx},${y + dy}`;
        if (set.has(k) && !seen.has(k)) { seen.add(k); stack.push(set.get(k)); }
      }
    }
    if (comp.length > best.length) best = comp;
  }
  return best;
}

/** Vorlage auf etwa `target` Kästchen skalieren. */
export function templateShape(id, target) {
  const t = TEMPLATES[id];
  if (!t) throw new Error('unknown_template');
  let best = null;
  for (let n = 2; n <= MAX_SIDE; n++) {
    const m = Math.max(2, Math.min(MAX_SIDE, Math.round(n / t.aspect)));
    const cells = largestComponent(rasterize(t.f, n, m));
    if (cells.length < MIN_BOXES || cells.length > MAX_BOXES) continue;
    if (!best || Math.abs(cells.length - target) < Math.abs(best.length - target)) best = cells;
  }
  if (!best) throw new Error('template_failed');
  return shapeFromCells(best);
}

/**
 * Zufallsform: wächst Block für Block vom Mittelpunkt aus.
 * @param {number} target Zielzahl der Kästchen
 * @param {number} seed Startwert
 * @param {{ mirror?: boolean, holes?: boolean }} [opt]
 */
export function randomShape(target, seed, opt = {}) {
  const r = rng(seed);
  const mirror = opt.mirror ?? r() < 0.5;
  const holes = opt.holes ?? r() < 0.4;
  const side = Math.min(MAX_SIDE, Math.max(4, Math.ceil(Math.sqrt(target) * 1.8)));
  const c = Math.floor(side / 2);
  const inside = (x, y) => x >= 0 && y >= 0 && x < side && y < side;
  const set = new Set();
  const key = (x, y) => y * side + x;
  const add = (x, y) => {
    set.add(key(x, y));
    if (mirror) set.add(key(side - 1 - x, y));
  };
  add(c, c);
  let guard = 0;
  while (set.size < target && guard++ < 20000) {
    const list = [...set];
    const k = list[Math.floor(r() * list.length)];
    const x = k % side, y = (k - x) / side;
    const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(r() * 4)];
    const nx = x + dx, ny = y + dy;
    if (!inside(nx, ny) || set.has(key(nx, ny))) continue;
    // Kompakter wachsen: Zellen mit mehr Nachbarn bevorzugen.
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([ax, ay]) => set.has(key(nx + ax, ny + ay))).length;
    if (nb < 2 && r() < 0.45) continue;
    add(nx, ny);
  }
  let cells = [...set].map((k) => [k % side, Math.floor(k / side)]);
  if (holes && cells.length >= 24) cells = punchHoles(cells, side, r, mirror);
  cells = largestComponent(cells);
  return shapeFromCells(cells);
}

function punchHoles(cells, side, r, mirror) {
  const set = new Set(cells.map(([x, y]) => y * side + x));
  const interior = cells.filter(([x, y]) =>
    [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].every(([dx, dy]) => set.has((y + dy) * side + x + dx)),
  );
  const count = Math.min(3, Math.floor(cells.length / 40) + 1);
  for (let i = 0; i < count && interior.length; i++) {
    const [x, y] = interior.splice(Math.floor(r() * interior.length), 1)[0];
    const keys = [y * side + x];
    if (mirror) keys.push(y * side + (side - 1 - x));
    const trial = new Set(set);
    for (const k of keys) trial.delete(k);
    const list = [...trial].map((k) => [k % side, Math.floor(k / side)]);
    if (isConnected(side, side, list)) for (const k of keys) set.delete(k);
  }
  return [...set].map((k) => [k % side, Math.floor(k / side)]);
}
