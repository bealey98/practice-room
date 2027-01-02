/* Practice Room: The monthly report's sums: what was practised, the five corners, and the highlights. No screen in here. */
'use strict';
/* Everything comes from the long-term log. The rule throughout: two months are only compared on things that are the same in
   both (the same kind of scale with the same bowing, the same piece, the same string, the same shift). Anything else counts
   towards this month's figure but not towards the change. The old shape is drawn at this month's figure less the change.
   help: { open(skey) -> which notes are open strings, name(skey), key(tonic), type(type) -> in words, plan(date) -> minutes } */
const RP = (() => {
  const MARK_V = 36;   // runs from before this version were marked differently
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, clamp01 = x => Math.max(0, Math.min(1, x)), cap = v => Math.min(50, Math.abs(v));
  const pad = n => String(n).padStart(2, '0'), monthOf = d => d.slice(0, 7), lastDay = m => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo, 0).getDate(); };
  const shiftMonth = (m, by) => { const [y, mo] = m.split('-').map(Number), d = new Date(y, mo - 1 + by, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
  const dayNo = d => Math.round(Date.UTC(...d.split('-').map((x, i) => +x - (i === 1 ? 1 : 0))) / 864e5), dateOf = n => new Date(n * 864e5).toISOString().slice(0, 10), weekday = d => new Date(d + 'T12:00').getDay();
  const fromMiss = c => 100 * clamp01((30 - c) / 25), fromShift = c => 100 * clamp01((50 - c) / 42), NAMES = { scales: 'Scales', tune: 'Intonation', bow: 'Bow control', shift: 'Shifts', time: 'Consistency' };

  // every practised day: the log, then the corrected recent history, then today
  function daysOf(log, history, live) {
    const D = new Map(), put = (date, steps) => { if (date && steps && steps.some(s => s.el > 0 || s.done)) D.set(date, { date, steps, el: steps.reduce((a, s) => a + (s.el || 0), 0) / 60, plan: steps.reduce((a, s) => a + (s.min || 0), 0), done: steps.filter(s => s.done).length }); };
    log.forEach(e => { if (e.kind === 'day') put(e.day, e.steps); if (e.kind === 'dayfix') put(e.date, e.steps); });
    (history || []).forEach(h => put(h.date, h.steps)); if (live) put(live.date, live.steps);
    return D;
  }
  // how much of every day's routine was done, rest days included. A long day can't make up for a missed one.
  function consistency(D, m, upTo, help) {
    const all = [...D.keys()].sort(); if (!all.length) return null;
    const a = Math.max(dayNo(m + '-01'), dayNo(all[0])), b = Math.min(dayNo(`${m}-${pad(lastDay(m))}`), dayNo(upTo)); if (b < a) return null;
    const usual = w => mean([...D.values()].filter(x => weekday(x.date) === w && x.plan).map(x => x.plan)); let did = 0, due = 0;
    for (let n = a; n <= b; n++) { const d = dateOf(n), x = D.get(d), plan = x && x.plan || usual(weekday(d)) || help.plan(d); due += plan; did += x ? Math.min(x.el, plan) : 0; }
    return due ? 100 * did / due : null;
  }

  /* a list of readings { g: what it can be compared with (null: nothing), v: 0-100, w: weight, d: day } */
  const total = L => L.reduce((a, x) => a + x.w, 0), level = L => L.length ? L.reduce((a, x) => a + x.v * x.w, 0) / total(L) : null;
  function change(A, B, least) {
    const by = L => { const o = {}; L.forEach(x => { if (x.g != null) (o[x.g] = o[x.g] || []).push(x); }); return o; }, a = by(A), b = by(B), gs = Object.keys(a).filter(g => b[g]);
    let w = 0, s = 0; gs.forEach(g => { const k = Math.min(total(a[g]), total(b[g])); w += k; s += k * (level(a[g]) - level(b[g])); }); if (!gs.length || w < least) return null;
    // how much it moves about from day to day anyway, so that only a real change gets an arrow
    const se2 = L => { const days = {}; gs.forEach(g => { const m = level(L[g]); L[g].forEach(x => { const q = days[x.d] = days[x.d] || { w: 0, s: 0 }; q.w += x.w; q.s += x.w * (x.v - m); }); }); const r = Object.values(days).map(q => q.s / q.w); return r.length < 2 ? 36 : r.reduce((z, x) => z + x * x, 0) / (r.length - 1) / r.length; };
    return { by: s / w, se: Math.sqrt(se2(a) + se2(b)) };
  }
  const kindOf = e => { const [, type, oct, , pat] = e.skey.split('|'); return [type, oct, pat || '', e.bow || ''].join('|'); };
  const fingered = (e, help) => { const o = help.open(e.skey) || []; return e.dev.map((v, i) => ({ v, i })).filter(x => x.v != null && !o[x.i]); };
  const isRun = e => e.kind === 'run' && e.v >= MARK_V && e.score != null;
  function readings(L, help) {
    const runs = L.filter(isRun), heard = L.filter(e => e.kind === 'heard' && e.n);
    const named = e => ({ g: e.piece ? e.of + ':' + e.piece.trim().toLowerCase() : null, v: fromMiss(e.miss), w: e.n, d: e.day, miss: e.miss });
    return {
      scales: runs.map(e => ({ g: kindOf(e), v: e.score, w: 1, d: e.day })),
      tune: {
        Scales: runs.map(e => { const f = fingered(e, help), miss = mean(f.map(x => cap(x.v))); return { g: kindOf(e), v: fromMiss(miss), w: f.length, d: e.day, miss }; }).filter(x => x.w),
        Pieces: heard.filter(e => e.of === 'pieces').map(named), Études: heard.filter(e => e.of === 'study').map(named)
      },
      bow: L.filter(e => e.kind === 'bow' && e.secs >= 3 && e.steady != null).map(e => ({ g: e.string, v: e.steady / 2 + 50 * Math.min(1, e.secs / 14.7), w: 1, d: e.day, secs: e.secs })),
      shift: L.filter(e => e.kind === 'shift').flatMap(e => (e.shifts || []).filter(q => !q.travel && !e.travel).map(q => ({ g: e.id.split('-').slice(0, 2).join('-'), v: fromShift(Math.abs(q.err)), w: 1, d: e.day, err: Math.abs(q.err) })))
    };
  }
  const LEAST = { scales: 3, tune: 30, bow: 5, shift: 6 };
  function corners(log, D, m, upTo, help) {
    const prev = shiftMonth(m, -1), of = q => log.filter(e => monthOf(e.day) === q), A = readings(of(m), help), B = readings(of(prev), help);
    const make = (id, now, ch, more) => { const by = ch ? Math.round(ch.by) : null, real = ch && Math.abs(ch.by) >= Math.max(4, 1.64 * ch.se); return { id, name: NAMES[id], now: now == null ? null : Math.round(now), by, dir: now == null || !ch ? null : real ? (by > 0 ? 'up' : 'down') : 'same', old: now == null || !ch ? null : Math.max(0, Math.min(100, now - ch.by)), ...more }; };
    const plain = id => { const now = total(A[id]) >= LEAST[id] ? level(A[id]) : null; return make(id, now, now == null ? null : change(A[id], B[id], LEAST[id]), { n: A[id].length }); };
    const parts = Object.entries(A.tune).filter(([, L]) => total(L) >= LEAST.tune).map(([k, L]) => ({ k, now: level(L), miss: L.reduce((a, x) => a + x.miss * x.w, 0) / total(L), ch: change(L, B.tune[k], LEAST.tune), n: total(L) })), both = parts.filter(p => p.ch);
    const tune = make('tune', parts.length ? mean(parts.map(p => p.now)) : null, both.length ? { by: mean(both.map(p => p.ch.by)), se: Math.sqrt(both.reduce((a, p) => a + p.ch.se ** 2, 0)) / both.length } : null, { parts: parts.map(p => ({ name: p.k, miss: p.miss, n: p.n, compared: !!p.ch })) });
    const t1 = consistency(D, m, upTo, help), t0 = consistency(D, prev, upTo, help);
    return [plain('scales'), tune, plain('bow'), plain('shift'), make('time', t1, t1 == null || t0 == null ? null : { by: t1 - t0, se: 3.6 })];   // (a day either way isn't a change: 6 points or more is)
  }

  /* ---- highlights: each { id, sort: 'work' | 'moment', label, head, text, gold?, ... } ---- */
  const MILES = [10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 600, 750, 1000, 1250, 1500, 2000, 2500, 3000];
  const nice = d => new Date(d + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), wd = d => new Date(d + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long' });
  const hours = min => min < 60 ? Math.round(min) + ' minutes' : Math.round(min / 60) === 1 ? '1 hour' : Math.round(min / 60) + ' hours', times = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  // the best run of a month, and the scale that came on most in ten days or less (also decides which recordings to keep)
  function pickRuns(log, m) {
    const runs = log.filter(e => isRun(e) && monthOf(e.day) === m).sort((a, b) => a.t - b.t), best = runs.reduce((a, e) => !a || e.score >= a.score ? e : a, null), first = {}; let rise = null;
    for (const e of runs) { const a = first[e.skey + '|' + (e.bow || '')] = first[e.skey + '|' + (e.bow || '')] || e; if (a !== e && a.day !== e.day && dayNo(e.day) - dayNo(a.day) <= 10 && e.score - a.score >= 10 && (!rise || e.score - a.score > rise.to.score - rise.from.score)) rise = { from: a, to: e }; }
    return { best, rise };
  }
  function highlights(log, D, m, C, help) {
    const out = [], add = x => out.push(x), E = log.filter(e => monthOf(e.day) === m), before = log.filter(e => monthOf(e.day) < m), days = [...D.values()].filter(x => monthOf(x.date) === m).sort((a, b) => a.date < b.date ? -1 : 1), runs = E.filter(isRun).sort((a, b) => a.t - b.t), old = before.filter(isRun);
    /* the work: nothing here depends on how it sounded */
    { // back after the hardest day of scales
      const by = {}; runs.forEach(e => (by[e.day] = by[e.day] || []).push(e.score)); const avg = mean(runs.map(e => e.score));
      const low = Object.entries(by).filter(([d, s]) => s.length >= 3 && avg - mean(s) >= 5 && days.some(x => dayNo(x.date) > dayNo(d) && dayNo(x.date) - dayNo(d) <= 2 && x.el >= 15)).sort((a, b) => mean(a[1]) - mean(b[1]))[0];
      if (low) { const nx = days.find(x => x.date > low[0]); add({ id: 'back', sort: 'work', label: 'You came back', head: nice(low[0]), text: `Your hardest day of scales this month. On ${wd(nx.date)} you were back for ${nx.el >= nx.plan * 0.95 ? 'the full routine' : hours(nx.el)}.` }); }
    }
    { // what got the most work: a named piece if there is one, otherwise a section
      const p = {}; E.filter(e => e.kind === 'heard' && e.piece).forEach(e => (p[e.piece.trim()] = p[e.piece.trim()] || new Set()).add(e.day)); const top = Object.entries(p).sort((a, b) => b[1].size - a[1].size)[0];
      const s = {}; days.forEach(x => x.steps.forEach(q => { if (q.el >= 60) { const r = s[q.name] = s[q.name] || { el: 0, n: 0 }; r.el += q.el / 60; r.n++; } })); const sec = Object.entries(s).sort((a, b) => b[1].el - a[1].el)[0];
      if (top && top[1].size >= 5) add({ id: 'stuck', sort: 'work', label: 'Stuck with it', head: top[0], text: `You worked on it on ${times(top[1].size, 'day')} this month.` });
      else if (sec && sec[1].n >= 3) add({ id: 'stuck', sort: 'work', label: 'Most of your time', head: sec[0], text: `${hours(sec[1].el)[0].toUpperCase() + hours(sec[1].el).slice(1)} over ${times(sec[1].n, 'day')}.` });
    }
    { // hours in all
      const sum = L => L.reduce((a, x) => a + x.el, 0) / 60, was = sum([...D.values()].filter(x => monthOf(x.date) < m)), mile = MILES.filter(h => h > was && h <= was + sum(days)).pop();
      if (mile) { let t = was, at = null; for (const x of days) { t += x.el / 60; if (t >= mile) { at = x.date; break; } } if (at) add({ id: 'mile', sort: 'work', label: 'Milestone', head: mile + ' hours', text: `Passed on ${nice(at)}, counting everything since the app began.` }); }
    }
    { let n = 0, best = null, a = null; days.forEach((x, i) => { if (i && dayNo(x.date) - dayNo(days[i - 1].date) === 1) n++; else { n = 1; a = x.date; } if (!best || n > best.n) best = { n, a, b: x.date }; }); if (best && best.n >= 4) add({ id: 'row', sort: 'work', label: 'Day after day', head: `${best.n} days in a row`, text: `${nice(best.a)} to ${nice(best.b)}.` }); }
    { const full = days.filter(x => x.plan && x.el >= x.plan * 0.95).length; if (full >= 3) add({ id: 'full', sort: 'work', label: 'The whole routine', head: times(full, 'full day'), text: 'Days when you did all the time you’d planned, or more.' }); }
    { const n = E.filter(e => e.kind === 'check').length; if (n >= 5) add({ id: 'checks', sort: 'work', label: 'Slow and careful', head: times(n, 'Check run'), text: 'One note at a time, until each was in tune.' }); }
    /* the moments: what was true of whole weeks and months comes first, single runs last and few */
    const inL = readings(E, help), lastM = readings(log.filter(e => monthOf(e.day) === shiftMonth(m, -1)), help);
    { const c = C.filter(x => x.dir === 'up' && x.id !== 'time').sort((a, b) => b.by - a.by)[0]; if (c) add({ id: 'corner', sort: 'moment', label: 'Most improved', head: c.name, big: '+' + c.by, text: 'Over the whole month, and more than your usual ups and downs.' }); }
    { // a key, from its first two days to its last two, on the same kinds of scale
      const K = {}; runs.forEach(e => { const t = e.skey.split('|')[0]; (K[t] = K[t] || []).push({ g: kindOf(e), v: e.score, w: 1, d: e.day }); }); let top = null;
      for (const [t, L] of Object.entries(K)) { const d = [...new Set(L.map(x => x.d))].sort(); if (d.length < 4) continue; const a = L.filter(x => d.indexOf(x.d) < 2), b = L.filter(x => d.indexOf(x.d) >= d.length - 2), ch = change(b, a, 3); if (!ch || ch.by < 4) continue; const to = level(b.filter(x => a.some(y => y.g === x.g))); if (!top || ch.by > top.by) top = { t, by: ch.by, to, n: d.length }; }
      if (top) add({ id: 'key', sort: 'moment', label: 'Getting to know a key', head: help.key(top.t), from: Math.round(top.to - top.by) + '%', big: Math.round(top.to) + '%', text: `Your average mark in your first two days on it against your last two, over ${top.n} days.` });
    }
    { // a piece, its first days against its latest
      const P = {}; E.filter(e => e.kind === 'heard' && e.piece && e.n).forEach(e => { const k = e.of + ':' + e.piece.trim(), q = P[k] = P[k] || {}; (q[e.day] = q[e.day] || []).push(e); }); let top = null;
      const miss = L => { const a = L.flat(); return a.reduce((x, e) => x + e.miss * e.n, 0) / a.reduce((x, e) => x + e.n, 0); };
      for (const [k, q] of Object.entries(P)) { const d = Object.keys(q).sort(); if (d.length < 6) continue; const a = miss(d.slice(0, 3).map(x => q[x])), b = miss(d.slice(-3).map(x => q[x])); if (a - b >= 1.5 && (!top || a - b > top.a - top.b)) top = { k, a, b }; }
      if (top) add({ id: 'piece', sort: 'moment', label: 'Cleaner and cleaner', head: top.k.slice(top.k.indexOf(':') + 1), from: Math.round(top.a) + '¢', big: Math.round(top.b) + '¢', text: 'How far held notes were from true, on average: your first three days on it this month against your last three.' });
    }
    { // the kind of scale that went best all month
      const T = {}; runs.forEach(e => (T[e.skey.split('|')[1]] = T[e.skey.split('|')[1]] || []).push(e)); const L = Object.entries(T).filter(([, x]) => x.length >= 6).map(([t, x]) => ({ t, n: x.length, v: mean(x.map(e => e.score)), k: new Set(x.map(e => e.skey.split('|')[0])).size })).sort((a, b) => b.v - a.v);
      if (L.length > 1 && L[0].v >= 60) add({ id: 'suit', sort: 'moment', label: 'Your strongest suit', head: help.type(L[0].t), big: Math.round(L[0].v) + '%', unit: 'on average', text: `Across ${times(L[0].n, 'run')}${L[0].k > 1 ? ` in ${L[0].k} keys` : ''}.` });
    }
    { // every note heard
      let n = 0, ok = 0; runs.forEach(e => fingered(e, help).forEach(x => { n++; if (Math.abs(x.v) <= 10) ok++; })); E.filter(e => e.kind === 'heard' && e.h && e.h.length).forEach(e => { n += e.n; ok += (e.h[0] || 0) + (e.h[1] || 0); });
      if (ok >= 200) add({ id: 'notes', sort: 'moment', label: 'Note by note', head: 'Landed within 10¢', big: ok.toLocaleString('en-GB'), unit: 'notes', text: `Out of ${n.toLocaleString('en-GB')} measured in scales, pieces and études: ${Math.round(100 * ok / n)}%.` });
    }
    { const L = inL.shift, ok = L.filter(x => x.err <= 15).length; if (L.length >= 30 && ok / L.length >= 0.5) add({ id: 'shifts', sort: 'moment', label: 'Shifting', head: 'Landed within 15¢', big: Math.round(100 * ok / L.length) + '%', unit: 'of shifts', text: `${ok} of ${L.length} over ${times(new Set(L.map(x => x.d)).size, 'shifting day')}.` }); }
    { const a = mean(inL.bow.map(x => x.secs)), b = mean(lastM.bow.map(x => x.secs)); if (inL.bow.length >= 20 && lastM.bow.length >= 20 && a - b >= 0.4) add({ id: 'bows', sort: 'moment', label: 'Longer bows', head: 'Your average long bow', from: b.toFixed(1) + ' s', big: a.toFixed(1) + ' s', text: `Last month against this one, over ${inL.bow.length} bows.` }); }
    { // firsts, since the app began keeping score
      const L = [], had = new Set(old.filter(e => e.grade === 'Distinction').map(e => e.skey.split('|')[1])), new1 = {}; runs.filter(e => e.grade === 'Distinction').forEach(e => { const t = e.skey.split('|')[1]; if (!had.has(t) && !new1[t]) { new1[t] = 1; L.push(`Distinction in ${help.name(e.skey)}`); } });
      const four = X => { const d = {}; X.filter(e => e.kind === 'bow' && e.secs >= 14.7).forEach(e => (d[e.day] = d[e.day] || new Set()).add(e.string)); return Object.values(d).some(s => s.size === 4); }; if (four(E) && !four(before)) L.push('A full 15-second bow on all four strings in one day');
      if (L.length) add({ id: 'firsts', sort: 'moment', label: L.length > 1 ? 'Firsts' : 'A first', list: L.slice(0, 3), text: '' });
    }
    // the only two about a single run, for hearing yourself back
    const { best, rise } = pickRuns(log, m), run = e => ({ t: e.t, skey: e.skey, score: e.score, dev: e.dev, day: e.day });
    if (rise) add({ id: 'rise', sort: 'moment', label: 'Hear the difference', head: help.name(rise.from.skey), from: rise.from.score + '%', big: rise.to.score + '%', text: `From ${nice(rise.from.day)} to ${nice(rise.to.day)}.`, runs: [run(rise.from), run(rise.to)] });
    if (best && best.score >= 60) { const was = Math.max(-1, ...old.map(e => e.score)); add({ id: 'run', sort: 'moment', label: 'One to listen back to', head: help.name(best.skey), big: best.score + '%', unit: best.grade === 'Fail' ? '' : best.grade, text: nice(best.day), gold: was >= 0 && best.score > was, runs: [run(best)] }); }
    return out;
  }

  function report(log, m, o) {
    const help = o.help, D = daysOf(log, o.history, o.live), prev = shiftMonth(m, -1), all = [...D.keys()].sort(), days = all.filter(d => monthOf(d) === m).map(d => D.get(d)), E = log.filter(e => monthOf(e.day) === m), C = corners(log, D, m, o.upTo, help), R = readings(E, help), T = Object.values(R.tune).flat();
    const sound = C.filter(c => c.id !== 'time'), falls = sound.filter(c => c.dir === 'down').length, ups = sound.filter(c => c.dir === 'up').length, sec = {}; days.forEach(x => x.steps.forEach(s => { sec[s.name] = (sec[s.name] || 0) + (s.el || 0) / 3600; }));
    return {
      m, prev, from: all[0] || null, hasPrev: all.some(d => monthOf(d) === prev), days: days.length, mins: days.reduce((a, x) => a + x.el, 0), sections: days.reduce((a, x) => a + x.done, 0),
      cal: Array.from({ length: lastDay(m) }, (_, i) => { const x = D.get(`${m}-${pad(i + 1)}`); return x ? Math.max(0.05, clamp01(x.plan ? x.el / x.plan : 1)) : 0; }), lead0: (weekday(m + '-01') + 6) % 7,
      corners: C, rough: falls >= 2 && !ups,
      n: { miss: T.length ? T.reduce((a, x) => a + x.miss * x.w, 0) / total(T) : null, dist: E.filter(e => isRun(e) && e.grade === 'Distinction').length, bows: R.bow.filter(x => x.secs >= 14.7).length, shifts: R.shift.filter(x => x.err <= 15).length, runs: E.filter(isRun).length, checks: E.filter(e => e.kind === 'check').length, keys: new Set(E.filter(e => isRun(e) && e.skey.split('|')[1] === 'major').map(e => e.skey.split('|')[0])).size, top: Object.entries(sec).sort((a, b) => b[1] - a[1])[0] || null },
      high: highlights(log, D, m, C, help)
    };
  }
  return { report, pickRuns, daysOf, consistency, change, level, shiftMonth, lastDay, monthOf, nice, MARK_V };
})();
