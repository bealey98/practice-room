/* Practice Room: The shifting step (the shifts themselves and the listening are in shift.js). */
'use strict';
/* ================= shifting ================= */
// today's two shifts and how to finish, kept for the day
function shiftDay() { const d = state.day; if (!d.shift) { d.shift = { ...SH.plan(state.shift), i: 0 }; save(); } return d.shift; }
const shiftOf = x => SH.make(x.id, S.bestSpelling(state.settings.keyOfWeek, x.minor), x.minor);
// the finish goes on the second shift, except where only the first one lands on a note that rings
function finNow() {
  const d = shiftDay(), a = shiftOf(d.a), b = shiftOf(d.b);
  if (d.fin !== 'ring') return { fin: d.fin, s: b };
  return SH.rings(b) ? { fin: 'ring', s: b } : SH.rings(a) ? { fin: 'ring', s: a } : { fin: 'settle', s: b };
}
const nowShift = () => { const d = shiftDay(); return d.i === 2 ? finNow().s : shiftOf(d.i ? d.b : d.a); };
const shiftTune = s => { const info = laneInfo(s.tonic, s.minor ? 'minor' : 'major', s.minor ? 'harmonic' : 'major'), J = tuneTable(); return m => targetOf(m, info, J); };
// what the trace shows: the notes of the shift, and all of them for a phrase
function shiftLanes() {
  const s = nowShift(), tune = shiftTune(s), T = SH.targets(s, tune), lanes = T.map(x => ({ m: x.m, tgt: x.tgt, main: x.role !== 'g' }));
  if (shiftDay().i === 2 && finNow().fin === 'phrase') for (const n of SH.phrase(s).notes) if (!lanes.some(x => x.m === n.midi)) lanes.push({ m: n.midi, tgt: tune(n.midi), main: false });
  const ms = lanes.map(x => x.m), room = Math.max(1, (Math.max(...ms) - Math.min(...ms)) * 0.16);
  return { T, lanes, lo: Math.min(...ms) - room, hi: Math.max(...ms) + room };
}
const eyesOff = () => shiftDay().i === 2 && finNow().fin === 'eyes';
function coverTrace(on = eyesOff()) { const t = $('#p-trace'); if (t && t._cover) t._cover(on); }

// lines where the finger slides, drawn onto the music, and the guide notes made smaller
function dressShift(box, M) {
  const svg = $('svg', box); if (!svg) return;
  $$('.sh-slide', svg).forEach(x => x.remove());
  const R = svg.getBoundingClientRect(), k = svg.viewBox.baseVal.width / R.width, at = e => { const q = e.getBoundingClientRect(); return { l: (q.left - R.left) * k, r: (q.right - R.left) * k, y: ((q.top + q.bottom) / 2 - R.top) * k }; };
  const heads = $$('.abcjs-note', svg).map((n, i) => {
    const h = at($('.abcjs-notehead', n)), x = (h.l + h.r) / 2;
    if (M.small.includes(i)) { $$('path', n).forEach(p => p.setAttribute('transform', `translate(${x} ${h.y}) scale(.66) translate(${-x} ${-h.y})`)); Object.assign(h, at($('.abcjs-notehead', n))); }
    return { ...h, left: Math.min(h.l, ...$$('[data-name^=accidentals]', n).map(a => at(a).l)) };
  });
  M.slides.forEach(([i, j]) => {
    const a = heads[i], b = heads[j]; if (!a || !b) return;
    const e = document.createElementNS('http://www.w3.org/2000/svg', 'line'), dy = b.y - a.y, f = 4 / Math.max(8, b.l - a.r);
    Object.entries({ class: 'sh-slide', x1: a.r + 4, y1: a.y + dy * f, x2: b.left - 4, y2: b.y - dy * f }).forEach(([q, v]) => e.setAttribute(q, v)); svg.appendChild(e);
  });
}

function mountShift(el) {
  const heard = state.day.shiftHeard = state.day.shiftHeard || {}; let opts = false, F, s, mode, ignore = 0;
  const line = v => `<b>${esc(v.say)}</b>${v.tips.map(t => `<p>${esc(t)}</p>`).join('')}`;
  const idle = () => mode === 'ghost' || mode === 'phrase' ? '<span class="muted">Nothing is measured here. Just listen.</span>' : mode === 'eyes' ? '<span class="muted">Shift a few times, then rest.</span>'
    : `<span class="muted">Take as long as you like. Rest for a couple of seconds and I’ll tell you what I heard.<span class="help"> This listening is new and hasn’t been checked against your playing yet, so take the numbers as a guide.</span></span>`;
  const draw = () => {
    const d = shiftDay(), fin = finNow(); s = nowShift(); mode = d.i === 2 ? fin.fin : null; F = mode && SH.FINISH[mode];
    const pill = x => { const q = shiftOf(x); return `${SH.fingersOf(q).replace(' finger', '')} · ${SH.nameOf(q.n1)}–${SH.nameOf(q.n2)}`; }, key = `${S.prettyName(s.tonic)} ${s.minor ? 'minor' : 'major'}`, x = d.i ? d.b : d.a;
    el.innerHTML = `<button class="icon ghost more" aria-label="Shifting options">${I.more}</button>${ZOOMER}
      <div class="scales pills"><ol class="check sh-pills">${[pill(d.a), pill(d.b), 'Finish'].map((t, i) => `<li data-i="${i}" class="${i === d.i ? 'cur' : ''}"><button class="lk" aria-current="${i === d.i}">${esc(t)}</button></li>`).join('')}</ol>
      <div><div class="score" id="sh-score" style="position:relative"></div>
        <div class="sh-l"><div class="row"><h2 class="grow">${F ? F.name : esc(SH.title(s))} · ${key}</h2><button class="small" id="sh-hear">${I.play.replace('<svg', '<svg style="width:15px;height:15px;fill:currentColor;vertical-align:-2px"')} Hear it</button></div>
          <p>${esc(F ? F.how(s) : SH.how(s))}</p>${F ? '' : `<p class="muted small help">${x.weak ? 'This one is back because it has been the least accurate so far. ' : ''}${esc(SH.REMIND[(state.shift.days + d.i) % 5])}</p>`}</div>
        <div class="sh-r" id="sh-res" aria-live="polite"></div>
        ${opts ? options(d) : ''}</div></div>`;
    const M = mode === 'phrase' ? SH.phrase(s) : SH.music(s, state.shift.guides), box = $('#sh-score', el);
    box._after = () => dressShift(box, M);
    if (fitting()) drawMusic(box, { abc: M.abc });
    else { try { ABCJS.renderAbc(box, M.abc, { responsive: 'resize', staffwidth: Math.max(420, Math.min(1000, (box.clientWidth || 700) - 30)), add_classes: true, foregroundColor: 'currentColor', paddingtop: 2, paddingbottom: 2 }); dressShift(box, M); } catch (e) { box.textContent = 'The music could not be drawn.'; } }
    const was = !mode && heard[x.id + (x.minor ? 'm' : '')]; $('#sh-res', el).innerHTML = was ? line(was) : idle();
    $('.more', el).onclick = () => { opts = !opts; draw(); };
    $$('.sh-pills li', el).forEach(li => li.onclick = () => { d.i = +li.dataset.i; opts = false; save(); A.stopNotes(); draw(); coverTrace(); });
    $('#sh-hear', el).onclick = () => {
      A.stopNotes(); const seq = mode === 'phrase' ? M.notes : [s.n1, s.n2, s.n1], step = mode === 'phrase' ? 0.55 : 1.1, tune = shiftTune(s), t0 = A.getCtx().currentTime + 0.1;
      seq.forEach((n, i) => A.playNote(tune(n.midi), t0 + i * step, step, state.settings.timbre)); ignore = t0 + seq.length * step + 1.2; drop();
    };
    if (opts) bindOptions(d);
    if (!A.Mic.running && !$('#p-trace')) micGate($('#sh-res', el), () => draw());
  };
  const options = d => {
    const x = d.i ? d.b : d.a, all = [...new Set(SH.TURNS)].map(SH.parse).sort((p, q) => p.a - q.a || p.b - q.b || p.p - q.p || p.q - q.q);
    return `<div class="adv">${d.i === 2 ? `<div class="lbl">Finish today with</div><div class="sh-list">${SH.FIN_ORDER.map(f => `<button data-fin="${f}" ${sel(f === mode)}>${SH.FINISH[f].name}</button>`).join('')}</div>`
      : `<div class="lbl">Swap this shift for today</div><div class="sh-list">${all.map(q => `<button data-id="${q.id}" ${sel(q.id === x.id)}>${q.a} to ${q.b} · ${SH.ORD[q.p]}–${SH.ORD[q.q]} · ${q.str}</button>`).join('')}</div>
        <div class="row" style="gap:18px;flex-wrap:wrap"><div><div class="lbl">Key</div><div class="seg-ctl" id="sh-min"><button data-v="0" ${sel(!x.minor)}>Major</button><button data-v="1" ${sel(x.minor)}>Minor</button></div></div>
        <div><div class="lbl">Guide notes</div><div class="seg-ctl" id="sh-gd"><button data-v="1" ${sel(state.shift.guides)}>Show</button><button data-v="0" ${sel(!state.shift.guides)}>Hide</button></div></div></div>`}</div>`;
  };
  const bindOptions = d => {
    const x = d.i ? d.b : d.a, done = () => { save(); draw(); coverTrace(); };
    $$('[data-id]', el).forEach(b => b.onclick = () => { x.id = b.dataset.id; delete x.weak; opts = false; done(); });
    $$('[data-fin]', el).forEach(b => b.onclick = () => { d.fin = b.dataset.fin; opts = false; done(); if (finNow().fin !== d.fin) toast('Neither of today’s shifts lands on a note that rings, so this is Settle and vibrate instead.'); });
    const seg = (id, fn) => { const g = $(id, el); if (g) g.onclick = e => { const b = e.target.closest('button'); if (b) { fn(b.dataset.v === '1'); done(); } }; };
    seg('#sh-min', v => { x.minor = v; }); seg('#sh-gd', v => { state.shift.guides = v; });
  };
  // a set starts after 0.3 s of playing and ends after 2 s of quiet, as in finger work
  const L = { on: false, buf: [], lastT: 0, lastV: 0, firstV: 0 }, drop = () => { L.on = false; L.buf = []; L.firstV = 0; };
  const finish = () => {
    const fr = L.buf.filter(d => d.t <= L.lastV + 0.15); drop(); const res = $('#sh-res', el);
    if (mode === 'ghost' || mode === 'phrase' || !fr.length || fr[fr.length - 1].t - fr[0].t < 2) { res.innerHTML = idle(); return; }
    const tune = shiftTune(s), clean = typeof despike === 'function' ? despike(fr) : fr, list = SH.shifts(clean, s, tune), v = SH.verdict(list, s), x = { id: s.id, minor: s.minor };
    keepTrace('shift', fr, SH.targets(s, tune).map(q => q.tgt), { ...x, tonic: s.tonic, finish: mode }, null, {});
    if (!v.few) {
      if (!v.travel) {   // travel on its own isn't the shift, so it doesn't count towards which one is weakest
        const days = state.shift.log[s.id] = state.shift.log[s.id] || []; let r = days.find(q => q.d === state.day.date); if (!r) { r = { d: state.day.date, up: [], dn: [] }; days.push(r); if (days.length > 12) days.shift(); }
        list.filter(q => !q.travel).forEach(q => { r[q.dir] = [...r[q.dir], Math.round(q.err)].slice(-40); });
      }
      logEvent('shift', { ...x, tonic: s.tonic, travel: v.travel, dips: v.dips, swaps: v.swaps, shifts: list.map(q => ({ dir: q.dir, travel: q.travel, err: Math.round(q.err), from: Math.round(q.from), end: Math.round(q.end), dip: q.dip ? Math.round(q.dip * 100) : 0 })) });
      if (!mode) heard[s.id + (s.minor ? 'm' : '')] = { say: v.say, tips: v.tips }; save();
    }
    const show = () => { res.innerHTML = line(v); };
    if (mode === 'eyes' && !v.few) { res.innerHTML = '<b>Sharp, flat or in tune?</b><p>Decide first, then look.</p><button class="small" id="sh-look" style="margin-top:6px">Look</button>'; $('#sh-look', el).onclick = () => { show(); coverTrace(false); }; } else show();
  };
  const loop = setInterval(() => {
    if (!A.Mic.running) return;
    const fresh = []; for (let i = live.length - 1; i >= 0 && live[i].t > L.lastT; i--) fresh.push(live[i]);
    fresh.reverse(); if (fresh.length) L.lastT = fresh[fresh.length - 1].t;
    for (const d of fresh) {
      if (d.t < ignore) continue;
      const v = d.midi != null && d.rms > A.Mic.thresh * 1.6;
      if (L.on) { L.buf.push(d); if (v) L.lastV = d.t; continue; }
      if (!v) continue;
      if (!L.firstV || d.t - L.lastV > 0.3) L.firstV = d.t;
      L.lastV = d.t;
      if (d.t - L.firstV >= 0.3) { L.on = true; L.buf = live.filter(q => q.t >= L.firstV - 0.1 && q.t <= d.t); $('#sh-res', el).innerHTML = '<span class="muted">Listening…</span>'; if (eyesOff()) coverTrace(true); }
    }
    if (L.on && (A.getCtx().currentTime - L.lastV > 2 || L.buf.length > 60 * 240)) finish();
  }, 100);
  cleanup.push(() => clearInterval(loop));
  draw();
}
