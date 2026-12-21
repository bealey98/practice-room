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
