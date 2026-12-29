/* Shifting: the shifts to practise, how they are written, and listening to them. Two a day, one on the same finger and
   one changing finger, each from its own loop. A shift is off, on (once a loop) or in focus (three times), and the loop
   is as long as those add up to. The ones on to begin with follow how professionals actually shift (counted from the
   TNUA fingering dataset). Everything is on one string between 1st and 5th position, and the note always moves the same
   way as the hand. Shifts follow the key of the week, except those added from a piece, which keep their own notes.
   The lower-numbered finger does the sliding. Going to a higher finger it slides to its new place and the other finger
   drops on. Going to a lower one it closes up behind the finger that's down and takes over on the same note before
   sliding on, so the pitch never dips where they swap.
   No screen or saved state in here: shift-view.js does that. */
(function (root) {
  const S = () => root.Scales;
  // what there is to choose from, as fingers-positions: '14-13' is 1st finger to 4th, 1st position to 3rd. Changing from
  // the 4th finger is so rare (under 1%) that it's left to shifts from pieces.
  const PAIRS = { same: ['11', '22', '33', '44'], diff: ['12', '13', '14', '21', '23', '24', '31', '32', '34'] };
  const POS = ['12', '13', '14', '15', '23', '24', '25', '34', '35', '45'];
  const works = (f, p) => +f[1] + +p[1] > +f[0] + +p[0];   // the note has to go up when the hand does
  const START = { '11-12': 3, '11-13': 3, '11-23': 1, '22-13': 3, '22-34': 1, '33-13': 1, '33-23': 1, '44-34': 1,
    '21-13': 3, '21-35': 1, '12-12': 1, '12-13': 1, '12-23': 1, '13-12': 1, '13-13': 1, '14-12': 1, '14-13': 1, '14-34': 1, '23-13': 1, '24-34': 1, '32-13': 1, '34-12': 1, '34-34': 1 };
  const STRS = 'EADAEAEG';   // the strings a shift goes round, about as often as real shifts are on them
  const OPEN = { G: [4, 3], D: [1, 4], A: [5, 4], E: [2, 5] };   // letter (C = 0) and octave of each open string
  const PC = [0, 2, 4, 5, 7, 9, 11], ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'], ORD = ['', '1st', '2nd', '3rd', '4th', '5th'];
  const parse = id => { const [f, p, str] = id.split('-'); return { id, a: +f[0], b: +f[1], p: +p[0], q: +p[1], str }; };

  // the notes of a shift in a key. minor is harmonic, so it's the same going up and coming down
  function make(id, tonic, minor) {
    const s = parse(id), acc = {}; S().spellDegrees(tonic, S().TYPES[minor ? 'harmonic' : 'major'].asc).forEach(x => { acc[x.li] = x.acc; });
    const note = (pos, f) => { const [li0, o0] = OPEN[s.str], j = li0 + pos + f - 1, li = j % 7, oct = o0 + Math.floor(j / 7); return { li, acc: acc[li], oct, midi: 12 * (oct + 1) + PC[li] + acc[li], f, pos }; };
    const t = Math.min(s.a, s.b), n1 = note(s.p, s.a), n2 = note(s.q, s.b), low = note(s.p, t), high = note(s.q, t);
    const kind = s.a === s.b ? 'same' : s.b > s.a ? 'up' : 'swap';
    return { ...s, tonic, minor: !!minor, t, n1, n2, low, high, kind, guide: kind === 'up' ? high : kind === 'swap' ? { ...n1, f: t } : null, note };
  }
  const nameOf = n => S().LETTERS[n.li] + (n.acc > 0 ? '♯'.repeat(n.acc).replace('♯♯', '𝄪') : n.acc < 0 ? '♭'.repeat(-n.acc).replace('♭♭', '𝄫') : '');
  const fingersOf = s => s.kind === 'same' ? `${ORD[s.a]} finger all the way` : `${ORD[s.a]} finger to ${ORD[s.b]}`;
  const title = s => `${fingersOf(s)} · ${ORD[s.p]} to ${ORD[s.q]} position · ${s.str} string`;

  // ---------- notation
  function writer(s) {
    const sig = S().keySignature(s.tonic, s.minor).sig; let seen = {};
    return {
      bar() { seen = {}; },
      n(x, len, o = {}) {
        const L = S().LETTERS[x.li], name = x.oct >= 5 ? L.toLowerCase() + "'".repeat(x.oct - 5) : L + ','.repeat(4 - x.oct), k = x.li + '/' + x.oct;
        const now = k in seen ? seen[k] : sig[x.li] || 0, acc = x.acc === now ? '' : x.acc > 0 ? '^'.repeat(x.acc) : x.acc < 0 ? '_'.repeat(-x.acc) : '='; seen[k] = x.acc;
        return `${o.f === false ? '' : `!${x.f}!`}${o.pos === false ? '' : `"_${ROMAN[x.pos]}"`}${acc}${name}${len}`;
      }
    };
  }
  const head = s => `X:1\nL:1/4\nM:none\nK:${s.tonic}${s.minor ? 'm' : ''}\n`;
  // The three steps. slides: the pairs of written notes with a slide drawn between them. small: the guide notes, drawn
  // smaller.
  function music(s, guides = true) {
    const w = writer(s), bars = [], slides = [], small = []; let i = 0;
    const seq = (name, list, len) => {
      w.bar(); let out = `"^${name}"`;
      list.forEach((x, k) => { if (x.g) small.push(i); const at = i++; out += (x.g ? w.n(x.g, 1, { pos: false }) : w.n(x, len)) + ' '; if (k && (x.slide || x.g && x.gs)) slides.push([at - 1, at]); });
      bars.push(out.trim());
    };
    const { n1, n2, low, high, kind, guide } = s, sl = n => ({ ...n, slide: true });
    // Travel: slide up and stay, slide back and stay, then up and back. The long notes are for vibrato.
    const T = (list, open) => { w.bar(); let out = open || ''; list.forEach(([x, len, from, tie]) => { const at = i++; out += (tie === '(' ? '(' : '') + (len === 1 ? w.n(x, 1, { pos: open && at < 2 ? undefined : false }) : '"^vib."' + w.n(x, len, { f: false, pos: false })) + (tie === ')' ? ')' : '') + ' '; if (from) slides.push([at - 1, at]); }); bars.push(out.trim()); };
    T([[low, 1, 0, '('], [high, 1, 1, ')'], [high, 2]], '"^Travel"'); T([[high, 1, 0, '('], [low, 1, 1, ')'], [low, 2]]);
    T([[low, 1, 0, '('], [high, 1, 1, ')'], [high, 1, 0, '('], [low, 1, 1, ')']]); T([[low, 3]]);
    if (kind === 'up') seq('Place', guides ? [n1, { g: guide, gs: true }, n2, { g: guide }, sl(n1)] : [n1, n2, n1], 2);
    if (kind === 'swap') seq('Swap', guides ? [n1, { g: guide }, sl(n2), { g: guide, gs: true }, n1] : [n1, n2, n1], 2);
    seq('Hide', [n1, n2, n1], 4);
    return { abc: head(s) + bars.join(' | ') + ' |]\n', slides, small };
  }
  // the shift inside a scrap of scale: up to it by step, and on from it by step, all in the two hand positions
  function phrase(s) {
    const w = writer(s), pre = s.a <= 2 ? [s.a + 2, s.a + 1] : [s.a - 2, s.a - 1], post = s.b <= 2 ? [s.b + 1, s.b + 2] : [s.b - 1, s.b - 2];
    const ns = [...pre.map(f => s.note(s.p, f)), s.n1, s.n2, ...post.map(f => s.note(s.q, f))];
    return { abc: head(s) + '"^In a phrase"(' + ns.map((x, i) => w.n(x, i === 5 ? 2 : 1, { pos: i === 0 || i === 3 ? undefined : false })).join(' ') + ') |]\n', slides: [], small: [], notes: ns };
  }

  // ---------- words
  function how(s) {
    const g = s.guide && nameOf(s.guide), t = s.t, a = s.a, b = s.b, n1 = nameOf(s.n1), n2 = nameOf(s.n2);
    if (s.kind === 'same') return `Finger ${t} makes the whole journey, light on the string. Let the slide be heard in Travel, then lose it in Hide.`;
    if (s.kind === 'up') return `Finger ${t} does the sliding: up to ${g}, then ${b} drops on ${n2}. Coming back, ${b} lifts and ${t} slides home to ${n1}.`;
    return `Finger ${t} closes up behind ${a}, takes over on ${n1}, and slides on up to ${n2} without the pitch dipping. Coming back, slide ${t} down to ${n1}, then ${a} takes over there.`;
  }
  const REMIND = ['Let each long note settle first, then vibrate it.', 'Let the finger go as light as a harmonic while it moves.', 'Hear the note in your head before you leave for it.', 'Going up, the thumb goes with the hand. Coming down, the thumb leads.', 'Slow music wants a slow shift: slide, don’t jump.', 'Shift on the old bow, so the new note starts cleanly on the new one.'];
  const FINISH = {
    settle: { name: 'Settle and vibrate', how: () => 'Shift up, let the note settle, then let a slow vibrato start by itself. Let the finger go still again before you shift back.' },
    ring: { name: 'Ring check', how: s => `Shift up to ${nameOf(s.n2)} and listen: when it’s right, the open ${S().LETTERS[s.n2.li]} rings along with it.` },
    ghost: { name: 'Ghost shift', how: () => 'Do the whole shift with the finger only touching the string, as for a harmonic. Then once normally, keeping the hand as loose.' },
    phrase: { name: 'In a phrase', how: () => 'The shift inside a scrap of scale, all in one bow. The rest should sound as if nothing happened in the middle.' },
    eyes: { name: 'Eyes off', how: () => 'The trace is covered. Shift a few times, rest, and decide whether you were sharp or flat before you look.' }
  };
  const FIN_ORDER = Object.keys(FINISH);
  // a landing on G, D, A or E rings the open string of that name, unless that's the string being played
  const rings = s => s.n2.acc === 0 && 'GDAE'.includes(S().LETTERS[s.n2.li]) && S().LETTERS[s.n2.li] !== s.str;

  // ---------- which ones today
  // R = { lv, mine, round, mode, str, days, fin, log }. lv: how many times a loop each shift comes up, by '14-13'. mine:
  // the ones from pieces, { key, id, tonic, minor, lv }. round: what this time round each loop has already had.
  const groupOf = key => { const f = (key.match(/(\d)(\d)-/) || []).slice(1); return f[0] === f[1] ? 'same' : 'diff'; };
  const entries = (R, g) => [...PAIRS[g].flatMap(f => POS.map(p => f + '-' + p)).filter(k => R.lv[k]).map(key => ({ key, lv: R.lv[key] })), ...R.mine.filter(m => m.lv && groupOf(m.id) === g)];
  // the order they come round in: each one's turns are spread evenly over the loop
  function loop(E) { return E.flatMap((x, i) => Array.from({ length: x.lv }, (_, k) => ({ key: x.key, at: (k + (i * 0.618034) % 1) / x.lv, i }))).sort((x, y) => x.at - y.at || x.i - y.i).map(x => x.key); }
  // the next n of a loop: the first turns that haven't been had this time round
  function upNext(R, g, n = 1) {
    const L = loop(entries(R, g)), had = { ...R.round[g] }, out = []; if (!L.length) return out;
    for (let r = 0; out.length < n; r++) { const seen = {}; for (const k of L) { seen[k] = (seen[k] || 0) + 1; if ((r ? 0 : had[k] || 0) < seen[k]) { out.push(k); if (out.length === n) break; } } }
    return out;
  }
  // one of a loop's shifts on a given day: its string moves on each time, and it swaps between major and minor
  function dress(R, key, not) {
    const m = R.mine.find(x => x.key === key); if (m) return { key, id: m.id, tonic: m.tonic, minor: m.minor, own: true, planned: true };
    const n = R.str[key] || 0, off = [...key].reduce((a, c) => a + c.charCodeAt(0), 0), was = R.mode[key] || '';
    let minor = was ? was.slice(-1) === 'M' : off % 2 === 1;
    // one of each a day, unless this shift has already had that one twice running
    if (not != null && minor === not && was !== (not ? 'MM' : 'mm')) minor = !not;
    return { key, id: key + '-' + STRS[(n + off) % STRS.length], minor, planned: true };
  }
  // vib: whether there's a vibrato section today. Without one, the finish is always for vibrato
  function plan(R, vib) {
    const s = upNext(R, 'same', 2), d = upNext(R, 'diff', 2), a = dress(R, s[0] || d[1] || d[0]), b = dress(R, d[0] || s[1] || s[0], a.minor);
    return { a, b, fin: vib ? FIN_ORDER[1 + R.fin % 4] : 'settle' };
  }
  // after a day's shifting. One you swapped out for the day keeps its turn for next time
  function advance(R, day) {
    const N = { ...R, round: { same: { ...R.round.same }, diff: { ...R.round.diff } }, mode: { ...R.mode }, str: { ...R.str }, days: R.days + 1, fin: day.fin === 'settle' ? R.fin : (R.fin + 1) % 4 };
    for (const x of [day.a, day.b]) {
      if (!x || !x.planned) continue; const g = groupOf(x.key);
      N.round[g][x.key] = (N.round[g][x.key] || 0) + 1; N.str[x.key] = (N.str[x.key] || 0) + 1; if (!x.own) N.mode[x.key] = ((N.mode[x.key] || '') + (x.minor ? 'm' : 'M')).slice(-2);
      if (entries(N, g).every(e => (N.round[g][e.key] || 0) >= e.lv)) N.round[g] = {};
    }
    return N;
  }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  // how far out a shift has been lately, on average (null if there isn't enough to go on)
  function lately(log, key) { const e = ((log || {})[key] || []).slice(-3).flatMap(d => [...d.up, ...d.dn]); return e.length < 4 ? null : mean(e.map(Math.abs)); }

  // ---------- picking one off the string: a note is { j: steps above the open string by letter, acc }
  const pickNote = (str, j, acc) => { const [li0, o0] = OPEN[str], k = li0 + j, li = k % 7, oct = o0 + Math.floor(k / 7); return { j, acc, li, oct, midi: 12 * (oct + 1) + PC[li] + acc }; };
  const openMidi = str => 12 * (OPEN[str][1] + 1) + PC[OPEN[str][0]];
  // the ways of writing the note so many semitones above the open string
  const spellings = (str, semi) => { const out = []; for (let j = 1; j <= 8; j++) for (const acc of [0, 1, -1]) if (pickNote(str, j, acc).midi === openMidi(str) + semi) out.push({ j, acc }); return out.sort((x, y) => Math.abs(x.acc) - Math.abs(y.acc) || y.acc - x.acc); };
  const posFor = (n, f) => n.j - f + 1;
  // the shift between two notes with these fingers, or null if it isn't one the drill can use
  function pickId(str, n1, f1, n2, f2) {
    const p = posFor(n1, f1), q = posFor(n2, f2); if (p < 1 || q > 5 || q <= p || n2.j <= n1.j || pickNote(str, n2.j, n2.acc).midi <= pickNote(str, n1.j, n1.acc).midi) return null;
    return `${f1}${f2}-${p}${q}-${str}`;
  }
  // the keys (from a list of [tonic, minor]) that have both notes
  function keysWith(id, n1, n2, keys) { return keys.filter(([k, m]) => { const s = make(id, k, m); return s.n1.acc === n1.acc && s.n2.acc === n2.acc && s.high.midi > s.low.midi && (!s.guide || s.guide.midi >= s.n1.midi && s.guide.midi <= s.n2.midi); }); }

  // ---------- listening (frames are { t, midi }, oldest first; midi null where there was no clear note)
  const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2 : null; };
  // the pitches that matter, lowest first. tune: a pitch to where it belongs in the tuning in use
  function targets(s, tune = m => m) {
    const by = {}; const put = (n, role) => { if (!by[n.midi]) by[n.midi] = { m: n.midi, tgt: tune(n.midi), role, n }; };
    put(s.n1, 'n1'); put(s.n2, 'n2'); put(s.low, 'g'); put(s.high, 'g');
    const T = Object.values(by).sort((x, y) => x.m - y.m);
    return T.map((x, i) => ({ ...x, below: Math.min(0.9, i ? (x.tgt - T[i - 1].tgt) / 2 : 0.9), above: Math.min(0.9, i < T.length - 1 ? (T[i + 1].tgt - x.tgt) / 2 : 0.9) }));
  }
  const labelOf = (m, T) => T.findIndex(x => m >= x.tgt - x.below && m < x.tgt + x.above);
  /* Which readings belong to a held note rather than a slide: those inside some 0.4 s stretch, near one of the notes,
     whose two halves have the same average (within 10¢). Averages over 0.2 s don't mind vibrato, and a slide has to be
     slower than half a semitone a second to pass. Returns a target number for each reading, or -1. */
  function held(fr, T) {
    const n = fr.length, out = new Int8Array(n).fill(-1), sum = new Float64Array(n + 1), cnt = new Int32Array(n + 1);
    for (let i = 0; i < n; i++) { const v = fr[i].midi != null; sum[i + 1] = sum[i] + (v ? fr[i].midi : 0); cnt[i + 1] = cnt[i] + (v ? 1 : 0); }
    let h = 0, e = 0, done = 0;
    for (let i = 0; i < n; i++) {
      if (fr[i].midi == null) continue;
      const t = fr[i].t; while (h < n && fr[h].t < t + 0.2) h++; while (e < n && fr[e].t < t + 0.4) e++;
      if (e >= n && fr[n - 1].t < t + 0.38) break;
      const c1 = cnt[h] - cnt[i], c2 = cnt[e] - cnt[h]; if (c1 < 6 || c2 < 6) continue;
      const m1 = (sum[h] - sum[i]) / c1, m2 = (sum[e] - sum[h]) / c2; if (Math.abs(m1 - m2) > 0.1) continue;
      const m = (m1 + m2) / 2, l = labelOf(m, T); if (l < 0) continue;
      let ok = true, last = t; for (let k = i; k < e; k++) { if (fr[k].midi == null) continue; if (Math.abs(fr[k].midi - m) > 0.6 || fr[k].t - last > 0.12) { ok = false; break; } last = fr[k].t; }
      if (ok) { for (let k = Math.max(i, done); k < e; k++) out[k] = l; done = Math.max(done, e); }
    }
    // the stretch can take in the last of the slide: leave that off, up to where the note is within 10¢ of where it settles
    for (let a = 0; a < n;) {
      if (out[a] < 0) { a++; continue; }
      let b = a; while (b + 1 < n && out[b + 1] === out[a]) b++;
      const settle = (i, step) => { const v = []; for (let k = i; k >= a && k <= b && Math.abs(fr[k].t - fr[i].t) <= 0.5; k += step) if (fr[k].midi != null) v.push(fr[k].midi); const m = med(v); for (let k = i; k >= a && k <= b && Math.abs(fr[k].t - fr[i].t) < 0.25; k += step) { if (fr[k].midi != null && Math.abs(fr[k].midi - m) <= 0.1) return k; } return i; };
      const from = settle(a, 1), to = settle(b, -1); for (let k = a; k < from; k++) out[k] = -1; for (let k = to + 1; k <= b; k++) out[k] = -1;
      a = b + 1;
    }
    return out;
  }
  // the notes held, in order: where each settled, and where it had got to by the time you left
  function notes(fr, T) {
    const lab = held(fr, T), runs = []; let cur = null;
    for (let i = 0; i < fr.length; i++) { if (lab[i] < 0) { cur = null; continue; } if (cur && cur.l === lab[i]) cur.i1 = i; else runs.push(cur = { l: lab[i], i0: i, i1: i }); }
    const val = (r, end) => { const a = fr[r.i0].t, b = fr[r.i1].t, v = []; for (let i = r.i0; i <= r.i1; i++) { const d = fr[i]; if (d.midi != null && (end ? d.t >= b - 0.4 : d.t <= a + 0.4)) v.push(d.midi); } return med(v); };
    const out = [];
    for (const r of runs) {
      const x = { l: r.l, role: T[r.l].role, t0: fr[r.i0].t, t1: fr[r.i1].t, i0: r.i0, i1: r.i1, land: val(r), end: val(r, true) }, p = out[out.length - 1];
      if (x.land == null) continue;
      if (p && p.l === x.l && x.t0 - p.t1 < 0.7) { p.t1 = x.t1; p.i1 = x.i1; p.end = x.end; } else out.push(x);   // the same note: adjusted, or a new bow
    }
    return out;
  }
  // the shifts in what was played
  function shifts(fr, s, tune) {
    const T = targets(s, tune), N = notes(fr, T), out = [];
    const joined = (a, b) => { let last = a.t1; for (let i = a.i1; i <= b.i0; i++) if (fr[i].midi != null) { if (fr[i].t - last > 0.8) return false; last = fr[i].t; } return b.t0 - a.t1 < 4; };
    const c = (v, l) => (v - T[l].tgt) * 100;
    const add = (x, y, travel) => {
      const e = { dir: T[y.l].tgt > T[x.l].tgt ? 'up' : 'dn', to: y.role, travel, err: c(y.land, y.l), from: c(x.end, x.l), end: c(y.end, y.l), t: y.t0 };
      e.size = e.err - e.from; e.fixed = Math.abs(e.end - e.err) > 10 && Math.abs(e.end) < Math.abs(e.err) - 5;
      // a dip: as the fingers swap, the pitch falls below the lower of the two notes for long enough to hear
      if (s.kind === 'swap' && !travel) { const floor = Math.min(x.end, y.land); let run = null, deep = 0; for (let i = x.i1; i <= y.i0; i++) { const m = fr[i].midi; if (m == null) continue; const d = floor - m; if (d > 0.45 && d < 6) { run = run == null ? fr[i].t : run; if (fr[i].t - run >= 0.03) deep = Math.max(deep, d); } else run = null; } e.dip = deep; }
      out.push(e);
    };
    for (let k = 0; k + 1 < N.length; k++) {
      const x = N[k], y = N[k + 1], z = N[k + 2]; if (!joined(x, y) || x.l === y.l) continue;
      if (x.role !== 'g' && y.role !== 'g') { add(x, y, false); continue; }
      if (y.role === 'g' && z && z.role !== 'g' && z.l !== x.l && x.role !== 'g' && joined(y, z)) { add(x, z, false); k++; continue; }   // stopped on the way
      add(x, y, true);
    }
    return out;
  }

  const S2 = c => `${Math.round(Math.abs(c))}¢ ${c > 0 ? 'sharp' : 'flat'}`;
  function side(list) {
    if (!list.length) return null;
    const e = list.map(x => x.err), m = med(e), lo = Math.min(...e), hi = Math.max(...e), sd = mean(e.map(x => Math.abs(x - m)));
    return { n: e.length, m, lo, hi, sd, wide: e.length >= 3 && hi - lo > 30 && sd > 8, off: Math.abs(m) > 12, same: e.every(x => Math.sign(x) === Math.sign(m)), size: med(list.map(x => x.size)), from: med(list.map(x => x.from)), fixed: list.filter(x => x.fixed).length };
  }
  // one or two sentences about a set, and at most two things to try
  function verdict(list, s) {
    const main = list.filter(x => !x.travel), travel = main.length < 2 && list.length - main.length > main.length, use = travel ? list.filter(x => x.travel) : main;
    if (use.length < 3) return { few: true, say: use.length ? 'Only heard a couple of those clearly.' : 'Didn’t catch any clear shifts in that.', tips: use.length ? [] : ['Hold each note for a moment either side of the slide.'] };
    const up = side(use.filter(x => x.dir === 'up')), dn = side(use.filter(x => x.dir === 'dn')), both = [up, dn].filter(Boolean), tips = [];
    const word = d => d.wide ? `anywhere from ${S2(d.lo)} to ${S2(d.hi)}` : d.off ? `about ${S2(d.m)}${d.n >= 3 && d.same ? ', every time' : ''}` : 'in tune';
    const say = up && dn && !both.some(d => d.wide || d.off) ? 'Up and down both in tune.' : [up && `Up: ${word(up)}.`, dn && `Down: ${word(dn)}.`].filter(Boolean).join(' ');
    const swaps = use.filter(x => x.dip != null), dips = swaps.filter(x => x.dip > 0).length;
    if (dips >= 2 && dips / swaps.length > 0.3) tips.push(`The pitch dips as the fingers swap (${dips} of ${swaps.length}). Keep ${s.a} down until ${s.t} is right up behind it on ${nameOf(s.n1)}, so ${s.t} takes over on the same note.`);
    const wide = both.some(d => d.wide), off = both.filter(d => d.off && !d.wide), start = off.find(d => Math.abs(d.size) <= 8 && Math.abs(d.from) >= 10);
    if (wide) tips.push(travel ? 'Slower still, and hear the note before you leave for it.' : 'Go back to Travel for a few.');
    else if (start) tips.push(`The shifts are the right size. It’s the note before that’s ${S2(start.from)}.`);
    else if (off.length) tips.push(off.map(d => d === up ? (d.m < 0 ? 'Reach a touch further going up.' : 'Stop a touch sooner going up.') : (d.m > 0 ? 'Come back a touch further.' : 'Stop a touch sooner coming back.')).join(' '));
    const fixed = use.filter(x => x.fixed).length;
    if (tips.length < 2 && fixed >= 2 && fixed / use.length >= 0.5) tips.push('You’re fixing these by ear once you land. Try hearing the note before you go.');
    if (swaps.length >= 3 && !dips) tips.push('No dip in the swap.');
    return { say, tips: tips.slice(0, 2), up, dn, dips, swaps: swaps.length, travel };
  }

  root.SH = { PAIRS, POS, START, works, groupOf, entries, loop, upNext, dress, lately, pickNote, openMidi, spellings, posFor, pickId, keysWith, ORD, FINISH, FIN_ORDER, REMIND, parse, make, music, phrase, how, title, nameOf, fingersOf, rings, plan, advance, targets, held, notes, shifts, verdict };
})(typeof window !== 'undefined' ? window : globalThis);
