// Tagesaufgabe: jeden Tag eine Form, für alle gleich, allein gegen die KI. Alles entsteht aus dem Datum, ohne Server.
import { randomShape } from '../shapes/shapes.js';

export const DAILY_LEVEL = 3;
export const DAILY_BOXES = 24;

/** Tag nach der Uhr des Geräts als „JJJJ-MM-TT“. Der Tag wechselt um Mitternacht Ortszeit. */
export function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function dayBefore(day) {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - 1, 12));
}

/** Startwert des Tages (FNV-1a). Bestimmt Form, wer beginnt und den Zufall der KI. */
export function daySeed(day) {
  let x = 2166136261;
  for (const c of `kk-${day}`) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  return x >>> 0;
}

export function dailyShape(day) {
  return randomShape(DAILY_BOXES, daySeed(day));
}

/** Beendete Aufgabe eintragen: Bestwert des Tages, Serie in Tagen. Liefert den neuen Stand { day, best, total, streak }. */
export function recordDaily(prev, day, best, total) {
  if (!prev?.day) return { day, best, total, streak: 1 };
  if (day < prev.day) return prev;
  if (day === prev.day) return { ...prev, best: Math.max(prev.best, best) };
  return { day, best, total, streak: prev.day === dayBefore(day) ? prev.streak + 1 : 1 };
}

/** Stand für heute: Bestwert (null, wenn noch nicht gespielt) und die Serie, solange sie noch zu halten ist. */
export function dailyToday(saved, today) {
  const done = saved?.day === today;
  const alive = done || saved?.day === dayBefore(today);
  return { best: done ? saved.best : null, total: done ? saved.total : null, streak: alive ? saved.streak : 0 };
}
