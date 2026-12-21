/* Practice Room: Start the app. */
'use strict';
/* ================= boot ================= */
ensureDay(); checkAway();
if (!sessById(state.day.plan)) setPlan(planFor());
pickAlts();
if (!state.day.svPat) schedPlan();
go(location.hash.slice(1) || 'practice');
if (loadTrouble) toast('Saved practice data on this device could not be read. A copy has been kept; a backup can be restored in Settings.');
seedLog();
startUpdates();
// for the tests
window.__app = { version: VERSION, db: dbAll, state, go, render, live, devShade, colors, scaleItems, getScale, beamAbc, scoreScaleRun, despike, get paGuide() { return paGuide; }, quiet, editTime, openMenu };
