// KI für Käsekästchen. Arbeitet auf dem Graphen aus Strichen und Kästchen,
// damit sie mit jeder Feldform zurechtkommt. M2: Stufe 1 und 2; Stufe 3 und 4 folgen mit M3.
import { topology } from '../rules/topology.js';
import { FREE, shapeOf, freeEdges } from '../rules/rules.js';

export const LEVELS = 2;
export const LEVEL_NAMES = ['kritzler', 'sammler', 'kettenkenner', 'rechenmeister'];

function sides(state, topo, b) {
  let n = 0;
  for (const e of topo.boxes[b].edges) if (state.edges[e] !== FREE) n++;
  return n;
}

/** Striche nach Art: schließt ein Kästchen, ist sicher (keine dritte Seite), oder verschenkt. */
export function classify(state) {
  const topo = topology(shapeOf(state));
  const closing = [], safe = [], giving = [];
  for (const e of freeEdges(state)) {
    let closes = false, gives = false;
    for (const b of topo.edges[e].boxes) {
      const n = sides(state, topo, b);
      if (n === 3) closes = true;
      if (n === 2) gives = true;
    }
    if (closes) closing.push(e);
    else if (gives) giving.push(e);
    else safe.push(e);
  }
  return { closing, safe, giving, topo };
}

/** Wie viele Kästchen kann die nächste Person nach Strich e nacheinander schließen? */
export function chainAfter(state, topo, e) {
  const taken = new Set([e]);
  const isSet = (x) => taken.has(x) || state.edges[x] !== FREE;
  const count = (b) => topo.boxes[b].edges.reduce((n, x) => n + (isSet(x) ? 1 : 0), 0);
  const done = new Set();
  const queue = [...topo.edges[e].boxes];
  let boxes = 0;
  while (queue.length) {
    const b = queue.pop();
    if (done.has(b) || state.boxes[b] !== FREE) continue;
    const n = count(b);
    if (n === 4) { done.add(b); boxes++; continue; }
    if (n !== 3) continue;
    const missing = topo.boxes[b].edges.find((x) => !isSet(x));
    taken.add(missing);
    done.add(b);
    boxes++;
    for (const nb of topo.edges[missing].boxes) if (!done.has(nb)) queue.push(nb);
  }
  return boxes;
}

const pick = (list, rng) => list[Math.floor(rng() * list.length)];

/** Zug wählen: { e } oder { pass: true }. */
export function choose(state, seat, level, { rng }) {
  const { closing, safe, giving, topo } = classify(state);
  const canPass = !state.zugzwang;
  if (level <= 1) {
    if (closing.length && rng() < 0.5) return { e: pick(closing, rng) };
    if (safe.length) return { e: pick(safe, rng) };
    if (canPass && rng() < 0.5) return { pass: true };
    if (closing.length) return { e: pick(closing, rng) };
    return { e: pick(giving, rng) };
  }
  // Stufe 2: Sammler
  if (closing.length) return { e: pick(closing, rng) };
  if (safe.length) {
    // gelegentlich absichtlich schwächer: irgendein sicherer Strich ist hier ohnehin gleichwertig
    return { e: pick(safe, rng) };
  }
  if (canPass) return { pass: true };
  let best = [], cost = Infinity;
  for (const e of giving) {
    const c = chainAfter(state, topo, e);
    if (c < cost) { cost = c; best = [e]; } else if (c === cost) best.push(e);
  }
  return { e: pick(best, rng) };
}
