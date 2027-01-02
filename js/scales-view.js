/* Practice Room: The scales step: untimed runs, timed runs, loops and the drill. */
'use strict';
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
    liveKeep = 60; clearTimeout(loopT); traceHush = false; stepTarget = null; el.classList.remove('running'); A.Mic.expect = A.Mic.also = null;
    if (!keepLook && paGuide) paGuide = null;
    if (!run) return;
    if (run.clip) { run.clip.drop(); run.clip = null; }
    cancelAnimationFrame(run.raf);
    if (run.timed && metroOwner === st.id) A.Metro.stop();
    const p = $('#p-metro'); if (p && p._redraw) p._redraw();
    if (!keepMarks) { run.els.forEach(e => { e.classList.remove('pa-cur', 'pa-good', 'pa-warn', 'pa-bad', 'pa-none', 'pa-pass'); e.style.color = ''; }); $$('.sign-mark', el).forEach(x => x.remove()); }
    run = null; A.Mic.expect = A.Mic.also = null;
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
    el.innerHTML = `<button class="icon ghost more" aria-label="Scale options">${I.more}</button>${ZOOMER}
      <div class="scales pills">${pills(items, sc, bests)}
      <div><div class="score" id="sc-score" style="position:relative"></div>
        <div class="navrow"><button id="sc-prev" ${sc.i === 0 ? 'disabled' : ''}>‹ Previous</button><b>${esc(it.label)} · ${D.oct} oct${D.bow ? `<span class="muted" style="font-weight:400"> · ${BOW_LABEL[D.bow]}</span>` : ''}</b><button class="primary" id="sc-next" ${last && allDone ? 'disabled' : ''}>${last ? (allDone ? 'All done ✓' : 'Finish ✓') : 'Next ›'}</button></div>
        <div class="playrow"><button class="primary" id="pa-go">${I.play} ${checked ? 'Play along' : 'Check run'}</button>${checked ? '' : '<button class="ghost small" id="pa-skip" title="Go straight to the timed play-along">skip</button>'}
          <span class="muted small">target ${npbOf(it) === 3 ? "♩." : "♩"}</span><input type="number" id="pa-tgt" value="${tgt}" min="30" max="240" style="width:72px" aria-label="Target tempo">
          <span class="res muted small" id="pa-res">${P.last && P.last.key === D.skey ? P.last.text : checked ? `No metronome: the run starts with your first note. ${['', 'One note', 'Two notes', 'Three notes'][npbOf(it)]} to a beat at the target is full speed.` : 'First, an untimed Check run: hold each note within ' + TOL() + '¢ to move on, taking as long as you like. Replay an earlier note to go back to it.'}</span>
          <span class="small" id="pa-best">${bestHtml(best)}</span></div>
        ${opts ? scaleOptions(D, '<button class="ghost" id="sc-list" style="justify-self:start">Change which scales are in the list, or the key of the week</button>') : ''}</div></div>`;
    $('#sc-score', el)._after = refreshSpots;
    drawScore($('#sc-score', el), D, draw);
    refreshSpots();
    $('.more', el).onclick = () => { opts = !opts; draw(); };
    if (opts) {
      bindScaleOptions(el, D, (k, v) => { const ref = it.pat ? svScale(it.type) : state.scaleList.find(x => x.type === it.type); if (k === 'oct') { ref.oct = v; delete ref.start; } if (k === 'start') ref.start = v; save(); draw(); });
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
  const pills = (items, sc, bests) => `<ol class="check" style="margin-right:40px">${items.map((x, i) => `<li data-i="${i}" class="${sc.done[ik(x)] ? 'done' : ''} ${i === sc.i ? 'cur' : ''}" title="${esc(x.label)}"><span class="b">${sc.done[ik(x)] ? '✓' : ''}</span><button class="lk" aria-current="${i === sc.i}">${x.short ? esc(x.short) : SHORT[x.type] || esc(x.label)}</button>${x.drill ? '' : pillBadge(bests[getScale(x.tonic, x.type, x.oct, x.start, x.pat).skey])}</li>`).join('')}</ol>`;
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
  const STAGES = [['drill', 'Landing drill', 'just the jump that goes wrong'], ['step', 'Step through', 'each note held in tune, untimed'], ['loop', 'Loop slowly', 'in time, getting faster']];
  function drawDrill(items, sc, last, allDone) {
    const dr = it.drill;
    el.innerHTML = `<button class="icon ghost more" aria-label="Scale options">${I.more}</button>${ZOOMER}
      <div class="scales pills">${pills(items, sc, state.day.best || {})}
      <div><p style="margin:10px 0 0">${esc(dr.text)}</p>
        <div class="score" id="sc-score" style="position:relative"></div>
        <div class="navrow"><button id="sc-prev" ${sc.i === 0 ? 'disabled' : ''}>‹ Previous</button><b>${esc(it.label)}</b><button class="primary" id="sc-next" ${last && allDone ? 'disabled' : ''}>${last ? (allDone ? 'All done ✓' : 'Finish ✓') : 'Next ›'}</button></div>
        <div class="playrow" id="dr-row"><button id="pa-go" hidden>${I.stop} Stop</button>${STAGES.map(([k, l, h]) => `<button data-st="${k}" title="${h}">${l}</button>`).join('')}
          <span class="res muted small" id="pa-res">Three in a row finishes each one. Start with the landing drill, ${STAGES[0][2]}; then the phrase note by note, then in time.</span></div></div></div>`;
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
    const z = el.offsetWidth ? br.width / el.offsetWidth : 1;   // the panel may be shown smaller to fit
    pop.style.top = ((r.bottom - br.top) / z + el.scrollTop + 4) + 'px'; pop.style.left = clamp((r.left - br.left) / z, 8, Math.max(8, br.width / z - 352)) + 'px';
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
  const tuning = () => { const L = ctx.lanes(); return { info: laneInfo(L.tonic, L.mode, L.type), J: tuneTable() }; };

  /* Untimed runs: the Check run (whole scale), Step through (a phrase, looped) and the Landing drill (two notes).
     The highlighted note moves on once you've held it in tune for a moment (a quarter to a third of a second), however you got there: sliding,
     rolling and feeling for it are all fine, and nothing asks you to play a note again. Where the note first landed and
     how long it took to settle are still noted for the trouble spots, but never hold you up. Replaying one of the last few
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
    let firstLand = [], marks = fresh(), p = 0, arr = null, streak = 0, wait = 0, lastTxt = '', departed = true, departT = 0, prevT = null, heldT = null;
    liveKeep = 300;
    run = { els, raf: 0, t0: A.getCtx().currentTime, clip: cfg.kind === 'check' ? runClip('check') : null };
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
      const sk = $('#st-skip', res); if (sk) sk.onclick = () => { marks[p] = { land: arr && arr.land, settle: null, passed: true, skipped: true }; next(); };
    };
    // the same note written again straight after (the top of a variation) is passed along with it
    const again = q => q > 0 && idx[q] === idx[q - 1] + 1 && D.notes[idx[q]].midi === D.notes[idx[q - 1]].midi;
    const next = () => {
      p++;
      while (p < N && again(p)) { marks[p] = { ...marks[p - 1] }; firstLand[p] = firstLand[p - 1]; const e = els[idx[p]]; if (e && marks[p].held != null) e.style.color = devShade(marks[p].held, col); p++; }
      if (p < N) { setCur(); return; }
      // end of the notes
      if (cfg.kind === 'check') { finishCheck(); return; }
      const clean = !marks.some(m => m.skipped);
      streak = clean ? streak + 1 : 0;
      if (streak >= 3) { stageDone(cfg.kind); stopRun(true); setGo(false); res.innerHTML = `${label} done: three in a row ✓`; toast(`${label}: three in a row`); return; }
      say(`${clean ? 'All in tune' : 'One skipped'} · ${streak} in a row (3 to finish)`);
      wait = performance.now() + 900;   // a moment to see the colours, then round again
    };
    const finishCheck = () => {
      const devs = D.notes.map(() => null), settle = D.notes.map(() => null);
      marks.forEach((m, q) => { devs[idx[q]] = firstLand[q] != null ? firstLand[q] : m.land; settle[idx[q]] = m.settle; });
      recordScaleRun(D.skey, 'check', devs, settle);
      const cold = noteCold(D.skey, devs, idx.map((i, q) => isOpen(D, i) || again(q)));
      logEvent('check', { skey: D.skey, bow: D.bow || null, tol: TOL(), dev: devs.map(r1), settle: settle.map(r1) });
      keepTrace('check', live.filter(d => d.t >= run.t0), idx.map((_, q) => tg(q)), { open: idx.map(i => isOpen(D, i)), thresh: A.Mic.thresh }, null, { skey: D.skey, bow: D.bow || null, dev: devs.map(r1) });
      if (run.clip) { run.clip.save({ kind: 'check', skey: D.skey, bow: D.bow || null, targets: idx.map((_, q) => +tg(q).toFixed(3)), open: idx.map(i => isOpen(D, i)), dev: devs.map(r1) }); run.clip = null; }
      state.day.checked[D.skey] = true;
      const fl = marks.map((m, q) => firstLand[q] != null ? firstLand[q] : m.land), first = fl.filter((v, q) => v != null && !again(q) && Math.abs(v) <= gate(q)).length, count = idx.filter((_, q) => !again(q)).length;
      let slow = -1; marks.forEach((m, q) => { if (m.settle != null && (slow < 0 || m.settle > marks[slow].settle)) slow = q; });
      const html = `Check run done: landed within ${TOL()}¢ first time on <b>${first} of ${count}</b> notes${cold}${slow >= 0 && marks[slow].settle > 1.5 ? ` · slowest to settle: ${noteName(D.notes[idx[slow]])} (${marks[slow].settle.toFixed(1)} s)` : ''}.`;
      P.last = { key: D.skey, text: html }; save();
      stopRun(true); setGo(false, 'Play along'); res.innerHTML = html; announce(html); refreshSpots();
    };
    // has this pitch been held for so many seconds, up to now: nearly every reading within 30¢ of it, and no gaps
    const heldFor = (pitch, secs, now) => {
      const w = live.filter(d => d.t > now - secs && d.midi != null); if (w.length < 10 || w[0].t > now - secs + 0.1 || now - w[w.length - 1].t > 0.1) return false;
      for (let i = 1; i < w.length; i++) if (w[i].t - w[i - 1].t > 0.15) return false;
      return w.filter(d => Math.abs(d.midi - pitch) < 0.3).length / w.length >= 0.9;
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
      // moving on: at least a quarter of a second on the note, and in tune over the last third
      if (arr && now - arr.t >= 0.25 && recent.length >= 8) {
        const c = recent.map(d => (d.midi - T) * 100), inside = c.filter(v => Math.abs(v) <= gate(p)).length / c.length, med = c.slice().sort((a, b) => a - b)[c.length >> 1];
        if (inside >= 0.8 && Math.abs(med) <= gate(p)) {
          marks[p].settle = now - (marks[p].t0 != null ? marks[p].t0 : arr.t); marks[p].passed = true;
          const e = els[idx[p]];
          if (e) { e.classList.remove('pa-cur'); e.style.color = devShade(med, col); marks[p].held = med; e.classList.remove('pa-pass'); void e.getBBox(); e.classList.add('pa-pass'); }
          prevT = heldT = T; departed = false; A.Mic.also = [D.notes[idx[p]].midi];   // it's probably still sounding
          next(); return;
        }
      }
      // going back: holding one of the last few notes (a different pitch from this one) moves the highlight to it.
      // Only once you've left the note just passed, so carrying on holding it doesn't count.
      if (!departed && (!lastR || prevT == null || Math.abs(lastR.midi - prevT) > 0.3)) { departed = true; departT = now; }
      // It has to be held, clearly and without a break, for 0.6 s: a false reading is usually shorter. An octave (or a
      // twelfth or two octaves) above what's being played is what a false reading looks like, so that takes 1.2 s.
      if (departed) for (let k = p - 1; k >= Math.max(0, p - 4); k--) {
        const Tk = tg(k); if (Math.abs(Tk - T) <= 0.5) continue;
        const ghost = [T, heldT].some(x => x != null && [12, 19, 24].some(o => Math.abs(Tk - x - o) < 0.5));
        if (now - departT < (ghost ? 1.2 : 0.6) || !heldFor(Tk, ghost ? 1.2 : 0.6, now)) continue;
        p = k; clearFrom(k); setCur(); departed = true; departT = now; prevT = null; A.Mic.also = null; return;
      }
      // status, with help if a note won't settle
      const since = arr ? now - arr.t : 0;
      let html = `${label} · note ${p + 1} of ${N} · hold it in tune to move on${cfg.kind !== 'check' ? ` · ${streak} in a row` : ''}`;
      if (arr && since > 4) {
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
    liveKeep = 300;
    run = { els: noteEls(), marks: [], raf: 0, clip: runClip('run') };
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
    // (the same note written twice or more in a row is followed as one: see stretches())
    const seq = stretches(T), G = seq.length, TG = seq.map(q => T[q.k]), len = D.notes.map(n => n.len || 1), units = seq.map(q => { let u = 0; for (let i = 0; i < q.n; i++) u += len[q.k + i]; return u; });
    const holds = (k, secs, need, now) => { const w = live.filter(d => d.t > now - secs && d.midi != null); if (w.length < (secs > 0.2 ? 10 : 4)) return null; const ok = w.filter(d => Math.abs(d.midi - TG[k]) < 0.5); return ok.length / w.length >= need ? ok[0].t : null; };
    const onsets = Array(G).fill(null);
    let fp = -1, curEl = null, lastHeard = 0, shownFp = -1;
    const loop = () => {
      if (!run) return;
      run.raf = requestAnimationFrame(loop);
      const now = c.currentTime, lag = A.Mic.lag();
      const rr = live.filter(d => d.t > now - 0.07 && d.midi != null), r = rr.map(d => d.midi).sort((a, b) => a - b);
      if (r.length) lastHeard = now;
      // follow: the note you're on moves when you've arrived at the next written note (or the one after, if one was missed)
      if (fp + 1 < G) { let at = holds(fp + 1, 0.1, 0.75, now); if (at != null) { onsets[fp + 1] = at; fp++; } else if (fp + 2 < G && (fp < 0 || Math.abs(TG[fp + 2] - TG[fp]) > 0.5) && (at = holds(fp + 2, 0.3, 0.85, now)) != null) { onsets[fp + 2] = at; fp += 2; } }
      A.Mic.expect = [0, 1, 2].map(j => D.notes[seq[Math.min(G - 1, Math.max(0, fp) + j)].k].midi);
      // the written note you're on: within a repeated one, by time
      let cur = -1; if (fp >= 0) { const q = seq[fp]; let t = now - onsets[fp]; cur = q.k; while (cur < q.k + q.n - 1 && t > len[cur] * uT) { t -= len[cur] * uT; cur++; } }
      const e = run.els[Math.max(0, cur)];
      if (e !== curEl) { if (curEl) curEl.classList.remove('pa-cur'); if (e) e.classList.add('pa-cur'); curEl = e; }
      if (cur !== shownFp) { shownFp = cur; if (cur >= 0) res.textContent = `Note ${cur + 1} of ${N}`; }
      // the trace's target notes: waiting just ahead until you start, then spaced at the target speed from where you are
      if (paGuide) {
        const from = Math.max(0, fp); let ahead = fp >= 0 ? onsets[fp] - lag : now - lag + 0.4;
        seq.forEach((q, j) => {
          let a, b; const long = units[j] * uT;
          if (j < fp) { b = onsets[j + 1] != null ? onsets[j + 1] - lag : null; a = onsets[j] != null ? onsets[j] - lag : (b != null ? b - uT : 0); if (b == null) b = a + long; }
          else { a = j === fp + 1 && fp >= 0 ? Math.max(now - lag, ahead) : ahead; b = a + (j === G - 1 && units[j] === 1 ? 2 * uT * npb : long); if (j === fp) b = Math.max(now - lag, b); ahead = (j === from ? a : ahead) + long; }
          let t = a; for (let i = 0; i < q.n; i++) { const n = paGuide.notes[q.k + i]; n.t0 = t; t += (b - a) * len[q.k + i] / units[j]; n.t1 = t; }
        });
        paGuide.end = paGuide.notes[N - 1].t1 + 1;
      }
      if (fp < 0) { if (now - begun > 30) { stopRun(); setGo(false); res.textContent = 'Didn’t hear the first note. Press Play along to try again.'; } return; }
      // finished: the last note has sounded and stopped, or a silence after running out, or far too long
      const start = onsets.find(x => x != null), expEnd = start + units.reduce((x, y) => x + y, 0) * uT + 2 * uT * npb;
      const lastDone = fp === G - 1 && now - onsets[G - 1] > 0.6 && now - lastHeard > 0.3;
      const gaveUp = now - lastHeard > 2.5;
      const hardStop = now > expEnd + Math.max(10, 1.5 * (expEnd - start));
      if (lastDone || gaveUp || hardStop || (fp === G - 1 && now - onsets[G - 1] > Math.max(3, 1.5 * units[G - 1] * uT))) finish(now, lag);
    };
    const finish = (now, lag) => {
      cancelAnimationFrame(run.raf);
      const first = onsets.find(x => x != null);
      const frames = live.filter(d => d.t >= first - 0.4 && d.t <= now);
      const how = { npb, target: tgtBpm, open: D.notes.map((_, i) => isOpen(D, i)), thresh: A.Mic.thresh, ...(D.pat ? { len } : {}) }, r2 = scoreScaleRun(frames, T, how);
      keepTrace('run', frames, T, how, r2, { skey: D.skey, bow: D.bow || null });
      run.marks = r2.notes.map(x => ({ rep: x.rep, k: x.dev == null ? 'none' : Math.abs(x.dev) > 50 ? 'bad' : devColor(x.dev), dev: x.dev }));
      run.marks.forEach((k, i) => { const x = run.els[i]; if (!x) return; x.classList.remove('pa-cur'); x.classList.add('pa-' + k.k); if (k.dev != null) x.style.color = devShade(Math.abs(k.dev) > 50 ? 99 : k.dev, pcol); });
      if (paGuide) {
        r2.notes.forEach((x, k) => { const n = paGuide.notes[k]; if (x.onset != null) { n.t0 = x.onset - lag; n.t1 = (x.end != null ? x.end : x.onset + uT) - lag; } n.dev = x.dev == null ? null : Math.abs(x.dev) > 50 ? 99 : x.dev; n.marked = x.dev != null; });
        paGuide.done = true; paGuide.data = frames; paGuide.end = Math.max(...paGuide.notes.map(n => n.t1));
      }
      const cnt = k => run.marks.filter(x => x.k === k && !x.rep).length;
      // sharp and flat as signs too, for anyone who can't rely on the colours
      if (state.settings.signs) r2.notes.forEach((x, k) => { if (!x.rep && x.dev != null && Math.abs(x.dev) >= 12.5) markSign(run.els[k], Math.abs(x.dev) > 50 ? '×' : x.dev > 0 ? '▲' : '▼'); });
      if (run.clip) { run.clip.save({ kind: 'run', skey: D.skey, bow: D.bow || null, target: tgtBpm, npb, targets: T.map(x => +x.toFixed(3)), open: D.notes.map((_, i) => isOpen(D, i)), result: { score: r2.score, grade: r2.grade, notes: r2.notes.map(x => ({ dev: r1(x.dev), set: r1(x.set), step: r1(x.step), on: x.onset == null ? null : +(x.onset - run.clip.t0).toFixed(3) })) } }); run.clip = null; }
      let html;
      if (r2.heard < N * 0.75) html = `Stopped after ${r2.heard} of ${N} notes. Play the whole scale to get a grade (or play a little louder if notes were missed).`;
      else {
        recordScaleRun(D.skey, 'run', r2.notes.map(x => x.dev == null ? null : Math.abs(x.dev) > 50 && Math.abs(x.dev) < 1100 ? 99 * Math.sign(x.dev) : x.dev), null, r2.notes.map(x => x.gap));
        logEvent('run', { skey: D.skey, bow: D.bow || null, score: r2.score, grade: r2.grade, pitch: r2.pitch, tune: r2.tune, steps: r2.steps, tone: r2.tone, even: r2.timing, bpm: r2.bpm, target: tgtBpm, dev: r2.notes.map(x => r1(x.dev)), gap: r2.notes.map(x => x.gap), set: r2.notes.map(x => r1(x.set)), step: r2.notes.map(x => r1(x.step)), held: r2.held });
        const best = (state.day.best = state.day.best || {})[D.skey];
        const isBest = !best || r2.score > best.score || (r2.score === best.score && r2.bpm > best.bpm);
        if (isBest) state.day.best[D.skey] = { score: r2.score, grade: r2.grade, bpm: r2.bpm };
        const f = v => v == null ? '–' : v + '%';
        html = `<b class="gr ${r2.grade[0].toLowerCase()}">${r2.grade}</b> ${r2.score}%${r2.bpm ? ` · ♩ ${r2.bpm} <span class="muted">(target ${tgtBpm})</span>` : ''}${isBest && best ? ' · <b>new best today!</b>' : ''}
          <br><span class="muted">In tune ${f(r2.tune)} · Intervals ${f(r2.steps)} · Tone ${f(r2.tone)} · Evenness ${f(r2.timing)}${r2.held ? ` · held back by ${r2.held}` : ''}</span>
          <br>${cnt('good')} in tune · ${cnt('warn')} a little off · ${cnt('bad')} out${r2.hold ? ` · held up going into ${noteName(D.notes[r2.hold.k])} (${r2.hold.ratio.toFixed(1)}× a note)` : ''}`;
        if (isBest) { const bb = $('#pa-best', el); if (bb) bb.innerHTML = bestHtml(state.day.best[D.skey]); }
        markPill(sc_i(), state.day.best[D.skey]);
      }
      P.last = { key: D.skey, text: html }; save();
      res.innerHTML = html; announce(html);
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
    A.Metro.start({ bpm, beats: count, sub: 1, accent: m.accent, ramp: { on: false }, muted: m.vol <= 0 });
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
      <div class="row" style="margin:8px 0 12px"><span class="muted">Key of the week</span><select id="se-kow" aria-label="Key of the week">${MAJ_KEYS.map(k => `<option value="${k}" ${k === state.settings.keyOfWeek ? 'selected' : ''}>${S.prettyName(k)}</option>`).join('')}</select><span class="muted small">Major and minor both start on this note.</span></div>
      ${split ? `<p class="muted small" style="margin:0 0 10px">${esc(curStep().name)} splits the list over two days. Day A: ${CORE_AB.A.map(t => S.TYPES[t].label.toLowerCase()).join(', ')}. Day B: ${CORE_AB.B.map(t => S.TYPES[t].label.toLowerCase()).join(', ')}, and a review of the Day A item with the most trouble spots. Today is Day ${state.day.coreAB || 'A'}; switch from the menu. ${curStep().kind === 'scalevar' ? '' : 'The ticks below are the list used elsewhere (the Scales tool).'}</p>` : ''}
      ${sv ? `<p class="muted small" style="margin:0 0 10px">Scale variations start with a short drill on the phrase from your regular scales that has been going wrong most, then ${svShort(curStep()) ? 'the major or a minor of the key of the week (each pattern swaps between them from one time to the next)' : 'the major and a minor of the key of the week'}, in today’s pattern: broken thirds, fourths, 3-note groups or sixths, one a day in turn. ${svShort(curStep()) ? 'Give the section more than 15 minutes to play both.' : ''} Pick another pattern for today from the menu.</p>` : ''}
      ${sv ? '' : `<ol class="check" style="grid-auto-flow:row">${state.scaleList.map((x, i) => { const on = own ? own.includes(x.type) : x.on; return `<li data-i="${i}" class="${on ? 'done' : ''}"><span class="b">${on ? '✓' : ''}</span><button class="lk" aria-pressed="${!!on}">${S.TYPES[x.type].label}</button></li>`; }).join('')}</ol>`}`;
    $('#se-kow', el).onchange = e => { state.settings.keyOfWeek = e.target.value; state.day.scales = { i: 0, done: {} }; state.day.svSc = null; state.day.coreReview = null; state.day.svDrill = null; save(); };
    $$('.check li', el).forEach(li => li.onclick = () => {
      const x = state.scaleList[+li.dataset.i];
      if (own) { const j = own.indexOf(x.type); if (j >= 0) { if (own.length > 1) own.splice(j, 1); } else own.push(x.type); state.day.scales = { i: 0, done: {} }; }
      else x.on = !x.on;
      save(); drawEdit();
    });
    $('#se-done', el).onclick = () => { draw(); restartDrone(); };
    fitScreen();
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
