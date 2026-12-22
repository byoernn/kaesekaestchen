// In Cloudflare Workers steht Date.now() während einer Rechnung still. Die KI muss dann über die Knotenzahl enden.
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('KI endet auch bei stehender Uhr (Cloudflare Workers)', async () => {
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Cloudflare-Workers' }, configurable: true });
  const realNow = Date.now;
  const { choose } = await import('../src/ai/ai.js?frozen');
  const { classify } = await import('../src/ai/ai.js');
  const { createGame, applyMove, result } = await import('../src/rules/rules.js');
  const { templateShape, rng } = await import('../src/shapes/shapes.js');
  let s = createGame({ shape: templateShape('square', 400), players: 2 });
  const r = rng(5);
  while (!result(s) && classify(s).safe.length > 30) {
    const c = classify(s);
    s = applyMove(s, s.turn, { e: c.closing[0] ?? c.safe[Math.floor(r() * c.safe.length)] }).state;
  }
  let slowest = 0;
  const frozen = realNow();
  try {
    for (let i = 0; i < 20 && !result(s); i++) {
      const t = performance.now();
      Date.now = () => frozen;
      const m = choose(s, s.turn, 4, { rng: r, budgetMs: 300 });
      Date.now = realNow;
      slowest = Math.max(slowest, performance.now() - t);
      s = applyMove(s, s.turn, m).state;
    }
  } finally {
    Date.now = realNow;
  }
  assert.ok(slowest < 1500, `${Math.round(slowest)} ms`);
});
