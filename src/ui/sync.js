// Abgleich der Speicherdatei mit dem Konto (docs/spiel.md, Kapitel 6). Der Kern legt die Datei nur ab.
// Alle Zugriffe laufen nacheinander. Ohne Netz bleibt der Stand auf dem Gerät und geht beim nächsten Mal mit.
import { parseSave, mergeSaves, sameSave, isEmptySave, saveText } from './savefile.js';

/**
 * auth: loadSave, storeSave, deleteSave, user
 * local: { read() → Datei, write(Datei), reset() } Stand des Geräts
 * state: { get() → { pid, synced, file, off } | null, set(x) } gemerkter Zustand des Abgleichs; file: Kennung der Datei im Konto
 * newId(): zufällige Kennung für eine neue Datei
 * adopt(): Der Stand gehört zu einem anderen Konto. true = ins neue Konto übernehmen, false = auf dem Gerät ersetzen.
 */
export function createSync({ auth, local, state, adopt, newId, onChange = () => {} }) {
  let queue = Promise.resolve();
  const inQueue = (fn) => { const p = queue.then(fn); queue = p.catch(() => {}); return p; };

  async function once(pid) {
    const still = () => auth.user()?.pid === pid;
    let st = state.get() || {};
    if (st.pid && st.pid !== pid) {
      if (!isEmptySave(local.read()) && !adopt()) { local.reset(); onChange(); }
      st = {};
    }
    if (st.off) return 'off';
    if (!st.pid) state.set({ pid });
    for (let i = 0; i < 4; i++) {
      const remote = await auth.loadSave();
      if (!still()) return 'stopped';
      const got = remote && parseSave(remote.text());
      if (got?.error) return got.error;
      if (st.synced && (!got || (st.file && got.save.file && got.save.file !== st.file))) {
        // Die Datei ist weg oder eine neue: Die Person hat sie auf einem anderen Gerät gelöscht. Den alten Stand nicht wieder hochladen.
        state.set({ pid, off: true });
        onChange();
        return 'off';
      }
      // Fehlt die Kennung (Datei aus 0.14.0), bekommt die Datei sie jetzt.
      const file = got?.save.file || (got && st.file) || newId();
      const mine = local.read();
      const all = got ? mergeSaves(mine, got.save) : mine;
      if (!sameSave(all, mine)) { local.write(all); onChange(); }
      if (got?.save.file && sameSave(all, got.save)) { state.set({ pid, synced: true, file }); return 'ok'; }
      if (isEmptySave(all)) return 'ok';
      try {
        await auth.storeSave(saveText({ ...all, file }), remote?.rev ?? 0);
        if (still()) state.set({ pid, synced: true, file });
        return 'ok';
      } catch (e) {
        if (e.code !== 'conflict') throw e; // Ein anderes Gerät war schneller: neu laden und zusammenführen
      }
    }
    return 'failed';
  }

  return {
    /** Abgleichen. Wirft nie: 'ok', 'off', 'stopped', 'broken', 'newer' oder 'failed' (z. B. ohne Netz). */
    run() {
      return inQueue(async () => {
        const pid = auth.user()?.pid;
        return pid ? once(pid) : 'stopped';
      }).catch(() => 'failed');
    },
    /** Datei im Konto löschen und dieses Gerät vom Abgleich abmelden. Wirft ohne Netz; dann bleibt alles, wie es ist. */
    stop() {
      return inQueue(async () => {
        const pid = auth.user()?.pid;
        await auth.deleteSave();
        state.set({ pid, off: true });
      });
    },
    start() {
      state.set({ pid: auth.user()?.pid });
      return this.run();
    },
    on() { const st = state.get(); return !!auth.user() && !(st?.off && st.pid === auth.user().pid); },
  };
}
