// Texte pro Sprache. Im Code steht kein sichtbarer Text, nur Schlüssel.
export const LANGS = ['de', 'en'];

let lang = 'de';
let table = {};
let rules = new Intl.PluralRules('de');

/** Sprache wählen: Einstellung, sonst Browser-Sprache, sonst Deutsch. */
export function pickLang(saved, navLangs = []) {
  if (LANGS.includes(saved)) return saved;
  for (const l of navLangs) {
    const short = String(l).slice(0, 2).toLowerCase();
    if (LANGS.includes(short)) return short;
  }
  return 'de';
}

/** Katalog setzen (der Aufrufer lädt die JSON-Datei). */
export function setCatalog(code, catalog) {
  lang = code;
  table = catalog;
  rules = new Intl.PluralRules(code);
}

export function currentLang() {
  return lang;
}

/** Text zu einem Schlüssel, mit Platzhaltern {name} und Mehrzahl über {count}. */
export function t(key, vars = {}) {
  let v = table[key];
  if (v && typeof v === 'object') v = v[rules.select(vars.count ?? 0)] ?? v.other;
  if (typeof v !== 'string') return key;
  return v.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}
