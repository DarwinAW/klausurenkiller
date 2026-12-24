// Start, Zeichnen und alles, was beim Antippen passiert.
import * as P from './plan.js';
import * as store from './store.js';
import * as konto from './sync.js';
import * as V from './views.js';
import * as E from './exam.js';
import * as K from './settings.js';
import { stale } from './state.js';
import { S, setS, ui, $, esc, today, nowMin, long, hnum, exam, draw, onRender, render, commit, save, snap, undo, forgetUndo, toast, planStart, calc, replan, backlogMin, overs, groups, group, backupDue, val, clear } from './core.js';
const { fmtD } = P;

const PAGES = { heute: V.heute, plan: V.plan, faecher: V.faecher, projekt: V.projekt, menu: K.menu, lernzeiten: K.lernzeiten, freietage: K.freietage, konto: K.kontoPage, sicherung: K.sicherung, aussehen: K.aussehen };
const SET = ['menu', 'lernzeiten', 'freietage', 'konto', 'sicherung', 'aussehen'];
let drawn = '', drawnSheet = '', tick = 0, linked = false;

/* ---------- Zeichnen ---------- */
onRender(() => {
  if (!ui.ready) return;
  if (ui.tab === 'projekt' && !group()) ui.tab = 'faecher';
  const tabs = [['heute', 'Heute'], ['plan', 'Plan'], ['faecher', 'Fächer'], ...(groups().length ? [['projekt', 'Projekt']] : [])];
  $('#tabs').className = 'in n' + tabs.length;
  $('#tabs').innerHTML = tabs.map(([k, l]) => `<button data-a="tab" data-k="${k}" class="${ui.tab === k ? 'on' : ''}" ${ui.tab === k ? 'aria-current="page"' : ''}><span>${l}</span></button>`).join('');
  $('#gear').className = 'gear' + (SET.includes(ui.tab) ? ' on' : '') + (backupDue() ? ' due' : '');
  draw($('#app'), PAGES[ui.tab](), drawn === ui.tab); drawn = ui.tab;
  paintSync(); banners(); paintTimer(); sheet();
});
function sheet() {
  const root = $('#sheet'), sh = ui.sheet;
  $('#page').inert = !!sh;
  if (!sh) { if (drawnSheet) { root.innerHTML = ''; drawnSheet = ''; document.body.classList.remove('locked'); } return; }
  const a = sh.arg; let title = '', body = '', main = '';
  switch (sh.kind) {
    case 'day': title = long(a); body = V.sheetDay(a); break;
    case 'exam': { const e = exam(a); title = e ? e.name : ''; body = V.sheetExam(e); break; }
    case 'form': title = E.formTitle(sh); body = E.formBody(sh); main = E.formMain(sh); break;
    case 'group': title = a ? 'Gruppenarbeit' : 'Neue Gruppenarbeit'; body = V.sheetGroup(S.groups.find(g => g.id === a)); break;
    case 'step': title = 'Schritt'; body = V.sheetStep(group().ms.find(m => m.id === a)); break;
    case 'msg': title = 'Nachricht an die Gruppe'; body = `<textarea id="msgt" class="tall">${esc(V.groupMsg())}</textarea><button class="btn hl gap" data-a="copy">${navigator.share ? 'Teilen' : 'Kopieren'}</button>`; break;
    case 'import': title = 'Sicherung einspielen'; body = K.sheetImport(sh); break;
    case 'join': title = 'Zusammenführen'; body = K.sheetJoin(sh); break;
    case 'reset': title = 'Alles löschen?'; body = K.sheetReset(store.meta.sync); break;
  }
  const key = [sh.kind, a, sh.step, !!sh.X].join(), same = key === drawnSheet, old = root.querySelector('.sheet'), top = same && old ? old.scrollTop : 0;
  draw(root, `<div class="sheetbg" data-a="close"></div><div class="sheet ${drawnSheet ? 'still' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sh"><span class="H">${esc(title)}</span>${main ? `<button class="btn hl auto" data-a="xmain">${main}</button>` : ''}<button class="x" data-a="close" aria-label="Schließen">×</button></div>${body}</div>`, same);
  root.querySelector('.sheet').scrollTop = top; drawnSheet = key; document.body.classList.add('locked');
}
function paintSync() {
  const el = $('#sync'), s = store.state, k = konto.state.status;
  const [t, err] = s.err ? ['Nicht gespeichert – nochmal', 1] : s.saving ? ['Speichert …'] : k === 'login' ? ['Neu anmelden', 1] : k === 'error' ? ['Abgleich nochmal', 1] : k === 'busy' ? ['Gleicht ab …'] : k === 'offline' ? ['Offline gespeichert'] : [k === 'ok' ? 'Abgeglichen' : 'Gespeichert'];
  el.textContent = t; el.className = 'sync' + (err ? ' err' : '');
  const p = $('#acState'); if (p) p.textContent = K.statusText();
}

/* ---------- Hinweise ---------- */
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
function banners() {
  const B = ui.banner, b = (msg, act, label, err) => `<div class="banner${err ? ' err' : ''}"><span>${esc(msg)}</span>${act ? `<button class="btn auto" data-a="${act}">${label}</button>` : ''}</div>`;
  $('#banners').innerHTML = (B.js ? b(`Unerwarteter Fehler: ${B.js}`, 'reload', 'Neu laden', 1) : '') + (B.load ? b(`Deine Daten konnten nicht geladen werden (${B.load}). Es geht nichts verloren.`, 'reload', 'Nochmal', 1) : '')
    + (B.update ? b('Eine neue Version ist da.', 'update', 'Aktualisieren') : '') + (ui.ready && !standalone() ? B.install ? b('Leg den Klausurenkiller auf deinen Startbildschirm.', 'install', 'Installieren') : ios() ? b('Leg die App zuerst auf den Home-Bildschirm: Teilen, dann „Zum Home-Bildschirm“. Öffne und nutze sie danach von dort.') : '' : '');
}
const showErr = e => { ui.banner.js = String(e && (e.message || e.name) || e); banners(); };
addEventListener('error', e => { if (!/ResizeObserver/.test(e.message || '')) showErr(e.error || e.message); });
addEventListener('unhandledrejection', e => showErr(e.reason));

/* ---------- Timer ---------- */
const findB = id => S.plan && S.plan.blocks.find(b => b.id === id);
function paintTimer() {
  const el = $('#timer'), T = store.meta.timer, b = T && findB(T.bid), e = b && exam(b.ex);
  if (!e) { if (T) store.setMeta({ timer: undefined }); el.innerHTML = ''; clearInterval(tick); tick = 0; return; }
  const r = (Date.now() - T.t0) % 3600e3, foc = r < 3000e3, left = foc ? 3000e3 - r : 3600e3 - r, p = n => String(Math.floor(n)).padStart(2, '0');
  el.innerHTML = `<div class="timer" role="timer"><div class="in"><span><b>${esc(e.name)}</b><br><span class="small">${foc ? 'Lernen' : 'Pause'}</span></span><span class="H">${p(left / 6e4)}:${p(left % 6e4 / 1e3)}</span><button class="btn auto" data-a="timer" data-id="${esc(b.id)}">Stopp</button></div></div>`;
  if (!tick) tick = setInterval(paintTimer, 1000);
}
function stopTimer() {
  const T = store.meta.timer; if (!T) return;
  const b = findB(T.bid), m = V.focusMin();
  if (b && m >= 1) { S.log.push({ id: P.uid('l'), d: today(), ex: b.ex, min: m, src: 'timer' }); b.timerMin = (b.timerMin || 0) + m; }
  store.setMeta({ timer: undefined }); toast(m >= 1 ? m + ' min gelernt.' : 'Unter 1 Minute, nichts gezählt.');
}

/* ---------- Aktionen: (data-k, data-v, Knopf, data-id) ---------- */
const topic = id => S.topics.find(t => t.id === id), half = (x, v, lo = 0, hi = 14) => Math.max(lo, Math.min(hi, x + v * .5));
const dayRec = (d, o) => { S.dayEx = S.dayEx.filter(x => x.d !== d); if (o) S.dayEx.push({ until: '', revOnly: false, note: '', ...o, id: 'd' + d, d }); };
const goto = k => { ui.tab = k; ui.week = 0; ui.showPast = false; ui.sheet = null; render(); scrollTo(0, 0); };
const cut = (list, id, msg) => g => { snap(); g[list] = g[list].filter(x => x.id !== id); save(); toast(msg, true); };
const ACTS = {
  ...E.acts, ...K.acts,
  tab: k => goto(k), close: () => { ui.sheet = ui.sheet && ui.sheet.kind === 'form' && ui.sheet.back ? { kind: 'exam', arg: ui.sheet.arg } : null; render(); },
  retry: () => { if (store.state.err) store.flush(); else if (konto.state.status === 'login') goto('konto'); else if (store.meta.sync) konto.run(); },
  reload: () => location.reload(), undo: () => { $('#toast').innerHTML = ''; ui.sheet = null; undo(); },
  update: () => { asked = true; if (ui.banner.update) ui.banner.update.postMessage('update'); },
  install: async () => { const p = ui.banner.install; ui.banner.install = null; if (p) { p.prompt(); await p.userChoice; } banners(); },
  regen: () => {
    snap(); const t = today(), bk = backlogMin(); P.redistribute(S, t, nowMin()); save();
    toast(overs().length ? 'Neu verteilt, aber es geht sich nicht alles aus.' : bk ? hnum(bk) + ' h Rückstand neu eingeplant.' : 'Neu verteilt.', true);
  },
  skip: () => { snap(); stopTimer(); P.skipToday(S, today()); save(); toast('Rest auf die nächsten Tage verteilt.', true); },
  week: (k, v) => { ui.week = v ? ui.week + v : 0; render(); scrollTo(0, 0); },
  past: () => { ui.showPast = !ui.showPast; render(); },
  chk: (k, v, el, id) => {
    const b = findB(id); if (!b) return; const on = !b.done, sig = P.signature(S); if (on && store.meta.timer && store.meta.timer.bid === id) stopTimer();
    P.checkBlock(S, b, today(), on); if (P.signature(S) !== sig) { calc(); if (on) toast('Thema gelernt. Kurze Wiederholungen sind eingeplant.'); } save();
  },
  timer: (k, v, el, id) => { const T = store.meta.timer, same = T && T.bid === id; stopTimer(); if (!same) store.setMeta({ timer: { bid: id, t0: Date.now() } }); save(); },
  day: (k, v, el) => { ui.sheet = { kind: 'day', arg: el.dataset.d }; render(); },
  mv: (k, v, el, id) => { const b = findB(id); if (!b) return; const err = P.moveBlock(S, b, v, today(), nowMin()); if (err) return toast(err); save(); toast('Verschoben auf ' + fmtD(b.d) + '.'); },
  dcap: (k, v, el) => { const d = el.dataset.d, x = S.dayEx.find(q => q.d === d); dayRec(d, { ...x, h: half(x ? x.h : P.dayInfo(S, d).h, v) }); replan(); },
  dlock: (k, v, el) => { const d = el.dataset.d, x = S.dayEx.find(q => q.d === d); if (P.dayInfo(S, d).type === 'block') dayRec(d, x ? null : { h: 2 }); else dayRec(d, { ...x, h: 0 }); replan(); },
  dreset: (k, v, el) => { dayRec(el.dataset.d); replan(); },
  openex: (k, v, el, id) => { ui.sheet = { kind: 'exam', arg: id }; render(); },
  topen: (k, v, el, id) => { ui.sheet.topic = ui.sheet.topic === id ? '' : id; render(); },
  alt: (k, v, el, id) => { const e = exam(id); e.alt = Math.max(0, e.alt + v); save(); },
  tst: (k, v, el, id) => { const q = topic(id); P.setTopicStatus(S, q, (q.st + 1) % 5, today()); replan(); },
  th: (k, v, el, id) => { const q = topic(id); q.h = half(q.h, v, .5, 40); replan(); },
  tup: (k, v, el, id) => { const ts = P.examTopics(S, exam(ui.sheet.arg)), i = ts.findIndex(x => x.id === id), a = ts[i], b = ts[i + v]; if (!b) return; ts.forEach((x, n) => { x.ord = n + 1; }); [a.ord, b.ord] = [b.ord, a.ord]; S.topics.sort((x, y) => x.ord - y.ord); calc(); save(); },
  tdel: (k, v, el, id) => { snap(); const q = topic(id); P.removeSR(S, q); S.topics = S.topics.filter(x => x !== q); replan(); toast('Thema gelöscht.', true); },
  bulk: (k, v, el, id) => {
    const e = exam(id), rows = P.parseBulk($('#bulk').value); if (!rows.length) return toast('Schreib zuerst ein Thema ins Feld.');
    snap(); const n = Math.max(0, ...S.topics.map(t => t.ord)); rows.forEach((r, i) => S.topics.push({ id: P.uid('t'), subj: e.subj, title: r.title, h: r.h || { 1: 1.5, 2: 2, 3: 2.5 }[e.diff], st: 0, ord: n + i + 1, scope: e.scope }));
    clear('bulk'); ui.open.delete('bulk'); replan(); toast((rows.length === 1 ? '1 Thema' : rows.length + ' Themen') + ' eingefügt. Der Plan ist angepasst.', true);
  },
  // Gruppenarbeiten
  gsel: (k, v, el, id) => { store.setMeta({ group: id }); render(); },
  gnew: () => { ui.sheet = { kind: 'group', arg: '' }; render(); }, gedit: (k, v, el, id) => { ui.sheet = { kind: 'group', arg: id }; render(); },
  gsave: () => {
    const title = val('g_title'), sel = $('#g_exam'); if (!title) return toast('Gib der Gruppenarbeit einen Namen.');
    let g = S.groups.find(x => x.id === ui.sheet.arg); if (!g) { g = { id: P.uid('g'), closed: false, at: new Date().toISOString(), ms: [], members: [], tasks: [], meets: [] }; S.groups.push(g); store.setMeta({ group: g.id }); }
    Object.assign(g, { title, date: val('g_date'), exam: sel && sel.value || null }); ui.sheet = null; ui.tab = 'projekt'; save(); scrollTo(0, 0);
  },
  gclose: () => { snap(); S.groups.find(x => x.id === ui.sheet.arg).closed = true; ui.sheet = null; save(); toast('Abgeschlossen. Du findest sie unter Fächer.', true); },
  gopen: (k, v, el, id) => { S.groups.find(x => x.id === id).closed = false; store.setMeta({ group: id }); goto('projekt'); commit(); },
  gkill: () => { snap(); S.groups = S.groups.filter(x => x.id !== ui.sheet.arg); ui.sheet = null; save(); toast('Gruppenarbeit gelöscht.', true); },
  msg: () => { ui.sheet = { kind: 'msg' }; render(); },
  copy: async () => {
    const el = $('#msgt'); if (navigator.share) try { await navigator.share({ text: el.value }); return; } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(el.value); toast('Kopiert.'); } catch (e) { el.focus(); el.select(); toast('Bitte selbst kopieren, der Text ist markiert.'); }
  },
  msdone: (k, v, el, id) => { const m = group().ms.find(x => x.id === id); m.done = !m.done; save(); }, msedit: (k, v, el, id) => { ui.sheet = { kind: 'step', arg: id }; render(); },
  msadd: () => { const m = { id: P.uid('m'), d: today(), title: 'Neuer Schritt', done: false }; group().ms.push(m); ui.sheet = { kind: 'step', arg: m.id }; save(); },
  msdel: (k, v, el, id) => { ui.sheet = null; cut('ms', id, 'Schritt gelöscht.')(group()); },
  padd: () => { const n = val('np'); if (!n) return; group().members.push({ id: P.uid('p'), name: n.slice(0, 60) }); clear('np'); save(); }, pdel: (k, v, el, id) => cut('members', id, 'Person entfernt.')(group()),
  kadd: () => { const n = val('nk'); if (!n) return; group().tasks.push({ id: P.uid('k'), title: n.slice(0, 140), who: '', st: 0 }); clear('nk'); save(); }, kdel: (k, v, el, id) => cut('tasks', id, 'Aufgabe gelöscht.')(group()),
  kst: (k, v, el, id) => { const x = group().tasks.find(q => q.id === id); x.st = (x.st + 1) % 3; save(); },
  gadd: () => { const d = val('gd'); if (!d) return toast('Wähl zuerst einen Tag.'); group().meets.push({ id: P.uid('g'), d, time: val('gt'), note: val('gn').slice(0, 120) }); clear('gd', 'gt', 'gn'); save(); }, gdel: (k, v, el, id) => cut('meets', id, 'Treffen gelöscht.')(group()),
  // Einstellungen
  cap: (k, v) => { S.settings.cap[k] = half(S.settings.cap[k], v); replan(); }, exh: (k, v) => { S.settings.examDayH = half(S.settings.examDayH, v); replan(); },
  hrs: (k, v) => { S.settings.hours[k] = Math.max(1, Math.min(200, S.settings.hours[k] + v)); replan(); },
  dxadd: () => {
    const d = val('xd'), z = val('xe') || d; if (!d) return toast('Wähl zuerst einen Tag.'); if (z < d || P.diffD(d, z) > 60) return toast('Prüf bitte „Von“ und „Bis“.');
    snap(); for (let x = d; x <= z; x = P.addD(x, 1)) dayRec(x, { h: +val('xl'), note: val('xn').slice(0, 120) }); clear('xd', 'xe', 'xn'); replan(); toast(fmtD(d) + (z > d ? ' bis ' + fmtD(z) : '') + ' eingetragen.', true);
  },
  dxdel: (k, v, el, id) => { snap(); S.dayEx = S.dayEx.filter(x => x.id !== id); replan(); toast('Gelöscht.', true); },
  bkadd: () => { const d = val('bd'), from = val('bf'), to = val('bt'); if (!d || !from || !to || to <= from) return toast('Bitte Tag und Uhrzeiten prüfen.'); S.blockers.push({ id: P.uid('k'), d, from, to, note: val('bn').slice(0, 80) }); clear('bd', 'bn'); replan(); toast('Termin eingetragen.'); },
  bkdel: (k, v, el, id) => { snap(); S.blockers = S.blockers.filter(x => x.id !== id); replan(); toast('Gelöscht.', true); },
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  const a = el.dataset.a; if (!ui.ready && a !== 'reload' && a !== 'update') return;
  const f = ACTS[a]; if (f) f(el.dataset.k, +el.dataset.v || 0, el, el.dataset.id);
});
document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.dk; if (k) ui.open[e.target.open ? 'add' : 'delete'](k); }, true);
document.addEventListener('input', e => { const k = e.target.dataset.xf; if (k && ui.sheet && ui.sheet.f) { ui.sheet.f[k] = e.target.value; const m = $('#xerr'); if (m) m.textContent = ''; } });
// Gespeichert wird sofort, gezeichnet erst nach dem Verlassen des Feldes. Sonst verschwindet das nächste Feld unter dem Finger.
const quiet = () => { commit(); ui.wait = true; };
document.addEventListener('change', e => {
  const el = e.target, ds = el.dataset, id = ds.id, v = el.value; if (!ui.ready) return; const g = group();
  if (ds.xf && ui.sheet && ui.sheet.f) ui.sheet.f[ds.xf] = v;
  else if (ds.tf) { const q = topic(id); if (q && v.trim()) { q.title = v.trim().slice(0, 140); for (const b of S.plan.blocks) if (b.topic === id && !b.done) b.label = q.title; quiet(); } }
  else if (ds.mf) { const m = g && g.ms.find(x => x.id === id); if (m && v.trim()) { m[ds.mf] = v.trim().slice(0, 140); quiet(); } }
  else if (ds.pf) { const p = g && g.members.find(x => x.id === id); if (p) { p.name = v.slice(0, 60); quiet(); } }
  else if (ds.kf) { const k = g && g.tasks.find(x => x.id === id); if (k) { k[ds.kf] = v.slice(0, 140); quiet(); } }
  else if (ds.sf && v) { S.settings[ds.sf] = v; quiet(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.sheet) ACTS.close(); if (e.key === 'Enter' && e.target.matches('input') && !['acMail', 'acPass'].includes(e.target.id)) { e.preventDefault(); e.target.blur(); } else if (e.key === 'Enter' && e.target.id === 'acPass') $('[data-a=login]').click(); });

/* ---------- Neuer Stand von außen: anderes Gerät oder anderes Fenster ---------- */
const typing = () => { const f = document.activeElement; return f && f.matches('input,textarea,select') && f.closest('#app,#sheet'); };
function outside() {
  setS(store.current()); forgetUndo();
  if (stale(S)) { calc(); commit(); }
  if (typing()) ui.wait = true; else render();                 // beim Tippen nichts unter den Fingern austauschen
}
document.addEventListener('focusout', () => setTimeout(() => { if (ui.wait && !typing()) { ui.wait = false; if (stale(S)) { calc(); commit(); } render(); } }, 300));
let reading = false;
async function reload() { if (reading || !ui.ready || !store.changedOutside()) return; reading = true; try { await store.load(); outside(); } finally { reading = false; } }
addEventListener('storage', e => { if (store.isOwnKey(e.key)) reload(); });
let day = today();
function newDay() { if (day === today()) return; day = today(); ui.week = 0; if (!typing()) render(); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { reload(); newDay(); } });
setInterval(newDay, 30000);

/* ---------- Start, Offline-Betrieb und Updates ---------- */
async function start() {
  try { setS(await store.load()); } catch (e) { ui.banner.load = e.code || e.name; banners(); $('#app').innerHTML = ''; return; }
  ui.ready = true; if (store.meta.night) self.NIGHT.set(store.meta.night);
  // Alte verworfene Blöcke nach drei Wochen aufräumen
  if (S.plan) { const lim = P.addD(today(), -21); S.plan.blocks = S.plan.blocks.filter(b => !(b.dropped && !b.done && b.d < lim)); }
  if (stale(S)) calc(); commit();
  await Promise.race([Promise.all(['400 30px "Kaushan Script"', '400 16px "Figtree"', '600 16px "Figtree"', '800 16px "Figtree"', '400 19px "Patrick Hand"'].map(f => document.fonts.load(f))).catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
  render(); document.documentElement.dataset.ready = '1';
  if (!linked) { linked = true; konto.start({ status: () => { paintSync(); if (ui.tab === 'konto' && !typing()) render(); }, data: outside }); }
}
let asked = false;
async function serviceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('controllerchange', async () => { if (asked) { await store.flush(); location.reload(); } });
  const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }), offer = w => { if (w && navigator.serviceWorker.controller) { ui.banner.update = w; banners(); } };
  offer(reg.waiting);
  reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ui.banner.install = e; banners(); });
addEventListener('appinstalled', () => { ui.banner.install = null; banners(); });
let asking = false;
store.hooks({ state: paintSync, written: () => { konto.soon(); if (!asking && S.exams.length) { asking = true; store.persist(); } } });
start(); serviceWorker().catch(() => { /* ohne Offline-Betrieb weiter */ });
