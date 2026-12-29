/* Practice Room: Full-screen tools, the session editor, sessions and the start screen. */
'use strict';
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
// minutes in a day: steps that alternate count once (the longest of their group, with anything that goes along with it)
function dayTotal(steps) { const g = {}; let t = 0; for (const s of steps) { if (s.alt) g[s.alt] = Math.max(g[s.alt] || 0, s.min + steps.reduce((a, q) => a + (q.withId === s.id ? q.min - steps.reduce((b, z) => b + (z.less && z.less.withId === q.id ? z.less.by : 0), 0) : 0), 0)); else if (!partnerOf(steps, s)) t += s.min; } return t + Object.values(g).reduce((a, b) => a + b, 0); }
function vEdit(c) {
  const x = sessById(editPlan) || sess(), steps = x.steps, today = x === sess();
  c.innerHTML = `<div style="max-width:900px;width:100%;margin:0 auto;display:grid;gap:12px">
    ${state.sessions.length > 1 ? `<div class="seg-ctl" id="ed-plan" style="justify-self:start">${state.sessions.map(q => `<button data-v="${q.id}" ${sel(q === x)}>${esc(q.name)}</button>`).join('')}</div>` : ''}
    <div class="row"><input type="text" id="ed-name" value="${esc(x.name)}" maxlength="40" aria-label="Session name" style="flex:1 1 200px">${dayPick(x)}</div>
    <div class="row"><span class="grow muted">Total <b id="ed-total">${fmtMin(dayTotal(steps))}</b></span><button id="ed-add">Add step</button><button class="primary" id="ed-done">Done</button></div>
    <ol class="editlist">${steps.map((s, i) => `<li data-i="${i}">
      <input type="text" value="${esc(s.name)}" data-f="name" aria-label="Step name">
      <input type="number" min="1" max="240" value="${s.min}" data-f="min" aria-label="Minutes">
      <select data-f="kind" aria-label="Type of step">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}" ${k === s.kind ? 'selected' : ''}>${v.label}</option>`).join('')}</select>
      <span class="row acts" style="gap:4px"><button class="icon" data-mv="-1" aria-label="Move up">↑</button><button class="icon" data-mv="1" aria-label="Move down">↓</button><button class="icon" data-del aria-label="Delete">✕</button></span>
      <input type="text" value="${esc(s.note || '')}" data-f="note" placeholder="Optional note shown during this step" style="grid-column:1/-1" aria-label="Note">
      ${s.alt && steps.filter(x => x.alt === s.alt).length > 1 ? `<div class="muted small" style="grid-column:1/-1">Alternates day by day with ${steps.filter(x => x.alt === s.alt && x !== s).map(x => esc(altName(steps, x))).join(', ')} <button class="ghost small" data-unalt>Stop alternating</button></div>` : partnerOf(steps, s) ? `<div class="muted small" style="grid-column:1/-1">${s.every ? 'Every other time there’s' : 'Only on days with'} ${esc(partnerOf(steps, s).name)} ${s.every ? '<button class="ghost small" data-each>Every time</button>' : ''}<button class="ghost small" data-unwith>Every day</button></div>` : ''}
      ${s.less && steps.some(x => x.id === s.less.withId) ? `<div class="muted small" style="grid-column:1/-1">${Math.max(1, s.min - s.less.by)} min on days with ${esc(steps.find(x => x.id === s.less.withId).name)} <button class="ghost small" data-unless>Always ${s.min}</button></div>` : ''}
      ${s.kind === 'shift' ? '<div style="grid-column:1/-1"><button class="small" data-shifts>Choose which shifts</button></div>' : ''}
    </li>`).join('')}</ol>
    <button class="ghost" id="ed-sess" style="justify-self:start">All sessions, and new ones from a preset</button></div>`;
  bindDayPick(c);
  // moving or removing steps keeps your place in today's session
  const keepPlace = fn => { const cur = curStep(); fn(); if (today) state.day.idx = Math.max(0, state.steps.findIndex(x => x.id === (cur || {}).id)); save(); render(); };
  $$('.editlist li', c).forEach(li => {
    const i = +li.dataset.i;
    $$('[data-f]', li).forEach(inp => inp.onchange = () => { const f = inp.dataset.f; steps[i][f] = f === 'min' ? Math.max(1, +inp.value || 1) : inp.value; if (f === 'kind') {
        // a step shared with another session becomes its own when it turns into something else
        if (state.sessions.some(q => q !== x && q.steps.some(z => z.id === steps[i].id))) steps[i].id = uid();
        ['scaleTypes', 'split', 'alt', 'withId', 'every', 'less', 'onePiece', 'otherPieces'].forEach(k => delete steps[i][k]); delete state.stepTools[steps[i].id];
      } save(); $('#ed-total').textContent = fmtMin(dayTotal(steps)); });
    const ua = $('[data-unalt]', li); if (ua) ua.onclick = () => { const g = steps[i].alt; keepPlace(() => { steps.filter(x => (partnerOf(steps, x) || {}).alt === g).forEach(x => { delete x.withId; delete x.every; }); steps.filter(x => x.alt === g).forEach(x => delete x.alt); }); };
    const uw = $('[data-unwith]', li); if (uw) uw.onclick = () => keepPlace(() => { delete steps[i].withId; delete steps[i].every; });
    const ea = $('[data-each]', li); if (ea) ea.onclick = () => keepPlace(() => { delete steps[i].every; });
    const ul = $('[data-unless]', li); if (ul) ul.onclick = () => keepPlace(() => { delete steps[i].less; });
    const cs = $('[data-shifts]', li); if (cs) cs.onclick = () => go('shifts');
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
  return `<div class="days" data-s="${x.id}" role="group" aria-label="Used automatically on">${WEEK.map(d => `<button data-d="${d}" ${sel(x.days.includes(d))}>${DAY_NAMES[d].slice(0, 2)}<span class="vh">${DAY_NAMES[d].slice(2)}</span></button>`).join('')}</div>`;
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
    el.innerHTML = `<div class="lbl">Level</div><div class="levels">${Object.entries(Presets.LEVELS).map(([k, v]) => `<button data-l="${k}" ${sel(k === level)}><b>${v.name}</b><span>${v.sub}</span></button>`).join('')}</div>
      <div class="lbl" style="margin-top:16px">Time to practise</div><div class="seg-ctl" id="pp-t">${Presets.TIMES.map(t => `<button data-v="${t}" ${sel(t === min)}>${fmtMin(t)}</button>`).join('')}</div>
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
    seedSvScales();
    state.sight.grade = L.sight;
    delete state.needSetup;
    state.day = null; ensureDay(); saveNow(); go('practice');
  } });
  $('#wl-restore', c).onclick = () => $('#wl-file', c).click();
  $('#wl-file', c).onchange = e => { const f = e.target.files[0]; if (f) f.text().then(restoreBackup); };
}
// replace everything on this device with a backup, then start again from it
async function restoreBackup(txt) {
  try {
    let o = JSON.parse(txt), log = null; if (o && o.practiceRoom) { log = o.log; o = o.state; }
    if (!o || !(o.steps || o.routine || (Array.isArray(o.sessions) && o.sessions.length))) throw 0;
    if (Array.isArray(log)) await dbDo('log', 'readwrite', s => { s.clear(); log.forEach(x => s.add(x)); }).catch(() => {});
    localStorage.setItem(KEY, JSON.stringify(o));
    clearTimeout(saveT); saveNow = () => {};   // leaving the page saves: that must not put the old data back
    location.reload();
  } catch (e) { toast('That backup could not be read'); }
}
let tapKey = null, tapT = 0;
function twoTap(k, msg) { if (tapKey === k && Date.now() - tapT < 3000) { tapKey = null; return true; } tapKey = k; tapT = Date.now(); toast(msg); return false; }
