/* Practice Room: Sight-reading: beaming and the panel. */
'use strict';
/* ================= sight-reading ================= */
// Beam quavers and shorter notes by the beat (pairs in 2/4, 3/4, 4/4; threes in 6/8 and 9/8; 3+2 in 5/8 and
// 2+2+3 in 7/8). In ABC, notes written without a space between them are beamed together, so this rewrites the
// spacing of each bar. Triplets count as two-thirds of their written length.
function beamAbc(abc) {
  const m = abc.match(/^M:(\d+)\/(\d+)/m), L = abc.match(/^L:1\/(\d+)/m);
  if (!m || !L) return abc;
  const num = +m[1], den = +m[2], u = +L[1] / den;   // units of L per beat of the time signature
  const full = num * u;
  const groups = den === 8 ? (num % 3 === 0 ? Array(num / 3).fill(3) : num === 5 ? [3, 2] : num === 7 ? [2, 2, 3] : Array(num).fill(1)) : Array(num).fill(1);
  const bounds = new Set([0]); groups.reduce((a, g) => { bounds.add(+(a + g * u).toFixed(6)); return a + g * u; }, 0);
  const durOf = d => { if (!d) return 1; const [a, b] = d.split('/'); const n = a === '' ? 1 : +a; return d.includes('/') ? n / (b === '' || b == null ? 2 : +b) : n; };
  const unitRe = /((?:![^!]*!|"[^"]*"|\.|\(\d(?::\d*){0,2}|\()*)(\[[^\]]+\]|[_=^]*[A-Ga-gz][,']*)(\d*(?:\/\d*)?)((?:-|\))*)/g;
  let first = true;
  return abc.split('\n').map(line => {
    if (/^[A-Za-z]:/.test(line) || line.startsWith('%')) return line;
    return line.split(/(\|\]|\|)/).map(seg => {
      if (seg === '|' || seg === '|]' || !seg.trim()) return seg;
      const units = []; let mm, tup = 0, fac = 1;
      unitRe.lastIndex = 0;
      while ((mm = unitRe.exec(seg))) {
        const t = mm[1].match(/\((\d)/);
        if (t) { const n = +t[1]; tup = n; fac = n === 3 ? 2 / 3 : n === 2 ? 3 / 2 : n === 4 ? 3 / 4 : n === 6 ? 2 / 3 : n === 5 || n === 7 ? (num % 3 === 0 && den === 8 ? 3 : 2) / n : 1; }
        let d = durOf(mm[3]);
        if (tup > 0) { d *= fac; tup--; }
        units.push({ text: mm[0], rest: /z/.test(mm[2]) && !mm[2].startsWith('['), d });
      }
      if (!units.length) return seg;
      const total = units.reduce((a, x) => a + x.d, 0);
      let pos = first && total < full - 1e-6 ? full - total : 0;   // a pick-up bar counts from the end
      first = false;
      let out = '';
      units.forEach((x, i) => {
        if (i > 0) {
          const onB = bounds.has(+(pos % full).toFixed(6)) || Math.abs(pos - full) < 1e-6;
          out += !onB && !units[i - 1].rest && !x.rest ? '' : ' ';
        }
        out += x.text; pos += x.d;
      });
      return ' ' + out + ' ';
    }).join('');
  }).join('\n');
}
function mountSight(el, st) {
  const sg = state.sight;
  let look = 0, lookT = 0, playing = false;
  const draw = () => {
    const g = sg.grade, list = window.SIGHT[g], i = clamp(sg.idx[g] || 0, 0, list.length - 1), ex = list[i];
    el.innerHTML = `<div class="row"><span class="muted small">Grade</span><div class="seg-ctl" id="sr-g">${Object.keys(window.SIGHT).map(Number).map(v => `<button data-v="${v}" ${sel(v === g)}>${v}</button>`).join('')}</div>
      <span class="muted small">Piece</span><div class="seg-ctl" id="sr-i">${list.map((x, j) => `<button data-v="${j}" ${sel(j === i)}>${j + 1}${sg.played[g + '-' + j] ? ' ✓' : ''}</button>`).join('')}</div><span class="grow"></span>${ZOOMER}
      <span class="muted small">${{ 'q.': '♩.', e: '♪' }[ex.tempo.beat] || '♩'} = ${ex.tempo.bpm}</span></div>
      <h2 style="margin:10px 0 0">${esc(ex.title)}</h2>
      <div class="score" id="sr-score"></div>
      <div class="row"><button id="sr-look">${look ? 'Look: ' + look + ' s' : 'Start 30 s look'}</button><button id="sr-hear" ${playing ? 'disabled' : ''}>${playing ? 'Playing…' : 'Hear it'}</button><span class="grow"></span>
      <button class="primary" id="sr-next">${i < list.length - 1 ? 'Next exercise ›' : 'Done ✓'}</button></div>
      <p class="muted small help" style="margin:6px 0 0">Use the 30 seconds to check the key, time signature and any shifts, try the hardest bar, then play it through without stopping. Listen afterwards, not before.</p>`;
    const box = $('#sr-score', el), abc = beamAbc(ex.abc), fit = fitting();
    if (fit) drawMusic(box, { abc });
    const w = box.clientWidth || 700;
    // (when the screen does the sizing, this one is only for "Hear it")
    const v = ABCJS.renderAbc(fit ? '*' : box, abc, { responsive: 'resize', staffwidth: Math.max(300, w - 30), scale: w > 800 ? 1.3 : 1.05, add_classes: true, foregroundColor: 'currentColor', wrap: { minSpacing: 1.6, maxSpacing: 2.8, preferredMeasuresPerLine: w > 900 ? 4 : 2 }, paddingtop: 6, paddingbottom: 6 })[0];
    $('#sr-g', el).onclick = e => { const b = e.target.closest('button'); if (!b) return; sg.grade = +b.dataset.v; save(); draw(); };
    $('#sr-i', el).onclick = e => { const b = e.target.closest('button'); if (!b) return; sg.idx[g] = +b.dataset.v; save(); draw(); };
    $('#sr-next', el).onclick = () => { sg.played[g + '-' + i] = true; logEvent('sight', { grade: g, piece: i }); if (i < list.length - 1) sg.idx[g] = i + 1; else toast('All five done at grade ' + g); save(); draw(); };
    $('#sr-look', el).onclick = () => {
      autoResume();
      clearInterval(lookT); look = 30; draw();
      lookT = setInterval(() => { look--; const b = $('#sr-look', el); if (look <= 0) { clearInterval(lookT); look = 0; toast('Time’s up: play it through'); if (b) b.textContent = 'Start 30 s look'; } else if (b) b.textContent = 'Look: ' + look + ' s'; }, 1000);
    };
    $('#sr-hear', el).onclick = () => {
      autoResume();
      if (playing) return;
      const tr = v.setUpAudio({}).tracks[0].filter(n => n.cmd === 'note');
      const whole = ({ 'q.': 8 / 3, e: 8 }[ex.tempo.beat] || 4) * 60 / ex.tempo.bpm;
      const t0 = A.getCtx().currentTime + 0.15;
      tr.forEach(n => A.playNote(n.pitch, t0 + n.start * whole, Math.max(0.12, n.duration * whole * 0.95), state.settings.timbre, 0.22));
      const end = tr.reduce((a, n) => Math.max(a, n.start + n.duration), 0) * whole;
      playing = true; draw();
      setTimeout(() => { playing = false; const b = $('#sr-hear', el); if (b) { b.textContent = 'Hear it'; b.disabled = false; } }, (end + 0.5) * 1000);
    };
  };
  draw();
  cleanup.push(() => clearInterval(lookT));
}
