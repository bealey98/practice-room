/* Practice Room: The practice day and its timer. */
'use strict';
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
// Saturday's vibrato and sight-reading time goes to the piece. Done once, and not in the middle of a day that has used
// the old session, so that day's record keeps all of its sections.
function lighterSaturday() {
  if (state.satPieceV) return;
  const d = state.day, x = sessById('sat');
  if (d && d.plan === 'sat' && Object.values(d.prog).some(p => p.el > 0 || p.done)) return;
  const pc = x && x.steps.find(q => q.kind === 'pieces'), gone = pc ? x.steps.filter(q => q.kind === 'vibrato' || q.kind === 'sight') : [];
  if (gone.length) { pc.min += gone.reduce((a, q) => a + q.min, 0); x.steps = x.steps.filter(q => !gone.includes(q)); }
  state.satPieceV = 1; save();
}
// Trills (5) and vibrato (5) together take turns with finger work (10). Done once, keeping your place in the day.
function pairTrills() {
  if (state.trillV) return;
  const R = mainSess().steps, by = k => R.find(x => x.kind === k && x.alt === 'vib'), v = by('vibrato'), f = by('fingers'), t = R.find(x => x.kind === 'basic' && /trill/i.test(x.name));
  if (v && f && t) {
    const cur = state.day && curStep();
    t.min = v.min = 5; f.min = 10; t.withId = v.id;
    if (cur) { const i = state.steps.findIndex(x => x.id === cur.id); state.day.idx = Math.max(0, i >= 0 ? i : state.steps.findIndex(x => !prog(x.id).done)); }
  }
  state.trillV = 1; save();
}
// Shifting takes over from trills, before vibrato. Done once, and not on a day when trills have already been played.
function shiftForTrills() {
  if (state.shiftV) return;
  const R = mainSess().steps, i = R.findIndex(x => x.kind === 'basic' && x.withId && /trill/i.test(x.name)), t = R[i], p = t && state.day && state.day.prog[t.id];
  if (p && (p.el > 0 || p.done)) return;
  if (t) R[i] = { id: uid(), name: 'Shifting', min: t.min, kind: 'shift', note: '', withId: t.withId };
  state.shiftV = 1; save();
}
// Shifting gets a ten-minute block, taking turns with finger work. Vibrato joins it every other time, and on those days
// the études are five minutes shorter, so every day is as long as before. Done once, and not on a day that has already
// used either of them.
function longerShifting() {
  if (state.shiftLongV || !state.shiftV) return;
  const R = mainSess().steps, v = R.find(x => x.kind === 'vibrato' && x.alt === 'vib'), sh = v && R.find(x => x.kind === 'shift' && x.withId === v.id), et = R.find(x => x.kind === 'study');
  const d = state.day, used = x => { const p = d && x && d.prog[x.id]; return !!p && (p.el > 0 || p.done); };
  if (used(sh) || used(v)) return;
  if (sh) {
    const cur = d && curStep();
    Object.assign(sh, { min: sh.min + v.min, alt: 'vib' }); delete sh.withId; delete v.alt; Object.assign(v, { withId: sh.id, every: 2 });
    if (et && et.min > v.min + 5) et.less = { withId: v.id, by: v.min };
    for (const o of [state.altLast, d && d.alt]) if (o && o.vib === v.id) o.vib = sh.id;
    (state.withLast = state.withLast || {})[v.id] = true;   // the last one had vibrato, so the next is shifting alone
    if (d) { pickAlts(); d.idx = Math.max(0, cur ? state.steps.findIndex(x => x.id === cur.id) : 0); }
  }
  state.shiftLongV = 1; save();
}
// Two minutes of physical warm-up at the start of every session, straight after tuning. Done once, and not in the middle
// of a day that's already under way.
function warmUpFirst() {
  if (state.warmV) return;
  const d = state.day; if (d && Object.values(d.prog).some(p => p.el > 0 || p.done)) return;
  for (const s of state.sessions) if (s.steps.length && !s.steps.some(x => x.kind === 'warm')) s.steps.unshift({ id: uid(), name: 'Warm-up', min: 2, kind: 'warm', note: '' });
  if (d) d.idx = 0;
  state.warmV = 1; save();
}
function ensureDay() {
  const k = dayKey();
  if (state.day && state.day.date === k) return false;
  if (state.day) {
    pauseTimer(state.day.lastSeen);
    const rec = state.steps.map(s => ({ name: s.name, min: s.min, el: Math.round((state.day.prog[s.id] || {}).el || 0), done: !!(state.day.prog[s.id] || {}).done }));
    if (rec.some(r => r.el > 0 || r.done)) { state.history.unshift({ date: state.day.date, session: sess().name, steps: rec }); state.history = state.history.slice(0, 120); logEvent('day', { session: sess().name, steps: rec }); }
  }
  const prev = state.day, prevSteps = prev ? sess().steps : [], did = kind => { if (!prev || !prev.prog) return false; return prevSteps.some(s => s.kind === kind && prev.prog[s.id] && prev.prog[s.id].el > 60); };
  if (prev) {
    schedCommit(prev, did);
    if (prev.shift && prev.shift.a.key && did('shift')) state.shift = SH.advance(state.shift, prev.shift);
    // one that comes every other time: was it in, the last time its partner was practised?
    for (const x of prevSteps) { const p = x.every && partnerOf(prevSteps, x); if (p && prev.prog[p.id] && prev.prog[p.id].el > 60) (state.withLast = state.withLast || {})[x.id] = !!(prev.withIn || {})[x.id] || !!(prev.prog[x.id] && prev.prog[x.id].el > 60); }
    // an alternating section only gives up its turn once it has been practised
    for (const g of altGroups(prevSteps)) { const id = (prev.alt || {})[g]; if (id && prev.prog[id] && prev.prog[id].el > 60) (state.altLast = state.altLast || {})[g] = id; }
  }
  state.day = null; lighterSaturday(); shiftForTrills(); longerShifting(); warmUpFirst();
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
  if (curStep() && curStep().kind === 'warm') return;   // (no violin in the warm-up, so a sound isn't playing)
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
  if (!d || !d.running || document.visibilityState !== 'visible' || now - quiet.ev > 3000 || curStep() && curStep().kind === 'warm') return;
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
