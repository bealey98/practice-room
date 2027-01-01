// Prepare a release: node tools/release.mjs [version]   (default: the next number)
// Writes the version into js/core.js and builds sw.js with a hash of every file the app needs.
// node tools/release.mjs --check   fails if sw.js doesn't match the files (used by the automatic checks)
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), at = f => path.join(root, f), read = f => fs.readFileSync(at(f), 'utf8');
const check = process.argv.includes('--check'), core = read('js/core.js'), now = +/const VERSION = (\d+);/.exec(core)[1];
const v = check ? now : +(process.argv[2] || now + 1);
if (!check) fs.writeFileSync(at('js/core.js'), core.replace(/const VERSION = \d+;/, `const VERSION = ${v};`));
const list = ['index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', ...['css', 'figures', 'fonts', 'js'].flatMap(d => fs.readdirSync(at(d)).sort().map(f => d + '/' + f)), ...fs.readdirSync(at('samples')).sort().map(f => 'samples/' + f)];
const missing = [...read('index.html').matchAll(/<(?:script src|link rel="stylesheet" href)="([^"]+)"/g)].map(m => m[1]).filter(f => !list.includes(f));
if (missing.length) { console.error('index.html asks for files that do not exist:', missing); process.exit(1); }
const files = Object.fromEntries(list.map(f => [f, crypto.createHash('sha256').update(fs.readFileSync(at(f))).digest('hex').slice(0, 16)]));
const sw = read('tools/sw.template.js').replace(/^\/\* Practice Room service worker\./, '/* Practice Room service worker.').replace('__VERSION__', v).replace('__FILES__', JSON.stringify(files, null, 1));
if (check) { if (read('sw.js') !== sw) { console.error('sw.js is out of date: run node tools/release.mjs ' + now); process.exit(1); } console.log('sw.js matches version ' + now); }
else { fs.writeFileSync(at('sw.js'), sw); console.log('Version ' + v + ', ' + list.length + ' files'); }
