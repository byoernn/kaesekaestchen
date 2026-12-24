// E2E Klang und Moment: Kästchen füllt sich, Kette zählt, Vibration je Ereignis, Schalter für Klänge,
// Ergebnis erst nach dem Schlussmoment. Mit Touch gespielt.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8128;
const server = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT: String(PORT), OFFLINE: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((r) => server.stdout.once('data', r));
const shots = process.env.SHOTS || '';
const browser = await chromium.launch();
let failed = false;
const check = (name, ok, info = '') => { console.log(ok ? 'ok  ' : 'FEHLER', name, info); if (!ok) failed = true; };
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'de-DE' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => {
    window.log = { tones: [], noise: 0, buzz: [] };
    const osc = AudioContext.prototype.createOscillator, buf = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createOscillator = function () { const o = osc.call(this); const start = o.start; o.start = function (t) { window.log.tones.push(Math.round(o.frequency.value)); return start.call(o, t); }; return o; };
    AudioContext.prototype.createBufferSource = function () { window.log.noise++; return buf.call(this); };
    navigator.vibrate = (p) => { window.log.buzz.push(p); return true; };
  });
  await page.goto(`http://localhost:${PORT}/#/neu`);
  await page.locator('button.chip').nth(1).tap(); // Quadrat
  while ((await page.locator('.seat input').count()) < 2) await page.locator('.seat').nth(1).locator('button.chip').first().tap();
  await page.locator('.page button.btn.primary').last().tap();
  await page.waitForSelector('svg.board .dot');
  // Kästchen für Kästchen: alle Striche in dieser Reihenfolge, mit Rand schließt so fast jeder zweite etwas.
  const plan = await page.evaluate(async () => {
    const { topology } = await import('/src/rules/topology.js');
    const topo = topology(JSON.parse(localStorage.getItem('kk.v1.local')).options.shape);
    const m = document.querySelector('svg.board').getScreenCTM();
    const list = [...new Set(topo.boxes.flatMap((b) => b.edges))].filter((i) => topo.edges[i].boxes.length === 2);
    return list.map((i) => { const e = topo.edges[i]; const p = new DOMPoint((e.x1 + e.x2) / 2, (e.y1 + e.y2) / 2).matrixTransform(m); return [p.x, p.y]; });
  });
  const log = () => page.evaluate(() => window.log);
  const boxes = () => page.locator('svg.board .boxes > g').count();
  await page.touchscreen.tap(...plan[0]);
  let l = await log();
  check('Strich klingt und vibriert kurz', l.noise === 1 && l.tones.length === 0 && l.buzz.join() === '10', JSON.stringify(l));
  let i = 1;
  while (!(await boxes())) await page.touchscreen.tap(...plan[i++]);
  check('Kästchen füllt sich', (await page.locator('svg.board .boxes > g.fill').count()) >= 1);
  check('Punktestand hüpft', (await page.locator('.player b.bump').count()) === 1);
  l = await log();
  check('Kästchen klingt und vibriert anders', l.tones.length >= 2 && Array.isArray(l.buzz.at(-1)), JSON.stringify(l.buzz.at(-1)));
  // Stumm schalten über das Menü der Partie.
  await page.locator('.bar .btn').last().tap();
  await page.locator('#sound-toggle').tap();
  await page.locator('.overlay .btn').last().tap();
  const quiet = (await log()).noise;
  await page.touchscreen.tap(...plan[i++]);
  check('Schalter macht stumm', (await log()).noise === quiet && (await page.evaluate(() => JSON.parse(localStorage.getItem('kk.v1.settings')).sound)) === false);
  await page.locator('.bar .btn').last().tap();
  await page.locator('#sound-toggle').tap();
  await page.locator('.overlay .btn').last().tap();
  let chain = false;
  while (i < plan.length) {
    await page.touchscreen.tap(...plan[i++]);
    if (await page.locator('.chain').count()) { if (!chain && shots) { await page.waitForTimeout(200); await page.screenshot({ path: `${shots}/moment-kette.png` }); } chain = true; }
  }
  check('Kettenzähler erscheint', chain);
  check('Feld bleibt nach dem letzten Kästchen sichtbar', (await page.locator('.overlay').count()) === 0 && (await page.locator('.boxes > g.cheer').count()) > 0);
  if (shots) { await page.waitForTimeout(450); await page.screenshot({ path: `${shots}/moment-ende.png` }); }
  check('Ergebnis folgt', await page.waitForSelector('.overlay .result', { timeout: 4000 }).then(() => true, () => false));
  if (shots) { await page.waitForTimeout(500); await page.screenshot({ path: `${shots}/moment-ergebnis.png` }); }
  // Alter, beendeter Stand: Ergebnis sofort, ohne Klang.
  await page.reload();
  check('Beendete Partie zeigt das Ergebnis sofort', await page.waitForSelector('.overlay .result', { timeout: 700 }).then(() => true, () => false) && (await log()).tones.length === 0);
  check('keine Fehler', errors.length === 0, errors.join(' | '));

  // Weniger Bewegung: keine Animation an Feld und Punktestand.
  const still = await (await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 } })).newPage();
  await still.goto(`http://localhost:${PORT}/`);
  check('prefers-reduced-motion', await still.evaluate(() => { const s = document.createElement('b'); s.className = 'bump'; document.body.append(s); return getComputedStyle(s).animationName === 'none'; }));
} finally {
  await browser.close();
  server.kill();
}
process.exit(failed ? 1 : 0);
