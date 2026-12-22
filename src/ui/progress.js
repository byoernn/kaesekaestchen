// Erfolge und Zahlen (docs/spiel.md, Kapitel 6). Eigener Speicher kk.v1.stats, Kopie für die App in truegames.progress (v1).
// Reine Logik ohne DOM: track() beobachtet Züge, finish() wertet eine beendete Partie aus.

export const ACHIEVEMENTS = [
  ['ki_1', 'Besiege den Kritzler', 'Beat the Scribbler'],
  ['ki_2', 'Besiege den Sammler', 'Beat the Collector'],
  ['ki_3', 'Besiege den Kettenkenner', 'Beat the Chain Expert'],
  ['ki_4', 'Besiege den Rechenmeister', 'Beat the Calculator'],
  ['form_zufall', 'Gewinne auf einer Zufallsform', 'Win on a random shape'],
  ['form_eigen', 'Gewinne auf einer selbst gezeichneten Form', 'Win on a shape you drew'],
  ['doppelkreuz', 'Gewinne mit einem Doppelkreuz', 'Win with a double-cross'],
  ['kette_10', 'Schließe 10 Kästchen in einem Zug', 'Close 10 boxes in one turn'],
  ['runde_8', 'Spiele eine Partie mit 8 oder mehr Personen', 'Play a game with 8 or more players'],
  ['online_1', 'Spiele deine erste Online-Partie zu Ende', 'Finish your first online game'],
];

export const STATS = [
  ['partien', 'Partien', 'Games'],
  ['siege', 'Siege', 'Wins'],
  ['kaestchen', 'Kästchen gesamt', 'Boxes total'],
  ['hoechste_ki', 'Höchste besiegte KI-Stufe', 'Highest AI beaten'],
  ['laengste_kette', 'Längste Kette in einem Zug', 'Longest chain in one turn'],
];

export function emptyStats() {
  return { v: 1, unlocked: {}, values: Object.fromEntries(STATS.map(([k]) => [k, 0])), games: {} };
}

/** Beobachter einer Partie. Merkt sich längste Kette und Doppelkreuz pro Sitz. Serialisierbar. */
export function newTrack() {
  return { streakSeat: -1, streak: 0, longest: {}, doubleDeal: {}, undo: false };
}

/**
 * Einen Zug auswerten. before: Stand vor dem Zug, closed: Zahl der geschlossenen Kästchen.
 * Doppelkreuz: Der Zug schließt nichts, obwohl ein Kästchen schließbar war, und lässt genau
 * ein Kästchenpaar (Domino) übrig, das die Gegenseite mit einem Strich nehmen kann.
 */
export function trackMove(track, { seat, closed, before, after, topo }) {
  if (closed > 0) {
    track.streak = track.streakSeat === seat ? track.streak + closed : closed;
    track.streakSeat = seat;
    track.longest[seat] = Math.max(track.longest[seat] || 0, track.streak);
    return track;
  }
  if (before && after && topo && closable(before, topo) && dominoTaker(after, topo)) track.doubleDeal[seat] = true;
  track.streakSeat = -1;
  track.streak = 0;
  return track;
}

function freeSides(state, topo, b) {
  return topo.boxes[b].edges.filter((e) => state.edges[e] === -1);
}
function closable(state, topo) {
  return topo.boxes.some((_, b) => state.boxes[b] === -1 && freeSides(state, topo, b).length === 1);
}
// Ein freier Strich, der zwei Kästchen auf einmal schließt.
function dominoTaker(state, topo) {
  return topo.edges.some((e, i) => state.edges[i] === -1 && e.boxes.length === 2
    && e.boxes.every((b) => state.boxes[b] === -1 && freeSides(state, topo, b).length === 1));
}

/**
 * Beendete Partie auswerten. Liefert die neu erreichten Erfolge.
 * game: { id, mine: Sitze dieses Geräts, seats: [{ kind, level }], players, scores, ranking, source, online, undo }
 */
export function finish(stats, track, game, now = new Date()) {
  if (stats.games[game.id]) return [];
  stats.games[game.id] = now.getTime();
  const ids = Object.keys(stats.games);
  if (ids.length > 200) for (const id of ids.sort((a, b) => stats.games[a] - stats.games[b]).slice(0, ids.length - 200)) delete stats.games[id];
  const v = stats.values;
  v.partien++;
  if (game.undo || !game.mine.length) return [];
  const winners = game.ranking[0] || [];
  // Ein Sieg zählt nur gegen andere: Sitzen alle an diesem Gerät, gewinnt das Gerät immer.
  const won = winners.length === 1 && game.mine.includes(winners[0]) && game.mine.length < game.players;
  const boxes = game.mine.reduce((n, s) => n + (game.scores[s] || 0), 0);
  v.kaestchen += boxes;
  const longest = Math.max(0, ...game.mine.map((s) => track.longest[s] || 0));
  v.laengste_kette = Math.max(v.laengste_kette, longest);
  const reached = [];
  if (longest >= 10) reached.push('kette_10');
  if (game.players >= 8) reached.push('runde_8');
  if (game.online) reached.push('online_1');
  if (won) {
    v.siege++;
    const levels = game.seats.filter((s) => s.kind === 'ai').map((s) => s.level);
    for (const lv of levels) reached.push(`ki_${lv}`);
    if (levels.length) v.hoechste_ki = Math.max(v.hoechste_ki, ...levels);
    if (game.source === 'random') reached.push('form_zufall');
    if (game.source === 'custom') reached.push('form_eigen');
    if (track.doubleDeal[winners[0]]) reached.push('doppelkreuz');
  }
  const iso = now.toISOString();
  const fresh = [];
  for (const id of reached) if (!stats.unlocked[id] && ACHIEVEMENTS.some(([a]) => a === id)) { stats.unlocked[id] = iso; fresh.push(id); }
  return fresh;
}

/** Inhalt für localStorage['truegames.progress'] (Format v1). */
export function progressFile(stats, now = new Date()) {
  return {
    v: 1,
    updatedAt: now.toISOString(),
    achievements: ACHIEVEMENTS.map(([id, de, en]) => ({ id, title: { de, en }, unlockedAt: stats.unlocked[id] ?? null })),
    stats: Object.fromEntries(STATS.map(([k, de, en]) => [k, { label: { de, en }, value: stats.values[k] | 0 }])),
  };
}
