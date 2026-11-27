'use strict';
/* ===== Atmosphere & Shared Flight Scratch Vectors: Clouds, Rain, Lightning, Wakes & Sonic Booms ===== */
const _gmP = new V3(), _gmD = new V3(), _gmR = new V3(), _gmT = new V3(), _gmUp = new V3(), _gmAx = new V3(), _gmV = new V3(), _gmL = new V3();

/* ---- ATMOS: white/gray clouds, overcast decks, rain, lightning storms & airflow speed lines ---- */
const CLOUD_BOX = 2600, CLOUD_HALF = CLOUD_BOX * 0.5, CLOUD_BASE_N = 26, CLOUD_EXTRA_N = 32, CLOUD_N = CLOUD_BASE_N + CLOUD_EXTRA_N;
const WIND_N = 40, RAIN_N = 115, BOLT_N = 4, RAIN_CEIL = 225;
const WAKE_N = 150, SHIP_WAKE_N = 480, SPRAY_N = 90, WAKE_ALT = 13, BOOM_N = 6;
const _atBg = new THREE.Color(), _atCol = new THREE.Color(), _atDark = new THREE.Color(0x5a626c), _atWake = new THREE.Color(), _atVapor = new THREE.Color();

const ATMOS = {
  clouds: [], wind: [], rain: [], bolts: [],
  wakes: [], wakeIdx: 0, shipWakes: [], shipWakeIdx: 0, sprays: [], sprayIdx: 0,
  booms: [], boomIdx: 0,
  colCloud: new THREE.Color(0xd4dae0),
  colWind: new THREE.Color(0xdde6ee),
  colRain: new THREE.Color(0xa9bacb),
  colBolt: new THREE.Color(0xe6f2ff),
  wx: 0.25, wxTarget: 0.25, wxState: 'ЯСНО', wxOverride: null,
  flash: 0, boltCd: 3.0,

  build() {
    this.clouds = [];
    for (let i = 0; i < CLOUD_N; i++) {
      const extra = i >= CLOUD_BASE_N;
      const sides = extra ? 8 : 7;
      const rad = extra ? rand(65, 135) : rand(46, 98);
      const flat = rand(0.55, 0.92), rot = rand(0, TAU);
      const pts = [];
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * TAU + rand(-0.18, 0.18);
        const r = rad * rand(0.72, 1.15);
        pts.push([Math.cos(a) * r, Math.sin(a) * r * flat]);
      }
      this.clouds.push({
        x: rand(-CLOUD_HALF, CLOUD_HALF),
        y: extra ? rand(205, 265) : rand(255, 385),
        z: rand(-CLOUD_HALF, CLOUD_HALF),
        rot, pts, thick: extra ? rand(6, 13) : rand(4, 8.5),
        drift: rand(1.6, 4.4),
        extra,
        shade: rand(0.76, 1.0)
      });
    }
    this.wind = [];
    for (let i = 0; i < WIND_N; i++) this.wind.push({ p: new V3(), life: 0, maxLife: 1 });
    this.rain = [];
    for (let i = 0; i < RAIN_N; i++) this.rain.push({ p: new V3(), len: rand(2.2, 4.5), on: false });
    this.bolts = [];
    for (let i = 0; i < BOLT_N; i++) this.bolts.push({ on: false, t: 0, life: 0.35, segs: [], hit: new V3() });
    this.wakes = []; this.wakeIdx = 0;
    for (let i = 0; i < WAKE_N; i++) {
      this.wakes.push({ on: false, x: 0, z: 0, rx: 1, rz: 0, fx: 0, fz: 1, w0: 1.5, spread: 8, age: 0, life: 2.2, amp: 1, src: null, gen: 0, seq: 0, prev: null });
    }
    this.shipWakes = []; this.shipWakeIdx = 0;
    for (let i = 0; i < SHIP_WAKE_N; i++) {
      this.shipWakes.push({ on: false, x: 0, z: 0, rx: 1, rz: 0, fx: 0, fz: 1, w0: 1.5, spread: 9, age: 0, life: 12, amp: 0.65, src: null, gen: 0, seq: 0, prev: null });
    }
    this.sprays = []; this.sprayIdx = 0;
    for (let i = 0; i < SPRAY_N; i++) {
      this.sprays.push({ on: false, p: new V3(), v: new V3(), age: 0, life: 0.8, amp: 1 });
    }
    this.booms = []; this.boomIdx = 0;
    for (let i = 0; i < BOOM_N; i++) {
      this.booms.push({ on: false, p: new V3(), d: new V3(0, 0, 1), r: new V3(1, 0, 0), u: new V3(0, 1, 0), age: 0, life: 0.85 });
    }
  },

  clearWakes() {
    for (const w of this.wakes) { w.on = false; w.prev = null; }
    for (const w of this.shipWakes) { w.on = false; w.prev = null; }
    for (const s of this.sprays) s.on = false;
    for (const b of this.booms) b.on = false;
  },

  spawnSonicBoom(pos, dir, up) {
    const b = this.booms[this.boomIdx];
    this.boomIdx = (this.boomIdx + 1) % BOOM_N;
    b.on = true;
    b.p.copy(pos);
    b.d.copy(dir).normalize();
    b.r.crossVectors(b.d, up);
    if (b.r.lengthSq() < 1e-4) b.r.crossVectors(b.d, UP);
    if (b.r.lengthSq() < 1e-4) b.r.set(1, 0, 0);
    b.r.normalize();
    b.u.crossVectors(b.r, b.d).normalize();
    b.age = 0;
    b.life = 0.88;

    // Punch a ring of glowing condensation vapor particles outward in the shockwave plane
    const n = 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.1, 0.1);
      const ca = Math.cos(a), sa = Math.sin(a);
      const spd = rand(18, 34);
      _gmP.copy(pos).addScaledVector(b.r, ca * 3.0).addScaledVector(b.u, sa * 3.0).addScaledVector(b.d, -1.2);
      _gmV.set(
        (b.r.x * ca + b.u.x * sa) * spd - b.d.x * 6,
        (b.r.y * ca + b.u.y * sa) * spd - b.d.y * 6,
        (b.r.z * ca + b.u.z * sa) * spd - b.d.z * 6
      );
      GLOW.spawn(_gmP, { c: PAL.white, s: rand(1.8, 3.2), life: rand(0.35, 0.65), v: _gmV });
    }
  },

  emitWaterWake(src, pos, dir, speed, dt, isPlayer) {
    // Check if flying low over open sea (water surface is y = 0)
    if (pos.y >= WAKE_ALT || pos.y < 0.2 || TERRAIN.land(pos.x, pos.z) >= -0.005) {
      if (isPlayer) GAME.waterSkim = Math.max(0, GAME.waterSkim - dt * 4.5);
      src._wakeCd = 0;
      return;
    }
    const altK = clamp(1 - pos.y / WAKE_ALT, 0, 1);
    const spdK = clamp(speed / 30, 0.35, 1.8);
    const amp = altK * Math.min(1.4, spdK);

    if (isPlayer) {
      const tgtSkim = clamp(Math.pow(altK, 0.85) * clamp(speed / 28, 0.4, 1.35), 0, 1);
      GAME.waterSkim += (tgtSkim - GAME.waterSkim) * Math.min(1, dt * 8.5);
    }

    src._wakeCd = (src._wakeCd || 0) - dt;
    if (src._wakeCd > 0) return;
    src._wakeCd = isPlayer ? 0.042 : 0.075;

    let fx = dir.x, fz = dir.z;
    const hLen = Math.hypot(fx, fz);
    if (hLen < 0.01) { fx = 0; fz = 1; } else { fx /= hLen; fz /= hLen; }
    const rx = -fz, rz = fx; // horizontal right perpendicular

    const w = this.wakes[this.wakeIdx];
    this.wakeIdx = (this.wakeIdx + 1) % WAKE_N;
    const gen = src.gen || 0;
    const prevNode = (src._lastWake && src._lastWake !== w && src._lastWake.on && src._lastWake.src === src && src._lastWake.gen === gen) ? src._lastWake : null;
    src._wakeSeq = (src._wakeSeq || 0) + 1;

    w.on = true;
    w.x = pos.x - fx * 2.2;
    w.z = pos.z - fz * 2.2;
    w.rx = rx; w.rz = rz;
    w.fx = fx; w.fz = fz;
    w.w0 = 1.3 + (1 - altK) * 1.9;
    w.spread = (5.2 + spdK * 4.2) * (0.65 + altK * 0.55);
    w.age = 0;
    w.life = 1.65 + altK * 1.45;
    w.amp = clamp(amp, 0.12, 1.25);
    w.src = src;
    w.gen = gen;
    w.seq = src._wakeSeq;
    w.prev = prevNode;
    src._lastWake = w;

    // Emit rising rooster-tail & twin wing-vortex water spray plumes!
    const sprayCount = (isPlayer && altK > 0.35) ? (altK > 0.68 ? 3 : 2) : (altK > 0.25 ? 1 : 0);
    for (let k = 0; k < sprayCount; k++) {
      const side = k === 2 ? 0 : (k % 2 === 0 ? -1 : 1);
      const sp = this.sprays[this.sprayIdx];
      this.sprayIdx = (this.sprayIdx + 1) % SPRAY_N;
      sp.on = true;
      sp.age = 0;
      sp.life = rand(0.42, 0.92) * (0.65 + altK * 0.55);
      sp.amp = amp;
      const latOff = side * (w.w0 * rand(0.5, 1.15));
      sp.p.set(w.x + rx * latOff, 0.28, w.z + rz * latOff);
      const outSpd = side === 0 ? rand(-2.5, 2.5) : side * rand(4.5, 10.5) * (0.6 + altK * 0.6);
      const upSpd  = rand(4.8, 12.5) * (0.35 + altK * 0.95) * Math.min(1.3, spdK);
      const fwdSpd = speed * rand(0.18, 0.38);
      sp.v.set(fx * fwdSpd + rx * outSpd, upSpd, fz * fwdSpd + rz * outSpd);
    }

    // Crisp glowing water mist droplets right on the wake crest
    if (altK > 0.18) {
      const side = (src._wakeSeq % 2 === 0) ? 1 : -1;
      _gmP.set(w.x + rx * side * w.w0, 0.45, w.z + rz * side * w.w0);
      GLOW.spawn(_gmP, {
        c: PAL.white, s: (1.2 + altK * 2.1), life: 0.42 + altK * 0.35,
        v: _gmV.set(fx * speed * 0.22 + rx * side * rand(3, 7), rand(2.5, 7.5) * altK, fz * speed * 0.22 + rz * side * rand(3, 7))
      });
    }
  },

  emitShipWake(e, dt, camP) {
    if (!e || !e.alive || !e.ty || e.ty.cls !== 'sea') return;
    if (TERRAIN.land(e.pos.x, e.pos.z) >= -0.005) return;
    const spd = Math.hypot(e.vel.x, e.vel.z);
    if (spd < 0.25) { e._shipWakeCd = 0; return; }

    e._shipWakeCd = (e._shipWakeCd || 0) - dt;
    if (e._shipWakeCd > 0) return;
    e._shipWakeCd = clamp(1.55 / Math.max(0.5, spd), 0.32, 0.85);

    const fx = e.vel.x / spd, fz = e.vel.z / spd;
    const rx = -fz, rz = fx;
    const sc = e.ty.scale || 2.4, gl = e.ty.glyph;
    const beam = (gl === 'alicorn' ? 0.80 : gl === 'subcarrier' ? 0.56 : gl === 'carrier' ? 0.92 : gl === 'aegis' ? 0.96 : gl === 'destroyer' ? 0.62 : 0.58) * sc;
    const aft  = (gl === 'alicorn' ? 2.90 : gl === 'subcarrier' ? 2.65 : gl === 'carrier' ? 2.65 : gl === 'destroyer' ? 2.85 : gl === 'aegis' ? 2.30 : 1.55) * sc;
    const appearK = e.t < APPEAR_T ? clamp(e.t / APPEAR_T, 0.15, 1) : 1;
    const spdK = clamp(spd / 3.0, 0.45, 1.6);

    const w = this.shipWakes[this.shipWakeIdx];
    this.shipWakeIdx = (this.shipWakeIdx + 1) % SHIP_WAKE_N;
    const gen = e.gen || 0;
    const prevNode = (e._lastShipWake && e._lastShipWake !== w && e._lastShipWake.on && e._lastShipWake.src === e && e._lastShipWake.gen === gen) ? e._lastShipWake : null;
    e._shipWakeSeq = (e._shipWakeSeq || 0) + 1;

    const life = clamp(8.5 + sc * 1.45, 10.0, 19.0);
    const wakeLen = spd * life;
    w.on = true;
    w.x = e.pos.x - fx * aft;
    w.z = e.pos.z - fz * aft;
    w.rx = rx; w.rz = rz;
    w.fx = fx; w.fz = fz;
    w.w0 = beam * 0.85;
    w.spread = wakeLen * 0.24 + beam * 0.55;
    w.age = 0;
    w.life = life;
    w.amp = clamp((0.50 + Math.min(0.24, sc * 0.04)) * Math.min(1.25, spdK) * appearK, 0.18, 0.82);
    w.src = e;
    w.gen = gen;
    w.seq = e._shipWakeSeq;
    w.prev = prevNode;
    e._lastShipWake = w;

    // Subtle stern foam mist droplets for nearby ships
    if (camP && e.pos.distanceToSquared(camP) < 420 * 420 && (e._shipWakeSeq & 1) === 0) {
      const side = (e._shipWakeSeq & 2) ? 1 : -1;
      _gmP.set(w.x + rx * side * w.w0 * 0.65, 0.32, w.z + rz * side * w.w0 * 0.65);
      GLOW.spawn(_gmP, {
        c: PAL.white, s: 0.75 + sc * 0.16, life: 0.75 + sc * 0.08,
        v: _gmV.set(-fx * spd * 0.25 + rx * side * rand(0.4, 1.1), rand(0.25, 0.8), -fz * spd * 0.25 + rz * side * rand(0.4, 1.1))
      });
    }
  },

  rainAltFactor(y) { return 1 - smoothstep(RAIN_CEIL - 28, RAIN_CEIL + 2, y); },

  sampleWeather(x, z) {
    const wx = WORLD.wx(x + T * 7.5), wz = WORLD.wz(z + T * 4.5);
    const n = vnoise(wx, wz, 2048, 31) * 0.68 + vnoise(wx, wz, 1024, 32) * 0.32;
    return clamp((n - 0.22) / 0.56, 0, 1);
  },

  spawnLightning(ref) {
    const b = this.bolts.find(x => !x.on);
    if (!b) return;
    const ang = rand(0, TAU), dist = rand(180, 780);
    const sx = ref.x + Math.cos(ang) * dist;
    const sz = ref.z + Math.sin(ang) * dist;
    const topY = rand(215, 260);
    const gy = TERRAIN.height(sx, sz);
    const segs = [];

    // Main jagged trunk from cloud deck down to terrain/sea
    const steps = 11;
    let cx = sx, cy = topY, cz = sz;
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const nx = sx + (i < steps ? rand(-24, 24) * Math.sin(u * Math.PI) : 0);
      const ny = lerp(topY, gy, u);
      const nz = sz + (i < steps ? rand(-24, 24) * Math.sin(u * Math.PI) : 0);
      segs.push([cx, cy, cz, nx, ny, nz, 1]);
      // Side branches
      if (i > 1 && i < steps - 1 && Math.random() < 0.58) {
        let bx = nx, by = ny, bz = nz;
        const bdx = rand(-18, 18), bdz = rand(-18, 18);
        for (let j = 0; j < 3; j++) {
          const bnx = bx + bdx + rand(-9, 9);
          const bny = by - rand(14, 26);
          const bnz = bz + bdz + rand(-9, 9);
          if (bny <= gy) break;
          segs.push([bx, by, bz, bnx, bny, bnz, 0.55]);
          bx = bnx; by = bny; bz = bnz;
        }
      }
      cx = nx; cy = ny; cz = nz;
    }

    b.on = true; b.t = 0; b.life = rand(0.28, 0.48); b.segs = segs;
    b.hit.set(sx, gy + 1.5, sz);
    const proximity = clamp(1 - dist / 850, 0.2, 1.0);
    this.flash = Math.max(this.flash, 0.55 + proximity * 0.45);
    GLOW.spawn(b.hit, { c: this.colBolt, s: 12, life: 0.35 });
    GLOW.spawn(_gmP.set(sx, topY, sz), { c: this.colBolt, s: 18, life: 0.4 });
    if (GAME.state === 'play') SFX.thunder(proximity);
  },

  update(dt) {
    const ref = GAME.state === 'play' ? SQUAD.planes[0].pos : ROUTE.pos;

    // Smooth regional weather transitions (CLEAR -> CLOUDY -> RAIN -> STORM)
    this.wxTarget = this.wxOverride != null ? this.wxOverride : this.sampleWeather(ref.x, ref.z);
    this.wx += (this.wxTarget - this.wx) * Math.min(1, dt * (this.wxOverride != null ? 2.6 : 0.45));
    const prevState = this.wxState;
    this.wxState = this.wx >= 0.80 ? 'ШТОРМ' : this.wx >= 0.62 ? 'ДОЖДЬ' : this.wx >= 0.40 ? 'ОБЛАЧНО' : 'ЯСНО';
    if (this.wxState !== prevState && typeof HUD !== 'undefined' && HUD.el && HUD.el.badges) HUD.updateBadges();

    // Wrap cloud field around aircraft/route
    const windMul = 1 + this.wx * 1.8;
    for (const c of this.clouds) {
      c.x += c.drift * windMul * dt;
      if (c.x - ref.x > CLOUD_HALF) c.x -= CLOUD_BOX;
      else if (c.x - ref.x < -CLOUD_HALF) c.x += CLOUD_BOX;
      if (c.z - ref.z > CLOUD_HALF) c.z -= CLOUD_BOX;
      else if (c.z - ref.z < -CLOUD_HALF) c.z += CLOUD_BOX;
    }

    // Rain streaks strictly below the storm cloud deck (never above clouds!)
    const rainAmt = clamp((this.wx - 0.60) / 0.25, 0, 1);
    const camP = camera.position;
    if (rainAmt > 0.02 && camP.y < RAIN_CEIL + 80) {
      const activeN = Math.floor(RAIN_N * rainAmt);
      const vx = -14 - rainAmt * 12, vy = -88 - rainAmt * 28, vz = -8;
      const maxY = Math.min(camP.y + 72, RAIN_CEIL - 1);
      const minY = Math.max(2, Math.min(camP.y - 20, maxY - 12));
      for (let i = 0; i < RAIN_N; i++) {
        const r = this.rain[i];
        if (i >= activeN || maxY <= minY) { r.on = false; continue; }
        if (!r.on || r.p.distanceToSquared(camP) > 125 * 125 || r.p.y < TERRAIN.height(r.p.x, r.p.z) || r.p.y > RAIN_CEIL) {
          r.on = true;
          r.p.set(camP.x + rand(-85, 85), rand(minY, maxY), camP.z + rand(-85, 85));
        } else {
          r.p.x += vx * dt; r.p.y += vy * dt; r.p.z += vz * dt;
        }
      }
    } else {
      for (const r of this.rain) r.on = false;
    }

    // Lightning bolts & sky flash in STORM zones
    this.flash = Math.max(0, this.flash - dt * 2.6);
    if (this.wx >= 0.78) {
      this.boltCd -= dt * (0.7 + (this.wx - 0.78) * 5.0);
      if (this.boltCd <= 0) {
        this.spawnLightning(ref);
        this.boltCd = rand(2.2, 6.2);
      }
    } else {
      this.boltCd = Math.min(this.boltCd, 2.0);
    }
    for (const b of this.bolts) {
      if (!b.on) continue;
      b.t += dt;
      if (b.t >= b.life) b.on = false;
    }

    // Apply subtle lightning sky illumination to scene & ground shader (NEVER mutate PAL.bg in place!)
    if (TERRAIN.uniforms && TERRAIN.uniforms.uFlash) TERRAIN.uniforms.uFlash.value = this.flash;
    if (scene && scene.background) {
      if (scene.background === PAL.bg) scene.background = PAL.bg.clone();
      _atBg.copy(PAL.bg);
      if (this.flash > 0.01) {
        _atBg.r = Math.min(1, _atBg.r + 0.34 * this.flash);
        _atBg.g = Math.min(1, _atBg.g + 0.38 * this.flash);
        _atBg.b = Math.min(1, _atBg.b + 0.46 * this.flash);
      }
      scene.background.copy(_atBg);
    }

    // Update expanding 3D sonic boom shockwaves
    for (const b of this.booms) {
      if (!b.on) continue;
      b.age += dt;
      if (b.age >= b.life) b.on = false;
    }

    // Update water wake ribbons (aircraft + ships) & rising sea spray plumes
    for (const w of this.wakes) {
      if (!w.on) continue;
      w.age += dt;
      if (w.age >= w.life) { w.on = false; w.prev = null; }
    }
    for (const w of this.shipWakes) {
      if (!w.on) continue;
      w.age += dt;
      if (w.age >= w.life) { w.on = false; w.prev = null; }
    }
    for (const s of this.sprays) {
      if (!s.on) continue;
      s.age += dt;
      if (s.age >= s.life) { s.on = false; continue; }
      s.v.y -= 14.5 * dt;
      s.v.x *= Math.max(0, 1 - dt * 1.4);
      s.v.z *= Math.max(0, 1 - dt * 1.4);
      s.p.addScaledVector(s.v, dt);
      if (s.p.y < 0.15) s.on = false;
    }

    // Emit sea-skimming water wake for player, wingmen & low enemy aircraft
    const p0 = SQUAD.planes[0];
    if (GAME.state === 'play' && GAME.alive) {
      this.emitWaterWake(p0, p0.pos, p0.dir, p0.speed, dt, true);
    } else {
      GAME.waterSkim = Math.max(0, GAME.waterSkim - dt * 5);
      if (p0.alive !== false) this.emitWaterWake(p0, p0.pos, p0.dir, p0.speed, dt, false);
    }
    for (let i = 1; i < SQUAD.planes.length; i++) {
      const wp = SQUAD.planes[i];
      if (wp.pos.y < WAKE_ALT) this.emitWaterWake(wp, wp.pos, wp.dir, wp.speed, dt, false);
    }
    for (const e of ENEMIES.list) {
      if (!e.alive) continue;
      if (e.plane && e.pos.y < WAKE_ALT && e.pos.distanceToSquared(ref) < 420 * 420) {
        this.emitWaterWake(e, e.pos, e.plane.dir, e.plane.speed, dt, false);
      } else if (e.ty.cls === 'sea' && e.pos.distanceToSquared(ref) < 950 * 950) {
        this.emitShipWake(e, dt, camP);
      }
    }
    for (const a of ALLIES.list) {
      if (a.alive && a.ty.cls === 'sea' && a.pos.distanceToSquared(ref) < 950 * 950) {
        this.emitShipWake(a, dt, camP);
      }
    }

    // Speed-sense airflow streaks around the player's forward flight corridor
    if (GAME.state !== 'play' || !GAME.alive) return;
    const p = SQUAD.planes[0];
    _gmV.copy(p.vel);
    if (_gmV.lengthSq() > 1) _gmV.normalize(); else _gmV.copy(p.dir);
    _gmR.crossVectors(_gmV, p.up);
    if (_gmR.lengthSq() < 1e-4) _gmR.set(1, 0, 0); else _gmR.normalize();
    _gmUp.crossVectors(_gmR, _gmV).normalize();

    for (const w of this.wind) {
      w.life -= dt;
      if (w.life <= 0 || w.p.distanceToSquared(p.pos) > 135 * 135) {
        const ang = rand(0, TAU), rad = rand(9, 44), ahead = rand(22, 115);
        w.p.copy(p.pos)
          .addScaledVector(_gmV, ahead)
          .addScaledVector(_gmR, Math.cos(ang) * rad)
          .addScaledVector(_gmUp, Math.sin(ang) * rad);
        w.maxLife = rand(0.55, 1.15);
        w.life = w.maxLife;
      }
    }
  },

  draw() {
    const camP = camera.position;
    const overcastK = clamp((this.wx - 0.36) / 0.32, 0, 1);
    const stormK = clamp((this.wx - 0.65) / 0.30, 0, 1);

    // 1. White / gray wireframe cloud layers (thicker & darker slate-gray in overcast/storms, lit by lightning)
    for (const c of this.clouds) {
      const layerVis = c.extra ? overcastK : 1;
      if (layerVis < 0.03) continue;
      const dx = c.x - camP.x, dy = c.y - camP.y, dz = c.z - camP.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 1450 * 1450 || d2 < 24 * 24) continue;
      const d = Math.sqrt(d2);
      const fade = (1 - smoothstep(720, 1450, d)) * smoothstep(24, 90, d);
      const aOuter = (0.17 + overcastK * 0.14 + this.flash * 0.25) * fade * layerVis;
      if (aOuter < 0.015) continue;

      // White/light-gray in clear skies, brooding dark slate-gray in heavy storm cells, bright white during lightning
      _atCol.copy(this.colCloud).lerp(_atDark, stormK * 0.58 + (c.extra ? 0.14 : 0)).multiplyScalar(c.shade);
      if (this.flash > 0.02) _atCol.lerp(PAL.white, this.flash * 0.7);

      const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
      const pts = c.pts, n = pts.length;
      for (let k = 0; k < n; k++) {
        const q0 = pts[k], q1 = pts[(k + 1) % n];
        const x0 = c.x + q0[0] * cs - q0[1] * sn, z0 = c.z + q0[0] * sn + q0[1] * cs;
        const x1 = c.x + q1[0] * cs - q1[1] * sn, z1 = c.z + q1[0] * sn + q1[1] * cs;
        LINES.add(x0, c.y, z0, x1, c.y, z1, _atCol, aOuter, aOuter, c.extra ? 1.3 : 1.1);
        const ix0 = c.x + (q0[0] * cs - q0[1] * sn) * 0.58, iz0 = c.z + (q0[0] * sn + q0[1] * cs) * 0.58;
        const ix1 = c.x + (q1[0] * cs - q1[1] * sn) * 0.58, iz1 = c.z + (q1[0] * sn + q1[1] * cs) * 0.58;
        LINES.add(ix0, c.y + c.thick, iz0, ix1, c.y + c.thick, iz1, _atCol, aOuter * 0.72, aOuter * 0.72, 0.95);
        // Extra bottom storm-base contour in heavy clouds/storm
        if (c.extra && overcastK > 0.4) {
          const bx0 = c.x + (q0[0] * cs - q0[1] * sn) * 0.78, bz0 = c.z + (q0[0] * sn + q0[1] * cs) * 0.78;
          const bx1 = c.x + (q1[0] * cs - q1[1] * sn) * 0.78, bz1 = c.z + (q1[0] * sn + q1[1] * cs) * 0.78;
          LINES.add(bx0, c.y - c.thick * 0.7, bz0, bx1, c.y - c.thick * 0.7, bz1, _atCol, aOuter * 0.52, aOuter * 0.52, 0.9);
        }
      }
    }

    // 2. Rain streaks (slanted crisp vector rain, fading cleanly out at storm cloud base)
    const rainAmt = clamp((this.wx - 0.60) / 0.25, 0, 1);
    if (rainAmt > 0.02) {
      const ra = 0.24 + rainAmt * 0.26;
      const sx = 0.22 + rainAmt * 0.14, sy = 1.0, sz = 0.10;
      for (const r of this.rain) {
        if (!r.on || r.p.y >= RAIN_CEIL) continue;
        const cloudFade = 1 - smoothstep(RAIN_CEIL - 24, RAIN_CEIL, r.p.y);
        if (cloudFade < 0.03) continue;
        const L = Math.min(r.len * (0.85 + rainAmt * 0.5), RAIN_CEIL - r.p.y);
        if (L < 0.2) continue;
        LINES.add(r.p.x, r.p.y, r.p.z, r.p.x + sx * L, r.p.y + sy * L, r.p.z + sz * L, this.colRain, ra * cloudFade, 0.02, 0.85);
      }
    }

    // 3. Jagged 3D wireframe lightning bolts
    for (const b of this.bolts) {
      if (!b.on) continue;
      const u = b.t / b.life;
      const flick = u < 0.45 ? (Math.floor(b.t * 36) % 2 === 0 ? 1.0 : 0.45) : (1 - (u - 0.45) / 0.55);
      if (flick <= 0.03) continue;
      for (const s of b.segs) {
        const isMain = s[6] > 0.8;
        LINES.add(s[0], s[1], s[2], s[3], s[4], s[5], this.colBolt, flick * s[6], flick * s[6], isMain ? 3.2 : 1.4);
        if (isMain) LINES.add(s[0], s[1], s[2], s[3], s[4], s[5], PAL.white, flick, flick, 1.3);
      }
    }

    // 3b. Water wakes for sea-skimming aircraft AND naval ships (Kelvin V-crests, inner crests, center foam & chevrons)
    _atWake.copy(PAL.land).lerp(PAL.white, 0.55);
    const drawWakePool = (pool, isShip) => {
      const powExp = isShip ? 0.86 : 0.78;
      const wOuter = isShip ? 1.45 : 1.85;
      const wInner = isShip ? 1.00 : 1.25;
      const wCent  = isShip ? 1.20 : 1.50;
      const wChev  = isShip ? 0.88 : 1.05;
      const maxD2  = isShip ? 1200 * 1200 : 900 * 900;
      for (let i = 0; i < pool.length; i++) {
        const w = pool[i];
        if (!w.on) continue;
        const dxC = w.x - camP.x, dzC = w.z - camP.z;
        if (dxC * dxC + dzC * dzC > maxD2) continue;
        const u = w.age / w.life;
        const fade = (1 - u) * (1 - u) * w.amp;
        if (fade < 0.025) continue;

        const curW = w.w0 + w.spread * Math.pow(u, powExp);
        const y = isShip ? 0.16 : 0.22;
        const lx = w.x - w.rx * curW, lz = w.z - w.rz * curW;
        const rxp = w.x + w.rx * curW, rzp = w.z + w.rz * curW;

        // Connect consecutive wake nodes from same craft via direct prev link (safe with many ships & jets)
        const prev = w.prev;
        if (prev && prev.on && prev.src === w.src && prev.gen === w.gen && w.seq - prev.seq === 1) {
          const pu = prev.age / prev.life;
          const pfade = (1 - pu) * (1 - pu) * prev.amp;
          const pW = prev.w0 + prev.spread * Math.pow(pu, powExp);
          const plx = prev.x - prev.rx * pW, plz = prev.z - prev.rz * pW;
          const prx = prev.x + prev.rx * pW, prz = prev.z + prev.rz * pW;
          if ((lx - plx) * (lx - plx) + (lz - plz) * (lz - plz) < 1600) {
            // Outer bright Kelvin V-crests
            LINES.add(plx, y, plz, lx, y, lz, _atWake, pfade * 0.92, fade * 0.92, wOuter);
            LINES.add(prx, y, prz, rxp, y, rzp, _atWake, pfade * 0.92, fade * 0.92, wOuter);
            // Secondary inner parallel wave crests
            const ilx = w.x - w.rx * (curW * 0.56), ilz = w.z - w.rz * (curW * 0.56);
            const irx = w.x + w.rx * (curW * 0.56), irz = w.z + w.rz * (curW * 0.56);
            const pilx = prev.x - prev.rx * (pW * 0.56), pilz = prev.z - prev.rz * (pW * 0.56);
            const pirx = prev.x + prev.rx * (pW * 0.56), pirz = prev.z + prev.rz * (pW * 0.56);
            LINES.add(pilx, y, pilz, ilx, y, ilz, PAL.grid, pfade * 0.62, fade * 0.62, wInner);
            LINES.add(pirx, y, pirz, irx, y, irz, PAL.grid, pfade * 0.62, fade * 0.62, wInner);
            // Center white turbulent wash / propeller foam streak
            if (u < 0.72) {
              const cA = (1 - u / 0.72) * w.amp * (isShip ? 0.68 : 0.78);
              const pcA = Math.max(0, 1 - pu / 0.72) * prev.amp * (isShip ? 0.68 : 0.78);
              LINES.add(prev.x, y + 0.06, prev.z, w.x, y + 0.06, w.z, PAL.white, pcA, cA, wCent);
            }
          }
        }

        // Angled chevron foam ripples every 2nd node for crisp dynamic water motion
        if ((w.seq & 1) === 0 && u < 0.82) {
          const rib = curW * (isShip ? 0.28 : 0.34);
          const aRib = fade * (isShip ? 0.44 : 0.52);
          LINES.add(lx, y, lz, lx + w.rx * rib + w.fx * rib * 0.65, y, lz + w.rz * rib + w.fz * rib * 0.65, PAL.white, aRib, 0.04, wChev);
          LINES.add(rxp, y, rzp, rxp - w.rx * rib + w.fx * rib * 0.65, y, rzp - w.rz * rib + w.fz * rib * 0.65, PAL.white, aRib, 0.04, wChev);
        }
      }
    };
    drawWakePool(this.wakes, false);
    drawWakePool(this.shipWakes, true);

    // Rising water spray streaks (rooster-tail plumes)
    for (const s of this.sprays) {
      if (!s.on) continue;
      const u = s.age / s.life;
      const a = Math.sin(u * Math.PI) * s.amp * 0.78;
      if (a < 0.025) continue;
      const tail = 0.065;
      LINES.add(
        s.p.x, s.p.y, s.p.z,
        s.p.x - s.v.x * tail, Math.max(0.15, s.p.y - s.v.y * tail), s.p.z - s.v.z * tail,
        PAL.white, a, 0.04, 1.25
      );
    }

    // 3c. Expanding 3D sonic boom shockwave rings left in the air at the Mach 1.0 breach point
    _atVapor.copy(PAL.ally).lerp(PAL.white, 0.72);
    for (const b of this.booms) {
      if (!b.on) continue;
      const u = b.age / b.life;
      const ease = 1 - Math.pow(1 - u, 3);
      const fade = Math.pow(1 - u, 1.35);
      if (fade < 0.02) continue;

      const rOut = 2.8 + ease * 25.0;
      const rIn  = 1.4 + ease * 15.5;
      const segs = 28;

      // Primary bright outer shockwave ring + secondary trailing Mach ring
      const bx1 = b.p.x - b.d.x * (1.2 + ease * 3.4);
      const by1 = b.p.y - b.d.y * (1.2 + ease * 3.4);
      const bz1 = b.p.z - b.d.z * (1.2 + ease * 3.4);
      const bx2 = b.p.x - b.d.x * (3.2 + ease * 8.5);
      const by2 = b.p.y - b.d.y * (3.2 + ease * 8.5);
      const bz2 = b.p.z - b.d.z * (3.2 + ease * 8.5);

      let px1 = bx1 + b.r.x * rOut, py1 = by1 + b.r.y * rOut, pz1 = bz1 + b.r.z * rOut;
      let px2 = bx2 + b.r.x * rIn,  py2 = by2 + b.r.y * rIn,  pz2 = bz2 + b.r.z * rIn;

      for (let k = 1; k <= segs; k++) {
        const a = (k / segs) * TAU;
        const ca = Math.cos(a), sa = Math.sin(a);
        const rx = b.r.x * ca + b.u.x * sa;
        const ry = b.r.y * ca + b.u.y * sa;
        const rz = b.r.z * ca + b.u.z * sa;

        const nx1 = bx1 + rx * rOut, ny1 = by1 + ry * rOut, nz1 = bz1 + rz * rOut;
        const nx2 = bx2 + rx * rIn,  ny2 = by2 + ry * rIn,  nz2 = bz2 + rz * rIn;

        // Crisp white-cyan main shockwave rim
        LINES.add(px1, py1, pz1, nx1, ny1, nz1, PAL.white, fade * 0.98, fade * 0.98, 2.6 * (1 - u * 0.45));
        // Secondary inner trailing vapor ring
        LINES.add(px2, py2, pz2, nx2, ny2, nz2, _atVapor, fade * 0.72, fade * 0.72, 1.5);
        // Radial shock-cone struts every 2nd segment connecting inner & outer rings
        if ((k & 1) === 0 && u < 0.78) {
          const ribA = (1 - u / 0.78) * 0.62;
          LINES.add(nx1, ny1, nz1, nx2, ny2, nz2, _atVapor, ribA, ribA * 0.25, 1.15);
        }

        px1 = nx1; py1 = ny1; pz1 = nz1;
        px2 = nx2; py2 = ny2; pz2 = nz2;
      }
    }

    // 4. Airflow speed lines around player
    if (GAME.state !== 'play' || !GAME.alive || GAME.camMode === 'tactical' || GAME.camMode === 'cinematic') return;
    const p = SQUAD.planes[0];
    _gmV.copy(p.vel);
    if (_gmV.lengthSq() > 1) _gmV.normalize(); else _gmV.copy(p.dir);
    const spFactor = clamp((p.speed - 20) / 38, 0, 1);
    const abBoost = GAME.thrActual > 1.05 ? 0.30 : 0;
    const strength = clamp(spFactor * 0.68 + abBoost, 0.06, 1);
    const streakLen = 1.6 + strength * 5.6;

    for (const w of this.wind) {
      if (w.life <= 0) continue;
      const u = w.life / w.maxLife;
      const env = Math.sin(u * Math.PI);
      const a = env * strength * 0.44;
      if (a < 0.02) continue;
      LINES.add(
        w.p.x, w.p.y, w.p.z,
        w.p.x - _gmV.x * streakLen, w.p.y - _gmV.y * streakLen, w.p.z - _gmV.z * streakLen,
        this.colWind, a, 0.01, 1.1
      );
    }
  },

  shift(dx, dz) {
    for (const c of this.clouds) { c.x -= dx; c.z -= dz; }
    for (const w of this.wind) { w.p.x -= dx; w.p.z -= dz; }
    for (const r of this.rain) { r.p.x -= dx; r.p.z -= dz; }
    for (const w of this.wakes) { if (w.on) { w.x -= dx; w.z -= dz; } }
    for (const w of this.shipWakes) { if (w.on) { w.x -= dx; w.z -= dz; } }
    for (const s of this.sprays) { if (s.on) { s.p.x -= dx; s.p.z -= dz; } }
    for (const b of this.booms) { if (b.on) { b.p.x -= dx; b.p.z -= dz; } }
    for (const b of this.bolts) {
      if (!b.on) continue;
      b.hit.x -= dx; b.hit.z -= dz;
      for (const s of b.segs) { s[0] -= dx; s[2] -= dz; s[3] -= dx; s[5] -= dz; }
    }
  }
};
