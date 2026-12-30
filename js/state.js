/* Practice Room: Saved state: loading and saving it, bringing older data up to date, sessions, and the day's schedule. */
'use strict';
// if the saved data can't be read it's set aside (not overwritten), so it can still be rescued
let loadTrouble = false;
function load(k) {
  let raw = null;
  try { raw = localStorage.getItem(k); return JSON.parse(raw) || null; }
  catch (e) { loadTrouble = true; try { if (raw) localStorage.setItem(k + '.damaged', raw); } catch (e2) {} return null; }
}
const savedRaw = (() => { try { return localStorage.getItem(KEY); } catch (e) { return null; } })();
const saved = load(KEY), older = saved ? null : load(OLD_KEY);
const FRESH = !saved && !older;   // nobody has used the app on this device yet
const state = saved || migrate(older);
// the first time a new version runs, keep a copy of the data as the old one left it
if (saved && state.ver !== VERSION) { try { localStorage.setItem(KEY + '.prev', JSON.stringify({ to: VERSION, data: savedRaw })); } catch (e) {} }
state.ver = VERSION;
function migrate(o) {
  const s = {};
  if (!o) return s;
  s.settings = o.settings; s.fing = o.fing; s.history = o.history;
  if (o.steps) s.steps = o.steps.map(st => ({
    id: st.id, name: st.name, min: st.min, note: st.note || '',
    kind: st.rot === 'tone' ? 'tone' : st.preset === 'vibrato' ? 'vibrato' : st.rot === 'key' ? 'scales' : st.rot === 'kreutzer' ? 'study'
      : st.tool === 'trace' ? 'pieces' : st.tool === 'drone' ? 'drone' : st.tool === 'metro' ? 'basic' : 'plain'
  }));
  return s;
}
state.settings = Object.assign({ aRef: 440, dayStart: 4, keyOfWeek: 'D', timbre: 'cello', droneVol: 0.6, droneMode: 'root5', droneHigh: false, traceTuning: 'just', aec: false, theme: 'dark', autoFull: true }, state.settings);
state.metro = Object.assign({ beats: 4, sub: 1, accent: true }, state.metro || {});
if (state.metro.vol == null) state.metro.vol = state.metro.sound === false ? 0 : 0.7;   // (0.45 is as loud as it was before there was a slider)
delete state.metro.sound; A.Metro.setVol(state.metro.vol);
state.play = Object.assign({ tempo: {}, target: {}, guide: false, last: null }, state.play || {});
state.metro.ramp = Object.assign({ on: false, to: 160, step: 2, every: 4 }, state.metro.ramp);
/* Sessions: named routines, each a list of steps, some picked automatically on certain weekdays ('days', by
   Date.getDay()). state.day.plan is the id of the one in use today and state.steps is its steps.
   Everything in this block brings data saved by earlier versions up to that shape. */
if (FRESH) {
  state.sessions = [{ id: 'main', name: 'My routine', days: [], steps: Presets.build('mid', 45).map(s => ({ id: uid(), ...s })) }];
  state.mainSession = 'main'; state.needSetup = true;
}
if (!state.sessions) {
if (!state.steps) state.steps = DEFAULT_STEPS.map(s => ({ id: uid(), note: '', ...s }));
state.steps.forEach(s => { if (!KINDS[s.kind]) s.kind = 'plain'; });
if (!state.sightV) { state.steps.forEach(s => { if (s.kind === 'basic' && /sight/i.test(s.name)) s.kind = 'sight'; }); state.sightV = 1; }
if (!state.toneV) {   // tone step grows to 8 min (shapes, then 1 min of long bows per string); vibrato trace hidden by default
  state.steps.forEach(st => { if (st.kind === 'tone' && st.min < 8) st.min = 8; });
  state.steps.filter(st => st.kind === 'vibrato').forEach(st => { if (state.stepTools && state.stepTools[st.id]) delete state.stepTools[st.id].trace; });
  state.toneV = 1;
}
if (!state.etudeV) {   // one 20-minute étude step instead of separate étude sections
  const isEt = s => s.kind === 'study' || /[ée]tude|study|studies|[šs]ev[čc][íi]k|kreutzer|wohlfahrt|kayser|mazas|dont/i.test(s.name);
  const i = state.steps.findIndex(isEt);
  if (i >= 0) {
    const keep = state.steps[i];
    state.steps = state.steps.filter(s => s === keep || !isEt(s));
    Object.assign(keep, { name: 'Études', min: 20, kind: 'study' });
    if (state.day && state.day.idx != null) state.day.idx = Math.min(state.day.idx, state.steps.length - 1);
  }
  state.etudeV = 1;
}
// Two routines: the everyday one and a shorter one for Saturdays (lesson day). A Saturday step shares its id with the
// everyday step of the same kind, so tools, tempos and the day's progress follow it if you switch routine mid-day.
// state.steps is whichever routine today uses.
const SAT_SCALES = ['major', 'harmonic', 'arpMajor', 'arpDom7'];
function makeSat(main) {
  return [['tone', 5, 'Long bows on each string, then a shape or two.'], ['scales', 20, 'A shorter list today.'], ['pieces', 35, 'One piece: whichever your lesson is on.']]
    .map(([kind, min, note]) => {
      const m = main.find(x => x.kind === kind);
      return { id: m ? m.id : uid(), name: kind === 'pieces' ? 'Piece' : kind === 'scales' ? 'Scales and arpeggios' : m ? m.name : KINDS[kind].label, min, kind, note, ...(kind === 'scales' ? { scaleTypes: SAT_SCALES.slice() } : {}), ...(kind === 'pieces' ? { onePiece: true } : {}) };
    });
}
if (!state.routine) state.routine = state.steps;
delete state.steps;
if (!state.satV) { state.satSteps = makeSat(state.routine); state.satOn = true; state.satV = 1; }
// Finger work joins the routine alternating with vibrato: the two share an 'alt' group and each day uses one of them.
if (!state.fwV) {
  const vi = state.routine.findIndex(x => x.kind === 'vibrato');
  if (vi >= 0 && !state.routine.some(x => x.kind === 'fingers')) { const v = state.routine[vi]; v.alt = 'vib'; state.routine.splice(vi + 1, 0, { id: uid(), name: 'Finger work', min: v.min, kind: 'fingers', note: '', alt: 'vib' }); }
  state.fwV = 1;
}
// The scales hour reshaped: core scales 25 min (an A/B split of the list), the main piece moved up, scale variations
// (20 min, a four-day rotation), sight-reading 10, études, then older pieces to finish.
if (!state.svV) {
  const R = state.routine, by = k => R.find(x => x.kind === k);
  if (!by('scalevar')) {
    const sc = by('scales'), pc = by('pieces'), sr = by('sight'), et = by('study');
    if (sc) { sc.min = 25; sc.name = 'Core scales and arpeggios'; sc.split = true; }
    if (pc) { pc.name = 'Main piece'; pc.min = 20; pc.onePiece = true; }
    if (sr) sr.min = 10;
    const sv = { id: uid(), name: 'Scale variations', min: 20, kind: 'scalevar', note: '' };
    const old = { id: uid(), name: 'Older pieces', min: 20, kind: 'pieces', note: '', otherPieces: true };
    const moved = [sc, pc, sr, et].filter(Boolean), before = sc ? R.slice(0, R.indexOf(sc)).filter(x => !moved.includes(x)) : [];
    const rest = R.filter(x => !moved.includes(x) && !before.includes(x));
    state.routine = [...before, sc, pc, sv, sr, et, ...rest, old].filter(Boolean);
  }
  state.svV = 1;
}
state.sessions = [{ id: 'main', name: 'Full routine', days: [], steps: state.routine }];
if (state.satSteps && state.satSteps.length) state.sessions.push({ id: 'sat', name: 'Saturday', days: state.satOn === false ? [] : [6], steps: state.satSteps });
state.mainSession = 'main';
delete state.routine; delete state.satSteps; delete state.satOn;
}
state.sessions.forEach(x => { x.days = x.days || []; x.steps.forEach(s => { if (!KINDS[s.kind]) s.kind = 'plain'; }); });
// More of the routine goes to the main piece: five minutes each from vibrato/finger work, scale variations and older pieces.
if (!state.mainPieceV) {
  const R = (state.sessions.find(x => x.id === state.mainSession) || state.sessions[0]).steps, ps = R.filter(x => x.kind === 'pieces'), sv = R.find(x => x.kind === 'scalevar');
  if (sv && ps.length > 1) {
    const cut = x => { const c = Math.max(0, Math.min(5, x.min - 5)); x.min -= c; return c; };
    let got = cut(sv) + cut(ps[ps.length - 1]);
    const vib = R.filter(x => x.kind === 'vibrato' || x.kind === 'fingers').map(cut); got += Math.max(0, ...vib);   // the two take turns, so that's one five minutes
    ps[0].min += got;
  }
  state.mainPieceV = 1;
}
// piece lists became notes, kept per step: a step's old pieces become its first notes
if (!state.pieceNotes) {
  state.pieceNotes = {};
  const ps = state.pieces || [], mi = clamp((state.ui && state.ui.onePiece) || 0, 0, Math.max(0, ps.length - 1));
  const text = p => p.name + (p.focus ? ': ' + p.focus : '');
  state.sessions.forEach(x => x.steps.forEach(s => {
    if (s.kind !== 'pieces' || state.pieceNotes[s.id]) return;
    const list = s.otherPieces ? ps.filter((_, i) => i !== mi) : s.onePiece ? ps.slice(mi, mi + 1) : ps;
    state.pieceNotes[s.id] = list.map(p => ({ id: uid(), text: text(p) }));
  }));
  delete state.pieces;
}
state.fw = Object.assign({ next: 1, maxClean: null, opts: {}, log: [] }, state.fw);
state.sv = Object.assign({ next: 0 }, state.sv);
if (!state.fwRhyV) {   // (before version 50 the dotted rhythm was misread, so those readings are dropped)
  for (const l of (state.fw && state.fw.log) || []) if (l.drill === 2) l.sets.forEach(x => { delete x.sync; delete x.ratio; });
  if (state.day && state.day.fwSets) state.day.fwSets = state.day.fwSets.filter(x => x.drill !== 2);
  state.fwRhyV = 1;
}
state.shift = Object.assign({ days: 0, fin: 0, guides: true, log: {}, mine: [], round: { same: {}, diff: {} }, mode: {}, str: {} }, state.shift);   // see shift.js
if (!state.shift.lv) {   // it was a fixed list, with results kept string by string
  state.shift.lv = { ...SH.START }; delete state.shift.next; delete state.shift.cycle; state.shift.fin %= 4;
  const log = {}; for (const [id, days] of Object.entries(state.shift.log)) { const k = id.split('-').slice(0, 2).join('-'); log[k] = [...(log[k] || []), ...days].sort((a, b) => a.d < b.d ? -1 : 1).slice(-12); }
  state.shift.log = log;
}
const SV_ORDER = ['3rds', '4ths', '3note', '6ths'];
/* Daily variety. Vibrato/finger work alternate strictly; the core scales' Day A/B and the scale variation are picked
   each day from what's left in their current round (both A and B every two practised days, all four variations
   every four, no variation twice running, no core day three times running), choosing the combination whose pairings
   (with each other and with vibrato or finger work) were seen longest ago. So the cycles never lock together.
   A day's choices only count once you've practised that section (over a minute). */
function schedCycles() { return { ab: ['A', 'B'], sv: SV_ORDER, fw: [1, 2, 3, 4] }; }
function schedCands(sc, c, items) {
  const r = sc.round[c] = sc.round[c] || [];
  let rem = items.filter(x => !r.includes(x));
  if (!rem.length) { sc.round[c] = []; rem = items.slice(); if (items.length > 2) rem = rem.filter(x => x !== sc.last[c]); }
  if (items.length === 2 && sc.streak[c] >= 2) rem = rem.filter(x => x !== sc.last[c]);
  return rem.length ? rem : items.slice();
}
function schedPick(sc, v) {
  const C = schedCycles(), ca = schedCands(sc, 'ab', C.ab), cs = schedCands(sc, 'sv', C.sv), cf = v === 'fingers' ? schedCands(sc, 'fw', C.fw) : [null];
  // natural order first (alternate, next in turn), so ties keep the familiar sequence
  const nat = (items, last) => { const i = items.indexOf(last); return items.slice(i + 1).concat(items.slice(0, i + 1)); };
  const oa = nat(C.ab, sc.last.ab).filter(x => ca.includes(x)), os = nat(C.sv, sc.last.sv).filter(x => cs.includes(x)), of = v === 'fingers' ? nat(C.fw, sc.last.fw).filter(x => cf.includes(x)) : [null];
  const age = (f) => { for (let i = sc.hist.length - 1; i >= 0; i--) if (f(sc.hist[i])) return sc.hist.length - i; return 99; };
  let best = null;
  for (const ab of oa) for (const sv of os) for (const fw of of) {
    let score = Math.min(age(h => h.v === v && h.ab === ab), 12) + Math.min(age(h => h.v === v && h.sv === sv), 12) + Math.min(age(h => h.ab === ab && h.sv === sv), 12);
    if (fw != null) score += Math.min(age(h => h.fw === fw && h.sv === sv), 12) + Math.min(age(h => h.fw === fw && h.ab === ab), 12);
    if (!best || score > best.score) best = { ab, sv, fw, score };
  }
  return best || { ab: oa[0] || 'A', sv: os[0] || SV_ORDER[0], fw: of[0] };
}
// In 15 minutes or less there's a drill and one variation; with more, both the major and the minor. When it's one, each
// pattern swaps between major and minor from one time to the next, so over eight days it's half and half.
const svShort = st => st.min <= 15;
const svMinor = pat => { const m = (state.sv.minor || {})[pat]; return m != null ? m : pat === '4ths' || pat === '3note'; };
function schedState() { return (state.sched = Object.assign({ round: {}, last: {}, streak: {}, hist: [] }, state.sched)); }
function schedPlan() {
  const d = state.day, sc = schedState();
  const vib = sess().steps.find(x => x.alt === 'vib' && d.alt && d.alt.vib === x.id), v = vib && vib.kind === 'fingers' ? 'fingers' : 'vibrato';   // (shifting counts as a vibrato day, as it always has)
  const pk = schedPick(sc, v);
  d.svPat = pk.sv; d.coreAB = pk.ab; d.svSc = null; d.coreReview = null; if (pk.fw != null && !d.fwDrill) d.fwDrill = pk.fw;
}
function schedCommit(prev, did) {
  const steps = (sessById(prev.plan) || mainSess()).steps, sc = schedState(), vib = steps.find(x => x.alt === 'vib' && prev.alt && prev.alt.vib === x.id), v = vib ? vib.kind === 'fingers' ? 'fingers' : 'vibrato' : null;
  const put = (c, x) => { if (x == null) return; (sc.round[c] = sc.round[c] || []).push(x); sc.streak[c] = sc.last[c] === x ? (sc.streak[c] || 1) + 1 : 1; sc.last[c] = x; };
  const split = steps.some(x => x.kind === 'scales' && x.split);
  const ab = prev.coreAB && split && did('scales') ? prev.coreAB : null, sv = prev.svPat && did('scalevar') ? prev.svPat : null, fw = v === 'fingers' && prev.fwDrill && did('fingers') ? prev.fwDrill : null;
  put('ab', ab); put('sv', sv); put('fw', fw);
  if (sv && svShort(steps.find(x => x.kind === 'scalevar'))) (state.sv.minor = state.sv.minor || {})[sv] = !svMinor(sv);   // the other of major and minor next time
  if (ab || sv || fw) { sc.hist.push({ v, ab, sv, fw }); sc.hist = sc.hist.slice(-40); }
}
const CORE_AB = { A: ['major', 'melodic', 'arpMajor', 'arpDom7'], B: ['harmonic', 'arpMinor', 'arpDim7'] };
const sessById = id => state.sessions.find(x => x.id === id);
const mainSess = () => sessById(state.mainSession) || state.sessions[0];
const sess = () => (state.day && sessById(state.day.plan)) || mainSess();
// steps for another session, sharing ids with the main one's steps of the same kind: a section's progress today, its
// tools, tempos and notes then follow it when you switch session
function adoptIds(steps) {
  const pool = mainSess().steps.slice();
  return steps.map(s => {
    let i = pool.findIndex(x => x.kind === s.kind && x.name === s.name); if (i < 0) i = pool.findIndex(x => x.kind === s.kind);
    return { ...s, id: i >= 0 ? pool.splice(i, 1)[0].id : uid() };
  });
}
// which member of an alternating group is in today's routine
function altPick(base, g) {
  const ms = base.filter(x => x.alt === g); if (ms.length < 2) return ms[0] && ms[0].id;
  const want = state.day && state.day.alt && state.day.alt[g];
  return ms.some(x => x.id === want) ? want : ms[0].id;
}
// A step can go along with one that alternates (withId): it's in on the days that one is, so trills and vibrato together
// take turns with finger work.
const partnerOf = (base, x) => (x.withId && base.find(q => q.id === x.withId && q.alt)) || null;
// every: 2 on such a step means only every other time. Whether it's in today is settled at the start of the day.
const inToday = x => !x.every || !!(state.day && state.day.withIn && state.day.withIn[x.id]);
// less: { withId, by } on a step means it's that many minutes shorter on days with the other one. (A shorter copy stands
// in for the step, always the same object, so it can be compared.)
const shorter = new WeakMap();
function trimmed(x, by) { let y = shorter.get(x); if (!y) shorter.set(x, y = {}); Object.keys(y).forEach(k => { if (!(k in x)) delete y[k]; }); return Object.assign(y, x, { min: Math.max(1, x.min - by) }); }
const altName = (base, m) => base.filter(x => x === m || x.withId === m.id && inToday(x)).map((x, i) => i ? x.name.charAt(0).toLowerCase() + x.name.slice(1) : x.name).join(' and ');
const altGroups = base => [...new Set(base.filter(x => x.alt).map(x => x.alt))].filter(g => base.filter(x => x.alt === g).length > 1);
// a new day (or a session not used yet today) takes the next member of each group after the one last practised
function pickAlts() {
  const d = state.day, steps = sess().steps; d.alt = d.alt || {}; state.altLast = state.altLast || {};
  for (const g of altGroups(steps)) {
    const ms = steps.filter(x => x.alt === g); if (ms.some(x => x.id === d.alt[g])) continue;
    const last = ms.findIndex(x => x.id === state.altLast[g]);
    // the first time, finger work goes first
    d.alt[g] = last < 0 ? (ms.find(x => x.kind === 'fingers') || ms[0]).id : ms[(last + 1) % ms.length].id;
  }  for (const x of steps) if (x.every) { d.withIn = d.withIn || {}; if (!(x.id in d.withIn)) d.withIn[x.id] = !(state.withLast || {})[x.id]; }
}
// put a step that comes every other time into today, or take it out, keeping your place
function setIn(x, on) {
  const d = state.day, cur = curStep(), was = d.running; pauseTimer(); (d.withIn = d.withIn || {})[x.id] = on;
  const j = cur ? state.steps.findIndex(q => q.id === cur.id) : -1; d.idx = j >= 0 ? j : Math.max(0, state.steps.findIndex(q => !prog(q.id).done));
  d.finished = d.tuned && state.steps.every(q => prog(q.id).done); if (was && !d.finished) startTimer(); save();
}
// swap today's member of a group, keeping your place
function swapAlt(g) {
  const d = state.day, cur = curStep(), was = d.running, base = sess().steps, ms = base.filter(x => x.alt === g);
  pauseTimer();
  const i = ms.findIndex(x => x.id === altPick(base, g)), nx = ms[(i + 1) % ms.length];
  d.alt = d.alt || {}; d.alt[g] = nx.id;
  let j = cur ? state.steps.findIndex(x => x.id === cur.id) : -1;
  if (j < 0 && cur && (cur.alt || (partnerOf(base, cur) || {}).alt) === g) j = state.steps.findIndex(x => x.id === nx.id || x.withId === nx.id);
  d.idx = j >= 0 ? j : Math.max(0, state.steps.findIndex(x => !prog(x.id).done));
  if (was) startTimer();
  save();
  return nx;
}
Object.defineProperty(state, 'steps', {
  enumerable: false, configurable: true,
  get() {
    const base = sess().steps; if (!base.some(x => x.alt)) return base;
    // (one already practised today stays in, so its time still counts)
    const began = x => { const p = state.day && state.day.prog && state.day.prog[x.id]; return !!p && (p.el > 0 || p.done); };
    const list = base.filter(x => { if (x.alt) return altPick(base, x.alt) === x.id || began(x); const p = partnerOf(base, x); return !p || altPick(base, p.alt) === p.id && inToday(x) || began(x); });
    return list.map(x => x.less && list.some(q => q.id === x.less.withId) ? trimmed(x, x.less.by) : x);
  }
});
state.sight = Object.assign({ grade: 3, played: {} }, state.sight);
state.sight.idx = Object.assign({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, state.sight.idx);
state.fing = Object.assign({ prefs: {}, ov: {} }, state.fing);
state.history = state.history || [];
state.tempo = state.tempo || {};
state.stepTools = state.stepTools || {};
state.droneNote = state.droneNote || {};
// Scale variations now turn at the top note itself: three notes more at the turn (and a resolving note at the end of the
// broken intervals). What was saved note by note, recent runs and changed fingerings, moves along with its notes.
if (!state.turnV) {
  const shift = { '3rds': [2, 2], '4ths': [3, 2], '6ths': [5, 2], '3note': [2, 3] };   // the group's span, and its notes
  const upTo = k => { const [, , oct, , pat] = k.split('|'), v = shift[pat]; return v ? { up: (oct * 7 - v[0] + 1) * v[1], old: (2 * (oct * 7 - v[0]) + 1) * v[1], end: v[1] === 2 ? [null] : [] } : null; };
  Object.entries(state.scaleStats || {}).forEach(([k, r]) => { const u = upTo(k); if (!u) return; const move = a => a && a.length === u.old ? [...a.slice(0, u.up), null, null, null, ...a.slice(u.up), ...u.end] : a; r.runs.forEach(x => { x.dev = move(x.dev); x.settle = move(x.settle); x.gap = move(x.gap); }); });
  const ov = (state.fing || {}).ov || {};
  Object.keys(ov).forEach(k => { const u = upTo(k); if (u) ov[k] = Object.fromEntries(Object.entries(ov[k]).map(([i, v]) => [+i >= u.up ? +i + 3 : +i, v])); });
  state.turnV = 1;
}
state.scaleList = state.scaleList || DEFAULT_SCALE_LIST.map(x => ({ ...x }));
if (!state.scaleListV) {   // switch to exam-style 7ths (dominant and diminished)
  const order = DEFAULT_SCALE_LIST.map(x => x.type);
  const by = Object.fromEntries(state.scaleList.map(x => [x.type, x]));
  state.scaleList = order.map(t => Object.assign({ type: t, oct: 2 }, by[t] || {}, { on: (by[t] || DEFAULT_SCALE_LIST.find(x => x.type === t)).on }));
  for (const x of state.scaleList) { if (x.type === 'arpDom7' || x.type === 'arpDim7') x.on = true; if (x.type === 'arpMaj7' || x.type === 'arpMin7') x.on = false; }
  state.scaleListV = 2;
}
delete state.openDrift; delete state.rollV;   // left from marking rolls, which has gone
// cold results already known from the last few Check runs
if (!state.cold) { state.cold = {}; Object.entries(state.scaleStats || {}).forEach(([k, r]) => { const by = {}; r.runs.filter(x => x.kind === 'check').forEach(x => { const d = new Date(x.t - state.settings.dayStart * 3600e3), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, v = x.dev.filter(q => q != null); if (!by[day] && v.length) by[day] = { day, pct: Math.round(100 * v.filter(q => Math.abs(q) <= 12).length / v.length), err: Math.round(10 * v.reduce((a, q) => a + Math.min(60, Math.abs(q)), 0) / v.length) / 10 }; }); if (Object.keys(by).length) state.cold[k] = Object.values(by); }); }
state.ui = Object.assign({ dockOpen: true, browse: { tonic: 'D', type: 'major', oct: 2 }, traceKey: { tonic: 'D', mode: 'major' } }, state.ui);
let saveT = 0;
function save() { clearTimeout(saveT); saveT = setTimeout(saveNow, 150); }
let saveWarned = false;
let saveNow = () => {
  clearTimeout(saveT);
  try { localStorage.setItem(KEY, JSON.stringify(state)); saveWarned = false; }
  catch (e) { if (!saveWarned) { saveWarned = true; toast('Couldn’t save on this device: its storage is full or blocked.'); } }
};
window.addEventListener('pagehide', () => saveNow());
A.setARef(state.settings.aRef);
A.Mic.aec = state.settings.aec;
// Music stand and Eucalyptus, chosen on 26 December; the earlier layout stays as 'classic'
if (!state.settings.look) { state.settings.look = 'stand'; state.settings.theme = 'eucalyptus'; }
function applyTheme() {
  const d = document.documentElement, m = document.querySelector('meta[name=theme-color]'); d.dataset.theme = state.settings.theme; d.dataset.look = state.settings.look;
  if (m) m.content = getComputedStyle(d).getPropertyValue('--surf').trim() || m.content;
}
applyTheme();
