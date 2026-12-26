/* Practice Room: Fitting the practice screen to the page, so there's never anything to scroll. */
'use strict';
/* ================= fit =================
   The Music stand layout puts the step's main thing across the top (the sheet) and the tools under it. This decides how
   the height is shared, whichever way up the screen is:
   1. the music is broken into lines and sized to be as big as it can be while the tools keep their share;
   2. zooming in lets the music take height from the trace, down to a minimum; it never gets bigger than fits;
   3. if words and buttons alone are too tall (a phone on its side, a long list of notes), the sheet shrinks as a whole.
   Music is drawn by drawMusic from { abc, click }; other pictures (the bow shapes) just get the height that's left. */
const standOn = () => state.settings.look !== 'classic';
const fitting = () => standOn() && route === 'practice';
const TR_MIN = 126, TR_SHARE = 0.32, Z_AUTO = 1.55, Z_TOP = 2.4, Z_LOW = 0.5;   // trace: least height, usual share; music: sizes
let fitHold = false;   // while a screen is being put together: size it once, at the end
const zoomKey = () => innerWidth > innerHeight ? 'wide' : 'tall';
const zoomOf = () => (state.ui.zoom || {})[zoomKey()] || 1;
const ZOOMER = '<div class="zoomer" role="group" aria-label="Music size"><button class="icon ghost" data-zoom="-1" aria-label="Smaller music">−</button><button class="ghost" data-zoom="0" hidden>Fit</button><button class="icon ghost" data-zoom="1" aria-label="Bigger music">+</button></div>';

// where the bars of a tune end, and how much room each needs (in notes)
function barsOf(abc) {
  const k = abc.search(/^K:.*$/m), at = abc.indexOf('\n', k) + 1, head = abc.slice(0, at), body = abc.slice(at).replace(/\n/g, ' ').trimEnd();
  const ends = [], sizes = [], re = /:\||\|\]|\|\||\|:|\|/g; let m, from = 0;
  const size = s => { const t = s.replace(/"[^"]*"|![^!]*!|\[[A-Z]:[^\]]*\]/g, '').replace(/\[[^\]]+\]/g, 'A'); return (t.match(/[A-Ga-gz]/g) || []).length + 0.45 * (t.match(/[_^=]+/g) || []).length; };
  const clean = body.replace(/"[^"]*"/g, s => '"' + '_'.repeat(s.length - 2) + '"');   // a bar line can't hide in a word
  while ((m = re.exec(clean))) { const n = size(body.slice(from, m.index)); if (!n) continue; sizes.push(n); from = m.index + m[0].length; ends.push(from); }
  if (size(body.slice(from))) { sizes.push(size(body.slice(from))); ends.push(body.length); }
  return { head, body, ends, sizes };
}
// the ways of laying a tune out: 1 line, 2 lines, … each with the width it needs (in the music's own units)
function linesOf(B) {
  const n = B.sizes.length, out = [];
  for (let L = 1; L <= n; L++) {
    const per = Math.ceil(n / L); if (Math.ceil(n / per) !== L) continue;
    let most = 0; for (let i = 0; i < n; i += per) most = Math.max(most, B.sizes.slice(i, i + per).reduce((a, b) => a + b, 0) + 0.8 * Math.min(per, n - i));
    out.push({ L, per, need: 78 + most * 23, most });
  }
  return out;
}
const bestSize = (M, W, H) => M.ways.reduce((b, w) => { const z = Math.min(W / w.need, H / (w.L * M.lineH + 8)); return z > b.z + 0.001 ? { z, w } : b; }, { z: 0, w: M.ways[M.ways.length - 1] });
// draw at size z (or as near as it goes), on as few lines as that size allows
function renderMusic(box, M, W, H, z) {
  const w = M.ways.find(q => W / q.need >= z * 0.999) || bestSize(M, W, H).w, key = [w.per, Math.round(W), z.toFixed(3), Math.round(M.lineH)].join();
  if (M.key === key && box.querySelector('svg')) return;
  // anything written on the notes (colours after a run, signs) is carried over to the new drawing
  const was = $$('.abcjs-note', box), look = was.map(e => e.style.color), signs = $$('.sign-mark', box).map(t => [was.indexOf(t._n), t.textContent]).filter(x => x[0] >= 0);
  const B = M.bars; let abc = B.body;
  for (let i = Math.floor((B.ends.length - 1) / w.per) * w.per; i > 0; i -= w.per) { const e = B.ends[i - 1]; if (abc[e] === ' ') abc = abc.slice(0, e) + '\n' + abc.slice(e + 1); else abc = abc.slice(0, e) + '\n' + abc.slice(e); }
  const staff = Math.max(200, Math.min(W / z, 78 + w.most * 40) - 12);
  try {
    ABCJS.renderAbc(box, B.head + abc, { add_classes: true, staffwidth: staff, scale: 1, foregroundColor: 'currentColor', selectionColor: '#3d9df3', paddingtop: 2, paddingbottom: 2, paddingleft: 4, paddingright: 4, format: { stretchlast: 0.5 }, ...(M.click ? { clickListener: M.click } : {}) });
  } catch (e) { box.textContent = 'The score could not be drawn.'; return; }
  const svg = $('svg', box); if (!svg) return;
  const vw = parseFloat(svg.getAttribute('width')), vh = parseFloat(svg.getAttribute('height'));
  svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`); M.key = key; M.w = vw; M.h = vh; M.L = w.L; M.lineH = (vh - 8) / w.L;
  box.removeAttribute('style'); box.style.position = 'relative';   // the library leaves fixed sizes on the box
  const now = $$('.abcjs-note', box); if (now.length === look.length) { now.forEach((e, i) => { if (look[i]) e.style.color = look[i]; }); signs.forEach(([i, s]) => markSign(now[i], s)); }
  if (box._after) box._after();
}
const sizeMusic = (box, M, z) => { const svg = $('svg', box); if (!svg || !M.w) return; M.z = z; svg.style.cssText = `display:block;margin:0 auto;width:${(M.w * z).toFixed(1)}px;height:${(M.h * z).toFixed(1)}px`; };

// music for the practice screen: remembered with its box, and drawn when the screen is sized
function drawMusic(box, m) {
  box.classList.add('fm'); const bars = barsOf(m.abc);
  box._music = { ...m, bars, ways: linesOf(bars), lineH: 104 };
  if (!fitHold) fitScreen();
}

function fitScreen(redraw = true) {
  if (!fitting() || fitHold) return;
  const C = $('#content'), stage = $('.stage', C);
  if (!stage) { const k = C.firstElementChild; if (!k) return; k.style.zoom = ''; for (let f = 1; f > 0.45 && C.scrollHeight > C.clientHeight + 1; f -= 0.06) k.style.zoom = f; return; }
  const main = $('.maincol', stage), side = $('.side', stage), H = stage.clientHeight, kids = [...main.children];
  const beside = getComputedStyle(stage).flexDirection === 'row';
  const box = $('.fm', main), M = box && box._music, pic = $('.tone svg', main);
  let hard = 0, soft = 0;
  if (side) {
    side.classList.add('msr'); const ctl = $('.ctl', side); if (ctl) ctl.style.zoom = '';
    if (beside) { if (ctl && side.offsetHeight > H) ctl.style.zoom = Math.max(0.5, H / side.offsetHeight * 0.96); }
    else { hard = soft = side.offsetHeight; if ($('#p-trace', side)) soft = Math.max(hard, hard + TR_SHARE * H - TR_MIN); }
    side.classList.remove('msr');
  }
  const setF = f => kids.forEach(k => { k.style.zoom = f === 1 ? '' : f; });
  const tall = () => { main.classList.add('msr'); const h = main.getBoundingClientRect().height; main.classList.remove('msr'); return h; };
  // everything but the picture, at each size, until it fits; the best balance of readable words and readable music wins
  const hide = on => { if (M) { box.style.height = on ? '0px' : ''; box.style.overflow = on ? 'hidden' : ''; } if (pic) pic.style.display = on ? 'none' : ''; };
  hide(true); let best = null;
  // (standing advice goes first, before anything gets smaller)
  main.classList.remove('nohelp'); const sizes = [1]; if ($('.help', main)) sizes.push(1); for (let f = 0.94; f > 0.39; f -= 0.06) sizes.push(+f.toFixed(2));
  for (const [k, f] of sizes.entries()) {
    if (k === 1) main.classList.add('nohelp');
    setF(f); const other = tall(), room = (H - hard - other) / f, W = M ? box.clientWidth : 0;
    const s = room < 0 ? -1 : M ? Math.min(f, bestSize(M, W, room).z * f * 1.05) : pic ? Math.min(f, room / 130 * f) : f;
    if (!best || s > best.s + 0.02) best = { s, f, other, W, k };
    if (s >= f - 0.001) break;
  }
  setF(best.f); main.classList.toggle('nohelp', best.k > 0); hide(false); const f = best.f, roomHard = Math.max(20, (H - hard - best.other) / f), roomSoft = Math.max(20, (H - soft - best.other) / f);
  main.classList.toggle('scr', best.s < 0);   // last resort: more than can be read at any size
  if (pic) pic.style.maxHeight = Math.max(20, Math.max(roomSoft, Math.min(roomHard, 150)) - 12).toFixed(0) + 'px';
  if (M) {
    const W = best.W, still = !redraw || !!$('.running', main);
    if (still && M.w) sizeMusic(box, M, Math.min(W / M.w, roomHard / M.h, M.z || 1));
    else for (let k = 0; k < 3; k++) {   // the height of a line isn't known until it's drawn, so it may take a second go
      const top = Math.min(Z_TOP, bestSize(M, W, roomHard).z), auto = Math.min(Z_AUTO, top, Math.max(bestSize(M, W, roomSoft).z, Math.min(0.9, top))), z = clamp(auto * zoomOf(), Math.min(Z_LOW, top), top), lh = M.lineH;
      renderMusic(box, M, W, roomHard, z); if (!M.w) break;
      sizeMusic(box, M, Math.min(z, W / M.w, roomHard / M.h)); M.auto = auto; M.top = top;
      if (Math.abs(M.lineH / lh - 1) < 0.03) break;
    }
    showZoom(M);
  }
  shapeTrace();
}
// the trace's buttons go in two short columns when it's low
function shapeTrace() { const t = $('#content .side #p-trace'); if (t) t.classList.toggle('low', t.clientHeight < 232); }
function showZoom(M) {
  $$('[data-zoom]').forEach(b => { const v = +b.dataset.zoom; if (v === 0) b.hidden = zoomOf() === 1; else b.disabled = v > 0 ? M.z >= M.top * 0.985 : M.z <= Z_LOW * 1.02; });
}
function setZoom(k) {
  const box = $('.stage .fm'), M = box && box._music; if (!M || !M.auto || $('.running')) return;
  state.ui.zoom = { ...(state.ui.zoom || {}), [zoomKey()]: k === 1 ? 1 : clamp(k, Z_LOW, M.top) / M.auto }; save(); fitScreen();
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-zoom]'); if (!b) return; const v = +b.dataset.zoom, box = $('.stage .fm'); if (!box) return; if (v === 0) setZoom(1); else setZoom(box._music.z * (v > 0 ? 1.15 : 1 / 1.15)); });
// two fingers on the music
{
  let p = null; const gap = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  document.addEventListener('touchstart', e => { const box = e.touches.length === 2 && e.target.closest && e.target.closest('.stage .fm'); p = box && box._music && !$('.running') ? { box, d: gap(e), z: box._music.z, r: 1 } : null; }, { passive: true });
  document.addEventListener('touchmove', e => { if (!p || e.touches.length !== 2) return; e.preventDefault(); p.r = clamp(gap(e) / p.d, 0.4, 2.5); const svg = $('svg', p.box); if (svg) svg.style.transform = `scale(${clamp(p.r, Z_LOW / p.z, p.box._music.top / p.z).toFixed(3)})`; }, { passive: false });
  const end = () => { if (!p) return; const { box, z, r } = p; p = null; const svg = $('svg', box); if (svg) svg.style.transform = ''; if (Math.abs(r - 1) > 0.04) setZoom(z * r); };
  document.addEventListener('touchend', end); document.addEventListener('touchcancel', end);
}
// words that grow (a run's result, a set's tips) or a tool opening: shrink if they no longer fit, without redrawing music
let fitQ = 0;
const fitWatch = new ResizeObserver(() => { cancelAnimationFrame(fitQ); fitQ = requestAnimationFrame(() => {
  const stage = fitting() && $('#content .stage'); if (!stage) return;
  const main = $('.maincol', stage), side = $('.side', stage), low = side && getComputedStyle(stage).flexDirection !== 'row';
  main.classList.add('msr'); if (low) side.classList.add('msr'); const need = main.offsetHeight + (low ? side.offsetHeight : 0); main.classList.remove('msr'); if (low) side.classList.remove('msr');
  if (need > stage.clientHeight + 1) fitScreen(false); else shapeTrace();
}); });
function watchFit() { fitWatch.disconnect(); $$('#content .maincol > *, #content .ctl > *').forEach(x => fitWatch.observe(x)); }
let sizeQ = 0; addEventListener('resize', () => { cancelAnimationFrame(sizeQ); sizeQ = requestAnimationFrame(() => fitScreen()); });
// options open as a card over the page in this layout, with a clear layer behind it (its ::before): a tap there closes it
document.addEventListener('click', e => {
  const adv = fitting() && e.target.classList && e.target.classList.contains('adv') ? e.target : null; if (!adv) return;
  const r = adv.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;
  const b = $('.more', adv.closest('.panel')); if (b) b.click();
});
