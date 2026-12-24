// Der ganze Stand der App (S), seine Datensätze für Speicher und Abgleich, dazu Sicherung und Übernahme aus V2.
import { signature, generate, examWork } from './plan.js';

export const PALETTE = 9;                 // Farben --c0 bis --c8 in css/app.css
export const DEFAULTS = { cap: { 0: 4, 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 6 }, dayStart: '09:00', dayEnd: '22:00', hours: { 1: 8, 2: 12, 3: 18 }, examDayH: 2, eveFactor: .6, breakMin: 10 };
export const empty = () => ({ settings: structuredClone(DEFAULTS), exams: [], topics: [], dayEx: [], blockers: [], groups: [], sr: [], log: [], plan: null });

/* ---------- Prüfen und Säubern: Was von außen kommt, wird Feld für Feld übernommen ---------- */
const str = (x, n = 140) => typeof x === 'string' ? x.slice(0, n) : '';
const num = (x, lo, hi, def) => x !== '' && x != null && isFinite(+x) ? Math.min(hi, Math.max(lo, +x)) : def;
const arr = x => Array.isArray(x) ? x : [];
const id = x => typeof x === 'string' && /^[\w.-]{1,80}$/.test(x) ? x : '';
const one = (x, list, def) => list.includes(x) ? x : def;
export const isDate = x => typeof x === 'string' && /^20\d\d-\d\d-\d\d$/.test(x) && !isNaN(Date.parse(x + 'T00:00:00Z')) && new Date(x + 'T00:00:00Z').toISOString().slice(0, 10) === x;
const date = x => isDate(x) ? x : '';
const time = x => /^([01]\d|2[0-3]):[0-5]\d$/.test(x) ? x : '';
const all = (list, f) => { const seen = new Set(); return arr(list).map(x => x && typeof x === 'object' ? f(x) : null).filter(x => x && !seen.has(x.id) && seen.add(x.id)); };
const KINDS = ['learn', 'rev', 'alt', 'final', 'sr'];
const block = b => id(b.id) && date(b.d) && id(b.ex) && KINDS.includes(b.kind) ? { id: b.id, d: b.d, ex: b.ex, subj: str(b.subj, 80), item: str(b.item, 90), kind: b.kind, min: num(b.min, 1, 900, 60), label: str(b.label, 160), topic: id(b.topic) || null, start: num(b.start, 0, 1440, null), done: !!b.done, dropped: b.dropped ? str(b.dropped, 10) || 'neu' : false, pin: !!b.pin, ...(b.timerMin > 0 ? { timerMin: +b.timerMin } : {}), ...(b.doneAt ? { doneAt: date(b.doneAt) } : {}), ...(b.logId ? { logId: id(b.logId) } : {}) } : null;
const FIX = {
  exams: e => id(e.id) && date(e.date) && str(e.name).trim() ? { id: e.id, name: str(e.name).trim(), full: str(e.full, 200), subj: str(e.subj, 80) || e.id, color: num(e.color, 0, PALETTE - 1, 0) | 0, date: e.date, time: time(e.time), end: time(e.end), imp: one(+e.imp, [1, 2, 3], 2), diff: one(+e.diff, [1, 2, 3], 2), budget: num(e.budget, 0, 400, ''), doneBy: date(e.doneBy), art: one(e.art, ['klausur', 'vortrag'], 'klausur'), format: str(e.format, 300), aids: str(e.aids, 300), notes: str(e.notes, 4000), alt: num(e.alt, 0, 999, 0), scope: str(e.scope, 10) || null } : null,
  topics: t => id(t.id) && str(t.title).trim() ? { id: t.id, subj: str(t.subj, 80), title: str(t.title), h: num(t.h, .5, 99, 2), st: num(t.st, 0, 4, 0) | 0, ord: num(t.ord, 0, 1e9, 0), scope: str(t.scope, 10) || null, doneAt: date(t.doneAt) || null } : null,
  days: x => id(x.id) && date(x.d) ? { id: x.id, d: x.d, h: num(x.h, 0, 14, 0), until: time(x.until), revOnly: !!x.revOnly, note: str(x.note) } : null,
  blockers: b => id(b.id) && date(b.d) && time(b.from) && time(b.to) ? { id: b.id, d: b.d, from: b.from, to: b.to, note: str(b.note) } : null,
  groups: g => id(g.id) ? { id: g.id, title: str(g.title).trim() || 'Gruppenarbeit', date: date(g.date), exam: id(g.exam) || null, closed: !!g.closed, at: str(g.at, 30),
    ms: all(g.ms, m => id(m.id) && date(m.d) ? { id: m.id, d: m.d, title: str(m.title), done: !!m.done, pause: !!m.pause } : null),
    members: all(g.members, p => id(p.id) ? { id: p.id, name: str(p.name, 60) } : null),
    tasks: all(g.tasks, k => id(k.id) ? { id: k.id, title: str(k.title), who: id(k.who), st: num(k.st, 0, 2, 0) | 0 } : null),
    meets: all(g.meets, m => id(m.id) && date(m.d) ? { id: m.id, d: m.d, time: time(m.time), note: str(m.note) } : null) } : null,
  sr: s => id(s.id) && id(s.topic) && id(s.ex) && date(s.due) ? { id: s.id, topic: s.topic, ex: s.ex, due: s.due, n: num(s.n, 0, 99, 1), min: num(s.min, 5, 120, 20) } : null,
  log: l => id(l.id) && date(l.d) && id(l.ex) ? { id: l.id, d: l.d, ex: l.ex, min: num(l.min, 0, 1440, 0), src: str(l.src, 10) } : null,
  done: b => { const x = block(b); return x && { ...x, done: true }; },
  plan: p => ({ id: 'plan', from: date(p.from), at: str(p.at, 30), sig: str(p.sig, 40), unSR: num(p.unSR, 0, 999, 0), over: arr(p.over).filter(o => o && id(o.ex) && date(o.deadline)).map(o => ({ ex: o.ex, min: num(o.min, 0, 1e5, 0), deadline: o.deadline })), blocks: all(p.blocks, block) }),
  prefs: s => ({ id: 'prefs', cap: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(i => [i, num((s.cap || {})[i], 0, 14, DEFAULTS.cap[i])])), dayStart: time(s.dayStart) || DEFAULTS.dayStart, dayEnd: time(s.dayEnd) || DEFAULTS.dayEnd,
    hours: Object.fromEntries([1, 2, 3].map(i => [i, num((s.hours || {})[i], 1, 200, DEFAULTS.hours[i])])), examDayH: num(s.examDayH, 0, 14, 2), eveFactor: num(s.eveFactor, 0, 1, .6), breakMin: num(s.breakMin, 0, 60, 10) }),
};
export const KINDSOF = Object.keys(FIX);
export const fix = (kind, x) => { try { return FIX[kind] && x && typeof x === 'object' ? FIX[kind](x) : null; } catch (e) { return null; } };
const LISTS = { exams: 'exams', topics: 'topics', days: 'dayEx', blockers: 'blockers', groups: 'groups', sr: 'sr', log: 'log' };

/* ---------- Stand <-> Datensätze ---------- */
// Jeder Eintrag ist ein eigener Datensatz. Erledigte Lernblöcke liegen einzeln, damit sie nie verloren gehen, wenn ein anderes Gerät den Plan neu rechnet.
export function toRecords(S) {
  const out = new Map(), put = (kind, x) => { const r = fix(kind, x); if (r) out.set(kind + ':' + r.id, r); };
  for (const k in LISTS) S[LISTS[k]].forEach(x => put(k, x));
  put('prefs', S.settings);
  if (S.plan) { S.plan.blocks.filter(b => b.done).forEach(b => put('done', b)); put('plan', { ...S.plan, blocks: S.plan.blocks.filter(b => !b.done) }); }
  return out;
}
export function fromRecords(recs) {
  const S = empty(), by = Object.fromEntries(KINDSOF.map(k => [k, []]));
  for (const [key, r] of recs) { const kind = key.slice(0, key.indexOf(':')); if (r.deletedAt || !by[kind]) continue; const x = fix(kind, r); if (x) by[kind].push(x); }
  for (const k in by) by[k].sort((a, b) => a.id < b.id ? -1 : 1);
  for (const k in LISTS) S[LISTS[k]] = by[k];
  S.topics.sort((a, b) => a.ord - b.ord); S.groups.sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
  if (by.prefs[0]) { const { id: _, ...s } = by.prefs[0]; S.settings = s; }
  const p = by.plan[0];
  if (p || by.done.length) { const { id: _, ...q } = p || FIX.plan({}), ids = new Set(by.done.map(b => b.id)); S.plan = { ...q, blocks: q.blocks.filter(b => !ids.has(b.id)).concat(by.done) }; }
  return S;
}
export const isDefaultPrefs = r => flat(r) === flat(FIX.prefs(DEFAULTS));
// Inhalt in fester Reihenfolge, zum Vergleichen
export const flat = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [c]) => a < c ? -1 : 1)) : v);

// Passt der Plan noch zu den Angaben? Nach einem Abgleich können Prüfungen von einem und der Plan vom anderen Gerät stammen.
export function stale(S) {
  if (!S.exams.length) return false;
  if (!S.plan || S.plan.sig !== signature(S)) return true;
  return S.exams.some(e => {
    const w = examWork(S, e); let open = 0, sum = 0;
    for (const b of S.plan.blocks) if (b.ex === e.id && !b.dropped && ['learn', 'rev', 'alt'].includes(b.kind)) { sum += b.min; if (!b.done && !b.pin && b.d >= S.plan.from) open += b.min; }
    return open > 0 && sum > w.learn + w.rev + w.alt + 45;
  });
}

/* ---------- Sicherung ---------- */
export const makeBackup = S => JSON.stringify({ app: 'klausurenkiller', format: 3, at: new Date().toISOString(), state: S }, null, 1);
const bad = () => { throw Object.assign(new Error('format'), { code: 'format' }); };
// Liest eine Sicherung aus V3 oder aus V2 und liefert { S, at, old } oder wirft einen Fehler
export function parseBackup(text) {
  let o; try { o = JSON.parse(String(text).replace(/^\uFEFF/, '').trim()); } catch (e) { bad(); }
  if (!o || o.app !== 'klausurenkiller' || !o.state || typeof o.state !== 'object' || !Array.isArray(o.state.exams) || (o.format || 0) > 3) bad();
  const old = !o.format, S = old ? fromV2(o.state) : clean(o.state);
  if (S.exams.length !== o.state.exams.length) bad();        // lieber gar nicht als unbemerkt unvollständig
  return { S, at: typeof o.at === 'string' && !isNaN(Date.parse(o.at)) ? o.at : null, old };
}
export const clean = st => { const S = { ...empty() }; for (const k in LISTS) S[LISTS[k]] = all(st[LISTS[k]], x => fix(k, x)); const { id: _, ...s } = FIX.prefs(st.settings || {}); S.settings = s; if (st.plan) { const { id: __, ...p } = FIX.plan(st.plan); S.plan = p; } return S; };

function fromV2(o) {
  const st = o.settings || {}, hpp = num(st.hPerPoint, 1, 30, 6), subj = [...new Set(o.exams.map(e => e.subj))];
  const short = n => { const s = str(n).split(/[:(]/)[0].trim(); return s.length > 3 ? s : str(n).trim(); }, last = {};
  for (const e of o.exams) if (!last[short(e.name)] || e.date > last[short(e.name)]) last[short(e.name)] = e.date;
  const end = e => { const m = /\d{1,2}:\d\d\s*(?:bis|-|–)\s*(\d{1,2}):(\d\d)/.exec(e.format || ''); return m ? m[1].padStart(2, '0') + ':' + m[2] : ''; };
  const pres = e => /präsentation|vortrag|referat/i.test(e.kind || '');
  const exams = o.exams.map(e => { const n = short(e.name), v = +e.prio === 3 ? 3 : 2; return { ...e, name: e.date === last[n] || !e.kind ? n : `${n} (${e.kind})`, full: n === e.name ? '' : e.name, color: Math.max(0, subj.indexOf(e.subj)) % PALETTE, imp: v, diff: v, end: end(e), art: pres(e) ? 'vortrag' : 'klausur', format: [e.kind, e.format].filter(Boolean).join(', ') }; });
  const S = clean({ ...o, settings: { ...st, hours: { 1: Math.round(hpp * 4 / 3), 2: hpp * 2, 3: hpp * 3 } }, exams, topics: arr(o.topics).map((t, i) => ({ ...t, ord: i + 1 })), groups: [] });
  const P = o.project || {}, linked = exams.filter(pres).sort((a, b) => a.date < b.date ? 1 : -1)[0];
  if (arr(P.ms).length || arr(P.tasks).length || arr(P.meets).length) S.groups = [fix('groups', { ...P, id: 'gruppe-v2', title: linked ? linked.name : 'Gruppenarbeit', exam: linked && linked.id, date: linked && linked.date, at: '2026' })];
  if (S.plan) S.plan.sig = signature(S);                      // Plan unverändert übernehmen
  return S;
}
// „Behalten und ergänzen“: nur hinzufügen, was hier fehlt
export function merge(S, X, from) {
  const n = structuredClone(S); let added = 0;
  for (const k in LISTS) { const l = LISTS[k], have = new Set(n[l].map(x => k === 'days' ? x.d : x.id)); for (const x of X[l]) if (!have.has(k === 'days' ? x.d : x.id)) { n[l].push(x); if (k === 'exams' || k === 'topics' || k === 'groups') added++; } }
  const had = new Set((S.plan ? S.plan.blocks : []).map(b => b.id)), more = (X.plan ? X.plan.blocks : []).filter(b => b.done && !had.has(b.id));
  if (!n.plan) n.plan = { ...FIX.plan({}), blocks: [] }; n.plan.blocks.push(...more);
  generate(n, from); return { S: n, added };
}
