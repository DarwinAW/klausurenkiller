// Gemeinsames für die Prüfungen im Browser: Webserver, nachgebauter Online-Speicher, simulierte Geräte. Nur erfundene Daten.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
export const root = join(dirname(fileURLToPath(import.meta.url)), '..'), real = !!process.env.ECHT, shots = process.argv[2];
export const MAIL = process.env.MAIL || 'probe@example.com', PASS = process.env.PASS || 'geheim-erfunden';
const TYPE = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
export const over = {};                                   // Dateien überschreiben, z. B. eine neue Versionsnummer
const srv = createServer(async (q, a) => { try { const p = new URL(q.url, 'http://x').pathname.replace('/klausurenkiller', ''), f = p.endsWith('/') ? p + 'index.html' : p, d = over[f] || await readFile(join(root, f)); a.setHeader('content-type', TYPE[extname(f)] || 'text/plain'); a.setHeader('cache-control', 'no-store'); a.end(d); } catch (e) { a.statusCode = 404; a.end(); } }).listen(0);
await new Promise(r => srv.on('listening', r));
export const URL0 = `http://localhost:${srv.address().port}/klausurenkiller/`;
let bad = 0; export const ok = (n, c, i = '') => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + n, c ? '' : i); };

/* Nachbau: Anmeldung, commit und runQuery mit Serverzeit */
export const cloud = { DB: new Map(), revoked: false, deny: false, writes: 0 }; let clock = Date.now();
export async function fake(route) {
  const q = route.request(), u = new URL(q.url()), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  const send = (o, status = 200) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(o) }), err = (code, message, status) => send({ error: { code, message, status } }, code);
  if (u.host.startsWith('identity')) { const b = q.postDataJSON(); return b.email === MAIL && b.password === PASS ? send({ idToken: 'id', localId: 'u1', email: MAIL, refreshToken: 'r', expiresIn: '3600' }) : err(400, 'INVALID_LOGIN_CREDENTIALS'); }
  if (u.host.startsWith('securetoken')) return cloud.revoked ? err(400, 'TOKEN_EXPIRED', 'INVALID_ARGUMENT') : send({ id_token: 'id', refresh_token: 'r', user_id: 'u1', expires_in: '3600' });
  if (q.headers().authorization !== 'Bearer id') return err(401, 'Missing auth.', 'UNAUTHENTICATED');
  if (cloud.deny) return err(429, 'Quota exceeded.', 'RESOURCE_EXHAUSTED');
  const b = q.postDataJSON(); clock = Math.max(clock + 1, Date.now());
  if (u.pathname.endsWith(':commit')) { for (const w of b.writes) { cloud.writes++; cloud.DB.set(w.update.name, { name: w.update.name, fields: { ...w.update.fields, at: { timestampValue: new Date(clock).toISOString() } } }); } return send({}); }
  const w = b.structuredQuery.where, from = w ? w.fieldFilter.value.timestampValue : '';
  const rows = [...cloud.DB.values()].filter(d => d.fields.at.timestampValue >= from).sort((x, y) => x.fields.at.timestampValue < y.fields.at.timestampValue ? -1 : 1);
  return send(rows.length ? rows.map(document => ({ document })) : [{ readTime: 'x' }]);
}
const browser = await chromium.launch(real && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost' } } : {});
export async function device(name, o = {}) {
  const c = await browser.newContext({ viewport: { width: 393, height: 780 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'de-AT', timezoneId: 'Europe/Vienna', serviceWorkers: 'block', ignoreHTTPSErrors: real, acceptDownloads: true, ...o });
  if (!real) await c.route(/googleapis\.com/, fake);
  const g = await c.newPage(); g.errs = []; g.setDefaultTimeout(real ? 25000 : 6000);
  g.on('pageerror', e => g.errs.push(String(e))); g.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && g.errs.push(m.text()));
  await g.goto(URL0); await g.waitForSelector('html[data-ready]'); g.name = name; g.ctx = c; return g;
}
export const shot = async (g, n) => { if (shots) { await g.waitForTimeout(250); await g.screenshot({ path: `${shots}/${g.name}-${n}.png` }); } };
export const tap = (g, sel) => g.locator(sel).first().tap();
export const state = g => g.evaluate(async () => JSON.parse(JSON.stringify((await import('./js/core.js')).S)));
export const saved = g => g.waitForFunction(async () => { const s = await import('./js/store.js'); await s.flush(); return !s.state.saving && !s.state.err; });
export async function reload(g) { await saved(g); await g.reload(); await g.waitForSelector('html[data-ready]'); }
export const day = n => { const d = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Vienna' }) + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Prüfung über das Formular eintragen
export async function addExam(g, name, d, o = {}) {
  if (!await g.locator('[data-a=exnew]').count()) await tap(g, '#tabs [data-k=faecher]');
  await tap(g, '[data-a=exnew]'); await g.fill('#x_name', name); await g.fill('#x_date', d); if (o.time) await g.fill('#x_time', o.time); if (o.end) await g.fill('#x_end', o.end);
  if (o.diff) await tap(g, `[data-a=xdiff][data-k="${o.diff}"]`); if (o.imp) await tap(g, `[data-a=ximp][data-k="${o.imp}"]`);
  await tap(g, '.sh [data-a=xmain]'); if (o.stop) return; await g.locator('.facts').waitFor(); await tap(g, '.sh [data-a=xmain]'); await g.locator('.sheet').waitFor({ state: 'detached' });
}
export async function end(msg) { await browser.close(); srv.close(); console.log(bad ? bad + ' Fehler' : '✓ ' + msg); process.exit(bad ? 1 : 0); }
