// The app in a real browser (Chromium), with a silent microphone and simulated playing.
import { chromium } from 'playwright'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), site = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-'));
fs.cpSync(root, site, { recursive: true, filter: f => !/node_modules|\.git$/.test(f) });
const types = { js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', html: 'text/html', png: 'image/png', mp3: 'audio/mpeg', webmanifest: 'application/manifest+json' };
const server = http.createServer((q, r) => { const f = path.join(site, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': types[f.split('.').pop()] || 'text/plain' }); r.end(b); } }); });
await new Promise(res => server.listen(0, res)); const U = `http://localhost:${server.address().port}/`;
const wav = path.join(site, 'silent.wav'); { const n = 48000 * 20 * 2, b = Buffer.alloc(44 + n); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(48000, 24); b.writeUInt32LE(96000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n, 40); fs.writeFileSync(wav, b); }
const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + wav, '--autoplay-policy=no-user-gesture-required'] });
const errors = []; let failed = 0; const only = process.argv[2];
const ok = (c, m, x) => { if (!c) throw new Error(m + (x === undefined ? '' : ': ' + JSON.stringify(x))); };
const KEY = 'practice-room.v2', V32 = fs.readFileSync(path.join(root, 'tests/fixtures/state-v32.json'), 'utf8');
async function test(name, fn) { if (only && !name.includes(only)) return; const n = errors.length; try { await fn(); ok(errors.length === n, 'page errors', errors.slice(n)); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message.split("\n").slice(0, 14).join('\n     ')); } }
async function open({ date = '2026-12-21T15:00:00Z', seed = V32, viewport = { width: 1280, height: 800 }, sw = false } = {}) {
  const c = await browser.newContext({ viewport, serviceWorkers: sw ? 'allow' : 'block', acceptDownloads: true }); await c.grantPermissions(['microphone']);
  const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); if (!sw) { await p.clock.install({ time: new Date(date) }); await p.clock.resume(); }
  if (seed) await p.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, seed]);
  await p.goto(U); await p.waitForFunction(() => window.__app); return p;
}
const step = (p, kind, n = 0) => p.evaluate(([k, n]) => { const s = __app.state; s.day.tuned = true; s.day.idx = s.steps.map((x, i) => x.kind === k ? i : -1).filter(i => i >= 0)[n]; __app.go('practice'); }, [kind, n]);
const quietMic = async p => { await p.evaluate(() => Audio2.Mic.start()); await p.evaluate(() => { Audio2.Mic._tick = () => {}; }); };
// play notes (midi numbers) into the app as readings; resolves when the run's result shows
const playRun = (p, o = {}) => p.evaluate(({ dur, bend }) => new Promise(res => {
  const T = __app.paGuide.notes.map(n => n.tgt), cx = Audio2.getCtx(), t0 = cx.currentTime + 0.3; let prev = null;
  const iv = setInterval(() => {
    const now = cx.currentTime, x = now - t0, k = Math.floor(x / dur), w = x - k * dur; let m = null;
    if (x >= 0 && k < T.length) { m = w < 0.012 ? null : T[k] + (bend && bend[k] ? bend[k] / 100 : 0); if (m != null && prev != null && Math.abs(m - prev) > 0.6) { prev = m; m = null; } else prev = m; }
    __app.live.push({ t: now, midi: m, rms: m == null ? 0.0002 : 0.05, clarity: 0.95 });
    const txt = document.querySelector('#pa-res').textContent; if (x > 1 && !/Note \d+ of|Start when/.test(txt)) { clearInterval(iv); res(txt); }
  }, 16);
}), { dur: 0.3, ...o });

await test('data from an older version is brought up to date', async () => {
  const p = await open(), r = await p.evaluate(() => { const s = __app.state; return { n: s.sessions.map(x => x.name), sat: s.sessions[1].days, total: s.steps.reduce((a, x) => a + x.min, 0), ramp: s.metro.ramp.step, prev: !!localStorage.getItem('practice-room.v2.prev') }; });
  ok(r.n.join() === 'Full routine,Saturday' && r.sat[0] === 6 && r.total === 138 && r.ramp === 5 && r.prev, 'state', r); await p.context().close();
});
await test('the first screen sets up a routine, on tablet and phone', async () => {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 800 }]) {
    const p = await open({ seed: null, viewport }); await p.click('[data-l=early]'); await p.click('#pp-t [data-v="60"]'); await p.click('#pp-ok'); await p.click('#tu-go');
    for (const k of ['scales', 'fingers', 'sight', 'pieces', 'study', 'tone']) { await step(p, k); await p.waitForTimeout(80); }
    await p.reload(); await p.waitForFunction(() => window.__app); ok(!(await p.$('#wl-p')), 'asked twice'); await p.context().close();
  }
});
await test('piece notes: add, edit, remove, undo', async () => {
  const p = await open(); await step(p, 'pieces'); await p.click('#nt-add'); await p.keyboard.type('Bars 24–32'); await p.keyboard.press('Enter'); await p.keyboard.type('half');
  await p.evaluate(() => __app.render()); ok(await p.inputValue('.note-in') === 'half', 'draft lost'); await p.click('[data-x]');
  await p.click('.notes [data-del]'); ok((await p.$$('.notes li')).length === 1, 'remove'); await p.click('.toast-act'); ok((await p.$$('.notes li')).length === 2, 'undo'); await p.context().close();
});
await test('a timed run is followed, graded, logged and (if asked) recorded', async () => {
  const p = await open(); await p.evaluate(() => { const s = __app.state; s.day.coreAB = 'A'; s.day.checked = new Proxy({}, { get: () => true }); s.settings.keepClips = true; s.settings.signs = true; }); await step(p, 'scales'); await quietMic(p);
  await p.click('#pa-go'); await p.waitForFunction(() => __app.paGuide); const txt = await playRun(p, { bend: { 4: 20 } }); ok(/Distinction|Merit/.test(txt) && /28 in tune · 1 a little off/.test(txt), 'result', txt);
  ok((await p.$$eval('.sign-mark', e => e.map(x => x.textContent).join())) === '▲', 'sign'); await p.waitForTimeout(400);
  const md = await p.evaluate(() => __app.markingData()); ok(md.traces.length === 1 && md.traces[0].frames.m.length > 300 && md.traces[0].mark.grade && md.traces[0].targets.length === 29, 'marking data');
  fs.writeFileSync(path.join(site, 'marking.json'), JSON.stringify(md)); const again = execFileSync('node', [path.join(root, 'tools/remark.mjs'), path.join(site, 'marking.json')], { encoding: 'utf8' }); ok(/1 runs? re-marked/.test(again) && /1 of 1 kept the same grade/.test(again), 're-mark', again);
  const r = await p.evaluate(async () => { const log = await __app.db('log'), c = await __app.db('clips'); return { run: log.filter(x => x.kind === 'run').length, clip: c.length, size: c[0] && c[0].size, notes: c[0] && c[0].meta.result.notes.length }; }); ok(r.run === 1 && r.clip === 1 && r.size > 500 && r.notes === 29, 'stored', r);
  await p.context().close();
});
await test('a Check run finishes, is compared with last time cold, and trouble spots name the step', async () => {
  const p = await open(); const key = 'D|major|1|4';
  await p.evaluate(k => { const s = __app.state; s.settings.traceTuning = 'et'; s.scaleList.find(x => x.type === 'major').oct = 1; s.day.coreAB = 'A'; s.cold = { [k]: [{ day: '2026-12-18', pct: 60, err: 14 }] };
    // F♯ → G: always narrow; A → B: all over the place
    s.scaleStats[k] = { runs: [0, 1, 2, 3, 4].map(r => ({ t: 1, kind: 'run', dev: Array.from({ length: 15 }, (_, i) => i === 3 ? -18 : i === 5 ? [25, -20, 22, -24, 18][r] : 0), settle: null, gap: null })) }; }, key);
  await step(p, 'scales'); const texts = await p.evaluate(() => __app.spots()); ok(texts.some(t => /F♯ → G comes out too narrow, by about 18¢/.test(t)) && texts.some(t => /A → B varies: from 24¢ too low to 25¢ too high/.test(t)), 'spots', texts);
  await quietMic(p); await p.click('#pa-go');
  const txt = await p.evaluate(() => new Promise(res => { const cx = Audio2.getCtx(), t0 = cx.currentTime; let i0 = -1, since = 0; const iv = setInterval(() => { const now = cx.currentTime, i = [...document.querySelectorAll('#sc-score .abcjs-note')].findIndex(e => e.classList.contains('pa-cur')); if (i !== i0) { i0 = i; since = now; } const e = Audio2.Mic.expect, m = i >= 0 && now - since > 0.1 && e ? e[0] : null; __app.live.push({ t: now, midi: m, rms: m ? 0.05 : 0.0002, clarity: 0.95 }); const x = document.querySelector('#pa-res').textContent; if (/done/.test(x) || now - t0 > 40) { clearInterval(iv); res(x); } }, 16); }));
  ok(/15 of 15/.test(txt) && /Cold: 100% in tune, 60% last time \(3 days ago\), your best yet/.test(txt), 'result', txt); await p.waitForTimeout(300);
  const md = await p.evaluate(() => __app.markingData()); ok(md.traces.length === 1 && md.traces[0].kind === 'check' && md.traces[0].frames.t.length > 200, 'readings kept'); await p.context().close();
});
await test('today’s drill comes from the worst trouble spot, and can be finished', async () => {
  const p = await open(); await p.evaluate(() => { __app.state.settings.traceTuning = 'et'; }); await step(p, 'scalevar'); const d = await p.evaluate(() => __app.state.day.svDrill); ok(d.type === 'melodic' && d.land === 9, 'drill', d); await quietMic(p); await p.click('[data-st=drill]');
  ok(await p.evaluate(() => new Promise(res => { const cx = Audio2.getCtx(), t0 = cx.currentTime; let i0 = -2, since = 0; const iv = setInterval(() => { const now = cx.currentTime, els = [...document.querySelectorAll('#sc-score .abcjs-note')], i = els.findIndex(e => e.classList.contains('pa-cur')); if (i !== i0) { i0 = i; since = now; } const e = Audio2.Mic.expect, m = i >= 0 && now - since > 0.2 && e ? e[0] : null; __app.live.push({ t: now, midi: m, rms: m ? 0.05 : 0.0002, clarity: 0.95 }); if (__app.state.day.svDrill.done.drill || now - t0 > 25) { clearInterval(iv); res(!!__app.state.day.svDrill.done.drill); } }, 16); })), 'not completed'); await p.context().close();
});
await test('the trace names notes as the scale does, in every key', async () => {
  const p = await open(); await p.evaluate(() => { const s = __app.state; s.day.tuned = true; s.sessions[0].steps.forEach(x => { delete x.split; delete x.scaleTypes; }); s.scaleList.forEach(x => { x.on = true; }); }); await step(p, 'scales');
  const r = await p.evaluate(() => { const s = __app.state, bad = [], seen = {}; let n = 0;
    for (const k of ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F']) { s.settings.keyOfWeek = k; __app.scaleItems().forEach((it, i) => { if (it.type === 'chromatic') return;
      s.day.scales.i = i; const L = window.practiceContext(s.steps[s.day.idx]).lanes(), name = window.laneInfo(L.tonic, L.mode, L.type).name;
      __app.getScale(it.tonic, it.type, it.oct, it.start).notes.forEach(x => { n++; const w = 'CDEFGAB'[x.li] + (x.acc > 0 ? '♯'.repeat(x.acc) : '♭'.repeat(-x.acc)); if (name(((x.midi % 12) + 12) % 12) !== w) bad.push(`${it.label}: ${w} shown as ${name(x.midi % 12)}`); });
      if (k === 'C' && it.type === 'arpDim7') seen.dim = name(6); if (k === 'G' && it.type === 'harmonic') seen.harm = name(6); }); }
    return { n, bad: [...new Set(bad)].slice(0, 8), seen }; });
  ok(r.n > 1500 && !r.bad.length && r.seen.dim === 'G♭' && r.seen.harm === 'F♯', 'names', r); await p.context().close();
});
await test('a variation is followed through the turn at the top, graded, and its Check run passes the repeats', async () => {
  const p = await open(); await p.evaluate(() => { const s = __app.state; s.settings.traceTuning = 'et'; s.day.svPat = '3rds'; s.day.checked = new Proxy({}, { get: () => true }); s.sv.scales.major.oct = 1; }); await step(p, 'scalevar'); await p.click('.check li:nth-child(2)'); await quietMic(p);
  ok((await p.$$('#sc-score .abcjs-note')).length === 26, 'notes'); await p.click('#pa-go'); await p.waitForFunction(() => __app.paGuide);
  const r = await p.evaluate(() => new Promise(res => { const it = __app.scaleItems()[1], D = __app.getScale(it.tonic, it.type, it.oct, it.start, it.pat), cx = Audio2.getCtx(), t0 = cx.currentTime + 0.3, q = 0.32, seen = [], ev = []; let t = 0, late = 0; D.notes.forEach((n, i) => { const d = (n.len || 1) * q; ev.push([t, t + d, n.midi, i]); t += d; });
    const iv = setInterval(() => { const now = cx.currentTime, x = now - t0, e = ev.find(v => x >= v[0] && x < v[1]); __app.live.push({ t: now, midi: e && x - e[0] > 0.012 ? e[2] : null, rms: e ? 0.05 : 0.0002, clarity: 0.95 }); const txt = document.querySelector('#pa-res').textContent, m = /Note (\d+) of/.exec(txt); if (m && seen[seen.length - 1] !== +m[1]) seen.push(+m[1]); if (m && e && x - e[0] > 0.25) late = Math.max(late, Math.abs(e[3] + 1 - m[1])); if (x > 1 && !m && !/Start when/.test(txt)) { clearInterval(iv); res({ txt, seen, late }); } }, 16); }));
  ok(/Distinction/.test(r.txt) && r.seen.every((n, i) => n === i + 1) && r.seen.length >= 25 && r.late <= 1, 'run', r);
  await p.evaluate(() => { __app.state.day.checked = {}; __app.render(); }); await p.click('#pa-go');
  const c = await p.evaluate(() => new Promise(res => { const cx = Audio2.getCtx(), t0 = cx.currentTime; let i0 = -1, since = 0; const iv = setInterval(() => { const now = cx.currentTime, i = [...document.querySelectorAll('#sc-score .abcjs-note')].findIndex(e => e.classList.contains('pa-cur')); if (i !== i0) { i0 = i; since = now; } const e = Audio2.Mic.expect, m = i >= 0 && now - since > 0.1 && e ? e[0] : null; __app.live.push({ t: now, midi: m, rms: m ? 0.05 : 0.0002, clarity: 0.95 }); const x = document.querySelector('#pa-res').textContent; if (/done/.test(x) || now - t0 > 45) { clearInterval(iv); res(x); } }, 16); })); ok(/23 of 23/.test(c), 'check', c); await p.context().close();
});
await test('saved variation history and fingerings move with their notes', async () => {
  const s = JSON.parse(V32); s.scaleStats['D|major|2|4|3rds'] = { runs: [{ t: 1, kind: 'run', dev: Array.from({ length: 50 }, (_, i) => i), settle: null, gap: null }] }; s.fing = s.fing || {}; s.fing.ov = { 'D|major|2|4|3rds': { 5: { s: 1, f: 2 }, 26: { s: 3, f: 3 } } };
  const p = await open({ seed: JSON.stringify(s) }), r = await p.evaluate(() => { const s = __app.state, D = __app.getScale('D', 'major', 2, 4, '3rds'); return { n: D.notes.length, dev: s.scaleStats[D.skey].runs[0].dev, ov: Object.keys(s.fing.ov[D.skey]).join(), at: 'CDEFGAB'[D.notes[29].li] }; });
  ok(r.n === 54 && r.dev.length === 54 && r.dev[25] === 25 && r.dev[27] === null && r.dev[29] === 26 && r.dev[53] === null && r.ov === '5,29' && r.at === 'C', 'moved', r); await p.context().close();
});
await test('scale variations keep their own octaves', async () => {
  const p = await open(), pick = async o => { await p.click('#m-scales .more'); await p.click(`[data-k=oct] [data-v="${o}"]`); }, title = () => p.innerText('.navrow b');
  await p.evaluate(() => { __app.state.day.coreAB = 'A'; __app.state.day.svPat = '3rds'; }); await step(p, 'scalevar'); await p.click('.check li:nth-child(2)'); ok(/2 oct/.test(await title()), 'start', await title()); await pick(1); ok(/1 oct/.test(await title()), 'changed', await title());
  await step(p, 'scales'); ok(/2 oct/.test(await title()), 'main scale moved too', await title()); await pick(3); ok(/3 oct/.test(await title()), 'main', await title());
  await step(p, 'scalevar'); ok(/1 oct/.test(await title()), 'variation moved too', await title()); await p.reload(); await p.waitForFunction(() => window.__app); ok(await p.evaluate(() => __app.state.sv.scales.major.oct) === 1, 'kept'); await p.context().close();
});
await test('the main piece has 35 minutes; scale variations are a drill and one variation, half major and half minor', async () => {
  let p = await open(); const m = await p.evaluate(() => __app.state.sessions[0].steps.map(x => x.name + ' ' + x.min).join()); await p.context().close();
  ok(m === 'Open strings and tone 8,Shifting 10,Vibrato 5,Finger work 10,Core scales and arpeggios 25,Main piece 35,Scale variations 15,Sight-reading 10,Études 20,Older pieces 15', 'minutes', m);
  let seed = V32; const got = []; for (const d of [21, 22, 23, 24, 25, 28, 29, 30]) { p = await open({ date: `2026-12-${d}T15:00:00Z`, seed }); await step(p, 'scalevar'); const o = await p.evaluate(() => { const s = __app.state; s.steps.forEach(x => { s.day.prog[x.id] = { el: 600, done: false }; }); return [__app.scaleItems().map(x => x.drill ? 'drill' : x.pat + ' ' + x.type), JSON.stringify(s)]; }); ok(o[0].length === 2 && o[0][0] === 'drill', 'items', o[0]); got.push(o[0][1]); seed = o[1]; await p.context().close(); }
  ok(got.slice().sort().join() === '3note major,3note melodic,3rds major,3rds melodic,4ths harmonic,4ths major,6ths harmonic,6ths major', 'eight days', got);
  p = await open(); const n = await p.evaluate(() => { __app.state.steps.find(x => x.kind === 'scalevar').min = 20; return 1; }); await step(p, 'scalevar'); ok(n && await p.evaluate(() => __app.scaleItems().length) === 3, 'both in a longer slot'); await p.context().close();
});
await test('shifting takes turns with finger work; vibrato joins every other time, with shorter études, so days stay the same length', async () => {
  const names = p => p.evaluate(() => __app.state.steps.slice(1, 4).map(x => x.name + ' ' + x.min).join()), et = p => p.evaluate(() => __app.state.steps.find(x => x.kind === 'study').min), total = p => p.evaluate(() => __app.state.steps.reduce((a, x) => a + x.min, 0));
  let seed = V32; const seen = []; for (const d of [21, 22, 23, 24, 25, 28]) { const p = await open({ date: `2026-12-${d}T15:00:00Z`, seed }); seen.push(await names(p) + ' é' + await et(p)); ok(await total(p) === 138, 'total', await total(p)); seed = await p.evaluate(() => { const s = __app.state; s.steps.forEach(x => { s.day.prog[x.id] = { el: 600, done: false }; }); return JSON.stringify(s); }); await p.context().close(); }
  const C = 'Core scales and arpeggios 25', F = `Finger work 10,${C},Main piece 35 é20`, S1 = `Shifting 10,${C},Main piece 35 é20`, V = `Shifting 10,Vibrato 5,${C} é15`; ok(seen.join('|') === [F, S1, F, V, F, S1].join('|'), 'turns', seen);
  const h = await (async () => { const p = await open({ date: '2026-12-29T15:00:00Z', seed }), o = await p.evaluate(() => __app.state.history.find(x => x.date === '2026-12-24').steps.find(x => x.name === 'Études').min); await p.context().close(); return o; })(); ok(h === 15, 'history has the shorter études', h);
  const p = await open(), menu = async () => { await p.evaluate(() => __app.openMenu()); if (!await p.$('.dw-opts[open]')) await p.click('.dw-opts summary'); }; await step(p, 'fingers'); await menu(); ok(/Shifting instead today/.test(await p.innerText('#menu')) && !await p.$('[data-in]'), 'label'); await p.click('[data-swap]'); ok(await names(p) + ' é20' === S1 && await p.evaluate(() => __app.state.steps[__app.state.day.idx].name) === 'Shifting', 'swapped', await names(p));
  // vibrato can be put in or left out for the day, without losing your place
  await step(p, 'sight'); await menu(); await p.click('[data-in]'); ok(await names(p) + ' é' + await et(p) === V && await p.evaluate(() => __app.state.steps[__app.state.day.idx].kind) === 'sight', 'put in', await names(p)); ok(/Leave out vibrato today/.test(await p.innerText('#menu')), 'offers to take it out'); await p.click('[data-in]'); ok(await names(p) + ' é20' === S1, 'left out');
  await step(p, 'shift'); await p.evaluate(() => { const s = __app.state; s.day.prog[s.steps[1].id] = { el: 120, done: true }; }); await menu(); await p.click('[data-swap]'); ok(/Shifting 10,Finger work 10/.test(await names(p)), 'practised shifting stays in the day', await names(p));
  await p.evaluate(() => { __app.state.day.prog = {}; __app.go('edit'); }); ok(/2h 18m/.test(await p.innerText('#ed-total')), 'edit total', await p.innerText('#ed-total')); const t = await p.innerText('.editlist'); ok(/Every other time there’s Shifting/.test(t) && /Alternates day by day with Shifting/.test(t) && /15 min on days with Vibrato/.test(t), 'edit text', t);
  await p.click('[data-unless]'); ok(/2h 23m/.test(await p.innerText('#ed-total')), 'longer without that', await p.innerText('#ed-total')); await p.click('[data-each]'); ok(/Only on days with Shifting/.test(await p.innerText('.editlist')), 'every time'); await p.click('[data-unwith]'); ok(!/days with Shifting/.test(await p.innerText('.editlist')), 'every day'); await p.click('[data-shifts]'); ok(await p.isVisible('.sg-grid'), 'choose shifts'); await p.context().close();
  // an update part-way through a day keeps your place
  const q = await open(), mid = await q.evaluate(() => { const s = __app.state; delete s.trillV; s.sessions[0].steps.forEach(x => { delete x.withId; }); s.day.tuned = true; s.day.idx = s.steps.findIndex(x => x.kind === 'study'); return JSON.stringify(s); }); await q.context().close();
  const z = await open({ seed: mid }); ok(await z.evaluate(() => __app.state.steps[__app.state.day.idx].kind) === 'study', 'place kept'); await z.context().close();
});
await test('untimed runs move on when a note is held in tune, however it got there', async () => {
  const p = await open(); await p.evaluate(() => { const s = __app.state; s.settings.traceTuning = 'et'; s.scaleList.find(x => x.type === 'major').oct = 1; s.day.coreAB = 'A'; }); await step(p, 'scales'); await quietMic(p);
  // every note lands 40¢ out, wobbles, then slides into tune; nothing is played twice
  const play = until => p.evaluate(until => new Promise(res => { const cx = Audio2.getCtx(), t0 = cx.currentTime; let i0 = -1, since = 0, seen = [], bad = ''; const iv = setInterval(() => { const now = cx.currentTime, i = [...document.querySelectorAll('#sc-score .abcjs-note')].findIndex(e => e.classList.contains('pa-cur')); if (i !== i0) { i0 = i; since = now; if (i >= 0) seen.push(i); }
    const e = Audio2.Mic.expect, w = now - since - 0.1, off = w < 0.4 ? 0.4 * (i % 2 ? 1 : -1) : w < 0.6 ? 0.2 * Math.sin(w * 30) : 0; __app.live.push({ t: now, midi: i >= 0 && w > 0 && e ? e[0] + off : null, rms: 0.05, clarity: 0.95 }); const x = document.querySelector('#pa-res').textContent; if (/slide|again/i.test(x)) bad = x; if (new RegExp(until).test(x) || now - t0 > 60) { clearInterval(iv); res({ x, seen, bad }); } }, 16); }), until);
  await p.click('#pa-go'); const r = await play('run done'); ok(/run done/.test(r.x) && !r.bad && r.seen.join() === [...Array(15).keys()].join(), 'check run', r);
  await step(p, 'scalevar'); await p.click('[data-st=step]'); const q = await play('in a row ✓'); ok(/three in a row/.test(q.x) && !q.bad, 'step through', q); await p.click('[data-st=drill]'); const d = await play('in a row ✓'); ok(/three in a row/.test(d.x) && !d.bad, 'landing drill', d); await p.context().close();
});
await test('there is a drill in every key, even one never played', async () => {
  const p = await open(); for (const k of ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F']) for (const clean of [false, true]) { await p.evaluate(([k, clean]) => { const s = __app.state; s.settings.keyOfWeek = k; s.day.svDrill = null; s.day.svSc = null; if (clean) s.scaleStats = {}; }, [k, clean]); await step(p, 'scalevar'); const d = await p.evaluate(() => __app.state.day.svDrill); ok(d && d.b - d.a >= 3 && d.land > d.a && d.land <= d.b && (!clean || /^Nothing recorded/.test(d.text)), k, d); if (clean && k === 'D') console.log('     ' + d.text); }
  await p.context().close();
});
await test('Saturday gives its vibrato and sight-reading time to the piece, after any day that used the old one', async () => {
  const sat = p => p.evaluate(() => __app.state.sessions.find(x => x.id === 'sat').steps.map(x => x.kind + x.min).join());
  let p = await open(); ok(await sat(p) === 'tone5,scales20,pieces35', 'steps', await sat(p)); await p.context().close();
  const seed = await (async () => { const q = await open(); const o = await q.evaluate(old => { const s = __app.state; delete s.satPieceV; s.sessions.find(x => x.id === 'sat').steps = old; s.day.plan = 'sat'; old.forEach(x => { s.day.prog[x.id] = { el: 300, done: true }; }); return JSON.stringify(s); }, JSON.parse(V32).satSteps); await q.context().close(); return o; })();
  p = await open({ seed }); ok(await sat(p) === 'tone5,vibrato5,scales20,sight5,pieces25', 'left alone today', await sat(p)); await p.context().close();
  p = await open({ seed, date: '2026-12-22T15:00:00Z' }); ok(await sat(p) === 'tone5,scales20,pieces35', 'next day', await sat(p)); ok(await p.evaluate(() => __app.state.history[0].steps.length) === 5, 'record keeps all five'); await p.context().close();
});
await test('setting the volume range counts you in, waits for the note, and can be cancelled', async () => {
  const p = await open(); await p.evaluate(() => { __app.state.settings.toneLive = true; }); await step(p, 'tone'); await quietMic(p);
  await p.evaluate(() => { window._db = -70; setInterval(() => { const t = Audio2.getCtx().currentTime; Audio2.Mic.listeners.forEach(f => f({ t, midi: window._db > -60 ? 69 : null, rms: 10 ** (window._db / 20), clarity: 0.95, gated: false })); }, 16); });
  const n = () => p.evaluate(() => document.querySelector('#tn-cal .n').textContent), t = () => p.evaluate(() => document.querySelector('#tn-cal .t').textContent);
  await p.click('#tn-cal-b'); ok(await n() === '5' && /Softest/.test(await t()), 'count-in', await n()); await p.click('#tn-cal-b'); ok(!await p.$('#tn-cal'), 'cancelled');
  await p.click('#tn-cal-b'); await p.evaluate(() => { window._db = -20; }); await p.waitForTimeout(2000); await p.evaluate(() => { window._db = -70; });   // noise during the count-in isn't measured
  await p.waitForFunction(() => document.querySelector('#tn-cal .n').textContent === 'Play'); await p.waitForTimeout(1500); ok(await n() === 'Play', 'waits', await n()); await p.evaluate(() => { window._db = -45; });
  await p.waitForFunction(() => /Loudest/.test(document.querySelector('#tn-cal .t').textContent)); ok(await n() === '3', 'second count', await n()); await p.evaluate(() => { window._db = -70; });
  await p.waitForFunction(() => document.querySelector('#tn-cal .n').textContent === 'Play'); await p.evaluate(() => { window._db = -20; }); await p.waitForFunction(() => __app.state.settings.toneRange);
  const r = await p.evaluate(() => __app.state.settings.toneRange); ok(Math.abs(r.lo + 48) < 1.5 && Math.abs(r.hi + 20) < 1.5, 'range', r); await p.context().close();
});
await test('shifting and finger work take turns; Saturday takes none', async () => {
  let seed = V32, seq = ''; for (const d of [22, 23, 24, 25, 26, 27, 28]) { const p = await open({ date: `2026-12-${d}T15:00:00Z`, seed }); const o = await p.evaluate(() => { const s = __app.state; s.steps.forEach(x => { s.day.prog[x.id] = { el: 600, done: false }; }); return [s.day.plan === 'sat' ? '' : s.steps.find(x => /shift|fingers/.test(x.kind)).kind[0], JSON.stringify(s)]; }); seq += o[0]; seed = o[1]; await p.context().close(); }
  ok(/^(sf)+$|^(fs)+$/.test(seq) && seq.length === 6, 'order', seq);
});
await test('backup and restore, with the long-term log', async () => {
  const p = await open(); await p.evaluate(() => { __app.state.settings.keyOfWeek = 'A'; __app.go('settings'); document.querySelector('details').open = true; });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#st-dl')]), txt = fs.readFileSync(await dl.path(), 'utf8'); ok(JSON.parse(txt).practiceRoom === 2, 'format');
  const q = await open(); await q.evaluate(() => { __app.go('settings'); document.querySelector('details').open = true; }); await q.fill('#st-text', txt); await Promise.all([q.waitForNavigation(), q.click('#st-restore')]); await q.waitForFunction(() => window.__app); ok(await q.evaluate(() => __app.state.settings.keyOfWeek) === 'A', 'restored'); await p.context().close(); await q.context().close();
});
await test('damaged data is set aside, not wiped', async () => { const p = await open({ seed: '{"broken' }); ok(await p.evaluate(() => localStorage.getItem('practice-room.v2.damaged')) === '{"broken', 'copy'); await p.context().close(); });
await test('guided recordings: record, retake, export', async () => {
  const p = await open(); await p.evaluate(() => __app.go('record')); for (let i = 0; i < 2; i++) { await p.waitForSelector('.takes li'); if (i) await p.click('[data-open=silence]'); await p.click('#rc-go'); await p.waitForSelector('#rc-x'); await p.waitForTimeout(2400); await p.click('#rc-go'); await p.waitForSelector('[data-play]'); }
  ok(await p.evaluate(async () => (await __app.db('clips')).length) === 1, 'retake replaces'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-part]')]), f = path.join(site, 'x.zip'); await dl.saveAs(f);
  const list = execFileSync('python3', ['-c', 'import zipfile,sys,json;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;n=z.namelist();m=json.loads(z.read(n[1]));print(len(n),m["meta"]["take"],len(m["meta"]["frames"])>50)', f], { encoding: 'utf8' }).trim(); ok(list === '2 silence True', 'zip', list); await p.context().close();
});
await test('updates apply between practices, and can be undone', async () => {
  const rel = v => execFileSync('node', [path.join(site, 'tools/release.mjs'), String(v)]); rel(101);
  const p = await open({ sw: true }), ver = () => p.evaluate(() => navigator.serviceWorker.ready.then(() => __app.version)), settle = async v => { for (let i = 0; i < 60; i++) { try { if (await ver() === v) return; } catch (e) {} await p.waitForTimeout(100); } throw new Error('expected version ' + v + ', got ' + await ver()); };
  await settle(101); await p.waitForTimeout(1200); rel(102); await p.reload(); await settle(102); await p.waitForTimeout(500);
  const press = async id => { await p.evaluate(() => __app.go('settings')); await p.click(id); }; await press('#vr-back'); await p.click('#vr-back'); await settle(101); await press('#vr-new'); await settle(102);
  await p.context().setOffline(true); await p.reload(); await settle(102); ok(await p.isVisible('#tb-menu'), 'offline'); await p.context().close();
  execFileSync('node', [path.join(site, 'tools/release.mjs'), '35']);
});
await test('accessibility: no serious problems on any screen, and the keyboard works', async () => {
  const axe = fs.readFileSync(path.join(root, 'node_modules/axe-core/axe.min.js'), 'utf8'), bad = {};
  for (const theme of ['eucalyptus', 'dark', 'light']) {
    const p = await open(); await p.addScriptTag({ content: axe }); await p.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
    const scan = async n => { await p.waitForTimeout(150); await p.waitForFunction(() => document.getAnimations().every(x => x.playState !== 'running' || x.effect.getTiming().iterations === Infinity));   // (not half-way through fading in)
      const v = await p.evaluate(() => axe.run(document, { resultTypes: ['violations'] }).then(r => r.violations.filter(x => /serious|critical/.test(x.impact)).map(x => x.id + ' ' + x.nodes.slice(0, 2).map(q => q.target.join(' ') + ' ' + ((q.any[0] || {}).message || '').slice(0, 110)).join(' | ')))); if (v.length) bad[theme + ' ' + n] = v; };
    await p.evaluate(() => { const s = __app.state; s.day.alt.vib = s.sessions[0].steps.find(x => x.kind === 'fingers').id; }); await step(p, 'fingers'); await scan('fingers'); await p.evaluate(() => { const s = __app.state; s.day.alt.vib = s.sessions[0].steps.find(x => x.kind === 'shift').id; });
    for (const k of ['tone', 'shift', 'scales', 'scalevar', 'pieces', 'sight', 'study']) { if (await p.evaluate(q => __app.state.steps.some(x => x.kind === q), k)) { await step(p, k); await scan(k); if (k === 'shift') { await p.click('#sh-change'); await scan('shift picker'); await p.click('#pk-no'); } } }
    for (const r of ['tuner', 'drone', 'metro', 'trace', 'scales', 'settings', 'edit', 'sessions', 'record', 'shifts']) { await p.evaluate(q => __app.go(q), r); await scan(r); }
    await p.evaluate(() => __app.go('practice')); await p.focus('#tb-menu'); await p.keyboard.press('Enter'); await scan('menu'); ok(await p.evaluate(() => document.querySelector('#menu').contains(document.activeElement)), 'focus enters the menu'); await p.keyboard.press('Escape'); await p.waitForTimeout(50); ok(await p.evaluate(() => document.activeElement.id === 'tb-menu'), 'focus returns');
    await p.context().close();
  }
  ok(!Object.keys(bad).length, 'axe', bad);
});
const measure = p => p.evaluate(() => {
  const C = document.querySelector('#content'), S = C.querySelector('.stage'), m = C.querySelector('.maincol'), mb = m.getBoundingClientRect(), cb = C.getBoundingClientRect(), sd = C.querySelector('.side'), sb = sd && sd.getBoundingClientRect(), bad = [];
  C.querySelectorAll('button,select,input,svg,h2,p,li,canvas,.res,.bpm').forEach(e => { if (e.closest('.adv,.spot')) return; const q = e.getBoundingClientRect(); if (!q.width || !q.height) return; const box = m.contains(e) ? mb : sb; if (q.right > innerWidth + 1 || q.left < -1 || q.bottom > cb.bottom + 1 || q.bottom > box.bottom + 2 || q.top < cb.top - 1) bad.push(e.id || e.className.baseVal || e.className || e.tagName); });
  const M = (m.querySelector('.fm') || {})._music; return { bad: bad.slice(0, 4), scroll: S.scrollHeight > S.clientHeight + 1 || C.scrollHeight > C.clientHeight + 1 || m.classList.contains('scr'), z: M && M.z, L: M && M.L, tr: (sd && sd.querySelector('.fig') || { clientHeight: 0 }).clientHeight };
});
await test('sharp and flat notes stand out from ones in tune, and from each other', async () => {
  const p = await open(); for (const theme of ['eucalyptus', 'dark', 'light']) { const r = await p.evaluate(theme => { document.documentElement.dataset.theme = theme; const c = __app.colors(), n = s => s.match(/[\d.]+/g).slice(0, 3).map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), lum = s => { const [r, g, b] = n(s); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const lab = s => { const [r, g, b] = n(s), l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0514 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), q = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b); return [0.2105 * l + 0.7936 * m - 0.0041 * q, 1.978 * l - 2.4286 * m + 0.4506 * q, 0.0259 * l + 0.7828 * m - 0.8087 * q]; }, far = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
    const s = document.createElement('i'); s.style.color = 'var(--surf)'; document.body.append(s); const bg = getComputedStyle(s).color; s.remove(); const con = x => { const a = lum(x), b = lum(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }, S = d => __app.devShade(d, c); return { s12: far(S(12), S(0)), f12: far(S(-12), S(0)), apart: far(S(15), S(-15)), con: Math.min(con(S(30)), con(S(-30)), con(S(12)), con(S(-12))) }; }, theme);
    console.log('     ' + theme, Object.entries(r).map(([k, v]) => k + ' ' + v.toFixed(2)).join(', ')); ok(r.s12 > 0.1 && r.f12 > 0.1 && r.apart > 0.12 && r.con >= 3, theme, r); }
  await p.context().close();
});
await test('a recording on the trace can be moved through with the bar or by dragging, playing or not', async () => {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 800, height: 1280 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
    const p = await open({ viewport }); await p.evaluate(() => { const s = __app.state; s.settings.autoFull = false; s.stepTools[s.steps.find(x => x.kind === 'scales').id] = { trace: true, drone: true }; }); await step(p, 'scales'); await p.evaluate(() => Audio2.Mic.start());
    await p.evaluate(() => __app.go('practice')); await p.click('#tr-rec'); await p.waitForTimeout(3200); await p.click('#tr-rec'); await p.waitForSelector('#rv-pos'); await p.waitForTimeout(500);
    const at = () => p.evaluate(() => +document.querySelector('#rv-pos').value), dur = await p.evaluate(() => +document.querySelector('#rv-pos').max); ok(dur > 2.5, 'length', dur);
    const m = await measure(p); ok(!m.bad.length && !m.scroll && m.tr > 60, 'fits', m);
    const b = await p.locator('#rv-pos').boundingBox(); ok(b.width > 110, 'bar is usable', b); const near = 0.08 + 14 / b.width; const press = async f => { await p.mouse.move(b.x + 8 + (await at()) / dur * (b.width - 16), b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + b.width * f, b.y + b.height / 2, { steps: 5 }); };
    await press(0.5); await p.mouse.up(); await p.waitForTimeout(200); let t = await at(); ok(Math.abs(t / dur - 0.5) < near, 'stays where it is put', [t, dur]);
    await p.click('#rv-play'); await p.waitForTimeout(500); const t2 = await at(); ok(t2 > t + 0.25 && t2 < t + 0.9, 'plays from there', [t, t2]);
    await press(0.2); await p.waitForTimeout(250); t = await at(); ok(Math.abs(t / dur - 0.2) < near, 'held while playing', [t, dur]); await p.mouse.up(); await p.waitForTimeout(400); const t3 = await at(); ok(t3 > t + 0.2 && t3 < t + 0.9, 'carries on from there', [t, t3]);
    await p.click('#rv-play'); t = await at(); const c = await p.locator('.fig canvas').boundingBox(), y = c.y + c.height / 2; await p.mouse.move(c.x + c.width * 0.5, y); await p.mouse.down(); await p.mouse.move(c.x + c.width * 0.35, y, { steps: 4 }); await p.mouse.up(); const t4 = await at(); ok(t4 > t + 0.3, 'dragged the trace', [t, t4]);
    await p.click('#rv-close'); ok(!await p.$('#rv-pos'), 'back to live'); await p.context().close();
  }
});
await test('nothing on a practice screen or in the menu needs scrolling, either way up', async () => {
  for (const [w, h] of [[1280, 800], [800, 1280], [1280, 690], [1024, 600], [600, 1024], [390, 844], [360, 640], [844, 390]]) {
    const p = await open({ viewport: { width: w, height: h } }); await quietMic(p);
    for (const [k, i, all] of [['tone'], ['tone', 0, 1], ['fingers', 0, 1], ['shift'], ['shift', 1, 1], ['shift', 2, 1], ['scales'], ['scales', 1, 1], ['scalevar', 0, 1], ['scalevar', 1, 1], ['sight', 0, 1], ['pieces', 0, 1], ['vibrato', 0, 1]]) {
      await p.evaluate(([k, i, all]) => { const s = __app.state, d = s.day; if (k === 'vibrato' || k === 'fingers' || k === 'shift') { d.alt.vib = s.sessions[0].steps.find(x => x.kind === (k === 'vibrato' ? 'shift' : k)).id; for (const q in d.withIn) d.withIn[q] = true; } d.shift = { a: { key: '33-13', id: '33-13-G', minor: true }, b: { key: '34-12', id: '34-12-E', minor: true }, fin: 'phrase', i: 0 }; if (k === 'shift') d.shiftHeard = { '34-12m': { say: 'Up: anywhere from 24¢ flat to 18¢ sharp. Down: about 14¢ sharp, every time.', tips: ['Go back to Travel for a few.', 'You’re fixing these by ear once you land. Try hearing the note before you go.'] } }; const st = s.steps.find(x => x.kind === k); s.stepTools[st.id] = all ? { trace: true, drone: true, metro: true } : {}; s.sight.grade = 7; s.sight.idx[7] = 3; d.toneMode = all ? 'shapes' : 'long'; s.settings.toneLive = true; s.pieceNotes[st.id] = [1, 2, 3, 4].map(j => ({ id: 'n' + j, text: 'Bars 1–16: keep the bow slow and near the bridge' })); }, [k, i, all]);
      await step(p, k); if (i) { await p.click(`.check li:nth-child(${i + 1}) .lk`); } await p.waitForTimeout(60); const r = await measure(p); ok(!r.bad.length && !r.scroll && (!r.tr || r.tr > 60), `${k} ${i || 0}${all ? ' with every tool' : ''} at ${w}×${h}`, r);
    }
    await p.evaluate(() => __app.openMenu()); await p.waitForTimeout(250); const over = () => p.evaluate(() => { const d = document.querySelector('.drawer'), l = d.querySelector('.mlist'); return d.scrollHeight > d.clientHeight + 1 || l.scrollHeight > l.clientHeight + 1 || d.getBoundingClientRect().bottom > innerHeight + 1; });
    ok(!await over(), `menu at ${w}×${h}`); await p.click('.dw-opts summary'); await p.waitForTimeout(50); ok(!await over(), `menu options at ${w}×${h}`); await p.context().close();
  }
});
await test('zooming the music: buttons and pinch, up to what fits, remembered for each way up', async () => {
  const p = await open(); await p.evaluate(() => { const s = __app.state; s.settings.autoFull = false; s.stepTools[s.steps.find(x => x.kind === 'scalevar').id] = { trace: true, drone: true }; }); await step(p, 'scalevar'); await p.click('.check li:nth-child(2) .lk'); await quietMic(p); const a = await measure(p);
  await p.click('[data-zoom="-1"]'); await p.click('[data-zoom="-1"]'); const b = await measure(p); ok(b.z < a.z * 0.8 && b.tr > a.tr, 'smaller gives the trace room', [a, b]);
  await p.click('[data-zoom="0"]'); const c = await measure(p); ok(Math.abs(c.z / a.z - 1) < 0.04, 'back to fit', [a, c]);
  for (let i = 0; i < 12 && await p.evaluate(() => !document.querySelector('[data-zoom="1"]').disabled); i++) await p.click('[data-zoom="1"]'); const d = await measure(p); ok(d.z > a.z && !d.bad.length && !d.scroll && d.tr > 90, 'as big as fits', [a, d]);
  await p.setViewportSize({ width: 800, height: 1280 }); await p.waitForTimeout(150); const e = await measure(p); ok(!e.bad.length && !e.scroll && await p.evaluate(() => document.querySelector('[data-zoom="0"]').hidden), 'portrait has its own size', e);
  const pinch = (from, to) => p.evaluate(([from, to]) => { const el = document.querySelector('.fm svg'), r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, ev = (n, g) => { const t = [-g, g].map((q, i) => new Touch({ identifier: i, target: el, clientX: x + q / 2, clientY: y })); el.dispatchEvent(new TouchEvent(n, { bubbles: true, cancelable: true, touches: n === 'touchend' ? [] : t, changedTouches: t })); }; ev('touchstart', from); ev('touchmove', to); ev('touchend', to); }, [from, to]);
  await pinch(300, 200); const f = await measure(p); ok(Math.abs(f.z / e.z - 2 / 3) < 0.08, 'pinched in', [e, f]);
  await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(150); const g = await measure(p); ok(Math.abs(g.z - d.z) < 0.03, 'landscape remembered', [d, g]); await p.context().close();
});
await test('a run carries on when the tablet is turned, and keeps its marks when the music is resized', async () => {
  const p = await open(); await p.evaluate(() => { const s = __app.state; s.day.checked = new Proxy({}, { get: () => true }); s.settings.signs = true; s.settings.autoFull = false; s.settings.traceTuning = 'et'; s.stepTools[s.steps.find(x => x.kind === 'scales').id] = { trace: true, drone: true }; }); await step(p, 'scales'); await quietMic(p);
  await p.click('#pa-go'); await p.waitForFunction(() => __app.paGuide); const run = playRun(p, { bend: { 4: 30, 9: -28 } }); await p.waitForTimeout(2500); await p.setViewportSize({ width: 800, height: 1280 }); const mid = await p.evaluate(() => document.querySelector('.running') && document.querySelectorAll('.pa-cur').length); ok(mid === 1, 'still going', mid);
  ok(/%/.test(await run), 'graded'); await p.waitForTimeout(100); const marks = () => p.evaluate(() => [[...document.querySelectorAll('.fm .abcjs-note')].map(e => e.style.color).join('|'), [...document.querySelectorAll('.sign-mark')].map(e => e.textContent).join('')]); const a = await marks(); ok(/rgb/.test(a[0]) && /[▲▼]/.test(a[1]), 'marks', a); let m = await measure(p); ok(!m.bad.length && !m.scroll, 'result fits', m);
  await p.click('[data-zoom="-1"]'); const b = await marks(); ok(a.join() === b.join(), 'kept', [a, b]); await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(150); const c = await marks(); ok(a.join() === c.join(), 'kept after turning', [a, c]); m = await measure(p); ok(!m.bad.length && !m.scroll, 'fits after turning', m); await p.context().close();
});
await test('options open as a card and close with a tap elsewhere; the classic layout is still there', async () => {
  const p = await open(); await step(p, 'scales'); await p.click('#m-scales .more'); ok(await p.isVisible('.adv'), 'open'); const m = await measure(p); ok(!m.bad.length && !m.scroll, 'fits', m); await p.mouse.click(400, 300); ok(!await p.$('.adv'), 'closed');
  await p.evaluate(() => __app.go('settings')); await p.click('#st-look [data-v=classic]'); await p.evaluate(() => { const s = __app.state; s.day.alt.vib = s.sessions[0].steps.find(x => x.kind === 'shift').id; }); for (const k of ['scales', 'sight', 'shift', 'tone', 'pieces']) { await step(p, k); if (k === 'shift') ok(await p.evaluate(() => document.querySelectorAll('#sh-score .sh-slide').length) >= 2, 'shifting in classic'); } await step(p, 'scales'); ok(await p.evaluate(() => !document.querySelector('.stand') && document.querySelector('.staged .maincol #sc-score svg') && getComputedStyle(document.querySelector('.zoomer')).display === 'none'), 'classic'); await p.evaluate(() => __app.openMenu()); ok(await p.isVisible('.dw-in') && !await p.isVisible('.dw-top'), 'classic menu'); await p.context().close();
});
// shifting: play [pitch, seconds] notes joined by slides of the given length, then wait for the feedback
const onShift = async (p, a, b, o = {}) => { await p.evaluate(([a, b, o]) => { const s = __app.state, X = ([id, minor]) => ({ key: id.slice(0, 5), id, minor: !!minor, planned: true }); s.settings.autoFull = false; s.settings.traceTuning = 'et'; s.day.alt.vib = s.sessions[0].steps.find(x => x.kind === 'shift').id; Object.assign(s.shift, o); s.day.shift = { a: X(a), b: X(b), fin: 'settle', i: 0 }; }, [a, b, o]); await step(p, 'shift'); await quietMic(p); await p.evaluate(() => __app.go('practice')); };
const slide = (p, notes, sl = 0.35) => p.evaluate(({ notes, sl }) => new Promise(res => {
  const cx = Audio2.getCtx(), t0 = cx.currentTime + 0.1; let prev = null; const seg = []; notes.forEach(([m, d], i) => { if (i && notes[i][2] !== 0) seg.push([notes[i - 1][0], m, sl]); seg.push([m, m, d]); }); const total = seg.reduce((a, x) => a + x[2], 0);
  const iv = setInterval(() => { const x = cx.currentTime - t0; let a = 0, m = null; if (x >= 0) for (const q of seg) { if (x < a + q[2]) { m = q[0] + (q[1] - q[0]) * (0.5 - 0.5 * Math.cos(Math.PI * (x - a) / q[2])); break; } a += q[2]; } const v = m != null && prev != null && Math.abs(m - prev) < 0.6 ? m : null; prev = m; __app.live.push({ t: cx.currentTime, midi: v, rms: m == null ? 0.0002 : 0.05, clarity: 0.95 }); if (x > total + 2.5) { clearInterval(iv); res(document.querySelector('#sh-res').innerText.replace(/\s+/g, ' ')); } }, 16);
}), { notes, sl });
await test('shifting: the day’s two shifts, what was heard, and what it remembers', async () => {
  const p = await open(); await onShift(p, ['22-13-E'], ['21-13-A', 0]);
  const names = await p.$$eval('.sh-pills li', e => e.map(x => x.innerText)); ok(names.join('|') === '2nd all the way · G–B|2nd to 1st · C♯–D|Finish', 'pills', names); await p.click('.sh-pills li:nth-child(2) .lk'); ok(/2nd finger to 1st · 1st to 3rd position · A string · D major/.test(await p.innerText('#m-shift')), 'title');
  ok(await p.evaluate(() => document.querySelectorAll('.sh-slide').length) === 6, 'slides drawn'); ok((await p.textContent('#sh-score')).split('vib.').length === 4, 'room for vibrato'); ok(!await p.$('#tr-key') && !await p.$('#tr-mode'), 'no key to choose');
  const good = await slide(p, [[73, 0.7], [73.85, 0.7], [73, 0.7], [73.85, 0.7], [73, 0.7]]); ok(good === 'Up: about 15¢ flat. Down: in tune. Reach a touch further going up. No dip in the swap.', 'solid slide', good); let m = await measure(p); ok(!m.bad.length && !m.scroll, 'fits', m);
  const dip = await slide(p, [[73, 0.7], [71, 0.12, 0], [74, 0.7], [71, 0.12], [73, 0.7, 0], [71, 0.12, 0], [74, 0.7], [73, 0.7]]); ok(/The pitch dips as the fingers swap \(3 of 4\)/.test(dip), 'dip', dip);
  // Travel as it's written: up and stay, back and stay, up and back
  const tr = await slide(p, [[71, 0.6], [73.8, 0.5], [73.8, 1, 0], [73.8, 0.5, 0], [71, 0.5], [71, 1, 0], [71, 0.5, 0], [73.8, 0.6], [71, 1.2]]); ok(/^Up: about 20¢ flat\. Down: in tune/.test(tr), 'travel', tr);
  const log = await p.evaluate(() => JSON.stringify(__app.state.shift.log['21-13'])), r = JSON.parse(log)[0]; ok(r.up.length === 4 && r.dn.length === 4 && Math.abs(r.up[0] + 15) <= 1, 'kept', r); const md = await p.evaluate(() => __app.markingData()); ok(md.traces.filter(x => x.kind === 'shift' && x.how.id === '21-13-A').length === 3 && md.log.filter(x => x.kind === 'shift').length === 3, 'readings kept');
  await p.click('.sh-pills li:nth-child(1) .lk'); ok(/Take as long as you like/.test(await p.innerText('#sh-res')), 'the other has its own'); await p.click('.sh-pills li:nth-child(2) .lk'); ok(/Up: about 20/.test(await p.innerText('#sh-res')), 'remembered'); await p.context().close();
});
await test('shifting: every finish, today’s options, and moving on next time', async () => {
  let p = await open(); await onShift(p, ['33-23-D'], ['12-13-A', 1]); await p.click('.sh-pills li:nth-child(3) .lk');
  for (const [f, re] of [['settle', /Settle and vibrate/], ['ghost', /Nothing is measured/], ['phrase', /In a phrase/], ['eyes', /Eyes off/], ['ring', /Settle and vibrate|Ring check/]]) { await p.click('#m-shift .more'); await p.click(`[data-fin=${f}]`); ok(re.test(await p.innerText('#m-shift')), f, await p.innerText('#m-shift')); const m = await measure(p); ok(!m.bad.length && !m.scroll, f + ' fits', m); }
  await p.click('#m-shift .more'); await p.click('[data-fin=eyes]'); ok(await p.isVisible('.blindmsg'), 'covered'); const h = await slide(p, [[70, 0.6], [76, 0.6], [70, 0.6], [76, 0.6], [70, 0.6]]); ok(/^Sharp, flat or in tune\?/.test(h) && !/Up/.test(h), 'asks first', h); await p.click('#sh-look'); ok(/Up and down both in tune/.test(await p.innerText('#sh-res')) && !await p.isVisible('.blindmsg'), 'then shows');
  await p.click('.sh-pills li:nth-child(1) .lk'); ok(await p.evaluate(() => document.querySelectorAll('.sh-slide').length) === 4, 'same finger: Travel and Hide only'); await p.click('#m-shift .more'); await p.click('#sh-min [data-v="1"]'); await p.click('#sh-str [data-v="A"]'); ok(/3rd finger all the way · 2nd to 3rd position · A string · D minor/.test(await p.innerText('#m-shift')), 'key and string', await p.innerText('#m-shift'));
  await p.click('.adv #sh-gd [data-v="0"]'); await p.click('#sh-lv [data-v="3"]'); ok(await p.evaluate(() => __app.state.shift.lv['33-23']) === 3, 'focus from here'); await p.mouse.click(300, 650); ok(!await p.$('#m-shift .adv'), 'card closed'); await p.click('#sh-hear'); await p.waitForTimeout(100);
  const next = await p.evaluate(() => { const s = __app.state; s.day.prog[s.steps.find(x => x.kind === 'shift').id] = { el: 200, done: true }; return JSON.stringify(s); }); await p.context().close(); p = await open({ seed: next, date: '2026-12-22T15:00:00Z' }); ok(await p.evaluate(() => { const s = __app.state.shift; return s.round.same['33-23'] === 1 && s.round.diff['12-13'] === 1 && s.days === 1; }), 'moved on'); await p.context().close();
});
await test('choosing a shift for today off the string, without touching the routine unless asked', async () => {
  let p = await open(); await onShift(p, ['11-13-A'], ['14-13-D']); const lv = () => p.evaluate(() => JSON.stringify([__app.state.shift.lv, __app.state.shift.mine])), was = await lv();
  await p.click('.sh-pills li:nth-child(1) .lk'); await p.click('#sh-change'); ok(/B with finger[\s\S]*D with finger/.test(await p.innerText('#sh-card')) && await p.isEnabled('#pk-ok'), 'starts from the one that’s there', await p.innerText('#sh-card')); let m = await measure(p); ok(!m.scroll, 'fits', m);
  // C sharp to A on the A string: the 2nd finger, then the 4th
  await p.click('.pk[data-n="4"]'); await p.click('.pk[data-n="12"]'); await p.click('[data-end="0"] [data-v="2"]'); await p.click('[data-end="1"] [data-v="4"]'); ok(/2nd finger to 4th · 1st to 4th position · A string/.test(await p.innerText('#sh-card')) && /today’s changing-finger shift/.test(await p.innerText('#sh-card')), 'worked out', await p.innerText('#sh-card'));
  await p.selectOption('#pk-key', 'A'); await p.click('#pk-ok'); ok(/2nd finger to 4th · 1st to 4th position · A string · A major/.test(await p.innerText('#m-shift')) && await p.evaluate(() => __app.state.day.shift.i) === 1, 'used', await p.innerText('#m-shift')); ok((await p.$$eval('.sh-pills li', e => e.map(x => x.innerText))).join('|') === '1st all the way · B–D|2nd to 4th · C♯–A|Finish', 'in the right place'); ok(await lv() === was, 'routine untouched');
  // written the other way, a lower second note starts again, and what can't be done says so
  await p.click('#sh-change'); await p.click('#pk-str [data-v="G"]'); ok(!await p.isEnabled('#pk-ok') && /Tap the note you leave/.test(await p.innerText('#sh-card')), 'new string'); await p.click('.pk[data-n="6"]'); ok(/land on/.test(await p.innerText('#sh-card')), 'asks for the other'); await p.click('.pk[data-n="6"]'); ok(/D♭ with finger/.test(await p.innerText('#sh-card')), 'flat', await p.innerText('#sh-card')); await p.click('.pk[data-n="3"]'); ok(/^A♯|B♭ with finger/m.test(await p.innerText('#sh-card')) && !await p.isEnabled('#pk-ok'), 'lower one is the new start'); await p.click('.pk[data-n="10"]'); await p.focus('.pk[data-n="10"]'); await p.keyboard.press('Enter'); ok(await p.isVisible('#pk-ok'), 'keyboard');
  await p.click('#pk-str [data-v="E"]'); await p.click('.pk[data-n="3"]'); await p.click('.pk[data-n="5"]'); await p.click('#pk-keep'); await p.click('#pk-ok'); ok((await p.evaluate(() => __app.state.shift.mine.length)) === 1, 'added as well');
  const next = await p.evaluate(() => { const s = __app.state; s.day.prog[s.steps.find(x => x.kind === 'shift').id] = { el: 200, done: true }; return JSON.stringify(s); }); await p.context().close(); p = await open({ seed: next, date: '2026-12-22T15:00:00Z' }); ok(await p.evaluate(() => { const r = __app.state.shift.round; return !r.diff['14-13']; }), 'the one it stood in for keeps its turn'); await p.context().close();
});
await test('my shifts: tap through off, on and focus, on one page either way up', async () => {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 800, height: 1280 }, { width: 390, height: 844 }]) {
    const p = await open({ viewport }); await p.evaluate(() => { __app.state.shift.mine = [{ key: 'm-24-14-A-D', id: '24-14-A', tonic: 'D', minor: false, lv: 1 }]; __app.state.shift.log = { '14-13': [{ d: 'x', up: [-14, -12], dn: [5, 9] }] }; __app.go('shifts'); });
    const size = await p.evaluate(() => { const c = document.querySelector('#content'); return [c.scrollHeight - c.clientHeight, document.documentElement.scrollWidth - innerWidth]; }); ok(size[0] <= 1 && size[1] <= 0, 'one page', [viewport.width, size]); await p.context().close();
  }
  const p = await open(); await p.evaluate(() => __app.go('shifts')); const txt = () => p.innerText('.sg-page'), K = k => p.click(`[data-k="${k}"]`); ok(/every 14 shifting days[\s\S]*every 17 shifting days/.test(await txt()), 'loops', await txt()); ok((await p.$$('[data-k]')).length === 115, 'all there');
  await K('13-23'); ok(/every 18/.test(await txt()), 'on'); await K('13-23'); ok(/every 20/.test(await txt()), 'focus'); await K('13-23'); ok(/every 17/.test(await txt()) && await p.evaluate(() => !('13-23' in __app.state.shift.lv)), 'off again');
  for (const k of await p.evaluate(() => Object.keys(__app.state.shift.lv))) { const v = await p.evaluate(k => __app.state.shift.lv[k], k); await K(k); if (v === 1 && await p.evaluate(k => __app.state.shift.lv[k], k)) await K(k); } ok((await p.evaluate(() => Object.keys(__app.state.shift.lv).length)) === 1, 'never none at all');
  await p.click('#sg-reset'); await p.click('#sg-reset'); ok(/every 14 shifting days[\s\S]*every 17 shifting days/.test(await txt()), 'original');
  await p.click('#sg-add'); await p.click('.pk[data-n="2"]'); await p.click('.pk[data-n="9"]'); await p.click('#pk-ok'); ok(/From pieces/.test(await txt()) && (await p.$$('[data-m]')).length === 1, 'added'); await p.click('[data-m="0"]'); ok(await p.evaluate(() => __app.state.shift.mine[0].lv) === 3, 'focus on it'); await p.click('[data-x="0"]'); await p.click('[data-x="0"]'); ok(!(await p.$$('[data-m]')).length, 'removed'); await p.context().close();
});
await test('updating from the older routines: straight away, or the next day if today has used them', async () => {
  // as version 48 left it: shifting 5 and vibrato 5 together, and the old list
  const p = await open(), mk = (el, tr) => p.evaluate(([el, tr]) => { const s = JSON.parse(JSON.stringify(__app.state)), R = s.sessions[0].steps, sh = R.find(x => x.kind === 'shift'), v = R.find(x => x.kind === 'vibrato'), i = R.indexOf(sh); v.alt = 'vib'; delete v.withId; delete v.every; delete R.find(x => x.kind === 'study').less; R[i] = tr ? { id: 'trl', name: 'Trills', min: 5, kind: 'basic', note: '', withId: v.id } : { id: sh.id, name: 'Shifting', min: 5, kind: 'shift', note: '', withId: v.id }; delete s.shiftLongV; if (tr) { delete s.shiftV; delete s.shift; } else s.shift = { next: 2, cycle: 0, days: 1, fin: 1, guides: true, log: { '11-13-A': [{ d: '2026-12-20', up: [-14], dn: [3] }], '11-13-E': [{ d: '2026-12-19', up: [4], dn: [1] }] } }; delete s.day.withIn; delete s.withLast; s.day.tuned = true; s.day.alt.vib = v.id; s.altLast = { vib: R.find(x => x.kind === 'fingers').id }; s.day.idx = 1; if (!tr && el) s.day.shift = { a: { id: '14-13-D', minor: false }, b: { id: '22-13-E', minor: true }, used: 2, fin: 'ring', i: 0 }; if (el) s.day.prog[R[i].id] = { el, done: false }; return JSON.stringify(s); }, [el, tr]);
  const seeds = { new5: await mk(0, 0), used5: await mk(90, 0), newT: await mk(0, 1), usedT: await mk(90, 1) }; await p.context().close(); const names = q => q.evaluate(() => __app.state.steps.slice(1, 4).map(x => x.name + x.min).join());
  for (const k of ['new5', 'newT']) { const q = await open({ seed: seeds[k] }); ok(/^Shifting10,Core/.test(await names(q)) && await q.isVisible('#m-shift') && await q.evaluate(() => __app.state.steps.reduce((a, x) => a + x.min, 0)) === 138, k, await names(q)); if (k === 'new5') ok(await q.evaluate(() => { const s = __app.state.shift; return s.log['11-13'].length === 2 && s.log['11-13'][0].d === '2026-12-19' && s.lv['11-12'] === 3 && !('next' in s); }), 'results kept'); await q.context().close(); }
  for (const [k, first] of [['used5', /^Shifting5,Vibrato5/], ['usedT', /^Trills5,Vibrato5/]]) { let q = await open({ seed: seeds[k] }); ok(first.test(await names(q)), k + ' today as it was', await names(q)); if (k === 'used5') ok(/1st to 4th/.test(await q.innerText('.sh-pills')), 'today’s shifts kept'); const later = await q.evaluate(() => { const s = __app.state; s.steps.forEach(x => { s.day.prog[x.id] = { el: 300, done: true }; }); return JSON.stringify(s); }); await q.context().close(); q = await open({ seed: later, date: '2026-12-22T15:00:00Z' }); ok(/^Finger work10,Core/.test(await names(q)), k + ' next day', await names(q)); const l2 = await q.evaluate(() => { const s = __app.state; s.steps.forEach(x => { s.day.prog[x.id] = { el: 300, done: true }; }); return JSON.stringify(s); }); await q.context().close(); q = await open({ seed: l2, date: '2026-12-23T15:00:00Z' }); ok(/^Shifting10,Core/.test(await names(q)), k + ' then the long one', await names(q)); await q.context().close(); }
});
await test('long bows: the picture stays the same size, whatever the bows were and when a string is finished', async () => {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 1024, height: 600 }, { width: 800, height: 1280 }]) {
    const p = await open({ viewport }); await p.evaluate(() => { const s = __app.state; s.settings.autoFull = false; s.settings.toneLive = true; s.day.toneMode = 'long'; }); await step(p, 'tone'); await quietMic(p); await p.waitForTimeout(150);
    const h = await p.evaluate(async () => {
      const size = () => Math.round(document.querySelector('#m-tone svg[role=img], .tone svg[role=img]').getBoundingClientRect().height), out = [size()], real = performance.now.bind(performance); let off = 0, t = 10; performance.now = () => real() + off;
      const send = (sec, db, m) => { for (let i = 0; i < sec * 60; i++) { t += 1 / 60; off += 1000 / 60; Audio2.Mic.listeners.forEach(f => f({ t, rms: Math.pow(10, db / 20), midi: m, clarity: 0.95 })); } };
      for (const m of [55, 55, 55, 55, 55, 62, 62, 62, 62, 62]) { send(14, -25 + out.length % 3 * 4, m); send(1.2, -85, null); await new Promise(r => setTimeout(r, 120)); out.push(size()); } return [out, __app.state.day.longBows.G, __app.state.day.longBows.D];
    }); ok(new Set(h[0]).size === 1 && h[1] === 60 && h[2] === 60, 'steady', [viewport.width, h]); await p.context().close();
  }
});
await test('metronome volume: a slider from off to as loud as it goes', async () => {
  const old = JSON.parse(V32); old.metro = { ...old.metro, sound: false }; let p = await open({ seed: JSON.stringify(old) }); ok(await p.evaluate(() => __app.state.metro.vol === 0 && !('sound' in __app.state.metro) && Audio2.Metro.muted), 'flash only stays silent'); await p.context().close();
  p = await open(); ok(await p.evaluate(() => __app.state.metro.vol) === 0.7, 'starts louder than it was'); await p.evaluate(() => __app.go('metro')); ok(!await p.$('#mt-vol'), 'in the options'); await p.click('.more');
  const set = v => p.evaluate(v => { const r = document.querySelector('#mt-vol'); r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); return [Audio2.Metro.vol, Audio2.Metro.muted, Audio2.Metro.clickLog.length, document.querySelector('#mt-volv').textContent]; }, v);
  ok(JSON.stringify(await set(100)) === '[1,false,1,"100%"]', 'full, and one beat to hear it'); ok(JSON.stringify(await set(0)) === '[0,true,1,"off, flash only"]', 'off');
  await p.click('.play'); await p.waitForTimeout(400); ok(await p.evaluate(() => Audio2.Metro.on && Audio2.Metro.beatLog.length > 0 && Audio2.Metro.clickLog.length === 0), 'silent but flashing'); const n = await set(40); ok(n[1] === false, 'sounds again while it runs'); await p.waitForTimeout(900); ok(await p.evaluate(() => Audio2.Metro.clickLog.length) > 0 && await p.isVisible('#mt-vol'), 'clicks');
  await p.waitForTimeout(400); const saved = await p.evaluate(() => JSON.stringify(__app.state)); await p.context().close(); p = await open({ seed: saved }); ok(await p.evaluate(() => Audio2.Metro.vol) === 0.4, 'kept');
  // how it sounds: louder all the way up, much louder at the top than it was, and over well before the mic listens again
  const L = await p.evaluate(async () => { const M = Audio2.metro, out = []; for (const v of [0, 0.2, 0.45, 0.7, 1]) { const c = new OfflineAudioContext(1, 19200, 48000), g = M.metroOut(c); g.gain.value = M.metroGain(v); M.tick(c, g, 0.1, 1, M.noiseFor(c)); const x = (await c.startRendering()).getChannelData(0); let e = 0, pk = 0, last = 0; x.forEach((q, i) => { e += q * q; pk = Math.max(pk, Math.abs(q)); if (Math.abs(q) > 0.05) last = i; }); out.push([10 * Math.log10(e / 48000 + 1e-12), pk, last / 48000 - 0.1]); } return out; });
  ok(L[0][1] === 0 && L[1][0] < L[2][0] && L[2][0] + 7 < L[3][0] && L[3][0] + 5 < L[4][0] && L[4][1] <= 0.99 && L[4][1] > 0.9 && L[4][2] < 0.055, 'loudness', L); await p.context().close();
});
await browser.close(); server.close(); fs.rmSync(site, { recursive: true, force: true }); console.log(failed ? failed + ' failed' : 'all passed'); process.exit(failed ? 1 : 0);
