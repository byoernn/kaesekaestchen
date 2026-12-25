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

/**
 * Tintenstrich: zwei Linien mit eigenem Zittern übereinander. So wird der Strich mal dicker, mal dünner,
 * und die Zeichenanimation über stroke-dashoffset funktioniert weiter.
 */
function inkStroke(e, i, attrs, parent) {
  const g = el('g', attrs, parent);
  el('path', { d: strokePath(e, i), class: 'ink' }, g);
  el('path', { d: strokePath(e, i + 5000), class: 'ink thin' }, g);
  return g;
}

/** Dieselbe Topologie mit vertauschten Achsen, nur für die Anzeige. Die Indizes bleiben gleich. */
export function flipped(topo) {
  return {
    ...topo, w: topo.h, h: topo.w,
    boxes: topo.boxes.map((b) => ({ ...b, x: b.y, y: b.x })),
    edges: topo.edges.map((e) => ({ ...e, x1: e.y1, y1: e.x1, x2: e.y2, y2: e.x2 })),
    dots: topo.dots.map(([x, y]) => [y, x]),
  };
}

/**
 * Vorgezeichneter Rand als durchgehende Linien: gerade Stücke zusammenfassen, Stücke an gemeinsamen Punkten verketten.
 * Ecken bleiben ohne Zittern, damit die Linie dort nicht bricht.
 */
export function borderPaths(topo, isBorder) {
  const key = (x, y) => `${x},${y}`;
  // 1. Gerade Läufe: waagrecht pro Zeile, senkrecht pro Spalte
  const runs = [];
  const hor = new Map(), ver = new Map();
  topo.edges.forEach((e, i) => {
    if (!isBorder(i)) return;
    if (e.y1 === e.y2) (hor.get(e.y1) ?? hor.set(e.y1, []).get(e.y1)).push(e.x1);
    else (ver.get(e.x1) ?? ver.set(e.x1, []).get(e.x1)).push(e.y1);
  });
  for (const [y, xs] of hor) {
    xs.sort((a, b) => a - b);
    let start = xs[0], prev = xs[0];
    for (const x of [...xs.slice(1), Infinity]) {
      if (x !== prev + 1) { runs.push([[start, y], [prev + 1, y]]); start = x; }
      prev = x;
    }
  }
  for (const [x, ys] of ver) {
    ys.sort((a, b) => a - b);
    let start = ys[0], prev = ys[0];
    for (const y of [...ys.slice(1), Infinity]) {
      if (y !== prev + 1) { runs.push([[x, start], [x, prev + 1]]); start = y; }
      prev = y;
    }
  }
  // 2. Läufe zu Ketten verbinden
  const at = new Map();
  runs.forEach((r, i) => { for (const p of r) (at.get(key(...p)) ?? at.set(key(...p), []).get(key(...p))).push(i); });
  const used = new Set();
  const paths = [];
  runs.forEach((r0, i0) => {
    if (used.has(i0)) return;
    used.add(i0);
    const pts = [r0[0], r0[1]];
    const grow = (front) => {
      for (;;) {
        const end = front ? pts[0] : pts[pts.length - 1];
        const next = (at.get(key(...end)) || []).find((j) => !used.has(j));
        if (next === undefined) return;
        used.add(next);
        const r = runs[next];
        const other = r[0][0] === end[0] && r[0][1] === end[1] ? r[1] : r[0];
        if (front) pts.unshift(other); else pts.push(other);
      }
    };
    grow(false);
    grow(true);
    const closed = pts.length > 2 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1];
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let k = 1; k < pts.length; k++) {
      const [ax, ay] = pts[k - 1], [bx, by] = pts[k];
      const len = Math.hypot(bx - ax, by - ay);
      const seed = (ax * 31 + ay * 17 + bx * 7 + by * 3) | 0;
      // leichte Wölbung quer zur Linie, mit der Länge wachsend, höchstens 0,08
      const bend = Math.max(-0.08, Math.min(0.08, jitter(seed, 9) * 0.03 * Math.sqrt(len)));
      const nx = (ay - by) / len, ny = (bx - ax) / len;
      const mx = (ax + bx) / 2 + nx * bend, my = (ay + by) / 2 + ny * bend;
      d += ` Q${mx.toFixed(3)} ${my.toFixed(3)} ${bx} ${by}`;
    }
    if (closed) d += ' Z';
    paths.push(d);
  });
  return paths;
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
 * @param {()=>boolean} [opt.canTurn] darf die Form gedreht angezeigt werden? Standard ja
 * @param {(state:object)=>void} [opt.onSelect] Auswahl geändert (für „Zug bestätigen“)
 */
// Wischen von Punkt zu Punkt, Maße in Strichlängen.
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false };
const DRAW_MS = 260; // Dauer der Animationen wie in styles.css
const FILL_MS = 420;
const SWIPE_GRAB = 0.4; // so nah muss ein Wischen an einem Punkt beginnen
const SWIPE_MIN = 0.4; // ab diesem Weg entscheidet die Richtung

/** Punkt, an dem ein Wischen beginnt, oder null, wenn keiner nah genug liegt. */
export function swipeStart(topo, x, y) {
  let best = null, bd = SWIPE_GRAB;
  for (const [dx, dy] of topo.dots) {
    const d = Math.hypot(x - dx, y - dy);
    if (d < bd) { bd = d; best = [dx, dy]; }
  }
  return best;
}

/** Kästchen [x, y] auf dem Weg von a nach b (Kommazahlen), lückenlos über Kanten verbunden. Ein schneller Finger meldet nur einzelne Punkte. */
export function cellsBetween([ax, ay], [bx, by]) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 4));
  const out = [];
  for (let k = 0; k <= n; k++) {
    const x = Math.floor(ax + ((bx - ax) * k) / n), y = Math.floor(ay + ((by - ay) * k) / n);
    const last = out.at(-1);
    if (last && last[0] === x && last[1] === y) continue;
    if (last && last[0] !== x && last[1] !== y) out.push([x, last[1]]); // über Eck: ein Kästchen dazwischen
    out.push([x, y]);
  }
  return out;
}

/**
 * Zeichenfläche: Der Browser soll aus Berührungen keine eigene Geste machen. Sonst hält er einen schnellen Wisch
 * für Schwung und verschluckt den nächsten Tipp auf einen Knopf. Die Pointer-Ereignisse kommen weiter an.
 */
export function ownTouches(el) {
  el.addEventListener('touchstart', (ev) => {
    if (ev.cancelable) ev.preventDefault();
    // Der Browser nimmt den Fokus jetzt nicht mehr selbst weg: Bildschirmtastatur schließen.
    if (document.activeElement?.matches('input')) document.activeElement.blur();
  }, { passive: false });
}

/** Strich vom Punkt `dot` in Richtung des Fingers. -1: zu kurz, zu schräg oder dort gibt es keinen Strich. */
export function swipeEdge(topo, [px, py], x, y) {
  const dx = x - px, dy = y - py;
  const along = Math.max(Math.abs(dx), Math.abs(dy)), across = Math.min(Math.abs(dx), Math.abs(dy));
  if (along < SWIPE_MIN || across > along * 0.7) return -1;
  const qx = px + (along === Math.abs(dx) ? Math.sign(dx) : 0), qy = py + (along === Math.abs(dx) ? 0 : Math.sign(dy));
  return topo.edges.findIndex((e) => (e.x1 === px && e.y1 === py && e.x2 === qx && e.y2 === qy) || (e.x1 === qx && e.y1 === qy && e.x2 === px && e.y2 === py));
}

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
  let base = null, turned = false;
  let swipe = null; // { dot, x, y, on }: Startpunkt und Fingerposition; on, sobald die Richtung entscheidet

  const defs = el('defs', {}, svg);
  const paper = el('g', { class: 'paper' }, svg);
  const outline = el('g', { class: 'outline' }, svg);
  const boxLayer = el('g', { class: 'boxes' }, svg);
  const edgeLayer = el('g', { class: 'edges' }, svg);
  const previewLayer = el('g', { class: 'preview' }, svg);
  const dotLayer = el('g', { class: 'dots' }, svg);
  const fxLayer = el('g', { class: 'fx' }, svg);

  /** Ausschnitt setzen. Das Feld bleibt immer im Bild: Ist es kleiner als die Anzeige, steht es in der Mitte. */
  function setView(v) {
    const r = svg.getBoundingClientRect();
    if (r.width > 0) {
      const ppu = Math.min(r.width / v.w, r.height / v.h);
      const keep = (pos, size, shown, from, full) => {
        const c = shown >= full ? from + full / 2 : Math.max(from + shown / 2, Math.min(from + full - shown / 2, pos + size / 2));
        return c - size / 2;
      };
      v = { ...v, x: keep(v.x, v.w, r.width / ppu, home.x, home.w), y: keep(v.y, v.h, r.height / ppu, home.y, home.h) };
    }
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
    base = topology({ w: state.w, h: state.h, cells: state.cells });
    layout();
  }

  function shouldTurn() {
    const r = svg.getBoundingClientRect();
    const fit = (w, h) => Math.min(r.width / (w + PAD * 2), r.height / (h + PAD * 2));
    return r.width > 0 && opt.canTurn?.() !== false && fit(base.h, base.w) > fit(base.w, base.h) * 1.1;
  }

  /** Ausrichtung wählen: Passt die Form mit vertauschten Achsen spürbar größer ins Feld, wird sie so gezeigt. */
  function layout() {
    turned = shouldTurn();
    topo = turned ? flipped(base) : base;
    preview = -1;
    cursor = -1;
    swipe = null;
    home = { x: -PAD, y: -PAD, w: topo.w + PAD * 2, h: topo.h + PAD * 2 };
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
    el('rect', { x: -50, y: -50, width: topo.w + 100, height: topo.h + 100, fill: 'url(#kk-grid)', class: 'grid' }, paper);
    el('line', { x1: -0.35, y1: -50, x2: -0.35, y2: topo.h + 50, class: 'margin' }, paper);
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
    let nth = 0;
    state.boxes.forEach((owner, i) => {
      if (owner === FREE) return;
      const b = topo.boxes[i];
      const g = el('g', {}, boxLayer);
      if (freshBoxes.has(i)) animateSince(g, 'fill', freshBoxes.get(i), FILL_MS);
      if (cheer) animateSince(g, cheer.seats.includes(owner) ? 'cheer' : 'fade', cheer.t + (cheer.seats.includes(owner) ? nth++ * cheer.step : 0));
      if (marking === 'letter') {
        const tx = el('text', { x: b.x + 0.5, y: b.y + 0.68, class: 'letter', fill: colors[owner] }, g);
        tx.textContent = initials[owner] || '?';
      } else {
        el('rect', { x: b.x + 0.1, y: b.y + 0.1, width: 0.8, height: 0.8, fill: `url(#kk-hatch-${owner})`, class: 'hatch' }, g);
      }
    });
    svg.classList.toggle('has-border', state.edges.includes(BORDER));
    if (state.edges.includes(BORDER)) {
      for (const d of borderPaths(topo, (i) => state.edges[i] === BORDER)) el('path', { d, class: 'stroke border' }, edgeLayer);
    }
    state.edges.forEach((owner, i) => {
      if (owner === FREE) return;
      if (owner === BORDER) return; // als durchgehende Linie gezeichnet, siehe unten
      const p = inkStroke(topo.edges[i], i, { class: 'stroke', stroke: colors[owner] }, edgeLayer);
      if (i === fresh?.i) animateSince(p, 'fresh', fresh.t, DRAW_MS);
    });
    const show = preview >= 0 ? preview : cursor;
    if (show >= 0 && state.edges[show] === FREE) {
      el('path', { d: strokePath(topo.edges[show], show), class: preview >= 0 ? 'stroke ghost' : 'stroke cursor', stroke: colors[state.turn] }, previewLayer);
    }
  }

  // Zuletzt Gezeichnetes mit Zeitpunkt: draw() baut alles neu auf, die Animation läuft an der richtigen Stelle weiter.
  let fresh = null;
  const freshBoxes = new Map();
  let cheer = null;
  let pen = null;

  function animateSince(node, cls, t, length = Infinity) {
    const age = performance.now() - t;
    if (age > length) return;
    node.classList.add(cls);
    node.style.animationDelay = `${-age}ms`;
  }

  function update(newState, drawnEdge = -1, chain = 0) {
    if (!topo) return;
    const now = performance.now();
    for (const [i, t] of freshBoxes) if (now - t > FILL_MS) freshBoxes.delete(i);
    if (drawnEdge >= 0) {
      fresh = { i: drawnEdge, t: now };
      movePen(topo.edges[drawnEdge], newState.edges[drawnEdge]);
      let last = null;
      newState.boxes.forEach((o, i) => { if (o !== FREE && state.boxes[i] === FREE) { freshBoxes.set(i, now + DRAW_MS * 0.6); last = i; } });
      if (last !== null && chain > 1) showChain(topo.boxes[last], newState.boxes[last], chain);
    }
    state = newState;
    if (!state.boxes.some((o) => o !== FREE) || drawnEdge < 0) cheer = null;
    if (preview >= 0 && state.edges[preview] !== FREE) preview = -1;
    draw();
  }

  /** Der Stift in der Farbe der Person fährt den Strich entlang und hebt danach ab. */
  function movePen(e, owner) {
    if (calm.matches) return;
    pen?.remove();
    const g = pen = el('g', { class: 'pen' }, fxLayer);
    el('path', { d: 'M0 0 0.07 -0.2 0.62 -0.98 0.8 -0.85 0.24 -0.08Z', fill: colors[owner] ?? 'currentColor', class: 'barrel' }, g);
    el('path', { d: 'M0 0 0.07 -0.2 0.24 -0.08Z', class: 'tip' }, g);
    const at = (x, y) => `translate(${x}px, ${y}px)`;
    const a = g.animate([
      { transform: at(e.x1, e.y1), opacity: 1 },
      { transform: at(e.x2, e.y2), opacity: 1, offset: 0.6, easing: 'ease-out' },
      { transform: at(e.x2 + 0.35, e.y2 - 0.45), opacity: 0 },
    ], { duration: DRAW_MS / 0.6, easing: 'cubic-bezier(0.3, 0.1, 0.4, 1)' });
    a.onfinish = () => g.remove();
  }

  /** Kettenzähler: „+3“ steigt aus dem gerade geschlossenen Kästchen auf, je länger die Kette, desto größer. */
  function showChain(b, owner, chain) {
    const g = el('g', { transform: `translate(${b.x + 0.5} ${b.y + 0.5})` }, fxLayer);
    const tx = el('text', { class: 'chain', fill: colors[owner], 'font-size': Math.min(0.55 + chain * 0.05, 1.1) }, g);
    tx.textContent = `+${chain}`;
    setTimeout(() => g.remove(), 900);
  }

  /** Partieende: Die Kästchen der Sitze `seats` hüpfen nacheinander, der Rest verblasst. */
  function celebrate(seats, ms) {
    const n = state.boxes.filter((o) => seats.includes(o)).length;
    cheer = { seats, t: performance.now() + DRAW_MS, step: n ? ms / n : 0 };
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

  ownTouches(svg);
  svg.addEventListener('pointerdown', (ev) => {
    svg.setPointerCapture(ev.pointerId);
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 2) {
      preview = -2; // gesperrt, bis alle Finger oben sind: Zwei Finger setzen nie einen Strich
      swipe = null;
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, view: { ...view } };
      draw();
      return;
    }
    if (pointers.size > 2) return;
    const p = toLocal(ev);
    const dot = swipeStart(topo, p.x, p.y);
    swipe = dot && { dot, x: p.x, y: p.y, on: false };
    if (!opt.canMove()) return;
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
      // Die Stelle zwischen den Fingern bleibt zwischen den Fingern.
      const mx = r.left + r.width / 2, my = r.top + r.height / 2;
      const now = Math.min(r.width / nw, r.height / nh);
      const cx = pinch.view.x + pinch.view.w / 2 + (pinch.cx - mx) / ppu - ((a.x + b.x) / 2 - mx) / now;
      const cy = pinch.view.y + pinch.view.h / 2 + (pinch.cy - my) / ppu - ((a.y + b.y) / 2 - my) / now;
      setView({ x: cx - nw / 2, y: cy - nh / 2, w: nw, h: nh });
      return;
    }
    if (preview < 0 && pointers.size !== 1) return;
    if (!opt.canMove()) return;
    const p = toLocal(ev);
    // Abbrechen: weiter als 1,5 Strichlängen vom gewählten Strich weg.
    if (preview >= 0 && distToSegment(p.x, p.y, topo.edges[preview]) > 1.5) { preview = -2; draw(); return; }
    if (preview === -2) return;
    // Wischen von Punkt zu Punkt: Die Richtung entscheidet, nicht der nächste Strich. Am Zielpunkt liegen mehrere gleich nah.
    if (swipe && !swipe.on && Math.hypot(p.x - swipe.x, p.y - swipe.y) >= SWIPE_MIN) swipe.on = true;
    if (swipe?.on) {
      const e = swipeEdge(topo, swipe.dot, p.x, p.y);
      const next = e >= 0 && state.edges[e] === FREE ? e : -1;
      if (next !== preview) { preview = next; draw(); }
      return;
    }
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

  // Gedrehtes Handy oder neue Fenstergröße: Ausrichtung und „Zug bestätigen“ neu bestimmen.
  new ResizeObserver(() => {
    if (!base) return;
    if (svg.getBoundingClientRect().width === 0) return;
    if (shouldTurn() !== turned) layout();
    else { const c = confirmMode; confirmMode = pxPerUnit() < 28; if (c === confirmMode) return; }
    opt.onSelect?.(cursor);
  }).observe(svg);

  return {
    setup,
    update,
    celebrate,
    key,
    confirmSelection,
    setMarking(m) { marking = m; if (state) draw(); },
    get confirmMode() { return confirmMode; },
    get selection() { return cursor; },
    /** Punktabstand in CSS-Pixeln. */
    get gap() { return pxPerUnit(); },
    resetZoom() { if (home) setView(home); },
  };
}
