// Gemeinsames für alle Ansichten: der Stand (S), Hilfen, Speichern, Rückgängig und Meldungen.
import * as P from './plan.js';
import * as store from './store.js';
import { empty } from './state.js';

export let S = empty();
export const setS = x => { S = x; };
export const ui = { ready: false, tab: 'heute', sheet: null, week: 0, showPast: false, open: new Set(), banner: {}, wait: false };
export const $ = s => document.querySelector(s);
export const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const dec = n => String(n).replace('.', ',');
export const hnum = m => dec(Math.round(m / 6) / 10);
export const today = () => P.vienna().d, nowMin = () => P.vienna().min;
export const dmy = iso => { const p = iso.split('-'); return (+p[2]) + '.' + (+p[1]) + '.'; };
export const long = iso => { const p = iso.split('-'); return P.WDL[P.dow(iso)] + ', ' + (+p[2]) + '. ' + P.MON[+p[1] - 1]; };
export const inDays = d => { const n = P.diffD(today(), d); return n > 1 ? 'in ' + n + ' Tagen' : n === 1 ? 'morgen' : n === 0 ? 'heute' : 'vorbei'; };
export const und = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1];
export const many = (n, one, more) => n + ' ' + (n === 1 ? one : more);
export const sum = a => a.reduce((x, b) => x + b.min, 0);
export const exam = id => S.exams.find(e => e.id === id);
export const byDate = (a, b) => (a.date + a.time) < (b.date + b.time) ? -1 : 1;
export const when = e => e.time ? e.time + (e.end ? '–' + e.end : '') : '';

/* ---------- Zeichnen ---------- */
// Maße kommen über data-css, weil die Sicherheitsregeln der Seite style-Attribute sperren.
// Getipptes in Feldern mit id bleibt beim Neuzeichnen stehen, ebenso die Schreibmarke.
export function draw(el, html, same) {
  const old = {}, f = document.activeElement, focus = same && f && f.id && el.contains(f) ? f.id : '';
  if (same) el.querySelectorAll('input[id],textarea[id],select[id]').forEach(e => { if (e.type !== 'file') old[e.id] = e.value; });
  el.innerHTML = html;
  el.querySelectorAll('[data-css]').forEach(x => { x.style.cssText = x.dataset.css; });
  for (const k in old) { const e = document.getElementById(k); if (e) e.value = old[k]; }
  if (focus) { const e = document.getElementById(focus); if (e) e.focus(); }
}
let paint = () => {};
export const onRender = fn => { paint = fn; };
export const render = () => paint();

/* ---------- Speichern und Rückgängig ---------- */
export const commit = () => store.save(S);
export const save = () => { commit(); render(); };
let before = null;
export const snap = () => { before = structuredClone(S); };
export const forgetUndo = () => { if (!before) return; before = null; if ($('#toast [data-a=undo]')) $('#toast').innerHTML = ''; };
export function undo() { if (!before) return; S = before; before = null; save(); toast('Rückgängig gemacht.'); }
let toastT = 0;
export const hush = () => { $('#toast').innerHTML = ''; };
export function toast(msg, withUndo) {
  clearTimeout(toastT);
  $('#toast').innerHTML = `<div class="toast" role="status"><span>${esc(msg)}</span>${withUndo && before ? '<button data-a="undo">Rückgängig</button>' : ''}</div>`;
  toastT = setTimeout(() => { $('#toast').innerHTML = ''; }, withUndo ? 7000 : 3500);
}

/* ---------- Plan ---------- */
// Heute bleibt, wie es ist, sobald für heute etwas geplant war. Neu gerechnet wird dann ab morgen.
export function planStart(s = S) { const t = today(); return s.plan && s.plan.blocks.some(b => b.d === t) ? P.addD(t, 1) : t; }
export function calc(s = S) { const f = planStart(s); return P.generate(s, f, { nowMin: f === today() ? nowMin() : 0 }); }
let later = 0;
// Nach einer Änderung sofort speichern und zeichnen, den Plan kurz danach rechnen (mehrmaliges Tippen auf + rechnet nur einmal)
export function replan() { save(); clearTimeout(later); later = setTimeout(() => { calc(); save(); }, 250); }
export const backlogMin = () => sum(P.backlog(S, today()));
export function overs() { const t = today(); return (S.plan ? S.plan.over : []).filter(o => { const e = exam(o.ex); return e && e.date > t; }); }
export const blocksOn = d => (S.plan ? S.plan.blocks : []).filter(b => b.d === d && !b.dropped && exam(b.ex)).sort((a, b) => (a.start == null ? 9999 : a.start) - (b.start == null ? 9999 : b.start));
export const groups = () => S.groups.filter(g => !g.closed);
export const group = () => groups().find(g => g.id === store.meta.group) || groups()[0];
export function backupDue() { if (!S.topics.length && !S.log.length) return false; const l = store.meta.lastBackup; return !l || P.diffD(l, today()) >= 7; }

/* ---------- Bausteine ---------- */
export const box = (key, title, body) => `<details class="box" data-dk="${key}" ${ui.open.has(key) ? 'open' : ''}><summary>${title}</summary><div class="c">${body}</div></details>`;
export const step = (a, attr, val, name) => `<span class="stp"><button class="ib" data-a="${a}" ${attr} data-v="-1" aria-label="${name}: weniger">−</button><b>${val}</b><button class="ib" data-a="${a}" ${attr} data-v="1" aria-label="${name}: mehr">+</button></span>`;
export const seg = (act, list, sel, name) => `<div class="seg n${list.length}" role="group" aria-label="${name}">${list.map(([v, l]) => `<button type="button" data-a="${act}" data-k="${v}" class="${String(v) === String(sel) ? 'on' : ''}" aria-pressed="${String(v) === String(sel)}">${l}</button>`).join('')}</div>`;
export const val = id => document.getElementById(id).value.trim();
export const clear = (...ids) => ids.forEach(i => { document.getElementById(i).value = ''; });
