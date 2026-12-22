/* Practice Room: Scoring a scale run from the pitch readings. */
'use strict';
/* Scoring a scale run, in two stages: measureRun() turns the pitch readings into facts about each note, and markRun()
   turns those facts into a mark. Saved runs keep both the readings and the facts, so either stage can be changed and
   tried on every past run (tools/remark.mjs).

   Measuring. Notes are matched to the written ones by pitch, in order (a dynamic-programming alignment of every pitch
   reading to the sequence of notes, allowing a note to be missed), so being late doesn't make later notes "wrong".
   A note's pitch is where it LANDED: the median from 60 ms after it starts to 250 ms at most. Correcting it after that
   neither earns nor costs anything. An open string has no landing, so its pitch is taken over the first 60% of it.

   Marking. Pitch (70%) and tone (30%). Pitch is half and half:
   - In tune: each note against its true pitch. Full marks within 5¢, none at 30¢.
   - Intervals: each step against its true size, from the note before. Full marks within 5¢, none at 32¢, set so that
     ordinary playing (errors that wander with the hand) averages the same on both halves. Notes all 20¢ sharp keep
     their intervals; -20 then +20 loses them.
     A single stray note is charged on the way in, not again on the way out. An open string isn't placed, so the step
     onto one isn't marked, but the step off it is.
   Each grade needs the pitch on its own to reach it, and tone 75%+ for a Distinction. Evenness and speed only come in
   when they're really off:
   - Evenness: each note's length (start to next start) against the median length. Note starts are only known to
     within a frame or two and to where a bow change or shift is heard, so each one gets an allowance of 8% of a
     note or 45 ms, whichever is more, before it counts. Beyond that the excess (in note lengths) is squared and
     summed, like the steadiness of a long bow: a little unevenness costs almost nothing, a real hesitation or a
     lopsided rhythm costs a lot. Notes that were barely heard don't count. It takes points off below 85% and stops
     Distinction below 75% and Merit below 40%.
   - Speed: your typical note length as a tempo against the target. From 80% of the target up there's no effect;
     below that points come off, and Distinction needs 80% of the target and Merit 65%. Faster is never penalised. */
const MARK = { d: 84, m: 70, p: 55, tune: [5, 30], step: [5, 32], tuneShare: 0.5, landing: [0.06, 0.25] };
// A single reading that disagrees with the readings around it (by more than 60¢, within 45 ms either side) is a
// detector slip (an octave or a twelfth at a bow change, a string crossing's noise), not the player: drop it.
function despike(frames) {
  return frames.map((d, i) => {
    if (d.midi == null) return d;
    const near = [];
    for (let j = i - 1; j >= 0 && d.t - frames[j].t <= 0.045; j--) if (frames[j].midi != null) near.push(frames[j].midi);
    for (let j = i + 1; j < frames.length && frames[j].t - d.t <= 0.045; j++) if (frames[j].midi != null) near.push(frames[j].midi);
    near.push(d.midi);
    if (near.length < 3) return { ...d, midi: null };
    const s = near.sort((a, b) => a - b), m = s[s.length >> 1];
    return Math.abs(d.midi - m) > 0.6 ? { ...d, midi: null } : d;
  });
}
// is this note played on an open string (by the fingering shown)?
const isOpen = (D, i) => { const x = D.chosen.result.states[i]; return !!x && x.f === 0; };
const median = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
const average = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
function scoreScaleRun(frames, T, o) { return markRun(measureRun(frames, T, o), o); }
// o.open: which notes are open strings; o.thresh: the quietest level that counted as sound
// o.len: each note's written length, in the usual note's (1 unless it's held)
// Where the same note is written twice or more in a row (the top of a scale variation), the bow changes between them
// can't be relied on to be heard, so they're measured as one stretch of sound and share what was found; 'rep' marks the
// second and later ones, which aren't marked again.
const stretches = T => { const out = []; T.forEach((x, k) => { if (k && x === T[k - 1]) out[out.length - 1].n++; else out.push({ k, n: 1 }); }); return out; };
function measureRun(frames, T, o) {
  const seq = stretches(T), len = k => (o.len && o.len[k]) || 1;
  const found = measureNotes(frames, seq.map(q => T[q.k]), { ...o, open: seq.map(q => !!(o.open && o.open[q.k])) });
  return seq.flatMap((q, j) => {
    const f = found[j]; let units = 0; for (let i = 0; i < q.n; i++) units += len(q.k + i);
    if (units === 1) return [f];
    let at = 0; const per = f.onset == null ? 0 : (f.end - f.onset) / units;
    return Array.from({ length: q.n }, (_, i) => { const a = at; at += len(q.k + i); return { ...f, held: true, rep: i > 0, onset: f.onset == null ? null : f.onset + a * per, end: f.onset == null ? null : f.onset + at * per }; });
  });
}
function measureNotes(frames, T, o) {
  frames = despike(frames);
  const N = T.length, F = frames.length;
  // dev: where it landed, set: where it had settled by its last third (both ¢ from true)
  const notes = T.map((_, k) => ({ onset: null, end: null, dev: null, set: null, clar: null, db: null, voiced: 0, open: !!(o.open && o.open[k]) }));
  if (F < 10) return notes;
  const S = N + 2, back = new Uint8Array(F * S);
  let prev = new Float64Array(S).fill(1e9); prev[0] = 0;
  const cost = (m, s) => { if (m == null) return 0.02; if (s === 0 || s === N + 1) return 0.9; const d = m - T[s - 1]; return Math.min(1.5, Math.abs(d), Math.abs(d - 12) + 0.3, Math.abs(d - 19.02) + 0.4); };
  for (let f = 0; f < F; f++) {
    const cur = new Float64Array(S), mm = frames[f].midi;
    for (let s = 0; s < S; s++) {
      let best = prev[s], b = 0;
      if (s >= 1 && prev[s - 1] + 0.05 < best) { best = prev[s - 1] + 0.05; b = 1; }
      if (s >= 2 && s <= N && prev[s - 2] + 3 < best) { best = prev[s - 2] + 3; b = 2; }
      cur[s] = best + cost(mm, s); back[f * S + s] = b;
    }
    prev = cur;
  }
  let s = prev[N + 1] <= prev[N] ? N + 1 : N, minS = 0;
  for (let k = 0; k < S; k++) if (prev[k] < prev[minS]) minS = k;
  if (prev[s] > prev[minS] + 5) s = minS;
  const st = new Int32Array(F);
  for (let f = F - 1; f >= 0; f--) { st[f] = s; s -= back[f * S + s]; }
  const byNote = T.map(() => []);
  for (let f = 0; f < F; f++) if (st[f] >= 1 && st[f] <= N) byNote[st[f] - 1].push(frames[f]);
  // each note's own readings: those near its main pitch (stray readings assigned to it at the edges are left out)
  const core = byNote.map(fr => { const v = fr.filter(d => d.midi != null); if (!v.length) return v; const m = median(v.map(d => d.midi)); return v.filter(d => Math.abs(d.midi - m) <= 0.7); });
  core.forEach((v, k) => { notes[k].voiced = v.length; if (v.length) { notes[k].onset = v[0].t; notes[k].end = v[v.length - 1].t; } });
  notes.forEach((n, k) => {
    if (n.onset == null) return;
    const nextOn = notes.slice(k + 1).find(x => x.onset != null), dur = (nextOn ? nextOn.onset : n.end) - n.onset;
    const v = core[k];
    const [la, lb] = MARK.landing, from = n.onset + Math.min(la, 0.2 * dur), to = n.onset + (n.open ? Math.max(0.12, 0.6 * dur) : Math.min(lb, Math.max(0.12, 0.6 * dur)));
    let w = v.filter(d => d.t >= from && d.t <= to);
    if (w.length < 2) w = v;
    if (w.length >= 2) {
      const cents = a => (median(a.map(d => d.midi)) - T[k]) * 100, dv = cents(w), oct = Math.abs(dv - 1200) < 60 ? 1200 : Math.abs(dv - 1902) < 60 ? 1902 : 0;
      n.dev = dv - oct;
      const late = v.filter(d => d.t >= n.onset + dur * 0.65 && d.t <= n.onset + dur - 0.06); if (late.length >= 3) n.set = cents(late) - oct;
    }
    const snd = byNote[k].filter(d => d.rms > (o.thresh || A.Mic.thresh || 0.006));
    if (snd.length) { n.clar = median(snd.map(d => d.clarity || 0)); n.db = 20 * Math.log10(median(snd.map(d => d.rms)) + 1e-9); }
  });
  return notes;
}
// how far each step was from its true size: ¢, null where there's no step to mark, 99 for a wrong or missed note
function stepErrors(all) {
  const good = n => n && n.dev != null && Math.abs(n.dev) <= 50;
  const notes = all.filter(n => !n.rep), errs = notes.map((n, k) => {
    if (n.onset == null || (n.dev != null && !good(n))) return 99;
    if (n.dev == null || n.open) return null;
    // from the last note that was right (a wrong or missing one has already been charged)
    let j = k - 1; while (j >= 0 && !good(notes[j])) j--;
    if (j < 0) return null;
    let e = n.dev - notes[j].dev;
    // back from a single stray: the two notes before it agreed with each other, so measure from them as well
    const p = notes[j - 1], q = notes[j - 2];
    if (!notes[j].open && good(p) && (!q || (good(q) && Math.abs(p.dev - q.dev) <= 10)) && Math.abs(n.dev - p.dev) < Math.abs(e)) e = n.dev - p.dev;
    return e;
  });
  let k = 0; return all.map(n => n.rep ? null : errs[k++]);
}
function markRun(notes, o, M = MARK) {
  const N = notes.length, res = { notes, heard: notes.filter(n => n.dev != null).length, pitch: null, tune: null, steps: null, timing: null, tone: null, score: 0, grade: 'Fail', held: null, bpm: null, hold: null };
  if (!notes.some(n => n.onset != null)) return res;
  const curve = (c, [a, b]) => clamp(1 - (Math.abs(c) - a) / (b - a), 0, 1);
  const own = notes.filter(n => !n.rep);   // each stretch of sound counts once
  const tune = own.map(n => n.dev != null ? (Math.abs(n.dev) > 50 ? 0 : curve(n.dev, M.tune)) : n.onset == null ? 0 : null).filter(x => x != null);
  const errs = stepErrors(notes); notes.forEach((n, k) => { n.step = errs[k] == null || Math.abs(errs[k]) >= 99 ? null : errs[k]; });
  const st = errs.filter(x => x != null).map(x => Math.abs(x) >= 99 ? 0 : curve(x, M.step));
  const pc = x => x == null ? null : Math.round(x * 100), a = average(tune), b = average(st);
  res.tune = pc(a); res.steps = pc(b); res.pitch = pc(b == null ? a : a * M.tuneShare + b * (1 - M.tuneShare));
  const wd = own.filter(n => n.dev != null && n.db != null);
  if (wd.length) { const mdb = median(wd.map(n => n.db)); res.tone = pc(average(wd.map(n => 0.5 * clamp((n.clar - 0.8) / 0.1, 0, 1) + 0.5 * clamp(1 - (Math.abs(n.db - mdb) - 3) / 6, 0, 1)))); }
  // evenness: note lengths against the median, with an allowance for how precisely note starts can be heard
  const lens = [];
  // (a held note, or the same note written again, is as long as you like)
  for (let k = 1; k < N; k++) { const a = notes[k - 1], b = notes[k]; if (a.held || b.rep) continue; if (a.onset != null && b.onset != null && a.voiced >= 3 && b.voiced >= 3) lens.push({ k, g: b.onset - a.onset }); }
  if (lens.length >= 4) {
    // the reference note length: the median of neighbouring pairs averaged, so a long-short rhythm is measured
    // against its true pulse rather than against its long or short notes
    const pairs = []; for (let i = 1; i < lens.length; i++) pairs.push((lens[i - 1].g + lens[i].g) / 2);
    const m0 = median(pairs.length ? pairs : lens.map(x => x.g)), allow = Math.max(0.08 * m0, 0.045);
    lens.forEach(x => { x.ratio = x.g / m0; notes[x.k].gap = Math.round(x.ratio * 100) / 100; });
    // summed (not averaged), so one stall costs the same in a short arpeggio as in a long scale
    const ssd = lens.reduce((a, x) => { const e = Math.max(0, Math.abs(x.g - m0) - allow) / m0; return a + e * e; }, 0);
    res.timing = Math.round(Math.exp(-ssd / 6) * 100);
    res.bpm = Math.round(60 / (m0 * o.npb));
    const worst = lens.reduce((a, x) => x.ratio > a.ratio ? x : a, lens[0]);
    if (worst.ratio >= 1.6) res.hold = { k: worst.k, ratio: worst.ratio };
  }
  // the score: pitch and tone, minus points only for real unevenness or a really slow speed
  const base = res.tone == null ? res.pitch : 0.7 * res.pitch + 0.3 * res.tone;
  const sp = res.bpm != null ? res.bpm / o.target : 1;
  const minus = (res.timing != null ? Math.max(0, 85 - res.timing) * 0.4 : 0) + Math.max(0, 0.8 - sp) * 60;
  res.score = Math.max(0, Math.round(base - minus));
  const G = ['Fail', 'Pass', 'Merit', 'Distinction'], band = v => v >= M.d ? 3 : v >= M.m ? 2 : v >= M.p ? 1 : 0;
  let g = band(res.score), held = null;
  const cap = (lvl, ok, why) => { if (g >= lvl && !ok) { g = lvl - 1; held = why; } };
  const weak = res.steps != null && res.steps < res.tune ? 'intervals' : 'tuning';   // which half of the pitch let it down
  cap(3, band(res.pitch) >= 3, weak); cap(3, res.tone == null || res.tone >= 75, 'tone'); cap(3, res.timing == null || res.timing >= 75, 'evenness'); cap(3, sp >= 0.8, 'speed');
  cap(2, band(res.pitch) >= 2, weak); cap(2, res.timing == null || res.timing >= 40, 'evenness'); cap(2, sp >= 0.65, 'speed');
  cap(1, band(res.pitch) >= 1, weak);
  if (!held && band(res.score) > g) held = weak;
  res.grade = G[g]; res.held = held;
  return res;
}
