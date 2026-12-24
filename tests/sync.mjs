// Zwei Geräte mit nachgebautem Online-Speicher und erfundenen Daten: node tests/sync.mjs [Ordner für Bilder]
// Gegen das echte Firebase: ECHT=1 MAIL=… PASS=… node tests/sync.mjs (nur mit einem Testkonto)
import { device, ok, shot, tap, state, day, addExam, end, cloud, fake, real, MAIL, PASS, saved } from './geraete.mjs';
const status = g => g.evaluate(async () => (await import('./js/sync.js')).state.status), sync = async g => { await saved(g); await g.evaluate(async () => (await import('./js/sync.js')).run()); return status(g); };
const both = async () => { for (const g of [A, B, A, B]) await sync(g); };
const change = async (g, f, x) => { await g.evaluate(async ([c, x]) => { const m = await import('./js/core.js'), P = await import('./js/plan.js'); CHANGES[c](m, P, x); await m.commit(); m.render(); }, [f, x]); await saved(g); };
const install = g => g.evaluate(() => { window.CHANGES = {
  name: (m, P, [i, n]) => { m.S.exams[i].name = n; }, day: (m, P, [i, d]) => { m.S.exams[i].date = d; m.calc(); }, check: (m, P, n) => { m.S.plan.blocks.filter(b => !b.done && !b.dropped).slice(0, n).forEach(b => P.checkBlock(m.S, b, m.today(), true)); },
  add: (m, P, [id, d]) => { m.S.exams.push({ id, subj: id, name: 'Fach ' + id, date: d, time: '', imp: 2, diff: 2, budget: '', doneBy: '' }); m.calc(); }, del: (m, P, id) => { m.S.exams = m.S.exams.filter(e => e.id !== id); m.calc(); }, cap: (m, P, h) => { m.S.settings.cap[1] = h; m.calc(); } }; });
const dump = async g => { const S = await state(g), f = x => JSON.stringify(x, (k, v) => Array.isArray(v) ? v.map(y => JSON.stringify(y, Object.keys(y || {}).sort())).sort() : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort()) : v); return f(S); };
const same = async () => await dump(A) === await dump(B);
async function login(g, pass = PASS) { await tap(g, '#gear'); await tap(g, '[data-k=konto]'); await g.fill('#acMail', MAIL); await g.fill('#acPass', pass); await tap(g, '[data-a=login]'); }
const inside = g => g.locator('[data-a=logout], #tabs .on[data-k=heute]').first().waitFor();
const tag = 't' + Date.now().toString(36);

const A = await device('handy'), B = await device('tablet', { viewport: { width: 820, height: 1180 } }); await install(A); await install(B); await shot(B, '01-start');
await addExam(A, 'Statistik ' + tag, day(30), { diff: 3 }); await addExam(A, 'Marketing', day(31), { time: '10:00' });
await login(A, 'falsches-passwort'); await A.waitForFunction(() => document.querySelector('#acErr').textContent); ok('Falsches Passwort wird erklärt', /stimmt nicht/.test(await A.locator('#acErr').innerText()));
await A.fill('#acPass', PASS); await tap(A, '[data-a=login]');
if (real) { await A.waitForTimeout(3000); if (await A.locator('[data-a=join]').count()) await tap(A, '[data-a=join]'); } await inside(A); await sync(A); ok('Handy angemeldet', await status(A) === 'ok', await status(A));
await tap(B, '[data-a=tab][data-k=konto]'); await shot(B, '02-konto'); await B.fill('#acMail', MAIL); await B.fill('#acPass', PASS); await tap(B, '[data-a=login]'); await inside(B); await sync(B); ok('Tablet übernimmt alles, ohne zu fragen', await same() && (await state(B)).exams.length >= 2); await shot(B, '03-heute'); await tap(B, '#tabs [data-k=plan]'); await B.locator('details[data-dk=ov] summary').tap(); await shot(B, '04-plan'); await tap(B, '#tabs [data-k=faecher]'); await shot(B, '05-faecher');

await change(B, 'check', 2); await both(); ok('Erledigtes kommt an', (await state(A)).plan.blocks.filter(b => b.done).length === 2 && await same());
await addExam(B, 'Chemie', day(33)); await both(); ok('Neue Prüfung vom Tablet, Plan gleich', (await state(A)).exams.length === (await state(B)).exams.length && (await state(A)).exams.some(e => e.name === 'Chemie') && await same());
await A.ctx.setOffline(true); if (!real) { await A.ctx.unroute(/googleapis/); await A.ctx.route(/googleapis/, r => r.abort()); }
await change(A, 'add', ['aa' + tag, day(35)]); await change(A, 'check', 1); await change(B, 'check', 1); await change(B, 'add', ['bb' + tag, day(36)]); await change(B, 'cap', 5); ok('Ohne Internet: gespeichert', await sync(A) === 'offline'); await shot(A, '06-offline'); await sync(B);
if (!real) { await A.ctx.unroute(/googleapis/); await A.ctx.route(/googleapis\.com/, fake); } await A.ctx.setOffline(false); await both();
let S = await state(A); ok('Beide offline geändert: nichts verloren, Plan passt zu allen Prüfungen', S.exams.filter(e => e.id.endsWith(tag)).length === 2 && S.plan.blocks.filter(b => b.done).length >= 3 && S.exams.filter(e => e.id.endsWith(tag)).every(e => S.plan.blocks.some(b => b.ex === e.id)) && S.settings.cap[1] === 5 && await same(), [S.exams.length, S.plan.blocks.filter(b => b.done).length, await same()]);
await change(B, 'name', [0, 'Tablet']); await A.waitForTimeout(20); await change(A, 'name', [0, 'Handy']); await both(); ok('Dasselbe geändert: die neuere Änderung gilt', (await state(B)).exams[0].name === 'Handy' && await same());
await change(A, 'del', 'aa' + tag); await both(); ok('Löschen kommt an', !(await state(B)).exams.some(e => e.id === 'aa' + tag) && await same());
await tap(B, '[data-a=exnew]'); await B.fill('#x_name', 'Halb getippt'); await change(A, 'cap', 4.5); await sync(A); await sync(B); ok('Beim Tippen bleibt das Formular stehen', await B.inputValue('#x_name') === 'Halb getippt' && (await state(B)).settings.cap[1] === 4.5); await tap(B, '.sheet .x');

if (!real) {
  await both(); const w = cloud.writes; await both(); ok('Ohne Änderung wird nichts geschrieben', cloud.writes === w, cloud.writes - w);
  cloud.deny = true; await sync(A); ok('Grenze erreicht: sichtbar gemeldet', /nochmal/.test(await A.locator('#sync').innerText())); cloud.deny = false; await sync(A);
  cloud.revoked = true; await A.reload(); await A.waitForSelector('html[data-ready]'); await install(A); await sync(A); ok('Abgelaufene Anmeldung: Hinweis', /Neu anmelden/.test(await A.locator('#sync').innerText())); cloud.revoked = false; await sync(A);
  await tap(B, '#gear'); await tap(B, '[data-k=konto]'); await tap(B, '[data-a=logout]'); await B.locator('[data-a=login]').waitFor(); const m = cloud.writes; await change(B, 'add', ['nur' + tag, day(40)]); await B.waitForTimeout(1100); ok('Nach dem Abmelden geht nichts mehr hinaus', cloud.writes === m);
  await login(B); await B.locator('[data-a=join]').waitFor(); await shot(B, '07-zusammenfuehren'); await tap(B, '[data-a=join]'); await inside(B); await both(); ok('Wieder angemeldet: zusammengeführt', (await state(A)).exams.some(e => e.id === 'nur' + tag) && await same());
} else { await A.evaluate(async () => { const m = await import('./js/core.js'), s = await import('./js/state.js'); m.setS(s.empty()); await m.commit(); }); await both(); ok('Testdaten wieder gelöscht', !(await state(B)).exams.length); }
ok('Keine Fehler in der App', !A.errs.length && !B.errs.length, [A.errs, B.errs]);
await end('Abgleich in Ordnung');
