// Klänge des Spiels, im Browser erzeugt (Web Audio): keine Dateien, kein Netz.
// Stift = gefiltertes Rauschen, Kästchen = gezupfter Ton, je Kästchen einer Kette eine Stufe höher.

const SCALE = [0, 2, 4, 7, 9]; // Dur-Pentatonik: klingt in jeder Reihenfolge stimmig
const BASE = 392; // g'

/** Tonhöhe des n-ten Kästchens einer Kette (ab 1) in Hertz; ab dem 15. bleibt sie oben. */
export function chainPitch(n) {
  const i = Math.min(Math.max(1, n), 15) - 1;
  return BASE * 2 ** ((SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12);
}

export function createSound({ enabled, Ctx = globalThis.AudioContext }) {
  let ctx = null, out = null, noise = null;

  /** Browser erlauben Ton erst nach einer Berührung: bei jeder Geste aufrufen. */
  function unlock() {
    if (!enabled() || !Ctx) return;
    try {
      if (!ctx) {
        ctx = new Ctx();
        out = ctx.createGain();
        out.gain.value = 0.5;
        const limit = ctx.createDynamicsCompressor();
        out.connect(limit);
        limit.connect(ctx.destination);
        noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch { ctx = null; }
  }
  const ready = () => enabled() && ctx?.state === 'running';

  function envelope(at, peak, attack, length) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    g.connect(out);
    return g;
  }
  function tone(freq, at, length = 0.35, peak = 0.35) {
    const g = envelope(at, peak, 0.006, length);
    for (const [mul, type] of [[1, 'triangle'], [2, 'sine']]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq * mul;
      o.connect(g);
      o.start(at);
      o.stop(at + length + 0.02);
    }
  }
  function scratch(at, length = 0.2, peak = 0.22) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.1;
    f.frequency.setValueAtTime(2200, at);
    f.frequency.linearRampToValueAtTime(3600, at + length);
    src.connect(f);
    f.connect(envelope(at, peak, 0.03, length));
    src.start(at, Math.random() * 0.25, length + 0.02);
  }

  return {
    unlock,
    stroke() { if (ready()) scratch(ctx.currentTime); },
    /** `count` neue Kästchen, zusammen `chain` in dieser Serie. */
    boxes(count, chain) {
      if (!ready()) return;
      const t = ctx.currentTime;
      scratch(t, 0.12, 0.12);
      for (let i = 0; i < count; i++) tone(chainPitch(chain - count + 1 + i), t + 0.04 + i * 0.08);
    },
    end(kind) {
      if (!ready()) return;
      const t = ctx.currentTime + 0.25;
      const notes = kind === 'win' ? [0, 4, 7, 12, 16] : kind === 'lose' ? [7, 4, 2, -5] : [0, 7, 0];
      const gap = kind === 'win' ? 0.11 : 0.18;
      notes.forEach((n, i) => tone(BASE * 2 ** (n / 12), t + i * gap, i === notes.length - 1 ? 0.9 : 0.35, 0.3));
    },
    pause() { if (ctx?.state === 'running') ctx.suspend().catch(() => {}); },
  };
}
