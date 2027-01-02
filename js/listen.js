/* Practice Room: Intonation in pieces and études: how close held notes come to the nearest semitone, for the progress report. */
'use strict';
/* The app hasn't got the music, so it can't tell a wrong note from a right one: it only measures how far each held note
   is from the nearest semitone. Counted: single, clear notes held for a third of a second or more. Left out: open strings
   (and stopped notes at the same pitch), slides, double stops and anything else unclear, and all playing with the drone on.
   Only the sums are kept (never the sound), with the piece's name if it has one, so a change of piece has a date. */
const OPEN_MIDI = [55, 62, 69, 76];
function noteEar(done) {
  let n = null, odd = [];
  const end = () => {
    const q = n; n = null; if (!q || q.b - q.a < 0.33) return;
    const v = q.v.filter(d => d.t >= q.a + 0.08 && d.t <= q.b - 0.04).map(d => d.midi).sort((a, b) => a - b); if (v.length < 8) return;
    const med = v[v.length >> 1], wide = v[Math.floor(v.length * 0.9)] - v[Math.floor(v.length * 0.1)];
    if (wide > 0.7 || OPEN_MIDI.some(o => Math.abs(med - o) < 0.5)) return;
    done({ m: Math.round(med), dev: (med - Math.round(med)) * 100, len: q.b - q.a });
  };
  const put = d => { if (!n) n = { a: d.t, b: d.t, c: d.midi, v: [] }; n.v.push(d); n.b = d.t; n.c += (d.midi - n.c) * 0.12; };
  return {
    end: () => { end(); odd = []; },
    push(d) {
      if (n && d.t - n.b > 0.12) { end(); odd = []; }
      if (d.midi == null || d.clarity < 0.88) return;
      if (n && Math.abs(d.midi - n.c) > 0.6) {   // a stray reading or two isn't a new note; three together are
        odd.push(d); if (odd.length < 3) return;
        end(); const o = odd; odd = []; o.filter(x => Math.abs(x.midi - d.midi) < 0.6).forEach(put); return;
      }
      odd = []; put(d);
    }
  };
}
const LISTEN = ['pieces', 'study'];
let listenFlush = null;
function listenIn(st) {
  const zero = () => ({ n: 0, miss: 0, lean: 0, h: Array(10).fill(0) }); let s = zero(), since = Date.now();
  const flush = () => {
    if (s.n >= 5) logEvent('heard', { step: st.name, of: st.kind, piece: (state.pieceNames || {})[st.id] || null, n: s.n, miss: r1(s.miss / s.n), lean: r1(s.lean / s.n), h: s.h });
    if (s.n >= 5) s = zero(); since = Date.now();
  };
  const ear = noteEar(x => { const a = Math.abs(x.dev); s.n++; s.miss += a; s.lean += x.dev; s.h[Math.min(9, Math.floor(a / 5))]++; });
  const off = A.Mic.on(ev => {
    if (ev.gated) return; if (!state.day || !state.day.running || A.Drone.playing) { ear.end(); return; }
    ear.push(ev); if (Date.now() - since > 180e3) flush();
  });
  const hide = () => { if (document.hidden) { ear.end(); flush(); } }; document.addEventListener('visibilitychange', hide);
  listenFlush = () => { ear.end(); flush(); s = zero(); };
  cleanup.push(() => { off(); document.removeEventListener('visibilitychange', hide); listenFlush(); listenFlush = null; });
}
// what's being played, so that each piece is only ever compared with itself
function mountPieceName(el, st) {
  const names = state.pieceNames = state.pieceNames || {};
  el.innerHTML = `<label><span class="muted">Playing</span><input id="pn-in" maxlength="80" autocomplete="off" placeholder="${st.kind === 'study' ? 'Which étude?' : 'Which piece?'}" value="${esc(names[st.id] || '')}"></label><span id="pn-mic"></span>`;
  const i = $('#pn-in', el);
  i.onchange = () => { const v = i.value.trim(); if (v === (names[st.id] || '')) return; if (listenFlush) listenFlush(); names[st.id] = v; save(); };   // (what was heard so far belongs to the old name)
  i.onkeydown = e => { if (e.key === 'Enter') i.blur(); };
  if (!toolOn(st, 'trace')) micGate($('#pn-mic', el), () => {});   // (the trace has its own button)
}
