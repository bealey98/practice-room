/* Practice Room: Settings, and backing up. */
'use strict';
/* ================= settings ================= */
function vSettings(c) {
  const s = state.settings;
  const seg = (id, opts, val) => `<div class="seg-ctl" id="${id}">${opts.map(([v, l]) => `<button data-v="${v}" ${sel(String(v) === String(val))}>${l}</button>`).join('')}</div>`;
  c.innerHTML = `<div style="max-width:760px;width:100%;margin:0 auto;display:grid;gap:14px">
    <div class="panel" style="display:grid;gap:12px"><div class="row"><span class="grow">Layout<div class="muted small">Music stand fits every practice screen to the page, either way up. Classic is the earlier layout.</div></span>${seg('st-look', [['stand', 'Music stand'], ['classic', 'Classic']], s.look)}</div>
      <div class="row"><span class="grow">Colours</span>${seg('st-theme', [['eucalyptus', 'Eucalyptus'], ['dark', 'Dark'], ['light', 'Light'], ['system', 'Match device']], s.theme)}</div></div>
    <div class="panel"><div class="row"><span class="grow">Key of the week</span><select id="st-kow" aria-label="Key of the week">${MAJ_KEYS.map(k => `<option value="${k}" ${k === s.keyOfWeek ? 'selected' : ''}>${S.prettyName(k)}</option>`).join('')}</select></div></div>
    <div class="panel"><div class="row"><span class="grow">Reference pitch A</span><select id="st-a" aria-label="Reference pitch">${[438, 439, 440, 441, 442, 443, 444].map(v => `<option ${v === s.aRef ? 'selected' : ''}>${v}</option>`).join('')}</select><span class="muted">Hz</span></div></div>
    <div class="panel"><div class="row"><span class="grow">Check run margin<div class="muted small">How closely each note has to be held in the untimed scale runs.</div></span>${seg('st-tol', [[12, '12¢'], [15, '15¢'], [20, '20¢']], TOL())}</div></div>
    <div class="panel"><div class="row"><span class="grow">Listen first in scale runs<div class="muted small">During a timed run your pitch line and the note colours stay hidden; the whole run appears when it ends.</div></span>${seg('st-lf', [['1', 'On'], ['0', 'Off']], s.listenFirst === false ? '0' : '1')}</div></div>
    <div class="panel"><div class="row"><span class="grow">Signs as well as colours<div class="muted small">After a timed run, marks notes ▲ sharp, ▼ flat and × wrong under the stave.</div></span>${seg('st-sg', [['1', 'On'], ['0', 'Off']], s.signs ? '1' : '0')}</div></div>
    <div class="panel"><div class="row"><span class="grow">Full screen on first tap<div class="muted small">Hides the browser toolbar when you start. The corners button in the top bar switches it on and off any time.</div></span>${seg('st-full', [['1', 'On'], ['0', 'Off']], s.autoFull ? '1' : '0')}</div></div>
    <div class="panel"><div class="row"><span class="grow">Recordings<div class="muted small">Record your playing to help improve the listening. Kept on this device.</div></span><button id="st-rec">Open</button></div></div>
    <div class="panel" id="st-ver"></div>
    <details class="panel"><summary style="cursor:pointer;min-height:32px">More settings</summary><div style="display:grid;gap:16px;margin-top:12px">
      <div class="row"><span class="grow">A new practice day starts at</span><select id="st-day" aria-label="Hour a new practice day starts">${[0, 1, 2, 3, 4, 5, 6].map(v => `<option value="${v}" ${v === s.dayStart ? 'selected' : ''}>${String(v).padStart(2, '0')}:00</option>`).join('')}</select></div>
      <div><div class="row"><span class="grow">Cancel the drone from the microphone (experimental)</span>${seg('st-aec', [[0, 'Off'], [1, 'On']], s.aec ? 1 : 0)}</div>
        <p class="muted small" style="margin:6px 0 0">If the drone plays through the speaker, the microphone hears it too. Earbuds work best; this uses the browser’s echo cancellation instead.</p></div>
      <div class="row"><button id="st-restart">Restart today from the tune-up</button></div>
      <div><b>Backup</b><p class="muted small" style="margin:4px 0 8px">Everything is stored on this device only. The download is the fullest copy: it includes your long-term practice log.</p>
        <div class="row"><button id="st-copy">Copy backup</button><button id="st-dl">Download backup</button><button id="st-pick">Restore from file</button><input type="file" id="st-file" accept=".json,application/json" hidden></div>
        <textarea id="st-text" aria-label="Backup text" placeholder="Or paste backup text here" style="margin-top:8px"></textarea><button id="st-restore" style="margin-top:8px">Restore pasted backup</button></div>
      <p class="muted small" style="margin:0">Cello drone samples: VSCO 2 Community Edition (public domain, CC0).</p>
      <div><b>Recent days</b>${state.history.length ? `<ol class="mlist">${state.history.slice(0, 10).map((h, i) => `<li style="grid-template-columns:minmax(0,1fr) auto" data-day="${i + 1}"><span>${esc(new Date(h.date + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }))} · ${h.steps.filter(x => x.done).length}/${h.steps.length} sections</span><button class="t">${fmt(h.steps.reduce((a, x) => a + x.el, 0))}${I.edit}<span class="vh"> Correct the times</span></button></li>`).join('')}</ol>` : '<p class="muted small">Finished days appear here.</p>'}</div>
    </div></details></div>`;
  const segOn = (id, fn) => { $('#' + id).onclick = e => { const b = e.target.closest('button'); if (b) { fn(b.dataset.v); save(); render(); } }; };
  $('#st-rec').onclick = () => go('record');
  $$('[data-day]').forEach(li => li.onclick = () => openTimes(+li.dataset.day));
  mountVersion($('#st-ver'));
  segOn('st-theme', v => { s.theme = v; applyTheme(); });
  segOn('st-look', v => { s.look = v; applyTheme(); });
  segOn('st-full', v => { s.autoFull = v === '1'; });
  segOn('st-sg', v => { s.signs = v === '1'; });
  segOn('st-tol', v => { s.tol = +v; });
  segOn('st-lf', v => { s.listenFirst = v === '1'; });
  segOn('st-aec', v => { s.aec = v === '1'; A.Mic.restart(s.aec).catch(() => {}); });
  $('#st-kow').onchange = e => { s.keyOfWeek = e.target.value; state.day.scales = { i: 0, done: {} }; state.day.svSc = null; state.day.coreReview = null; state.day.svDrill = null; save(); };
  $('#st-a').onchange = e => { s.aRef = +e.target.value; A.setARef(s.aRef); save(); };
  $('#st-day').onchange = e => { s.dayStart = +e.target.value; save(); };
  $('#st-restart').onclick = () => { if (!twoTap('restart', 'Tap again to restart today')) return; pauseTimer(); stopStepAudio(); const o = state.day; state.day = null; ensureDay(); ['plan', 'alt', 'svPat', 'coreAB', 'coreReview', 'fwDrill', 'bow', 'svDrill', 'shift', 'withIn', 'warm'].forEach(k => { if (o[k] != null) state.day[k] = o[k]; }); save(); go('practice'); };
  const dump = () => JSON.stringify(state);
  $('#st-copy').onclick = async () => { try { await navigator.clipboard.writeText(dump()); toast('Backup copied'); } catch (e) { $('#st-text').value = dump(); toast('Copy the text from the box'); } };
  // the download also carries the long-term log (recordings are exported separately)
  $('#st-dl').onclick = async () => { let log = []; try { log = await dbAll('log'); } catch (e) {} download(new Blob([JSON.stringify({ practiceRoom: 2, state, log })], { type: 'application/json' }), 'practice-room-backup-' + dayKey() + '.json'); };
  $('#st-pick').onclick = () => $('#st-file').click();
  const restore = restoreBackup;
  $('#st-file').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(restore); };
  $('#st-restore').onclick = () => restore($('#st-text').value);
}
