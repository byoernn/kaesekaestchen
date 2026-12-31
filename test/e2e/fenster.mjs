// Zwei Fenster, ein Spielstand: Ein altes Fenster überschreibt die neuere lokale Partie nicht, sondern übernimmt sie.
// Aufruf: npm run e2e
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { LocalRoom } from '../../node_modules/truegames-core/src/client/local-room.js';
import plugin from '../../src/plugin/index.js';
import { templateShape } from '../../src/shapes/shapes.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8133;
const base = `http://localhost:${PORT}/`;
/** Partie mit n Zügen. Beide Plätze sitzen am Gerät, außer der zweite ist eine KI. */
function after(n, ai = false) {
  const room = LocalRoom.create(plugin, { options: { shape: templateShape('square', 9), undo: true, first: 'seat1' }, seats: [{ kind: 'here', name: 'Ana' }, ai ? { kind: 'ai', level: 1, name: 'KI' } : { kind: 'here', name: 'Ben' }], seed: 4 }, {});
  for (let i = 0; i < n; i++) room.move(room.state.turn, { e: room.state.edges.indexOf(-1) });
  return JSON.stringify(room.snapshot());
}
const all = (() => { let n = 0; try { for (;; n++) { const s = JSON.parse(after(n + 1)); if (s.history.length < n + 1) return n; } } catch { return n; } })();
const early = after(1), far = after(5), last = after(all - 1);

const server = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT: String(PORT), OFFLINE: '1' }, stdio: 'ignore' });
let failed = false;
try {
  await new Promise((r) => setTimeout(r, 500));
  const browser = await chromium.launch(), errors = [];
  // Playwright hält jedes Fenster für vorn. Darum stellen wir Vorder- und Hintergrund selbst.
  const front = async (p, on) => { await p.evaluate((v) => { Object.defineProperty(document, 'hidden', { value: !v, configurable: true }); document.hasFocus = () => v; document.dispatchEvent(new Event('visibilitychange')); if (v) dispatchEvent(new Event('focus')); }, on); await p.waitForTimeout(150); };
  const NOTE = /anderes Fenster hat weitergespielt|Another window has played on/;
  async function pair(start, { width = 390, height = 780, locale = 'de-DE' } = {}) {
    const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, locale, serviceWorkers: 'block' });
    const a = await ctx.newPage(), b = await ctx.newPage();
    for (const p of [a, b]) { p.setDefaultTimeout(6000); p.on('pageerror', (e) => errors.push(e.message)); await p.goto(`${base}icon.svg`); }
    const raw = () => b.evaluate(() => localStorage.getItem('kk.v1.local')), put = (s) => b.evaluate((x) => (x === null ? localStorage.removeItem('kk.v1.local') : localStorage.setItem('kk.v1.local', x)), s);
    await put(start); await a.goto(`${base}#/spiel`); await a.waitForSelector('svg.board .dot');
    const draw = async () => { await a.focus('svg.board'); await a.keyboard.press('ArrowRight'); await a.keyboard.press('Enter'); await a.waitForTimeout(100); };
    return { ctx, a, b, raw, put, draw, count: async () => JSON.parse(await raw()).history.length, note: () => a.locator('.toast.show').innerText().catch(() => '') };
  }
  const blind = (p) => p.evaluate(() => { document.hasFocus = () => false; });
  const cases = {
    'Zurückkehren übernimmt den neueren Stand und sagt es': async () => {
      const w = await pair(early); await front(w.a, false); await w.put(far); await front(w.a, true);
      assert.match(await w.note(), NOTE); assert.equal(await w.raw(), far); await w.draw(); assert.equal(await w.count(), 6); await w.ctx.close();
    },
    'Zug, Rücknahme und Aufgeben auf dem alten Feld gelten nicht': async () => {
      for (const act of [(w) => w.draw(), (w) => w.a.click('.actions .btn:has-text("Rückgängig")'), async (w) => { await w.a.click('button[aria-label="Menü"]'); await w.a.click('.overlay .btn:has-text("Aufgeben")'); await w.a.click('.overlay .btn.primary'); }]) {
        const w = await pair(early); await blind(w.a); await w.put(far); await w.a.waitForTimeout(150); await act(w); await w.a.waitForTimeout(150); assert.equal(await w.raw(), far); assert.match(await w.note(), NOTE); await w.ctx.close();
      }
    },
    'Startseite führt zum neueren Stand': async () => {
      const w = await pair(early); await w.a.evaluate(() => { location.hash = '#/'; }); await w.a.waitForSelector('#quick'); await blind(w.a); await w.put(far); await w.a.waitForTimeout(150);
      await w.a.click('a[href="#/spiel"]'); await w.a.waitForSelector('svg.board .dot'); await w.draw(); assert.equal(await w.count(), 6); await w.ctx.close();
    },
    'Neue Partie fragt mit dem neuen Stand noch einmal': async () => {
      const w = await pair(early); await w.a.evaluate(() => { location.hash = '#/'; }); await w.a.click('#quick'); await w.a.waitForSelector('.overlay'); await w.put(far); await w.a.waitForTimeout(150); await w.a.click('.overlay .btn.primary'); await w.a.waitForTimeout(200);
      assert.equal(await w.raw(), far); assert.equal(await w.a.locator('.overlay').count(), 1); await w.a.click('.overlay .btn.primary'); await w.a.waitForFunction(() => location.hash === '#/spiel'); assert.notEqual(await w.raw(), far); await w.ctx.close();
    },
    'Gelöscht: Die laufende Partie geht weiter': async () => {
      const w = await pair(early); await w.put(null); await w.a.waitForTimeout(150); await w.draw(); assert.equal(await w.count(), 2); await w.ctx.close();
    },
    'Revanche ersetzt keine Partie des anderen Fensters': async () => {
      const w = await pair(last); await w.draw(); await w.a.waitForSelector('.overlay .btn.primary'); await blind(w.a); await w.put(far); await w.a.waitForTimeout(150); await w.a.click('.overlay .btn.primary'); await w.a.waitForTimeout(150); assert.equal(await w.raw(), far); assert.match(await w.note(), NOTE); await w.ctx.close();
    },
    'Die KI zieht nur im Fenster, das gerade vorn ist': async () => {
      const w = await pair(after(0, true)), human = after(1, true); await blind(w.a); await w.put(human); await w.a.waitForTimeout(2500); assert.equal(await w.raw(), human, 'im Hintergrund zieht sie nicht'); await front(w.a, true); await w.a.waitForTimeout(2500); assert.ok(await w.count() > 1, 'vorn zieht sie'); await w.ctx.close();
    },
    'Meldung passt in kleine Fenster': async () => {
      for (const [width, height, locale] of [[320, 568, 'de-DE'], [568, 320, 'en-GB'], [390, 844, 'en-GB']]) { const w = await pair(early, { width, height, locale }); await front(w.a, false); await w.put(far); await front(w.a, true); assert.match(await w.note(), NOTE); const r = await w.a.locator('.toast').boundingBox(); assert.ok(r.x >= 0 && r.x + r.width <= width && r.y >= 0 && r.y + r.height <= height, JSON.stringify(r)); if (process.env.SHOTS) await w.a.screenshot({ path: `${process.env.SHOTS}/kk-fenster-${width}.png` }); await w.ctx.close(); }
    },
  };
  for (const [name, run] of Object.entries(cases)) { try { await run(); console.log('ok', name); } catch (e) { failed = true; console.log('FEHLER', name, e.message.split('\n').slice(0, 3).join(' ')); } }
  if (errors.length) { failed = true; console.log('FEHLER Skriptfehler', errors); }
  await browser.close();
} finally {
  server.kill();
}
process.exit(failed ? 1 : 0);
