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
test('variations never repeat a note and keep every group whole', () => {
  for (const [t, type] of [['D', 'major'], ['D', 'melodic'], ['G', 'harmonic']]) for (const p of Object.keys(ctx.Scales.VARIATIONS)) {
    const v = ctx.Scales.variation(ctx.Scales.scaleNotes(t, type, 2, ctx.Scales.startOctaves(t, type, 2)[0]), p);
    v.notes.forEach((n, i) => { if (i) assert.notEqual(n.midi, v.notes[i - 1].midi); });
    assert.equal(v.groups[v.groups.length - 1][1], v.notes.length - 1);
  }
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
test('finger drills: the right notes for the string and position', () => {
  assert.equal(ctx.FW.fingerMidi('A', 1, '23', 2), 73); assert.equal(ctx.FW.fingerMidi('G', 1, '12', 0), 55);
});
