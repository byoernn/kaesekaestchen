// Schnelle Suche über die sichere Phase (Paritätskampf um die Kontrolle).
// Sichere Striche schließen nie ein Kästchen, also wechselt nach jedem Zug die Person.
// Am Ende der sicheren Phase bewertet loonyValue die Ketten und Ringe exakt (zwei Personen).
import { FREE, freeEdges } from '../rules/rules.js';
import { loonyValue } from './chains.js';

/**
 * Bester sicherer Strich oder null, wenn die Zeit nicht reicht.
 * @returns {{ e: number, value: number } | null}
 */
export function paritySearch(state, topo, { budgetMs = 300, maxNodes = Infinity, maxSafe = 30, rng = Math.random } = {}) {
  const free = freeEdges(state);
  const F = free.length;
  if (F > 52) return null;
  const boxIds = [];
  const boxIndex = new Map();
  topo.boxes.forEach((b, bi) => { if (state.boxes[bi] === FREE) { boxIndex.set(bi, boxIds.length); boxIds.push(bi); } });
  const B = boxIds.length;
  const counts = new Int8Array(B);
  const boxFree = boxIds.map(() => []);
  const edgeBoxes = free.map((e) => topo.edges[e].boxes.filter((b) => boxIndex.has(b)).map((b) => boxIndex.get(b)));
  boxIds.forEach((bi, k) => {
    for (const e of topo.boxes[bi].edges) if (state.edges[e] !== FREE) counts[k]++;
  });
  edgeBoxes.forEach((list, i) => list.forEach((k) => boxFree[k].push(i)));
  const played = new Uint8Array(F);
  let lo = 0, hi = 0;
  const flip = (i) => { if (i < 26) lo ^= 1 << i; else hi ^= 1 << (i - 26); };

  const safeMoves = () => {
    const out = [];
    for (let i = 0; i < F; i++) {
      if (played[i]) continue;
      let ok = true;
      for (const k of edgeBoxes[i]) if (counts[k] >= 2) { ok = false; break; }
      if (ok) out.push(i);
    }
    return out;
  };

  // Komponenten der offenen Kästchen über freie Striche. Abzweigungen (Kästchen mit 3 oder 4 freien
  // Seiten) zerlegt die Bewertung in Arme; die Abzweig-Kästchen zählen zum längsten Arm (Näherung).
  const seen = new Int32Array(B);
  const armSeen = new Int32Array(B);
  let stamp = 0;
  const leaf = () => {
    stamp++;
    const chains = [], loops = [];
    for (let k = 0; k < B; k++) {
      if (seen[k] === stamp) continue;
      const comp = [];
      let ground = 0, junctions = 0;
      const stack = [k];
      seen[k] = stamp;
      while (stack.length) {
        const x = stack.pop();
        comp.push(x);
        if (counts[x] < 2) junctions++;
        for (const i of boxFree[x]) {
          if (played[i]) continue;
          const nb = edgeBoxes[i];
          if (nb.length === 1) { ground++; continue; }
          const y = nb[0] === x ? nb[1] : nb[0];
          if (seen[y] !== stamp) { seen[y] = stamp; stack.push(y); }
        }
      }
      if (junctions === 0) { (ground === 0 ? loops : chains).push(comp.length); continue; }
      const arms = [];
      for (const x of comp) {
        if (counts[x] < 2 || armSeen[x] === stamp) continue;
        let size = 0;
        const st = [x];
        armSeen[x] = stamp;
        while (st.length) {
          const z = st.pop();
          size++;
          for (const i of boxFree[z]) {
            if (played[i]) continue;
            const nb = edgeBoxes[i];
            if (nb.length === 1) continue;
            const y = nb[0] === z ? nb[1] : nb[0];
            if (counts[y] >= 2 && armSeen[y] !== stamp) { armSeen[y] = stamp; st.push(y); }
          }
        }
        arms.push(size);
      }
      arms.sort((p, q) => q - p);
      if (arms.length) arms[0] += junctions; else arms.push(junctions);
      chains.push(...arms);
    }
    return loonyValue(chains, loops);
  };

  const deadline = Date.now() + budgetMs;
  const table = new Map();
  let nodes = 0;
  let aborted = false;
  const search = () => {
    if ((++nodes & 255) === 0 && (Date.now() > deadline || nodes > maxNodes)) aborted = true;
    if (aborted) return 0;
    const key = hi * 67108864 + lo;
    const hit = table.get(key);
    if (hit !== undefined) return hit;
    const moves = safeMoves();
    let v;
    if (moves.length === 0) v = leaf();
    else {
      v = -Infinity;
      for (const i of moves) {
        played[i] = 1; flip(i);
        for (const k of edgeBoxes[i]) counts[k]++;
        const r = -search();
        for (const k of edgeBoxes[i]) counts[k]--;
        played[i] = 0; flip(i);
        if (aborted) return 0;
        if (r > v) v = r;
      }
    }
    table.set(key, v);
    return v;
  };

  const roots = safeMoves();
  if (roots.length === 0 || roots.length > maxSafe) return null;
  let best = [], bv = -Infinity;
  for (const i of roots) {
    played[i] = 1; flip(i);
    for (const k of edgeBoxes[i]) counts[k]++;
    const r = -search();
    for (const k of edgeBoxes[i]) counts[k]--;
    played[i] = 0; flip(i);
    if (aborted) return null;
    if (r > bv) { bv = r; best = [i]; } else if (r === bv) best.push(i);
  }
  return { e: free[best[Math.floor(rng() * best.length)]], value: bv, nodes };
}
