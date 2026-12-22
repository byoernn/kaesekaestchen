// Regelmodul Käsekästchen. Reine Funktionen, Zustände sind JSON-serialisierbar.
// Genutzt von Spielfeld, KI und (ab M2) vom Plugin für den Kern.
import { topology } from './topology.js';
import { validateShape } from './shape.js';

export const FREE = -1;
/** Strich am Umriss oder an einem Loch, ab Start gezogen (Option „Rand vorgezeichnet“). Gehört niemandem. */
export const BORDER = -2;

/**
 * Neue Partie anlegen.
 * @param {object} p
 * @param {{w:number,h:number,cells:string}} p.shape
 * @param {number} p.players Zahl der Sitze
 * @param {boolean} [p.zugzwang=true] true: Strich ist Pflicht, kein Aussetzen
 * @param {boolean} [p.undo=false] Option Rückgängig
 * @param {number} [p.first=0] Sitz, der beginnt
 */
export function createGame({ shape, players, zugzwang = true, undo = false, first = 0, border = false }) {
  const err = validateShape(shape, players);
  if (err) throw new Error(err);
  if (!Number.isInteger(players) || players < 2 || players > 16) throw new Error('bad_players');
  const topo = topology(shape);
  const order = Array.from({ length: players }, (_, i) => i);
  return {
    w: shape.w,
    h: shape.h,
    cells: shape.cells,
    edges: topo.edges.map((e) => (border && e.boxes.length === 1 ? BORDER : FREE)),
    boxes: new Array(topo.boxes.length).fill(FREE),
    order,
    turn: first,
    out: [],
    passStreak: 0,
    zugzwang,
    undo,
  };
}

export function shapeOf(state) {
  return { w: state.w, h: state.h, cells: state.cells };
}

/** Sitze, die noch mitspielen. */
export function activeSeats(state) {
  return state.order.filter((s) => !state.out.includes(s));
}

/** Kästchen pro Sitz. */
export function scores(state) {
  const out = {};
  for (const s of state.order) out[s] = 0;
  for (const o of state.boxes) if (o !== FREE) out[o]++;
  return out;
}

/** Freie Striche als Indizes. */
export function freeEdges(state) {
  const out = [];
  for (let i = 0; i < state.edges.length; i++) if (state.edges[i] === FREE) out.push(i);
  return out;
}

/** Ergebnis oder null, solange die Partie läuft. */
export function result(state) {
  const active = activeSeats(state);
  let reason = null;
  if (state.boxes.every((o) => o !== FREE)) reason = 'filled';
  else if (active.length <= 1) reason = 'lastStanding';
  else if (!state.zugzwang && state.passStreak >= active.length) reason = 'allPassed';
  if (!reason) return null;
  const sc = scores(state);
  const seats = [...state.order].sort((a, b) => sc[b] - sc[a]);
  const ranking = [];
  for (const s of seats) {
    const last = ranking[ranking.length - 1];
    if (last && sc[last[0]] === sc[s]) last.push(s);
    else ranking.push([s]);
  }
  return { ranking, scores: sc, reason };
}

function nextSeat(state, from) {
  const active = activeSeats(state);
  if (active.length === 0) return from;
  const idx = state.order.indexOf(from);
  for (let i = 1; i <= state.order.length; i++) {
    const s = state.order[(idx + i) % state.order.length];
    if (active.includes(s)) return s;
  }
  return from;
}

/**
 * Zug ausführen. Züge: { e: Strichindex } oder { pass: true }.
 * Liefert { state, events } oder { error }.
 * events: [{ edge, seat }] und [{ box, seat }] für geschlossene Kästchen,
 *         [{ pass: seat }], [{ end: result }]
 */
export function applyMove(state, seat, move) {
  if (result(state)) return { error: 'game_over' };
  if (seat !== state.turn) return { error: 'not_your_turn' };
  if (!move || typeof move !== 'object') return { error: 'invalid_move' };
  const next = structuredClone(state);
  const events = [];

  if (move.pass === true) {
    if (state.zugzwang) return { error: 'pass_not_allowed' };
    next.passStreak = state.passStreak + 1;
    next.turn = nextSeat(next, seat);
    events.push({ pass: seat });
  } else if (Number.isInteger(move.e)) {
    const topo = topology(shapeOf(state));
    const edge = topo.edges[move.e];
    if (!edge) return { error: 'invalid_move' };
    if (state.edges[move.e] !== FREE) return { error: 'edge_taken' };
    next.edges[move.e] = seat;
    events.push({ edge: move.e, seat });
    let closed = 0;
    for (const b of edge.boxes) {
      if (next.boxes[b] !== FREE) continue;
      if (topo.boxes[b].edges.every((ei) => next.edges[ei] !== FREE)) {
        next.boxes[b] = seat;
        closed++;
        events.push({ box: b, seat });
      }
    }
    next.passStreak = 0;
    // Extrazug: Wer ein Kästchen schließt, ist sofort wieder dran.
    if (closed === 0) next.turn = nextSeat(next, seat);
  } else {
    return { error: 'invalid_move' };
  }

  const res = result(next);
  if (res) events.push({ end: res });
  return { state: next, events };
}

/** Sitz scheidet aus (Aufgeben). Seine Kästchen bleiben in der Wertung. */
export function removeSeat(state, seat) {
  if (state.out.includes(seat)) return state;
  const next = structuredClone(state);
  next.out.push(seat);
  if (next.turn === seat) next.turn = nextSeat(next, seat);
  next.passStreak = 0;
  return next;
}

/** Zustand aus Startzustand und Zugliste nachspielen. history: [{ seat, move } | { seat, resign: true }] */
export function replay(initial, history) {
  let s = initial;
  for (const h of history) {
    if (h.resign) { s = removeSeat(s, h.seat); continue; }
    const r = applyMove(s, h.seat, h.move);
    if (r.error) throw new Error(`replay_failed:${r.error}`);
    s = r.state;
  }
  return s;
}

/**
 * Wie viele Einträge der Zugliste „Rückgängig“ entfernt, oder 0.
 * `own`: die Sitze der Menschen an diesem Gerät.
 * mode 'local': bis vor den letzten Zug eines eigenen Sitzes, auch KI-Züge danach.
 * mode 'online': nur der letzte Zug, wenn er von einem eigenen Sitz kam.
 */
export function undoCount(state, history, own, mode = 'local') {
  if (!state.undo || history.length === 0) return 0;
  if (mode === 'online') {
    const last = history[history.length - 1];
    return own.includes(last.seat) && !last.resign ? 1 : 0;
  }
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].resign) return 0;
    if (own.includes(history[i].seat)) return history.length - i;
  }
  return 0;
}
