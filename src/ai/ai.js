// KI für Käsekästchen. Arbeitet auf dem Graphen aus Strichen und Kästchen,
// damit sie mit jeder Feldform zurechtkommt. Stufen: 1 Kritzler, 2 Sammler, 3 Kettenkenner, 4 Rechenmeister.
import { topology } from '../rules/topology.js';
import { FREE, shapeOf, freeEdges, activeSeats, scores } from '../rules/rules.js';
import { chooseChains } from './chains.js';
import { exactMove } from './exact.js';
import { deepMove } from './deep.js';

export const LEVELS = 4;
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

export const pick = (list, rng) => list[Math.floor(rng() * list.length)];

/** Kleinstes Opfer: der verschenkte Strich, nach dem die nächste Person am wenigsten schließen kann. */
export function cheapestGift(state, topo, giving, rng) {
  let best = [], cost = Infinity;
  for (const e of giving) {
    const c = chainAfter(state, topo, e);
    if (c < cost) { cost = c; best = [e]; } else if (c === cost) best.push(e);
  }
  return { e: pick(best, rng), cost };
}

/** Führt die Person am Zug (oder liegt gleichauf)? */
export function leading(state, seat) {
  const sc = scores(state);
  return activeSeats(state).every((s) => s === seat || sc[seat] >= sc[s]);
}

/** Zug wählen: { e } oder { pass: true }. */
// In Cloudflare Workers steht Date.now() während einer Rechnung still. Dort begrenzt die Zahl der Suchknoten
// die Rechenzeit (gemessen: tiefe Suche rund 3000, Paritätssuche rund 40 Knoten pro ms, gerundet nach unten).
const FROZEN_CLOCK = globalThis.navigator?.userAgent === 'Cloudflare-Workers';
const nodeCap = (ms, perMs) => (FROZEN_CLOCK ? Math.floor(ms * perMs) : Infinity);

// Stufe 3 sucht mit fester Knotenzahl statt nach der Uhr: So zieht sie auf jedem Gerät gleich (Tagesaufgabe).
// 99 % der Suchen brauchen weniger; das Zeitlimit bleibt nur als Notbremse.
const LEVEL3_NODES = 12000;

export function choose(state, seat, level, { rng, budgetMs }) {
  const { closing, safe, giving, topo } = classify(state);
  const canPass = !state.zugzwang;
  if (level <= 1) {
    if (closing.length && rng() < 0.5) return { e: pick(closing, rng) };
    if (safe.length) return { e: pick(safe, rng) };
    if (canPass && rng() < 0.5) return { pass: true };
    if (closing.length) return { e: pick(closing, rng) };
    return { e: pick(giving, rng) };
  }
  const t0 = Date.now();
  const budget = budgetMs ?? 300;
  if (level >= 4) {
    // Zwei Personen mit Zugzwang: tiefe exakte Suche, sonst exakt bei wenigen freien Strichen.
    const d = deepMove(state, seat, { budgetMs: budget * 0.6, maxNodes: nodeCap(budget * 0.6, 3000), maxFree: 34, rng });
    if (d) return { e: d.e };
    const m = exactMove(state, seat, { rng });
    if (m) return m;
  }
  if (level >= 3) {
    return chooseChains(state, seat, { rng, budgetMs: Math.max(20, budget - (Date.now() - t0)), maxNodes: level >= 4 ? nodeCap(budget * 0.4, 40) : Math.min(LEVEL3_NODES, nodeCap(budget * 0.4, 40)), classified: { closing, safe, giving, topo }, maxSafe: level >= 4 ? 40 : 14 });
  }
  // Stufe 2: Sammler
  if (closing.length) return { e: pick(closing, rng) };
  if (safe.length) {
    // gelegentlich absichtlich schwächer: irgendein sicherer Strich ist hier ohnehin gleichwertig
    return { e: pick(safe, rng) };
  }
  if (canPass) return { pass: true };
  return { e: cheapestGift(state, topo, giving, rng).e };
}
