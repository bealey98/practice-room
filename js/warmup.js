/* Practice Room: The physical warm-up: two minutes of easy movement before the violin comes out. */
'use strict';
/* ================= warm-up ================= */
/* From the British Association for Performing Arts Medicine's warm-up for musicians ("Don't cramp your style"), leaning
   towards the hands. It's movement on purpose, with nothing held: they advise keeping stretches for after playing, when
   the muscles are warm. every: seconds for one go of the movement, which is also the pace of the figure. */
const WARM = [
  { id: 'shoulders', name: 'Shoulder rolls', every: 3, how: 'Lift your shoulders, roll them back, and let them drop. Change direction halfway.' },
  { id: 'neck', name: 'Head turns', every: 4, how: 'Look slowly over one shoulder, then the other. Only as far as is easy.' },
  { id: 'arms', name: 'Arm circles', every: 3, how: 'Swing one arm in a big, loose circle, then the other. Mind the violin.' },
  { id: 'bends', name: 'Wrist bends', every: 1.8, how: 'Arms hanging loose, palms facing in. Bend both hands in, then out.' },
  { id: 'circles', name: 'Wrist circles', every: 2, how: 'Elbows bent, arms relaxed. Circle both wrists, and change direction halfway.' },
  { id: 'forearms', name: 'Forearm turns', every: 2, how: 'Elbows bent at your sides. Turn your palms up, then down.' },
  { id: 'fists', name: 'Fists and fans', every: 2, how: 'Close a soft fist, then open your hand and spread the fingers wide.' },
  { id: 'taps', name: 'Fingertip taps', every: 4, how: 'Touch your thumb to each fingertip in turn, opening the hand wide in between.' }
];
// the figure at a moment: t is how many goes of the movement have been done. Lines and circles in a 200 by 200 box
function warmFigure(id, t, back) {
  const P = 2 * Math.PI, ph = (back ? -1 : 1) * t * P, wave = 0.5 - 0.5 * Math.cos(t * P), out = [], r = Math.round;
  const line = (x1, y1, x2, y2, w = 9) => out.push(`<path d="M${r(x1 * 10) / 10} ${r(y1 * 10) / 10}L${r(x2 * 10) / 10} ${r(y2 * 10) / 10}" stroke-width="${w}"/>`), ring = (x, y, q, w = 8) => out.push(`<circle cx="${r(x * 10) / 10}" cy="${r(y * 10) / 10}" r="${q}" stroke-width="${w}"/>`);
  const body = ({ dx = 0, dy = 0, turn = 0, arm = [null, null] }) => {
    ring(100, 44, 21); if (turn != null && id === 'neck') { line(100 + turn * 21, 44, 100 + turn * 31, 46, 7); out.push(`<circle class="dot" cx="${r(100 + turn * 12)}" cy="39" r="3"/>`); }
    line(100, 68, 100, 158); line(70 + dx, 88 + dy, 130 - dx, 88 + dy);
    [-1, 1].forEach((s, i) => { const x = 100 + s * (30 - dx), y = 88 + dy, a = arm[i]; if (a == null) line(x, y, x + s * 8, y + 58); else line(x, y, x + Math.sin(a) * 62, y + Math.cos(a) * 62); });
    line(100, 158, 84, 196); line(100, 158, 116, 196);
  };
  // a hand: the palm, and fingers fanned by `open` (0 a fist, 1 spread wide)
  const hand = (cx, cy, open, k = 1) => { ring(cx, cy, 25 * k); for (let f = 0; f < 5; f++) { const thumb = f === 0, a = (thumb ? -48 - 22 * open : (f - 2.5) * (9 + 11 * open)) * Math.PI / 180, l0 = 28 * k, l1 = (30 + (thumb ? 24 : 46 - Math.abs(f - 2.4) * 5) * open + 6) * k; line(cx + Math.sin(a) * l0, cy - Math.cos(a) * l0, cx + Math.sin(a) * l1, cy - Math.cos(a) * l1, 9 * k); } };
  if (id === 'shoulders') body({ dx: 5 * Math.sin(ph), dy: -13 * wave });
  if (id === 'neck') body({ turn: Math.sin(t * P) });
  if (id === 'arms') body({ arm: back ? [null, Math.PI + ph] : [Math.PI + ph, null] });
  if (id === 'bends') { const a = Math.sin(t * P) * 0.9; [[46, 1], [154, -1]].forEach(([x, s]) => { line(x, 14, x, 104, 12); line(x, 104, x + Math.sin(a * s) * 34, 104 + Math.cos(a * s) * 34, 16); [-0.22, 0, 0.22].forEach(q => line(x + Math.sin(a * s) * 34, 104 + Math.cos(a * s) * 34, x + Math.sin((a * 1.15) * s + q) * 56, 104 + Math.cos((a * 1.15) * s + q) * 56, 6)); }); }
  if (id === 'circles') [[52, 1], [148, -1]].forEach(([x, s]) => { const hx = x + Math.cos(ph) * 24 * s, hy = 58 + Math.sin(ph) * 13; out.push(`<ellipse class="path" cx="${x}" cy="58" rx="24" ry="13"/>`); line(x, 190, x, 112, 12); line(x, 112, hx, hy, 15); ring(hx, hy, 9, 9); });
  if (id === 'forearms') [[52, 1], [148, -1]].forEach(([x, s]) => { const c = Math.cos(t * P), w = 6 + 20 * Math.abs(c); line(x, 192, x, 128, 13); out.push(`<ellipse cx="${x}" cy="96" rx="${r(w * 10) / 10}" ry="27" stroke-width="8"${c < 0 ? ' class="palm"' : ''}/>`); [-0.6, -0.2, 0.2, 0.6].forEach(q => line(x + q * w, 70, x + q * w * 1.1, 36, 7)); line(x + c * s * w, 100, x + c * s * (w + 17), 82, 8); });
  if (id === 'fists') hand(100, 132, wave, 1.15);
  if (id === 'taps') {   // four fingers in turn, a quarter of the movement each
    const k = Math.floor((t % 1) * 4), z = 0.5 - 0.5 * Math.cos(((t * 4) % 1) * P), cx = 104, cy = 136; ring(cx, cy, 28);
    const tip = f => { const a = (f - 1.35) * 17 * Math.PI / 180, l = 88 - Math.abs(f - 1.2) * 6; return [cx + Math.sin(a) * l, cy - Math.cos(a) * l, a]; }, T0 = [cx - 72, cy - 34], M = [cx - 34 + k * 11, cy - 52 + k * 3];
    for (let f = 0; f < 4; f++) { const [x, y, a] = tip(f), q = f === k ? z : 0, x0 = cx + Math.sin(a) * 31, y0 = cy - Math.cos(a) * 31, ex = x + (M[0] - x) * q, ey = y + (M[1] - y) * q; out.push(`<path d="M${r(x0)} ${r(y0)}Q${r((x0 + ex) / 2 + 16 * q)} ${r((y0 + ey) / 2 - 22 * q)} ${r(ex)} ${r(ey)}" stroke-width="10"/>`); }
    line(cx - 28, cy - 8, T0[0] + (M[0] - T0[0]) * z, T0[1] + (M[1] + 6 - T0[1]) * z, 10);
  }
  return out.join('');
}
function mountWarm(el, st) {
  const d = state.day, W = d.warm = d.warm || { i: 0, t: 0 }, each = Math.max(5, st.min * 60 / WARM.length), still = matchMedia('(prefers-reduced-motion: reduce)');
  const chime = end => { if (A.getCtx().state === 'running') { const t = A.getCtx().currentTime + 0.03; A.playNote(81, t, 0.5, 'warm', 0.4); if (end) A.playNote(86, t + 0.22, 0.8, 'warm', 0.4); } };
  const go1 = (i, ring) => {   // on to another one, or past the last: warmed up, and on to the next section
    if (i >= WARM.length) { d.warm = null; chime(true); leaveStep(true); return; }
    W.i = Math.max(0, i); W.t = 0; if (ring) chime(); save(); draw(); announce(WARM[W.i].name + '. ' + WARM[W.i].how);
  };
  const draw = () => {
    const x = WARM[W.i], nx = WARM[W.i + 1], after = state.steps[(d.idx + 1) % state.steps.length];
    el.innerHTML = `<div class="wu"><svg class="wu-f" viewBox="0 0 200 200" aria-hidden="true"></svg>
      <div class="wu-x"><h2>${x.name}</h2><p>${x.how}</p><div class="wu-c"><b class="tm ok" id="wu-t"></b><span class="muted">Next: ${nx ? nx.name.toLowerCase() : after && after !== st ? esc(after.name.toLowerCase()) : 'finished'}</span></div>
        <div class="row"><button id="wu-b" ${W.i ? '' : 'disabled'}>Back</button><button id="wu-p"></button><button id="wu-s">Skip</button></div></div></div>
      <div class="wu-bar">${WARM.map((q, i) => `<button data-i="${i}" aria-label="${q.name}" ${i === W.i ? 'aria-current="true"' : ''}><i></i></button>`).join('')}</div>
      <p class="muted small wu-n">Easy and loose, nothing held or forced. Stop if anything hurts.</p>`;
    $('#wu-b', el).onclick = () => go1(W.i - 1); $('#wu-s', el).onclick = () => go1(W.i + 1);
    $('#wu-p', el).onclick = () => { if (d.running) pauseTimer(); else startTimer(); tickTop(); show(); };
    $$('.wu-bar button', el).forEach(b => b.onclick = () => go1(+b.dataset.i));
    show(true);
  };
  const show = first => {
    const x = WARM[W.i], left = Math.ceil(each - W.t), tv = $('#wu-t', el), pb = $('#wu-p', el), pt = d.running ? 'Pause' : 'Carry on'; if (!tv) return;
    if (tv.textContent !== String(left)) tv.textContent = left; if (pb.textContent !== pt) pb.textContent = pt;
    $$('.wu-bar i', el).forEach((b, i) => { b.style.width = (i < W.i ? 100 : i > W.i ? 0 : Math.min(100, W.t / each * 100)) + '%'; });
    if (first || !still.matches) $('.wu-f', el).innerHTML = warmFigure(x.id, still.matches ? 0.3 : W.t / x.every, W.t > each / 2);
  };
  let last = performance.now(), raf = 0;
  const loop = () => {
    const now = performance.now(), dt = Math.min(1, (now - last) / 1000); last = now; raf = requestAnimationFrame(loop);
    if (!d.running || !$('#sheet').hidden || !$('#menu').hidden) { show(); return; }
    W.t += dt; if (W.t >= each) go1(W.i + 1, true); else show();
  };
  cleanup.push(() => cancelAnimationFrame(raf)); draw(); loop();
}
