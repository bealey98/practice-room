/* Practice Room: Metronome, drone, tuner and microphone panels. */
'use strict';
/* ================= metronome panel ================= */
let metroOwner = null;
function mountMetro(el, o) {
  const m = state.metro;
  const getB = () => o.daily ? (state.day.tempo[o.key] || o.daily) : (state.tempo[o.key] || o.def || 80);
  const setB = v => { v = clamp(Math.round(v), 30, 300); if (o.daily) state.day.tempo[o.key] = v; else state.tempo[o.key] = v; if (A.Metro.on && metroOwner === o.key) A.Metro.bpm = v; save(); };
  let adv = !!o.adv;
  const showB = () => { const b = $('#mb', el); if (b) b.firstChild.textContent = getB(); const r = $('#mt-range', el); if (r) r.value = getB(); };
  const volWord = () => (m.vol <= 0 ? 'off, flash only' : Math.round(m.vol * 100) + '%');
  const draw = () => {
    const running = A.Metro.on && metroOwner === o.key;
    el.innerHTML = `<button class="icon ghost more" aria-label="More metronome options">${I.more}</button>
      <div class="metro"><div class="bpmrow">
        <button class="play ${running ? 'on' : 'primary'}" aria-label="${running ? 'Stop' : 'Start'}">${running ? I.stop : I.play}</button>
        <div class="bpm" id="mb">${getB()}<small>bpm</small></div></div>
        <div class="nudge">${[-5, -1, 1, 5].map(v => `<button data-d="${v}">${v > 0 ? '+' : '−'}${Math.abs(v)}</button>`).join('')}</div>
        ${adv ? `<div class="adv">
          <div><div class="lbl">Volume <span id="mt-volv">${volWord()}</span></div><input type="range" min="0" max="100" step="1" value="${Math.round(m.vol * 100)}" id="mt-vol" aria-label="Metronome volume" aria-valuetext="${volWord()}"></div>
          <div class="row"><div><div class="lbl">Beats per bar</div><div class="seg-ctl" data-k="beats">${[1, 2, 3, 4, 6].map(v => `<button data-v="${v}" ${sel(m.beats === v)}>${v}</button>`).join('')}</div></div>
          <div><div class="lbl">Subdivision</div><div class="seg-ctl" data-k="sub">${[[1, '♩'], [2, '♫'], [3, '3'], [4, '4']].map(([v, l]) => `<button data-v="${v}" ${sel(m.sub === v)}>${l}</button>`).join('')}</div></div>
          <div><div class="lbl">Accent first beat</div><div class="seg-ctl" data-k="accent"><button data-v="1" ${sel(m.accent)}>On</button><button data-v="0" ${sel(!(m.accent))}>Off</button></div></div></div>
          <div><div class="lbl">Speed up</div><div class="row"><div class="seg-ctl" data-k="ramp"><button data-v="0" ${sel(!(m.ramp.on))}>Off</button><button data-v="1" ${sel(m.ramp.on)}>On</button></div>
            ${m.ramp.on ? `<span class="small muted">+</span><input type="number" id="rp-step" value="${m.ramp.step}" min="1" max="20" style="width:64px"><span class="small muted">bpm every</span><input type="number" id="rp-every" value="${m.ramp.every}" min="1" max="32" style="width:64px"><span class="small muted">bars, up to</span><input type="number" id="rp-to" value="${m.ramp.to}" min="30" max="300" style="width:76px">` : ''}</div></div>
          <div class="row"><button id="mt-tap">Tap tempo</button><input type="range" min="30" max="300" value="${getB()}" id="mt-range" class="grow" aria-label="Tempo"></div>
          ${o.daily ? `<div class="muted small">This step starts at ${o.daily} bpm each day.</div>` : ''}
        </div>` : ''}</div>`;
    $('.more', el).onclick = () => { adv = !adv; draw(); };
    $('.play', el).onclick = () => {
      if (A.Metro.on && metroOwner === o.key) A.Metro.stop();
      else { A.Metro.stop(); metroOwner = o.key; A.Metro.start({ bpm: getB(), beats: m.beats, sub: m.sub, accent: m.accent, ramp: m.ramp, muted: m.vol <= 0 }); autoResume(); }
      draw();
    };
    $$('[data-d]', el).forEach(b => b.onclick = () => { setB(getB() + +b.dataset.d); showB(); });
    $$('.seg-ctl', el).forEach(g => g.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const k = g.dataset.k, v = +b.dataset.v;
      if (k === 'ramp') m.ramp.on = !!v; else if (k === 'accent') m[k] = !!v; else m[k] = v;
      Object.assign(A.Metro, { beats: m.beats, sub: m.sub, accent: m.accent, ramp: m.ramp, muted: m.vol <= 0 }); save(); draw();
    });
    const rp = () => { m.ramp.step = clamp(+$('#rp-step', el).value || 2, 1, 20); m.ramp.every = clamp(+$('#rp-every', el).value || 4, 1, 32); m.ramp.to = clamp(+$('#rp-to', el).value || 160, 30, 300); save(); };
    ['#rp-step', '#rp-every', '#rp-to'].forEach(q => { const i = $(q, el); if (i) i.onchange = rp; });
    const r = $('#mt-range', el); if (r) r.oninput = () => { setB(+r.value); showB(); };
    // the volume follows the slider as it moves; if the metronome isn't going, letting go plays one beat to judge it by
    const vl = $('#mt-vol', el); if (vl) {
      vl.oninput = () => { m.vol = +vl.value / 100; A.Metro.setVol(m.vol); $('#mt-volv', el).textContent = volWord(); vl.setAttribute('aria-valuetext', volWord()); save(); };
      vl.onchange = () => { if (!A.Metro.on) A.Metro.sample(); };
    }
    let taps = [];
    const tp = $('#mt-tap', el); if (tp) tp.onclick = () => { const t = performance.now(); taps = taps.filter(x => t - x < 2500); taps.push(t); if (taps.length > 1) { setB(60000 / ((taps[taps.length - 1] - taps[0]) / (taps.length - 1))); showB(); } };
  };
  draw();
  el._redraw = draw;
  A.Metro.onTick = info => {
    if (metroOwner !== o.key) return;
    const b = $('#mb', el); if (!b) return;
    // follow the speed-up ramp as it plays. A tick scheduled before you changed the tempo still carries the old
    // value (ticks are queued a moment ahead), so only a tick at the metronome's current tempo updates the display.
    if (info.bpm === A.Metro.bpm && info.bpm !== getB()) { setB(info.bpm); showB(); }
    b.classList.add('flash'); b.classList.toggle('acc', info.beat === 0 && m.accent && m.beats > 1);
    setTimeout(() => b.classList.remove('flash'), 90);
  };
  cleanup.push(() => { A.Metro.onTick = null; });
}

/* ================= drone panel ================= */
let droneOwner = null;
function droneMidis(pc) {
  const s = state.settings, base = 55 + ((pc - 7 + 12) % 12) + (s.droneHigh ? 12 : 0);
  return s.droneMode === 'root' ? [base] : s.droneMode === 'root8' ? [base, base + 12] : [base, base + 7];
}
function startDrone(pc, owner) { refOn = null; droneOwner = owner; A.Drone.start(droneMidis(pc), state.settings.timbre, state.settings.droneVol); autoResume(); }
function mountDrone(el, o) {
  const s = state.settings;
  let adv = !!o.adv;
  const draw = () => {
    const pc = o.get(), on = A.Drone.playing && droneOwner === o.key;
    el.innerHTML = `<button class="icon ghost more" aria-label="More drone options">${I.more}</button>
      <div class="drone"><button class="dbtn ${on ? 'on' : ''}" aria-label="${on ? 'Stop drone' : 'Play drone'}">${o.name ? esc(o.name()) : PC_NAMES[pc]}</button>
      <div class="grow"><div class="lbl">${on ? 'Drone playing' : 'Drone off'}${o.fixedLabel ? ' · ' + o.fixedLabel : ''}</div>
      <div class="seg-ctl" data-k="droneMode">${[['root', 'Root'], ['root5', '+ 5th'], ['root8', '+ octave']].map(([v, l]) => `<button data-v="${v}" ${sel(s.droneMode === v)}>${l}</button>`).join('')}</div></div></div>
      ${adv ? `<div class="adv" style="margin-top:12px">${o.set ? `<div><div class="lbl">Note</div><div class="notes12">${PC_NAMES.map((n, i) => `<button data-pc="${i}" ${sel(i === pc)}>${n}</button>`).join('')}</div></div>` : ''}
        <div class="row"><div><div class="lbl">Register</div><div class="seg-ctl" data-k="droneHigh"><button data-v="0" ${sel(!(s.droneHigh))}>Low</button><button data-v="1" ${sel(s.droneHigh)}>High</button></div></div>
        <div><div class="lbl">Sound</div><div class="seg-ctl" data-k="timbre">${[['cello', 'Cello'], ['organ', 'Organ'], ['sine', 'Pure']].map(([v, l]) => `<button data-v="${v}" ${sel(s.timbre === v)}>${l}</button>`).join('')}</div></div></div>
        <div><div class="lbl">Volume</div><input type="range" min="0.05" max="1" step="0.05" value="${s.droneVol}" id="dr-vol" aria-label="Drone volume"></div></div>` : ''}`;
    $('.more', el).onclick = () => { adv = !adv; draw(); };
    $('.dbtn', el).onclick = () => { if (on) { A.Drone.stop(); droneOwner = null; } else startDrone(o.get(), o.key); draw(); };
    $$('.seg-ctl', el).forEach(g => g.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const k = g.dataset.k, v = b.dataset.v;
      s[k] = k === 'droneHigh' ? v === '1' : v; save();
      if (A.Drone.playing && droneOwner === o.key) startDrone(o.get(), o.key);
      draw();
    });
    $$('[data-pc]', el).forEach(b => b.onclick = () => { o.set(+b.dataset.pc); if (A.Drone.playing && droneOwner === o.key) startDrone(o.get(), o.key); draw(); });
    const vol = $('#dr-vol', el); if (vol) vol.oninput = () => { s.droneVol = +vol.value; A.Drone.setVolume(s.droneVol); save(); };
  };
  draw();
  el._redraw = draw;
}

/* ================= tuner ================= */
let refOn = null;
function refTone(i) { refOn = i; if (i == null) { if (droneOwner === 'ref') { A.Drone.stop(); droneOwner = null; } return; } droneOwner = 'ref'; A.Drone.start([S.OPEN[i]], state.settings.timbre, state.settings.droneVol); }
function mountTuner(el) {
  const W = 400, cx = 200, cy = 215, R = 165;
  const pt = (c, r) => { const a = Math.PI * (1 - (clamp(c, -50, 50) + 50) / 100); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
  let ticks = '';
  for (let c = -50; c <= 50; c += 5) {
    const [x1, y1] = pt(c, R - (c % 25 ? 10 : 18)), [x2, y2] = pt(c, R);
    const col = Math.abs(c) <= 5 ? 'var(--good)' : c < 0 ? 'var(--flat)' : 'var(--sharp)';
    ticks += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="${c % 25 ? 3 : 5}" stroke-linecap="round" opacity="${c % 25 ? .55 : .95}"/>`;
  }
  el.innerHTML = `<div class="tuner">
    <svg class="dial" viewBox="0 0 ${W} 250" aria-hidden="true">${ticks}
      <circle id="tu-glow" cx="${cx}" cy="${cy - 70}" r="64" fill="var(--good)" opacity="0"/>
      <text id="tu-note" x="${cx}" y="${cy - 48}" text-anchor="middle" font-size="76" font-weight="700" fill="var(--ink)"></text>
      <text id="tu-cents" x="${cx}" y="${cy - 8}" text-anchor="middle" font-size="20" font-weight="600" fill="var(--mute)">Play an open string</text>
      <circle id="tu-dot" cx="${cx}" cy="${cy - R + 34}" r="13" fill="var(--ink)" opacity=".25"/>
      <text x="${pt(-50, R)[0]}" y="${cy + 26}" font-size="13" fill="var(--flat)" text-anchor="middle">flat</text>
      <text x="${pt(50, R)[0]}" y="${cy + 26}" font-size="13" fill="var(--sharp)" text-anchor="middle">sharp</text></svg>
    <div id="tu-mic"></div>
    <div class="strings">${['G', 'D', 'A', 'E'].map((s, i) => `<button data-s="${i}" class="${refOn === i ? 'on' : ''} ${(state.day.tunedStr || {})[i] ? 'tuned' : ''}" aria-label="Reference ${s}">${s}</button>`).join('')}</div>
    <div class="muted small">Reference tones · A = ${state.settings.aRef} Hz</div></div>`;
  $$('.strings button', el).forEach(b => b.onclick = () => { const i = +b.dataset.s; refTone(refOn === i ? null : i); $$('.strings button', el).forEach(x => x.classList.toggle('on', +x.dataset.s === refOn)); });
  micGate($('#tu-mic', el), () => {});
  // Smoothing: a rolling median over the last 0.35 s (ignores glitches and averages out vibrato), which snaps
  // to a new value straight away when several fresh readings agree on a real change of pitch or note.
  const WIN = 0.35, BIG = 12;
  let buf = [], note = null, pend = null, pendN = 0, shown = null, last = 0, inTuneSince = 0, lastText = 0;
  const median = a => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };
  const off = A.Mic.on(ev => {
    const dot = $('#tu-dot', el); if (!dot || ev.gated) return;
    const now = performance.now();
    if (ev.midi == null) {
      if (now - last > 700) { $('#tu-note', el).textContent = ''; $('#tu-cents', el).textContent = 'Play an open string'; $('#tu-cents', el).setAttribute('fill', 'var(--mute)'); dot.setAttribute('opacity', .25); $('#tu-glow', el).setAttribute('opacity', 0); inTuneSince = 0; note = null; buf = []; shown = null; }
      return;
    }
    last = now;
    const n = Math.round(ev.midi);
    if (note == null) { note = n; buf = []; }
    else if (n !== note) {
      // a different note must be confirmed by 3 readings in a row before the display switches
      if (pend === n) pendN++; else { pend = n; pendN = 1; }
      if (pendN < 3) return;
      note = n; buf = []; shown = null; pend = null;
    } else pend = null;
    const c = (ev.midi - note) * 100;
    buf.push({ t: ev.t, c });
    while (buf.length && ev.t - buf[0].t > WIN) buf.shift();
    let target = median(buf.map(b => b.c));
    const recent = buf.slice(-4).map(b => b.c);
    if (recent.length === 4 && Math.abs(median(recent) - target) > BIG && Math.max(...recent) - Math.min(...recent) < BIG) {
      buf = buf.slice(-4); target = median(recent);          // a deliberate change: follow it immediately
    }
    shown = shown == null ? target : shown + (target - shown) * 0.35;   // gentle easing so the dot glides
    const [x, y] = pt(shown, R - 34);
    dot.setAttribute('cx', x.toFixed(1)); dot.setAttribute('cy', y.toFixed(1)); dot.setAttribute('opacity', 1);
    const good = Math.abs(shown) <= 5, col = good ? 'var(--good)' : shown < 0 ? 'var(--flat)' : 'var(--sharp)';
    dot.setAttribute('fill', col);
    $('#tu-note', el).textContent = PC_NAMES[((note % 12) + 12) % 12];
    if (now - lastText > 150) {   // the number changes at most ~7 times a second so it can be read
      lastText = now;
      $('#tu-cents', el).textContent = good ? 'in tune' : (shown > 0 ? '+' : '−') + Math.abs(shown).toFixed(0) + ' cents';
      $('#tu-cents', el).setAttribute('fill', col);
    }
    if (good) {
      inTuneSince = inTuneSince || now; const held = Math.min(1, (now - inTuneSince) / 2500); const g = $('#tu-glow', el); g.setAttribute('opacity', (0.12 + 0.3 * held).toFixed(2)); g.setAttribute('r', (56 + 18 * held).toFixed(1));
      // an open string held in tune for a second and a half turns its button green for the day
      const si = [55, 62, 69, 76].indexOf(note);
      if (si >= 0 && now - inTuneSince > 1500) { const ts = state.day.tunedStr = state.day.tunedStr || {}; if (!ts[si]) { ts[si] = true; save(); const b = $(`.strings button[data-s="${si}"]`, el); if (b) b.classList.add('tuned'); } }
    }
    else { inTuneSince = 0; $('#tu-glow', el).setAttribute('opacity', 0); }
  });
  cleanup.push(off);
}

/* ================= microphone gate ================= */
// another app can take the microphone away: pick it up again on return, or offer to
let micLost = false;
A.Mic.onLost = () => { micLost = true; if (document.visibilityState === 'visible') toast('The microphone stopped.', { label: 'Start it again', fn: startMic }); };
async function startMic() {
  try { await A.Mic.start(); micLost = false; return true; }
  catch (e) { toast(location.protocol === 'file:' ? 'The microphone needs the app to be opened from its web address.' : 'Microphone access was blocked. Allow it in the browser’s site settings.'); return false; }
}
function micGate(slot, onReady) {
  if (A.Mic.running) { onReady(); return; }
  slot.innerHTML = '<button class="primary" style="min-height:52px">Start listening</button>';
  $('button', slot).onclick = async () => { if (await startMic()) { slot.innerHTML = ''; onReady(); } };
  try {
    navigator.permissions.query({ name: 'microphone' }).then(p => { if (p.state === 'granted' && !A.Mic.running) startMic().then(ok => { if (ok) { slot.innerHTML = ''; onReady(); } }); }).catch(() => {});
  } catch (e) {}
}
