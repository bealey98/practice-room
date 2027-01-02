/* Practice Room: The monthly report: its front page, the highlights, and when it's offered. */
'use strict';
const reportHelp = (() => {
  const C = {}, D = skey => { if (!(skey in C)) { try { const [t, type, o, s, pat] = skey.split('|'); C[skey] = getScale(t, type, +o, s === 'null' || s === '' ? null : isNaN(+s) ? s : +s, pat || null); } catch (e) { C[skey] = null; } } return C[skey]; };
  return {
    open: k => { const d = D(k); return d ? d.notes.map((_, i) => isOpen(d, i)) : []; },
    note: (k, i) => { const d = D(k), n = d && d.notes[i], st = d && d.chosen.result.states[i]; return n ? noteName(n) + (st ? ` on the ${S.STRINGS[st.s]} string` : '') : 'One note'; },
    name: k => { const [t, type, o, , pat] = k.split('|'); return `${S.prettyName(t)} ${typeLabel(type)}${pat ? ', ' + S.VARIATIONS[pat].label.toLowerCase() : `, ${['', 'one octave', 'two octaves', 'three octaves'][+o] || o + ' octaves'}`}`; },
    plan: date => { const w = new Date(date + 'T12:00').getDay(), x = state.sessions.find(q => q.days.includes(w) && q.steps.length) || mainSess(); return dayTotal(x.steps); },
    reset: () => { for (const k in C) delete C[k]; }
  };
})();
const monthName = m => new Date(m + '-15T12:00').toLocaleDateString('en-GB', { month: 'long' });
const todayRec = () => ({ date: state.day.date, steps: state.steps.map(s => ({ name: s.name, min: s.min, el: Math.round(elapsed(s)), done: !!prog(s.id).done })) });
const monthEnds = d => +d.slice(8) === RP.lastDay(RP.monthOf(d));
async function makeReport(m) {
  const log = await dbAll('log').catch(() => []), d = state.day.date, started = todayRec().steps.some(s => s.el > 0);
  reportHelp.reset();
  // today only counts towards Consistency once it's finished, so a day just begun doesn't look like a missed one
  const upTo = state.day.finished || RP.monthOf(d) !== m ? d : (x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`)(new Date(new Date(d + 'T12:00').getTime() - 864e5));
  return { log, r: RP.report(log, m, { history: state.history, live: started ? todayRec() : null, upTo, help: reportHelp }) };
}
// a finished month whose report hasn't been opened: the one just ended, or this one once its last day's practice is done
function reportDue() {
  const d = state.day.date, m = monthEnds(d) && state.day.finished ? RP.monthOf(d) : RP.shiftMonth(RP.monthOf(d), -1), seen = state.reports = state.reports || { '2026-12': 1 };
  return !seen[m] && (RP.monthOf(d) === m || state.history.some(h => RP.monthOf(h.date) === m)) ? m : null;
}
const reportButton = () => { const m = reportDue(); return m ? `<button class="primary rp-ready" data-report="${m}">Your ${monthName(m)} report is ready ›</button>` : ''; };
function bindReport(root) { const b = $('[data-report]', root); if (b) b.onclick = () => { rpAt = { m: b.dataset.report, page: 'front', i: 0 }; go('report'); }; }

let rpAt = null;   // which month and page
const RP_CORNERS = ['scales', 'tune', 'bow', 'shift', 'time'];
function radarSvg(r) {
  const R = 196, N = 5, pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / N; return [Math.cos(a) * R * v / 100, Math.sin(a) * R * v / 100].map(x => +x.toFixed(1)); }, C = RP_CORNERS.map(id => r.corners.find(c => c.id === id));
  const ring = k => `<path class="rg${k === 100 ? ' o' : ''}" d="M${C.map((_, i) => pt(i, k).join(' ')).join('L')}Z"/>`;
  // a shape with a corner missing is drawn as the sides it does have
  const shape = (v, cls) => v.every(x => x != null) ? `<path class="${cls}" d="M${v.map((x, i) => pt(i, x).join(' ')).join('L')}Z"/>` : v.map((x, i) => { const y = v[(i + 1) % N]; return x != null && y != null ? `<path class="${cls} part" d="M${pt(i, x).join(' ')}L${pt((i + 1) % N, y).join(' ')}"/>` : ''; }).join('');
  const now = C.map(c => c.now), old = C.map(c => c.old), sign = c => c.dir === 'up' ? `<tspan class="up" dx="10">▲ ${c.by}</tspan>` : c.dir === 'down' ? `<tspan class="lo" dx="10">${-c.by} lower</tspan>` : c.dir === 'same' ? '<tspan class="lo" dx="10">steady</tspan>' : '';
  const said = C.map(c => `${c.name} ${c.now == null ? 'not enough yet' : c.now}${c.dir === 'up' ? `, up ${c.by}` : c.dir === 'down' ? `, ${-c.by} lower` : c.dir ? ', steady' : ''}`).join('; ');
  return `<svg class="rp-radar" viewBox="-350 -276 700 500" role="group" aria-label="${said}">${[25, 50, 75, 100].reverse().map(ring).join('')}${C.map((_, i) => `<path class="rg" d="M0 0L${pt(i, 100).join(' ')}"/>`).join('')}
    ${shape(old, 'old')}${old.map((v, i) => v != null && (old[(i + 1) % N] == null && old[(i + N - 1) % N] == null) ? `<circle class="oldd" cx="${pt(i, v)[0]}" cy="${pt(i, v)[1]}" r="5"/>` : '').join('')}${shape(now, 'now')}${now.map((v, i) => v == null ? '' : `<circle class="nowd" cx="${pt(i, v)[0]}" cy="${pt(i, v)[1]}" r="6.5"/>`).join('')}
    ${C.map((c, i) => { const [x, y] = pt(i, 100 * (R + 20) / R), an = i === 0 ? 'middle' : i < 3 ? 'start' : 'end', y0 = i === 0 ? y - 34 : i === 2 || i === 3 ? y + 18 : y - 8; return `<g class="rl" data-c="${c.id}" role="button" tabindex="0" aria-label="${c.name}: what this is made of"><rect x="${i === 0 ? -95 : i < 3 ? x - 8 : x - 172}" y="${y0 - 22}" width="${i === 0 ? 190 : 180}" height="60" fill="transparent"/><text x="${x}" y="${y0}" text-anchor="${an}" class="ln">${c.name}</text>${c.now == null ? `<text x="${x}" y="${y0 + 25}" text-anchor="${an}" class="lo">not enough yet</text>` : `<text x="${x}" y="${y0 + 29}" text-anchor="${an}" class="lv">${c.now}${sign(c)}</text>`}</g>`; }).join('')}</svg>`;
}
// what a corner is made of
function cornerSheet(c, r) {
  const sh = $('#sheet'), P = monthName(r.prev); sh.className = 'sheet center'; sh.hidden = false;
  const what = { scales: `The average mark of your full scale and arpeggio runs${c.n ? `: ${c.n} this month` : ''}.`, tune: 'How close held notes came to true, with pieces, études and scales counting equally. Open strings are left out.', bow: `Long bows: half for how steady they were, half for how close they came to 15 seconds${c.n ? `. ${c.n} this month` : ''}.`, shift: `How close each shift landed in the shifting section${c.n ? `: ${c.n} landings this month` : ''}. The listening for shifts is still provisional.`, time: 'How much of your routine you did, counting every day of the month. Only time matters here, never how it sounded.' }[c.id];
  const parts = c.parts && c.parts.length ? `<ul class="rp-parts">${c.parts.map(p => `<li><span>${p.name}</span><b>${p.miss.toFixed(0)}¢ off</b><span class="muted small">${p.n.toLocaleString('en-GB')} notes${p.compared || !r.hasPrev ? '' : `, nothing the same in ${P} to compare`}</span></li>`).join('')}</ul>` : '';
  const same = { scales: 'the same kinds of scale with the same bowing', tune: 'the same kinds of scale, and the pieces and études you were also playing then', bow: 'the same strings', shift: 'the same shifts', time: 'the whole of each month' }[c.id];
  const cmp = c.now == null ? 'There isn’t enough to go on this month.' : !c.dir ? (r.hasPrev ? `There was nothing the same in ${P} to compare it with fairly, so the old shape leaves this corner out.` : 'This is the first month, so there’s nothing to compare it with yet.') : `Compared with ${P} on ${same}: ${c.dir === 'up' ? `up ${c.by}` : c.dir === 'down' ? `${-c.by} lower` : 'about the same (within your usual ups and downs)'}.`;
  sh.innerHTML = `<div class="box" role="dialog" aria-label="${c.name}"><b style="font-size:22px">${c.name}${c.now == null ? '' : ' ' + c.now}</b><p>${what}</p>${parts}<p class="muted">${cmp}</p><button class="primary" data-first id="rp-ok">OK</button></div>`;
  $('#rp-ok').onclick = () => { sh.hidden = true; }; sh.onclick = e => { if (e.target === sh) sh.hidden = true; };
}
const noteDots = dev => { const n = dev.length, w = 460, h = 130, ok = dev.filter(v => v != null && Math.abs(v) <= 12).length; return { ok, n, svg: `<svg class="rp-dots" viewBox="0 0 ${w} ${h}" role="img" aria-label="${ok} of ${n} notes in tune"><rect x="0" y="${h / 2 - 15.6}" width="${w}" height="31.2" rx="6"/><path d="M0 ${h / 2}H${w}"/>${dev.map((v, i) => v == null ? '' : `<circle class="${Math.abs(v) <= 12 ? '' : 'x'}" cx="${(12 + i * (w - 24) / Math.max(1, n - 1)).toFixed(1)}" cy="${(h / 2 - clamp(v, -44, 44) * 1.3).toFixed(1)}" r="${n > 50 ? 4 : 5.5}"/>`).join('')}</svg>` }; };
const MEDAL = '<svg class="rp-medal" viewBox="-26 -36 52 64" role="img" aria-label="Gold: your best ever"><path d="M-12 -36L-3 -36L4 -12L-6 -10Z" fill="#1d6b4c"/><path d="M12 -36L3 -36L-4 -12L6 -10Z" fill="#2f8a66"/><circle r="20" cy="6" fill="#c99a22"/><circle r="15" cy="6" fill="none" stroke="#8a6410" stroke-width="1.5"/></svg>';
const highBody = (h, full) => `${h.gold ? MEDAL : ''}<div class="lab">${h.label}</div>${h.head ? `<div class="hd">${esc(h.head)}</div>` : ''}${h.big ? `<div class="bg">${h.from ? `<span>${h.from}</span><i aria-hidden="true">→</i><span class="vh">to</span>` : ''}<b>${h.big}</b>${h.unit ? `<em>${h.unit}</em>` : ''}</div>` : ''}${h.dots ? `<div class="od" aria-hidden="true">${h.dots.map(k => `<i class="${k ? '' : 'x'}"></i>`).join('')}</div>` : ''}${h.list ? `<ul>${h.list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${h.text && !(full && h.runs) ? `<div class="tx">${esc(h.text)}</div>` : ''}`;

function vReport(c) {
  const thisM = RP.monthOf(state.day.date); if (!rpAt) rpAt = { m: reportDue() || thisM, page: 'front', i: 0 };
  let r = null, clips = [], player = null, dead = false;
  const stop = () => { if (player) { player.pause(); URL.revokeObjectURL(player.src); player = null; $$('[data-clip]', c).forEach(b => { b.textContent = '▶ Play it back'; }); } };
  cleanup.push(() => { dead = true; stop(); });
  const clipOf = x => clips.find(k => k.meta.kind === 'run' && k.meta.skey === x.skey && k.meta.result && k.meta.result.score === x.score && Math.abs(k.t - x.t) < 120e3);
  const load = async () => {
    c.innerHTML = '<div class="rp"><p class="muted">Adding it up…</p></div>'; const m = rpAt.m, x = await makeReport(m); try { clips = await dbAll('clips'); } catch (e) { clips = []; }
    if (dead || rpAt.m !== m) return; r = x.r;
    const over = m < thisM || monthEnds(state.day.date) && state.day.finished; if (over) { reportDue(); if (!state.reports[m]) { state.reports[m] = 1; save(); } }
    r.over = over; draw();
  };
  const draw = () => {
    stop(); const M = monthName(r.m), work = r.high.filter(h => h.sort === 'work'), mom = r.high.filter(h => h.sort === 'moment');
    const wall = [...work.slice(0, 3), ...mom.slice(0, 3)], all = [...wall, ...work.slice(3), ...mom.slice(3)];
    const playB = x => clipOf(x) ? `<button data-clip="${clipOf(x).id}">▶ Play it back</button>` : '';
    if (rpAt.page === 'front') {
      const best = r.rough ? [[r.n.top ? Math.round(r.n.top[1]) + ' h' : null, r.n.top ? 'on ' + esc(r.n.top[0].toLowerCase()) : ''], [r.n.keys, r.n.keys === 1 ? 'key worked on' : 'keys worked on'], [r.n.checks, 'Check runs'], [r.n.bows, 'full 15-second bows']] : [[r.n.miss == null ? null : Math.round(r.n.miss) + '¢', 'average miss'], [r.n.dist, r.n.dist === 1 ? 'Distinction' : 'Distinctions'], [r.n.bows, 'full 15-second bows'], [r.n.shifts, 'shifts within 15¢']];
      const lead = !r.days ? 'Nothing logged yet' : !r.over ? `${r.days} day${r.days > 1 ? 's' : ''} so far` : r.rough ? 'A tougher month, and you kept turning up' : `${r.days} day${r.days > 1 ? 's' : ''} of practice`, from = r.from && RP.monthOf(r.from) === r.prev && +r.from.slice(8) > 1 ? ` (from the ${+r.from.slice(8)}${({ 1: 'st', 2: 'nd', 3: 'rd' })[+r.from.slice(8) % 10 * (Math.floor(+r.from.slice(8) / 10) !== 1)] || 'th'})` : '';
      const older = r.from && RP.monthOf(r.from) < r.m, newer = r.m < thisM, anyOld = r.corners.some(x => x.old != null);
      c.innerHTML = `<div class="rp"><div class="rp-h"><h1>${M}${r.over ? ' report' : ' so far'}</h1><span class="row">${older ? `<button data-m="${r.prev}">‹ ${monthName(r.prev)}</button>` : ''}${newer ? `<button data-m="${RP.shiftMonth(r.m, 1)}">${monthName(RP.shiftMonth(r.m, 1))} ›</button>` : ''}${all.length ? '<button class="primary" id="rp-hi">Highlights ›</button>' : ''}</span></div>
        <div class="rp-f"><section class="rp-card rp-in"><div class="lab">What you put in</div><h2>${lead}</h2>
          <div class="rp-n"><div><b>${r.days}</b>day${r.days === 1 ? '' : 's'}</div><div><b>${r.mins >= 600 ? Math.round(r.mins / 60) + ' h' : fmtMin(Math.round(r.mins)).replace(/ ?min(utes)?$/, 'm')}</b>practised</div><div><b>${r.sections}</b>sections finished</div></div>
          <div class="rp-cal" role="img" aria-label="${r.days} of ${r.cal.length} days practised">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<span>${x}</span>`).join('')}${'<span></span>'.repeat(r.lead0)}${r.cal.map((v, i) => `<i class="${v ? 'on' : ''}${v > 0.5 ? ' dk' : ''}" style="--v:${Math.round(22 + v * 78)}%">${i + 1}</i>`).join('')}</div><div class="muted small">Darker means more of the day’s routine</div></section>
        <section class="rp-out"><div class="lab">How it sounded</div>${radarSvg(r)}<div class="rp-key"><span><i></i>${M}</span>${anyOld ? `<span><i class="o"></i>${monthName(r.prev)}${from}</span>` : `<span class="muted">${r.hasPrev ? `Nothing in ${monthName(r.prev)} to compare with yet` : 'The first month, so nothing to compare with yet'}</span>`}</div>
          <div class="rp-b">${best.filter(x => x[0]).map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('')}</div></section></div></div>`;
      const g = $('#rp-hi', c); if (g) g.onclick = () => { rpAt.page = 'high'; draw(); };
      $$('[data-m]', c).forEach(b => b.onclick = () => { rpAt = { m: b.dataset.m, page: 'front', i: 0 }; load(); });
      $$('[data-c]', c).forEach(g2 => { const f = () => cornerSheet(r.corners.find(x => x.id === g2.dataset.c), r); g2.onclick = f; g2.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } }; });
    } else if (rpAt.page === 'high') {
      const sect = (t, L) => L.length ? `<h2>${t}</h2><div class="rp-w" style="--n:${L.length}">${L.map(h => `<button class="rp-card hi" data-i="${all.indexOf(h)}">${highBody(h)}</button>`).join('')}</div>` : '';
      c.innerHTML = `<div class="rp hi"><div class="rp-h"><h1>${M} highlights</h1><span class="row">${all.length > wall.length ? `<button data-i="${wall.length}">${all.length - wall.length} more ›</button>` : ''}<button id="rp-bk">‹ Report</button></span></div>${sect('The work', work.slice(0, 3))}${sect('The moments', mom.slice(0, 3))}</div>`;
      $('#rp-bk', c).onclick = () => { rpAt.page = 'front'; draw(); }; $$('[data-i]', c).forEach(b => b.onclick = () => { rpAt.page = 'one'; rpAt.i = +b.dataset.i; draw(); });
    } else {
      const i = rpAt.i = clamp(rpAt.i, 0, all.length - 1), h = all[i];
      const runs = h.runs ? `<div class="rp-runs n${h.runs.length}">${h.runs.map(x => { const q = noteDots(x.dev); return `<div class="rp-card"><div class="rr"><span>${RP.nice(x.day)}</span>${h.runs.length > 1 ? `<b>${x.score}%</b>` : ''}</div>${q.svg}<div class="muted small">Each dot is a note: ${q.ok} of ${q.n} in the green</div>${playB(x)}</div>`; }).join('')}</div>` : '';
      c.innerHTML = `<div class="rp one"><div class="rp-h"><h1>${M} highlights</h1><span class="row"><button id="rp-bk">‹ All of them</button></span></div><div class="rp-one">${highBody(h, true)}${runs}</div>
        <div class="rp-nav"><button id="rp-p" ${i ? '' : 'disabled'}>‹ Back</button><span>${i + 1} of ${all.length}</span><button class="primary" id="rp-nx">${i < all.length - 1 ? 'Next ›' : 'Done'}</button></div></div>`;
      $('#rp-bk', c).onclick = () => { rpAt.page = 'high'; draw(); }; $('#rp-p', c).onclick = () => { rpAt.i--; draw(); }; $('#rp-nx', c).onclick = () => { if (i < all.length - 1) rpAt.i++; else rpAt.page = 'high'; draw(); };
      $$('[data-clip]', c).forEach(b => b.onclick = () => { const on = player && player.dataset.id === b.dataset.clip; stop(); if (on) return; const k = clips.find(x => x.id === +b.dataset.clip); player = new Audio(URL.createObjectURL(k.blob)); player.dataset.id = b.dataset.clip; player.onended = stop; player.play().then(() => { b.textContent = '■ Stop'; }).catch(() => { stop(); toast('Playback failed'); }); });
    }
    c.scrollTop = 0;
  };
  load();
}

/* ---- recordings for "Play it back": made of every timed run, and nearly all thrown away again ---- */
// This month: the first and the best of each scale. Months gone by: only the ones in the report's highlights.
async function tidyRunClips() {
  const all = (await dbAll('clips')).filter(x => x.meta.auto && x.meta.result), now = dayKey().slice(0, 7), keep = new Set(), by = {}, log = all.some(x => x.meta.day.slice(0, 7) < now) ? await dbAll('log') : null;
  all.forEach(x => { const m = x.meta.day.slice(0, 7); (by[m] = by[m] || []).push(x); });
  for (const [m, L] of Object.entries(by)) {
    L.sort((a, b) => a.t - b.t);
    if (m >= now) { const g = {}; L.forEach(x => { const k = x.meta.skey + '|' + (x.meta.bow || ''), q = g[k] = g[k] || { a: x, b: x }; if (x.meta.result.score >= q.b.meta.result.score) q.b = x; }); Object.values(g).forEach(q => { keep.add(q.a.id); keep.add(q.b.id); }); continue; }
    const p = RP.pickRuns(log, m); [p.best, p.rise && p.rise.from, p.rise && p.rise.to].filter(Boolean).forEach(e => { const x = L.find(k => k.meta.skey === e.skey && k.meta.result.score === e.score && Math.abs(k.t - e.t) < 120e3); if (x) keep.add(x.id); });
  }
  for (const x of all) if (!keep.has(x.id)) await dbDo('clips', 'readwrite', s => s.delete(x.id));
}
