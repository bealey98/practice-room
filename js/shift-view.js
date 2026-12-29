/* Practice Room: The shifting step (the shifts themselves and the listening are in shift.js). */
'use strict';
/* ================= shifting ================= */
// today's two shifts and how to finish, kept for the day
const vibToday = () => state.steps.some(x => x.kind === 'vibrato');
function shiftDay() {
  const d = state.day;
  if (d.shift && !d.shift.a.key) for (const x of [d.shift.a, d.shift.b]) x.key = x.id.split('-').slice(0, 2).join('-');   // from an older version
  if (!d.shift) { d.shift = { ...SH.plan(state.shift, vibToday()), i: 0 }; save(); }
  return d.shift;
}
// (one from a piece has its own key; the rest are in the key of the week)
const shiftOf = x => SH.make(x.id, x.tonic || S.bestSpelling(state.settings.keyOfWeek, x.minor), x.minor);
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
  const heard = state.day.shiftHeard = state.day.shiftHeard || {}; let opts = null, F, s, mode, ignore = 0;
  const line = v => `<b>${esc(v.say)}</b>${v.tips.map(t => `<p>${esc(t)}</p>`).join('')}`;
  const idle = () => mode === 'ghost' || mode === 'phrase' ? '<span class="muted">Nothing is measured here. Just listen.</span>' : mode === 'eyes' ? '<span class="muted">Shift a few times, then rest.</span>'
    : `<span class="muted">Take as long as you like. Rest for a couple of seconds and I’ll tell you what I heard.<span class="help"> This listening is new and hasn’t been checked against your playing yet, so take the numbers as a guide.</span></span>`;
  const draw = () => {
    const d = shiftDay(), fin = finNow(); s = nowShift(); mode = d.i === 2 ? fin.fin : null; F = mode && SH.FINISH[mode];
    const pill = x => { const q = shiftOf(x); return `${SH.fingersOf(q).replace(' finger', '')} · ${SH.nameOf(q.n1)}–${SH.nameOf(q.n2)}`; }, key = `${S.prettyName(s.tonic)} ${s.minor ? 'minor' : 'major'}`, x = d.i ? d.b : d.a;
    el.innerHTML = `<button class="icon ghost more" aria-label="Shifting options">${I.more}</button>${ZOOMER}
      <div class="scales pills"><ol class="check sh-pills">${[pill(d.a), pill(d.b), 'Finish'].map((t, i) => `<li data-i="${i}" class="${i === d.i ? 'cur' : ''}"><button class="lk" aria-current="${i === d.i}">${esc(t)}</button></li>`).join('')}</ol>
      <div><div class="score" id="sh-score" style="position:relative"></div>
        <div class="sh-l"><div class="row"><h2 class="grow">${F ? F.name : esc(SH.title(s))} · ${key}</h2>${d.i === 2 ? '' : '<button class="small" id="sh-change">Change</button>'}<button class="small" id="sh-hear">${I.play.replace('<svg', '<svg style="width:15px;height:15px;fill:currentColor;vertical-align:-2px"')} Hear it</button></div>
          <p>${esc(F ? F.how(s) : SH.how(s))}</p>${F ? '' : `<p class="muted small help">${esc(SH.REMIND[(state.shift.days + d.i) % SH.REMIND.length])}</p>`}</div>
        <div class="sh-r" id="sh-res" aria-live="polite"></div>
        ${opts ? '<div class="adv" id="sh-card"></div>' : ''}</div></div>`;
    const M = mode === 'phrase' ? SH.phrase(s) : SH.music(s, state.shift.guides), box = $('#sh-score', el);
    box._after = () => dressShift(box, M);
    if (fitting()) drawMusic(box, { abc: M.abc });
    else { try { ABCJS.renderAbc(box, M.abc, { responsive: 'resize', staffwidth: Math.max(420, Math.min(1000, (box.clientWidth || 700) - 30)), add_classes: true, foregroundColor: 'currentColor', paddingtop: 2, paddingbottom: 2 }); dressShift(box, M); } catch (e) { box.textContent = 'The music could not be drawn.'; } }
    const was = !mode && heard[hk(x)]; $('#sh-res', el).innerHTML = was ? line(was) : idle();
    $('.more', el).onclick = () => { opts = opts ? null : 'opts'; draw(); };
    const ch = $('#sh-change', el); if (ch) ch.onclick = () => { opts = 'pick'; draw(); };
    $$('.sh-pills li', el).forEach(li => li.onclick = () => { d.i = +li.dataset.i; opts = null; save(); A.stopNotes(); draw(); coverTrace(); });
    $('#sh-hear', el).onclick = () => {
      A.stopNotes(); const seq = mode === 'phrase' ? M.notes : [s.n1, s.n2, s.n1], step = mode === 'phrase' ? 0.55 : 1.1, tune = shiftTune(s), t0 = A.getCtx().currentTime + 0.1;
      seq.forEach((n, i) => A.playNote(tune(n.midi), t0 + i * step, step, state.settings.timbre)); ignore = t0 + seq.length * step + 1.2; drop();
    };
    if (opts === 'opts') { $('#sh-card', el).innerHTML = options(d); bindOptions(d); }
    if (opts === 'pick') pickShift($('#sh-card', el), { from: s, today: use, close: () => { opts = null; draw(); } });
    if (!A.Mic.running && !$('#p-trace')) micGate($('#sh-res', el), () => draw());
  };
  const hk = x => x.key + (x.minor ? 'm' : '');
  // one picked for today takes the place of today's shift of the same sort; that one keeps its turn for next time
  const use = x => { const d = shiftDay(), g = SH.groupOf(x.id), i = SH.groupOf(d.a.id) === g ? 0 : SH.groupOf(d.b.id) === g ? 1 : d.i % 2; d[i ? 'b' : 'a'] = x; d.i = i; opts = null; save(); draw(); coverTrace(); };
  const seg = (id, list, on, lbl) => `<div><div class="lbl">${lbl}</div><div class="seg-ctl" id="${id}">${list.map(([v, t]) => `<button data-v="${v}" ${sel(v === on)}>${t}</button>`).join('')}</div></div>`;
  const options = d => {
    if (d.i === 2) return `<div class="lbl">Finish today with</div><div class="sh-list">${SH.FIN_ORDER.map(f => `<button data-fin="${f}" ${sel(f === mode)}>${SH.FINISH[f].name}</button>`).join('')}</div>`;
    const x = d.i ? d.b : d.a;
    return `<div class="row" style="gap:18px;flex-wrap:wrap;align-items:flex-start">${x.tonic ? '' : seg('sh-min', [['0', 'Major'], ['1', 'Minor']], x.minor ? '1' : '0', 'Key today') + seg('sh-str', ['G', 'D', 'A', 'E'].map(q => [q, q]), x.id.slice(-1), 'String today')}
      ${seg('sh-gd', [['1', 'Show'], ['0', 'Hide']], state.shift.guides ? '1' : '0', 'Guide notes')}
      ${levelOf(x.key) == null ? '' : seg('sh-lv', LEVELS.map(([v, t]) => [String(v), t]), String(levelOf(x.key)), 'In the routine')}</div>
      <div class="row"><button id="sh-mine">My shifts</button></div>`;
  };
  const bindOptions = d => {
    const x = d.i ? d.b : d.a, done = () => { save(); draw(); coverTrace(); };
    $$('[data-fin]', el).forEach(b => b.onclick = () => { d.fin = b.dataset.fin; opts = null; done(); if (finNow().fin !== d.fin) toast('Neither of today’s shifts lands on a note that rings, so this is Settle and vibrate instead.'); });
    const on = (id, fn) => { const g = $(id, el); if (g) g.onclick = e => { const b = e.target.closest('button'); if (b) { fn(b.dataset.v); done(); } }; };
    on('#sh-min', v => { x.minor = v === '1'; }); on('#sh-str', v => { x.id = x.id.slice(0, -1) + v; }); on('#sh-gd', v => { state.shift.guides = v === '1'; }); on('#sh-lv', v => setLevel(x.key, +v));
    const mn = $('#sh-mine', el); if (mn) mn.onclick = () => go('shifts');
  };
  // a set starts after 0.3 s of playing and ends after 2 s of quiet, as in finger work
  const L = { on: false, buf: [], lastT: 0, lastV: 0, firstV: 0 }, drop = () => { L.on = false; L.buf = []; L.firstV = 0; };
  const finish = () => {
    const fr = L.buf.filter(d => d.t <= L.lastV + 0.15); drop(); const res = $('#sh-res', el);
    if (mode === 'ghost' || mode === 'phrase' || !fr.length || fr[fr.length - 1].t - fr[0].t < 2) { res.innerHTML = idle(); return; }
    const tune = shiftTune(s), clean = typeof despike === 'function' ? despike(fr) : fr, list = SH.shifts(clean, s, tune), v = SH.verdict(list, s), x = { id: s.id, minor: s.minor }, D = shiftDay(), cur = D.i === 2 ? (finNow().s.id === D.a.id ? D.a : D.b) : D.i ? D.b : D.a;
    keepTrace('shift', fr, SH.targets(s, tune).map(q => q.tgt), { ...x, tonic: s.tonic, finish: mode }, null, {});
    if (!v.few) {
      if (!v.travel) {   // travel on its own isn't the shift, so it doesn't count towards which one is weakest
        const days = state.shift.log[cur.key] = state.shift.log[cur.key] || []; let r = days.find(q => q.d === state.day.date); if (!r) { r = { d: state.day.date, up: [], dn: [] }; days.push(r); if (days.length > 12) days.shift(); }
        list.filter(q => !q.travel).forEach(q => { r[q.dir] = [...r[q.dir], Math.round(q.err)].slice(-40); });
      }
      logEvent('shift', { ...x, tonic: s.tonic, travel: v.travel, dips: v.dips, swaps: v.swaps, shifts: list.map(q => ({ dir: q.dir, travel: q.travel, err: Math.round(q.err), from: Math.round(q.from), end: Math.round(q.end), dip: q.dip ? Math.round(q.dip * 100) : 0 })) });
      if (!mode) heard[hk(cur)] = { say: v.say, tips: v.tips }; save();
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

/* ================= choosing shifts ================= */
const LEVELS = [[0, 'Off'], [1, 'On'], [3, 'Focus']];
// how often a shift comes up: 0, 1 or 3 times a loop (null for one that was only ever for the day)
const levelOf = key => { const m = state.shift.mine.find(x => x.key === key); return m ? m.lv : /^\d\d-\d\d$/.test(key) ? state.shift.lv[key] || 0 : null; };
function setLevel(key, lv) {
  const m = state.shift.mine.find(x => x.key === key), was = levelOf(key), put = v => { if (m) m.lv = v; else if (v) state.shift.lv[key] = v; else delete state.shift.lv[key]; };
  put(lv);
  if (!SH.entries(state.shift, 'same').length && !SH.entries(state.shift, 'diff').length) { put(was); toast('At least one shift has to be on.'); return false; }
  save(); return true;
}
/* Picking a shift off the string: the note you leave, the note you land on, and a finger for each. The positions follow
   from those. o: { from: a shift to start from, today: fn(shift) or null, added: fn(), close: fn() } */
function pickShift(el, o) {
  const f = o.from, step = n => n.pos + n.f - 1, P = { str: f ? f.str : 'A', ends: f ? [{ j: step(f.n1), acc: f.n1.acc, f: f.a }, { j: step(f.n2), acc: f.n2.acc, f: f.b }] : [null, null], at: 0, key: f ? f.tonic + (f.minor ? 'm' : '') : null, keep: !o.today };
  const kow = state.settings.keyOfWeek, near = ([k, m]) => { const d = Math.abs(S.keySignature(k, m).count - S.keySignature(kow, false).count); return (S.bestSpelling(kow, m) === k ? -20 : 0) + d + (m ? 0.5 : 0); };
  const KEYS = [...MAJ_KEYS.map(k => [k, false]), ...MIN_KEYS.map(k => [k, true])].sort((a, b) => near(a) - near(b));
  const full = i => P.ends[i] && SH.pickNote(P.str, P.ends[i].j, P.ends[i].acc), name = i => SH.nameOf(full(i));
  // the usual spelling: as in the key of the week if it's in it, otherwise a natural or a sharp
  const usual = semi => { const L = SH.spellings(P.str, semi), inKey = L.find(x => S.spellDegrees(kow, S.TYPES.major.asc).some(d => { const n = SH.pickNote(P.str, x.j, x.acc); return d.li === n.li && d.acc === n.acc; })); return inKey || L[0]; };
  // which fingers would work at one end, given the other
  const okF = (i, fg) => { const e = P.ends[i], p = SH.posFor(e, fg); if (p < 1 || p > (i ? 5 : 4)) return false; const a = P.ends[0]; return !i || p > SH.posFor(a, a.f); };
  const fix = i => { const e = P.ends[i]; if (!e || i && !P.ends[0] || e.f && okF(i, e.f)) return; const L = [1, 2, 3, 4].filter(x => okF(i, x)); const want = i ? 3 : 1; e.f = L.sort((x, y) => Math.abs(SH.posFor(e, x) - want) - Math.abs(SH.posFor(e, y) - want))[0] || null; };
  const semiOf = i => full(i).midi - SH.openMidi(P.str);
  const tap = semi => {
    let i = P.at;
    if (P.ends[i] && semiOf(i) === semi || P.ends[1 - i] && semiOf(1 - i) === semi) {   // the same note again: write it the other way
      if (!(P.ends[i] && semiOf(i) === semi)) i = 1 - i;
      const L = SH.spellings(P.str, semi), e = P.ends[i], k = L.findIndex(x => x.j === e.j && x.acc === e.acc), n = L[(k + 1) % L.length]; Object.assign(e, n); fix(0); fix(1); P.key = null; draw(); return;
    }
    if (i === 1 && P.ends[0] && semi < semiOf(0)) { i = 0; P.ends[1] = null; }   // lower than the start: that's the new start
    P.ends[i] = { ...usual(semi), f: P.ends[i] ? P.ends[i].f : null }; if (i === 0 && P.ends[1] && semiOf(1) <= semi) P.ends[1] = null;
    fix(0); fix(1); P.at = i ? 0 : 1; P.key = null; draw();
  };
  const result = () => {
    const [a, b] = P.ends; if (!a || !b) return { why: a ? 'Now tap the note you land on.' : 'Tap the note you leave.' };
    const id = a.f && b.f && SH.pickId(P.str, a, a.f, b, b.f); if (!id) return { why: 'That can’t be one shift between 1st and 5th position. Try another finger or note.' };
    const keys = SH.keysWith(id, a, b, KEYS); if (!keys.length) return { why: 'No key has both of those notes. Tap one again to write it the other way.' };
    const k = keys.find(q => q[0] + (q[1] ? 'm' : '') === P.key) || keys[0]; return { id, keys, tonic: k[0], minor: k[1], s: SH.make(id, k[0], k[1]) };
  };
  const draw = () => {
    const R = result(), W = 620, x = i => 26 + (i - 1) * (W - 52) / 13, on = [0, 1].map(i => P.ends[i] ? semiOf(i) : null);
    let g = `<rect x="0" y="40" width="${W}" height="56" rx="14" class="pk-b"/><line x1="0" x2="${W}" y1="68" y2="68" class="pk-s"/>`;
    for (let i = 1; i <= 14; i++) { const hit = on.indexOf(i), n = hit >= 0 ? name(hit) : SH.nameOf({ li: SH.pickNote(P.str, usual(i).j, 0).li, acc: usual(i).acc }); g += `<g class="pk ${hit >= 0 ? 'on' : ''}" data-n="${i}" role="button" tabindex="0" aria-label="${n}${hit >= 0 ? hit ? ', the note you land on' : ', the note you leave' : ''}"><rect x="${x(i) - 22}" y="40" width="44" height="56" fill="transparent"/><circle cx="${x(i)}" cy="68" r="${hit >= 0 ? 21 : 17}"/><text x="${x(i)}" y="73.5" text-anchor="middle">${n}</text></g>`; }
    if (on[0] && on[1]) { const a = x(on[0]), b = x(on[1]); g += `<path d="M${a} 43 C ${a + (b - a) * 0.25} 8, ${b - (b - a) * 0.25} 8, ${b} 43" class="pk-a"/>`; }
    [0, 1].forEach(i => { if (on[i]) g += `<text x="${x(on[i])}" y="114" text-anchor="middle" class="pk-l">${i ? 'land' : 'leave'}</text>`; });
    const end = i => `<div><div class="lbl">${P.ends[i] ? `${name(i)} with finger` : i ? 'Landing' : 'Leaving'}</div>${P.ends[i] ? `<div class="seg-ctl" data-end="${i}">${[1, 2, 3, 4].map(q => `<button data-v="${q}" ${sel(q === P.ends[i].f)} ${okF(i, q) ? '' : 'disabled'}>${q}</button>`).join('')}</div><div class="small muted" style="margin-top:3px">${P.ends[i].f ? SH.ORD[SH.posFor(P.ends[i], P.ends[i].f)] + ' position' : 'no finger reaches it from there'}</div>` : '<span class="muted">–</span>'}</div>`;
    el.innerHTML = `<div class="row"><h3 class="grow" style="margin:0">${o.today ? 'Change today’s shift' : 'Add a shift from a piece'}</h3><div class="seg-ctl" id="pk-str" aria-label="String">${['G', 'D', 'A', 'E'].map(q => `<button data-v="${q}" ${sel(q === P.str)}>${q}</button>`).join('')}</div></div>
      <div><div class="muted small">Tap the note you leave, then the note you land on. Tap one again to swap sharp and flat.</div>
      <svg viewBox="0 0 ${W} 120" class="pk-svg">${g}</svg></div>
      <div class="pk-two">${end(0)}${end(1)}</div>
      ${R.s ? `<div class="row" style="align-items:center"><div class="grow"><b>${esc(SH.title(R.s))}</b><div class="small muted">${o.today ? `Stands in for today’s ${SH.groupOf(R.id) === 'same' ? 'same-finger' : 'changing-finger'} shift. ` : ''}Keeps these exact notes, whatever the key of the week.</div></div><label class="small muted">Key of the piece <select id="pk-key">${R.keys.map(([k, m]) => `<option value="${k + (m ? 'm' : '')}" ${k === R.tonic && m === R.minor ? 'selected' : ''}>${S.prettyName(k)} ${m ? 'minor' : 'major'}</option>`).join('')}</select></label></div>` : `<div class="muted">${R.why}</div>`}
      ${o.today ? `<button class="sw ${P.keep ? 'on' : ''}" id="pk-keep" aria-pressed="${P.keep}" style="background:none;padding:0;justify-self:start"><span class="k"></span>Add it to my shifts as well</button>` : ''}
      <div class="row"><button class="primary" id="pk-ok" ${R.s ? '' : 'disabled'}>${o.today ? 'Use it today' : 'Add it'}</button><button class="ghost" id="pk-no">Cancel</button></div>`;
    $$('.pk', el).forEach(p => { p.onclick = () => tap(+p.dataset.n); p.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const n = p.dataset.n; tap(+n); const q = $(`.pk[data-n="${n}"]`, el); if (q) q.focus(); } }; });
    $('#pk-str', el).onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.v !== P.str) { P.str = b.dataset.v; P.ends = [null, null]; P.at = 0; P.key = null; draw(); } };
    $$('[data-end]', el).forEach(q => q.onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) { P.ends[+q.dataset.end].f = +b.dataset.v; fix(1); draw(); } });
    const ks = $('#pk-key', el); if (ks) ks.onchange = () => { P.key = ks.value; draw(); };
    const kp = $('#pk-keep', el); if (kp) kp.onclick = () => { P.keep = !P.keep; draw(); };
    $('#pk-no', el).onclick = o.close;
    $('#pk-ok', el).onclick = () => {
      const x = { key: `m-${R.id}-${R.tonic}${R.minor ? 'm' : ''}`, id: R.id, tonic: R.tonic, minor: R.minor };
      if (P.keep) { const had = state.shift.mine.find(q => q.key === x.key); if (had) had.lv = had.lv || 1; else state.shift.mine.push({ ...x, lv: 1 }); save(); toast('Added to your shifts'); }
      if (o.today) o.today({ ...x, own: true }); else o.added();
    };
  };
  draw();
}

// the whole choice on one page: tap to go through off, on and focus
function vShifts(c, adding = false) {
  const R = state.shift, len = g => SH.entries(R, g).reduce((a, x) => a + x.lv, 0), lv = v => v === 3 ? 'f3' : v ? 'f1' : '';
  const word = v => LEVELS.find(x => x[0] === v)[1].toLowerCase();
  const cell = (f, p) => {
    const k = f + '-' + p; if (!SH.works(f, p)) return '<span></span>';
    const v = R.lv[k] || 0, m = SH.lately(R.log, k); return `<button class="sg ${lv(v)}" data-k="${k}"><span class="vh">${SH.fingersOf(SH.parse(k + '-A'))}, ${SH.ORD[p[0]]} to ${SH.ORD[p[1]]} position, ${word(v)} </span>${v ? v + '×' : '·'}${m == null ? '' : `<small>${Math.round(m)}¢</small>`}</button>`;
  };
  const block = (g, name) => `<div class="sg-h"><b>${name}</b> <span class="muted">${len(g) ? `comes round every ${len(g)} shifting day${len(g) === 1 ? '' : 's'}` : 'all off, so both of the day’s shifts are the other sort'}</span></div>
    ${SH.PAIRS[g].map(f => `<b class="sg-f">${f[0]} to ${f[1]}</b>${SH.POS.map(p => cell(f, p)).join('')}`).join('')}`;
  c.innerHTML = `<div class="sg-page">
    <div class="row"><span class="grow">Tap to go through <b>off</b>, <b>on</b> (1×) and <b>focus</b> (3×).${Object.keys(R.log).some(k => SH.lately(R.log, k) != null) ? ' <span class="muted">The small number is how far out you’ve been lately.</span>' : ''}</span><button class="ghost" id="sg-reset">Original list</button><button id="sg-add">Add from a piece</button><button class="primary" id="sg-done">Done</button></div>
    ${adding ? '<div class="panel" id="sg-card" style="display:grid;gap:12px"></div>' : ''}
    ${R.mine.length ? `<div class="row" style="gap:8px"><b>From pieces</b>${R.mine.map((m, i) => { const s = SH.make(m.id, m.tonic, m.minor), a = SH.lately(R.log, m.key); return `<span class="sg-m"><button class="sg ${lv(m.lv)}" data-m="${i}"><span class="vh">${esc(SH.title(s))}, ${word(m.lv)}: </span>${m.id[0]} to ${m.id[1]} · ${SH.nameOf(s.n1)}–${SH.nameOf(s.n2)} · ${s.str} <b>${m.lv ? m.lv + '×' : 'off'}</b>${a == null ? '' : `<small>${Math.round(a)}¢</small>`}</button><button class="icon ghost" data-x="${i}" aria-label="Remove ${esc(SH.title(s))}">✕</button></span>`; }).join('')}</div>` : ''}
    <div class="sg-grid"><span></span>${SH.POS.map(p => `<span class="sg-p">${SH.ORD[p[0]]}–${SH.ORD[p[1]]}</span>`).join('')}${block('same', 'Same finger')}${block('diff', 'Changing finger')}</div></div>`;
  const again = a => { const n = document.activeElement && document.activeElement.dataset, k = n && n.k; vShifts(c, a); const b = k && $(`[data-k="${k}"]`, c); if (b) b.focus({ preventScroll: true }); };
  const next = v => v === 0 ? 1 : v === 1 ? 3 : 0;
  $$('[data-k]', c).forEach(b => b.onclick = () => { setLevel(b.dataset.k, next(R.lv[b.dataset.k] || 0)); again(adding); });
  $$('[data-m]', c).forEach(b => b.onclick = () => { const m = R.mine[+b.dataset.m]; setLevel(m.key, next(m.lv)); again(adding); });
  $$('[data-x]', c).forEach(b => b.onclick = () => { if (!twoTap('mine' + b.dataset.x, 'Tap ✕ again to remove')) return; const m = R.mine[+b.dataset.x]; if (setLevel(m.key, 0)) { R.mine = R.mine.filter(x => x !== m); save(); } again(adding); });
  $('#sg-reset', c).onclick = () => { if (!twoTap('shifts', 'Tap again to go back to the original list (yours from pieces stay)')) return; R.lv = { ...SH.START }; R.round = { same: {}, diff: {} }; save(); again(adding); };
  $('#sg-add', c).onclick = () => vShifts(c, !adding);
  $('#sg-done', c).onclick = () => go('practice');
  if (adding) pickShift($('#sg-card', c), { added: () => vShifts(c), close: () => vShifts(c) });
}
