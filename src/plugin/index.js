// Plugin für den TrueGames-Kern (API 1). Rein: keine Cloudflare-, DOM- oder Speicher-Zugriffe.
import { createGame, applyMove, result, removeSeat, undoCount } from '../rules/rules.js';
import { validateShape } from '../rules/shape.js';
import { choose, LEVELS } from '../ai/ai.js';

function fail(code) {
  throw Object.assign(new Error(code), { code });
}

const plugin = {
  id: 'kaesekaestchen',
  version: '1.1.0',
  api: 1,
  mode: 'turn',
  players: { min: 2, max: 16 },

  options(raw, { playerCount }) {
    const shape = raw?.shape;
    if (!shape || typeof shape.cells !== 'string') fail('bad_shape');
    const err = validateShape({ w: shape.w, h: shape.h, cells: shape.cells }, playerCount);
    if (err) fail(err);
    return {
      shape: { w: shape.w, h: shape.h, cells: shape.cells },
      zugzwang: raw.zugzwang !== false,
      undo: raw.undo === true,
      border: raw.border !== false,
      first: raw.first === 'seat1' ? 'seat1' : 'random',
      source: ['random', 'template', 'custom', 'daily'].includes(raw.source) ? raw.source : 'random',
      size: ['small', 'normal', 'large'].includes(raw.size) ? raw.size : 'normal',
      // Tagesaufgabe: der Tag, für den die Partie zählt. Fehlt bei allen anderen Partien.
      ...(/^\d{4}-\d{2}-\d{2}$/.test(raw.daily) ? { daily: raw.daily } : {}),
    };
  },

  setup({ options, seats, rng }) {
    const first = options.first === 'seat1' ? 0 : Math.floor(rng() * seats.length);
    return createGame({ shape: options.shape, players: seats.length, zugzwang: options.zugzwang, undo: options.undo, first, border: options.border === true });
  },

  activeSeats(state) {
    return result(state) ? [] : [state.turn];
  },

  move(state, seat, move) {
    const out = applyMove(state, seat, move);
    return out.error ? { error: out.error } : out;
  },

  undo(state, history, { own, mode }) {
    return undoCount(state, history, own, mode);
  },

  removeSeat,
  result,

  view(state) {
    return state;
  },

  ai: {
    levels: LEVELS,
    choose(state, seat, level, { rng }) {
      return choose(state, seat, level, { rng });
    },
  },
};

export default plugin;
