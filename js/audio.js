/* Audio engine: shared context, cello-like drone, reference tones, metronome, microphone pitch tracking. */
(function (root) {
  'use strict';
  let ctx = null, master = null, wetIn = null;

  function getCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC({ latencyHint: 'interactive' });
      master = ctx.createGain(); master.gain.value = 0.9;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
      master.connect(comp); comp.connect(ctx.destination);
      // small room reverb
      const n = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; d[i] = t < 0.012 ? 0 : (Math.random() * 2 - 1) * Math.exp(-t * 3.1); }
      }
      const conv = ctx.createConvolver(); conv.buffer = ir;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5000;
      const wet = ctx.createGain(); wet.gain.value = 0.22;
      wetIn = ctx.createGain();
      wetIn.connect(conv); conv.connect(lp); lp.connect(wet); wet.connect(master);
      setTimeout(loadBank, 0);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return ctx;
  }

  /* sampled cello section (VSCO 2 Community Edition, CC0): seamless 4.5 s loops, tuned at A = 440 */
  const CELLO = [{"midi": 53, "cents": 1.2, "file": "samples/cello-53.mp3"}, {"midi": 57, "cents": -0.6, "file": "samples/cello-57.mp3"}, {"midi": 60, "cents": 0.2, "file": "samples/cello-60.mp3"}, {"midi": 64, "cents": -0.9, "file": "samples/cello-64.mp3"}, {"midi": 67, "cents": 1.2, "file": "samples/cello-67.mp3"}, {"midi": 71, "cents": -0.6, "file": "samples/cello-71.mp3"}, {"midi": 74, "cents": 0.6, "file": "samples/cello-74.mp3"}, {"midi": 77, "cents": 0.6, "file": "samples/cello-77.mp3"}];
  let bank = null, bankP = null;
  function loadBank() {
    if (bank) return Promise.resolve(bank);
    if (bankP) return bankP;
    const c = getCtx();
    bankP = Promise.all(CELLO.map(sm => fetch(sm.file).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((res, rej) => { const pr = c.decodeAudioData(ab, res, rej); if (pr && pr.then) pr.then(res, rej); })).then(b => { sm.buf = b; })))
      .then(() => { bank = CELLO; return bank; }).catch(() => { bankP = null; return null; });
    return bankP;
  }
  function sampleFor(freq) {
    let best = null, bd = 1e9;
    for (const sm of bank) { const sf = 440 * Math.pow(2, (sm.midi - 69 + sm.cents / 100) / 12); const d = Math.abs(Math.log2(freq / sf)); if (d < bd) { bd = d; best = { sm, sf }; } }
    return best;
  }
  function makeSampleVoice(freq, out, level, sched) {
    const c = getCtx();
    const { sm, sf } = sampleFor(freq);
    const src = c.createBufferSource(); src.buffer = sm.buf; src.loop = true; src.playbackRate.value = freq / sf;
    const g = c.createGain(); g.gain.value = 0;
    src.connect(g); g.connect(out);
    const offset = Math.random() * sm.buf.duration;
    if (sched) {
      const t = sched.start, e = sched.start + sched.dur;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.06);
      g.gain.setValueAtTime(level, e); g.gain.linearRampToValueAtTime(0, e + 0.15);
      src.start(t, offset); src.stop(e + 0.3);
      return null;
    }
    src.start(c.currentTime, offset);
    const t = c.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.6);
    return {
      setFreq(f) { src.playbackRate.setTargetAtTime(f / sf, c.currentTime, 0.03); },
      setLevel(l) { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(l, c.currentTime, 0.08); },
      stop(rel = 0.4) { const now = c.currentTime; g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now); g.gain.linearRampToValueAtTime(0, now + rel); try { src.stop(now + rel + 0.05); } catch (e) {} setTimeout(() => g.disconnect(), rel * 1000 + 200); }
    };
  }

  let aRef = 440;
  function setARef(v) { aRef = v; Drone.retune(); }
  function freqOf(midi) { return aRef * Math.pow(2, (midi - 69) / 12); }

  /* ---------- timbres ---------- */
  const waves = {};
  function waveFor(timbre) {
    const c = getCtx();
    if (waves[timbre]) return waves[timbre];
    const N = 40, re = new Float32Array(N + 1), im = new Float32Array(N + 1);
    for (let n = 1; n <= N; n++) {
      let a;
      if (timbre === 'organ') a = [0, 1, 0.55, 0.32, 0.25, 0, 0.14, 0, 0.1][n] || 0;
      else if (timbre === 'sine') a = n === 1 ? 1 : 0;
      else a = Math.pow(n, -1.05) * (1 + 0.35 * Math.sin(n * 1.7));   // bowed-string like, uneven partials
      im[n] = a;
    }
    waves[timbre] = c.createPeriodicWave(re, im, { disableNormalization: false });
    return waves[timbre];
  }

  // A single sustained voice with body resonances; returns {setFreq, stop}
  function makeVoice(freq, timbre, out, level, sched) {
    const c = getCtx();
    if (timbre === 'cello' && bank) return makeSampleVoice(freq, out, level * 1.6, sched);
    const g = c.createGain(); g.gain.value = 0;
    let chain = g;
    const nodes = [];
    if (timbre === 'cello') {
      const peaks = [[280, 5, 1.1], [520, 2.5, 1.4], [1150, 3.5, 1.6], [2600, 4, 1.8]];
      let prev = null; const first = c.createBiquadFilter(); first.type = 'lowpass'; first.frequency.value = 4200; first.Q.value = 0.5;
      prev = first;
      for (const [f, gain, q] of peaks) {
        const b = c.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.gain.value = gain; b.Q.value = q;
        prev.connect(b); prev = b; nodes.push(b);
      }
      prev.connect(g); chain = first; nodes.push(first);
    } else if (timbre === 'organ') {
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000; lp.connect(g); chain = lp; nodes.push(lp);
    }
    const detunes = timbre === 'sine' ? [0] : [-1.5, 0, 1.5];
    const oscs = detunes.map(dt => {
      const o = c.createOscillator();
      o.setPeriodicWave(waveFor(timbre));
      o.frequency.value = freq; o.detune.value = dt;
      const og = c.createGain(); og.gain.value = 1 / detunes.length;
      o.connect(og); og.connect(chain);
      if (sched) { o.start(sched.start); o.stop(sched.start + sched.dur + 0.4); } else o.start();
      return o;
    });
    // slow "bow" swell so the sound breathes without changing pitch
    let lfo = null;
    if (timbre === 'cello') {
      lfo = c.createOscillator(); lfo.frequency.value = 0.23;
      const lg = c.createGain(); lg.gain.value = level * 0.06;
      lfo.connect(lg); lg.connect(g.gain); lfo.start();
    }
    g.connect(out);
    if (sched) {
      const t = sched.start, e = sched.start + sched.dur;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.04);
      g.gain.setValueAtTime(level, e); g.gain.linearRampToValueAtTime(0, e + 0.12);
      if (lfo) lfo.stop(e + 0.4);
      setTimeout(() => g.disconnect(), (e - c.currentTime + 1) * 1000);
      return null;
    }
    const t = c.currentTime;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.45);
    return {
      setFreq(f) { oscs.forEach(o => o.frequency.setTargetAtTime(f, c.currentTime, 0.03)); },
      setLevel(l) { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(l, c.currentTime, 0.08); },
      stop(rel = 0.35) {
        const now = c.currentTime;
        g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now); g.gain.linearRampToValueAtTime(0, now + rel);
        setTimeout(() => { oscs.forEach(o => { try { o.stop(); } catch (e) {} }); if (lfo) try { lfo.stop(); } catch (e) {} g.disconnect(); }, rel * 1000 + 80);
      }
    };
  }

  /* ---------- drone ---------- */
  const Drone = {
    voices: [], notes: [], timbre: 'cello', volume: 0.6, bus: null, playing: false,
    start(notes, timbre, volume) {
      const c = getCtx();
      this.stop(0.15);
      this.notes = notes.slice(); this.timbre = timbre || this.timbre; this.volume = volume != null ? volume : this.volume;
      this.bus = c.createGain(); this.bus.gain.value = 1; this.bus.connect(master); this.bus.connect(wetIn);
      const lv = this.level();
      this.voices = this.notes.map((m, i) => makeVoice(freqOf(m), this.timbre, this.bus, lv * (i === 0 ? 1 : 0.7)));
      this.playing = true;
      if (this.timbre === 'cello' && !bank) {
        const want = this.notes.join(',');
        loadBank().then(b => { if (b && this.playing && this.timbre === 'cello' && this.notes.join(',') === want) this.start(this.notes, 'cello', this.volume); });
      }
    },
    level() { return 0.32 * this.volume / Math.sqrt(Math.max(1, this.notes.length)); },
    setVolume(v) { this.volume = v; const lv = this.level(); this.voices.forEach((vo, i) => vo.setLevel(lv * (i === 0 ? 1 : 0.7))); },
    retune() { if (this.playing) this.voices.forEach((v, i) => v.setFreq(freqOf(this.notes[i]))); },
    stop(rel) { this.voices.forEach(v => v.stop(rel)); this.voices = []; this.playing = false; }
  };

  // a plucked/bowed reference note of fixed length (used for "play scale" and reference strings)
  // notes still sounding or queued, so leaving a screen can silence them
  const queued = new Set();
  function stopNotes() { queued.forEach(b => b.disconnect()); queued.clear(); }
  function playNote(midi, when, dur, timbre, level) {
    const c = getCtx();
    const t0 = Math.max(when || 0, c.currentTime + 0.02);
    const bus = c.createGain(); bus.connect(master); bus.connect(wetIn); queued.add(bus);
    makeVoice(freqOf(midi), timbre || 'cello', bus, level || 0.26, { start: t0, dur });
    setTimeout(() => { bus.disconnect(); queued.delete(bus); }, (t0 - c.currentTime + dur + 1.5) * 1000);
  }

  /* ---------- metronome ---------- */
  // the start of a bar: a wood-block clack. A bright strike (noise, high-passed, so the mic's click detector still
  // finds it) over a few inharmonic partials with a tiny downward bend, like a hard stick on wood. Everything has died
  // away (−60 dB) within 45 ms, inside the window the pitch detector ignores around each click.
  function clack(c, dest, t, noise) {
    const out = c.createGain(); out.gain.value = 0.5; out.connect(dest);   // ~5 dB above an ordinary beat
    const src = c.createBufferSource(), hp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 1800; hp.Q.value = 0.7;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.1, t + 0.0005); g.gain.exponentialRampToValueAtTime(0.001, t + 0.014);
    src.connect(hp); hp.connect(g); g.connect(out); src.start(t); src.stop(t + 0.03);
    for (const [f, a, d] of [[1120, 0.42, 0.045], [2610, 0.26, 0.032], [4180, 0.12, 0.02]]) {
      const o = c.createOscillator(), og = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f * 1.05, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.008);
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(a, t + 0.0008); og.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(og); og.connect(out); o.start(t); o.stop(t + d + 0.005);
    }
  }
  // an ordinary beat (kind 1) or a subdivision (0): an unpitched tick (band-passed noise) so the pitch detector can't
  // mistake it for a note
  function tick(c, dest, t, kind, noise) {
    if (kind === 2) { clack(c, dest, t, noise); return; }
    const src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = noise;
    bp.type = 'bandpass'; bp.frequency.value = kind === 1 ? 3000 : 2400; bp.Q.value = 1.4;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(kind === 0 ? 0.35 : 0.9, t + 0.001);
    g.gain.exponentialRampToValueAtTime(0.001, t + (kind === 0 ? 0.018 : 0.03));
    src.connect(bp); bp.connect(g); g.connect(dest); src.start(t); src.stop(t + 0.05);
  }
  function noiseFor(c) { const n = Math.round(c.sampleRate * 0.05), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; }
  /* The metronome has its own way out, past the leveller the drone and the notes share, so it can go as loud as the device
     allows. The gain comes first and a soft limit after it: turned up, a click doesn't only get taller (it can't, past
     full scale) but fuller, which is what makes it carry over a loud violin. */
  function metroOut(c) {
    const pre = c.createGain(), lim = c.createWaveShaper(), n = 4097, curve = new Float32Array(n);
    // the curve covers inputs of ±1, so what goes in is scaled down by 32 and the curve works on the full size
    for (let i = 0; i < n; i++) curve[i] = 0.98 * Math.tanh((i / (n - 1) * 2 - 1) * 32);
    lim.curve = curve; pre.connect(lim); lim.connect(c.destination); return pre;
  }
  // v: 0 to 1, in even steps of loudness from barely there to all there is
  const metroGain = v => (v <= 0 ? 0 : Math.pow(10, (-24 + 50 * v) / 20) / 32);
  const Metro = {
    vol: 0.5, _outG: null, _noise: null,
    on: false, bpm: 80, beats: 4, sub: 1, accent: true, ramp: null, onTick: null, beatLog: [], clickLog: [], muted: false,
    _next: 0, _beat: 0, _subi: 0, _bar: 0, _timer: null,
    start(cfg) {
      const c = getCtx();
      Object.assign(this, cfg || {});
      this.on = true; this.clickLog = []; this._beat = 0; this._subi = 0; this._bar = 0; this.beatLog = []; this._count = 0;
      this._next = c.currentTime + 0.08;
      clearInterval(this._timer);
      this._timer = setInterval(() => this._schedule(), 25);
    },
    stop() { this.on = false; clearInterval(this._timer); },
    setVol(v) { this.vol = v; this.muted = v <= 0; if (this._outG) this._outG.gain.setTargetAtTime(metroGain(v), ctx.currentTime, 0.01); },
    _out() { if (!this._outG) { this._outG = metroOut(ctx); this._outG.gain.value = metroGain(this.vol); this._noise = noiseFor(ctx); } return this._outG; },
    _click(t, kind) {
      tick(ctx, this._out(), t, kind, this._noise);
      this.clickLog.push({ t, seen: false }); if (this.clickLog.length > 48) this.clickLog.shift();
    },
    // one beat on its own, to hear how loud it is
    sample() { const c = getCtx(); if (this.vol > 0) this._click(c.currentTime + 0.03, 1); },
    _schedule() {
      const c = ctx;
      while (this._next < c.currentTime + 0.12) {
        const t = this._next;
        const main = this._subi === 0;
        const kind = !main ? 0 : (this._beat === 0 && this.accent && this.beats > 1) ? 2 : 1;
        if (!this.muted) this._click(t, kind);
        if (main) { this.beatLog.push({ t, beat: this._beat, n: this._count++ }); if (this.beatLog.length > 64) this.beatLog.shift(); }
        if (main && this.onTick) {
          const info = { beat: this._beat, bar: this._bar, bpm: this.bpm };
          setTimeout(() => this.onTick && this.onTick(info), Math.max(0, (t - c.currentTime) * 1000));
        }
        this._next += 60 / this.bpm / this.sub;
        this._subi++;
        if (this._subi >= this.sub) {
          this._subi = 0; this._beat++;
          if (this._beat >= this.beats) {
            this._beat = 0; this._bar++;
            const r = this.ramp;
            if (r && r.on && r.every > 0 && this._bar % r.every === 0) {
              const dir = Math.sign(r.to - this.bpm);
              if (dir !== 0) this.bpm = dir > 0 ? Math.min(r.to, this.bpm + r.step) : Math.max(r.to, this.bpm - r.step);
            }
          }
        }
      }
    }
  };

  /* ---------- pitch detection (YIN) ---------- */
  function yin(buf, sr, minF, maxF, thresh) {
    const tauMin = Math.floor(sr / maxF), tauMax = Math.min(Math.floor(sr / minF), Math.floor(buf.length / 2));
    const W = buf.length - tauMax;
    const d = new Float32Array(tauMax + 1);
    for (let tau = 1; tau <= tauMax; tau++) {
      let s = 0;
      for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + tau]; s += x * x; }
      d[tau] = s;
    }
    const raw = d.slice();   // plain difference, kept for the octave check
    // cumulative mean normalised difference
    let run = 0; d[0] = 1;
    for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; d[tau] = run ? d[tau] * tau / run : 1; }
    let tau = -1;
    for (let t = tauMin; t <= tauMax; t++) {
      if (d[t] < thresh) {
        while (t + 1 <= tauMax && d[t + 1] < d[t]) t++;
        tau = t; break;
      }
    }
    if (tau < 0) return null;
    // Octave candidate. A tone whose odd harmonics are weak (common on the violin) looks almost periodic at half its
    // true period, so the detector can lock on an octave too high. From one snapshot that can't be told apart from a
    // real note with the octave below ringing (an open string, the drone), so the dip an octave down is only
    // reported here; the caller decides using what it expects to hear.
    const dipNear = c => { let best = -1; for (let t = Math.max(tauMin, c - 4); t <= Math.min(tauMax - 1, c + 4); t++) if (best < 0 || d[t] < d[best]) best = t; return best; };
    let sub = null;
    // depth of the plain difference at a dip, interpolated between samples so short periods aren't penalised for
    // falling between two sample positions
    const rawMin = t => { const a = raw[t - 1], b = raw[t], cc = raw[t + 1], den = a - 2 * b + cc; return den > 0 ? Math.max(0, b - (a - cc) * (a - cc) / (8 * den)) : b; };
    if (2 * tau + 4 < tauMax) { const t2 = dipNear(2 * tau); if (t2 > 0) sub = { tau: t2, d: d[t2], r: rawMin(t2) / Math.max(1e-12, rawMin(tau)) }; }
    const interp = t => { const a = d[t - 1], b = d[t], cc = d[t + 1] !== undefined ? d[t + 1] : b, den = a - 2 * b + cc; return t + (den ? 0.5 * (a - cc) / den : 0); };
    return {
      freq: sr / interp(tau), clarity: 1 - d[tau], d: d[tau],
      sub: sub ? { freq: sr / interp(sub.tau), clarity: 1 - sub.d, ratio: sub.r } : null
    };
  }

  const Mic = {
    stream: null, src: null, analyser: null, hf: null, buf: null, hbuf: null, listeners: new Set(), running: false, _raf: 0,
    recorder: null, chunks: [], lastPitch: null,
    aec: false, gate: true, expect: null, also: null, _stable: null, _hist: [], thresh: 0.006, floor: null, _nBuf: [], _nT: 0,
    // how long after a click is scheduled it reaches the analyser (output + input latency); learnt from the clicks themselves
    lags: [], clickLag: null, _hfHist: [],
    async restart(aec) { this.aec = !!aec; if (this.running) { this.stop(); await this.start(); } },
    // two panels can ask for the microphone at the same moment: they share one start (two would double every reading)
    start() {
      if (this.running) return Promise.resolve(true);
      if (!this._starting) this._starting = this._open().finally(() => { this._starting = null; });
      return this._starting;
    },
    onLost: null,   // called if the microphone is taken away (another app, or unplugged)
    async _open() {
      const c = getCtx();
      const stream = this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: this.aec, noiseSuppression: false, autoGainControl: false } });
      stream.getAudioTracks().forEach(t => { t.onended = () => { if (this.stream === stream) { this.stop(); if (this.onLost) this.onLost(); } }; });
      this.src = c.createMediaStreamSource(this.stream);
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110;   // low enough to keep the G string's fundamental strong
      this.analyser = c.createAnalyser(); this.analyser.fftSize = 2048;
      this.src.connect(hp); hp.connect(this.analyser);
      // a high band (above most violin energy) to spot metronome ticks arriving at the mic
      const hp2 = c.createBiquadFilter(); hp2.type = 'highpass'; hp2.frequency.value = 2200; hp2.Q.value = 0.7;
      const hp3 = c.createBiquadFilter(); hp3.type = 'highpass'; hp3.frequency.value = 2200; hp3.Q.value = 0.7;
      this.hf = c.createAnalyser(); this.hf.fftSize = 512;
      this.src.connect(hp2); hp2.connect(hp3); hp3.connect(this.hf);
      this.buf = new Float32Array(2048); this.hbuf = new Float32Array(512);
      this.running = true;
      const loop = () => {
        if (!this.running) return;
        this._tick();
        this._raf = requestAnimationFrame(loop);
      };
      loop();
      return true;
    },
    stop() {
      this.running = false; cancelAnimationFrame(this._raf);
      if (this.stream) this.stream.getTracks().forEach(t => t.stop());
      if (this.src) { try { this.src.disconnect(); } catch (e) {} this.src = null; }
      this.stream = null;
    },
    lag() {
      if (this.clickLag != null) return this.clickLag;
      return (ctx && (ctx.outputLatency || ctx.baseLatency) || 0.02) + 0.03;
    },
    // learn the click-to-mic delay: for each click, the loudest high-band moment in the 0.4 s after it
    _learn(now) {
      const H = this._hfHist;
      for (const ck of Metro.clickLog) {
        if (ck.seen || now - ck.t < 0.45) continue;
        ck.seen = true;
        const w = H.filter(h => h.t >= ck.t && h.t <= ck.t + 0.4);
        if (w.length < 8) continue;
        let mx = w[0]; for (const h of w) if (h.e > mx.e) mx = h;
        const es = w.map(h => h.e).sort((a, b) => a - b), med = es[es.length >> 1];
        if (mx.e < 0.002 || mx.e < med * 3) continue;
        this.lags.push(mx.t - ck.t); if (this.lags.length > 9) this.lags.shift();
        if (this.lags.length >= 3) { const l = this.lags.slice().sort((a, b) => a - b); this.clickLag = l[l.length >> 1]; }
      }
    },
    // true when the newest pitch frame (the last ~43 ms) overlaps a click as heard by the mic
    _clicked(now) {
      if (!this.gate || (!Metro.on && !Metro.clickLog.length)) return false;
      const L = this.lag(), sure = this.clickLag != null;
      const before = sure ? 0.015 : 0.035, after = (sure ? 0.075 : 0.11);
      for (let i = Metro.clickLog.length - 1; i >= 0; i--) {
        const c = Metro.clickLog[i].t + L;
        if (now >= c - before && now <= c + after) return true;
        if (c + after < now - 0.5) break;
      }
      return false;
    },
    _tick() {
      const a = this.analyser; if (!a) return;
      const now = ctx.currentTime;
      a.getFloatTimeDomainData(this.buf);
      let s = 0; for (let i = 0; i < this.buf.length; i++) s += this.buf[i] * this.buf[i];
      const rms = Math.sqrt(s / this.buf.length);
      if (Metro.clickLog.length && !Metro.muted) {
        this.hf.getFloatTimeDomainData(this.hbuf);
        let e = 0; for (let i = 0; i < this.hbuf.length; i++) e += this.hbuf[i] * this.hbuf[i];
        this._hfHist.push({ t: now, e: Math.sqrt(e / this.hbuf.length) });
        while (this._hfHist.length && now - this._hfHist[0].t > 3) this._hfHist.shift();
        this._learn(now);
      }
      const gated = !Metro.muted && this._clicked(now);
      // Sensitivity follows the room. The quiet level (the 3rd percentile of the last minute, sampled ten times a
      // second) sets how quiet a sound can be and still be read: 3.5 times that, between 0.0005 and the old fixed
      // 0.006. So in a quiet room a heavily muted violin still registers, and a noisy room doesn't produce noise.
      if (now - this._nT > 0.1) {
        this._nT = now; this._nBuf.push(rms); if (this._nBuf.length > 600) this._nBuf.shift();
        if (this._nBuf.length >= 20) { const b = this._nBuf.slice().sort((x, y) => x - y); this.floor = b[Math.floor(b.length * 0.03)]; this.thresh = Math.min(0.006, Math.max(0.0005, this.floor * 3.5)); }
      }
      let midi = null, freq = null, clarity = 0;
      if (rms > this.thresh && !gated) {
        const r = yin(this.buf, ctx.sampleRate, 170, 3200, 0.1);   // 0.1: the usual YIN threshold; higher locks onto octaves more often
        if (r) clarity = r.clarity;
        if (r && r.clarity > 0.8) {
          freq = r.freq; midi = 69 + 12 * Math.log2(freq / aRef);
          // Unclear cases: if the note an octave down is what we expect (the play-along's current note) or what
          // was just sounding, and its dip is nearly as deep, take the lower octave. A real leap up an octave has an
          // equally deep dip only at its own period, so it isn't folded unless the context says otherwise.
          if (r.sub && r.sub.clarity > 0.8) {
            const low = midi - 12, near = m => m != null && (Array.isArray(m) ? m.some(x => Math.abs(low - x) < 0.7) : Math.abs(low - m) < 0.7);
            // the play-along knows the notes due now and next: an octave above one of them is the detector, not the player
            // also: notes that may well be sounding though they aren't due (the one just passed, the open strings). A little
            // stricter, since the octave above could be meant
            let fold = near(this.expect) && r.sub.ratio < 1 || near(this.also) && r.sub.ratio < 0.5;
            // a note that flips up an octave mid-note for a moment is the detector too; a real leap up an octave
            // that lasts more than 0.15 s is let through
            if (!fold && near(this._stable) && r.sub.ratio < 0.3) { this._upSince = this._upSince || now; fold = now - this._upSince < 0.15; }
            else if (!near(this._stable)) this._upSince = 0;
            if (fold) { freq = r.sub.freq; midi = low; }
          }
        }
      }
      // the pitch held over the last ~0.2 s (median), for the octave check above
      this._hist = (this._hist || []).filter(h => now - h.t < 0.2);
      if (midi != null) this._hist.push({ t: now, m: midi });
      if (this._hist.length >= 6) { const ms = this._hist.map(h => h.m).sort((a, b) => a - b); this._stable = ms[ms.length >> 1]; }
      else if (!this._hist.length) this._stable = null;
      // while a click may be reaching the mic the pitch isn't trusted, but it's passed on separately (hid) for anything that
      // knows which few notes to expect and can tell a real one from the click
      let hid = null; if (gated && rms > this.thresh) { const r = yin(this.buf, ctx.sampleRate, 170, 3200, 0.15); if (r && r.clarity > 0.8) hid = 69 + 12 * Math.log2(r.freq / aRef); }
      const ev = { t: now, midi, freq, rms, clarity, gated, hid };
      this.lastPitch = ev;
      this.listeners.forEach(fn => fn(ev));
    },
    on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
    startRecording() {
      if (!this.stream || !window.MediaRecorder) return false;
      this.chunks = [];
      const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', ''];
      const type = types.find(t => !t || MediaRecorder.isTypeSupported(t));
      this.recorder = new MediaRecorder(this.stream, type ? { mimeType: type } : undefined);
      this.recorder.ondataavailable = e => { if (e.data && e.data.size) this.chunks.push(e.data); };
      this.recorder.start(250);
      return true;
    },
    stopRecording() {
      return new Promise(res => {
        const r = this.recorder; if (!r) return res(null);
        if (r.state === 'inactive') { this.recorder = null; return res(this.chunks.length ? new Blob(this.chunks, { type: r.mimeType || 'audio/webm' }) : null); }
        r.onstop = () => res(new Blob(this.chunks, { type: r.mimeType || 'audio/webm' }));
        r.stop(); this.recorder = null;
      });
    }
  };

  root.Audio2 = { loadBank, getCtx, setARef, freqOf, Drone, Metro, Mic, playNote, stopNotes, yin, clack, metro: { tick, noiseFor, metroOut, metroGain }, get aRef() { return aRef; } };
})(window);
