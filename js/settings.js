// Alles hinter dem Zahnrad: Konto, Lernzeiten, freie Tage, Sicherung, Aussehen.
import * as P from './plan.js';
import * as store from './store.js';
import * as konto from './sync.js';
import { parseBackup, makeBackup, merge, empty } from './state.js';
import { S, setS, ui, $, esc, dec, today, dmy, many, box, step, seg, snap, save, toast, planStart, calc, render, val } from './core.js';
const { fmtD } = P, NIGHT = { auto: 'Automatisch', off: 'Hell', on: 'Dunkel' };
const page = t => `<button class="link back" data-a="tab" data-k="menu">‹ Einstellungen</button><h1 class="H big">${t}</h1>`;

export function menu() {
  const t = today(), n = S.dayEx.filter(x => x.d >= t).length + S.blockers.filter(x => x.d >= t).length, week = Object.values(S.settings.cap).reduce((a, b) => a + b, 0), lb = store.meta.lastBackup;
  const li = (k, l, v) => `<button class="li" data-a="tab" data-k="${k}"><b>${l}</b><span class="v">${v}</span></button>`;
  return `<h1 class="H big">Einstellungen</h1><div class="sheetlist">${li('lernzeiten', 'Lernzeiten', dec(week) + ' h pro Woche')}${li('freietage', 'Freie Tage', n ? n + ' eingetragen' : 'keine')}${li('konto', 'Konto und Abgleich', store.meta.sync ? 'angemeldet' : 'nur auf diesem Gerät')}${li('sicherung', 'Sicherung', lb ? 'zuletzt ' + dmy(lb) : 'noch nie')}${li('aussehen', 'Aussehen', NIGHT[self.NIGHT.get()])}</div><p class="small mute">Klausurenkiller ${esc(self.APP_VERSION)}</p>`;
}
export function lernzeiten() {
  const st = S.settings;
  return page('Lernzeiten') + `<div class="sheetlist">${[1, 2, 3, 4, 5, 6, 0].map(i => `<div class="row cap"><span>${P.WDL[i]}</span>${step('cap', `data-k="${i}"`, dec(st.cap[i]) + ' h', P.WDL[i])}</div>`).join('')}</div>
  <div class="grid2"><label class="f"><span>Frühestens ab</span><input type="time" data-sf="dayStart" value="${st.dayStart}"></label><label class="f"><span>Spätestens bis</span><input type="time" data-sf="dayEnd" value="${st.dayEnd}"></label></div>
  <h2 class="H">An Prüfungstagen</h2><div class="note row"><span>Höchstens</span>${step('exh', '', dec(st.examDayH) + ' h', 'Prüfungstag')}</div>
  <h2 class="H">Vorschlag für neue Fächer</h2><div class="sheetlist">${[[1, 'Leicht'], [2, 'Mittel'], [3, 'Schwer']].map(([k, l]) => `<div class="row cap"><span>${l}</span>${step('hrs', `data-k="${k}"`, dec(st.hours[k]) + ' h', l)}</div>`).join('')}</div>
  <p class="small mute">Gilt für alle Fächer ohne eigene Stunden und ohne Themen. Änderungen gelten ab morgen, für heute danach „Neu verteilen“ tippen.</p>`;
}
export function freietage() {
  const t = today(), xs = S.dayEx.filter(x => x.d >= t).sort((a, b) => a.d < b.d ? -1 : 1), bs = S.blockers.filter(b => b.d >= t).sort((a, b) => (a.d + a.from) < (b.d + b.from) ? -1 : 1);
  const del = (a, id) => `<button class="x" data-a="${a}" data-id="${esc(id)}" aria-label="Löschen">×</button>`;
  return page('Freie Tage') + `<div class="sheetlist">${xs.map(x => `<div class="row cap"><span><b>${fmtD(x.d)}</b> ${x.h ? 'höchstens ' + dec(x.h) + ' h' : 'frei'}${x.until ? ', bis ' + x.until : ''}${x.revOnly ? ', nur wiederholen' : ''}${x.note ? `<br><span class="small mute">${esc(x.note)}</span>` : ''}</span>${del('dxdel', x.id)}</div>`).join('') || '<div class="empty">Keine freien Tage eingetragen.</div>'}</div>
  <h2 class="H">Tage eintragen</h2><div class="grid2"><label class="f"><span>Von</span><input type="date" id="xd" min="${t}"></label><label class="f"><span>Bis (falls mehrere)</span><input type="date" id="xe" min="${t}"></label></div>
  <label class="f"><span>Lernzeit</span><select id="xl"><option value="0">frei</option>${[1, 2, 3, 4, 5, 6, 8].map(n => `<option value="${n}">höchstens ${n} h</option>`).join('')}</select></label>
  <label class="f"><span>Notiz</span><input type="text" id="xn" placeholder="z. B. Familienfeier"></label><button class="btn hl" data-a="dxadd">Eintragen</button>
  ${box('blk', `Einzelne Termine${bs.length ? ' (' + bs.length + ')' : ''}`, `<p class="small mute">Für ein paar Stunden, in denen du nicht lernen kannst, zum Beispiel Uni oder Training.</p>${bs.map(b => `<div class="row"><span><b>${fmtD(b.d)}, ${b.from}–${b.to}</b> ${esc(b.note)}</span>${del('bkdel', b.id)}</div>`).join('')}<label class="f"><span>Tag</span><input type="date" id="bd" min="${t}"></label><div class="grid2"><label class="f"><span>Von</span><input type="time" id="bf" value="10:00"></label><label class="f"><span>Bis</span><input type="time" id="bt" value="12:00"></label></div><label class="f"><span>Notiz</span><input type="text" id="bn"></label><button class="btn" data-a="bkadd">Termin eintragen</button>`)}`;
}
export function aussehen() { return page('Aussehen') + seg('night', Object.entries(NIGHT), self.NIGHT.get(), 'Aussehen') + '<p class="small mute">Automatisch richtet sich nach deinem Gerät. Die Auswahl gilt nur hier.</p>'; }

/* ---------- Konto ---------- */
export function statusText() {
  const s = konto.state, l = store.meta.lastSync;
  if (s.status === 'busy') return 'Gleicht ab …';
  if (s.status === 'offline') return 'Kein Internet. Wird automatisch nachgeholt.';
  if (s.status === 'login') return 'Bitte neu anmelden, damit deine Geräte wieder abgeglichen werden.';
  if (s.status === 'error') return `Der Abgleich hat nicht geklappt (${s.code}). Auf diesem Gerät ist alles gespeichert.`;
  return l ? 'Zuletzt abgeglichen: ' + new Date(l).toLocaleString('de-AT', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
}
const form = `<label class="f"><span>E-Mail</span><input type="email" id="acMail" autocomplete="username" inputmode="email" autocapitalize="off"></label><label class="f"><span>Passwort</span><input type="password" id="acPass" autocomplete="current-password"></label><p id="acErr" class="red" role="alert"></p><button class="btn hl" data-a="login">Anmelden</button><button class="link" data-a="forgot">Passwort vergessen</button>`;
export function kontoPage() {
  const u = store.meta.sync, again = konto.state.status === 'login';
  if (!u) return page('Konto und Abgleich') + `<p>Mit einem Konto siehst du auf Handy und Tablet denselben Plan. Es ist dasselbe wie beim Trainingsbuch und Filmtagebuch.</p>${form}<p class="small mute">Konten gibt es derzeit nur auf Einladung. Nach dem Anmelden liegen deine Prüfungen und dein Plan auch im Online-Speicher von Google. Ohne Konto bleibt alles auf diesem Gerät.</p>`;
  return page('Konto und Abgleich') + `<p>Angemeldet als <b class="any">${esc(u.email)}</b></p><p id="acState" class="${['login', 'error'].includes(konto.state.status) ? 'red' : 'mute'}">${esc(statusText())}</p>${again ? form : '<button class="btn hl" data-a="syncnow">Jetzt abgleichen</button>'}
  <p class="small mute gap">Abgeglichen wird beim Öffnen und nach jeder Änderung, auch später, wenn gerade kein Internet da ist. Wird dasselbe auf zwei Geräten geändert, gilt die neuere Änderung. Timer und Aussehen bleiben je Gerät.</p><button class="link red gap" data-a="logout">Abmelden</button>`;
}
const LOGIN = { offline: 'Kein Internet. Versuch es gleich noch einmal.', TOO_MANY_ATTEMPTS_TRY_LATER: 'Zu viele Versuche. Warte ein paar Minuten.', USER_DISABLED: 'Dieses Konto ist gesperrt.', INVALID_EMAIL: 'Diese E-Mail-Adresse stimmt nicht.', MISSING_PASSWORD: 'Trag dein Passwort ein.' };
const loginErr = c => LOGIN[c] || (/INVALID|EMAIL_NOT_FOUND/.test(c) ? 'E-Mail oder Passwort stimmt nicht.' : `Das hat nicht geklappt (${c}).`);
let joining = null;

/* ---------- Sicherung ---------- */
export function sicherung() {
  const lb = store.meta.lastBackup;
  return page('Sicherung') + `<p>Eine Sicherung ist eine Kopie aller Daten als Datei. Heb sie dort auf, wo du sie wiederfindest, zum Beispiel in deiner Cloud oder als Nachricht an dich selbst.</p><p>Letzte Sicherung: <b>${lb ? fmtD(lb) : 'noch nie'}</b></p>
  <button class="btn hl" data-a="export">Sicherung speichern</button><button class="btn gap" data-a="import">Sicherung einspielen</button><button class="link red far" data-a="reset">Alles löschen</button>`;
}
export const sheetImport = sh => sh.X ? preview(sh) : `<p>Hier geht auch die Sicherung aus der alten Version in Claude.</p><label class="f"><span>Datei</span><input type="file" id="impf"></label><label class="f"><span>Oder den Text einfügen</span><textarea id="impt"></textarea></label><p id="imperr" class="red" role="alert"></p><button class="btn hl" data-a="impread">Weiter</button>`;
function preview({ X }) {
  const s = X.S, t = today(), n = s.exams.filter(e => e.date >= t), old = s.exams.length - n.length, li = [];
  li.push(many(n.length, 'kommende Prüfung', 'kommende Prüfungen') + (old ? ` und ${old} vergangene` : '')); if (s.topics.length) li.push(many(s.topics.length, 'Thema', 'Themen'));
  const free = s.dayEx.filter(x => x.d >= t).length; if (free) li.push(many(free, 'Tag', 'Tage') + ' mit eigener Lernzeit'); if (s.groups.length) li.push(many(s.groups.length, 'Gruppenarbeit', 'Gruppenarbeiten'));
  const done = s.plan ? s.plan.blocks.filter(b => b.done).length : 0; if (done) li.push(many(done, 'erledigter Lernblock', 'erledigte Lernblöcke'));
  return `<p>In dieser Sicherung${X.at ? ' vom ' + new Date(X.at).toLocaleDateString('de-AT') : ''}:</p><ul class="facts">${li.map(x => `<li>${x}</li>`).join('')}</ul>${n.length ? `<div class="sheetlist">${n.sort((a, b) => a.date < b.date ? -1 : 1).map(e => `<div class="row cap"><span>${esc(e.name)}</span><span class="small mute">${fmtD(e.date)}</span></div>`).join('')}</div>` : ''}
  ${S.exams.length ? '<button class="btn hl gap" data-a="impadd">Behalten und ergänzen</button><p class="small mute">Fügt nur hinzu, was hier noch fehlt.</p><button class="btn red" data-a="impall">Alles ersetzen</button><p class="small mute">Was jetzt in der App steht, wird durch die Sicherung ersetzt, auch auf deinen anderen Geräten.</p>' : '<button class="btn hl gap" data-a="impall">Einspielen</button>'}`;
}
async function share(text, name) {
  const android = /Android/i.test(navigator.userAgent), type = android ? 'text/plain' : 'application/json';       // Chrome auf Android teilt keine .json-Dateien
  const file = new File([text], name + (android ? '.txt' : '.json'), { type });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Klausurenkiller' }); return true; } } catch (e) { if (e.name === 'AbortError') return false; }
  const url = URL.createObjectURL(file), a = document.createElement('a'); a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return true;
}
const fresh = () => { if (S.exams.length && !S.plan) calc(); };
export const acts = {
  night: k => { self.NIGHT.set(k); store.setMeta({ night: k }); render(); },
  login: async (k, v, el) => {
    const mail = val('acMail'), pass = document.getElementById('acPass').value, err = t => { const p = $('#acErr'); if (p) p.textContent = t; }; if (!mail || !pass) return err('Trag E-Mail und Passwort ein.');
    err(''); el.disabled = true; el.textContent = 'Meldet an …';
    try { joining = await konto.signIn(mail, pass); $('#acPass').value = ''; if (joining.count && S.exams.length && !store.meta.sync) { ui.sheet = { kind: 'join', n: joining.count }; render(); } else await acts.join(); }
    catch (e) { err(loginErr(e.code || e.name)); }
    if (el.isConnected) { el.disabled = false; el.textContent = 'Anmelden'; }
  },
  join: async () => { const j = joining; joining = null; ui.sheet = null; if (!j) return render(); try { await j.finish(); toast('Angemeldet und abgeglichen.'); if (S.exams.length) ui.tab = 'heute'; } catch (e) { toast(loginErr(e.code || e.name)); } render(); },
  forgot: async () => { const mail = val('acMail'), p = $('#acErr'); if (!mail) { p.textContent = 'Trag zuerst deine E-Mail ein.'; return; } try { await konto.resetPassword(mail); toast('Schau in dein Postfach, auch im Spam-Ordner.'); } catch (e) { p.textContent = loginErr(e.code || e.name); } },
  syncnow: () => konto.run(),
  logout: async () => { await konto.run(); const n = await konto.pending(); await konto.signOut(); render(); toast(n ? 'Abgemeldet. Die letzten Änderungen sind nur auf diesem Gerät.' : 'Abgemeldet. Deine Daten bleiben auf diesem Gerät.'); },
  export: async () => { if (await share(makeBackup(S), 'klausurenkiller-' + today())) { await store.setMeta({ lastBackup: today() }); render(); toast('Sicherung gespeichert.'); } },
  import: () => { ui.sheet = { kind: 'import' }; render(); },
  impread: async () => { const f = $('#impf').files[0], err = t => { $('#imperr').textContent = t; }; try { const txt = f ? await f.text() : val('impt'); if (!txt) return err('Wähl eine Datei oder füg den Text ein.'); ui.sheet = { kind: 'import', X: parseBackup(txt) }; render(); } catch (e) { err('Das ist keine Sicherung vom Klausurenkiller, oder sie ist unvollständig.'); } },
  impall: () => { const { X } = ui.sheet; snap(); setS(X.S); fresh(); ui.sheet = null; ui.tab = 'heute'; save(); scrollTo(0, 0); toast('Eingespielt.', true); },
  impadd: () => { const { X } = ui.sheet; snap(); const r = merge(S, X.S, planStart()); setS(r.S); ui.sheet = null; ui.tab = 'heute'; save(); toast(r.added ? 'Ergänzt.' : 'Es war schon alles da.', true); },
  reset: () => { ui.sheet = { kind: 'reset' }; render(); },
  doreset: () => { if (val('rst').toUpperCase() !== 'LÖSCHEN') return toast('Tipp zuerst LÖSCHEN ins Feld.'); snap(); setS(empty()); ui.sheet = null; ui.tab = 'heute'; save(); toast('Alles gelöscht.', true); },
};
export const sheetJoin = sh => `<p>Auf diesem Gerät: <b>${many(S.exams.length, 'Prüfung', 'Prüfungen')}</b><br>Im Konto: <b>${many(sh.n, 'Prüfung', 'Prüfungen')}</b></p><p>Beides wird zusammengeführt. Gibt es denselben Eintrag zweimal, gilt der neuere.</p><button class="btn hl" data-a="join">Zusammenführen</button>`;
export const sheetReset = sync => `<p>Prüfungen, Themen, Plan und Gruppenarbeiten werden gelöscht${sync ? ', <b>auch auf deinen anderen Geräten</b>' : ''}. Speicher vorher eine Sicherung.</p><label class="f"><span>Zur Bestätigung LÖSCHEN tippen</span><input type="text" id="rst" autocomplete="off"></label><button class="btn red" data-a="doreset">Alles löschen</button>`;
