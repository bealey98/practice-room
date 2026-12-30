/* Practice Room: The live pitch buffer and the intonation trace. */
'use strict';
/* ================= trace ================= */
const live = [];
let liveKeep = 60;   // seconds of readings kept; longer during a scale run, so a slow one keeps its beginning
let rec = null;
// notes the scales play-along expects (times on the audio clock), drawn on the trace as targets
let paGuide = null;
let voiced = { since: 0, last: 0 };
let bleed = null, bleedOn = false, bleedT = 0, bleedFirst = [], bleedCap = Infinity;
// readings taken while a click was sounding (see hid in audio.js), for finger work
const liveHidden = [];
const withHidden = fr => { if (!fr.length) return fr; const a = fr[0].t, b = fr[fr.length - 1].t, h = liveHidden.filter(d => d.t > a && d.t < b); return h.length ? [...fr, ...h].sort((x, y) => x.t - y.t) : fr; };
A.Mic.on(ev => {
  if (ev.gated) { liveHidden.push({ t: ev.t, midi: ev.hid, rms: ev.rms, hid: true }); while (liveHidden.length && ev.t - liveHidden[0].t > 300) liveHidden.shift(); }
  if (ev.gated) return;   // a metronome tick was reaching the mic: leave a short gap rather than a wrong reading
  const prev = A.Mic._prev; A.Mic._prev = ev.midi;
  let m = ev.midi;
  if (m != null && (prev == null || Math.abs(prev - m) > 0.6)) m = null;
  // drone bleed: with the violin silent the mic still hears the drone. Track the quietest recent level while the drone
  // plays (it creeps up slowly, drops at once), and ignore readings on a drone pitch, in any octave, near that level.
  // Playing in unison with the drone is much louder at the mic, so it still shows.
  // The level in the first 0.6 s after the drone starts caps the estimate, so long unbroken playing can't drag it up.
  if (A.Drone.playing) {
    if (!bleedOn) { bleedOn = true; bleedT = ev.t; bleedFirst = []; bleedCap = Infinity; bleed = ev.rms; }
    if (ev.t - bleedT < 0.6) bleedFirst.push(ev.rms);
    else if (bleedFirst.length) { const f = bleedFirst.sort((a, b) => a - b); bleedCap = f[f.length >> 1] * 1.3; bleedFirst = []; }
    bleed = Math.min(bleed * 1.003, ev.rms, bleedCap);
    if (m != null && !state.settings.aec && ev.rms < bleed * 2.2 && A.Drone.notes.some(d => { const k = Math.round((m - d) / 12); return Math.abs(m - d - 12 * k) < 0.3; })) m = null;
  } else bleedOn = false;
  live.push({ t: ev.t, midi: m, rms: ev.rms, clarity: ev.clarity });
  // two seconds of clear playing while the section's timer is paused resumes it (short gaps are allowed)
  const wall = Date.now(); if (wall - quiet.ev > 3000) quiet.heard = wall; quiet.ev = wall;   // mic just (re)started: the wait starts now
  if (m != null && ev.rms > A.Mic.thresh * 1.6) { quiet.heard = wall; if (!voiced.since || ev.t - voiced.last > 0.3) voiced.since = ev.t; voiced.last = ev.t; if (ev.t - voiced.since > 2 && state.day && !state.day.running) autoResume(); }
  while (live.length && ev.t - live[0].t > liveKeep) live.shift();   // a minute: long enough to look back over a whole run
  if (rec) rec.data.push({ t: ev.t - rec.start, midi: m });
});
// The trace's lanes and what to call them. type: the scale being played, if there is one, so every note in it is named
// as it's written on the stave (G♭ in a C diminished 7th, F♯ in G harmonic minor). Other notes follow the key.
const spelled = x => S.LETTERS[x.li] + (x.acc > 0 ? '♯'.repeat(x.acc) : '♭'.repeat(-x.acc));
const laneCache = {};
function laneInfo(tonic, mode, type) {
  if (type === 'chromatic') type = null;   // written with sharps up and flats down, so neither name is the only right one: follow the key
  const id = [tonic, mode, type].join('|'); if (laneCache[id]) return laneCache[id];
  const p = S.parseName(tonic), tpc = S.pcOf(p.li, p.acc), names = {}, add = list => list.forEach(x => { names[S.pcOf(x.li, x.acc)] = spelled(x); });
  const own = type ? S.scaleNotes(tonic, type, 1, 4) : [];
  // the key's own notes (in a minor key with the raised 6th and 7th), then the scale's, which win
  if (mode === 'minor') { add(S.spellDegrees(tonic, S.TYPES.melodic.asc)); add(S.spellDegrees(tonic, S.TYPES.natural.asc)); }
  else if (!(mode === 'chromatic' && type)) add(S.spellDegrees(tonic, S.TYPES.major.asc));
  add(own);
  const lean = own.reduce((a, x) => a + Math.sign(x.acc), 0), flats = lean ? lean < 0 : S.keySignature(tonic, mode === 'minor').count < 0;
  const rest = flats ? ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'] : ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  return (laneCache[id] = { tpc, set: new Set(MODES[mode] || MODES.major), name: pc => names[pc] || rest[pc] });
}
const targetOf = (m, info, T) => m + (T ? T[((m - info.tpc) % 12 + 12) % 12] / 100 : 0);
function nearest(p, info, just) {
  let best = null;
  for (let m = Math.floor(p) - 2; m <= Math.ceil(p) + 2; m++) {
    if (!info.set.has(((m - info.tpc) % 12 + 12) % 12)) continue;
    const d = (p - targetOf(m, info, just)) * 100;
    if (!best || Math.abs(d) < Math.abs(best.dev)) best = { m, dev: d };
  }
  return best;
}
// how close a note has to be held in the untimed runs (12¢, the "in tune" band, unless set wider)
const TOL = () => state.settings.tol || 12;
// categories (for counting): in tune up to 12¢, a little off up to 25¢, out beyond
const devColor = d => { const a = Math.abs(d); return a < 12.5 ? 'good' : a < 25 ? 'warn' : 'bad'; };
// Colour for a pitch reading: white (the ink colour) when in tune, shading to red when sharp and purple when flat,
// at full strength by 30¢. Past 50¢ the reading is nearer the next semitone, so it switches sides. Mixed in OKLab so
// the in-between shades stay clean.
const rgbOf = c => (c.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
const toLin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const toSrgb = v => { v = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055; return Math.round(clamp(v, 0, 1) * 255); };
function oklab([r, g, b]) {
  [r, g, b] = [r, g, b].map(toLin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), q = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * q, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * q, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * q];
}
function fromOklab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, q = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * q, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * q, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * q].map(toSrgb);
}
let gradCache = null;
// The colour comes in evenly from 3¢ and is full at 30¢, so small errors are only lightly tinted.
// d: cents from the target. 99 or more marks a wrong note (shown in red).
function devShade(d, col) {
  if (Math.abs(d) >= 99) return col.marksharp;
  const key = col.ink + col.marksharp + col.markflat;
  if (!gradCache || gradCache.key !== key) {
    const W0 = oklab(rgbOf(col.ink)), Sh = oklab(rgbOf(col.marksharp)), Fl = oklab(rgbOf(col.markflat));
    const mix = (A, B, t) => A.map((v, i) => v + (B[i] - v) * t);
    const mk = C => { const t = []; for (let c = 0; c <= 100; c++) { const x = c / 2, [r, g, b] = fromOklab(mix(W0, C, clamp((x - 3) / 27, 0, 1))); t.push(`rgb(${r},${g},${b})`); } return t; };
    gradCache = { key, sharp: mk(Sh), flat: mk(Fl) };   // half-cent steps, 0 to 50¢
  }
  const w = d - 100 * Math.round(d / 100);
  return (w >= 0 ? gradCache.sharp : gradCache.flat)[Math.min(100, Math.round(Math.abs(w) * 2))];
}
function colors() {
  const probe = document.createElement('span'); document.body.appendChild(probe);
  const out = {};
  for (const k of ['ink', 'mute', 'line', 'good', 'warn', 'bad', 'acc', 'surf2', 'flat', 'sharp']) { probe.style.color = 'var(--' + k + ')'; out[k] = getComputedStyle(probe).color; }
  // notes and lines have their own, stronger, sharp and flat where a theme gives them (--bad and --flat are also used for words)
  for (const [k, or] of [['marksharp', 'bad'], ['markflat', 'flat']]) { probe.style.color = `var(--${k},var(--${or}))`; out[k] = getComputedStyle(probe).color; }
  probe.remove(); return out;
}
// Plays a recording from any point. (The browser's own player can't jump about in what its recorder makes: those files
// don't say how long they are.) The sound is decoded whole; long ones at half the rate, to go easy on memory.
function clipPlayer(blob, dur, onEnd) {
  const cx = A.getCtx(); let buf = null, src = null, at = 0, from = 0, want = false, gone = false;
  const halt = () => { if (src) { src.onended = null; try { src.stop(); } catch (e) { /* not started */ } src.disconnect(); src = null; } };
  const time = () => src ? Math.min(dur, at + cx.currentTime - from) : at;
  const start = () => {
    want = true; if (!buf) return; halt(); if (at >= Math.min(dur, buf.duration) - 0.05) at = 0;
    src = cx.createBufferSource(); src.buffer = buf; src.connect(cx.destination); src.onended = () => { halt(); at = Math.min(dur, buf.duration); want = false; onEnd(); }; from = cx.currentTime; src.start(0, at);
  };
  const ready = blob ? blob.arrayBuffer().then(b => (dur > 300 ? new OfflineAudioContext(1, 1, 24000) : cx).decodeAudioData(b)).then(b => { if (gone) return; buf = b; if (want) start(); }) : Promise.reject(new Error('no sound'));
  return { ready, time, get playing() { return want; }, play() { cx.resume(); start(); }, pause() { at = time(); want = false; halt(); }, seek(t) { const on = want; at = time(); halt(); at = clamp(t, 0, dur); if (on) start(); }, close() { gone = true; want = false; halt(); buf = null; } };
}
// The trace while shifting: only the notes that matter, always the same range. Slides are grey dots; a note takes its
// colour once it has settled.
function drawShift(F, { g, W, H, x, col, data, hide, hud, review, name }) {
  const y = m => H - (m - F.lo) / (F.hi - F.lo) * H, label = m => name(((m % 12) + 12) % 12) + (Math.floor(m / 12) - 1);
  for (const n of F.lanes) {
    const yy = y(n.tgt); g.strokeStyle = col.good; g.globalAlpha = n.main ? 0.4 : 0.22; g.lineWidth = n.main ? 5 : 1.5; g.beginPath(); g.moveTo(0, yy); g.lineTo(W - 58, yy); g.stroke(); g.globalAlpha = 1;
    g.fillStyle = n.main ? col.ink : col.mute; g.fillText(label(n.m), W - 50, yy);
  }
  if (hud) hud.innerHTML = '';
  if (!hide) {
    const lab = SH.held(data, F.T); let from = 0; g.lineCap = 'round';
    while (from < data.length) {   // one stretch at a time: held on a note, or on the way
      const l = lab[from]; let to = from; while (to + 1 < data.length && lab[to + 1] === l) to++;
      let pp = null; const off = l < 0 ? 0 : F.T[l].tgt; g.lineWidth = l < 0 ? 3 : 4.5; g.setLineDash(l < 0 ? [0.1, 7] : []); if (l < 0) { g.strokeStyle = col.mute; g.beginPath(); }
      for (let i = l < 0 ? Math.max(0, from - 1) : from; i <= to; i++) {
        const d = data[i]; if (d.midi == null || d.midi < F.lo - 1 || d.midi > F.hi + 1) { if (l >= 0) pp = null; continue; }
        const p = [x(d.t), y(d.midi), d.t, d.midi], near = pp && d.t - pp[2] < (l < 0 ? 0.05 : 0.08);
        if (l < 0) { if (near && Math.abs(d.midi - pp[3]) < 0.7) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }
        else if (near) { g.strokeStyle = devShade((d.midi - off) * 100, col); g.beginPath(); g.moveTo(pp[0], pp[1]); g.lineTo(p[0], p[1]); g.stroke(); }
        pp = p;
      }
      if (l < 0) g.stroke();
      from = to + 1;
    }
    g.setLineDash([]);
    const f0 = g.font; g.font = '700 15px ' + getComputedStyle(g.canvas).fontFamily; g.textAlign = 'center';
    for (const n of SH.notes(data, F.T)) { const c = (n.land - F.T[n.l].tgt) * 100; if (Math.abs(c) <= 12 || n.role === 'g') continue; const yy = y(n.land); g.fillStyle = devShade(c, col); g.fillText((c > 0 ? '+' : '−') + Math.round(Math.abs(c)) + '¢', clamp(x(Math.min(n.t0 + 0.5, (n.t0 + n.t1) / 2)), 24, W - 80), yy > H - 34 ? yy - 18 : yy + 18); }
    g.textAlign = 'left'; g.font = f0;
    if (hud && !review && data.length) { const l = lab[data.length - 1], d = data[data.length - 1]; if (l >= 0 && d.midi != null) { const c = (d.midi - F.T[l].tgt) * 100; hud.innerHTML = `<b>${esc(name(((F.T[l].m % 12) + 12) % 12))}</b><span style="color:${devShade(c, col)}">${c >= 0 ? '+' : '−'}${Math.abs(c).toFixed(0)}¢</span>`; } }
  }
  if (review) { g.strokeStyle = col.ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x(review.cursor), 0); g.lineTo(x(review.cursor), H); g.stroke(); }
}
function mountTrace(el, o) {
  let review = null, blind = false, audio = null, moving = false;
  let spanNow = null;
  // Where to centre the pitch range. The note you're playing now (and a Check run's target) must be in view; within
  // that, keep as much of what's on screen as possible in view too, weighting recent notes more, and only move when
  // that shows clearly more. So a passage that fits stays put instead of following its most common note.
  const viewCentre = (data, t0, t1, span) => {
    const pts = []; for (let i = 0; i < data.length; i++) { const d = data[i]; if (d.midi != null && d.t >= t0 && d.t <= t1 && (i & 1)) pts.push(d); }
    const nowPts = data.filter(d => d.midi != null && d.t > t1 - 0.25 && d.t <= t1).map(d => d.midi).sort((a, b) => a - b);
    const must = [];
    if (!review && nowPts.length) must.push(nowPts[nowPts.length >> 1]);
    if (!review && stepTarget) must.push(stepTarget.tgt);
    if (!pts.length && !must.length) return null;
    if (!review && !must.length) return null;   // silence: stay where you are
    const m = 0.6, lo0 = center == null ? (must[0] != null ? must[0] : pts[0].midi) - span / 2 : center - span / 2;
    let loMin, loMax;
    if (must.length) { loMin = Math.max(...must) + m - span; loMax = Math.min(...must) - m; if (loMin > loMax) { loMin = must[0] + m - span; loMax = must[0] - m; } }
    else { const ms = pts.map(d => d.midi); loMin = Math.min(...ms) - m - span / 2; loMax = Math.max(...ms) + m - span / 2; }
    const wOf = d => 0.3 + Math.exp((d.t - t1) / 3);
    let total = 0; pts.forEach(d => { total += wOf(d); });
    const score = lo => { let v = 0; for (const d of pts) if (d.midi >= lo + 0.3 && d.midi <= lo + span - 0.3) v += wOf(d); return (total ? v / total : 0) - 0.03 * Math.abs(lo - lo0); };
    let best = clamp(lo0, loMin, loMax), bs = score(best);
    for (let lo = loMin; lo <= loMax + 1e-6; lo += 0.2) { const sc2 = score(lo); if (sc2 > bs + 1e-6) { bs = sc2; best = lo; } }
    return best + span / 2;
  };
  // tapping the trace while it shows your last run goes back to live
  el.addEventListener('click', e => { if (e.target.tagName === 'CANVAS' && paGuide && paGuide.done) paGuide = null; });
  const tun = () => TUNINGS[state.settings.traceTuning] ? state.settings.traceTuning : 'just';
  const head = () => {
    const L = o.lanes();
    el.innerHTML = `<div class="tracep ${review ? 'rev' : ''}"><div class="hdr">
      ${o.keyPick ? `<select id="tr-key" aria-label="Key" title="${o.chromOnly ? 'Key: just intonation is measured from its keynote' : 'Key'}">${(L.mode === 'minor' ? MIN_KEYS : MAJ_KEYS).map(k => `<option value="${k}" ${k === L.tonic ? 'selected' : ''}>${S.prettyName(k)}</option>`).join('')}</select>
        ${o.chromOnly ? (o.compact ? '' : '<span class="muted small">Nearest semitone</span>') : `<div class="seg-ctl" id="tr-mode">${['major', 'minor', 'chromatic'].map(k => `<button data-v="${k}" ${sel(k === L.mode)}>${k === 'chromatic' ? 'Chrom.' : k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>`}` : (o.compact ? '<b class="small">Trace</b>' : `<span class="muted small">${o.vibrato ? 'Vibrato view' : 'Lanes: ' + S.prettyName(L.tonic) + ' ' + L.mode}</span>`)}
      <span class="grow"></span>
      ${o.vibrato ? '' : o.compact ? `<button id="tr-tun1" title="${TUNINGS[tun()][1]}. Tap to switch.">${TUNINGS[tun()][0]}</button>` : `<div class="seg-ctl" id="tr-tun">${Object.entries(TUNINGS).map(([k, [l, t]]) => `<button data-v="${k}" title="${t}" ${sel(tun() === k)}>${l}</button>`).join('')}</div>`}
      <button class="icon" id="tr-blind" aria-label="Blind mode">${blind ? I.eyeoff : I.eye}</button>
      ${review ? '' : `<button id="tr-rec" class="${rec && rec.owner === el ? 'rec' : ''} ${o.compact ? 'icon' : ''}" aria-label="Record">${rec && rec.owner === el ? (o.compact ? I.stop : 'Stop') : '<span class="dot"></span>' + (o.compact ? '' : ' Record')}</button>`}
      ${o.full ? '' : `<button class="icon" id="tr-full" aria-label="Open full trace">${I.expand}</button>`}
      </div><div class="fig" style="${o.fill ? '' : `--th:${o.height || 240}px`}"><canvas></canvas><div class="hud"></div><div class="blindmsg" ${blind && !review ? '' : 'hidden'}>Trace hidden while you play. Record, then stop, to see it.</div><div class="blindmsg" id="tr-gate" hidden></div></div>
      ${review ? `<div class="row rv"><button class="primary" id="rv-play">Play</button><input type="range" id="rv-pos" min="0" max="${Math.max(0.1, review.dur).toFixed(2)}" step="0.05" value="${review.cursor}" class="grow" aria-label="Place in the recording"><span id="rv-time" class="muted small"></span><button id="rv-close" aria-label="Back to live"><span class="lg">Back to live</span><span class="sm">Live</span></button></div>` : ''}</div>`;
    const kk = $('#tr-key', el); if (kk) kk.onchange = () => { state.ui.traceKey.tonic = kk.value; save(); head(); };
    const md = $('#tr-mode', el); if (md) md.onclick = e => { const b = e.target.closest('button'); if (!b) return; state.ui.traceKey.mode = b.dataset.v; const keys = b.dataset.v === 'minor' ? MIN_KEYS : MAJ_KEYS; if (!keys.includes(state.ui.traceKey.tonic)) state.ui.traceKey.tonic = keys[0]; save(); head(); };
    const t1 = $('#tr-tun1', el); if (t1) t1.onclick = () => { const ks = Object.keys(TUNINGS); state.settings.traceTuning = ks[(ks.indexOf(tun()) + 1) % ks.length]; save(); head(); };
    const tn = $('#tr-tun', el); if (tn) tn.onclick = e => { const b = e.target.closest('button'); if (!b) return; state.settings.traceTuning = b.dataset.v; save(); head(); };
    $('#tr-blind', el).onclick = () => { blind = !blind; head(); };
    const fl = $('#tr-full', el); if (fl) fl.onclick = () => { if (!o.keyPick) { const L2 = o.lanes(); state.ui.traceKey = { tonic: L2.tonic, mode: L2.mode }; } go('trace'); };
    const rb = $('#tr-rec', el); if (rb) rb.onclick = async () => {
      if (!A.Mic.running) { toast('Start listening first'); return; }
      if (!(rec && rec.owner === el)) { if (!A.Mic.startRecording()) { toast('Recording is not supported in this browser'); return; } rec = { start: A.getCtx().currentTime, data: [], owner: el }; head(); autoResume(); }
      else { const r = rec; rec = null; const blob = await A.Mic.stopRecording(); review = { data: r.data, blob, dur: r.data.length ? r.data[r.data.length - 1].t : 0, cursor: 0, off: r.start }; head(); fitScreen(); }
    };
    const kept = audio; if (!review && audio) { audio.close(); audio = null; }
    if (review) {
      const pos = $('#rv-pos', el), pb = $('#rv-play', el), cv = $('canvas', el), label = () => { pb.textContent = audio.playing ? 'Pause' : 'Play'; };
      audio = kept || clipPlayer(review.blob, review.dur, () => { const b = $('#rv-play', el); if (b) b.textContent = 'Play'; });
      if (!kept) audio.ready.catch(() => toast('The sound couldn’t be played back, but you can still look through the trace.'));
      label(); pb.onclick = () => { if (audio.playing) audio.pause(); else audio.play(); label(); };
      // moving through it, by the bar or by dragging the trace: silent while you move, then carries on if it was playing
      let was = false; const grab = () => { if (moving) return; moving = true; was = audio.playing; audio.pause(); }, move = t => { grab(); audio.seek(t); review.cursor = audio.time(); pos.value = review.cursor; }, drop = () => { if (!moving) return; moving = false; if (was) audio.play(); label(); };
      moving = false; pos.oninput = () => move(+pos.value); pos.onchange = drop;
      let hold = null; cv.style.touchAction = 'none'; cv.style.cursor = 'grab';
      cv.onpointerdown = e => { if (!e.isPrimary) return; hold = { x: e.clientX, t: audio.time(), far: false }; cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = e => { if (!hold) return; const dx = e.clientX - hold.x; if (Math.abs(dx) > 6) hold.far = true; if (hold.far) move(hold.t - dx * review.perPx); };
      cv.onpointerup = e => { if (!hold) return; if (!hold.far) move(review.left + (e.clientX - cv.getBoundingClientRect().left) * review.perPx); hold = null; drop(); };   // a tap goes to that spot
      cv.onpointercancel = () => { hold = null; drop(); };
      $('#rv-close', el).onclick = () => { review = null; head(); fitScreen(); };
    }
    if (!A.Mic.running) { const g = $('#tr-gate', el); g.hidden = false; micGate(g, () => { g.hidden = true; }); }
  };
  head();
  el._cover = v => { if (blind !== v) { blind = v; head(); } };
  let col = colors(), center = null, vcenter = null, raf = 0;
  const mq = matchMedia('(prefers-color-scheme: dark)'), recol = () => { col = colors(); };
  mq.addEventListener('change', recol);
  const draw = () => {
    raf = requestAnimationFrame(draw);
    const cv = $('canvas', el); if (!cv) return;
    const g = cv.getContext('2d');
    const W = cv.clientWidth, H = cv.clientHeight, dpr = devicePixelRatio || 1;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const win = o.vibrato ? 4 : paGuide && !review ? (W < 600 ? 3.5 : 6) : (W < 600 ? 5 : 8);
    const now = A.getCtx().currentTime;
    let data, tEnd, toff = 0;
    if (review) {
      if (audio && !moving) { review.cursor = audio.time(); const p = $('#rv-pos', el); if (p) p.value = review.cursor; }
      data = review.data; tEnd = Math.max(win * 0.6, review.cursor + win * 0.4); toff = review.off;
      const tl = $('#rv-time', el); if (tl) tl.textContent = fmt(review.cursor) + ' / ' + fmt(review.dur);
    } else if (rec && rec.owner === el) { data = rec.data; tEnd = now - rec.start; toff = rec.start; }
    else { data = live; tEnd = live.length ? Math.max(live[live.length - 1].t, now - 0.05) : now; }
    // during a scales play-along, look ahead: "now" sits two-thirds across and the coming notes show to its right
    const lag = A.Mic.lag();
    const G = !o.vibrato && !review && !(rec && rec.owner === el) && paGuide && (paGuide.done || now < paGuide.end + lag + 2) ? paGuide : null;
    const look = G && G.done;   // after a run: show the whole run, still
    let tView = tEnd, win2 = win;
    if (look) { data = G.data || []; tView = G.end + lag + 0.4; win2 = tView - (G.notes[0].t0 + lag - 0.4); tEnd = tView; }
    else if (G) tView = now + win * 0.34;
    const tStart = tView - win2;
    if (review) { review.left = tStart; review.perPx = win2 / (W - 64); }
    const x = t => (t - tStart) / win2 * (W - 64);
    // listen first: during a run your pitch line and readout stay hidden
    const hide = (blind && !review) || (traceHush && !look);
    const hud = $('.hud', el);
    // faint one-second lines (every 5th a little stronger), unless metronome beats are drawn instead
    for (let sec = Math.ceil(tStart); sec <= tView; sec++) {
      const xx = x(sec); g.strokeStyle = col.mute; g.globalAlpha = 0.32; g.lineWidth = 1; g.setLineDash([2, 4]);
      g.beginPath(); g.moveTo(xx, 0); g.lineTo(xx, H); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    }
    const face = getComputedStyle(cv).fontFamily; g.font = '13px ' + face; g.textBaseline = 'middle';
    if (o.vibrato) {
      // zoomed view: one note, ±60 cents, with the metronome's beats as vertical lines
      const recent = data.filter(d => d.midi != null && d.t > tEnd - 1 && d.t <= tEnd);
      if (recent.length) vcenter = Math.round(recent.map(d => d.midi).sort((a, b) => a - b)[recent.length >> 1]);
      const c0 = vcenter == null ? 69 : vcenter, span = 1.3, VL = o.lanes(), vName = laneInfo(VL.tonic, VL.mode, VL.type).name;
      const y = m => H / 2 - (m - c0) / span * H;
      for (const cents of [-60, -40, -20, 0, 20, 40, 60]) {
        const yy = y(c0 + cents / 100); g.strokeStyle = cents === 0 ? col.good : col.line; g.lineWidth = cents === 0 ? 2 : 1; g.setLineDash(cents === 0 ? [] : [3, 5]);
        g.beginPath(); g.moveTo(0, yy); g.lineTo(W - 56, yy); g.stroke(); g.setLineDash([]);
        g.fillStyle = cents === 0 ? col.good : col.mute; g.fillText(cents === 0 ? vName(((c0 % 12) + 12) % 12) : (cents > 0 ? '+' : '') + cents, W - 48, yy);
      }
      for (const b of A.Metro.beatLog) {
        const bt = b.t - toff; if (bt < tStart || bt > tEnd + 0.01) continue;
        g.strokeStyle = b.beat === 0 ? col.acc : col.mute; g.globalAlpha = b.beat === 0 ? 0.8 : 0.45; g.lineWidth = b.beat === 0 ? 2 : 1;
        g.beginPath(); g.moveTo(x(bt), 0); g.lineTo(x(bt), H); g.stroke(); g.globalAlpha = 1;
      }
      if (!hide) {
        g.lineWidth = 3; g.lineCap = 'round'; g.strokeStyle = col.acc; let pp = null;
        for (const d of data) {
          if (d.t < tStart - 0.1 || d.t > tEnd || d.midi == null || Math.abs(d.midi - c0) > 0.8) { pp = null; continue; }
          const p = [x(d.t), y(d.midi), d.t];
          if (pp && d.t - pp[2] < 0.06) { g.beginPath(); g.moveTo(pp[0], pp[1]); g.lineTo(p[0], p[1]); g.stroke(); }
          pp = p;
        }
        if (review) { g.strokeStyle = col.ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x(review.cursor), 0); g.lineTo(x(review.cursor), H); g.stroke(); }
      }
      // rate, width and highest point over the last 1.2 s
      const tRef = review ? review.cursor : tEnd;
      const seg = data.filter(d => d.midi != null && d.t > tRef - 1.2 && d.t <= tRef && Math.abs(d.midi - c0) < 0.8).map(d => ({ t: d.t, c: (d.midi - c0) * 100 }));
      if (hud) {
        const wid = seg.length > 25 ? (() => { const cs = seg.map(s => s.c).sort((a, b) => a - b); return cs[Math.floor(cs.length * .95)] - cs[Math.floor(cs.length * .05)]; })() : 0;
        if (seg.length > 25 && !hide && wid >= 6) {
          const cs = seg.map(s => s.c).sort((a, b) => a - b), lo = cs[Math.floor(cs.length * .05)], hi = cs[Math.floor(cs.length * .95)];
          const mean = cs.reduce((a, b) => a + b, 0) / cs.length;
          // count crossings only within unbroken stretches, so gaps (e.g. skipped metronome ticks) don't hide cycles
          let cross = 0, dur = 0;
          for (let i = 1; i < seg.length; i++) { const dt = seg[i].t - seg[i - 1].t; if (dt > 0.05) continue; dur += dt; if ((seg[i - 1].c - mean) * (seg[i].c - mean) < 0) cross++; }
          const rate = dur > 0.3 ? cross / 2 / dur : 0;
          hud.innerHTML = `<b>${rate ? rate.toFixed(1) : '–'}<small style="font-size:14px"> /s</small></b><span>${(hi - lo).toFixed(0)}¢ wide</span><br><span style="color:${hi > 8 ? col.warn : col.good};font-size:14px">top ${hi >= 0 ? '+' : '−'}${Math.abs(hi).toFixed(0)}¢</span>`;
        } else hud.innerHTML = '';
      }
      return;
    }
    const L = o.lanes(), info = laneInfo(L.tonic, L.mode, L.type), J = tuneTable();
    if (o.shift) { drawShift(o.shift(), { g, W, H, x, col, data: data.filter(d => d.t > tStart - 0.6 && d.t <= tEnd), hide, hud, review, name: info.name }); return; }
    let span = H < 260 ? 7 : H < 360 ? 9 : 13;
    if (G) {   // follow the music: centre on the notes due around now
      const near = G.notes.filter(n => n.t1 + lag > now - 0.6 && n.t0 + lag < now + 1.2);
      const want = near.length ? near.reduce((a, n) => a + n.tgt, 0) / near.length : (center == null ? 67 : center);
      center = center == null ? want : center + (want - center) * 0.08;
    } else {
      // zoom out a little (up to a third more range) when that lets the whole passage on screen fit
      const vis = data.filter(d => d.midi != null && d.t >= tStart && d.t <= tEnd).map(d => d.midi).sort((a, b) => a - b);
      const need = vis.length > 10 ? vis[Math.floor(vis.length * 0.98)] - vis[Math.floor(vis.length * 0.02)] + 1.4 : 0;
      const wantSpan = clamp(need, span, span * 1.35);
      spanNow = spanNow == null ? wantSpan : spanNow + (wantSpan - spanNow) * 0.05;
      span = spanNow;
      const want = viewCentre(data, tStart, tEnd, span);
      if (want != null) center = center == null ? want : center + (want - center) * 0.12;
      else if (center == null) center = 67;
    }
    let lo = center - span / 2, hi = center + span / 2;
    if (look) { const ts = G.notes.map(n => n.tgt); lo = Math.min(...ts) - 1; hi = Math.max(...ts) + 1; span = hi - lo; }
    const y = m => H - (m - lo) / (hi - lo) * H;
    for (let m = Math.floor(lo); m <= Math.ceil(hi); m++) {
      if (look) break;   // too many to draw across a whole run: the note bars show the pitches instead
      const deg = ((m - info.tpc) % 12 + 12) % 12, inS = info.set.has(deg), tgt = targetOf(m, info, J), ty = y(tgt);
      if (inS) { g.fillStyle = col.good; g.globalAlpha = 0.08; g.fillRect(0, y(tgt + 0.1), W, y(tgt - 0.1) - y(tgt + 0.1)); g.globalAlpha = 1; g.strokeStyle = deg === 0 ? col.acc : col.line; g.lineWidth = deg === 0 ? 2 : 1; }
      else { g.strokeStyle = col.line; g.lineWidth = 1; g.setLineDash([3, 5]); }
      g.beginPath(); g.moveTo(0, ty); g.lineTo(W - 56, ty); g.stroke(); g.setLineDash([]);
      if (inS || L.mode === 'chromatic') { g.fillStyle = deg === 0 ? col.acc : col.mute; g.fillText(info.name(((m % 12) + 12) % 12) + (Math.floor(m / 12) - 1), W - 50, ty); }
    }
    if (stepTarget && !G && !look) {   // a Check run or exercise: the note to hold, with its ±12¢ band
      const a2 = y(stepTarget.tgt + stepTarget.gate / 100), b2 = y(stepTarget.tgt - stepTarget.gate / 100);
      g.fillStyle = col.acc; g.globalAlpha = 0.18; g.fillRect(0, a2, W - 56, Math.max(3, b2 - a2)); g.globalAlpha = 0.9;
      g.strokeStyle = col.acc; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, y(stepTarget.tgt)); g.lineTo(W - 56, y(stepTarget.tgt)); g.stroke(); g.globalAlpha = 1;
    }
    if (G) {
      // target notes as bars at their pitch and time; coloured by how close you were once they've been marked
      const bh = Math.max(10, Math.min(18, Math.abs(y(0.2) - y(0))));
      for (const n of G.notes) {
        const a = x(n.t0 + lag), b = x(n.t1 + lag) - 2;
        if (b < 0 || a > W - 56) continue;
        const yy = y(n.tgt), isCur = !look && now >= n.t0 + lag && now < n.t1 + lag, shown = n.marked && (look || !G.hush);
        g.fillStyle = shown ? devShade(n.dev, col) : col.acc;
        g.globalAlpha = shown ? 0.75 : isCur ? 0.8 : 0.45;
        const r = Math.min(bh / 2, Math.max(1, (b - a) / 2));
        g.beginPath(); g.roundRect ? g.roundRect(a, yy - bh / 2, Math.max(2, b - a), bh, r) : g.rect(a, yy - bh / 2, Math.max(2, b - a), bh); g.fill();
        if (isCur) { g.globalAlpha = 0.9; g.strokeStyle = col.acc; g.lineWidth = 1.5; g.stroke(); }
        g.globalAlpha = 1;
      }
      if (look) { g.fillStyle = col.mute; g.fillText('Your last run · tap for live', 8, 14); }
      else {
        // the count-in, then a line marking now
        const nx = x(now); g.strokeStyle = col.ink; g.globalAlpha = 0.5; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(nx, 0); g.lineTo(nx, H); g.stroke(); g.globalAlpha = 1;
        if (now < G.notes[0].t0 + lag) { g.fillStyle = col.acc; g.font = '600 15px ' + face; g.fillText('Get ready…', Math.min(nx + 10, W - 150), 16); g.font = '13px system-ui,sans-serif'; }
        if (G.hush) { g.fillStyle = col.mute; g.fillText('Listening… your pitch shows when the run ends', 8, H - 12); }
      }
    }
    if (!hide) {
      g.lineWidth = 3.5; g.lineCap = 'round'; let pp = null;
      for (const d of data) {
        if (d.t < tStart - 0.1 || d.t > tEnd || d.midi == null) { pp = null; continue; }
        let n = nearest(d.midi, info, J);
        if (look) { const due = G.notes.find(q => d.t >= q.t0 + lag && d.t < q.t1 + lag); if (due) { const dv = (d.midi - due.tgt) * 100; n = { dev: Math.abs(dv) > 50 ? 99 : dv }; } }
        const p = [x(d.t), y(d.midi), d.t];
        if (pp && d.t - pp[2] < 0.06) { g.strokeStyle = n ? devShade(n.dev, col) : col.mute; g.beginPath(); g.moveTo(pp[0], pp[1]); g.lineTo(p[0], p[1]); g.stroke(); }
        pp = p;
      }
      if (review) { g.strokeStyle = col.ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x(review.cursor), 0); g.lineTo(x(review.cursor), H); g.stroke(); }
    }
    if (hud) {
      let cur = null;
      if (review) { for (const d of data) { if (d.t > review.cursor) break; cur = d.midi != null ? d : (review.cursor - d.t < 0.15 ? cur : null); } }
      else { const l = data[data.length - 1]; cur = l && l.midi != null ? l : null; }
      if (cur && !hide) { const n = nearest(cur.midi, info, J); hud.innerHTML = n ? `<b>${esc(info.name(((n.m % 12) + 12) % 12))}</b><span style="color:${devShade(n.dev, col)}">${n.dev >= 0 ? '+' : '−'}${Math.abs(n.dev).toFixed(0)}¢</span>` : ''; }
      else hud.innerHTML = '';
    }
  };
  draw();
  cleanup.push(() => { cancelAnimationFrame(raf); mq.removeEventListener('change', recol); if (audio) audio.close(); if (rec && rec.owner === el) { rec = null; A.Mic.stopRecording(); } });
}
