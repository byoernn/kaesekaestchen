// Speicher auf dem Gerät. Alle Schlüssel beginnen mit „kk.v1.“.
// localStorage kann fehlen oder werfen (privater Modus, WebView); dann läuft das Spiel ohne Speichern.
const PREFIX = 'kk.v1.';

function ls() {
  try { return window.localStorage; } catch { return null; }
}

export const store = {
  get(key, fallback) {
    try {
      const raw = ls()?.getItem(PREFIX + key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  /** Gespeicherter Text eines Werts. Daran erkennt ein Fenster, dass ein anderes inzwischen gespeichert hat. */
  raw(key) {
    try { return ls()?.getItem(PREFIX + key) ?? null; } catch { return null; }
  },
  set(key, value) {
    try { ls()?.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* voll oder gesperrt */ }
  },
  clearAll() {
    try {
      const s = ls();
      if (!s) return;
      for (const k of Object.keys(s)) if (k.startsWith(PREFIX) || k === 'truegames.progress' || k === 'truegames.seats.v1') s.removeItem(k);
    } catch { /* gesperrt */ }
  },
};
