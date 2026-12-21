/* Practice Room: Scoring a scale run from the pitch readings. */
'use strict';
/* Scoring a scale run.
   Notes are matched to the written ones by pitch, in order (a dynamic-programming alignment of every pitch reading
   to the sequence of notes, allowing a note to be missed), so being late doesn't make later notes "wrong".
   The heart of it is unchanged: pitch (70%) and tone (30%), each grade needing the pitch on its own to reach it, and
   tone 75%+ for a Distinction. Evenness and speed only come in when they're really off:
   - Evenness: each note's length (start to next start) against the median length. Note starts are only known to
     within a frame or two and to where a bow change or shift is heard, so each one gets an allowance of 8% of a
     note or 45 ms, whichever is more, before it counts. Beyond that the excess (in note lengths) is squared and
     summed, like the steadiness of a long bow: a little unevenness costs almost nothing, a real hesitation or a
     lopsided rhythm costs a lot (one 0.6 s stall in a quaver scale at ♩80 gives about 70%). Notes that were barely
     heard don't count. It takes points off below 85% and stops Distinction below 75% and Merit below 40%.
   - Speed: your typical note length as a tempo against the target. From 80% of the target up there's no effect;
     below that points come off, and Distinction needs 80% of the target and Merit 65%. Faster is never penalised. */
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
// the bar for calling something a roll: half as much again as nearly all recent open strings drifted by (up to 35¢)
function rollMin() { const a = (state.openDrift || []).slice().sort((x, y) => x - y); return a.length < 8 ? 18 : clamp(Math.round(a[Math.floor(a.length * 0.9)] * 1.5), 15, 35); }
function scoreScaleRun(frames, T, o) {
  frames = despike(frames);
  const N = T.length, F = frames.length;
  const notes = T.map(() => ({ onset: null, end: null, dev: null, clar: null, db: null, gap: null, voiced: 0 }));
  const res = { notes, heard: 0, pitch: null, timing: null, tone: null, score: 0, grade: 'Fail', held: null, bpm: null, hold: null, openDrift: [] };
  if (F < 10) return res;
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
  const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
  // each note's own readings: those near its main pitch (stray readings assigned to it at the edges are left out)
  const core = byNote.map(fr => { const v = fr.filter(d => d.midi != null); if (!v.length) return v; const m = med(v.map(d => d.midi)); return v.filter(d => Math.abs(d.midi - m) <= 0.7); });
  core.forEach((v, k) => { notes[k].voiced = v.length; if (v.length) { notes[k].onset = v[0].t; notes[k].end = v[v.length - 1].t; } });
  notes.forEach((n, k) => {
    if (n.onset == null) return;
    const nextOn = notes.slice(k + 1).find(x => x.onset != null), dur = (nextOn ? nextOn.onset : n.end) - n.onset;
    const v = core[k];
    let w = v.filter(d => d.t >= n.onset + Math.min(0.06, 0.2 * dur) && d.t <= n.onset + Math.max(0.12, 0.6 * dur));
    if (w.length < 2) w = v;
    let oct = 0;
    if (w.length >= 2) { let dv = (med(w.map(d => d.midi)) - T[k]) * 100; if (Math.abs(dv - 1200) < 60) oct = 1200; else if (Math.abs(dv - 1902) < 60) oct = 1902; dv -= oct; n.dev = dv; res.heard++; }
    // Rolling: the pitch sliding one way after the note has landed. The finger going down (the first 80–100 ms,
    // however long the note) and the next finger getting ready (the last 60 ms) are left out, as are quiet readings and
    // notes too short to tell from the mic's own blur. A roll is a move of 15¢ or more from the first few
    // readings (the landing) to the last third, in one direction (vibrato keeps turning back and doesn't count). A rolled note is
    // marked by the worse end: where it landed if it rolled into tune, where it ended if it drifted away.
    if (n.dev != null && dur > 0) {
      const lo = n.onset + Math.max(0.08, Math.min(0.1, 0.15 * dur)), hi = n.onset + dur - 0.06, loud = med(v.map(d => d.rms || 0)) * 0.3;
      const m = v.filter(d => d.t >= lo && d.t <= hi && (d.rms || 0) >= loud).map(d => (d.midi - T[k]) * 100 - oct);
      if (hi - lo >= 0.15 && m.length >= 8) {
        const sm = m.map((x, i) => med(m.slice(Math.max(0, i - 1), i + 2)));
        // where it landed: the first few readings after the finger is down (about 70 ms); where it ended: the last third
        const third = Math.max(2, Math.floor(sm.length / 3)), early = med(sm.slice(0, Math.max(3, Math.min(third, 4)))), mid = med(sm.slice(third, sm.length - third)), late = med(sm.slice(-third)), drift = late - early;
        // one way: the middle sits between the ends (or level with one, within 3¢)
        const oneWay = (mid - early) * Math.sign(drift) > -3 && (late - mid) * Math.sign(drift) > -3;
        // not vibrato: count turns of 6¢ or more; a roll turns at most once, vibrato keeps turning
        let dir = 0, hiV = sm[0], loV = sm[0], turns = 0;
        for (const x of sm) {
          if (dir === 0) { hiV = Math.max(hiV, x); loV = Math.min(loV, x); if (hiV - x >= 6) { dir = -1; loV = x; } else if (x - loV >= 6) { dir = 1; hiV = x; } }
          else if (dir > 0) { if (x > hiV) hiV = x; else if (hiV - x >= 6) { turns++; dir = -1; loV = x; } }
          else { if (x < loV) loV = x; else if (x - loV >= 6) { turns++; dir = 1; hiV = x; } }
        }
        // An open string has no finger to roll, so its drift is the bow's and the mic's doing: it's never marked, and it
        // sets the bar for the fingered notes. A roll has to be well beyond that (15¢ at the least) and matter: one end
        // of it outside the in-tune band.
        if (o.open && o.open[k]) res.openDrift.push(Math.round(Math.abs(drift)));
        else if (Math.abs(drift) >= (o.rollMin || 18) && Math.max(Math.abs(early), Math.abs(late)) > 12 && oneWay && turns <= 1) { n.roll = Math.round(drift); n.dev = Math.abs(early) >= Math.abs(late) ? early : late; }
      }
    }
    const snd = byNote[k].filter(d => d.rms > (A.Mic.thresh || 0.006));
    if (snd.length) { n.clar = med(snd.map(d => d.clarity || 0)); n.db = 20 * Math.log10(med(snd.map(d => d.rms)) + 1e-9); }
  });
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  // pitch and tone, as before
  const pts = notes.map(n => n.dev != null ? (Math.abs(n.dev) > 50 ? 0 : clamp(1 - (Math.abs(n.dev) - 5) / 25, 0, 1)) : (n.onset == null ? 0 : null)).filter(x => x != null);
  res.pitch = Math.round(mean(pts) * 100);
  const wd = notes.filter(n => n.dev != null && n.db != null);
  if (wd.length) { const mdb = med(wd.map(n => n.db)); res.tone = Math.round(mean(wd.map(n => 0.5 * clamp((n.clar - 0.8) / 0.1, 0, 1) + 0.5 * clamp(1 - (Math.abs(n.db - mdb) - 3) / 6, 0, 1))) * 100); }
  // evenness: note lengths against the median, with an allowance for how precisely note starts can be heard
  const lens = [];
  for (let k = 1; k < N; k++) { const a = notes[k - 1], b = notes[k]; if (a.onset != null && b.onset != null && a.voiced >= 3 && b.voiced >= 3) lens.push({ k, g: b.onset - a.onset }); }
  if (lens.length >= 4) {
    // the reference note length: the median of neighbouring pairs averaged, so a long-short rhythm is measured
    // against its true pulse rather than against its long or short notes
    const pairs = []; for (let i = 1; i < lens.length; i++) pairs.push((lens[i - 1].g + lens[i].g) / 2);
    const m0 = med(pairs.length ? pairs : lens.map(x => x.g)), allow = Math.max(0.08 * m0, 0.045);
    lens.forEach(x => { x.ratio = x.g / m0; notes[x.k].gap = Math.round(x.ratio * 100) / 100; });
    // summed (not averaged), so one stall costs the same in a short arpeggio as in a long scale
    const ssd = lens.reduce((a, x) => { const e = Math.max(0, Math.abs(x.g - m0) - allow) / m0; return a + e * e; }, 0);
    res.timing = Math.round(Math.exp(-ssd / 6) * 100);
    res.bpm = Math.round(60 / (m0 * o.npb));
    const worst = lens.reduce((a, x) => x.ratio > a.ratio ? x : a, lens[0]);
    if (worst.ratio >= 1.6) res.hold = { k: worst.k, ratio: worst.ratio };
  }
  // the score: pitch and tone as before, minus points only for real unevenness or a really slow speed
  const base = res.tone == null ? res.pitch : 0.7 * res.pitch + 0.3 * res.tone;
  const sp = res.bpm != null ? res.bpm / o.target : 1;
  const minus = (res.timing != null ? Math.max(0, 85 - res.timing) * 0.4 : 0) + Math.max(0, 0.8 - sp) * 60;
  res.score = Math.max(0, Math.round(base - minus));
  const G = ['Fail', 'Pass', 'Merit', 'Distinction'], band = v => v >= 85 ? 3 : v >= 70 ? 2 : v >= 55 ? 1 : 0;
  let g = band(res.score), held = null;
  const cap = (lvl, ok, why) => { if (g >= lvl && !ok) { g = lvl - 1; held = why; } };
  cap(3, band(res.pitch) >= 3, 'pitch'); cap(3, res.tone == null || res.tone >= 75, 'tone'); cap(3, res.timing == null || res.timing >= 75, 'evenness'); cap(3, sp >= 0.8, 'speed');
  cap(2, band(res.pitch) >= 2, 'pitch'); cap(2, res.timing == null || res.timing >= 40, 'evenness'); cap(2, sp >= 0.65, 'speed');
  cap(1, band(res.pitch) >= 1, 'pitch');
  if (!held && band(res.score) > g) held = 'pitch';
  res.grade = G[g]; res.held = held;
  return res;
}
