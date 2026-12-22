// Namen: frei eintippbar, 1 bis 16 Zeichen. Online prüft zusätzlich der Server (Kern).
export const MAX_NAME = 16;

/** Name bereinigen. Liefert '' bei ungültigem Namen. */
export function cleanName(raw) {
  const s = String(raw ?? '')
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  const chars = [...s];
  if (chars.length < 1 || chars.length > MAX_NAME) return '';
  return s;
}

/** Anfangsbuchstabe für die Markierung „Anfangsbuchstabe“. */
export function initialOf(name) {
  const c = [...String(name).trim()][0] || '?';
  return c.toLocaleUpperCase();
}
