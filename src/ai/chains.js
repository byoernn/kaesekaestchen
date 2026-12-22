// Stufe 3 „Kettenkenner“: Ketten und Ringe, Doppelkreuz, Paritätskampf um die Kontrolle.
// Theorie: Berlekamp, „The Dots and Boxes Game“. Die Formeln gelten für zwei Personen;
// bei mehr Personen behandelt die KI die nächste Person als Gegner.
import { FREE, applyMove } from '../rules/rules.js';
import { classify, pick, cheapestGift, leading } from './ai.js';
import { paritySearch } from './parity.js';

function setSides(state, topo, b) {
  let n = 0;
  for (const e of topo.boxes[b].edges) if (state.edges[e] !== FREE) n++;
  return n;
}

/**
 * Zerlegt eine Stellung ohne sichere und ohne schließende Striche in Ketten und Ringe.
 * Liefert { chains: [{ n, open }], loops: [{ n, open }] } oder null, wenn Abzweigungen vorkommen.
 * open = der Strich, mit dem man die Komponente am günstigsten öffnet.
 */
export function decompose(state, topo) {
  const free = new Set();
  for (let e = 0; e < state.edges.length; e++) if (state.edges[e] === FREE) free.add(e);
  const boxes = [];
  for (let b = 0; b < topo.boxes.length; b++) {
    if (state.boxes[b] !== FREE) continue;
    if (setSides(state, topo, b) !== 2) return null;
    boxes.push(b);
  }
  const seen = new Set();
  const chains = [], loops = [];
  for (const start of boxes) {
    if (seen.has(start)) continue;
    // Komponente sammeln
    const comp = [];
    const edges = new Set();
    const stack = [start];
    seen.add(start);
    while (stack.length) {
      const b = stack.pop();
      comp.push(b);
      for (const e of topo.boxes[b].edges) {
        if (!free.has(e)) continue;
        edges.add(e);
        for (const nb of topo.edges[e].boxes) {
          if (nb !== b && !seen.has(nb) && state.boxes[nb] === FREE) { seen.add(nb); stack.push(nb); }
        }
      }
    }
    const ground = [...edges].filter((e) => topo.edges[e].boxes.filter((x) => state.boxes[x] === FREE).length === 1);
    const n = comp.length;
    if (ground.length === 0) {
      loops.push({ n, open: [...edges][0] });
    } else if (ground.length === 2) {
      let open = ground[0];
      if (n === 2) open = [...edges].find((e) => !ground.includes(e)); // Mitte öffnen: kein Doppelkreuz möglich
      chains.push({ n, open });
    } else {
      return null;
    }
  }
  return { chains, loops };
}

const memo = new Map();

/** Wert für die Person, die eine Komponente öffnen muss (eigene minus gegnerische Kästchen). */
export function loonyValue(chains, loops) {
  if (chains.length === 0 && loops.length === 0) return 0;
  const c = [...chains].sort((a, b) => a - b);
  const l = [...loops].sort((a, b) => a - b);
  const key = `${c.join(',')}|${l.join(',')}`;
  if (memo.has(key)) return memo.get(key);
  let best = -Infinity;
  for (let i = 0; i < c.length; i++) {
    if (i > 0 && c[i] === c[i - 1]) continue;
    const n = c[i];
    const rest = loonyValue([...c.slice(0, i), ...c.slice(i + 1)], l);
    const v = n <= 2 ? -(n + rest) : Math.min(-(n + rest), -(n - 4) + rest);
    if (v > best) best = v;
  }
  for (let i = 0; i < l.length; i++) {
    if (i > 0 && l[i] === l[i - 1]) continue;
    const n = l[i];
    const rest = loonyValue(c, [...l.slice(0, i), ...l.slice(i + 1)]);
    const v = Math.min(-(n + rest), -(n - 8) + rest);
    if (v > best) best = v;
  }
  best += 0; // -0 vermeiden
  if (memo.size > 50000) memo.clear();
  memo.set(key, best);
  return best;
}

/** Beste Komponente zum Öffnen; liefert { e, value } oder null. */
function bestOpening(dec) {
  const cs = dec.chains.map((x) => x.n);
  const ls = dec.loops.map((x) => x.n);
  let best = null;
  dec.chains.forEach((ch, i) => {
    const rest = loonyValue([...cs.slice(0, i), ...cs.slice(i + 1)], ls);
    const v = ch.n <= 2 ? -(ch.n + rest) : Math.min(-(ch.n + rest), -(ch.n - 4) + rest);
    if (!best || v > best.value) best = { e: ch.open, value: v };
  });
  dec.loops.forEach((lp, i) => {
    const rest = loonyValue(cs, [...ls.slice(0, i), ...ls.slice(i + 1)]);
    const v = Math.min(-(lp.n + rest), -(lp.n - 8) + rest);
    if (!best || v > best.value) best = { e: lp.open, value: v };
  });
  return best;
}

/** Alle schließbaren Kästchen nehmen (gleiche Person zieht weiter). */
function captureAll(state, seat) {
  let s = state, n = 0;
  for (;;) {
    const { closing } = classify(s);
    if (!closing.length) return { state: s, boxes: n };
    const out = applyMove(s, seat, { e: closing[0] });
    n += out.events.filter((x) => 'box' in x).length;
    s = out.state;
  }
}

/** Ist der Schließ-Strich e der Anfang eines Zweierstücks? Liefert den Doppelkreuz-Strich oder -1. */
function dominoEdge(state, topo, e) {
  const across = topo.edges[e].boxes.filter((b) => state.boxes[b] === FREE && setSides(state, topo, b) === 2);
  if (across.length !== 1) return -1;
  const b2 = across[0];
  const e2 = topo.boxes[b2].edges.find((x) => x !== e && state.edges[x] === FREE);
  if (e2 === undefined) return -1;
  const beyond = topo.edges[e2].boxes.filter((b) => b !== b2 && state.boxes[b] === FREE);
  if (beyond.some((b) => setSides(state, topo, b) >= 2)) return -1; // Kette geht weiter
  return e2;
}

export function chooseChains(state, seat, { rng, budgetMs = 300, maxNodes = Infinity, classified, maxSafe = 10 }) {
  const { closing, safe, giving, topo } = classified ?? classify(state);
  const canPass = !state.zugzwang;

  if (closing.length) {
    const plain = closing.filter((e) => dominoEdge(state, topo, e) < 0);
    if (plain.length) return { e: pick(plain, rng) };
    const after = captureAll(state, seat);
    if (classify(after.state).safe.length) return { e: closing[0] };
    const dec = decompose(after.state, topo);
    if (!dec || closing.length !== 1) return { e: closing[0] };
    const rest = loonyValue(dec.chains.map((c) => c.n), dec.loops.map((l) => l.n));
    const L = after.boxes;
    const takeAll = L + rest;
    const doubleDeal = L - 4 - rest;
    if (doubleDeal > takeAll || (canPass && doubleDeal >= takeAll)) return { e: dominoEdge(state, topo, closing[0]) };
    return { e: closing[0] };
  }

  if (safe.length) {
    if (!canPass && safe.length <= maxSafe) {
      const m = paritySearch(state, topo, { budgetMs, maxNodes, maxSafe, rng });
      if (m) return { e: m.e };
    }
    return { e: pick(safe, rng) };
  }

  if (canPass && leading(state, seat)) return { pass: true };
  const dec = decompose(state, topo);
  if (dec && !canPass) {
    const best = bestOpening(dec);
    if (best) return { e: best.e };
  }
  return { e: cheapestGift(state, topo, giving, rng).e };
}
