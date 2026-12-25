// E2E Touch: Wischen von Punkt zu Punkt, Tippen und Zwei-Finger-Geste mit echten Touch-Ereignissen (CDP),
// dazu die Rückfrage, bevor eine neue lokale Partie die laufende ersetzt.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { createCore } from 'truegames-core/client';
import plugin from '../../src/plugin/index.js';
import { shapeFromCells } from '../../src/rules/shape.js';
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
    // Tipp direkt nach einem Wisch: Der Knopf muss reagieren, im Spiel und im Formeditor.
    const swipeThenTap = async (area, button) => {
      const a = await page.locator(area).boundingBox();
      const k = await page.locator(button).boundingBox();
      const y = a.y + a.height - 12;
      await touch('touchStart', [[a.x + 20, y]]);
      for (let i = 1; i <= 5; i++) await touch('touchMove', [[a.x + 20 + i * 20, y]]);
      await touch('touchEnd', []);
      await touch('touchStart', [[k.x + k.width / 2, k.y + k.height / 2]]);
      await touch('touchEnd', []);
    };
    await page.evaluate(() => localStorage.removeItem('kk.v1.local'));
    await page.goto(`http://localhost:${PORT}/#/`);
    await page.reload();
    await page.locator('#daily').tap();
    await page.waitForSelector('.game svg.board .dot');
    // Kopfzeile mit dem langen Namen „KI Kettenkenner“: nichts ragt hinaus, der eigene Name ist ganz zu lesen.
    const head = await page.evaluate(() => {
      const row = document.querySelector('.players');
      const r = row.getBoundingClientRect();
      const inside = [...row.querySelectorAll('.player, .player b')].every((e) => { const q = e.getBoundingClientRect(); return q.left >= r.left - 0.5 && q.right <= r.right + 0.5; });
      const own = row.querySelector('.player:not(.ai) .name');
      const text = document.createRange();
      if (own) text.selectNodeContents(own);
      return { inside, own: !!own && text.getBoundingClientRect().width <= own.getBoundingClientRect().width + 0.01, breite: row.clientWidth, inhalt: row.scrollWidth };
    });
    check(`${name}: Kopfzeile passt`, head.inside && head.own && head.inhalt <= head.breite, JSON.stringify(head));
    if (shots) await page.screenshot({ path: `${shots}/touch-${name}-kopf.png` });
    await page.evaluate(() => {
      window.clicks = 0;
      const b = document.querySelector('.game .bar > button:last-child');
      b.id = 'menu-test';
      b.addEventListener('click', (e) => { window.clicks++; e.stopImmediatePropagation(); }, true);
    });
    for (let i = 0; i < 5; i++) { await swipeThenTap('.game svg.board', '#menu-test'); await page.waitForTimeout(400); }
    const clicks = await page.evaluate(() => window.clicks);
    check(`${name}: Tipp nach Wisch im Spiel`, clicks === 5, `${clicks} von 5`);
    // Vier Personen: Die Zeile scrollt, Name und Punktestand überlagern sich nicht.
    const { shape } = await page.evaluate(() => JSON.parse(localStorage.getItem('kk.v1.local')).options);
    const seats = ['Mia', 'Alexander-Paul', 'KI Kettenkenner', 'KI Rechenmeister'].map((n, i) => (i < 2 ? { kind: 'here', name: n } : { kind: 'ai', name: n, level: i + 1 }));
    const four = await createCore({ plugin }).createRoom({ options: { shape, first: 'seat1' }, seats });
    await page.evaluate((snap) => localStorage.setItem('kk.v1.local', snap), JSON.stringify(four.snapshot()));
    await page.reload();
    await page.waitForFunction(() => document.querySelectorAll('.players .player').length === 4);
    check(`${name}: vier Personen ohne Überlagerung`, await page.evaluate(() => [...document.querySelectorAll('.players .player')].every((p) => {
      const [a, n, b] = ['.swatch', '.name', 'b'].map((q) => p.querySelector(q).getBoundingClientRect());
      return a.right <= n.left && n.right <= b.left && b.right <= p.getBoundingClientRect().right && n.width > 20;
    })));
    if (shots) await page.screenshot({ path: `${shots}/touch-${name}-vier.png` });
    // Großes Feld: Hinweis auf das Zoomen genau einmal, Zoom um die Finger, Feld bleibt im Bild.
    const big = await createCore({ plugin }).createRoom({ options: { shape: shapeFromCells(Array.from({ length: 120 }, (_, i) => [i % 10, Math.floor(i / 10)])), first: 'seat1' }, seats });
    await page.evaluate((snap) => { localStorage.setItem('kk.v1.local', snap); localStorage.removeItem('kk.v1.zoomTip'); }, JSON.stringify(big.snapshot()));
    const tip = () => page.evaluate(() => document.querySelector('.toast.show')?.textContent || '');
    const matrix = () => page.evaluate(() => { const m = document.querySelector('.game svg.board').getScreenCTM(); return { a: m.a, e: m.e, f: m.f }; });
    await page.reload();
    await page.waitForSelector('.game svg.board .dot');
    const m0 = await matrix();
    check(`${name}: Hinweis auf das Zoomen`, m0.a < 36 && (await tip()).includes('zwei Fingern'), `Abstand ${m0.a.toFixed(1)}`);
    if (shots) { await page.waitForTimeout(400); await page.screenshot({ path: `${shots}/touch-${name}-gross.png` }); }
    await page.reload();
    await page.waitForSelector('.game svg.board .dot');
    check(`${name}: Hinweis nur einmal`, (await tip()) === '');
    const bb = await page.locator('.game svg.board').boundingBox();
    const [fx, fy] = [bb.x + bb.width * 0.4, bb.y + bb.height * 0.45];
    const spread = (d, dx = 0, dy = 0) => [[fx - d + dx, fy + dy], [fx + d + dx, fy + dy]];
    await touch('touchStart', [spread(20)[0]]);
    await touch('touchStart', spread(20));
    for (let d = 25; d <= 50; d += 5) await touch('touchMove', spread(d));
    const m1 = await matrix();
    const under = (m) => [(fx - m.e) / m.a, (fy - m.f) / m.a];
    check(`${name}: Zoom um die Finger`, m1.a > m0.a * 2 && under(m1).every((v, i) => Math.abs(v - under(m0)[i]) < 0.6), JSON.stringify([m0.a, m1.a, under(m0), under(m1)]));
    // Weit nach rechts unten und nach links oben schieben: Das Feld füllt weiter den Bildschirm oder steht ganz darin.
    for (const dir of [1, -1]) {
      for (let k = 1; k <= 4; k++) await touch('touchMove', spread(50, dir * k * 300, dir * k * 300));
      const seen = await page.evaluate(() => {
        const r = document.querySelector('.game svg.board').getBoundingClientRect();
        const dots = [...document.querySelectorAll('.game svg.board .dot')].map((d) => d.getBoundingClientRect());
        return dots.filter((d) => d.left >= r.left && d.right <= r.right && d.top >= r.top && d.bottom <= r.bottom).length;
      });
      check(`${name}: Feld bleibt im Bild`, seen >= 6, `${seen} Punkte sichtbar`);
    }
    await touch('touchEnd', []);
    check(`${name}: Zoomen setzt nichts`, (await history()).length === 0);
    await page.goto(`http://localhost:${PORT}/#/form`);
    await page.waitForSelector('.editor svg');
    await page.locator('.editor button.primary').scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    // Malen im sichtbaren Teil der Fläche, dann sofort „Speichern“.
    const e = await page.locator('.editor svg').boundingBox();
    const y = Math.max(e.y, 0) + Math.min(40, (Math.min(e.y + e.height, viewport.height) - Math.max(e.y, 0)) / 2);
    await touch('touchStart', [[e.x + 20, y]]);
    for (let i = 1; i <= 3; i++) await touch('touchMove', [[e.x + 20 + i * e.width / 5, y]]); // schnell: springt über Kästchen hinweg
    await touch('touchEnd', []);
    // Der Hinweis unter der Fläche ändert sich beim Malen und verschiebt den Knopf: Lage erst jetzt messen.
    const save = await page.locator('.editor button.primary').boundingBox();
    const enabled = await page.locator('.editor button.primary').isEnabled();
    await touch('touchStart', [[save.x + save.width / 2, save.y + save.height / 2]]);
    await touch('touchEnd', []);
    check(`${name}: Tipp nach dem Malen im Formeditor`, enabled && await page.waitForFunction(() => location.hash === '#/neu', null, { timeout: 1500 }).then(() => true, () => false), enabled ? '' : 'Knopf gesperrt');
    check(`${name}: keine Fehler`, errors.length === 0, errors.join(' | '));
    await ctx.close();
  }));
} finally {
  await browser.close();
  server.kill();
}
process.exit(failed ? 1 : 0);
