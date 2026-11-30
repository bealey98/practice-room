/* Practice Room: routine runner + tools. State lives in localStorage on this device. */
{
'use strict';
const S = window.Scales, A = window.Audio2;
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ================= data ================= */
const KEY = 'practice-room.v1';
const TOOLS = { none: 'No tool', tuner: 'Tuner', drone: 'Drone', metro: 'Metronome', trace: 'Intonation trace', scales: 'Scales' };
const ROTS = { none: 'None', tone: 'Tone shape of the day', kreutzer: 'Kreutzer bowing of the day', key: 'Key of the week' };
const DEFAULT_STEPS = [
  { name: 'Open strings and tone', min: 5, tool: 'drone', rot: 'tone', note: 'Each shape down-bow and up-bow, about a minute per string, then a slow one-octave scale.' },
  { name: 'Trills', min: 5, tool: 'metro', rot: 'none', note: 'Speed, finger independence, relaxation.' },
  { name: 'Vibrato', min: 10, tool: 'metro', rot: 'none', preset: 'vibrato', note: '60 to 300 bpm on the main scale. Roll back from the pitch, never sharp.' },
  { name: 'Scales, arpeggios and improvisation', min: 45, tool: 'scales', rot: 'key', note: 'Rhythm and bowing variations; improvise in the key.' },
  { name: 'Kreutzer étude No. 2', min: 15, tool: 'metro', rot: 'kreutzer', note: '' },
  { name: 'Ševčík', min: 10, tool: 'drone', rot: 'none', note: 'Left-hand frame and shifting. Guide notes against a drone.' },
  { name: 'Sight-reading', min: 15, tool: 'metro', rot: 'none', note: 'Keep the pulse; never stop to fix.' },
  { name: 'Pieces', min: 30, tool: 'trace', rot: 'none', note: '' }
];
// indexed by Date.getDay(): 0 = Sunday
const TONE = [
  { name: 'The Hourglass', shape: 'f > pp < f', how: 'Start full, hollow the middle of the stroke to a whisper, then bloom again into the turn.' },
  { name: 'The Diamond (messa di voce)', shape: 'pp < ff > pp', how: 'Swell by speeding the bow and drifting toward the bridge; taper by lightening and drifting toward the fingerboard.' },
  { name: 'The Ramp', shape: 'pp ‹‹‹‹ ff', how: 'Start near the fingerboard with a slow bow; add weight and speed while moving toward the bridge.' },
  { name: 'The Bell', shape: 'ff ›››› pp', how: 'A clean, ringing attack with no crunch: release weight at once, then lift gradually into silence.' },
  { name: 'The Organ Tone', shape: 'mf ———— mf', how: 'Transfer weight into the index finger toward the tip and lighten at the frog, so the volume never sags or bulges.' },
  { name: 'The Wave', shape: 'p < f > p < f > p', how: 'Two blooms in one 8-beat bow, using small wrist and finger pulses rather than the arm.' },
  { name: 'The Terrace', shape: 'ff | pp', how: 'An instant step at the bow’s midpoint: drop the weight and move to lane 4 without stopping the hair.' }
];
const MAJ_KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb'];
const MIN_KEYS = ['A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'D', 'G', 'C', 'F', 'Bb', 'Eb'];
const PC_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const JUST = [0, 11.73, 3.91, 15.64, -13.69, -1.96, -9.78, 1.96, 13.69, -15.64, -3.91, -11.73];
const MODES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10, 9, 11], chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };

const clone = o => JSON.parse(JSON.stringify(o));
const uid = () => Math.random().toString(36).slice(2, 9);
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
const state = load();
state.settings = Object.assign({ aRef: 440, dayStart: 4, keyOfWeek: 'D', timbre: 'cello', droneVol: 0.6, droneMode: 'root5', droneHigh: false, droneNote: 2, traceTuning: 'just', aec: false }, state.settings);
state.metro = Object.assign({ bpm: 72, beats: 4, sub: 1, accent: true, ramp: { on: false, to: 120, step: 4, every: 2 } }, state.metro);
if (!state.steps) state.steps = DEFAULT_STEPS.map(s => ({ id: uid(), ...s }));
state.fing = Object.assign({ prefs: {}, ov: {} }, state.fing);
state.history = state.history || [];
state.scaleSel = Object.assign({ tonic: state.settings.keyOfWeek, type: 'major', oct: 2, start: null }, state.scaleSel);
state.traceSel = Object.assign({ tonic: 'D', mode: 'major' }, state.traceSel);
let saveT = 0;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }, 150); }
function saveNow() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
A.setARef(state.settings.aRef);
A.Mic.aec = state.settings.aec;

/* ================= day + timer ================= */
function dayKey(t = Date.now()) {
  const d = new Date(t - state.settings.dayStart * 3600e3);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function weekday() { return new Date(Date.now() - state.settings.dayStart * 3600e3).getDay(); }
function ensureDay() {
  const k = dayKey();
  if (state.day && state.day.date === k) return false;
  if (state.day) {
    pauseTimer(state.day.lastSeen);
    const rec = state.steps.map(s => ({ name: s.name, min: s.min, el: Math.round((state.day.prog[s.id] || {}).el || 0), done: !!(state.day.prog[s.id] || {}).done }));
    if (rec.some(r => r.el > 0 || r.done)) { state.history.unshift({ date: state.day.date, steps: rec }); state.history = state.history.slice(0, 120); }
  }
  state.day = { date: k, idx: 0, prog: {}, running: false, since: 0, lastSeen: Date.now(), finished: false };
  save();
  return true;
}
const curStep = () => state.steps[Math.min(state.day.idx, state.steps.length - 1)];
const prog = id => (state.day.prog[id] = state.day.prog[id] || { el: 0, done: false });
function elapsed(step) {
  const p = state.day.prog[step.id] || { el: 0 };
  let e = p.el;
  if (state.day.running && curStep() && curStep().id === step.id) e += (Date.now() - state.day.since) / 1000;
  return e;
}
function startTimer() {
  if (state.day.finished || !state.steps.length) return;
  state.day.running = true; state.day.since = Date.now(); state.day.lastSeen = Date.now(); save(); wake(true);
}
function pauseTimer(at) {
  const d = state.day; if (!d || !d.running) return;
  const st = state.steps[Math.min(d.idx, state.steps.length - 1)];
  if (st) prog(st.id).el += Math.max(0, ((at || Date.now()) - d.since) / 1000);
  d.running = false; save(); wake(false);
}
function doneStep() {
  const d = state.day, wasRunning = d.running || true;
  pauseTimer();
  prog(curStep().id).done = true;
  const n = state.steps.length;
  let next = -1;
  for (let k = 1; k <= n; k++) { const j = (d.idx + k) % n; if (!prog(state.steps[j].id).done) { next = j; break; } }
  if (next < 0) { d.finished = true; save(); toast('Routine complete for today'); }
  else { d.idx = next; if (wasRunning) startTimer(); }
  save(); render();
}
function jumpTo(i) {
  const was = state.day.running; pauseTimer();
  state.day.idx = i; state.day.finished = false;
  if (was) startTimer();
  save(); render();
}
function timerClass(el, target) {
  if (el <= target) return 'ok';
  return el <= target + Math.max(0.25 * target, 120) ? 'warn' : 'over';
}
const fmt = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const fmtMin = m => m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60 ? (m % 60) + 'm' : '') : m + ' min';

// away detection: a gap of more than 5 minutes pauses the clock at the moment you left
const AWAY = 5 * 60e3;
function checkAway() {
  const d = state.day; if (!d) return;
  const now = Date.now();
  if (d.running && now - d.lastSeen > AWAY) { pauseTimer(d.lastSeen); toast('Paused while you were away'); }
  d.lastSeen = now; save();
}
let wakeLock = null;
async function wake(on) {
  try {
    if (on && !wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    if (!on && wakeLock) { wakeLock.release(); wakeLock = null; }
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { if (ensureDay()) toast('New day: starting from step 1'); checkAway(); if (state.day.running) wake(true); render(); }
  else { state.day.lastSeen = Date.now(); saveNow(); }
});
setInterval(() => { if (document.visibilityState === 'visible' && state.day) { state.day.lastSeen = Date.now(); save(); } }, 15000);

function rotationText(step) {
  if (step.rot === 'tone') { const t = TONE[weekday()]; return { title: 'Today: ' + t.name + ' · ' + t.shape, body: t.how }; }
  if (step.rot === 'kreutzer') { const b = (weekday() + 6) % 7 + 1; return { title: 'Today: bowing ' + b, body: 'Bowings rotate 1 to 7, Monday to Sunday.' }; }
  if (step.rot === 'key') { const k = state.settings.keyOfWeek; return { title: 'Key of the week: ' + S.prettyName(k) + ' major / ' + S.prettyName(relMinor(k)) + ' minor', body: 'Major, harmonic and melodic minor, arpeggios, plus variations and improvisation.' }; }
  return null;
}
function relMinor(maj) { const sp = S.spellDegrees(maj, S.TYPES.major.asc)[5]; return S.LETTERS[sp.li] + (sp.acc > 0 ? '#'.repeat(sp.acc) : 'b'.repeat(-sp.acc)); }

/* ================= toast + navigation ================= */
let toastT = 0;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3200); }
const VIEWS = ['routine', 'tuner', 'drone', 'trace', 'scales', 'settings'];
let view = 'routine';
function go(v) { if (!VIEWS.includes(v)) v = 'routine'; if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v); view = v; render(); }
window.addEventListener('hashchange', () => go(location.hash.slice(1)));
$('#nav').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });

let cleanup = [];
function render() {
  cleanup.forEach(f => f()); cleanup = [];
  ensureDay();
  $$('#nav [data-go]').forEach(b => b.classList.toggle('cur', b.dataset.go === view));
  const el = $('#view');
  ({ routine: vRoutine, tuner: vTuner, drone: vDrone, trace: vTrace, scales: vScales, settings: vSettings })[view](el);
  renderMini();
}

/* ================= mini bar (all tools) ================= */
function renderMini() {
  const m = $('#mini');
  if (view === 'routine' || !state.steps.length) { m.hidden = true; return; }
  m.hidden = false;
  const st = curStep(), i = state.day.idx;
  m.innerHTML = state.day.finished
    ? `<div class="nm">Routine complete for today</div><button class="ghost" data-act="routine">Open routine</button>`
    : `<div class="nm"><small>${i + 1}/${state.steps.length}</small>${esc(st.name)}</div><span class="tm" id="mini-tm"></span><div class="bar"><i id="mini-bar"></i></div>
       <button id="mini-tog"></button><button class="primary" id="mini-done">Done</button>`;
  const tog = $('#mini-tog'); if (tog) tog.onclick = () => { state.day.running ? pauseTimer() : startTimer(); tickMini(); };
  const dn = $('#mini-done'); if (dn) dn.onclick = doneStep;
  const ro = m.querySelector('[data-act]'); if (ro) ro.onclick = () => go('routine');
  tickMini();
}
function tickMini() {
  const tm = $('#mini-tm'); if (!tm || !state.day) return;
  const st = curStep(), el = elapsed(st), tg = st.min * 60, c = timerClass(el, tg);
  tm.textContent = fmt(el); tm.className = 'tm ' + c;
  const b = $('#mini-bar'); b.style.width = Math.min(100, el / tg * 100) + '%'; b.className = c === 'ok' ? '' : c;
  $('#mini-tog').textContent = state.day.running ? 'Pause' : 'Start';
}
setInterval(() => { if (document.visibilityState !== 'visible') return; tickMini(); if (view === 'routine') tickRoutine(); }, 500);

/* ================= routine view ================= */
let editing = false;
function vRoutine(el) {
  const d = state.day, steps = state.steps;
  if (!steps.length) editing = true;
  const st = curStep();
  const totalPlan = steps.reduce((a, s) => a + s.min, 0);
  let left;
  if (!steps.length) left = `<div class="card cur"><h1>No steps yet</h1><p class="muted">Add a step to build your routine.</p></div>`;
  else if (d.finished) {
    const used = steps.reduce((a, s) => a + elapsed(s), 0);
    left = `<div class="card cur"><div class="muted">${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
      <h1>Routine complete</h1><p>${fmt(used)} practised against ${fmtMin(totalPlan)} planned.</p>
      <div class="btns"><button id="rt-again">Go back to a step</button></div></div>`;
  } else {
    const rot = rotationText(st);
    left = `<div class="card cur">
      <div class="muted">Step ${d.idx + 1} of ${steps.length}</div>
      <h1>${esc(st.name)}</h1>
      ${rot ? `<div class="rot"><b>${esc(rot.title)}</b><span class="muted small">${esc(rot.body)}</span></div>` : ''}
      <div class="tm ok" id="rt-tm"><span id="rt-el">0:00</span><small> / ${fmt(st.min * 60)}</small></div>
      <div class="bar"><i id="rt-bar"></i></div>
      <div class="btns"><button id="rt-tog"></button><button class="primary" id="rt-done">Done</button>
      ${st.tool !== 'none' ? `<button id="rt-tool">Open ${esc(TOOLS[st.tool].toLowerCase())}</button>` : ''}</div>
      ${st.note ? `<p class="muted">${esc(st.note)}</p>` : ''}
    </div>`;
  }
  const seg = steps.map((s, i) => `<div style="flex:${s.min}" class="${i === d.idx && !d.finished ? 'cur' : ''}" title="${esc(s.name)}"><i data-seg="${i}"></i></div>`).join('');
  let right;
  if (editing) {
    right = `<div class="card"><div class="row"><h2 class="grow">Edit routine</h2><button class="primary" id="ed-done">Finished</button></div>
      <p class="muted small">Total <span id="ed-total">${fmtMin(totalPlan)}</span>. Use the arrows to reorder.</p>
      <ol class="steps edit">${steps.map((s, i) => `<li data-i="${i}">
        <input type="text" value="${esc(s.name)}" data-f="name" aria-label="Step name">
        <input type="number" min="1" max="240" value="${s.min}" data-f="min" aria-label="Minutes">
        <select data-f="tool" aria-label="Tool">${Object.entries(TOOLS).map(([k, v]) => `<option value="${k}" ${k === s.tool ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <span class="acts"><button data-mv="-1" aria-label="Move up">↑</button><button data-mv="1" aria-label="Move down">↓</button><button data-del aria-label="Delete">✕</button></span>
        <select data-f="rot" aria-label="Rotation" style="grid-column:1/-1">${Object.entries(ROTS).map(([k, v]) => `<option value="${k}" ${k === s.rot ? 'selected' : ''}>Show: ${v}</option>`).join('')}</select>
        <input type="text" value="${esc(s.note || '')}" data-f="note" placeholder="Notes for this step" style="grid-column:1/-1" aria-label="Notes">
      </li>`).join('')}</ol>
      <div class="row" style="margin-top:12px"><button id="ed-add">Add step</button><span class="grow"></span><button class="ghost" id="ed-reset">Reset to default routine</button></div></div>`;
  } else {
    right = `<div class="card day"><div class="row"><h2 class="grow">Today</h2><span class="muted small" id="rt-sum"></span><button class="ghost" id="ed-open">Edit routine</button></div>
      <div class="seg">${seg}</div>
      <ol class="steps">${steps.map((s, i) => `<li data-i="${i}" class="${prog(s.id).done ? 'done' : ''} ${i === d.idx && !d.finished ? 'cur' : ''}">
        <span class="n">${prog(s.id).done ? '✓' : i + 1}</span><span class="nm">${esc(s.name)}</span><span class="t" data-t="${i}"></span></li>`).join('')}</ol></div>`;
  }
  el.innerHTML = `<div class="routine">${left}${right}</div>`;
  const on = (id, fn) => { const b = $('#' + id, el); if (b) b.onclick = fn; };
  on('rt-tog', () => { d.running ? pauseTimer() : startTimer(); tickRoutine(); });
  on('rt-done', doneStep);
  on('rt-tool', () => openTool(st));
  on('rt-again', () => { d.finished = false; save(); render(); });
  on('ed-open', () => { editing = true; render(); });
  on('ed-done', () => { editing = false; save(); render(); });
  on('ed-add', () => { steps.push({ id: uid(), name: 'New step', min: 10, tool: 'none', rot: 'none', note: '' }); save(); render(); });
  on('ed-reset', () => { if (!confirmInline('ed-reset', 'Tap again to reset')) return; state.steps = DEFAULT_STEPS.map(s => ({ id: uid(), ...s })); d.idx = 0; save(); render(); });
  if (!editing) $$('.steps li', el).forEach(li => li.onclick = () => jumpTo(+li.dataset.i));
  else {
    $$('.edit li', el).forEach(li => {
      const i = +li.dataset.i;
      $$('[data-f]', li).forEach(inp => inp.onchange = () => {
        const f = inp.dataset.f; steps[i][f] = f === 'min' ? Math.max(1, +inp.value || 1) : inp.value; save();
        const t = $('#ed-total'); if (t) t.textContent = fmtMin(steps.reduce((a, s) => a + s.min, 0));
      });
      $$('[data-mv]', li).forEach(b => b.onclick = () => {
        const j = i + +b.dataset.mv; if (j < 0 || j >= steps.length) return;
        const cur = curStep();
        [steps[i], steps[j]] = [steps[j], steps[i]];
        d.idx = Math.max(0, steps.indexOf(cur)); save(); render();
      });
      $('[data-del]', li).onclick = () => {
        if (!confirmInline(null, 'Tap ✕ again to delete', li)) return;
        const cur = curStep(); steps.splice(i, 1);
        d.idx = Math.max(0, steps.indexOf(cur)); if (d.idx < 0) d.idx = 0; save(); render();
      };
    });
  }
  tickRoutine();
}
// two-tap confirmation without dialogs
let confirmKey = null, confirmT = 0;
function confirmInline(key, msg, el) {
  const k = key || (el && el.dataset.i + ':del');
  if (confirmKey === k && Date.now() - confirmT < 3000) { confirmKey = null; return true; }
  confirmKey = k; confirmT = Date.now(); toast(msg); return false;
}
function tickRoutine() {
  const d = state.day; if (!d || !state.steps.length) return;
  const st = curStep();
  const elx = $('#rt-el');
  if (elx && !d.finished) {
    const e = elapsed(st), tg = st.min * 60, c = timerClass(e, tg);
    elx.textContent = fmt(e); $('#rt-tm').className = 'tm ' + c;
    const b = $('#rt-bar'); b.style.width = Math.min(100, e / tg * 100) + '%'; b.className = c === 'ok' ? '' : c;
    $('#rt-tog').textContent = d.running ? 'Pause' : (e > 0 ? 'Resume' : 'Start');
  }
  $$('[data-seg]').forEach(i => { const s = state.steps[+i.dataset.seg]; if (s) i.style.width = Math.min(100, elapsed(s) / (s.min * 60) * 100) + '%'; });
  $$('[data-t]').forEach(t => { const s = state.steps[+t.dataset.t]; if (s) t.textContent = fmt(elapsed(s)) + ' / ' + s.min + 'm'; });
  const sum = $('#rt-sum'); if (sum) sum.textContent = fmt(state.steps.reduce((a, s) => a + elapsed(s), 0)) + ' of ' + fmtMin(state.steps.reduce((a, s) => a + s.min, 0));
}
function openTool(st) {
  if (st.preset === 'vibrato') Object.assign(state.metro, { bpm: 60, beats: 4, sub: 1, ramp: { on: true, to: 300, step: 10, every: 2 } });
  if (st.rot === 'key' || st.tool === 'trace') {
    state.scaleSel.tonic = state.settings.keyOfWeek; state.scaleSel.type = 'major'; state.scaleSel.start = null;
    state.traceSel = { tonic: state.settings.keyOfWeek, mode: 'major' };
  }
  save();
  go(st.tool === 'metro' ? 'drone' : st.tool);
}

/* ================= shared mic helper ================= */
async function ensureMic(btn) {
  try { await A.Mic.start(); return true; }
  catch (e) { toast(location.protocol === 'file:' ? 'The microphone needs the app to be opened from its web address.' : 'Microphone access was blocked. Allow it in the browser’s site settings.'); return false; }
}
const noteName = m => PC_NAMES[((m % 12) + 12) % 12];

/* ================= tuner ================= */
function vTuner(el) {
  el.innerHTML = `<div class="tuner">
    <div class="tn-note" id="tn-note">–</div>
    <svg class="meter" id="tn-meter" viewBox="0 0 720 90" aria-hidden="true"></svg>
    <div class="tn-cents" id="tn-cents">${A.Mic.running ? 'Play a note' : ''}</div>
    <div class="muted" id="tn-freq"></div>
    ${A.Mic.running ? '' : '<button class="primary" id="tn-mic" style="min-height:56px">Start listening</button>'}
    <div class="muted small">Reference tones</div>
    <div class="strings">${['G', 'D', 'A', 'E'].map((s, i) => `<button data-s="${i}" class="${refOn === i ? 'on' : ''}">${s}</button>`).join('')}</div>
    <div class="row"><label class="muted small" for="tn-a">A =</label><select id="tn-a">${[438, 439, 440, 441, 442, 443, 444].map(v => `<option ${v === state.settings.aRef ? 'selected' : ''}>${v}</option>`).join('')}</select><span class="muted small">Hz</span></div>
  </div>`;
  const meter = $('#tn-meter');
  let ticks = '';
  for (let c = -50; c <= 50; c += 5) { const x = 360 + c * 6.6; ticks += `<line x1="${x}" x2="${x}" y1="${c % 25 ? 58 : 50}" y2="70" stroke="currentColor" opacity="${c % 25 ? .35 : .7}" stroke-width="2"/>`; }
  meter.innerHTML = `<rect x="${360 - 10 * 6.6}" y="20" width="${20 * 6.6}" height="54" rx="6" fill="var(--good)" opacity=".14"/>${ticks}
    <text x="30" y="88" fill="currentColor" opacity=".6" font-size="14">−50</text><text x="676" y="88" fill="currentColor" opacity=".6" font-size="14">+50</text>
    <line id="tn-needle" x1="360" x2="360" y1="14" y2="76" stroke="var(--ink)" stroke-width="5" stroke-linecap="round"/>`;
  $$('.strings button', el).forEach(b => b.onclick = () => { const i = +b.dataset.s; refTone(refOn === i ? null : i); vTuner(el); });
  $('#tn-a').onchange = e => { state.settings.aRef = +e.target.value; A.setARef(state.settings.aRef); save(); };
  const mb = $('#tn-mic'); if (mb) mb.onclick = async () => { if (await ensureMic()) vTuner(el); };
  let sm = null, lastSeen = 0;
  const off = A.Mic.on(ev => {
    const needle = $('#tn-needle'); if (!needle) return;
    if (ev.midi == null) { if (performance.now() - lastSeen > 900) { $('#tn-note').textContent = '–'; needle.setAttribute('opacity', .25); } return; }
    lastSeen = performance.now();
    const n = Math.round(ev.midi), c = (ev.midi - n) * 100;
    sm = sm == null || Math.abs(sm - c) > 30 ? c : sm * 0.7 + c * 0.3;
    $('#tn-note').innerHTML = esc(noteName(n)) + '<sub>' + (Math.floor(n / 12) - 1) + '</sub>';
    const x = 360 + Math.max(-52, Math.min(52, sm)) * 6.6;
    needle.setAttribute('x1', x); needle.setAttribute('x2', x); needle.setAttribute('opacity', 1);
    const col = Math.abs(sm) <= 5 ? 'var(--good)' : Math.abs(sm) <= 15 ? 'var(--warn)' : 'var(--bad)';
    needle.setAttribute('stroke', col);
    $('#tn-cents').textContent = (sm >= 0 ? '+' : '−') + Math.abs(sm).toFixed(0) + ' cents';
    $('#tn-cents').style.color = col;
    $('#tn-freq').textContent = ev.freq.toFixed(1) + ' Hz';
  });
  cleanup.push(off);
}
let refOn = null;
function refTone(i) {
  refOn = i;
  if (i == null) { A.Drone.stop(); return; }
  A.Drone.start([S.OPEN[i]], state.settings.timbre, state.settings.droneVol);
}

/* ================= drone + metronome ================= */
function droneNotes() {
  const s = state.settings;
  const base = 55 + ((s.droneNote - 7 + 12) % 12) + (s.droneHigh ? 12 : 0);   // G3..F#4, or an octave up
  return s.droneMode === 'root' ? [base] : s.droneMode === 'root8' ? [base, base + 12] : [base, base + 7];
}
function startDrone() { refOn = null; A.Drone.start(droneNotes(), state.settings.timbre, state.settings.droneVol); }
function setDroneKey(tonic) { const p = S.parseName(tonic); state.settings.droneNote = S.pcOf(p.li, p.acc); save(); }
function vDrone(el) {
  const s = state.settings, m = state.metro, playing = A.Drone.playing && refOn == null;
  const segBtns = (name, opts, val) => `<div class="seg-ctl" data-seg="${name}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(v) === String(val) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const rootM = droneNotes()[0];
  el.innerHTML = `<div class="two">
    <div class="card">
      <div class="row"><h2 class="grow">Drone</h2><span class="muted">${esc(noteName(rootM))}${Math.floor(rootM / 12) - 1}</span></div>
      <div class="notes12">${PC_NAMES.map((n, i) => `<button data-pc="${i}" class="${i === s.droneNote ? 'on' : ''}">${n}</button>`).join('')}</div>
      <fieldset><legend>Notes</legend>${segBtns('droneMode', [['root', 'Root'], ['root5', 'Root + 5th'], ['root8', 'Root + octave']], s.droneMode)}</fieldset>
      <fieldset><legend>Register</legend>${segBtns('droneHigh', [[false, 'G3 to F♯4'], [true, 'Octave higher']], s.droneHigh)}</fieldset>
      <fieldset><legend>Sound</legend>${segBtns('timbre', [['cello', 'Cello'], ['organ', 'Organ'], ['sine', 'Pure']], s.timbre)}</fieldset>
      <fieldset><legend>Volume</legend><input type="range" min="0.05" max="1" step="0.05" value="${s.droneVol}" id="dr-vol"></fieldset>
      <button class="big-play ${playing ? 'on' : 'primary'}" id="dr-play">${playing ? 'Stop drone' : 'Play drone'}</button>
    </div>
    <div class="card">
      <div class="row"><h2 class="grow">Metronome</h2><span class="muted small" id="mt-info"></span></div>
      <div class="bpm" id="mt-bpm">${m.bpm}</div><div class="muted small" style="text-align:center">bpm</div>
      <div class="row" style="justify-content:center;margin-top:8px">${[-5, -1, 1, 5].map(v => `<button data-d="${v}">${v > 0 ? '+' : '−'}${Math.abs(v)}</button>`).join('')}<button id="mt-tap">Tap</button></div>
      <input type="range" min="30" max="300" step="1" value="${m.bpm}" id="mt-range" aria-label="Tempo">
      <div class="beats" id="mt-beats">${Array.from({ length: m.beats }, (_, i) => `<i class="${i === 0 && m.accent ? 'acc' : ''}"></i>`).join('')}</div>
      <div class="row"><fieldset style="margin:0"><legend>Beats per bar</legend><select id="mt-beats-sel">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 12].map(v => `<option ${v === m.beats ? 'selected' : ''}>${v}</option>`).join('')}</select></fieldset>
        <fieldset style="margin:0"><legend>Subdivision</legend>${segBtns('sub', [[1, '♩'], [2, '2'], [3, '3'], [4, '4']], m.sub)}</fieldset>
        <fieldset style="margin:0"><legend>Accent</legend>${segBtns('accent', [[true, 'On'], [false, 'Off']], m.accent)}</fieldset></div>
      <fieldset><legend>Tempo ramp</legend><div class="row">${segBtns('rampOn', [[false, 'Off'], [true, 'On']], m.ramp.on)}
        <span class="small muted">to</span><input type="number" id="rp-to" value="${m.ramp.to}" min="30" max="300" style="width:84px">
        <span class="small muted">by</span><input type="number" id="rp-step" value="${m.ramp.step}" min="1" max="50" style="width:70px">
        <span class="small muted">every</span><input type="number" id="rp-every" value="${m.ramp.every}" min="1" max="32" style="width:70px"><span class="small muted">bars</span></div></fieldset>
      <button class="big-play ${A.Metro.on ? 'on' : 'primary'}" id="mt-play">${A.Metro.on ? 'Stop metronome' : 'Start metronome'}</button>
    </div></div>`;
  $$('[data-pc]', el).forEach(b => b.onclick = () => { s.droneNote = +b.dataset.pc; save(); if (playing) startDrone(); vDrone(el); });
  $$('.seg-ctl', el).forEach(g => g.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const k = g.dataset.seg; let v = b.dataset.v; v = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v;
    if (k === 'rampOn') m.ramp.on = v; else if (k in m) m[k] = v; else s[k] = v;
    save();
    if (['droneMode', 'droneHigh', 'timbre'].includes(k) && playing) startDrone();
    if (A.Metro.on) Object.assign(A.Metro, { sub: m.sub, accent: m.accent, ramp: m.ramp });
    vDrone(el);
  });
  $('#dr-vol').oninput = e => { s.droneVol = +e.target.value; A.Drone.setVolume(s.droneVol); save(); };
  $('#dr-play').onclick = () => { if (playing) A.Drone.stop(); else startDrone(); vDrone(el); };
  const setBpm = v => { m.bpm = Math.max(30, Math.min(300, Math.round(v))); A.Metro.bpm = m.bpm; $('#mt-bpm').textContent = m.bpm; $('#mt-range').value = m.bpm; save(); };
  $$('[data-d]', el).forEach(b => b.onclick = () => setBpm(m.bpm + +b.dataset.d));
  $('#mt-range').oninput = e => setBpm(+e.target.value);
  let taps = [];
  $('#mt-tap').onclick = () => { const t = performance.now(); taps = taps.filter(x => t - x < 2500); taps.push(t); if (taps.length > 1) setBpm(60000 / ((taps[taps.length - 1] - taps[0]) / (taps.length - 1))); };
  $('#mt-beats-sel').onchange = e => { m.beats = +e.target.value; A.Metro.beats = m.beats; save(); vDrone(el); };
  const rp = () => { m.ramp.to = +$('#rp-to').value || m.ramp.to; m.ramp.step = Math.max(1, +$('#rp-step').value || 1); m.ramp.every = Math.max(1, +$('#rp-every').value || 1); A.Metro.ramp = m.ramp; save(); };
  ['#rp-to', '#rp-step', '#rp-every'].forEach(q => $(q).onchange = rp);
  $('#mt-play').onclick = () => {
    if (A.Metro.on) A.Metro.stop();
    else A.Metro.start({ bpm: m.bpm, beats: m.beats, sub: m.sub, accent: m.accent, ramp: m.ramp });
    vDrone(el);
  };
  A.Metro.onTick = info => {
    const dots = $$('#mt-beats i'); if (!dots.length) return;
    dots.forEach((d, i) => d.classList.toggle('hit', i === info.beat));
    if (info.bpm !== +$('#mt-bpm').textContent) { $('#mt-bpm').textContent = info.bpm; $('#mt-range').value = info.bpm; m.bpm = info.bpm; save(); }
    $('#mt-info').textContent = 'Bar ' + (info.bar + 1);
  };
  cleanup.push(() => { A.Metro.onTick = null; });
}

/* ================= intonation trace ================= */
const live = [];                    // {t, midi|null}
let rec = null;                     // {start, data:[], blob, url}
let review = null;                  // {data, url, dur}
let traceBlind = false;
A.Mic.on(ev => {
  // drop single-frame jumps (octave errors) by requiring two agreeing frames
  const prev = A.Mic._prev; A.Mic._prev = ev.midi;
  let m = ev.midi;
  if (m != null && (prev == null || Math.abs(prev - m) > 0.6)) m = null;
  if (m != null && A.Drone.playing && !state.settings.aec && A.Drone.notes.some(d => Math.abs(m - (d - 12)) < 0.3)) m = null;
  live.push({ t: ev.t, midi: m });
  while (live.length && ev.t - live[0].t > 20) live.shift();
  if (rec) rec.data.push({ t: ev.t - rec.start, midi: m });
});
function laneInfo(tonic, mode) {
  const p = S.parseName(tonic), tpc = S.pcOf(p.li, p.acc);
  const degs = mode === 'major' ? MODES.major : mode === 'minor' ? MODES.minor : MODES.chromatic;
  const spell = {};
  const sp = S.spellDegrees(tonic, mode === 'minor' ? S.TYPES.natural.asc : S.TYPES.major.asc);
  sp.forEach(x => { spell[S.pcOf(x.li, x.acc)] = S.LETTERS[x.li] + (x.acc > 0 ? '♯'.repeat(x.acc) : '♭'.repeat(-x.acc)); });
  const flats = S.keySignature(tonic, mode === 'minor').count < 0;
  const name = pc => spell[pc] || (flats ? ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'] : ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'])[pc];
  return { tpc, set: new Set(degs), name };
}
function targetOf(m, info, just) { const deg = ((m - info.tpc) % 12 + 12) % 12; return m + (just ? JUST[deg] / 100 : 0); }
function nearest(p, info, just) {
  let best = null;
  for (let m = Math.floor(p) - 2; m <= Math.ceil(p) + 2; m++) {
    const deg = ((m - info.tpc) % 12 + 12) % 12; if (!info.set.has(deg)) continue;
    const t = targetOf(m, info, just), d = (p - t) * 100;
    if (!best || Math.abs(d) < Math.abs(best.dev)) best = { m, dev: d };
  }
  return best;
}
function devColor(d) { const a = Math.abs(d); return a <= 10 ? 'good' : a <= 25 ? 'warn' : 'bad'; }
function vTrace(el) {
  const ts = state.traceSel, just = state.settings.traceTuning === 'just';
  const keys = ts.mode === 'minor' ? MIN_KEYS : MAJ_KEYS;
  if (!keys.includes(ts.tonic)) ts.tonic = keys[0];
  const dronePlaying = A.Drone.playing && refOn == null;
  el.innerHTML = `<div class="trace">
    <div class="row">
      <select id="tr-key" aria-label="Key">${keys.map(k => `<option value="${k}" ${k === ts.tonic ? 'selected' : ''}>${S.prettyName(k)}</option>`).join('')}</select>
      <div class="seg-ctl" id="tr-mode">${['major', 'minor', 'chromatic'].map(k => `<button data-v="${k}" class="${k === ts.mode ? 'on' : ''}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
      <div class="seg-ctl" id="tr-tun"><button data-v="just" class="${just ? 'on' : ''}">Just</button><button data-v="et" class="${just ? '' : 'on'}">Equal</button></div>
      <button id="tr-drone" class="${dronePlaying ? 'on' : ''}">Drone ${dronePlaying ? 'on' : 'off'}</button>
      <button id="tr-blind" class="${traceBlind ? 'on' : ''}">Blind ${traceBlind ? 'on' : 'off'}</button>
      <span class="grow"></span>
      ${A.Mic.running ? (review ? '' : `<button id="tr-rec" class="${rec ? 'rec' : ''}">${rec ? 'Stop recording' : 'Record'}</button>`) : '<button class="primary" id="tr-mic">Start listening</button>'}
    </div>
    <div class="fig"><canvas id="tr-cv"></canvas><div class="hud" id="tr-hud"></div>${traceBlind && !review ? `<div class="blind" id="tr-blindmsg"><div>Trace hidden while you play.<br><span class="small">Record, then stop, to see how it went.</span></div></div>` : ''}</div>
    ${review ? `<div class="review"><button class="primary" id="rv-play">Play</button><input type="range" id="rv-pos" min="0" max="1000" value="0" class="grow"><span id="rv-time" class="muted small">0:00</span><button id="rv-close">Back to live</button></div>` : `<div class="muted small">${just ? 'Lanes show just intonation against the drone root: thirds and sixths sit where they ring.' : 'Lanes show equal temperament (piano tuning).'} Green within 10 cents, yellow within 25.${dronePlaying ? ' With the drone on the speaker the trace can drop out: earbuds work best, or try drone cancellation in Settings.' : ''}</div>`}
  </div>`;
  $('#tr-key').onchange = e => { ts.tonic = e.target.value; save(); if (dronePlaying) { setDroneKey(ts.tonic); startDrone(); } vTrace(el); };
  $('#tr-mode').onclick = e => { const b = e.target.closest('button'); if (!b) return; ts.mode = b.dataset.v; save(); vTrace(el); };
  $('#tr-tun').onclick = e => { const b = e.target.closest('button'); if (!b) return; state.settings.traceTuning = b.dataset.v; save(); vTrace(el); };
  $('#tr-drone').onclick = () => { if (dronePlaying) A.Drone.stop(); else { setDroneKey(ts.tonic); startDrone(); } vTrace(el); };
  $('#tr-blind').onclick = () => { traceBlind = !traceBlind; vTrace(el); };
  const mic = $('#tr-mic'); if (mic) mic.onclick = async () => { if (await ensureMic()) vTrace(el); };
  const rb = $('#tr-rec'); if (rb) rb.onclick = async () => {
    if (!rec) { if (!A.Mic.startRecording()) { toast('Recording is not supported in this browser'); return; } rec = { start: A.getCtx().currentTime, data: [] }; vTrace(el); }
    else {
      const r = rec; rec = null;
      const blob = await A.Mic.stopRecording();
      review = { data: r.data, url: blob ? URL.createObjectURL(blob) : null, dur: r.data.length ? r.data[r.data.length - 1].t : 0 };
      vTrace(el);
    }
  };
  let audio = null;
  if (review) {
    audio = new Audio(review.url || '');
    const pos = $('#rv-pos'), pb = $('#rv-play');
    pb.onclick = () => { if (audio.paused) { audio.play().catch(() => toast('Playback failed')); pb.textContent = 'Pause'; } else { audio.pause(); pb.textContent = 'Play'; } };
    audio.onended = () => { pb.textContent = 'Play'; };
    pos.oninput = () => { review.cursor = pos.value / 1000 * review.dur; audio.currentTime = review.cursor; };
    $('#rv-close').onclick = () => { audio.pause(); if (review.url) URL.revokeObjectURL(review.url); review = null; vTrace(el); };
    review.cursor = review.cursor || 0;
  }
  const cv = $('#tr-cv'), g = cv.getContext('2d');
  const info = laneInfo(ts.tonic, ts.mode);
  let center = null, raf = 0;
  // canvas needs real colours, so resolve the CSS variables through a probe element
  const probe = document.createElement('span'); probe.style.display = 'none'; document.body.appendChild(probe);
  const colCache = {};
  const css = n => { if (!colCache[n]) { probe.style.color = 'var(' + n + ')'; colCache[n] = getComputedStyle(probe).color; } return colCache[n]; };
  const mq = matchMedia('(prefers-color-scheme: dark)'), resetCols = () => { for (const k in colCache) delete colCache[k]; };
  mq.addEventListener('change', resetCols);
  cleanup.push(() => { mq.removeEventListener('change', resetCols); probe.remove(); });
  const draw = () => {
    raf = requestAnimationFrame(draw);
    const W = cv.clientWidth, H = cv.clientHeight, dpr = devicePixelRatio || 1;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const col = { ink: css('--ink'), mute: css('--mute'), line: css('--line'), good: css('--good'), warn: css('--warn'), bad: css('--bad'), acc: css('--acc') };
    const win = W < 600 ? 5 : 8;
    let data, tEnd;
    if (review) {
      if (audio && !audio.paused) { review.cursor = audio.currentTime; $('#rv-pos').value = review.dur ? review.cursor / review.dur * 1000 : 0; }
      data = review.data; tEnd = Math.max(win * 0.6, review.cursor + win * 0.4);
      $('#rv-time').textContent = fmt(review.cursor) + ' / ' + fmt(review.dur);
    } else { data = rec ? rec.data : live; tEnd = rec ? (A.getCtx().currentTime - rec.start) : (live.length ? live[live.length - 1].t : 0); }
    const tStart = tEnd - win;
    // follow the recent pitch
    const recent = data.filter(d => d.midi != null && d.t > tEnd - (review ? win : 1.5) && d.t <= tEnd).map(d => d.midi).sort((a, b) => a - b);
    const want = recent.length ? recent[recent.length >> 1] : (center == null ? 67 : center);
    center = center == null ? want : center + (want - center) * 0.08;
    const span = H < 360 ? 9 : 13, lo = center - span / 2, hi = center + span / 2;
    const y = m => H - (m - lo) / (hi - lo) * H, x = t => (t - tStart) / win * (W - 70);
    // lanes
    g.font = '13px system-ui,sans-serif'; g.textBaseline = 'middle';
    for (let m = Math.floor(lo); m <= Math.ceil(hi); m++) {
      const deg = ((m - info.tpc) % 12 + 12) % 12, inS = info.set.has(deg);
      const ty = y(targetOf(m, info, just));
      if (inS) {
        g.fillStyle = col.good; g.globalAlpha = 0.09; g.fillRect(0, y(targetOf(m, info, just) + 0.1), W, y(targetOf(m, info, just) - 0.1) - y(targetOf(m, info, just) + 0.1)); g.globalAlpha = 1;
        g.strokeStyle = deg === 0 ? col.acc : col.line; g.lineWidth = deg === 0 ? 2 : 1; g.setLineDash([]);
      } else { g.strokeStyle = col.line; g.lineWidth = 1; g.setLineDash([3, 5]); }
      g.beginPath(); g.moveTo(0, ty); g.lineTo(W - 64, ty); g.stroke();
      g.setLineDash([]);
      if (inS || ts.mode === 'chromatic') { g.fillStyle = deg === 0 ? col.acc : col.mute; g.fillText(info.name(((m % 12) + 12) % 12) + (Math.floor(m / 12) - 1), W - 58, ty); }
    }
    // the pitch line, coloured by deviation
    const hide = traceBlind && !review;
    if (!hide) {
      g.lineWidth = 3.5; g.lineCap = 'round';
      let prevPt = null;
      for (const d of data) {
        if (d.t < tStart - 0.1 || d.t > tEnd) { prevPt = null; continue; }
        if (d.midi == null) { prevPt = null; continue; }
        const n = nearest(d.midi, info, just);
        const c = n ? col[devColor(n.dev)] : col.mute;
        const pt = [x(d.t), y(d.midi)];
        if (prevPt && pt[0] - prevPt[0] < 12) { g.strokeStyle = c; g.beginPath(); g.moveTo(prevPt[0], prevPt[1]); g.lineTo(pt[0], pt[1]); g.stroke(); }
        prevPt = pt;
      }
      if (review) { g.strokeStyle = col.ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x(review.cursor), 0); g.lineTo(x(review.cursor), H); g.stroke(); }
    }
    // HUD: current note and deviation
    const hud = $('#tr-hud');
    if (hud) {
      let cur = null;
      if (review) { for (const d of data) { if (d.t > review.cursor) break; cur = d.midi != null ? d : (review.cursor - d.t < 0.15 ? cur : null); } }
      else { const l = data[data.length - 1]; cur = l && l.midi != null ? l : null; }
      if (cur && !hide) { const n = nearest(cur.midi, info, just); hud.innerHTML = n ? `<b>${esc(info.name(((n.m % 12) + 12) % 12))}</b><span style="color:${col[devColor(n.dev)]}">${n.dev >= 0 ? '+' : '−'}${Math.abs(n.dev).toFixed(0)}¢</span>` : ''; }
      else hud.innerHTML = '';
    }
  };
  draw();
  cleanup.push(() => { cancelAnimationFrame(raf); if (audio) audio.pause(); });
}

/* ================= scales ================= */
const TYPE_ORDER = ['major', 'harmonic', 'melodic', 'natural', 'arpMajor', 'arpMinor', 'chromatic'];
let pendingEdit = null;
function scaleData() {
  const sel = state.scaleSel;
  const minor = S.TYPES[sel.type].minor;
  const keys = minor ? MIN_KEYS : MAJ_KEYS;
  if (!keys.includes(sel.tonic)) sel.tonic = minor ? relMinor(state.settings.keyOfWeek) : state.settings.keyOfWeek;
  if (!keys.includes(sel.tonic)) sel.tonic = keys[0];
  let starts = S.startOctaves(sel.tonic, sel.type, sel.oct);
  if (!starts.length) { sel.oct = Math.max(1, sel.oct - 1); starts = S.startOctaves(sel.tonic, sel.type, sel.oct); }
  if (!starts.includes(sel.start)) sel.start = starts[0];
  const notes = S.scaleNotes(sel.tonic, sel.type, sel.oct, sel.start);
  const skey = [sel.tonic, sel.type, sel.oct, sel.start].join('|');
  const ovs = state.fing.ov[skey] || {};
  const options = S.fingeringOptions(notes, ovs);
  let optId = state.fing.prefs[skey] || 'default';
  if (sel.opt && options.some(o => o.id === sel.opt)) optId = sel.opt;
  const chosen = options.find(o => o.id === optId) || options[0];
  return { sel, keys, starts, notes, skey, ovs, options, chosen };
}
function vScales(el) {
  const D = scaleData(), sel = D.sel, kow = state.settings.keyOfWeek;
  const nOv = Object.keys(D.ovs).length;
  const isDefault = (state.fing.prefs[D.skey] || 'default') === D.chosen.id;
  el.innerHTML = `<div class="scales">
    <div class="ctl">
      <div class="kow"><div class="small muted">Key of the week</div><b>${S.prettyName(kow)} major / ${S.prettyName(relMinor(kow))} minor</b>
        <div class="row" style="margin-top:8px"><button data-kw="maj">${S.prettyName(kow)} major</button><button data-kw="min">${S.prettyName(relMinor(kow))} minor</button></div></div>
      <label>Type<select id="sc-type">${TYPE_ORDER.map(t => `<option value="${t}" ${t === sel.type ? 'selected' : ''}>${S.TYPES[t].label}</option>`).join('')}</select></label>
      <label>Key<select id="sc-key">${D.keys.map(k => `<option value="${k}" ${k === sel.tonic ? 'selected' : ''}>${S.prettyName(k)}</option>`).join('')}</select></label>
      <label>Octaves<div class="seg-ctl" id="sc-oct">${[1, 2, 3].map(o => `<button data-v="${o}" class="${o === sel.oct ? 'on' : ''}" ${S.startOctaves(sel.tonic, sel.type, o).length ? '' : 'disabled'}>${o}</button>`).join('')}</div></label>
      ${D.starts.length > 1 ? `<label>Starting note<select id="sc-start">${D.starts.map(o => `<option value="${o}" ${o === sel.start ? 'selected' : ''}>${S.prettyName(sel.tonic)}${o}</option>`).join('')}</select></label>` : ''}
      <label>Fingering<select id="sc-opt">${D.options.map(o => `<option value="${o.id}" ${o.id === D.chosen.id ? 'selected' : ''}>${o.label}${(state.fing.prefs[D.skey] || 'default') === o.id ? ' (your default)' : ''}</option>`).join('')}</select></label>
      <div class="row">${isDefault ? '' : '<button id="sc-def">Make this my default</button>'}${nOv ? `<button class="ghost" id="sc-clear">Clear ${nOv} custom finger${nOv > 1 ? 's' : ''}</button>` : ''}</div>
      <div class="row"><button id="sc-drone" class="${A.Drone.playing && refOn == null ? 'on' : ''}">Drone on ${S.prettyName(sel.tonic)}</button><button id="sc-play">Play scale</button><button id="sc-trace">Trace</button></div>
      <button class="ghost" id="sc-kow">Set ${S.prettyName(S.TYPES[sel.type].minor ? relMajor(sel.tonic) : sel.tonic)} major as key of the week</button>
    </div>
    <div><div class="score" id="score"></div><p class="muted small">Numbers above the notes are fingers (0 = open string); Roman numerals below show the position. Tap a note to change its fingering.</p></div>
  </div>`;
  const re = () => { save(); vScales(el); };
  $$('[data-kw]', el).forEach(b => b.onclick = () => { sel.tonic = b.dataset.kw === 'maj' ? kow : relMinor(kow); sel.type = b.dataset.kw === 'maj' ? 'major' : 'harmonic'; sel.start = null; sel.opt = null; re(); });
  $('#sc-type').onchange = e => { const wasMinor = S.TYPES[sel.type].minor; sel.type = e.target.value; const nowMinor = S.TYPES[sel.type].minor; if (wasMinor !== nowMinor) sel.tonic = nowMinor ? relMinor(sel.tonic) : relMajor(sel.tonic); sel.start = null; sel.opt = null; re(); };
  $('#sc-key').onchange = e => { sel.tonic = e.target.value; sel.start = null; sel.opt = null; re(); };
  $('#sc-oct').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; sel.oct = +b.dataset.v; sel.start = null; sel.opt = null; re(); };
  const ss = $('#sc-start'); if (ss) ss.onchange = e => { sel.start = +e.target.value; sel.opt = null; re(); };
  $('#sc-opt').onchange = e => { sel.opt = e.target.value; re(); };
  const df = $('#sc-def'); if (df) df.onclick = () => { state.fing.prefs[D.skey] = D.chosen.id; toast('Saved as your default for this scale'); re(); };
  const cl = $('#sc-clear'); if (cl) cl.onclick = () => { delete state.fing.ov[D.skey]; re(); };
  $('#sc-drone').onclick = () => { if (A.Drone.playing && refOn == null) A.Drone.stop(); else { setDroneKey(sel.tonic); startDrone(); } vScales(el); };
  $('#sc-play').onclick = () => { const c = A.getCtx(); const t0 = c.currentTime + 0.1, dur = 0.42; D.notes.forEach((n, i) => A.playNote(n.midi, t0 + i * dur, dur * (i === D.notes.length - 1 ? 3 : 0.92), state.settings.timbre)); };
  $('#sc-trace').onclick = () => { state.traceSel = { tonic: S.TYPES[sel.type].minor ? sel.tonic : sel.tonic, mode: sel.type === 'chromatic' ? 'chromatic' : S.TYPES[sel.type].minor ? 'minor' : 'major' }; save(); go('trace'); };
  $('#sc-kow').onclick = () => { state.settings.keyOfWeek = S.TYPES[sel.type].minor ? relMajor(sel.tonic) : sel.tonic; toast('Key of the week: ' + S.prettyName(state.settings.keyOfWeek) + ' major'); re(); };
  drawScore(D, el);
}
function relMajor(minTonic) { const sp = S.spellDegrees(minTonic, S.TYPES.natural.asc)[2]; return S.LETTERS[sp.li] + (sp.acc > 0 ? '#'.repeat(sp.acc) : 'b'.repeat(-sp.acc)); }
function drawScore(D, el) {
  const box = $('#score', el);
  const { abc, spans } = S.toAbc(D.notes, D.chosen.result.states, D.sel.tonic, D.sel.type);
  const w = box.clientWidth || 700;
  try {
    ABCJS.renderAbc('score', abc, {
      add_classes: true, responsive: 'resize', staffwidth: Math.max(320, w - 30), scale: w > 800 ? 1.25 : 1.05,
      wrap: { minSpacing: 1.6, maxSpacing: 2.6, preferredMeasuresPerLine: w > 900 ? 3 : 2 },
      foregroundColor: 'currentColor', selectionColor: '#2a9d8f', paddingtop: 10, paddingbottom: 10,
      clickListener: (abcElem) => {
        const sc = abcElem && abcElem.startChar; if (sc == null) return;
        const i = spans.findIndex(s => sc >= s.start && sc < s.end);
        if (i >= 0) editFinger(D, i, el);
      }
    });
  } catch (e) { box.textContent = 'The score could not be drawn.'; }
}
function editFinger(D, i, el) {
  const n = D.notes[i], cur = D.chosen.result.states[i], ov = D.ovs[i];
  const strings = S.OPEN.map((o, s) => ({ s, ok: n.midi >= o && n.midi - o <= 26 }));
  let selS = ov && ov.s != null ? ov.s : cur.s;
  const pop = $('#pop');
  const draw = () => {
    pop.innerHTML = `<div class="card" role="dialog" aria-label="Edit fingering"><h2>${esc(S.noteLabel(n))}</h2>
      <div><div class="small muted">String</div><div class="opts">${strings.map(x => `<button data-s="${x.s}" class="${x.s === selS ? 'on' : ''}" ${x.ok ? '' : 'disabled'}>${S.STRINGS[x.s]}</button>`).join('')}</div></div>
      <div><div class="small muted">Finger</div><div class="opts">${[0, 1, 2, 3, 4].map(f => `<button data-f="${f}" class="${ov && ov.f === f && (ov.s == null || ov.s === selS) ? 'on' : (!ov && cur.f === f && cur.s === selS ? 'on' : '')}" ${f === 0 && n.midi !== S.OPEN[selS] ? 'disabled' : ''}>${f}</button>`).join('')}</div></div>
      <div class="row"><button class="ghost" id="ef-reset">Use automatic</button><span class="grow"></span><button id="ef-close">Close</button></div></div>`;
    $$('[data-s]', pop).forEach(b => b.onclick = () => { selS = +b.dataset.s; draw(); });
    $$('[data-f]', pop).forEach(b => b.onclick = () => {
      const all = state.fing.ov[D.skey] = state.fing.ov[D.skey] || {};
      all[i] = { s: selS, f: +b.dataset.f }; pop.hidden = true; save(); vScales(el);
    });
    $('#ef-reset').onclick = () => { const all = state.fing.ov[D.skey]; if (all) { delete all[i]; if (!Object.keys(all).length) delete state.fing.ov[D.skey]; } pop.hidden = true; save(); vScales(el); };
    $('#ef-close').onclick = () => { pop.hidden = true; };
  };
  draw(); pop.hidden = false;
  pop.onclick = e => { if (e.target === pop) pop.hidden = true; };
}

/* ================= settings ================= */
function vSettings(el) {
  const s = state.settings;
  el.innerHTML = `<div class="settings">
    <div class="card"><h2>Tuning</h2>
      <div class="row"><label for="st-a">Reference pitch A =</label><select id="st-a">${[438, 439, 440, 441, 442, 443, 444].map(v => `<option ${v === s.aRef ? 'selected' : ''}>${v}</option>`).join('')}</select><span class="muted">Hz</span></div></div>
    <div class="card"><h2>Microphone</h2>
      <div class="row"><span class="grow">Cancel the drone from the microphone (experimental)</span><div class="seg-ctl" id="st-aec"><button data-v="0" class="${s.aec ? '' : 'on'}">Off</button><button data-v="1" class="${s.aec ? 'on' : ''}">On</button></div></div>
      <p class="muted small">When the drone plays through the speaker, the microphone hears it too, which can confuse the tuner and trace. Headphones or earbuds for the drone give the cleanest result. This option uses the browser's echo cancellation to remove the drone instead; try it if you play the drone through the speaker.</p></div>
    <div class="card"><h2>Day</h2>
      <div class="row"><label for="st-day">A new practice day starts at</label><select id="st-day">${[0, 1, 2, 3, 4, 5, 6].map(v => `<option value="${v}" ${v === s.dayStart ? 'selected' : ''}>${String(v).padStart(2, '0')}:00</option>`).join('')}</select></div>
      <p class="muted small">Late-night sessions before this time still count toward the previous day. If you leave the app for more than 5 minutes, the step clock pauses at the moment you left.</p>
      <div class="row"><button id="st-restart">Restart today from step 1</button></div></div>
    <div class="card"><h2>Recent days</h2>${state.history.length ? `<ol class="steps">${state.history.slice(0, 10).map(h => { const used = h.steps.reduce((a, x) => a + x.el, 0), plan = h.steps.reduce((a, x) => a + x.min, 0); return `<li style="cursor:default;grid-template-columns:minmax(0,1fr) auto"><span>${esc(new Date(h.date + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }))} · ${h.steps.filter(x => x.done).length}/${h.steps.length} steps</span><span class="t">${fmt(used)} / ${fmtMin(plan)}</span></li>`; }).join('')}</ol>` : '<p class="muted">Finished days appear here.</p>'}</div>
    <div class="card"><h2>Backup</h2><p class="muted small">Everything is stored on this device only. Copy the backup text somewhere safe, or paste one here to restore it.</p>
      <div class="row"><button id="st-copy">Copy backup</button><button id="st-dl">Download backup file</button><label class="row" style="gap:6px"><button id="st-pick" type="button">Restore from file</button><input type="file" id="st-file" accept=".json,application/json" hidden></label></div>
      <textarea id="st-text" placeholder="Paste backup text here to restore"></textarea><div class="row"><button id="st-restore">Restore pasted backup</button></div></div>
    <div class="card"><h2>Install on your tablet</h2><p class="muted small">In Chrome, open the menu (⋮) and choose <b>Add to home screen</b> or <b>Install app</b>. It then opens full screen and works offline.</p></div>
  </div>`;
  $('#st-a').onchange = e => { s.aRef = +e.target.value; A.setARef(s.aRef); save(); };
  $('#st-aec').onclick = e => { const b = e.target.closest('button'); if (!b) return; s.aec = b.dataset.v === '1'; save(); A.Mic.restart(s.aec).catch(() => {}); vSettings(el); };
  $('#st-day').onchange = e => { s.dayStart = +e.target.value; save(); };
  $('#st-restart').onclick = () => { if (!confirmInline('restart', 'Tap again to restart today')) return; state.day = null; ensureDay(); go('routine'); };
  const dump = () => JSON.stringify(state);
  $('#st-copy').onclick = async () => { try { await navigator.clipboard.writeText(dump()); toast('Backup copied'); } catch (e) { $('#st-text').value = dump(); toast('Copy the text from the box'); } };
  $('#st-dl').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([dump()], { type: 'application/json' })); a.download = 'practice-room-backup-' + dayKey() + '.json'; a.click(); };
  $('#st-pick').onclick = () => $('#st-file').click();
  const restore = txt => { try { const o = JSON.parse(txt); if (!o || !o.steps) throw 0; localStorage.setItem(KEY, JSON.stringify(o)); location.reload(); } catch (e) { toast('That backup could not be read'); } };
  $('#st-file').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(restore); };
  $('#st-restore').onclick = () => restore($('#st-text').value);
}

/* ================= boot ================= */
ensureDay(); checkAway();
go(location.hash.slice(1) || 'routine');
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__app = { state, go, render };
}
