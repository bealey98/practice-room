/* Practice Room: Setting section times by hand, for today and for days already gone. */
'use strict';
/* ================= section times ================= */
/* One sheet with every section of a day: its minutes and whether it was done. Nothing is kept until Save, and arrows go
   back through earlier days. day: 0 is today, 1 the last day before it with anything recorded, and so on. focus: a
   section of today to start on. */
function openTimes(day = 0, focus = null) {
  const sh = $('#sheet'), draft = {};   // draft[day][row] = { el, done }: only what was changed
  const rowsOf = n => (n ? state.history[n - 1].steps.map(x => ({ name: x.name, min: x.min, el: x.el || 0, done: !!x.done }))
    : state.steps.map(x => ({ id: x.id, name: x.name, min: x.min, el: elapsed(x), done: prog(x.id).done })));
  const now = n => rowsOf(n).map((r, i) => ({ ...r, ...((draft[n] || {})[i] || {}) }));
  const title = n => { if (!n) return 'Today'; const h = state.history[n - 1]; return new Date(h.date + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); };
  const total = () => fmtMin(Math.round(now(day).reduce((a, r) => a + r.el, 0) / 60));
  const close = () => { sh.hidden = true; };
  const change = (i, o) => { const d = draft[day] = draft[day] || {}; d[i] = { ...d[i], ...o }; $('#ti-sum', sh).textContent = total(); $('#ti-ok', sh).disabled = false; };
  const draw = () => {
    const R = now(day), some = Object.keys(draft).length > 0;
    sh.className = 'sheet center'; sh.innerHTML = `<div class="box times" role="dialog" aria-label="Section times">
      <div class="row ti-h"><button class="icon ghost" id="ti-old" aria-label="Earlier day" ${day < state.history.length ? '' : 'disabled'}>${I.back}</button>
        <div class="grow"><b>${esc(title(day))}</b><div class="muted small"><span id="ti-sum">${total()}</span> practised</div></div>
        <button class="icon ghost ti-new" id="ti-new" aria-label="Later day" ${day ? '' : 'disabled'}>${I.back}</button></div>
      <div class="ti-list">${R.map((r, i) => `<div class="ti-r" data-i="${i}"><button class="ti-done ${r.done ? 'on' : ''}" aria-pressed="${r.done}" aria-label="${esc(r.name)} done">✓</button>
        <span class="ti-n">${esc(r.name)}</span><button class="ti-b" data-d="-1" aria-label="A minute less for ${esc(r.name)}">−</button><input type="number" inputmode="numeric" min="0" max="600" value="${Math.floor(r.el / 60)}" aria-label="Minutes for ${esc(r.name)}"><button class="ti-b" data-d="1" aria-label="A minute more for ${esc(r.name)}">+</button><span class="muted small ti-of">of ${r.min} min</span></div>`).join('')}</div>
      <div class="row"><button class="primary grow" id="ti-ok" ${some ? '' : 'disabled'}>Save</button><button class="ghost" id="ti-no">Cancel</button></div></div>`;
    $$('.ti-r', sh).forEach(row => {
      const i = +row.dataset.i, inp = $('input', row), put = m => { m = clamp(m, 0, 600); inp.value = m; change(i, { el: m * 60 }); };
      $$('.ti-b', row).forEach(b => b.onclick = () => put((Math.floor(+inp.value) || 0) + +b.dataset.d));
      inp.onfocus = () => inp.select(); inp.oninput = () => { if (inp.value !== '') change(i, { el: clamp(Math.floor(+inp.value) || 0, 0, 600) * 60 }); };
      inp.onblur = () => { inp.value = Math.floor(now(day)[i].el / 60); }; inp.onkeydown = e => { if (e.key === 'Enter' && !$('#ti-ok', sh).disabled) save1(); };
      const dn = $('.ti-done', row); dn.onclick = () => { const on = !now(day)[i].done; dn.classList.toggle('on', on); dn.setAttribute('aria-pressed', on); change(i, { done: on }); };
    });
    $('#ti-old', sh).onclick = () => { day++; draw(); }; $('#ti-new', sh).onclick = () => { day--; draw(); };
    $('#ti-ok', sh).onclick = save1; $('#ti-no', sh).onclick = close;
  };
  const save1 = () => {
    let moveOn = false;
    for (const [n, rows] of Object.entries(draft)) {
      if (+n) {   // a day gone by: put right in the history, and noted in the long-term log
        const h = state.history[+n - 1]; for (const [i, x] of Object.entries(rows)) Object.assign(h.steps[i], x);
        logEvent('dayfix', { date: h.date, session: h.session, steps: h.steps }); continue;
      }
      const d = state.day, S0 = state.steps.slice();
      for (const [i, x] of Object.entries(rows)) {
        const st = S0[i], p = prog(st.id), cur = curStep() && curStep().id === st.id;
        if (x.el != null) { p.el = x.el; if (cur && d.running) d.since = Date.now(); }
        if (x.done != null) { if (x.done && !p.done && cur && d.tuned && !d.finished) moveOn = true; else p.done = x.done; }
      }
    }
    close();
    // marking the section you're on as done moves on, as Next would
    if (moveOn) leaveStep(true);
    else { const d = state.day; if (state.steps.length && state.steps.every(x => prog(x.id).done)) { pauseTimer(); d.finished = true; } else if (d.finished) { d.finished = false; d.idx = Math.max(0, state.steps.findIndex(x => !prog(x.id).done)); } save(); render(); }
    toast('Times saved');
  };
  closeMenu(); sh.hidden = false; sh.onclick = e => { if (e.target === sh) close(); }; draw();
  const f = focus == null ? null : $(`.ti-r[data-i="${focus}"] input`, sh); if (f) setTimeout(() => { if (f.isConnected) { f.focus(); f.scrollIntoView({ block: 'nearest' }); } }, 0);
}
