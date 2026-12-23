// E2E: Anmeldung im Spiel mit nachgebautem truegames-id (Playwright fängt die Anfragen ab).
// Prüft: Knopf nur bei aktivierter Anmeldung, Weiterleitung mit PKCE, Rücksprung, Geräte-Code, Konto-Partien, Abmelden.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8124;
const base = `http://localhost:${PORT}`;
const ID = 'https://id.example';
const server = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT: String(PORT), OFFLINE: '1' }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 500));
const shots = process.env.SHOTS || '';
const browser = await chromium.launch();
const out = { errors: [] };
let failed = false;
const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function page({ enabled }) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, locale: 'de-DE' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => out.errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) out.errors.push(m.text()); });
  let polls = 0;
  const seen = {};
  await p.route('**/api/v1/auth/**', async (route) => {
    const u = new URL(route.request().url());
    const name = u.pathname.replace('/api/v1/auth/', '');
    if (name === 'config') return json(route, enabled ? { enabled: true, idUrl: ID, client: 'kaesekaestchen' } : { enabled: false, idUrl: null, client: 'kaesekaestchen' });
    const body = JSON.parse(route.request().postData() || '{}');
    seen[name] = body;
    if (name === 'exchange') return body.code === 'good' && body.verifier.length >= 43 ? json(route, { token: 'tok1', pid: 'pid1', name: 'Käse Kai', exp: Date.now() + 864e5 }) : json(route, { error: 'invalid_code' }, 400);
    if (name === 'device') return json(route, { deviceCode: 'dc', userCode: 'BCDF-2345', url: `${ID}/code`, interval: 1, expiresIn: 60 });
    if (name === 'device/poll') return json(route, ++polls < 2 ? { status: 'pending' } : { status: 'ok', token: 'tok2', pid: 'pid2', exp: Date.now() + 864e5 });
    if (name === 'refresh') return json(route, { token: body.token, pid: 'pid1', ...(body.fresh ? { name: 'Käse Kai' } : {}), exp: Date.now() + 864e5 });
    return json(route, { error: 'not_found' }, 404);
  });
  await p.route('**/api/v1/me/games', (route) => json(route, route.request().headers().authorization ? { games: [{ code: 'QQQQQQ', seats: [1], at: 1 }] } : { error: 'login_required' }, route.request().headers().authorization ? 200 : 401));
  await p.route('**/api/v1/games/QQQQQQ', (route) => json(route, { status: 'running', options: {}, seats: [{ seat: 0, kind: 'human', name: 'Ana' }, { seat: 1, kind: 'human', name: 'Ben' }], active: [1], seq: 3, rematch: null, pluginVersion: '1.1.0' }));
  await p.route(`${ID}/**`, async (route) => {
    const u = new URL(route.request().url());
    seen.login = u;
    // truegames-id leitet nach der Anmeldung zurück
    return route.fulfill({ status: 302, headers: { location: `${base}/#/anmeldung?code=good&state=${u.searchParams.get('state')}` } });
  });
  return { p, ctx, seen };
}

try {
  // 1. Ohne Bindung: kein Anmelden-Knopf
  {
    const { p, ctx } = await page({ enabled: false });
    await p.goto(base + '/');
    await p.waitForSelector('a[href="#/neu"]');
    out.hiddenWithoutId = (await p.locator('a[href="#/anmelden"]').count()) === 0;
    await ctx.close();
  }
  // 2. Anmelden über die Weiterleitung
  {
    const { p, ctx, seen } = await page({ enabled: true });
    await p.goto(base + '/');
    await p.click('a[href="#/anmelden"]');
    if (shots) await p.screenshot({ path: `${shots}/auth-anmelden.png`, fullPage: true });
    await p.click('button:has-text("Anmelden")');
    await p.waitForSelector('text=Du bist angemeldet');
    out.redirect = { client: seen.login.searchParams.get('client'), challenge: seen.login.searchParams.get('challenge')?.length, path: seen.login.pathname };
    out.exchangeVerifier = seen.exchange.verifier.length;
    out.hashClean = !p.url().includes('code=');
    out.token = await p.evaluate(() => JSON.parse(localStorage.getItem('truegames.session.v1')).token);
    await p.waitForSelector('text=angemeldet als Käse Kai');
    // Benutzername füllt den Namen der neuen Partie vor
    await p.goto(base + '/#/neu');
    out.prefill = await p.locator('input[maxlength="16"]').first().inputValue();
    if (shots) await p.screenshot({ path: `${shots}/auth-start.png`, fullPage: true });
    // Konto-Partien in „Meine Partien“
    await p.goto(base + '/#/partien');
    await p.waitForSelector('a:has-text("QQQQQQ · Du bist dran")', { timeout: 10000 });
    out.accountGames = true;
    // Rücksprung ein zweites Mal (Code verbraucht, state fehlt): Fehlermeldung
    await p.goto(base + '/#/anmeldung?code=good&state=alt');
    await p.waitForSelector('text=hat nicht geklappt');
    // Abmelden
    await p.goto(base + '/#/');
    await p.click('button:has-text("Abmelden")');
    await p.waitForSelector('a[href="#/anmelden"]');
    out.logout = await p.evaluate(() => localStorage.getItem('truegames.session.v1') === null);
    await ctx.close();
  }
  // 3. Geräte-Code
  {
    const { p, ctx } = await page({ enabled: true });
    await p.goto(base + '/#/anmelden');
    await p.click('button:has-text("Mit Code anmelden")');
    await p.waitForSelector('text=BCDF-2345');
    if (shots) await p.screenshot({ path: `${shots}/auth-code.png`, fullPage: true });
    await p.waitForSelector('text=Du bist angemeldet', { timeout: 10000 });
    out.device = await p.evaluate(() => JSON.parse(localStorage.getItem('truegames.session.v1')).pid);
    await ctx.close();
  }
  failed = !(out.hiddenWithoutId && out.redirect.client === 'kaesekaestchen' && out.redirect.challenge === 43 && out.redirect.path === '/login'
    && out.exchangeVerifier >= 43 && out.hashClean && out.token === 'tok1' && out.prefill === 'Käse Kai' && out.accountGames && out.logout && out.device === 'pid2' && !out.errors.length);
} catch (e) {
  failed = true;
  out.exception = e.message.split('\n')[0];
} finally {
  console.log('auth', out);
  await browser.close();
  server.kill();
}
process.exit(failed ? 1 : 0);
