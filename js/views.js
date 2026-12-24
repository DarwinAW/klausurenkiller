// Die vier Reiter: Heute, Plan, Fächer, Projekt. Dazu die Blätter für einen Tag und ein Fach.
import * as P from './plan.js';
import * as store from './store.js';
import { ic, DESK, CUPW, TIPS, tallySVG } from './art.js';
import { DIFF, IMP } from './exam.js';
import { S, ui, esc, dec, hnum, today, nowMin, dmy, long, inDays, und, sum, exam, byDate, when, box, step, seg, blocksOn, backlogMin, overs, groups, group, backupDue } from './core.js';
const { fmtD } = P;

const KIND = { learn: 'Neuer Stoff', rev: 'Wiederholen', alt: 'Altklausur üben', final: 'Letzte Wiederholung', sr: 'Kurz wiederholen' };
const KINDP = { learn: 'Vorbereiten', rev: 'Durchgehen', alt: 'Vortrag üben', final: 'Probelauf', sr: 'Kurz wiederholen' };
export const ST = ['offen', 'gelesen', 'verstanden', 'wiederholt', 'sitzt'];
const kind = (b, e) => (e.art === 'vortrag' ? KINDP : KIND)[b.kind] || '';
const stamp = e => `<span class="stamp">${esc(e.name)}${e.time ? ', ' + e.time : ''}</span>`;

/* ---------- Heute ---------- */
function nextExams() {
  const t = today(), n = nowMin(), xs = S.exams.filter(e => e.date > t || e.date === t && P.tm(e.end || e.time || '09:00') + (e.end ? 0 : 180) > n).sort(byDate);
  return xs.filter(e => e.date === xs[0].date);
}
export function focusMin() { const T = store.meta.timer; if (!T) return 0; const e = Date.now() - T.t0, c = 3600e3; return Math.floor((Math.floor(e / c) * 3000e3 + Math.min(e % c, 3000e3)) / 6e4); }
export function welcome() {
  return `<div class="head"><h1 class="H">Los geht’s!</h1></div><p>Trag ein, wann deine Prüfungen sind. Der Klausurenkiller verteilt den Stoff auf die Tage bis dahin und rechnet bei jeder Änderung neu.</p>
  <button class="btn hl gap" data-a="exnew">Erste Prüfung eintragen</button>
  ${store.meta.sync ? '' : '<button class="btn gap" data-a="tab" data-k="konto">Mit Konto anmelden</button>'}<button class="btn gap" data-a="import">Sicherung einspielen</button>${DESK}`;
}
export function heute() {
  if (!S.exams.length) return welcome();
  const t = today(), inf = P.dayInfo(S, t), bl = blocksOn(t), open = bl.filter(b => !b.done), xs = nextExams(), bk = backlogMin(), ist = sum(S.log.filter(l => l.d === t)) + focusMin();
  let h = `<div class="head"><h1 class="H">${long(t)}</h1>`;
  if (!xs.length) h += '<p>Keine Prüfung mehr. Geschafft.</p>';
  else if (xs[0].date === t) h += `<p class="stamps">${xs.map(e => `<span class="stamp">Heute: ${esc(e.name)}${e.time ? ', ' + e.time : ''}</span>`).join(' ')}</p>`;
  else h += `<p><span class="mark">${esc(und(xs.map(e => e.name)))} ${inDays(xs[0].date)}</span></p>`;
  h += '</div>' + overBox();
  if (bk) h += `<div class="note pop row"><span><b class="red">${hnum(bk)} h Rückstand</b><br><span class="small mute">aus den letzten Tagen</span></span><button class="btn hl auto" data-a="regen">Neu verteilen</button></div>`;
  h += '<div class="sheetlist">';
  if (bl.length) h += bl.map((b, i) => {
    const p = bl[i - 1], g = p && p.start != null && b.start != null ? b.start - p.start - p.min : 0;
    return (g >= 5 ? `<div class="pause">${ic('cup')}${g <= 60 ? g + ' Minuten Pause' : 'Pause bis ' + P.fmtT(b.start)}</div>` : '') + blk(b);
  }).join('');
  else h += `<div class="empty cup">${ic('cup')}<span>${inf.examsToday.length ? 'Prüfungstag. Sonst ist nichts geplant.' : inf.type === 'block' ? 'Heute ist frei.' : 'Heute ist nichts geplant.'}${inf.note ? '<br><span class="mute">' + esc(inf.note) + '</span>' : ''}</span></div>`;
  h += '</div>';
  if (bl.length) h += `<div class="row small mute gap"><span>${esc(inf.note || '')}</span><span>${open.length ? 'noch ' + P.fmtH(sum(open)) : 'Alles erledigt.'}</span></div>`;
  if (ist) h += `<div class="tally">${tallySVG(ist)}<span>Heute gelernt: <b>${P.fmtH(ist)}</b></span></div>`;
  if (open.length) h += '<button class="link gap" data-a="skip">Rest auf andere Tage verteilen</button>';
  if (backupDue()) h += `<button class="link" data-a="tab" data-k="sicherung">Letzte Sicherung: ${store.meta.lastBackup ? dmy(store.meta.lastBackup) : 'noch nie'}. Jetzt sichern</button>`;
  h += bl.length && !open.length ? CUPW + '<p class="hand cheer">Alles geschafft für heute!</p>' : xs.length ? `<div class="sticky">${TIPS[P.diffD('2026-01-01', t) % TIPS.length]}</div>` : '';
  return h + DESK;
}
function blk(b, move) {
  const e = exam(b.ex), t = today(), T = store.meta.timer, tim = T && T.bid === b.id, id = esc(b.id), can = b.d <= t;
  const time = b.start != null ? `${P.fmtT(b.start)}–${P.fmtT(b.start + b.min)}` : P.fmtH(b.min);
  const right = move ? `<span class="arrows"><button class="ib" data-a="mv" data-v="-1" data-id="${id}" aria-label="Auf den Vortag">←</button><button class="ib" data-a="mv" data-v="1" data-id="${id}" aria-label="Auf den Folgetag">→</button></span>`
    : !b.done && b.d === t ? `<button class="play ${tim ? 'on' : ''}" data-a="timer" data-id="${id}" aria-label="${tim ? 'Timer stoppen' : 'Timer starten'}"><svg viewBox="0 0 18 18" aria-hidden="true">${tim ? '<path d="M3 3h12v12H3z"/>' : '<path d="M5 2l11 7-11 7z"/>'}</svg></button>` : '<span></span>';
  return `<div class="blk s-${e.color} ${can ? '' : 'nochk'} ${b.done ? 'done' : ''}">${can ? `<button class="chk" data-a="chk" data-id="${id}" aria-pressed="${!!b.done}" aria-label="${esc(e.name)} erledigt"><i></i></button>` : ''}
    <div><div class="bt">${esc(e.name)}</div>${b.topic ? `<div>${esc(b.label.replace(/^Kurzwiederholung: /, ''))}</div>` : ''}<div class="bs k k-${b.kind}">${ic(b.kind)}<span>${time} · ${kind(b, e)}</span></div></div>${right}</div>`;
}
function overBox() {
  const ov = overs(); if (!ov.length) return '';
  return `<div class="note warn"><b class="red">Es geht sich nicht alles aus.</b>${ov.map(o => `<div>${esc(exam(o.ex).name)}: ${hnum(o.min)} h zu wenig bis ${fmtD(o.deadline)}</div>`).join('')}
    <button class="link" data-a="tab" data-k="lernzeiten">Mehr Lernzeit eintragen</button><button class="link" data-a="openex" data-id="${esc(ov[0].ex)}">Stunden für ${esc(exam(ov[0].ex).name)} kürzen</button></div>`;
}

/* ---------- Plan ---------- */
const monday = d => P.addD(d, -((P.dow(d) + 6) % 7));
export function plan() {
  if (!S.exams.length) return '<h1 class="H">Plan</h1><p>Sobald du eine Prüfung einträgst, steht hier dein Plan Woche für Woche.</p><button class="btn hl gap" data-a="exnew">Prüfung eintragen</button>';
  const t = today(), last = S.exams.reduce((a, e) => e.date > a ? e.date : a, t), first = S.plan ? S.plan.blocks.reduce((a, b) => b.d < a ? b.d : a, t) : t;
  const min = ui.showPast ? P.diffD(monday(t), monday(first)) / 7 : 0, max = P.diffD(monday(t), monday(last)) / 7, week = ui.week = Math.max(min, Math.min(max, ui.week));
  const mon = P.addD(monday(t), week * 7), days = [];
  for (let i = 0; i < 7; i++) { const d = P.addD(mon, i); if (d <= last && (ui.showPast || d >= t)) days.push(d); }
  const a = days[0].split('-'), z = days[days.length - 1].split('-'), M = p => P.MON[+p[1] - 1];
  const label = days.length < 2 ? `${+a[2]}. ${M(a)}` : a[1] === z[1] ? `${+a[2]}. bis ${+z[2]}. ${M(z)}` : `${+a[2]}. ${M(a)} bis ${+z[2]}. ${M(z)}`;
  const bk = backlogMin(), end = P.addD(mon, 6);
  let h = `<div class="weeknav"><button class="ib" data-a="week" data-v="-1" ${week <= min ? 'disabled' : ''} aria-label="Vorige Woche">‹</button><span><span class="H">${label}</span><br><span class="small mute">${week === 0 ? 'Diese Woche' : week === 1 ? 'Nächste Woche' : week < 0 ? 'Vergangen' : 'In ' + week + ' Wochen'}</span></span><button class="ib" data-a="week" data-v="1" ${week >= max ? 'disabled' : ''} aria-label="Nächste Woche">›</button></div>`;
  h += overBox();
  for (const x of P.hotspots(S)) if (x.to >= t && x.from >= mon && x.from <= P.addD(end, 14)) h += `<div class="note pop"><b>${dmy(x.from)} bis ${dmy(x.to)}: ${x.exams.length} Prüfungen</b><br><span class="small">Bis dahin soll alles gelernt sein, dann nur noch wiederholen.</span></div>`;
  h += '<div class="sheetlist plan">' + days.map(d => {
    const inf = P.dayInfo(S, d), bl = blocksOn(d), by = new Map();
    for (const b of bl) { const k = b.ex + (b.kind === 'final' ? 'F' : ''), o = by.get(k) || { e: exam(b.ex), f: b.kind === 'final', done: true }; o.done = o.done && b.done; by.set(k, o); }
    const lines = [...inf.examsToday].sort(byDate).map(e => `<span class="ln">${stamp(e)}</span>`).join('')
      + [...by.values()].map(o => `<span class="ln dot s-${o.e.color} ${o.done ? 'gone' : ''}">${esc(o.e.name)}${o.f ? ' <span class="mute small">letzte Wdh.</span>' : ''}</span>`).join('');
    const free = !bl.length && inf.type === 'block';
    return `<button class="day ${free ? 'free' : ''} ${d === t ? 'today' : ''} ${d < t ? 'past' : ''}" data-a="day" data-d="${d}"><span><span class="dn H">${+d.slice(8)}</span><span class="dw">${P.WD[P.dow(d)]}</span></span>
      <span>${lines || (free ? 'Frei' : '<span class="mute">Nichts geplant</span>')}${inf.note ? `<span class="ln small mute">${esc(inf.note)}</span>` : ''}</span><span class="rh">${bl.length ? hnum(sum(bl)) + ' h' : ''}</span></button>`;
  }).join('') + '</div>';
  h += box('ov', 'Überblick bis ' + dmy(last), overview(t, last));
  h += '<p class="small mute">Tipp auf einen Tag, um Lernzeit oder Blöcke zu ändern.</p>';
  h += `<button class="btn ${bk ? 'hl' : ''} gap" data-a="regen">${bk ? hnum(bk) + ' h Rückstand neu verteilen' : 'Neu verteilen'}</button>`;
  if (week !== 0) h += '<button class="link" data-a="week" data-v="0">Zurück zu dieser Woche</button>';
  return h + `<button class="link" data-a="past">${ui.showPast ? 'Vergangene Tage ausblenden' : 'Vergangene Tage zeigen'}</button>`;
}
function overview(t, last) {
  let h = '<div class="ov"><span class="hd"></span>' + [1, 2, 3, 4, 5, 6, 0].map(i => `<span class="hd">${P.WD[i]}</span>`).join('');
  for (let m = monday(t); m <= last; m = P.addD(m, 7)) {
    h += `<span class="hd">${dmy(m)}</span>`;
    for (let i = 0; i < 7; i++) {
      const d = P.addD(m, i); if (d < t || d > last) { h += '<span></span>'; continue; }
      const bl = blocksOn(d), s = sum(bl), ex = S.exams.filter(e => e.date === d), c = !s ? 'no' : (s > 150 ? 'm' : '') + (bl.every(b => b.done) ? ' d' : '');
      h += `<button class="${ex.length ? 'ex' : ''} ${d === t ? 'now' : ''}" data-a="day" data-d="${d}" aria-label="${fmtD(d)}${ex.length ? ', Prüfung ' + esc(und(ex.map(e => e.name))) : ''}, ${s ? hnum(s) + ' h' : 'frei'}"><i class="${c}"></i></button>`;
    }
  }
  return h + '</div><div class="lg"><span><i></i>Lernen</span><span class="e"><i></i>Prüfung</span><span class="g"><i></i>Erledigt</span></div>';
}
export function sheetDay(d) {
  const t = today(), inf = P.dayInfo(S, d), bl = blocksOn(d), ex = S.dayEx.find(x => x.d === d), mv = d >= t;
  let h = inf.examsToday.map(e => `<p>${stamp(e)}</p>`).join('');
  if (inf.note) h += `<p class="mute">${esc(inf.note)}</p>`;
  if (inf.revOnly && bl.length) h += '<p class="mute">An diesem Tag wird nur wiederholt.</p>';
  h += bl.length ? `<div class="sheetlist">${bl.map(b => blk(b, mv && !b.done)).join('')}</div>${mv && bl.some(b => !b.done) ? '<p class="small mute">← → verschiebt auf den Vortag oder Folgetag.</p>' : ''}` : `<p>${inf.type === 'block' ? 'Dieser Tag ist frei.' : 'Nichts geplant.'}</p>`;
  if (mv) h += `<h2 class="H">Lernzeit an diesem Tag</h2><div class="note row"><span>Höchstens</span>${step('dcap', `data-d="${d}"`, dec(ex ? +ex.h : inf.h) + ' h', 'Lernzeit')}</div>
    <button class="btn" data-a="dlock" data-d="${d}">${inf.type === 'block' ? 'Doch lernen' : 'Tag freinehmen'}</button>
    ${ex && inf.type !== 'block' ? `<button class="link" data-a="dreset" data-d="${d}">Zurück zur üblichen Lernzeit</button>` : ''}
    ${d === t ? '<p class="small mute">Für heute gilt die Änderung erst nach „Neu verteilen“.</p>' : ''}`;
  return h;
}

/* ---------- Fächer ---------- */
export function faecher() {
  const t = today(), xs = [...S.exams].sort(byDate), up = xs.filter(e => e.date >= t), old = xs.filter(e => e.date < t), closed = S.groups.filter(g => g.closed);
  let h = '<h1 class="H big">Fächer</h1><div class="sheetlist">' + (up.map(e => {
    const p = Math.round(P.examStats(S, e).prog * 100);
    return `<button class="fc s-${e.color}" data-a="openex" data-id="${esc(e.id)}"><span class="row"><b>${esc(e.name)}</b><span class="in">${inDays(e.date)}</span></span><span class="bar" role="img" aria-label="${p} Prozent gelernt"><i data-css="width:${p}%"></i></span></button>`;
  }).join('') || `<div class="empty">${xs.length ? 'Keine Prüfung mehr.' : 'Noch keine Prüfung eingetragen.'}</div>`) + '</div>';
  h += '<button class="btn hl gap" data-a="exnew">Prüfung eintragen</button>';
  if (!groups().length) h += '<button class="link" data-a="gnew">Gruppenarbeit anlegen</button>';
  if (old.length) h += box('old', `Vorbei (${old.length})`, old.map(e => `<button class="li flat" data-a="openex" data-id="${esc(e.id)}"><span>${esc(e.name)}</span><span class="v">${dmy(e.date)}</span></button>`).join(''));
  if (closed.length) h += box('gold', `Abgeschlossene Gruppenarbeiten (${closed.length})`, closed.map(g => `<div class="row"><span>${esc(g.title)}</span><button class="link" data-a="gopen" data-id="${esc(g.id)}">Wieder öffnen</button></div>`).join(''));
  return h;
}
export function sheetExam(e) {
  if (!e) return '<p>Dieses Fach gibt es nicht mehr.</p>';
  const ts = P.examTopics(S, e), s = P.examStats(S, e), i = esc(e.id), facts = [e.full, e.format, e.aids && 'Erlaubt: ' + e.aids, e.notes].filter(Boolean);
  let h = `<div class="row top"><div><b>${fmtD(e.date)}${e.time ? ', ' + when(e) : ''}</b> · ${inDays(e.date)}<br><span class="small mute">${hnum(s.done)} von ${hnum(s.soll)} h gelernt · ${DIFF[e.diff]}, ${IMP[e.imp]}</span></div><button class="btn auto" data-a="exedit">Bearbeiten</button></div>`;
  if (facts.length) h += `<p class="small pre">${facts.map(esc).join('\n')}</p>`;
  h += '<h2 class="H">Themen</h2>';
  if (ts.length) h += `<div class="sheetlist">${ts.map((q, n) => {
    const st = +q.st || 0, k = esc(q.id), on = ui.sheet.topic === q.id;
    return `<div class="trow"><div class="row"><button class="tt" data-a="topen" data-id="${k}" aria-expanded="${on}">${esc(q.title)} <span class="small mute thin">${dec(+q.h)} h</span></button><button class="st s${st}" data-a="tst" data-id="${k}" aria-label="Stand: ${ST[st]}. Tippen für den nächsten">${ST[st]}</button></div>
    ${on ? `<div class="tctl"><input type="text" data-tf="title" data-id="${k}" value="${esc(q.title)}" aria-label="Thema">${step('th', `data-id="${k}"`, dec(+q.h) + ' h', 'Aufwand')}<button class="ib" data-a="tup" data-id="${k}" data-v="-1" aria-label="Nach oben" ${n ? '' : 'disabled'}>↑</button><button class="ib" data-a="tup" data-id="${k}" data-v="1" aria-label="Nach unten" ${n < ts.length - 1 ? '' : 'disabled'}>↓</button><button class="link red" data-a="tdel" data-id="${k}">Löschen</button></div>` : ''}</div>`;
  }).join('')}</div><p class="small mute">Tipp rechts auf den Stand, wenn du weiter bist.</p>`;
  const paste = `<p class="small">Ein Thema pro Zeile. Wenn du magst, mit Stunden dahinter.</p><textarea id="bulk" aria-label="Themen, eines pro Zeile" placeholder="Kapitel 1; 3h&#10;Kapitel 2; 2h&#10;Übungsbeispiele"></textarea><button class="btn hl gap" data-a="bulk" data-id="${i}">Themen einfügen</button>`;
  h += ts.length ? box('bulk', 'Weitere Themen einfügen', paste) : `<p>Noch keine Themen. Der Plan rechnet deshalb mit ${hnum(s.soll)} h für das ganze Fach.</p>${paste}`;
  return h + `<div class="note row far"><span>${e.art === 'vortrag' ? 'Vortrag geübt' : 'Altklausuren gemacht'}</span>${step('alt', `data-id="${i}"`, +e.alt || 0, 'Anzahl')}</div>`;
}

/* ---------- Projekt ---------- */
const due = g => { const e = g.exam && exam(g.exam); return e ? e.date : g.date; };
export function projekt() {
  const g = group(), t = today(), all = groups(), end = due(g), ms = [...g.ms].sort((a, b) => a.d < b.d ? -1 : 1), open = ms.filter(m => !m.done && !(m.pause && m.d < t)), done = ms.filter(m => m.done);
  const line = m => `<div class="blk ${m.done ? 'done' : ''}"><button class="chk" data-a="msdone" data-id="${esc(m.id)}" aria-pressed="${!!m.done}" aria-label="${esc(m.title)} erledigt"><i></i></button><div><div class="bold">${esc(m.title)}</div><div class="bs">${fmtD(m.d)}${m.done ? '' : m.d < t ? ' · <span class="red">überfällig</span>' : ' · ' + inDays(m.d)}</div></div><button class="link small" data-a="msedit" data-id="${esc(m.id)}" aria-label="${esc(m.title)} ändern">Ändern</button></div>`;
  let h = all.length > 1 ? `<div class="chips" role="group" aria-label="Gruppenarbeit wählen">${all.map(x => `<button data-a="gsel" data-id="${esc(x.id)}" class="${x === g ? 'on' : ''}" aria-pressed="${x === g}">${esc(x.title)}</button>`).join('')}</div>` : '';
  h += `<div class="head"><h1 class="H">${esc(g.title)}</h1>${end ? `<p><span class="mark">${g.exam ? 'Präsentation' : 'Termin'} ${inDays(end)}</span> <span class="mute">${fmtD(end)}</span></p>` : ''}</div>
  <div class="sheetlist">${open.map(line).join('') || `<div class="empty">${ms.length ? 'Alle Schritte erledigt.' : 'Noch keine Schritte, zum Beispiel Recherche, Rohfassung oder Probelauf.'}</div>`}</div>
  <button class="link" data-a="msadd">Schritt hinzufügen</button><button class="btn hl" data-a="msg">Nachricht an die Gruppe</button>`;
  const TS = ['offen', 'läuft', 'fertig'], x = (a, id, l) => `<button class="x" data-a="${a}" data-id="${esc(id)}" aria-label="${l}">×</button>`;
  h += box('task', `Aufgaben${g.tasks.length ? ' (' + g.tasks.filter(k => k.st < 2).length + ' offen)' : ''}`, g.tasks.map(k => `<div class="task"><input type="text" data-kf="title" data-id="${esc(k.id)}" value="${esc(k.title)}" aria-label="Aufgabe"><div class="row"><select data-kf="who" data-id="${esc(k.id)}" aria-label="Wer macht es?"><option value="">Wer?</option>${g.members.map(p => `<option value="${esc(p.id)}" ${k.who === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select><button class="st s${[0, 1, 4][k.st]}" data-a="kst" data-id="${esc(k.id)}">${TS[k.st]}</button>${x('kdel', k.id, 'Aufgabe löschen')}</div></div>`).join('') + '<div class="add"><input type="text" id="nk" placeholder="Neue Aufgabe" aria-label="Neue Aufgabe"><button class="btn auto" data-a="kadd">Hinzufügen</button></div>');
  const meets = g.meets.filter(m => m.d >= t).sort((a, b) => (a.d + a.time) < (b.d + b.time) ? -1 : 1);
  h += box('meet', `Treffen${meets.length ? ' (' + meets.length + ')' : ''}`, meets.map(m => `<div class="row"><span><b>${fmtD(m.d)}${m.time ? ', ' + m.time : ''}</b> ${esc(m.note)}</span>${x('gdel', m.id, 'Treffen löschen')}</div>`).join('') + '<div class="grid2"><label class="f"><span>Tag</span><input type="date" id="gd"></label><label class="f"><span>Uhrzeit</span><input type="time" id="gt"></label></div><div class="add"><input type="text" id="gn" placeholder="Ort oder Thema" aria-label="Ort oder Thema"><button class="btn auto" data-a="gadd">Hinzufügen</button></div>');
  h += box('team', `Gruppe (${g.members.length})`, g.members.map(p => `<div class="row member"><input type="text" data-pf="name" data-id="${esc(p.id)}" value="${esc(p.name)}" aria-label="Name">${x('pdel', p.id, esc(p.name) + ' entfernen')}</div>`).join('') + '<div class="add"><input type="text" id="np" placeholder="Name" aria-label="Neue Person"><button class="btn auto" data-a="padd">Hinzufügen</button></div>');
  if (done.length) h += box('msold', `Erledigte Schritte (${done.length})`, `<div class="wide">${done.map(line).join('')}</div>`);
  return h + `<button class="link gap" data-a="gedit" data-id="${esc(g.id)}">Gruppenarbeit ändern oder abschließen</button><button class="link" data-a="gnew">Neue Gruppenarbeit anlegen</button>`;
}
export function sheetGroup(g) {
  const ex = S.exams.filter(e => e.date >= today() || g && g.exam === e.id).sort(byDate), sel = g ? g.exam : '';
  return `<label class="f"><span>Name</span><input type="text" id="g_title" value="${esc(g ? g.title : '')}" placeholder="z. B. Seminararbeit Marketing" maxlength="80" autocomplete="off"></label>
  <label class="f"><span>Abgabe oder Präsentation</span><input type="date" id="g_date" value="${g ? g.date : ''}"></label>
  ${ex.length ? `<label class="f"><span>Gehört zu einem Fach?</span><select id="g_exam"><option value="">Nein, eigener Termin</option>${ex.map(e => `<option value="${esc(e.id)}" ${sel === e.id ? 'selected' : ''}>${esc(e.name)}, ${dmy(e.date)}</option>`).join('')}</select></label><p class="small mute tight">Bei einem Fach gilt dessen Termin.</p>` : ''}
  <button class="btn hl gap" data-a="gsave">${g ? 'Speichern' : 'Anlegen'}</button>${g ? '<button class="btn gap" data-a="gclose">Gruppenarbeit abschließen</button><button class="link red gap" data-a="gkill">Gruppenarbeit löschen</button>' : ''}`;
}
export const sheetStep = m => m ? `<label class="f"><span>Was</span><input type="text" data-mf="title" data-id="${esc(m.id)}" value="${esc(m.title)}"></label><label class="f"><span>Bis</span><input type="date" data-mf="d" data-id="${esc(m.id)}" value="${m.d}"></label><button class="btn hl gap" data-a="close">Fertig</button><button class="link red gap" data-a="msdel" data-id="${esc(m.id)}">Schritt löschen</button>` : '';
export function groupMsg() {
  const t = today(), g = group(), ms = [...g.ms].sort((a, b) => a.d < b.d ? -1 : 1), next = ms.find(m => !m.done && !m.pause && m.d >= t) || ms.find(m => !m.done && !m.pause);
  const who = id => { const p = g.members.find(x => x.id === id); return p ? p.name : 'offen'; }, open = g.tasks.filter(k => k.st < 2), end = due(g), e = g.exam && exam(g.exam);
  const meet = g.meets.filter(m => m.d >= t).sort((a, b) => (a.d + a.time) < (b.d + b.time) ? -1 : 1)[0];
  let s = `Hallo zusammen,\n\nkurzer Stand zu „${g.title}“:\n`;
  if (next) s += `Nächster Schritt: ${next.title}, bis ${fmtD(next.d)} (${next.d < t ? 'überfällig' : inDays(next.d)})\n`;
  if (open.length) s += 'Offen:\n' + open.map(k => `- ${k.title} (${who(k.who)})`).join('\n') + '\n';
  if (meet) s += `Nächstes Treffen: ${fmtD(meet.d)}${meet.time ? ', ' + meet.time : ''}${meet.note ? ', ' + meet.note : ''}\n`;
  if (end) s += `${e ? 'Präsentation' : 'Termin'}: ${fmtD(end)}${e && e.time ? ', ' + e.time : ''}\n`;
  return s + '\nPasst das so? Gebt kurz Bescheid, wenn etwas hakt.\n\nLiebe Grüße';
}
