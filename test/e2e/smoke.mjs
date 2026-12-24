// E2E: startet den Dev-Server, spielt eine Partie per Klick zu Ende, prüft Handy-Breite und Fehler.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8123;
const server = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT: String(PORT), OFFLINE: '1' }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 400));
const shots = process.env.SHOTS || '';
const browser = await chromium.launch();
let failed = false;
try {
  for (const [name, opts] of [['desktop', { viewport: { width: 1000, height: 800 } }], ['phone', { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }], ['dark-en', { viewport: { width: 390, height: 780 }, colorScheme: 'dark', locale: 'en-US' }]]) {
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`http://localhost:${PORT}/`);
    await page.click('a[href="#/neu"]');
    await page.click('button.chip >> nth=1'); // Vorlage Quadrat
    if (name === 'phone') { await page.click('.seat button.chip >> nth=1'); await page.click('.seat button.chip >> nth=1'); } // zweiter Sitz: KI → Einladen → Hier
    if (shots) await page.screenshot({ path: `${shots}/${name}-neu.png`, fullPage: true });
    await page.click('button.btn.primary');
    await page.waitForSelector('svg.board .dot');
    const dots = await page.locator('svg.board .dot').count();
    // Partie zu Ende spielen: Klick oder Tipp auf die Mitte eines freien Strichs.
    const nextPoint = () => page.evaluate(async () => {
      const { topology } = await import('/src/rules/topology.js');
      const saved = JSON.parse(localStorage.getItem('kk.v1.local'));
      const plugin = (await import('/src/plugin/index.js')).default;
      const { replay: replayMatch } = await import('/vendor/truegames-core/shared/engine.js');
      const m = replayMatch(plugin, saved);
      const st = m.state;
      if (m.result) return null;
      if (m.seats[st.turn].kind !== 'here') return { wait: true };
      const i = st.edges.indexOf(-1);
      if (i < 0) return null;
      const e = topology(st).edges[i];
      const svg = document.querySelector('svg.board');
      const pt = svg.createSVGPoint();
      pt.x = (e.x1 + e.x2) / 2; pt.y = (e.y1 + e.y2) / 2;
      const p = pt.matrixTransform(svg.getScreenCTM());
      return { x: p.x, y: p.y };
    });
    let guard = 0;
    while (!(await page.locator('.overlay').count()) && guard++ < 1500) {
      const p = await nextPoint();
      if (!p) break;
      if (p.wait) { await page.waitForTimeout(150); continue; }
      await page.mouse.click(p.x, p.y);
      await page.waitForTimeout(30);
      if (await page.locator('.actions .btn.primary:has-text("✓")').count()) await page.click('.actions .btn.primary');
      if (guard === 12 && shots) await page.screenshot({ path: `${shots}/${name}-mitte.png` });
    }
    // Das Ergebnis erscheint erst nach dem Schlussmoment auf dem Feld.
    await page.waitForSelector('.overlay', { timeout: 5000 }).catch(() => {});
    const overlay = await page.locator('.overlay').count();
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    if (shots) await page.screenshot({ path: `${shots}/${name}-ende.png` });
    const ai = await page.evaluate(() => JSON.parse(localStorage.getItem('kk.v1.local')).history.filter((h) => h.seat === 1).length);
    console.log(name, { dots, finished: overlay > 0, loops: guard, seat2moves: ai, hScroll: scroll, errors });
    if (!overlay) failed = true;
    if (errors.length || scroll) failed = true;
    await ctx.close();
  }
} finally {
  await browser.close();
  server.kill();
}
process.exit(failed ? 1 : 0);
