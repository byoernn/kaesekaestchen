// Stufe 4 „Rechenmeister“: exakte Suche, wenn wenige Striche frei sind.
// Zustand der Suche = Bitmaske der gesetzten freien Striche, Person am Zug, Aussetzer in Folge.
// Mehr als zwei Personen: „paranoid“ – alle anderen spielen gemeinsam gegen die KI.
import { FREE, activeSeats, freeEdges, shapeOf } from '../rules/rules.js';
import { topology } from '../rules/topology.js';

export const EXACT_TWO = 14;
export const EXACT_MULTI = 10;

/** Exakter Zug oder null, wenn zu viele Striche frei sind. */
export function exactMove(state, seat, { rng }) {
  const vals = exactValues(state, seat);
  if (!vals) return null;
  const bv = Math.max(...vals.map((x) => x.value));
  const best = vals.filter((x) => x.value === bv).map((x) => x.move);
  return best[Math.floor(rng() * best.length)];
}

/** Werte aller Züge aus Sicht von seat: [{ move, value }] oder null. */
export function exactValues(state, seat, limit) {
  const free = freeEdges(state);
  const players = activeSeats(state);
  if (players.length < 2 || free.length === 0) return null;
  if (free.length > (limit ?? (players.length === 2 ? EXACT_TWO : EXACT_MULTI))) return null;

  const topo = topology(shapeOf(state));
  const index = new Map(free.map((e, i) => [e, i]));
  const boxMasks = topo.boxes.map((b, bi) => {
    if (state.boxes[bi] !== FREE) return 0;
    let m = 0;
    for (const e of b.edges) if (index.has(e)) m |= 1 << index.get(e);
    return m;
  });
  const touching = free.map((e) => topo.edges[e].boxes.map((b) => boxMasks[b]).filter((m) => m));
  const full = (1 << free.length) - 1;
  const order = players;
  const me = order.indexOf(seat);
  const n = order.length;
  const zug = state.zugzwang;
  const memo = new Map();

  // Wert aus Sicht der KI: eigene Kästchen minus Kästchen aller anderen, ab hier.
  const solve = (mask, t, streak) => {
    if (mask === full) return 0;
    if (!zug && streak >= n) return 0;
    const key = mask * 512 + t * 32 + streak;
    const hit = memo.get(key);
    if (hit !== undefined) return hit;
    const mine = t === me;
    let best = mine ? -Infinity : Infinity;
    for (let i = 0; i < free.length; i++) {
      const bit = 1 << i;
      if (mask & bit) continue;
      const nm = mask | bit;
      let closed = 0;
      for (const bm of touching[i]) if ((nm & bm) === bm) closed++;
      const v = (mine ? closed : -closed) + solve(nm, closed ? t : (t + 1) % n, 0);
      if (mine ? v > best : v < best) best = v;
    }
    if (!zug) {
      const v = solve(mask, (t + 1) % n, streak + 1);
      if (mine ? v > best : v < best) best = v;
    }
    memo.set(key, best);
    return best;
  };

  const out = [];
  for (let i = 0; i < free.length; i++) {
    const nm = 1 << i;
    let closed = 0;
    for (const bm of touching[i]) if ((nm & bm) === bm) closed++;
    out.push({ move: { e: free[i] }, value: closed + solve(nm, closed ? me : (me + 1) % n, 0) });
  }
  if (!zug) out.push({ move: { pass: true }, value: solve(0, (me + 1) % n, state.passStreak + 1) });
  return out;
}
