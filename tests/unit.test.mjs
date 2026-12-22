// The parts that need no browser: note patterns, presets, scoring and scheduling.
import test from 'node:test'; import assert from 'node:assert/strict'; import vm from 'node:vm'; import fs from 'node:fs';
const ctx = vm.createContext({ console, Math, module: undefined }); ctx.window = ctx; ctx.self = ctx;
const load = f => vm.runInContext(fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8'), ctx, { filename: f });
vm.runInContext('var Audio2 = { Mic: { thresh: 0.006 } }', ctx);
['scales.js', 'routines.js', 'core.js'].forEach(load);
vm.runInContext('var state = { settings: {} };', ctx); load('score.js'); load('fingers.js');
const run = code => vm.runInContext(code, ctx);

test('every preset adds up to its length, and the main piece is never squeezed out', () => {
  const { LEVELS, TIMES, build } = ctx.Presets;
  for (const l of Object.keys(LEVELS)) for (const t of TIMES) {
    const steps = build(l, t), alt = {}; let sum = 0;
    steps.forEach(s => { if (s.alt) alt[s.alt] = s.min; else sum += s.min; });
    assert.equal(sum + Object.values(alt).reduce((a, b) => a + b, 0), t, `${l} ${t}`);
    const pieces = steps.filter(s => s.kind === 'pieces').map(s => s.min); assert.ok(pieces.every(m => m <= pieces[0]), `${l} ${t}: ${pieces}`);
    assert.ok(steps.every(s => s.min >= 3));
  }
});
test('variations go right to the top, resolve, and mirror on the way down', () => {
  const { Scales: Sc } = ctx, name = n => 'CDEFGAB'[n.li] + (n.acc > 0 ? '#' : n.acc < 0 ? 'b' : '');
  const make = (t, type, oct, p) => Sc.variation(Sc.scaleNotes(t, type, oct, Sc.startOctaves(t, type, oct)[0]), p);
  // the spec's counts for two octaves: notes in each direction, resolving note included
  for (const [p, each] of [['3rds', 27], ['4ths', 25], ['3note', 39], ['6ths', 21]]) for (const type of ['major', 'melodic', 'harmonic']) {
    const v = make('D', type, 2, p); assert.equal(v.half, each); assert.equal(v.notes.length, each * 2);
    const top = Math.max(...v.notes.map(n => n.midi)); assert.equal(v.notes[v.half - 1].midi, top); assert.equal(v.notes[v.half].midi, top); assert.equal(v.notes.at(-1).midi, v.notes[0].midi);
    if (p !== '3note') { let at = 0; v.notes.forEach((n, i) => { if (i === v.half) assert.equal(at % 4, 0); at += n.len || 1; }); assert.equal(at % 4, 0); }
    if (type !== 'melodic') { const core = Array.from(v.notes).filter(n => !n.len).map(n => n.midi); assert.deepEqual(core, core.slice().reverse()); }
  }
  assert.equal(Array.from(make('D', 'major', 2, '3rds').notes.slice(22, 32), name).join(' '), 'A C# B D D D B C# A B');
});

// a simulated scale: per-note cents over time, sampled as the microphone would
const T = [62, 64, 66, 67, 69, 71, 73, 74, 76, 78], open = T.map(m => [62, 69, 76].includes(m));
function play(cents, { dur = 0.45, lens } = {}) {
  const fr = []; let start = 0, t = 0;
  T.forEach((m, k) => { const d = lens ? lens[k] : dur; for (; t < start + d; t += 1 / 60) { const w = t - start; fr.push({ t, midi: w < 0.012 ? null : m + cents(k, w) / 100, rms: 0.05, clarity: 0.95 }); } start += d; });
  return fr;
}
const clampW = x => Math.max(0, Math.min(1, x));
const score = (fr, o = {}) => { ctx._f = fr; ctx._T = T; ctx._o = { npb: 2, target: 66, open, ...o }; return run('scoreScaleRun(_f, _T, _o)'); };
test('a clean run is a distinction', () => { const r = score(play(() => 2)); assert.equal(r.grade, 'Distinction'); assert.equal(r.heard, T.length); });
test('a brief octave slip changes nothing', () => { const r = score(play((k, w) => k === 3 && w > 0.1 && w < 0.14 ? 1200 : 0)); assert.ok(r.notes.every(n => Math.abs(n.dev) < 3)); });
test('a semitone wrong is marked wrong and only there', () => { const r = score(play(k => k === 4 ? 100 : 0)); assert.ok(Math.abs(r.notes[4].dev - 100) < 5); assert.ok(r.notes.every((n, i) => i === 4 || Math.abs(n.dev) < 3)); });
test('steady sharpness keeps its intervals; lurching either side loses them', () => {
  const same = score(play(() => 20), { open: [] }), alt = score(play(k => k % 2 ? 20 : -20), { open: [] });
  assert.equal(same.tune, alt.tune); assert.equal(same.steps, 100); assert.ok(alt.steps <= 12, String(alt.steps)); assert.ok(same.pitch - alt.pitch >= 40);
});
test('one stray note is charged once, on the way in', () => { const r = score(play(k => k === 6 ? 25 : 0), { open: [] }); assert.ok(Math.abs(r.notes[6].step - 25) < 3); assert.ok(Math.abs(r.notes[7].step) < 3); });
test('slow drift keeps its intervals but not its tuning', () => { const r = score(play(k => k * 4), { open: [] }); assert.ok(r.steps > 95); assert.ok(r.tune < 70); });
test('playing sharp against an open string costs an interval', () => { const r = score(play(k => open[k] ? 0 : 20)); assert.ok(r.steps < 80); assert.equal(r.notes[4].step, null); assert.ok(Math.abs(r.notes[5].step - 20) < 3); });
test('a note is marked where it lands: sliding into tune earns nothing and costs nothing more', () => {
  const slid = score(play((k, w) => k === 5 ? -25 * (1 - clampW((w - 0.25) / 0.1)) : 0)), left = score(play(k => k === 5 ? -25 : 0));
  assert.ok(Math.abs(slid.notes[5].dev - left.notes[5].dev) < 3); assert.equal(slid.score, left.score);
});
test('vibrato is heard as its centre', () => { const r = score(play((k, w) => 15 * Math.sin(2 * Math.PI * 5.5 * w + k))); assert.ok(r.tune > 70); });
test('one long hesitation holds the grade back; steady slow playing keeps its evenness', () => {
  const r = score(play(() => 0, { lens: T.map((_, k) => k === 5 ? 1.5 : 0.45) })); assert.ok(r.timing < 75); assert.notEqual(r.grade, 'Distinction');
  assert.ok(score(play(() => 0, { dur: 0.6 })).timing > 95);
});
test('repeated top notes are one stretch of sound: marked once, held as long as you like, bow changes heard or not', () => {
  const run2 = (T2, len, secs, gap) => { const fr = []; let start = 0, t = 0; T2.forEach((m, k) => { const d = secs[k]; for (; t < start + d; t += 1 / 60) { const w = t - start; fr.push({ t, midi: w < 0.012 || (gap && w > d - gap) ? null : m + 0.03, rms: 0.05, clarity: 0.95 }); } start += d; }); ctx._f = fr; ctx._T = T2; ctx._o = { npb: 2, target: 80, len }; return run('scoreScaleRun(_f, _T, _o)'); };
  const T2 = [62, 66, 64, 67, 66, 69, 69, 69, 66, 67, 64, 66, 62, 62], len = T2.map((_, i) => i === 6 || i === 13 ? 2 : 1), q = 0.375;
  for (const [hold, gap] of [[2, 0], [2, 0.06], [4, 0], [1, 0.06]]) {
    const r = run2(T2, len, len.map((l, i) => i === 6 ? hold * q : l * q), gap); assert.equal(r.grade, 'Distinction', `hold ${hold}`); assert.ok(r.timing > 90, `${r.timing}`); assert.equal(r.heard, 14);
    assert.equal(r.notes.filter(n => n.rep).length, 3); assert.ok(r.notes.every(n => Math.abs(n.dev - 3) < 2)); assert.ok(Math.abs(r.bpm - 80) <= 2);
  }
});
test('finger drills: the right notes for the string and position', () => {
  assert.equal(ctx.FW.fingerMidi('A', 1, '23', 2), 73); assert.equal(ctx.FW.fingerMidi('G', 1, '12', 0), 55);
});
