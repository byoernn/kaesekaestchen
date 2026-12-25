import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, daySeed, dailyShape, recordDaily, dailyToday, DAILY_LEVEL } from '../src/ui/daily.js';
import plugin from '../src/plugin/index.js';
import { validateShape, shapeCells } from '../src/rules/shape.js';
import { createMatch, apply, chooseAi } from '../node_modules/truegames-core/src/shared/engine.js';
import { classify } from '../src/ai/ai.js';

const days = Array.from({ length: 366 }, (_, i) => dayKey(new Date(2027, 0, 1 + i, 12)));

test('Jeder Tag hat eine gültige, eigene Form, die immer gleich entsteht', () => {
  assert.equal(new Set(days.map(daySeed)).size, days.length);
  const forms = new Set();
  let last = '';
  for (const d of days) {
    const s = dailyShape(d);
    assert.equal(validateShape(s, 2), null, d);
    assert.ok(shapeCells(s).length >= 20, d);
    assert.deepEqual(dailyShape(d), s);
    const key = `${s.w}x${s.h}:${s.cells}`;
    assert.notEqual(key, last, `${d} wie am Vortag`);
    last = key;
    forms.add(key);
  }
  assert.ok(forms.size > 340, `${forms.size} verschiedene`);
});

test('Gleiche Züge am selben Tag: Die KI antwortet gleich, auch auf einem langsameren Gerät', () => {
  const play = (day, budgetMs) => {
    let m = createMatch(plugin, { options: { shape: dailyShape(day), daily: day, source: 'daily' }, seats: [{ kind: 'here', name: 'A' }, { kind: 'ai', level: DAILY_LEVEL, name: 'B' }], seed: daySeed(day) });
    while (!m.result) {
      const seat = m.state.turn;
      const c = classify(m.state);
      const move = seat === 0 ? { e: (c.closing.length ? c.closing : c.safe.length ? c.safe : c.giving)[0] }
        : chooseAi(plugin, m.state, 1, DAILY_LEVEL, { seed: m.seed, step: m.history.length, budgetMs });
      m = apply(plugin, m, { type: 'move', seat, move }).match;
    }
    return m.history.map((x) => x.move.e).join();
  };
  for (const d of days.slice(0, 25)) assert.equal(play(d, 300), play(d, 2000), d);
});

test('Bestwert und Serie', () => {
  let s = recordDaily(null, '2026-12-30', 9, 24);
  assert.deepEqual(s, { day: '2026-12-30', best: 9, total: 24, streak: 1 });
  s = recordDaily(s, '2026-12-30', 14, 24);
  s = recordDaily(s, '2026-12-30', 11, 24);
  assert.equal(s.best, 14);
  assert.equal(s.streak, 1);
  s = recordDaily(s, '2026-12-31', 5, 23);
  s = recordDaily(s, '2027-01-01', 8, 24); // über den Jahreswechsel
  assert.deepEqual(s, { day: '2027-01-01', best: 8, total: 24, streak: 3 });
  assert.equal(recordDaily(s, '2026-12-31', 20, 24), s, 'ein älterer Tag ändert nichts');
  assert.deepEqual(dailyToday(s, '2027-01-01'), { best: 8, total: 24, streak: 3 });
  assert.deepEqual(dailyToday(s, '2027-01-02'), { best: null, total: null, streak: 3 }, 'heute noch zu halten');
  assert.equal(dailyToday(s, '2027-01-03').streak, 0);
  assert.equal(recordDaily(s, '2027-01-03', 1, 24).streak, 1);
  assert.deepEqual(dailyToday(null, '2027-01-01'), { best: null, total: null, streak: 0 });
  // Zeitumstellung: 28.03.2027 hat in Deutschland nur 23 Stunden
  assert.equal(recordDaily({ day: '2027-03-28', best: 1, total: 24, streak: 4 }, '2027-03-29', 2, 24).streak, 5);
});

test('Plugin behält den Tag, verwirft aber Unsinn', () => {
  const o = (daily) => plugin.options({ shape: dailyShape(days[0]), daily, source: 'daily' }, { playerCount: 2 });
  assert.equal(o('2027-01-01').daily, '2027-01-01');
  assert.equal(o('2027-01-01').source, 'daily');
  assert.equal('daily' in o('<b>'), false);
  assert.equal('daily' in o(undefined), false);
});
