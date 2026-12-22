// Stufe 4, tiefe exakte Suche für zwei Personen mit Zugzwang.
// Beschneidung: Gibt es schließbare Kästchen, sind nur Schließen und das Doppelkreuz sinnvoll.
// Blatt: keine sicheren und keine schließenden Striche, nur Ketten und Ringe → loonyValue (exakt).
import { FREE, freeEdges, activeSeats, shapeOf } from '../rules/rules.js';
import { topology } from '../rules/topology.js';
import { loonyValue } from './chains.js';

/** Bester Zug { e } oder null (zu groß, keine zwei Personen, Zeit abgelaufen). */
export function deepMove(state, seat, { budgetMs = 300, maxNodes = Infinity, maxFree = 30, rng = Math.random } = {}) {
  if (!state.zugzwang || activeSeats(state).length !== 2) return null;
  const free = freeEdges(state);
  const F = free.length;
  if (F === 0 || F > maxFree) return null;
  const topo = topology(shapeOf(state));
  const idx = new Map(free.map((e, i) => [e, i]));
  const boxIds = [];
  topo.boxes.forEach((b, bi) => { if (state.boxes[bi] === FREE) boxIds.push(bi); });
  const B = boxIds.length;
  const boxEdges = boxIds.map((bi) => topo.boxes[bi].edges.filter((e) => idx.has(e)).map((e) => idx.get(e)));
  const edgeBoxes = free.map(() => []);
  boxEdges.forEach((list, k) => list.forEach((i) => edgeBoxes[i].push(k)));
  const freeCount = new Int8Array(B); // freie Seiten je Kästchen
  boxEdges.forEach((l, k) => { freeCount[k] = l.length; });
  const played = new Uint8Array(F);
  let lo = 0, hi = 0;
  const flip = (i) => { if (i < 26) lo ^= 1 << i; else hi ^= 1 << (i - 26); };
  const play = (i) => { played[i] = 1; flip(i); let c = 0; for (const k of edgeBoxes[i]) if (--freeCount[k] === 0) c++; return c; };
  const unplay = (i) => { played[i] = 0; flip(i); for (const k of edgeBoxes[i]) freeCount[k]++; };
  const otherFree = (k, not) => { for (const i of boxEdges[k]) if (!played[i] && i !== not) return i; return -1; };

  const seen = new Int32Array(B);
  let stamp = 0;
  // Nur Ketten und Ringe? Dann exakter Wert für die Person am Zug, sonst null.
  const loony = () => {
    stamp++;
    const chains = [], loops = [];
    for (let k = 0; k < B; k++) {
      if (freeCount[k] === 0 || seen[k] === stamp) continue;
      let size = 0, ground = 0;
      const st = [k];
      seen[k] = stamp;
      while (st.length) {
        const x = st.pop();
        if (freeCount[x] !== 2) return null;
        size++;
        for (const i of boxEdges[x]) {
          if (played[i]) continue;
          const nb = edgeBoxes[i];
          if (nb.length === 1) { ground++; continue; }
          const y = nb[0] === x ? nb[1] : nb[0];
          if (seen[y] !== stamp) { seen[y] = stamp; st.push(y); }
        }
      }
      (ground === 0 ? loops : chains).push(size);
    }
    return loonyValue(chains, loops);
  };

  const deadline = Date.now() + budgetMs;
  const table = new Map();
  let nodes = 0, aborted = false;

  const candidates = () => {
    const closing = [];
    const extra = [];
    for (let i = 0; i < F; i++) {
      if (played[i]) continue;
      let closes = false;
      for (const k of edgeBoxes[i]) if (freeCount[k] === 1) closes = true;
      if (closes) closing.push(i);
    }
    if (closing.length) {
      // Doppelkreuz: statt das vorletzte Kästchen zu nehmen, den äußeren Strich des Zweierstücks setzen.
      for (const i of closing) {
        for (const k of edgeBoxes[i]) {
          if (freeCount[k] !== 2) continue;
          const e2 = otherFree(k, i);
          if (e2 >= 0 && !extra.includes(e2) && !closing.includes(e2)) extra.push(e2);
        }
      }
      return { moves: [...closing, ...extra], closing: true };
    }
    const all = [];
    let safe = false;
    for (let i = 0; i < F; i++) {
      if (played[i]) continue;
      let ok = true;
      for (const k of edgeBoxes[i]) if (freeCount[k] <= 2) ok = false;
      if (ok) safe = true;
      all.push(i);
    }
    return { moves: all, closing: false, safe };
  };

  // Wert für die Person am Zug (eigene minus gegnerische Kästchen ab hier).
  const search = (alpha, beta) => {
    const alpha0 = alpha;
    if ((++nodes & 1023) === 0 && (Date.now() > deadline || nodes > maxNodes)) aborted = true;
    if (aborted) return 0;
    const key = hi * 67108864 + lo;
    const hit = table.get(key);
    if (hit !== undefined) return hit;
    const c = candidates();
    if (c.moves.length === 0) return 0;
    if (!c.closing && !c.safe) {
      const v = loony();
      if (v !== null) { table.set(key, v); return v; }
    }
    let best = -Infinity;
    for (const i of c.moves) {
      const got = play(i);
      const v = got ? got + search(alpha - got, beta - got) : -search(-beta, -alpha);
      unplay(i);
      if (aborted) return 0;
      if (v > best) best = v;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    // Nur vollständige Werte speichern (kein Schnitt), damit die Tabelle exakt bleibt.
    if (best > alpha0 && best < beta) table.set(key, best);
    return best;
  };

  const root = candidates();
  let bestMoves = [], bv = -Infinity;
  for (const i of root.moves) {
    const got = play(i);
    const v = got ? got + search(-Infinity, Infinity) : -search(-Infinity, Infinity);
    unplay(i);
    if (aborted) return null;
    if (v > bv) { bv = v; bestMoves = [i]; } else if (v === bv) bestMoves.push(i);
  }
  return { e: free[bestMoves[Math.floor(rng() * bestMoves.length)]], value: bv, nodes };
}
