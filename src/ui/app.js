// Einstieg der Web-App: Routen, Bildschirme, lokale Partien an einem Gerät.
// M1: nur Sitze „Hier“. KI-Sitze kommen mit M3, Online-Partien mit M4.
import { t, setCatalog, pickLang, currentLang, LANGS } from '../i18n/i18n.js';
import { createGame, applyMove, result, scores, removeSeat, replay, undoCount } from '../rules/rules.js';
import { validateShape, shapeCells, shapeFromCells } from '../rules/shape.js';
import { TEMPLATE_IDS, templateShape, randomShape, targetBoxes } from '../shapes/shapes.js';
import { createBoard } from './board.js';
import { store } from './store.js';
import { cleanName, initialOf } from './names.js';

export const MAX_LOCAL = 16;

const PALETTE_LIGHT = ['#1f4fb5', '#c62828', '#2e7d32', '#222222', '#6a1b9a', '#e65100', '#00838f', '#ad1457', '#6d4c41', '#827717', '#616161', '#b8860b'];
const PALETTE_DARK = ['#8fb4ff', '#ff8a80', '#a5d6a7', '#f5f5f5', '#ce93d8', '#ffb74d', '#80deea', '#f48fb1', '#d7b49e', '#dce775', '#bdbdbd', '#ffd54f'];

const app = document.getElementById('app');
const live = document.getElementById('live');
const dark = matchMedia('(prefers-color-scheme: dark)');

let settings = store.get('settings', { marking: 'hatch', vibrate: true, names: [] });
let draft = null; // Entwurf „Neue Partie“
let game = null; // { initial, history, state, names, shapeSource, seed }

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

async function loadLang(code) {
  const res = await fetch(new URL(`../i18n/${code}.json`, import.meta.url));
  setCatalog(code, await res.json());
  document.documentElement.lang = code;
  document.title = t('app.title');
}

// ---------- Start ----------

function screenStart() {
  const saved = store.get('local', null);
  const running = saved && !result(saved.state);
  app.replaceChildren(
    h('div', { class: 'page' },
      h('div', { class: 'title' }, h('h1', {}, t('app.title')), h('p', { class: 'muted' }, t('app.tagline'))),
      h('div', { class: 'stack' },
        running && h('a', { class: 'btn primary', href: '#/spiel' }, t('start.continue')),
        h('a', { class: running ? 'btn' : 'btn primary', href: '#/neu' }, t('start.new')),
        h('a', { class: 'btn', href: '#/regeln' }, t('start.rules')),
        h('a', { class: 'btn', href: '#/info' }, t('start.info')),
      ),
    ),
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
    undo: false,
    first: 'random',
    names: [last[0] || t('new.seat.default', { n: 1 }), last[1] || t('new.seat.default', { n: 2 })],
  };
}

function draftShape(d) {
  if (d.source === 'custom' && d.custom) return d.custom;
  const target = targetBoxes(d.names.length, d.size);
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

function screenNew() {
  if (!draft) draft = newDraft();
  const d = draft;
  let shape;
  let error = null;
  try {
    shape = draftShape(d);
    error = validateShape(shape, d.names.length);
  } catch (e) {
    error = e.message;
  }
  const rerender = () => screenNew();
  const chip = (label, pressed, onclick) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(pressed), onclick }, label);
  const customShapes = store.get('shapes', []);

  const seats = d.names.map((name, i) =>
    h('div', { class: 'seat' },
      h('span', { class: 'swatch', style: `background:${colorOf(i)}` }),
      h('input', {
        value: name, maxlength: 16, 'aria-label': t('new.seat.name', { n: i + 1 }),
        oninput: (ev) => { d.names[i] = ev.target.value; },
      }),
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
          h('a', { class: 'chip', href: '#/form' }, '✎'),
        ),
        shape && previewSvg(shape),
        h('div', { class: 'row spread' },
          h('span', { class: 'muted' }, error ? t(`error.${error}`) : t('new.boxes', { count: shapeCells(shape).length })),
          d.source === 'random' && h('button', { class: 'btn small', type: 'button', onclick: () => { d.seed = Math.floor(Math.random() * 1e9); rerender(); } }, '🎲 ' + t('new.shape.reroll')),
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
            class: 'btn small', type: 'button', 'aria-label': t('new.seat.remove'), disabled: d.names.length <= 2,
            onclick: () => { d.names.pop(); rerender(); },
          }, '−'),
          h('button', {
            class: 'btn small', type: 'button', 'aria-label': t('new.seat.add'), disabled: d.names.length >= MAX_LOCAL,
            onclick: () => { d.names.push((settings.names || [])[d.names.length] || t('new.seat.default', { n: d.names.length + 1 })); rerender(); },
          }, '+'),
        ),
      ),
      h('div', { class: 'card' },
        h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: d.zugzwang, onchange: (e) => { d.zugzwang = e.target.checked; } }), t('new.zugzwang')),
        h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: d.undo, onchange: (e) => { d.undo = e.target.checked; } }), t('new.undo')),
        h('div', { class: 'row' },
          h('span', {}, t('new.first') + ':'),
          chip(t('new.first.random'), d.first === 'random', () => { d.first = 'random'; rerender(); }),
          chip(t('new.first.seat1'), d.first === 'seat1', () => { d.first = 'seat1'; rerender(); }),
        ),
      ),
      h('p', { class: 'muted', id: 'name-error', role: 'alert' }),
      h('div', { class: 'row spread' },
        h('a', { class: 'btn', href: '#/' }, t('new.back')),
        h('button', { class: 'btn primary', type: 'button', disabled: !!error, onclick: () => startFromDraft(shape) }, t('new.go')),
      ),
    ),
  );
}

function startFromDraft(shape) {
  const d = draft;
  const names = [];
  for (const raw of d.names) {
    const n = cleanName(raw);
    if (!n) { document.getElementById('name-error').textContent = t('error.bad_name'); return; }
    if (names.some((x) => x.toLowerCase() === n.toLowerCase())) { document.getElementById('name-error').textContent = t('error.name_taken'); return; }
    names.push(n);
  }
  settings.names = names;
  store.set('settings', settings);
  const first = d.first === 'random' ? Math.floor(Math.random() * names.length) : 0;
  const initial = createGame({ shape, players: names.length, zugzwang: d.zugzwang, undo: d.undo, first });
  game = { initial, history: [], state: initial, names, source: d.source };
  saveGame();
  location.hash = '#/spiel';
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
  const cellAt = (ev) => {
    const m = svg.getScreenCTM();
    if (!m) return -1;
    const pt = svg.createSVGPoint();
    pt.x = ev.clientX; pt.y = ev.clientY;
    const p = pt.matrixTransform(m.inverse());
    const x = Math.floor(p.x), y = Math.floor(p.y);
    return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x;
  };
  const paint = (i) => {
    if (i < 0) return;
    const targets = [i];
    if (mirror) targets.push(Math.floor(i / N) * N + (N - 1 - (i % N)));
    for (const k of targets) mode ? on.add(k) : on.delete(k);
    refresh();
  };
  svg.addEventListener('pointerdown', (ev) => {
    svg.setPointerCapture(ev.pointerId);
    const i = cellAt(ev);
    if (i < 0) return;
    mode = !on.has(i);
    paint(i);
  });
  svg.addEventListener('pointermove', (ev) => { if (mode !== null) paint(cellAt(ev)); });
  svg.addEventListener('pointerup', () => { mode = null; });
  svg.addEventListener('pointercancel', () => { mode = null; });
  saveBtn.addEventListener('click', () => {
    const cells = [...on].map((i) => [i % N, Math.floor(i / N)]);
    const shape = shapeFromCells(cells);
    const name = cleanName(nameInput.value) || t('editor.unnamed');
    const list = store.get('shapes', []);
    list.push({ name, shape });
    store.set('shapes', list);
    if (!draft) draft = newDraft();
    draft.source = 'custom';
    draft.custom = shape;
    draft.customIndex = list.length - 1;
    location.hash = '#/neu';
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

function saveGame() {
  store.set('local', { initial: game.initial, history: game.history, names: game.names, source: game.source });
}

function loadGame() {
  const saved = store.get('local', null);
  if (!saved) return null;
  try {
    return { ...saved, state: replay(saved.initial, saved.history) };
  } catch {
    return null;
  }
}

function screenGame() {
  if (!game) game = loadGame();
  if (!game) { location.hash = '#/neu'; return; }

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'board');
  svg.setAttribute('tabindex', '0');
  svg.setAttribute('role', 'application');
  svg.setAttribute('aria-label', t('game.board'));
  const players = h('div', { class: 'players' });
  const status = h('div', { class: 'status' });
  const actions = h('div', { class: 'actions' });
  const overlay = h('div');

  const board = createBoard(svg, {
    canMove: () => !result(game.state),
    onMove: (edge) => doMove({ e: edge }),
    onSelect: () => renderActions(),
  });

  function doMove(move) {
    const seat = game.state.turn;
    const out = applyMove(game.state, seat, move);
    if (out.error) return;
    game.history.push({ seat, move });
    game.state = out.state;
    saveGame();
    const name = game.names[seat];
    const closed = out.events.filter((e) => 'box' in e).length;
    if (move.pass) announce(t('game.passed', { name }));
    else announce(closed ? t('game.closed', { name, count: closed }) : t('game.moved', { name }));
    if (move.e !== undefined && settings.vibrate && navigator.vibrate) navigator.vibrate(10);
    board.update(game.state, move.e ?? -1);
    render();
  }

  function undo() {
    const n = undoCount(game.state, game.history, game.state.order, 'local');
    if (!n) return;
    game.history.splice(game.history.length - n, n);
    game.state = replay(game.initial, game.history);
    saveGame();
    board.update(game.state);
    render();
  }

  function confirmDialog(text, onYes) {
    overlay.replaceChildren(
      h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true' },
        h('div', { class: 'card stack' },
          h('p', {}, text),
          h('div', { class: 'row spread' },
            h('button', { class: 'btn', type: 'button', onclick: () => overlay.replaceChildren() }, t('game.no')),
            h('button', { class: 'btn primary', type: 'button', onclick: () => { overlay.replaceChildren(); onYes(); } }, t('game.yes')),
          ),
        ),
      ),
    );
    overlay.querySelector('.btn.primary').focus();
  }

  function menu() {
    const seat = game.state.turn;
    overlay.replaceChildren(
      h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true', onclick: (e) => { if (e.target.classList.contains('overlay')) overlay.replaceChildren(); } },
        h('div', { class: 'card stack' },
          h('h2', {}, t('game.menu')),
          !result(game.state) && h('button', {
            class: 'btn', type: 'button',
            onclick: () => confirmDialog(t('game.resign.confirm', { name: game.names[seat] }), () => {
              game.history.push({ seat, resign: true });
              game.state = removeSeat(game.state, seat);
              saveGame();
              board.update(game.state);
              render();
            }),
          }, t('game.resign')),
          h('a', { class: 'btn', href: '#/' }, t('game.quit')),
          h('button', { class: 'btn', type: 'button', onclick: () => overlay.replaceChildren() }, t('game.back')),
        ),
      ),
    );
  }

  function renderPlayers() {
    const sc = scores(game.state);
    const res = result(game.state);
    players.replaceChildren(
      ...game.state.order.map((s) =>
        h('div', {
          class: `player${!res && s === game.state.turn ? ' turn' : ''}${game.state.out.includes(s) ? ' out' : ''}`,
          style: `color:${colorOf(s)}`,
          title: t('game.score', { count: sc[s] }),
        },
          h('span', { class: 'swatch' }, '●'),
          h('span', {}, game.names[s]),
          h('b', { 'aria-label': t('game.score', { count: sc[s] }) }, sc[s]),
        ),
      ),
    );
  }

  function renderActions() {
    const res = result(game.state);
    actions.replaceChildren(...[
      !res && !game.state.zugzwang && h('button', { class: 'btn', type: 'button', onclick: () => confirmDialog(t('game.pass.confirm'), () => doMove({ pass: true })) }, t('game.pass')),
      !res && board.confirmMode && h('button', { class: 'btn primary', type: 'button', disabled: board.selection < 0, onclick: () => board.confirmSelection() }, '✓ ' + t('game.confirm')),
      game.state.undo && h('button', { class: 'btn', type: 'button', disabled: !undoCount(game.state, game.history, game.state.order, 'local'), onclick: undo }, '↶ ' + t('game.undo')),
      res && h('button', { class: 'btn primary', type: 'button', onclick: showResult }, t('result.title')),
    ].filter(Boolean));
  }

  function render() {
    const res = result(game.state);
    renderPlayers();
    status.style.color = res ? '' : colorOf(game.state.turn);
    status.textContent = res ? t('result.title') : t('game.turn', { name: game.names[game.state.turn] });
    renderActions();
    players.querySelector('.turn')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (res && game.history.length && !overlay.firstChild) showResult();
  }

  function showResult() {
    const res = result(game.state);
    const winners = res.ranking[0];
    let rank = 1;
    const rows = [];
    for (const group of res.ranking) {
      for (const s of group) {
        rows.push(h('div', { class: 'rank', style: `color:${colorOf(s)}` },
          h('span', {}, t('result.rank', { rank }) + ' · ' + game.names[s] + (game.state.out.includes(s) ? ' ✗' : '')),
          h('span', {}, t('game.score', { count: res.scores[s] })),
        ));
      }
      rank += group.length;
    }
    announce(winners.length > 1 ? t('result.tie') : t('result.winner', { name: game.names[winners[0]] }));
    overlay.replaceChildren(
      h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true' },
        h('div', { class: 'card stack' },
          h('h2', {}, winners.length > 1 ? t('result.tie') : t('result.winner', { name: game.names[winners[0]] })),
          h('p', { class: 'muted' }, t(`result.${res.reason}`)),
          ...rows,
          h('button', { class: 'btn primary', type: 'button', onclick: () => rematch(false) }, t('result.rematch')),
          h('button', { class: 'btn', type: 'button', onclick: () => rematch(true) }, t('result.rematch.same')),
          h('button', { class: 'btn', type: 'button', onclick: () => overlay.replaceChildren() }, t('result.view')),
          h('a', { class: 'btn', href: '#/' }, t('game.quit')),
        ),
      ),
    );
  }

  function rematch(sameShape) {
    const old = game.initial;
    let shape = { w: old.w, h: old.h, cells: old.cells };
    if (!sameShape && game.source === 'random') shape = randomShape(targetBoxes(game.names.length, draft?.size || 'normal'), Math.floor(Math.random() * 1e9));
    const first = (old.turn + 1) % game.names.length;
    const initial = createGame({ shape, players: game.names.length, zugzwang: old.zugzwang, undo: old.undo, first });
    game = { initial, history: [], state: initial, names: game.names, source: game.source };
    saveGame();
    overlay.replaceChildren();
    board.setup(game.state, game.names.map((_, i) => colorOf(i)), game.names.map(initialOf));
    render();
  }

  svg.addEventListener('keydown', (ev) => {
    if ((ev.key === 'p' || ev.key === 'P') && !game.state.zugzwang && !result(game.state)) {
      confirmDialog(t('game.pass.confirm'), () => doMove({ pass: true }));
      ev.preventDefault();
      return;
    }
    if (board.key(ev)) ev.preventDefault();
  });

  app.replaceChildren(
    h('div', { class: 'game' },
      h('div', { class: 'bar' },
        players,
        h('button', { class: 'btn small', type: 'button', 'aria-label': t('game.menu'), onclick: menu }, '☰'),
      ),
      status,
      h('div', { class: 'board-wrap' }, svg),
      actions,
      overlay,
    ),
  );
  board.setMarking(settings.marking);
  board.setup(game.state, game.names.map((_, i) => colorOf(i)), game.names.map(initialOf));
  render();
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
        h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: settings.vibrate, onchange: (e) => { settings.vibrate = e.target.checked; store.set('settings', settings); } }), t('info.vibrate')),
      ),
      h('div', { class: 'card' },
        h('p', {}, t('info.privacy')),
        h('p', {}, t('info.age')),
        h('p', { class: 'muted' }, t('info.licenses')),
        h('button', {
          class: 'btn small', type: 'button',
          onclick: () => { if (confirm(t('info.delete.confirm'))) { store.clearAll(); settings = { marking: 'hatch', vibrate: true, names: [] }; game = null; draft = null; location.hash = '#/'; route(); } },
        }, t('info.delete')),
      ),
      h('a', { class: 'btn', href: '#/' }, t('info.back')),
    ),
  );
}

// ---------- Router ----------

function route() {
  const path = location.hash.replace(/^#/, '') || '/';
  window.scrollTo(0, 0);
  if (path === '/neu') return screenNew();
  if (path === '/form') return screenEditor();
  if (path === '/spiel') return screenGame();
  if (path === '/regeln') return screenRules();
  if (path === '/info') return screenInfo();
  return screenStart();
}

async function main() {
  await loadLang(pickLang(store.get('lang', null), navigator.languages || [navigator.language]));
  addEventListener('hashchange', route);
  dark.addEventListener('change', () => { if (location.hash === '#/spiel') route(); });
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

main();
