/* Finger work: a four-drill rotation for left-hand articulation and détaché, alternating day by day with vibrato.
   Nothing is timed. You play a set for as long as you like and rest when you like; each rest (2 s of quiet) scores
   the set just played, and any suggestion (a tempo step, another string, the next rhythm) is offered then.
   Loaded before app.js: everything here that touches the app (state, live, $, ...) runs only when called. */
(function (root) {
  const OPEN = { G: 55, D: 62, A: 69, E: 76 };
  const STRINGS = ['G', 'D', 'A', 'E'];
  // semitones between fingers 1→2, 2→3, 3→4: which two fingers sit close together
  const PATS = { '23': [2, 1, 2], '12': [1, 2, 2], '34': [2, 2, 1] };
  const PAT_LABEL = { '23': '2–3 close', '12': '1–2 close', '34': '3–4 close' };
  const FIRST = { 1: 2, 3: 5 };          // finger 1 above the open string, by position
  const LETTERS = 'CDEFGAB', NAT = [0, 2, 4, 5, 7, 9, 11];

  const DRILLS = {
    1: { name: 'Finger drop', goal: 'Slurred. Crisp drops and clean lifts: the clarity comes from the left hand, not the bow.', metric: 'Settling: how quickly each new note is steady after you leave the last one.' },
    2: { name: 'Dotted rhythms', goal: 'Separate bows. The finger lands a fraction before the bow changes.', metric: 'Rhythm: long and short notes in proportion (3:1 or 1:3), short notes kept connected.' },
    3: { name: 'Détaché ladder', goal: 'Separate bows, even semiquavers, upper middle of the bow. Each clean set steps the tempo up.', metric: 'Connection: how much of each note sounds before the next (staccato shows as gaps).' },
    4: { name: 'String crossings', goal: 'Separate bows across two strings, crisp and unbroken, both strings equally present.', metric: 'Connection and evenness: no gaps, and each note within 3 dB of the bar around it.' }
  };
  const SCHRAD = [[1, 2, 3, 2], [1, 3, 2, 3], [1, 4, 3, 4], [1, 3, 2, 3]];
  const ALTC = [[1, 2, 1, 2], [2, 3, 2, 3], [3, 4, 3, 4], [4, 3, 2, 1]];
  const CROSS = [['u', 0], ['l', 1], ['u', 0], ['l', 2], ['u', 0], ['l', 3], ['u', 0], ['l', 2]];
  const PAIRS = { EA: ['E', 'A'], AD: ['A', 'D'], DG: ['D', 'G'] };
  const RHY = { ls: 'Long–short', sl: 'Short–long', even: 'Even' };
  const DEF = { str: 'A', pos: 1, pat: '23', slur: 4, rhy: 'ls', cell: 'alt', pair: 'EA' };
  const CAN = { str: STRINGS, pos: [1, 3], pat: ['23', '12', '34'], slur: [4, 8], rhy: ['ls', 'sl', 'even'], cell: ['alt', 'sch'], pair: ['EA', 'AD', 'DG'] };
  // saved choices, with anything that isn't one of its own choices put back to the usual
  const choices = o => { const r = {}; for (const k in DEF) r[k] = o && CAN[k].includes(o[k]) ? o[k] : DEF[k]; return r; };
  const TEMPO0 = { 1: 60, 2: 60, 3: 60, 4: 60 };

  // ---------- notes and notation
  function fingerMidi(str, pos, pat, f) { if (!f) return OPEN[str]; let m = OPEN[str] + FIRST[pos]; for (let i = 0; i < f - 1; i++) m += PATS[pat][i]; return m; }
  // spell a string's notes so the letters run in steps from the open string (A, B♭, C, D on the G string)
  function spell(str, pos, pat, f) {
    const m = fingerMidi(str, pos, pat, f);
    const li = (LETTERS.indexOf(str) + (f ? (pos === 1 ? f : f + 2) : 0)) % 7;
    let best = null;
    for (let oct = 2; oct <= 7; oct++) { const nat = 12 * (oct + 1) + NAT[li], acc = m - nat; if (Math.abs(acc) <= 1) best = { li, oct, acc }; }
    if (!best) { const pc = ((m % 12) + 12) % 12, k = NAT.indexOf(pc) >= 0 ? NAT.indexOf(pc) : NAT.indexOf(pc - 1); best = { li: k, oct: Math.floor(m / 12) - 1, acc: pc - NAT[k] }; }
    const L = LETTERS[best.li];
    const name = best.oct >= 5 ? L.toLowerCase() + "'".repeat(best.oct - 5) : L + ','.repeat(Math.max(0, 4 - best.oct));
    return { midi: m, abc: (best.acc > 0 ? '^' : best.acc < 0 ? '_' : '') + name, f };
  }
  // the drill's notes in order (one repeat of the pattern) and the distinct pitches it uses
  function notesOf(drill, o) {
    let seq;
    if (drill === 4) { const [u, l] = PAIRS[o.pair]; seq = CROSS.map(([w, f]) => spell(w === 'u' ? u : l, 1, o.pat, f)); seq = seq.concat(seq); }
    else { const cells = drill === 1 || (drill === 3 && o.cell === 'sch') ? SCHRAD : ALTC; seq = cells.flat().map(f => spell(o.str, o.pos, o.pat, f)); }
    const pitches = [...new Set(seq.map(n => n.midi))].sort((a, b) => a - b);
    return { seq, pitches };
  }
  function abcOf(drill, o) {
    const { seq } = notesOf(drill, o), seen = new Set();
    // finger numbers on a note's first appearance; an accidental only the first time in the bar (each letter has one
    // pitch throughout a drill)
    let barAcc = new Set();
    const nt = (n, len) => {
      const fing = seen.has(n.midi) ? '' : `!${n.f}!`; seen.add(n.midi);
      const acc = n.abc.match(/^[\^_=]*/)[0], bare = n.abc.slice(acc.length), shown = acc && !barAcc.has(bare) ? n.abc : bare;
      if (acc) barAcc.add(bare);
      return fing + shown + (len > 1 ? len : '');
    };
    let body = '';
    const where = drill === 4 ? `${PAIRS[o.pair][0]} and ${PAIRS[o.pair][1]} strings` : `${o.str} string, ${o.pos === 1 ? '1st' : '3rd'} position`;
    if (drill === 1) {
      for (let i = 0; i < 16; i += o.slur) { const g = seq.slice(i, i + o.slur); body += '(' + g.map((n, j) => nt(n, 1) + (j % 4 === 3 && j < g.length - 1 ? ' ' : '')).join('') + ') '; }
    } else if (drill === 2 && o.rhy !== 'even') {
      for (let i = 0; i < 16; i += 2) { const [a, b] = [seq[i], seq[i + 1]]; body += (o.rhy === 'ls' ? nt(a, 3) + nt(b, 1) : nt(a, 1) + nt(b, 3)) + ' '; if (i === 6) { body += '| '; barAcc = new Set(); } }
    } else {
      for (let i = 0; i < 16; i++) body += nt(seq[i], 1) + (i % 4 === 3 ? ' ' : '');
    }
    return `X:1\nL:1/16\nM:4/4\nK:C\n|:"^${where}"${body.trim()}:|\n`;
  }

  // ABC note → name for people (^c → C♯)
  const nameOf = abc => { const m = /^([\^_=]*)([A-Ga-g])/.exec(abc); return m ? m[2].toUpperCase() + (m[1] === '^' ? '♯' : m[1] === '_' ? '♭' : '') : abc; };
  // ---------- analysis (pure: frames are {t, midi, rms}, oldest first)
  const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
  // e = the length of one semiquaver at the tempo set (s)
  function segment(fr, P, e) {
    const lab = fr.map(d => { if (d.midi == null) return null; let bi = -1, bd = 0.6; P.forEach((p, i) => { const dd = Math.abs(d.midi - p); if (dd < bd) { bd = dd; bi = i; } }); return bi; });
    let notes = [], cur = null, gap = 0;
    const close = () => { if (cur) notes.push(cur); cur = null; };
    for (let i = 0; i < fr.length; i++) {
      const l = lab[i];
      if (l == null || l < 0) { if (cur && ++gap >= 3) close(); continue; }
      if (cur && l === cur.l) { cur.i1 = i; gap = 0; continue; }
      close(); cur = { l, i0: i, i1: i }; gap = 0;
    }
    close();
    // the same note twice with separate bows: split at a clear dip in level (a bow change) inside a too-long note
    const out = [];
    for (const n of notes) {
      let parts = [n];
      for (let pass = 0; pass < 3; pass++) {
        const next = [];
        for (const q of parts) {
          const dur = fr[q.i1].t - fr[q.i0].t;
          if (dur < 1.5 * e) { next.push(q); continue; }
          let mi = -1, mv = Infinity;
          for (let i = q.i0 + 1; i < q.i1; i++) { const t = fr[i].t; if (t - fr[q.i0].t < 0.3 * e || fr[q.i1].t - t < 0.3 * e) continue; if (fr[i].rms < mv) { mv = fr[i].rms; mi = i; } }
          if (mi < 0) { next.push(q); continue; }
          let a = 0, b = 0; for (let i = q.i0; i < mi; i++) a = Math.max(a, fr[i].rms); for (let i = mi + 1; i <= q.i1; i++) b = Math.max(b, fr[i].rms);
          if (mv < 0.65 * Math.min(a, b)) next.push({ l: q.l, i0: q.i0, i1: mi - 1 }, { l: q.l, i0: mi + 1, i1: q.i1 }); else next.push(q);
        }
        if (next.length === parts.length) break; parts = next;
      }
      out.push(...parts);
    }
    return out.filter(n => n.i1 - n.i0 >= 1 || fr[n.i1].t - fr[n.i0].t >= 0.25 * e).map(n => {
      const v = []; for (let i = n.i0; i <= n.i1; i++) if (fr[i].midi != null) v.push(fr[i].midi);
      let pk = 0; for (let i = n.i0; i <= n.i1; i++) if (!fr[i].hid) pk = Math.max(pk, fr[i].rms);
      if (!pk) for (let i = n.i0; i <= n.i1; i++) pk = Math.max(pk, fr[i].rms);
      return { ...n, on: fr[n.i0].t, end: fr[n.i1].t, midi: med(v), pitch: P[n.l], peak: pk };
    });
  }
  // from leaving one note (its last steady reading) to the first of three steady readings (±15¢) of the next
  function settling(fr, notes, fingerOf) {
    const out = [];
    for (let k = 1; k < notes.length; k++) {
      const a = notes[k - 1], b = notes[k];
      if (a.l === b.l || b.on - a.end > 0.15) continue;
      let j = a.i1; while (j > a.i0 && !(fr[j].midi != null && Math.abs(fr[j].midi - a.midi) < 0.4)) j--;
      const dep = fr[Math.min(j + 1, fr.length - 1)].t;
      let s = -1;
      for (let i = b.i0; i <= b.i1 - 2; i++) { let ok = true; for (let q = i; q < i + 3; q++) if (fr[q].midi == null || Math.abs(fr[q].midi - b.midi) > 0.15) { ok = false; break; } if (ok) { s = i; break; } }
      if (s < 0) continue;
      out.push({ pair: `${fingerOf(a.pitch)}→${fingerOf(b.pitch)}`, ms: Math.max(0, (fr[s].t - dep) * 1000) });
    }
    return out;
  }
  // per note: share of the time until the next note at which the sound is within 18 dB of that note's peak
  function duty(fr, notes, e, slots) {
    const out = [];
    for (let k = 0; k + 1 < notes.length; k++) {
      const a = notes[k], b = notes[k + 1], span = b.on - a.on;
      if (span > 2.5 * e * (slots ? Math.max(...slots) : 1) || span <= 0) continue;
      let pk = 0, n = 0, on = 0;
      for (let i = a.i0; i < b.i0; i++) if (!fr[i].hid) pk = Math.max(pk, fr[i].rms);
      for (let i = a.i0; i < b.i0; i++) { if (fr[i].hid) continue; n++; if (fr[i].rms >= pk * 0.126) on++; }
      if (n >= 2) out.push(on / n);
    }
    return out;
  }
  /* The rhythm of the Dotted rhythms drill, from the changes of pitch alone: the pattern says which note is which, so it
     doesn't matter where the metronome is, what tempo it's set to, or whether the bow changes can be heard. The same note
     twice (2 2, where one group of four meets the next) is heard as one, a whole beat long, so the pairs measured are the
     ones either side of it: in each group, the second note (off the beat) and the third (on it).
     Returns { target, tol, ratios, beat, lost }: ratios are on-the-beat over off-the-beat. */
  function rhythm(fr, seq, rhy) {
    const P = [...new Set(seq.map(n => n.midi))].sort((a, b) => a - b), out = { target: rhy === 'ls' ? 3 : rhy === 'sl' ? 1 / 3 : 1, tol: rhy === 'even' ? 0.2 : 0.25, ratios: [], beat: null, lost: true };
    // the pitches played, as runs; a blip shorter than 40 ms isn't a note (so no other cleaning up is needed)
    // (the first reading after a jump always arrives blank, except during a click, so a note is taken to start on it)
    let runs = [], cur = null, blank = null;
    for (const d of fr) {
      if (d.midi == null) { blank = d.hid ? null : d.t; continue; }
      const first = blank != null && !d.hid && d.t - blank < 0.05 ? blank : d.t; blank = null; let l = -1, bd = 0.6; P.forEach((p, i) => { const q = Math.abs(d.midi - p); if (q < bd) { bd = q; l = i; } }); if (l < 0) continue;
      if (cur && cur.l === l && d.t - cur.end < 0.25) { cur.end = d.t; cur.n++; } else runs.push(cur = { l, on: first, end: d.t, n: 1 });
    }
    runs = runs.filter(r => r.end - r.on >= 0.04 && r.n >= 3).reduce((a, r) => { const p = a[a.length - 1]; if (p && p.l === r.l && r.on - p.end < 0.25) p.end = r.end; else a.push({ ...r }); return a; }, []);
    // a change of note falls halfway between the last clear reading of one and the first of the next; how wide that gap
    // is says how well it's known. A quarter of a second of nothing is a stop
    const at = runs.map((r, k) => { const p = runs[k - 1]; return !p ? { t: r.on, w: 9 } : { t: (p.end + r.on) / 2, w: r.on - p.end }; });
    // the pattern the same way: its runs, with how many written notes each one is
    const n = seq.length; let from = 0; while (from < n && seq[from].midi === seq[(from + n - 1) % n].midi) from++;
    const pat = []; for (let q = 0; q < n; q++) { const i = (from + q) % n, x = pat[pat.length - 1], l = P.indexOf(seq[i].midi); if (x && x.l === l) x.idx.push(i); else pat.push({ l, idx: [i] }); }
    // where in the pattern each run is: the path with the fewest wrong notes and jumps
    const M = pat.length, K = runs.length; if (K < 8) return out;
    let sc = pat.map(x => (x.l === runs[0].l ? 0 : -2)); const back = [];
    for (let k = 1; k < K; k++) {
      let top = 0; for (let q = 1; q < M; q++) if (sc[q] > sc[top]) top = q;
      const jump = at[k].w > 0.25 ? 0.5 : 1.5, b = [], nx = pat.map((x, q) => { const p = (q + M - 1) % M, on = sc[p] >= sc[top] - jump; b.push(on ? p : top); return (on ? sc[p] : sc[top] - jump) + (x.l === runs[k].l ? 0 : -2); });
      back.push(b); sc = nx;
    }
    const pos = Array(K); pos[K - 1] = sc.indexOf(Math.max(...sc)); for (let k = K - 1; k > 0; k--) pos[k - 1] = back[k - 1][pos[k]];
    const good = k => k >= 0 && k < K && pat[pos[k]].l === runs[k].l, next = k => good(k) && good(k + 1) && pos[k + 1] === (pos[k] + 1) % M;
    let steps = 0; for (let k = 0; k + 1 < K; k++) if (next(k)) steps++;
    if (steps < 0.6 * (K - 1)) return out;
    out.lost = false;
    // a run's length, if it was all there: joined to the notes on both sides, with no stop
    const len = k => (k > 0 && k + 1 < K && next(k - 1) && next(k) && at[k].w <= 0.25 && at[k + 1].w <= 0.25 ? at[k + 1].t - at[k].t : null), count = k => pat[pos[k]].idx.length;
    const sure = (k, d) => at[k].w < 0.5 * d && at[k + 1].w < 0.5 * d;
    const beats = []; let seen = 0;
    for (let k = 1; k + 1 < K; k++) {
      const d = len(k); if (d == null) continue; if (count(k) === 2) beats.push(d);
      const d2 = len(k + 1); if (d2 == null) continue;
      if (rhy === 'even') { const a = d / count(k), b = d2 / count(k + 1); seen++; if (sure(k, a) && sure(k + 1, b)) out.ratios.push(a / b); continue; }
      if (count(k) !== 1 || count(k + 1) !== 1 || pat[pos[k]].idx[0] % 2 !== 1) continue;
      beats.push(d + d2); seen++; const s = Math.min(d, d2); if (sure(k, s) && sure(k + 1, s)) out.ratios.push(d2 / d);
    }
    if (beats.length >= 3) out.beat = med(beats) * (rhy === 'even' ? 2 : 1);
    // a pair with a hesitation in it isn't a reading of the rhythm
    if (out.beat) out.ratios = out.ratios.filter(x => x > 1 / 12 && x < 12);
    out.blurred = seen >= 3 && out.ratios.length < seen / 2;
    return out;
  }
  const within = (x, target, tol) => Math.abs(Math.log(x / target)) <= Math.log(1 + tol);

  // score one set
  function scoreSet(frames, drill, o, bpm) {
    const { pitches, seq: written } = notesOf(drill, o);
    // a reading taken during a click counts only if it's squarely one of the drill's notes
    const heard = frames.map(d => (d.hid && d.midi != null && !pitches.some(p => Math.abs(d.midi - p) < 0.35) ? { ...d, midi: null } : d));
    const fr = typeof despike === 'function' ? despike(heard) : heard;
    // the dotted rhythm finds the tempo played for itself
    const rh = drill === 2 ? rhythm(heard, written, o.rhy) : null, e = rh && rh.beat ? rh.beat / 4 : 60 / bpm / 4;
    const notes = segment(fr, pitches, e);
    if (notes.length < 8) return null;
    const fingerOf = p => { const { seq } = notesOf(drill, o); const n = seq.find(x => x.midi === p); return n ? n.f : '?'; };
    const R = { drill, bpm, n: notes.length, opts: { ...o } };
    R.inTune = Math.round(100 * notes.filter(n => Math.abs(n.midi - n.pitch) <= 0.2).length / notes.length);
    // each finger's lean (median of its notes, in cents)
    { const { seq } = notesOf(drill, o), by = {};
      notes.forEach(n => (by[n.pitch] = by[n.pitch] || []).push((n.midi - n.pitch) * 100));
      R.fingerDev = Object.entries(by).filter(([, v]) => v.length >= 3).map(([p, v]) => { const n = seq.find(x => x.midi === +p); return { f: n ? n.f : '?', name: n ? nameOf(n.abc) : '', c: Math.round(med(v)) }; }); }
    // even notes' spacing: two notes heard as one, or a pause, left out
    const ioi = []; for (let k = 0; k + 1 < notes.length; k++) { const d = notes[k + 1].on - notes[k].on; if (d > 0.6 * e && d < 1.5 * e) ioi.push(d); }
    const even = drill !== 2 || o.rhy === 'even';
    if (even && ioi.length >= 6) {
      const tr = ioi.slice().sort((a, b) => a - b).slice(Math.floor(ioi.length * 0.1), Math.ceil(ioi.length * 0.9));
      R.played = Math.round(60 / (4 * tr.reduce((a, b) => a + b, 0) / tr.length));   // a trimmed mean: readings come in frame-sized steps
      const m = ioi.reduce((a, b) => a + b, 0) / ioi.length, sd = Math.sqrt(ioi.reduce((a, b) => a + (b - m) ** 2, 0) / ioi.length);
      R.jitter = Math.round(100 * sd / m);
    }
    if (drill === 1) {
      const s = settling(fr, notes, fingerOf);
      if (s.length >= 4) {
        R.settle = Math.round(med(s.map(x => x.ms)));
        const by = {}; s.forEach(x => (by[x.pair] = by[x.pair] || []).push(x.ms));
        const pairs = Object.entries(by).filter(([, v]) => v.length >= 3).map(([p, v]) => ({ p, ms: Math.round(med(v)) })).sort((a, b) => b.ms - a.ms);
        if (pairs.length) R.slowest = pairs[0];
        R.pairs = pairs;
      }
    }
    if (drill >= 2) {
      const d = duty(fr, notes, e, drill === 2 && o.rhy !== 'even' ? [3] : null);
      if (d.length >= 4) R.duty = Math.round(100 * d.reduce((a, b) => a + b, 0) / d.length);
    }
    if (drill === 2) {
      const r = rh;
      if (r.ratios.length >= 3) { R.ratio = +med(r.ratios).toFixed(2); R.sync = Math.round(100 * r.ratios.filter(x => within(x, r.target, r.tol)).length / r.ratios.length); R.target = r.target; }
      else R.why = r.lost ? 'lost' : r.blurred ? 'click' : 'few';
      if (r.beat && o.rhy !== 'even') R.played = Math.round(60 / r.beat);
    }
    if (drill === 4) {
      const db = notes.map(n => 20 * Math.log10(n.peak + 1e-9)), ok = [], dev = [];
      for (let k = 4; k < db.length; k++) { const w = db.slice(Math.max(0, k - 16), k), avg = w.reduce((a, b) => a + b, 0) / w.length; dev.push(db[k] - avg); ok.push(Math.abs(db[k] - avg) <= 3); }
      if (ok.length >= 6) {
        R.even = Math.round(100 * ok.filter(Boolean).length / ok.length);
        const m = db.reduce((a, b) => a + b, 0) / db.length; R.spread = +Math.sqrt(db.reduce((a, b) => a + (b - m) ** 2, 0) / db.length).toFixed(1);
        // which string sits under the other
        const [u, l] = PAIRS[o.pair], up = notes.map((n, k) => ({ db: db[k], u: n.pitch === OPEN[u] })), mu = up.filter(x => x.u), ml = up.filter(x => !x.u);
        if (mu.length >= 3 && ml.length >= 3) { const a = mu.reduce((s, x) => s + x.db, 0) / mu.length, b = ml.reduce((s, x) => s + x.db, 0) / ml.length; R.weak = Math.abs(a - b) >= 2.5 ? { str: a < b ? u : l, db: +Math.abs(a - b).toFixed(1) } : null; }
      }
    }
    return R;
  }

  // ---------- settling, normalised by string
  // How long a clean change takes to read as steady depends on the note: the detector's own delay (~25 ms) plus a few
  // cycles of the new note for the string to speak, so the G string is naturally slower than the E. Until there are
  // a few of your own sets on a string (and position), that is the yardstick; after that, your usual on it.
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const settlePrior = pitches => Math.round(pitches.reduce((a, m) => a + 25 + 6000 / hz(m), 0) / pitches.length);
  const baseKey = o => o.str + o.pos;
  function settleBase(base, o, pitches) {
    const a = (base && base[baseKey(o)]) || [];
    if (a.length >= 3) { const s = a.slice().sort((x, y) => x - y); return { ms: s[s.length >> 1], own: true }; }
    return { ms: settlePrior(pitches), own: false };
  }

  // What the set says and what to try: every number that falls short comes with something concrete to do,
  // the most important first. Acts are one-tap changes (a tempo, a string, a rhythm), offered, never forced.
  function verdict(R, hist, o, base) {
    const out = { chips: [], tips: [], acts: [], focus: '' };
    const chip = (label, val, good, aim) => out.chips.push({ label, val, aim, cls: good == null ? '' : good ? 'ok' : 'warn' });
    const tip = (pri, head, how) => out.tips.push({ pri, head, how });
    const { pitches } = notesOf(R.drill, R.opts || o);
    const metroOff = R.metro === false;
    if (R.played) chip('Tempo', `${R.played} bpm`, metroOff || !R.bpm ? null : Math.abs(R.played - R.bpm) / R.bpm <= 0.06, metroOff ? null : `metronome ${R.bpm}`);
    // tuning, by finger: which way each one leans
    const tuneTip = pri => {
      const off = (R.fingerDev || []).filter(x => Math.abs(x.c) >= 12).sort((a, b) => Math.abs(b.c) - Math.abs(a.c)).slice(0, 2);
      if (!off.length) return;
      const say = off.map(x => `${x.f === 0 ? 'the open string' : 'finger ' + x.f} (${x.name}) is ${Math.abs(x.c)}¢ ${x.c > 0 ? 'sharp' : 'flat'}`).join(', and ');
      const fix = off.map(x => x.f === 0 ? 'check the open string against the tuner' : `${x.c > 0 ? 'place' : 'reach'} ${x.f} a fraction ${x.c > 0 ? (x.f === 1 ? 'nearer the scroll' : `closer to ${x.f - 1}`) : (x.f === 4 ? 'further up' : `closer to ${x.f + 1}`)}`).join('; ');
      tip(pri, `Tuning: ${say}.`, `${fix[0].toUpperCase() + fix.slice(1)}. Play that note slowly against the one before it until it rings, then put the pattern back together.`);
    };
    if (R.drill === 1) {
      const b = settleBase(base, R.opts || o, pitches);
      R.base = b.ms;
      if (R.settle != null) {
        const good = R.settle <= b.ms * (b.own ? 1.05 : 1.25);
        chip('Settling', `${R.settle} ms`, good, b.own ? `your usual here ${b.ms}` : `about ${b.ms} on this string`);
        if (!good) tip(2, `Changes are taking ${R.settle} ms to settle (${b.own ? 'your usual on this string is' : 'about right on this string is'} ${b.ms}).`, 'Take 8 off the metronome and make every change sudden: the finger drops like a hammer from a little height and lifts like a spring. Speed comes back once the changes are clean.');
      }
      chip('In tune', `${R.inTune}%`, R.inTune >= 90, 'aim 90%');
      tuneTip(R.inTune < 90 ? 1 : 5);
      if (R.slowest && R.settle != null && R.slowest.ms >= Math.max(R.settle * 1.3, R.settle + 15)) {
        const [a, c] = R.slowest.p.split('→').map(Number), drop = c > a;
        tip(3, `Slowest change: ${a}→${c} (${drop ? 'a drop' : 'a lift'}), ${R.slowest.ms} ms against ${R.settle} for the rest.`,
          drop ? `Play just ${a}–${c}–${a}–${c}, slurred and slow. Keep ${c} hovering close above its spot, then drop it from the base knuckle, quick and light; it needn't press harder to speak.`
               : `Play just ${a}–${c}–${a}–${c}, slurred and slow. Have ${c} already down before you lift, then flick ${a} up and away quickly, so ${c} sounds the instant ${a} leaves.`);
      }
    }
    if (R.drill === 2) {
      const tgt = R.target, ls = tgt > 1;
      if (R.sync != null) chip(tgt === 1 ? 'Even' : 'Rhythm', `${R.sync}%`, R.sync >= 80, `aim 80% of ${tgt === 1 ? 'notes' : 'pairs'}`);
      if (R.ratio != null && tgt !== 1) chip('Ratio', R.ratio >= 1 ? `${R.ratio.toFixed(1)} : 1` : `1 : ${(1 / R.ratio).toFixed(1)}`, within(R.ratio, tgt, 0.25), ls ? 'aim 3 : 1' : 'aim 1 : 3');
      if (R.duty != null) chip('Connected', `${R.duty}%`, R.duty >= 80, 'aim 80%');
      chip('In tune', `${R.inTune}%`, R.inTune >= 90, 'aim 90%');
      if (R.ratio != null && tgt !== 1 && (R.ratio - 1) * (tgt - 1) < 0) tip(1, `That came out ${ls ? 'short–long' : 'long–short'}.`, `The ${ls ? 'long' : 'short'} note goes on the click. Say “${ls ? 'one … a' : 'a-one …'}” as you play: ${ls ? 'land on the beat and hold, then the short note just before the next click' : 'the short note on the click, then hold the long one to the next'}.`);
      else if (R.ratio != null && tgt !== 1 && !within(R.ratio, tgt, 0.25)) {
        const soft = ls ? R.ratio < tgt : R.ratio > tgt;   // drifting towards even
        tip(1, soft ? `The rhythm is softening towards even (${R.ratio >= 1 ? R.ratio.toFixed(1) + ' : 1' : '1 : ' + (1 / R.ratio).toFixed(1)}).` : `The rhythm is over-dotted (${R.ratio >= 1 ? R.ratio.toFixed(1) + ' : 1' : '1 : ' + (1 / R.ratio).toFixed(1)}).`,
          soft ? `Count four semiquavers in each beat (“1-e-and-a”): the long note lasts through “1-e-and”, the short one is only “a”. ${ls ? 'Make the short note later, not the long note shorter.' : 'Make the short note quicker, right on the click.'}`
               : 'Give the short note a whole semiquaver: count “1-e-and-a” and let it have all of its “a”.');
      } else if (tgt === 1 && R.sync != null && R.sync < 80) tip(1, 'Semiquavers are uneven.', 'Turn the metronome’s subdivision on (in its ⋯ menu) so it clicks every semiquaver, and match each note to a click for a set.');
      if (R.duty != null && R.duty < 80) tip(2, `The short notes are clipped (${R.duty}% connected).`, 'Keep the bow moving right into the next note and change direction without stopping. The finger should be down before the bow changes, so the bow never waits.');
      tuneTip(R.inTune < 90 ? 3 : 5);
      if (R.why) tip(1, 'Couldn’t measure the rhythm in that one.', R.why === 'lost' ? 'It couldn’t follow the pattern: check that the string, position and fingers above match what you’re playing.' : R.why === 'click' ? 'The changes were too blurred to time. Try it a little slower, or with the metronome turned down.' : 'It needs the pattern about twice through without stopping.');
      const good = R.sync >= 80 && (R.duty == null || R.duty >= 80);
      const sameRhy = hist.filter(h => h.drill === 2 && h.opts.rhy === o.rhy && h.sync >= 80 && (h.duty == null || h.duty >= 80)).length + (good ? 1 : 0);
      if (sameRhy >= 2 && o.rhy !== 'even') out.acts.push({ label: o.rhy === 'ls' ? 'Try short–long' : 'Try even semiquavers', set: { rhy: o.rhy === 'ls' ? 'sl' : 'even' } });
    }
    if (R.drill === 3) {
      if (R.duty != null) chip('Connected', `${R.duty}%`, R.duty >= 85, 'aim 85%');
      chip('In tune', `${R.inTune}%`, R.inTune >= 90, 'aim 90%');
      if (R.jitter != null) chip('Steady', `±${R.jitter}%`, R.jitter <= 10, 'aim ±10%');
      if (R.duty != null && R.duty < 85) tip(1, `There are gaps between strokes (${R.duty}% connected).`, 'Use less bow, not less contact: keep the hair in the string, move from the forearm, and make each stroke run straight into the next with no stop at the change.');
      tuneTip(R.inTune < 90 ? 2 : 5);
      if (R.jitter != null && R.jitter > 10) tip(3, `Note lengths vary (±${R.jitter}%).`, 'The left hand and bow are drifting apart. Drop 4 bpm and put the finger down just before each bow change, so they move together.');
    }
    if (R.drill === 4) {
      if (R.duty != null) chip('Connected', `${R.duty}%`, R.duty >= 85, 'aim 85%');
      if (R.even != null) chip('Even', `${R.even}%`, R.even >= 80, 'aim 80%');
      chip('In tune', `${R.inTune}%`, R.inTune >= 90, 'aim 90%');
      if (R.duty != null && R.duty < 85) tip(1, `Gaps at the crossings (${R.duty}% connected).`, 'Keep the bow on the string and cross with the smallest possible arm movement, from the elbow, as close to the next string as you can while still sounding one string at a time.');
      if (R.weak) tip(2, `The ${R.weak.str} string sits ${R.weak.db} dB under the other.`, `Play the ${R.weak.str}-string notes on their own with the same weight as the other string, then add the crossing back, keeping that weight as you go over.`);
      else if (R.even != null && R.even < 80) tip(2, 'Note levels jump around.', 'Keep the bow speed and contact point the same on both strings; let the arm weight follow the bow across.');
      tuneTip(R.inTune < 90 ? 3 : 5);
    }
    if (!metroOff && R.played && R.bpm && Math.abs(R.played - R.bpm) / R.bpm > 0.06) {
      tip(R.drill === 3 ? 1.5 : 4, `You played at ${R.played}, with the metronome at ${R.bpm}.`, R.played < R.bpm ? 'If that’s where the drill sits comfortably, set the metronome there and build up from it.' : 'You’re ahead of the click: listen for it under the note.');
      out.acts.push({ label: `Set metronome to ${R.played}`, bpm: R.played });
    }
    out.tips.sort((a, b) => a.pri - b.pri); out.tips = out.tips.slice(0, 2);
    if (!out.tips.length) out.focus = R.drill === 3 ? '' : 'Clean set.';
    // moving on, when the set was clean (never required)
    if (!out.tips.length && R.drill !== 3) {
      const same = hist.filter(h => h.drill === R.drill && (R.drill === 4 ? h.opts.pair === o.pair : h.opts.str === o.str)).length + 1;
      if (same >= 2) out.acts.push(R.drill === 4 ? { label: `Try ${nextPair(o.pair).replace(/(.)(.)/, '$1–$2')}`, set: { pair: nextPair(o.pair) } } : { label: `Try the ${nextStr(o.str)} string`, set: { str: nextStr(o.str) } });
    }
    return out;
  }
  const nextStr = s => ({ A: 'D', D: 'E', E: 'G', G: 'A' })[s];
  const nextPair = p => ({ EA: 'AD', AD: 'DG', DG: 'EA' })[p];
  // the détaché ladder: +4 after a clean set, −4 if the strokes got short, otherwise hold
  function ladder(R, metroBpm) {
    const withMetro = !R.played || !metroBpm || Math.abs(R.played - metroBpm) / metroBpm <= 0.06;
    if (R.duty != null && R.duty < 75) return { d: -4, msg: 'Strokes are getting short: smaller stroke, keep the hair in the string.' };
    if (R.duty >= 85 && R.inTune >= 90 && (R.jitter == null || R.jitter <= 10) && withMetro) return { d: 4, clean: true, msg: 'Clean set.' };
    const why = !withMetro ? `you were at ${R.played}, not with the metronome` : R.inTune < 90 ? `in tune ${R.inTune}%` : R.jitter > 10 ? `unsteady (±${R.jitter}%)` : R.duty < 85 ? `connected ${R.duty}%` : 'not enough heard';
    return { d: 0, msg: `Holding the tempo: ${why}.` };
  }

  root.FW = { settleBase, settlePrior, baseKey, DRILLS, DEF, CAN, choices, TEMPO0, RHY, PAIRS, PAT_LABEL, STRINGS, notesOf, abcOf, segment, settling, duty, rhythm, scoreSet, verdict, ladder, fingerMidi, spell };
})(typeof window !== 'undefined' ? window : globalThis);
