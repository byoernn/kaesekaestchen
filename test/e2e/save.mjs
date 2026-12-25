// E2E: Spielstand als Datei und im Konto. Die Ablage läuft über den echten Worker in Miniflare,
// nur truegames-id ist nachgebaut (Token selbst signiert).
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { sign } from '../../node_modules/truegames-core/src/shared/crypto.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8131;
const base = `http://localhost:${PORT}`;
const SECRET = 'e2e-geheimnis-nur-fuer-tests-1234';
const shots = process.env.SHOTS || '';
const server = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT: String(PORT), SESSION_SECRET: SECRET, OFFLINE: '' }, stdio: 'ignore' });
for (let i = 0; i < 100; i++) { if (await fetch(`${base}/api/v1/health`).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 100)); }
const browser = await chromium.launch();
const out = {};
const errors = [];
let failed = false;
const check = (name, ok) => { out[name] = ok; if (!ok) failed = true; };
const token = async (pid) => ({ token: await sign(SECRET, 'session', { pid, ref: 'r', chk: Date.now(), exp: Date.now() + 864e5 }), pid, name: null, exp: Date.now() + 864e5, at: Date.now() });

async function device(session, { games = 0, path = '/' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, locale: 'de-DE', hasTouch: true, isMobile: true, acceptDownloads: true });
  await ctx.addInitScript(([s, g]) => {
    if (localStorage.getItem('e2e')) return;
    localStorage.setItem('e2e', '1');
    if (s) localStorage.setItem('truegames.session.v1', JSON.stringify(s));
    if (g) localStorage.setItem('kk.v1.stats', JSON.stringify({ v: 1, unlocked: { ki_1: '2026-12-24T10:00:00.000Z' }, values: { partien: g, siege: 1, kaestchen: 10, hoechste_ki: 1, laengste_kette: 4 }, games: {} }));
  }, [session, games]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.route('**/api/v1/auth/config', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ enabled: true, idUrl: 'https://id.example', client: 'kaesekaestchen' }) }));
  await p.route('**/api/v1/auth/refresh', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(session) }));
  await p.goto(base + path);
  return p;
}
const games = (p, n) => p.waitForFunction((x) => JSON.parse(localStorage.getItem('kk.v1.stats') || '{"values":{}}').values.partien === x, n, { timeout: 5000 }).then(() => true, () => false);
const stored = async (s) => { const r = await fetch(`${base}/api/v1/me/save`, { headers: { authorization: `Bearer ${s.token}` } }); return r.status === 200 ? r.json() : null; };
const waitStored = async (s, pred) => { for (let i = 0; i < 50; i++) { const f = await stored(s); if (pred(f)) return f; await new Promise((r) => setTimeout(r, 100)); } return false; };

try {
  const me = await token('pidA');
  // 1. Zwei Geräte, ein Konto
  const a = await device(me, { games: 3 });
  check('hochgeladen', !!(await waitStored(me, (f) => f && Object.values(f.devices)[0]?.partien === 3)));
  const b = await device(me, { games: 2, path: '/#/partien' });
  check('zweitesGeraetSumme', await games(b, 5));
  check('anzeigeNeu', await b.waitForSelector('text=Partien: 5').then(() => true, () => false));
  await a.reload();
  check('erstesGeraetSumme', await games(a, 5));

  // 2. Als Datei speichern, auf einem dritten Gerät ohne Konto laden
  await a.goto(`${base}/#/info`);
  const [dl] = await Promise.all([a.waitForEvent('download'), a.tap('#save-export')]);
  check('dateiname', dl.suggestedFilename() === 'kaesekaestchen-spielstand.json');
  const path = await dl.path();
  check('dateiInhalt', JSON.parse(await readFile(path, 'utf8')).app === 'kaesekaestchen');
  if (shots) await a.locator('#save-export').evaluate((e) => e.closest('.card').scrollIntoView()).then(() => a.screenshot({ path: `${shots}/spielstand.png` }));
  const c = await device(null, { games: 1 });
  await c.goto(`${base}/#/info`);
  check('ohneKontoKeinSchalter', (await c.locator('#save-sync').count()) === 0);
  const load = async (file) => { const [fc] = await Promise.all([c.waitForEvent('filechooser'), c.tap('#save-import')]); await fc.setFiles(file); };
  await load({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"foo":1}') });
  await c.waitForSelector('text=kein Spielstand von Käsekästchen');
  check('kaputteDateiAendertNichts', await games(c, 1));
  await load(path);
  await c.waitForSelector('text=Spielstand übernommen');
  check('geladen', await games(c, 6));
  await load(path);
  await c.waitForSelector('text=nichts Neues');
  check('nochmalLadenZaehltNicht', await games(c, 6));

  // 3. Ausschalten löscht auf dem Server, das Gerät behält den Stand, das zweite lädt nicht wieder hoch
  a.on('dialog', (d) => d.accept());
  await a.tap('#save-sync');
  await a.waitForSelector('text=Der Spielstand im Konto ist gelöscht');
  check('serverLeer', (await stored(me)) === null);
  check('geraetBehaelt', await games(a, 5));
  await b.reload();
  await b.waitForFunction(() => JSON.parse(localStorage.getItem('kk.v1.sync'))?.off === true);
  check('zweitesLaedtNichtHoch', (await stored(me)) === null);
  await a.tap('#save-sync');
  await a.waitForSelector('text=liegt jetzt in deinem Konto');
  check('wiederAn', !!(await stored(me)));

  // 4. „Alle Daten löschen“: ohne Netz passiert nichts, mit Netz ist auch der Server leer
  await a.route('**/api/v1/me/save', (r) => r.abort());
  await a.tap('button:has-text("Alle Daten auf diesem Gerät löschen")');
  await a.waitForTimeout(300);
  check('ohneNetzBleibtAlles', await games(a, 5) && !!(await stored(me)));
  errors.length = 0; // abgebrochene Anfrage steht in der Konsole
  await a.unroute('**/api/v1/me/save');
  await a.tap('button:has-text("Alle Daten auf diesem Gerät löschen")');
  await a.waitForFunction(() => !localStorage.getItem('kk.v1.stats'));
  check('allesGeloescht', (await stored(me)) === null);
  // 5. Nach dem Löschen weiterspielen: Ein Gerät mit altem Stand bringt ihn nicht zurück
  const d = await device(me, { games: 4 });
  await waitStored(me, (f) => f && Object.keys(f.devices).length === 1);
  const e = await device(me);
  await games(e, 4);
  await d.evaluate(async (tok) => {
    await fetch('/api/v1/me/save', { method: 'DELETE', headers: { authorization: `Bearer ${tok}` } });
    for (const k of Object.keys(localStorage)) if (k.startsWith('kk.v1.')) localStorage.removeItem(k);
    localStorage.setItem('kk.v1.stats', JSON.stringify({ v: 1, unlocked: {}, values: { partien: 1, siege: 0, kaestchen: 2, hoechste_ki: 0, laengste_kette: 1 }, games: {} }));
  }, me.token);
  await d.reload();
  await waitStored(me, (f) => f && Object.values(f.devices)[0]?.partien === 1);
  await e.reload();
  await e.waitForFunction(() => JSON.parse(localStorage.getItem('kk.v1.sync'))?.off === true);
  await d.reload();
  await d.waitForTimeout(500);
  check('alterStandBleibtWeg', await games(d, 1) && await games(e, 4) && Object.keys((await stored(me)).devices).length === 1);
  check('keineFehler', errors.length === 0);
} catch (e) {
  failed = true;
  out.exception = e.message.split('\n')[0];
} finally {
  console.log('save', out, errors);
  await browser.close();
  server.kill();
}
process.exit(failed ? 1 : 0);
