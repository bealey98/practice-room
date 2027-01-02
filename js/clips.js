/* Practice Room: Recordings of real playing, used to check and improve the listening. */
'use strict';
/* Two kinds: guided takes (you play what the card asks, so what's in them is known) and, if switched on, every scale
   run. Each keeps the sound and exactly what the app heard, so a change to the listening can be replayed against it.
   They stay on this device until you export them. */
const CLIP_CAP = 300e6;   // bytes; past this the oldest scale runs go first (guided takes are never dropped)
const TAKES = [
  { id: 'silence', name: 'The room', how: 'Don’t play. Just the room as it normally is, for ten seconds or so.' },
  { id: 'open', name: 'Open strings', how: 'Four slow bows on each string, G to E. Play as you normally would.' },
  { id: 'open-firm', name: 'Open strings, firm starts', how: 'Two bows on each string, starting each with a strong bite.' },
  { id: 'placed', name: 'Placed and left', how: 'D major, one octave up and down, a slow bow per note. Put each finger down once and leave it, even if it’s out of tune.' },
  { id: 'rolled', name: 'Rolled on purpose', how: 'The same scale. Land each finger a little off, then slide it into tune.' },
  { id: 'natural', name: 'The way you play it', how: 'The same scale again without thinking about it. Correct notes if you naturally would.' },
  { id: 'vibrato', name: 'Vibrato', how: 'Four long notes with vibrato: two narrow, two wide.' },
  { id: 'scale2', name: 'Two octaves, normal speed', how: 'D major, two octaves, separate bows, at your usual speed.' },
  { id: 'slurred', name: 'Two octaves, slurred', how: 'The same, four notes to a bow.' },
  { id: 'arpeggio', name: 'Arpeggio with shifts', how: 'D major arpeggio, two octaves, up and down twice.' },
  { id: 'shift-heard', name: 'Slow shifts, slide heard', how: 'D string, D major. E with the 1st finger, slide it slowly to G in 3rd position, then drop the 4th on C♯. Hold it, and come back the same way. Four times.' },
  { id: 'shift-hidden', name: 'Slow shifts, slide hidden', how: 'The same shift, E to C♯ and back, with as little slide as you can. Hold each note for about two seconds. Four times.' },
  { id: 'shift-swap', name: 'Shifts where the fingers swap', how: 'A string, D major. C♯ with the 2nd finger, shift to D with the 1st in 3rd position, and back. Four times trying not to let the pitch dip, then twice letting it dip on purpose.' },
  { id: 'fast', name: 'Fast détaché', how: 'Any easy pattern in fast separate notes for ten seconds.' },
  { id: 'mute', name: 'Practice mute', how: 'If you use a heavy mute: one octave of D major with it on. Otherwise skip this.' }
];
// start recording the microphone; returns { save(meta), drop() }, or null if this browser can't
function startClip(bits = 160000) {
  if (!A.Mic.stream || !window.MediaRecorder) return null;
  const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t));
  let mr; try { mr = new MediaRecorder(A.Mic.stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: bits }); } catch (e) { return null; }
  const chunks = [], frames = [], t0 = A.getCtx().currentTime; let over = false;
  mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  // what the detector reported, before anything downstream filters it
  const off = A.Mic.on(ev => frames.push([+(ev.t - t0).toFixed(4), ev.midi == null ? null : +ev.midi.toFixed(3), +ev.rms.toFixed(5), +(ev.clarity || 0).toFixed(3), ev.gated ? 1 : 0]));
  mr.start(1000);
  const stop = () => new Promise(res => { if (over) return res(null); over = true; off(); if (mr.state === 'inactive') return res(new Blob(chunks, { type: mr.mimeType })); mr.onstop = () => res(new Blob(chunks, { type: mr.mimeType })); mr.stop(); });
  return {
    t0, drop() { stop(); },
    async save(meta) {
      const secs = +(A.getCtx().currentTime - t0).toFixed(2), blob = await stop(); if (!blob || !blob.size) return null;
      const c = { t: Date.now(), v: VERSION, secs, size: blob.size, blob, meta: { ...meta, t0, rate: A.getCtx().sampleRate, aRef: state.settings.aRef, tuning: state.settings.traceTuning, floor: A.Mic.floor, thresh: A.Mic.thresh, lag: A.Mic.lag(), device: navigator.userAgent, columns: ['t', 'midi', 'rms', 'clarity', 'gated'], frames } };
      try {
        if (meta.take) for (const old of await dbAll('clips')) if (old.meta.take === meta.take) await dbDo('clips', 'readwrite', s => old.meta.prev ? s.delete(old.id) : s.put({ ...old, meta: { ...old.meta, prev: true } }));   // a retake replaces the last one, which is kept aside in case it's undone
        await dbDo('clips', 'readwrite', s => s.add(c)); keepStorage(); await pruneClips(); return c;
      } catch (e) { toast('The recording couldn’t be saved: this device may be short of space.'); return null; }
    }
  };
}
// every scale run is kept if that's switched on; otherwise timed runs are recorded for the report's "Play it back", and all
// but a few thrown away (see tidyRunClips)
function runClip(kind) {
  if (state.settings.keepClips) return startClip(); if (kind !== 'run' || state.settings.playBack === false) return null;
  const c = startClip(96000); if (!c) return null; const day = state.day.date;
  return { t0: c.t0, drop: () => c.drop(), async save(meta) { const n = meta.result ? meta.result.notes : []; if (!n.length || n.filter(x => x.on != null).length < n.length * 0.75) { c.drop(); return null; } const r = await c.save({ ...meta, auto: true, day }); await tidyRunClips().catch(() => {}); return r; } };
}
// take back a guided recording: the one before it returns if there was one, otherwise the card is empty again
async function undoTake(take) {
  const L = (await dbAll('clips')).filter(x => x.meta.take === take), now = L.find(x => !x.meta.prev), old = L.find(x => x.meta.prev);
  if (now) await dbDo('clips', 'readwrite', s => s.delete(now.id)); if (old) { const { prev: _p, ...meta } = old.meta; await dbDo('clips', 'readwrite', s => s.put({ ...old, meta })); }
  return !!old;
}
async function pruneClips() {
  const all = await dbAll('clips'); let total = all.reduce((a, c) => a + c.size, 0);
  for (const c of all.filter(x => !x.meta.take)) { if (total <= CLIP_CAP) break; await dbDo('clips', 'readwrite', s => s.delete(c.id)); total -= c.size; }
}

/* a plain (uncompressed) zip: sound doesn't shrink any further */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(files) {   // [{ name, data: Uint8Array }]
  const out = [], dir = []; let at = 0;
  const rec = (sig, len, set) => { const v = new DataView(new ArrayBuffer(len)); v.setUint32(0, sig, true); set(v); return new Uint8Array(v.buffer); };
  for (const f of files) {
    const nm = new TextEncoder().encode(f.name), crc = crc32(f.data), n = f.data.length;
    const common = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 8, 0x21, true); v.setUint32(o + 10, crc, true); v.setUint32(o + 14, n, true); v.setUint32(o + 18, n, true); v.setUint16(o + 22, nm.length, true); };
    out.push(rec(0x04034b50, 30, v => common(v, 4)), nm, f.data);
    dir.push(rec(0x02014b50, 46, v => { v.setUint16(4, 20, true); common(v, 6); v.setUint32(42, at, true); }), nm);
    at += 30 + nm.length + n;
  }
  const size = dir.reduce((a, d) => a + d.length, 0);
  return new Blob([...out, ...dir, rec(0x06054b50, 22, v => { v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true); })], { type: 'application/zip' });
}
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3); }
// clips grouped into files of up to 20 MB, small enough to attach to a message
function clipParts(clips) { const parts = [[]]; let n = 0; for (const c of clips) { if (n && n + c.size > 20e6) { parts.push([]); n = 0; } parts[parts.length - 1].push(c); n += c.size; } return parts.filter(p => p.length); }
async function exportClips(clips, name) {
  const files = [];
  for (const c of clips) {
    const id = `${String(c.id).padStart(4, '0')}-${c.meta.take || c.meta.kind || 'clip'}`, { blob, ...info } = c;
    files.push({ name: `${id}.${/mp4/.test(blob.type) ? 'm4a' : 'webm'}`, data: new Uint8Array(await blob.arrayBuffer()) }, { name: id + '.json', data: new TextEncoder().encode(JSON.stringify(info)) });
  }
  download(zip(files), name);
}

/* ---- the recordings screen ---- */
const mb = n => n < 1e6 ? Math.round(n / 1e3) + ' KB' : (n / 1e6).toFixed(1) + ' MB';
function vRecord(c) {
  let clips = [], before = {}, nTraces = 0, cur = null, open = null, tick = 0, player = null;
  const stopPlay = () => { if (player) { player.pause(); URL.revokeObjectURL(player.src); player = null; } };
  cleanup.push(() => { clearInterval(tick); stopPlay(); if (cur) cur.drop(); });
  const load = async () => { try { clips = await dbAll('clips'); } catch (e) { clips = []; } before = Object.fromEntries(clips.filter(x => x.meta.prev).map(x => [x.meta.take, x])); clips = clips.filter(x => !x.meta.prev); try { nTraces = await traceDo('readonly', s => s.count()); } catch (e) {} draw(); };
  const draw = () => {
    if (!c.isConnected || route !== 'record') return;
    const have = Object.fromEntries(clips.filter(x => x.meta.take).map(x => [x.meta.take, x])), runs = clips.filter(x => !x.meta.take && !x.meta.auto), autos = clips.length - runs.length - clips.filter(x => x.meta.take).length, parts = clipParts(clips);
    if (open == null) { const nx = TAKES.find(t => !have[t.id]); open = nx ? nx.id : ''; }
    c.innerHTML = `<div style="max-width:820px;width:100%;margin:0 auto;display:grid;gap:14px">
      <p class="muted" style="margin:0">Short recordings of real playing, so the listening can be tested on a violin rather than on guesses. Play each card the way it asks: knowing what you did is what makes them useful. They stay on this device until you export them.</p>
      <ol class="takes">${TAKES.map((t, i) => { const h = have[t.id], on = open === t.id; return `<li class="panel ${on ? 'open' : ''}"><div class="row"><span class="n ${h ? 'ok' : ''}" aria-hidden="true">${h ? '✓' : i + 1}</span><button class="lk grow" data-open="${t.id}" aria-expanded="${on}">${t.name}${h ? `<span class="muted small"> · ${fmt(h.secs)}</span>` : ''}</button>${h ? `<button class="ghost small" data-play="${h.id}">Play</button><button class="ghost small" data-undo="${t.id}">${before[t.id] ? 'Undo retake' : 'Remove'}<span class="vh"> ${t.name}</span></button>` : ''}</div>
        ${on ? `<p>${t.how}</p><div class="row"><button class="${cur ? 'on' : 'primary'}" id="rc-go">${cur ? 'Stop and keep' : h ? 'Record again' : 'Record'}</button>${cur ? '<button class="ghost" id="rc-x">Cancel</button><span id="rc-t" class="muted"></span>' : ''}</div>` : ''}</li>`; }).join('')}</ol>
      <div class="panel"><div class="row"><span class="grow">Keep recordings of my scale runs<div class="muted small">Adds the sound of each Check run and timed run, up to ${mb(CLIP_CAP)} in all; the oldest go first.</div></span><div class="seg-ctl" id="rc-keep"><button data-v="1" ${sel(state.settings.keepClips)}>On</button><button data-v="0" ${sel(!state.settings.keepClips)}>Off</button></div></div></div>
      <div class="panel"><div class="row"><span class="grow">Play back my best runs in the report<div class="muted small">Records timed scale runs, and keeps only the first and best of each scale this month${autos ? ` (${autos} now)` : ''}. Past months keep three at most.</div></span><div class="seg-ctl" id="rc-auto"><button data-v="1" ${sel(state.settings.playBack !== false)}>On</button><button data-v="0" ${sel(state.settings.playBack === false)}>Off</button></div></div></div>
      <div class="panel"><div class="row"><span class="grow">Marking data<div class="muted small">The pitch readings and marks of every scale run (numbers, not sound), always kept on this device${nTraces ? `: ${nTraces} run${nTraces > 1 ? 's' : ''} so far` : ''}. Export it to help set the grades.</div></span><button id="rc-mark">Export</button></div></div>
      <div class="panel"><div class="row"><span class="grow">${clips.length ? `${clips.length} recording${clips.length > 1 ? 's' : ''} · ${mb(clips.reduce((a, x) => a + x.size, 0))}${runs.length ? ` <span class="muted small">(${runs.length} scale run${runs.length > 1 ? 's' : ''})</span>` : ''}` : 'No recordings yet'}</span>
        ${parts.map((p, i) => `<button data-part="${i}">${parts.length > 1 ? `Export part ${i + 1}` : 'Export'}</button>`).join('')}${clips.length ? '<button class="ghost" id="rc-del">Delete all</button>' : ''}</div></div></div>`;
    $$('[data-open]', c).forEach(b => b.onclick = () => { if (cur) return; open = open === b.dataset.open ? '' : b.dataset.open; draw(); });
    $$('[data-play]', c).forEach(b => b.onclick = () => { const was = player && player.dataset.id === b.dataset.play; stopPlay(); if (was) return; player = new Audio(URL.createObjectURL(clips.find(x => x.id === +b.dataset.play).blob)); player.dataset.id = b.dataset.play; player.play().catch(() => toast('Playback failed')); });
    $$('[data-undo]', c).forEach(b => b.onclick = async () => { const id = b.dataset.undo, name = TAKES.find(t => t.id === id).name; if (cur) { toast('Finish this recording first'); return; } if (!twoTap('take' + id, before[id] ? 'Tap again to go back to the recording before this one' : 'Tap again to remove this recording')) return; stopPlay(); const back = await undoTake(id).catch(() => false); open = id; toast(back ? `${name}: back to the one before` : `${name}: removed. Record it again when you’re ready.`); load(); });
    $('#rc-keep', c).onclick = e => { const b = e.target.closest('button'); if (!b) return; state.settings.keepClips = b.dataset.v === '1'; if (state.settings.keepClips) keepStorage(); save(); draw(); };
    $('#rc-auto', c).onclick = e => { const b = e.target.closest('button'); if (!b) return; state.settings.playBack = b.dataset.v === '1'; save(); draw(); };
    $$('[data-part]', c).forEach(b => b.onclick = () => exportClips(parts[+b.dataset.part], `practice-room-recordings-${dayKey()}${parts.length > 1 ? '-' + (+b.dataset.part + 1) : ''}.zip`));
    $('#rc-mark', c).onclick = async () => download(new Blob([JSON.stringify(await markingData())], { type: 'application/json' }), `practice-room-marking-${dayKey()}.json`);
    const del = $('#rc-del', c); if (del) del.onclick = async () => { if (!twoTap('clips', 'Tap again to delete every recording')) return; await dbDo('clips', 'readwrite', s => s.clear()).catch(() => {}); open = null; load(); };
    const g = $('#rc-go', c); if (!g) return;
    const x = $('#rc-x', c); if (x) x.onclick = () => { clearInterval(tick); cur.drop(); cur = null; draw(); };
    g.onclick = async () => {
      if (cur) {
        clearInterval(tick); const done = cur, take = open; cur = null;
        if (A.getCtx().currentTime - done.t0 < 2) { done.drop(); toast('That was too short to be useful'); draw(); return; }
        await done.save({ take, kind: 'guided' }); open = null; load(); return;
      }
      stopPlay(); if (!(await startMic())) return;
      stopStepAudio(); cur = startClip(); if (!cur) { toast('Recording isn’t supported in this browser'); return; }
      draw(); const show = () => { const t = $('#rc-t', c); if (t && cur) t.textContent = fmt(A.getCtx().currentTime - cur.t0); }; show(); tick = setInterval(show, 250);
    };
  };
  load();
}
