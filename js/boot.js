/* Practice Room: Start the app. */
'use strict';
/* ================= boot ================= */
pairTrills(); ensureDay(); lighterSaturday(); shiftForTrills(); longerShifting(); warmUpFirst(); checkAway();
if (!sessById(state.day.plan)) setPlan(planFor());
pickAlts();
if (!state.day.svPat) schedPlan();
go(location.hash.slice(1) || 'practice');
if (loadTrouble) toast('Saved practice data on this device could not be read. A copy has been kept; a backup can be restored in Settings.');
seedLog();
startUpdates();
// for the tests
window.__app = { runClip, tidyRunClips, dbDo, pickRuns: RP.pickRuns, warm: { WARM, WARM_PICS, warmPack, warmPic }, version: VERSION, db: dbAll, markingData, spots: () => { const i = currentScaleItem(); return troubleSpots(getScale(i.tonic, i.type, i.oct, i.start, i.pat)).map(x => x.text); }, state, go, render, live, devShade, colors, scaleItems, getScale, beamAbc, scoreScaleRun, despike, get paGuide() { return paGuide; }, quiet, openTimes, openNextSheet, openMenu };
