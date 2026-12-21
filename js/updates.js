/* Practice Room: Updates: moving to a new version between practices, and going back to the last one. */
'use strict';
/* The service worker keeps each version whole (see tools/sw.template.js). A new one downloads in the background and is
   used from the next start: straight away if the app has only just been opened, never in the middle of a practice. */
const updates = { reg: null, ready: false, info: null };
function askWorker(w, msg) {
  return new Promise(res => { if (!w) return res(null); const ch = new MessageChannel(); ch.port1.onmessage = e => res(e.data); setTimeout(() => res(null), 3000); w.postMessage(msg, [ch.port2]); });
}
let touched = false; document.addEventListener('pointerdown', () => { touched = true; }, { once: true, capture: true });
async function takeUpdate() { const w = updates.reg && updates.reg.waiting; if (!w) return; saveNow(); await askWorker(w, { type: 'activate' }); location.reload(); }
async function updateWaiting() {
  const w = updates.reg.waiting; if (!w) return;
  const info = await askWorker(w, { type: 'info' });
  if (info && info.version === VERSION) { askWorker(w, { type: 'activate' }); return; }   // this page already is that version
  if (!touched && !(state.day && state.day.running)) { takeUpdate(); return; }
  updates.ready = true; if (route === 'settings') render();
}
async function startUpdates() {
  if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || location.hostname === 'localhost')) return;
  try {
    const reg = updates.reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    if (reg.waiting && navigator.serviceWorker.controller) updateWaiting();
    reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) updateWaiting(); }); });
    let last = Date.now();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - last > 3600e3) { last = Date.now(); reg.update().catch(() => {}); } });
  } catch (e) {}
}
// the version panel in Settings
async function mountVersion(el) {
  const w = navigator.serviceWorker && navigator.serviceWorker.controller, i = w ? await askWorker(w, { type: 'info' }) : null;
  if (!el.isConnected) return;
  let prevData = null; try { prevData = JSON.parse(localStorage.getItem(KEY + '.prev')); } catch (e) {}
  const back = i && !i.pin && i.previous;
  el.innerHTML = `<div class="row"><span class="grow">Version ${VERSION}${i && i.pin ? '<div class="muted small">You went back to this one. Newer versions wait until you say.</div>' : ''}</span>
    ${updates.ready && !(i && i.pin) ? '<button class="primary" id="vr-up">Restart to update</button>' : ''}${i && i.pin ? '<button class="primary" id="vr-new">Use the newest version</button>' : ''}${back ? `<button id="vr-back">Go back to version ${back}</button>` : ''}</div>
    ${prevData ? `<div class="row" style="margin-top:8px"><span class="grow muted small">Your practice data was copied just before version ${esc(prevData.to)} first ran.</span><button class="ghost small" id="vr-data">Restore that copy</button></div>` : ''}`;
  const pin = async v => { saveNow(); await askWorker(w, { type: 'pin', version: v }); location.reload(); };
  const on = (id, fn) => { const b = $(id, el); if (b) b.onclick = fn; };
  on('#vr-up', takeUpdate); on('#vr-new', () => pin(null));
  on('#vr-back', () => { if (twoTap('back', `Tap again to go back to version ${back}`)) pin(back); });
  on('#vr-data', () => { if (twoTap('prevdata', 'Tap again: practice since then will be lost')) restoreBackup(prevData.data); });
}
