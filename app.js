/* Practice Room v2: one guided practice screen per step, tools one tap away. State is stored on this device. */
{
'use strict';
const S = window.Scales, A = window.Audio2;
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const uid = () => Math.random().toString(36).slice(2, 9);

/* ================= icons ================= */
const I = {
  menu: '<svg class="i" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  back: '<svg class="i" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  up: '<svg class="i" viewBox="0 0 24 24" style="width:16px;height:16px"><path d="M6 15l6-6 6 6"/></svg>',
  more: '<svg class="i" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  eye: '<svg class="i" viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeoff: '<svg class="i" viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 6.1A9.9 9.9 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.7M6.2 7.6C3.6 9.4 2 12 2 12s4 7 10 7a9.7 9.7 0 0 0 4.3-1"/></svg>',
  full: '<svg class="i" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  unfull: '<svg class="i" viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  expand: '<svg class="i" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  tuner: '<svg class="i" viewBox="0 0 24 24"><path d="M4 16a8 8 0 0 1 16 0"/><path d="M12 16l4-6"/></svg>',
  drone: '<svg class="i" viewBox="0 0 24 24"><path d="M3 12c2-5 4-5 6 0s4 5 6 0 4-5 6 0"/></svg>',
  metro: '<svg class="i" viewBox="0 0 24 24"><path d="M8 21h8l-3-17h-2zM12 14l5-6"/></svg>',
  trace: '<svg class="i" viewBox="0 0 24 24"><path d="M3 8h18M3 16h18"/><path d="M3 13l4-2 4 1 4-4 6 2"/></svg>',
  scales: '<svg class="i" viewBox="0 0 24 24"><path d="M3 6h18M3 10h18M3 14h18M3 18h18"/></svg>',
  gear: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></svg>',
  edit: '<svg class="i" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>'
};

/* ================= data ================= */
const KEY = 'practice-room.v2', OLD_KEY = 'practice-room.v1';
const KINDS = {
  tone:    { label: 'Tone shapes', tools: { metro: false, drone: false } },
  basic:   { label: 'Metronome practice', tools: { metro: true, drone: false } },
  vibrato: { label: 'Vibrato', tools: { metro: true, trace: false }, dailyTempo: 120 },
  fingers: { label: 'Finger work', tools: { metro: true, trace: false } },
  scalevar: { label: 'Scale variations', tools: { drone: true, trace: true, metro: false } },
  scales:  { label: 'Scales and arpeggios', tools: { drone: true, trace: false, metro: false } },
  study:   { label: 'Étude / study', tools: { metro: false, drone: false, trace: false } },
  drone:   { label: 'Drone work', tools: { drone: true, trace: false, metro: false } },
  pieces:  { label: 'Pieces', tools: { trace: true, metro: false, drone: false } },
  sight:   { label: 'Sight-reading', tools: { metro: false } },
  plain:   { label: 'Timer only', tools: { metro: false, drone: false, trace: false } }
};
const TOOL_NAMES = { metro: 'Metronome', drone: 'Drone', trace: 'Trace' };
const DEFAULT_STEPS = [
  { name: 'Open strings and tone', min: 8, kind: 'tone' },
  { name: 'Trills', min: 5, kind: 'basic' },
  { name: 'Vibrato', min: 10, kind: 'vibrato', alt: 'vib' },
  { name: 'Finger work', min: 10, kind: 'fingers', alt: 'vib' },
  { name: 'Core scales and arpeggios', min: 25, kind: 'scales', split: true },
  { name: 'Main piece', min: 20, kind: 'pieces', onePiece: true },
  { name: 'Scale variations', min: 20, kind: 'scalevar' },
  { name: 'Sight-reading', min: 10, kind: 'sight' },
  { name: 'Études', min: 20, kind: 'study' },
  { name: 'Older pieces', min: 20, kind: 'pieces', otherPieces: true }
];
const DEFAULT_SCALE_LIST = [
  { type: 'major', oct: 2, on: true }, { type: 'harmonic', oct: 2, on: true }, { type: 'melodic', oct: 2, on: true },
  { type: 'arpMajor', oct: 2, on: true }, { type: 'arpMinor', oct: 2, on: true },
  { type: 'arpDom7', oct: 2, on: true }, { type: 'arpDim7', oct: 2, on: true },
  { type: 'arpMaj7', oct: 2, on: false }, { type: 'arpMin7', oct: 2, on: false },
  { type: 'natural', oct: 2, on: false }, { type: 'chromatic', oct: 1, on: false }
];
// by Date.getDay(): 0 = Sunday. pts = loudness envelope 0..1 across one bow
// Shapes stay between 30% and full volume: quieter than that isn't usable tone in a piece. Changes of level are
// slopes rather than instant steps, leaving a moment for the instrument's ring to die away.
const TONE = [
  { name: 'The Hourglass', shape: 'f > p < f', how: 'Start full, hollow the middle of the stroke to a soft but still singing tone, then bloom again into the turn.', pts: [[0, .9], [.5, .3], [1, .9]] },
  { name: 'The Diamond', shape: 'p < ff > p', how: 'Swell by speeding the bow and drifting toward the bridge; taper by lightening and drifting toward the fingerboard.', pts: [[0, .3], [.5, 1], [1, .3]] },
  { name: 'The Ramp', shape: 'p < ff', how: 'Start near the fingerboard with a slow bow; add weight and speed while moving toward the bridge, saving the most for the end.', pts: [[0, .3], [.55, .55], [1, 1]] },
  { name: 'The Bell', shape: 'ff > p', how: 'A clean, ringing attack with no crunch: release weight straight after it, then let the tone settle to a soft, even finish.', pts: [[0, 1], [.12, .8], [.5, .5], [1, .3]] },
  { name: 'The Fortepiano', shape: 'fp < f', how: 'Bite at the start with weight, release it at once without slowing the bow, then grow steadily back to forte.', pts: [[0, 1], [.06, 1], [.16, .35], [.45, .38], [1, .85]] },
  { name: 'The Wave', shape: 'p < f > p < f > p', how: 'Two blooms in one bow, using small wrist and finger pulses rather than the arm.', pts: [[0, .35], [.25, .9], [.5, .35], [.75, .9], [1, .35]] },
  { name: 'The Terrace', shape: 'ff > p', how: 'Hold forte to the middle, then step down over a moment (lighten and move toward the fingerboard, letting the ring fade) and hold piano evenly to the end.', pts: [[0, .95], [.44, .95], [.56, .35], [1, .35]] }
];
const MAJ_KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb'];
const MIN_KEYS = ['A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'D', 'G', 'C', 'F', 'Bb', 'Eb'];
const PC_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
// cents from equal temperament for each degree above the keynote
// just (5-limit): sweet thirds and sixths that lock with a drone
const JUST = [0, 11.73, 3.91, 15.64, -13.69, -1.96, -9.78, 1.96, 13.69, -15.64, -3.91, -11.73];
// Pythagorean (stacked pure fifths): the "melodic" tuning, with high leading notes and major thirds, low minor thirds
const PYTH = [0, -9.78, 3.91, -5.87, 7.82, -1.96, 11.73, 1.96, -7.82, 5.87, -3.91, 9.78];
const TUNINGS = { just: ['Just', 'Just intonation: for playing against a drone'], pyth: ['Pyth.', 'Pythagorean: melodic tuning for unaccompanied playing'], et: ['Equal', 'Equal temperament: as a piano'] };
const tuneTable = () => ({ just: JUST, pyth: PYTH })[state.settings.traceTuning] || null;
const MODES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10, 9, 11], chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };

// if the saved data can't be read it's set aside (not overwritten), so it can still be rescued
let loadTrouble = false;
function load(k) {
  let raw = null;
  try { raw = localStorage.getItem(k); return JSON.parse(raw) || null; }
  catch (e) { loadTrouble = true; try { if (raw) localStorage.setItem(k + '.damaged', raw); } catch (e2) {} return null; }
}
const saved = load(KEY), older = saved ? null : load(OLD_KEY);
const FRESH = !saved && !older;   // nobody has used the app on this device yet
const state = saved || migrate(older);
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
state.metro = Object.assign({ beats: 4, sub: 1, accent: true, sound: true }, state.metro || {});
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
  return [['tone', 5, 'Long bows on each string, then a shape or two.'], ['vibrato', 5, ''], ['scales', 20, 'A shorter list today.'], ['sight', 5, ''], ['pieces', 25, 'One piece: whichever your lesson is on.']]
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
function schedState() { return (state.sched = Object.assign({ round: {}, last: {}, streak: {}, hist: [] }, state.sched)); }
function schedPlan() {
  const d = state.day, sc = schedState();
  const vib = sess().steps.find(x => x.alt === 'vib' && d.alt && d.alt.vib === x.id), v = vib ? vib.kind : 'vibrato';
  const pk = schedPick(sc, v);
  d.svPat = pk.sv; d.coreAB = pk.ab; d.svSc = null; d.coreReview = null; if (pk.fw != null && !d.fwDrill) d.fwDrill = pk.fw;
}
function schedCommit(prev, did) {
  const steps = (sessById(prev.plan) || mainSess()).steps, sc = schedState(), vib = steps.find(x => x.alt === 'vib' && prev.alt && prev.alt.vib === x.id), v = vib ? vib.kind : null;
  const put = (c, x) => { if (x == null) return; (sc.round[c] = sc.round[c] || []).push(x); sc.streak[c] = sc.last[c] === x ? (sc.streak[c] || 1) + 1 : 1; sc.last[c] = x; };
  const split = steps.some(x => x.kind === 'scales' && x.split);
  const ab = prev.coreAB && split && did('scales') ? prev.coreAB : null, sv = prev.svPat && did('scalevar') ? prev.svPat : null, fw = v === 'fingers' && prev.fwDrill && did('fingers') ? prev.fwDrill : null;
  put('ab', ab); put('sv', sv); put('fw', fw);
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
const altGroups = base => [...new Set(base.filter(x => x.alt).map(x => x.alt))].filter(g => base.filter(x => x.alt === g).length > 1);
// a new day (or a session not used yet today) takes the next member of each group after the one last practised
function pickAlts() {
  const d = state.day, steps = sess().steps; d.alt = d.alt || {}; state.altLast = state.altLast || {};
  for (const g of altGroups(steps)) {
    const ms = steps.filter(x => x.alt === g); if (ms.some(x => x.id === d.alt[g])) continue;
    const last = ms.findIndex(x => x.id === state.altLast[g]);
    // the first time, finger work goes first
    d.alt[g] = last < 0 ? (ms.find(x => x.kind === 'fingers') || ms[0]).id : ms[(last + 1) % ms.length].id;
  }
}
// swap today's member of a group, keeping your place
function swapAlt(g) {
  const d = state.day, cur = curStep(), was = d.running, base = sess().steps, ms = base.filter(x => x.alt === g);
  pauseTimer();
  const i = ms.findIndex(x => x.id === altPick(base, g)), nx = ms[(i + 1) % ms.length];
  d.alt = d.alt || {}; d.alt[g] = nx.id;
  let j = cur ? state.steps.findIndex(x => x.id === cur.id) : -1;
  if (j < 0 && cur && cur.alt === g) j = state.steps.findIndex(x => x.id === nx.id);
  d.idx = j >= 0 ? j : Math.max(0, state.steps.findIndex(x => !prog(x.id).done));
  if (was) startTimer();
  save();
}
Object.defineProperty(state, 'steps', {
  enumerable: false, configurable: true,
  get() { const base = sess().steps; return base.some(x => x.alt) ? base.filter(x => !x.alt || altPick(base, x.alt) === x.id) : base; }
});
state.sight = Object.assign({ grade: 3, played: {} }, state.sight);
state.sight.idx = Object.assign({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, state.sight.idx);
state.fing = Object.assign({ prefs: {}, ov: {} }, state.fing);
state.history = state.history || [];
state.tempo = state.tempo || {};
state.stepTools = state.stepTools || {};
state.droneNote = state.droneNote || {};
state.scaleList = state.scaleList || DEFAULT_SCALE_LIST.map(x => ({ ...x }));
if (!state.scaleListV) {   // switch to exam-style 7ths (dominant and diminished)
  const order = DEFAULT_SCALE_LIST.map(x => x.type);
  const by = Object.fromEntries(state.scaleList.map(x => [x.type, x]));
  state.scaleList = order.map(t => Object.assign({ type: t, oct: 2 }, by[t] || {}, { on: (by[t] || DEFAULT_SCALE_LIST.find(x => x.type === t)).on }));
  for (const x of state.scaleList) { if (x.type === 'arpDom7' || x.type === 'arpDim7') x.on = true; if (x.type === 'arpMaj7' || x.type === 'arpMin7') x.on = false; }
  state.scaleListV = 2;
}
if (!state.rollV) { Object.values(state.scaleStats || {}).forEach(r => r.runs.forEach(x => { x.roll = null; })); state.rollV = 1; }   // earlier versions marked far too many rolls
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
function applyTheme() { document.documentElement.dataset.theme = state.settings.theme; }
applyTheme();

/* ================= day + timer ================= */
function dayKey(t = Date.now()) {
  const d = new Date(t - state.settings.dayStart * 3600e3);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
const weekday = () => new Date(Date.now() - state.settings.dayStart * 3600e3).getDay();
const planFor = () => { const w = weekday(), x = state.sessions.find(q => q.days.includes(w) && q.steps.length); return (x || mainSess()).id; };
// switch today's session, keeping the section you're on (or the first one not yet done)
function setPlan(p) {
  const d = state.day, cur = curStep(), was = d.running;
  pauseTimer(); d.plan = p; pickAlts();
  const i = cur ? state.steps.findIndex(x => x.id === cur.id) : -1;
  d.idx = i >= 0 ? i : Math.max(0, state.steps.findIndex(x => !prog(x.id).done));
  d.finished = d.tuned && state.steps.every(x => prog(x.id).done);
  if (was && !d.finished) startTimer();
  save();
}
function ensureDay() {
  const k = dayKey();
  if (state.day && state.day.date === k) return false;
  if (state.day) {
    pauseTimer(state.day.lastSeen);
    const rec = state.steps.map(s => ({ name: s.name, min: s.min, el: Math.round((state.day.prog[s.id] || {}).el || 0), done: !!(state.day.prog[s.id] || {}).done }));
    if (rec.some(r => r.el > 0 || r.done)) { state.history.unshift({ date: state.day.date, session: sess().name, steps: rec }); state.history = state.history.slice(0, 120); }
  }
  const prev = state.day, prevSteps = prev ? sess().steps : [], did = kind => { if (!prev || !prev.prog) return false; return prevSteps.some(s => s.kind === kind && prev.prog[s.id] && prev.prog[s.id].el > 60); };
  if (prev) {
    schedCommit(prev, did);
    // an alternating section only gives up its turn once it has been practised
    for (const g of altGroups(prevSteps)) { const id = (prev.alt || {})[g]; if (id && prev.prog[id] && prev.prog[id].el > 60) (state.altLast = state.altLast || {})[g] = id; }
  }
  state.day = { date: k, idx: 0, prog: {}, running: false, since: 0, lastSeen: Date.now(), finished: false, tuned: false, tempo: {}, scales: { i: 0, done: {} }, plan: planFor() };
  pickAlts();
  schedPlan();
  save();
  return true;
}
const curStep = () => state.steps[clamp(state.day.idx, 0, state.steps.length - 1)];
const prog = id => (state.day.prog[id] = state.day.prog[id] || { el: 0, done: false });
function elapsed(step) {
  const p = state.day.prog[step.id] || { el: 0 };
  return p.el + (state.day.running && curStep() && curStep().id === step.id ? (Date.now() - state.day.since) / 1000 : 0);
}
function startTimer() {
  if (state.day.finished || !state.steps.length) return;
  state.day.running = true; state.day.since = Date.now(); state.day.lastSeen = Date.now(); save(); wake(true);
}
function pauseTimer(at) {
  const d = state.day; if (!d || !d.running) return;
  const st = state.steps[clamp(d.idx, 0, state.steps.length - 1)];
  if (st) prog(st.id).el += Math.max(0, ((at || Date.now()) - d.since) / 1000);
  d.running = false; save(); wake(false);
}
// starting something in a section (metronome, drone, play-along, recording, playing for a couple of seconds…)
// resumes its timer if it was left paused
function autoResume() {
  const d = state.day;
  if (route !== 'practice' || !d || d.running || d.finished || !d.tuned || !state.steps.length) return;
  startTimer(); tickTop(); toast('Timer resumed');
}
function stopStepAudio() { A.Metro.stop(); A.Drone.stop(); A.stopNotes(); droneOwner = null; }
function leaveStep(complete) {
  const d = state.day;
  pauseTimer();
  if (complete) prog(curStep().id).done = true;
  stopStepAudio();
  const n = state.steps.length;
  let next = -1;
  for (let k = 1; k <= n; k++) { const j = (d.idx + k) % n; if (!prog(state.steps[j].id).done) { next = j; break; } }
  if (next < 0 || (!complete && next === d.idx)) {
    if (complete) { d.finished = true; save(); go('practice'); return; }
    toast('This is the only section left'); startTimer(); return;
  }
  d.idx = next; startTimer(); save(); go('practice');
}
function jumpTo(i) {
  pauseTimer(); stopStepAudio();
  const d = state.day; d.idx = i; d.finished = false; d.tuned = true;
  prog(state.steps[i].id).done = false;
  startTimer(); save(); go('practice');
}
function timerClass(el, target) { if (el <= target) return 'ok'; return el <= target + Math.max(0.25 * target, 120) ? 'warn' : 'over'; }
const fmt = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const fmtMin = m => m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '') : m + ' min';
const AWAY = 5 * 60e3;
function checkAway() {
  const d = state.day; if (!d) return;
  if (d.running && Date.now() - d.lastSeen > AWAY) {
    const gone = (Date.now() - d.lastSeen) / 1000;
    pauseTimer(d.lastSeen);
    // practising elsewhere (another app on the tablet) counts if you say so
    toast(`Paused while you were away (${fmt(gone)}).`, { label: 'Count it', fn: () => countBack(gone) });
  }
  d.lastSeen = Date.now(); save();
}
// no notes for 90 s while the mic is listening: the section's timer stops, back-dated to the last note heard.
// Playing again resumes it (two seconds of clear playing), and the toast can put the quiet time back.
const QUIET = 90e3, quiet = { heard: 0, ev: 0 };
setInterval(() => {
  const d = state.day, now = Date.now();
  if (!d || !d.running || document.visibilityState !== 'visible' || now - quiet.ev > 3000) return;
  const from = Math.max(quiet.heard, d.since);
  if (now - from < QUIET) return;
  pauseTimer(from); tickTop();
  const gone = (now - from) / 1000;
  toast('Timer paused: nothing heard for a while. Playing starts it again.', { label: 'Count it', fn: () => countBack(gone) });
}, 2000);
let wakeLock = null;
async function wake(on) {
  try {
    if (on && !wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    if (!on && wakeLock) { wakeLock.release(); wakeLock = null; }
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { quiet.heard = Date.now(); if (micLost) startMic(); if (ensureDay()) { stopStepAudio(); go('practice'); } checkAway(); if (state.day.running) wake(true); render(); }
  else { state.day.lastSeen = Date.now(); saveNow(); }
});
setInterval(() => { if (document.visibilityState === 'visible' && state.day) { state.day.lastSeen = Date.now(); save(); } }, 15000);
document.addEventListener('pointerdown', () => { try { A.getCtx(); } catch (e) {} }, true);

/* ================= routing ================= */
let toastT = 0;
function toast(msg, act) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT);
  if (act) { const b = document.createElement('button'); b.className = 'toast-act'; b.textContent = act.label; b.onclick = () => { t.hidden = true; act.fn(); }; t.append(b); }
  toastT = setTimeout(() => { t.hidden = true; }, act ? 9000 : 3200);
}
// put time back on the current section (after an automatic pause that shouldn't have counted against you)
function countBack(secs) { const st = curStep(); if (!st || secs <= 0) return; prog(st.id).el += secs; save(); tickTop(); toast(`Added ${fmt(secs)} to ${st.name}`); }
const ROUTES = ['practice', 'tuner', 'drone', 'metro', 'trace', 'scales', 'settings', 'edit', 'sessions'];
const TOOL_TITLES = { tuner: 'Tuner', drone: 'Drone', metro: 'Metronome', trace: 'Intonation trace', scales: 'Scales', settings: 'Settings', edit: 'Edit session', sessions: 'Sessions' };
let route = 'practice';
function go(r) { if (!ROUTES.includes(r)) r = 'practice'; if (location.hash !== '#' + r) history.replaceState(null, '', '#' + r); route = r; A.stopNotes(); closeMenu(); render(); }
window.addEventListener('hashchange', () => go(location.hash.slice(1)));
let cleanup = [];
function render() {
  cleanup.forEach(f => { try { f(); } catch (e) {} }); cleanup = [];
  ensureDay();
  const c = $('#content');
  c.innerHTML = ''; c.style.justifyContent = ''; c.classList.remove('staged');
  const dock = $('#dock'); dock.hidden = true;
  $('#top').hidden = !!state.needSetup;
  if (state.needSetup) { vWelcome(c); return; }
  renderTop();
  if (route === 'practice') {
    if (!state.day.tuned) vTune(c);
    else if (state.day.finished || !state.steps.length) vFinished(c);
    else vPractice(c);
  } else ({ tuner: vTunerTool, drone: vDroneTool, metro: vMetroTool, trace: vTraceTool, scales: vScalesTool, settings: vSettings, edit: vEdit, sessions: vSessions })[route](c);
}

/* ================= full screen (hides the browser's toolbar) ================= */
const standalone = () => matchMedia('(display-mode: standalone)').matches;
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
const isFull = () => !!fsEl();
const canFull = () => isFull() || !standalone() && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
function enterFull() {
  const d = document.documentElement, f = d.requestFullscreen || d.webkitRequestFullscreen;
  if (!f) return;
  try { const r = f.call(d, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => {}); } catch (e) {}
}
function toggleFull() {
  if (isFull()) { const f = document.exitFullscreen || document.webkitExitFullscreen; if (f) { const r = f.call(document); if (r && r.catch) r.catch(() => {}); } }
  else enterFull();
}
['fullscreenchange', 'webkitfullscreenchange'].forEach(e => document.addEventListener(e, () => renderTop()));
// optionally go full screen on the first tap after the app opens (browsers only allow it in response to a tap)
let autoFullDone = false;
document.addEventListener('click', e => {   // click, not pointerdown: a touch only counts as a user gesture once the finger lifts
  if (autoFullDone) return; autoFullDone = true;
  if (state.settings.autoFull && canFull() && !isFull() && !(e.target.closest && e.target.closest('#tb-fs'))) enterFull();
}, true);

/* ================= top bar ================= */
function renderTop() {
  const t = $('#top');
  const practiceMain = route === 'practice';
  const inRoutine = state.day.tuned && !state.day.finished && state.steps.length;
  let title;
  if (practiceMain && !state.day.tuned) title = '<b>Tune up</b>';
  else if (practiceMain && !inRoutine) title = '<b>Today</b>';
  else if (practiceMain) title = `<small>${state.day.idx + 1}/${state.steps.length}</small><b>${esc(curStep().name)}</b>`;
  else title = `<b>${TOOL_TITLES[route]}</b>${inRoutine ? `<small>· ${esc(curStep().name)}</small>` : ''}`;
  t.innerHTML = `<button class="icon ghost" id="tb-menu" aria-label="Menu">${I.menu}</button>
    ${practiceMain ? '' : `<button class="ghost" id="tb-back" style="padding:0 10px 0 4px;display:flex;align-items:center">${I.back}Practice</button>`}
    <div class="title">${title}</div>
    ${canFull() ? `<button class="icon ghost" id="tb-fs" aria-label="${isFull() ? 'Exit full screen' : 'Full screen'}">${isFull() ? I.unfull : I.full}</button>` : ''}
    ${inRoutine ? `<button class="tm ok" id="tb-tm" aria-label="Pause or resume the timer"><span id="tb-tmv">0:00</span><small id="tb-tgt"></small><span id="tb-ic"></span></button>
    <button class="next" id="tb-next">Next ›</button>` : ''}
    ${inRoutine ? '<div class="prog"><i id="tb-prog"></i></div>' : ''}`;
  $('#tb-menu').onclick = openMenu;
  const fs = $('#tb-fs'); if (fs) fs.onclick = toggleFull;
  const b = $('#tb-back'); if (b) b.onclick = () => go('practice');
  const tm = $('#tb-tm'); if (tm) tm.onclick = () => { state.day.running ? pauseTimer() : startTimer(); tickTop(); };
  const nx = $('#tb-next'); if (nx) nx.onclick = openNextSheet;
  tickTop();
}
function tickTop() {
  const v = $('#tb-tmv'); if (!v || !state.day || state.day.finished) return;
  const st = curStep(), e = elapsed(st), tg = st.min * 60, c = timerClass(e, tg);
  v.textContent = fmt(e); $('#tb-tm').className = 'tm ' + c;
  $('#tb-tgt').textContent = '/ ' + fmt(tg);
  $('#tb-ic').innerHTML = state.day.running ? '' : I.play;
  const p = $('#tb-prog'); p.style.width = Math.min(100, e / tg * 100) + '%'; p.className = c === 'ok' ? '' : c;
  const big = $('#hero-tm'); if (big) { big.textContent = fmt(e); big.className = 'big tm ' + c; }
}
setInterval(() => { if (document.visibilityState === 'visible') tickTop(); }, 500);

/* ================= next sheet ================= */
function openNextSheet() {
  const sh = $('#sheet'), st = curStep();
  sh.className = 'sheet'; sh.hidden = false;
  sh.innerHTML = `<div class="box"><div class="muted small">${esc(st.name)} · ${fmt(elapsed(st))} so far</div>
    <div class="reset"><div class="muted small">Quick reset</div>Lower violin · Roll shoulders down &amp; back · Unclench jaw</div>
    <button class="primary" id="ns-done">Complete section</button>
    <button id="ns-later">Come back later</button>
    <button class="ghost" id="ns-cancel">Cancel</button></div>`;
  const close = () => { sh.hidden = true; };
  sh.onclick = e => { if (e.target === sh) close(); };
  $('#ns-done').onclick = () => { close(); leaveStep(true); };
  $('#ns-later').onclick = () => { close(); leaveStep(false); };
  $('#ns-cancel').onclick = close;
}

/* ================= menu ================= */
// today's session, as a row of buttons (in the menu and on the tune-up screen)
const sessPick = id => `<div class="seg-ctl" id="${id}">${state.sessions.map(x => `<button data-v="${x.id}" class="${x === sess() ? 'on' : ''}">${esc(x.name)}</button>`).join('')}</div>`;
function bindSessPick(id, root, after) {
  const g = $('#' + id, root); if (!g) return;
  g.onclick = e => { const b = e.target.closest('button'); if (!b || b.dataset.v === sess().id) return; stopStepAudio(); setPlan(b.dataset.v); go('practice'); if (after) after(); };
}
function openMenu() {
  const m = $('#menu'); m.hidden = false;
  const d = state.day;
  m.innerHTML = `<div class="drawer" role="dialog" aria-label="Menu">
    <div class="row"><b class="grow" style="font-size:18px">Today${state.sessions.length > 1 ? ` <span class="muted small" style="font-weight:400">· ${esc(sess().name)}</span>` : ''}</b><span class="muted small">${fmt(state.steps.reduce((a, s) => a + elapsed(s), 0))} of ${fmtMin(state.steps.reduce((a, s) => a + s.min, 0))}</span></div>
    <ol class="mlist">${state.steps.map((s, i) => `<li data-i="${i}" class="${prog(s.id).done ? 'done' : ''} ${i === d.idx && d.tuned && !d.finished ? 'cur' : ''}"><span class="n">${prog(s.id).done ? '✓' : i + 1}</span><span>${esc(s.name)}</span><button class="t" data-et="${i}" aria-label="Set the time for ${esc(s.name)}">${fmt(elapsed(s))} / ${s.min}m</button></li>`).join('')}</ol>
    <p class="muted small" style="margin:2px 10px 0">Tap a time to set it yourself, e.g. for practice done in another app.</p>
    <div class="row" style="gap:4px"><button class="ghost" data-r="edit" style="display:flex;gap:8px;align-items:center">${I.edit}Edit session</button><button class="ghost" data-r="sessions">Sessions</button>
      ${altGroups(sess().steps).map(g => { const base = sess().steps, ms = base.filter(x => x.alt === g), i = ms.findIndex(x => x.id === altPick(base, g)), nx = ms[(i + 1) % ms.length]; return `<button class="ghost small" data-swap="${g}">${esc(nx.name)} instead today</button>`; }).join('')}</div>
    ${state.sessions.length > 1 ? `<div class="row small" style="gap:8px;align-items:center;flex-wrap:wrap"><span class="muted">Session today</span>${sessPick('mn-plan')}</div>` : ''}
    ${state.steps.some(x => x.kind === 'scalevar') ? `<div class="row small" style="gap:8px;align-items:center;flex-wrap:wrap"><span class="muted">Scale variation today</span><div class="seg-ctl" id="mn-sv">${SV_ORDER.map(p => `<button data-v="${p}" class="${state.day.svPat === p ? 'on' : ''}">${S.VARIATIONS[p].label.replace('Broken ', '')}</button>`).join('')}</div></div>` : ''}
    ${state.steps.some(x => x.kind === 'scales' && x.split) ? `<div class="row small" style="gap:8px;align-items:center;flex-wrap:wrap"><span class="muted">Core scales today</span><div class="seg-ctl" id="mn-ab">${['A', 'B'].map(v => `<button data-v="${v}" class="${(state.day.coreAB || 'A') === v ? 'on' : ''}">Day ${v}</button>`).join('')}</div></div>` : ''}
    <h4>Tools</h4>
    <div class="tools">${['tuner', 'drone', 'metro', 'trace', 'scales'].map(r => `<button data-r="${r}">${I[r]}${r === 'trace' ? 'Trace' : TOOL_TITLES[r]}</button>`).join('')}<button data-r="settings">${I.gear}Settings</button></div>
  </div>`;
  m.onclick = e => { if (e.target === m) closeMenu(); };
  $$('[data-r]', m).forEach(b => b.onclick = () => go(b.dataset.r));
  $$('.mlist li', m).forEach(li => li.onclick = () => jumpTo(+li.dataset.i));
  $$('[data-et]', m).forEach(b => b.onclick = e => { e.stopPropagation(); editTime(b.closest('li'), state.steps[+b.dataset.et]); });
  const svB = $('#mn-sv', m); if (svB) svB.onclick = e => { const b = e.target.closest('button'); if (!b) return; stopStepAudio(); state.day.svPat = b.dataset.v; state.day.svSc = null; save(); if (curStep() && curStep().kind === 'scalevar') go('practice'); openMenu(); };
  const abB = $('#mn-ab', m); if (abB) abB.onclick = e => { const b = e.target.closest('button'); if (!b) return; stopStepAudio(); state.day.coreAB = b.dataset.v; state.day.scales = { i: 0, done: {} }; state.day.coreReview = null; save(); if (curStep() && curStep().kind === 'scales') go('practice'); openMenu(); };
  $$('[data-swap]', m).forEach(b => b.onclick = () => { stopStepAudio(); swapAlt(b.dataset.swap); toast(`${curStep().name} today`); go('practice'); });
  bindSessPick('mn-plan', m, openMenu);
}
// set a section's time by hand: minutes (and optionally seconds), and whether it's done
function editTime(li, st) {
  const e = Math.round(elapsed(st)), p = prog(st.id);
  li.onclick = null; li.classList.add('editing');
  li.innerHTML = `<span class="n">${p.done ? '✓' : ''}</span><span>${esc(st.name)}</span>
    <span class="et"><input type="number" inputmode="numeric" min="0" max="600" value="${Math.floor(e / 60)}" aria-label="Minutes"><span>m</span>
    <input type="number" inputmode="numeric" min="0" max="59" value="${e % 60}" aria-label="Seconds"><span>s</span></span>
    <span class="et-row"><label><input type="checkbox" ${p.done ? 'checked' : ''}> Done</label><button class="ghost small" data-x>Cancel</button><button class="primary small" data-ok>Set</button></span>`;
  const [mi, si] = $$('input[type=number]', li), dn = $('input[type=checkbox]', li);
  li.addEventListener('click', ev => ev.stopPropagation());
  mi.focus(); mi.select();
  $('[data-x]', li).onclick = openMenu;
  const ok = () => {
    const secs = Math.max(0, (+mi.value || 0) * 60 + Math.min(59, +si.value || 0)), d = state.day;
    const cur = curStep() && curStep().id === st.id && d.running;
    p.el = secs; if (cur) d.since = Date.now();
    const wasDone = p.done; p.done = dn.checked;
    // marking the section you're on as done moves on, as Next would
    if (p.done && !wasDone && curStep() && curStep().id === st.id && d.tuned && !d.finished) { p.el = secs; if (d.running) d.since = Date.now(); save(); closeMenu(); leaveStep(true); return; }
    if (state.steps.every(x => prog(x.id).done)) d.finished = true; else if (d.finished && !p.done) d.finished = false;
    save(); toast(`${st.name}: ${fmt(secs)}`); render(); openMenu();
  };
  $('[data-ok]', li).onclick = ok;
  [mi, si].forEach(x => x.onkeydown = ev => { if (ev.key === 'Enter') ok(); });
}
function closeMenu() { $('#menu').hidden = true; }

/* ================= tune-up ================= */
function vTune(c) {
  c.innerHTML = `<div class="hero"><div><div id="tune"></div>
    ${state.sessions.length > 1 ? `<div class="row small" style="justify-content:center;margin-top:14px"><span class="muted">Today</span>${sessPick('tu-sess')}<span class="muted">${fmtMin(state.steps.reduce((a, s) => a + s.min, 0))}</span></div>` : ''}
    <div class="row" style="justify-content:center;margin-top:18px"><button class="ghost" id="tu-skip">Skip</button><button class="primary" id="tu-go" style="min-height:56px;padding:0 28px;font-size:18px">Start routine ›</button></div></div></div>`;
  mountTuner($('#tune'));
  const startR = () => { refTone(null); state.day.tuned = true; state.day.idx = 0; startTimer(); save(); go('practice'); };
  bindSessPick('tu-sess', c);
  $('#tu-go').onclick = startR; $('#tu-skip').onclick = startR;
}

/* ================= finished ================= */
function vFinished(c) {
  const used = state.steps.reduce((a, s) => a + elapsed(s), 0), plan = state.steps.reduce((a, s) => a + s.min, 0);
  c.innerHTML = `<div class="hero"><div><div class="muted">${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
    <h1 style="font-size:clamp(34px,5vw,56px);margin:6px 0">Routine complete</h1>
    <p class="muted">${fmt(used)} practised · ${fmtMin(plan)} planned</p>
    <button style="margin-top:14px" id="fin-menu">Go back to a section</button></div></div>`;
  $('#fin-menu').onclick = openMenu;
}

/* ================= practice view ================= */
const WIDE = matchMedia('(min-width:900px) and (orientation:landscape)');
WIDE.addEventListener('change', () => { if (route === 'practice') render(); });
function toolOn(st, tool) { const o = state.stepTools[st.id]; return o && tool in o ? o[tool] : !!KINDS[st.kind].tools[tool]; }
function vPractice(c) {
  const st = curStep(), K = KINDS[st.kind];
  const tools = Object.keys(K.tools);
  const on = tools.filter(t => toolOn(st, t));
  const ctx = practiceContext(st);
  let main = '';
  if (st.note) main += `<div class="muted small">${esc(st.note)}</div>`;
  if (st.kind === 'tone') main += '<div class="panel tone" id="m-tone"></div>';
  if (st.kind === 'scales' || st.kind === 'scalevar') main += '<div class="panel" id="m-scales"></div>';
  if (st.kind === 'pieces') main += '<div class="panel" id="m-pieces"></div>';
  if (st.kind === 'sight') main += '<div class="panel" id="m-sight"></div>';
  if (st.kind === 'fingers') main += '<div class="panel" id="m-fingers"></div>';
  const hasMain = ['tone', 'scales', 'scalevar', 'pieces', 'sight', 'fingers'].includes(st.kind);
  if (!hasMain && !on.length) main += `<div class="hero"><div><div class="big tm ok" id="hero-tm">0:00</div><p class="muted">of ${fmtMin(st.min)}</p></div></div>`;
  const order = ['metro', 'drone', 'trace'].filter(t => on.includes(t));
  // wide landscape: the step's main thing on the left, tools stacked in a column on the right, all on one screen.
  // With no main panel, a tool takes the main area: the metronome for vibrato, otherwise the trace.
  const mainTool = hasMain ? null : st.kind === 'vibrato' && order.includes('metro') ? 'metro' : order.includes('trace') ? 'trace' : null;
  const traceMain = mainTool === 'trace';
  const staged = WIDE.matches && order.length && (hasMain || (mainTool && order.length > 1));
  const hero = t => t === 'metro' && !hasMain && (mainTool === 'metro' || order.length === 1) ? ' hero' : '';
  c.classList.toggle('staged', !!staged);
  if (staged) {
    const side = order.filter(t => t !== mainTool);
    c.innerHTML = `<div class="stage"><div class="maincol">${main}${mainTool ? `<div class="panel fill${hero(mainTool)}" id="p-${mainTool}"></div>` : ''}</div>
      <div class="side">${side.map(t => `<div class="panel ${t === 'trace' ? 'fill' : ''}" id="p-${t}"></div>`).join('')}</div></div>`;
  } else {
    main += `<div class="grid" id="tools-grid">${order.map(t => `<div class="panel ${t === 'trace' ? 'wide' : ''}${hero(t)}" id="p-${t}"></div>`).join('')}</div>`;
    c.innerHTML = main;
    if (!hasMain && order.length === 1 && order[0] !== 'trace') { $('#tools-grid').style.cssText = 'max-width:640px;width:100%;margin:0 auto'; }
    if (!hasMain && on.length) c.style.justifyContent = 'center';
  }
  if (st.kind === 'tone') mountTone($('#m-tone'), st);
  if (st.kind === 'sight') mountSight($('#m-sight'), st);
  if (st.kind === 'scales' || st.kind === 'scalevar') mountScalesStep($('#m-scales'), ctx, st);
  if (st.kind === 'pieces') mountPieces($('#m-pieces'), st);
  if (st.kind === 'fingers') mountFingers($('#m-fingers'), st);
  if (on.includes('metro')) mountMetro($('#p-metro'), st.kind === 'fingers' ? { key: 'fw' + fwDrill(), def: FW.TEMPO0[fwDrill()] } : { key: st.id, daily: K.dailyTempo, def: K.dailyTempo || (st.kind === 'tone' ? 60 : 80) });
  if (on.includes('drone')) mountDrone($('#p-drone'), ctx.drone);
  if (on.includes('trace')) mountTrace($('#p-trace'), { vibrato: st.kind === 'vibrato', lanes: ctx.lanes, chromOnly: ctx.chromOnly, fill: !!staged, compact: !!staged && !traceMain, height: st.kind === 'vibrato' ? 300 : hasMain ? 200 : 300, keyPick: st.kind !== 'scales' && st.kind !== 'vibrato' });
  // tool switches along the bottom
  const dock = $('#dock');
  if (tools.length) {
    dock.hidden = false; dock.classList.toggle('open', state.ui.dockOpen);
    dock.innerHTML = `<button class="tt" id="dk-t">Tools ${I.up}</button>` + (state.ui.dockOpen ? tools.map(t => `<button class="sw ${on.includes(t) ? 'on' : ''}" data-tool="${t}"><span class="k"></span>${TOOL_NAMES[t]}</button>`).join('') : '');
    $('#dk-t').onclick = () => { state.ui.dockOpen = !state.ui.dockOpen; save(); render(); };
    $$('[data-tool]', dock).forEach(b => b.onclick = () => {
      const t = b.dataset.tool; const o = state.stepTools[st.id] = state.stepTools[st.id] || {};
      o[t] = !toolOn(st, t);
      if (!o[t] && t === 'metro') A.Metro.stop();
      if (!o[t] && t === 'drone') { A.Drone.stop(); droneOwner = null; }
      save(); render();
    });
  }
  tickTop();
}
// context for the current step: which key the drone and trace lanes follow
function practiceContext(st) {
  const pcOfName = t => { const p = S.parseName(t); return S.pcOf(p.li, p.acc); };
  if (st.kind === 'scales' || st.kind === 'scalevar') {
    return {
      drone: { key: st.id, get: () => { const i = currentScaleItem(); return pcOfName(i ? (i.lanes ? i.lanes.tonic : i.tonic) : state.settings.keyOfWeek); }, set: null, fixedLabel: 'follows the scale' },
      lanes: () => { const i = currentScaleItem(); return i ? (i.lanes || { tonic: i.tonic, mode: i.type === 'chromatic' ? 'chromatic' : S.TYPES[i.type].minor ? 'minor' : 'major' }) : { tonic: state.settings.keyOfWeek, mode: 'major' }; }
    };
  }
  // in real music accidentals turn up all the time, so the trace aims at the nearest semitone (the key only sets
  // what just intonation is measured from)
  const chrom = ['pieces', 'study', 'sight'].includes(st.kind);
  return {
    drone: { key: st.id, get: () => state.droneNote[st.id] != null ? state.droneNote[st.id] : pcOfName(state.settings.keyOfWeek), set: v => { state.droneNote[st.id] = v; save(); } },
    lanes: chrom ? () => ({ tonic: state.ui.traceKey.tonic, mode: 'chromatic' }) : () => state.ui.traceKey,
    chromOnly: chrom
  };
}

/* ================= tone shape (+ live loudness feedback) ================= */
function targetAt(pts, x) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    if (x >= x0 && x <= x1) return x1 === x0 ? y1 : y0 + (y1 - y0) * (x - x0) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
}
function mountTone(el, st) {
  const s = state.settings, dy = state.day;
  s.toneBeats = s.toneBeats || 8;
  dy.toneMode = dy.toneMode || 'long';
  dy.longBows = Object.assign({ i: 0, G: 0, D: 0, A: 0, E: 0 }, dy.longBows);
  const STR = ['G', 'D', 'A', 'E'], LB_SEC = 15, LB_PER = 60;
  let day = weekday(), raf = 0, wall = 0, lastStrDraw = 0;
  // live state
  let lvl = null, peak = -30, bow = null, prev = null, score = null, quietSince = 0, calib = null, lastN = -1, rest = null, lastQuiet = 0, curStr = null; const recentM = [];
  const W = 600, H = 170, mid = H / 2, amp = mid - 12, X = x => 20 + x * (W - 40);
  const bpm = () => state.tempo[st.id] || 60;
  const long = () => dy.toneMode === 'long';
  const bowDur = () => long() ? LB_SEC : s.toneBeats * 60 / bpm();
  const reset = () => { bow = prev = rest = null; score = null; };
  const fmtS = v => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
  const draw = () => {
    const t = TONE[day], live = !!s.toneLive, L = long();
    const curve = sign => {   // smooth envelope through the shape's points; vertical steps stay crisp
      const P = (sign > 0 ? t.pts.slice().reverse() : t.pts).map(([x, y]) => [X(x), mid + sign * y * amp]);
      let d = '';
      for (let i = 0; i < P.length - 1; i++) {
        const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || P[i + 1];
        if (Math.abs(p2[0] - p1[0]) < 0.5) { d += ` L${p2[0].toFixed(1)},${p2[1].toFixed(1)}`; continue; }
        const vert = (a, b) => Math.abs(a[0] - b[0]) < 0.5 && a !== b;
        const k = (a, b) => [(b[0] - a[0]) / 6, (b[1] - a[1]) / 6];
        const t1 = vert(p0, p1) ? [0, 0] : k(p0, p2), t2 = vert(p2, p3) ? [0, 0] : k(p1, p3);
        d += ` C${(p1[0] + t1[0]).toFixed(1)},${(p1[1] + t1[1]).toFixed(1)} ${(p2[0] - t2[0]).toFixed(1)},${(p2[1] - t2[1]).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
      }
      return `${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}${d}`;
    };
    // long bows: no target shape, just second marks across the 15 s
    const figure = L
      ? `${[5, 10].map(sec => `<line x1="${X(sec / LB_SEC)}" x2="${X(sec / LB_SEC)}" y1="8" y2="${H - 16}" stroke="var(--line)" stroke-dasharray="3 4"/><text x="${X(sec / LB_SEC)}" y="${H - 3}" fill="var(--mute)" font-size="9" text-anchor="middle">${sec} s</text>`).join('')}<text x="${W - 20}" y="${H - 3}" fill="var(--mute)" font-size="9" text-anchor="end">15 s</text>`
      : `<path d="M${curve(-1)} L${curve(1)} Z" fill="var(--acc)" opacity="${live ? .35 : .85}"/><text x="20" y="${H - 3}" fill="var(--mute)" font-size="9">frog</text><text x="${W - 20}" y="${H - 3}" fill="var(--mute)" font-size="9" text-anchor="end">tip</text>`;
    const lb = dy.longBows;
    el.innerHTML = `<div class="row" style="margin-bottom:4px"><div class="seg-ctl" id="tn-mode"><button data-v="long" class="${L ? 'on' : ''}">Long bows</button><button data-v="shapes" class="${L ? '' : 'on'}">Shapes</button></div>
        <span class="grow"></span><button class="sw ${live ? 'on' : ''}" id="tn-live"><span class="k"></span>Live</button>
        ${L ? '' : '<button class="icon" id="tn-prev" aria-label="Previous shape">‹</button><button class="icon" id="tn-next" aria-label="Next shape">›</button>'}</div>
      ${L ? `<div class="row"><div class="grow"><h2>Long bows</h2><div class="muted small">15-second bows with the fullest, steadiest sound you can keep. About a minute on each string${live ? ': the string is picked up from what you play' : ''}.</div></div>
          <div class="seg-ctl" id="tn-str">${STR.map((n, i) => `<button data-i="${i}" class="${i === lb.i ? 'on' : ''}">${lb[n] >= LB_PER ? '✓ ' : ''}${n} <small class="muted">${fmtS(Math.min(lb[n], LB_PER))}</small></button>`).join('')}</div></div>`
        : `<div class="row"><div class="grow"><div class="muted small">${day === weekday() ? 'Today’s shape' : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day] + '’s shape'}</div><h2>${t.name}</h2></div></div>`}
      <div style="position:relative"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${L ? 'Long bow' : 'Dynamic shape ' + esc(t.shape)}"><line x1="20" x2="${W - 20}" y1="${mid}" y2="${mid}" stroke="var(--line)" stroke-width="2"/>
        ${figure}<g id="tn-g"></g></svg>
        <div class="blindmsg" id="tn-cal" hidden style="position:absolute;inset:0;display:grid;place-items:center;text-align:center;background:color-mix(in srgb,var(--surf) 85%,transparent);border-radius:12px;font-size:20px"></div></div>
      ${live ? `<div class="row" style="margin-top:6px">${L ? '' : `<span class="muted small">One bow =</span><div class="seg-ctl" id="tn-beats">${[4, 6, 8, 12].map(v => `<button data-v="${v}" class="${s.toneBeats === v ? 'on' : ''}">${v}</button>`).join('')}</div><span class="muted small">beats at ${bpm()} bpm (${bowDur().toFixed(1)} s)</span>`}
        <span class="grow"></span><span id="tn-score" style="font-weight:600"></span><button class="ghost" id="tn-cal-b">${s.toneRange ? 'Clear range' : 'Set range'}</button></div>
        <div id="tn-mic"></div>
        <div class="muted small">${s.toneRange ? 'Scale fixed from your softest and loudest notes.' : s.toneAuto != null ? 'The scale is set by your loudest recent playing and stays put during each bow. For a completely fixed scale, tap Set range.' : 'The first bow sets the scale; after that it stays put during each bow. For a fixed scale, tap Set range.'} ${L ? 'Each bow is measured from when the sound starts until it stops.' : 'Leave a short break between bows so the end of one isn’t counted in the next. With the metronome on, each bow starts on the beat and is followed by one beat’s rest.'}</div>`
      : L ? '' : `<div style="font-size:20px;font-weight:600;letter-spacing:.02em">${esc(t.shape)}</div><p class="muted" style="margin:6px 0 0">${esc(t.how)} Both down-bow and up-bow, about a minute per string.</p>`}`;
    $('#tn-mode', el).onclick = e => { const b = e.target.closest('button'); if (!b) return; dy.toneMode = b.dataset.v; save(); reset(); draw(); };
    if (!L) {
      $('#tn-prev', el).onclick = () => { day = (day + 6) % 7; reset(); draw(); };
      $('#tn-next', el).onclick = () => { day = (day + 1) % 7; reset(); draw(); };
    } else $('#tn-str', el).onclick = e => { const b = e.target.closest('button'); if (!b) return; lb.i = +b.dataset.i; save(); reset(); draw(); };
    $('#tn-live', el).onclick = () => { s.toneLive = !s.toneLive; if (s.toneLive) autoResume(); save(); reset(); draw(); };
    if (live) {
      const tb = $('#tn-beats', el); if (tb) tb.onclick = e => { const b = e.target.closest('button'); if (!b) return; s.toneBeats = +b.dataset.v; save(); reset(); draw(); };
      $('#tn-cal-b', el).onclick = () => { if (s.toneRange) { s.toneRange = null; save(); draw(); return; } calib = { phase: 'soft', until: performance.now() + 3500, vals: [], soft: null }; };
      micGate($('#tn-mic', el), () => {});
    }
  };
  draw();
  window.__tone = () => ({ bow, prev, rest, score, peak, lvl });
  // long bows: count time per string. With Live on, the string comes from the pitch you play (the open strings, or
  // the string a stopped note would normally be played on in 1st position) and each bow's time goes to that string.
  // With Live off, tap the string and the time on this view is counted.
  const stringOf = m => m == null ? null : m < 61.5 ? 0 : m < 68.5 ? 1 : m < 75.5 ? 2 : 3;
  const addTime = (sec, i = dy.longBows.i) => {
    const lb = dy.longBows, n = STR[i], before = lb[n];
    lb[n] = Math.min(LB_PER, lb[n] + sec);
    if (before < LB_PER && lb[n] >= LB_PER) {
      const left = STR.filter(m => lb[m] < LB_PER);
      if (left.length) { toast(`${n} string done. Still to do: ${left.join(', ')}`); if (!s.toneLive) { lb.i = STR.indexOf(left[0]); } save(); draw(); }
      else { toast('Long bows done on all four strings: on to Shapes'); dy.toneMode = 'shapes'; save(); reset(); draw(); }
    }
  };
  const wallT = setInterval(() => { if (long() && !s.toneLive && !document.hidden) { wall++; addTime(1); if (wall % 5 === 0) save(); } }, 1000);
  let lastEvT = null;
  const off = A.Mic.on(ev => {
    if (!s.toneLive || ev.gated) return;
    const db = Math.max(-90, 20 * Math.log10(ev.rms + 1e-9));
    // ~90 ms smoothing at 60 readings a second; jump straight up out of silence so a new bow doesn't start with a slow climb
    lvl = lvl == null || (db - lvl > 15) ? db : lvl + (db - lvl) * 0.18;
    const now = performance.now();
    if (calib) {
      if (lvl > -65) calib.vals.push(lvl);
      if (now > calib.until) {
        const v = calib.vals.sort((a, b) => a - b), med = v.length ? v[v.length >> 1] : null;
        if (calib.phase === 'soft') { calib = { phase: 'loud', until: now + 3500, vals: [], soft: med }; }
        else { const hiV = v.length ? v[Math.floor(v.length * .9)] : null; if (calib.soft != null && hiV != null && hiV - calib.soft > 6) { s.toneRange = { lo: calib.soft - 3, hi: hiV }; toast('Range set'); } else toast('Couldn’t hear a clear difference. Try again a little closer.'); calib = null; save(); draw(); }
      }
      return;
    }
    // map loudness to 0..1: calibrated range, or a 30 dB window under the recent peak
    peak = Math.max(lvl, peak - 0.012);
    if (ev.midi != null) {
      recentM.push(ev.midi); if (recentM.length > 30) recentM.shift();
      if (recentM.length >= 10) { const r = recentM.slice().sort((a, b) => a - b), si = stringOf(r[r.length >> 1]); if (si != null) curStr = si; }
      if (bow && bow.midis) bow.midis.push(ev.midi);
    }
    const v = vOf(lvl), sounding = v >= 0.04;
    const t = ev.t, dur = bowDur();
    const lastT = lastEvT; lastEvT = t;
    if (long()) {
      // a long bow runs from when the sound starts until it stops (or 15 s are up); then a short rest before the next
      if (!sounding) { quietSince = quietSince || now; if (bow && now - quietSince > 300) { finishLong(); bow = null; rest = { since: now, quiet: true }; } }
      else {
        quietSince = 0;
        if (!bow && (!rest || now - rest.since > 600)) { bow = { start: t, pts: [], range: rangeNow(), midis: [] }; rest = null; }
        if (bow && curStr != null && curStr !== dy.longBows.i) { dy.longBows.i = curStr; lastStrDraw = 0; }
      }
      if (bow) { const x = (t - bow.start) / dur; if (x <= 1) bow.pts.push({ x, db: lvl }); else { finishLong(); bow = null; rest = { since: now, quiet: false }; } }
      return;
    }
    // shapes: follow the metronome when it runs (bow, then one beat's rest), otherwise start when sound starts
    const metroHere = A.Metro.on && metroOwner === st.id;
    if (metroHere) {
      const lb = A.Metro.beatLog.filter(b => b.t <= t).pop(), cyc = s.toneBeats + 1;
      if (lb && lb.n !== lastN) {
        lastN = lb.n;
        if (lb.n % cyc === 0) { if (bow && bow.pts.length > 10) finish(); bow = { start: lb.t, pts: [], range: rangeNow(), midis: [] }; rest = null; }
        else if (lb.n % cyc === s.toneBeats) { if (bow) finish(); bow = null; rest = { since: now, beat: true }; }
      }
    } else {
      if (!sounding) {
        quietSince = quietSince || now; lastQuiet = now;
        // a break near the end of the bow ends it there, so the next bow starts cleanly on its own first sound
        if (bow && (t - bow.start) / dur >= 0.85) { finish(); bow = null; rest = { since: now }; }
        else if (bow && now - quietSince > 800) { if (bow.pts.length > 10) finish(); bow = null; }
      } else {
        quietSince = 0;
        // after a bow, wait for a break in the sound (or 2 s of continuous sound) so its tail isn't counted in the next one
        if (!bow && (!rest || lastQuiet >= rest.since - 1000 || now - rest.since > 2000)) { bow = { start: t, pts: [], range: rangeNow(), midis: [] }; rest = null; }
      }
      if (bow && t - bow.start >= dur) { finish(); bow = null; rest = { since: now }; }
    }
    if (bow) { const x = (t - bow.start) / dur; if (x >= 0 && x <= 1) bow.pts.push({ x, db: lvl }); }
  });
  // loudness to 0..1: the calibrated range, or a 30 dB window under the loudest recent level (applied when drawn,
  // so a bow drawn before the range settles is redrawn correctly)
  // The loudness scale. Set range gives a fixed one. Otherwise the app remembers your loudest playing from earlier bows
  // (kept between sessions) and uses a 30 dB window under it. Each bow keeps the scale it started with, so a
  // crescendo doesn't make the picture shrink as it goes; if you play louder than before, the bow just reaches the top
  // and the scale widens for the next bow. Only the very first bow, with nothing learned yet, follows the live peak.
  // Each string sounds louder or quieter at the mic, so the remembered top is kept per string (the string comes from
  // the pitch you're playing), falling back to an overall one for a string not heard yet.
  function topNow() {
    const per = s.toneAutoStr || {};
    return curStr != null && per[curStr] != null ? per[curStr] : s.toneAuto;
  }
  // the bottom of the scale sits a little above the room's own noise (the mic's quiet level + 6 dB), so a silent
  // room reads as zero rather than a sliver of sound, and the scale never spans less than 12 dB
  function noiseLo() { const f = A.Mic.floor; return f ? 20 * Math.log10(f + 1e-9) + 6 : -90; }
  function lift(r) { if (!r) return r; const lo = Math.min(Math.max(r.lo, noiseLo()), r.hi - 12); return { lo, hi: r.hi }; }
  function rangeNow() {
    if (s.toneRange) return lift({ lo: s.toneRange.lo, hi: s.toneRange.hi });
    const top = topNow();
    if (top != null) return lift({ lo: top - 30, hi: top });
    return null;
  }
  function vOf(db, r) { r = r || rangeNow() || lift({ lo: peak - 30, hi: peak }); return clamp((db - r.lo) / Math.max(6, r.hi - r.lo), 0, 1); }
  // After each bow, move the remembered top toward how loud that bow got: most of the way if it was louder (so it
  // doesn't sit pinned at the top), a quarter of the way if it was quieter, so a quiet string or a soft day settles
  // in over a few bows without the scale jumping. Per string, plus an overall one.
  function learn(b) {
    if (s.toneRange || !b || b.pts.length < 20) return;
    const d = b.pts.map(p => p.db).sort((x, y) => x - y), p95 = d[Math.floor(d.length * 0.95)];
    if (p95 < -70) return;
    const ease = (old) => old == null ? p95 : old + (p95 - old) * (p95 > old ? 0.6 : 0.25);
    const ms = (b.midis || []).slice().sort((x, y) => x - y), si = ms.length >= 5 ? stringOf(ms[ms.length >> 1]) : curStr;
    if (si != null) { s.toneAutoStr = s.toneAutoStr || {}; s.toneAutoStr[si] = ease(s.toneAutoStr[si] != null ? s.toneAutoStr[si] : s.toneAuto); }
    s.toneAuto = ease(s.toneAuto);
    save();
  }
  function finish() {
    if (!bow || bow.pts.length < 10) return;
    const pts = TONE[day].pts;
    // without a calibrated range, compare the shape only: stretch this bow between the target's quietest and loudest
    let val = p => vOf(p.db, bow.range);
    if (!s.toneRange) {
      const dbs = bow.pts.map(p => p.db).sort((a, b) => a - b), mn = dbs[Math.floor(dbs.length * 0.03)], mx = dbs[Math.floor(dbs.length * 0.97)];
      const tmin = Math.min(...pts.map(p => p[1])), tmax = Math.max(...pts.map(p => p[1]));
      val = p => mx - mn < 3 ? (tmin + tmax) / 2 : tmin + clamp((p.db - mn) / (mx - mn), 0, 1) * (tmax - tmin);
    }
    const mad = bow.pts.reduce((a, p) => a + Math.abs(val(p) - targetAt(pts, p.x)), 0) / bow.pts.length;
    score = Math.round(clamp(1 - mad * 2, 0, 1) * 100) + '% match';
    prev = bow; learn(bow);
  }
  // long bow: how long it lasted, and how steady the loudness stayed away from the start and finish
  function finishLong() {
    if (!bow || bow.pts.length < 20) return;
    const secs = bow.pts[bow.pts.length - 1].x * LB_SEC;
    // steadiness, ignoring the first and last half-second. Small swells and the natural ring of the instrument
    // (within 2 dB of the bow's median) cost nothing; beyond that the cost grows with the square of the distance,
    // so a sound that sags or cuts out costs far more than one that breathes. Dips count in full, bulges half.
    const core = bow.pts.filter(p => p.x * LB_SEC > 0.5 && p.x * LB_SEC < secs - 0.5).map(p => p.db);
    let steady = null;
    if (core.length > 20) {
      const sorted = core.slice().sort((a, b) => a - b), med = sorted[sorted.length >> 1];
      const msd = core.reduce((a, d) => { const dev = d - med, x = Math.max(0, Math.min(20, Math.abs(dev)) - 2); return a + x * x * (dev < 0 ? 1 : 0.5); }, 0) / core.length;
      steady = Math.round(Math.exp(-msd / 12) * 100);
    }
    score = `${secs >= LB_SEC - 0.3 ? '15 s' : secs.toFixed(1) + ' s'}${steady != null ? ` · ${steady}% steady` : ''}`;
    prev = bow; learn(bow);
    if (s.toneLive) {   // the bow's time goes to the string it was played on
      const ms = (bow.midis || []).slice().sort((a, b) => a - b), si = stringOf(ms.length >= 5 ? ms[ms.length >> 1] : null);
      addTime(secs, si != null ? si : dy.longBows.i);
    }
  }
  const shape = (b, cls) => {
    const pts = b.pts; if (pts.length < 2) return '';
    const top = pts.map(p => `${X(p.x).toFixed(1)},${(mid - vOf(p.db, b.range) * amp).toFixed(1)}`), bot = pts.slice().reverse().map(p => `${X(p.x).toFixed(1)},${(mid + vOf(p.db, b.range) * amp).toFixed(1)}`);
    return `<path d="M${top.join('L')}L${bot.join('L')}Z" ${cls}/>`;
  };
  const tick = () => {
    raf = requestAnimationFrame(tick);
    // keep the per-string times current (about once a second)
    if (long() && performance.now() - lastStrDraw > 1000) {
      lastStrDraw = performance.now();
      $$('#tn-str button', el).forEach((b, i) => { const n = STR[i], v = dy.longBows[n]; b.classList.toggle('on', i === dy.longBows.i); b.innerHTML = `${v >= LB_PER ? '✓ ' : ''}${n} <small class="muted">${fmtS(Math.min(v, LB_PER))}</small>`; });
    }
    // four minutes into the step, suggest moving on to shapes if long bows aren't finished (once a day)
    if (long() && !dy.lbHint && elapsed(st) >= 240) { dy.lbHint = true; save(); toast('Four minutes in: time for Shapes'); }
    const g = $('#tn-g', el); if (!g || !s.toneLive) return;
    const cal = $('#tn-cal', el);
    if (cal) { cal.hidden = !calib; if (calib) cal.textContent = (calib.phase === 'soft' ? 'Play your softest steady note… ' : 'Now your loudest… ') + Math.max(0, Math.ceil((calib.until - performance.now()) / 1000)); }
    let out = '';
    if (prev) out += shape(prev, 'fill="var(--ink)" opacity=".12"');
    if (bow) {
      out += shape(bow, 'fill="var(--good)" opacity=".55" stroke="var(--good)" stroke-width="1.5"');
      const last = bow.pts[bow.pts.length - 1];
      if (last) out += `<line x1="${X(last.x).toFixed(1)}" x2="${X(last.x).toFixed(1)}" y1="6" y2="${H - 16}" stroke="var(--ink)" stroke-width="1.5" opacity=".6"/>`;
    } else if (rest) out += `<text x="${W / 2}" y="${mid - 4}" fill="var(--mute)" font-size="15" text-anchor="middle">${long() ? 'Next bow when you’re ready' : 'Rest'}</text>`;
    g.innerHTML = out;
    const sc = $('#tn-score', el); if (sc) sc.textContent = score == null ? '' : 'Last bow: ' + score;
  };
  tick();
  cleanup.push(() => { off(); cancelAnimationFrame(raf); clearInterval(wallT); save(); });
}

/* ================= sight-reading ================= */
// Beam quavers and shorter notes by the beat (pairs in 2/4, 3/4, 4/4; threes in 6/8 and 9/8; 3+2 in 5/8 and
// 2+2+3 in 7/8). In ABC, notes written without a space between them are beamed together, so this rewrites the
// spacing of each bar. Triplets count as two-thirds of their written length.
function beamAbc(abc) {
  const m = abc.match(/^M:(\d+)\/(\d+)/m), L = abc.match(/^L:1\/(\d+)/m);
  if (!m || !L) return abc;
  const num = +m[1], den = +m[2], u = +L[1] / den;   // units of L per beat of the time signature
  const full = num * u;
  const groups = den === 8 ? (num % 3 === 0 ? Array(num / 3).fill(3) : num === 5 ? [3, 2] : num === 7 ? [2, 2, 3] : Array(num).fill(1)) : Array(num).fill(1);
  const bounds = new Set([0]); groups.reduce((a, g) => { bounds.add(+(a + g * u).toFixed(6)); return a + g * u; }, 0);
  const durOf = d => { if (!d) return 1; const [a, b] = d.split('/'); const n = a === '' ? 1 : +a; return d.includes('/') ? n / (b === '' || b == null ? 2 : +b) : n; };
  const unitRe = /((?:![^!]*!|"[^"]*"|\.|\(\d(?::\d*){0,2}|\()*)(\[[^\]]+\]|[_=^]*[A-Ga-gz][,']*)(\d*(?:\/\d*)?)((?:-|\))*)/g;
  let first = true;
  return abc.split('\n').map(line => {
    if (/^[A-Za-z]:/.test(line) || line.startsWith('%')) return line;
    return line.split(/(\|\]|\|)/).map(seg => {
      if (seg === '|' || seg === '|]' || !seg.trim()) return seg;
      const units = []; let mm, tup = 0, fac = 1;
      unitRe.lastIndex = 0;
      while ((mm = unitRe.exec(seg))) {
        const t = mm[1].match(/\((\d)/);
        if (t) { const n = +t[1]; tup = n; fac = n === 3 ? 2 / 3 : n === 2 ? 3 / 2 : n === 4 ? 3 / 4 : n === 6 ? 2 / 3 : n === 5 || n === 7 ? (num % 3 === 0 && den === 8 ? 3 : 2) / n : 1; }
        let d = durOf(mm[3]);
        if (tup > 0) { d *= fac; tup--; }
        units.push({ text: mm[0], rest: /z/.test(mm[2]) && !mm[2].startsWith('['), d });
      }
      if (!units.length) return seg;
      const total = units.reduce((a, x) => a + x.d, 0);
      let pos = first && total < full - 1e-6 ? full - total : 0;   // a pick-up bar counts from the end
      first = false;
      let out = '';
      units.forEach((x, i) => {
        if (i > 0) {
          const onB = bounds.has(+(pos % full).toFixed(6)) || Math.abs(pos - full) < 1e-6;
          out += !onB && !units[i - 1].rest && !x.rest ? '' : ' ';
        }
        out += x.text; pos += x.d;
      });
      return ' ' + out + ' ';
    }).join('');
  }).join('\n');
}
function mountSight(el, st) {
  const sg = state.sight;
  let look = 0, lookT = 0, playing = false;
  const draw = () => {
    const g = sg.grade, list = window.SIGHT[g], i = clamp(sg.idx[g] || 0, 0, list.length - 1), ex = list[i];
    el.innerHTML = `<div class="row"><span class="muted small">Grade</span><div class="seg-ctl" id="sr-g">${Object.keys(window.SIGHT).map(Number).map(v => `<button data-v="${v}" class="${v === g ? 'on' : ''}">${v}</button>`).join('')}</div>
      <span class="muted small">Piece</span><div class="seg-ctl" id="sr-i">${list.map((x, j) => `<button data-v="${j}" class="${j === i ? 'on' : ''}">${j + 1}${sg.played[g + '-' + j] ? ' ✓' : ''}</button>`).join('')}</div><span class="grow"></span>
      <span class="muted small">${{ 'q.': '♩.', e: '♪' }[ex.tempo.beat] || '♩'} = ${ex.tempo.bpm}</span></div>
      <h2 style="margin:10px 0 0">${esc(ex.title)}</h2>
      <div class="score" id="sr-score"></div>
      <div class="row"><button id="sr-look">${look ? 'Look: ' + look + ' s' : 'Start 30 s look'}</button><button id="sr-hear" ${playing ? 'disabled' : ''}>${playing ? 'Playing…' : 'Hear it'}</button><span class="grow"></span>
      <button class="primary" id="sr-next">${i < list.length - 1 ? 'Next exercise ›' : 'Done ✓'}</button></div>
      <p class="muted small" style="margin:6px 0 0">Use the 30 seconds to check the key, time signature and any shifts, try the hardest bar, then play it through without stopping. Listen afterwards, not before.</p>`;
    const w = $('#sr-score', el).clientWidth || 700;
    const v = ABCJS.renderAbc($('#sr-score', el), beamAbc(ex.abc), { responsive: 'resize', staffwidth: Math.max(300, w - 30), scale: w > 800 ? 1.3 : 1.05, add_classes: true, foregroundColor: 'currentColor', wrap: { minSpacing: 1.6, maxSpacing: 2.8, preferredMeasuresPerLine: w > 900 ? 4 : 2 }, paddingtop: 6, paddingbottom: 6 })[0];
    $('#sr-g', el).onclick = e => { const b = e.target.closest('button'); if (!b) return; sg.grade = +b.dataset.v; save(); draw(); };
    $('#sr-i', el).onclick = e => { const b = e.target.closest('button'); if (!b) return; sg.idx[g] = +b.dataset.v; save(); draw(); };
    $('#sr-next', el).onclick = () => { sg.played[g + '-' + i] = true; if (i < list.length - 1) sg.idx[g] = i + 1; else toast('All five done at grade ' + g); save(); draw(); };
    $('#sr-look', el).onclick = () => {
      autoResume();
      clearInterval(lookT); look = 30; draw();
      lookT = setInterval(() => { look--; const b = $('#sr-look', el); if (look <= 0) { clearInterval(lookT); look = 0; toast('Time’s up: play it through'); if (b) b.textContent = 'Start 30 s look'; } else if (b) b.textContent = 'Look: ' + look + ' s'; }, 1000);
    };
    $('#sr-hear', el).onclick = () => {
      autoResume();
      if (playing) return;
      const tr = v.setUpAudio({}).tracks[0].filter(n => n.cmd === 'note');
      const whole = ({ 'q.': 8 / 3, e: 8 }[ex.tempo.beat] || 4) * 60 / ex.tempo.bpm;
      const t0 = A.getCtx().currentTime + 0.15;
      tr.forEach(n => A.playNote(n.pitch, t0 + n.start * whole, Math.max(0.12, n.duration * whole * 0.95), state.settings.timbre, 0.22));
      const end = tr.reduce((a, n) => Math.max(a, n.start + n.duration), 0) * whole;
      playing = true; draw();
      setTimeout(() => { playing = false; const b = $('#sr-hear', el); if (b) { b.textContent = 'Hear it'; b.disabled = false; } }, (end + 0.5) * 1000);
    };
  };
  draw();
  cleanup.push(() => clearInterval(lookT));
}

/* ================= metronome panel ================= */
let metroOwner = null;
function mountMetro(el, o) {
  const m = state.metro;
  const getB = () => o.daily ? (state.day.tempo[o.key] || o.daily) : (state.tempo[o.key] || o.def || 80);
  const setB = v => { v = clamp(Math.round(v), 30, 300); if (o.daily) state.day.tempo[o.key] = v; else state.tempo[o.key] = v; if (A.Metro.on && metroOwner === o.key) A.Metro.bpm = v; save(); };
  let adv = !!o.adv;
  const showB = () => { const b = $('#mb', el); if (b) b.firstChild.textContent = getB(); const r = $('#mt-range', el); if (r) r.value = getB(); };
  const draw = () => {
    const running = A.Metro.on && metroOwner === o.key;
    el.innerHTML = `<button class="icon ghost more" aria-label="More metronome options">${I.more}</button>
      <div class="metro"><div class="bpmrow">
        <button class="play ${running ? 'on' : 'primary'}" aria-label="${running ? 'Stop' : 'Start'}">${running ? I.stop : I.play}</button>
        <div class="bpm" id="mb">${getB()}<small>bpm</small></div></div>
        <div class="nudge">${[-5, -1, 1, 5].map(v => `<button data-d="${v}">${v > 0 ? '+' : '−'}${Math.abs(v)}</button>`).join('')}</div>
        ${adv ? `<div class="adv">
          <div class="row"><div><div class="lbl">Beats per bar</div><div class="seg-ctl" data-k="beats">${[1, 2, 3, 4, 6].map(v => `<button data-v="${v}" class="${m.beats === v ? 'on' : ''}">${v}</button>`).join('')}</div></div>
          <div><div class="lbl">Subdivision</div><div class="seg-ctl" data-k="sub">${[[1, '♩'], [2, '♫'], [3, '3'], [4, '4']].map(([v, l]) => `<button data-v="${v}" class="${m.sub === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
          <div><div class="lbl">Accent first beat</div><div class="seg-ctl" data-k="accent"><button data-v="1" class="${m.accent ? 'on' : ''}">On</button><button data-v="0" class="${m.accent ? '' : 'on'}">Off</button></div></div>
          <div><div class="lbl">Click</div><div class="seg-ctl" data-k="sound"><button data-v="1" class="${m.sound ? 'on' : ''}">Sound</button><button data-v="0" class="${m.sound ? '' : 'on'}">Flash only</button></div></div></div>
          <div class="muted small">Ticks that reach the mic are left out of the trace. Earbuds or “Flash only” keep it cleanest.</div>
          <div><div class="lbl">Speed up</div><div class="row"><div class="seg-ctl" data-k="ramp"><button data-v="0" class="${m.ramp.on ? '' : 'on'}">Off</button><button data-v="1" class="${m.ramp.on ? 'on' : ''}">On</button></div>
            ${m.ramp.on ? `<span class="small muted">+</span><input type="number" id="rp-step" value="${m.ramp.step}" min="1" max="20" style="width:64px"><span class="small muted">bpm every</span><input type="number" id="rp-every" value="${m.ramp.every}" min="1" max="32" style="width:64px"><span class="small muted">bars, up to</span><input type="number" id="rp-to" value="${m.ramp.to}" min="30" max="300" style="width:76px">` : ''}</div></div>
          <div class="row"><button id="mt-tap">Tap tempo</button><input type="range" min="30" max="300" value="${getB()}" id="mt-range" class="grow" aria-label="Tempo"></div>
          ${o.daily ? `<div class="muted small">This step starts at ${o.daily} bpm each day.</div>` : ''}
        </div>` : ''}</div>`;
    $('.more', el).onclick = () => { adv = !adv; draw(); };
    $('.play', el).onclick = () => {
      if (A.Metro.on && metroOwner === o.key) A.Metro.stop();
      else { A.Metro.stop(); metroOwner = o.key; A.Metro.start({ bpm: getB(), beats: m.beats, sub: m.sub, accent: m.accent, ramp: m.ramp, muted: !m.sound }); autoResume(); }
      draw();
    };
    $$('[data-d]', el).forEach(b => b.onclick = () => { setB(getB() + +b.dataset.d); showB(); });
    $$('.seg-ctl', el).forEach(g => g.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const k = g.dataset.k, v = +b.dataset.v;
      if (k === 'ramp') m.ramp.on = !!v; else if (k === 'accent' || k === 'sound') m[k] = !!v; else m[k] = v;
      Object.assign(A.Metro, { beats: m.beats, sub: m.sub, accent: m.accent, ramp: m.ramp, muted: !m.sound }); save(); draw();
    });
    const rp = () => { m.ramp.step = clamp(+$('#rp-step', el).value || 2, 1, 20); m.ramp.every = clamp(+$('#rp-every', el).value || 4, 1, 32); m.ramp.to = clamp(+$('#rp-to', el).value || 160, 30, 300); save(); };
    ['#rp-step', '#rp-every', '#rp-to'].forEach(q => { const i = $(q, el); if (i) i.onchange = rp; });
    const r = $('#mt-range', el); if (r) r.oninput = () => { setB(+r.value); showB(); };
    let taps = [];
    const tp = $('#mt-tap', el); if (tp) tp.onclick = () => { const t = performance.now(); taps = taps.filter(x => t - x < 2500); taps.push(t); if (taps.length > 1) { setB(60000 / ((taps[taps.length - 1] - taps[0]) / (taps.length - 1))); showB(); } };
  };
  draw();
  el._redraw = draw;
  A.Metro.onTick = info => {
    if (metroOwner !== o.key) return;
    const b = $('#mb', el); if (!b) return;
    // follow the speed-up ramp as it plays. A tick scheduled before you changed the tempo still carries the old
    // value (ticks are queued a moment ahead), so only a tick at the metronome's current tempo updates the display.
    if (info.bpm === A.Metro.bpm && info.bpm !== getB()) { setB(info.bpm); showB(); }
    b.classList.add('flash'); b.classList.toggle('acc', info.beat === 0 && m.accent && m.beats > 1);
    setTimeout(() => b.classList.remove('flash'), 90);
  };
  cleanup.push(() => { A.Metro.onTick = null; });
}

/* ================= drone panel ================= */
let droneOwner = null;
function droneMidis(pc) {
  const s = state.settings, base = 55 + ((pc - 7 + 12) % 12) + (s.droneHigh ? 12 : 0);
  return s.droneMode === 'root' ? [base] : s.droneMode === 'root8' ? [base, base + 12] : [base, base + 7];
}
function startDrone(pc, owner) { refOn = null; droneOwner = owner; A.Drone.start(droneMidis(pc), state.settings.timbre, state.settings.droneVol); autoResume(); }
function mountDrone(el, o) {
  const s = state.settings;
  let adv = !!o.adv;
  const draw = () => {
    const pc = o.get(), on = A.Drone.playing && droneOwner === o.key;
    el.innerHTML = `<button class="icon ghost more" aria-label="More drone options">${I.more}</button>
      <div class="drone"><button class="dbtn ${on ? 'on' : ''}" aria-label="${on ? 'Stop drone' : 'Play drone'}">${PC_NAMES[pc]}</button>
      <div class="grow"><div class="lbl">${on ? 'Drone playing' : 'Drone off'}${o.fixedLabel ? ' · ' + o.fixedLabel : ''}</div>
      <div class="seg-ctl" data-k="droneMode">${[['root', 'Root'], ['root5', '+ 5th'], ['root8', '+ octave']].map(([v, l]) => `<button data-v="${v}" class="${s.droneMode === v ? 'on' : ''}">${l}</button>`).join('')}</div></div></div>
      ${adv ? `<div class="adv" style="margin-top:12px">${o.set ? `<div><div class="lbl">Note</div><div class="notes12">${PC_NAMES.map((n, i) => `<button data-pc="${i}" class="${i === pc ? 'on' : ''}">${n}</button>`).join('')}</div></div>` : ''}
        <div class="row"><div><div class="lbl">Register</div><div class="seg-ctl" data-k="droneHigh"><button data-v="0" class="${s.droneHigh ? '' : 'on'}">Low</button><button data-v="1" class="${s.droneHigh ? 'on' : ''}">High</button></div></div>
        <div><div class="lbl">Sound</div><div class="seg-ctl" data-k="timbre">${[['cello', 'Cello'], ['organ', 'Organ'], ['sine', 'Pure']].map(([v, l]) => `<button data-v="${v}" class="${s.timbre === v ? 'on' : ''}">${l}</button>`).join('')}</div></div></div>
        <div><div class="lbl">Volume</div><input type="range" min="0.05" max="1" step="0.05" value="${s.droneVol}" id="dr-vol"></div></div>` : ''}`;
    $('.more', el).onclick = () => { adv = !adv; draw(); };
    $('.dbtn', el).onclick = () => { if (on) { A.Drone.stop(); droneOwner = null; } else startDrone(o.get(), o.key); draw(); };
    $$('.seg-ctl', el).forEach(g => g.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const k = g.dataset.k, v = b.dataset.v;
      s[k] = k === 'droneHigh' ? v === '1' : v; save();
      if (A.Drone.playing && droneOwner === o.key) startDrone(o.get(), o.key);
      draw();
    });
    $$('[data-pc]', el).forEach(b => b.onclick = () => { o.set(+b.dataset.pc); if (A.Drone.playing && droneOwner === o.key) startDrone(o.get(), o.key); draw(); });
    const vol = $('#dr-vol', el); if (vol) vol.oninput = () => { s.droneVol = +vol.value; A.Drone.setVolume(s.droneVol); save(); };
  };
  draw();
  el._redraw = draw;
}

/* ================= tuner ================= */
let refOn = null;
function refTone(i) { refOn = i; if (i == null) { if (droneOwner === 'ref') { A.Drone.stop(); droneOwner = null; } return; } droneOwner = 'ref'; A.Drone.start([S.OPEN[i]], state.settings.timbre, state.settings.droneVol); }
function mountTuner(el) {
  const W = 400, cx = 200, cy = 215, R = 165;
  const pt = (c, r) => { const a = Math.PI * (1 - (clamp(c, -50, 50) + 50) / 100); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
  let ticks = '';
  for (let c = -50; c <= 50; c += 5) {
    const [x1, y1] = pt(c, R - (c % 25 ? 10 : 18)), [x2, y2] = pt(c, R);
    const col = Math.abs(c) <= 5 ? 'var(--good)' : c < 0 ? 'var(--flat)' : 'var(--sharp)';
    ticks += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="${c % 25 ? 3 : 5}" stroke-linecap="round" opacity="${c % 25 ? .55 : .95}"/>`;
  }
  el.innerHTML = `<div class="tuner">
    <svg class="dial" viewBox="0 0 ${W} 250" aria-hidden="true">${ticks}
      <circle id="tu-glow" cx="${cx}" cy="${cy - 70}" r="64" fill="var(--good)" opacity="0"/>
      <text id="tu-note" x="${cx}" y="${cy - 48}" text-anchor="middle" font-size="76" font-weight="700" fill="var(--ink)"></text>
      <text id="tu-cents" x="${cx}" y="${cy - 8}" text-anchor="middle" font-size="20" font-weight="600" fill="var(--mute)">Play an open string</text>
      <circle id="tu-dot" cx="${cx}" cy="${cy - R + 34}" r="13" fill="var(--ink)" opacity=".25"/>
      <text x="${pt(-50, R)[0]}" y="${cy + 26}" font-size="13" fill="var(--flat)" text-anchor="middle">flat</text>
      <text x="${pt(50, R)[0]}" y="${cy + 26}" font-size="13" fill="var(--sharp)" text-anchor="middle">sharp</text></svg>
    <div id="tu-mic"></div>
    <div class="strings">${['G', 'D', 'A', 'E'].map((s, i) => `<button data-s="${i}" class="${refOn === i ? 'on' : ''} ${(state.day.tunedStr || {})[i] ? 'tuned' : ''}" aria-label="Reference ${s}">${s}</button>`).join('')}</div>
    <div class="muted small">Reference tones · A = ${state.settings.aRef} Hz</div></div>`;
  $$('.strings button', el).forEach(b => b.onclick = () => { const i = +b.dataset.s; refTone(refOn === i ? null : i); $$('.strings button', el).forEach(x => x.classList.toggle('on', +x.dataset.s === refOn)); });
  micGate($('#tu-mic', el), () => {});
  // Smoothing: a rolling median over the last 0.35 s (ignores glitches and averages out vibrato), which snaps
  // to a new value straight away when several fresh readings agree on a real change of pitch or note.
  const WIN = 0.35, BIG = 12;
  let buf = [], note = null, pend = null, pendN = 0, shown = null, last = 0, inTuneSince = 0, lastText = 0;
  const median = a => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };
  const off = A.Mic.on(ev => {
    const dot = $('#tu-dot', el); if (!dot || ev.gated) return;
    const now = performance.now();
    if (ev.midi == null) {
      if (now - last > 700) { $('#tu-note', el).textContent = ''; $('#tu-cents', el).textContent = 'Play an open string'; $('#tu-cents', el).setAttribute('fill', 'var(--mute)'); dot.setAttribute('opacity', .25); $('#tu-glow', el).setAttribute('opacity', 0); inTuneSince = 0; note = null; buf = []; shown = null; }
      return;
    }
    last = now;
    const n = Math.round(ev.midi);
    if (note == null) { note = n; buf = []; }
    else if (n !== note) {
      // a different note must be confirmed by 3 readings in a row before the display switches
      if (pend === n) pendN++; else { pend = n; pendN = 1; }
      if (pendN < 3) return;
      note = n; buf = []; shown = null; pend = null;
    } else pend = null;
    const c = (ev.midi - note) * 100;
    buf.push({ t: ev.t, c });
    while (buf.length && ev.t - buf[0].t > WIN) buf.shift();
    let target = median(buf.map(b => b.c));
    const recent = buf.slice(-4).map(b => b.c);
    if (recent.length === 4 && Math.abs(median(recent) - target) > BIG && Math.max(...recent) - Math.min(...recent) < BIG) {
      buf = buf.slice(-4); target = median(recent);          // a deliberate change: follow it immediately
    }
    shown = shown == null ? target : shown + (target - shown) * 0.35;   // gentle easing so the dot glides
    const [x, y] = pt(shown, R - 34);
    dot.setAttribute('cx', x.toFixed(1)); dot.setAttribute('cy', y.toFixed(1)); dot.setAttribute('opacity', 1);
    const good = Math.abs(shown) <= 5, col = good ? 'var(--good)' : shown < 0 ? 'var(--flat)' : 'var(--sharp)';
    dot.setAttribute('fill', col);
    $('#tu-note', el).textContent = PC_NAMES[((note % 12) + 12) % 12];
    if (now - lastText > 150) {   // the number changes at most ~7 times a second so it can be read
      lastText = now;
      $('#tu-cents', el).textContent = good ? 'in tune' : (shown > 0 ? '+' : '−') + Math.abs(shown).toFixed(0) + ' cents';
      $('#tu-cents', el).setAttribute('fill', col);
    }
    if (good) {
      inTuneSince = inTuneSince || now; const held = Math.min(1, (now - inTuneSince) / 2500); const g = $('#tu-glow', el); g.setAttribute('opacity', (0.12 + 0.3 * held).toFixed(2)); g.setAttribute('r', (56 + 18 * held).toFixed(1));
      // an open string held in tune for a second and a half turns its button green for the day
      const si = [55, 62, 69, 76].indexOf(note);
      if (si >= 0 && now - inTuneSince > 1500) { const ts = state.day.tunedStr = state.day.tunedStr || {}; if (!ts[si]) { ts[si] = true; save(); const b = $(`.strings button[data-s="${si}"]`, el); if (b) b.classList.add('tuned'); } }
    }
    else { inTuneSince = 0; $('#tu-glow', el).setAttribute('opacity', 0); }
  });
  cleanup.push(off);
}

/* ================= microphone gate ================= */
// another app can take the microphone away: pick it up again on return, or offer to
let micLost = false;
A.Mic.onLost = () => { micLost = true; if (document.visibilityState === 'visible') toast('The microphone stopped.', { label: 'Start it again', fn: startMic }); };
async function startMic() {
  try { await A.Mic.start(); micLost = false; return true; }
  catch (e) { toast(location.protocol === 'file:' ? 'The microphone needs the app to be opened from its web address.' : 'Microphone access was blocked. Allow it in the browser’s site settings.'); return false; }
}
function micGate(slot, onReady) {
  if (A.Mic.running) { onReady(); return; }
  slot.innerHTML = '<button class="primary" style="min-height:52px">Start listening</button>';
  $('button', slot).onclick = async () => { if (await startMic()) { slot.innerHTML = ''; onReady(); } };
  try {
    navigator.permissions.query({ name: 'microphone' }).then(p => { if (p.state === 'granted' && !A.Mic.running) startMic().then(ok => { if (ok) { slot.innerHTML = ''; onReady(); } }); }).catch(() => {});
  } catch (e) {}
}

/* ================= trace ================= */
const live = [];
let rec = null;
// notes the scales play-along expects (times on the audio clock), drawn on the trace as targets
let paGuide = null;
let voiced = { since: 0, last: 0 };
let bleed = null, bleedOn = false, bleedT = 0, bleedFirst = [], bleedCap = Infinity;
A.Mic.on(ev => {
  if (ev.gated) return;   // a metronome tick was reaching the mic: leave a short gap rather than a wrong reading
  const prev = A.Mic._prev; A.Mic._prev = ev.midi;
  let m = ev.midi;
  if (m != null && (prev == null || Math.abs(prev - m) > 0.6)) m = null;
  // drone bleed: with the violin silent the mic still hears the drone. Track the quietest recent level while the drone
  // plays (it creeps up slowly, drops at once), and ignore readings on a drone pitch, in any octave, near that level.
  // Playing in unison with the drone is much louder at the mic, so it still shows.
  // The level in the first 0.6 s after the drone starts caps the estimate, so long unbroken playing can't drag it up.
  if (A.Drone.playing) {
    if (!bleedOn) { bleedOn = true; bleedT = ev.t; bleedFirst = []; bleedCap = Infinity; bleed = ev.rms; }
    if (ev.t - bleedT < 0.6) bleedFirst.push(ev.rms);
    else if (bleedFirst.length) { const f = bleedFirst.sort((a, b) => a - b); bleedCap = f[f.length >> 1] * 1.3; bleedFirst = []; }
    bleed = Math.min(bleed * 1.003, ev.rms, bleedCap);
    if (m != null && !state.settings.aec && ev.rms < bleed * 2.2 && A.Drone.notes.some(d => { const k = Math.round((m - d) / 12); return Math.abs(m - d - 12 * k) < 0.3; })) m = null;
  } else bleedOn = false;
  live.push({ t: ev.t, midi: m, rms: ev.rms, clarity: ev.clarity });
  // two seconds of clear playing while the section's timer is paused resumes it (short gaps are allowed)
  const wall = Date.now(); if (wall - quiet.ev > 3000) quiet.heard = wall; quiet.ev = wall;   // mic just (re)started: the wait starts now
  if (m != null && ev.rms > A.Mic.thresh * 1.6) { quiet.heard = wall; if (!voiced.since || ev.t - voiced.last > 0.3) voiced.since = ev.t; voiced.last = ev.t; if (ev.t - voiced.since > 2 && state.day && !state.day.running) autoResume(); }
  while (live.length && ev.t - live[0].t > 60) live.shift();   // a minute: long enough to look back over a whole run
  if (rec) rec.data.push({ t: ev.t - rec.start, midi: m });
});
function laneInfo(tonic, mode) {
  const p = S.parseName(tonic), tpc = S.pcOf(p.li, p.acc);
  const spell = {};
  S.spellDegrees(tonic, mode === 'minor' ? S.TYPES.natural.asc : S.TYPES.major.asc).forEach(x => { spell[S.pcOf(x.li, x.acc)] = S.LETTERS[x.li] + (x.acc > 0 ? '♯'.repeat(x.acc) : '♭'.repeat(-x.acc)); });
  const flats = S.keySignature(tonic, mode === 'minor').count < 0;
  const name = pc => spell[pc] || (flats ? ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'] : ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'])[pc];
  return { tpc, set: new Set(MODES[mode] || MODES.major), name };
}
const targetOf = (m, info, T) => m + (T ? T[((m - info.tpc) % 12 + 12) % 12] / 100 : 0);
function nearest(p, info, just) {
  let best = null;
  for (let m = Math.floor(p) - 2; m <= Math.ceil(p) + 2; m++) {
    if (!info.set.has(((m - info.tpc) % 12 + 12) % 12)) continue;
    const d = (p - targetOf(m, info, just)) * 100;
    if (!best || Math.abs(d) < Math.abs(best.dev)) best = { m, dev: d };
  }
  return best;
}
// how close a landing has to be in the untimed runs (12¢, the "in tune" band, unless set wider)
const TOL = () => state.settings.tol || 12;
// categories (for counting): in tune up to 12¢, a little off up to 25¢, out beyond
const devColor = d => { const a = Math.abs(d); return a < 12.5 ? 'good' : a < 25 ? 'warn' : 'bad'; };
// Colour for a pitch reading: white (the ink colour) when in tune, shading to red when sharp and purple when flat,
// at full strength by 30¢. Past 50¢ the reading is nearer the next semitone, so it switches sides. Mixed in OKLab so
// the in-between shades stay clean.
const rgbOf = c => (c.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
const toLin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const toSrgb = v => { v = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055; return Math.round(clamp(v, 0, 1) * 255); };
function oklab([r, g, b]) {
  [r, g, b] = [r, g, b].map(toLin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), q = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * q, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * q, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * q];
}
function fromOklab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, q = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * q, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * q, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * q].map(toSrgb);
}
let gradCache = null;
// d: cents from the target. 99 or more marks a wrong note (shown in red).
function devShade(d, col) {
  if (Math.abs(d) >= 99) return col.bad;
  const key = col.ink + col.bad + col.flat;
  if (!gradCache || gradCache.key !== key) {
    const W0 = oklab(rgbOf(col.ink)), Sh = oklab(rgbOf(col.bad)), Fl = oklab(rgbOf(col.flat));
    const mix = (A, B, t) => A.map((v, i) => v + (B[i] - v) * t);
    const mk = C => { const t = []; for (let c = 0; c <= 100; c++) { const x = c / 2, [r, g, b] = fromOklab(mix(W0, C, clamp((x - 3) / 27, 0, 1))); t.push(`rgb(${r},${g},${b})`); } return t; };
    gradCache = { key, sharp: mk(Sh), flat: mk(Fl) };   // half-cent steps, 0 to 50¢
  }
  const w = d - 100 * Math.round(d / 100);
  return (w >= 0 ? gradCache.sharp : gradCache.flat)[Math.min(100, Math.round(Math.abs(w) * 2))];
}
function colors() {
  const probe = document.createElement('span'); document.body.appendChild(probe);
  const out = {};
  for (const k of ['ink', 'mute', 'line', 'good', 'warn', 'bad', 'acc', 'surf2', 'flat', 'sharp']) { probe.style.color = 'var(--' + k + ')'; out[k] = getComputedStyle(probe).color; }
  probe.remove(); return out;
}
function mountTrace(el, o) {
  let review = null, blind = false, audio = null;
  let spanNow = null;
  // Where to centre the pitch range. The note you're playing now (and a Check run's target) must be in view; within
  // that, keep as much of what's on screen as possible in view too, weighting recent notes more, and only move when
  // that shows clearly more. So a passage that fits stays put instead of following its most common note.
  const viewCentre = (data, t0, t1, span) => {
    const pts = []; for (let i = 0; i < data.length; i++) { const d = data[i]; if (d.midi != null && d.t >= t0 && d.t <= t1 && (i & 1)) pts.push(d); }
    const nowPts = data.filter(d => d.midi != null && d.t > t1 - 0.25 && d.t <= t1).map(d => d.midi).sort((a, b) => a - b);
    const must = [];
    if (!review && nowPts.length) must.push(nowPts[nowPts.length >> 1]);
    if (!review && stepTarget) must.push(stepTarget.tgt);
    if (!pts.length && !must.length) return null;
    if (!review && !must.length) return null;   // silence: stay where you are
    const m = 0.6, lo0 = center == null ? (must[0] != null ? must[0] : pts[0].midi) - span / 2 : center - span / 2;
    let loMin, loMax;
    if (must.length) { loMin = Math.max(...must) + m - span; loMax = Math.min(...must) - m; if (loMin > loMax) { loMin = must[0] + m - span; loMax = must[0] - m; } }
    else { const ms = pts.map(d => d.midi); loMin = Math.min(...ms) - m - span / 2; loMax = Math.max(...ms) + m - span / 2; }
    const wOf = d => 0.3 + Math.exp((d.t - t1) / 3);
    let total = 0; pts.forEach(d => { total += wOf(d); });
    const score = lo => { let v = 0; for (const d of pts) if (d.midi >= lo + 0.3 && d.midi <= lo + span - 0.3) v += wOf(d); return (total ? v / total : 0) - 0.03 * Math.abs(lo - lo0); };
    let best = clamp(lo0, loMin, loMax), bs = score(best);
    for (let lo = loMin; lo <= loMax + 1e-6; lo += 0.2) { const sc2 = score(lo); if (sc2 > bs + 1e-6) { bs = sc2; best = lo; } }
    return best + span / 2;
  };
  // tapping the trace while it shows your last run goes back to live
  el.addEventListener('click', e => { if (e.target.tagName === 'CANVAS' && paGuide && paGuide.done) paGuide = null; });
  const tun = () => TUNINGS[state.settings.traceTuning] ? state.settings.traceTuning : 'just';
  const head = () => {
    const L = o.lanes();
    el.innerHTML = `<div class="tracep"><div class="hdr">
      ${o.keyPick ? `<select id="tr-key" aria-label="Key" title="${o.chromOnly ? 'Key: just intonation is measured from its keynote' : 'Key'}">${(L.mode === 'minor' ? MIN_KEYS : MAJ_KEYS).map(k => `<option value="${k}" ${k === L.tonic ? 'selected' : ''}>${S.prettyName(k)}</option>`).join('')}</select>
        ${o.chromOnly ? (o.compact ? '' : '<span class="muted small">Nearest semitone</span>') : `<div class="seg-ctl" id="tr-mode">${['major', 'minor', 'chromatic'].map(k => `<button data-v="${k}" class="${k === L.mode ? 'on' : ''}">${k === 'chromatic' ? 'Chrom.' : k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>`}` : (o.compact ? '<b class="small">Trace</b>' : `<span class="muted small">${o.vibrato ? 'Vibrato view' : 'Lanes: ' + S.prettyName(L.tonic) + ' ' + L.mode}</span>`)}
      <span class="grow"></span>
      ${o.vibrato ? '' : o.compact ? `<button id="tr-tun1" title="${TUNINGS[tun()][1]}. Tap to switch.">${TUNINGS[tun()][0]}</button>` : `<div class="seg-ctl" id="tr-tun">${Object.entries(TUNINGS).map(([k, [l, t]]) => `<button data-v="${k}" title="${t}" class="${tun() === k ? 'on' : ''}">${l}</button>`).join('')}</div>`}
      <button class="icon" id="tr-blind" aria-label="Blind mode">${blind ? I.eyeoff : I.eye}</button>
      ${review ? '' : `<button id="tr-rec" class="${rec && rec.owner === el ? 'rec' : ''} ${o.compact ? 'icon' : ''}" aria-label="Record">${rec && rec.owner === el ? (o.compact ? I.stop : 'Stop') : '<span class="dot"></span>' + (o.compact ? '' : ' Record')}</button>`}
      ${o.full ? '' : `<button class="icon" id="tr-full" aria-label="Open full trace">${I.expand}</button>`}
      </div><div class="fig" style="${o.fill ? '' : `--th:${o.height || 240}px`}"><canvas></canvas><div class="hud"></div><div class="blindmsg" ${blind && !review ? '' : 'hidden'}>Trace hidden while you play. Record, then stop, to see it.</div><div class="blindmsg" id="tr-gate" hidden></div></div>
      ${review ? `<div class="row" style="margin-top:10px"><button class="primary" id="rv-play">Play</button><input type="range" id="rv-pos" min="0" max="1000" value="0" class="grow"><span id="rv-time" class="muted small"></span><button id="rv-close">Back to live</button></div>` : ''}</div>`;
    const kk = $('#tr-key', el); if (kk) kk.onchange = () => { state.ui.traceKey.tonic = kk.value; save(); head(); };
    const md = $('#tr-mode', el); if (md) md.onclick = e => { const b = e.target.closest('button'); if (!b) return; state.ui.traceKey.mode = b.dataset.v; const keys = b.dataset.v === 'minor' ? MIN_KEYS : MAJ_KEYS; if (!keys.includes(state.ui.traceKey.tonic)) state.ui.traceKey.tonic = keys[0]; save(); head(); };
    const t1 = $('#tr-tun1', el); if (t1) t1.onclick = () => { const ks = Object.keys(TUNINGS); state.settings.traceTuning = ks[(ks.indexOf(tun()) + 1) % ks.length]; save(); head(); };
    const tn = $('#tr-tun', el); if (tn) tn.onclick = e => { const b = e.target.closest('button'); if (!b) return; state.settings.traceTuning = b.dataset.v; save(); head(); };
    $('#tr-blind', el).onclick = () => { blind = !blind; head(); };
    const fl = $('#tr-full', el); if (fl) fl.onclick = () => { if (!o.keyPick) { const L2 = o.lanes(); state.ui.traceKey = { tonic: L2.tonic, mode: L2.mode }; } go('trace'); };
    const rb = $('#tr-rec', el); if (rb) rb.onclick = async () => {
      if (!A.Mic.running) { toast('Start listening first'); return; }
      if (!(rec && rec.owner === el)) { if (!A.Mic.startRecording()) { toast('Recording is not supported in this browser'); return; } rec = { start: A.getCtx().currentTime, data: [], owner: el }; head(); autoResume(); }
      else { const r = rec; rec = null; const blob = await A.Mic.stopRecording(); review = { data: r.data, url: blob ? URL.createObjectURL(blob) : null, dur: r.data.length ? r.data[r.data.length - 1].t : 0, cursor: 0, off: r.start }; head(); }
    };
    if (audio) { audio.pause(); audio = null; }
    if (review) {
      audio = new Audio(review.url || '');
      const pos = $('#rv-pos', el), pb = $('#rv-play', el);
      pb.onclick = () => { if (audio.paused) { audio.play().catch(() => toast('Playback failed')); pb.textContent = 'Pause'; } else { audio.pause(); pb.textContent = 'Play'; } };
      audio.onended = () => { pb.textContent = 'Play'; };
      pos.oninput = () => { review.cursor = pos.value / 1000 * review.dur; audio.currentTime = review.cursor; };
      $('#rv-close', el).onclick = () => { audio.pause(); if (review.url) URL.revokeObjectURL(review.url); review = null; head(); };
    }
    if (!A.Mic.running) { const g = $('#tr-gate', el); g.hidden = false; micGate(g, () => { g.hidden = true; }); }
  };
  head();
  let col = colors(), center = null, vcenter = null, raf = 0;
  const mq = matchMedia('(prefers-color-scheme: dark)'), recol = () => { col = colors(); };
  mq.addEventListener('change', recol);
  const draw = () => {
    raf = requestAnimationFrame(draw);
    const cv = $('canvas', el); if (!cv) return;
    const g = cv.getContext('2d');
    const W = cv.clientWidth, H = cv.clientHeight, dpr = devicePixelRatio || 1;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const win = o.vibrato ? 4 : paGuide && !review ? (W < 600 ? 3.5 : 6) : (W < 600 ? 5 : 8);
    const now = A.getCtx().currentTime;
    let data, tEnd, toff = 0;
    if (review) {
      if (audio && !audio.paused) { review.cursor = audio.currentTime; const p = $('#rv-pos', el); if (p) p.value = review.dur ? review.cursor / review.dur * 1000 : 0; }
      data = review.data; tEnd = Math.max(win * 0.6, review.cursor + win * 0.4); toff = review.off;
      const tl = $('#rv-time', el); if (tl) tl.textContent = fmt(review.cursor) + ' / ' + fmt(review.dur);
    } else if (rec && rec.owner === el) { data = rec.data; tEnd = now - rec.start; toff = rec.start; }
    else { data = live; tEnd = live.length ? Math.max(live[live.length - 1].t, now - 0.05) : now; }
    // during a scales play-along, look ahead: "now" sits two-thirds across and the coming notes show to its right
    const lag = A.Mic.lag();
    const G = !o.vibrato && !review && !(rec && rec.owner === el) && paGuide && (paGuide.done || now < paGuide.end + lag + 2) ? paGuide : null;
    const look = G && G.done;   // after a run: show the whole run, still
    let tView = tEnd, win2 = win;
    if (look) { data = G.data || []; tView = G.end + lag + 0.4; win2 = tView - (G.notes[0].t0 + lag - 0.4); tEnd = tView; }
    else if (G) tView = now + win * 0.34;
    const tStart = tView - win2;
    const x = t => (t - tStart) / win2 * (W - 64);
    // listen first: during a run your pitch line and readout stay hidden
    const hide = (blind && !review) || (traceHush && !look);
    const hud = $('.hud', el);
    // faint one-second lines (every 5th a little stronger), unless metronome beats are drawn instead
    for (let sec = Math.ceil(tStart); sec <= tView; sec++) {
      const xx = x(sec); g.strokeStyle = col.mute; g.globalAlpha = 0.32; g.lineWidth = 1; g.setLineDash([2, 4]);
      g.beginPath(); g.moveTo(xx, 0); g.lineTo(xx, H); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    }
    g.font = '13px system-ui,sans-serif'; g.textBaseline = 'middle';
    if (o.vibrato) {
      // zoomed view: one note, ±60 cents, with the metronome's beats as vertical lines
      const recent = data.filter(d => d.midi != null && d.t > tEnd - 1 && d.t <= tEnd);
      if (recent.length) vcenter = Math.round(recent.map(d => d.midi).sort((a, b) => a - b)[recent.length >> 1]);
      const c0 = vcenter == null ? 69 : vcenter, span = 1.3;
      const y = m => H / 2 - (m - c0) / span * H;
      for (const cents of [-60, -40, -20, 0, 20, 40, 60]) {
        const yy = y(c0 + cents / 100); g.strokeStyle = cents === 0 ? col.good : col.line; g.lineWidth = cents === 0 ? 2 : 1; g.setLineDash(cents === 0 ? [] : [3, 5]);
        g.beginPath(); g.moveTo(0, yy); g.lineTo(W - 56, yy); g.stroke(); g.setLineDash([]);
        g.fillStyle = cents === 0 ? col.good : col.mute; g.fillText(cents === 0 ? PC_NAMES[((c0 % 12) + 12) % 12] : (cents > 0 ? '+' : '') + cents, W - 48, yy);
      }
      for (const b of A.Metro.beatLog) {
        const bt = b.t - toff; if (bt < tStart || bt > tEnd + 0.01) continue;
        g.strokeStyle = b.beat === 0 ? col.acc : col.mute; g.globalAlpha = b.beat === 0 ? 0.8 : 0.45; g.lineWidth = b.beat === 0 ? 2 : 1;
        g.beginPath(); g.moveTo(x(bt), 0); g.lineTo(x(bt), H); g.stroke(); g.globalAlpha = 1;
      }
      if (!hide) {
        g.lineWidth = 3; g.lineCap = 'round'; g.strokeStyle = col.acc; let pp = null;
        for (const d of data) {
          if (d.t < tStart - 0.1 || d.t > tEnd || d.midi == null || Math.abs(d.midi - c0) > 0.8) { pp = null; continue; }
          const p = [x(d.t), y(d.midi), d.t];
          if (pp && d.t - pp[2] < 0.06) { g.beginPath(); g.moveTo(pp[0], pp[1]); g.lineTo(p[0], p[1]); g.stroke(); }
          pp = p;
        }
        if (review) { g.strokeStyle = col.ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x(review.cursor), 0); g.lineTo(x(review.cursor), H); g.stroke(); }
      }
      // rate, width and highest point over the last 1.2 s
      const tRef = review ? review.cursor : tEnd;
      const seg = data.filter(d => d.midi != null && d.t > tRef - 1.2 && d.t <= tRef && Math.abs(d.midi - c0) < 0.8).map(d => ({ t: d.t, c: (d.midi - c0) * 100 }));
      if (hud) {
        const wid = seg.length > 25 ? (() => { const cs = seg.map(s => s.c).sort((a, b) => a - b); return cs[Math.floor(cs.length * .95)] - cs[Math.floor(cs.length * .05)]; })() : 0;
        if (seg.length > 25 && !hide && wid >= 6) {
          const cs = seg.map(s => s.c).sort((a, b) => a - b), lo = cs[Math.floor(cs.length * .05)], hi = cs[Math.floor(cs.length * .95)];
          const mean = cs.reduce((a, b) => a + b, 0) / cs.length;
          // count crossings only within unbroken stretches, so gaps (e.g. skipped metronome ticks) don't hide cycles
          let cross = 0, dur = 0;
          for (let i = 1; i < seg.length; i++) { const dt = seg[i].t - seg[i - 1].t; if (dt > 0.05) continue; dur += dt; if ((seg[i - 1].c - mean) * (seg[i].c - mean) < 0) cross++; }
          const rate = dur > 0.3 ? cross / 2 / dur : 0;
          hud.innerHTML = `<b>${rate ? rate.toFixed(1) : '–'}<small style="font-size:14px"> /s</small></b><span>${(hi - lo).toFixed(0)}¢ wide</span><br><span style="color:${hi > 8 ? col.warn : col.good};font-size:14px">top ${hi >= 0 ? '+' : '−'}${Math.abs(hi).toFixed(0)}¢</span>`;
        } else hud.innerHTML = '';
      }
      return;
    }
    const L = o.lanes(), info = laneInfo(L.tonic, L.mode), J = tuneTable();
    let span = H < 260 ? 7 : H < 360 ? 9 : 13;
    if (G) {   // follow the music: centre on the notes due around now
      const near = G.notes.filter(n => n.t1 + lag > now - 0.6 && n.t0 + lag < now + 1.2);
      const want = near.length ? near.reduce((a, n) => a + n.tgt, 0) / near.length : (center == null ? 67 : center);
      center = center == null ? want : center + (want - center) * 0.08;
    } else {
      // zoom out a little (up to a third more range) when that lets the whole passage on screen fit
      const vis = data.filter(d => d.midi != null && d.t >= tStart && d.t <= tEnd).map(d => d.midi).sort((a, b) => a - b);
      const need = vis.length > 10 ? vis[Math.floor(vis.length * 0.98)] - vis[Math.floor(vis.length * 0.02)] + 1.4 : 0;
      const wantSpan = clamp(need, span, span * 1.35);
      spanNow = spanNow == null ? wantSpan : spanNow + (wantSpan - spanNow) * 0.05;
      span = spanNow;
      const want = viewCentre(data, tStart, tEnd, span);
      if (want != null) center = center == null ? want : center + (want - center) * 0.12;
      else if (center == null) center = 67;
    }
    let lo = center - span / 2, hi = center + span / 2;
    if (look) { const ts = G.notes.map(n => n.tgt); lo = Math.min(...ts) - 1; hi = Math.max(...ts) + 1; span = hi - lo; }
    const y = m => H - (m - lo) / (hi - lo) * H;
    for (let m = Math.floor(lo); m <= Math.ceil(hi); m++) {
      if (look) break;   // too many to draw across a whole run: the note bars show the pitches instead
      const deg = ((m - info.tpc) % 12 + 12) % 12, inS = info.set.has(deg), tgt = targetOf(m, info, J), ty = y(tgt);
      if (inS) { g.fillStyle = col.good; g.globalAlpha = 0.08; g.fillRect(0, y(tgt + 0.1), W, y(tgt - 0.1) - y(tgt + 0.1)); g.globalAlpha = 1; g.strokeStyle = deg === 0 ? col.acc : col.line; g.lineWidth = deg === 0 ? 2 : 1; }
      else { g.strokeStyle = col.line; g.lineWidth = 1; g.setLineDash([3, 5]); }
      g.beginPath(); g.moveTo(0, ty); g.lineTo(W - 56, ty); g.stroke(); g.setLineDash([]);
      if (inS || L.mode === 'chromatic') { g.fillStyle = deg === 0 ? col.acc : col.mute; g.fillText(info.name(((m % 12) + 12) % 12) + (Math.floor(m / 12) - 1), W - 50, ty); }
    }
    if (stepTarget && !G && !look) {   // a Check run or exercise: the note to hold, with its ±12¢ band
      const a2 = y(stepTarget.tgt + stepTarget.gate / 100), b2 = y(stepTarget.tgt - stepTarget.gate / 100);
      g.fillStyle = col.acc; g.globalAlpha = 0.18; g.fillRect(0, a2, W - 56, Math.max(3, b2 - a2)); g.globalAlpha = 0.9;
      g.strokeStyle = col.acc; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, y(stepTarget.tgt)); g.lineTo(W - 56, y(stepTarget.tgt)); g.stroke(); g.globalAlpha = 1;
    }
    if (G) {
      // target notes as bars at their pitch and time; coloured by how close you were once they've been marked
      const bh = Math.max(10, Math.min(18, Math.abs(y(0.2) - y(0))));
      for (const n of G.notes) {
        const a = x(n.t0 + lag), b = x(n.t1 + lag) - 2;
        if (b < 0 || a > W - 56) continue;
        const yy = y(n.tgt), isCur = !look && now >= n.t0 + lag && now < n.t1 + lag, shown = n.marked && (look || !G.hush);
        g.fillStyle = shown ? devShade(n.dev, col) : col.acc;
        g.globalAlpha = shown ? 0.55 : isCur ? 0.8 : 0.45;
        const r = Math.min(bh / 2, Math.max(1, (b - a) / 2));
        g.beginPath(); g.roundRect ? g.roundRect(a, yy - bh / 2, Math.max(2, b - a), bh, r) : g.rect(a, yy - bh / 2, Math.max(2, b - a), bh); g.fill();
        if (isCur) { g.globalAlpha = 0.9; g.strokeStyle = col.acc; g.lineWidth = 1.5; g.stroke(); }
        g.globalAlpha = 1;
      }
      if (look) { g.fillStyle = col.mute; g.fillText('Your last run · tap for live', 8, 14); }
      else {
        // the count-in, then a line marking now
        const nx = x(now); g.strokeStyle = col.ink; g.globalAlpha = 0.5; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(nx, 0); g.lineTo(nx, H); g.stroke(); g.globalAlpha = 1;
        if (now < G.notes[0].t0 + lag) { g.fillStyle = col.acc; g.font = '600 15px system-ui,sans-serif'; g.fillText('Get ready…', Math.min(nx + 10, W - 150), 16); g.font = '13px system-ui,sans-serif'; }
        if (G.hush) { g.fillStyle = col.mute; g.fillText('Listening… your pitch shows when the run ends', 8, H - 12); }
      }
    }
    if (!hide) {
      g.lineWidth = 3.5; g.lineCap = 'round'; let pp = null;
      for (const d of data) {
        if (d.t < tStart - 0.1 || d.t > tEnd || d.midi == null) { pp = null; continue; }
        let n = nearest(d.midi, info, J);
        if (look) { const due = G.notes.find(q => d.t >= q.t0 + lag && d.t < q.t1 + lag); if (due) { const dv = (d.midi - due.tgt) * 100; n = { dev: Math.abs(dv) > 50 ? 99 : dv }; } }
        const p = [x(d.t), y(d.midi), d.t];
        if (pp && d.t - pp[2] < 0.06) { g.strokeStyle = n ? devShade(n.dev, col) : col.mute; g.beginPath(); g.moveTo(pp[0], pp[1]); g.lineTo(p[0], p[1]); g.stroke(); }
        pp = p;
      }
      if (review) { g.strokeStyle = col.ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x(review.cursor), 0); g.lineTo(x(review.cursor), H); g.stroke(); }
    }
    if (hud) {
      let cur = null;
      if (review) { for (const d of data) { if (d.t > review.cursor) break; cur = d.midi != null ? d : (review.cursor - d.t < 0.15 ? cur : null); } }
      else { const l = data[data.length - 1]; cur = l && l.midi != null ? l : null; }
      if (cur && !hide) { const n = nearest(cur.midi, info, J); hud.innerHTML = n ? `<b>${esc(info.name(((n.m % 12) + 12) % 12))}</b><span style="color:${devShade(n.dev, col)}">${n.dev >= 0 ? '+' : '−'}${Math.abs(n.dev).toFixed(0)}¢</span>` : ''; }
      else hud.innerHTML = '';
    }
  };
  draw();
  cleanup.push(() => { cancelAnimationFrame(raf); mq.removeEventListener('change', recol); if (audio) audio.pause(); if (rec && rec.owner === el) { rec = null; A.Mic.stopRecording(); } });
}

/* ================= scales ================= */
function typeLabel(type) { const l = S.TYPES[type].label; return l.charAt(0).toLowerCase() + l.slice(1); }
// the day's scale state for the step you're on (scale variations keep their own place and ticks)
function scDay() { const st = state.day && curStep(); if (st && st.kind === 'scalevar') return (state.day.svSc = state.day.svSc || { i: 0, done: {} }); return state.day.scales; }
// Day B's review item: whichever Day A item has the most trouble spots (from its recent runs), else the next in turn
function coreReview(key) {
  if (state.day.coreReview) return state.day.coreReview;
  const cands = CORE_AB.A.map(t => { const x = state.scaleList.find(y => y.type === t) || { type: t, oct: 2 }; const it = itemOf(x, key); let n = 0; try { const D = getScale(it.tonic, it.type, it.oct, it.start); n = troubleSpots(D).length; } catch (e) {} return { t, n }; });
  const top = Math.max(...cands.map(c => c.n));
  const pick = top > 0 ? cands.find(c => c.n === top).t : CORE_AB.A[(state.coreReviewTurn = ((state.coreReviewTurn || 0) + 1) % 4)];
  return (state.day.coreReview = pick);
}
function itemOf(x, key) {
  const kow = state.settings.keyOfWeek;
  if (x.type === 'arpDom7') {   // exam style: the dominant 7th of the key, starting on its 5th
    const d = S.spellDegrees(key, S.TYPES.major.asc)[4];
    const tonic = S.LETTERS[d.li] + (d.acc > 0 ? '#'.repeat(d.acc) : 'b'.repeat(-d.acc));
    return { ...x, tonic, lanes: { tonic: key, mode: 'major' }, label: 'Dominant 7th in ' + S.prettyName(key) + ' (from ' + S.prettyName(tonic) + ')' };
  }
  const tonic = S.bestSpelling(kow, S.TYPES[x.type].minor);
  if (x.type === 'arpDim7') return { ...x, tonic, lanes: { tonic, mode: 'chromatic' }, label: 'Diminished 7th on ' + S.prettyName(tonic) };
  return { ...x, tonic, label: S.prettyName(tonic) + ' ' + typeLabel(x.type) };
}
function scaleItems() {
  const kow = state.settings.keyOfWeek;
  const key = S.bestSpelling(kow, false);
  const st = route === 'practice' && state.day && curStep(), only = st && st.kind === 'scales' && st.scaleTypes;
  const ref = t => state.scaleList.find(y => y.type === t) || { type: t, oct: 2 };
  // scale variations: the major and a minor (melodic on days 1 and 3, harmonic on 2 and 4) in today's pattern
  if (st && st.kind === 'scalevar') {
    const pat = state.day.svPat || SV_ORDER[0], minor = pat === '3rds' || pat === '3note' ? 'melodic' : 'harmonic', V = S.VARIATIONS[pat];
    const out = ['major', minor].map(t => { const it = itemOf(ref(t), key); return { ...it, pat, short: (t === 'major' ? 'Major ' : t === 'melodic' ? 'Mel. min ' : 'Harm. min ') + V.label.replace('Broken ', '').replace('3-note groups', 'groups of 3'), label: it.label + ', ' + V.label.toLowerCase() }; });
    const dr = state.day.svDrill;
    if (dr) { const it = itemOf({ ...ref(dr.type), oct: dr.oct, start: dr.start }, key); out.unshift({ ...it, drill: dr, short: 'Drill: ' + (SHORT[dr.type] || typeLabel(dr.type)).toLowerCase(), label: 'From ' + it.label }); }
    return out;
  }
  // core scales split over two days: A and B, with one review item from A on B days
  if (st && st.kind === 'scales' && st.split) {
    const ab = state.day.coreAB || 'A', types = CORE_AB[ab].slice();
    const out = types.map(t => itemOf(ref(t), key));
    if (ab === 'B') { const r = itemOf(ref(coreReview(key)), key); out.push({ ...r, short: 'Review: ' + (SHORT[r.type] || typeLabel(r.type)), label: 'Review: ' + r.label }); }
    return out;
  }
  return state.scaleList.filter(x => only ? only.includes(x.type) : x.on).map(x => itemOf(x, key));
}
// Bowing of the day, per scale: separate bows half the time, one bow per octave a quarter, something else a quarter.
// Each kind of item draws from its own shuffled bag of eight (4 separate, 2 per octave, 2 others), so the mix holds
// over a week or two without long runs of one bowing. In scale variations a bow per octave would be 14–21 notes, so
// there the quarter is each pair (or group of 3) in one bow, and the other quarter two groups to a bow.
const BOW_LABEL = { sep: 'separate bows', oct: 'one bow per octave', slur2: '2 notes to a bow', slur4: '4 notes to a bow', whole: 'up in one bow, down in one', grp: 'each group in one bow', two: 'two groups to a bow' };
function bowFor(it) {
  const key = it.type + (it.pat ? ':' + it.pat : ''), day = state.day.bow = state.day.bow || {};
  if (day[key]) return day[key];
  const B = state.bowBag = state.bowBag || {}, O = state.bowOther = state.bowOther || {};
  if (!B[key] || !B[key].length) {
    // newer players stay with separate bows and pairs
    const lv = state.settings.level, bag = lv === 'start' || lv === 'early' ? ['sep', 'sep', 'sep', 'sep', 'sep', 'sep', 'slur2', 'slur2'] : ['sep', 'sep', 'sep', 'sep', 'oct', 'oct', 'other', 'other'];
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    B[key] = bag;
  }
  let b = B[key].shift();
  const chord = !it.pat && S.TYPES[it.type].chord;
  if (b === 'oct' && it.pat) b = 'grp';
  if (b === 'other') { const opts = it.pat ? ['two'] : chord ? ['slur2', 'whole'] : ['slur2', 'slur4']; O[key] = ((O[key] || 0) + 1) % opts.length; b = opts[O[key]]; }
  day[key] = b; save();
  return b;
}
// the slurs for a bowing: [first, last] note of each bow (single notes need none)
function slursOf(D, bow) {
  const N = D.notes.length, out = [];
  const every = k => { for (let i = 0; i < N; i += k) if (Math.min(N - 1, i + k - 1) > i) out.push([i, Math.min(N - 1, i + k - 1)]); };
  const chord = S.TYPES[D.type].chord;
  if (bow === 'slur2') every(2);
  else if (bow === 'slur4') every(4);
  else if (bow === 'oct') every(chord ? chord.length : S.TYPES[D.type].chromatic ? 12 : 7);
  else if (bow === 'whole') { const top = (N - 1) / 2; out.push([0, top], [top + 1, N - 1]); }
  else if (bow === 'grp' && D.groups) D.groups.forEach(g => out.push(g));
  else if (bow === 'two' && D.groups) for (let i = 0; i < D.groups.length; i += 2) out.push([D.groups[i][0], (D.groups[i + 1] || D.groups[i])[1]]);
  return out;
}
// what a scale item is ticked off under today
const ik = x => x.drill ? 'drill' : x.type;
function currentScaleItem() { const it = scaleItems(); return it[clamp(scDay().i, 0, it.length - 1)] || null; }
// pat: a scale variation (broken thirds, …) made from the scale's notes; it has its own stats, fingering and runs
function getScale(tonic, type, oct, start, pat) {
  let starts = S.startOctaves(tonic, type, oct);
  while (!starts.length && oct > 1) { oct--; starts = S.startOctaves(tonic, type, oct); }
  if (!starts.includes(start)) start = starts[0];
  let notes = S.scaleNotes(tonic, type, oct, start), groups = null;
  if (pat) ({ notes, groups } = S.variation(notes, pat));
  const skey = [tonic, type, oct, start].join('|') + (pat ? '|' + pat : '');
  const ovs = state.fing.ov[skey] || {};
  const options = S.fingeringOptions(notes, ovs);
  const chosen = options.find(o => o.id === (state.fing.prefs[skey] || 'default')) || options[0];
  return { tonic, type, oct, start, starts, notes, skey, ovs, options, chosen, pat, groups };
}
function drawScore(box, D, onEdit) {
  const { abc, spans } = S.toAbc(D.notes, D.chosen.result.states, D.tonic, D.type, { group: D.pat === '3note' ? 3 : 0, slurs: D.bow ? slursOf(D, D.bow) : null });
  const w = box.clientWidth || 700;
  try {
    ABCJS.renderAbc(box, abc, {
      add_classes: true, responsive: 'resize', staffwidth: Math.max(300, w - 30), scale: w > 800 ? 1.15 : 1.05,
      wrap: { minSpacing: 1.6, maxSpacing: 2.6, preferredMeasuresPerLine: w > 760 ? 3 : w < 520 ? 1 : 2 },
      foregroundColor: 'currentColor', selectionColor: '#3d9df3', paddingtop: 6, paddingbottom: 6,
      clickListener: abcElem => { const sc = abcElem && abcElem.startChar; if (sc == null) return; const i = spans.findIndex(s => sc >= s.start && sc < s.end); if (i >= 0 && !D.drill) editFinger(D, i, onEdit); }
    });
  } catch (e) { box.textContent = 'The score could not be drawn.'; }
}
function scaleOptions(D, extra) {
  const nOv = Object.keys(D.ovs).length;
  return `<div class="adv" style="margin-top:10px"><div class="row">
    <div><div class="lbl">Octaves</div><div class="seg-ctl" data-k="oct">${[1, 2, 3].map(o => `<button data-v="${o}" class="${o === D.oct ? 'on' : ''}" ${S.startOctaves(D.tonic, D.type, o).length ? '' : 'disabled'}>${o}</button>`).join('')}</div></div>
    ${D.starts.length > 1 ? `<div><div class="lbl">Starting note</div><div class="seg-ctl" data-k="start">${D.starts.map(o => `<button data-v="${o}" class="${o === D.start ? 'on' : ''}">${S.prettyName(D.tonic)}${o}</button>`).join('')}</div></div>` : ''}
    <div><div class="lbl">Fingering</div><select id="sc-opt">${D.options.map(o => `<option value="${o.id}" ${o.id === D.chosen.id ? 'selected' : ''}>${o.label}</option>`).join('')}</select></div></div>
    ${nOv ? `<button class="ghost" id="sc-clear" style="justify-self:start">Clear ${nOv} custom finger${nOv > 1 ? 's' : ''}</button>` : ''}
    <div class="muted small">Tap a note to change its finger or string. Numbers above the notes are fingers; Roman numerals below are positions.</div>${extra || ''}</div>`;
}
function bindScaleOptions(root, D, onChange) {
  $$('.seg-ctl[data-k]', root).forEach(g => g.onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; onChange(g.dataset.k, +b.dataset.v); });
  const so = $('#sc-opt', root); if (so) so.onchange = () => { state.fing.prefs[D.skey] = so.value; save(); onChange(); };
  const cl = $('#sc-clear', root); if (cl) cl.onclick = () => { delete state.fing.ov[D.skey]; save(); onChange(); };
}
/* Scoring a scale run.
   Notes are matched to the written ones by pitch, in order (a dynamic-programming alignment of every pitch reading
   to the sequence of notes, allowing a note to be missed), so being late doesn't make later notes "wrong".
   The heart of it is unchanged: pitch (70%) and tone (30%), each grade needing the pitch on its own to reach it, and
   tone 75%+ for a Distinction. Evenness and speed only come in when they're really off:
   - Evenness: each note's length (start to next start) against the median length. Note starts are only known to
     within a frame or two and to where a bow change or shift is heard, so each one gets an allowance of 8% of a
     note or 45 ms, whichever is more, before it counts. Beyond that the excess (in note lengths) is squared and
     summed, like the steadiness of a long bow: a little unevenness costs almost nothing, a real hesitation or a
     lopsided rhythm costs a lot (one 0.6 s stall in a quaver scale at ♩80 gives about 70%). Notes that were barely
     heard don't count. It takes points off below 85% and stops Distinction below 75% and Merit below 40%.
   - Speed: your typical note length as a tempo against the target. From 80% of the target up there's no effect;
     below that points come off, and Distinction needs 80% of the target and Merit 65%. Faster is never penalised. */
// A single reading that disagrees with the readings around it (by more than 60¢, within 45 ms either side) is a
// detector slip (an octave or a twelfth at a bow change, a string crossing's noise), not the player: drop it.
function despike(frames) {
  return frames.map((d, i) => {
    if (d.midi == null) return d;
    const near = [];
    for (let j = i - 1; j >= 0 && d.t - frames[j].t <= 0.045; j--) if (frames[j].midi != null) near.push(frames[j].midi);
    for (let j = i + 1; j < frames.length && frames[j].t - d.t <= 0.045; j++) if (frames[j].midi != null) near.push(frames[j].midi);
    near.push(d.midi);
    if (near.length < 3) return { ...d, midi: null };
    const s = near.sort((a, b) => a - b), m = s[s.length >> 1];
    return Math.abs(d.midi - m) > 0.6 ? { ...d, midi: null } : d;
  });
}
// is this note played on an open string (by the fingering shown)?
const isOpen = (D, i) => { const x = D.chosen.result.states[i]; return !!x && x.f === 0; };
// the bar for calling something a roll: half as much again as nearly all recent open strings drifted by (up to 35¢)
function rollMin() { const a = (state.openDrift || []).slice().sort((x, y) => x - y); return a.length < 8 ? 18 : clamp(Math.round(a[Math.floor(a.length * 0.9)] * 1.5), 15, 35); }
function scoreScaleRun(frames, T, o) {
  frames = despike(frames);
  const N = T.length, F = frames.length;
  const notes = T.map(() => ({ onset: null, end: null, dev: null, clar: null, db: null, gap: null, voiced: 0 }));
  const res = { notes, heard: 0, pitch: null, timing: null, tone: null, score: 0, grade: 'Fail', held: null, bpm: null, hold: null, openDrift: [] };
  if (F < 10) return res;
  const S = N + 2, back = new Uint8Array(F * S);
  let prev = new Float64Array(S).fill(1e9); prev[0] = 0;
  const cost = (m, s) => { if (m == null) return 0.02; if (s === 0 || s === N + 1) return 0.9; const d = m - T[s - 1]; return Math.min(1.5, Math.abs(d), Math.abs(d - 12) + 0.3, Math.abs(d - 19.02) + 0.4); };
  for (let f = 0; f < F; f++) {
    const cur = new Float64Array(S), mm = frames[f].midi;
    for (let s = 0; s < S; s++) {
      let best = prev[s], b = 0;
      if (s >= 1 && prev[s - 1] + 0.05 < best) { best = prev[s - 1] + 0.05; b = 1; }
      if (s >= 2 && s <= N && prev[s - 2] + 3 < best) { best = prev[s - 2] + 3; b = 2; }
      cur[s] = best + cost(mm, s); back[f * S + s] = b;
    }
    prev = cur;
  }
  let s = prev[N + 1] <= prev[N] ? N + 1 : N, minS = 0;
  for (let k = 0; k < S; k++) if (prev[k] < prev[minS]) minS = k;
  if (prev[s] > prev[minS] + 5) s = minS;
  const st = new Int32Array(F);
  for (let f = F - 1; f >= 0; f--) { st[f] = s; s -= back[f * S + s]; }
  const byNote = T.map(() => []);
  for (let f = 0; f < F; f++) if (st[f] >= 1 && st[f] <= N) byNote[st[f] - 1].push(frames[f]);
  const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
  // each note's own readings: those near its main pitch (stray readings assigned to it at the edges are left out)
  const core = byNote.map(fr => { const v = fr.filter(d => d.midi != null); if (!v.length) return v; const m = med(v.map(d => d.midi)); return v.filter(d => Math.abs(d.midi - m) <= 0.7); });
  core.forEach((v, k) => { notes[k].voiced = v.length; if (v.length) { notes[k].onset = v[0].t; notes[k].end = v[v.length - 1].t; } });
  notes.forEach((n, k) => {
    if (n.onset == null) return;
    const nextOn = notes.slice(k + 1).find(x => x.onset != null), dur = (nextOn ? nextOn.onset : n.end) - n.onset;
    const v = core[k];
    let w = v.filter(d => d.t >= n.onset + Math.min(0.06, 0.2 * dur) && d.t <= n.onset + Math.max(0.12, 0.6 * dur));
    if (w.length < 2) w = v;
    let oct = 0;
    if (w.length >= 2) { let dv = (med(w.map(d => d.midi)) - T[k]) * 100; if (Math.abs(dv - 1200) < 60) oct = 1200; else if (Math.abs(dv - 1902) < 60) oct = 1902; dv -= oct; n.dev = dv; res.heard++; }
    // Rolling: the pitch sliding one way after the note has landed. The finger going down (the first 80–100 ms,
    // however long the note) and the next finger getting ready (the last 60 ms) are left out, as are quiet readings and
    // notes too short to tell from the mic's own blur. A roll is a move of 15¢ or more from the first few
    // readings (the landing) to the last third, in one direction (vibrato keeps turning back and doesn't count). A rolled note is
    // marked by the worse end: where it landed if it rolled into tune, where it ended if it drifted away.
    if (n.dev != null && dur > 0) {
      const lo = n.onset + Math.max(0.08, Math.min(0.1, 0.15 * dur)), hi = n.onset + dur - 0.06, loud = med(v.map(d => d.rms || 0)) * 0.3;
      const m = v.filter(d => d.t >= lo && d.t <= hi && (d.rms || 0) >= loud).map(d => (d.midi - T[k]) * 100 - oct);
      if (hi - lo >= 0.15 && m.length >= 8) {
        const sm = m.map((x, i) => med(m.slice(Math.max(0, i - 1), i + 2)));
        // where it landed: the first few readings after the finger is down (about 70 ms); where it ended: the last third
        const third = Math.max(2, Math.floor(sm.length / 3)), early = med(sm.slice(0, Math.max(3, Math.min(third, 4)))), mid = med(sm.slice(third, sm.length - third)), late = med(sm.slice(-third)), drift = late - early;
        // one way: the middle sits between the ends (or level with one, within 3¢)
        const oneWay = (mid - early) * Math.sign(drift) > -3 && (late - mid) * Math.sign(drift) > -3;
        // not vibrato: count turns of 6¢ or more; a roll turns at most once, vibrato keeps turning
        let dir = 0, hiV = sm[0], loV = sm[0], turns = 0;
        for (const x of sm) {
          if (dir === 0) { hiV = Math.max(hiV, x); loV = Math.min(loV, x); if (hiV - x >= 6) { dir = -1; loV = x; } else if (x - loV >= 6) { dir = 1; hiV = x; } }
          else if (dir > 0) { if (x > hiV) hiV = x; else if (hiV - x >= 6) { turns++; dir = -1; loV = x; } }
          else { if (x < loV) loV = x; else if (x - loV >= 6) { turns++; dir = 1; hiV = x; } }
        }
        // An open string has no finger to roll, so its drift is the bow's and the mic's doing: it's never marked, and it
        // sets the bar for the fingered notes. A roll has to be well beyond that (15¢ at the least) and matter: one end
        // of it outside the in-tune band.
        if (o.open && o.open[k]) res.openDrift.push(Math.round(Math.abs(drift)));
        else if (Math.abs(drift) >= (o.rollMin || 18) && Math.max(Math.abs(early), Math.abs(late)) > 12 && oneWay && turns <= 1) { n.roll = Math.round(drift); n.dev = Math.abs(early) >= Math.abs(late) ? early : late; }
      }
    }
    const snd = byNote[k].filter(d => d.rms > (A.Mic.thresh || 0.006));
    if (snd.length) { n.clar = med(snd.map(d => d.clarity || 0)); n.db = 20 * Math.log10(med(snd.map(d => d.rms)) + 1e-9); }
  });
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  // pitch and tone, as before
  const pts = notes.map(n => n.dev != null ? (Math.abs(n.dev) > 50 ? 0 : clamp(1 - (Math.abs(n.dev) - 5) / 25, 0, 1)) : (n.onset == null ? 0 : null)).filter(x => x != null);
  res.pitch = Math.round(mean(pts) * 100);
  const wd = notes.filter(n => n.dev != null && n.db != null);
  if (wd.length) { const mdb = med(wd.map(n => n.db)); res.tone = Math.round(mean(wd.map(n => 0.5 * clamp((n.clar - 0.8) / 0.1, 0, 1) + 0.5 * clamp(1 - (Math.abs(n.db - mdb) - 3) / 6, 0, 1))) * 100); }
  // evenness: note lengths against the median, with an allowance for how precisely note starts can be heard
  const lens = [];
  for (let k = 1; k < N; k++) { const a = notes[k - 1], b = notes[k]; if (a.onset != null && b.onset != null && a.voiced >= 3 && b.voiced >= 3) lens.push({ k, g: b.onset - a.onset }); }
  if (lens.length >= 4) {
    // the reference note length: the median of neighbouring pairs averaged, so a long-short rhythm is measured
    // against its true pulse rather than against its long or short notes
    const pairs = []; for (let i = 1; i < lens.length; i++) pairs.push((lens[i - 1].g + lens[i].g) / 2);
    const m0 = med(pairs.length ? pairs : lens.map(x => x.g)), allow = Math.max(0.08 * m0, 0.045);
    lens.forEach(x => { x.ratio = x.g / m0; notes[x.k].gap = Math.round(x.ratio * 100) / 100; });
    // summed (not averaged), so one stall costs the same in a short arpeggio as in a long scale
    const ssd = lens.reduce((a, x) => { const e = Math.max(0, Math.abs(x.g - m0) - allow) / m0; return a + e * e; }, 0);
    res.timing = Math.round(Math.exp(-ssd / 6) * 100);
    res.bpm = Math.round(60 / (m0 * o.npb));
    const worst = lens.reduce((a, x) => x.ratio > a.ratio ? x : a, lens[0]);
    if (worst.ratio >= 1.6) res.hold = { k: worst.k, ratio: worst.ratio };
  }
  // the score: pitch and tone as before, minus points only for real unevenness or a really slow speed
  const base = res.tone == null ? res.pitch : 0.7 * res.pitch + 0.3 * res.tone;
  const sp = res.bpm != null ? res.bpm / o.target : 1;
  const minus = (res.timing != null ? Math.max(0, 85 - res.timing) * 0.4 : 0) + Math.max(0, 0.8 - sp) * 60;
  res.score = Math.max(0, Math.round(base - minus));
  const G = ['Fail', 'Pass', 'Merit', 'Distinction'], band = v => v >= 85 ? 3 : v >= 70 ? 2 : v >= 55 ? 1 : 0;
  let g = band(res.score), held = null;
  const cap = (lvl, ok, why) => { if (g >= lvl && !ok) { g = lvl - 1; held = why; } };
  cap(3, band(res.pitch) >= 3, 'pitch'); cap(3, res.tone == null || res.tone >= 75, 'tone'); cap(3, res.timing == null || res.timing >= 75, 'evenness'); cap(3, sp >= 0.8, 'speed');
  cap(2, band(res.pitch) >= 2, 'pitch'); cap(2, res.timing == null || res.timing >= 40, 'evenness'); cap(2, sp >= 0.65, 'speed');
  cap(1, band(res.pitch) >= 1, 'pitch');
  if (!held && band(res.score) > g) held = 'pitch';
  res.grade = G[g]; res.held = held;
  return res;
}

const bestHtml = b => b ? `<span class="muted">Today’s best</span> <b class="gr ${b.grade[0].toLowerCase()}">${b.grade}</b> ${b.score}% <span class="muted">at ♩ ${b.bpm}</span>` : '';
const pillBadge = b => b ? `<em class="gb ${b.grade[0].toLowerCase()}" title="Today’s best: ${b.grade} ${b.score}%">${b.grade[0]}</em>` : '';
const SHORT = { major: 'Major', harmonic: 'Harm. minor', melodic: 'Mel. minor', natural: 'Nat. minor', chromatic: 'Chromatic', arpMajor: 'Major arp.', arpMinor: 'Minor arp.', arpMaj7: 'Maj 7th arp.', arpMin7: 'Min 7th arp.', arpDom7: 'Dom. 7th', arpDim7: 'Dim. 7th' };
/* ---- scale practice memory: how each note went in recent runs, to spot trouble ---- */
const noteName = n => 'CDEFGAB'[n.li] + (n.acc > 0 ? '♯'.repeat(n.acc) : '♭'.repeat(-n.acc));
function recordScaleRun(skey, kind, devs, settle, gaps, rolls) {
  const all = state.scaleStats = state.scaleStats || {};
  const r = all[skey] = all[skey] || { runs: [] };
  const rd = v => v == null ? null : Math.round(v * 10) / 10;
  r.runs.push({ t: Date.now(), kind, dev: devs.map(rd), settle: settle ? settle.map(rd) : null, gap: gaps ? gaps.map(v => v == null ? null : Math.round(v * 100) / 100) : null, roll: rolls && rolls.some(Boolean) ? rolls : null });
  if (r.runs.length > 12) r.runs = r.runs.slice(-12);
  save();
}
// A note is a trouble spot when it was off (more than 12¢, or a wrong note) in at least 3 of its last 5 runs and is
// either off by over 12¢ on average or leans consistently one way by 8¢ or more; or when it took over 3 s to settle
// in 3 of the last 5 Check runs. Neighbouring notes that lean the same way by a similar amount are one hand position
// set slightly off, so they're grouped into one phrase, starting from the note before (where the position was set).
function troubleSpots(D) {
  const rec = (state.scaleStats || {})[D.skey]; if (!rec) return [];
  const n = D.notes.length, runs = rec.runs.filter(r => r.dev.length === n).slice(-5);
  if (runs.length < 3) return [];
  const mean = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  const vals = i => runs.map(r => r.dev[i]).filter(v => v != null);
  const lean = D.notes.map((_, i) => { const v = vals(i).filter(x => Math.abs(x) < 99); return v.length ? mean(v) : 0; });
  const prob = D.notes.map((_, i) => {
    const v = vals(i); if (v.length < 3 || isOpen(D, i)) return null;   // an open string that's out needs the tuner, not practice
    const off = v.filter(x => Math.abs(x) > TOL()).length, meanAbs = mean(v.map(x => Math.min(60, Math.abs(x))));
    const slow = runs.map(r => r.settle && r.settle[i]).filter(x => x != null && x > 3).length;
    const gs = runs.map(r => r.gap && r.gap[i]).filter(x => x != null), hes = gs.filter(x => x >= 1.6).length;
    const rl = runs.map(r => r.roll && r.roll[i]).filter(Boolean), rolls = rl.length;
    if ((off >= 3 && (meanAbs > TOL() || Math.abs(lean[i]) >= 8)) || slow >= 3 || hes >= 3 || rolls >= 3) return { off, of: v.length, meanAbs, slow, hes, hesOf: gs.length, rolls, rollUp: rl.filter(x => x > 0).length >= rl.length / 2 };
    return null;
  });
  const same = (j, k) => Math.sign(lean[j]) === Math.sign(lean[k]) && Math.abs(lean[j]) >= 5 && Math.abs(lean[j] - lean[k]) < 10;
  let spots = [];
  prob.forEach((p, i) => {
    if (!p) return;
    if (D.pat) {
      // in a variation the trouble is the leap into the note: underline the pair (or the 3-note group) it ends
      const g = D.pat === '3note' && D.groups ? D.groups.find(([x, y]) => i >= x && i <= y && i > x) || D.groups.find(([x, y]) => i >= x && i <= y) : null;
      const a = g ? g[0] : Math.max(0, i - 1), b = g ? g[1] : i;
      spots.push({ a, b, s0: i, i, sev: p.meanAbs * p.off + p.slow * 10 + p.hes * 8 + (p.rolls || 0) * 8, p });
      return;
    }
    let s0 = i, e = i;
    if (p.hes >= 3 && p.off < 3) { spots.push({ a: Math.max(0, i - 1), b: i, s0: i, i, sev: p.hes * 8, p }); return; }
    while (s0 > 0 && same(s0 - 1, s0)) s0--;
    while (e < n - 1 && same(e + 1, e)) e++;
    let a = Math.max(0, s0 - 1);
    if (e - a > 5) { a = Math.max(a, i - 3); e = Math.min(e, a + 5); }
    spots.push({ a, b: e, s0, i, sev: p.meanAbs * p.off + p.slow * 10 + (p.rolls || 0) * 8, p });
  });
  // merge overlapping phrases, keep the most severe description
  spots.sort((x, y) => x.a - y.a);
  const merged = [];
  for (const sp of spots) {
    const last = merged[merged.length - 1];
    if (last && sp.a <= last.b) { last.b = Math.max(last.b, sp.b); if (sp.sev > last.top.sev) last.top = sp; last.sev += sp.sev; }
    else merged.push({ a: sp.a, b: sp.b, top: sp, sev: sp.sev });
  }
  const hidden = ((state.day.hideSpots || {})[D.skey]) || [];
  return merged.filter(m => !hidden.includes(m.a + '-' + m.b)).sort((x, y) => y.sev - x.sev).slice(0, 2).map(m => {
    const t = m.top, ln = lean[t.s0], nm = noteName(D.notes[t.s0]);
    let text;
    if (t.p.rolls >= 3 && t.p.rolls >= t.p.off) text = `You tend to roll onto ${noteName(D.notes[t.i])} (${t.p.rollUp ? 'sliding up' : 'sliding down'} after landing, in ${t.p.rolls} of the last ${runs.length} runs). Land it: from ${noteName(D.notes[Math.max(0, t.i - 1)])}, hear it first, then place the finger once.`;
    else if (t.p.hes >= 3 && t.p.off < 3 && t.p.slow < 3) text = `You tend to hesitate going into ${noteName(D.notes[t.i])}: held up in ${t.p.hes} of the last ${t.p.hesOf} runs.`;
    else if (t.p.slow >= 3 && t.p.off < 3) text = `Slow to settle on ${noteName(D.notes[t.i])}: over 3 seconds in ${t.p.slow} of the last ${runs.length} Check runs.`;
    else if (Math.abs(ln) >= 8 && t.s0 < t.i + 1 && m.b > t.s0) text = `From ${nm} the notes lean ${ln > 0 ? 'sharp' : 'flat'} (about ${ln > 0 ? '+' : '−'}${Math.round(Math.abs(ln))}¢): the hand position set there is off. Off in ${t.p.off} of the last ${t.p.of} runs.`;
    else if (D.pat && t.i > 0 && t.p.off >= 3) { const d = D.notes[t.i].midi - D.notes[t.i - 1].midi, li = Math.abs(lean[t.i]); text = `The ${d > 0 ? 'leap up' : 'drop'} from ${noteName(D.notes[t.i - 1])} to ${noteName(D.notes[t.i])} lands ${li >= 8 ? (lean[t.i] > 0 ? 'sharp' : 'flat') + ` (about ${lean[t.i] > 0 ? '+' : '−'}${Math.round(li)}¢)` : 'unsteadily'}, off in ${t.p.off} of the last ${t.p.of} runs. Hear ${noteName(D.notes[t.i])} before you move.`; }
    else if (Math.abs(ln) >= 8) text = `${noteName(D.notes[t.i])} lands ${ln > 0 ? 'sharp' : 'flat'} (about ${ln > 0 ? '+' : '−'}${Math.round(Math.abs(ln))}¢), off in ${t.p.off} of the last ${t.p.of} runs.`;
    else text = `${noteName(D.notes[t.i])} is unsteady: off by about ${Math.round(t.p.meanAbs)}¢ in ${t.p.off} of the last ${t.p.of} runs.`;
    const land = Math.max(1, t.s0), dep = land - 1;
    return { a: m.a, b: m.b, text, dep, land, sev: m.sev };
  });
}
/* The day's drill, for the scale variations: the phrase from your regular scales that has been giving the most
   trouble in the key of the week. The worst trouble spot if there is one; otherwise the least accurate note of the last
   few runs, if it's off by 8¢ or more on average. The one drilled last time counts for less, so a close second gets
   its turn. Chosen when the section is first opened (after that day's scales) and kept for the day. */
function pickDrill() {
  const key = S.bestSpelling(state.settings.keyOfWeek, false), cands = [];
  for (const x of state.scaleList) {
    const it = itemOf(x, key), D = getScale(it.tonic, it.type, it.oct, it.start), rec = (state.scaleStats || {})[D.skey]; if (!rec) continue;
    const base = { type: it.type, oct: D.oct, start: D.start, skey: D.skey }, n = D.notes.length;
    for (const sp of troubleSpots(D)) cands.push({ ...base, a: sp.a, b: sp.b, dep: sp.dep, land: sp.land, text: sp.text, sev: 1000 + sp.sev, spot: true });
    const runs = rec.runs.filter(r => r.dev.length === n).slice(-5); if (runs.length < 2) continue;
    let w = null;
    for (let i = 1; i < n; i++) { if (isOpen(D, i)) continue; const v = runs.map(r => r.dev[i]).filter(q => q != null); if (v.length < 2) continue; const m = v.reduce((a, q) => a + Math.min(60, Math.abs(q)), 0) / v.length; if (!w || m > w.m) w = { i, m }; }
    if (w && w.m >= 8) cands.push({ ...base, a: w.i - 1, b: w.i, dep: w.i - 1, land: w.i, sev: w.m, text: `${noteName(D.notes[w.i])} has been the least accurate note here lately: about ${Math.round(w.m)}¢ out on average.` });
  }
  const last = state.sv.lastDrill, sc = c => (c.sev % 1000) * (last === c.skey + '@' + c.land ? 0.6 : 1) + (c.spot ? 1000 : 0);
  cands.sort((p, q) => sc(q) - sc(p));
  const c = cands[0]; if (!c) return null;
  // at least four notes, so there's a run-up and somewhere to go
  const n = getScale(itemOf(state.scaleList.find(x => x.type === c.type), key).tonic, c.type, c.oct, c.start).notes.length;
  let { a, b } = c; b = Math.min(n - 1, b + 1); while (b - a < 3 && (a > 0 || b < n - 1)) { if (a > 0) a--; else b++; }
  return { type: c.type, oct: c.oct, start: c.start, a, b, dep: c.dep, land: c.land, text: c.text, id: c.skey + '@' + c.land, done: {} };
}
// the drill as something the scale step can show and run: a slice of the parent scale, with its fingering
function getDrill(it) {
  const P = getScale(it.tonic, it.type, it.oct, it.start), { a, b } = it.drill;
  return { ...P, notes: P.notes.slice(a, b + 1), skey: P.skey + '|drill', ovs: {}, pat: null, groups: null, drill: true, chosen: { ...P.chosen, result: { states: P.chosen.result.states.slice(a, b + 1) } } };
}
// draw the trouble spots as soft wavy underlines under their notes (one per line of music they cover)
function drawSpots(box, D, spots, onPick) {
  const svg = $('svg', box); if (!svg) return;
  $$('.spot', svg).forEach(x => x.remove());
  const els = $$('.abcjs-note', box); if (els.length !== D.notes.length) return;
  const NS = 'http://www.w3.org/2000/svg';
  spots.forEach((sp, k) => {
    const byLine = {};
    for (let i = sp.a; i <= sp.b; i++) {
      const e = els[i], ln = ([...e.classList].find(c => /^abcjs-l\d+$/.test(c)) || 'l0');
      const bb = e.getBBox(); (byLine[ln] = byLine[ln] || []).push(bb);
    }
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'spot'); g.dataset.k = k;
    Object.values(byLine).forEach(bbs => {
      const x1 = Math.min(...bbs.map(b => b.x)) - 3, x2 = Math.max(...bbs.map(b => b.x + b.width)) + 3, y = Math.max(...bbs.map(b => b.y + b.height)) + 7;
      let d = `M${x1},${y}`; for (let x = x1; x < x2; x += 6) d += ` q1.5,-3 3,0 t3,0`;
      const path = document.createElementNS(NS, 'path'); path.setAttribute('d', d); path.setAttribute('class', 'spot-line');
      const hit = document.createElementNS(NS, 'rect'); hit.setAttribute('x', x1); hit.setAttribute('y', y - 12); hit.setAttribute('width', x2 - x1); hit.setAttribute('height', 22); hit.setAttribute('class', 'spot-hit');
      g.append(path, hit);
    });
    // keep the stave's own note-tapping (fingering editor) from also firing
    ['pointerdown', 'mousedown', 'touchstart', 'mouseup', 'pointerup'].forEach(ev => g.addEventListener(ev, e => e.stopPropagation()));
    g.addEventListener('click', e => { e.stopPropagation(); onPick(sp, g); });
    svg.appendChild(g);
  });
}

// a small arrow under a note on the stave: the way its pitch rolled after landing
function markRoll(noteEl, cents) {
  if (!noteEl) return; const svg = noteEl.ownerSVGElement; if (!svg) return;
  const b = noteEl.getBBox(), t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  t.setAttribute('x', b.x + b.width / 2); t.setAttribute('y', b.y + b.height + 14); t.setAttribute('text-anchor', 'middle');
  t.setAttribute('class', 'roll-mark'); t.setAttribute('font-size', '13'); t.textContent = cents > 0 ? '↗' : '↘';
  noteEl.parentNode.appendChild(t);
}
/* ---- the scales step: today's list, the stave, Check runs, play-along, and phrase exercises ---- */
let traceHush = false;   // while a timed run is on (with "listen first"), the trace hides your pitch until it ends
let stepTarget = null;   // during a Check run or exercise: { tgt, gate } for the note to hold, drawn on the trace
function mountScalesStep(el, ctx, st) {
  let opts = false, run = null, loopT = 0;   // loopT: the pause before a loop starts again a little faster
  const P = state.play;
  state.day.checked = state.day.checked || {};
  const LF = () => state.settings.listenFirst !== false;
  const restartDrone = () => { if (A.Drone.playing && droneOwner === ctx.drone.key) startDrone(ctx.drone.get(), ctx.drone.key); const p = $('#p-drone'); if (p && p._redraw) p._redraw(); };
  // tempos and targets are kept per item kind; a variation has its own, starting from the scale's target with the
  // same notes a second (pairs in quavers, 3-note groups in triplets), a little slower for the wide fourths and sixths
  const tk = it => it.pat ? it.type + ':' + it.pat : it.type;
  const base = state.settings.baseTarget || 80;
  const targetOf2 = it => P.target[tk(it)] || (it.pat ? Math.round((P.target[it.type] || base) * (it.pat === '3note' ? 2 / 3 : it.pat === '4ths' || it.pat === '6ths' ? 0.85 : 1)) : base);
  const npbOf = it => it.pat === '3note' ? 3 : it.pat ? 2 : S.TYPES[it.type].chord ? 1 : 2;   // arpeggios in crotchets, scales in quavers
  const stopRun = (keepMarks, keepLook) => {
    clearTimeout(loopT); traceHush = false; stepTarget = null; el.classList.remove('running'); A.Mic.expect = null;
    if (!keepLook && paGuide) paGuide = null;
    if (!run) return;
    cancelAnimationFrame(run.raf);
    if (run.timed && metroOwner === st.id) A.Metro.stop();
    const p = $('#p-metro'); if (p && p._redraw) p._redraw();
    if (!keepMarks) { run.els.forEach(e => { e.classList.remove('pa-cur', 'pa-good', 'pa-warn', 'pa-bad', 'pa-none', 'pa-pass'); e.style.color = ''; }); $$('.roll-mark', el).forEach(x => x.remove()); }
    run = null; A.Mic.expect = null;
  };
  cleanup.push(() => stopRun(true));
  let D = null, it = null;
  if (st.kind === 'scalevar' && !state.day.svDrill) { state.day.svDrill = pickDrill(); if (state.day.svDrill) { state.sv.lastDrill = state.day.svDrill.id; save(); } }
  const draw = () => {
    stopRun();
    const items = scaleItems(), sc = scDay();
    sc.i = clamp(sc.i, 0, Math.max(0, items.length - 1));
    it = items[sc.i];
    if (!it) { el.innerHTML = '<p class="muted">No scales are selected for today’s list.</p><button id="sc-edit">Choose scales</button>'; $('#sc-edit', el).onclick = drawEdit; return; }
    const allDone = items.every(x => sc.done[ik(x)]);
    const last = sc.i === items.length - 1;
    if (it.drill) { D = getDrill(it); drawDrill(items, sc, last, allDone); return; }
    D = getScale(it.tonic, it.type, it.oct, it.start, it.pat);
    if (route === 'practice') D.bow = bowFor(it);
    const tgt = targetOf2(it), bests = state.day.best || {}, best = bests[D.skey];
    const checked = state.day.checked[D.skey];
    el.innerHTML = `<button class="icon ghost more" aria-label="Scale options">${I.more}</button>
      <div class="scales pills">${pills(items, sc, bests)}
      <div><div class="score" id="sc-score" style="position:relative"></div>
        <div class="navrow"><button id="sc-prev" ${sc.i === 0 ? 'disabled' : ''}>‹ Previous</button><b>${esc(it.label)} · ${D.oct} oct${D.bow ? `<span class="muted" style="font-weight:400"> · ${BOW_LABEL[D.bow]}</span>` : ''}</b><button class="primary" id="sc-next" ${last && allDone ? 'disabled' : ''}>${last ? (allDone ? 'All done ✓' : 'Finish ✓') : 'Next ›'}</button></div>
        <div class="playrow"><button class="primary" id="pa-go">${I.play} ${checked ? 'Play along' : 'Check run'}</button>${checked ? '' : '<button class="ghost small" id="pa-skip" title="Go straight to the timed play-along">skip</button>'}
          <span class="muted small">target ${npbOf(it) === 3 ? "♩." : "♩"}</span><input type="number" id="pa-tgt" value="${tgt}" min="30" max="240" style="width:72px" aria-label="Target tempo">
          <span class="res muted small" id="pa-res">${P.last && P.last.key === D.skey ? P.last.text : checked ? `No metronome: the run starts with your first note. ${['', 'One note', 'Two notes', 'Three notes'][npbOf(it)]} to a beat at the target is full speed.` : 'First, an untimed Check run: land each note within ' + TOL() + '¢ and hold it to move on. Sliding into tune doesn’t count: if a landing is off, play the interval again. Replay an earlier note to go back to it.'}</span>
          <span class="small" id="pa-best">${bestHtml(best)}</span></div>
        ${opts ? scaleOptions(D, '<button class="ghost" id="sc-list" style="justify-self:start">Change which scales are in the list, or the key of the week</button>') : ''}</div></div>`;
    drawScore($('#sc-score', el), D, draw);
    refreshSpots();
    $('.more', el).onclick = () => { opts = !opts; draw(); };
    if (opts) {
      bindScaleOptions(el, D, (k, v) => { const ref = state.scaleList.find(x => x.type === it.type); if (k === 'oct') { ref.oct = v; delete ref.start; } if (k === 'start') ref.start = v; save(); draw(); });
      $('#sc-list', el).onclick = drawEdit;
    }
    bindNav(items, sc, last);
    $('#pa-tgt', el).onchange = e => { P.target[tk(it)] = clamp(+e.target.value || base, 30, 240); save(); };
    const sk = $('#pa-skip', el); if (sk) sk.onclick = () => { state.day.checked[D.skey] = 'skipped'; save(); draw(); };
    $('#pa-go', el).onclick = () => {
      if (run) { stopRun(); setGo(false); $('#pa-res', el).textContent = 'Stopped.'; return; }
      if (!state.day.checked[D.skey]) startStep({ kind: 'check', idxs: D.notes.map((_, i) => i) });
      else startRun();
    };
  };
  const pills = (items, sc, bests) => `<ol class="check" style="margin-right:40px">${items.map((x, i) => `<li data-i="${i}" class="${sc.done[ik(x)] ? 'done' : ''} ${i === sc.i ? 'cur' : ''}" title="${esc(x.label)}"><span class="b">${sc.done[ik(x)] ? '✓' : ''}</span><span>${x.short ? esc(x.short) : SHORT[x.type] || esc(x.label)}</span>${x.drill ? '' : pillBadge(bests[getScale(x.tonic, x.type, x.oct, x.start, x.pat).skey])}</li>`).join('')}</ol>`;
  const bindNav = (items, sc, last) => {
    $$('.check li', el).forEach(li => li.onclick = () => { sc.i = +li.dataset.i; delete sc.done[ik(items[sc.i])]; save(); draw(); restartDrone(); });
    $('#sc-prev', el).onclick = () => { if (sc.i > 0) { sc.i--; delete sc.done[ik(items[sc.i])]; save(); draw(); restartDrone(); } };
    $('#sc-next', el).onclick = () => {
      autoResume();
      sc.done[ik(it)] = true;
      if (!last) sc.i++; else toast('All scales ticked off for today');
      save(); draw(); restartDrone();
    };
  };
  // the day's drill: the phrase on its own, and three ways through it, each ticked when it's gone clean
  const STAGES = [['drill', 'Landing drill', 'just the jump that goes wrong'], ['step', 'Step through', 'each note landed, untimed'], ['loop', 'Loop slowly', 'in time, getting faster']];
  function drawDrill(items, sc, last, allDone) {
    const dr = it.drill;
    el.innerHTML = `<button class="icon ghost more" aria-label="Scale options">${I.more}</button>
      <div class="scales pills">${pills(items, sc, state.day.best || {})}
      <div><p style="margin:10px 0 0">${esc(dr.text)}</p>
        <div class="score" id="sc-score" style="position:relative"></div>
        <div class="navrow"><button id="sc-prev" ${sc.i === 0 ? 'disabled' : ''}>‹ Previous</button><b>${esc(it.label)}</b><button class="primary" id="sc-next" ${last && allDone ? 'disabled' : ''}>${last ? (allDone ? 'All done ✓' : 'Finish ✓') : 'Next ›'}</button></div>
        <div class="playrow" id="dr-row"><button id="pa-go" hidden>${I.stop} Stop</button>${STAGES.map(([k, l, h]) => `<button data-st="${k}" title="${h}">${l}</button>`).join('')}
          <span class="res muted small" id="pa-res">Three clean in a row finishes each one. Start with the landing drill, ${STAGES[0][2]}; then the phrase note by note, then in time.</span></div></div></div>`;
    drawScore($('#sc-score', el), D, draw);
    bindNav(items, sc, last); stageTicks();
    $('.more', el).onclick = drawEdit;
    $('#pa-go', el).onclick = () => { stopRun(); setGo(false); $('#pa-res', el).textContent = 'Stopped.'; };
    const all = D.notes.map((_, i) => i);
    $$('[data-st]', el).forEach(b => b.onclick = () => {
      if (b.dataset.st === 'loop') startLoop(0, D.notes.length - 1);
      else startStep(b.dataset.st === 'drill' ? { kind: 'drill', idxs: [dr.dep - dr.a, dr.land - dr.a] } : { kind: 'step', idxs: all });
    });
  }
  const stageTicks = () => { if (!it || !it.drill) return; const done = it.drill.done, nx = STAGES.find(([k]) => !done[k]); $$('[data-st]', el).forEach(b => { const k = b.dataset.st; b.textContent = (done[k] ? '✓ ' : '') + STAGES.find(q => q[0] === k)[1]; b.classList.toggle('primary', !!nx && nx[0] === k); }); };
  const stageDone = k => { if (!it || !it.drill) return; it.drill.done[k] = true; save(); stageTicks(); };
  function refreshSpots() {
    const box = $('#sc-score', el); if (!box || !D || D.drill) return;
    const pop = $('.spot-pop', el); if (pop) pop.remove();
    drawSpots(box, D, troubleSpots(D), (sp, g) => openSpot(sp, g, box));
  }
  // the little panel under a trouble spot: what's going on, and three ways to work on it
  function openSpot(sp, g, box) {
    const old = $('.spot-pop', el); if (old) { old.remove(); if (old.dataset.k === g.dataset.k) return; }
    // placed in the panel (not the stave box, which clips) just under the underline
    const r = g.getBoundingClientRect(), br = el.getBoundingClientRect();
    const pop = document.createElement('div'); pop.className = 'spot-pop'; pop.dataset.k = g.dataset.k;
    pop.style.top = (r.bottom - br.top + el.scrollTop + 4) + 'px'; pop.style.left = clamp(r.left - br.left, 8, Math.max(8, br.width - 352)) + 'px';
    pop.innerHTML = `<div>${esc(sp.text)}</div><div class="row" style="margin-top:8px;flex-wrap:wrap;gap:6px">
      <button class="primary" data-x="step">Step through</button><button data-x="loop">Loop slowly</button><button data-x="drill">Landing drill</button><button class="ghost" data-x="hide">Hide today</button><button class="ghost icon" data-x="close" aria-label="Close">×</button></div>`;
    el.appendChild(pop);
    pop.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      pop.remove();
      const n = D.notes.length, idxs = []; for (let i = sp.a; i <= Math.min(n - 1, sp.b + 1); i++) idxs.push(i);
      if (b.dataset.x === 'hide') { const h = state.day.hideSpots = state.day.hideSpots || {}; (h[D.skey] = h[D.skey] || []).push(sp.a + '-' + sp.b); save(); refreshSpots(); }
      if (b.dataset.x === 'step') startStep({ kind: 'step', idxs });
      if (b.dataset.x === 'drill') startStep({ kind: 'drill', idxs: [sp.dep, sp.land] });
      if (b.dataset.x === 'loop') startLoop(idxs[0], idxs[idxs.length - 1]);
    };
  }
  const sc_i = () => scDay().i;
  const markPill = (i, b) => { const li = $$('.check li', el)[i]; if (!li) return; const old = $('.gb', li); if (old) old.remove(); li.insertAdjacentHTML('beforeend', pillBadge(b)); };
  const setGo = (on, label) => { const b = $('#pa-go', el); if (b && D.drill) { b.hidden = !on; return; } if (b) { b.innerHTML = on ? I.stop + ' Stop' : I.play + ' ' + (label || (state.day.checked[D.skey] ? 'Play along' : 'Check run')); b.classList.toggle('primary', !on); } const s2 = $('#pa-skip', el); if (s2) s2.hidden = on || !!state.day.checked[D.skey]; };
  const noteEls = () => { const e = $$('#sc-score .abcjs-note', el); return e.length === D.notes.length ? e : []; };
  const tuning = () => { const L = ctx.lanes(); return { info: laneInfo(L.tonic, L.mode), J: tuneTable() }; };

  /* Untimed runs: the Check run (whole scale), Step through (a phrase, looped) and the Landing drill (two notes).
     The highlighted note moves on once you've landed it within 12¢ (70–170 ms after arriving) and held it there
     for a third of a second. Rolling into tune after landing off doesn't count: the point is a memory of the interval,
     so a landing that's off asks you to play the interval again (leave the note, or go back a note, and land it
     afresh). What's recorded is where you first landed and how long it took to land it. Replaying one of the last few
     notes moves the highlight back to it, so a hand position set wrong a note or two earlier can be reset. */
  async function startStep(cfg) {
    autoResume();
    if (!A.Mic.running && !(await startMic())) { toast('This needs the microphone'); return; }
    stopRun();
    const els = noteEls(), { info, J } = tuning(), col = colors();
    const idx = cfg.idxs, N = idx.length, gate = q => cfg.kind === 'drill' && q === 0 ? 25 : isOpen(D, idx[q]) ? 25 : TOL();
    const tg = q => targetOf(D.notes[idx[q]].midi, info, J);
    const fresh = () => idx.map(() => ({ land: null, settle: null, passed: false }));
    // firstLand: the first landing on each note this run, kept even if you go back and land it again (it's what's recorded)
    let firstLand = [], marks = fresh(), p = 0, arr = null, streak = 0, rounds = 0, wait = 0, lastTxt = '', departed = true, departT = 0, prevT = null;
    run = { els, raf: 0 };
    el.classList.add('running'); traceHush = false; paGuide = null;   // these are for listening and adjusting: the trace stays fully on
    els.forEach(e => { e.classList.remove('pa-cur', 'pa-good', 'pa-warn', 'pa-bad', 'pa-none', 'pa-pass'); e.style.color = ''; });
    setGo(true);
    const res = $('#pa-res', el);
    const clearFrom = k => { for (let q = k; q < N; q++) { marks[q] = { land: null, settle: null, passed: false }; const e = els[idx[q]]; if (e) { e.classList.remove('pa-cur', 'pa-pass'); e.style.color = ''; } } };
    const setCur = () => { els.forEach(e => e.classList.remove('pa-cur')); const e = els[idx[p]]; if (e) e.classList.add('pa-cur'); A.Mic.expect = [D.notes[idx[p]].midi, D.notes[idx[Math.min(N - 1, p + 1)]].midi]; arr = null; stepTarget = { tgt: tg(p), gate: gate(p) }; };
    setCur();
    const label = { check: 'Check run', step: 'Step through', drill: 'Landing drill' }[cfg.kind];
    const say = html => { if (html !== lastTxt) { res.innerHTML = html; lastTxt = html; bindRes(); } };
    const bindRes = () => {
      const bk = $('#st-back', res); if (bk) bk.onclick = () => { p = +bk.dataset.q; clearFrom(p); setCur(); };
      const sk = $('#st-skip', res); if (sk) sk.onclick = () => { marks[p] = { land: arr && arr.land, settle: null, passed: true }; next(); };
    };
    const next = () => {
      p++;
      if (p < N) { setCur(); return; }
      // end of the notes
      if (cfg.kind === 'check') { finishCheck(); return; }
      rounds++;
      const clean = cfg.kind === 'drill' ? marks[1].land != null && Math.abs(marks[1].land) <= gate(1) : marks.every((m, q) => m.land != null && Math.abs(m.land) <= gate(q));
      streak = clean ? streak + 1 : 0;
      if (streak >= 3) { stageDone(cfg.kind); stopRun(true); setGo(false); res.innerHTML = `${label} done: three clean in a row ✓`; toast(`${label}: three clean in a row`); return; }
      say(`${clean ? 'Clean' : 'Not quite'} · ${streak} clean in a row (3 to finish)`);
      wait = performance.now() + 900;   // a moment to see the colours, then round again
    };
    const finishCheck = () => {
      const devs = D.notes.map(() => null), settle = D.notes.map(() => null);
      marks.forEach((m, q) => { devs[idx[q]] = firstLand[q] != null ? firstLand[q] : m.land; settle[idx[q]] = m.settle; });
      recordScaleRun(D.skey, 'check', devs, settle);
      state.day.checked[D.skey] = true;
      const fl = marks.map((m, q) => firstLand[q] != null ? firstLand[q] : m.land), heard = fl.filter(v => v != null), first = fl.filter((v, q) => v != null && Math.abs(v) <= gate(q)).length;
      let slow = -1; marks.forEach((m, q) => { if (m.settle != null && (slow < 0 || m.settle > marks[slow].settle)) slow = q; });
      const html = `Check run done: landed within ${TOL()}¢ first time on <b>${first} of ${N}</b> notes${slow >= 0 && marks[slow].settle > 1.5 ? ` · slowest to settle: ${noteName(D.notes[idx[slow]])} (${marks[slow].settle.toFixed(1)} s)` : ''}.`;
      P.last = { key: D.skey, text: html }; save();
      stopRun(true); setGo(false, 'Play along'); res.innerHTML = html; refreshSpots();
    };
    const loop = () => {
      if (!run) return;
      run.raf = requestAnimationFrame(loop);
      if (wait) { if (performance.now() < wait) return; wait = 0; marks = fresh(); firstLand = []; clearFrom(0); p = 0; setCur(); }
      const now = A.getCtx().currentTime, T = tg(p);
      const recent = live.filter(d => d.t > now - 0.33 && d.midi != null);
      // the latest pitch heard in the last 0.1 s (single frames without a pitch are common and don't mean silence)
      let lastR = null; for (let k = live.length - 1; k >= 0 && live[k].t > now - 0.1; k--) if (live[k].midi != null) { lastR = live[k]; break; }
      // arriving: the first reading within 50¢ of the note
      if (!arr && lastR && lastR.midi != null && Math.abs(lastR.midi - T) < 0.5) arr = { t: lastR.t, land: null };
      // the landing: the first moments after the finger is down (70–170 ms after arriving), before any rolling
      if (arr && arr.land == null && now > arr.t + 0.19) {
        const w = live.filter(d => d.t >= arr.t + 0.07 && d.t <= arr.t + 0.17 && d.midi != null && Math.abs(d.midi - T) < 0.5).map(d => (d.midi - T) * 100).sort((a, b) => a - b);
        if (w.length >= 3) { arr.land = w[w.length >> 1]; if (marks[p].land == null) { marks[p].land = arr.land; marks[p].t0 = arr.t; } if (firstLand[p] == null) firstLand[p] = arr.land; } else arr = null;   // a blip, not a landing
      }
      // left the note (nothing near it for 0.15 s: a new bow, a lifted finger, the note before): the next arrival is
      // a fresh landing
      if (arr && arr.land != null && !live.some(d => d.t > now - 0.15 && d.midi != null && Math.abs(d.midi - T) < 0.5)) arr = null;
      // moving on: landed in tune, then the last third of a second held in tune
      // (an open string is wherever it's tuned: there's nothing to land or to play again)
      const landedOff = arr && arr.land != null && !isOpen(D, idx[p]) && Math.abs(arr.land) > gate(p);
      if (arr && arr.land != null && !landedOff && recent.length >= 8) {
        const c = recent.map(d => (d.midi - T) * 100), inside = c.filter(v => Math.abs(v) <= gate(p)).length / c.length, med = c.slice().sort((a, b) => a - b)[c.length >> 1];
        if (inside >= 0.8 && Math.abs(med) <= gate(p)) {
          marks[p].settle = now - (marks[p].t0 != null ? marks[p].t0 : arr.t); marks[p].passed = true;
          const e = els[idx[p]];
          if (e) { e.classList.remove('pa-cur'); e.style.color = devShade(marks[p].land, col); e.classList.remove('pa-pass'); void e.getBBox(); e.classList.add('pa-pass'); }
          prevT = T; departed = false;
          next(); return;
        }
      }
      // going back: holding one of the last few notes (a different pitch from this one) moves the highlight to it.
      // Only once you've left the note just passed, so carrying on holding it doesn't count.
      if (!departed && (!lastR || prevT == null || Math.abs(lastR.midi - prevT) > 0.3)) { departed = true; departT = now; }
      const since2 = departed ? recent.filter(d => d.t > departT) : [];
      if (since2.length >= 10) {
        const med = since2.map(d => d.midi).sort((a, b) => a - b)[since2.length >> 1];
        for (let k = p - 1; k >= Math.max(0, p - 4); k--) {
          const Tk = tg(k);
          if (Math.abs(med - Tk) < 0.3 && Math.abs(Tk - T) > 0.5) { p = k; clearFrom(k); setCur(); departed = true; departT = now; prevT = null; return; }
        }
      }
      // status, with help if a note won't settle
      const since = arr ? now - arr.t : 0;
      let html = `${label} · note ${p + 1} of ${N} · land it in tune and hold to move on${cfg.kind !== 'check' ? ` · ${streak} clean in a row` : ''}`;
      if (landedOff) {
        const pv = p > 0 ? noteName(D.notes[idx[p - 1]]) : null, nm = noteName(D.notes[idx[p]]);
        html = `${label} · note ${p + 1} of ${N} · landed ${Math.round(Math.abs(arr.land))}¢ ${arr.land > 0 ? 'sharp' : 'flat'}. Don’t slide: ${pv ? `play ${pv} → ${nm} again` : `lift and place ${nm} again`}, hearing ${nm} before you move.`;
      } else if (arr && since > 4) {
        const cur = recent.length ? (recent.map(d => d.midi).sort((a, b) => a - b)[recent.length >> 1] - T) * 100 : 0;
        let j = p - 1; while (j >= 0 && marks[j].land != null && Math.sign(marks[j].land) === Math.sign(cur) && Math.abs(marks[j].land) >= 4) j--;
        const back = Math.max(0, j);
        html += `<br>Not settling? Your hand may have been set ${cur > 0 ? 'sharp' : 'flat'} earlier. ${back < p ? `<button class="small" id="st-back" data-q="${back}">↶ From ${noteName(D.notes[idx[back]])}</button>` : ''}${since > 6 ? ' <button class="small ghost" id="st-skip">Skip note</button>' : ''}`;
      }
      say(html);
    };
    loop();
  }

  /* The timed play-along (whole scale). No metronome: the run starts with your first note and the app follows your
     notes, matching each to the written one by pitch in order, so a slow shift or a correction costs that note
     only. With "listen first" on, your pitch line and the note colours stay hidden until the run ends. */
  async function startRun() {
    autoResume();
    if (!A.Mic.running && !(await startMic())) { toast('The play-along needs the microphone'); return; }
    stopRun();
    const c = A.getCtx(), tgtBpm = targetOf2(it), npb = npbOf(it), uT = 60 / tgtBpm / npb, N = D.notes.length;
    const { info, J } = tuning(), lf = LF();
    const T = D.notes.map(n => targetOf(n.midi, info, J));
    run = { els: noteEls(), marks: [], raf: 0 };
    run.els.forEach(e => { e.classList.remove('pa-cur', 'pa-good', 'pa-warn', 'pa-bad', 'pa-none', 'pa-pass'); e.style.color = ''; });
    el.classList.add('running'); traceHush = lf;
    const pcol = colors();
    setGo(true);
    const res = $('#pa-res', el);
    res.textContent = 'Start when you’re ready: the run begins with your first note.';
    const begun = c.currentTime;
    paGuide = { notes: D.notes.map((n, i) => ({ t0: 0, t1: 0, tgt: T[i], m: n.midi, dev: null })), start: begun, end: begun + N * uT + 2, info, hush: lf };
    // moving on needs a settled reading of the next note: three quarters of the last 0.1 s within 50¢ of it (a stray frame,
    // an octave slip or a slide passing through it doesn't count). Skipping to the note after (one missed) needs
    // 0.3 s of it, and never happens when that note is the pitch you're already on (the turn at the top of an arpeggio).
    const holds = (k, secs, need, now) => { const w = live.filter(d => d.t > now - secs && d.midi != null); if (w.length < (secs > 0.2 ? 10 : 4)) return null; const ok = w.filter(d => Math.abs(d.midi - T[k]) < 0.5); return ok.length / w.length >= need ? ok[0].t : null; };
    const onsets = Array(N).fill(null);
    let fp = -1, curEl = null, lastHeard = 0, shownFp = -1;
    const loop = () => {
      if (!run) return;
      run.raf = requestAnimationFrame(loop);
      const now = c.currentTime, lag = A.Mic.lag();
      const rr = live.filter(d => d.t > now - 0.07 && d.midi != null), r = rr.map(d => d.midi).sort((a, b) => a - b);
      if (r.length) lastHeard = now;
      // follow: the note you're on moves when you've arrived at the next written note (or the one after, if one was missed)
      if (fp + 1 < N) { let at = holds(fp + 1, 0.1, 0.75, now); if (at != null) { onsets[fp + 1] = at; fp++; } else if (fp + 2 < N && (fp < 0 || Math.abs(T[fp + 2] - T[fp]) > 0.5) && (at = holds(fp + 2, 0.3, 0.85, now)) != null) { onsets[fp + 2] = at; fp += 2; } }
      A.Mic.expect = [0, 1, 2].map(j => D.notes[Math.min(N - 1, Math.max(0, fp) + j)].midi);
      const e = fp >= 0 ? run.els[fp] : run.els[0];
      if (e !== curEl) { if (curEl) curEl.classList.remove('pa-cur'); if (e) e.classList.add('pa-cur'); curEl = e; }
      if (fp !== shownFp) { shownFp = fp; if (fp >= 0) res.textContent = `Note ${fp + 1} of ${N}`; }
      // the trace's target notes: waiting just ahead until you start, then spaced at the target speed from where you are
      if (paGuide) {
        const base = fp >= 0 ? onsets[fp] - lag : now - lag + 0.4, from = Math.max(0, fp);
        paGuide.notes.forEach((n, k) => {
          if (k < fp) { n.t0 = onsets[k] - lag; n.t1 = (onsets[k + 1] != null ? onsets[k + 1] : onsets[k] + uT) - lag; }
          else if (k === fp) { n.t0 = onsets[k] - lag; n.t1 = Math.max(now - lag, n.t0 + uT); }
          else { n.t0 = (k === fp + 1 && fp >= 0 ? Math.max(now - lag, base + uT) : base + (k - from) * uT); n.t1 = n.t0 + (k === N - 1 ? 2 * uT * npb : uT); }
        });
        paGuide.end = paGuide.notes[N - 1].t1 + 1;
      }
      if (fp < 0) { if (now - begun > 30) { stopRun(); setGo(false); res.textContent = 'Didn’t hear the first note. Press Play along to try again.'; } return; }
      // finished: the last note has sounded and stopped, or a silence after running out, or far too long
      const expEnd = onsets[0] + (N - 1) * uT + 2 * uT * npb;
      const lastDone = fp === N - 1 && now - onsets[N - 1] > 0.6 && now - lastHeard > 0.3;
      const gaveUp = now - lastHeard > 2.5;
      const hardStop = now > expEnd + Math.max(10, 1.5 * (expEnd - onsets[0]));
      if (lastDone || gaveUp || hardStop || (fp === N - 1 && now - onsets[N - 1] > 3)) finish(now, lag);
    };
    const finish = (now, lag) => {
      cancelAnimationFrame(run.raf);
      const first = onsets.find(x => x != null);
      const frames = live.filter(d => d.t >= first - 0.4 && d.t <= now);
      const r2 = scoreScaleRun(frames, T, { npb, target: tgtBpm, open: D.notes.map((_, i) => isOpen(D, i)), rollMin: rollMin() });
      if (r2.openDrift.length) state.openDrift = (state.openDrift || []).concat(r2.openDrift).slice(-40);
      run.marks = r2.notes.map(x => ({ k: x.dev == null ? 'none' : Math.abs(x.dev) > 50 ? 'bad' : devColor(x.dev), dev: x.dev }));
      run.marks.forEach((k, i) => { const x = run.els[i]; if (!x) return; x.classList.remove('pa-cur'); x.classList.add('pa-' + k.k); if (k.dev != null) x.style.color = devShade(Math.abs(k.dev) > 50 ? 99 : k.dev, pcol); });
      if (paGuide) {
        r2.notes.forEach((x, k) => { const n = paGuide.notes[k]; if (x.onset != null) { n.t0 = x.onset - lag; n.t1 = (x.end != null ? x.end : x.onset + uT) - lag; } n.dev = x.dev == null ? null : Math.abs(x.dev) > 50 ? 99 : x.dev; n.marked = x.dev != null; });
        paGuide.done = true; paGuide.data = frames; paGuide.end = Math.max(...paGuide.notes.map(n => n.t1));
      }
      const cnt = k => run.marks.filter(x => x.k === k).length;
      // rolled notes: a small arrow under each, the way the pitch slid
      const rolled = r2.notes.map((x, k) => x.roll ? k : -1).filter(k => k >= 0);
      rolled.forEach(k => markRoll(run.els[k], r2.notes[k].roll));
      let html;
      if (r2.heard < N * 0.75) html = `Stopped after ${r2.heard} of ${N} notes. Play the whole scale to get a grade (or play a little louder if notes were missed).`;
      else {
        recordScaleRun(D.skey, 'run', r2.notes.map(x => x.dev == null ? null : Math.abs(x.dev) > 50 && Math.abs(x.dev) < 1100 ? 99 * Math.sign(x.dev) : x.dev), null, r2.notes.map(x => x.gap), r2.notes.map(x => x.roll || 0));
        const best = (state.day.best = state.day.best || {})[D.skey];
        const isBest = !best || r2.score > best.score || (r2.score === best.score && r2.bpm > best.bpm);
        if (isBest) state.day.best[D.skey] = { score: r2.score, grade: r2.grade, bpm: r2.bpm };
        const f = v => v == null ? '–' : v + '%';
        html = `<b class="gr ${r2.grade[0].toLowerCase()}">${r2.grade}</b> ${r2.score}%${r2.bpm ? ` · ♩ ${r2.bpm} <span class="muted">(target ${tgtBpm})</span>` : ''}${isBest && best ? ' · <b>new best today!</b>' : ''}
          <br><span class="muted">Pitch ${f(r2.pitch)} · Tone ${f(r2.tone)} · Evenness ${f(r2.timing)}${r2.held ? ` · held back by ${r2.held}` : ''}</span>
          <br>${cnt('good')} in tune · ${cnt('warn')} a little off · ${cnt('bad')} out${rolled.length ? ` · ${rolled.length} rolled (${rolled.slice(0, 3).map(k => noteName(D.notes[k])).join(', ')}${rolled.length > 3 ? '…' : ''}): land them, don’t slide` : ''}${r2.hold ? ` · held up going into ${noteName(D.notes[r2.hold.k])} (${r2.hold.ratio.toFixed(1)}× a note)` : ''}`;
        if (isBest) { const bb = $('#pa-best', el); if (bb) bb.innerHTML = bestHtml(state.day.best[D.skey]); }
        markPill(sc_i(), state.day.best[D.skey]);
      }
      P.last = { key: D.skey, text: html }; save();
      res.innerHTML = html;
      stopRun(true, true); setGo(false); refreshSpots();
    };
    loop();
  }

  /* Loop slowly: a phrase on repeat with one beat's rest between, starting at about 70% of your tempo.
     Three clean repeats in a row (every note within 12¢) earns +4 bpm, up to your normal tempo. */
  async function startLoop(a, b, bpmIn) {
    autoResume();
    if (!A.Mic.running && !(await startMic())) { toast('This needs the microphone'); return; }
    stopRun();
    const goal = targetOf2(it), bpm = bpmIn || Math.max(40, Math.round(goal * 0.7 / 2) * 2);
    const c = A.getCtx(), beat = 60 / bpm, npb = npbOf(it), u = beat / npb, idx = []; for (let i = a; i <= b; i++) idx.push(i);
    const m = state.metro, count = m.beats >= 2 ? m.beats : 4;
    A.Metro.stop(); metroOwner = st.id; state.tempo[st.id] = bpm;
    A.Metro.start({ bpm, beats: count, sub: 1, accent: m.accent, ramp: { on: false }, muted: !m.sound });
    const pm = $('#p-metro'); if (pm && pm._redraw) pm._redraw();
    const grid0 = A.Metro._next, t0 = grid0 + count * beat;
    const repStart = [t0];
    const startOf = k => { while (repStart.length <= k) { const prev = repStart[repStart.length - 1] + idx.length * u + beat; repStart.push(grid0 + Math.ceil((prev - grid0) / beat - 1e-6) * beat); } return repStart[k]; };
    const { info, J } = tuning(), col = colors(), els = noteEls();
    run = { els, raf: 0, timed: true };
    el.classList.add('running'); traceHush = false;
    // the trace shows the notes of this repeat and the next, and your pitch, all the time
    const guide = () => { const notes = []; for (const k of [rep, rep + 1]) { const R = startOf(k); idx.forEach((ix, q) => notes.push({ t0: R + q * u, t1: R + (q + 1) * u, tgt: targetOf(D.notes[ix].midi, info, J), m: D.notes[ix].midi, dev: null, rep: k, q })); } paGuide = { notes, start: grid0, end: startOf(rep + 1) + idx.length * u, info, hush: false }; };
    els.forEach(e => { e.classList.remove('pa-cur', 'pa-good', 'pa-warn', 'pa-bad', 'pa-none', 'pa-pass'); e.style.color = ''; });
    setGo(true);
    const res = $('#pa-res', el);
    let rep = 0, marks = [], streak = 0, curEl = null;
    guide();
    const loop = () => {
      if (!run) return;
      run.raf = requestAnimationFrame(loop);
      const now = c.currentTime, vis = now - (c.outputLatency || 0), lag = A.Mic.lag(), R = startOf(rep);
      if (vis < t0) { res.textContent = `Loop at ♩ ${bpm} · count-in… ${count - Math.floor((t0 - vis) / beat)}`; return; }
      // highlight the note due now
      const q = Math.floor((vis - R) / u), e = q >= 0 && q < idx.length ? els[idx[q]] : null;
      if (e !== curEl) { if (curEl) curEl.classList.remove('pa-cur'); if (e) { e.classList.add('pa-cur'); if (q === 0) idx.forEach(i => { if (els[i]) els[i].style.color = ''; }); } curEl = e; }
      { const k = Math.floor((now - lag - R) / u); A.Mic.expect = k >= 0 && k < idx.length ? [D.notes[idx[k]].midi, D.notes[idx[Math.min(idx.length - 1, k + 1)]].midi] : [D.notes[idx[0]].midi]; }
      // mark notes as their listening windows pass
      while (marks.length < idx.length) {
        const k = marks.length, ta = R + k * u + u * 0.3 + lag, tb = R + k * u + u * 0.9 + lag;
        if (now < tb + 0.02) break;
        const got = live.filter(d => d.t >= ta && d.t <= tb && d.midi != null).map(d => d.midi).sort((x, y) => x - y);
        let dev = null; if (got.length >= 2) { dev = (got[got.length >> 1] - targetOf(D.notes[idx[k]].midi, info, J)) * 100; if (Math.abs(dev - 1200) < 60) dev -= 1200; }
        marks.push(dev);
        const gn = paGuide && paGuide.notes.find(x => x.rep === rep && x.q === k); if (gn && dev != null) { gn.dev = Math.abs(dev) > 50 ? 99 : dev; gn.marked = true; }
      }
      if (marks.length === idx.length) {
        // end of a repeat: show how it went, then count it
        marks.forEach((dv, k) => { const x = els[idx[k]]; if (x) x.style.color = dv == null ? '' : devShade(Math.abs(dv) > 50 ? 99 : dv, col); });
        const clean = marks.every(dv => dv != null && Math.abs(dv) < 12.5);
        streak = clean ? streak + 1 : 0; marks = []; rep++; guide();
        if (streak >= 3) {
          stageDone('loop'); stopRun(true);
          if (bpm >= goal) { setGo(false); res.innerHTML = `Phrase secure at ♩ ${bpm} ✓`; toast('Phrase secure at your tempo'); return; }
          const nb = Math.min(goal, bpm + 4); res.innerHTML = `Three clean in a row: up to ♩ ${nb}`; loopT = setTimeout(() => startLoop(a, b, nb), 900); return;
        }
        res.innerHTML = `Loop at ♩ ${bpm} · ${clean ? 'clean' : 'not quite'} · ${streak} clean in a row (3 to ${bpm >= goal ? 'finish' : 'speed up'})`;
      }
    };
    loop();
  }

  const drawEdit = () => {
    stopRun();
    const own = route === 'practice' && curStep() && curStep().scaleTypes;
    const split = route === 'practice' && curStep() && curStep().split, sv = route === 'practice' && curStep() && curStep().kind === 'scalevar';
    el.innerHTML = `<div class="row"><b class="grow">${own ? `Scale list for ${esc(curStep().name)}${state.sessions.length > 1 ? ` (${esc(sess().name)})` : ''}` : 'Today’s scale list'}</b><button class="primary" id="se-done">Done</button></div>
      <div class="row" style="margin:8px 0 12px"><span class="muted">Key of the week</span><select id="se-kow">${MAJ_KEYS.map(k => `<option value="${k}" ${k === state.settings.keyOfWeek ? 'selected' : ''}>${S.prettyName(k)}</option>`).join('')}</select><span class="muted small">Major and minor both start on this note.</span></div>
      ${split ? `<p class="muted small" style="margin:0 0 10px">${esc(curStep().name)} splits the list over two days. Day A: ${CORE_AB.A.map(t => S.TYPES[t].label.toLowerCase()).join(', ')}. Day B: ${CORE_AB.B.map(t => S.TYPES[t].label.toLowerCase()).join(', ')}, and a review of the Day A item with the most trouble spots. Today is Day ${state.day.coreAB || 'A'}; switch from the menu. ${curStep().kind === 'scalevar' ? '' : 'The ticks below are the list used elsewhere (the Scales tool).'}</p>` : ''}
      ${sv ? `<p class="muted small" style="margin:0 0 10px">Scale variations play the major and a minor of the key of the week, in today’s pattern (broken thirds, fourths, 3-note groups, sixths, one a day in turn), after a short drill on the phrase from your regular scales that has been going wrong most. Pick another pattern for today from the menu.</p>` : ''}
      ${sv ? '' : `<ol class="check" style="grid-auto-flow:row">${state.scaleList.map((x, i) => { const on = own ? own.includes(x.type) : x.on; return `<li data-i="${i}" class="${on ? 'done' : ''}"><span class="b">${on ? '✓' : ''}</span><span>${S.TYPES[x.type].label}</span></li>`; }).join('')}</ol>`}`;
    $('#se-kow', el).onchange = e => { state.settings.keyOfWeek = e.target.value; state.day.scales = { i: 0, done: {} }; state.day.svSc = null; state.day.coreReview = null; state.day.svDrill = null; save(); };
    $$('.check li', el).forEach(li => li.onclick = () => {
      const x = state.scaleList[+li.dataset.i];
      if (own) { const j = own.indexOf(x.type); if (j >= 0) { if (own.length > 1) own.splice(j, 1); } else own.push(x.type); state.day.scales = { i: 0, done: {} }; }
      else x.on = !x.on;
      save(); drawEdit();
    });
    $('#se-done', el).onclick = () => { draw(); restartDrone(); };
  };
  draw();
}
function editFinger(D, i, after) {
  const n = D.notes[i], cur = D.chosen.result.states[i], ov = D.ovs[i];
  const strings = S.OPEN.map((o, s) => ({ s, ok: n.midi >= o && n.midi - o <= 26 }));
  let selS = ov && ov.s != null ? ov.s : cur.s;
  const sh = $('#sheet'); sh.className = 'sheet center'; sh.hidden = false;
  const draw = () => {
    sh.innerHTML = `<div class="box" role="dialog" aria-label="Edit fingering"><b style="font-size:20px">${esc(S.noteLabel(n))}</b>
      <div class="lbl">String</div><div class="row">${strings.map(x => `<button data-s="${x.s}" class="icon ${x.s === selS ? 'on' : ''}" ${x.ok ? '' : 'disabled'}>${S.STRINGS[x.s]}</button>`).join('')}</div>
      <div class="lbl">Finger</div><div class="row">${[0, 1, 2, 3, 4].map(f => `<button data-f="${f}" class="icon ${(ov ? ov.f === f && ov.s === selS : cur.f === f && cur.s === selS) ? 'on' : ''}" ${f === 0 && n.midi !== S.OPEN[selS] ? 'disabled' : ''}>${f}</button>`).join('')}</div>
      <div class="row"><button class="ghost" id="ef-reset">Automatic</button><span class="grow"></span><button id="ef-close">Close</button></div></div>`;
    $$('[data-s]', sh).forEach(b => b.onclick = () => { selS = +b.dataset.s; draw(); });
    $$('[data-f]', sh).forEach(b => b.onclick = () => { const all = state.fing.ov[D.skey] = state.fing.ov[D.skey] || {}; all[i] = { s: selS, f: +b.dataset.f }; sh.hidden = true; save(); after(); });
    $('#ef-reset', sh).onclick = () => { const all = state.fing.ov[D.skey]; if (all) { delete all[i]; if (!Object.keys(all).length) delete state.fing.ov[D.skey]; } sh.hidden = true; save(); after(); };
    $('#ef-close', sh).onclick = () => { sh.hidden = true; };
  };
  draw();
  sh.onclick = e => { if (e.target === sh) sh.hidden = true; };
}

/* ================= pieces ================= */
/* ================= finger work ================= */
// today's drill: the next in the rotation, unless you pick another
function fwDrill() { const d = state.day; if (!d.fwDrill) d.fwDrill = schedPick(schedState(), 'fingers').fw || 1; return d.fwDrill; }
function fwSummary(e) {
  const S = e.sets, mid = a => { a = a.filter(x => x != null).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
  if (e.drill === 1) { const v = mid(S.map(x => x.settle)); return v != null ? `settling ${v} ms` : `${S.length} sets`; }
  if (e.drill === 2) { const v = mid(S.map(x => x.sync)); return v != null ? `rhythm ${v}%` : `${S.length} sets`; }
  if (e.drill === 3) { const c = S.filter(x => x.ladder > 0).map(x => x.bpm); return c.length ? `clean up to ${Math.max(...c)} bpm` : `${S.length} sets, none clean yet`; }
  const v = mid(S.map(x => x.even)); return v != null ? `even ${v}%` : `${S.length} sets`;
}
function mountFingers(el, st) {
  const drill = fwDrill(), D = FW.DRILLS[drill], key = 'fw' + drill;
  const o = Object.assign({}, FW.DEF, state.fw.opts);
  // the crossings drill starts each day 8 below the ladder's best clean tempo
  if (drill === 4 && state.fw.maxClean && !state.day.fw4) { state.tempo.fw4 = Math.max(40, state.fw.maxClean - 8); state.day.fw4 = true; save(); }
  const bpmNow = () => state.tempo[key] || FW.TEMPO0[drill];
  const sets = (state.day.fwSets = state.day.fwSets || []);
  const seg = (k, vals, labels) => `<div><div class="lbl">${{ str: 'String', pos: 'Position', pat: 'Fingers', slur: 'Slur', rhy: 'Rhythm', cell: 'Pattern', pair: 'Strings' }[k]}</div><div class="seg-ctl" data-k="${k}">${vals.map((v, i) => `<button data-v="${v}" class="${String(o[k]) === String(v) ? 'on' : ''}">${labels ? labels[i] : v}</button>`).join('')}</div></div>`;
  const opts = () => {
    const pos = seg('pos', [1, 3], ['1st', '3rd']), str = seg('str', FW.STRINGS), pat = seg('pat', ['23', '12', '34'], ['2–3', '1–2', '3–4']);
    if (drill === 1) return str + pos + pat + seg('slur', [4, 8]);
    if (drill === 2) return str + pos + pat + seg('rhy', ['ls', 'sl', 'even'], ['Long–short', 'Short–long', 'Even']);
    if (drill === 3) return str + pos + pat + seg('cell', ['alt', 'sch'], ['Alternating', 'Schradieck']);
    return seg('pair', ['EA', 'AD', 'DG'], ['E–A', 'A–D', 'D–G']) + pat;
  };
  const last = state.fw.log.find(x => x.drill === drill && x.date !== state.day.date);
  el.innerHTML = `<div class="seg-ctl fw-drills" id="fw-d">${[1, 2, 3, 4].map(k => `<button data-v="${k}" class="${k === drill ? 'on' : ''}">${k} · ${FW.DRILLS[k].name}</button>`).join('')}</div>
    <p class="muted small" style="margin:10px 0 6px">${D.goal}</p>
    <div class="row fw-opts" style="gap:10px 14px;flex-wrap:wrap;align-items:flex-end">${opts()}</div>
    <div class="fw-score" id="fw-score"></div>
    <div id="fw-mic"></div>
    <div class="fw-res" id="fw-res"></div>
    <ol class="fw-sets" id="fw-sets"></ol>
    <p class="muted small" style="margin:6px 0 0">${D.metric}${last ? ` Last time (${new Date(last.date + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}): ${fwSummary(last)}.` : ''}</p>`;
  const drawScore = () => {
    const box = $('#fw-score', el), w = box.clientWidth || 700;
    try { ABCJS.renderAbc(box, FW.abcOf(drill, o), { responsive: 'resize', staffwidth: Math.max(300, w - 30), scale: w > 800 ? 1.2 : 1.05, add_classes: true, foregroundColor: 'currentColor', wrap: { minSpacing: 1.6, maxSpacing: 2.6, preferredMeasuresPerLine: 2 }, paddingtop: 4, paddingbottom: 4 }); }
    catch (e) { box.textContent = 'The pattern could not be drawn.'; }
  };
  drawScore();
  $$('#fw-d button', el).forEach(b => b.onclick = () => { const v = +b.dataset.v; if (v === drill) return; if (A.Metro.on && metroOwner === key) A.Metro.stop(); state.day.fwDrill = v; save(); render(); });
  $$('.fw-opts .seg-ctl', el).forEach(g => g.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const k = g.dataset.k; let v = b.dataset.v;
    if (k === 'pos' || k === 'slur') v = +v;
    o[k] = state.fw.opts[k] = v;
    if (k === 'pos') o.pat = state.fw.opts.pat = v === 1 ? '23' : '34';   // the usual shape in each position
    save();
    $('.fw-opts', el).innerHTML = opts(); $$('.fw-opts .seg-ctl', el).forEach(x => x.onclick = g.onclick);
    drawScore();
  });
  if (!A.Mic.running) micGate($('#fw-mic', el), () => {});
  const res = $('#fw-res', el);
  const idle = () => { res.innerHTML = `<p class="muted small" style="margin:0">Play when you’re ready, for as long as you like. Rest whenever you want: a pause of a couple of seconds scores the set you just played.</p>`; };
  const drawSets = () => {
    const mine = sets.filter(x => x.drill === drill);
    $('#fw-sets', el).innerHTML = mine.length < 2 ? '' : mine.slice(-6).map((R, i, a) => { const n = mine.length - a.length + i + 1, v = R.v || FW.verdict(R, [], R.opts, state.fw.base); return `<li><span class="muted">Set ${n} · ${R.bpm}</span> ${(R.v || v).chips.filter(c => c.label !== 'Tempo').map(c => `<span class="${c.cls}">${c.label} ${c.val}</span>`).join(' · ')}</li>`; }).join('');
  };
  const show = (R, v, n) => {
    res.innerHTML = `<div class="fw-head">Set ${n} <span class="muted">· ${R.bpm} bpm${R.metro ? '' : ' (metronome off)'}</span></div>
      <div class="fw-chips">${v.chips.map(c => `<span class="fw-m ${c.cls}"><span>${c.label}</span><b>${c.val}</b>${c.aim ? `<i>${esc(c.aim)}</i>` : ''}</span>`).join('')}</div>
      ${v.focus ? `<p class="fw-focus">${esc(v.focus)}</p>` : ''}
      ${v.tips.map(t => `<div class="fw-tip"><b>${esc(t.head)}</b> ${esc(t.how)}</div>`).join('')}
      ${v.acts.length ? `<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">${v.acts.map((a, i) => `<button class="ghost small" data-act="${i}">${esc(a.label)}</button>`).join('')}</div>` : ''}`;
    $$('[data-act]', res).forEach(b => b.onclick = () => {
      const a = v.acts[+b.dataset.act];
      if (a.bpm) { state.tempo[key] = a.bpm; if (A.Metro.on && metroOwner === key) A.Metro.bpm = a.bpm; const mp = $('#p-metro'); if (mp && mp._redraw) mp._redraw(); save(); b.remove(); toast(`Metronome ${a.bpm}`); }
      if (a.set) { Object.assign(state.fw.opts, a.set); save(); render(); }
    });
  };
  if (sets.some(x => x.drill === drill)) { const mine = sets.filter(x => x.drill === drill), R = mine[mine.length - 1]; show(R, R.v || FW.verdict(R, mine.slice(0, -1), R.opts, state.fw.base), mine.length); } else idle();
  drawSets();
  // sets: start after 0.3 s of playing, end after 2 s of quiet
  const S = { on: false, buf: [], lastT: 0, lastV: 0, firstV: 0, beats: [] };
  const voicedF = d => d.midi != null && d.rms > A.Mic.thresh * 1.6;
  const finish = () => {
    const frames = S.buf.filter(x => x.t <= S.lastV + 0.15); S.on = false; S.buf = []; S.firstV = 0;
    for (const b of A.Metro.beatLog) if (!S.beats.includes(b.t)) S.beats.push(b.t);
    const n = sets.filter(x => x.drill === drill).length + 1;
    if (frames.length < 2 || frames[frames.length - 1].t - frames[0].t < 3) { res.innerHTML = `<p class="muted small" style="margin:0">That was too short to score. Sets of ten seconds or more give a useful reading.</p>`; return; }
    const metro = A.Metro.on && metroOwner === key, bpm = metro ? A.Metro.bpm : bpmNow();
    // beats as the mic would hear them (the metronome's own times plus the mic's delay), to tell long–short from short–long
    const lagS = A.Mic.lag ? A.Mic.lag() : 0, beats = metro ? S.beats.map(t => t + lagS) : null;
    const R = FW.scoreSet(frames, drill, o, bpm, beats);
    if (!R) { res.innerHTML = `<p class="muted small" style="margin:0">Not enough of the pattern heard to score that set. Check the string and fingers above match what you’re playing.</p>`; return; }
    R.metro = metro;
    state.fw.base = state.fw.base || {};
    const v = FW.verdict(R, sets.filter(x => x.drill === drill), o, state.fw.base);
    // settling: this set joins your usual for the string (judged against the usual before it)
    if (drill === 1 && R.settle != null) { const k = FW.baseKey(o); state.fw.base[k] = (state.fw.base[k] || []).concat(R.settle).slice(-12); }
    if (drill === 3) {
      const L = FW.ladder(R, metro ? bpm : null), nb = clamp(bpm + L.d, 30, 300);
      R.ladder = L.d; if (L.clean) state.fw.maxClean = Math.max(state.fw.maxClean || 0, bpm);
      if (L.d) { state.tempo[key] = nb; if (metro) A.Metro.bpm = nb; const mp = $('#p-metro'); if (mp && mp._redraw) mp._redraw(); }
      v.focus = L.d > 0 ? `Clean set: up to ${nb} bpm.` : L.d < 0 ? `Back to ${nb} bpm while the strokes reconnect.` : `Holding at ${bpm} bpm until the set below is clean.`;
      v.acts = v.acts.filter(a => !a.bpm || L.d === 0);
    }
    R.v = v;
    sets.push(R);
    let lg = state.fw.log.find(x => x.date === state.day.date && x.drill === drill);
    if (!lg) { lg = { date: state.day.date, drill, sets: [] }; state.fw.log.unshift(lg); state.fw.log = state.fw.log.slice(0, 60); }
    lg.sets.push({ bpm: R.bpm, played: R.played, settle: R.settle, slowest: R.slowest && R.slowest.p, sync: R.sync, ratio: R.ratio, duty: R.duty, even: R.even, inTune: R.inTune, ladder: R.ladder, opts: R.opts });
    save(); show(R, v, n); drawSets();
  };
  const loop = setInterval(() => {
    if (!A.Mic.running) return;
    const fresh = []; for (let i = live.length - 1; i >= 0 && live[i].t > S.lastT; i--) fresh.push(live[i]);
    fresh.reverse(); if (fresh.length) S.lastT = fresh[fresh.length - 1].t;
    for (const d of fresh) {
      const v = voicedF(d);
      if (S.on) { S.buf.push(d); if (v) S.lastV = d.t; continue; }
      if (v) {
        if (!S.firstV || d.t - S.lastV > 0.3) S.firstV = d.t;
        S.lastV = d.t;
        if (d.t - S.firstV >= 0.3) { S.on = true; S.beats = []; S.buf = live.filter(x => x.t >= S.firstV - 0.1 && x.t <= d.t); res.innerHTML = `<p class="muted small" style="margin:0">Set ${sets.filter(x => x.drill === drill).length + 1} · listening…</p>`; }
      }
    }
    if (S.on) for (const b of A.Metro.beatLog) if (b.t >= S.firstV - 2 && !S.beats.includes(b.t)) S.beats.push(b.t);
    if (S.on && (A.getCtx().currentTime - S.lastV > 2 || S.buf.length > 60 * 240)) finish();
  }, 100);
  cleanup.push(() => clearInterval(loop));
}
/* Pieces: your own notes for the section, kept from day to day. Add with the button (or Enter), tap a note to change
   it, × to remove it (with a moment to undo). What you're typing survives a switch to another app. */
const noteDraft = {};
function mountPieces(el, st) {
  const notes = () => (state.pieceNotes[st.id] = state.pieceNotes[st.id] || []);
  let editId = null, adding = !!noteDraft[st.id];
  const box = (val, label) => `<textarea class="note-in" rows="2" maxlength="600" aria-label="Note" placeholder="e.g. Bars 24–32: slow the shift, listen for the C♯">${esc(val)}</textarea>
    <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Cancel</button><button class="primary" data-ok>${label}</button></div>`;
  const draw = () => {
    const list = notes();
    el.innerHTML = `<h3>Notes</h3>
      ${list.length ? `<ol class="notes">${list.map(n => n.id === editId ? `<li class="editing">${box(n.text, 'Save')}</li>`
        : `<li><button class="tx" data-edit="${n.id}" title="Tap to change">${esc(n.text)}</button><button class="icon ghost" data-del="${n.id}" aria-label="Remove this note">✕</button></li>`).join('')}</ol>`
        : adding ? '' : '<p class="muted" style="margin:0 0 10px">Nothing here yet. Add what you’re working on: a passage, a bowing, something your teacher said.</p>'}
      ${adding ? `<div class="note-new">${box(noteDraft[st.id] || '', 'Add')}</div>` : editId ? '' : '<button class="primary" id="nt-add">+ Add note</button>'}`;
    const add = $('#nt-add', el); if (add) add.onclick = () => { adding = true; editId = null; draw(); };
    $$('[data-edit]', el).forEach(b => b.onclick = () => { editId = b.dataset.edit; adding = false; draw(); });
    $$('[data-del]', el).forEach(b => b.onclick = () => {
      const i = list.findIndex(n => n.id === b.dataset.del); if (i < 0) return;
      const [gone] = list.splice(i, 1); save(); draw();
      toast('Note removed.', { label: 'Undo', fn: () => { list.splice(Math.min(i, list.length), 0, gone); save(); if (el.isConnected) draw(); else render(); } });
    });
    const inp = $('.note-in', el); if (!inp) return;
    const close = () => { if (adding) delete noteDraft[st.id]; adding = false; editId = null; draw(); };
    const ok = () => {
      const t = inp.value.trim();
      if (adding) { if (!t) { close(); return; } list.push({ id: uid(), text: t }); delete noteDraft[st.id]; save(); draw(); return; }   // stays open for the next one
      const n = list.find(q => q.id === editId); if (n && t) { n.text = t; save(); } close();
    };
    inp.oninput = () => { if (adding) noteDraft[st.id] = inp.value; };
    inp.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ok(); } if (e.key === 'Escape') close(); };
    $('[data-ok]', el).onclick = ok; $('[data-x]', el).onclick = close;
    inp.focus({ preventScroll: true }); inp.setSelectionRange(inp.value.length, inp.value.length); inp.scrollIntoView({ block: 'nearest' });
  };
  draw();
}

/* ================= full tool screens ================= */
function vTunerTool(c) { c.innerHTML = '<div class="hero"><div id="tune"></div></div>'; mountTuner($('#tune')); }
function vDroneTool(c) {
  c.innerHTML = '<div class="panel" id="p" style="max-width:640px;width:100%;margin:auto"></div>'; c.style.justifyContent = 'center';
  mountDrone($('#p'), { key: 'tool', adv: true, get: () => state.droneNote.tool != null ? state.droneNote.tool : 2, set: v => { state.droneNote.tool = v; save(); } });
}
function vMetroTool(c) { c.innerHTML = '<div class="panel" id="p" style="max-width:640px;width:100%;margin:auto"></div>'; c.style.justifyContent = 'center'; mountMetro($('#p'), { key: 'tool', def: 80 }); }
function vTraceTool(c) {
  c.innerHTML = '<div class="panel" id="p"></div>';
  const h = Math.max(260, c.clientHeight - 150);
  mountTrace($('#p'), { full: true, keyPick: true, lanes: () => state.ui.traceKey, height: h });
}
function vScalesTool(c) {
  const b = state.ui.browse;
  let opts = false;
  const draw = () => {
    const minor = S.TYPES[b.type].minor, keys = minor ? MIN_KEYS : MAJ_KEYS;
    if (!keys.includes(b.tonic)) b.tonic = S.bestSpelling(b.tonic, minor);
    if (!keys.includes(b.tonic)) b.tonic = keys[0];
    const D = getScale(b.tonic, b.type, b.oct, b.start);
    c.innerHTML = `<div class="panel"><button class="icon ghost more" aria-label="Options">${I.more}</button>
      <div class="row" style="padding-right:48px"><select id="bw-key" aria-label="Key">${keys.map(k => `<option value="${k}" ${k === b.tonic ? 'selected' : ''}>${S.prettyName(k)}</option>`).join('')}</select>
      <select id="bw-type" aria-label="Scale type">${Object.keys(S.TYPES).map(t => `<option value="${t}" ${t === b.type ? 'selected' : ''}>${S.TYPES[t].label}</option>`).join('')}</select>
      <button id="bw-play">Play</button></div>
      <div class="score" id="bw-score" style="margin-top:10px"></div>${opts ? scaleOptions(D) : ''}</div>`;
    drawScore($('#bw-score', c), D, draw);
    $('.more', c).onclick = () => { opts = !opts; draw(); };
    $('#bw-key', c).onchange = e => { b.tonic = e.target.value; b.start = null; save(); draw(); };
    $('#bw-type', c).onchange = e => { b.type = e.target.value; b.tonic = S.bestSpelling(b.tonic, S.TYPES[b.type].minor); b.start = null; save(); draw(); };
    $('#bw-play', c).onclick = () => { A.stopNotes(); const t0 = A.getCtx().currentTime + 0.1, dur = 0.42; D.notes.forEach((n, i) => A.playNote(n.midi, t0 + i * dur, dur * (i === D.notes.length - 1 ? 3 : 0.92), state.settings.timbre)); };
    if (opts) bindScaleOptions(c, D, (k, v) => { if (k === 'oct') { b.oct = v; b.start = null; } if (k === 'start') b.start = v; save(); draw(); });
  };
  draw();
}

/* ================= edit routine ================= */
let editPlan = null;   // the id of the session being edited (today's, unless another was picked)
// minutes in a day: steps that alternate count once (the longest of their group)
function dayTotal(steps) { const g = {}; let t = 0; for (const s of steps) { if (s.alt) g[s.alt] = Math.max(g[s.alt] || 0, s.min); else t += s.min; } return t + Object.values(g).reduce((a, b) => a + b, 0); }
function vEdit(c) {
  const x = sessById(editPlan) || sess(), steps = x.steps, today = x === sess();
  c.innerHTML = `<div style="max-width:900px;width:100%;margin:0 auto;display:grid;gap:12px">
    ${state.sessions.length > 1 ? `<div class="seg-ctl" id="ed-plan" style="justify-self:start">${state.sessions.map(q => `<button data-v="${q.id}" class="${q === x ? 'on' : ''}">${esc(q.name)}</button>`).join('')}</div>` : ''}
    <div class="row"><input type="text" id="ed-name" value="${esc(x.name)}" maxlength="40" aria-label="Session name" style="flex:1 1 200px">${dayPick(x)}</div>
    <div class="row"><span class="grow muted">Total <b id="ed-total">${fmtMin(dayTotal(steps))}</b></span><button id="ed-add">Add step</button><button class="primary" id="ed-done">Done</button></div>
    <ol class="editlist">${steps.map((s, i) => `<li data-i="${i}">
      <input type="text" value="${esc(s.name)}" data-f="name" aria-label="Step name">
      <input type="number" min="1" max="240" value="${s.min}" data-f="min" aria-label="Minutes">
      <select data-f="kind" aria-label="Type of step">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}" ${k === s.kind ? 'selected' : ''}>${v.label}</option>`).join('')}</select>
      <span class="row acts" style="gap:4px"><button class="icon" data-mv="-1" aria-label="Move up">↑</button><button class="icon" data-mv="1" aria-label="Move down">↓</button><button class="icon" data-del aria-label="Delete">✕</button></span>
      <input type="text" value="${esc(s.note || '')}" data-f="note" placeholder="Optional note shown during this step" style="grid-column:1/-1" aria-label="Note">
      ${s.alt && steps.filter(x => x.alt === s.alt).length > 1 ? `<div class="muted small" style="grid-column:1/-1">Alternates day by day with ${steps.filter(x => x.alt === s.alt && x !== s).map(x => esc(x.name)).join(', ')} <button class="ghost small" data-unalt>Stop alternating</button></div>` : ''}
    </li>`).join('')}</ol>
    <button class="ghost" id="ed-sess" style="justify-self:start">All sessions, and new ones from a preset</button></div>`;
  bindDayPick(c);
  // moving or removing steps keeps your place in today's session
  const keepPlace = fn => { const cur = curStep(); fn(); if (today) state.day.idx = Math.max(0, state.steps.indexOf(cur)); save(); render(); };
  $$('.editlist li', c).forEach(li => {
    const i = +li.dataset.i;
    $$('[data-f]', li).forEach(inp => inp.onchange = () => { const f = inp.dataset.f; steps[i][f] = f === 'min' ? Math.max(1, +inp.value || 1) : inp.value; if (f === 'kind') {
        // a step shared with another session becomes its own when it turns into something else
        if (state.sessions.some(q => q !== x && q.steps.some(z => z.id === steps[i].id))) steps[i].id = uid();
        ['scaleTypes', 'split', 'alt', 'onePiece', 'otherPieces'].forEach(k => delete steps[i][k]); delete state.stepTools[steps[i].id];
      } save(); $('#ed-total').textContent = fmtMin(dayTotal(steps)); });
    const ua = $('[data-unalt]', li); if (ua) ua.onclick = () => { const g = steps[i].alt; steps.filter(x => x.alt === g).forEach(x => delete x.alt); save(); render(); };
    $$('[data-mv]', li).forEach(b => b.onclick = () => { const j = i + +b.dataset.mv; if (j < 0 || j >= steps.length) return; keepPlace(() => { [steps[i], steps[j]] = [steps[j], steps[i]]; }); });
    $('[data-del]', li).onclick = () => { if (!twoTap('del' + i, 'Tap ✕ again to delete')) return; keepPlace(() => steps.splice(i, 1)); };
  });
  $$('#ed-plan button', c).forEach(b => b.onclick = () => { editPlan = b.dataset.v; render(); });
  $('#ed-name').onchange = e => { x.name = e.target.value.trim() || x.name; save(); render(); };
  $('#ed-sess').onclick = () => go('sessions');
  $('#ed-add').onclick = () => { steps.push({ id: uid(), name: 'New step', min: 10, kind: 'plain', note: '' }); save(); render(); };
  $('#ed-done').onclick = () => { editPlan = null; go('practice'); };
}
/* ================= sessions ================= */
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], WEEK = [1, 2, 3, 4, 5, 6, 0];
// the weekdays a session is used on automatically; the main one covers every day no other session claims
function dayPick(x) {
  if (x === mainSess()) return '<span class="muted small">Used on every day no other session has</span>';
  return `<div class="days" data-s="${x.id}" role="group" aria-label="Used automatically on">${WEEK.map(d => `<button data-d="${d}" class="${x.days.includes(d) ? 'on' : ''}" aria-pressed="${x.days.includes(d)}" aria-label="${DAY_NAMES[d]}">${DAY_NAMES[d].slice(0, 2)}</button>`).join('')}</div>`;
}
function bindDayPick(root) {
  $$('.days', root).forEach(g => g.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = +b.dataset.d, x = sessById(g.dataset.s), had = x.days.includes(d);
    state.sessions.forEach(q => { q.days = q.days.filter(v => v !== d); }); if (!had) x.days.push(d);
    save(); render();
  });
}
const whenText = x => x === mainSess() ? 'Every other day' : x.days.length ? WEEK.filter(d => x.days.includes(d)).map(d => DAY_NAMES[d] + 's').join(', ') : 'Only when you pick it';
function vSessions(c) {
  let making = state.ui.newSess === true;
  c.innerHTML = `<div style="max-width:900px;width:100%;margin:0 auto;display:grid;gap:14px">
    <p class="muted" style="margin:0">Keep a session for each kind of day. Sections of the same kind share their time, tempos and notes between sessions, so you can switch part-way through.</p>
    ${state.sessions.map(x => `<div class="panel sess"><div class="row"><b class="grow" style="font-size:19px">${esc(x.name)}</b><span class="muted">${fmtMin(dayTotal(x.steps))}</span></div>
      <div class="muted small" style="margin:4px 0 10px">${x.steps.map(q => `${esc(q.name)} ${q.min}`).join(' · ') || 'No steps yet'}</div>
      <div class="row" style="margin-bottom:10px">${dayPick(x)}</div>
      <div class="row">${x === sess() ? '<span class="muted small" style="padding:0 6px">In use today ✓</span>' : `<button data-use="${x.id}">Use today</button>`}
        <button class="ghost" data-ed="${x.id}">Edit</button><button class="ghost" data-copy="${x.id}">Copy</button>
        ${x === mainSess() ? '' : `<button class="ghost" data-main="${x.id}">Make main</button><button class="ghost" data-rm="${x.id}">Delete</button>`}</div></div>`).join('')}
    ${making ? '<div class="panel" id="ss-new"></div>' : '<button class="primary" id="ss-add" style="justify-self:start">+ New session</button>'}</div>`;
  bindDayPick(c);
  const setMaking = v => { state.ui.newSess = v; render(); };
  $$('[data-use]', c).forEach(b => b.onclick = () => { stopStepAudio(); setPlan(b.dataset.use); go('practice'); });
  $$('[data-ed]', c).forEach(b => b.onclick = () => { editPlan = b.dataset.ed; go('edit'); });
  $$('[data-copy]', c).forEach(b => b.onclick = () => { const x = sessById(b.dataset.copy); state.sessions.push({ id: uid(), name: x.name + ' copy', days: [], steps: x.steps.map(q => ({ ...q, ...(q.scaleTypes ? { scaleTypes: q.scaleTypes.slice() } : {}) })) }); save(); render(); });
  $$('[data-main]', c).forEach(b => b.onclick = () => { const x = sessById(b.dataset.main); state.mainSession = x.id; x.days = []; save(); render(); });
  $$('[data-rm]', c).forEach(b => b.onclick = () => {
    if (!twoTap('rm' + b.dataset.rm, 'Tap Delete again to remove this session')) return;
    if (sess().id === b.dataset.rm) { stopStepAudio(); setPlan(state.mainSession); }
    state.sessions = state.sessions.filter(q => q.id !== b.dataset.rm); save(); render();
  });
  const add = $('#ss-add', c); if (add) add.onclick = () => setMaking(true);
  const nw = $('#ss-new', c);
  if (nw) {
    presetPicker(nw, { level: state.settings.level || 'mid', min: 30, ok: 'Add session', cancel: () => setMaking(false), done: (level, min) => {
      state.sessions.push({ id: uid(), name: fmtMin(min).replace(' min', ' minutes'), days: [], steps: adoptIds(Presets.build(level, min)) });
      setMaking(false); save(); toast('Session added. Pick its days, or use it any time.');
    } });
    nw.scrollIntoView({ block: 'nearest' });
  }
}
// choose a level and a length, and see the routine that makes
function presetPicker(el, o) {
  let level = o.level, min = o.min;
  const draw = () => {
    const L = Presets.LEVELS[level], steps = Presets.build(level, min), seen = new Set();
    el.innerHTML = `<div class="lbl">Level</div><div class="levels">${Object.entries(Presets.LEVELS).map(([k, v]) => `<button data-l="${k}" class="${k === level ? 'on' : ''}" aria-pressed="${k === level}"><b>${v.name}</b><span>${v.sub}</span></button>`).join('')}</div>
      <div class="lbl" style="margin-top:16px">Time to practise</div><div class="seg-ctl" id="pp-t">${Presets.TIMES.map(t => `<button data-v="${t}" class="${t === min ? 'on' : ''}">${fmtMin(t)}</button>`).join('')}</div>
      <ol class="pp-steps">${steps.map(s => { if (s.alt && seen.has(s.alt)) return ''; seen.add(s.alt || s); const both = s.alt ? steps.filter(q => q.alt === s.alt).map(q => q.name) : [s.name]; return `<li><span>${both.map(esc).join(' or ')}${both.length > 1 ? ' <span class="muted small">(taking turns)</span>' : ''}</span><span class="muted">${s.min} min</span></li>`; }).join('')}</ol>
      <div class="row"><button class="primary" id="pp-ok" style="min-height:52px;padding:0 26px">${o.ok}</button>${o.cancel ? '<button class="ghost" id="pp-x">Cancel</button>' : ''}<span class="muted small">You can change any of it later.</span></div>`;
    $$('[data-l]', el).forEach(b => b.onclick = () => { level = b.dataset.l; draw(); });
    $('#pp-t', el).onclick = e => { const b = e.target.closest('button'); if (b) { min = +b.dataset.v; draw(); } };
    $('#pp-ok', el).onclick = () => o.done(level, min, L);
    const x = $('#pp-x', el); if (x) x.onclick = o.cancel;
  };
  draw();
}
// the first time the app is opened on a device
function vWelcome(c) {
  c.innerHTML = `<div style="max-width:820px;width:100%;margin:auto;display:grid;gap:16px;padding:8px 0 24px">
    <div><h1 style="font-size:clamp(30px,4.5vw,44px);margin:0">Practice Room</h1>
      <p class="muted" style="margin:6px 0 0">A guided violin practice, one section at a time, that listens to your tuning, tone and rhythm. Pick a starting point.</p></div>
    <div class="panel" id="wl-p"></div>
    <p class="muted small" style="margin:0">The microphone is used only to hear you play. Sound is never sent anywhere, and your practice record stays on this device.</p>
    <div class="row"><button class="ghost small" id="wl-restore">I have a backup from another device</button><input type="file" id="wl-file" accept=".json,application/json" hidden></div></div>`;
  presetPicker($('#wl-p', c), { level: 'mid', min: 45, ok: 'Start', done: (level, min, L) => {
    state.sessions = [{ id: 'main', name: 'My routine', days: [], steps: Presets.build(level, min).map(s => ({ id: uid(), ...s })) }];
    state.mainSession = 'main';
    Object.assign(state.settings, { level, tol: L.tol, baseTarget: L.target });
    state.scaleList.forEach(x => { x.oct = x.type === 'chromatic' ? 1 : L.oct; x.on = L.scales.includes(x.type); });
    state.sight.grade = L.sight;
    delete state.needSetup;
    state.day = null; ensureDay(); saveNow(); go('practice');
  } });
  $('#wl-restore', c).onclick = () => $('#wl-file', c).click();
  $('#wl-file', c).onchange = e => { const f = e.target.files[0]; if (f) f.text().then(restoreBackup); };
}
// replace everything on this device with a backup, then start again from it
function restoreBackup(txt) {
  try {
    const o = JSON.parse(txt); if (!o || !(o.steps || o.routine || (Array.isArray(o.sessions) && o.sessions.length))) throw 0;
    localStorage.setItem(KEY, JSON.stringify(o));
    clearTimeout(saveT); saveNow = () => {};   // leaving the page saves: that must not put the old data back
    location.reload();
  } catch (e) { toast('That backup could not be read'); }
}
let tapKey = null, tapT = 0;
function twoTap(k, msg) { if (tapKey === k && Date.now() - tapT < 3000) { tapKey = null; return true; } tapKey = k; tapT = Date.now(); toast(msg); return false; }

/* ================= settings ================= */
function vSettings(c) {
  const s = state.settings;
  const seg = (id, opts, val) => `<div class="seg-ctl" id="${id}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(v) === String(val) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  c.innerHTML = `<div style="max-width:760px;width:100%;margin:0 auto;display:grid;gap:14px">
    <div class="panel"><div class="row"><span class="grow">Appearance</span>${seg('st-theme', [['dark', 'Dark'], ['light', 'Light'], ['system', 'Match device']], s.theme)}</div></div>
    <div class="panel"><div class="row"><span class="grow">Key of the week</span><select id="st-kow">${MAJ_KEYS.map(k => `<option value="${k}" ${k === s.keyOfWeek ? 'selected' : ''}>${S.prettyName(k)}</option>`).join('')}</select></div></div>
    <div class="panel"><div class="row"><span class="grow">Reference pitch A</span><select id="st-a">${[438, 439, 440, 441, 442, 443, 444].map(v => `<option ${v === s.aRef ? 'selected' : ''}>${v}</option>`).join('')}</select><span class="muted">Hz</span></div></div>
    <div class="panel"><div class="row"><span class="grow">Check run margin<div class="muted small">How close each note has to land in the untimed scale runs.</div></span>${seg('st-tol', [[12, '12¢'], [15, '15¢'], [20, '20¢']], TOL())}</div></div>
    <div class="panel"><div class="row"><span class="grow">Listen first in scale runs<div class="muted small">During a timed run your pitch line and the note colours stay hidden; the whole run appears when it ends.</div></span>${seg('st-lf', [['1', 'On'], ['0', 'Off']], s.listenFirst === false ? '0' : '1')}</div></div>
    <div class="panel"><div class="row"><span class="grow">Full screen on first tap<div class="muted small">Hides the browser toolbar when you start. The corners button in the top bar switches it on and off any time.</div></span>${seg('st-full', [['1', 'On'], ['0', 'Off']], s.autoFull ? '1' : '0')}</div></div>
    <details class="panel"><summary style="cursor:pointer;min-height:32px">More settings</summary><div style="display:grid;gap:16px;margin-top:12px">
      <div class="row"><span class="grow">A new practice day starts at</span><select id="st-day">${[0, 1, 2, 3, 4, 5, 6].map(v => `<option value="${v}" ${v === s.dayStart ? 'selected' : ''}>${String(v).padStart(2, '0')}:00</option>`).join('')}</select></div>
      <div><div class="row"><span class="grow">Cancel the drone from the microphone (experimental)</span>${seg('st-aec', [[0, 'Off'], [1, 'On']], s.aec ? 1 : 0)}</div>
        <p class="muted small" style="margin:6px 0 0">If the drone plays through the speaker, the microphone hears it too. Earbuds work best; this uses the browser’s echo cancellation instead.</p></div>
      <div class="row"><button id="st-restart">Restart today from the tune-up</button></div>
      <div><b>Backup</b><p class="muted small" style="margin:4px 0 8px">Everything is stored on this device only.</p>
        <div class="row"><button id="st-copy">Copy backup</button><button id="st-dl">Download backup</button><button id="st-pick">Restore from file</button><input type="file" id="st-file" accept=".json,application/json" hidden></div>
        <textarea id="st-text" placeholder="Or paste backup text here" style="margin-top:8px"></textarea><button id="st-restore" style="margin-top:8px">Restore pasted backup</button></div>
      <p class="muted small" style="margin:0">Cello drone samples: VSCO 2 Community Edition (public domain, CC0).</p>
      <div><b>Recent days</b>${state.history.length ? `<ol class="mlist">${state.history.slice(0, 10).map(h => `<li style="grid-template-columns:minmax(0,1fr) auto;cursor:default"><span>${esc(new Date(h.date + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }))} · ${h.steps.filter(x => x.done).length}/${h.steps.length} sections</span><span class="t">${fmt(h.steps.reduce((a, x) => a + x.el, 0))}</span></li>`).join('')}</ol>` : '<p class="muted small">Finished days appear here.</p>'}</div>
    </div></details></div>`;
  const segOn = (id, fn) => { $('#' + id).onclick = e => { const b = e.target.closest('button'); if (b) { fn(b.dataset.v); save(); render(); } }; };
  segOn('st-theme', v => { s.theme = v; applyTheme(); });
  segOn('st-full', v => { s.autoFull = v === '1'; });
  segOn('st-tol', v => { s.tol = +v; });
  segOn('st-lf', v => { s.listenFirst = v === '1'; });
  segOn('st-aec', v => { s.aec = v === '1'; A.Mic.restart(s.aec).catch(() => {}); });
  $('#st-kow').onchange = e => { s.keyOfWeek = e.target.value; state.day.scales = { i: 0, done: {} }; state.day.svSc = null; state.day.coreReview = null; state.day.svDrill = null; save(); };
  $('#st-a').onchange = e => { s.aRef = +e.target.value; A.setARef(s.aRef); save(); };
  $('#st-day').onchange = e => { s.dayStart = +e.target.value; save(); };
  $('#st-restart').onclick = () => { if (!twoTap('restart', 'Tap again to restart today')) return; pauseTimer(); stopStepAudio(); const o = state.day; state.day = null; ensureDay(); ['plan', 'alt', 'svPat', 'coreAB', 'coreReview', 'fwDrill', 'bow', 'svDrill'].forEach(k => { if (o[k] != null) state.day[k] = o[k]; }); save(); go('practice'); };
  const dump = () => JSON.stringify(state);
  $('#st-copy').onclick = async () => { try { await navigator.clipboard.writeText(dump()); toast('Backup copied'); } catch (e) { $('#st-text').value = dump(); toast('Copy the text from the box'); } };
  $('#st-dl').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([dump()], { type: 'application/json' })); a.download = 'practice-room-backup-' + dayKey() + '.json'; a.click(); };
  $('#st-pick').onclick = () => $('#st-file').click();
  const restore = restoreBackup;
  $('#st-file').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(restore); };
  $('#st-restore').onclick = () => restore($('#st-text').value);
}

/* ================= boot ================= */
ensureDay(); checkAway();
if (!sessById(state.day.plan)) setPlan(planFor());
pickAlts();
if (!state.day.svPat) schedPlan();
go(location.hash.slice(1) || 'practice');
if (loadTrouble) toast('Saved practice data on this device could not be read. A copy has been kept; a backup can be restored in Settings.');
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__app = { state, go, render, live, devShade, colors, scaleItems, getScale, beamAbc, scoreScaleRun, despike, get paGuide() { return paGuide; }, quiet, editTime, openMenu };
}
