// Stärketest der KI (docs/spiel.md, Kapitel 4): jede Stufe gegen die nächstniedrigere,
// Zufallsformen mit 24 Kästchen, abwechselnder Beginn. Erwartet: mindestens 70 % Siege.
//   node tools/strength.mjs [Partien=200] [Paar, z. B. 4,3]
import { choose } from '../src/ai/ai.js';
import { createGame, applyMove, result, scores } from '../src/rules/rules.js';
import { randomShape, rng } from '../src/shapes/shapes.js';

const N = Number(process.argv[2] || 200);
const pairs = process.argv[3] ? [process.argv[3].split(',').map(Number)] : [[2, 1], [3, 2], [4, 3]];
let failed = false;
for (const [a, b] of pairs) {
  let wins = 0, ties = 0, slowest = 0;
  const t0 = Date.now();
  for (let g = 0; g < N; g++) {
    let s = createGame({ shape: randomShape(24, 5000 + g), players: 2, first: g % 2 });
    const r = rng(g + 1);
    while (!result(s)) {
      const t = Date.now();
      s = applyMove(s, s.turn, choose(s, s.turn, s.turn === 0 ? a : b, { rng: r, budgetMs: 300 })).state;
      slowest = Math.max(slowest, Date.now() - t);
    }
    const sc = scores(s);
    if (sc[0] > sc[1]) wins++; else if (sc[0] === sc[1]) ties++;
  }
  const rate = wins / N;
  if (rate < 0.7) failed = true;
  console.log(`Stufe ${a} gegen ${b}: ${wins}/${N} Siege (${(rate * 100).toFixed(1)} %), ${ties} Remis, längster Zug ${slowest} ms, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
process.exit(failed ? 1 : 0);
