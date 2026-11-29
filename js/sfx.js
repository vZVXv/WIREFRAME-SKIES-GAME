'use strict';
/* ===== Procedural Web Audio Engine: Jet Turbines, Afterburner, Wind/Airbrake, Water Skim, Rain & Tactical Combat SFX ===== */
const SFX_KEY = 'wireframeSkies.audio.v1';

const ENGINE_PROFILES = {
  // Single-engine agile fighters: crisp, higher-pitched turbine spool
  f16:     { f1: 128, f2: 262, lp: 440, ab: 0.95, whine: 0.95 },
  mirage:  { f1: 136, f2: 280, lp: 460, ab: 1.00, whine: 1.05 },
  gripen:  { f1: 132, f2: 270, lp: 430, ab: 0.90, whine: 0.95 },
  f35:     { f1: 108, f2: 224, lp: 520, ab: 1.15, whine: 0.85 },
  shinden: { f1: 142, f2: 294, lp: 500, ab: 1.08, whine: 1.12 },
  // Twin-engine heavy fighters & interceptors: broader, deeper twin-spool growl
  f22:     { f1: 102, f2: 212, lp: 490, ab: 1.12, whine: 0.90 },
  su35:    { f1: 98,  f2: 204, lp: 510, ab: 1.16, whine: 0.92 },
  su57:    { f1: 104, f2: 218, lp: 530, ab: 1.18, whine: 0.98 },
  mig31:   { f1: 92,  f2: 196, lp: 580, ab: 1.30, whine: 1.08 },
  // Hypersonic combined-cycle turbine-scramjet: deep twin-duct resonance + supersonic ramjet roar transition
  sr72:    { f1: 80,  f2: 168, lp: 640, ab: 1.46, whine: 1.18, scram: 1.0 },
  // Attack & stealth bombers: iconic turbofan hum / deep stealth drone
  a10:     { f1: 158, f2: 324, lp: 340, ab: 0.65, whine: 1.25 },
  f117:    { f1: 88,  f2: 178, lp: 380, ab: 0.72, whine: 0.72 },
  b2:      { f1: 76,  f2: 156, lp: 350, ab: 0.68, whine: 0.65 }
};

const SFX = {
  ctx: null, master: null, comp: null, gFilter: null,
  muted: false, volume: 0.85, engineVol: 0.80,
  brownBuf: null, whiteBuf: null,
  loops: null,

  loadPrefs() {
    try {
      const s = JSON.parse(localStorage.getItem(SFX_KEY) || '{}') || {};
      if (typeof s.volume === 'number' && Number.isFinite(s.volume)) this.volume = clamp(s.volume, 0, 1.5);
      if (typeof s.engineVol === 'number' && Number.isFinite(s.engineVol)) this.engineVol = clamp(s.engineVol, 0, 1.5);
      if (typeof s.muted === 'boolean') this.muted = s.muted;
    } catch (e) {}
  },
  savePrefs() {
    try {
      localStorage.setItem(SFX_KEY, JSON.stringify({ volume: this.volume, engineVol: this.engineVol, muted: this.muted }));
    } catch (e) {}
  },
  setMuted(v) {
    this.muted = !!v;
    this.savePrefs();
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, now, 0.04);
    }
    if (this.muted) this.silenceLoops();
  },
  setVolume(v) {
    this.volume = clamp(v, 0, 1.5);
    this.savePrefs();
    if (this.master && this.ctx && !this.muted) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  },
  setEngineVol(v) {
    this.engineVol = clamp(v, 0, 1.5);
    this.savePrefs();
  },

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -10;
      this.comp.knee.value = 18;
      this.comp.ratio.value = 6;
      this.comp.attack.value = 0.004;
      this.comp.release.value = 0.14;
      this.gFilter = this.ctx.createBiquadFilter();
      this.gFilter.type = 'lowpass';
      this.gFilter.frequency.value = 22000;
      this.gFilter.Q.value = 0.7;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.gFilter);
      this.gFilter.connect(this.comp);
      this.comp.connect(this.ctx.destination);
      this.initLoops();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  },

  get out() { return this.master || (this.ctx && this.ctx.destination); },

  getBrownNoise() {
    if (!this.ctx) return null;
    if (!this.brownBuf) {
      const len = Math.floor(this.ctx.sampleRate * 3.0);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.065 * w) / 1.065;
        ch[i] = clamp(last * 3.6, -1, 1);
      }
      // Smooth loop crossfade at edges so zero click on wrap
      const fade = Math.min(2048, len >> 4);
      for (let i = 0; i < fade; i++) {
        const u = i / fade;
        ch[len - fade + i] = ch[len - fade + i] * (1 - u) + ch[i] * u;
      }
      this.brownBuf = buf;
    }
    return this.brownBuf;
  },

  getWhiteNoise() {
    if (!this.ctx) return null;
    if (!this.whiteBuf) {
      const len = Math.floor(this.ctx.sampleRate * 2.5);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        ch[i] = clamp((b0 + b1 + b2 + w * 0.18) * 1.4, -1, 1);
      }
      const fade = Math.min(1024, len >> 4);
      for (let i = 0; i < fade; i++) {
        const u = i / fade;
        ch[len - fade + i] = ch[len - fade + i] * (1 - u) + ch[i] * u;
      }
      this.whiteBuf = buf;
    }
    return this.whiteBuf;
  },

  /* ---- Continuous Multi-Layer Flight Synthesizer (Turbine + Jet Roar + Afterburner + Wind/Brake + Water Skim + Rain) ---- */
  initLoops() {
    if (!this.ctx || this.loops) return;
    const ctx = this.ctx, dest = this.out;
    const brown = this.getBrownNoise(), white = this.getWhiteNoise();

    // 1. Jet Turbine Whine (dual detuned oscillators -> resonant bandpass)
    const turbOsc1 = ctx.createOscillator(); turbOsc1.type = 'sawtooth'; turbOsc1.frequency.value = 120;
    const turbOsc2 = ctx.createOscillator(); turbOsc2.type = 'triangle'; turbOsc2.frequency.value = 246;
    const turbFilt = ctx.createBiquadFilter(); turbFilt.type = 'bandpass'; turbFilt.frequency.value = 320; turbFilt.Q.value = 2.6;
    const turbGain = ctx.createGain(); turbGain.gain.value = 0;
    turbOsc1.connect(turbFilt); turbOsc2.connect(turbFilt); turbFilt.connect(turbGain); turbGain.connect(dest);
    turbOsc1.start(); turbOsc2.start();

    // 2. Jet Exhaust Roar (brown noise -> lowpass)
    const roarSrc = ctx.createBufferSource(); roarSrc.buffer = brown; roarSrc.loop = true;
    const roarFilt = ctx.createBiquadFilter(); roarFilt.type = 'lowpass'; roarFilt.frequency.value = 380; roarFilt.Q.value = 0.8;
    const roarGain = ctx.createGain(); roarGain.gain.value = 0;
    roarSrc.connect(roarFilt); roarFilt.connect(roarGain); roarGain.connect(dest);
    roarSrc.start();

    // 3. Afterburner Crackle + Sub Rumble
    const abSrc = ctx.createBufferSource(); abSrc.buffer = white; abSrc.loop = true;
    const abFilt = ctx.createBiquadFilter(); abFilt.type = 'bandpass'; abFilt.frequency.value = 240; abFilt.Q.value = 0.65;
    const abSub = ctx.createOscillator(); abSub.type = 'sawtooth'; abSub.frequency.value = 54;
    const abSubFilt = ctx.createBiquadFilter(); abSubFilt.type = 'lowpass'; abSubFilt.frequency.value = 135;
    const abGain = ctx.createGain(); abGain.gain.value = 0;
    abSrc.connect(abFilt); abFilt.connect(abGain);
    abSub.connect(abSubFilt); abSubFilt.connect(abGain);
    abGain.connect(dest);
    abSrc.start(); abSub.start();

    // 4. Airflow / High-G / Airbrake Wind Rush
    const windSrc = ctx.createBufferSource(); windSrc.buffer = white; windSrc.loop = true;
    const windFilt = ctx.createBiquadFilter(); windFilt.type = 'bandpass'; windFilt.frequency.value = 650; windFilt.Q.value = 1.2;
    const windGain = ctx.createGain(); windGain.gain.value = 0;
    windSrc.connect(windFilt); windFilt.connect(windGain); windGain.connect(dest);
    windSrc.start();

    // 5. Low-Altitude Water-Skim Spray Whoosh
    const skimSrc = ctx.createBufferSource(); skimSrc.buffer = white; skimSrc.loop = true;
    const skimFilt = ctx.createBiquadFilter(); skimFilt.type = 'bandpass'; skimFilt.frequency.value = 1450; skimFilt.Q.value = 0.7;
    const skimGain = ctx.createGain(); skimGain.gain.value = 0;
    skimSrc.connect(skimFilt); skimFilt.connect(skimGain); skimGain.connect(dest);
    skimSrc.start();

    // 6. Rain / Storm Weather Bed
    const rainSrc = ctx.createBufferSource(); rainSrc.buffer = white; rainSrc.loop = true;
    const rainFilt = ctx.createBiquadFilter(); rainFilt.type = 'highpass'; rainFilt.frequency.value = 1600;
    const rainGain = ctx.createGain(); rainGain.gain.value = 0;
    rainSrc.connect(rainFilt); rainFilt.connect(rainGain); rainGain.connect(dest);
    rainSrc.start();

    this.loops = {
      turbOsc1, turbOsc2, turbFilt, turbGain,
      roarFilt, roarGain,
      abFilt, abSub, abGain,
      windFilt, windGain,
      skimFilt, skimGain,
      rainFilt, rainGain
    };
  },

  silenceLoops() {
    if (!this.loops || !this.ctx) return;
    const now = this.ctx.currentTime, L = this.loops;
    L.turbGain.gain.setTargetAtTime(0, now, 0.06);
    L.roarGain.gain.setTargetAtTime(0, now, 0.06);
    L.abGain.gain.setTargetAtTime(0, now, 0.06);
    L.windGain.gain.setTargetAtTime(0, now, 0.06);
    L.skimGain.gain.setTargetAtTime(0, now, 0.06);
    L.rainGain.gain.setTargetAtTime(0, now, 0.06);
    if (this.gFilter) this.gFilter.frequency.setTargetAtTime(22000, now, 0.08);
  },

  updateFlight(p) {
    if (!this.loops || !this.ctx || this.ctx.state !== 'running') return;
    if (this.muted || !p || !p.active) { this.silenceLoops(); return; }

    const now = this.ctx.currentTime, L = this.loops;
    const ev = this.engineVol;
    const prof = ENGINE_PROFILES[p.acId] || ENGINE_PROFILES.f16;
    const altOff = !!p.altEngineOff;
    const altS = clamp(p.altStarve || 0, 0, 1);
    const altF = clamp(p.altFlameout || 0, 0, 1);
    const thrMul = altOff ? 0 : (altS > 0 ? clamp((1 - altS * 0.65) * (1 - altF * 0.72), 0.10, 1) : 1);
    const thr = altOff ? 0 : clamp((p.thr || 0.5) * thrMul, 0.08, 1.38);
    const spdNorm = clamp((p.speed || 30) / 68, 0.1, 1.25);
    const coughK = clamp(p.engCough || 0, 0, 1);
    const ab = altOff ? 0 : clamp((thr - 1.02) / 0.33, 0, 1) * (1 - altS * 0.85) * (1 - altF) * (1 - coughK * 0.78);
    const cockpitK = p.cockpit ? 0.68 : 1.0;
    const ordK = p.ordCam ? 0.22 : 1.0; // quieten own jet engine while riding bomb/missile cam

    // 1. Turbine whine (spools down to silence when flamed out >8000 m)
    const rpm = altOff ? 0.22 : (0.62 + thr * 0.62 + spdNorm * 0.16);
    const spoolTau = altOff ? 0.32 : 0.07;
    L.turbOsc1.frequency.setTargetAtTime(prof.f1 * rpm, now, spoolTau);
    L.turbOsc2.frequency.setTargetAtTime(prof.f2 * rpm * 1.015, now, spoolTau);
    L.turbFilt.frequency.setTargetAtTime((prof.f2 * 1.35) * rpm, now, spoolTau);
    const turbVol = altOff ? 0 : (0.016 + thr * 0.022) * prof.whine * (p.cockpit ? 1.15 : 0.85) * ordK * ev;
    L.turbGain.gain.setTargetAtTime(turbVol, now, altOff ? 0.22 : 0.07);

    // 2. Jet exhaust roar (cuts cleanly on flameout)
    const roarCut = (prof.lp * (0.55 + thr * 0.72 + spdNorm * 0.35)) * (p.cockpit ? 0.65 : 1.0);
    L.roarFilt.frequency.setTargetAtTime(clamp(roarCut, 140, 2200), now, 0.08);
    const roarVol = altOff ? 0 : (0.028 + thr * 0.056 + spdNorm * 0.022) * cockpitK * ordK * ev;
    L.roarGain.gain.setTargetAtTime(roarVol, now, altOff ? 0.18 : 0.08);

    // 3. Afterburner crackle & sub-rumble (+ SR-72 Darkstar high-Mach scramjet transition howl!)
    const scramAmt = (prof.scram && !altOff) ? clamp((spdNorm - 0.72) / 0.48, 0, 1) * (1 - altF) : 0;
    const abEff = Math.max(ab, scramAmt * 0.65);
    L.abFilt.frequency.setTargetAtTime(210 + ab * 260 + spdNorm * 90 + scramAmt * 340, now, 0.07);
    L.abSub.frequency.setTargetAtTime(48 + ab * 20 + scramAmt * 26, now, 0.08);
    const abVol = abEff * 0.078 * prof.ab * cockpitK * ordK * ev;
    L.abGain.gain.setTargetAtTime(abVol, now, 0.07);

    // 4. Airflow / High-G / Airbrake wind rush
    const gAmt = clamp((Math.abs(p.gLoad || 1) - 3.0) / 5.5, 0, 1);
    const brkAmt = p.airbrake ? 1 : 0;
    const bufAmt = clamp(p.buffet || 0, 0, 1);
    const windCut = 420 + spdNorm * 780 + brkAmt * 460 + gAmt * 320;
    L.windFilt.frequency.setTargetAtTime(clamp(windCut, 280, 2600), now, 0.07);
    const windVol = (spdNorm * spdNorm * 0.020 + brkAmt * 0.048 + gAmt * 0.032 + bufAmt * 0.036) * ordK * ev;
    L.windGain.gain.setTargetAtTime(windVol, now, 0.07);

    // 5. Low-altitude water-skim spray whoosh
    const skim = clamp(p.waterSkim || 0, 0, 1);
    L.skimFilt.frequency.setTargetAtTime(950 + skim * 1550 + spdNorm * 450, now, 0.06);
    L.skimGain.gain.setTargetAtTime(skim * skim * 0.095 * (0.45 + spdNorm * 0.65) * ordK, now, 0.06);

    // 6. Rain / storm weather ambience
    const rain = clamp(p.rain || 0, 0, 1);
    L.rainFilt.frequency.setTargetAtTime(1400 + rain * 700, now, 0.12);
    L.rainGain.gain.setTargetAtTime(rain * 0.032 * (p.cockpit ? 0.65 : 1.0), now, 0.12);

    // 7. G-LOC / Blackout auditory muffling (tunnel hearing down to ~340 Hz)
    if (this.gFilter) {
      const muf = clamp(p.gloc || 0, 0, 1);
      const cutHz = muf > 0.02 ? lerp(18000, 340, Math.pow(muf, 0.68)) : 22000;
      this.gFilter.frequency.setTargetAtTime(cutHz, now, 0.08);
    }

    // 8. Damaged & high-altitude starved engine roughness modulation
    if (!altOff && (p.engDmg > 0.05 || altF > 0.05)) {
      const rough = Math.max(p.engDmg || 0, altS * 0.85, altF);
      const wob = 1 - rough * 0.26 * (0.5 + 0.5 * Math.sin(now * (21 + altS * 14)));
      L.turbOsc1.frequency.setTargetAtTime(prof.f1 * rpm * wob, now, 0.035);
      L.turbOsc2.frequency.setTargetAtTime(prof.f2 * rpm * 1.015 * wob, now, 0.035);
    }
  },

  /* ---- Core One-Shot Primitives ---- */
  tone(type, f0, f1, dur, vol, delay) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + (delay || 0);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, now);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    g.gain.setValueAtTime(Math.max(0.0005, vol), now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    o.connect(g); g.connect(this.out);
    o.start(now); o.stop(now + dur + 0.01);
  },

  noiseBurst(kind, fType, f0, f1, Q, dur, vol, attack, delay) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const buf = kind === 'white' ? this.getWhiteNoise() : this.getBrownNoise();
    if (!buf) return;
    const now = this.ctx.currentTime + (delay || 0);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = fType || 'lowpass';
    filt.frequency.setValueAtTime(f0, now);
    if (f1 && f1 !== f0) filt.frequency.exponentialRampToValueAtTime(Math.max(30, f1), now + dur);
    if (Q) filt.Q.value = Q;
    const g = this.ctx.createGain();
    const atk = Math.min(dur * 0.4, attack || 0.008);
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(Math.max(0.001, vol), now + atk);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    src.connect(filt); filt.connect(g); g.connect(this.out);
    const maxOff = Math.max(0, buf.duration - dur - 0.1);
    src.start(now, Math.random() * maxOff, dur + 0.04);
  },

  /* ---- Weapons & Combat Audio ---- */
  gun() {
    this.tone('sawtooth', 185 + Math.random() * 25, 58, 0.048, 0.048);
    this.noiseBurst('white', 'bandpass', 1750, 620, 1.4, 0.042, 0.055, 0.003);
  },
  cannon30() {
    this.tone('sawtooth', 112 + Math.random() * 14, 34, 0.072, 0.085);
    this.tone('square', 225, 76, 0.045, 0.036);
    this.noiseBurst('brown', 'lowpass', 950, 210, 0.8, 0.075, 0.095, 0.003);
  },
  gunOverheat() {
    // Metallic bolt lock + pressurized thermal steam hiss + subtle warning tone
    this.tone('square', 320, 120, 0.07, 0.065);
    this.noiseBurst('white', 'bandpass', 3600, 1400, 1.6, 0.58, 0.095, 0.018);
    this.tone('triangle', 620, 440, 0.14, 0.048, 0.04);
  },
  gunJam() {
    // Dry metallic trigger click while cannon is locked out cooling
    this.tone('square', 460, 220, 0.035, 0.045);
    this.noiseBurst('white', 'highpass', 2400, 1800, 1.5, 0.03, 0.035, 0.002);
  },
  gunCooled() {
    // Crisp two-tone ready chirp when barrel finishes cooling
    this.tone('sine', 680, 920, 0.065, 0.042);
    this.tone('sine', 980, 1220, 0.075, 0.045, 0.065);
  },
  missile() {
    this.noiseBurst('white', 'bandpass', 1800, 520, 0.9, 0.42, 0.13, 0.015);
    this.tone('triangle', 540, 115, 0.30, 0.085);
    this.tone('sawtooth', 150, 62, 0.26, 0.055);
  },
  bomb() {
    // Mechanical pylon release clunk + falling air whistle
    this.tone('triangle', 165, 62, 0.09, 0.075);
    this.noiseBurst('white', 'bandpass', 900, 420, 2.0, 0.12, 0.05, 0.005);
    this.tone('sine', 520, 210, 0.38, 0.026, 0.06);
  },
  rocket() {
    this.noiseBurst('white', 'bandpass', 1500, 480, 1.1, 0.18, 0.085, 0.006);
    this.tone('sawtooth', 260 + Math.random() * 30, 88, 0.15, 0.055);
  },
  laser() {
    this.tone('sawtooth', 280, 620, 0.42, 0.065);
    this.tone('sine', 960, 740, 0.55, 0.045);
    this.noiseBurst('white', 'bandpass', 2400, 1200, 3.0, 0.45, 0.045, 0.03);
  },
  flare() {
    this.noiseBurst('white', 'highpass', 1400, 900, 0.8, 0.16, 0.075, 0.004);
    this.tone('square', 440, 170, 0.08, 0.042);
    this.noiseBurst('white', 'bandpass', 2600, 1100, 1.2, 0.13, 0.055, 0.005, 0.07);
  },

  explosion(size, isWater) {
    const k = clamp(size || 1.0, 0.45, 2.2);
    const dur = 0.42 + k * 0.36;
    if (isWater) {
      // Water splash detonation: muffled sub-thump + huge foaming water crash!
      this.tone('sine', 120, 34, dur * 0.7, 0.12 * Math.min(1.4, k));
      this.noiseBurst('brown', 'lowpass', 520, 110, 0.7, dur, 0.14 * Math.min(1.4, k), 0.012);
      this.noiseBurst('white', 'bandpass', 2100, 520, 0.6, dur * 1.15, 0.13 * Math.min(1.4, k), 0.025);
    } else {
      // Air / ground detonation: shockwave crack + deep sub-bass boom
      this.tone('sawtooth', 165, 32, dur * 0.65, 0.11 * Math.min(1.4, k));
      this.noiseBurst('brown', 'lowpass', 620 + k * 140, 65, 0.9, dur, 0.18 * Math.min(1.4, k), 0.008);
      this.noiseBurst('white', 'bandpass', 1350, 280, 0.9, dur * 0.45, 0.095 * Math.min(1.4, k), 0.004);
    }
  },

  hit() {
    this.tone('triangle', 980, 460, 0.048, 0.062);
    this.noiseBurst('white', 'highpass', 2400, 1800, 1.0, 0.03, 0.032, 0.002);
  },
  kill(isBoss, isWater) {
    this.explosion(isBoss ? 2.0 : 1.05, !!isWater);
    this.tone('sine', 660, 1020, 0.13, 0.055, 0.03);
    if (isBoss) {
      this.explosion(1.7, !!isWater);
      this.tone('triangle', 520, 1040, 0.22, 0.07, 0.14);
      this.tone('sine', 780, 1560, 0.28, 0.065, 0.28);
    }
  },
  damage() {
    this.tone('sawtooth', 135, 34, 0.34, 0.14);
    this.noiseBurst('white', 'bandpass', 1400, 260, 1.5, 0.22, 0.13, 0.004);
    this.tone('square', 320, 180, 0.12, 0.055, 0.04);
  },

  /* ---- Flight Dynamics & Environment Events ---- */
  afterburnerIgnite() {
    this.tone('sine', 95, 38, 0.26, 0.13);
    this.noiseBurst('brown', 'lowpass', 480, 140, 0.8, 0.38, 0.15, 0.012);
    this.noiseBurst('white', 'bandpass', 920, 340, 0.7, 0.32, 0.08, 0.02);
  },
  sonicBoom() {
    // Classic supersonic double N-wave crack + chest-thump shockwave
    this.tone('sine', 130, 28, 0.36, 0.18);
    this.noiseBurst('brown', 'lowpass', 640, 75, 0.7, 0.45, 0.20, 0.004);
    this.noiseBurst('white', 'bandpass', 1650, 320, 0.7, 0.14, 0.13, 0.003);
    this.noiseBurst('white', 'bandpass', 1200, 240, 0.8, 0.18, 0.09, 0.004, 0.065);
  },
  airbrakeDeploy() {
    this.tone('triangle', 220, 140, 0.08, 0.045);
    this.noiseBurst('white', 'bandpass', 1350, 620, 1.2, 0.22, 0.065, 0.01);
  },
  flyby(intensity) {
    const k = clamp(intensity || 0.75, 0.25, 1.0);
    // Doppler jet scream sweeping high -> low as aircraft passes
    this.noiseBurst('white', 'bandpass', 1600 * k + 500, 240, 1.4, 0.65, 0.10 * k, 0.16);
    this.tone('sawtooth', 320 + k * 140, 95, 0.58, 0.032 * k);
  },
  thunder(intensity) {
    const k = clamp(intensity || 0.7, 0.25, 1.0);
    this.noiseBurst('brown', 'lowpass', 280 + k * 240, 52, 0.8, 1.95, 0.24 * k, 0.04);
    this.noiseBurst('white', 'bandpass', 900, 160, 0.9, 0.32, 0.09 * k, 0.008);
  },
  heatRumble(intensity) {
    // Muffled low-frequency distant intra-cloud rumble before main lightning strike
    const k = clamp(intensity || 0.45, 0.15, 0.85);
    this.noiseBurst('brown', 'lowpass', 170 + k * 95, 42, 0.7, 1.15, 0.095 * k, 0.12);
    this.noiseBurst('white', 'bandpass', 520, 180, 0.9, 0.22, 0.025 * k, 0.03);
  },

  /* ---- Avionics, Radar, Warnings & UI ---- */
  seek(progress) {
    const u = clamp(progress || 0, 0, 1);
    const f = 620 + u * 440;
    this.tone('sawtooth', f, f * 1.05, 0.06, 0.026);
  },
  lock() {
    this.tone('sine', 1120, 1520, 0.075, 0.055);
    this.tone('sine', 1520, 1640, 0.09, 0.05, 0.065);
  },
  targetSwitch() {
    this.tone('sine', 880, 1240, 0.05, 0.042);
  },
  weapSwitch(cat) {
    if (cat === 'bomb') this.tone('triangle', 420, 560, 0.065, 0.05);
    else if (cat === 'spec') this.tone('sawtooth', 520, 760, 0.06, 0.042);
    else this.tone('sine', 720, 940, 0.055, 0.048);
  },
  warn() {
    this.tone('square', 920, 680, 0.11, 0.055);
  },
  pullUp() {
    // GPWS iconic "WHOOP-WHOOP" rising double sweep
    this.tone('sawtooth', 580, 1080, 0.14, 0.062);
    this.tone('sawtooth', 580, 1080, 0.14, 0.062, 0.17);
  },
  stall() {
    this.tone('square', 480, 480, 0.06, 0.042);
    this.tone('square', 480, 480, 0.06, 0.042, 0.09);
  },
  overspeed(stress) {
    // Authentic cockpit overspeed clacker: crisp rapid metallic ticks + high-pitch alert chirp
    const s = clamp(stress || 0, 0, 1);
    const f = 1320 + s * 280;
    this.tone('square', f, f * 0.92, 0.032, 0.046);
    this.tone('square', f, f * 0.92, 0.032, 0.046, 0.055);
    this.tone('square', f, f * 0.92, 0.032, 0.046, 0.110);
  },
  airframeStress() {
    // Metallic airframe shudder & flutter groan under severe overspeed load
    this.tone('sawtooth', 92, 46, 0.28, 0.095);
    this.noiseBurst('brown', 'lowpass', 380, 95, 1.1, 0.32, 0.12, 0.01);
    this.tone('square', 680, 390, 0.11, 0.055, 0.04);
  },
  spin() {
    this.tone('square', 640, 420, 0.11, 0.065);
  },
  boss() {
    this.tone('sawtooth', 115, 78, 0.62, 0.105);
    this.tone('triangle', 230, 156, 0.55, 0.055, 0.08);
    this.noiseBurst('brown', 'lowpass', 320, 90, 1.0, 0.65, 0.08, 0.04);
  },
  wheelOpen() {
    this.tone('sine', 540, 780, 0.05, 0.038);
  },
  radio() {
    this.noiseBurst('white', 'bandpass', 2200, 1800, 2.5, 0.04, 0.03, 0.004);
    this.tone('sine', 980, 1320, 0.06, 0.045);
    this.tone('sine', 1320, 1540, 0.06, 0.035, 0.055);
  },
  unlockNode() {
    this.tone('triangle', 520, 780, 0.10, 0.07);
    this.tone('sine', 780, 1180, 0.16, 0.065, 0.075);
  },
  levelUp() {
    this.tone('triangle', 440, 660, 0.12, 0.075);
    this.tone('triangle', 660, 880, 0.14, 0.075, 0.095);
    this.tone('sine', 880, 1320, 0.28, 0.08, 0.195);
  },
  heartbeat(intensity) {
    const k = clamp(intensity || 0.7, 0.25, 1.0);
    // Double lub-dub chest thump (passes right through the G-LOC lowpass filter!)
    this.tone('sine', 68, 34, 0.12, 0.14 * k);
    this.tone('sine', 58, 30, 0.14, 0.11 * k, 0.14);
  },
  gStrain(intensity) {
    const k = clamp(intensity || 0.6, 0.2, 1.0);
    this.noiseBurst('white', 'bandpass', 1100, 680, 2.2, 0.22, 0.045 * k, 0.03);
  },
  sysFail() {
    // Master caution double chime + electrical arc crackle
    this.tone('square', 840, 620, 0.09, 0.065);
    this.tone('square', 620, 440, 0.11, 0.065, 0.11);
    this.noiseBurst('white', 'highpass', 2200, 1400, 1.4, 0.14, 0.055, 0.005);
  },
  engineSputter(isAB) {
    this.tone('sawtooth', 98, 42, 0.18, 0.075);
    this.noiseBurst('brown', 'lowpass', 420, 110, 0.9, 0.22, 0.09, 0.01);
    if (isAB) {
      // Crisp afterburner backfire pop right after the choke
      this.noiseBurst('white', 'bandpass', 720, 190, 0.9, 0.16, 0.095, 0.005, 0.18);
      this.tone('triangle', 145, 52, 0.14, 0.068, 0.18);
    }
  },
  cloudWhoosh(intensity) {
    const k = clamp(intensity || 0.7, 0.25, 1.0);
    // Soft airy cloud mist rush sweeping smoothly across the canopy
    this.noiseBurst('white', 'bandpass', 620, 1350, 0.75, 0.72, 0.055 * k, 0.18);
    this.noiseBurst('brown', 'lowpass', 360, 180, 0.7, 0.65, 0.042 * k, 0.15);
  },
  engineFlameout() {
    // Deep compressor stall thump + unwinding turbine spool-down whine
    this.tone('sawtooth', 140, 34, 0.55, 0.11);
    this.tone('triangle', 340, 72, 0.78, 0.058);
    this.noiseBurst('brown', 'lowpass', 520, 70, 0.8, 0.52, 0.13, 0.012);
    this.tone('square', 760, 520, 0.11, 0.055, 0.05);
  },
  padlock(on) {
    if (on) {
      this.tone('sine', 780, 1280, 0.07, 0.048);
      this.tone('sine', 1280, 1420, 0.06, 0.038, 0.06);
    } else {
      this.tone('sine', 1020, 620, 0.08, 0.042);
    }
  },
  bulletWhiz() {
    // Sharp supersonic tracer snap + Doppler zip right past the canopy
    const f = 1850 + Math.random() * 650;
    this.tone('sawtooth', f, f * 0.28, 0.095, 0.045);
    this.noiseBurst('white', 'bandpass', 2600 + Math.random() * 600, 620, 1.5, 0.11, 0.072, 0.004);
  },
  tailAlert() {
    // Urgent fighter RWR/six-o'clock warning chime
    this.tone('sawtooth', 760, 960, 0.09, 0.055);
    this.tone('sawtooth', 960, 760, 0.11, 0.055, 0.10);
  },
  sharkRumble() {
    // Ominous 2-note deep underwater Jaws-style bass pulse
    this.tone('sawtooth', 55, 52, 0.28, 0.095);
    this.tone('sine', 55, 50, 0.30, 0.11);
    this.tone('sawtooth', 58.5, 55, 0.32, 0.105, 0.36);
    this.tone('sine', 58.5, 53, 0.34, 0.12, 0.36);
  },
  sharkBreach() {
    // Massive ocean eruption roar + terrifying low monster surge!
    this.tone('sawtooth', 110, 42, 0.58, 0.15);
    this.tone('triangle', 165, 58, 0.48, 0.095, 0.04);
    this.noiseBurst('brown', 'lowpass', 720, 110, 0.8, 0.85, 0.22, 0.02);
    this.noiseBurst('white', 'bandpass', 2400, 520, 0.65, 0.92, 0.18, 0.03);
  },
  sharkBite() {
    // Thunderous bone-crunching jaw snap + metallic airframe crumple!
    this.tone('sawtooth', 180, 32, 0.28, 0.22);
    this.tone('square', 340, 68, 0.14, 0.14);
    this.noiseBurst('white', 'bandpass', 2800, 380, 1.1, 0.26, 0.20, 0.003);
    this.noiseBurst('brown', 'lowpass', 620, 60, 0.9, 0.55, 0.22, 0.006);
  },
  click() {
    this.tone('sine', 640, 860, 0.055, 0.042);
  }
};
SFX.loadPrefs();
