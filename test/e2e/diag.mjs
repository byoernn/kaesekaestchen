// E2E: Diagnose einschalten (Info-Seite und ?diag=1), Band, Datei speichern, Übergabe an die App, Beenden.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8126;
const server = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT: String(PORT), OFFLINE: '1' }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 400));
const browser = await chromium.launch();
let failed = false;
const check = (ok, msg) => { if (!ok) { failed = true; console.error('FEHLER:', msg); } };
try {
  // 1) Browser: Schalter, Band, Datei, Beenden
  const ctx = await browser.newContext({ acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${PORT}/#/info`);
  check(!(await page.locator('#diag-band').count()), 'Band vor dem Einschalten');
  await page.check('#diag-toggle');
  await page.waitForSelector('#diag-band');
  const band = await page.textContent('#diag-band');
  const run = band.match(/· ([2-9A-HJKMNP-Z]{10})/)?.[1];
  check(!!run, `Lauf-ID im Band: ${band}`);
  await page.evaluate(() => { setTimeout(() => { throw new Error('Testfehler #/spiel/ABCDEF'); }, 0); });
  await page.waitForTimeout(100);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('truegames.diag.v1')));
  check(stored.run === run, 'Lauf-ID gespeichert');
  const err = stored.records.find((r) => r.severityText === 'ERROR');
  check(err && err.body.stringValue.includes('#/spiel/[code]') && !err.body.stringValue.includes('ABCDEF'), `Fehler geschwärzt erfasst: ${JSON.stringify(err?.body)}`);
  // Neuladen: Lauf läuft weiter
  await page.reload(); await page.waitForSelector('#diag-band');
  check((await page.textContent('#diag-band')).includes(run), 'Lauf nach Neuladen');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#diag-band button >> nth=0')]);
  check(dl.suggestedFilename() === `truegames-diag-kaesekaestchen-${run}.json`, `Dateiname ${dl.suggestedFilename()}`);
  await page.click('#diag-band button >> nth=1');
  await page.waitForTimeout(100);
  check(!(await page.locator('#diag-band').count()), 'Band nach Beenden');
  check(await page.evaluate(() => localStorage.getItem('truegames.diag.v1')) === null, 'Puffer nach Beenden gelöscht');
  check(!errors.filter((e) => !e.includes('Testfehler')).length, `Seitenfehler: ${errors}`);
  await ctx.close();

  // 2) TrueGames-App: ?diag=1 fragt nach, Einträge gehen an window.TrueGames
  const ctx2 = await browser.newContext();
  await ctx2.addInitScript(() => { window.__msgs = []; window.TrueGames = { apiVersion: 1, postMessage: (m) => window.__msgs.push(JSON.parse(m)) }; });
  const p2 = await ctx2.newPage();
  p2.on('dialog', (d) => d.accept());
  await p2.goto(`http://localhost:${PORT}/?diag=1#/`);
  await p2.waitForSelector('#diag-band');
  check(!(await p2.evaluate(() => location.search)).includes('diag'), '?diag=1 aus der Adresse entfernt');
  await p2.click('#diag-band button >> nth=0');
  const msgs = await p2.evaluate(() => window.__msgs);
  check(msgs.length > 0 && msgs.every((m) => m.type === 'diag') && msgs.flatMap((m) => m.records).some((r) => r.attributes.some((a) => a.value.stringValue === 'diag.start')), `App-Nachrichten: ${JSON.stringify(msgs).slice(0, 300)}`);
  await ctx2.close();
} finally {
  await browser.close();
  server.kill();
}
if (failed) process.exit(1);
console.log('e2e diag: ok');
