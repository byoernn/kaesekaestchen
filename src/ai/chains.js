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
 * approx: Abzweigungen zerlegen statt aufgeben; jeder Arm zählt dann als Kette (Näherung, open = -1).
 */
export function decompose(state, topo, approx = false) {
  const free = new Set();
  for (let e = 0; e < state.edges.length; e++) if (state.edges[e] === FREE) free.add(e);
  const boxes = [];
  for (let b = 0; b < topo.boxes.length; b++) {
    if (state.boxes[b] !== FREE) continue;
    if (!approx && setSides(state, topo, b) !== 2) return null;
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
    const junctions = comp.filter((b) => setSides(state, topo, b) < 2);
    if (junctions.length) {
      for (const n of arms(state, topo, comp, junctions.length)) chains.push({ n, open: -1 });
      continue;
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

/** Arme zwischen den Abzweigungen einer Komponente, der längste bekommt die Abzweig-Kästchen dazu. */
function arms(state, topo, comp, junctions) {
  const left = new Set(comp.filter((b) => setSides(state, topo, b) >= 2));
  const out = [];
  while (left.size) {
    const stack = [left.values().next().value];
    left.delete(stack[0]);
    let n = 0;
    while (stack.length) {
      const b = stack.pop();
      n++;
      for (const e of topo.boxes[b].edges) {
        if (state.edges[e] !== FREE) continue;
        for (const nb of topo.edges[e].boxes) if (left.delete(nb)) stack.push(nb);
      }
    }
    out.push(n);
  }
  out.sort((p, q) => q - p);
  out[0] = (out[0] ?? 0) + junctions;
  return out;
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

/**
 * Angefangene Stücke: Kästchen, die man jetzt der Reihe nach schließen kann. Jedes beginnt an einem Kästchen mit
 * drei Seiten. Liefert [{ n, edges, closed }]; edges in Schließ-Reihenfolge. closed: beide Enden sind schließbar,
 * so sieht ein geöffneter Ring aus.
 */
export function openStrings(state, topo) {
  const seen = new Set();
  const out = [];
  for (let start = 0; start < topo.boxes.length; start++) {
    if (seen.has(start) || state.boxes[start] !== FREE || setSides(state, topo, start) !== 3) continue;
    const edges = [];
    let b = start, from = -1, n = 0, closed = false;
    for (;;) {
      seen.add(b);
      n++;
      const e = topo.boxes[b].edges.find((x) => x !== from && state.edges[x] === FREE);
      if (e === undefined) { closed = true; break; }
      edges.push(e);
      const next = topo.edges[e].boxes.find((x) => x !== b && state.boxes[x] === FREE);
      if (next === undefined || seen.has(next) || setSides(state, topo, next) < 2) break; // Rand oder Abzweigung
      b = next;
      from = e;
    }
    out.push({ n, edges, closed });
  }
  return out;
}

/**
 * Strich, der die Kontrolle abgibt statt alles zu nehmen, oder -1: bei einer Kette die letzten zwei Kästchen als
 * Zweierstück liegen lassen, bei einem Ring die letzten vier in der Mitte teilen.
 */
function handout(str) {
  return (str.closed ? str.n === 4 : str.n === 2) ? str.edges[1] : -1;
}

/** Geschätzter Wert für die Person am Zug, wenn kein Kästchen schließbar ist. null: nicht bewertbar. */
function restValue(state, topo, opts) {
  const c = classify(state);
  if (c.safe.length) return c.safe.length <= opts.maxSafe ? paritySearch(state, topo, opts)?.value ?? null : null;
  if (!c.giving.length) return 0;
  const dec = decompose(state, topo) ?? decompose(state, topo, true);
  return loonyValue(dec.chains.map((x) => x.n), dec.loops.map((x) => x.n));
}

export function chooseChains(state, seat, { rng, budgetMs = 300, maxNodes = Infinity, classified, maxSafe = 10 }) {
  const { closing, safe, giving, topo } = classified ?? classify(state);
  const canPass = !state.zugzwang;

  if (closing.length) {
    const strings = openStrings(state, topo);
    const plain = strings.filter((x) => handout(x) < 0);
    if (plain.length) return { e: pick(plain, rng).edges[0] };
    // Nur ein Stück darf für den Kontrollzug übrig bleiben, am liebsten das billigste.
    strings.sort((x, y) => x.n - y.n);
    if (strings.length > 1) return { e: strings.at(-1).edges[0] };
    const e = handout(strings[0]);
    const all = captureAll(state, seat);
    const given = applyMove(state, seat, { e }).state;
    const theirs = captureAll(given, given.turn);
    const opts = { budgetMs: budgetMs / 2, maxNodes: maxNodes / 2, maxSafe, rng };
    const rest = restValue(all.state, topo, opts);
    const restGiven = rest === null ? null : restValue(theirs.state, topo, opts);
    if (restGiven === null) return { e: strings[0].edges[0] };
    const takeAll = all.boxes + rest;
    const control = -(theirs.boxes + restGiven);
    if (control > takeAll || (canPass && control >= takeAll)) return { e };
    return { e: strings[0].edges[0] };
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
