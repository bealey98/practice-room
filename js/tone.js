/* Practice Room: Open strings and tone: long bows and bow shapes. */
'use strict';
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
  const reset = () => { bow = prev = rest = calib = null; score = null; };
  // Set range: a count-in to get into position, then the softest note, then another count-in and the loudest. A note
  // is measured from when it's heard, not from the end of the count, so a late start costs nothing.
  const CAL = { ready: [5, 3], hold: 2.5, wait: 12 };   // seconds: each count-in, sound needed, longest wait for it
  const startCal = async () => {
    if (!A.Mic.running && !(await startMic())) return;
    autoResume(); reset();
    const f = A.Mic.floor, room = f ? 20 * Math.log10(f + 1e-9) : -71;
    calib = { k: 0, from: performance.now(), t: null, held: 0, vals: [], got: [], room: Math.max(-71, room) }; draw(); drawCal($('#tn-cal', el));
  };
  const calStep = (now, t) => {
    const c = calib, dt = c.t == null ? 0 : clamp(t - c.t, 0, 0.1), q = (now - c.from) / 1000 - CAL.ready[c.k]; c.t = t;
    if (q < 0) return;
    if (lvl > c.room + 6) { c.held += dt; if (c.held > 0.3) c.vals.push(lvl); }   // the first moment, as the bow bites, isn't counted
    if (c.held < CAL.hold) { if (q > CAL.wait) { calib = null; toast('Didn’t hear enough of a note, so the range is unchanged.'); draw(); } return; }
    const v = c.vals.sort((a, b) => a - b); c.got.push(v[Math.floor(v.length * (c.k ? 0.9 : 0.5))]);
    if (!c.k) { Object.assign(c, { k: 1, from: now, held: 0, vals: [] }); return; }
    const [soft, loud] = c.got; calib = null;
    if (loud - soft > 6) { s.toneRange = { lo: soft - 3, hi: loud, si: curStr }; toast(`Range set: ${Math.round(loud - soft)} dB from softest to loudest`); }
    else toast('Those two were about the same loudness. Try again with more difference.');
    save(); draw();
  };
  const drawCal = cal => {
    const c = calib, ready = CAL.ready[c.k] - (performance.now() - c.from) / 1000, on = ready <= 0;
    const put = (q, x) => { const e = $(q, cal); if (e.textContent !== x) e.textContent = x; };
    const at = db => clamp((db - c.room) / (-8 - c.room), 0, 1) * 100, mark = (q, db) => { const e = $(q, cal); e.hidden = db == null; if (db != null) e.style.left = at(db) + '%'; };
    put('.t', c.k ? 'Loudest note' : 'Softest steady note'); put('.n', on ? (c.held > 0.1 ? 'Hold it' : 'Play') : String(Math.ceil(ready)));
    $('.lv', cal).style.width = at(lvl == null ? -90 : lvl) + '%'; mark('.mk', c.got[0]);
    put('.db', `${Math.max(0, Math.round((lvl == null ? -90 : lvl) - c.room))} dB`);
    $('.pr', cal).style.width = clamp(c.held / CAL.hold, 0, 1) * 100 + '%';
  };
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
    const lb = dy.longBows, old = $('svg[role=img]', el), pic = fitting() && old ? old.style.maxHeight : '';
    el.innerHTML = `<div class="row" style="margin-bottom:4px"><div class="seg-ctl" id="tn-mode"><button data-v="long" ${sel(L)}>Long bows</button><button data-v="shapes" ${sel(!(L))}>Shapes</button></div>
        <span class="grow"></span><button class="sw ${live ? 'on' : ''}" aria-pressed="${!!(live)}" id="tn-live"><span class="k"></span>Live</button>
        ${L ? '' : '<button class="icon" id="tn-prev" aria-label="Previous shape">‹</button><button class="icon" id="tn-next" aria-label="Next shape">›</button>'}</div>
      ${L ? `<div class="row" style="flex-wrap:wrap"><div class="grow" style="flex-basis:260px"><h2>Long bows</h2><div class="muted small">15-second bows with the fullest, steadiest sound you can keep. About a minute on each string${live ? ': the string is picked up from what you play' : ''}.</div></div>
          <div class="seg-ctl" id="tn-str">${STR.map((n, i) => `<button data-i="${i}" ${sel(i === lb.i)}><span class="tn-ok">${lb[n] >= LB_PER ? '✓' : ''}</span>${n} <small class="muted">${fmtS(Math.min(lb[n], LB_PER))}</small></button>`).join('')}</div></div>`
        : `<div class="row"><div class="grow"><div class="muted small">${day === weekday() ? 'Today’s shape' : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day] + '’s shape'}</div><h2>${t.name}</h2></div></div>`}
      <div style="position:relative${calib ? ';min-height:170px' : ''}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${L ? 'Long bow' : 'Dynamic shape ' + esc(t.shape)}"><line x1="20" x2="${W - 20}" y1="${mid}" y2="${mid}" stroke="var(--line)" stroke-width="2"/>
        ${figure}<g id="tn-g"></g></svg>
        ${calib ? `<div class="calib" id="tn-cal"><div class="t" aria-live="polite"></div><div class="n"></div>
          <div class="m" aria-hidden="true"><div class="bar"><i class="lv"></i><i class="mk" hidden></i></div><span class="db"></span></div><div class="hold" aria-hidden="true"><i class="pr"></i></div></div>` : ''}</div>
      ${live ? `<div class="row" style="margin-top:6px">${L ? '' : `<span class="muted small">One bow =</span><div class="seg-ctl" id="tn-beats">${[4, 6, 8, 12].map(v => `<button data-v="${v}" ${sel(s.toneBeats === v)}>${v}</button>`).join('')}</div><span class="muted small">beats at ${bpm()} bpm (${bowDur().toFixed(1)} s)</span>`}
        <span class="grow"></span><span id="tn-score" class="tn-last"></span><button class="ghost" id="tn-cal-b">${calib ? 'Cancel' : s.toneRange ? 'Clear range' : 'Set range'}</button></div>
        <div id="tn-mic"></div>
        <div class="muted small help">${s.toneRange ? 'Scale set from your softest and loudest notes, and evened out between the strings.' : s.toneAuto != null ? 'The scale is set by your loudest recent playing and stays put during each bow. For a completely fixed scale, tap Set range.' : 'The first bow sets the scale; after that it stays put during each bow. For a fixed scale, tap Set range.'} ${L ? 'Each bow is measured from when the sound starts until it stops.' : 'Leave a short break between bows so the end of one isn’t counted in the next. With the metronome on, each bow starts on the beat and is followed by one beat’s rest.'}</div>`
      : L ? '' : `<div style="font-size:20px;font-weight:600;letter-spacing:.02em">${esc(t.shape)}</div><p class="muted" style="margin:6px 0 0">${esc(t.how)} Both down-bow and up-bow, about a minute per string.</p>`}`;
    $('#tn-mode', el).onclick = e => { const b = e.target.closest('button'); if (!b) return; dy.toneMode = b.dataset.v; save(); reset(); draw(); };
    if (!L) {
      $('#tn-prev', el).onclick = () => { day = (day + 6) % 7; reset(); draw(); };
      $('#tn-next', el).onclick = () => { day = (day + 1) % 7; reset(); draw(); };
    } else $('#tn-str', el).onclick = e => { const b = e.target.closest('button'); if (!b) return; lb.i = +b.dataset.i; save(); reset(); draw(); };
    $('#tn-live', el).onclick = () => { s.toneLive = !s.toneLive; if (s.toneLive) autoResume(); save(); reset(); draw(); };
    if (live) {
      const tb = $('#tn-beats', el); if (tb) tb.onclick = e => { const b = e.target.closest('button'); if (!b) return; s.toneBeats = +b.dataset.v; save(); reset(); draw(); };
      $('#tn-cal-b', el).onclick = () => { if (calib) { calib = null; draw(); return; } if (s.toneRange) { s.toneRange = null; save(); draw(); return; } startCal(); };
      micGate($('#tn-mic', el), () => { if (fitting()) fitScreen(false); });   // (the picture takes back the button's room)
    }
    // the picture is new, so it has to be given its height again (it's sized to the page, not by its own rules)
    if (pic) { $('svg[role=img]', el).style.maxHeight = pic; fitScreen(false); }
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

  const off = A.Mic.on(ev => {
    if (!s.toneLive || ev.gated) return;
    const db = Math.max(-90, 20 * Math.log10(ev.rms + 1e-9));
    // ~90 ms smoothing at 60 readings a second; jump straight up out of silence so a new bow doesn't start with a slow climb
    lvl = lvl == null || (db - lvl > 15) ? db : lvl + (db - lvl) * 0.18;
    const now = performance.now();
    if (calib) { calStep(now, ev.t); return; }
    // map loudness to 0..1: calibrated range, or a 30 dB window under the recent peak
    peak = Math.max(lvl, peak - 0.012);
    if (ev.midi != null) {
      recentM.push(ev.midi); if (recentM.length > 30) recentM.shift();
      if (recentM.length >= 10) { const r = recentM.slice().sort((a, b) => a - b), si = stringOf(r[r.length >> 1]); if (si != null) curStr = si; }
      if (bow && bow.midis) {
        bow.midis.push(ev.midi);
        // a bow begins on the last string's scale; once it's clear which string this one is, it moves to that string's own
        if (bow.midis.length === 12) { const q = bow.midis.slice().sort((a, b) => a - b), si = stringOf(q[6]); if (si != null) { curStr = si; bow.range = rangeNow(); } }
      }
    }
    const v = vOf(lvl), sounding = v >= 0.04;
    const t = ev.t, dur = bowDur();

    if (long()) {
      // a long bow runs from when the sound starts until it stops (or 15 s are up); then a short rest before the next
      if (!sounding) { quietSince = quietSince || now; if (bow && now - quietSince > 300) { finishLong(); bow = null; rest = { since: now, quiet: true }; } }
      else {
        quietSince = 0;
        if (!bow && (!rest || now - rest.since > 600)) { bow = { start: t, pts: [], range: rangeNow(), midis: [] }; rest = null; recentM.length = 0; }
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
  // A set range was measured on one string, and the others naturally sound louder or quieter at the mic (the A is often
  // the strongest), so it's moved by how much this string usually differs from that one
  function strShift() {
    const per = s.toneAutoStr || {}, ref = s.toneRange.si != null && per[s.toneRange.si] != null ? per[s.toneRange.si] : (v => v.length > 1 ? v.reduce((a, x) => a + x, 0) / v.length : null)(Object.values(per));
    return curStr == null || per[curStr] == null || ref == null ? 0 : clamp(per[curStr] - ref, -10, 10);
  }
  function rangeNow() {
    if (s.toneRange) { const k = strShift(); return lift({ lo: s.toneRange.lo + k, hi: s.toneRange.hi + k }); }
    const top = topNow();
    if (top != null) return lift({ lo: top - 30, hi: top });
    return null;
  }
  function vOf(db, r) { r = r || rangeNow() || lift({ lo: peak - 30, hi: peak }); return clamp((db - r.lo) / Math.max(6, r.hi - r.lo), 0, 1); }
  // After each bow, move the remembered top toward how loud that bow got: most of the way if it was louder (so it
  // doesn't sit pinned at the top), a quarter of the way if it was quieter, so a quiet string or a soft day settles
  // in over a few bows without the scale jumping. Per string, plus an overall one.
  function learn(b) {
    if (!b || b.pts.length < 20) return;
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
    const match = Math.round(clamp(1 - mad * 2, 0, 1) * 100); score = match + '% match';
    logEvent('shape', { shape: TONE[day].name, match });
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
      logEvent('bow', { string: STR[si != null ? si : dy.longBows.i], secs: r1(secs), steady });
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
      $$('#tn-str button', el).forEach((b, i) => { const n = STR[i], v = dy.longBows[n]; b.classList.toggle('on', i === dy.longBows.i); b.innerHTML = `<span class="tn-ok">${v >= LB_PER ? '✓' : ''}</span>${n} <small class="muted">${fmtS(Math.min(v, LB_PER))}</small>`; });
    }
    const g = $('#tn-g', el); if (!g || !s.toneLive) return;
    const cal = $('#tn-cal', el);
    if (cal && calib) drawCal(cal);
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
  tick(); A.Mic.also = [55, 62, 69, 76];   // open strings: an octave above one is usually the detector
  cleanup.push(() => { A.Mic.also = null; off(); cancelAnimationFrame(raf); clearInterval(wallT); save(); });
}
