/* Practice Room: Today's scales: which items, bowings, fingerings and the stave. */
'use strict';
/* ================= scales ================= */
function typeLabel(type) { const l = S.TYPES[type].label; return l.charAt(0).toLowerCase() + l.slice(1); }
// the day's scale state for the step you're on (scale variations keep their own place and ticks)
function scDay() { const st = state.day && curStep(); if (st && st.kind === 'scalevar') return (state.day.svSc = state.day.svSc || { i: 0, done: {} }); return state.day.scales; }
// Day B's review item: whichever Day A item has the most trouble spots (from its recent runs), else the next in turn
function coreReview(key) {
  if (state.day.coreReview) return state.day.coreReview;
  const cands = CORE_AB.A.map(t => { const x = state.scaleList.find(y => y.type === t) || { type: t, oct: 2 }; const it = itemOf(x, key); let n = 0; try { const D = getScale(it.tonic, it.type, it.oct, it.start); n = troubleSpots(D).length; } catch (e) {} return { t, n }; });
  const top = Math.max(...cands.map(c => c.n));
  const pick = top > 0 ? cands.find(c => c.n === top).t : CORE_AB.A[(state.coreReviewTurn = ((state.coreReviewTurn || 0) + 1) % 4)];
  return (state.day.coreReview = pick);
}
function itemOf(x, key) {
  const kow = state.settings.keyOfWeek;
  if (x.type === 'arpDom7') {   // exam style: the dominant 7th of the key, starting on its 5th
    const d = S.spellDegrees(key, S.TYPES.major.asc)[4];
    const tonic = S.LETTERS[d.li] + (d.acc > 0 ? '#'.repeat(d.acc) : 'b'.repeat(-d.acc));
    return { ...x, tonic, lanes: { tonic: key, mode: 'major' }, label: 'Dominant 7th in ' + S.prettyName(key) + ' (from ' + S.prettyName(tonic) + ')' };
  }
  const tonic = S.bestSpelling(kow, S.TYPES[x.type].minor);
  if (x.type === 'arpDim7') return { ...x, tonic, lanes: { tonic, mode: 'chromatic' }, label: 'Diminished 7th on ' + S.prettyName(tonic) };
  return { ...x, tonic, label: S.prettyName(tonic) + ' ' + typeLabel(x.type) };
}
// Scale variations keep their own octaves and starting note, apart from the main scales'
const SV_TYPES = ['major', 'melodic', 'harmonic'];
const svScale = type => state.sv.scales[type];
// start them off from what the main scales have
function seedSvScales() {
  state.sv.scales = Object.fromEntries(SV_TYPES.map(t => { const m = state.scaleList.find(x => x.type === t) || {}; return [t, { oct: m.oct || 2, ...(m.start != null ? { start: m.start } : {}) }]; }));
}
if (!state.sv.scales) seedSvScales();
function scaleItems() {
  const kow = state.settings.keyOfWeek;
  const key = S.bestSpelling(kow, false);
  const st = route === 'practice' && state.day && curStep(), only = st && st.kind === 'scales' && st.scaleTypes;
  const ref = t => state.scaleList.find(y => y.type === t) || { type: t, oct: 2 };
  // scale variations: the major and/or a minor (melodic for thirds and groups of 3, harmonic for the others) in today's pattern
  if (st && st.kind === 'scalevar') {
    const pat = state.day.svPat || SV_ORDER[0], minor = pat === '3rds' || pat === '3note' ? 'melodic' : 'harmonic', V = S.VARIATIONS[pat];
    const out = (svShort(st) ? [svMinor(pat) ? minor : 'major'] : ['major', minor]).map(t => { const it = itemOf({ type: t, ...svScale(t) }, key); return { ...it, pat, short: (t === 'major' ? 'Major ' : t === 'melodic' ? 'Mel. min ' : 'Harm. min ') + V.label.replace('Broken ', '').replace('3-note groups', 'groups of 3'), label: it.label + ', ' + V.label.toLowerCase() }; });
    const dr = state.day.svDrill;
    if (dr) { const it = itemOf({ ...ref(dr.type), oct: dr.oct, start: dr.start }, key); out.unshift({ ...it, drill: dr, short: 'Drill: ' + (SHORT[dr.type] || typeLabel(dr.type)).toLowerCase(), label: 'From ' + it.label }); }
    return out;
  }
  // core scales split over two days: A and B, with one review item from A on B days
  if (st && st.kind === 'scales' && st.split) {
    const ab = state.day.coreAB || 'A', types = CORE_AB[ab].slice();
    const out = types.map(t => itemOf(ref(t), key));
    if (ab === 'B') { const r = itemOf(ref(coreReview(key)), key); out.push({ ...r, short: 'Review: ' + (SHORT[r.type] || typeLabel(r.type)), label: 'Review: ' + r.label }); }
    return out;
  }
  return state.scaleList.filter(x => only ? only.includes(x.type) : x.on).map(x => itemOf(x, key));
}
// Bowing of the day, per scale: separate bows half the time, one bow per octave a quarter, something else a quarter.
// Each kind of item draws from its own shuffled bag of eight (4 separate, 2 per octave, 2 others), so the mix holds
// over a week or two without long runs of one bowing. In scale variations a bow per octave would be 14–21 notes, so
// there the quarter is each pair (or group of 3) in one bow, and the other quarter two groups to a bow.
const BOW_LABEL = { sep: 'separate bows', oct: 'one bow per octave', slur2: '2 notes to a bow', slur4: '4 notes to a bow', whole: 'up in one bow, down in one', grp: 'each group in one bow', two: 'two groups to a bow' };
function bowFor(it) {
  const key = it.type + (it.pat ? ':' + it.pat : ''), day = state.day.bow = state.day.bow || {};
  if (day[key]) return day[key];
  const B = state.bowBag = state.bowBag || {}, O = state.bowOther = state.bowOther || {};
  if (!B[key] || !B[key].length) {
    // newer players stay with separate bows and pairs
    const lv = state.settings.level, bag = lv === 'start' || lv === 'early' ? ['sep', 'sep', 'sep', 'sep', 'sep', 'sep', 'slur2', 'slur2'] : ['sep', 'sep', 'sep', 'sep', 'oct', 'oct', 'other', 'other'];
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    B[key] = bag;
  }
  let b = B[key].shift();
  const chord = !it.pat && S.TYPES[it.type].chord;
  if (b === 'oct' && it.pat) b = 'grp';
  if (b === 'other') { const opts = it.pat ? ['two'] : chord ? ['slur2', 'whole'] : ['slur2', 'slur4']; O[key] = ((O[key] || 0) + 1) % opts.length; b = opts[O[key]]; }
  day[key] = b; save();
  return b;
}
// the slurs for a bowing: [first, last] note of each bow (single notes need none)
function slursOf(D, bow) {
  const N = D.notes.length, out = [];
  const every = k => { for (let i = 0; i < N; i += k) if (Math.min(N - 1, i + k - 1) > i) out.push([i, Math.min(N - 1, i + k - 1)]); };
  const chord = S.TYPES[D.type].chord;
  if (bow === 'slur2') every(2);
  else if (bow === 'slur4') every(4);
  else if (bow === 'oct') every(chord ? chord.length : S.TYPES[D.type].chromatic ? 12 : 7);
  else if (bow === 'whole') { const top = (N - 1) / 2; out.push([0, top], [top + 1, N - 1]); }
  else if (bow === 'grp' && D.groups) D.groups.forEach(g => out.push(g));
  // two groups to a bow, counted afresh from the top so the way down starts with a new bow
  else if (bow === 'two' && D.groups) for (const part of [D.groups.filter(g => g[0] < D.half), D.groups.filter(g => g[0] >= D.half)]) for (let i = 0; i < part.length; i += 2) out.push([part[i][0], (part[i + 1] || part[i])[1]]);
  return out;
}
// what a scale item is ticked off under today
const ik = x => x.drill ? 'drill' : x.type;
function currentScaleItem() { const it = scaleItems(); return it[clamp(scDay().i, 0, it.length - 1)] || null; }
// pat: a scale variation (broken thirds, …) made from the scale's notes; it has its own stats, fingering and runs
function getScale(tonic, type, oct, start, pat) {
  let starts = S.startOctaves(tonic, type, oct);
  while (!starts.length && oct > 1) { oct--; starts = S.startOctaves(tonic, type, oct); }
  if (!starts.includes(start)) start = starts[0];
  let notes = S.scaleNotes(tonic, type, oct, start), groups = null, half = null;
  if (pat) ({ notes, groups, half } = S.variation(notes, pat));
  const skey = [tonic, type, oct, start].join('|') + (pat ? '|' + pat : '');
  const ovs = state.fing.ov[skey] || {};
  const options = S.fingeringOptions(notes, ovs);
  const chosen = options.find(o => o.id === (state.fing.prefs[skey] || 'default')) || options[0];
  return { tonic, type, oct, start, starts, notes, skey, ovs, options, chosen, pat, groups, half };
}
function drawScore(box, D, onEdit) {
  const { abc, spans } = S.toAbc(D.notes, D.chosen.result.states, D.tonic, D.type, { group: D.pat === '3note' ? 3 : 0, slurs: D.bow ? slursOf(D, D.bow) : null });
  const click = abcElem => { const sc = abcElem && abcElem.startChar; if (sc == null) return; const i = spans.findIndex(s => sc >= s.start && sc < s.end); if (i >= 0 && !D.drill) editFinger(D, i, onEdit); };
  if (fitting()) { drawMusic(box, { abc, click }); return; }
  const w = box.clientWidth || 700;
  try {
    ABCJS.renderAbc(box, abc, {
      add_classes: true, responsive: 'resize', staffwidth: Math.max(300, w - 30), scale: w > 800 ? 1.15 : 1.05,
      wrap: { minSpacing: 1.6, maxSpacing: 2.6, preferredMeasuresPerLine: w > 760 ? 3 : w < 520 ? 1 : 2 },
      foregroundColor: 'currentColor', selectionColor: '#3d9df3', paddingtop: 6, paddingbottom: 6,
      clickListener: click
    });
  } catch (e) { box.textContent = 'The score could not be drawn.'; }
}
function scaleOptions(D, extra) {
  const nOv = Object.keys(D.ovs).length;
  return `<div class="adv" style="margin-top:10px"><div class="row">
    <div><div class="lbl">Octaves</div><div class="seg-ctl" data-k="oct">${[1, 2, 3].map(o => `<button data-v="${o}" ${sel(o === D.oct)} ${S.startOctaves(D.tonic, D.type, o).length ? '' : 'disabled'}>${o}</button>`).join('')}</div></div>
    ${D.starts.length > 1 ? `<div><div class="lbl">Starting note</div><div class="seg-ctl" data-k="start">${D.starts.map(o => `<button data-v="${o}" ${sel(o === D.start)}>${S.prettyName(D.tonic)}${o}</button>`).join('')}</div></div>` : ''}
    <div><div class="lbl">Fingering</div><select id="sc-opt">${D.options.map(o => `<option value="${o.id}" ${o.id === D.chosen.id ? 'selected' : ''}>${o.label}</option>`).join('')}</select></div></div>
    ${nOv ? `<button class="ghost" id="sc-clear" style="justify-self:start">Clear ${nOv} custom finger${nOv > 1 ? 's' : ''}</button>` : ''}
    <div class="muted small">Tap a note to change its finger or string. Numbers above the notes are fingers; Roman numerals below are positions.</div>${extra || ''}</div>`;
}
function bindScaleOptions(root, D, onChange) {
  $$('.seg-ctl[data-k]', root).forEach(g => g.onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; onChange(g.dataset.k, +b.dataset.v); });
  const so = $('#sc-opt', root); if (so) so.onchange = () => { state.fing.prefs[D.skey] = so.value; save(); onChange(); };
  const cl = $('#sc-clear', root); if (cl) cl.onclick = () => { delete state.fing.ov[D.skey]; save(); onChange(); };
}
