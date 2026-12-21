# Practice Room

A guided violin practice app: a daily routine with a tuner, drone, metronome, intonation trace, scales with fingerings, finger drills and sight-reading.

Open the GitHub Pages address in Chrome on Android and choose **Install app** (or **Add to home screen**). It runs full screen and works offline. The first screen builds a routine from a level and a length. All data stays on the device; use Settings → Backup to copy it.

## Files

| File | What it does |
| --- | --- |
| `app.js` | State, sessions, screens, scale runs and scoring |
| `routines.js` | Preset routines by level and length |
| `audio.js` | Drone, metronome, microphone and pitch detection |
| `scales.js` | Scale notes, fingerings, variations and notation |
| `fingers.js` | Finger-work drills and their scoring |
| `sight.js` | Sight-reading pieces |
| `sw.js` | Offline cache: bump `CACHE` with every release |

Cello samples: VSCO 2 Community Edition (CC0). Notation: abcjs (MIT).
