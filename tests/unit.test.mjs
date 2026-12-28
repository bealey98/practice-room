// The parts that need no browser: note patterns, presets, scoring and scheduling.
import test from 'node:test'; import assert from 'node:assert/strict'; import vm from 'node:vm'; import fs from 'node:fs';
const ctx = vm.createContext({ console, Math, module: undefined }); ctx.window = ctx; ctx.self = ctx;
const load = f => vm.runInContext(fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8'), ctx, { filename: f });
vm.runInContext('var Audio2 = { Mic: { thresh: 0.006 } }', ctx);
['scales.js', 'routines.js', 'core.js'].forEach(load);
vm.runInContext('var state = { settings: {} };', ctx); load('score.js'); load('fingers.js'); load('shift.js');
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

/* ---- shifting ---- */
const SH = ctx.SH, KEYS = [...run('MAJ_KEYS').map(k => [k, false]), ...run('MIN_KEYS').map(k => [k, true])];
// Simulated playing: a list of [pitch, seconds held] and slides ['s', seconds], as the microphone would report it at 60
// readings a second: jittery, unclear for a moment at each jump, and slow to notice a change (it looks at 40 ms of sound).
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
function shiftPlay(parts, { vib = 0, rate = 5.5, noise = 0.05, dt = 1 / 60 } = {}) {
  const path = []; let prev = null;
  parts.forEach((p, i) => { const n = Math.round((p[0] === 's' ? p[1] : p[1]) / dt); for (let k = 0; k < n; k++) path.push(p[0] === null ? null : p[0] === 's' ? prev + (parts[i + 1][0] - prev) * (0.5 - 0.5 * Math.cos(Math.PI * k / n)) : p[0] + (p[0] != null && k * dt > 0.15 ? vib * Math.sin(2 * Math.PI * rate * k * dt) : 0)); if (p[0] !== 's') prev = p[0]; });
  const fr = []; let was = null;
  path.forEach((m, i) => { const w = [path[i - 2], path[i - 1], m].filter(x => x != null); let v = m == null ? null : w[w.length >> 1] + rnd() * noise; if (v != null && (was == null || Math.abs(v - was) > 0.6)) { was = v; v = null; } else was = v; fr.push({ t: i * dt, midi: v, rms: v == null ? 0.001 : 0.05 }); });
  return ctx.despike(fr);
}
const cents = (n, c) => n.midi + c / 100;
// up and back n times, by the way the shift is meant to go; err: cents off on [n1, n2]; dip: how far the swap falls
function trip(s, { n = 3, up = 0, dn = 0, slide = 0.5, hold = 1.2, dip = 0, fix = 0, start = 0 } = {}) {
  const out = [[cents(s.n1, start), hold]];
  const E = (v, k) => typeof v === 'function' ? v(k) : v;
  for (let k = 0; k < n; k++) {
    const hi = cents(s.n2, E(up, k)), lo = cents(s.n1, E(dn, k));
    if (s.kind === 'up') out.push(['s', slide], [cents(s.high, E(up, k)), 0.06]);
    else { if (dip) out.push([s.n1.midi - dip, 0.12]); out.push(['s', slide]); }
    if (fix) out.push([hi, 0.6], ['s', 0.2], [s.n2.midi, hold]); else out.push([hi, hold]);
    if (s.kind === 'up') out.push([cents(s.high, E(up, k)), 0.06], ['s', slide]); else out.push(['s', slide]);
    if (dip) out.push([s.n1.midi - dip, 0.12]);
    out.push([lo, hold]);
  }
  return out;
}
const D7 = () => SH.make('14-13-D', 'D', false), SWAP = () => SH.make('21-13-A', 'D', false);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} not near ${b}`);

test('the shifts: always between 1st and 5th position on one string, and the note goes the way the hand goes', () => {
  assert.equal(SH.TURNS.length, 24);
  const count = f => SH.TURNS.reduce((a, id) => { const k = f(SH.parse(id)); a[k] = (a[k] || 0) + 1; return a; }, {});
  assert.deepEqual(count(s => s.a + '' + s.b), { 11: 3, 14: 3, 21: 3, 22: 2, 12: 3, 32: 2, 13: 2, 33: 1, 24: 1, 34: 2, 23: 1, 31: 1 });
  SH.TURNS.forEach((id, i) => { const p = SH.parse(id), q = SH.parse(SH.TURNS[(i + 1) % 24]); assert.ok(p.a + '' + p.b !== q.a + '' + q.b, 'two alike in a row at ' + i); });
  for (const id of new Set(SH.TURNS)) for (const [k, m] of KEYS) {
    const s = SH.make(id, k, m), open = { G: 55, D: 62, A: 69, E: 76 }[s.str], w = `${id} in ${k}${m ? 'm' : ''}`;
    assert.ok(s.p >= 1 && s.q <= 5 && s.p < s.q, w); assert.ok(s.a >= 1 && s.a <= 4 && s.b >= 1 && s.b <= 4, w);
    assert.ok(s.n2.midi > s.n1.midi && s.high.midi > s.low.midi && s.low.midi > open, w);
    for (const pos of [s.p, s.q]) { const span = s.note(pos, 4).midi - s.note(pos, 1).midi; assert.ok(span >= 4 && span <= 6, w + ' hand span ' + span); }
    // solid slide: the guide note is never below the note you leave or above the one you land on
    if (s.guide) assert.ok(s.guide.midi >= s.n1.midi && s.guide.midi <= s.n2.midi, w + ' guide');
    if (s.kind === 'swap') assert.ok(s.guide.midi === s.n1.midi && s.guide.f === s.b, w + ' takes over on the same note');
    for (const M of [SH.music(s), SH.music(s, false), SH.phrase(s)]) assert.ok(/^X:1/.test(M.abc) && !/undefined|NaN/.test(M.abc + SH.how(s)), w);
    assert.ok(SH.phrase(s).notes.length === 6 && SH.phrase(s).notes.every(n => n.f >= 1 && n.f <= 4 && (n.pos === s.p || n.pos === s.q)), w + ' phrase');
  }
});
test('the shifts are written correctly', () => {
  const s = SWAP(), M = SH.music(s);
  assert.equal(M.abc.split('\n')[4], '"^Travel"!1!"_I"B2 !1!"_III"d2 !1!"_I"B2 | "^Swap"!2!"_I"c2 !1!c1 !1!"_III"d2 !1!c1 !2!"_I"c2 | "^Hide"!2!"_I"c4 !1!"_III"d4 !2!"_I"c4 |]');
  assert.deepEqual([...M.slides].map(x => [...x]), [[0, 1], [1, 2], [4, 5], [5, 6]]); assert.deepEqual([...M.small], [4, 6]);
  assert.match(SH.music(SH.make('21-13-A', 'D', true)).abc, /K:Dm\n.*"\^Swap"!2!"_I"\^c2 !1!c1 /); assert.match(SH.how(s), /takes over on C♯, and slides on up to D without the pitch dipping/);
  assert.equal(SH.title(D7()), '1st finger to 4th · 1st to 3rd position · D string'); assert.ok(SH.rings(SWAP()) && !SH.rings(D7()));
});
test('two shifts a day, one major and one minor, through all 24, and the weak one comes back', () => {
  let R = { next: 0, cycle: 0, days: 0, fin: 0, log: {} }; const seen = {};
  for (let d = 0; d < 24; d++) { const p = SH.plan(R); assert.ok(p.a.minor !== p.b.minor && p.a.id !== p.b.id); [p.a, p.b].forEach(x => { (seen[x.id] = seen[x.id] || []).push(x.minor); }); R = SH.advance(R, p); }
  assert.deepEqual([R.next, R.cycle], [0, 2]); for (const id of SH.TURNS) assert.ok(new Set(seen[id]).size === 2, id + ' in both');
  R = { next: 0, cycle: 0, days: 0, fin: 0, log: { '13-13-A': [{ d: 'x', up: [20, 25, 18], dn: [3, 4] }], '14-12-E': [{ d: 'x', up: [2, 5], dn: [3, 4] }] } }; const all = [];
  for (let d = 0; d < 28; d++) { const p = SH.plan(R); assert.equal(!!p.b.weak, d % 4 === 3 && p.a.id !== '13-13-A', 'day ' + d); assert.ok(p.a.minor !== p.b.minor && p.a.id !== p.b.id); if (p.b.weak) assert.equal(p.b.id, '13-13-A'); all.push(p.a.id, ...(p.b.weak ? [] : [p.b.id])); R = SH.advance(R, p); }
  assert.deepEqual(all.slice(0, 48), [...SH.TURNS, ...SH.TURNS], 'nothing is missed out');
});
test('every shift in every key is heard: landings, both ways, slow or quick, with or without vibrato', () => {
  let n = 0;
  for (const id of new Set(SH.TURNS)) for (const [k, m] of KEYS) for (const o of [{ slide: 0.25 }, { slide: 0.9, vib: 0.2 }]) {
    const s = SH.make(id, k, m), L = SH.shifts(shiftPlay(trip(s, { up: -18, dn: 9, ...o }), { vib: o.vib || 0 }), s), w = `${id} ${k}${m ? 'm' : ''} ${o.slide}`, up = L.filter(x => x.dir === 'up'), dn = L.filter(x => x.dir === 'dn');
    assert.ok(up.length === 3 && dn.length === 3 && L.every(x => !x.travel), `${w}: ${up.length} up, ${dn.length} down`);
    up.forEach(x => near(x.err, -18, 6, w + ' up')); dn.forEach(x => near(x.err, 9, 6, w + ' down')); assert.ok(L.every(x => !x.dip), w + ' false dip'); n++;
  }
  assert.ok(n > 900);
});
test('a dip where the fingers swap is noticed, and a solid slide isn’t mistaken for one', () => {
  for (const id of ['21-13-A', '21-13-E', '32-13-E', '32-13-G', '21-35-E', '31-14-G']) for (const [k, m] of [['D', false], ['D', true], ['Bb', false]]) {
    const s = SH.make(id, k, m), drop = s.n1.midi - s.low.midi;
    const bad = SH.verdict(SH.shifts(shiftPlay(trip(s, { dip: drop })), s), s), good = SH.verdict(SH.shifts(shiftPlay(trip(s), { vib: 0.25 }), s), s);
    assert.match(bad.tips[0], /The pitch dips as the fingers swap \(6 of 6\)/, id + k); assert.ok(good.tips.join() === 'No dip in the swap.' && good.say === 'Up and down both in tune.', id + k + JSON.stringify(good));
  }
  // a dip held long enough to be a note of its own is still a dip
  const s = SWAP(), slow = trip(s, { dip: 2 }).map(p => p[1] === 0.12 ? [p[0], 0.6] : p), v = SH.verdict(SH.shifts(shiftPlay(slow), s), s); assert.match(v.tips[0], /dips/);
});
test('shifting feedback says what went wrong', () => {
  const s = D7(), say = (o, p) => SH.verdict(SH.shifts(shiftPlay(trip(s, o), p), s), s);
  assert.deepEqual({ ...say({}), up: 0, dn: 0, tips: [...say({}).tips] }, { say: 'Up and down both in tune.', tips: [], up: 0, dn: 0, dips: 0, swaps: 0, travel: false });
  let v = say({ up: -14.5, n: 4 }); assert.match(v.say, /^Up: about 1[45]¢ flat, every time\. Down: in tune\.$/); assert.equal(v.tips.join(), 'Reach a touch further going up.');
  v = say({ dn: -20, n: 4 }); assert.equal(v.tips.join(), 'Stop a touch sooner coming back.'); v = say({ dn: 20, n: 4 }); assert.equal(v.tips.join(), 'Come back a touch further.');
  v = say({ up: k => [-22, 16, -5, 20][k], n: 4 }); assert.match(v.say, /Up: anywhere from 2\d¢ flat to [12]\d¢ sharp/); assert.match(v.tips[0], /Go back to Travel/);
  v = say({ up: 20, dn: 20, start: 20, n: 4 }); assert.match(v.tips[0], /right size.*note before that’s (19|20|21)¢ sharp/);
  v = say({ up: -30, fix: 1, n: 4 }); assert.match(v.tips.join(' '), /fixing these by ear/);
  assert.ok(say({ n: 1 }).few); assert.ok(SH.verdict([], s).few);
  // Travel on its own, one finger there and back
  for (const q of [D7(), SWAP()]) { const p = [[q.low.midi, 1]]; for (let k = 0; k < 3; k++) p.push(['s', 0.8], [q.high.midi - 0.16, 1], ['s', 0.8], [q.low.midi, 1]); const L = SH.shifts(shiftPlay(p), q), t = SH.verdict(L, q); assert.ok(t.travel && L.length === 6, 'travel'); assert.match(t.say, /^Up: about 1[567]¢ flat, every time\. Down: in tune\.$/); assert.ok(!/dip/.test(t.tips.join())); }
  // silence between two notes isn't a shift; separate bows are
  const gap = t => SH.shifts(shiftPlay([[s.n1.midi, 1], [null, t], [s.n2.midi, 1]]), s).length; assert.equal(gap(1.5), 0); assert.equal(gap(0.15), 1);
  // a slide on its own never counts as a note
  assert.equal(SH.notes(shiftPlay([[s.n1.midi, 0.6], ['s', 2], [s.n2.midi, 0.1]]), SH.targets(s)).map(x => x.role).join(), 'n1');
});
