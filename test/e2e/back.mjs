// Zurück-Taste (truegames-core, docs/architektur.md, 8.12): Im Menü ist der Verlauf leer,
// sonst führt „Zurück“ eine Ebene höher. Startet den Entwicklungs-Server selbst.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8131;
const server = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT: String(PORT), OFFLINE: '1' }, stdio: 'ignore' });
const base = `http://localhost:${PORT}/`;
await new Promise((r) => setTimeout(r, 500));
const browser = await chromium.launch();
const link = (h) => (page) => page.locator(`a[href="${h}"]:visible`).first().click();
const back = (page) => page.goBack();
const reload = (page) => page.reload();
const play = (page) => page.click('button.btn.primary');
const menu = (page) => page.click('button[aria-label="Menü"]');
const shut = async (page) => { await page.goBack(); await page.waitForSelector('.overlay', { state: 'detached' }); };
const FLOWS = [
  ['Regeln → Menü → Partie → Menü', '', [[link('#/regeln'), '#/regeln', 1], [link('#/'), '#/', 0], [link('#/neu'), '#/neu', 1], [play, '#/spiel', 1], [back, '#/', 0]]],
  ['Neu → Form, zweimal zurück', '', [[link('#/neu'), '#/neu', 1], [link('#/form'), '#/form', 2], [back, '#/neu', 1], [back, '#/', 0]]],
  ['Form → Knopf „Zurück“ → Menü', '', [[link('#/neu'), '#/neu', 1], [link('#/form'), '#/form', 2], [link('#/neu'), '#/neu', 1], [link('#/'), '#/', 0]]],
  ['Neuladen auf „Info“', '', [[link('#/info'), '#/info', 1], [reload, '#/info', 1], [link('#/'), '#/', 0]]],
  ['Direktlink „Regeln“', '#/regeln', [[back, '#/', 0]]],
  ['Partie neu geladen', '', [[link('#/neu'), '#/neu', 1], [play, '#/spiel', 1], [reload, '#/spiel', 1], [back, '#/', 0], [link('#/spiel'), '#/spiel', 1], [back, '#/', 0]]],
  ['Menü der Partie', '', [[link('#/neu'), '#/neu', 1], [play, '#/spiel', 1], [menu, '#/spiel', 2], [shut, '#/spiel', 1], [menu, '#/spiel', 2], [(page) => page.click('.overlay .btn:last-child'), '#/spiel', 1], [back, '#/', 0]]],
  ['Rückfrage „Aufgeben“', '', [[link('#/neu'), '#/neu', 1], [play, '#/spiel', 1], [menu, '#/spiel', 2], [(page) => page.click('.overlay .btn:has-text("Aufgeben")'), '#/spiel', 2], [shut, '#/spiel', 1], [back, '#/', 0]]],
];
let failed = false;
try {
  for (const [name, start, steps] of FLOWS) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, locale: 'de-DE' });
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    try {
      await page.goto(base + start);
      const cdp = await ctx.newCDPSession(page);
      const depth = async () => (await cdp.send('Page.getNavigationHistory')).currentIndex;
      for (const [step, want, level] of [[async () => {}, start || '#/', start ? null : 0], ...steps]) {
        await step(page);
        await page.waitForFunction((h) => location.hash === h, want);
        await page.waitForTimeout(150);
        assert.equal(await page.evaluate(() => location.hash), want);
        if (level !== null) assert.equal(await page.evaluate(() => history.state.nav.length - 1), level, `Ebene in ${want}`);
        if (want === '#/') {
          // about:blank liegt als erster Eintrag darunter
          assert.equal(await depth(), 1, 'Verlauf im Menü ist nicht leer');
          assert.ok(await page.locator('a[href="#/neu"]').first().isVisible(), 'Menü ist nicht zu sehen');
        }
      }
      assert.deepEqual(errors, []);
      console.log('ok', name);
    } catch (e) { failed = true; console.log('FEHLER', name, e.message); }
    await ctx.close();
  }
} finally {
  await browser.close();
  server.kill();
}
process.exit(failed ? 1 : 0);
