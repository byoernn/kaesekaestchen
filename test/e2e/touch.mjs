// E2E Touch: Wischen von Punkt zu Punkt, Tippen und Zwei-Finger-Geste mit echten Touch-Ereignissen (CDP),
// dazu die Rückfrage, bevor eine neue lokale Partie die laufende ersetzt.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8127;
const server = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT: String(PORT), OFFLINE: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((r) => server.stdout.once('data', r));
const shots = process.env.SHOTS || '';
const browser = await chromium.launch();
let failed = false;
const check = (name, ok, info = '') => { console.log(ok ? 'ok  ' : 'FEHLER', name, info); if (!ok) failed = true; };

try {
  // Die drei Größen laufen gleichzeitig, jede in ihrem eigenen Browser-Kontext.
  await Promise.all([['hoch', { width: 390, height: 844 }], ['klein', { width: 360, height: 640 }], ['quer', { width: 844, height: 390 }]].map(async ([name, viewport]) => {
    // Fester Zufall je Größe, damit jeder Lauf dieselben Gesten macht.
    let seed = 7;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: true, locale: 'de-DE' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id], i) => ({ x, y, id: id ?? i })) });

    /** Neue Partie mit zwei Personen am Gerät, Quadrat, ohne vorgezeichneten Rand. */
    const newGame = async () => {
      await page.goto(`http://localhost:${PORT}/#/neu`);
      await page.locator('button.chip').nth(1).tap();
      for (let i = 0; i < 2 && (await page.locator('.seat input').count()) < 2; i++) await page.locator('.seat').nth(1).locator('button.chip').first().tap();
      if (!(await page.locator('details[open]').count())) await page.locator('summary').tap();
      const border = page.locator('.toggle input').nth(1);
      if (await border.isChecked()) await border.tap();
      await page.locator('button.btn.primary').tap();
    };
    const history = () => page.evaluate(() => JSON.parse(localStorage.getItem('kk.v1.local')).history.map((x) => x.move.e));
    const confirmIfAsked = async () => { const b = page.locator('.actions .btn.primary:has(.icon)'); if (await b.count()) await b.tap(); };

    await newGame();
    await page.waitForSelector('svg.board .dot');
    // Alle Striche mit Bildschirm-Koordinaten.
    const lines = await page.evaluate(async () => {
      const { topology } = await import('/src/rules/topology.js');
      const { shape } = JSON.parse(localStorage.getItem('kk.v1.local')).options;
      const m = document.querySelector('svg.board').getScreenCTM();
      const p = (x, y) => { const q = new DOMPoint(x, y).matrixTransform(m); return [q.x, q.y]; };
      return topology(shape).edges.map((e) => [p(e.x1, e.y1), p(e.x2, e.y2)]);
    });
    const order = lines.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }

    // Wischen: Hälfte genau, Hälfte mit 5 px Streuung; jedes dritte Mal 20 % über den Zielpunkt hinaus.
    const swipes = order.slice(0, Math.min(40, order.length - 8));
    let right = 0;
    for (const [n, i] of swipes.entries()) {
      const s = n % 2 ? 5 : 0;
      const over = n % 3 === 2 ? 1.2 : 1;
      let [a, b] = lines[i];
      if (rnd() < 0.5) [a, b] = [b, a];
      const j = () => (rnd() * 2 - 1) * s;
      const from = [a[0] + j(), a[1] + j()];
      const to = [a[0] + (b[0] - a[0]) * over + j(), a[1] + (b[1] - a[1]) * over + j()];
      const before = (await history()).length;
      await touch('touchStart', [from]);
      for (let k = 1; k <= 5; k++) await touch('touchMove', [[from[0] + (to[0] - from[0]) * k / 5, from[1] + (to[1] - from[1]) * k / 5]]);
      await touch('touchEnd', []);
      await confirmIfAsked();
      const h = await history();
      if (h.length === before + 1 && h.at(-1) === i) right++;
    }
    check(`${name}: Wischen`, right === swipes.length, `${right} von ${swipes.length}`);

    // Wischen über einen schon gesetzten Strich setzt nichts, auch keinen Nachbarn.
    let n = (await history()).length;
    const [ta, tb] = lines[(await history())[0]];
    await touch('touchStart', [ta]);
    for (let k = 1; k <= 5; k++) await touch('touchMove', [[ta[0] + (tb[0] - ta[0]) * k / 5, ta[1] + (tb[1] - ta[1]) * k / 5]]);
    await touch('touchEnd', []);
    await confirmIfAsked();
    check(`${name}: Wischen über gesetzten Strich`, (await history()).length === n);

    // Tippen auf die Mitte.
    const done = new Set(await history());
    const free = lines.map((_, i) => i).filter((i) => !done.has(i));
    const mid = (i) => [(lines[i][0][0] + lines[i][1][0]) / 2, (lines[i][0][1] + lines[i][1][1]) / 2];
    await page.touchscreen.tap(...mid(free[0]));
    await confirmIfAsked();
    check(`${name}: Tippen`, (await history()).at(-1) === free[0]);

    // Zwei Finger, dann einer hoch und der andere zieht weiter: setzt nie einen Strich.
    n = (await history()).length;
    const p1 = mid(free[1]);
    await touch('touchStart', [p1]);
    await touch('touchStart', [p1, [p1[0] + 60, p1[1] + 40]]);
    await touch('touchMove', [p1, [p1[0] + 62, p1[1] + 42]]);
    await touch('touchEnd', [[p1[0] + 62, p1[1] + 42, 1]]); // nur der zweite Finger hebt ab
    await touch('touchMove', [[p1[0] + 4, p1[1] + 2]]);
    await touch('touchEnd', []);
    await confirmIfAsked();
    check(`${name}: Zwei Finger setzen nichts`, (await history()).length === n);

    // Neue Partie: Rückfrage, solange die alte läuft.
    const old = await history();
    await newGame();
    const dialog = page.locator('.overlay[role="dialog"]');
    const asked = await dialog.waitFor({ timeout: 2000 }).then(() => true, () => false);
    check(`${name}: Rückfrage vor neuer Partie`, asked);
    if (asked) {
      if (shots) await page.screenshot({ path: `${shots}/touch-${name}-rueckfrage.png` });
      await dialog.locator('.btn:not(.primary)').tap();
      check(`${name}: Nein behält die Partie`, (await history()).join() === old.join() && page.url().endsWith('#/neu'));
      await page.locator('.page button.btn.primary').last().tap();
      await dialog.locator('.btn.primary').tap();
      await page.waitForSelector('svg.board .dot');
      check(`${name}: Ja beginnt neu`, (await history()).length === 0);
      // Ohne gesetzten Strich gibt es nichts zu verlieren, also keine Rückfrage.
      await newGame();
      check(`${name}: leere Partie ohne Rückfrage`, await page.waitForSelector('svg.board .dot', { timeout: 2000 }).then(() => true, () => false));
    }

    // Form passend drehen: Rechteck steht im Hochformat hoch, im Querformat breit; Tippen trifft weiter den richtigen Strich.
    await page.evaluate(() => localStorage.removeItem('kk.v1.local'));
    await page.reload();
    await page.goto(`http://localhost:${PORT}/#/neu`);
    await page.locator('button.chip').nth(2).tap();
    while ((await page.locator('.seat input').count()) < 2) await page.locator('.seat').nth(1).locator('button.chip').first().tap();
    await page.locator('.footer .btn.primary').tap();
    await page.waitForSelector('svg.board .dot');
    const view = await page.evaluate(async () => {
      const { topology } = await import('/src/rules/topology.js');
      const { flipped } = await import('/src/ui/board.js');
      const svg = document.querySelector('svg.board');
      const base = topology(JSON.parse(localStorage.getItem('kk.v1.local')).options.shape);
      const tall = svg.viewBox.baseVal.height > svg.viewBox.baseVal.width;
      const topo = tall === (base.h > base.w) ? base : flipped(base);
      const i = topo.edges.findIndex((e) => e.boxes.length === 2);
      const e = topo.edges[i];
      const p = new DOMPoint((e.x1 + e.x2) / 2, (e.y1 + e.y2) / 2).matrixTransform(svg.getScreenCTM());
      const r = svg.getBoundingClientRect();
      return { i, tall, x: p.x, y: p.y, w: r.width, h: r.height };
    });
    await page.touchscreen.tap(view.x, view.y);
    await confirmIfAsked();
    check(`${name}: Form passend gedreht, Tipp trifft`, view.tall === (view.h > view.w) && (await history()).at(-1) === view.i, JSON.stringify(view));
    if (shots) { await page.waitForTimeout(130); await page.screenshot({ path: `${shots}/touch-${name}-rechteck.png` }); }

    // Formen mit Oben und Unten bleiben aufrecht: Das Herz liegt nie auf der Seite.
    await page.evaluate(() => localStorage.removeItem('kk.v1.local'));
    await page.reload();
    await page.goto(`http://localhost:${PORT}/#/neu`);
    await page.locator('button.chip:has-text("Herz")').tap();
    await page.locator('.footer .btn.primary').tap();
    await page.waitForSelector('.game svg.board .dot');
    check(`${name}: Herz bleibt aufrecht`, await page.evaluate(() => {
      const { w, h } = JSON.parse(localStorage.getItem('kk.v1.local')).options.shape;
      const v = document.querySelector('.game svg.board').viewBox.baseVal;
      return w !== h && Math.abs(v.width - v.height - (w - h)) < 0.01;
    }));

    // Neue Partie: „Los geht's“ ist ohne Scrollen sichtbar, Regeln sind eingeklappt.
    await page.reload();
    await page.goto(`http://localhost:${PORT}/#/neu`);
    await page.waitForSelector('.footer .btn.primary');
    const go = await page.locator('.footer .btn.primary').boundingBox();
    check(`${name}: Startknopf sichtbar`, go.y >= 0 && go.y + go.height <= viewport.height, JSON.stringify(go));
    check(`${name}: Regeln eingeklappt`, !(await page.locator('.toggle').first().isVisible()));
    if (shots) await page.screenshot({ path: `${shots}/touch-${name}-neu.png` });
    await page.locator('.seat input').first().fill('');
    await page.locator('.footer .btn.primary').tap();
    const msg = await page.locator('#name-error').boundingBox();
    check(`${name}: Fehlermeldung sichtbar`, !!msg && msg.height > 10 && msg.y + msg.height <= viewport.height);
    // „Sofort spielen“: ein Tipp bis zur Partie, bei laufender Partie mit Rückfrage.
    await page.evaluate(() => localStorage.removeItem('kk.v1.local'));
    await page.goto(`http://localhost:${PORT}/#/`);
    await page.reload();
    await page.waitForSelector('#quick');
    if (shots) { await page.waitForTimeout(5000); await page.screenshot({ path: `${shots}/touch-${name}-start.png` }); }
    await page.locator('#quick').tap();
    check(`${name}: Sofort spielen`, await page.waitForSelector('svg.board .dot', { timeout: 2000 }).then(() => true, () => false));
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('kk.v1.local')).seats[1].kind === 'ai');

    // Unvollständiger Code auf dem Start meldet sich.
    await page.goto(`http://localhost:${PORT}/#/`);
    await page.fill('.code-input', 'AB');
    await page.evaluate(() => { window.invalid = 0; document.querySelector('.code-input').addEventListener('invalid', () => { window.invalid++; }); });
    await page.locator('.code-input + button').tap();
    check(`${name}: falscher Code meldet sich`, await page.evaluate(() => window.invalid === 1));
    check(`${name}: keine Fehler`, errors.length === 0, errors.join(' | '));
    await ctx.close();
  }));
} finally {
  await browser.close();
  server.kill();
}
process.exit(failed ? 1 : 0);
