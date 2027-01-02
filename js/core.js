/* Practice Room: Small helpers, icons, and the fixed data the app is built from. */
'use strict';
const VERSION = 57;   // set by tools/release.mjs
const S = window.Scales, A = window.Audio2;
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// a chosen button: its look, and the same thing said to a screen reader
const sel = c => c ? 'class="on" aria-pressed="true"' : 'aria-pressed="false"';
const uid = () => Math.random().toString(36).slice(2, 9);

/* ================= icons ================= */
const I = {
  report: '<svg class="i" viewBox="0 0 24 24"><path d="M12 3l9 6.6-3.4 10.6H6.4L3 9.6z"/><path d="M12 8l4.4 3.2-2 5H9.2l-1.4-5z"/></svg>',
  menu: '<svg class="i" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  back: '<svg class="i" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  up: '<svg class="i" viewBox="0 0 24 24" style="width:16px;height:16px"><path d="M6 15l6-6 6 6"/></svg>',
  more: '<svg class="i" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  eye: '<svg class="i" viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeoff: '<svg class="i" viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 6.1A9.9 9.9 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.7M6.2 7.6C3.6 9.4 2 12 2 12s4 7 10 7a9.7 9.7 0 0 0 4.3-1"/></svg>',
  full: '<svg class="i" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  unfull: '<svg class="i" viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  expand: '<svg class="i" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  tuner: '<svg class="i" viewBox="0 0 24 24"><path d="M4 16a8 8 0 0 1 16 0"/><path d="M12 16l4-6"/></svg>',
  drone: '<svg class="i" viewBox="0 0 24 24"><path d="M3 12c2-5 4-5 6 0s4 5 6 0 4-5 6 0"/></svg>',
  metro: '<svg class="i" viewBox="0 0 24 24"><path d="M8 21h8l-3-17h-2zM12 14l5-6"/></svg>',
  trace: '<svg class="i" viewBox="0 0 24 24"><path d="M3 8h18M3 16h18"/><path d="M3 13l4-2 4 1 4-4 6 2"/></svg>',
  scales: '<svg class="i" viewBox="0 0 24 24"><path d="M3 6h18M3 10h18M3 14h18M3 18h18"/></svg>',
  gear: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></svg>',
  edit: '<svg class="i" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>'
};

/* ================= data ================= */
const KEY = 'practice-room.v2', OLD_KEY = 'practice-room.v1';
const KINDS = {
  warm:    { label: 'Physical warm-up', tools: {} },
  tone:    { label: 'Tone shapes', tools: { metro: false, drone: false } },
  basic:   { label: 'Metronome practice', tools: { metro: true, drone: false } },
  vibrato: { label: 'Vibrato', tools: { metro: true, trace: false }, dailyTempo: 120 },
  fingers: { label: 'Finger work', tools: { metro: true, trace: false } },
  shift: { label: 'Shifting', tools: { trace: true, drone: false, metro: false } },
  scalevar: { label: 'Scale variations', tools: { drone: true, trace: true, metro: false } },
  scales:  { label: 'Scales and arpeggios', tools: { drone: true, trace: false, metro: false } },
  study:   { label: 'Étude / study', tools: { metro: false, drone: false, trace: false } },
  drone:   { label: 'Drone work', tools: { drone: true, trace: false, metro: false } },
  pieces:  { label: 'Pieces', tools: { trace: true, metro: false, drone: false } },
  sight:   { label: 'Sight-reading', tools: { metro: false } },
  plain:   { label: 'Timer only', tools: { metro: false, drone: false, trace: false } }
};
const TOOL_NAMES = { metro: 'Metronome', drone: 'Drone', trace: 'Trace' };
const DEFAULT_STEPS = [
  { name: 'Open strings and tone', min: 8, kind: 'tone' },
  { name: 'Trills', min: 5, kind: 'basic' },
  { name: 'Vibrato', min: 10, kind: 'vibrato', alt: 'vib' },
  { name: 'Finger work', min: 10, kind: 'fingers', alt: 'vib' },
  { name: 'Core scales and arpeggios', min: 25, kind: 'scales', split: true },
  { name: 'Main piece', min: 20, kind: 'pieces', onePiece: true },
  { name: 'Scale variations', min: 20, kind: 'scalevar' },
  { name: 'Sight-reading', min: 10, kind: 'sight' },
  { name: 'Études', min: 20, kind: 'study' },
  { name: 'Older pieces', min: 20, kind: 'pieces', otherPieces: true }
];
const DEFAULT_SCALE_LIST = [
  { type: 'major', oct: 2, on: true }, { type: 'harmonic', oct: 2, on: true }, { type: 'melodic', oct: 2, on: true },
  { type: 'arpMajor', oct: 2, on: true }, { type: 'arpMinor', oct: 2, on: true },
  { type: 'arpDom7', oct: 2, on: true }, { type: 'arpDim7', oct: 2, on: true },
  { type: 'arpMaj7', oct: 2, on: false }, { type: 'arpMin7', oct: 2, on: false },
  { type: 'natural', oct: 2, on: false }, { type: 'chromatic', oct: 1, on: false }
];
// by Date.getDay(): 0 = Sunday. pts = loudness envelope 0..1 across one bow
// Shapes stay between 30% and full volume: quieter than that isn't usable tone in a piece. Changes of level are
// slopes rather than instant steps, leaving a moment for the instrument's ring to die away.
const TONE = [
  { name: 'The Hourglass', shape: 'f > p < f', how: 'Start full, hollow the middle of the stroke to a soft but still singing tone, then bloom again into the turn.', pts: [[0, .9], [.5, .3], [1, .9]] },
  { name: 'The Diamond', shape: 'p < ff > p', how: 'Swell by speeding the bow and drifting toward the bridge; taper by lightening and drifting toward the fingerboard.', pts: [[0, .3], [.5, 1], [1, .3]] },
  { name: 'The Ramp', shape: 'p < ff', how: 'Start near the fingerboard with a slow bow; add weight and speed while moving toward the bridge, saving the most for the end.', pts: [[0, .3], [.55, .55], [1, 1]] },
  { name: 'The Bell', shape: 'ff > p', how: 'A clean, ringing attack with no crunch: release weight straight after it, then let the tone settle to a soft, even finish.', pts: [[0, 1], [.12, .8], [.5, .5], [1, .3]] },
  { name: 'The Fortepiano', shape: 'fp < f', how: 'Bite at the start with weight, release it at once without slowing the bow, then grow steadily back to forte.', pts: [[0, 1], [.06, 1], [.16, .35], [.45, .38], [1, .85]] },
  { name: 'The Wave', shape: 'p < f > p < f > p', how: 'Two blooms in one bow, using small wrist and finger pulses rather than the arm.', pts: [[0, .35], [.25, .9], [.5, .35], [.75, .9], [1, .35]] },
  { name: 'The Terrace', shape: 'ff > p', how: 'Hold forte to the middle, then step down over a moment (lighten and move toward the fingerboard, letting the ring fade) and hold piano evenly to the end.', pts: [[0, .95], [.44, .95], [.56, .35], [1, .35]] }
];
const MAJ_KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb'];
const MIN_KEYS = ['A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'D', 'G', 'C', 'F', 'Bb', 'Eb'];
const PC_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
// cents from equal temperament for each degree above the keynote
// just (5-limit): sweet thirds and sixths that lock with a drone
const JUST = [0, 11.73, 3.91, 15.64, -13.69, -1.96, -9.78, 1.96, 13.69, -15.64, -3.91, -11.73];
// Pythagorean (stacked pure fifths): the "melodic" tuning, with high leading notes and major thirds, low minor thirds
const PYTH = [0, -9.78, 3.91, -5.87, 7.82, -1.96, 11.73, 1.96, -7.82, 5.87, -3.91, 9.78];
const TUNINGS = { just: ['Just', 'Just intonation: for playing against a drone'], pyth: ['Pyth.', 'Pythagorean: melodic tuning for unaccompanied playing'], et: ['Equal', 'Equal temperament: as a piano'] };
const tuneTable = () => ({ just: JUST, pyth: PYTH })[state.settings.traceTuning] || null;
const MODES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10, 9, 11], chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };
