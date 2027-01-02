/* Practice Room: The practice screen: lays out a step's main panel and its tools. */
'use strict';
/* ================= practice view ================= */
const WIDE = matchMedia('(min-width:900px) and (orientation:landscape)');
WIDE.addEventListener('change', () => { if (route === 'practice' && !standOn()) render(); });   // (the Music stand layout resizes itself, so turning the tablet doesn't stop a run)
function toolOn(st, tool) { const o = state.stepTools[st.id]; return o && tool in o ? o[tool] : !!KINDS[st.kind].tools[tool]; }
// put a panel together. If something goes wrong in one, the others, the tools and the rest of the screen still work
function panel(id, mount) {
  try { mount(); } catch (e) {
    console.error(e); logEvent('fault', { where: id, text: String(e && e.message).slice(0, 200) });
    const el = $(id); if (!el) return;
    el.innerHTML = '<p>This part couldn’t be shown. Everything else still works, and your practice is saved.</p><button data-again>Try again</button>'; $('[data-again]', el).onclick = () => render();
  }
}
function vPractice(c) {
  const st = curStep(), K = KINDS[st.kind];
  const tools = Object.keys(K.tools);
  const on = tools.filter(t => toolOn(st, t));
  const ctx = practiceContext(st);
  let main = '';
  if (st.note) main += `<div class="muted small">${esc(st.note)}</div>`;
  if (LISTEN.includes(st.kind)) main += '<div class="pn" id="m-name"></div>';
  if (st.kind === 'tone') main += '<div class="panel tone" id="m-tone"></div>';
  if (st.kind === 'scales' || st.kind === 'scalevar') main += '<div class="panel" id="m-scales"></div>';
  if (st.kind === 'pieces') main += '<div class="panel" id="m-pieces"></div>';
  if (st.kind === 'sight') main += '<div class="panel" id="m-sight"></div>';
  if (st.kind === 'fingers') main += '<div class="panel" id="m-fingers"></div>';
  if (st.kind === 'shift') main += '<div class="panel" id="m-shift"></div>';
  if (st.kind === 'warm') main += '<div class="panel" id="m-warm"></div>';
  const hasMain = ['warm', 'tone', 'scales', 'scalevar', 'pieces', 'sight', 'fingers', 'shift'].includes(st.kind);
  if (!hasMain && !on.length) main += `<div class="hero"><div><div class="big tm ok" id="hero-tm">0:00</div><p class="muted">of ${fmtMin(st.min)}</p></div></div>`;
  const order = ['metro', 'drone', 'trace'].filter(t => on.includes(t));
  // wide landscape: the step's main thing on the left, tools stacked in a column on the right, all on one screen.
  // With no main panel, a tool takes the main area: the metronome for vibrato, otherwise the trace.
  const mainTool = hasMain ? null : st.kind === 'vibrato' && order.includes('metro') ? 'metro' : order.includes('trace') ? 'trace' : null;
  const traceMain = mainTool === 'trace';
  const staged = WIDE.matches && order.length && (hasMain || (mainTool && order.length > 1));
  const hero = t => t === 'metro' && !hasMain && (mainTool === 'metro' || order.length === 1) ? ' hero' : '';
  const stand = standOn();
  c.classList.toggle('staged', !!staged && !stand); c.classList.toggle('stand', stand);
  if (stand) {
    // the sheet across the top (or the whole page if there are no tools), with the tools under it: the trace wide, the
    // rest beside it (see fit.js)
    fitHold = true;
    const lead = mainTool || (!hasMain && order.length === 1 ? order[0] : null), rest = order.filter(t => t !== lead), ctl = rest.filter(t => t !== 'trace');
    if (st.note) main = main.replace('class="muted small"', 'class="muted small note"');
    c.innerHTML = `<div class="stage"><div class="maincol ${rest.includes('trace') ? '' : 'grow'}">${main}${lead ? `<div class="panel fill${lead === 'trace' ? '' : ' hero'}" id="p-${lead}"></div>` : ''}</div>
      ${rest.length ? `<div class="side ${rest.includes('trace') ? '' : 'solo'}">${rest.includes('trace') ? '<div class="panel fill" id="p-trace"></div>' : ''}${ctl.length ? `<div class="ctl">${ctl.map(t => `<div class="panel" id="p-${t}"></div>`).join('')}</div>` : ''}</div>` : ''}</div>`;
  } else if (staged) {
    const side = order.filter(t => t !== mainTool);
    c.innerHTML = `<div class="stage"><div class="maincol">${main}${mainTool ? `<div class="panel fill${hero(mainTool)}" id="p-${mainTool}"></div>` : ''}</div>
      <div class="side">${side.map(t => `<div class="panel ${t === 'trace' ? 'fill' : ''}" id="p-${t}"></div>`).join('')}</div></div>`;
  } else {
    main += `<div class="grid" id="tools-grid">${order.map(t => `<div class="panel ${t === 'trace' ? 'wide' : ''}${hero(t)}" id="p-${t}"></div>`).join('')}</div>`;
    c.innerHTML = main;
    if (!hasMain && order.length === 1 && order[0] !== 'trace') { $('#tools-grid').style.cssText = 'max-width:640px;width:100%;margin:0 auto'; }
    if (!hasMain && on.length) c.style.justifyContent = 'center';
  }
  if (st.kind === 'tone') panel('#m-tone', () => mountTone($('#m-tone'), st));
  if (st.kind === 'sight') panel('#m-sight', () => mountSight($('#m-sight'), st));
  if (st.kind === 'scales' || st.kind === 'scalevar') panel('#m-scales', () => mountScalesStep($('#m-scales'), ctx, st));
  if (st.kind === 'pieces') panel('#m-pieces', () => mountPieces($('#m-pieces'), st));
  if (st.kind === 'fingers') panel('#m-fingers', () => mountFingers($('#m-fingers'), st));
  if (st.kind === 'shift') panel('#m-shift', () => mountShift($('#m-shift')));
  if (st.kind === 'warm') panel('#m-warm', () => mountWarm($('#m-warm'), st));
  if (on.includes('metro')) panel('#p-metro', () => mountMetro($('#p-metro'), st.kind === 'fingers' ? { key: 'fw' + fwDrill(), def: FW.TEMPO0[fwDrill()] } : { key: st.id, daily: K.dailyTempo, def: K.dailyTempo || (st.kind === 'tone' ? 60 : 80) }));
  if (on.includes('drone')) panel('#p-drone', () => mountDrone($('#p-drone'), ctx.drone));
  if (on.includes('trace')) panel('#p-trace', () => mountTrace($('#p-trace'), { vibrato: st.kind === 'vibrato', lanes: ctx.lanes, chromOnly: ctx.chromOnly, fill: stand || !!staged, compact: (stand || !!staged) && !traceMain, height: st.kind === 'vibrato' ? 300 : hasMain ? 200 : 300, keyPick: !['scales', 'scalevar', 'vibrato', 'shift'].includes(st.kind), shift: st.kind === 'shift' ? shiftLanes : null }));
  if (LISTEN.includes(st.kind)) { panel('#m-name', () => mountPieceName($('#m-name'), st)); listenIn(st); }
  if (st.kind === 'shift') coverTrace();
  // tool switches along the bottom
  const dock = $('#dock');
  if (tools.length) {
    dock.hidden = false; const open = stand || state.ui.dockOpen; dock.classList.toggle('open', open);
    dock.innerHTML = `<button class="tt" id="dk-t">Tools ${I.up}</button>` + (open ? tools.map(t => `<button class="sw ${on.includes(t) ? 'on' : ''}" aria-pressed="${!!(on.includes(t))}" data-tool="${t}"><span class="k"></span>${TOOL_NAMES[t]}</button>`).join('') : '');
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
  if (stand) { fitHold = false; fitScreen(); watchFit(); }
}
// context for the current step: which key the drone and trace lanes follow
function practiceContext(st) {
  const pcOfName = t => { const p = S.parseName(t); return S.pcOf(p.li, p.acc); };
  if (st.kind === 'scales' || st.kind === 'scalevar') {
    return {
      drone: { key: st.id, get: () => { const i = currentScaleItem(); return pcOfName(i ? (i.lanes ? i.lanes.tonic : i.tonic) : state.settings.keyOfWeek); }, set: null, name: () => { const i = currentScaleItem(); return S.prettyName(i ? (i.lanes ? i.lanes.tonic : i.tonic) : state.settings.keyOfWeek); }, fixedLabel: 'follows the scale' },
      lanes: () => {
        const i = currentScaleItem(); if (!i) return { tonic: state.settings.keyOfWeek, mode: 'major' };
        // a dominant 7th is measured in, and all of its notes belong to, its home key
        return i.lanes && i.type === 'arpDom7' ? i.lanes : { ...(i.lanes || { tonic: i.tonic, mode: i.type === 'chromatic' ? 'chromatic' : S.TYPES[i.type].minor ? 'minor' : 'major' }), type: i.type };
      }
    };
  }
  if (st.kind === 'shift') return { drone: { key: st.id, get: () => pcOfName(state.settings.keyOfWeek), set: null, name: () => S.prettyName(state.settings.keyOfWeek), fixedLabel: 'the key note' }, lanes: () => { const s = nowShift(); return { tonic: s.tonic, mode: s.minor ? 'minor' : 'major', type: s.minor ? 'harmonic' : 'major' }; } };
  // in real music accidentals turn up all the time, so the trace aims at the nearest semitone (the key only sets
  // what just intonation is measured from)
  const chrom = ['pieces', 'study', 'sight'].includes(st.kind);
  return {
    drone: { key: st.id, get: () => state.droneNote[st.id] != null ? state.droneNote[st.id] : pcOfName(state.settings.keyOfWeek), set: v => { state.droneNote[st.id] = v; save(); } },
    lanes: chrom ? () => ({ tonic: state.ui.traceKey.tonic, mode: 'chromatic' }) : () => state.ui.traceKey,
    chromOnly: chrom
  };
}
