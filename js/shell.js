/* Practice Room: Screens and navigation: routing, full screen, the top bar, the menu, tune-up and finish. */
'use strict';
/* ================= routing ================= */
let toastT = 0;
// say something to a screen reader without showing it (results that appear quietly on screen)
function announce(html) { const d = document.createElement('div'); d.innerHTML = html; $('#say').textContent = d.textContent.replace(/\s+/g, ' ').trim(); }
// the menu and the pop-up sheets: focus moves in when they open and back when they close, the page behind is out of
// reach meanwhile, and Escape closes them
{
  let from = null;
  const isOpen = () => !$('#menu').hidden || !$('#sheet').hidden;
  const sync = () => {
    const app = $('.app'), was = app.inert, now = isOpen(); app.inert = now;
    if (now && !was) { from = document.activeElement; const b = $((!$('#sheet').hidden ? '#sheet' : '#menu') + ' button'); if (b) b.focus({ preventScroll: true }); }
    if (!now && was) { const back = from && (from.isConnected ? from : from.id && document.getElementById(from.id)); if (back) back.focus({ preventScroll: true }); from = null; }   // the bar may have been redrawn meanwhile
  };
  const mo = new MutationObserver(sync); ['#menu', '#sheet'].forEach(q => mo.observe($(q), { attributes: true, attributeFilter: ['hidden'] }));
  document.addEventListener('keydown', e => { if (e.key !== 'Escape' || !isOpen()) return; if (!$('#sheet').hidden) $('#sheet').hidden = true; else closeMenu(); });
}
function toast(msg, act) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT);
  if (act) { const b = document.createElement('button'); b.className = 'toast-act'; b.textContent = act.label; b.onclick = () => { t.hidden = true; act.fn(); }; t.append(b); }
  toastT = setTimeout(() => { t.hidden = true; }, act ? 9000 : 3200);
}
// put time back on the current section (after an automatic pause that shouldn't have counted against you)
function countBack(secs) { const st = curStep(); if (!st || secs <= 0) return; prog(st.id).el += secs; save(); tickTop(); toast(`Added ${fmt(secs)} to ${st.name}`); }
const ROUTES = ['practice', 'tuner', 'drone', 'metro', 'trace', 'scales', 'settings', 'edit', 'sessions', 'record', 'shifts'];
const TOOL_TITLES = { tuner: 'Tuner', drone: 'Drone', metro: 'Metronome', trace: 'Intonation trace', scales: 'Scales', settings: 'Settings', edit: 'Edit session', sessions: 'Sessions', record: 'Recordings', shifts: 'My shifts' };
let route = 'practice';
function go(r) { if (!ROUTES.includes(r)) r = 'practice'; if (location.hash !== '#' + r) history.replaceState(null, '', '#' + r); route = r; A.stopNotes(); closeMenu(); render(); }
window.addEventListener('hashchange', () => go(location.hash.slice(1)));
let cleanup = [];
function render() {
  cleanup.forEach(f => { try { f(); } catch (e) {} }); cleanup = [];
  ensureDay();
  const c = $('#content');
  c.innerHTML = ''; c.style.justifyContent = ''; c.classList.remove('staged', 'stand'); fitWatch.disconnect(); fitHold = false;
  const dock = $('#dock'); dock.hidden = true;
  $('#top').hidden = !!state.needSetup;
  if (state.needSetup) { vWelcome(c); return; }
  renderTop();
  if (route === 'practice') {
    if (!state.day.tuned) vTune(c);
    else if (state.day.finished || !state.steps.length) vFinished(c);
    else vPractice(c);
    fitScreen();
  } else ({ tuner: vTunerTool, drone: vDroneTool, metro: vMetroTool, trace: vTraceTool, scales: vScalesTool, settings: vSettings, edit: vEdit, sessions: vSessions, record: vRecord, shifts: vShifts })[route](c);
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
    ${inRoutine ? `<button class="tm ok" id="tb-tm"><span id="tb-tmv">0:00</span><small id="tb-tgt"></small><span id="tb-ic"></span><span class="vh">Pause or resume the timer</span></button>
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
  const dw = $('#dw-tm'); if (dw) { dw.className = 'dw-tm tm ' + c; dw.innerHTML = `${fmt(e)}<small> / ${fmt(tg)}</small>${state.day.running ? '' : I.play}<span class="vh"> Pause or resume the timer</span>`; }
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
const sessPick = id => `<div class="seg-ctl" id="${id}">${state.sessions.map(x => `<button data-v="${x.id}" ${sel(x === sess())}>${esc(x.name)}</button>`).join('')}</div>`;
function bindSessPick(id, root, after) {
  const g = $('#' + id, root); if (!g) return;
  g.onclick = e => { const b = e.target.closest('button'); if (!b || b.dataset.v === sess().id) return; stopStepAudio(); setPlan(b.dataset.v); go('practice'); if (after) after(); };
}
let dwOpts = false;   // the day list's options showing (Music stand layout; Classic always shows everything)
function openMenu() {
  const m = $('#menu'); m.hidden = false;
  const d = state.day, going = d.tuned && !d.finished && curStep(), rowS = 'class="row small" style="gap:8px;align-items:center;flex-wrap:wrap"';
  m.innerHTML = `<div class="drawer" role="dialog" aria-label="Menu">
    <div class="dw-top">${going ? '<button class="dw-tm tm" id="dw-tm"></button><button class="next" id="dw-next">Next ›</button>' : '<span></span><span></span>'}<button class="icon ghost dw-x" id="dw-x" aria-label="Close menu">✕</button></div>
    <div class="row"><b class="grow" style="font-size:18px">Today${state.sessions.length > 1 ? ` <span class="muted small" style="font-weight:400">· ${esc(sess().name)}</span>` : ''}</b><span class="muted small">${fmt(state.steps.reduce((a, s) => a + elapsed(s), 0))} of ${fmtMin(state.steps.reduce((a, s) => a + s.min, 0))}</span></div>
    <ol class="mlist">${state.steps.map((s, i) => `<li data-i="${i}" class="${prog(s.id).done ? 'done' : ''} ${i === d.idx && d.tuned && !d.finished ? 'cur' : ''}"><span class="n">${prog(s.id).done ? '✓' : i + 1}</span><button class="lk">${esc(s.name)}</button><button class="t" data-et="${i}">${fmt(elapsed(s))} / ${s.min}m<span class="vh"> Set the time for ${esc(s.name)}</span></button></li>`).join('')}</ol>
    <details class="dw-opts" ${dwOpts || !standOn() ? 'open' : ''}><summary>Change today</summary><div class="dw-in">
      <p class="muted small" style="margin:2px 10px 0">Tap a time in the list to set it yourself, e.g. for practice done in another app.</p>
      <div class="row" style="gap:4px"><button class="ghost" data-r="edit" style="display:flex;gap:8px;align-items:center">${I.edit}Edit session</button><button class="ghost" data-r="sessions">Sessions</button>
      ${altGroups(sess().steps).map(g => { const base = sess().steps, ms = base.filter(x => x.alt === g), i = ms.findIndex(x => x.id === altPick(base, g)), nx = ms[(i + 1) % ms.length]; return `<button class="ghost small" data-swap="${g}">${esc(altName(base, nx))} instead today</button>`; }).join('')}
      ${sess().steps.filter(x => x.every && (p => p && altPick(sess().steps, p.alt) === p.id)(partnerOf(sess().steps, x))).map(x => `<button class="ghost small" data-in="${x.id}">${inToday(x) ? 'Leave out' : 'Add'} ${esc(x.name.toLowerCase())} today</button>`).join('')}</div>
      ${state.sessions.length > 1 ? `<div ${rowS}><span class="muted">Session today</span>${sessPick('mn-plan')}</div>` : ''}
      ${state.steps.some(x => x.kind === 'scalevar') ? `<div ${rowS}><span class="muted">Scale variation today</span><div class="seg-ctl" id="mn-sv">${SV_ORDER.map(p => `<button data-v="${p}" ${sel(state.day.svPat === p)}>${S.VARIATIONS[p].label.replace('Broken ', '')}</button>`).join('')}</div></div>` : ''}
      ${state.steps.some(x => x.kind === 'scales' && x.split) ? `<div ${rowS}><span class="muted">Core scales today</span><div class="seg-ctl" id="mn-ab">${['A', 'B'].map(v => `<button data-v="${v}" ${sel((state.day.coreAB || 'A') === v)}>Day ${v}</button>`).join('')}</div></div>` : ''}
    </div></details>
    <h4>Tools</h4>
    <div class="tools">${['tuner', 'drone', 'metro', 'trace', 'scales'].map(r => `<button data-r="${r}">${I[r]}${r === 'trace' ? 'Trace' : TOOL_TITLES[r]}</button>`).join('')}<button data-r="settings">${I.gear}Settings</button></div>
  </div>`;
  $('#dw-x').onclick = closeMenu;
  if (going) { $('#dw-tm').onclick = () => { state.day.running ? pauseTimer() : startTimer(); tickTop(); }; $('#dw-next').onclick = () => { closeMenu(); openNextSheet(); }; tickTop(); }
  const reopen = () => { dwOpts = standOn(); openMenu(); };
  $('.dw-opts', m).ontoggle = e => { if (!m.hidden && e.target.isConnected) dwOpts = standOn() && e.target.open; };
  m.onclick = e => { if (e.target === m) closeMenu(); };
  $$('[data-r]', m).forEach(b => b.onclick = () => go(b.dataset.r));
  $$('.mlist li', m).forEach(li => li.onclick = () => jumpTo(+li.dataset.i));
  $$('[data-et]', m).forEach(b => b.onclick = e => { e.stopPropagation(); editTime(b.closest('li'), state.steps[+b.dataset.et]); });
  const svB = $('#mn-sv', m); if (svB) svB.onclick = e => { const b = e.target.closest('button'); if (!b) return; stopStepAudio(); state.day.svPat = b.dataset.v; state.day.svSc = null; save(); if (curStep() && curStep().kind === 'scalevar') go('practice'); reopen(); };
  const abB = $('#mn-ab', m); if (abB) abB.onclick = e => { const b = e.target.closest('button'); if (!b) return; stopStepAudio(); state.day.coreAB = b.dataset.v; state.day.scales = { i: 0, done: {} }; state.day.coreReview = null; save(); if (curStep() && curStep().kind === 'scales') go('practice'); reopen(); };
  $$('[data-swap]', m).forEach(b => b.onclick = () => { stopStepAudio(); const nx = swapAlt(b.dataset.swap); toast(`${altName(sess().steps, nx)} today`); go('practice'); });
  $$('[data-in]', m).forEach(b => b.onclick = () => { const x = sess().steps.find(q => q.id === b.dataset.in); stopStepAudio(); setIn(x, !inToday(x)); go('practice'); reopen(); });
  bindSessPick('mn-plan', m, reopen);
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
function closeMenu() { $('#menu').hidden = true; dwOpts = false; }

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
