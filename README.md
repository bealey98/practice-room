# Practice Room

A guided violin practice app: a daily routine with a tuner, drone, metronome, intonation trace, scales with fingerings, finger drills and sight-reading.

Open the GitHub Pages address in Chrome on Android and choose **Install app** (or **Add to home screen**). It runs full screen and works offline. The first screen builds a routine from a level and a length. All data stays on the device; use Settings → Backup to copy it.

## Files

Plain scripts, loaded in the order listed in `index.html`; there is no build step.

| In `js/` | What it does |
| --- | --- |
| `core`, `state`, `day` | Helpers and fixed data; saved state, sessions and scheduling; the practice day and timer |
| `shell`, `times`, `practice`, `screens`, `settings`, `boot` | Navigation, the practice screen, sessions and tool screens, settings, start-up |
| `audio` | Drone, metronome, microphone and pitch detection |
| `scales`, `scale-items`, `score`, `spots`, `scales-view` | Notes, fingerings and notation; today's list; scoring; trouble spots; the scales step |
| `warmup`, `listen`, `report-data`, `report-view`, `tone`, `fingers` + `fingers-view`, `shift` + `shift-view`, `sight-pieces` + `sight-view`, `pieces`, `tools`, `trace` | The other sections and panels |
| `routines` | Preset routines by level and length |
| `log`, `clips` | The long-term practice log, and recordings used to test the listening (both on the device only) |
| `updates` | Moving between versions |

## Changing it

1. `npm install`, then `npm test` (lint, unit tests, and the app in a real browser). The same checks run on GitHub for every push.
2. `node tools/release.mjs` before committing a release. It raises the version number and rebuilds `sw.js`, which holds a hash of every file; an update is only used if every file matches.

To adjust the marking, export the marking data from the app (Settings, Recordings) and run `node tools/remark.mjs file.json`: it marks every saved run again and shows which grades would change.

The monthly report is worked out in `report-data.js` from the long-term log (nothing is stored but which reports have been opened), and only compares like with like. Warm-up figures: animated in Blender with the MakeHuman body (CC0); `tools/figures` has the script that makes them. Cello samples: VSCO 2 Community Edition (CC0). Notation: abcjs (MIT).
