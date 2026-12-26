/* Practice Room: Finger work panel. */
'use strict';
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
  const seg = (k, vals, labels) => `<div><div class="lbl">${{ str: 'String', pos: 'Position', pat: 'Fingers', slur: 'Slur', rhy: 'Rhythm', cell: 'Pattern', pair: 'Strings' }[k]}</div><div class="seg-ctl" data-k="${k}">${vals.map((v, i) => `<button data-v="${v}" ${sel(String(o[k]) === String(v))}>${labels ? labels[i] : v}</button>`).join('')}</div></div>`;
  const opts = () => {
    const pos = seg('pos', [1, 3], ['1st', '3rd']), str = seg('str', FW.STRINGS), pat = seg('pat', ['23', '12', '34'], ['2–3', '1–2', '3–4']);
    if (drill === 1) return str + pos + pat + seg('slur', [4, 8]);
    if (drill === 2) return str + pos + pat + seg('rhy', ['ls', 'sl', 'even'], ['Long–short', 'Short–long', 'Even']);
    if (drill === 3) return str + pos + pat + seg('cell', ['alt', 'sch'], ['Alternating', 'Schradieck']);
    return seg('pair', ['EA', 'AD', 'DG'], ['E–A', 'A–D', 'D–G']) + pat;
  };
  const last = state.fw.log.find(x => x.drill === drill && x.date !== state.day.date);
  el.innerHTML = `${ZOOMER}<div class="seg-ctl fw-drills" id="fw-d">${[1, 2, 3, 4].map(k => `<button data-v="${k}" ${sel(k === drill)}>${k} · ${FW.DRILLS[k].name}</button>`).join('')}</div>
    <p class="muted small" style="margin:10px 0 6px">${D.goal}</p>
    <div class="row fw-opts" style="gap:10px 14px;flex-wrap:wrap;align-items:flex-end">${opts()}</div>
    <div class="fw-score" id="fw-score"></div>
    <div id="fw-mic"></div>
    <div class="fw-res" id="fw-res"></div>
    <ol class="fw-sets" id="fw-sets"></ol>
    <p class="muted small help" style="margin:6px 0 0">${D.metric}${last ? ` Last time (${new Date(last.date + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}): ${fwSummary(last)}.` : ''}</p>`;
  const drawScore = () => {
    const box = $('#fw-score', el); if (fitting()) { drawMusic(box, { abc: FW.abcOf(drill, o) }); return; }
    const w = box.clientWidth || 700;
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
    { const { v: _view, ...data } = R; logEvent('fingers', data); }
    save(); show(R, v, n); drawSets(); announce(res.innerHTML);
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
