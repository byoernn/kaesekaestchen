// E2E Tagesaufgabe: Zwei Geräte spielen am selben Tag dieselben Züge und bekommen dieselbe Partie.
// Dazu Bestwert, Serie, Teilen, Fortsetzen, neuer Versuch und der nächste Tag. Mit Touch, Uhr des Browsers gestellt.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8129;
const base = `http://localhost:${PORT}`;
const server = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT: String(PORT), OFFLINE: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((r) => server.stdout.once('data', r));
const shots = process.env.SHOTS || '';
const browser = await chromium.launch();
let failed = false;
const check = (name, ok, info = '') => { console.log(ok ? 'ok  ' : 'FEHLER', name, info); if (!ok) failed = true; };
const errors = [];

async function device(viewport, slow) {
  const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: true, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  // 23:30 UTC am 30.12. ist in Berlin schon der 31.12.
  await page.clock.setSystemTime(new Date('2026-12-30T23:30:00Z'));
  await page.addInitScript(() => { Object.defineProperty(navigator, 'share', { value: undefined }); });
  if (slow) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(`${base}/`);
  await page.waitForSelector('#daily');
  return page;
}
const saved = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(`kk.v1.${k}`)), key);

/** Bis zum Ende spielen; der Mensch nimmt immer den ersten schließenden, sonst den ersten sicheren Strich. */
async function play(page, stopAfter = Infinity) {
  for (let n = 0, guard = 0; guard < 2000 && n < stopAfter; guard++) {
    const p = await page.evaluate(async () => {
      const [{ topology }, { flipped }, { classify }, plugin, { replay }] = await Promise.all([import('/src/rules/topology.js'), import('/src/ui/board.js'), import('/src/ai/ai.js'), import('/src/plugin/index.js'), import('/vendor/truegames-core/shared/engine.js')]);
      const m = replay(plugin.default, JSON.parse(localStorage.getItem('kk.v1.local')));
      if (m.result) return null;
      if (m.state.turn !== 0) return { wait: true };
      const c = classify(m.state);
      const e = (c.closing.length ? c.closing : c.safe.length ? c.safe : c.giving)[0];
      const svg = document.querySelector('svg.board'), v = svg.viewBox.baseVal;
      const topo = topology(m.state);
      const same = Math.abs(v.width - topo.w - 1.4) < 0.01 && Math.abs(v.height - topo.h - 1.4) < 0.01;
      const x = (same ? topo : flipped(topo)).edges[e];
      const q = new DOMPoint((x.x1 + x.x2) / 2, (x.y1 + x.y2) / 2).matrixTransform(svg.getScreenCTM());
      return { x: q.x, y: q.y };
    });
    if (!p) return;
    if (p.wait) { await page.waitForTimeout(60); continue; }
    await page.touchscreen.tap(p.x, p.y);
    const ok = page.locator('.actions .btn.primary:has(.icon)');
    if (await ok.count()) await ok.tap();
    n++;
  }
}

try {
  const [a, b] = await Promise.all([device({ width: 390, height: 844 }), device({ width: 360, height: 640 }, true)]);
  check('Start nennt die Aufgabe', (await a.locator('#daily').innerText()).includes('Für alle gleich'));
  if (shots) await a.screenshot({ path: `${shots}/daily-start.png` });
  await Promise.all([a, b].map(async (p) => { await p.locator('#daily').tap(); await p.waitForSelector('.game svg.board .dot'); }));
  check('Tag nach Ortszeit', (await saved(a, 'local')).options.daily === '2026-12-31');
  // Mittendrin zum Start und zurück: Die Aufgabe geht weiter, ohne Rückfrage.
  await play(a, 2);
  await a.goto(`${base}/#/`);
  const before = (await saved(a, 'local')).history.length;
  await a.locator('#daily').tap();
  await a.waitForSelector('.game svg.board .dot');
  check('Laufende Aufgabe geht weiter', (await saved(a, 'local')).history.length >= before && before >= 2);
  await Promise.all([play(a), play(b)]);
  await Promise.all([a, b].map((p) => p.waitForSelector('.overlay .result', { timeout: 6000 })));
  const [ha, hb] = [await saved(a, 'local'), await saved(b, 'local')];
  check('Zwei Geräte, dieselbe Partie', JSON.stringify(ha.history) === JSON.stringify(hb.history) && ha.options.shape.cells === hb.options.shape.cells, `${ha.history.length} Züge`);
  const d = await saved(a, 'daily');
  check('Bestwert gespeichert', d.day === '2026-12-31' && d.streak === 1 && d.best > 0 && d.best <= d.total, JSON.stringify(d));
  check('Stufe für „Sofort spielen“ bleibt', !(await saved(a, 'settings')).level);
  check('Ergebnis passt ohne Scrollen auf 360 × 640', await b.evaluate(() => { const c = document.querySelector('.overlay .card'); return c.scrollHeight <= c.clientHeight + 1 && c.scrollWidth <= c.clientWidth; }));
  if (shots) { await a.waitForTimeout(500); await a.screenshot({ path: `${shots}/daily-ergebnis.png` }); await b.screenshot({ path: `${shots}/daily-ergebnis-klein.png` }); }
  await a.locator('#daily-share').tap();
  await a.waitForSelector('#daily-share:has-text("Kopiert")');
  const text = await a.evaluate(() => navigator.clipboard.readText());
  check('Teilen', text.includes(`31. Dezember: ${d.best} von ${d.total}`) && text.includes(base), text);
  // Neuer Versuch: gleiche Form, eigene Partie.
  await a.locator('.overlay .btn.primary').tap();
  await a.waitForFunction(() => JSON.parse(localStorage.getItem('kk.v1.local')).history.length <= 1);
  check('Neuer Versuch mit derselben Form', (await saved(a, 'local')).options.shape.cells === ha.options.shape.cells && (await a.locator('.overlay .card').count()) === 0);
  // Nächster Tag beim zweiten Gerät: andere Form, Serie noch zu halten, Bestwert offen.
  await b.clock.setSystemTime(new Date('2027-01-01T10:00:00Z'));
  await b.goto(`${base}/#/`);
  await b.reload();
  const label = await b.locator('#daily').innerText();
  check('Nächster Tag', label.includes('Für alle gleich') && label.includes('Serie: 1 Tag'), label.replace(/\n/g, ' | '));
  await b.locator('#daily').tap();
  await b.waitForSelector('.game svg.board .dot');
  const next = await saved(b, 'local');
  check('Neue Form am neuen Tag', next.options.daily === '2027-01-01' && next.options.shape.cells !== hb.options.shape.cells);
  await b.waitForFunction(() => document.querySelector('.status').textContent.includes('Du bist dran'));
  await b.locator('.bar .btn').last().tap();
  await b.locator('.overlay .btn:has-text("Aufgeben")').tap();
  await b.locator('.overlay .btn.primary').tap();
  await b.waitForSelector('.overlay .result', { timeout: 6000 });
  check('Aufgeben zählt nicht', (await saved(b, 'daily')).day === '2026-12-31');
  check('keine Fehler', errors.length === 0, errors.join(' | '));
} finally {
  await browser.close();
  server.kill();
}
process.exit(failed ? 1 : 0);
