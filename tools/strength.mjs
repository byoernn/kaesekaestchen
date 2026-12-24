// Stärketest der KI (docs/spiel.md, Kapitel 4): jede Stufe gegen die nächstniedrigere, mit vorgezeichnetem Rand
// (Standardregel) und ohne. Zufallsformen, abwechselnder Beginn. Erwartet: je Paar mindestens 70 % Siege.
//   node tools/strength.mjs [Partien=200] [Paar oder „alle“, z. B. 4,3] [Rand: beide | mit | ohne] [Kästchen=24]
// Die Partien laufen auf mehrere Threads verteilt; ein Kern bleibt frei, damit Stufe 4 ihre Rechenzeit bekommt.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { choose } from '../src/ai/ai.js';
import { createGame, applyMove, result, scores } from '../src/rules/rules.js';
import { randomShape, rng } from '../src/shapes/shapes.js';

function play(a, b, border, boxes, g) {
  let s = createGame({ shape: randomShape(boxes, 5000 + g), players: 2, first: g % 2, border });
  const r = rng(g + 1);
  let slowest = 0;
  while (!result(s)) {
    const t = Date.now();
    s = applyMove(s, s.turn, choose(s, s.turn, s.turn === 0 ? a : b, { rng: r, budgetMs: 300 })).state;
    slowest = Math.max(slowest, Date.now() - t);
  }
  const sc = scores(s);
  return { diff: sc[0] - sc[1], slowest };
}

if (!isMainThread) {
  parentPort.on('message', ({ a, b, border, boxes, g }) => parentPort.postMessage(play(a, b, border, boxes, g)));
} else {
  const N = Number(process.argv[2] || 200);
  const pairs = process.argv[3] && process.argv[3] !== 'alle' ? [process.argv[3].split(',').map(Number)] : [[2, 1], [3, 2], [4, 3]];
  const borders = { mit: [true], ohne: [false] }[process.argv[4]] || [true, false];
  const boxes = Number(process.argv[5] || 24);
  const threads = Array.from({ length: Math.max(1, availableParallelism() - 1) }, () => new Worker(new URL(import.meta.url), { workerData }));
  let failed = false;
  for (const border of borders) {
    for (const [a, b] of pairs) {
      let wins = 0, ties = 0, slowest = 0, next = 0;
      const t0 = Date.now();
      await Promise.all(threads.map((w) => new Promise((resolve, reject) => {
        const step = () => { if (next < N) w.postMessage({ a, b, border, boxes, g: next++ }); else { w.off('message', got); w.off('error', reject); resolve(); } };
        const got = (m) => { if (m.diff > 0) wins++; else if (m.diff === 0) ties++; slowest = Math.max(slowest, m.slowest); step(); };
        w.on('message', got);
        w.on('error', reject);
        step();
      })));
      const rate = wins / N;
      if (rate < 0.7) failed = true;
      console.log(`Stufe ${a} gegen ${b}, ${border ? 'mit' : 'ohne'} Rand, ${boxes} Kästchen: ${wins}/${N} Siege (${(rate * 100).toFixed(1)} %), ${ties} Remis, längster Zug ${slowest} ms, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
  }
  process.exit(failed ? 1 : 0);
}
