/* Practice Room: The physical warm-up: two minutes of easy movement before the violin comes out. */
'use strict';
/* ================= warm-up ================= */
/* From the British Association for Performing Arts Medicine's warm-up for musicians ("Don't cramp your style"), leaning
   towards the hands. It's movement on purpose, with nothing held: they advise keeping stretches for after playing, when
   the muscles are warm. every: seconds for one go of the movement, which is also the pace of the figure. */
const WARM = [
  { id: 'shoulders', name: 'Shoulder rolls', every: 3, how: 'Lift your shoulders, roll them back, and let them drop. Change direction halfway.' },
  { id: 'neck', name: 'Head turns', every: 4, how: 'Look slowly over one shoulder, then the other. Only as far as is easy.' },
  { id: 'arms', name: 'Arm circles', every: 2.5, how: 'Swing one arm in a big, loose circle, then the other. Mind the violin.' },
  { id: 'bends', name: 'Wrist bends', every: 1.8, how: 'Arms hanging loose, palms facing in. Bend both hands in, then out.' },
  { id: 'circles', name: 'Wrist circles', every: 2, how: 'Elbows bent, arms relaxed. Circle both wrists, and change direction halfway.' },
  { id: 'forearms', name: 'Forearm turns', every: 2, how: 'Elbows bent at your sides. Turn your palms up, then down.' },
  { id: 'fists', name: 'Fists and fans', every: 2, how: 'Close a soft fist, then open your hand and spread the fingers wide.' },
  { id: 'taps', name: 'Fingertip taps', every: 4, how: 'Touch your thumb to each fingertip in turn, opening the hand wide in between.' }
];
// The figures were animated and rendered in Blender (see tools/figures): one file for each movement, holding all of its
// pictures. swing: there and back, so the pictures run forwards then backwards; loop: round and round; taps: four
// short swings, one for each finger. ph: where in the swing to begin.
const WARM_PICS = { shoulders: { n: 45, loop: 1, turn: 1 }, neck: { n: 31, ph: 0.25 }, arms: { n: 60, loop: 1, flip: 1 }, bends: { n: 21, ph: 0.25 }, circles: { n: 40, loop: 1, turn: 1 }, forearms: { n: 23 }, fists: { n: 21 }, taps: { n: 44, each: 11 } };
// which picture to show: t is how many goes of the movement have been done, half how many there are before the change
function warmPic(id, t, half) {
  const p = WARM_PICS[id], tri = u => { u -= Math.floor(u); return u < 0.5 ? 2 * u : 2 - 2 * u; };
  if (p.each) { const k = Math.floor((t - Math.floor(t)) * 4); return { i: k * p.each + Math.round(tri(t * 4) * (p.each - 1)), flip: false }; }
  if (!p.loop) return { i: Math.round(tri(t + (p.ph || 0)) * (p.n - 1)), flip: false };
  const over = t >= half, u = over && p.turn ? 2 * half - t : t;   // changing direction carries on from where it is
  return { i: Math.floor((u - Math.floor(u)) * p.n) % p.n, flip: !!(over && p.flip) };
}
const warmPacks = new Map();   // the pictures of this movement and the next, ready to draw
function warmPack(id) {
  if (!warmPacks.has(id)) warmPacks.set(id, (async () => {
    const r = await fetch('figures/' + id + '.bin'); if (!r.ok) throw new Error('figures ' + id);
    const b = await r.arrayBuffer(), d = new DataView(b), n = d.getUint32(0, true), out = []; let at = 4 + 4 * n;
    for (let i = 0; i < n; i++) { const len = d.getUint32(4 + 4 * i, true); out.push(createImageBitmap(new Blob([b.slice(at, at + len)], { type: 'image/webp' }))); at += len; }
    return Promise.all(out);
  })().catch(e => { warmPacks.delete(id); logEvent('fault', { where: 'figures ' + id, text: String(e && e.message).slice(0, 200) }); return null; }));
  return warmPacks.get(id);
}
function warmKeep(ids) { for (const [id, p] of [...warmPacks]) if (!ids.includes(id)) { warmPacks.delete(id); p.then(a => a && a.forEach(x => x.close())); } }
function mountWarm(el, st) {
  const d = state.day, W = d.warm = d.warm || { i: 0, t: 0 }, each = Math.max(5, st.min * 60 / WARM.length), still = matchMedia('(prefers-reduced-motion: reduce)');
  const chime = end => { if (A.getCtx().state === 'running') { const t = A.getCtx().currentTime + 0.03; A.playNote(81, t, 0.5, 'warm', 0.4); if (end) A.playNote(86, t + 0.22, 0.8, 'warm', 0.4); } };
  const go1 = (i, ring) => {   // on to another one, or past the last: warmed up, and on to the next section
    if (i >= WARM.length) { d.warm = null; chime(true); leaveStep(true); return; }
    W.i = Math.max(0, i); W.t = 0; if (ring) chime(); save(); draw(); announce(WARM[W.i].name + '. ' + WARM[W.i].how);
  };
  let pics = null, shown = '';
  const draw = () => {
    const x = WARM[W.i], nx = WARM[W.i + 1], after = state.steps[(d.idx + 1) % state.steps.length];
    el.innerHTML = `<div class="wu"><canvas class="wu-f" width="560" height="560" aria-hidden="true"></canvas>
      <div class="wu-x"><h2>${x.name}</h2><p>${x.how}</p><div class="wu-c"><b class="tm ok" id="wu-t"></b><span class="muted">Next: ${nx ? nx.name.toLowerCase() : after && after !== st ? esc(after.name.toLowerCase()) : 'finished'}</span></div>
        <div class="row"><button id="wu-b" ${W.i ? '' : 'disabled'}>Back</button><button id="wu-p"></button><button id="wu-s">Skip</button></div></div></div>
      <div class="wu-bar">${WARM.map((q, i) => `<button data-i="${i}" aria-label="${q.name}" ${i === W.i ? 'aria-current="true"' : ''}><i></i></button>`).join('')}</div>
      <p class="muted small wu-n">Easy and loose, nothing held or forced. Stop if anything hurts.</p>`;
    $('#wu-b', el).onclick = () => go1(W.i - 1); $('#wu-s', el).onclick = () => go1(W.i + 1);
    $('#wu-p', el).onclick = () => { if (d.running) pauseTimer(); else startTimer(); tickTop(); show(); };
    $$('.wu-bar button', el).forEach(b => b.onclick = () => go1(+b.dataset.i));
    pics = null; shown = ''; warmKeep([x.id, nx && nx.id]);
    warmPack(x.id).then(p => { if (WARM[W.i] === x && el.isConnected) { pics = p; show(); } if (nx) warmPack(nx.id); });
    show();
  };
  const show = () => {
    const x = WARM[W.i], left = Math.ceil(each - W.t), tv = $('#wu-t', el), pb = $('#wu-p', el), pt = d.running ? 'Pause' : 'Carry on'; if (!tv) return;
    if (tv.textContent !== String(left)) tv.textContent = left; if (pb.textContent !== pt) pb.textContent = pt;
    $$('.wu-bar i', el).forEach((b, i) => { b.style.width = (i < W.i ? 100 : i > W.i ? 0 : Math.min(100, W.t / each * 100)) + '%'; });
if (!pics) return;
    const half = Math.max(1, x.id === 'arms' ? Math.round(each / 2 / x.every) : each / 2 / x.every), g = warmPic(x.id, still.matches ? 0.3 : W.t / x.every, half), k = g.i + (g.flip ? 'f' : ''); if (k === shown) return;
    const cv = $('.wu-f', el), cx = cv.getContext('2d'); shown = cv.dataset.pic = k; cx.setTransform(g.flip ? -1 : 1, 0, 0, 1, g.flip ? cv.width : 0, 0); cx.clearRect(0, 0, cv.width, cv.height); cx.drawImage(pics[g.i], 0, 0, cv.width, cv.height);
  };
  let last = performance.now(), raf = 0;
  const loop = () => {
    const now = performance.now(), dt = Math.min(1, (now - last) / 1000); last = now; raf = requestAnimationFrame(loop);
    if (!d.running || !$('#sheet').hidden || !$('#menu').hidden) { show(); return; }
    W.t += dt; if (W.t >= each) go1(W.i + 1, true); else show();
  };
  cleanup.push(() => { cancelAnimationFrame(raf); warmKeep([]); }); draw(); loop();
}
