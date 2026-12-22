// Spielfeld als SVG: Karopapier, Punkte, Striche mit Handzeichnung, Schraffur, Touch.
import { topology } from '../rules/topology.js';
import { FREE, BORDER } from '../rules/rules.js';

const NS = 'http://www.w3.org/2000/svg';
const PAD = 0.7;
const HATCH_ANGLES = [45, -45, 0, 90, 30, -30, 60, -60, 15, -15, 75, -75];

function el(name, attrs = {}, parent) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
}

/** Deterministisches Zittern aus einem Index, Werte in [-1, 1]. */
function jitter(i, k) {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

function strokePath(e, i) {
  const j = 0.05;
  const x1 = e.x1 + jitter(i, 1) * j * 0.6, y1 = e.y1 + jitter(i, 2) * j * 0.6;
  const x2 = e.x2 + jitter(i, 3) * j * 0.6, y2 = e.y2 + jitter(i, 4) * j * 0.6;
  const mx = (x1 + x2) / 2 + jitter(i, 5) * j, my = (y1 + y2) / 2 + jitter(i, 6) * j;
  return `M${x1.toFixed(3)} ${y1.toFixed(3)} Q${mx.toFixed(3)} ${my.toFixed(3)} ${x2.toFixed(3)} ${y2.toFixed(3)}`;
}

function distToSegment(px, py, e) {
  const dx = e.x2 - e.x1, dy = e.y2 - e.y1;
  const t = Math.max(0, Math.min(1, ((px - e.x1) * dx + (py - e.y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (e.x1 + t * dx), py - (e.y1 + t * dy));
}

/**
 * Spielfeld erzeugen.
 * @param {SVGSVGElement} svg
 * @param {object} opt
 * @param {(edge:number)=>void} opt.onMove Strich setzen
 * @param {()=>boolean} opt.canMove darf gerade ein Mensch an diesem Gerät ziehen?
 * @param {(state:object)=>void} [opt.onSelect] Auswahl geändert (für „Zug bestätigen“)
 */
export function createBoard(svg, opt) {
  let state = null;
  let topo = null;
  let colors = [];
  let initials = [];
  let marking = 'hatch';
  let preview = -1;
  let cursor = -1;
  let confirmMode = false;
  let view = null;
  let home = null;
  const pointers = new Map();
  let pinch = null;
  let lastTap = 0;

  const defs = el('defs', {}, svg);
  const paper = el('g', { class: 'paper' }, svg);
  const outline = el('g', { class: 'outline' }, svg);
  const boxLayer = el('g', { class: 'boxes' }, svg);
  const edgeLayer = el('g', { class: 'edges' }, svg);
  const previewLayer = el('g', { class: 'preview' }, svg);
  const dotLayer = el('g', { class: 'dots' }, svg);

  function setView(v) {
    view = v;
    svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
    confirmMode = pxPerUnit() < 28;
  }

  function pxPerUnit() {
    const r = svg.getBoundingClientRect();
    if (!view || r.width === 0) return 100;
    return Math.min(r.width / view.w, r.height / view.h);
  }

  function setup(newState, newColors, newInitials) {
    state = newState;
    colors = newColors;
    initials = newInitials;
    topo = topology({ w: state.w, h: state.h, cells: state.cells });
    preview = -1;
    cursor = -1;
    home = { x: -PAD, y: -PAD, w: state.w + PAD * 2, h: state.h + PAD * 2 };
    setView(home);
    drawStatic();
    draw();
  }

  function drawStatic() {
    defs.replaceChildren();
    paper.replaceChildren();
    outline.replaceChildren();
    dotLayer.replaceChildren();
    // Karopapier: Raster im halben Punktabstand, großzügig über den Rand hinaus.
    const pat = el('pattern', { id: 'kk-grid', width: 0.5, height: 0.5, patternUnits: 'userSpaceOnUse' }, defs);
    el('path', { d: 'M0.5 0 L0 0 0 0.5', class: 'grid-line', fill: 'none' }, pat);
    el('rect', { x: -50, y: -50, width: state.w + 100, height: state.h + 100, fill: 'url(#kk-grid)', class: 'grid' }, paper);
    el('line', { x1: -0.35, y1: -50, x2: -0.35, y2: state.h + 50, class: 'margin' }, paper);
    colors.forEach((c, i) => {
      const p = el('pattern', {
        id: `kk-hatch-${i}`, width: 0.16, height: 0.16, patternUnits: 'userSpaceOnUse',
        patternTransform: `rotate(${HATCH_ANGLES[i % HATCH_ANGLES.length]})`,
      }, defs);
      el('line', { x1: 0, y1: 0, x2: 0, y2: 0.16, stroke: c, 'stroke-width': 0.045 }, p);
      if (i >= 8) el('line', { x1: 0, y1: 0.08, x2: 0.16, y2: 0.08, stroke: c, 'stroke-width': 0.03 }, p);
    });
    // Umriss leicht mit Bleistift vorgezeichnet.
    topo.edges.forEach((e, i) => {
      if (e.boxes.length === 1) el('path', { d: strokePath(e, i + 999), class: 'pencil' }, outline);
    });
    for (const [x, y] of topo.dots) el('circle', { cx: x, cy: y, r: 0.07, class: 'dot' }, dotLayer);
  }

  function draw() {
    boxLayer.replaceChildren();
    edgeLayer.replaceChildren();
    previewLayer.replaceChildren();
    state.boxes.forEach((owner, i) => {
      if (owner === FREE) return;
      const b = topo.boxes[i];
      if (marking === 'letter') {
        const tx = el('text', { x: b.x + 0.5, y: b.y + 0.68, class: 'letter', fill: colors[owner] }, boxLayer);
        tx.textContent = initials[owner] || '?';
      } else {
        el('rect', { x: b.x + 0.1, y: b.y + 0.1, width: 0.8, height: 0.8, fill: `url(#kk-hatch-${owner})`, class: 'hatch' }, boxLayer);
      }
    });
    state.edges.forEach((owner, i) => {
      if (owner === FREE) return;
      if (owner === BORDER) { el('path', { d: strokePath(topo.edges[i], i), class: 'stroke border' }, edgeLayer); return; }
      const p = el('path', { d: strokePath(topo.edges[i], i), class: 'stroke', stroke: colors[owner] }, edgeLayer);
      if (i === lastDrawn) { p.classList.add('fresh'); lastDrawn = -1; }
    });
    const show = preview >= 0 ? preview : cursor;
    if (show >= 0 && state.edges[show] === FREE) {
      el('path', { d: strokePath(topo.edges[show], show), class: preview >= 0 ? 'stroke ghost' : 'stroke cursor', stroke: colors[state.turn] }, previewLayer);
    }
  }

  let lastDrawn = -1;

  function update(newState, drawnEdge = -1) {
    if (!topo) return;
    state = newState;
    lastDrawn = drawnEdge;
    if (preview >= 0 && state.edges[preview] !== FREE) preview = -1;
    draw();
  }

  function toLocal(ev) {
    const pt = svg.createSVGPoint();
    pt.x = ev.clientX; pt.y = ev.clientY;
    const m = svg.getScreenCTM();
    return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }

  function nearestFree(x, y, maxDist = 0.5) {
    let best = -1, bd = maxDist;
    topo.edges.forEach((e, i) => {
      if (state.edges[i] !== FREE) return;
      const d = distToSegment(x, y, e);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  svg.addEventListener('pointerdown', (ev) => {
    svg.setPointerCapture(ev.pointerId);
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 2) {
      preview = -1;
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, view: { ...view } };
      draw();
      return;
    }
    if (pointers.size > 2 || !opt.canMove()) return;
    const p = toLocal(ev);
    const now = Date.now();
    const hit = nearestFree(p.x, p.y);
    if (hit < 0 && now - lastTap < 300) setView(home);
    lastTap = now;
    preview = hit;
    draw();
  });

  svg.addEventListener('pointermove', (ev) => {
    if (!pointers.has(ev.pointerId)) return;
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const scale = Math.max(0.2, Math.min(5, pinch.d / d));
      const r = svg.getBoundingClientRect();
      const ppu = Math.min(r.width / pinch.view.w, r.height / pinch.view.h);
      const nw = Math.min(home.w * 1.2, Math.max(2, pinch.view.w * scale));
      const nh = nw * (pinch.view.h / pinch.view.w);
      const dx = ((a.x + b.x) / 2 - pinch.cx) / ppu;
      const dy = ((a.y + b.y) / 2 - pinch.cy) / ppu;
      const cx = pinch.view.x + pinch.view.w / 2 - dx;
      const cy = pinch.view.y + pinch.view.h / 2 - dy;
      setView({ x: cx - nw / 2, y: cy - nh / 2, w: nw, h: nh });
      return;
    }
    if (preview < 0 && pointers.size !== 1) return;
    if (!opt.canMove()) return;
    const p = toLocal(ev);
    // Abbrechen: weiter als 1,5 Strichlängen vom gewählten Strich weg.
    if (preview >= 0 && distToSegment(p.x, p.y, topo.edges[preview]) > 1.5) { preview = -2; draw(); return; }
    if (preview === -2) return;
    const hit = nearestFree(p.x, p.y);
    if (hit >= 0 && hit !== preview) { preview = hit; draw(); }
  });

  function endPointer(ev, cancelled) {
    pointers.delete(ev.pointerId);
    if (pinch) { if (pointers.size < 2) pinch = null; return; }
    const chosen = preview;
    if (cancelled || chosen < 0) { preview = -1; draw(); return; }
    if (confirmMode) {
      cursor = chosen;
      preview = -1;
      draw();
      opt.onSelect?.(cursor);
      return;
    }
    preview = -1;
    opt.onMove(chosen);
  }
  svg.addEventListener('pointerup', (ev) => endPointer(ev, false));
  svg.addEventListener('pointercancel', (ev) => endPointer(ev, true));
  svg.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    const p = toLocal(ev);
    const s = ev.deltaY > 0 ? 1.15 : 1 / 1.15;
    const nw = Math.min(home.w * 1.2, Math.max(2, view.w * s));
    const k = nw / view.w;
    setView({ x: p.x - (p.x - view.x) * k, y: p.y - (p.y - view.y) * k, w: nw, h: view.h * k });
  }, { passive: false });

  /** Tastatur: Pfeile bewegen den Strich-Cursor, Enter setzt. */
  function key(ev) {
    if (!state || !opt.canMove()) return false;
    const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (ev.key in dirs) {
      const [dx, dy] = dirs[ev.key];
      const mid = (e) => [(e.x1 + e.x2) / 2, (e.y1 + e.y2) / 2];
      if (cursor < 0) { cursor = state.edges.findIndex((o) => o === FREE); draw(); return true; }
      const [cx, cy] = mid(topo.edges[cursor]);
      let best = -1, bs = Infinity;
      topo.edges.forEach((e, i) => {
        if (i === cursor) return;
        const [x, y] = mid(e);
        const along = (x - cx) * dx + (y - cy) * dy;
        if (along <= 0.01) return;
        const across = Math.abs((x - cx) * dy) + Math.abs((y - cy) * dx);
        const score = along + across * 2;
        if (score < bs) { bs = score; best = i; }
      });
      if (best >= 0) { cursor = best; draw(); }
      return true;
    }
    if (ev.key === 'Enter' && cursor >= 0 && state.edges[cursor] === FREE) {
      const c = cursor;
      opt.onMove(c);
      return true;
    }
    return false;
  }

  function confirmSelection() {
    if (cursor >= 0 && state.edges[cursor] === FREE) {
      const c = cursor;
      cursor = -1;
      opt.onMove(c);
    }
  }

  return {
    setup,
    update,
    key,
    confirmSelection,
    setMarking(m) { marking = m; if (state) draw(); },
    get confirmMode() { return confirmMode; },
    get selection() { return cursor; },
    resetZoom() { if (home) setView(home); },
  };
}
