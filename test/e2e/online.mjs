// E2E online: Dev-Server mit Miniflare, Gastgeber und Gast in zwei Browsern, Partie per Klick bis zum Ende.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

// BASE=https://… prüft eine veröffentlichte Instanz statt des lokalen Servers.
const PORT = 8125;
const base = process.env.BASE || `http://localhost:${PORT}`;
const server = process.env.BASE ? null : spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
if (server) await new Promise((resolve) => server.stdout.on('data', (d) => { if (String(d).includes('online über Miniflare')) resolve(); }));
const shots = process.env.SHOTS || '';
const browser = await chromium.launch();
let failed = false;
try {
  const errors = [];
  const open = async (opts) => {
    const ctx = await browser.newContext({ locale: 'de-DE', ...opts });
    const page = await ctx.newPage();
    if (process.env.BASE) page.setDefaultTimeout(60000); // Live-Instanz: Antwortzeiten schwanken
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    return page;
  };
  const host = await open({ viewport: { width: 1000, height: 800 } });
  await host.goto(`${base}/`);
  await host.click('a[href="#/neu"]');
  await host.click('button.chip >> nth=1'); // Vorlage Quadrat
  await host.click('.seat button.chip >> nth=1'); // zweiter Sitz: KI → Einladen
  await host.click('button.btn.primary:has-text("Online-Partie anlegen")');
  await host.waitForURL(/#\/p\/[2-9A-Z]{6}$/);
  const code = host.url().split('/').pop();
  if (shots) await host.screenshot({ path: `${shots}/online-lobby.png`, fullPage: true });

  const guest = await open({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  await guest.goto(`${base}/#/p/${code}`);
  await guest.fill('input[placeholder="Dein Name"]', 'Ben');
  await guest.click('button:has-text("Hier mitspielen")');
  await guest.waitForSelector('text=Warte auf den Start');
  await host.waitForSelector('.seat:has-text("Ben")');
  await host.click('button:has-text("Partie starten")');
  await host.waitForSelector('svg.board .dot');
  await guest.waitForSelector('svg.board .dot');

  // Freien Strich über eine Zuschauer-Verbindung im Browser bestimmen.
  const nextPoint = (page, mySeat) => page.evaluate(async ({ code, mySeat }) => {
    const { RemoteRoom } = await import('/vendor/truegames-core/client/remote-room.js');
    const { topology } = await import('/src/rules/topology.js');
    const plugin = (await import('/src/plugin/index.js')).default;
    const keys = { get: () => [], add() {} };
    const watch = await new RemoteRoom({ plugin, code, base: location.origin, keys }).connect().ready;
    const st = watch.view;
    const res = watch.result;
    watch.close();
    if (res) return null;
    if (st.turn !== mySeat) return { wait: true };
    const i = st.edges.indexOf(-1);
    const e = topology(st).edges[i];
    const svg = document.querySelector('svg.board');
    const pt = svg.createSVGPoint();
    pt.x = (e.x1 + e.x2) / 2; pt.y = (e.y1 + e.y2) / 2;
    const p = pt.matrixTransform(svg.getScreenCTM());
    return { x: p.x, y: p.y };
  }, { code, mySeat });

  let guard = 0;
  let moves = [0, 0];
  while (guard++ < 400) {
    if ((await host.locator('.overlay').count()) && (await guest.locator('.overlay').count())) break;
    const ph = await nextPoint(host, 0);
    if (!ph) { await host.waitForTimeout(200); continue; }
    const [page, seat, p] = ph.wait ? [guest, 1, await nextPoint(guest, 1)] : [host, 0, ph];
    if (!p || p.wait) { await host.waitForTimeout(100); continue; }
    await page.mouse.click(p.x, p.y);
    if (await page.locator('.actions .btn.primary:has-text("✓")').count()) await page.click('.actions .btn.primary');
    moves[seat]++;
    await page.waitForTimeout(80);
    if (guard === 10 && shots) { await host.screenshot({ path: `${shots}/online-host.png` }); await guest.screenshot({ path: `${shots}/online-guest.png` }); }
  }
  await host.waitForSelector('.overlay', { timeout: 5000 });
  await guest.waitForSelector('.overlay', { timeout: 5000 });
  if (shots) await guest.screenshot({ path: `${shots}/online-ende.png` });
  // Kurzreaktion vom Gast, Anzeige beim Gastgeber.
  await guest.click('button:has-text("Feld ansehen")');
  await guest.click('button[aria-label="Kurzreaktion"]');
  await guest.click('button.chip:has-text("Gut gespielt!")');
  await host.waitForSelector('.toast.show:has-text("Ben: Gut gespielt!")', { timeout: 5000 });
  // Revanche: Gastgeber legt an, Gast nimmt an und landet auf seinem alten Platz.
  await host.click('.overlay button:has-text("Revanche")');
  await host.waitForURL((u) => /#\/p\/[2-9A-Z]{6}$/.test(u.href) && !u.href.endsWith(code));
  const code2 = host.url().split('/').pop();
  await guest.click('button:has-text("Ergebnis")').catch(() => {});
  await guest.click('button:has-text("Revanche annehmen")', { timeout: 10000 });
  await guest.waitForURL((u) => u.href.endsWith(code2));
  await guest.waitForSelector('text=Warte auf den Start');
  await host.waitForSelector('.seat:has-text("Ben")');
  // Meine Partien beim Gastgeber: beide Codes, die Revanche in der Lobby.
  await host.goto(`${base}/#/partien`);
  await host.waitForSelector(`a:has-text("${code2} · Lobby")`, { timeout: 10000 });
  await host.waitForSelector(`a:has-text("${code} · Beendet")`, { timeout: 10000 });
  if (shots) await host.screenshot({ path: `${shots}/online-partien.png`, fullPage: true });
  // Unbekannter Code: Meldung mit Zurück-Knopf statt endlos „Verbinde …“, auch bei einem alten Einladungslink.
  // Eigene Seite ohne Fehlersammler: Der Browser schreibt die Antwort 404 selbst in die Konsole.
  const lost = await (await browser.newContext({ locale: 'de-DE', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })).newPage();
  await lost.goto(`${base}/`);
  await lost.fill('.code-input', 'ZZZZZZ');
  await lost.locator('.code-input + button').tap();
  await lost.waitForSelector('text=Diese Partie gibt es nicht (mehr).', { timeout: 8000 });
  if (shots) await lost.screenshot({ path: `${shots}/online-unbekannt.png` });
  await lost.locator('a:has-text("Zum Start")').tap();
  await lost.waitForSelector('.code-input');
  // Server nicht erreichbar: Meldung, danach klappt „Noch einmal versuchen“.
  await lost.route('**/api/v1/games/*', (r) => r.abort());
  await lost.goto(`${base}/#/p/${code2}`);
  await lost.waitForSelector('text=Keine Verbindung zum Server.', { timeout: 8000 });
  await lost.unroute('**/api/v1/games/*');
  await lost.locator('button:has-text("Noch einmal versuchen")').tap();
  await lost.waitForSelector(`.code:has-text("${code2}")`, { timeout: 8000 });
  const hScroll = await guest.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  console.log('online', { code, rematch: true, moves, loops: guard, hScroll, errors });
  if (errors.length || hScroll) failed = true;
} catch (e) {
  console.error(e);
  failed = true;
} finally {
  await browser.close();
  server?.kill('SIGTERM');
}
process.exit(failed ? 1 : 0);
