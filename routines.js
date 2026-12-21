/* Preset routines, built from a level and a length. Pure data in, steps out: nothing here touches the app's state.
   Each level lists its sections in playing order. w is the section's share of the time, lo the fewest minutes it is
   useful for, hi the most (if limited), and from the session length at which it starts to appear. */
(function (root) {
  const LEVELS = {
    start: { name: 'Starting out', sub: 'First year or so', sight: 1, tol: 20, target: 50, oct: 1,
      scales: ['major', 'arpMajor'],
      parts: [
        { kind: 'tone', name: 'Open strings and tone', w: 2, lo: 3, hi: 10 },
        { kind: 'scales', name: 'Scales', w: 2, lo: 4 },
        { kind: 'pieces', name: 'Pieces', w: 5, lo: 5 },
        { kind: 'sight', name: 'Sight-reading', w: 1, lo: 5, from: 30 },
        { kind: 'pieces', name: 'Older pieces', w: 2, lo: 5, from: 45 }
      ] },
    early: { name: 'Grades 1–3', sub: 'First position, easy keys', sight: 2, tol: 15, target: 60, oct: 1,
      scales: ['major', 'arpMajor', 'natural', 'arpMinor'],
      parts: [
        { kind: 'tone', name: 'Open strings and tone', w: 1.5, lo: 3, hi: 10 },
        { kind: 'scales', name: 'Scales and arpeggios', w: 2.5, lo: 5 },
        { kind: 'pieces', name: 'Main piece', w: 4.5, lo: 5 },
        { kind: 'fingers', name: 'Finger work', w: 1.5, lo: 5, from: 60 },
        { kind: 'sight', name: 'Sight-reading', w: 1.2, lo: 5, from: 30 },
        { kind: 'study', name: 'Study', w: 2, lo: 8, from: 45 },
        { kind: 'pieces', name: 'Older pieces', w: 2, lo: 5, from: 60 }
      ] },
    mid: { name: 'Grades 4–5', sub: 'Shifting, vibrato, two octaves', sight: 4, tol: 12, target: 70, oct: 2,
      scales: ['major', 'harmonic', 'arpMajor', 'arpMinor', 'melodic', 'arpDom7'],
      parts: [
        { kind: 'tone', name: 'Open strings and tone', w: 1, lo: 3, hi: 10 },
        { kind: 'vibrato', name: 'Vibrato', w: 1.2, lo: 5, from: 45, alt: 'vib' },
        { kind: 'fingers', name: 'Finger work', w: 1.2, lo: 5, from: 45, alt: 'vib' },
        { kind: 'scales', name: 'Scales and arpeggios', w: 2.5, lo: 6 },
        { kind: 'pieces', name: 'Main piece', w: 4, lo: 6 },
        { kind: 'scalevar', name: 'Scale variations', w: 1.8, lo: 10, from: 90 },
        { kind: 'sight', name: 'Sight-reading', w: 1.2, lo: 5, from: 30 },
        { kind: 'study', name: 'Études', w: 2, lo: 10, from: 60 },
        { kind: 'pieces', name: 'Older pieces', w: 1.8, lo: 10, from: 90 }
      ] },
    adv: { name: 'Grade 6 and up', sub: 'Higher positions, concertos', sight: 6, tol: 12, target: 80, oct: 2,
      scales: ['major', 'harmonic', 'arpMajor', 'arpDom7', 'melodic', 'arpMinor', 'arpDim7'],
      parts: [
        { kind: 'tone', name: 'Open strings and tone', w: 0.8, lo: 3, hi: 10 },
        { kind: 'basic', name: 'Trills', w: 0.5, lo: 5, from: 120 },
        { kind: 'vibrato', name: 'Vibrato', w: 1, lo: 5, from: 45, alt: 'vib' },
        { kind: 'fingers', name: 'Finger work', w: 1, lo: 5, from: 45, alt: 'vib' },
        { kind: 'scales', name: 'Scales and arpeggios', w: 2.5, lo: 6 },
        { kind: 'pieces', name: 'Main piece', w: 3, lo: 6 },
        { kind: 'scalevar', name: 'Scale variations', w: 2, lo: 10, from: 90 },
        { kind: 'sight', name: 'Sight-reading', w: 1, lo: 5, from: 30 },
        { kind: 'study', name: 'Études', w: 2, lo: 10, from: 60 },
        { kind: 'pieces', name: 'Older pieces', w: 2, lo: 10, from: 120 }
      ] }
  };
  const TIMES = [15, 30, 45, 60, 90, 120, 150];

  // steps (without ids) whose minutes add up to exactly `minutes`; two that alternate count once
  function build(level, minutes) {
    const L = LEVELS[level], parts = L.parts.filter(p => !p.from || minutes >= p.from);
    const seen = new Set(), counted = parts.filter(p => { if (!p.alt) return true; if (seen.has(p.alt)) return false; seen.add(p.alt); return true; });
    const W = counted.reduce((a, p) => a + p.w, 0);
    const snap = v => v >= 10 ? Math.round(v / 5) * 5 : Math.round(v);
    const mins = new Map(counted.map(p => [p, Math.min(p.hi || 999, Math.max(p.lo, snap(minutes * p.w / W)))]));
    // whatever rounding left over goes to (or comes from) the main piece, the largest section
    const main = counted.find(p => p.kind === 'pieces');
    mins.set(main, mins.get(main) + minutes - [...mins.values()].reduce((a, b) => a + b, 0));
    return parts.map(p => {
      const min = mins.get(p) || mins.get(counted.find(q => q.alt === p.alt)), st = { name: p.name, min, kind: p.kind, note: '' };
      if (p.alt) st.alt = p.alt;
      if (p.kind === 'scales') {
        // a long slot covers the whole list over two days; a short one takes about four minutes an item
        if (level === 'adv' && min >= 25) st.split = true;
        else st.scaleTypes = L.scales.slice(0, Math.max(2, Math.min(L.scales.length, Math.round(min / 4))));
      }
      return st;
    });
  }
  root.Presets = { LEVELS, TIMES, build };
})(typeof window !== 'undefined' ? window : globalThis);
