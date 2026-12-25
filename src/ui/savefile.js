// Speicherdatei des Spiels (docs/spiel.md, Kapitel 6): eine JSON-Datei für den Download und für die Ablage im Konto.
// Reine Logik ohne DOM und ohne Netz. Inhalt: Erfolge, Zahlen, Tagesaufgabe und eigene Formen.
// Zusammenführen ist idempotent und unabhängig von der Reihenfolge der Geräte: Nichts zählt doppelt, nichts geht verloren.
import { emptyStats } from './progress.js';
import { dayBefore } from './daily.js';
import { cleanName } from './names.js';
import { validateShape } from '../rules/shape.js';

export const SAVE_VERSION = 1;
const APP = 'kaesekaestchen';
// Summen zählt jedes Gerät für sich, sonst wären sie nach dem Zusammenführen doppelt oder zu klein.
const SUMS = ['partien', 'siege', 'kaestchen'];
const BEST = ['hoechste_ki', 'laengste_kette'];

const count = (x) => (Number.isSafeInteger(x) && x > 0 ? x : 0);
const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
const shapeKey = (s) => JSON.stringify([s.name, s.shape.w, s.shape.h, s.shape]);

/** Datei aus dem Stand des Geräts. local: { device, stats, daily, shapes } */
export function toSave({ device, stats, daily, shapes }) {
  const devices = structuredClone(stats.others || {});
  const own = Object.fromEntries(SUMS.map((k) => [k, count(stats.values[k] - Object.values(devices).reduce((n, d) => n + d[k], 0))]));
  if (SUMS.some((k) => own[k])) devices[device] = own;
  return clean({
    devices, daily, shapes, unlocked: stats.unlocked,
    best: Object.fromEntries(BEST.map((k) => [k, stats.values[k]])),
    online: Object.keys(stats.games).filter((id) => id.startsWith('o')),
  });
}

/** Stand des Geräts aus der Datei. stats: bisherige Zahlen des Geräts; ihre Liste gezählter Partien bleibt erhalten. */
export function fromSave(save, { device, stats }, now = Date.now()) {
  const others = Object.fromEntries(Object.entries(save.devices).filter(([id]) => id !== device));
  const next = { ...emptyStats(), unlocked: { ...save.unlocked }, games: { ...stats.games }, others };
  for (const k of SUMS) next.values[k] = Object.values(save.devices).reduce((n, d) => n + d[k], 0);
  for (const k of BEST) next.values[k] = save.best[k];
  // Online-Partien zählen im Konto nur einmal, auch wenn zwei Geräte zusehen.
  for (const id of save.online) next.games[id] ??= now;
  return { stats: next, daily: save.daily, shapes: save.shapes };
}

// Nur bekannte Felder mit gültigen Werten. Die Datei kann von Hand geändert sein.
function clean(raw) {
  const devices = {};
  for (const [id, d] of Object.entries(isObject(raw.devices) ? raw.devices : {})) {
    if (/^[\w-]{1,32}$/.test(id) && id !== '__proto__' && isObject(d)) devices[id] = Object.fromEntries(SUMS.map((k) => [k, count(d[k])]));
  }
  const unlocked = {};
  // Auch unbekannte Erfolge bleiben: Sie können von einer neueren Version des Spiels stammen.
  for (const [id, at] of Object.entries(isObject(raw.unlocked) ? raw.unlocked : {})) {
    if (/^[a-z][a-z0-9_]{0,39}$/.test(id) && typeof at === 'string' && Number.isFinite(Date.parse(at))) unlocked[id] = new Date(at).toISOString();
  }
  const d = raw.daily;
  const daily = isObject(d) && /^\d{4}-\d{2}-\d{2}$/.test(d.day) ? { day: d.day, best: count(d.best), total: count(d.total), streak: Math.max(1, count(d.streak)) } : null;
  const shapes = [], seen = new Set();
  for (const s of Array.isArray(raw.shapes) ? raw.shapes : []) {
    const name = cleanName(s?.name);
    if (!name || validateShape(s.shape)) continue;
    const one = { name, shape: s.shape };
    if (!seen.has(shapeKey(one))) { seen.add(shapeKey(one)); shapes.push(one); }
  }
  const online = [...new Set((Array.isArray(raw.online) ? raw.online : []).filter((x) => /^o[2-9A-Z]{6}$/.test(x)))].sort().slice(-200);
  // Kennung der Datei im Konto (src/ui/sync.js). Leer beim Stand eines Geräts und in Dateien aus 0.14.0.
  const file = typeof raw.file === 'string' && /^[\w-]{8,32}$/.test(raw.file) ? raw.file : '';
  return { app: APP, v: SAVE_VERSION, file, devices: sorted(devices), unlocked: sorted(unlocked), best: Object.fromEntries(BEST.map((k) => [k, count(raw.best?.[k])])), online, daily, shapes };
}

export const saveText = (save) => JSON.stringify(save);

/** Text lesen. Liefert { save } oder { error: 'broken' | 'newer' }. */
export function parseSave(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return { error: 'broken' }; }
  if (!isObject(raw) || raw.app !== APP || !Number.isInteger(raw.v)) return { error: 'broken' };
  if (raw.v > SAVE_VERSION) return { error: 'newer' };
  return { save: clean(raw) };
}

function mergeDaily(a, b) {
  if (!a || !b) return a || b;
  if (a.day === b.day) return { ...a, best: Math.max(a.best, b.best), streak: Math.max(a.streak, b.streak) };
  const [old, now] = a.day < b.day ? [a, b] : [b, a];
  // Gestern auf dem einen, heute auf dem anderen Gerät: Die Serie geht weiter.
  return old.day === dayBefore(now.day) ? { ...now, streak: Math.max(now.streak, old.streak + 1) } : now;
}

/** Zwei Stände zusammenführen. Die Formen von a behalten ihren Platz, neue kommen dahinter. */
export function mergeSaves(a, b) {
  const devices = { ...a.devices };
  for (const [id, d] of Object.entries(b.devices)) devices[id] = Object.fromEntries(SUMS.map((k) => [k, Math.max(d[k], devices[id]?.[k] ?? 0)]));
  const unlocked = { ...a.unlocked };
  for (const [id, at] of Object.entries(b.unlocked)) if (!unlocked[id] || at < unlocked[id]) unlocked[id] = at;
  return clean({
    devices, unlocked, online: [...a.online, ...b.online], daily: mergeDaily(a.daily, b.daily), shapes: [...a.shapes, ...b.shapes],
    best: Object.fromEntries(BEST.map((k) => [k, Math.max(a.best[k], b.best[k])])),
  });
}

/** Gleicher Inhalt? Die Kennung der Datei und die Reihenfolge der Formen zählen nicht, sonst würden sich zwei Geräte endlos überschreiben. */
export function sameSave(a, b) {
  const norm = (s) => JSON.stringify({ ...s, file: '', shapes: s.shapes.map(shapeKey).sort() });
  return norm(a) === norm(b);
}

export function isEmptySave(s) {
  return !Object.keys(s.devices).length && !Object.keys(s.unlocked).length && !s.online.length && !s.daily && !s.shapes.length;
}
