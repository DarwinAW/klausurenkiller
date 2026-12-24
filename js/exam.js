// Prüfung eintragen und ändern, mit Vorschau vor dem Speichern.
import * as P from './plan.js';
import { PALETTE, isDate } from './state.js';
import { S, setS, ui, esc, dec, hnum, today, dmy, und, many, exam, byDate, when, seg, step, snap, save, toast, hush, planStart, calc, render } from './core.js';

export const DIFF = { 1: 'leicht', 2: 'mittel', 3: 'schwer' }, IMP = { 1: 'weniger wichtig', 2: 'wichtig', 3: 'sehr wichtig' };
const FIELDS = ['name', 'date', 'time', 'end', 'imp', 'diff', 'budget', 'doneBy', 'art', 'format', 'aids', 'notes'];
export function openForm(id) {
  const e = id && exam(id), f = e ? Object.fromEntries(FIELDS.map(k => [k, e[k]])) : { name: '', date: '', time: '', end: '', imp: 2, diff: 2, budget: '', doneBy: '', art: 'klausur', format: '', aids: '', notes: '' };
  ui.sheet = { kind: 'form', arg: id || '', f, step: 1, opt: '', back: e ? 'exam' : '' };
}
const hours = f => f.budget === '' ? P.suggested(S, f.diff) : +f.budget;
const hasTopics = id => id && P.examTopics(S, exam(id)).length > 0;

export function formTitle(sh) { return sh.step === 2 ? 'Passt das?' : sh.arg ? 'Prüfung bearbeiten' : 'Neue Prüfung'; }
export const formMain = sh => sh.step === 2 ? (sh.arg ? 'Speichern' : 'Eintragen') : 'Weiter';
export function formBody(sh) {
  if (sh.step === 2) return preview(sh);
  const f = sh.f, inp = (l, k, type, ph = '', attrs = '') => `<label class="f"><span>${l}</span><input type="${type}" id="x_${k}" data-xf="${k}" value="${esc(f[k])}" ${ph ? `placeholder="${esc(ph)}"` : ''} ${attrs}></label>`;
  return `${inp('Fach', 'name', 'text', 'z. B. Statistik', 'autocomplete="off" maxlength="80" enterkeyhint="done"')}
  ${seg('xart', [['klausur', 'Prüfung'], ['vortrag', 'Präsentation']], f.art, 'Art')}
  ${inp('Tag', 'date', 'date')}
  <div class="grid2">${inp('Beginn', 'time', 'time')}${inp('Ende', 'end', 'time')}</div>
  <p class="small mute tight">Die Uhrzeit kannst du später nachtragen.</p>
  <h2 class="H">Wie schwierig?</h2>${seg('xdiff', Object.entries(DIFF), f.diff, 'Schwierigkeit')}
  ${hasTopics(sh.arg) ? `<p class="small mute">Die Stunden kommen aus deinen Themen: ${hnum(P.examStats(S, exam(sh.arg)).soll)} h.</p>`
    : `<div class="note row gap"><span>Lernstunden<br><span class="small mute">${f.budget === '' ? 'Vorschlag für „' + DIFF[f.diff] + '“' : 'selbst gewählt'}</span></span>${step('xh', '', dec(hours(f)) + ' h', 'Lernstunden')}</div>${f.budget === '' ? '' : '<button class="link up" data-a="xauto">Wieder den Vorschlag nehmen</button>'}`}
  <h2 class="H">Wie wichtig?</h2>${seg('ximp', [[1, 'weniger'], [2, 'wichtig'], [3, 'sehr']], f.imp, 'Wichtigkeit')}
  <p class="small mute">Wenn die Zeit knapp wird, bekommen wichtigere Fächer sie zuerst.</p>
  <details class="box" data-dk="xmore" ${ui.open.has('xmore') ? 'open' : ''}><summary>Mehr Angaben</summary><div class="c">${inp('Fertig gelernt bis', 'doneBy', 'date')}<p class="small mute tight">Leer lassen heißt: zwei Tage vorher.</p>${inp('Ablauf', 'format', 'text', 'z. B. 90 Minuten, 3 Fälle')}${inp('Erlaubte Hilfsmittel', 'aids', 'text', 'z. B. Taschenrechner')}
  <label class="f"><span>Notizen</span><textarea id="x_notes" data-xf="notes">${esc(f.notes)}</textarea></label></div></details>
  <p class="red" role="alert" id="xerr"></p><button class="btn hl gap" data-a="xmain">Weiter</button>
  ${sh.arg ? '<button class="link red" data-a="xdel">Prüfung löschen</button>' : ''}`;
}
function check(f, id) {
  if (!f.name.trim()) return ['name', 'Wie heißt das Fach?'];
  if (!isDate(f.date)) return ['date', 'An welchem Tag ist die Prüfung?'];
  if (f.date < today() && !(id && exam(id).date === f.date)) return ['date', 'Dieser Tag ist schon vorbei.'];
  if (f.time && f.end && f.end <= f.time) return ['end', 'Das Ende muss nach dem Beginn liegen.'];
  if (f.end && !f.time) return ['time', 'Trag auch den Beginn ein.'];
  if (f.doneBy && f.doneBy >= f.date) return ['doneBy', '„Fertig gelernt bis“ muss vor der Prüfung liegen.'];
  return null;
}
// Stand mit der geänderten Prüfung, fertig gerechnet. opt: 'more:0.5' = so viel mehr pro Tag, 'less:9' = nur so viele Stunden für dieses Fach
function apply(sh, opt) {
  const s = structuredClone(S), f = sh.f; let e = s.exams.find(x => x.id === sh.arg);
  if (!e) {
    const id = sh.newId = sh.newId || P.uid('e'), used = Array.from({ length: PALETTE }, (_, i) => s.exams.filter(x => x.color === i && x.date >= today()).length * 100 + s.exams.filter(x => x.color === i).length);
    e = { id, subj: id, color: used.indexOf(Math.min(...used)), alt: 0, scope: null, full: '' }; s.exams.push(e);
  }
  Object.assign(e, f, { name: f.name.trim(), doneBy: f.doneBy === P.addD(f.date, -2) ? '' : f.doneBy });
  const [how, n] = (opt || '').split(':');
  if (how === 'more') for (const k in s.settings.cap) if (s.settings.cap[k] > 0) s.settings.cap[k] = Math.min(14, s.settings.cap[k] + +n);
  if (how === 'less') e.budget = +n;
  if (P.signature(s) !== (s.plan || {}).sig) calc(s);
  return { s, e };
}
const future = s => s.exams.filter(e => e.date >= today()).sort(byDate);
const missing = (s, id) => (s.plan ? s.plan.over : []).filter(o => (!id || o.ex === id) && s.exams.some(e => e.id === o.ex && e.date > today())).reduce((a, o) => a + o.min, 0);
// Prüfungen, die dicht um diese herum liegen
function near(s, e) { const xs = future(s), i = xs.indexOf(e); let a = i, b = i; if (i < 0) return [e]; while (a > 0 && P.diffD(xs[a - 1].date, xs[a].date) <= 2) a--; while (b < xs.length - 1 && P.diffD(xs[b].date, xs[b + 1].date) <= 2) b++; return xs.slice(a, b + 1); }
const load = (s, e) => { const from = planStart(), to = P.doneBy(e); let min = 0, days = 0; for (let d = from; d <= to; d = P.addD(d, 1)) { const m = s.plan ? s.plan.blocks.filter(b => b.d === d && !b.dropped).reduce((a, b) => a + b.min, 0) : 0; if (m) { min += m; days++; } } return days ? min / days : 0; };
// Kleinste Änderung, mit der sich alles ausgeht
function options(sh, e, s) {
  const out = [];
  let lo = 1, hi = 8; if (!missing(apply(sh, 'more:4').s)) { while (lo < hi) { const m = (lo + hi) >> 1; if (missing(apply(sh, 'more:' + m / 2).s)) lo = m + 1; else hi = m; } out.push(['more:' + hi / 2, `Jeden Lerntag ${hi === 1 ? 'eine halbe Stunde' : dec(hi / 2) + ' h'} länger lernen`]); }
  if (!hasTopics(sh.arg) && missing(s, e.id)) {
    const full = Math.floor(hours(sh.f)); lo = 0; hi = full; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (missing(apply(sh, 'less:' + m).s, e.id)) hi = m - 1; else lo = m; }
    if (lo > 0 && lo < full) out.push(['less:' + lo, `Für ${e.name} nur ${lo} h einplanen`]);
  }
  return out;
}
function preview(sh) {
  const base = apply(sh, ''), cur = sh.opt ? apply(sh, sh.opt) : base, { s, e } = cur, miss = missing(s), was = missing(S), g = near(s, e), same = g.filter(x => x !== e && x.date === e.date), li = [];
  if (!sh.options) sh.options = missing(base.s) ? options(sh, base.e, base.s) : [];
  const mins = x => P.tm(x), hit = same.find(x => x.time && e.time && mins(x.time) < (e.end ? mins(e.end) : mins(e.time) + 120) && mins(e.time) < (x.end ? mins(x.end) : mins(x.time) + 120));
  if (hit) li.push(['red', `Überschneidung: ${hit.name} ist am selben Tag, ${when(hit)}.`]);
  else if (same.length) li.push(['', `Am selben Tag: ${und(same.map(x => x.name + (x.time ? ' (' + when(x) + ')' : '')))}.`]);
  if (g.length > 1 && g[0].date !== g[g.length - 1].date) li.push(['', `${many(g.length, 'Prüfung', 'Prüfungen')} in ${P.diffD(g[0].date, g[g.length - 1].date) + 1} Tagen: ${und(g.map(x => x.name + ' (' + dmy(x.date) + ')'))}.`]);
  const mine = s.plan.blocks.filter(b => b.ex === e.id && !b.dropped && b.d >= today()), first = mine.map(b => b.d).sort()[0], learn = mine.filter(b => b.kind !== 'final' && b.kind !== 'sr');
  if (e.date > today()) li.push(['', first ? `${hnum(learn.reduce((a, b) => a + b.min, 0))} h Lernzeit, los geht es ${first === today() ? 'heute' : first === P.addD(today(), 1) ? 'morgen' : 'am ' + P.fmtD(first).replace(/\.$/, '')}.` : 'Dafür ist kein Lernblock mehr möglich.']);
  const a = load(S, e), b = load(s, e); if (b) li.push(['', `Bis dahin lernst du an Lerntagen rund ${hnum(b)} h${a && Math.abs(a - b) >= 15 ? ', bisher waren es ' + hnum(a) + ' h' : ''}.`]);
  const over = miss ? s.plan.over.map(o => [s.exams.find(x => x.id === o.ex), o.min]).filter(([x]) => x && x.date > today()) : [];
  return `<p><b>${esc(e.name)}</b>, ${P.fmtD(e.date)}${e.time ? ', ' + when(e) : ''}</p>
  <div class="note ${miss ? 'warn' : 'good'}"><b class="${miss ? 'red' : ''}">${miss ? `Es fehlen ${hnum(miss)} h.` : 'Ja, alles geht sich aus.'}</b>${over.map(([x, m]) => `<div>${esc(x.name)}: ${hnum(m)} h zu wenig</div>`).join('')}${miss && was ? `<div class="small mute">Bisher haben ${hnum(was)} h gefehlt.</div>` : ''}</div>
  <ul class="facts">${li.map(([c, t]) => `<li class="${c}">${esc(t)}</li>`).join('')}</ul>
  ${sh.options.length ? `<h2 class="H">So ginge es sich aus</h2>${sh.options.map(([k, t]) => `<button class="opt" data-a="xopt" data-k="${k}" aria-pressed="${sh.opt === k}"><i></i><span>${esc(t)}</span></button>`).join('')}<p class="small mute">Oder lass es so. Der Plan beginnt schon so früh wie möglich, und Wichtigeres geht vor.</p>` : missing(base.s) ? '<p class="small mute">Der Plan beginnt schon so früh wie möglich. Du kannst Themen kürzen oder freie Tage auflösen.</p>' : ''}
  <button class="btn hl gap" data-a="xmain">${formMain(sh)}</button><button class="link" data-a="xback">‹ Zurück zu den Angaben</button>`;
}

function store(sh) {
  const { s, e } = apply(sh, sh.opt), isNew = !sh.arg; snap(); setS(s); ui.sheet = isNew ? null : { kind: 'exam', arg: e.id }; save();
  toast(isNew ? `${e.name} ist eingetragen.` : 'Gespeichert.', true);
}
export const acts = {
  exnew: () => { hush(); openForm(); render(); },
  exedit: () => { hush(); openForm(ui.sheet.arg); render(); },
  xart: k => { ui.sheet.f.art = k; render(); },
  xdiff: k => { ui.sheet.f.diff = +k; render(); },
  ximp: k => { ui.sheet.f.imp = +k; render(); },
  xh: (k, v) => { const f = ui.sheet.f; f.budget = Math.max(1, Math.min(300, hours(f) + v)); render(); },
  xauto: () => { ui.sheet.f.budget = ''; render(); },
  xopt: k => { const sh = ui.sheet; sh.opt = sh.opt === k ? '' : k; render(); },
  xback: () => { ui.sheet.step = 1; render(); },
  xmain: () => {
    const sh = ui.sheet; if (sh.step === 2) return store(sh);
    const err = check(sh.f, sh.arg);
    if (err) { if (err[0] === 'doneBy') ui.open.add('xmore'); render(); const el = document.getElementById('xerr'); el.textContent = err[1]; const i = document.getElementById('x_' + err[0]); if (i) { i.scrollIntoView({ block: 'center' }); i.focus({ preventScroll: true }); } toast(err[1]); return; }
    sh.opt = ''; sh.options = null;
    const old = sh.arg && exam(sh.arg), plan = !old || ['date', 'time', 'end', 'imp', 'diff', 'budget', 'doneBy'].some(k => String(old[k]) !== String(sh.f[k]));
    if (!plan || sh.f.date < today()) return store(sh);
    hush(); sh.step = 2; render();
  },
  xdel: () => {
    const id = ui.sheet.arg, e = exam(id), subj = e.subj; snap();
    S.exams = S.exams.filter(x => x.id !== id); if (!S.exams.some(x => x.subj === subj)) S.topics = S.topics.filter(t => t.subj !== subj);
    S.sr = S.sr.filter(x => x.ex !== id); S.log = S.log.filter(x => x.ex !== id); S.groups.forEach(g => { if (g.exam === id) { g.date = g.date || e.date; g.exam = null; } });
    calc(); ui.sheet = null; save(); toast(`${e.name} ist gelöscht.`, true);
  },
};
