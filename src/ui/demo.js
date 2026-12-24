// Lebendes Mini-Feld auf dem Start: Zwei KI-Sitze spielen eine kleine Zufallsform, danach beginnt die nächste.
import { createGame, applyMove, result } from '../rules/rules.js';
import { choose } from '../ai/ai.js';
import { randomShape } from '../shapes/shapes.js';
import { createBoard } from './board.js';

/** Startet die Vorführung in `svg`. Sie endet von selbst, sobald `svg` nicht mehr im Dokument steht. */
export function startDemo(svg, { colors, calm }) {
  const board = createBoard(svg, { canMove: () => false, onMove() {} });
  let state, chain = 0;
  const begin = () => {
    state = createGame({ shape: randomShape(14, Math.floor(Math.random() * 1e9)), players: 2, first: 0, border: true });
    chain = 0;
    board.setup(state, colors, ['A', 'B']);
  };
  const move = () => {
    const seat = state.turn;
    const m = choose(state, seat, 2, { rng: Math.random });
    const out = applyMove(state, seat, m);
    const closed = out.events.filter((e) => 'box' in e).length;
    chain = closed ? chain + closed : 0;
    state = out.state;
    return m.e;
  };
  begin();
  // Weniger Bewegung: ein halb gespieltes Feld, das stehen bleibt.
  if (calm) {
    while (!result(state) && state.boxes.filter((o) => o >= 0).length < 7) move();
    board.update(state);
    return;
  }
  const step = () => {
    if (!svg.isConnected) return;
    if (document.hidden) { setTimeout(step, 1000); return; }
    if (result(state)) { begin(); setTimeout(step, 900); return; }
    const e = move();
    board.update(state, e, chain);
    setTimeout(step, result(state) ? 2600 : chain ? 330 : 800);
  };
  setTimeout(step, 600);
}
