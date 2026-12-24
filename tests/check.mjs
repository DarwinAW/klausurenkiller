// Schnelle Prüfung ohne Browser: node tests/check.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), read = f => readFileSync(join(root, f), 'utf8');
let bad = 0; const no = m => { bad++; console.error('✗ ' + m); };
const files = []; (function walk(d) { for (const n of readdirSync(d)) { if (n.startsWith('.') || n === 'node_modules') continue; const p = join(d, n); statSync(p).isDirectory() ? walk(p) : files.push(relative(root, p)); } })(root);

// 1. Alle App-Dateien sind für den Offline-Betrieb gelistet
const list = [...read('sw.js').matchAll(/'((?:css|js|fonts|icons|img)\/[^']+|manifest\.webmanifest)'/g)].map(m => m[1]), app = files.filter(f => /^(css|js|fonts|icons|img)\//.test(f) && !f.endsWith('.txt'));
for (const f of app) if (!list.includes(f)) no('nicht offline verfügbar: ' + f);
for (const f of list) if (!files.includes(f)) no('gibt es nicht: ' + f);
// 2. Keine externen Adressen, keine Datendateien, keine style-Attribute (von der Seite gesperrt)
for (const f of files.filter(f => /\.(js|css|html|webmanifest)$/.test(f))) if (f !== 'js/cloud.js' && (read(f).match(/https?:\/\/[^\s;"]+/g) || []).some(u => f !== 'index.html' || !/^https:\/\/(identitytoolkit|securetoken|firestore)\.googleapis\.com$/.test(u))) no('externe Adresse in ' + f);
for (const f of files.filter(f => f !== 'package.json')) if (/\.(json|csv|pdf|xlsx|zip|txt)$/i.test(f) && f !== 'fonts/LICENSES.txt' || /sicherung|backup/i.test(f)) no('Datendatei im Repository: ' + f);
for (const f of files.filter(f => /^js\/|index/.test(f))) if (/\sstyle="/.test(read(f))) no('style-Attribut in ' + f);
// 3. Eigene Namen, weil andere Apps unter derselben Adresse laufen
if (JSON.parse(read('manifest.webmanifest')).id !== '/klausurenkiller/') no('Kennung der App');
if (!/DB_NAME = 'klausurenkiller'/.test(read('js/store.js')) || !/KEY = 'klausurenkiller-/.test(read('js/theme.js')) || !/PREFIX = 'klausurenkiller-'/.test(read('sw.js')) || !/SPACE = 'klausuren'/.test(read('js/cloud.js'))) no('Speichernamen');
for (const f of files.filter(f => /^js\/.*\.js$/.test(f) && !/store|theme/.test(f))) if (/localStorage|indexedDB/.test(read(f))) no('Speicherzugriff außerhalb von store.js: ' + f);
// 4. Jeder Knopf hat eine Aktion
const code = files.filter(f => /^js\/|index/.test(f)).map(read).join('\n'), acts = new Set([...code.matchAll(/data-a="(\w+)"|\b(?:step|seg|x|del)\('(\w+)'/g)].map(m => m[1] || m[2]));
for (const a of acts) if (!new RegExp(`[\\s{,]${a}: `).test(code)) no('Knopf ohne Aktion: ' + a);
// 5. Kontraste in Hell und Dunkel
const css = read('css/app.css'), vars = s => Object.fromEntries([...s.matchAll(/--(\w+):(#[0-9A-Fa-f]{6})/g)].map(m => [m[1], m[2]])), light = vars(css.slice(css.indexOf(':root{'), css.indexOf('html[data-night'))), dark = { ...light, ...vars(css.slice(css.indexOf('html[data-night'), css.indexOf('*{box-sizing'))) };
const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((s, c, i) => s + c * [.2126, .7152, .0722][i], 0), ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
for (const [n, c] of [['hell', light], ['dunkel', dark]]) for (const p of 'ink/paper ink/paper2 ink/paper3 ink/sky mute/paper mute/paper2 mute/sky mute/paper3 redt/paper redt/paper2 hlink/hl paper/ink title/paper pen/sky'.split(' ')) { const [a, b] = p.split('/'), r = ratio(c[a], c[b]); if (!(r >= 4.5)) no(`${n}: ${p} nur ${r.toFixed(2)}`); }
console.log(bad ? bad + ' Fehler' : `✓ alles in Ordnung (${app.length} Dateien, ${acts.size} Aktionen)`); process.exit(bad ? 1 : 0);
