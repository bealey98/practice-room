/* Scale generation, spelling and violin fingering (dynamic programming). No DOM. */
(function (root) {
  'use strict';
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
  const OPEN = [55, 62, 69, 76];            // G3 D4 A4 E5
  const STRINGS = ['G', 'D', 'A', 'E'];
  const LOWEST = 55, HIGHEST = 100;         // G3 .. E7

  const TYPES = {
    major:      { label: 'Major',            asc: [0, 2, 4, 5, 7, 9, 11],  desc: null, minor: false },
    harmonic:   { label: 'Harmonic minor',   asc: [0, 2, 3, 5, 7, 8, 11],  desc: null, minor: true },
    melodic:    { label: 'Melodic minor',    asc: [0, 2, 3, 5, 7, 9, 11],  desc: [0, 2, 3, 5, 7, 8, 10], minor: true },
    natural:    { label: 'Natural minor',    asc: [0, 2, 3, 5, 7, 8, 10],  desc: null, minor: true },
    chromatic:  { label: 'Chromatic',        chromatic: true, minor: false },
    arpMajor:   { label: 'Major arpeggio',   chord: [[0, 0], [2, 4], [4, 7]], minor: false },
    arpMinor:   { label: 'Minor arpeggio',   chord: [[0, 0], [2, 3], [4, 7]], minor: true },
    arpMaj7:    { label: 'Major 7th arpeggio', chord: [[0, 0], [2, 4], [4, 7], [6, 11]], minor: false },
    arpMin7:    { label: 'Minor 7th arpeggio', chord: [[0, 0], [2, 3], [4, 7], [6, 10]], minor: true },
    arpDom7:    { label: 'Dominant 7th arpeggio', chord: [[0, 0], [2, 4], [4, 7], [6, 10]], minor: false },
    arpDim7:    { label: 'Diminished 7th arpeggio', chord: [[0, 0], [2, 3], [4, 6], [6, 9]], minor: true }
  };

  const TONICS = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B', 'D#', 'G#', 'A#'];

  function parseName(n) {               // 'F#' -> {li, acc}
    const li = LETTERS.indexOf(n[0]);
    let acc = 0;
    for (const c of n.slice(1)) acc += c === '#' ? 1 : c === 'b' ? -1 : 0;
    return { li, acc };
  }
  function pcOf(li, acc) { return ((LETTER_PC[li] + acc) % 12 + 12) % 12; }
  function pretty(li, acc) {
    return LETTERS[li] + (acc === 1 ? '♯' : acc === -1 ? '♭' : acc === 2 ? '𝄪' : acc === -2 ? '𝄫' : '');
  }
  function prettyName(n) { const p = parseName(n); return pretty(p.li, p.acc); }

  // Spell a 7-note scale given tonic name and semitone degrees -> [{li, acc}] for the degrees
  function spellDegrees(tonic, degs) {
    const t = parseName(tonic), tpc = pcOf(t.li, t.acc);
    return degs.map((d, k) => {
      const li = (t.li + k) % 7;
      let acc = ((tpc + d - LETTER_PC[li]) % 12 + 12) % 12;
      if (acc > 6) acc -= 12;
      return { li, acc };
    });
  }

  // Key signature: accidentals of the natural scale (major, or natural minor)
  function keySignature(tonic, minor) {
    const sp = spellDegrees(tonic, minor ? TYPES.natural.asc : TYPES.major.asc);
    const sig = {};
    for (const s of sp) sig[s.li] = s.acc;
    const count = sp.reduce((a, s) => a + s.acc, 0);
    return { sig, count };
  }
  // Prefer the enharmonic spelling with the smaller key signature
  function isReasonableKey(tonic, minor) { return Math.abs(keySignature(tonic, minor).count) <= 7; }

  function midiOf(li, acc, oct) { return 12 * (oct + 1) + LETTER_PC[li] + acc; }

  // Build ascending spelled notes from a start note following degree pattern, `octaves` octaves
  function buildRun(tonic, degs, startOct, octaves) {
    const sp = spellDegrees(tonic, degs);
    const t = parseName(tonic);
    const out = [];
    for (let o = 0; o < octaves; o++) {
      sp.forEach((s, k) => {
        const oct = startOct + o + (t.li + k >= 7 ? 1 : 0) + (s.li === 0 && s.acc < 0 && LETTER_PC[0] + s.acc < 0 ? 0 : 0);
        out.push({ li: s.li, acc: s.acc, oct, midi: midiOf(s.li, s.acc, oct) });
      });
    }
    const top = { li: t.li, acc: t.acc, oct: startOct + octaves, midi: midiOf(t.li, t.acc, startOct + octaves) };
    out.push(top);
    return out;
  }

  function lowestStartOct(tonic) {
    const t = parseName(tonic);
    for (let oct = 2; oct < 7; oct++) if (midiOf(t.li, t.acc, oct) >= LOWEST) return oct;
    return 3;
  }

  // Returns the spelled notes (ascending then descending) for a scale request
  function scaleNotes(tonic, type, octaves, startOct) {
    const T = TYPES[type];
    if (startOct == null) startOct = lowestStartOct(tonic);
    if (T.chromatic) return chromaticNotes(tonic, octaves, startOct);
    if (T.chord) {
      const t = parseName(tonic), tpc = pcOf(t.li, t.acc);
      const up = [];
      for (let o = 0; o < octaves; o++) {
        for (const [ls, semi] of T.chord) {
          const li = (t.li + ls) % 7;
          let acc = ((tpc + semi - LETTER_PC[li]) % 12 + 12) % 12; if (acc > 6) acc -= 12;
          const oct = startOct + o + (t.li + ls >= 7 ? 1 : 0);
          up.push({ li, acc, oct, midi: midiOf(li, acc, oct) });
        }
      }
      up.push({ li: t.li, acc: t.acc, oct: startOct + octaves, midi: midiOf(t.li, t.acc, startOct + octaves) });
      // diminished 7ths: spell the way exam books do, avoiding F♭, C♭, E♯, B♯ and double accidentals (D F A♭ B, not D F A♭ C♭)
      const run = type === 'arpDim7' ? up.map(plainSpelling) : up;
      return run.concat(run.slice(0, -1).reverse());
    }
    const up = buildRun(tonic, T.asc, startOct, octaves);
    const downSrc = T.desc ? buildRun(tonic, T.desc, startOct, octaves) : up;
    const down = downSrc.slice(0, -1).reverse();
    return up.concat(down);
  }

  // Scale variations, built from a scale's own notes (so the descending form of a melodic minor is kept):
  // S = the ascending scale, D = the descending form, both indexed from the bottom (S[0] tonic … S[n] top).
  // Broken intervals go up in pairs (S[i], S[i+k]) and resolve on the top note; then down in pairs from the top
  // (D[i], D[i−k]), resolving on the tonic, so the way down mirrors the way up (…A C♯ | B D | D | D B | C♯ A…).
  // The resolving note is held (len, in quavers) long enough for what follows to start on a strong beat.
  // 3-note groups go up and down the same way and already end on the top note and the tonic, so nothing is added.
  // half is where the way down starts.
  const VARIATIONS = {
    '3rds': { label: 'Broken thirds', step: 2 },
    '4ths': { label: 'Broken fourths', step: 3 },
    '3note': { label: '3-note groups', step: 1, group: 3 },
    '6ths': { label: 'Broken sixths', step: 5 }
  };
  function variation(notes, pat) {
    const V = VARIATIONS[pat], n = (notes.length - 1) / 2;
    if (!V || n !== Math.floor(n)) return { notes, groups: null, half: null };
    const Sx = notes.slice(0, n + 1), Dx = i => notes[2 * n - i], span = V.group ? 2 : V.step;
    const out = [], groups = [];
    const put = g => { groups.push([out.length, out.length + g.length - 1]); out.push(...g); };
    const resolve = (x, count) => { if (!V.group) out.push({ ...x, len: count % 2 ? 2 : 4 }); };   // count: pairs just played
    let c = 0;
    for (let i = 0; i + span <= n; i++, c++) put(V.group ? [Sx[i], Sx[i + 1], Sx[i + 2]] : [Sx[i], Sx[i + span]]);
    resolve(Sx[n], c);
    const half = out.length;
    for (let i = n; i - span >= 0; i--) put(V.group ? [Dx(i), Dx(i - 1), Dx(i - 2)] : [Dx(i), Dx(i - span)]);
    resolve(Dx(0), c);
    return { notes: out, groups, half };
  }

  function plainSpelling(n) {
    const name = LETTERS[n.li] + n.acc;
    if (Math.abs(n.acc) <= 1 && !['F-1', 'C-1', 'E1', 'B1'].includes(name)) return n;
    const pc = ((n.midi % 12) + 12) % 12, nat = LETTER_PC.indexOf(pc);
    if (nat >= 0) return { li: nat, acc: 0, oct: Math.floor(n.midi / 12) - 1, midi: n.midi };
    const acc = n.acc > 0 ? 1 : -1, li = LETTER_PC.indexOf(((pc - acc) % 12 + 12) % 12);
    return { li, acc, oct: Math.floor((n.midi - acc) / 12) - 1, midi: n.midi };
  }

  function chromaticNotes(tonic, octaves, startOct) {
    const t = parseName(tonic);
    const base = buildRun(tonic, TYPES.major.asc, startOct, octaves);   // spelled anchors
    const tm = midiOf(t.li, t.acc, startOct);
    const span = 12 * octaves;
    const spell = (m, up) => {
      const hit = base.find(n => n.midi === m);
      if (hit) return hit;
      const pc = ((m % 12) + 12) % 12, oct = Math.floor(m / 12) - 1;
      const nat = LETTER_PC.indexOf(pc);
      if (nat >= 0) return { li: nat, acc: 0, oct, midi: m };
      const acc = up ? 1 : -1;
      const li = LETTER_PC.indexOf(((pc - acc) % 12 + 12) % 12);
      const o = Math.floor((m - acc) / 12) - 1;
      return { li, acc, oct: o, midi: m };
    };
    const up = [], down = [];
    for (let i = 0; i <= span; i++) up.push(spell(tm + i, true));
    for (let i = span - 1; i >= 0; i--) down.push(spell(tm + i, false));
    return up.concat(down);
  }

  // Which start octaves are playable for this scale on the violin
  function startOctaves(tonic, type, octaves) {
    const out = [];
    const t = parseName(tonic);
    for (let oct = 2; oct <= 6; oct++) {
      const lo = midiOf(t.li, t.acc, oct), hi = lo + 12 * octaves;
      if (lo >= LOWEST && hi <= HIGHEST) out.push(oct);
    }
    void type;
    return out;
  }

  /* ---------------- Fingering ---------------- */
  // h = semitones from the open string to where the 1st finger sits.
  // finger offsets relative to h, with a cost for stretched/compressed placements
  const FINGER_OFFSETS = {
    1: [[0, 0], [-1, 1.6]],
    2: [[1, 0], [2, 0], [3, 1.3]],
    3: [[3, 0], [4, 0], [2, 1.0]],
    4: [[5, 0], [4, 0.5], [6, 2.2]]
  };
  const MAX_H = 19;
  const POS_SETS = { 1: [1, 2], 2: [3, 4], 3: [4, 5], 4: [6, 7], 5: [8, 9], 6: [9, 10], 7: [11, 12] };
  function posOf(h) {
    if (h <= 2) return 1; if (h <= 4) return 2; if (h <= 6) return 3; if (h <= 7) return 4;
    if (h <= 9) return 5; if (h <= 10) return 6; if (h <= 12) return 7; if (h <= 14) return 8;
    if (h <= 15) return 9; return 10;
  }
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  function ordinal(n) { return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'); }

  // candidate states for a midi note: {s,f,h,c}
  function candidates(m, opt) {
    const out = [];
    for (let s = 0; s < 4; s++) {
      const d = m - OPEN[s];
      if (d < 0) continue;
      if (d === 0 && !opt.noOpen) {
        for (let h = 1; h <= MAX_H; h++) out.push({ s, f: 0, h, c: 0 });
      }
      for (let f = 1; f <= 4; f++) {
        for (const [o, c] of FINGER_OFFSETS[f]) {
          const h = d - o;
          if (h < 1 || h > MAX_H) continue;
          out.push({ s, f, h, c });
        }
      }
    }
    return out;
  }

  function stateCost(st, i, m, opt) {
    let c = st.c + (opt.lowBias != null ? opt.lowBias : 0.06) * st.h + (st.h === 1 && st.f ? 0.35 : 0);
    if (st.f === 0 && st.h >= 4) c += opt.openHigh != null ? opt.openHigh : 2.5;
    if (opt.fixedPos && !POS_SETS[opt.fixedPos].includes(st.h)) return Infinity;
    if (i === 0 && opt.startPos && !POS_SETS[opt.startPos].includes(st.h)) return Infinity;
    const ov = opt.overrides && opt.overrides[i];
    if (ov) {
      if (ov.f != null && ov.f !== st.f) return Infinity;
      if (ov.s != null && ov.s !== st.s) return Infinity;
    }
    // very high positions on the lower strings are awkward in scales
    if (st.h > 12 && st.s < 3) c += 1.5;
    return c;
  }

  function transCost(a, b, ma, mb) {
    let c = 0;
    const ds = Math.abs(a.s - b.s);
    c += ds === 0 ? 0 : ds === 1 ? 0.25 : 3 * ds;
    if (b.f === 0) {                       // open string: hand stays where it was
      if (b.h !== a.h) return Infinity;
      return c;
    }
    const dirP = Math.sign(mb - ma);
    if (ds && dirP && Math.sign(b.s - a.s) !== dirP) c += 3;   // crossing against the pitch direction
    let dh = b.h - a.h, adh = Math.abs(dh);
    // a finger order that is impossible within one frame means the hand really moved
    const slide = a.f && b.f && a.s === b.s && ((mb > ma && b.f <= a.f) || (mb < ma && b.f >= a.f));
    if (a.f === 0) {                       // shift while the open string sounds: easy
      if (adh >= 2) c += 0.6 + 0.08 * adh;
      else c += 0.2 * adh;
    } else if (adh === 1 && !slide) {
      c += 1.4;                            // low/high first-finger frame change
    } else if (adh >= 1) {
      c += 2.6 + 0.22 * adh;
      if (ds) c += 1.6;                    // shift and string crossing at once
      const dir = Math.sign(mb - ma);
      if (dir !== 0 && Math.sign(dh) !== dir) c += 4;
      if (adh > 7) c += 2;
      // shifting up usually lands on a low finger, shifting down on a high one
      if (dh > 0) c += 0.45 * (b.f - 1); else c += 0.3 * (4 - b.f);
    }
    if (slide && a.h === b.h) return Infinity;
    if (a.s === b.s && b.h !== a.h && a.f && b.f && adh >= 2) {
      // prefer shifting on the same or neighbouring finger
      c += 0.15 * Math.abs(a.f - b.f);
    }
    return c;
  }

  function finger(notes, opt) {
    opt = opt || {};
    const ms = notes.map(n => n.midi);
    const layers = ms.map((m, i) => candidates(m, opt).map(st => ({ ...st, sc: stateCost(st, i, m, opt) })).filter(st => st.sc < Infinity));
    if (layers.some(l => !l.length)) return null;
    const best = layers.map(l => l.map(() => Infinity));
    const back = layers.map(l => l.map(() => -1));
    layers[0].forEach((st, j) => { best[0][j] = st.sc; });
    for (let i = 1; i < layers.length; i++) {
      layers[i].forEach((b, j) => {
        let bv = Infinity, bk = -1;
        layers[i - 1].forEach((a, k) => {
          const pv = best[i - 1][k];
          if (pv === Infinity) return;
          const v = pv + transCost(a, b, ms[i - 1], ms[i]);
          if (v < bv) { bv = v; bk = k; }
        });
        best[i][j] = bv + b.sc;
        back[i][j] = bk;
      });
    }
    const L = layers.length - 1;
    let j = -1, v = Infinity;
    best[L].forEach((x, k) => { if (x < v) { v = x; j = k; } });
    if (j < 0 || v === Infinity) return null;
    const path = [];
    for (let i = L; i >= 0; i--) { path.push(layers[i][j]); j = back[i][j]; }
    path.reverse();
    return { cost: v, states: path.map(st => ({ s: st.s, f: st.f, h: st.h, pos: posOf(st.h) })) };
  }

  // Generate the set of distinct fingering options for a note list
  function fingeringOptions(notes, overrides) {
    const specs = [
      { id: 'default', label: 'Recommended', opt: {} },
      { id: 'low', label: 'Lowest positions, open strings', opt: { lowBias: 0.35, openHigh: 0.5 }, maxOct: 2 },
      { id: 'start1', label: 'Start in 1st position', opt: { startPos: 1 } },
      { id: 'start2', label: 'Start in 2nd position', opt: { startPos: 2 } },
      { id: 'start3', label: 'Start in 3rd position', opt: { startPos: 3 } },
      { id: 'noopen', label: 'No open strings', opt: { noOpen: true } }
    ];
    for (let p = 1; p <= 7; p++) specs.push({ id: 'fixed' + p, label: 'All in ' + ordinal(p) + ' position', opt: { fixedPos: p, noOpen: p > 2 } });
    const seen = new Map(), out = [];
    const span = notes.reduce((a, n) => Math.max(a, n.midi), 0) - notes[0].midi;
    for (const sp of specs) {
      if (sp.maxOct && span > 12 * sp.maxOct) continue;
      const r = finger(notes, { ...sp.opt, overrides });
      if (!r) continue;
      if (sp.opt.fixedPos && r.cost > 60) continue;
      const sig = r.states.map(s => s.s + ':' + s.f).join(',');
      if (seen.has(sig)) continue;
      seen.set(sig, true);
      out.push({ id: sp.id, label: sp.label, result: r });
    }
    return out;
  }

  /* ---------------- ABC output ---------------- */
  const ACC_ABC = { '-2': '__', '-1': '_', '0': '=', '1': '^', '2': '^^' };
  function abcPitch(n) {
    let s = LETTERS[n.li];
    if (n.oct >= 5) { s = s.toLowerCase(); s += "'".repeat(n.oct - 5); }
    else s += ','.repeat(4 - n.oct);
    return s;
  }
  function abcKey(tonic, minor) {
    return tonic + (minor ? 'm' : '');
  }

  // returns {abc, spans:[{start,end}]} with fingering decorations and position labels
  function toAbc(notes, states, tonic, type, opts) {
    opts = opts || {};
    const T = TYPES[type];
    let minor = T.minor && type !== 'chromatic';
    let keyT = tonic;
    if (type === 'arpDom7') { const f = spellDegrees(tonic, TYPES.major.asc)[3]; keyT = LETTERS[f.li] + (f.acc > 0 ? '#'.repeat(f.acc) : 'b'.repeat(-f.acc)); minor = false; }
    if (type === 'arpDim7') { keyT = 'C'; minor = false; }   // no key signature: accidentals written in
    const { sig } = keySignature(keyT, minor);
    let head = 'X:1\nM:none\nL:1/8\nK:' + abcKey(keyT, minor) + '\n';
    let body = '';
    const spans = [];
    let cur = {};
    let lastPos = null;
    // scales in quavers, 8 to a bar; arpeggios in crotchets, one chord's worth (3 or 4 notes) to a bar
    // 3-note groups: quavers beamed in threes (a dotted-crotchet beat), four groups to a bar; no triplet signs, which
    // would sit on top of the finger numbers
    const trip = opts.group === 3;
    const perBar = trip ? 12 : T.chord ? T.chord.length : 8, len = T.chord ? '2' : '', lastLen = trip ? '3' : '4';
    const held = notes.some(n => n.len);   // held notes: count bars in quavers rather than notes
    let at = 0;
    notes.forEach((n, i) => {
      if (i > 0 && at % perBar === 0) { body += ' | '; cur = {}; }
      else if (trip ? i > 0 && at % 3 === 0 : T.chord ? i > 0 : (i > 0 && at % (perBar / 2) === 0)) body += ' ';
      at += n.len || 1;
      const key = n.li + ':' + n.oct;
      const have = key in cur ? cur[key] : (sig[n.li] || 0);
      let acc = '';
      if (have !== n.acc) { acc = ACC_ABC[String(n.acc)]; cur[key] = n.acc; }
      const st = states && states[i];
      let deco = '';
      if (st) {
        deco += '!' + st.f + '!';
        if (st.f !== 0 && st.pos !== lastPos) { deco = '"_' + ROMAN[st.pos] + '"' + deco; lastPos = st.pos; }
      }
      const isLast = i === notes.length - 1;
      const sl = opts.slurs || [], open_ = sl.some(g => g[0] === i), close_ = sl.some(g => g[1] === i);
      if (open_) body += '(';
      const start = head.length + body.length;
      body += deco + acc + abcPitch(n) + (n.len || (isLast && !held ? lastLen : len)) + (close_ ? ')' : '');
      spans.push({ start, end: head.length + body.length });
    });
    body += ' |]';
    return { abc: head + body, spans };
  }

  function noteLabel(n) { return pretty(n.li, n.acc) + n.oct; }

  const ENH = { 'C#': 'Db', 'Db': 'C#', 'D#': 'Eb', 'Eb': 'D#', 'F#': 'Gb', 'Gb': 'F#', 'G#': 'Ab', 'Ab': 'G#', 'A#': 'Bb', 'Bb': 'A#', 'Cb': 'B', 'B': 'Cb' };
  function bestSpelling(tonic, minor) {
    const a = Math.abs(keySignature(tonic, minor).count);
    const alt = ENH[tonic];
    if (alt && Math.abs(keySignature(alt, minor).count) < a) return alt;
    return tonic;
  }
  const API = { VARIATIONS, variation, bestSpelling, TYPES, TONICS, STRINGS, OPEN, scaleNotes, startOctaves, lowestStartOct, finger, fingeringOptions, toAbc,
    keySignature, isReasonableKey, prettyName, noteLabel, posOf, ordinal, spellDegrees, parseName, pcOf, LETTERS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.Scales = API;
})(typeof window !== 'undefined' ? window : globalThis);
