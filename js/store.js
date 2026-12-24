// Einziger Zugang zum Speicher am Gerät. Baustein aus dem Trainingsbuch, hier mit einer gemeinsamen Ablage für alle Datensätze.
import { toRecords, fromRecords, fix, flat, isDefaultPrefs } from './state.js';
const DB_NAME = 'klausurenkiller', DB_VERSION = 1, STAMP_KEY = DB_NAME + '-stand', WAIT_MS = 8000;

let recs = new Map();                     // 'art:id' -> Datensatz, auch gelöschte (deletedAt)
export const meta = {};                   // nur für dieses Gerät: Aussehen, letzte Sicherung, Timer, Anmeldung
let db = null, opening = null;
const fail = (code, e) => Object.assign(new Error((e && e.message) || code), { code });

function open() {
  if (db) return Promise.resolve(db);
  if (opening) return opening;
  opening = new Promise((res, rej) => {
    if (!('indexedDB' in self)) return rej(fail('NoIndexedDB'));
    const timer = setTimeout(() => rej(fail('Timeout')), WAIT_MS), r = indexedDB.open(DB_NAME, DB_VERSION);
    r.onupgradeneeded = () => { r.result.createObjectStore('recs', { keyPath: 'key' }); r.result.createObjectStore('meta', { keyPath: 'key' }); };
    r.onerror = () => { clearTimeout(timer); rej(fail((r.error && r.error.name) || 'Open', r.error)); };
    r.onsuccess = () => {
      clearTimeout(timer); db = r.result;
      db.onclose = () => { db = null; };                       // vom System geschlossen: beim nächsten Zugriff neu öffnen
      db.onversionchange = () => { db.close(); db = null; };
      res(db);
    };
  });
  const done = () => { opening = null; }; opening.then(done, done);
  return opening;
}
// Führt fn in einem Vorgang aus und meldet erst Erfolg, wenn er wirklich abgeschlossen ist.
async function run(mode, fn, again) {
  const d = await open();
  try {
    return await new Promise((res, rej) => {
      let out, tx;
      try { tx = d.transaction(['recs', 'meta'], mode, { durability: 'strict' }); } catch (e) { return rej(fail(e.name, e)); }
      const timer = setTimeout(() => { try { tx.abort(); } catch (e) { /* schon beendet */ } rej(fail('Timeout')); }, WAIT_MS);
      tx.oncomplete = () => { clearTimeout(timer); res(out); };
      tx.onabort = () => { clearTimeout(timer); rej(fail((tx.error && tx.error.name) || 'Abort', tx.error)); };
      try { out = fn(tx.objectStore('recs'), tx.objectStore('meta')); } catch (e) { try { tx.abort(); } catch (x) { /* schon beendet */ } clearTimeout(timer); rej(fail(e.name, e)); }
    });
  } catch (e) {
    // Verbindung verloren (kommt am iPhone nach langem Hintergrund vor): einmal neu öffnen und wiederholen.
    if (again || !['InvalidStateError', 'UnknownError', 'Timeout'].includes(e.code)) throw e;
    try { d.close(); } catch (x) { /* schon zu */ }
    db = null; return run(mode, fn, true);
  }
}

// Marke für andere offene Fenster: Hat sich der Bestand geändert, laden sie ihn beim Zurückkehren neu.
let stamp = null, onWrite = () => {}, onState = () => {};
export const hooks = h => { onWrite = h.written || onWrite; onState = h.state || onState; };
const readStamp = () => { try { return localStorage.getItem(STAMP_KEY); } catch (e) { return stamp; } };
function mark() { stamp = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); try { localStorage.setItem(STAMP_KEY, stamp); } catch (e) { /* egal */ } }
export const changedOutside = () => readStamp() !== stamp;
export const isOwnKey = k => k === STAMP_KEY;

export async function load() {
  const s0 = readStamp(), got = await run('readonly', (r, m) => { const o = {}; r.getAll().onsuccess = e => { o.recs = e.target.result; }; m.getAll().onsuccess = e => { o.meta = e.target.result; }; return o; });
  const mine = [...unsaved].map(k => [k, recs.get(k)]);         // noch nicht Geschriebenes geht vor
  recs = new Map(got.recs.map(x => [x.key, x.rec])); mine.forEach(([k, r]) => recs.set(k, r));
  for (const k in meta) delete meta[k]; got.meta.forEach(x => { meta[x.key] = x.value; });
  stamp = s0; return fromRecords(recs);
}
export const current = () => fromRecords(recs);

/* ---------- Schreiben ---------- */
// Für den Abgleich: Eine Änderung ist immer jünger als der Stand davor, auch wenn die Uhr eines Geräts falsch geht.
const later = (now, old) => old && old.updatedAt >= now ? new Date(Date.parse(old.updatedAt) + 1).toISOString() : now;
const bare = r => { const { updatedAt, deletedAt, ...x } = r; return x; };
// Merkt im selben Vorgang vor, was noch hochgeladen werden muss (nur wenn ein Gerät angemeldet ist)
function queue(m, keys) {
  m.get('sync').onsuccess = e => { if (!e.target.result) return; m.get('dirty').onsuccess = x => { const d = (x.target.result || {}).value || {}; for (const k of keys) if (recs.has(k)) d[k] = recs.get(k).updatedAt; m.put({ key: 'dirty', value: d }); }; };
}
const unsaved = new Set(); let chain = Promise.resolve(), retry = 0;
export const state = { saving: false, err: '' };
const tell = o => { Object.assign(state, o); onState(); };
// Schreibt alles Offene in einem Vorgang. Bei einem Fehler bleibt es vorgemerkt und wird erneut versucht.
export function flush() {
  clearTimeout(retry);
  return chain = chain.then(async () => {
    const keys = [...unsaved]; if (!keys.length) return;
    const snap = keys.map(key => ({ key, rec: recs.get(key) })); keys.forEach(k => unsaved.delete(k)); tell({ saving: true });
    try { await run('readwrite', (r, m) => { snap.forEach(x => r.put(x)); queue(m, keys); }); mark(); tell({ saving: unsaved.size > 0, err: '' }); onWrite(); }
    catch (e) { keys.forEach(k => unsaved.add(k)); tell({ saving: false, err: e.code || e.name || 'Fehler' }); retry = setTimeout(flush, 15000); }
  });
}
// Vergleicht den Stand mit den Datensätzen und schreibt nur, was sich geändert hat.
export function save(S) {
  const now = new Date().toISOString(), next = toRecords(S); let n = 0;
  const set = (k, r) => { recs.set(k, { ...r, updatedAt: later(now, recs.get(k)) }); unsaved.add(k); n++; };
  for (const [k, r] of next) {
    const old = recs.get(k); if (!old && k === 'prefs:prefs' && isDefaultPrefs(r)) continue;
    if (!old || old.deletedAt || flat(bare(old)) !== flat(r)) set(k, r);
  }
  for (const [k, r] of recs) if (!r.deletedAt && !next.has(k)) set(k, { id: r.id, deletedAt: now });
  return n ? flush() : Promise.resolve();
}
// Werte nur für dieses Gerät, undefined löscht
export async function setMeta(o) {
  for (const k in o) if (o[k] === undefined) delete meta[k]; else meta[k] = o[k];
  await run('readwrite', (r, m) => { for (const key in o) o[key] === undefined ? m.delete(key) : m.put({ key, value: o[key] }); });
}

/* ---------- Abgleich mit dem Konto ---------- */
// > 0: der andere Stand gilt, < 0: der eigene, 0: gleich. Bei gleicher Zeit entscheidet der Inhalt, damit alle Geräte dasselbe wählen.
export function newer(mine, other) {
  if (mine.updatedAt !== other.updatedAt) return other.updatedAt > mine.updatedAt ? 1 : -1;
  const a = flat(mine), b = flat(other); return a === b ? 0 : b > a ? 1 : -1;
}
export const readRemote = rows => rows.map(r => {
  const i = r.key.indexOf(':'), kind = r.key.slice(0, i); let x = null;
  try { x = JSON.parse(r.text); } catch (e) { /* unlesbar, wird übergangen */ }
  if (!x || x.id !== r.key.slice(i + 1) || isNaN(Date.parse(x.updatedAt))) return null;
  if (x.deletedAt) return { key: r.key, rec: { id: x.id, deletedAt: String(x.deletedAt), updatedAt: x.updatedAt } };
  const f = fix(kind, x); return f && f.id === x.id ? { key: r.key, rec: { ...f, updatedAt: x.updatedAt } } : null;
}).filter(Boolean);
// Übernimmt Datensätze aus dem Konto: der jüngere Stand gilt. Ist der eigene jünger, wird er noch einmal hochgeladen.
// all: erstes Verbinden, dann kommt auch alles dazu, was das Konto noch nicht kennt.
export async function applyRemote(list, set, all) {
  await flush(); if (unsaved.size) throw fail(state.err || 'Speicher');
  const take = [], mine = [], there = new Set(), own = [...recs].some(([k, r]) => k.startsWith('exams:') && !r.deletedAt);
  for (const { key, rec } of list) {
    there.add(key); const old = recs.get(key), w = !old || all && key === 'prefs:prefs' && !own ? 1 : newer(old, rec);
    if (w > 0) { recs.set(key, rec); take.push({ key, rec }); } else if (w < 0) mine.push(key);
  }
  if (all) for (const k of recs.keys()) if (!there.has(k)) mine.push(k);
  Object.assign(meta, set);
  await run('readwrite', (r, m) => { for (const key in set) m.put({ key, value: set[key] }); take.forEach(x => r.put(x)); if (mine.length) queue(m, mine); });
  if (take.length) mark();
  return take.length;
}
// Alles, was noch hochgeladen werden muss
export async function waiting() {
  const o = await run('readonly', (r, m) => { const x = { list: [] }; m.get('dirty').onsuccess = e => { for (const key in (e.target.result || {}).value || {}) r.get(key).onsuccess = g => { if (g.target.result) x.list.push(g.target.result); }; }; return x; });
  return o.list;
}
// Hochgeladen: streichen, außer es gibt schon eine noch jüngere Änderung
export const sent = list => run('readwrite', (r, m) => { m.get('dirty').onsuccess = e => { const d = (e.target.result || {}).value || {}; for (const x of list) if (d[x.key] <= x.rec.updatedAt) delete d[x.key]; m.put({ key: 'dirty', value: d }); }; });

// ask: beim ersten eigenen Eintrag um dauerhaften Speicher bitten
export async function persist() { try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persisted() || await navigator.storage.persist() : null; } catch (e) { return null; } }
