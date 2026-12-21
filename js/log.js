/* Practice Room: The long-term practice log and recordings, kept in this browser's database (never sent anywhere). */
'use strict';
/* localStorage holds the working state, which stays small. This holds what builds up: one entry for every scored run,
   Check run, long bow, finger-work set, sight-reading piece and practice day, so progress over months can be shown
   later, and any recordings you choose to keep. If the browser has no database, everything here quietly does nothing. */
let dbP = null;
function db() {
  if (!dbP) dbP = new Promise((res, rej) => {
    const q = indexedDB.open('practice-room', 1);
    q.onupgradeneeded = () => { q.result.createObjectStore('log', { autoIncrement: true }); q.result.createObjectStore('clips', { keyPath: 'id', autoIncrement: true }); };
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  });
  return dbP;
}
// run one request against a store
async function dbDo(store, mode, fn) {
  const d = await db();
  return new Promise((res, rej) => { const tx = d.transaction(store, mode), r = fn(tx.objectStore(store)); tx.oncomplete = () => res(r && r.result); tx.onerror = tx.onabort = () => rej(tx.error); });
}
const dbAll = store => dbDo(store, 'readonly', s => s.getAll());
function logEvent(kind, data) {
  return dbDo('log', 'readwrite', s => s.add({ t: Date.now(), day: state.day ? state.day.date : dayKey(), v: VERSION, kind, ...data })).catch(() => {});
}
// the days already in the short history go in once, so the log starts from what's known
function seedLog() {
  if (state.logV) return; state.logV = 1; save();
  dbDo('log', 'readwrite', s => { (state.history || []).slice().reverse().forEach(h => s.add({ t: new Date(h.date + 'T12:00').getTime(), day: h.date, v: VERSION, kind: 'day', session: h.session || null, steps: h.steps, imported: true })); }).catch(() => { state.logV = 0; });
}
// ask the browser not to clear this under storage pressure
function keepStorage() { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {} }

/* Everything the marking works from, for every scale run: the pitch readings themselves (numbers, not sound), what was
   written, and the mark it got. With these any change to the marking can be tried on all past runs. They have their own
   database, so the log stays quick to read. Readings are packed as whole numbers: time in 0.1 ms, pitch in 1/250
   semitone (-1 for none), level x 65535, clarity x 200. About 15 KB a run. */
const TRACE_MAX = 3000;
let trP = null;
function traceDb() {
  if (!trP) trP = new Promise((res, rej) => { const q = indexedDB.open('practice-room-traces', 1); q.onupgradeneeded = () => q.result.createObjectStore('traces', { autoIncrement: true }); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  return trP;
}
async function traceDo(mode, fn) { const d = await traceDb(); return new Promise((res, rej) => { const tx = d.transaction('traces', mode), r = fn(tx.objectStore('traces')); tx.oncomplete = () => res(r && r.result); tx.onerror = tx.onabort = () => rej(tx.error); }); }
function keepTrace(kind, frames, targets, how, result, extra) {
  if (!frames.length) return;
  const t0 = frames[0].t, f = { t: Uint32Array.from(frames, d => Math.round((d.t - t0) * 1e4)), m: Int16Array.from(frames, d => d.midi == null ? -1 : Math.round(d.midi * 250)), r: Uint16Array.from(frames, d => Math.min(65535, Math.round(d.rms * 65535))), c: Uint8Array.from(frames, d => Math.round(Math.min(1, d.clarity || 0) * 200)) };
  const mark = result && { score: result.score, grade: result.grade, tune: result.tune, steps: result.steps, pitch: result.pitch, tone: result.tone, even: result.timing, bpm: result.bpm, held: result.held, heard: result.heard };
  const entry = { t: Date.now(), day: state.day.date, v: VERSION, kind, level: state.settings.level || null, tuning: state.settings.traceTuning, aRef: state.settings.aRef, targets: targets.map(x => +x.toFixed(3)), how, mark, ...extra, frames: f };
  traceDo('readwrite', s => { s.add(entry); const c = s.count(); c.onsuccess = () => { let over = c.result - TRACE_MAX; if (over > 0) s.openCursor().onsuccess = e => { const cur = e.target.result; if (cur && over-- > 0) { cur.delete(); cur.continue(); } }; }; }).catch(() => {});
}
// one file with all of it, plus the shorter history from before readings were kept
async function markingData() {
  const get = async p => { try { return await p; } catch (e) { return []; } };
  const traces = (await get(traceDo('readonly', s => s.getAll()))).map(x => ({ ...x, frames: Object.fromEntries(Object.entries(x.frames).map(([k, v]) => [k, Array.from(v)])) }));
  return { practiceRoomMarking: 1, version: VERSION, made: new Date().toISOString(), device: navigator.userAgent, mark: MARK, traces, log: await get(dbAll('log')), recent: state.scaleStats || {}, cold: state.cold || {}, targets: state.play.target };
}
