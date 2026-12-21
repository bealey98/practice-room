// Mark every saved scale run again with the marking as it is now, or with other settings, and compare.
//   node tools/remark.mjs marking.json                      the current marking
//   node tools/remark.mjs marking.json --d 82 --step 5,34   try a different Distinction line and interval curve
//   node tools/remark.mjs marking.json --list               every run, one per line
// The file comes from the app: Settings, Recordings, Marking data, Export.
import fs from 'node:fs'; import vm from 'node:vm';
const args = process.argv.slice(2), file = args.find((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--')), opt = {};
args.forEach((a, i) => { if (a.startsWith('--') && a !== '--list') opt[a.slice(2)] = args[i + 1].includes(',') ? args[i + 1].split(',').map(Number) : +args[i + 1]; });
if (!file) { console.error('Give the marking data file exported from the app.'); process.exit(1); }
const ctx = vm.createContext({ Math }); ctx.window = ctx;
vm.runInContext('var A = { Mic: { thresh: 0.006 } }; const clamp = (v, a, b) => Math.max(a, Math.min(b, v));', ctx);
vm.runInContext(fs.readFileSync(new URL('../js/score.js', import.meta.url), 'utf8') + '\nObject.assign(this, { MARK, measureRun, markRun });', ctx);
const M = { ...ctx.MARK, ...opt }, data = JSON.parse(fs.readFileSync(file, 'utf8')), G = ['Fail', 'Pass', 'Merit', 'Distinction'];
if (!data.practiceRoomMarking) { console.error('That is not a marking data file.'); process.exit(1); }
ctx.MARK.landing = M.landing;
const unpack = f => f.t.map((t, i) => ({ t: t / 1e4, midi: f.m[i] < 0 ? null : f.m[i] / 250, rms: f.r[i] / 65535, clarity: f.c[i] / 200 }));
const runs = data.traces.filter(x => x.kind === 'run' && x.mark && x.mark.heard >= x.targets.length * 0.75).map(x => ({ x, was: x.mark, now: ctx.markRun(ctx.measureRun(unpack(x.frames), x.targets, x.how), x.how, M) }));
console.log(`${runs.length} run${runs.length === 1 ? '' : 's'} re-marked${Object.keys(opt).length ? ' with ' + JSON.stringify(opt) : ''}`);
if (runs.length) {
  const count = k => G.map(g => `${g} ${runs.filter(r => r[k].grade === g).length}`).join(' · ');
  console.log('When played: ' + count('was') + '\nNow:         ' + count('now') + `\n${runs.filter(r => r.was.grade === r.now.grade).length} of ${runs.length} kept the same grade`);
  const held = {}; runs.forEach(r => { if (r.now.held) held[r.now.held] = (held[r.now.held] || 0) + 1; }); console.log('Held back by: ' + (Object.entries(held).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(' · ') || 'nothing'));
  if (args.includes('--list')) runs.forEach(({ x, was, now }) => console.log(`${x.day}  ${x.skey.padEnd(24)} ${was.grade} ${was.score} -> ${now.grade} ${now.score}  in tune ${now.tune} intervals ${now.steps} tone ${now.tone} evenness ${now.timing} speed ${now.bpm}/${x.how.target}${now.held ? ' (held by ' + now.held + ')' : ''}`));
}
// runs from before readings were kept: only where each note landed, so only the pitch can be compared
const early = Object.entries(data.recent || {}).flatMap(([k, r]) => r.runs.filter(q => q.kind === 'run').map(q => ({ k, q })));
if (early.length) {
  const p = early.map(({ q }) => ctx.markRun(q.dev.map(d => ({ onset: 1, dev: d, voiced: 0 })), { npb: 1, target: 60 }, M)), avg = k => Math.round(p.reduce((a, r) => a + (r[k] || 0), 0) / p.length);
  console.log(`\nRecent history (${early.length} runs, pitch only): in tune ${avg('tune')}% · intervals ${avg('steps')}% · together ${avg('pitch')}%. By pitch alone: ${G.map((g, i) => `${g} ${p.filter(r => (r.pitch >= M.d ? 3 : r.pitch >= M.m ? 2 : r.pitch >= M.p ? 1 : 0) === i).length}`).join(' · ')}`);
}
