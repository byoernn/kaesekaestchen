// Einstieg der Web-App: Routen, Bildschirme, Partien über den TrueGames-Kern.
// Sitze „Hier“ und „KI“ laufen lokal (LocalRoom). Ein Sitz „Einladen“ macht eine Online-Partie (RemoteRoom).
import { t, setCatalog, pickLang, currentLang, LANGS } from '../i18n/i18n.js';
import { scores } from '../rules/rules.js';
import { createCore, createAuth, createDiag, createNavigation, saveFile, openFile } from '../../vendor/truegames-core/client/index.js';
import { VERSION } from '../version.js';
import plugin from '../plugin/index.js';
import { LEVEL_NAMES } from '../ai/ai.js';
import { validateShape, shapeCells, shapeFromCells } from '../rules/shape.js';
import { TEMPLATE_IDS, templateShape, randomShape, targetBoxes } from '../shapes/shapes.js';
import { createBoard, ownTouches, cellsBetween } from './board.js';
import { store } from './store.js';
import { createSound } from './sound.js';
import { icon } from './icons.js';
import { startDemo } from './demo.js';
import { dayKey, daySeed, dailyShape, recordDaily, dailyToday, DAILY_LEVEL } from './daily.js';
import { cleanName, initialOf } from './names.js';
import { emptyStats, newTrack, trackMove, finish, progressFile, ACHIEVEMENTS } from './progress.js';
import { toSave, fromSave, parseSave, mergeSaves, sameSave, saveText } from './savefile.js';
import { createSync } from './sync.js';
import { topology } from '../rules/topology.js';

export const MAX_LOCAL = 16;
export const MAX_ONLINE = 12;

const PALETTE_LIGHT = ['#1f4fb5', '#c62828', '#2e7d32', '#222222', '#6a1b9a', '#e65100', '#00838f', '#ad1457', '#6d4c41', '#827717', '#616161', '#b8860b'];
const PALETTE_DARK = ['#8fb4ff', '#ff8a80', '#a5d6a7', '#f5f5f5', '#ce93d8', '#ffb74d', '#80deea', '#f48fb1', '#d7b49e', '#dce775', '#bdbdbd', '#ffd54f'];

const app = document.getElementById('app');
const live = document.getElementById('live');
// Zurück-Taste: Verlauf vom Startbildschirm zur aktuellen Ansicht. Die Anmeldung kehrt dorthin zurück, wo sie begann.
const nav = createNavigation({ parent: (hash) => ({ '#/form': '#/neu', '#/anmelden': sessionStorage.getItem('kk.back') })[hash] || '#/' });
// Fenster über einer Ansicht liegen auch im Verlauf: „Zurück“ schließt sie. Eine Rückfrage gilt dann als „Nein“ (data-no).
{
  const open = document.getElementsByClassName('overlay');
  const check = nav.watch(app, {
    isOpen: () => open.length > 0,
    onBack: () => { const o = open[open.length - 1], no = o?.querySelector('[data-no]'); if (no) no.click(); else o?.remove(); },
  });
  new MutationObserver(check).observe(app, { childList: true, subtree: true });
}
const dark = matchMedia('(prefers-color-scheme: dark)');

let settings = store.get('settings', { marking: 'hatch', vibrate: true, names: [] });
const sound = createSound({ enabled: () => settings.sound !== false }); // alte Einstellungen kennen `sound` nicht: an
addEventListener('pointerdown', () => sound.unlock(), true);
addEventListener('keydown', () => sound.unlock(), true);
document.addEventListener('visibilitychange', () => { if (document.hidden) sound.pause(); else sound.unlock(); });
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const AI_DELAY = [400, 800]; // Denkpause der KI in ms
const END_MS = 1500; // so lange bleibt das volle Feld sichtbar, bevor das Ergebnis erscheint

function buzz(pattern) {
  if (settings.vibrate && navigator.vibrate) navigator.vibrate(pattern);
}
let draft = null; // Entwurf „Neue Partie“
let room = null; // LocalRoom oder RemoteRoom der laufenden Partie
export const REACTIONS = 8;

// ---------- Erfolge und Zahlen ----------

function loadStats() {
  const st = store.get('stats', null);
  return st && st.v === 1 ? st : emptyStats();
}
function saveStats(st) {
  store.set('stats', st);
  try { localStorage.setItem('truegames.progress', JSON.stringify(progressFile(st))); } catch { /* kein Speicher */ }
}
function loadTrack(id) {
  return store.get('track', {})[id] || newTrack();
}
function saveTrack(id, track) {
  const all = store.get('track', {});
  all[id] = track;
  const keys = Object.keys(all);
  if (keys.length > 20) delete all[keys[0]];
  store.set('track', all);
}

// Bekannte Online-Partien: Code → { mine, at }. Für „Meine Partien“.
function rememberOnline(code, mine) {
  const all = store.get('online', {});
  all[code] = { mine, at: Date.now() };
  for (const [c, v] of Object.entries(all)) if (Date.now() - v.at > 30 * 24 * 3600 * 1000) delete all[c];
  store.set('online', all);
}
function forgetOnline(code) {
  const all = store.get('online', {});
  delete all[code];
  store.set('online', all);
}

const auth = createAuth();
// Diagnose (truegames-core/docs/diagnose.md): standardmäßig aus, nur die Person schaltet sie ein.
const diag = createDiag({ service: 'kaesekaestchen', version: VERSION });
let authCfg = { enabled: false };

// ---------- Speicherdatei ----------

const newId = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
// Kennung des Geräts in der Speicherdatei: zufällig, nur damit Partien zweier Geräte nicht doppelt zählen.
function deviceId() {
  let id = store.get('device', null);
  if (!id) { id = newId(); store.set('device', id); }
  return id;
}
const localSave = {
  read: () => toSave({ device: deviceId(), stats: loadStats(), daily: store.get('daily', null), shapes: store.get('shapes', []) }),
  write(save) {
    const next = fromSave(save, { device: deviceId(), stats: loadStats() });
    saveStats(next.stats);
    store.set('daily', next.daily);
    store.set('shapes', next.shapes);
  },
  reset() { saveStats(emptyStats()); store.set('daily', null); store.set('shapes', []); draft = null; },
};
const sync = createSync({
  auth,
  local: localSave,
  state: { get: () => store.get('sync', null), set: (x) => store.set('sync', x) },
  adopt: () => confirm(t('save.adopt')),
  newId,
  onChange: () => { if (['/', '/partien'].includes(location.hash.replace(/^#/, '') || '/')) route(); },
});
/** Abgleich anstoßen, wenn jemand angemeldet ist. Läuft im Hintergrund. */
function syncSave() {
  if (authCfg.enabled && auth.user()) sync.run();
}

function saveCard() {
  const msg = h('p', { class: 'muted', role: 'status', id: 'save-msg' });
  const say = (key) => { msg.textContent = t(key); };
  const signedIn = authCfg.enabled && auth.user();
  const toggle = signedIn && h('input', { type: 'checkbox', id: 'save-sync', checked: sync.on(), onchange: async (e) => {
    const box = e.target;
    box.disabled = true;
    if (box.checked) say(await sync.start() === 'ok' ? 'save.synced' : 'save.syncFailed');
    else if (!confirm(t('save.stopConfirm'))) box.checked = true;
    else await sync.stop().then(() => say('save.stopped'), () => { box.checked = true; say('save.stopFailed'); });
    box.disabled = false;
  } });
  return h('div', { class: 'card stack' },
    h('h2', {}, t('save.title')),
    h('p', { class: 'muted' }, t('save.what')),
    h('div', { class: 'row' },
      h('button', { class: 'btn small', type: 'button', id: 'save-export', onclick: async () => {
        const r = await saveFile({ name: 'kaesekaestchen-spielstand.json', mime: 'application/json', data: saveText(localSave.read()) });
        if (['saved', 'download', 'sent'].includes(r)) say('save.saved'); else if (r !== 'cancelled') say('save.saveFailed');
      } }, t('save.export')),
      h('button', { class: 'btn small', type: 'button', id: 'save-import', onclick: async () => {
        const f = await openFile({ accept: '.json,application/json', as: 'text' }).catch(() => null);
        if (!f) return;
        const got = parseSave(f.data);
        if (got.error) { say(`save.${got.error}`); return; }
        const mine = localSave.read();
        const all = mergeSaves(mine, got.save);
        if (sameSave(all, mine)) { say('save.nothingNew'); return; }
        localSave.write(all);
        say('save.imported');
        syncSave();
      } }, t('save.import'))),
    signedIn && h('label', { class: 'toggle' }, toggle, t('save.sync')),
    msg);
}
const core = createCore({ plugin, pluginUrl: new URL('../plugin/index.js', import.meta.url), auth });

function aiName(level) {
  return t('seat.ai.name', { name: t(`ai.${LEVEL_NAMES[level - 1]}`) });
}

function palette() {
  return dark.matches ? PALETTE_DARK : PALETTE_LIGHT;
}
function colorOf(seat) {
  const p = palette();
  return p[seat % p.length];
}

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v; // CSSOM, erlaubt unter CSP style-src 'self'
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}

function announce(text) {
  live.textContent = '';
  setTimeout(() => { live.textContent = text; }, 20);
}

function soundToggle() {
  return h('label', { class: 'toggle' }, h('input', { type: 'checkbox', id: 'sound-toggle', checked: settings.sound !== false, onchange: (e) => {
    settings.sound = e.target.checked;
    store.set('settings', settings);
    sound.unlock();
    sound.boxes(1, 1); // Hörprobe
  } }), t('info.sound'));
}

/** Rückfrage mit Ja und Nein in `overlay`. Liefert true bei Ja. */
function askYesNo(overlay, text) {
  return new Promise((resolve) => {
    const done = (yes) => { overlay.replaceChildren(); resolve(yes); };
    overlay.replaceChildren(
      h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true' },
        h('div', { class: 'card stack' },
          h('p', {}, text),
          h('div', { class: 'row spread' },
            h('button', { class: 'btn', type: 'button', 'data-no': '', onclick: () => done(false) }, t('game.no')),
            h('button', { class: 'btn primary', type: 'button', onclick: () => done(true) }, t('game.yes')),
          ),
        ),
      ),
    );
    overlay.querySelector('.btn.primary').focus();
  });
}

async function loadLang(code) {
  const res = await fetch(new URL(`../i18n/${code}.json`, import.meta.url));
  setCatalog(code, await res.json());
  document.documentElement.lang = code;
  document.title = t('app.title');
}

// ---------- Start ----------

function screenStart() {
  const saved = loadRoom();
  const running = saved && !saved.result;
  const demo = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  demo.setAttribute('class', 'board');
  demo.setAttribute('aria-hidden', 'true');
  app.replaceChildren(
    h('div', { class: 'page start' },
      h('div', { class: 'title' }, h('h1', {}, t('app.title')), h('p', { class: 'muted' }, t('app.tagline'))),
      h('div', { class: 'stack' },
        running && h('a', { class: 'btn primary', href: '#/spiel' }, t('start.continue')),
        h('button', { class: running ? 'btn' : 'btn primary', type: 'button', id: 'quick', onclick: quickPlay }, t('start.quick')),
        dailyButton(),
        h('a', { class: 'btn', href: '#/neu' }, t('start.new')),
        h('a', { class: 'btn', href: '#/partien' }, t('start.games')),
        joinByCode(),
        h('div', { class: 'row pair' },
          h('a', { class: 'btn', href: '#/regeln' }, t('start.rules')),
          h('a', { class: 'btn', href: '#/info' }, t('start.info'))),
      ),
      h('div', { class: 'demo' }, demo),
      accountRow(),
      h('p', { class: 'muted', id: 'name-error', role: 'alert' }),
      h('div', { id: 'new-overlay' }),
    ),
  );
  startDemo(demo, { colors: [colorOf(0), colorOf(1)], calm: calm.matches });
}

// ---------- Tagesaufgabe ----------

function dailyButton() {
  const now = dailyToday(store.get('daily', null), dayKey());
  const info = [
    now.best === null ? t('daily.hint', { name: aiName(DAILY_LEVEL) }) : t('daily.best', { best: now.best, total: now.total }),
    now.streak > 0 && t('daily.streak', { count: now.streak }),
  ].filter(Boolean).join(' · ');
  return h('button', { class: 'btn two', type: 'button', id: 'daily', onclick: async (ev) => {
    const b = ev.currentTarget;
    b.disabled = true;
    // Läuft die heutige Aufgabe schon, geht es dort weiter.
    const cur = loadRoom();
    if (cur && !cur.result && cur.match.options.daily === dayKey()) nav.go('#/spiel');
    else await startDaily();
    b.disabled = false;
  } }, h('span', {}, t('daily.title')), h('span', { class: 'small' }, info));
}

/** Aufgabe von heute beginnen: Form, Beginn und Zufall der KI kommen aus dem Datum. */
async function startDaily() {
  const day = dayKey();
  const d = newDraft();
  await startFromDraft(dailyShape(day), {
    ...d, source: 'daily', daily: day, startSeed: daySeed(day), zugzwang: true, border: true, undo: false, first: 'random', size: 'normal',
    seats: [d.seats[0], { kind: 'ai', level: DAILY_LEVEL }],
  });
}

function dayLabel(day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Intl.DateTimeFormat(currentLang(), { day: 'numeric', month: 'long' }).format(new Date(y, m - 1, d, 12));
}

/** „Sofort spielen“: Zufallsform gegen eine KI mit Standardregeln, Stufe wie zuletzt gewählt. */
async function quickPlay(ev) {
  const button = ev.currentTarget;
  button.disabled = true;
  const d = newDraft();
  await startFromDraft(draftShape(d), d);
  button.disabled = false;
}

// ---------- Anmeldung ----------

/** Zeile auf dem Start: angemeldet oder „Anmelden“. Nur sichtbar, wenn das Spiel an truegames-id gebunden ist. */
/** Benutzername aus dem TrueGames-Konto (Vorschlag für den Namen pro Partie) oder ''. */
function accountName() {
  return (authCfg.enabled && auth.user()?.name) || '';
}

function accountRow() {
  if (!authCfg.enabled) return null;
  const user = auth.user();
  if (!user) return h('div', { class: 'card stack account' }, h('p', { class: 'muted' }, t('auth.why')), h('a', { class: 'btn', href: '#/anmelden' }, t('auth.login')));
  return h('div', { class: 'card stack account' },
    h('p', {}, user.name ? t('auth.inAs', { name: user.name }) : t('auth.in')),
    !user.name && h('p', { class: 'muted' }, t('auth.noName')),
    h('div', { class: 'row' },
      h('a', { class: 'btn small', href: new URL('/konto', authCfg.idUrl).toString(), rel: 'noopener' }, t('auth.account')),
      h('button', { class: 'btn small', type: 'button', onclick: () => { auth.logout(); room?.kind === 'remote' && room.close(); room = null; route(); } }, t('auth.logout'))));
}

function screenLogin() {
  const back = sessionStorage.getItem('kk.back') || '#/';
  const msg = h('p', { class: 'muted', role: 'alert' });
  const codeBox = h('div', { class: 'stack' });
  let pending = null;
  const leave = () => { pending?.cancel(); pending = null; };
  const device = async () => {
    leave();
    msg.textContent = '';
    try {
      pending = await auth.device();
      codeBox.replaceChildren(
        h('p', {}, t('auth.code.step1')),
        h('p', {}, h('b', {}, pending.url.replace(/^https:\/\//, ''))),
        h('p', {}, t('auth.code.step2')),
        h('p', { class: 'code big', 'aria-live': 'polite' }, pending.userCode),
        h('p', { class: 'muted' }, t('auth.code.wait')));
      await pending.done;
      pending = null;
      room?.kind === 'remote' && room.close();
      room = null;
      nav.go(back);
      syncSave();
    } catch (e) {
      if (e.message !== 'cancelled') { codeBox.replaceChildren(); msg.textContent = t(e.message === 'expired' ? 'auth.code.expired' : 'error.network'); }
    }
  };
  app.replaceChildren(
    h('div', { class: 'page' },
      h('h1', {}, t('auth.title')),
      h('div', { class: 'card stack' },
        h('p', {}, t('auth.why')),
        h('p', { class: 'muted' }, t('auth.privacy')),
        h('button', { class: 'btn primary', type: 'button', onclick: () => auth.login({ back }).catch(() => { msg.textContent = t('error.network'); }) }, t('auth.login')),
        h('button', { class: 'btn', type: 'button', onclick: device }, t('auth.code')),
        msg, codeBox),
      h('a', { class: 'btn', href: back, onclick: leave }, t('info.back')),
    ),
  );
  addEventListener('hashchange', leave, { once: true });
}

async function screenAuthReturn(query) {
  app.replaceChildren(h('div', { class: 'page' }, h('p', { class: 'muted' }, t('auth.busy'))));
  try {
    const { back } = await auth.complete(new URLSearchParams(query));
    history.replaceState(history.state, '', location.pathname + back);
    nav.sync();
    announce(t('auth.done'));
    route();
    syncSave();
  } catch (e) {
    app.replaceChildren(h('div', { class: 'page stack' },
      h('h1', {}, t('auth.title')),
      h('p', {}, t('auth.failed')),
      h('a', { class: 'btn', href: '#/anmelden' }, t('auth.retry')),
      h('a', { class: 'btn', href: '#/' }, t('info.back'))));
  }
}

/** „Anmelden“-Knopf für Online-Bildschirme; merkt sich, wohin es danach geht. */
function loginButton(cls = 'btn small') {
  if (!authCfg.enabled || auth.user()) return null;
  return h('a', { class: cls, href: '#/anmelden', onclick: () => sessionStorage.setItem('kk.back', location.hash || '#/') }, t('auth.login'));
}

function joinByCode(label = t('start.join')) {
  const input = h('input', { maxlength: 6, placeholder: t('start.code'), 'aria-label': t('start.code'), autocapitalize: 'characters', class: 'code-input' });
  const go = () => {
    const c = input.value.trim().toUpperCase();
    if (/^[2-9A-HJ-NP-Z]{6}$/.test(c)) nav.go(`#/p/${c}`);
    else { input.setCustomValidity(t('error.bad_code')); input.reportValidity(); }
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  input.addEventListener('input', () => input.setCustomValidity(''));
  return h('div', { class: 'row' }, input, h('button', { class: 'btn', type: 'button', onclick: go }, label));
}

// ---------- Meine Partien ----------

function screenGames() {
  const list = h('div', { class: 'stack' });
  const local = loadRoom();
  const known = store.get('online', {});
  const codes = [...new Set([...Object.keys(known).sort((a, b) => known[b].at - known[a].at), ...(() => { try { return core.myRemoteCodes(); } catch { return []; } })()])];
  const rows = [];
  if (local && !local.result) rows.push(h('a', { class: 'btn', href: '#/spiel' }, t('games.local', { names: local.seats.map((x) => x.name).join(', ') })));
  const pending = codes.map((code) => {
    const row = h('a', { class: 'btn', href: `#/p/${code}` }, `${code} · ${t('online.connecting')}`);
    rows.push(row);
    return core.previewRoom(code).then((pv) => {
      const mine = known[code]?.mine || [];
      const names = pv.seats.map((x) => x.name || t('lobby.free')).join(', ');
      const label = pv.status === 'lobby' ? t('games.lobby')
        : pv.status === 'ended' ? t('games.ended')
          : pv.active.some((x) => mine.includes(x)) ? t('games.yourturn')
            : t('games.waiting', { name: pv.seats[pv.active[0]]?.name || '' });
      row.textContent = `${code} · ${label} · ${names}`;
      if (pv.active.some((x) => mine.includes(x)) && pv.status === 'running') row.classList.add('primary');
    }, (e) => {
      if (e.code === 'not_found') { forgetOnline(code); row.remove(); } else row.textContent = `${code} · ${t('error.network')}`;
    });
  });
  list.replaceChildren(...rows);
  if (!rows.length) list.append(h('p', { class: 'muted' }, t('games.none')));
  // Angemeldet: Partien von anderen Geräten nachladen und einmal neu zeichnen.
  if (auth.user() && !screenGames.synced) {
    screenGames.synced = true;
    auth.myGames().then((games) => {
      let added = false;
      for (const g of games) {
        const cur = known[g.code];
        if (!cur || cur.mine.join() !== g.seats.join()) { rememberOnline(g.code, g.seats); added = true; }
      }
      if (added && location.hash === '#/partien') screenGames();
    }).catch(() => {}).finally(() => { setTimeout(() => { screenGames.synced = false; }, 0); });
  }
  Promise.allSettled(pending).then(() => { if (!list.children.length) list.append(h('p', { class: 'muted' }, t('games.none'))); });
  app.replaceChildren(
    h('div', { class: 'page' },
      h('h1', {}, t('games.title')),
      h('div', { class: 'card stack' }, list),
      h('div', { class: 'card stack' }, h('h2', {}, t('start.join')), joinByCode(t('start.join.go'))),
      authCfg.enabled && !auth.user() && h('div', { class: 'card stack' }, h('p', { class: 'muted' }, t('auth.games')), loginButton('btn')),
      statsCard(),
      h('a', { class: 'btn', href: '#/' }, t('game.quit')),
    ),
  );
}

function statsCard() {
  const st = loadStats();
  const lang = currentLang();
  const got = ACHIEVEMENTS.filter(([id]) => st.unlocked[id]).length;
  return h('div', { class: 'card stack' },
    h('h2', {}, t('stats.title', { got, all: ACHIEVEMENTS.length })),
    h('p', { class: 'muted' }, t('stats.line', { games: st.values.partien, wins: st.values.siege, boxes: st.values.kaestchen, chain: st.values.laengste_kette })),
    ...ACHIEVEMENTS.map(([id, de, en]) => h('div', { class: st.unlocked[id] ? 'ach got' : 'ach' }, (st.unlocked[id] ? '★ ' : '☆ ') + (lang === 'de' ? de : en))),
  );
}

// ---------- Neue Partie ----------

function newDraft() {
  const last = settings.names || [];
  return {
    source: 'random',
    template: 'square',
    custom: null,
    size: 'normal',
    seed: Math.floor(Math.random() * 1e9),
    zugzwang: true,
    border: true,
    undo: false,
    first: 'random',
    seats: [{ kind: 'here', name: accountName() || last[0] || t('new.seat.default', { n: 1 }) }, { kind: 'ai', level: settings.level || 2 }],
  };
}

function draftShape(d) {
  if (d.source === 'custom' && d.custom) return d.custom;
  const target = targetBoxes(d.seats.length, d.size);
  if (d.source === 'template') return templateShape(d.template, target);
  return randomShape(target, d.seed);
}

function previewSvg(shape) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'preview');
  svg.setAttribute('viewBox', `-0.5 -0.5 ${shape.w + 1} ${shape.h + 1}`);
  svg.setAttribute('aria-hidden', 'true');
  for (const [x, y] of shapeCells(shape)) {
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', 1); r.setAttribute('height', 1);
    svg.appendChild(r);
  }
  return svg;
}

/** Eine Zeile über die eingeklappten Regeln, damit man sie kennt, ohne sie zu öffnen. */
function rulesSummary(d) {
  return [t(d.zugzwang ? 'new.sum.zugzwang' : 'new.sum.pass'), t(d.border !== false ? 'new.sum.border' : 'new.sum.noborder'), d.undo && t('new.sum.undo')].filter(Boolean).join(' · ');
}

function screenNew() {
  if (!draft) draft = newDraft();
  const d = draft;
  let shape;
  let error = null;
  try {
    shape = draftShape(d);
    error = validateShape(shape, d.seats.length);
  } catch (e) {
    error = e.message;
  }
  const rerender = () => screenNew();
  const chip = (label, pressed, onclick) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(pressed), onclick }, label);
  const customShapes = store.get('shapes', []);
  const online = d.seats.some((s) => s.kind === 'invite');
  if (!error && online && !d.seats.some((s) => s.kind === 'here')) error = 'no_host_seat';
  if (!error && online && d.seats.length > MAX_ONLINE) error = 'bad_seat_count';

  const seats = d.seats.map((seat, i) =>
    h('div', { class: 'seat' },
      h('span', { class: 'swatch', style: `background:${colorOf(i)}` }),
      h('button', {
        class: 'chip', type: 'button', 'aria-label': t('seat.kind.label', { n: i + 1 }),
        onclick: () => {
          const name = (settings.names || [])[i] || t('new.seat.default', { n: i + 1 });
          d.seats[i] = seat.kind === 'here' ? { kind: 'ai', level: 2 } : seat.kind === 'ai' ? { kind: 'invite' } : { kind: 'here', name };
          rerender();
        },
      }, t(`seat.${seat.kind}`)),
      seat.kind === 'invite' ? h('span', { class: 'muted' }, t('seat.invite.hint'))
      : seat.kind === 'here'
        ? h('input', { value: seat.name, maxlength: 16, 'aria-label': t('new.seat.name', { n: i + 1 }), oninput: (ev) => { seat.name = ev.target.value; } })
        : h('span', { class: 'chips' }, ...Array.from({ length: plugin.ai.levels }, (_, k) => k + 1).map((lv) =>
          chip(aiName(lv), seat.level === lv, () => { seat.level = lv; rerender(); }))),
    ),
  );

  app.replaceChildren(
    h('div', { class: 'page' },
      h('h1', {}, t('new.title')),
      h('div', { class: 'card' },
        h('h2', {}, t('new.shape')),
        h('div', { class: 'chips' },
          chip(t('new.shape.random'), d.source === 'random', () => { d.source = 'random'; rerender(); }),
          ...TEMPLATE_IDS.map((id) => chip(t(`template.${id}`), d.source === 'template' && d.template === id, () => { d.source = 'template'; d.template = id; rerender(); })),
          ...customShapes.map((s, i) => chip(s.name, d.source === 'custom' && d.customIndex === i, () => { d.source = 'custom'; d.custom = s.shape; d.customIndex = i; rerender(); })),
          h('a', { class: 'chip', href: '#/form', 'aria-label': t('new.shape.draw') }, icon('pen')),
        ),
        shape && previewSvg(shape),
        h('div', { class: 'row spread' },
          h('span', { class: 'muted' }, error ? t(`error.${error}`) : t('new.boxes', { count: shapeCells(shape).length })),
          d.source === 'random' && h('button', { class: 'btn small', type: 'button', onclick: () => { d.seed = Math.floor(Math.random() * 1e9); rerender(); } }, icon('dice'), t('new.shape.reroll')),
        ),
        d.source !== 'custom' && h('div', { class: 'row' },
          h('span', {}, t('new.size') + ':'),
          ...['small', 'normal', 'large'].map((s) => chip(t(`new.size.${s}`), d.size === s, () => { d.size = s; rerender(); })),
        ),
      ),
      h('div', { class: 'card' },
        h('h2', {}, t('new.seats')),
        ...seats,
        h('div', { class: 'row' },
          h('button', {
            class: 'btn small', type: 'button', 'aria-label': t('new.seat.remove'), disabled: d.seats.length <= 2,
            onclick: () => { d.seats.pop(); rerender(); },
          }, '−'),
          h('button', {
            class: 'btn small', type: 'button', 'aria-label': t('new.seat.add'), disabled: d.seats.length >= MAX_LOCAL,
            onclick: () => { d.seats.push({ kind: 'here', name: (settings.names || [])[d.seats.length] || t('new.seat.default', { n: d.seats.length + 1 }) }); rerender(); },
          }, '+'),
        ),
      ),
      h('details', { class: 'card', open: !!d.more, ontoggle: (e) => { d.more = e.target.open; } },
        h('summary', {}, h('span', {}, t('new.more')), h('span', { class: 'muted small' }, rulesSummary(d))),
        h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: d.zugzwang, onchange: (e) => { d.zugzwang = e.target.checked; rerender(); } }), t('new.zugzwang')),
        h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: d.border !== false, onchange: (e) => { d.border = e.target.checked; rerender(); } }), t('new.border')),
        h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: d.undo, onchange: (e) => { d.undo = e.target.checked; rerender(); } }), t('new.undo')),
        h('div', { class: 'row' },
          h('span', {}, t('new.first') + ':'),
          chip(t('new.first.random'), d.first === 'random', () => { d.first = 'random'; rerender(); }),
          chip(t('new.first.seat1'), d.first === 'seat1', () => { d.first = 'seat1'; rerender(); }),
        ),
      ),
      h('div', { id: 'new-overlay' }),
      h('div', { class: 'row spread footer' },
        h('p', { id: 'name-error', role: 'alert' }),
        h('a', { class: 'btn', href: '#/' }, t('new.back')),
        h('button', { class: 'btn primary', type: 'button', disabled: !!error, onclick: (ev) => { ev.target.disabled = true; startFromDraft(shape).finally(() => { ev.target.disabled = false; }); } }, online ? t('new.go.online') : t('new.go')),
      ),
    ),
  );
}

async function startFromDraft(shape, d = draft) {
  const seats = [];
  const err = (code) => { const el = document.getElementById('name-error'); if (el) el.textContent = t(`error.${code}`); else announce(t(`error.${code}`)); };
  for (const s of d.seats) {
    if (s.kind === 'invite') { seats.push({ kind: 'invite' }); continue; }
    const name = s.kind === 'ai' ? aiName(s.level) : cleanName(s.name);
    if (!name) return err('bad_name');
    if (seats.some((x) => x.name && x.name.toLowerCase() === name.toLowerCase())) {
      if (s.kind === 'here') return err('name_taken');
      let k = 2;
      while (seats.some((x) => x.name && x.name.toLowerCase() === `${name} ${k}`.toLowerCase())) k++;
      seats.push({ kind: 'ai', level: s.level, name: `${name} ${k}` });
      continue;
    }
    seats.push(s.kind === 'ai' ? { kind: 'ai', level: s.level, name } : { kind: 'here', name });
  }
  // Eine lokale Partie ersetzt die gespeicherte. Läuft dort schon etwas, erst fragen.
  if (!seats.some((s) => s.kind === 'invite')) {
    const old = loadRoom();
    if (old && !old.result && old.match.history.length > 0
      && !(await askYesNo(document.getElementById('new-overlay'), t('new.replace.confirm')))) return;
    if (elsewhere()) return startFromDraft(shape, d); // Inzwischen hat ein anderes Fenster gespeichert: neu fragen
  }
  settings.names = seats.filter((s) => s.kind === 'here').map((s) => s.name);
  const ais = seats.filter((s) => s.kind === 'ai');
  if (ais.length && !d.daily) settings.level = ais[0].level;
  store.set('settings', settings);
  try {
    room?.close();
    room = await core.createRoom({ options: { shape, zugzwang: d.zugzwang, border: d.border !== false, undo: d.undo, first: d.first === 'seat1' ? 'seat1' : 'random', source: d.source, size: d.size, daily: d.daily }, seats, seed: d.startSeed });
    // Zähler der Versuche: Jeder Versuch ist für Zahlen und Erfolge eine eigene Partie.
    if (d.daily) store.set('dailyTry', store.get('dailyTry', 0) + 1);
  } catch (e) {
    return err(e.code || 'network');
  }
  if (room.kind === 'remote') { nav.go(`#/p/${room.code}`); return; }
  saveRoom();
  nav.go('#/spiel');
}

// ---------- Formeditor ----------

function screenEditor() {
  const N = 16;
  const on = new Set();
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${N} ${N}`);
  svg.setAttribute('role', 'grid');
  const rects = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const r = document.createElementNS(NS, 'rect');
      r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', 1); r.setAttribute('height', 1);
      r.setAttribute('class', 'cell');
      svg.appendChild(r);
      rects.push(r);
    }
  }
  let mode = null;
  let mirror = false;
  const info = h('span', { class: 'muted' });
  const nameInput = h('input', { maxlength: 16, 'aria-label': t('editor.name'), placeholder: t('editor.name') });
  const saveBtn = h('button', { class: 'btn primary', type: 'button' }, t('editor.save'));
  const refresh = () => {
    rects.forEach((r, i) => r.classList.toggle('on', on.has(i)));
    const cells = [...on].map((i) => [i % N, Math.floor(i / N)]);
    const err = cells.length ? validateShape(shapeFromCells(cells), 2) : 'shape_too_small';
    info.textContent = err ? t(`error.${err}`) : t('new.boxes', { count: cells.length });
    saveBtn.disabled = !!err;
  };
  const pointAt = (ev) => {
    const m = svg.getScreenCTM();
    if (!m) return null;
    const pt = svg.createSVGPoint();
    pt.x = ev.clientX; pt.y = ev.clientY;
    const p = pt.matrixTransform(m.inverse());
    return [p.x, p.y];
  };
  const inside = ([x, y]) => x >= 0 && y >= 0 && x < N && y < N;
  let finger = null; // { id, at }: Es malt nur der erste Finger, at ist sein letzter Punkt
  const paint = (cells) => {
    for (const [x, y] of cells.filter(inside)) {
      for (const k of mirror ? [y * N + x, y * N + N - 1 - x] : [y * N + x]) mode ? on.add(k) : on.delete(k);
    }
    refresh();
  };
  ownTouches(svg);
  svg.addEventListener('pointerdown', (ev) => {
    svg.setPointerCapture(ev.pointerId);
    const at = pointAt(ev);
    if (finger || !at || !inside(at)) return;
    finger = { id: ev.pointerId, at };
    mode = !on.has(Math.floor(at[1]) * N + Math.floor(at[0]));
    paint(cellsBetween(at, at));
  });
  svg.addEventListener('pointermove', (ev) => {
    const at = finger?.id === ev.pointerId && pointAt(ev);
    if (!at) return;
    paint(cellsBetween(finger.at, at));
    finger.at = at;
  });
  const lift = (ev) => { if (finger?.id === ev.pointerId) finger = null; };
  svg.addEventListener('pointerup', lift);
  svg.addEventListener('pointercancel', lift);
  saveBtn.addEventListener('click', () => {
    const cells = [...on].map((i) => [i % N, Math.floor(i / N)]);
    const shape = shapeFromCells(cells);
    const name = cleanName(nameInput.value) || t('editor.unnamed');
    const list = store.get('shapes', []);
    list.push({ name, shape });
    store.set('shapes', list);
    syncSave();
    if (!draft) draft = newDraft();
    draft.source = 'custom';
    draft.custom = shape;
    draft.customIndex = list.length - 1;
    nav.go('#/neu');
  });
  app.replaceChildren(
    h('div', { class: 'page editor' },
      h('h1', {}, t('editor.title')),
      h('p', { class: 'muted' }, t('editor.help')),
      svg,
      h('div', { class: 'row spread', style: 'margin-top:8px' },
        info,
        h('label', { class: 'toggle' }, h('input', { type: 'checkbox', onchange: (e) => { mirror = e.target.checked; } }), t('editor.mirror')),
      ),
      h('div', { class: 'seat' }, nameInput),
      h('div', { class: 'row spread' },
        h('a', { class: 'btn', href: '#/neu' }, t('new.back')),
        h('button', { class: 'btn', type: 'button', onclick: () => { on.clear(); refresh(); } }, t('editor.clear')),
        saveBtn,
      ),
    ),
  );
  refresh();
}

// ---------- Spielfeld ----------

// Zwei Fenster teilen sich einen Speicher (Muster aus Letzter Befehl). known: Text der lokalen Partie, den dieses Fenster zuletzt gelesen oder geschrieben hat.
let known = null;
let quitGame = null; // räumt das offene Spielfeld auf, bevor ein anderes entsteht
let othersNote = false; // das nächste Spielfeld sagt, dass es den Stand eines anderen Fensters zeigt
/** Liegt ein anderer Stand im Speicher? Gelöscht heißt: hier weiterspielen. */
function elsewhere() {
  const raw = store.raw('local');
  if (raw === null) known = null;
  return raw !== known;
}

/** Hat ein anderes Fenster geschrieben, gilt dessen Stand. */
function saveRoom() {
  if (room?.kind !== 'local' || elsewhere()) return;
  store.set('local', room.snapshot());
  known = store.raw('local');
}

/** Ein anderes Fenster hat weitergespielt: dessen Stand zeigen, nie den eigenen älteren darüberschreiben. Liefert, ob der Stand gewechselt hat. */
function follow() {
  if (location.hash !== '#/spiel' || room?.kind !== 'local' || !elsewhere()) return false;
  quitGame?.();
  othersNote = true;
  route();
  return true;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) follow(); });
addEventListener('focus', follow);
addEventListener('storage', (e) => {
  if (e.key !== null && e.key !== 'kk.v1.local') return;
  if (!document.hidden && document.hasFocus()) follow();
  else if (room?.kind === 'local' && elsewhere()) room.pause(true); // sonst zieht die KI in beiden Fenstern
});

/** Gespeicherte Partie laden. Altes Format aus M1 (ohne v) wird verworfen. */
function loadRoom() {
  if (room && !room.closed && room.kind === 'local') {
    if (!elsewhere()) return room;
    room.close();
    room = null;
  }
  known = store.raw('local');
  const snap = store.get('local', null);
  if (!snap || snap.v !== 1) return null;
  try {
    room = core.restoreRoom(snap);
    return room;
  } catch {
    return null;
  }
}

const TIGHT_GAP = 36; // Punktabstand in CSS-Pixeln, unter dem Tippen ungenau wird

function screenGame(remote) {
  if (!remote && !loadRoom()) { nav.go('#/neu'); return; }
  const r = remote || room;
  const online = r.kind === 'remote';
  // Lokal liegt der Stand in r.state, online in der Sicht, die der Server schickt.
  const st = () => (online ? r.view : r.state);
  const names = () => r.seats.map((s) => s.name || t('lobby.free'));
  const isHuman = (seat) => r.mine.includes(seat);

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'board');
  svg.setAttribute('tabindex', '0');
  svg.setAttribute('role', 'application');
  svg.setAttribute('aria-label', t('game.board'));
  const players = h('div', { class: 'players' });
  const status = h('div', { class: 'status' });
  const actions = h('div', { class: 'actions' });
  const overlay = h('div');
  let thinking = -1;
  let lastEdge = -1;
  let resultShown = false;
  let resultTimer = null;
  let liveEnd = false; // Partie endete gerade vor unseren Augen, nicht beim Öffnen eines alten Stands
  let chain = { seat: -1, n: 0 }; // Kästchen in Folge
  let bump = { seat: -1, t: 0 };
  if (!online) r.aiDelay = AI_DELAY;
  const daily = online ? null : r.match.options.daily;
  const gameId = online ? `o${r.code}` : daily ? `d${daily}-${store.get('dailyTry', 0)}` : `l${r.match.seed}`;
  const track = loadTrack(gameId);
  let before = structuredClone(st());
  let fresh = null; // neu erreichte Erfolge dieser Partie
  const toast = h('div', { class: 'toast', role: 'status' });
  const hereSeats = () => r.seats.map((x, i) => i).filter((i) => isHuman(i));

  const board = createBoard(svg, {
    canMove: () => !r.result && isHuman(st().turn) && (!online || r.online),
    onMove: (edge) => follow() || r.move(st().turn, { e: edge }),
    onSelect: () => renderActions(),
    // Herz, Pfeil oder eigene Zeichnungen haben ein Oben: nur Zufallsformen und volle Rechtecke drehen.
    canTurn: () => {
      const o = online ? r.info().options : r.match.options;
      return ['random', 'daily'].includes(o.source) || shapeCells(o.shape).length === o.shape.w * o.shape.h;
    },
  });

  const offs = [
    r.on('moved', ({ seat, move, events }) => {
      thinking = -1;
      const name = names()[seat];
      const closed = events.filter((e) => 'box' in e).length;
      if (move.pass) announce(t('game.passed', { name }));
      else announce(closed ? t('game.closed', { name, count: closed }) : t('game.moved', { name }));
      liveEnd = true;
      chain = closed ? { seat, n: (chain.seat === seat ? chain.n : 0) + closed } : { seat: -1, n: 0 };
      if (closed) bump = { seat, t: performance.now() };
      if (move.e !== undefined) {
        if (closed) sound.boxes(closed, chain.n); else sound.stroke();
        if (isHuman(seat)) buzz(closed ? [12, 40, Math.min(20 + chain.n * 6, 70)] : 10);
      }
      // In einer Serie zieht die KI zügig weiter und wird dabei etwas schneller.
      if (!online) r.aiDelay = closed ? [Math.max(130, 220 - chain.n * 12), Math.max(160, 260 - chain.n * 12)] : AI_DELAY;
      lastEdge = move.e ?? -1;
      const after = st();
      if (before && after) trackMove(track, { seat, closed, before, after, topo: topology(after) });
      before = structuredClone(after);
      saveTrack(gameId, track);
    }),
    r.on('thinking', ({ seat }) => { thinking = seat; render(); }),
    r.on('resigned', () => { liveEnd = true; }),
    r.on('undone', () => { resultShown = false; clearTimeout(resultTimer); chain = { seat: -1, n: 0 }; if (!online) r.aiDelay = AI_DELAY; overlay.replaceChildren(); track.undo = true; saveTrack(gameId, track); before = structuredClone(st()); }),
    r.on('state', () => {
      if (online && r.status === 'lobby') { leave(); screenOnline(r.code); return; }
      saveRoom();
      board.update(st(), lastEdge, chain.n);
      lastEdge = -1;
      render();
    }),
  ];
  if (online) {
    offs.push(
      r.on('connection', ({ online: up }) => { status.classList.toggle('offline', !up); render(); }),
      r.on('error', ({ code }) => { if (code !== 'stale_seq') announce(t(`error.${code}`)); }),
      r.on('deleted', () => { leave(); forgetOnline(r.code); nav.go('#/'); }),
      r.on('reaction', ({ seat, id }) => showToast(`${names()[seat]}: ${t(`reaction.${id}`)}`, colorOf(seat))),
      r.on('rematch', () => { if (resultShown) showResult(); else announce(t('result.rematch.offer')); }),
    );
    rememberOnline(r.code, r.mine);
  }
  let toastTimer = null;
  function showToast(text, color, ms = 3000) {
    toast.textContent = text;
    toast.style.color = color || '';
    toast.classList.add('show');
    announce(text);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), ms);
  }
  function reactions() {
    overlay.replaceChildren(
      h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true', onclick: (e) => { if (e.target.classList.contains('overlay')) overlay.replaceChildren(); } },
        h('div', { class: 'card stack' },
          h('h2', {}, t('reaction.title')),
          h('div', { class: 'chips' }, ...Array.from({ length: REACTIONS }, (_, id) =>
            h('button', { class: 'chip', type: 'button', onclick: () => { r.react(id); overlay.replaceChildren(); } }, t(`reaction.${id}`)))),
          h('button', { class: 'btn', type: 'button', onclick: () => overlay.replaceChildren() }, t('game.back')),
        ),
      ),
    );
  }
  function finishGame() {
    if (fresh) return;
    const res = r.result;
    const o = online ? r.info().options : r.match.options;
    const sc = scores(st());
    const stats = loadStats();
    fresh = finish(stats, track, {
      id: gameId, mine: hereSeats(), seats: r.seats.map((x) => ({ kind: x.kind, level: x.level })), players: r.seats.length,
      scores: sc, ranking: res.ranking, source: o.source, online, undo: track.undo,
    });
    saveStats(stats);
    // Aufgegeben zählt nicht für die Tagesaufgabe.
    if (daily && !st().out.length) store.set('daily', recordDaily(store.get('daily', null), daily, sc[hereSeats()[0]], st().boxes.length));
    syncSave();
  }
  /** Zeilen zur Tagesaufgabe im Ergebnis. */
  function dailyResult() {
    const mine = scores(st())[hereSeats()[0]], total = st().boxes.length;
    const saved = store.get('daily', null);
    const now = saved?.day === daily ? saved : null;
    const share = async (ev) => {
      const button = ev.currentTarget;
      const text = [t('daily.share', { day: dayLabel(daily), best: now?.best ?? mine, total }), now?.streak > 1 && t('daily.streak', { count: now.streak })].filter(Boolean).join(' · ');
      const url = location.origin + location.pathname;
      try {
        if (navigator.share) await navigator.share({ title: t('app.title'), text, url });
        else { await navigator.clipboard.writeText(`${text} ${url}`); button.textContent = t('daily.copied'); }
      } catch { /* abgebrochen */ }
    };
    return [
      h('p', { class: 'daily-line' }, h('b', {}, `${t('daily.title')}, ${dayLabel(daily)}`), h('br'),
        [now && t('daily.best', { best: now.best, total }), now && t('daily.streak', { count: now.streak })].filter(Boolean).join(' · ')),
      h('button', { class: 'btn primary', type: 'button', onclick: async () => { leave(); await startDaily(); screenGame(); } }, t(daily === dayKey() ? 'daily.again' : 'daily.new')),
      now && h('button', { class: 'btn', type: 'button', id: 'daily-share', onclick: share }, t('daily.shareButton')),
    ];
  }
  const leave = () => { r.pause(true); clearTimeout(resultTimer); offs.forEach((off) => off()); removeEventListener('hashchange', leave); if (quitGame === leave) quitGame = null; };
  quitGame = leave;
  addEventListener('hashchange', leave);

  const confirmDialog = (text, onYes) => askYesNo(overlay, text).then((yes) => { if (yes) onYes(); });

  function menu() {
    const seat = st().turn;
    overlay.replaceChildren(
      h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true', onclick: (e) => { if (e.target.classList.contains('overlay')) overlay.replaceChildren(); } },
        h('div', { class: 'card stack' },
          h('h2', {}, t('game.menu')),
          !r.result && isHuman(seat) && h('button', {
            class: 'btn', type: 'button',
            onclick: () => confirmDialog(t('game.resign.confirm', { name: names()[seat] }), () => follow() || r.resign(seat)),
          }, t('game.resign')),
          online && !r.result && r.isHost && h('div', { class: 'stack' },
            h('p', { class: 'muted' }, t('online.absent')),
            ...st().order.filter((x) => !r.mine.includes(x) && r.seats[x]?.kind === 'human' && !st().out.includes(x)).map((x) =>
              h('button', { class: 'btn small', type: 'button', onclick: () => confirmDialog(t('online.markResigned.confirm', { name: names()[x] }), () => r.markResigned(x)) }, t('online.markResigned', { name: names()[x] })))),
          online && h('p', { class: 'muted' }, t('lobby.code') + ': ' + r.code),
          soundToggle(),
          h('a', { class: 'btn', href: '#/' }, t('game.quit')),
          h('button', { class: 'btn', type: 'button', onclick: () => overlay.replaceChildren() }, t('game.back')),
        ),
      ),
    );
  }

  function renderPlayers() {
    const sc = scores(st());
    players.classList.toggle('duo', st().order.length <= 2);
    players.replaceChildren(
      ...st().order.map((s) =>
        h('div', {
          class: `player${!r.result && s === st().turn ? ' turn' : ''}${st().out.includes(s) ? ' out' : ''}${r.seats[s].kind === 'ai' ? ' ai' : ''}`,
          style: `color:${colorOf(s)}`,
          title: t('game.score', { count: sc[s] }),
        },
          h('span', { class: 'swatch' }, '●'),
          h('span', { class: 'name' }, names()[s]),
          h('b', { 'aria-label': t('game.score', { count: sc[s] }) }, sc[s]),
        ),
      ),
    );
    const age = performance.now() - bump.t;
    const b = age < 400 && players.children[st().order.indexOf(bump.seat)]?.querySelector('b');
    if (b) { b.classList.add('bump'); b.style.animationDelay = `${-age}ms`; }
  }

  function renderActions() {
    const human = !r.result && isHuman(st().turn);
    actions.replaceChildren(...[
      human && !st().zugzwang && h('button', { class: 'btn', type: 'button', onclick: () => confirmDialog(t('game.pass.confirm'), () => follow() || r.move(st().turn, { pass: true })) }, t('game.pass')),
      human && board.confirmMode && h('button', { class: 'btn primary', type: 'button', disabled: board.selection < 0, onclick: () => board.confirmSelection() }, icon('check'), t('game.confirm')),
      st().undo && h('button', { class: 'btn', type: 'button', disabled: !r.canUndo(), onclick: () => follow() || r.undo() }, icon('undo'), t('game.undo')),
      r.result && h('button', { class: 'btn primary', type: 'button', onclick: showResult }, t('result.title')),
    ].filter(Boolean));
  }

  function render() {
    renderPlayers();
    const turn = st().turn;
    status.style.color = r.result ? '' : colorOf(turn);
    status.textContent = r.result ? t('result.title')
      : online && !r.online ? t('online.offline')
      : isHuman(turn) && hereSeats().length === 1 ? t('game.yourturn')
      : chain.seat === turn && chain.n > 1 && !isHuman(turn) ? t('game.chain', { name: names()[turn], count: chain.n })
      : thinking === turn ? t('game.thinking', { name: names()[turn] })
        : t('game.turn', { name: names()[turn] });
    renderActions();
    players.querySelector('.turn')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const played = online ? r.info().seq > 0 : r.match.history.length > 0;
    if (r.result && played) finishGame();
    if (r.result && !resultShown && played) {
      resultShown = true;
      if (!liveEnd) { showResult(); return; }
      const kind = outcome();
      const ms = calm.matches ? 500 : END_MS;
      sound.end(kind);
      if (kind === 'win') buzz([40, 60, 40, 60, 120]); else buzz(60);
      board.celebrate(r.result.ranking[0], ms * 0.55);
      resultTimer = setTimeout(showResult, ms);
    }
  }

  /** 'win' | 'lose' | 'tie' aus Sicht des Geräts. Spielen hier mehrere oder keiner, gilt ein Sieg als 'win'. */
  function outcome() {
    const winners = r.result.ranking[0];
    if (winners.length > 1) return 'tie';
    const here = hereSeats();
    return here.length === 1 && winners[0] !== here[0] ? 'lose' : 'win';
  }

  function showResult() {
    clearTimeout(resultTimer);
    const res = r.result;
    const winners = res.ranking[0];
    let rank = 1;
    const rows = [];
    for (const group of res.ranking) {
      for (const s of group) {
        rows.push(h('div', { class: 'rank', style: `color:${colorOf(s)}` },
          h('span', {}, t('result.rank', { rank }) + ' · ' + names()[s] + (st().out.includes(s) ? ' ✗' : '')),
          h('span', {}, t('game.score', { count: res.scores[s] })),
        ));
      }
      rank += group.length;
    }
    const kind = outcome();
    const title = kind === 'tie' ? t('result.tie') : kind === 'win' && hereSeats().length === 1 ? t('result.youwin') : t('result.winner', { name: names()[winners[0]] });
    const lang = currentLang();
    const achieved = (fresh || []).map((id) => ACHIEVEMENTS.find(([a]) => a === id)).filter(Boolean)
      .map(([, de, en]) => h('p', { class: 'ach got' }, '★ ' + t('result.achievement', { name: lang === 'de' ? de : en })));
    const info = online ? r.info() : null;
    const rematchButtons = !online ? [] : r.isHost
      ? (info.rematch ? [h('a', { class: 'btn primary', href: `#/p/${info.rematch}` }, t('result.rematch.open'))]
        : [h('button', { class: 'btn primary', type: 'button', onclick: (ev) => onlineRematch(ev, false) }, t('result.rematch')),
          h('button', { class: 'btn', type: 'button', onclick: (ev) => onlineRematch(ev, true) }, t('result.rematch.same'))])
      : info.rematch && r.mine.length ? [h('button', { class: 'btn primary', type: 'button', onclick: followRematch }, t('result.rematch.accept'))]
        : [h('p', { class: 'muted' }, t('result.rematch.wait'))];
    announce(title);
    overlay.replaceChildren(
      h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true' },
        h('div', { class: 'card stack' },
          h('div', { class: `result ${kind}`, style: `color:${kind === 'tie' ? '' : colorOf(winners[0])}` }, h('h2', {}, title)),
          h('p', { class: 'muted' }, t(`result.${res.reason}`)),
          ...rows,
          ...achieved,
          ...(daily ? dailyResult() : []),
          !online && !daily && h('button', { class: 'btn primary', type: 'button', onclick: () => rematch(false) }, t('result.rematch')),
          !online && !daily && h('button', { class: 'btn', type: 'button', onclick: () => rematch(true) }, t('result.rematch.same')),
          ...rematchButtons,
          online && h('a', { class: 'btn', href: '#/neu' }, t('start.new')),
          h('div', { class: 'row pair' },
            h('button', { class: 'btn', type: 'button', onclick: () => overlay.replaceChildren() }, t('result.view')),
            h('a', { class: 'btn', href: '#/' }, t('game.quit'))),
        ),
      ),
    );
  }

  async function onlineRematch(ev, sameShape) {
    ev.target.disabled = true;
    const o = r.info().options;
    let shape = o.shape;
    if (!sameShape && o.source === 'random') shape = randomShape(targetBoxes(r.seats.length, o.size), Math.floor(Math.random() * 1e9));
    try {
      const next = await r.rematch({ shape });
      leave();
      r.close();
      room = next;
      nav.go(`#/p/${next.code}`);
    } catch (e) {
      ev.target.disabled = false;
      announce(t(`error.${e.code || 'network'}`));
    }
  }

  async function followRematch(ev) {
    ev.target.disabled = true;
    try {
      const next = await r.followRematch();
      leave();
      r.close();
      room = next;
      nav.go(`#/p/${next.code}`);
    } catch (e) {
      ev.target.disabled = false;
      announce(t(`error.${e.code || 'network'}`));
    }
  }

  function rematch(sameShape) {
    if (follow()) return;
    const o = r.match.options;
    let shape = o.shape;
    if (!sameShape && o.source === 'random') shape = randomShape(targetBoxes(r.seats.length, o.size), Math.floor(Math.random() * 1e9));
    leave();
    room = r.rematch({ shape });
    saveRoom();
    screenGame();
  }

  svg.addEventListener('keydown', (ev) => {
    if ((ev.key === 'p' || ev.key === 'P') && !st().zugzwang && !r.result && isHuman(st().turn)) {
      confirmDialog(t('game.pass.confirm'), () => follow() || r.move(st().turn, { pass: true }));
      ev.preventDefault();
      return;
    }
    if (board.key(ev)) ev.preventDefault();
  });

  app.replaceChildren(
    h('div', { class: 'game' },
      h('div', { class: 'bar' },
        players,
        online && r.mine.length > 0 && h('button', { class: 'btn small', type: 'button', 'aria-label': t('reaction.title'), onclick: reactions }, icon('smile')),
        h('button', { class: 'btn small', type: 'button', 'aria-label': t('game.menu'), onclick: menu }, icon('menu')),
      ),
      status,
      toast,
      h('div', { class: 'board-wrap' }, svg),
      actions,
      overlay,
    ),
  );
  board.setMarking(settings.marking);
  board.setup(st(), r.seats.map((_, i) => colorOf(i)), names().map(initialOf));
  render();
  // Enges Feld auf einem Touch-Gerät: einmal pro Gerät sagen, dass Zoomen geht.
  if (board.gap < TIGHT_GAP && matchMedia('(any-pointer: coarse)').matches && !store.get('zoomTip', false)) {
    store.set('zoomTip', true);
    showToast(t('game.zoomTip'), '', 6000);
  }
  r.pause(false);
  if (!online && othersNote) showToast(t('game.other'), '', 6000);
  othersNote = false;
  r.start();
}

// ---------- Online: Lobby und Beitritt ----------

let onlineCall = 0;

async function screenOnline(code) {
  code = code.toUpperCase();
  const call = ++onlineCall;
  let r = room?.kind === 'remote' && room.code === code && !room.closed ? room : null;
  if (!r) {
    const left = () => call !== onlineCall || location.hash.toUpperCase() !== `#/P/${code}`;
    const quit = () => h('a', { class: 'btn', href: '#/' }, t('game.quit'));
    app.replaceChildren(h('div', { class: 'page stack' }, h('p', { class: 'muted' }, t('online.connecting')), quit()));
    try {
      // Erst fragen, ob es die Partie gibt: Einen abgelehnten WebSocket hält der Kern für ein Netzproblem und versucht es endlos.
      await core.previewRoom(code);
      if (left()) return;
      room?.kind === 'remote' && room.close();
      r = await core.joinRoom(code);
    } catch (e) {
      if (e.code === 'not_found') forgetOnline(code);
      if (left()) return;
      app.replaceChildren(h('div', { class: 'page stack' },
        h('h1', {}, t('lobby.title')),
        h('p', { role: 'alert' }, t(`error.${e.code || 'network'}`)),
        e.code !== 'not_found' && h('button', { class: 'btn primary', type: 'button', onclick: () => screenOnline(code) }, t('auth.retry')),
        quit()));
      return;
    }
    // Inzwischen weggegangen: Verbindung schließen und eine andere Partie in `room` nicht überschreiben.
    if (left()) { r.close(); return; }
    room = r;
  }
  if (auth.user()) r.claimAll();
  if (r.status !== 'lobby') return screenGame(r);
  screenLobby(r);
}

function screenLobby(r) {
  const link = `${location.origin}${location.pathname}#/p/${r.code}`;
  const msg = h('p', { class: 'muted', role: 'alert' });
  const body = h('div', { class: 'stack' });
  const chip = (label, onclick) => h('button', { class: 'btn small', type: 'button', onclick }, label);
  let joinName = accountName() || (settings.names || [])[0] || '';

  const render = () => {
    if (r.status !== 'lobby') { offs.forEach((o) => o()); screenGame(r); return; }
    const mineAny = r.mine.length > 0;
    body.replaceChildren(...[
      ...r.seats.map((s) => h('div', { class: 'seat' },
        h('span', { class: 'swatch', style: `background:${colorOf(s.seat)}` }),
        h('span', {}, s.kind === 'ai' ? s.name : s.name || t('lobby.free')),
        r.mine.includes(s.seat) && h('b', {}, ' · ' + t('lobby.you')),
        s.seat === r.info().host && h('span', { class: 'muted' }, ' · ' + t('lobby.host')),
        s.kind === 'human' && s.status === 'active' && !r.mine.includes(s.seat) && h('span', { class: 'muted' }, s.online ? ' ●' : ' ○'),
        r.isHost && s.kind === 'human' && s.seat !== r.info().host && s.status === 'active' && chip(t('lobby.kick'), () => r.kick(s.seat)),
        !mineAny && s.kind === 'human' && s.status === 'open' && chip(t('lobby.join'), () => {
          const name = cleanName(joinName);
          if (!name) { msg.textContent = t('error.bad_name'); return; }
          settings.names = [name, ...(settings.names || []).filter((x) => x !== name)].slice(0, MAX_LOCAL);
          store.set('settings', settings);
          r.join(s.seat, name);
        }),
      )),
      !mineAny && h('input', { value: joinName, maxlength: 16, placeholder: t('lobby.yourname'), 'aria-label': t('lobby.yourname'), oninput: (ev) => { joinName = ev.target.value; } }),
      r.isHost
        ? h('div', { class: 'stack' },
          h('p', { class: 'muted' }, t('lobby.start.hint')),
          h('button', { class: 'btn primary', type: 'button', onclick: () => r.begin() }, t('lobby.start')))
        : mineAny && h('p', { class: 'muted' }, t('lobby.wait')),
      r.info().spontan !== false && authCfg.enabled && !auth.user() && h('p', { class: 'muted' }, t('auth.lobby')),
      loginButton(),
    ].filter(Boolean));
  };

  rememberOnline(r.code, r.mine);
  const offs = [
    r.on('state', () => { rememberOnline(r.code, r.mine); render(); }),
    r.on('error', ({ code }) => { msg.textContent = t(`error.${code}`); }),
    r.on('connection', ({ online }) => { msg.textContent = online ? '' : t('online.offline'); }),
    r.on('deleted', () => { forgetOnline(r.code); nav.go('#/'); }),
  ];
  const leave = () => { offs.forEach((o) => o()); removeEventListener('hashchange', leave); };
  addEventListener('hashchange', leave);

  const copy = async (ev) => {
    try {
      if (navigator.share) await navigator.share({ title: t('app.title'), text: t('lobby.share.text'), url: link });
      else { await navigator.clipboard.writeText(link); ev.target.textContent = t('lobby.copied'); }
    } catch { /* abgebrochen */ }
  };

  app.replaceChildren(
    h('div', { class: 'page' },
      h('h1', {}, t('lobby.title')),
      h('div', { class: 'card stack' },
        h('p', {}, t('lobby.code') + ': ', h('b', { class: 'code' }, r.code)),
        h('input', { value: link, readonly: true, 'aria-label': t('lobby.link'), onfocus: (ev) => ev.target.select() }),
        h('button', { class: 'btn', type: 'button', onclick: copy }, navigator.share ? t('lobby.share') : t('lobby.copy')),
        h('p', { class: 'muted' }, t('lobby.guest.hint')),
      ),
      h('div', { class: 'card' }, h('h2', {}, t('new.seats')), body),
      msg,
      h('div', { class: 'row spread' }, h('a', { class: 'btn', href: '#/' }, t('game.quit'))),
    ),
  );
}

// ---------- Regeln, Info ----------

function screenRules() {
  app.replaceChildren(
    h('div', { class: 'page' },
      h('h1', {}, t('rules.title')),
      h('div', { class: 'card' }, ...t('rules.body').split('\n').map((p) => h('p', {}, p))),
      h('a', { class: 'btn', href: '#/' }, t('info.back')),
    ),
  );
}

function screenInfo() {
  const chip = (label, pressed, onclick) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(pressed), onclick }, label);
  app.replaceChildren(
    h('div', { class: 'page' },
      h('h1', {}, t('info.title')),
      h('div', { class: 'card stack' },
        h('div', { class: 'row' }, h('span', {}, t('info.language') + ':'),
          ...LANGS.map((l) => chip(l === 'de' ? 'Deutsch' : 'English', currentLang() === l, async () => { store.set('lang', l); await loadLang(l); route(); }))),
        h('div', { class: 'row' }, h('span', {}, t('info.marking') + ':'),
          chip(t('info.marking.hatch'), settings.marking === 'hatch', () => { settings.marking = 'hatch'; store.set('settings', settings); route(); }),
          chip(t('info.marking.letter'), settings.marking === 'letter', () => { settings.marking = 'letter'; store.set('settings', settings); route(); })),
        soundToggle(),
        h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: settings.vibrate, onchange: (e) => { settings.vibrate = e.target.checked; store.set('settings', settings); } }), t('info.vibrate')),
        h('label', { class: 'toggle' }, h('input', { type: 'checkbox', id: 'diag-toggle', checked: diag.active, onchange: (e) => { if (e.target.checked) diag.start(); else diag.stop(); } }), t('diag.toggle')),
        h('p', { class: 'muted small' }, t('diag.hint')),
      ),
      saveCard(),
      h('div', { class: 'card' },
        h('h2', {}, t('info.privacy.title')),
        h('p', {}, t('info.privacy')),
        h('p', {}, t('info.privacy.online')),
        h('p', {}, t('info.privacy.storage')),
        authCfg.enabled && h('p', {}, t('info.privacy.account')),
        authCfg.enabled && h('p', {}, t('info.privacy.save')),
        h('p', {}, t('info.privacy.diag')),
        h('p', {}, t('info.age')),
        h('p', { class: 'muted' }, t('info.licenses')),
        h('button', {
          class: 'btn small', type: 'button',
          onclick: async () => {
            const cloud = authCfg.enabled && sync.on();
            if (!confirm(t(cloud ? 'info.delete.confirmAccount' : 'info.delete.confirm'))) return;
            // Erst der Server: Sonst käme der Stand beim nächsten Abgleich zurück.
            if (cloud) { try { await sync.stop(); } catch { alert(t('save.stopFailed')); return; } }
            store.clearAll(); settings = { marking: 'hatch', vibrate: true, names: [] }; room?.close(); room = null; draft = null; nav.go('#/'); route();
          },
        }, t('info.delete')),
      ),
      h('a', { class: 'btn', href: '#/' }, t('info.back')),
    ),
  );
}

// ---------- Router ----------

// Selbst-Neuladen nach einem Update: nur auf Seiten ohne laufenden Zustand.
let updateReady = false;
const RELOAD_SAFE = new Set(['/', '/partien', '/regeln', '/info']);
function maybeReload() {
  const path = (location.hash.replace(/^#/, '') || '/').split('?')[0];
  if (!updateReady || !RELOAD_SAFE.has(path)) return false;
  // Schutz gegen Schleifen: höchstens einmal pro Minute
  try {
    const last = Number(sessionStorage.getItem('kk.reloaded') || 0);
    if (Date.now() - last < 60e3) return false;
    sessionStorage.setItem('kk.reloaded', String(Date.now()));
  } catch { /* ohne sessionStorage trotzdem neu laden */ }
  location.reload();
  return true;
}

// ---------- Diagnose ----------

// Band oben, solange die Diagnose läuft: Lauf-ID, „Datei speichern“, „Beenden“.
function renderDiagBand() {
  let band = document.getElementById('diag-band');
  if (!diag.active) { band?.remove(); document.body.classList.remove('diag-on'); return; }
  if (!band) { band = h('div', { id: 'diag-band', class: 'diag-band', role: 'status' }); document.body.prepend(band); }
  document.body.classList.add('diag-on');
  band.replaceChildren(
    h('span', {}, t('diag.band', { run: diag.run })),
    h('button', { class: 'chip small', type: 'button', onclick: () => { const r = diag.exportFile(); if (r === 'app') announce(t('diag.toApp')); } }, t('diag.save')),
    h('button', { class: 'chip small', type: 'button', onclick: () => { diag.stop(); } }, t('diag.stop')),
  );
}

// ?diag=1 in der Adresse: einmal nachfragen
function diagFromUrl() {
  const q = new URLSearchParams(location.search);
  if (q.get('diag') !== '1' || diag.active) return;
  if (confirm(t('diag.ask'))) diag.start();
  q.delete('diag');
  history.replaceState(history.state, '', location.pathname + (q.size ? `?${q}` : '') + location.hash);
}

function route() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?');
  if (maybeReload()) return;
  window.scrollTo(0, 0);
  if (path === '/anmeldung') return screenAuthReturn(query);
  if (path === '/anmelden') return screenLogin();
  if (path === '/neu') return screenNew();
  if (path === '/form') return screenEditor();
  if (path === '/spiel') return screenGame();
  if (path === '/partien') return screenGames();
  const online = path.match(/^\/p\/([2-9A-Za-z]{6})$/);
  if (online) return screenOnline(online[1]);
  if (path === '/regeln') return screenRules();
  if (path === '/info') return screenInfo();
  return screenStart();
}

async function main() {
  await loadLang(pickLang(store.get('lang', null), navigator.languages || [navigator.language]));
  authCfg = await auth.config();
  // force: einmal pro Start bei truegames-id prüfen, damit ein neuer Benutzername sofort ankommt
  if (authCfg.enabled && auth.user()) {
    const before = auth.user().name;
    auth.refresh({ force: true }).then((u) => { if ((u?.name ?? null) !== before && location.hash.replace(/^#/, '').split('?')[0] in { '': 1, '/': 1 }) route(); }).catch(() => {}).then(syncSave);
  }
  diag.on(() => { renderDiagBand(); if ((location.hash.replace(/^#/, '') || '/').split('?')[0] === '/info') route(); });
  renderDiagBand();
  diagFromUrl();
  addEventListener('hashchange', route);
  dark.addEventListener('change', () => { if (location.hash === '#/spiel') route(); });
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    // Neue Version: Der neue Service Worker übernimmt (skipWaiting, clients.claim). Dann einmal neu laden,
    // aber nicht mitten in einer Partie, im Formeditor oder während der Anmeldung (siehe maybeReload).
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) { updateReady = true; maybeReload(); } });
    navigator.serviceWorker.register('sw.js').then((reg) => {
      // Lange offene Seiten (App vom Startbildschirm) prüfen beim Zurückkehren auf Updates.
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => {});
  }
}

main();
