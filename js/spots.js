/* Practice Room: Practice memory for scales: trouble spots and the daily drill. */
'use strict';
const bestHtml = b => b ? `<span class="muted">Today’s best</span> <b class="gr ${b.grade[0].toLowerCase()}">${b.grade}</b> ${b.score}% <span class="muted">at ♩ ${b.bpm}</span>` : '';
const pillBadge = b => b ? `<em class="gb ${b.grade[0].toLowerCase()}" title="Today’s best: ${b.grade} ${b.score}%">${b.grade[0]}</em>` : '';
const SHORT = { major: 'Major', harmonic: 'Harm. minor', melodic: 'Mel. minor', natural: 'Nat. minor', chromatic: 'Chromatic', arpMajor: 'Major arp.', arpMinor: 'Minor arp.', arpMaj7: 'Maj 7th arp.', arpMin7: 'Min 7th arp.', arpDom7: 'Dom. 7th', arpDim7: 'Dim. 7th' };
/* ---- scale practice memory: how each note went in recent runs, to spot trouble ---- */
const noteName = n => 'CDEFGAB'[n.li] + (n.acc > 0 ? '♯'.repeat(n.acc) : '♭'.repeat(-n.acc));
const r1 = v => v == null ? null : Math.round(v * 10) / 10;
function recordScaleRun(skey, kind, devs, settle, gaps, rolls) {
  const all = state.scaleStats = state.scaleStats || {};
  const r = all[skey] = all[skey] || { runs: [] };
  r.runs.push({ t: Date.now(), kind, dev: devs.map(r1), settle: settle ? settle.map(r1) : null, gap: gaps ? gaps.map(v => v == null ? null : Math.round(v * 100) / 100) : null, roll: rolls && rolls.some(Boolean) ? rolls : null });
  if (r.runs.length > 12) r.runs = r.runs.slice(-12);
  save();
}
// A note is a trouble spot when it was off (more than 12¢, or a wrong note) in at least 3 of its last 5 runs and is
// either off by over 12¢ on average or leans consistently one way by 8¢ or more; or when it took over 3 s to settle
// in 3 of the last 5 Check runs. Neighbouring notes that lean the same way by a similar amount are one hand position
// set slightly off, so they're grouped into one phrase, starting from the note before (where the position was set).
function troubleSpots(D) {
  const rec = (state.scaleStats || {})[D.skey]; if (!rec) return [];
  const n = D.notes.length, runs = rec.runs.filter(r => r.dev.length === n).slice(-5);
  if (runs.length < 3) return [];
  const mean = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  const vals = i => runs.map(r => r.dev[i]).filter(v => v != null);
  const lean = D.notes.map((_, i) => { const v = vals(i).filter(x => Math.abs(x) < 99); return v.length ? mean(v) : 0; });
  const prob = D.notes.map((_, i) => {
    const v = vals(i); if (v.length < 3 || isOpen(D, i)) return null;   // an open string that's out needs the tuner, not practice
    const off = v.filter(x => Math.abs(x) > TOL()).length, meanAbs = mean(v.map(x => Math.min(60, Math.abs(x))));
    const slow = runs.map(r => r.settle && r.settle[i]).filter(x => x != null && x > 3).length;
    const gs = runs.map(r => r.gap && r.gap[i]).filter(x => x != null), hes = gs.filter(x => x >= 1.6).length;
    const rl = runs.map(r => r.roll && r.roll[i]).filter(Boolean), rolls = rl.length;
    if ((off >= 3 && (meanAbs > TOL() || Math.abs(lean[i]) >= 8)) || slow >= 3 || hes >= 3 || rolls >= 3) return { off, of: v.length, meanAbs, slow, hes, hesOf: gs.length, rolls, rollUp: rl.filter(x => x > 0).length >= rl.length / 2 };
    return null;
  });
  const same = (j, k) => Math.sign(lean[j]) === Math.sign(lean[k]) && Math.abs(lean[j]) >= 5 && Math.abs(lean[j] - lean[k]) < 10;
  let spots = [];
  prob.forEach((p, i) => {
    if (!p) return;
    if (D.pat) {
      // in a variation the trouble is the leap into the note: underline the pair (or the 3-note group) it ends
      const g = D.pat === '3note' && D.groups ? D.groups.find(([x, y]) => i >= x && i <= y && i > x) || D.groups.find(([x, y]) => i >= x && i <= y) : null;
      const a = g ? g[0] : Math.max(0, i - 1), b = g ? g[1] : i;
      spots.push({ a, b, s0: i, i, sev: p.meanAbs * p.off + p.slow * 10 + p.hes * 8 + (p.rolls || 0) * 8, p });
      return;
    }
    let s0 = i, e = i;
    if (p.hes >= 3 && p.off < 3) { spots.push({ a: Math.max(0, i - 1), b: i, s0: i, i, sev: p.hes * 8, p }); return; }
    while (s0 > 0 && same(s0 - 1, s0)) s0--;
    while (e < n - 1 && same(e + 1, e)) e++;
    let a = Math.max(0, s0 - 1);
    if (e - a > 5) { a = Math.max(a, i - 3); e = Math.min(e, a + 5); }
    spots.push({ a, b: e, s0, i, sev: p.meanAbs * p.off + p.slow * 10 + (p.rolls || 0) * 8, p });
  });
  // merge overlapping phrases, keep the most severe description
  spots.sort((x, y) => x.a - y.a);
  const merged = [];
  for (const sp of spots) {
    const last = merged[merged.length - 1];
    if (last && sp.a <= last.b) { last.b = Math.max(last.b, sp.b); if (sp.sev > last.top.sev) last.top = sp; last.sev += sp.sev; }
    else merged.push({ a: sp.a, b: sp.b, top: sp, sev: sp.sev });
  }
  const hidden = ((state.day.hideSpots || {})[D.skey]) || [];
  return merged.filter(m => !hidden.includes(m.a + '-' + m.b)).sort((x, y) => y.sev - x.sev).slice(0, 2).map(m => {
    const t = m.top, ln = lean[t.s0], nm = noteName(D.notes[t.s0]);
    let text;
    if (t.p.rolls >= 3 && t.p.rolls >= t.p.off) text = `You tend to roll onto ${noteName(D.notes[t.i])} (${t.p.rollUp ? 'sliding up' : 'sliding down'} after landing, in ${t.p.rolls} of the last ${runs.length} runs). Land it: from ${noteName(D.notes[Math.max(0, t.i - 1)])}, hear it first, then place the finger once.`;
    else if (t.p.hes >= 3 && t.p.off < 3 && t.p.slow < 3) text = `You tend to hesitate going into ${noteName(D.notes[t.i])}: held up in ${t.p.hes} of the last ${t.p.hesOf} runs.`;
    else if (t.p.slow >= 3 && t.p.off < 3) text = `Slow to settle on ${noteName(D.notes[t.i])}: over 3 seconds in ${t.p.slow} of the last ${runs.length} Check runs.`;
    else if (Math.abs(ln) >= 8 && t.s0 < t.i + 1 && m.b > t.s0) text = `From ${nm} the notes lean ${ln > 0 ? 'sharp' : 'flat'} (about ${ln > 0 ? '+' : '−'}${Math.round(Math.abs(ln))}¢): the hand position set there is off. Off in ${t.p.off} of the last ${t.p.of} runs.`;
    else if (D.pat && t.i > 0 && t.p.off >= 3) { const d = D.notes[t.i].midi - D.notes[t.i - 1].midi, li = Math.abs(lean[t.i]); text = `The ${d > 0 ? 'leap up' : 'drop'} from ${noteName(D.notes[t.i - 1])} to ${noteName(D.notes[t.i])} lands ${li >= 8 ? (lean[t.i] > 0 ? 'sharp' : 'flat') + ` (about ${lean[t.i] > 0 ? '+' : '−'}${Math.round(li)}¢)` : 'unsteadily'}, off in ${t.p.off} of the last ${t.p.of} runs. Hear ${noteName(D.notes[t.i])} before you move.`; }
    else if (Math.abs(ln) >= 8) text = `${noteName(D.notes[t.i])} lands ${ln > 0 ? 'sharp' : 'flat'} (about ${ln > 0 ? '+' : '−'}${Math.round(Math.abs(ln))}¢), off in ${t.p.off} of the last ${t.p.of} runs.`;
    else text = `${noteName(D.notes[t.i])} is unsteady: off by about ${Math.round(t.p.meanAbs)}¢ in ${t.p.off} of the last ${t.p.of} runs.`;
    const land = Math.max(1, t.s0), dep = land - 1;
    return { a: m.a, b: m.b, text, dep, land, sev: m.sev };
  });
}
/* The day's drill, for the scale variations: the phrase from your regular scales that has been giving the most
   trouble in the key of the week. The worst trouble spot if there is one; otherwise the least accurate note of the last
   few runs, if it's off by 8¢ or more on average. The one drilled last time counts for less, so a close second gets
   its turn. Chosen when the section is first opened (after that day's scales) and kept for the day. */
function pickDrill() {
  const key = S.bestSpelling(state.settings.keyOfWeek, false), cands = [];
  for (const x of state.scaleList) {
    const it = itemOf(x, key), D = getScale(it.tonic, it.type, it.oct, it.start), rec = (state.scaleStats || {})[D.skey]; if (!rec) continue;
    const base = { type: it.type, oct: D.oct, start: D.start, skey: D.skey }, n = D.notes.length;
    for (const sp of troubleSpots(D)) cands.push({ ...base, a: sp.a, b: sp.b, dep: sp.dep, land: sp.land, text: sp.text, sev: 1000 + sp.sev, spot: true });
    const runs = rec.runs.filter(r => r.dev.length === n).slice(-5); if (runs.length < 2) continue;
    let w = null;
    for (let i = 1; i < n; i++) { if (isOpen(D, i)) continue; const v = runs.map(r => r.dev[i]).filter(q => q != null); if (v.length < 2) continue; const m = v.reduce((a, q) => a + Math.min(60, Math.abs(q)), 0) / v.length; if (!w || m > w.m) w = { i, m }; }
    if (w && w.m >= 8) cands.push({ ...base, a: w.i - 1, b: w.i, dep: w.i - 1, land: w.i, sev: w.m, text: `${noteName(D.notes[w.i])} has been the least accurate note here lately: about ${Math.round(w.m)}¢ out on average.` });
  }
  const last = state.sv.lastDrill, sc = c => (c.sev % 1000) * (last === c.skey + '@' + c.land ? 0.6 : 1) + (c.spot ? 1000 : 0);
  cands.sort((p, q) => sc(q) - sc(p));
  const c = cands[0]; if (!c) return null;
  // at least four notes, so there's a run-up and somewhere to go
  const n = getScale(itemOf(state.scaleList.find(x => x.type === c.type), key).tonic, c.type, c.oct, c.start).notes.length;
  let { a, b } = c; b = Math.min(n - 1, b + 1); while (b - a < 3 && (a > 0 || b < n - 1)) { if (a > 0) a--; else b++; }
  return { type: c.type, oct: c.oct, start: c.start, a, b, dep: c.dep, land: c.land, text: c.text, id: c.skey + '@' + c.land, done: {} };
}
// the drill as something the scale step can show and run: a slice of the parent scale, with its fingering
function getDrill(it) {
  const P = getScale(it.tonic, it.type, it.oct, it.start), { a, b } = it.drill;
  return { ...P, notes: P.notes.slice(a, b + 1), skey: P.skey + '|drill', ovs: {}, pat: null, groups: null, drill: true, chosen: { ...P.chosen, result: { states: P.chosen.result.states.slice(a, b + 1) } } };
}
// draw the trouble spots as soft wavy underlines under their notes (one per line of music they cover)
function drawSpots(box, D, spots, onPick) {
  const svg = $('svg', box); if (!svg) return;
  $$('.spot', svg).forEach(x => x.remove());
  const els = $$('.abcjs-note', box); if (els.length !== D.notes.length) return;
  const NS = 'http://www.w3.org/2000/svg';
  spots.forEach((sp, k) => {
    const byLine = {};
    for (let i = sp.a; i <= sp.b; i++) {
      const e = els[i], ln = ([...e.classList].find(c => /^abcjs-l\d+$/.test(c)) || 'l0');
      const bb = e.getBBox(); (byLine[ln] = byLine[ln] || []).push(bb);
    }
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'spot'); g.dataset.k = k;
    Object.values(byLine).forEach(bbs => {
      const x1 = Math.min(...bbs.map(b => b.x)) - 3, x2 = Math.max(...bbs.map(b => b.x + b.width)) + 3, y = Math.max(...bbs.map(b => b.y + b.height)) + 7;
      let d = `M${x1},${y}`; for (let x = x1; x < x2; x += 6) d += ` q1.5,-3 3,0 t3,0`;
      const path = document.createElementNS(NS, 'path'); path.setAttribute('d', d); path.setAttribute('class', 'spot-line');
      const hit = document.createElementNS(NS, 'rect'); hit.setAttribute('x', x1); hit.setAttribute('y', y - 12); hit.setAttribute('width', x2 - x1); hit.setAttribute('height', 22); hit.setAttribute('class', 'spot-hit');
      g.append(path, hit);
    });
    // keep the stave's own note-tapping (fingering editor) from also firing
    ['pointerdown', 'mousedown', 'touchstart', 'mouseup', 'pointerup'].forEach(ev => g.addEventListener(ev, e => e.stopPropagation()));
    g.addEventListener('click', e => { e.stopPropagation(); onPick(sp, g); });
    svg.appendChild(g);
  });
}

// a small arrow under a note on the stave: the way its pitch rolled after landing
function markRoll(noteEl, cents, sign) {
  if (!noteEl) return; const svg = noteEl.ownerSVGElement; if (!svg) return;
  const b = noteEl.getBBox(), t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  t.setAttribute('x', b.x + b.width / 2); t.setAttribute('y', b.y + b.height + 14); t.setAttribute('text-anchor', 'middle');
  t.setAttribute('class', 'roll-mark'); t.setAttribute('font-size', '13'); t.textContent = sign || (cents > 0 ? '↗' : '↘');
  noteEl.parentNode.appendChild(t);
}
