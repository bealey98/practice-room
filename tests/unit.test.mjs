// The parts that need no browser: note patterns, presets, scoring and scheduling.
import test from 'node:test'; import assert from 'node:assert/strict'; import vm from 'node:vm'; import fs from 'node:fs';
const ctx = vm.createContext({ console, Math, module: undefined }); ctx.window = ctx; ctx.self = ctx;
const load = f => vm.runInContext(fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8'), ctx, { filename: f });
vm.runInContext('var Audio2 = { Mic: { thresh: 0.006 } }', ctx);
['scales.js', 'routines.js', 'core.js'].forEach(load);
vm.runInContext('var state = { settings: {} };', ctx); load('score.js'); load('fingers.js'); load('shift.js'); load('report-data.js');
import { practiceLog } from './fixtures/practice-log.mjs';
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

const IDS = ['same', 'diff'].flatMap(g => SH.PAIRS[g].flatMap(f => SH.POS.filter(p => SH.works(f, p)).map(p => f + '-' + p))), ALL = IDS.flatMap(k => [...'GDAE'].map(q => k + '-' + q));
test('every shift there is to choose: between 1st and 5th position on one string, and the note goes the way the hand goes', () => {
  assert.equal(IDS.length, 115);
  for (const id of ALL) for (const [k, m] of KEYS) {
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
  assert.equal(M.abc.split('\n')[4], '"^Travel"(!1!"_I"B1 !1!"_III"d1) "^vib."d2 | (!1!d1 !1!B1) "^vib."B2 | (!1!B1 !1!d1) (!1!d1 !1!B1) | "^vib."B3 | "^Swap"!2!"_I"c2 !1!c1 !1!"_III"d2 !1!c1 !2!"_I"c2 | "^Hide"!2!"_I"c4 !1!"_III"d4 !2!"_I"c4 |]');
  assert.deepEqual([...M.slides].map(x => [...x]), [[0, 1], [3, 4], [6, 7], [8, 9], [12, 13], [13, 14]]); assert.deepEqual([...M.small], [12, 14]);
  assert.match(SH.music(SH.make('21-13-A', 'D', true)).abc, /K:Dm\n.*"\^Swap"!2!"_I"\^c2 !1!c1 /); assert.match(SH.how(s), /takes over on C♯, and slides on up to D without the pitch dipping/);
  assert.equal(SH.title(D7()), '1st finger to 4th · 1st to 3rd position · D string'); assert.ok(SH.rings(SWAP()) && !SH.rings(D7()));
});
const fresh = o => ({ lv: { ...SH.START }, mine: [], round: { same: {}, diff: {} }, mode: {}, str: {}, days: 0, fin: 0, log: {}, ...o });
const run30 = (R, days, vib = d => d % 2 === 1) => { const out = []; for (let d = 0; d < days; d++) { const p = SH.plan(R, vib(d)); out.push(p); R = SH.advance(R, p); } return [out, R]; };
const tally = a => a.reduce((o, k) => { o[k] = (o[k] || 0) + 1; return o; }, {});
test('each day has one shift on the same finger and one changing finger, from loops as long as their frequencies add up to', () => {
  const [days, end] = run30(fresh(), 14 * 17), a = days.map(x => x.a.key), b = days.map(x => x.b.key), of = g => Object.fromEntries(Object.entries(SH.START).filter(([k]) => SH.groupOf(k) === g));
  for (let i = 0; i < a.length; i += 14) assert.deepEqual(tally(a.slice(i, i + 14)), of('same')); for (let i = 0; i < b.length; i += 17) assert.deepEqual(tally(b.slice(i, i + 17)), of('diff'));
  assert.deepEqual(JSON.parse(JSON.stringify(end.round)), { same: {}, diff: {} });
  for (const L of [a, b]) for (let i = 1; i < L.length; i++) assert.notEqual(L[i], L[i - 1], 'the same shift twice running');
  // focus is spread through the loop
  const at = b.slice(0, 34).map((k, i) => k === '21-13' ? i : -1).filter(i => i >= 0); for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 5 && at[i] - at[i - 1] <= 7, at.join());
  // every shift is met in the major and the minor, most days have one of each, and it moves round the strings
  const seen = {}; days.forEach(d => [d.a, d.b].forEach(x => { const q = seen[x.key] = seen[x.key] || { M: 0, m: 0, s: '' }; q[x.minor ? 'm' : 'M']++; q.s += x.id.slice(-1); }));
  for (const [k, q] of Object.entries(seen)) assert.ok(q.M / (q.M + q.m) > 0.3 && q.M / (q.M + q.m) < 0.7, k + JSON.stringify(q)); assert.ok(days.filter(d => d.a.minor !== d.b.minor).length / days.length > 0.85);
  assert.equal(new Set(seen['22-13'].s).size, 4); const all = tally([...Object.values(seen).map(q => q.s).join('')]); assert.ok(all.E > all.D && all.A > all.G);
  // without a vibrato section the finish is for vibrato; with one, the other four take turns
  assert.ok(days.every((d, i) => i % 2 ? d.fin !== 'settle' : d.fin === 'settle')); assert.equal(new Set(days.map(d => d.fin)).size, 5);
});
test('turning shifts on and off, focus, ones from pieces, and a day when you choose your own', () => {
  let R = fresh({ lv: { '11-12': 1, '22-13': 3, '14-13': 1 }, mine: [{ key: 'm-24-14-A-G', id: '24-14-A', tonic: 'G', minor: false, lv: 1 }, { key: 'm-off', id: '12-13-A', tonic: 'G', minor: false, lv: 0 }] });
  assert.equal(SH.loop(SH.entries(R, 'same')).length, 4); assert.equal(SH.loop(SH.entries(R, 'diff')).length, 2);
  let [days] = run30(R, 8); assert.deepEqual(tally(days.map(d => d.a.key)), { '22-13': 6, '11-12': 2 }); assert.deepEqual(tally(days.map(d => d.b.key)), { '14-13': 4, 'm-24-14-A-G': 4 });
  const own = days.find(d => d.b.own).b; assert.ok(own.id === '24-14-A' && own.tonic === 'G' && !own.minor);
  // one swapped out for the day keeps its turn
  R = fresh(); const p = SH.plan(R, false), was = p.b.key; p.b = { key: 'm-x', id: '13-13-A', tonic: 'D', minor: false, own: true }; const N = SH.advance(R, p); assert.equal(SH.plan(N, false).b.key, was); assert.notEqual(SH.plan(N, false).a.key, p.a.key);
  // turned on part-way through a loop, it joins this time round; turned off, it's gone at once
  let [, M] = run30(fresh(), 5); M = { ...M, lv: { ...M.lv, '13-14': 1 } }; delete M.lv['34-34']; const rest = run30(M, 12)[0].map(d => d.b.key); assert.ok(rest.includes('13-14') && !rest.includes('34-34'));
  // one sort all off: both come from the other
  const S1 = SH.plan(fresh({ lv: { '11-12': 1, '22-13': 1 } }), false); assert.ok(SH.groupOf(S1.a.key) === 'same' && SH.groupOf(S1.b.key) === 'same' && S1.a.key !== S1.b.key); const S2 = SH.plan(fresh({ lv: { '14-13': 1 } }), false); assert.ok(S2.a.key === '14-13' && S2.b.key === '14-13');
  assert.equal(SH.lately({ x: [{ up: [10, -20], dn: [5, -5] }] }, 'x'), 10); assert.equal(SH.lately({ x: [{ up: [10], dn: [] }] }, 'x'), null);
});
test('picking a shift off the string', () => {
  const keys = KEYS.map(([k, m]) => [k, m]);
  for (const str of 'GDAE') for (let n = 1; n <= 14; n++) { const L = SH.spellings(str, n); assert.ok(L.length >= 1 && L.every(x => SH.pickNote(str, x.j, x.acc).midi === SH.openMidi(str) + n), str + n); }
  // C sharp with the 2nd finger to A with the 4th, on the A string: 1st position to 4th
  assert.equal(SH.pickId('A', { j: 2, acc: 1 }, 2, { j: 7, acc: 0 }, 4), '24-14-A'); assert.equal(SH.pickId('A', { j: 2, acc: 1 }, 2, { j: 7, acc: 0 }, 1), null); assert.equal(SH.pickId('A', { j: 4, acc: 0 }, 1, { j: 3, acc: 0 }, 2), null); assert.equal(SH.pickId('A', { j: 2, acc: 0 }, 2, { j: 3, acc: 0 }, 3), null);
  // whatever can be picked is written in a key that has exactly those notes
  let tried = 0; for (const str of 'GDAE') for (let j1 = 1; j1 <= 7; j1++) for (const a1 of [0, 1, -1]) for (let j2 = j1 + 1; j2 <= 8; j2++) for (const a2 of [0, 1, -1]) for (let f1 = 1; f1 <= 4; f1++) for (let f2 = 1; f2 <= 4; f2++) {
    const id = SH.pickId(str, { j: j1, acc: a1 }, f1, { j: j2, acc: a2 }, f2); if (!id) continue; for (const [k, m] of SH.keysWith(id, { acc: a1 }, { acc: a2 }, keys)) { const s = SH.make(id, k, m); tried++; assert.ok(s.n1.midi === SH.pickNote(str, j1, a1).midi && s.n2.midi === SH.pickNote(str, j2, a2).midi && s.n2.midi > s.n1.midi && !/undefined|NaN/.test(SH.music(s).abc), id + k); }
  }
  assert.ok(tried > 5000);
});
test('every shift in every key is heard: landings, both ways, slow or quick, with or without vibrato', () => {
  let n = 0;
  for (const id of IDS.map((k, i) => k + '-' + 'GDAE'[i % 4])) for (const [k, m] of KEYS) for (const o of [{ slide: 0.25 }, { slide: 0.9, vib: 0.2 }]) {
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

/* ---- finger work: the dotted rhythm ---- */
const FW = ctx.FW;
// a set of the drill as the microphone reports it. click: the metronome's tempo; readings near each click come marked
// (hid), with a pitch if it could still be read (blind: it couldn't)
function dotted({ rhy = 'ls', ratio = 3, play = 60, click = 0, reps = 4, blind = false, opts = {}, jitter = 0.008, stop = 0, wrong = false, fps = 60 } = {}) {
  const o = { ...FW.DEF, ...opts, rhy }, seq = FW.notesOf(2, o).seq, beat = 60 / play, on = []; let t = 0;
  for (let r = 0; r < reps; r++) seq.forEach((n, i) => { if (stop && r * 16 + i === stop) t += 1; on.push([t + rnd() * jitter, n.midi + (wrong && (r * 16 + i) % 19 === 11 ? 2 : 0)]); t += rhy === 'even' ? beat / 4 : beat * (i % 2 === (rhy === 'ls' ? 0 : 1) ? ratio : 1) / (1 + ratio); });
  const fr = []; let k = 0, was = null;
  for (let x = 0; x < t; x += 1 / fps) {
    while (k + 1 < on.length && x - 0.02 >= on[k + 1][0]) k++;   // it takes about 20 ms to notice a change
    const m = on[k][1] + rnd() * 0.08, c = click ? x - Math.round(x / (60 / click)) * 60 / click : 9, hid = c > -0.035 && c < 0.11;
    fr.push(hid ? { t: x, midi: blind ? null : m, rms: 0.08, hid } : { t: x, midi: was == null || Math.abs(m - was) > 0.6 ? null : m, rms: 0.05 }); if (!hid) was = m;
  }
  return FW.scoreSet(fr, 2, o, click || 60);
}
test('the dotted rhythm reads true: with the click on the beat or not, at any tempo, on any string', () => {
  for (const rhy of ['ls', 'sl']) for (const ratio of [3, 2, 1.3]) for (const o of [{}, { click: 60 }, { play: 85 }, { play: 42 }, { play: 100, click: 100 }, { opts: { str: 'G', pos: 3, pat: '34' }, click: 60 }, { opts: { str: 'E', pat: '12' }, click: 60 }, { reps: 2, click: 60 }, { stop: 27, click: 60 }, { wrong: true, click: 60 }, { fps: 30, click: 60 }]) {
    const R = dotted({ rhy, ratio, ...o }), want = rhy === 'ls' ? ratio : 1 / ratio, w = JSON.stringify([rhy, ratio, o, R && [R.ratio, R.sync, R.played, R.why]]);
    assert.ok(Math.abs(Math.log(R.ratio / want)) < 0.12, w); assert.ok(ratio === 3 ? R.sync >= 85 : R.sync <= 10, w); near(R.played / (o.play || 60), 1, 0.03, w);
  }
  const e = dotted({ rhy: 'even', click: 60 }); assert.ok(e.sync >= 90 && Math.abs(e.ratio - 1) < 0.08, JSON.stringify(e));
});
test('the dotted rhythm says nothing when it can’t tell, and never the wrong way round', () => {
  // clicks loud enough to hide the notes under them: no reading, or a true one
  for (const rhy of ['ls', 'sl']) for (const play of [60, 80, 100]) { const R = dotted({ rhy, play, click: play, blind: true }); assert.ok(R.ratio == null || Math.abs(Math.log(R.ratio / (rhy === 'ls' ? 3 : 1 / 3))) < 0.35, JSON.stringify([rhy, play, R.ratio])); }
  // another string's notes, or some other pattern
  const seq = [57, 59, 57, 60, 57, 62], fr = []; for (let x = 0; x < 20; x += 1 / 60) fr.push({ t: x, midi: { 57: 71, 59: 73, 60: 74, 62: 76 }[seq[Math.floor(x / 0.25) % 6]], rms: 0.05 });
  const R = FW.scoreSet(fr, 2, { ...FW.DEF }, 60); assert.ok(R.ratio == null && R.why === 'lost', JSON.stringify(R)); assert.match(FW.verdict({ ...R, metro: true }, [], FW.DEF, {}).tips[0].how, /couldn’t follow the pattern/);
  const good = FW.verdict({ ...dotted({ click: 60 }), metro: true }, [], FW.DEF, {}); assert.ok(good.chips.find(c => c.label === 'Ratio').cls === 'ok' && good.chips.find(c => c.label === 'Rhythm').cls === 'ok' && !good.tips.some(t => /rhythm|short–long/i.test(t.head)), JSON.stringify(good));
});

// ---- the monthly report ----
{
  const RP = run('RP'), K = { C: [['major', 2, 29], ['arpMajor', 2, 13], ['harmonic', 2, 29], ['melodic', 2, 29]], G: 0, D: 0, A: 0 }, keys = {}; for (const t of Object.keys(K)) keys[t] = K.C.map(([ty, o, n]) => ({ skey: `${t}|${ty}|${o}|55`, n }));
  const help = { open: () => [], key: t => t + ' key', type: t => t, name: k => k.split('|').slice(0, 2).join(' '), plan: d => new Date(d + 'T12:00').getDay() === 6 ? 62 : 140 }, rep = (x, m, o = {}) => RP.report(x.log, m, { history: x.history, live: null, upTo: RP.monthOf(m) + '-31', help, ...o }), C = (r, id) => r.corners.find(c => c.id === id);
  const good = practiceLog({ keys }), mar = rep(good, '2027-03');
  test('report: five corners, all scored, and real improvement gets an arrow', () => {
    assert.deepEqual([...mar.corners].map(c => c.name), ['Scales', 'Intonation', 'Bow control', 'Shifts', 'Consistency']); for (const c of mar.corners) assert.ok(c.now >= 0 && c.now <= 100, c.name + c.now);
    for (const id of ['scales', 'tune', 'shift']) assert.equal(C(mar, id).dir, 'up', JSON.stringify(C(mar, id))); assert.equal(C(mar, 'time').dir, 'same'); assert.ok(!mar.rough);
    const t = C(mar, 'tune'); assert.deepEqual([...t.parts].map(p => p.name), ['Scales', 'Pieces', 'Études']);
  });
  test('report: a rough month is called one, without an up arrow in sight', () => { const r = rep(practiceLog({ keys, rough: true }), '2027-03'); assert.ok(r.rough, JSON.stringify(r.corners)); assert.ok(C(r, 'time').now > 80); assert.ok(r.high.filter(h => h.sort === 'work').length >= 3); });
  test('report: Consistency is time alone, every day counts, and a long day can’t cover for a missed one', () => {
    const day = (date, min) => ({ t: Date.parse(date + 'T10:00Z'), day: date, v: 57, kind: 'day', steps: [{ name: 'All', min: 140, el: min * 60, done: true }] }), c = L => RP.consistency(RP.daysOf(L, [], null), '2027-02', '2027-02-28', { plan: () => 140 });
    const all = n => Array.from({ length: n }, (_, i) => day('2027-02-' + String(i + 1).padStart(2, '0'), 140)); assert.equal(Math.round(c(all(28))), 100); assert.equal(Math.round(c(all(14))), 50); assert.equal(Math.round(c(all(28).map((x, i) => i % 2 ? x : day(x.day, 280)))), 100);
    assert.equal(Math.round(c([...all(14).slice(1), day('2027-02-01', 1000)])), 50); assert.equal(Math.round(c(all(28).map(x => day(x.day, 70)))), 50);
  });
  test('report: only like is compared with like', () => {
    const swap = (x, f) => ({ ...x, log: x.log.map(f) });
    // a new bowing, a different octave and another piece: figures for the month, but nothing to compare
    const a = rep(swap(good, e => e.day >= '2027-03' && e.kind === 'run' ? { ...e, bow: 'Slurred' } : e.day >= '2027-03' && e.kind === 'heard' ? { ...e, piece: 'Another' } : e), '2027-03'); assert.ok(C(a, 'scales').now > 0 && C(a, 'scales').dir == null && C(a, 'scales').old == null); assert.equal(C(a, 'tune').dir, null);
    // a piece with no name could be anything
    const b = rep(swap(good, e => e.kind === 'heard' ? { ...e, piece: null } : e), '2027-03'); assert.deepEqual([...C(b, 'tune').parts].map(p => p.compared), [true, false, false]);
    // easier scales played more often must not look like progress
    const mk = (m, type, n, score) => Array.from({ length: n }, (_, i) => ({ t: i, day: `2027-${m}-${String(i % 20 + 1).padStart(2, '0')}`, v: 57, kind: 'run', skey: `C|${type}|2|55`, bow: null, score: score + i % 3 - 1, grade: 'Pass', dev: [5, 5] })), d = rep({ log: [...mk('02', 'major', 5, 90), ...mk('02', 'arpDim7', 20, 50), ...mk('03', 'major', 20, 90), ...mk('03', 'arpDim7', 5, 50)], history: [] }, '2027-03');
    assert.ok(C(d, 'scales').now >= 81 && C(d, 'scales').by === 0 && C(d, 'scales').dir === 'same', JSON.stringify(C(d, 'scales')));
    // runs marked the old way are left out
    assert.equal(rep(swap(good, e => e.kind === 'run' && e.day < '2027-03' ? { ...e, v: 35 } : e), '2027-03').corners[0].dir, null);
  });
  test('report: too little to go on gives no score, and the first month has nothing to compare with', () => { const r = rep({ log: good.log.filter(e => e.day === '2026-12-21').slice(0, 3), history: [] }, '2026-12'); assert.ok(r.corners.slice(0, 4).every(c => c.now == null || c.dir == null)); const e = rep({ log: [], history: [] }, '2027-01'); assert.ok(e.corners.every(c => c.now == null) && e.high.length === 0 && e.days === 0); });
  test('report: highlights are true ones', () => {
    const h = Object.fromEntries(mar.high.map(x => [x.id, x])); assert.equal(h.back.head, 'Tuesday 9 March'); assert.match(h.back.text, /On Thursday you were back/); assert.equal(h.stuck.head, 'Accolay concerto');
    const wall = [...mar.high].filter(x => x.sort === 'moment').slice(0, 3).map(x => x.id); assert.ok(!wall.some(x => ['run', 'rise', 'firsts'].includes(x)), 'whole weeks and months first: ' + wall); assert.ok([...mar.high].filter(x => x.runs).length <= 2);
    assert.ok(h.key && +h.key.big.slice(0, -1) - +h.key.from.slice(0, -1) >= 3, JSON.stringify(h.key)); const ty = {}; good.log.filter(e => e.kind === 'run' && e.day >= '2027-03').forEach(e => (ty[e.skey.split('|')[1]] = ty[e.skey.split('|')[1]] || []).push(e.score)); const av = Object.fromEntries(Object.entries(ty).map(([k, v]) => [k, v.reduce((p, q) => p + q) / v.length])); assert.equal(av[h.suit.head], Math.max(...Object.values(av)));
    { const d = good.log.filter(e => e.kind === 'run' && e.day >= '2027-03').flatMap(e => e.dev), ok = d.filter(v => Math.abs(v) <= 10).length; assert.equal(h.notes.big, ok.toLocaleString('en-GB')); }
    const best = Math.max(...good.log.filter(e => e.kind === 'run' && e.day >= '2027-03').map(e => e.score)); assert.equal(h.run.big, best + '%'); assert.equal(!!h.run.gold, best > Math.max(...good.log.filter(e => e.kind === 'run' && e.day < '2027-03').map(e => e.score)));
    const total = good.history.reduce((a, d) => a + d.steps.reduce((b, s) => b + s.el, 0), 0) / 3600, mile = +h.mile.head.split(' ')[0]; assert.ok(mile <= total && mile > total - mar.mins / 60);
    assert.ok(h.rise && +h.rise.big.slice(0, -1) - +h.rise.from.slice(0, -1) >= 10); assert.ok(mar.high.every(x => x.label && !/undefined|NaN|null/.test([x.head, x.text, x.big, x.list].join())));
  });
  test('report: recordings kept for past months are the ones the highlights use', () => { const p = RP.pickRuns(good.log, '2027-03'), h = mar.high; assert.equal(p.best.t, h.find(x => x.id === 'run').runs[0].t); assert.equal(p.rise.to.t, h.find(x => x.id === 'rise').runs[1].t); });
}
