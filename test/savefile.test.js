import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toSave, fromSave, parseSave, mergeSaves, sameSave, isEmptySave, saveText } from '../src/ui/savefile.js';
import { createSync } from '../src/ui/sync.js';
import { emptyStats, newTrack, finish } from '../src/ui/progress.js';
import { templateShape, randomShape } from '../src/shapes/shapes.js';

let n = 0;
const play = (stats, { won = true, id = `l${++n}`, boxes = 5 } = {}) => finish(stats, newTrack(), { id, mine: [0], seats: [{ kind: 'here' }, { kind: 'ai', level: 2 }], players: 2, scores: { 0: boxes, 1: 1 }, ranking: won ? [[0], [1]] : [[1], [0]], source: 'template', online: id.startsWith('o'), undo: false });
const shape = (name, seed) => ({ name, shape: randomShape(12, seed) });

// Nachgebautes Gerät und Konto
function device(id, account) {
  const d = { device: id, stats: emptyStats(), daily: null, shapes: [], state: null, user: { pid: 'p1' }, adopt: true, asked: 0 };
  d.save = () => toSave(d);
  d.sync = createSync({
    auth: { user: () => d.user, loadSave: () => account.load(), storeSave: (t, r) => account.store(t, r), deleteSave: () => account.del() },
    local: { read: d.save, write: (s) => Object.assign(d, fromSave(s, d)), reset: () => Object.assign(d, { stats: emptyStats(), daily: null, shapes: [] }) },
    state: { get: () => d.state, set: (x) => { d.state = x; } },
    newId: () => `datei-${++n}-xx`,
    adopt: () => { d.asked++; return d.adopt; },
  });
  return d;
}
function account() {
  const a = { file: null, rev: 0, writes: 0, down: false };
  const net = () => { if (a.down) throw new TypeError('kein Netz'); };
  a.load = async () => { net(); await a.pause?.(); const f = a.file; return f && { text: () => f.text, rev: f.rev }; };
  a.store = async (text, rev) => { net(); if ((a.file?.rev ?? 0) !== rev) throw Object.assign(new Error('conflict'), { code: 'conflict' }); a.writes++; a.file = { text, rev: ++a.rev }; };
  a.del = async () => { net(); a.file = null; };
  return a;
}

test('Zwei Geräte: Partien addieren sich, nichts zählt doppelt, auch bei mehrfachem Abgleich', async () => {
  const acc = account(), a = device('aa', acc), b = device('bb', acc);
  play(a.stats); play(a.stats); play(b.stats, { boxes: 9 });
  for (let i = 0; i < 3; i++) { assert.equal(await a.sync.run(), 'ok'); assert.equal(await b.sync.run(), 'ok'); }
  assert.deepEqual([a.stats.values.partien, a.stats.values.kaestchen], [3, 19]);
  assert.deepEqual(a.stats.values, b.stats.values);
  play(b.stats); play(a.stats);
  await b.sync.run(); await a.sync.run(); await b.sync.run();
  assert.equal(a.stats.values.partien, 5);
  assert.equal(b.stats.values.partien, 5);
  assert.equal(b.stats.values.siege, 5);
  const writes = acc.writes;
  await a.sync.run(); await b.sync.run();
  assert.equal(acc.writes, writes, 'ohne Änderung wird nichts gespeichert');
});

test('Dieselbe Online-Partie zählt nur einmal; gleiche Kennungen lokaler Partien stören nicht', async () => {
  const acc = account(), a = device('aa', acc), b = device('bb', acc);
  play(a.stats, { id: 'oABC234' }); play(a.stats, { id: 'd2026-12-25-1' });
  await a.sync.run(); await b.sync.run();
  play(b.stats, { id: 'oABC234' });
  assert.equal(b.stats.values.partien, 2);
  play(b.stats, { id: 'd2026-12-25-1' });
  assert.equal(b.stats.values.partien, 3);
});

test('Formen: beide behalten, doppelte nur einmal, Reihenfolge des Geräts bleibt', async () => {
  const acc = account(), a = device('aa', acc), b = device('bb', acc);
  a.shapes = [shape('Eins', 1), shape('Zwei', 2)];
  b.shapes = [shape('Drei', 3), shape('Eins', 1)];
  await a.sync.run(); await b.sync.run(); await a.sync.run();
  assert.deepEqual(a.shapes.map((s) => s.name), ['Eins', 'Zwei', 'Drei']);
  assert.deepEqual(b.shapes.map((s) => s.name), ['Drei', 'Eins', 'Zwei']);
  const writes = acc.writes;
  await b.sync.run(); await a.sync.run();
  assert.equal(acc.writes, writes, 'andere Reihenfolge ist keine Änderung');
});

test('Tagesaufgabe: Serie läuft über zwei Geräte weiter; Erfolge behalten das frühere Datum', () => {
  const base = { device: 'aa', stats: emptyStats(), shapes: [] };
  const s = (day, best, streak) => toSave({ ...base, daily: { day, best, total: 24, streak } });
  const m = mergeSaves(s('2026-12-25', 12, 1), s('2026-12-24', 20, 5));
  assert.deepEqual(m.daily, { day: '2026-12-25', best: 12, total: 24, streak: 6 });
  assert.ok(sameSave(mergeSaves(m, s('2026-12-24', 20, 5)), m), 'noch einmal ändert nichts');
  assert.equal(mergeSaves(s('2026-12-25', 12, 1), s('2026-12-22', 20, 5)).daily.streak, 1);
  assert.deepEqual(mergeSaves(s('2026-12-25', 12, 3), s('2026-12-25', 15, 1)).daily, { day: '2026-12-25', best: 15, total: 24, streak: 3 });
  const u = (at) => ({ ...s('2026-12-25', 1, 1), unlocked: { ki_1: at } });
  assert.equal(mergeSaves(u('2026-12-25T10:00:00.000Z'), u('2026-12-23T10:00:00.000Z')).unlocked.ki_1, '2026-12-23T10:00:00.000Z');
});

test('Datei lesen: fremd, kaputt, neuer, von Hand verändert', () => {
  for (const x of ['', 'x', '[]', 'null', '{}', '{"app":"anderes","v":1}', '{"app":"kaesekaestchen"}']) assert.equal(parseSave(x).error, 'broken', x);
  assert.equal(parseSave('{"app":"kaesekaestchen","v":2}').error, 'newer');
  const { save } = parseSave(JSON.stringify({ app: 'kaesekaestchen', v: 1, devices: { aa: { partien: -5, siege: '<b>', kaestchen: 1e99 }, 'a b': {}, bb: { partien: 2 } }, unlocked: { ki_1: 'quatsch', ki_2: '2026-12-24T00:00:00Z', neuer_erfolg: '2026-12-24T00:00:00Z' }, best: null, online: [1, 'oABC234', 'l5'], daily: { day: 'heute' }, shapes: [null, { name: 'Leer', shape: { w: 0, h: 0 } }, { name: '', shape: templateShape('square', 12) }, shape('Gut', 4)] }));
  assert.deepEqual(save.devices, { aa: { partien: 0, siege: 0, kaestchen: 0 }, bb: { partien: 2, siege: 0, kaestchen: 0 } });
  assert.deepEqual(Object.keys(save.unlocked), ['ki_2', 'neuer_erfolg']);
  assert.deepEqual([save.online, save.daily, save.shapes.map((s) => s.name)], [['oABC234'], null, ['Gut']]);
  assert.ok(sameSave(parseSave(saveText(save)).save, save));
});

test('Datei auf demselben Gerät wieder laden verdoppelt nichts', () => {
  const d = device('aa', account());
  play(d.stats); play(d.stats);
  const file = parseSave(saveText(d.save())).save;
  play(d.stats);
  Object.assign(d, fromSave(mergeSaves(d.save(), file), d));
  assert.equal(d.stats.values.partien, 3);
  // Nach „Alle Daten löschen“ hat das Gerät eine neue Kennung
  const e = device('cc', account());
  play(e.stats);
  Object.assign(e, fromSave(mergeSaves(e.save(), file), e));
  assert.equal(e.stats.values.partien, 3);
});

test('Gleichzeitig speichern: Der Konflikt wird zusammengeführt', async () => {
  const acc = account(), a = device('aa', acc), b = device('bb', acc);
  play(a.stats); play(b.stats);
  acc.pause = () => new Promise((r) => setTimeout(r, 5)); // beide lesen denselben Stand
  assert.deepEqual(await Promise.all([a.sync.run(), b.sync.run()]), ['ok', 'ok']);
  assert.equal(parseSave(acc.file.text).save.devices.aa.partien, 1);
  assert.equal(parseSave(acc.file.text).save.devices.bb.partien, 1);
});

test('Löschen: im Konto weg, auf dem Gerät da, andere Geräte laden nicht wieder hoch; wieder einschalten geht', async () => {
  const acc = account(), a = device('aa', acc), b = device('bb', acc);
  play(a.stats);
  await a.sync.run(); await b.sync.run();
  await a.sync.stop();
  assert.equal(a.sync.on(), false);
  assert.equal(await a.sync.run(), 'off');
  assert.equal(await b.sync.run(), 'off');
  assert.equal(acc.file, null);
  assert.equal(a.stats.values.partien, 1);
  assert.equal(await b.sync.start(), 'ok');
  assert.ok(acc.file && b.sync.on());
});

test('Ohne Netz: Stand bleibt, später geht er mit; Löschen meldet den Fehler', async () => {
  const acc = account(), a = device('aa', acc);
  play(a.stats);
  acc.down = true;
  assert.equal(await a.sync.run(), 'failed');
  await assert.rejects(a.sync.stop());
  assert.equal(a.sync.on(), true);
  acc.down = false;
  assert.equal(await a.sync.run(), 'ok');
  assert.equal(parseSave(acc.file.text).save.devices.aa.partien, 1);
});

test('Anderes Konto auf demselben Gerät: nachfragen; Nein ersetzt, Ja übernimmt; leeres Gerät lädt nichts hoch', async () => {
  for (const adopt of [false, true]) {
    const one = account(), two = account();
    const a = device('aa', { load: () => (a.user.pid === 'p1' ? one : two).load(), store: (t, r) => (a.user.pid === 'p1' ? one : two).store(t, r), del() {} });
    play(a.stats);
    await a.sync.run();
    assert.equal(a.asked, 0);
    a.user = { pid: 'p2' }; a.adopt = adopt;
    assert.equal(await a.sync.run(), 'ok');
    assert.equal(a.asked, 1);
    assert.equal(a.stats.values.partien, adopt ? 1 : 0);
    assert.equal(!!two.file, adopt);
    assert.equal(parseSave(one.file.text).save.devices.aa.partien, 1);
  }
});

test('Neuere oder unlesbare Datei im Konto bleibt unberührt; Abmelden während des Ladens ändert nichts', async () => {
  const acc = account(), a = device('aa', acc);
  play(a.stats);
  acc.file = { text: '{"app":"kaesekaestchen","v":9}', rev: 7 };
  assert.equal(await a.sync.run(), 'newer');
  acc.file = { text: 'kaputt', rev: 8 };
  assert.equal(await a.sync.run(), 'broken');
  assert.equal(acc.writes, 0);
  acc.file = null;
  acc.pause = async () => { a.user = null; };
  assert.equal(await a.sync.run(), 'stopped');
  assert.equal(acc.writes, 0);
  assert.ok(isEmptySave(device('zz', acc).save()));
});

test('Alles löschen und weiterspielen: Ein anderes Gerät bringt den alten Stand nicht zurück', async () => {
  const acc = account(), a = device('aa', acc), b = device('bb', acc);
  for (let i = 0; i < 5; i++) play(a.stats);
  await a.sync.run(); await b.sync.run();
  // „Alle Daten löschen“ auf A: Server, dann Gerät samt Kennung und Zustand
  await a.sync.stop();
  Object.assign(a, { device: 'a2', stats: emptyStats(), shapes: [], daily: null, state: null });
  play(a.stats);
  assert.equal(await a.sync.run(), 'ok');
  assert.equal(await b.sync.run(), 'off');
  assert.equal(await a.sync.run(), 'ok');
  assert.equal(a.stats.values.partien, 1);
  assert.equal(b.stats.values.partien, 5, 'B behält seinen Stand');
  assert.equal(b.sync.on(), false);
  // Nur wer auf B bewusst wieder einschaltet, führt zusammen
  assert.equal(await b.sync.start(), 'ok');
  assert.equal(b.stats.values.partien, 6);
  assert.equal(await a.sync.run(), 'ok');
});

test('Dateien und Geräte aus 0.14.0 ohne Kennung: kein falscher Alarm', async () => {
  const acc = account(), a = device('aa', acc), b = device('bb', acc);
  play(a.stats); play(b.stats);
  await a.sync.run(); await b.sync.run(); await a.sync.run();
  const strip = () => { const f = JSON.parse(acc.file.text); delete f.file; acc.file = { text: JSON.stringify(f), rev: ++acc.rev }; };
  strip();
  a.state = { pid: 'p1', synced: true }; b.state = { pid: 'p1', synced: true };
  assert.equal(await a.sync.run(), 'ok');
  const id = JSON.parse(acc.file.text).file;
  assert.ok(id);
  assert.equal(await b.sync.run(), 'ok');
  assert.equal(b.state.file, id);
  strip(); // eine alte Version hat dazwischen gespeichert
  assert.equal(await b.sync.run(), 'ok');
  assert.equal(JSON.parse(acc.file.text).file, id, 'die Kennung bleibt dieselbe');
  assert.equal(await a.sync.run(), 'ok');
  assert.equal(a.stats.values.partien, 2);
});
