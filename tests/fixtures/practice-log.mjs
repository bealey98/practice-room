// Made-up practice for testing the monthly report: days, scale runs, long bows, shifts and pieces from 21 December on.
export function practiceLog({ to = '2027-03-31', keys, rough = false, pieces = true }) {
  let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, g = () => rnd() + rnd() + rnd() - 1.5, log = [], days = [];
  const day0 = Date.UTC(2026, 11, 21), N = Math.round((Date.parse(to + 'T00:00Z') - day0) / 864e5) + 1, tonics = Object.keys(keys);
  for (let n = 0; n < N; n++) {
    const day = new Date(day0 + n * 864e5).toISOString().slice(0, 10), t0 = Date.parse(day + 'T10:00Z'), w = (n + 1) % 7, sat = w === 6, off = n % 9 === 7, m = +day.slice(5, 7) % 12, lapse = rough && m === 3 ? 7 : 0; if (off) continue;
    const part = n % 11 === 4 ? 0.5 : 1, mk = (name, min) => ({ name, min, el: Math.round(min * 60 * part), done: part === 1 });
    const steps = sat ? [mk('Warm-up', 2), mk('Open strings and tone', 5), mk('Core scales and arpeggios', 20), mk('Main piece', 35)] : [mk('Warm-up', 2), mk('Open strings and tone', 8), mk('Shifting', 10), mk('Core scales and arpeggios', 25), mk('Main piece', 35), mk('Scale variations', 15), mk('Sight-reading', 10), mk('Études', 20), mk('Older pieces', 15)];
    days.push({ date: day, session: 'Full routine', steps }); log.push({ t: t0 + 9e6, day, v: 57, kind: 'day', session: 'Full routine', steps });
    const tonic = tonics[Math.floor(n / 7) % tonics.length], inWeek = n % 7;
    keys[tonic].forEach((k, j) => {
      const hard = (day === '2027-03-09' ? 14 : 0), sd1 = Math.max(4, 20 - m * 3.6 - inWeek * 0.9 + lapse + hard), dev = Array.from({ length: k.n }, () => Math.round(g() * sd1 * 1.6 * 10) / 10), miss = dev.reduce((a, v) => a + Math.abs(v), 0) / k.n, score = Math.max(20, Math.min(97, Math.round(100 - miss * 3.2)));
      if (day.startsWith('2027-03') && j === 0) dev[3] = day < '2027-03-12' ? 24 : 2;
      for (const e of [{ kind: 'run', bow: 'Separate', score, grade: score >= 85 ? 'Distinction' : score >= 75 ? 'Merit' : score >= 60 ? 'Pass' : 'Fail', bpm: 60 + m * 4 }, ...(j ? [] : [{ kind: 'check', bow: 'Separate' }])]) log.push({ t: t0 + j * 3e5 + (e.kind === 'run' ? 1e5 : 0), day, v: 57, skey: k.skey, dev, ...e });
    });
    for (let i = 0; i < 8; i++) log.push({ t: t0 + i * 2e4, day, v: 57, kind: 'bow', string: 'GDAE'[i >> 1], secs: Math.min(15, Math.round((12 + m * 0.8 + g()) * 10) / 10), steady: Math.round(Math.max(20, Math.min(97, 62 + m * 4 + g() * 12 - lapse * 2))) });
    if (n % 2) log.push({ t: t0 + 7e5, day, v: 57, kind: 'shift', id: ['11-13-A', '22-13-D', '13-13-A'][(n >> 1) % 3], minor: false, tonic, travel: false, shifts: Array.from({ length: 10 }, (_, i) => ({ dir: i % 2 ? 'dn' : 'up', travel: false, err: Math.round(g() * (95 - m * 20 + lapse * 3)) })) });
    if (pieces && n > 11) { const miss = (base, k) => Math.round((base - k * 0.06 + g() + lapse / 2) * 10) / 10; log.push({ t: t0 + 8e5, day, v: 57, kind: 'heard', of: 'pieces', step: 'Main piece', piece: 'Accolay concerto', n: 180, miss: miss(17, n), lean: 1, h: [] }); if (!sat) log.push({ t: t0 + 8.5e5, day, v: 57, kind: 'heard', of: 'study', step: 'Études', piece: m === 1 ? 'Kreutzer 2' : 'Kreutzer 8', n: 120, miss: miss(16, n), lean: 1, h: [] }); }
  }
  return { log, history: days.slice().reverse() };
}
