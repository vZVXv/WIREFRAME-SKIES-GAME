'use strict';
/* ===== 3D Cockpit, Giant Wireframe Shark Attack, CCIP Ground Sight, Jet Exhaust & 3D Debug Overlays (extends GAME) ===== */
Object.assign(GAME, {
  /* ---- Giant Wireframe Megalodon Shark Attack (Flying below 100 m for 30+ seconds!) ---- */
  resetSharkAttack() {
    const s = this.shark;
    if (!s) return;
    s.timer = 0;
    s.warnStage = 0;
    s.active = false;
    s.phase = '';
    s.t = 0;
    s.eaten = false;
    s.jaw = 0.7;
    s.ringT = 0;
    s.splashedDown = false;
  },

  triggerSharkAttack(force) {
    const s = this.shark;
    const p0 = SQUAD.planes[0];
    if (!s || !p0 || !this.alive || s.active) return false;
    if (!force && (this.takeoverT > 0 || this.ordCam.active)) return false;

    const fwdX = p0.dir.x, fwdZ = p0.dir.z;
    const fl = Math.hypot(fwdX, fwdZ) || 1;
    const hx = fwdX / fl, hz = fwdZ / fl;

    const leadDist = clamp(p0.speed * 1.15, 38, 66);
    const bx = p0.pos.x + hx * leadDist;
    const bz = p0.pos.z + hz * leadDist;
    const gh = TERRAIN.height(bx, bz);
    const isSea = TERRAIN.isSea(bx, bz);

    s.active = true;
    s.phase = 'breach';
    s.t = 0;
    s.dur = 0.92;
    s.eaten = false;
    s.splashedDown = false;
    s.isSea = isSea;
    s.timer = 0;
    s.warnStage = 0;
    s.ringT = 1.65;
    s.scale = 4.6;
    s.jaw = 0.55;
    s.breachPos.set(bx, gh, bz);
    s.pos.set(bx, gh - 12, bz);
    s.dir.set(-hx, 0.52, -hz).normalize();
    s.up.set(0, 1, 0);
    s.vel.set(-hx * 16, 22, -hz * 16);

    // Dramatic eruption burst from the waves / ground right ahead!
    const sprayCol = isSea ? PAL.ally : PAL.flare;
    BURSTS.spawn(s.breachPos, sprayCol, 6.2, true);
    BURSTS.spawn(_gmP.set(bx, gh + 4.5, bz), PAL.white, 4.4, false);
    for (let k = 0; k < 14; k++) {
      const ang = (k / 14) * TAU + rand(-0.2, 0.2);
      const spd = rand(10, 26);
      GLOW.spawn(_gmP.set(bx + Math.cos(ang) * rand(2, 9), gh + rand(0.5, 4), bz + Math.sin(ang) * rand(2, 9)), {
        c: k % 3 === 0 ? PAL.white : sprayCol,
        s: rand(1.6, 3.2),
        life: rand(0.45, 0.95),
        v: _gmV.set(Math.cos(ang) * spd, rand(12, 28), Math.sin(ang) * spd)
      });
    }
    this.shake = Math.min(1.6, this.shake + 0.55);
    SFX.sharkBreach();
    this.flashWeapHint('⚠ АКУЛА ПРЯМО ПО КУРСУ!', true);
    this.pushFeed('🦈 ГИГАНТСКАЯ АКУЛА ВЫПРЫГНУЛА ИЗ ГЛУБИНЫ!', 'boss');
    return true;
  },

  updateSharkAttack(dt) {
    const s = this.shark;
    const p0 = SQUAD.planes[0];
    if (!s || !p0) return;

    if (s.ringT > 0) s.ringT = Math.max(0, s.ringT - dt);

    if (!s.active) {
      if (!this.alive || this.paused || this.takeoverT > 0 || this.ordCam.active) {
        s.timer = Math.max(0, s.timer - dt * 2.0);
        if (s.timer < 22) s.warnStage = 0;
        return;
      }
      // Height below 100 m on HUD (p.agl * 10 < 100 => p.agl < 10.0)
      if (p0.agl < 10.0) {
        s.timer += dt;
        // Subtle ominous Jaws-like deep pulse at 24s and 27.5s before the ambush!
        if (s.timer >= 24.0 && s.warnStage < 1) {
          s.warnStage = 1;
          SFX.sharkRumble();
          this.flashWeapHint('◌ СНИЗУ ЧТО-ТО ПРИБЛИЖАЕТСЯ...', true);
        } else if (s.timer >= 27.5 && s.warnStage < 2) {
          s.warnStage = 2;
          SFX.sharkRumble();
        }
        if (s.timer >= 30.0) {
          this.triggerSharkAttack(false);
        }
      } else {
        s.timer = Math.max(0, s.timer - dt * 2.5);
        if (s.timer < 22) s.warnStage = 0;
      }
      return;
    }

    s.t += dt;

    if (s.phase === 'breach') {
      const u = clamp(s.t / s.dur, 0, 1);
      // Dynamic intercept right in front of the player's nose so the open toothy maw fills the screen!
      const fwdX = p0.dir.x, fwdZ = p0.dir.z;
      const fl = Math.hypot(fwdX, fwdZ) || 1;
      const hx = fwdX / fl, hz = fwdZ / fl;
      const ease = 1 - Math.pow(1 - u, 1.55);
      const ahead = lerp(46.0, 2.2, ease);
      const liftY = lerp(-15.5, 0.2, Math.sin(clamp(u * 1.18, 0, 1) * Math.PI * 0.5));

      s.pos.set(
        p0.pos.x + p0.dir.x * ahead,
        p0.pos.y + p0.dir.y * ahead + liftY,
        p0.pos.z + p0.dir.z * ahead
      );
      // Orient shark mouth directly toward the player's nose with dramatic upward breach pitch
      _gmD.subVectors(p0.pos, s.pos);
      if (_gmD.lengthSq() > 0.01) s.dir.copy(_gmD).normalize();
      else s.dir.set(-hx, 0.1, -hz).normalize();
      s.up.copy(UP).addScaledVector(s.dir, -s.dir.y);
      if (s.up.lengthSq() < 0.01) s.up.set(0, 1, 0); else s.up.normalize();

      // Jaws open terrifyingly wide on approach, then SNAP SHUT right at impact!
      if (u < 0.84) {
        s.jaw = lerp(0.55, 1.0, smoothstep(0.0, 0.72, u));
      } else {
        s.jaw = lerp(1.0, 0.04, clamp((u - 0.84) / 0.16, 0, 1));
      }

      // Spray mist trailing off the breaching shark
      if (Math.random() < 0.65) {
        const spCol = s.isSea ? PAL.ally : PAL.flare;
        GLOW.spawn(_gmP.copy(s.pos).add(_gmT.set(rand(-5, 5), rand(-4, 3), rand(-5, 5))), {
          c: Math.random() < 0.45 ? PAL.white : spCol,
          s: rand(1.1, 2.2),
          life: rand(0.25, 0.55),
          v: _gmV.set(rand(-6, 6), rand(2, 10), rand(-6, 6))
        });
      }

      if (s.t >= s.dur && !s.eaten) {
        s.eaten = true;
        s.jaw = 0.02;
        s.phase = 'fall';
        // Launch shark onward along a parabolic splashdown arc past the wreck
        s.vel.copy(s.dir).multiplyScalar(22).add(_gmT.set(0, 9.5, 0));
        SFX.sharkBite();
        this.flashT = 0.55;
        this.shake = 1.8;
        BURSTS.spawn(p0.pos, PAL.warn, 5.2, false);
        BURSTS.spawn(p0.pos, PAL.white, 3.6, false);
        if (this.godMode) {
          this.flashWeapHint('🦈 АКУЛА ПОДАВИЛАСЬ БЕССМЕРТНЫМ БОРТОМ!', false);
          this.pushFeed('🦈 АКУЛА УДАРИЛАСЬ О БЕССМЕРТНУЮ БРОНЮ И УПЛЫЛА!', 'ally');
        } else {
          this.damagePlayer(9999, 'СЪЕДЕН ГИГАНТСКОЙ АКУЛОЙ', true, 'СЪЕДЕН АКУЛОЙ!');
        }
      }
    } else if (s.phase === 'fall') {
      s.vel.y -= 28 * dt;
      s.pos.addScaledVector(s.vel, dt);
      if (s.vel.lengthSq() > 1) {
        _gmD.copy(s.vel).normalize();
        s.dir.lerp(_gmD, Math.min(1, dt * 6)).normalize();
      }
      s.up.copy(UP).addScaledVector(s.dir, -s.dir.y);
      if (s.up.lengthSq() < 0.01) s.up.set(0, 1, 0); else s.up.normalize();

      const gh = TERRAIN.height(s.pos.x, s.pos.z);
      if (!s.splashedDown && s.pos.y <= gh + 1.5) {
        s.splashedDown = true;
        s.breachPos.set(s.pos.x, gh, s.pos.z);
        s.ringT = 1.4;
        BURSTS.spawn(s.breachPos, TERRAIN.isSea(s.pos.x, s.pos.z) ? PAL.ally : PAL.flare, 6.0, true);
        SFX.explosion(1.3, TERRAIN.isSea(s.pos.x, s.pos.z));
      }
      if (s.t >= s.dur + 1.7 || s.pos.y < gh - 22) {
        s.active = false;
        s.phase = '';
      }
    }
  },

  drawSharkAttack() {
    const s = this.shark;
    if (!s || !s.active) return;

    // 1. Expanding concentric water/ground breach splash rings
    if (s.ringT > 0) {
      const uR = 1 - clamp(s.ringT / 1.65, 0, 1);
      const rCol = s.isSea ? PAL.ally : PAL.flare;
      for (let k = 0; k < 3; k++) {
        const uk = clamp(uR * 1.15 - k * 0.16, 0, 1);
        if (uk <= 0 || uk >= 1) continue;
        const rad = 5 + uk * (34 + k * 10);
        const al = (1 - uk) * (k === 0 ? 0.92 : 0.62);
        LINES.circle(_gmP.set(s.breachPos.x, s.breachPos.y + 0.6, s.breachPos.z), rad, k === 0 ? PAL.white : rCol, al, true, 1.9 - k * 0.35, 24);
      }
    }

    // Build orthonormal shark basis (Right, Up, Forward=+Z toward snout)
    const F = s.dir;
    const R = _gmR.crossVectors(F, s.up);
    if (R.lengthSq() < 1e-4) R.set(1, 0, 0); else R.normalize();
    const U = _gmUp.crossVectors(R, F).normalize();
    const sc = s.scale || 4.6;
    const ox = s.pos.x, oy = s.pos.y, oz = s.pos.z;

    // Sinusoidal tail-thrash lateral wag (stronger toward the tail)
    const wagAt = z => {
      if (z >= 1.2) return 0;
      const t = (1.2 - z) / 6.4;
      return Math.sin(T * 19 - z * 0.9) * t * t * 1.15;
    };
    const toW = (lx, ly, lz, out) => {
      const wx = (lx + wagAt(lz)) * sc, wy = ly * sc, wz = lz * sc;
      return out.set(
        ox + R.x * wx + U.x * wy + F.x * wz,
        oy + R.y * wx + U.y * wy + F.y * wz,
        oz + R.z * wx + U.z * wy + F.z * wz
      );
    };
    const seg = (x0, y0, z0, x1, y1, z1, col, a, w) => {
      toW(x0, y0, z0, _gmP);
      toW(x1, y1, z1, _gmT);
      LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, col, a, a, w);
    };

    const cBody   = _atCol.copy(PAL.enemy).lerp(PAL.white, 0.24);
    const cFin    = PAL.enemy;
    const cThroat = PAL.warn;
    const cTooth  = PAL.white;

    // 2. Muscular Torpedo Body — 6 anatomical cross-section rings from gill bulge to tail fork
    const stations = [
      [ 1.65, 1.24,  0.96, -0.78], // head/jaw base
      [ 0.65, 1.38,  1.16, -0.92], // widest gill/shoulder section
      [-0.65, 1.18,  1.02, -0.78], // mid-torso
      [-2.05, 0.78,  0.66, -0.52], // rear torso
      [-3.35, 0.40,  0.34, -0.28], // narrow tail peduncle
      [-4.25, 0.16,  0.18, -0.16]  // caudal fin root
    ];
    const ringN = 10;
    const ringPts = stations.map(([z, rx, yt, yb]) => {
      const pts = [];
      for (let i = 0; i < ringN; i++) {
        const a = (i / ringN) * TAU;
        const ca = Math.cos(a), sa = Math.sin(a);
        pts.push([ca * rx, sa >= 0 ? sa * yt : sa * (-yb), z]);
      }
      return pts;
    });

    for (let si = 0; si < ringPts.length; si++) {
      const pts = ringPts[si];
      const al = si === 0 ? 0.92 : 0.72;
      for (let i = 0; i < ringN; i++) {
        const a = pts[i], b = pts[(i + 1) % ringN];
        seg(a[0], a[1], a[2], b[0], b[1], b[2], cBody, al, si === 0 ? 2.0 : 1.35);
      }
      if (si + 1 < ringPts.length) {
        const nxt = ringPts[si + 1];
        for (let i = 0; i < ringN; i++) {
          const a = pts[i], b = nxt[i];
          seg(a[0], a[1], a[2], b[0], b[1], b[2], cBody, 0.78, i === 0 || i === 5 ? 1.8 : 1.35);
        }
      }
    }

    // 3. Glowing Red Inner Throat / Gullet Rings (staring straight down its maw!)
    for (let k = 0; k < 3; k++) {
      const tz = 1.45 - k * 0.58;
      const tr = 0.88 - k * 0.22;
      for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * TAU, a1 = ((i + 1) / 8) * TAU;
        seg(Math.cos(a0) * tr, Math.sin(a0) * tr * 0.78, tz, Math.cos(a1) * tr, Math.sin(a1) * tr * 0.78, tz, cThroat, 0.92 - k * 0.16, 2.0 - k * 0.3);
      }
    }

    // 4. Articulated UPPER JAW (overhanging pointed snout + arch + 12 razor-sharp white fangs!)
    const jOpen = clamp(s.jaw, 0.02, 1.0);
    const upAng = jOpen * 0.36;
    const cu = Math.cos(upAng), su = Math.sin(upAng);
    const uPivotY = 0.28, uPivotZ = 1.65;
    const rotU = (x, y, z) => {
      const dy = y - uPivotY, dz = z - uPivotZ;
      return [x, uPivotY + dy * cu + dz * su, uPivotZ - dy * su + dz * cu];
    };
    const segU = (p0, p1, col, a, w) => seg(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], col, a, w);

    const snoutTip  = rotU(0, 0.42, 4.35);
    const browL     = rotU(-0.98, 0.82, 2.65);
    const browR     = rotU( 0.98, 0.82, 2.65);
    const crownMid  = rotU(0, 0.98, 2.85);
    const crownBase = [0, 0.96, 1.65];

    segU(crownBase, crownMid, cBody, 0.92, 2.1);
    segU(crownMid, snoutTip, cBody, 0.96, 2.3);
    segU([-1.24, 0.0, 1.65], browL, cBody, 0.86, 1.8);
    segU([ 1.24, 0.0, 1.65], browR, cBody, 0.86, 1.8);
    segU(browL, crownMid, cBody, 0.82, 1.6);
    segU(browR, crownMid, cBody, 0.82, 1.6);
    segU(browL, snoutTip, cBody, 0.92, 2.0);
    segU(browR, snoutTip, cBody, 0.92, 2.0);

    const teethN = 12;
    const uGum = [];
    for (let i = 0; i <= teethN; i++) {
      const t = (i / teethN) * 2 - 1;
      const gx = t * 1.16;
      const gz = 1.72 + (1 - t * t) * 2.12;
      const gy = 0.08 + (1 - t * t) * 0.16;
      uGum.push(rotU(gx, gy, gz));
    }
    for (let i = 0; i < teethN; i++) {
      segU(uGum[i], uGum[i + 1], cThroat, 0.92, 2.1);
      if (i % 3 === 0) segU(uGum[i], i < teethN / 2 ? browL : browR, cBody, 0.56, 1.2);
      const t0 = ((i + 0.12) / teethN) * 2 - 1;
      const t1 = ((i + 0.88) / teethN) * 2 - 1;
      const tm = ((i + 0.50) / teethN) * 2 - 1;
      const toothLen = 0.44 + (1 - tm * tm) * 0.34;
      const b0 = rotU(t0 * 1.14, 0.08 + (1 - t0 * t0) * 0.16, 1.74 + (1 - t0 * t0) * 2.08);
      const b1 = rotU(t1 * 1.14, 0.08 + (1 - t1 * t1) * 0.16, 1.74 + (1 - t1 * t1) * 2.08);
      const tip = rotU(tm * 1.06, 0.08 + (1 - tm * tm) * 0.16 - toothLen, 1.70 + (1 - tm * tm) * 2.02);
      segU(b0, tip, cTooth, 0.98, 2.1);
      segU(b1, tip, cTooth, 0.98, 2.1);
    }

    // Menacing Glowing Red Predator Eyes on upper jaw flanks!
    for (const sx of [-1, 1]) {
      const eye = rotU(sx * 0.94, 0.54, 2.72);
      toW(eye[0], eye[1], eye[2], _gmP);
      GLOW.dot(_gmP, 2.6, PAL.warn, 0.98);
      GLOW.dot(_gmP, 1.2, PAL.white, 0.95);
      const eA = rotU(sx * 0.98, 0.64, 2.86), eB = rotU(sx * 0.98, 0.44, 2.58);
      segU(eA, eB, PAL.warn, 0.95, 2.0);
    }

    // 5. Articulated LOWER JAW (hinges wide open + chin keel + 12 razor-sharp white fangs pointing UP!)
    const loAng = jOpen * 0.76;
    const cl = Math.cos(loAng), sl = Math.sin(loAng);
    const lPivotY = -0.34, lPivotZ = 1.62;
    const rotL = (x, y, z) => {
      const dy = y - lPivotY, dz = z - lPivotZ;
      return [x, lPivotY + dy * cl - dz * sl, lPivotZ + dy * sl + dz * cl];
    };

    const chinTip  = rotL(0, -0.58, 3.62);
    const chinBase = [0, -0.78, 1.65];
    const lGum = [];
    for (let i = 0; i <= teethN; i++) {
      const t = (i / teethN) * 2 - 1;
      const gx = t * 1.08;
      const gz = 1.68 + (1 - t * t) * 1.88;
      const gy = -0.22 - (1 - t * t) * 0.08;
      lGum.push(rotL(gx, gy, gz));
    }
    segU(chinBase, chinTip, cBody, 0.92, 2.1);
    segU(lGum[0], chinTip, cBody, 0.84, 1.8);
    segU(lGum[teethN], chinTip, cBody, 0.84, 1.8);
    segU(uGum[0], lGum[0], cThroat, 0.88, 1.9);
    segU(uGum[teethN], lGum[teethN], cThroat, 0.88, 1.9);

    for (let i = 0; i < teethN; i++) {
      segU(lGum[i], lGum[i + 1], cThroat, 0.92, 2.1);
      if (i % 3 === 0) segU(lGum[i], chinTip, cBody, 0.54, 1.2);
      const t0 = ((i + 0.14) / teethN) * 2 - 1;
      const t1 = ((i + 0.86) / teethN) * 2 - 1;
      const tm = ((i + 0.50) / teethN) * 2 - 1;
      const toothLen = 0.40 + (1 - tm * tm) * 0.32;
      const b0 = rotL(t0 * 1.06, -0.22 - (1 - t0 * t0) * 0.08, 1.70 + (1 - t0 * t0) * 1.84);
      const b1 = rotL(t1 * 1.06, -0.22 - (1 - t1 * t1) * 0.08, 1.70 + (1 - t1 * t1) * 1.84);
      const tip = rotL(tm * 0.98, -0.22 - (1 - tm * tm) * 0.08 + toothLen, 1.66 + (1 - tm * tm) * 1.78);
      segU(b0, tip, cTooth, 0.98, 2.1);
      segU(b1, tip, cTooth, 0.98, 2.1);
    }

    // 6. Five Gill Slits per side + Iconic Tall Swept Dorsal Fin + Huge Pectoral Fins + Crescent Tail!
    for (const sx of [-1, 1]) {
      for (let g = 0; g < 5; g++) {
        const gz = 1.48 - g * 0.20;
        seg(sx * 1.32, 0.34, gz, sx * 1.30, -0.32, gz - 0.08, cThroat, 0.72, 1.45);
      }
      seg(sx * 1.28, -0.34, 0.78, sx * 3.55, -1.18, -0.58, cFin, 0.90, 2.0);
      seg(sx * 3.55, -1.18, -0.58, sx * 1.18, -0.48, -0.78, cFin, 0.82, 1.75);
      seg(sx * 1.24, -0.40, 0.10, sx * 2.65, -0.86, -0.46, cBody, 0.58, 1.2);
      seg(sx * 0.76, -0.50, -1.75, sx * 1.62, -0.92, -2.55, cFin, 0.72, 1.45);
      seg(sx * 1.62, -0.92, -2.55, sx * 0.58, -0.44, -2.55, cFin, 0.65, 1.3);
    }

    seg(0, 1.12, 0.62, 0, 2.95, -0.72, cFin, 0.95, 2.3);
    seg(0, 2.95, -0.72, 0, 1.35, -0.82, cFin, 0.88, 1.9);
    seg(0, 1.35, -0.82, 0, 0.96, -1.05, cFin, 0.82, 1.7);
    seg(0, 1.08, -0.15, 0, 2.15, -0.68, cBody, 0.55, 1.2);
    seg(0, 0.44, -2.75, 0, 0.98, -3.28, cFin, 0.72, 1.4);
    seg(0, 0.98, -3.28, 0, 0.34, -3.38, cFin, 0.65, 1.3);

    seg(0, 0.18, -4.15, 0, 2.48, -5.65, cFin, 0.94, 2.2);
    seg(0, 2.48, -5.65, 0, 0.12, -4.85, cFin, 0.84, 1.8);
    seg(0, 0.12, -4.85, 0, -1.72, -5.35, cFin, 0.88, 2.0);
    seg(0, -1.72, -5.35, 0, -0.16, -4.15, cFin, 0.90, 2.0);
  },

  drawCCIP() {
    if (!this.ccip.valid) return;
    const c = this.ccip.pos, R = this.ccip.radius;
    const col = PAL.hud;
    const segs = 32;
    let px = c.x + R, pz = c.z, py = TERRAIN.height(px, pz) + 0.5;
    for (let i = 1; i <= segs; i++) {
      const a = (i / segs) * TAU;
      const nx = c.x + Math.cos(a) * R, nz = c.z + Math.sin(a) * R;
      const ny = TERRAIN.height(nx, nz) + 0.5;
      if (i % 2 === 1 || R < 35) LINES.add(px, py, pz, nx, ny, nz, col, 0.92, 0.92, 2.0);
      px = nx; py = ny; pz = nz;
    }
    const ir = Math.min(8, R * 0.22);
    LINES.circle(c, ir, PAL.flare, 0.9, true, 1.5, 16);
    const cr = Math.min(14, R * 0.35);
    LINES.add(c.x - cr, TERRAIN.height(c.x - cr, c.z) + 0.5, c.z, c.x + cr, TERRAIN.height(c.x + cr, c.z) + 0.5, c.z, PAL.flare, 0.85, 0.85, 1.4);
    LINES.add(c.x, TERRAIN.height(c.x, c.z - cr) + 0.5, c.z - cr, c.x, TERRAIN.height(c.x, c.z + cr) + 0.5, c.z + cr, PAL.flare, 0.85, 0.85, 1.4);
  },

  /* ---- 13 Unique Precision-Welded 3D Wireframe Aircraft Cockpits (Mode [C] КАБИНА) ----
     Every single playable aircraft has its own authentic cockpit architecture:
     1) Mirage 2000-5     : French 3-pane framed delta windscreen, curved-hood VTH HUD, central VTB Radar + brow SERVAL RWR
     2) JAS 39 Gripen     : Swedish 3-wide portrait EP-17 glass MFD wall, frameless wide HUD, short mini-stick, active canards
     3) F-16C Viper       : Frameless 360° bubble, right side-stick, WAR HUD + ICP + brow DED, 30° ACES-II
     4) MiG-31B Foxhound  : Heavy armored split windscreen w/ center mullion, hooded Zaslon CRT + 6 analog dials + SPO-15 Bereza, box intakes
     5) SR-72 Darkstar    : Hypersonic narrow recessed visor canopy, thermal Mach brow gauge, low-profile visor HUD, wraparound glass, twin scramjet intakes
     6) F-22A Raptor      : 5th-Gen frameless stealth bubble, pure 4-MFD digital glass (zero dials), side-stick, twin throttles
     7) Su-35S Flanker    : Panoramic Flanker canopy, nose OLS-35 IRST ball, giant twin widescreen MFI-35 displays, IKSh-1M HUD
     8) Su-57 Felon       : 5+ Gen stealth clamshell canopy, faceted 101KS-V IRST pod, ultra-wide dual glass wall, SHKS HUD
     9) Su-47 Berkut      : Experimental hex-faceted panoramic canopy, angled wraparound 3-panel glass, hex HUD, forward-swept wings
    10) F-35A Lightning II: Helmet-Display HMD (NO HUD glass!), giant unified edge-to-edge Panoramic Cockpit Display (PCD), side-stick
    11) A-10C Thunderbolt : Titanium bathtub armored 3-pane flat windscreen, tall narrow HUD, brow round ALR-69 RWR, straight wings + nacelles
    12) F-117A Nighthawk  : 5-pane flat-faceted stealth diamond windscreen w/ RAM sawtooth seams, center FLIR screen, butterfly V-tail
    13) B-2A Spirit       : Asymmetric TWO-SEAT strategic bomber flight deck (left pilot + right co-pilot station), 4-lever center throttle, overhead console! */
  drawCockpit3D() {
    const p = SQUAD.planes[0], ac = this.aircraft, id = ac.id;
    _gmR.crossVectors(p.dir, p.up);
    if (_gmR.lengthSq() < 1e-4) _gmR.set(1, 0, 0); else _gmR.normalize();
    _gmUp.crossVectors(_gmR, p.dir).normalize();
    const ox = p.pos.x + p.dir.x * 2.6 + _gmUp.x * 0.7;
    const oy = p.pos.y + p.dir.y * 2.6 + _gmUp.y * 0.7;
    const oz = p.pos.z + p.dir.z * 2.6 + _gmUp.z * 0.7;

    const Rx = _gmR.x, Ry = _gmR.y, Rz = _gmR.z;
    const Ux = _gmUp.x, Uy = _gmUp.y, Uz = _gmUp.z;
    const Fx = p.dir.x, Fy = p.dir.y, Fz = p.dir.z;

    const toWorld = (lx, ly, lz, out) => out.set(
      ox + Rx * lx + Ux * ly + Fx * lz,
      oy + Ry * lx + Uy * ly + Fy * lz,
      oz + Rz * lx + Uz * ly + Fz * lz
    );
    const seg = (x0, y0, z0, x1, y1, z1, col, a, w) => {
      LINES.add(
        ox + Rx * x0 + Ux * y0 + Fx * z0,
        oy + Ry * x0 + Uy * y0 + Fy * z0,
        oz + Rz * x0 + Uz * y0 + Fz * z0,
        ox + Rx * x1 + Ux * y1 + Fx * z1,
        oy + Ry * x1 + Uy * y1 + Fy * z1,
        oz + Rz * x1 + Uz * y1 + Fz * z1,
        col, a, a, w
      );
    };
    const segP = (a, b, col, al, w) => seg(a[0], a[1], a[2], b[0], b[1], b[2], col, al, w);
    const poly = (pts, col, a, w, close) => {
      for (let i = 0; i < pts.length - 1; i++) segP(pts[i], pts[i + 1], col, a, w);
      if (close && pts.length > 2) segP(pts[pts.length - 1], pts[0], col, a, w);
    };
    const box2d = (x0, y0, x1, y1, z, col, a, w) => {
      seg(x0, y0, z, x1, y0, z, col, a, w);
      seg(x1, y0, z, x1, y1, z, col, a, w);
      seg(x1, y1, z, x0, y1, z, col, a, w);
      seg(x0, y1, z, x0, y0, z, col, a, w);
    };
    const ringXY = (cx, cy, z, r, n, col, a, w) => {
      let px = cx + r, py = cy;
      for (let i = 1; i <= n; i++) {
        const ang = (i / n) * TAU;
        const nx = cx + Math.cos(ang) * r, ny = cy + Math.sin(ang) * r;
        seg(px, py, z, nx, ny, z, col, a, w);
        px = nx; py = ny;
      }
    };
    const ringXZ = (cx, y, cz, rx, rz, n, col, a, w) => {
      let px = cx + rx, pz = cz;
      for (let i = 1; i <= n; i++) {
        const ang = (i / n) * TAU;
        const nx = cx + Math.cos(ang) * rx, nz = cz + Math.sin(ang) * rz;
        seg(px, y, pz, nx, y, nz, col, a, w);
        px = nx; pz = nz;
      }
    };
    const setQuad = (slot, tl, tr, bl, br) => {
      toWorld(tl[0], tl[1], tl[2], slot.tl);
      toWorld(tr[0], tr[1], tr[2], slot.tr);
      toWorld(bl[0], bl[1], bl[2], slot.bl);
      toWorld(br[0], br[1], br[2], slot.br);
      slot.valid = true;
    };
    const mfdPanel = (slot, x0, y0, x1, y1, zTop, zBot, col, a, w, opts) => {
      const o = opts || {};
      const tl = [x0, y1, zTop], tr = [x1, y1, zTop], bl = [x0, y0, zBot], br = [x1, y0, zBot];
      // Support yawed/angled wraparound panels via optional zL / zR offsets
      if (o.zL) { tl[2] += o.zL; bl[2] += o.zL; }
      if (o.zR) { tr[2] += o.zR; br[2] += o.zR; }
      if (o.round) {
        const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5, rr = Math.min(x1 - x0, y1 - y0) * 0.5;
        ringXY(cx, cy, zTop, rr, 14, col, a, w);
        ringXY(cx, cy, zTop - 0.032, rr * 1.04, 14, col, a * 0.58, w * 0.78);
        for (let k = 0; k < 4; k++) {
          const ang = k * Math.PI * 0.5 + 0.785;
          seg(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, zTop, cx + Math.cos(ang) * rr * 1.04, cy + Math.sin(ang) * rr * 1.04, zTop - 0.032, col, a * 0.55, 1.0);
        }
      } else {
        poly([tl, tr, br, bl], col, a, w, true);
        if (!o.flat) {
          const hd = o.hood || 0.055;
          const btl = [tl[0] - 0.014, tl[1] + 0.020, tl[2] - hd];
          const btr = [tr[0] + 0.014, tr[1] + 0.020, tr[2] - hd];
          segP(tl, btl, col, a * 0.80, w * 0.8);
          segP(tr, btr, col, a * 0.80, w * 0.8);
          segP(btl, btr, col, a * 0.88, w * 0.85);
          if (o.buttons) {
            const nb = o.buttons;
            for (let k = 1; k <= nb; k++) {
              const f = k / (nb + 1);
              const bx = lerp(tl[0], tr[0], f), bz = lerp(tl[2], tr[2], f) - 0.008;
              seg(bx - 0.009, tl[1] + 0.009, bz, bx + 0.009, tl[1] + 0.009, bz, cFrame, 0.44, 1.15);
              seg(bx - 0.009, bl[1] - 0.009, lerp(bl[2], br[2], f) - 0.008, bx + 0.009, bl[1] - 0.009, lerp(bl[2], br[2], f) - 0.008, cFrame, 0.44, 1.15);
            }
          }
        }
      }
      const inset = o.inset != null ? o.inset : 0.010;
      const sx = x1 - x0, sy = y1 - y0;
      const fx = inset / Math.max(0.05, sx), fy = inset / Math.max(0.05, sy);
      const bilerp = (u, v) => [
        lerp(lerp(tl[0], tr[0], u), lerp(bl[0], br[0], u), v),
        lerp(lerp(tl[1], tr[1], u), lerp(bl[1], br[1], u), v),
        lerp(lerp(tl[2], tr[2], u), lerp(bl[2], br[2], u), v)
      ];
      setQuad(slot, bilerp(fx, fy), bilerp(1 - fx, fy), bilerp(fx, 1 - fy), bilerp(1 - fx, 1 - fy));
    };
    // Flush-seated double-walled canopy arch: outer wall tapers strictly to 0 at endpoints i=0 and i=n-1 (ZERO gap or overhang at sill!)
    const drawFlushArch = (pts, dxScale, dy, dz, col, aIn, aOut, wIn, wOut) => {
      poly(pts, col, aIn, wIn, false);
      const n = pts.length;
      const midX = (pts[0][0] + pts[n - 1][0]) * 0.5;
      const outer = pts.map((pt, i) => {
        const t = Math.sin(Math.PI * i / (n - 1)); // 0.000 at exact sill anchor points!
        return [midX + (pt[0] - midX) * (1 + dxScale * t), pt[1] + dy * t, pt[2] + dz * t];
      });
      poly(outer, col, aOut, wOut, false);
      for (let i = 1; i < n - 1; i++) segP(pts[i], outer[i], col, aOut * 0.90, 1.15);
      return outer;
    };

    const cFrame = _atCol.copy(PAL.friend).lerp(PAL.hud, 0.42);
    const cTrim  = _atWake.copy(PAL.friend).lerp(PAL.white, 0.30);
    const cHud   = PAL.hud;
    const cGlass = _atVapor.copy(PAL.hud).lerp(PAL.white, 0.44);
    const cWarn  = PAL.warn;
    const cAmber = PAL.flare;
    const blink  = (Math.floor(T * 6) % 2) === 0;
    const fastBlink = (Math.floor(T * 10) % 2) === 0;
    const anyAlert = this.threatCount > 0 || this.tailThreat > 0 || this.inSpin || this.stalling ||
                     this.sysDmg.wing > 0.05 || this.sysDmg.engine > 0.05 || this.sysDmg.hud > 0.05;
    const isAB = this.thrActual > 1.04;
    const gLim = Math.abs(this.gLoad) > 5.8 || this.gBlackout > 0.35 || this.gRedout > 0.35;
    const rAlert = this.threatCount > 0 || this.tailThreat > 0;
    const lDmg = this.sysDmg.engine > 0.05 || this.sysDmg.wing > 0.05 || this.sysDmg.hud > 0.05;

    /* =========================================================================
       PER-AIRCRAFT ARCHITECTURAL SPECIFICATIONS (12 DISTINCT COCKPITS)
       ========================================================================= */
    const SPECS = {
      f16:     { wL: -0.92, wR: 0.92, sillY: -0.42, crownY: 0.87, hud: 'war',     stick: 'side',   thr: 1, seat: 'aces30', dials: 2, rwrStyle: 'square', mfdTheme: 'viper',  noseL: 4.6, wSpan: 4.4, leadZ: 0.45, tipZ: -2.4, tails: 'single' },
      mirage:  { wL: -0.90, wR: 0.90, sillY: -0.40, crownY: 0.80, hud: 'oval',    stick: 'center', thr: 1, seat: 'mk10',   dials: 2, rwrStyle: 'round',  mfdTheme: 'french', noseL: 4.9, wSpan: 4.4, leadZ: 0.95, tipZ: -2.6, tails: 'single' },
      gripen:  { wL: -0.92, wR: 0.92, sillY: -0.40, crownY: 0.82, hud: 'wide',    stick: 'mini',   thr: 1, seat: 'mk10',   dials: 0, rwrStyle: 'square', mfdTheme: 'gripen', noseL: 4.5, wSpan: 4.3, leadZ: 0.90, tipZ: -2.5, tails: 'single', canards: true },
      mig31:   { wL: -1.04, wR: 1.04, sillY: -0.37, crownY: 0.78, hud: 'soviet',  stick: 'soviet', thr: 2, seat: 'k36',    dials: 6, rwrStyle: 'bereza', mfdTheme: 'soviet', noseL: 5.3, wSpan: 4.7, leadZ: 0.30, tipZ: -2.7, tails: 'twin_v', boxIntakes: true },
      sr72:    { wL: -0.94, wR: 0.94, sillY: -0.36, crownY: 0.67, hud: 'visor',   stick: 'side',   thr: 2, seat: 'aces',   dials: 0, rwrStyle: 'hex',    mfdTheme: 'hyper',  noseL: 5.8, wSpan: 4.9, leadZ: 0.55, tipZ: -2.7, tails: 'single', scramIntakes: true },
      f22:     { wL: -1.00, wR: 1.00, sillY: -0.41, crownY: 0.86, hud: 'wide',    stick: 'side',   thr: 2, seat: 'aces',   dials: 0, rwrStyle: 'square', mfdTheme: 'raptor', noseL: 4.8, wSpan: 4.8, leadZ: 0.50, tipZ: -2.5, tails: 'canted' },
      su35:    { wL: -1.02, wR: 1.02, sillY: -0.39, crownY: 0.88, hud: 'iksh',    stick: 'soviet', thr: 2, seat: 'k36',    dials: 2, rwrStyle: 'square', mfdTheme: 'soviet', noseL: 5.1, wSpan: 5.1, leadZ: 0.55, tipZ: -2.6, tails: 'twin_v', irst: 'ball' },
      su57:    { wL: -1.04, wR: 1.04, sillY: -0.40, crownY: 0.85, hud: 'shks',    stick: 'soviet', thr: 2, seat: 'k36',    dials: 0, rwrStyle: 'square', mfdTheme: 'felon',  noseL: 5.0, wSpan: 5.1, leadZ: 0.60, tipZ: -2.5, tails: 'canted', irst: 'faceted' },
      shinden: { wL: -0.96, wR: 0.96, sillY: -0.41, crownY: 0.84, hud: 'hex',     stick: 'center', thr: 1, seat: 'aces',   dials: 0, rwrStyle: 'hex',    mfdTheme: 'proto',  noseL: 4.9, wSpan: 4.9, leadZ: -0.35, tipZ: 1.18, tails: 'canted', canards: true },
      f35:     { wL: -0.98, wR: 0.98, sillY: -0.42, crownY: 0.84, hud: 'none',    stick: 'side',   thr: 1, seat: 'aces',   dials: 0, rwrStyle: 'square', mfdTheme: 'pcd',    noseL: 4.6, wSpan: 4.6, leadZ: 0.50, tipZ: -2.4, tails: 'canted' },
      a10:     { wL: -1.04, wR: 1.04, sillY: -0.36, crownY: 0.72, hud: 'narrow',  stick: 'center', thr: 2, seat: 'aces',   dials: 4, rwrStyle: 'round',  mfdTheme: 'warthog',noseL: 3.5, wSpan: 5.8, leadZ: 0.55, tipZ: -1.05, tails: 'htail', nacelles: true },
      f117:    { wL: -0.98, wR: 0.98, sillY: -0.38, crownY: 0.75, hud: 'faceted', stick: 'center', thr: 2, seat: 'aces',   dials: 2, rwrStyle: 'square', mfdTheme: 'stealth',noseL: 4.5, wSpan: 4.9, leadZ: 0.65, tipZ: -2.6, tails: 'vtail', grilles: true },
      b2:      { wL: -1.00, wR: 2.08, sillY: -0.38, crownY: 0.78, hud: 'none',    stick: 'bomber', thr: 4, seat: 'aces',   dials: 0, rwrStyle: 'square', mfdTheme: 'bomber', noseL: 3.4, wSpan: 6.6, leadZ: 0.65, tipZ: -2.2, tails: 'none' }
    };
    const S = SPECS[id] || SPECS.f16;
    const isB2 = id === 'b2';
    const cxHull = (S.wL + S.wR) * 0.5; // 0 for all fighters, +0.54 for two-seat B-2A!

    if (!this.cockpitMeta) this.cockpitMeta = {};
    this.cockpitMeta.rwrStyle = S.rwrStyle;
    this.cockpitMeta.mfdTheme = S.mfdTheme;
    this.cockpitMeta.acId = id;

    /* =========================================================================
       1. UNIFIED VERTEX-WELDED FUSELAGE SILLS, OUTER CHINES & GLARE COAMING
       Every canopy bow, windscreen strut, nose line & wing root shares these exact vertices!
       ========================================================================= */
    const yS = S.sillY;
    const SL_BOW  = [S.wL,        yS,        1.28], SR_BOW  = [S.wR,        yS,        1.28];
    const SL_MID  = [S.wL - 0.08, yS + 0.05, 0.38], SR_MID  = [S.wR + 0.08, yS + 0.05, 0.38];
    const SL_AFT  = [S.wL,        yS + 0.12,-0.92], SR_AFT  = [S.wR,        yS + 0.12,-0.92];
    const SL_DECK = [S.wL * 0.72, yS + 0.19,-1.62], SR_DECK = [cxHull + (S.wR - cxHull) * 0.72, yS + 0.19, -1.62];
    const S_NOSE  = [cxHull,      yS + 0.07, 1.84];
    const SL_CHK  = [cxHull + (S.wL - cxHull) * 0.58, yS + 0.06, 1.70];
    const SR_CHK  = [cxHull + (S.wR - cxHull) * 0.58, yS + 0.06, 1.70];
    const S_SPINE = [cxHull,      yS + 0.32,-2.28];

    // Outer fuselage shoulder / chine rail welded at every station (eliminates any seam gap!)
    const CL_BOW  = [S.wL - 0.15, yS - 0.09, 1.28], CR_BOW  = [S.wR + 0.15, yS - 0.09, 1.28];
    const CL_MID  = [S.wL - 0.22, yS - 0.14, 0.38], CR_MID  = [S.wR + 0.22, yS - 0.14, 0.38];
    const CL_AFT  = [S.wL - 0.16, yS - 0.12,-0.92], CR_AFT  = [S.wR + 0.16, yS - 0.12,-0.92];
    const CL_DECK = [S.wL * 0.86, yS - 0.05,-1.62], CR_DECK = [cxHull + (S.wR - cxHull) * 0.86, yS - 0.05, -1.62];
    const C_NOSE  = [cxHull,      yS - 0.01, 1.92];
    const CL_CHK  = [SL_CHK[0] - 0.10, yS - 0.03, 1.74], CR_CHK = [SR_CHK[0] + 0.10, yS - 0.03, 1.74];

    // Glare shield top deck welded strictly from SL_BOW -> SL_CHK -> S_NOSE -> SR_CHK -> SR_BOW
    const glareTop = [
      SL_BOW,
      [lerp(SL_BOW[0], SL_CHK[0], 0.55), yS + 0.04, 1.54],
      SL_CHK,
      [lerp(SL_CHK[0], S_NOSE[0], 0.52), yS + 0.07, 1.77],
      S_NOSE,
      [lerp(S_NOSE[0], SR_CHK[0], 0.48), yS + 0.07, 1.77],
      SR_CHK,
      [lerp(SR_CHK[0], SR_BOW[0], 0.45), yS + 0.04, 1.54],
      SR_BOW
    ];
    const glareLip = glareTop.map((pt, idx) => {
      const k = Math.sin(Math.PI * idx / (glareTop.length - 1));
      const xIn = lerp(pt[0], cxHull, 0.05);
      return [xIn, pt[1] - 0.04, pt[2] - (0.06 + 0.18 * k)];
    });
    poly(glareTop, cTrim, 0.78, 2.15, false);
    poly(glareLip, cFrame, 0.58, 1.55, false);
    for (let i = 0; i < glareTop.length; i++) segP(glareTop[i], glareLip[i], cFrame, 0.42, 1.15);

    // Lower dashboard bulkhead lines
    seg(S.wL + 0.06, -0.78, 1.40, S.wR - 0.06, -0.78, 1.40, cFrame, 0.30, 1.05);
    seg(S.wL + 0.10, -0.96, 1.32, S.wR - 0.10, -0.96, 1.32, cFrame, 0.24, 1.0);

    // Welded continuous left & right cockpit sills + outer fuselage chines
    poly([SL_BOW, SL_MID, SL_AFT, SL_DECK, S_SPINE], cTrim, 0.70, 2.0, false);
    poly([SR_BOW, SR_MID, SR_AFT, SR_DECK, S_SPINE], cTrim, 0.70, 2.0, false);
    poly([C_NOSE, CL_CHK, CL_BOW, CL_MID, CL_AFT, CL_DECK], cTrim, 0.56, 1.7, false);
    poly([C_NOSE, CR_CHK, CR_BOW, CR_MID, CR_AFT, CR_DECK], cTrim, 0.56, 1.7, false);
    segP(S_NOSE, C_NOSE, cFrame, 0.46, 1.25);
    for (const [a, b] of [[SL_CHK, CL_CHK], [SR_CHK, CR_CHK], [SL_BOW, CL_BOW], [SR_BOW, CR_BOW], [SL_MID, CL_MID], [SR_MID, CR_MID], [SL_AFT, CL_AFT], [SR_AFT, CR_AFT], [SL_DECK, CL_DECK], [SR_DECK, CR_DECK]]) {
      segP(a, b, cFrame, 0.46, 1.3);
    }
    // Inner canopy sealing gasket rails tucked flush inside left & right sills
    poly([[S.wL + 0.04, yS - 0.03, 1.26], [S.wL - 0.03, yS + 0.02, 0.38], [S.wL + 0.04, yS + 0.09, -0.90]], cFrame, 0.46, 1.3, false);
    poly([[S.wR - 0.04, yS - 0.03, 1.26], [S.wR + 0.03, yS + 0.02, 0.38], [S.wR - 0.04, yS + 0.09, -0.90]], cFrame, 0.46, 1.3, false);

    // Eyebrow Warning Annunciators along pilot glare brow (centered on pilot x = 0)
    const drawAnnun = (x0, x1, y0, y1, z, active, col) => {
      box2d(x0, y0, x1, y1, z, active ? col : cFrame, active ? 0.95 : 0.32, active ? 1.85 : 1.0);
      if (active) {
        seg(x0 + 0.015, (y0 + y1) * 0.5, z, x1 - 0.015, (y0 + y1) * 0.5, z, col, 0.95, 2.0);
        toWorld((x0 + x1) * 0.5, (y0 + y1) * 0.5, z, _gmP);
        GLOW.dot(_gmP, 0.55, col, 0.72);
      }
    };
    const browY = yS + 0.06;
    drawAnnun(-0.74, -0.58, browY - 0.005, browY + 0.024, 1.50, this.locked, fastBlink ? cWarn : cAmber);
    drawAnnun(-0.55, -0.41, browY - 0.002, browY + 0.027, 1.53, isAB || this.airbrake, isAB ? cAmber : cWarn);
    if (id !== 'a10' && id !== 'mirage') {
      drawAnnun(0.41, 0.55, browY - 0.002, browY + 0.027, 1.53, gLim, blink ? cWarn : cAmber);
      drawAnnun(0.58, 0.74, browY - 0.005, browY + 0.024, 1.50, anyAlert, blink ? cWarn : cAmber);
    }

    // F-16C Signature Green DED (Data Entry Display) micro-box on upper right brow!
    if (id === 'f16') {
      box2d(0.42, browY - 0.055, 0.68, browY - 0.005, 1.50, cHud, 0.72, 1.35);
      for (let k = 0; k < 3; k++) seg(0.44, browY - 0.017 - k * 0.014, 1.498, 0.64 - k * 0.03, browY - 0.017 - k * 0.014, 1.498, cHud, 0.65, 1.0);
    }
    // SR-72 Darkstar Live Hypersonic Scramjet / Mach Thermal Load Bar along upper right brow!
    if (id === 'sr72') {
      box2d(0.40, browY - 0.044, 0.72, browY - 0.004, 1.50, cTrim, 0.64, 1.3);
      const mNorm = clamp((this.mach - 0.4) / 2.2, 0, 1);
      const segsM = 8;
      const litM = Math.round(mNorm * segsM);
      for (let k = 0; k < segsM; k++) {
        const sx0 = lerp(0.415, 0.692, k / segsM);
        const sx1 = sx0 + 0.024;
        const on = k < litM;
        const scCol = !on ? cFrame : (k >= 6 ? (fastBlink ? PAL.white : cWarn) : k >= 4 ? cAmber : cHud);
        box2d(sx0, browY - 0.035, sx1, browY - 0.013, 1.496, scCol, on ? 0.94 : 0.24, on ? 1.55 : 0.9);
      }
      if (this.mach >= 1.5) {
        toWorld(0.68, browY - 0.024, 1.496, _gmP);
        GLOW.dot(_gmP, 0.55, this.mach >= 2.1 ? PAL.white : cAmber, 0.78);
      }
    }

    /* =========================================================================
       2. AIRCRAFT-SPECIFIC 3D HUD COMBINER, COLLIMATOR & AoA / CAUTION PILLARS
       ========================================================================= */
    const hzB = 1.66, hzT = 1.49, hyB = yS + 0.06;
    const sheenOff = clamp(this.pRate * 0.04, -0.06, 0.06);
    if (S.hud !== 'none') {
      const wB = S.hud === 'narrow' ? 0.24 : S.hud === 'visor' ? 0.36 : S.hud === 'wide' || S.hud === 'shks' || S.hud === 'hex' ? 0.34 : 0.30;
      const wT = S.hud === 'narrow' ? 0.22 : S.hud === 'visor' ? 0.32 : wB * 0.88;
      const hyT = S.hud === 'narrow' ? 0.29 : S.hud === 'visor' ? 0.21 : S.hud === 'oval' ? 0.24 : 0.26;
      // Collimator emitter housing & optical lens rings on glare shield
      box2d(-wB * 0.78, hyB - 0.024, wB * 0.78, hyB + 0.008, hzB, cHud, 0.52, 1.35);
      ringXZ(0, hyB, hzB + 0.01, wB * 0.46, 0.082, 14, cGlass, 0.54, 1.25);
      ringXZ(0, hyB + 0.003, hzB + 0.01, wB * 0.24, 0.042, 10, cHud, 0.66, 1.1);

      if (S.hud === 'oval' || S.hud === 'iksh') {
        // Curved rounded-arch French VTH / Russian IKSh-1M HUD combiner
        const nArc = 8;
        const arcPts = [[-wB, hyB, hzB]];
        for (let i = 0; i <= nArc; i++) {
          const a = Math.PI - (i / nArc) * Math.PI;
          const ax = Math.cos(a) * wT;
          const ay = (hyT - 0.09) + Math.sin(a) * 0.14;
          const az = lerp(hzB - 0.08, hzT - 0.02, Math.sin(a));
          arcPts.push([ax, ay, az]);
        }
        arcPts.push([wB, hyB, hzB]);
        poly(arcPts, cGlass, 0.44, 1.5, false);
        // Inner curved frame lip
        for (let i = 1; i < arcPts.length - 1; i += 2) {
          seg(arcPts[i][0] * 0.92, arcPts[i][1] - 0.012, arcPts[i][2] + 0.02, arcPts[i][0], arcPts[i][1], arcPts[i][2], cTrim, 0.38, 1.0);
        }
      } else if (S.hud === 'hex') {
        // Futuristic Su-47 Berkut floating hexagonal holographic HUD
        const hexPts = [[-wB, hyB, hzB], [-wB * 1.06, -0.04, hzT + 0.06], [-wT * 0.72, hyT + 0.03, hzT], [wT * 0.72, hyT + 0.03, hzT], [wB * 1.06, -0.04, hzT + 0.06], [wB, hyB, hzB]];
        poly(hexPts, cGlass, 0.52, 1.55, false);
        poly(hexPts.map(pt => [pt[0] * 0.93, pt[1] - 0.015, pt[2] + 0.025]), cHud, 0.28, 1.0, false);
      } else if (S.hud === 'soviet') {
        // Heavy Soviet MiG-31 armored reflector sight with thick dual side struts & top crossbar
        poly([[-wB, hyB, hzB], [-wT, hyT, hzT], [wT, hyT, hzT], [wB, hyB, hzB]], cTrim, 0.58, 1.9, false);
        poly([[-wB * 0.86, hyB + 0.03, hzB + 0.02], [-wT * 0.86, hyT - 0.04, hzT + 0.02], [wT * 0.86, hyT - 0.04, hzT + 0.02], [wB * 0.86, hyB + 0.03, hzB + 0.02]], cGlass, 0.38, 1.25, false);
      } else if (S.hud === 'visor') {
        // Low-profile ultra-wide SR-72 Darkstar hypersonic stealth combiner with beveled corners & twin thermal rails
        poly([[-wB, hyB, hzB], [-wT, hyT - 0.02, hzT + 0.02], [-wT * 0.74, hyT + 0.02, hzT - 0.02], [wT * 0.74, hyT + 0.02, hzT - 0.02], [wT, hyT - 0.02, hzT + 0.02], [wB, hyB, hzB]], cGlass, 0.50, 1.55, false);
        seg(-wT * 0.72, hyT - 0.005, hzT - 0.01, wT * 0.72, hyT - 0.005, hzT - 0.01, isAB ? cAmber : cHud, 0.36, 1.15);
      } else if (S.hud === 'faceted') {
        // Angular flat-chamfered F-117A stealth HUD
        poly([[-wB, hyB, hzB], [-wT, hyT - 0.02, hzT], [0, hyT + 0.05, hzT - 0.03], [wT, hyT - 0.02, hzT], [wB, hyB, hzB]], cGlass, 0.46, 1.5, false);
      } else {
        // WAR (F-16) / Wide (F-22, Gripen, Su-57) / Narrow (A-10) stepped twin-pane combiner
        seg(-wB, hyB, hzB, -wT, hyT, hzT, cGlass, 0.44, 1.5);
        seg( wB, hyB, hzB,  wT, hyT, hzT, cGlass, 0.44, 1.5);
        seg(-wT, hyT, hzT, -wT * 0.54, hyT + 0.045, hzT - 0.025, cGlass, 0.40, 1.4);
        seg(-wT * 0.54, hyT + 0.045, hzT - 0.025, wT * 0.54, hyT + 0.045, hzT - 0.025, cGlass, 0.32, 1.25);
        seg( wT * 0.54, hyT + 0.045, hzT - 0.025, wT, hyT, hzT, cGlass, 0.40, 1.4);
        if (S.hud === 'war' || S.hud === 'wide') {
          seg(-wT * 0.92, hyT - 0.12, hzT + 0.055, -wT * 0.90, hyT + 0.02, hzT + 0.025, cGlass, 0.24, 1.0);
          seg( wT * 0.92, hyT - 0.12, hzT + 0.055,  wT * 0.90, hyT + 0.02, hzT + 0.025, cGlass, 0.24, 1.0);
        }
      }
      seg(-0.16 + sheenOff, hyT - 0.03, hzT + 0.01, -0.02 + sheenOff, hyT + 0.032, hzT - 0.018, cGlass, 0.16, 0.9);
      // Machined side support arms + HUD gun-camera on right base
      for (const s of [-1, 1]) {
        poly([[s * (wB + 0.024), hyB - 0.03, hzB + 0.02], [s * (wB + 0.014), hyB + 0.15, hzB - 0.045], [s * (wB - 0.008), hyB + 0.15, hzB - 0.045]], cTrim, 0.66, 1.8, false);
      }
      box2d(wB - 0.05, hyB, wB + 0.01, hyB + 0.055, 1.62, cTrim, 0.48, 1.15);
      ringXY(wB - 0.02, hyB + 0.028, 1.622, 0.016, 8, cGlass, 0.60, 1.1);

      // Left HUD Pillar: Live 3D AoA Indexer (▲ Slow / ● On-Speed / ▼ Fast)
      const aoaX = -(wB + 0.065), aoaZ = 1.55;
      box2d(aoaX - 0.023, -0.17, aoaX + 0.023, 0.045, aoaZ, cFrame, 0.48, 1.2);
      const aoaSlow = this.stalling || this.inSpin || this.aoa > 12.5;
      const aoaOpt  = !aoaSlow && this.aoa >= 4.5;
      const aoaFast = !aoaSlow && this.aoa < 4.5;
      poly([[aoaX - 0.013, 0.004, aoaZ - 0.003], [aoaX, 0.028, aoaZ - 0.003], [aoaX + 0.013, 0.004, aoaZ - 0.003]], aoaSlow ? (this.stalling && blink ? cWarn : cAmber) : cFrame, aoaSlow ? 0.95 : 0.24, aoaSlow ? 1.8 : 1.0, false);
      ringXY(aoaX, -0.064, aoaZ - 0.003, 0.013, 6, aoaOpt ? cHud : cFrame, aoaOpt ? 0.92 : 0.24, aoaOpt ? 1.7 : 1.0);
      poly([[aoaX - 0.013, -0.124, aoaZ - 0.003], [aoaX, -0.148, aoaZ - 0.003], [aoaX + 0.013, -0.124, aoaZ - 0.003]], aoaFast ? cHud : cFrame, aoaFast ? 0.88 : 0.24, aoaFast ? 1.7 : 1.0, false);
      if (aoaSlow) { toWorld(aoaX, 0.015, aoaZ, _gmP); GLOW.dot(_gmP, 0.55, this.stalling ? cWarn : cAmber, 0.80); }

      // Right HUD Pillar: Live Threat & Master Caution Pod
      const wrX = (wB + 0.065), wrZ = 1.55;
      box2d(wrX - 0.023, -0.17, wrX + 0.023, 0.045, wrZ, cFrame, 0.48, 1.2);
      const pods = [[0.012, this.locked, fastBlink ? cWarn : cAmber], [-0.064, rAlert, blink ? cWarn : cAmber], [-0.138, gLim || lDmg, blink ? cWarn : cAmber]];
      for (const [py, on, col] of pods) {
        box2d(wrX - 0.014, py - 0.015, wrX + 0.014, py + 0.015, wrZ - 0.003, on ? col : cFrame, on ? 0.94 : 0.24, on ? 1.7 : 1.0);
        if (on) { toWorld(wrX, py, wrZ, _gmP); GLOW.dot(_gmP, 0.56, col, 0.80); }
      }
    } else if (id === 'f35') {
      // F-35A Helmet-Mounted Display (HMD) optical tracker sensor dome on glare shield (no bulky HUD combiner!)
      ringXZ(0, hyB + 0.006, 1.62, 0.075, 0.045, 10, cHud, 0.58, 1.25);
      box2d(-0.18, hyB - 0.018, 0.18, hyB + 0.006, 1.64, cFrame, 0.48, 1.2);
    }

    /* =========================================================================
       3. UNIQUE PER-AIRCRAFT 4-MFD DASHBOARD LAYOUTS + LIVE ANALOG STANDBY DIALS
       ========================================================================= */
    const mz = 1.44;
    const cSys = lDmg && blink ? cWarn : cHud;
    const cUfc = anyAlert && blink ? cWarn : cFrame;
    const cRdr = rAlert && blink ? cWarn : cHud;

    if (id === 'f35') {
      // F-35A SIGNATURE GIANT EDGE-TO-EDGE PANORAMIC COCKPIT DISPLAY (PCD)
      box2d(-0.84, -0.78, 0.84, -0.37, mz + 0.01, cTrim, 0.74, 1.85);
      box2d(-0.86, -0.80, 0.86, -0.35, mz - 0.04, cFrame, 0.50, 1.25);
      seg(-0.84, -0.37, mz + 0.01, -0.86, -0.35, mz - 0.04, cTrim, 0.65, 1.3);
      seg( 0.84, -0.37, mz + 0.01,  0.86, -0.35, mz - 0.04, cTrim, 0.65, 1.3);
      mfdPanel(this.cockpitLeftMfd,   -0.82, -0.76, -0.29, -0.39, mz + 0.01, mz + 0.01, cSys, 0.72, 1.4, { flat: true, inset: 0.008 });
      mfdPanel(this.cockpitCenterMfd, -0.27, -0.60,  0.27, -0.39, mz + 0.01, mz + 0.01, cUfc, 0.66, 1.35,{ flat: true, inset: 0.008 });
      mfdPanel(this.cockpitRwrMfd,    -0.27, -0.76,  0.27, -0.62, mz + 0.01, mz + 0.01, cRdr, 0.74, 1.4, { flat: true, inset: 0.008 });
      mfdPanel(this.cockpitRadar,      0.29, -0.76,  0.82, -0.39, mz + 0.01, mz + 0.01, cRdr, 0.76, 1.45,{ flat: true, inset: 0.008 });
    } else if (id === 'gripen') {
      // JAS 39 GRIPEN: 3 Large Tall Portrait Swedish EP-17 Glass Displays Side-by-Side + Lower RWR
      mfdPanel(this.cockpitLeftMfd,   -0.82, -0.77, -0.31, -0.38, mz, mz, cSys, 0.72, 1.65, { buttons: 4 });
      mfdPanel(this.cockpitCenterMfd, -0.27, -0.74,  0.27, -0.38, mz + 0.02, mz + 0.02, cUfc, 0.64, 1.5, { buttons: 4 });
      mfdPanel(this.cockpitRadar,      0.31, -0.77,  0.82, -0.38, mz, mz, cRdr, 0.74, 1.7, { buttons: 4 });
      mfdPanel(this.cockpitRwrMfd,    -0.19, -0.94,  0.19, -0.76, mz + 0.01, mz - 0.03, cRdr, 0.66, 1.45, {});
    } else if (id === 'mirage') {
      // MIRAGE 2000-5: Giant Central VTB Radar HDD + Flanking Compact MFDs + Upper-Right Round SERVAL RWR on Glare Brow!
      mfdPanel(this.cockpitLeftMfd,   -0.78, -0.74, -0.38, -0.43, mz, mz, cSys, 0.68, 1.6, { buttons: 3 });
      mfdPanel(this.cockpitRadar,     -0.31, -0.76,  0.31, -0.39, mz + 0.03, mz + 0.03, cRdr, 0.78, 1.8, { buttons: 4 });
      mfdPanel(this.cockpitCenterMfd,  0.38, -0.74,  0.78, -0.43, mz, mz, cUfc, 0.64, 1.55, { buttons: 3 });
      mfdPanel(this.cockpitRwrMfd,     0.44, -0.40,  0.72, -0.18, 1.50, 1.50, cRdr, 0.80, 1.7, { round: true, inset: 0.008 });
    } else if (id === 'a10') {
      // A-10C THUNDERBOLT II: Upper-Right Round ALR-69 RWR Scope on Brow + Lower Flanking Square MFCDs + Center Analog Bank
      mfdPanel(this.cockpitLeftMfd,   -0.84, -0.82, -0.42, -0.44, mz, mz, cSys, 0.72, 1.7, { buttons: 5 });
      mfdPanel(this.cockpitCenterMfd, -0.30, -0.92,  0.30, -0.66, mz + 0.02, mz - 0.02, cUfc, 0.62, 1.5, { buttons: 4 });
      mfdPanel(this.cockpitRadar,      0.42, -0.82,  0.84, -0.44, mz, mz, cRdr, 0.74, 1.75, { buttons: 5 });
      mfdPanel(this.cockpitRwrMfd,     0.46, -0.39,  0.76, -0.15, 1.52, 1.52, cRdr, 0.84, 1.75, { round: true, inset: 0.008 });
    } else if (id === 'su35' || id === 'su57') {
      // SU-35S & SU-57: Massive Widescreen Twin MFI Displays + Compact Center UFC + Lower Angled RWR
      const wIn = id === 'su57' ? 0.24 : 0.27;
      mfdPanel(this.cockpitLeftMfd,   -0.88, -0.76, -wIn, -0.38, mz, mz, cSys, 0.72, 1.7, { buttons: 5 });
      mfdPanel(this.cockpitCenterMfd, -wIn + 0.04, -0.66, wIn - 0.04, -0.40, mz + 0.03, mz + 0.03, cUfc, 0.62, 1.5, { buttons: 3 });
      mfdPanel(this.cockpitRadar,      wIn, -0.76,  0.88, -0.38, mz, mz, cRdr, 0.74, 1.75, { buttons: 5 });
      mfdPanel(this.cockpitRwrMfd,    -0.21, -0.92,  0.21, -0.70, mz + 0.01, mz - 0.04, cRdr, 0.68, 1.5, {});
    } else if (id === 'f22') {
      // F-22A RAPTOR: Huge Primary Center PMFD + Angled Secondary Wing MFDs + Lower RWR (100% Digital 5th-Gen!)
      mfdPanel(this.cockpitLeftMfd,   -0.84, -0.74, -0.38, -0.39, mz, mz, cSys, 0.70, 1.65, { buttons: 4, zL: -0.05 });
      mfdPanel(this.cockpitCenterMfd, -0.33, -0.70,  0.33, -0.39, mz + 0.03, mz + 0.03, cUfc, 0.68, 1.6, { buttons: 5 });
      mfdPanel(this.cockpitRadar,      0.38, -0.74,  0.84, -0.39, mz, mz, cRdr, 0.74, 1.7, { buttons: 4, zR: -0.05 });
      mfdPanel(this.cockpitRwrMfd,    -0.20, -0.93,  0.20, -0.73, mz + 0.01, mz - 0.04, cRdr, 0.68, 1.5, {});
    } else if (id === 'sr72') {
      // SR-72 DARKSTAR: Sleek Recessed Hypersonic Wraparound Glass Deck + Deep Glare Shroud + Lower Hex RWR
      box2d(-0.85, -0.76, 0.85, -0.35, mz - 0.035, cFrame, 0.46, 1.25);
      mfdPanel(this.cockpitLeftMfd,   -0.83, -0.74, -0.35, -0.37, mz + 0.02, mz + 0.02, cSys, 0.76, 1.65, { zL: -0.07, hood: 0.065, buttons: 3 });
      mfdPanel(this.cockpitCenterMfd, -0.31, -0.68,  0.31, -0.37, mz + 0.04, mz + 0.04, cUfc, 0.70, 1.60, { hood: 0.06 });
      mfdPanel(this.cockpitRadar,      0.35, -0.74,  0.83, -0.37, mz + 0.02, mz + 0.02, cRdr, 0.78, 1.70, { zR: -0.07, hood: 0.065, buttons: 3 });
      mfdPanel(this.cockpitRwrMfd,    -0.21, -0.92,  0.21, -0.71, mz + 0.02, mz - 0.04, cRdr, 0.74, 1.55, {});
    } else if (id === 'shinden') {
      // SU-47 BERKUT: Angled Wraparound Futuristic 3-Panel Glass Cockpit + Hex Lower RWR
      mfdPanel(this.cockpitLeftMfd,   -0.86, -0.75, -0.34, -0.38, mz + 0.02, mz + 0.02, cSys, 0.74, 1.65, { zL: -0.10, buttons: 3 });
      mfdPanel(this.cockpitCenterMfd, -0.30, -0.68,  0.30, -0.39, mz + 0.04, mz + 0.04, cUfc, 0.68, 1.55, { flat: true });
      mfdPanel(this.cockpitRadar,      0.34, -0.75,  0.86, -0.38, mz + 0.02, mz + 0.02, cRdr, 0.76, 1.7,  { zR: -0.10, buttons: 3 });
      mfdPanel(this.cockpitRwrMfd,    -0.21, -0.93,  0.21, -0.71, mz + 0.02, mz - 0.04, cRdr, 0.72, 1.55, {});
    } else if (id === 'mig31') {
      // MIG-31B FOXHOUND: Deep-Hooded Soviet Zaslon Radar CRT + Compact Left Sys + Center Flight Status + Lower SPO-15 Bereza!
      mfdPanel(this.cockpitLeftMfd,   -0.86, -0.76, -0.46, -0.42, mz, mz, cSys, 0.68, 1.65, { hood: 0.09, buttons: 3 });
      mfdPanel(this.cockpitCenterMfd, -0.26, -0.66,  0.26, -0.44, mz + 0.02, mz + 0.02, cUfc, 0.58, 1.45, { hood: 0.08 });
      mfdPanel(this.cockpitRadar,      0.40, -0.76,  0.86, -0.37, mz, mz, cRdr, 0.80, 1.85, { hood: 0.11, buttons: 4 });
      mfdPanel(this.cockpitRwrMfd,    -0.23, -0.92,  0.23, -0.70, mz + 0.01, mz - 0.03, cRdr, 0.74, 1.6, { hood: 0.06 });
    } else if (id === 'f117') {
      // F-117A NIGHTHAWK: Prominent Hooded Central FLIR/WPN Display + Narrow Angled Side Displays + Recessed RWR
      mfdPanel(this.cockpitLeftMfd,   -0.82, -0.74, -0.42, -0.41, mz, mz, cSys, 0.68, 1.65, { hood: 0.08, zL: -0.05 });
      mfdPanel(this.cockpitCenterMfd, -0.34, -0.70,  0.34, -0.39, mz + 0.03, mz + 0.03, cUfc, 0.70, 1.65, { hood: 0.09 });
      mfdPanel(this.cockpitRadar,      0.42, -0.74,  0.82, -0.41, mz, mz, cRdr, 0.72, 1.7,  { hood: 0.08, zR: -0.05 });
      mfdPanel(this.cockpitRwrMfd,    -0.20, -0.92,  0.20, -0.73, mz + 0.01, mz - 0.04, cRdr, 0.66, 1.5, {});
    } else if (id === 'b2') {
      // B-2A SPIRIT TWO-SEAT BOMBER: Pilot Left/Center/Right Bomber MFDs + Lower RWR + Co-Pilot Station Screens on Right!
      mfdPanel(this.cockpitLeftMfd,   -0.84, -0.74, -0.38, -0.39, mz, mz, cSys, 0.72, 1.65, { buttons: 4 });
      mfdPanel(this.cockpitCenterMfd, -0.32, -0.71,  0.28, -0.39, mz + 0.02, mz + 0.02, cUfc, 0.66, 1.55, { buttons: 4 });
      mfdPanel(this.cockpitRadar,      0.34, -0.74,  0.76, -0.39, mz, mz, cRdr, 0.74, 1.7,  { buttons: 4 });
      mfdPanel(this.cockpitRwrMfd,    -0.20, -0.93,  0.20, -0.74, mz + 0.01, mz - 0.04, cRdr, 0.68, 1.5, {});
      // Co-Pilot / Mission Commander Instrument Bay (visible when looking right with Alt!)
      box2d(1.00, -0.74, 1.44, -0.39, mz, cFrame, 0.48, 1.35);
      box2d(1.50, -0.74, 1.92, -0.39, mz, cFrame, 0.48, 1.35);
      // Co-pilot glowing synthetic radar/horizon trace lines inside their displays
      ringXY(1.22, -0.56, mz - 0.004, 0.13, 10, cHud, 0.36, 1.0);
      seg(1.54, -0.56, mz - 0.004, 1.88, -0.56, mz - 0.004, cHud, 0.40, 1.1);
      seg(1.56, -0.46, mz - 0.004, 1.80, -0.46, mz - 0.004, cAmber, 0.36, 1.0);
    } else {
      // F-16C VIPER: Compact Angled Twin MFDs + Prominent ICP Keypad + Lower Center RWR/EHSI
      mfdPanel(this.cockpitLeftMfd,   -0.78, -0.75, -0.39, -0.40, mz, mz, cSys, 0.70, 1.65, { buttons: 5 });
      mfdPanel(this.cockpitCenterMfd, -0.27, -0.66,  0.27, -0.41, mz + 0.03, mz + 0.03, cUfc, 0.64, 1.5, { buttons: 4 });
      mfdPanel(this.cockpitRadar,      0.39, -0.75,  0.78, -0.40, mz, mz, cRdr, 0.72, 1.7,  { buttons: 5 });
      mfdPanel(this.cockpitRwrMfd,    -0.19, -0.92,  0.19, -0.70, mz + 0.01, mz - 0.04, cRdr, 0.68, 1.5, {});
    }

    // Physical UFC / ICP Keypad Keys & Twin Rotary Knobs above center display (on fighter dashboards)
    if (id !== 'f35' && id !== 'b2') {
      for (let k = 0; k < 5; k++) {
        const kx = lerp(-0.17, 0.17, k / 4);
        const isActSlot = k < ac.slots && k === this.activeSlot;
        box2d(kx - 0.020, -0.395, kx + 0.020, -0.370, mz + 0.046, isActSlot ? cAmber : cFrame, isActSlot ? 0.92 : 0.42, isActSlot ? 1.65 : 1.05);
      }
      for (const s of [-1, 1]) {
        ringXY(s * 0.245, -0.382, mz + 0.042, 0.020, 8, cTrim, 0.56, 1.2);
      }
    }

    // Live 3D Analog Standby Dials (count & placement tailored to each aircraft era!)
    const drawStandbyDial = (dx, dy, dz, r, needleAng, nCol) => {
      ringXY(dx, dy, dz, r, 10, cFrame, 0.58, 1.25);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        seg(dx + Math.cos(a) * r * 0.76, dy + Math.sin(a) * r * 0.76, dz - 0.002, dx + Math.cos(a) * r, dy + Math.sin(a) * r, dz - 0.002, cFrame, 0.42, 0.95);
      }
      seg(dx, dy, dz - 0.004, dx + Math.cos(needleAng) * r * 0.74, dy + Math.sin(needleAng) * r * 0.74, dz - 0.004, nCol, 0.92, 1.55);
    };
    const dZ = mz + 0.018;
    const gAng = Math.PI * 1.15 - clamp((this.gLoad + 3) / 13, 0, 1) * Math.PI * 1.5;
    const mAng = Math.PI * 1.15 - clamp(this.mach / 2.4, 0, 1) * Math.PI * 1.5;
    const eAng = Math.PI * 1.15 - clamp(this.thrActual / 1.35, 0, 1) * Math.PI * 1.5;
    const rHor = Math.atan2(CAM.right.y, CAM.upv.y);
    if (S.dials === 6) {
      // MiG-31B heavy 6-gauge Soviet analog cluster
      drawStandbyDial(-0.36, -0.46, dZ, 0.044, gAng, gLim ? cWarn : cHud);
      drawStandbyDial(-0.36, -0.57, dZ, 0.044, mAng, this.mach >= 1.0 ? cAmber : cHud);
      drawStandbyDial(-0.36, -0.68, dZ, 0.044, eAng, isAB ? cAmber : cHud);
      drawStandbyDial( 0.33, -0.46, dZ, 0.040, eAng + 0.15, isAB ? cAmber : cHud);
      drawStandbyDial( 0.33, -0.57, dZ, 0.040, rHor, cHud);
      drawStandbyDial( 0.33, -0.68, dZ, 0.040, gAng, gLim ? cWarn : cAmber);
    } else if (S.dials === 4) {
      // A-10C heavy 4-gauge central flight & engine cluster above lower UFC
      drawStandbyDial(-0.22, -0.47, dZ, 0.048, gAng, gLim ? cWarn : cHud);
      drawStandbyDial(-0.08, -0.47, dZ, 0.048, mAng, cHud);
      drawStandbyDial( 0.08, -0.47, dZ, 0.048, eAng, isAB ? cAmber : cHud);
      drawStandbyDial( 0.22, -0.47, dZ, 0.048, eAng - (this.sysDmg.engine > 0.05 ? 0.35 : 0), isAB ? cAmber : cHud);
      // Standby ADI center ball between dials
      ringXY(0, -0.58, dZ, 0.044, 10, cFrame, 0.56, 1.25);
      seg(-Math.cos(rHor) * 0.035, -0.58 - Math.sin(rHor) * 0.035, dZ - 0.004, Math.cos(rHor) * 0.035, -0.58 + Math.sin(rHor) * 0.035, dZ - 0.004, cHud, 0.88, 1.45);
    } else if (S.dials === 2) {
      // Twin classic standby gauges (F-16, Mirage, Su-35, F-117)
      const dxD = id === 'mirage' ? -0.34 : -0.33;
      drawStandbyDial(dxD, -0.50, dZ, 0.040, gAng, gLim ? cWarn : cHud);
      drawStandbyDial(-dxD, -0.50, dZ, 0.040, eAng, isAB ? cAmber : cHud);
    }

    /* =========================================================================
       4. AIRCRAFT-SPECIFIC HOTAS STICK, THROTTLES (1 / 2 / 4 LEVERS) & RUDDER PEDALS
       ========================================================================= */
    const stkRoll  = clamp(this.pRate * 0.08, -0.14, 0.14);
    const stkPitch = clamp(-this.qRate * 0.09, -0.12, 0.12);
    const isSideStick = S.stick === 'side';
    const sbx = isSideStick ? (S.wR - 0.14) : 0.0;
    const sby = isSideStick ? -0.74 : -1.00;
    const sbz = isSideStick ? 0.78 : 0.90;
    const sLen = S.stick === 'mini' ? 0.17 : isSideStick ? 0.19 : 0.27;
    const stx = sbx + stkRoll * (isSideStick ? 0.55 : 1.0);
    const sty = sby + sLen;
    const stz = sbz + stkPitch * (isSideStick ? 0.55 : 1.0);
    seg(sbx, sby, sbz, stx, sty, stz, cTrim, 0.64, 2.05);
    poly([
      [stx - 0.028, sty - 0.036, stz], [stx - 0.036, sty + 0.054, stz - 0.014],
      [stx + 0.036, sty + 0.054, stz - 0.014], [stx + 0.028, sty - 0.036, stz]
    ], cHud, 0.60, 1.45, true);
    ringXY(stx, sty + 0.058, stz - 0.016, 0.014, 6, cAmber, 0.72, 1.2);
    const gunHeld = this.isActionDown ? this.isActionDown('fireGun') : this.mouseL;
    seg(stx, sty + 0.014, stz + 0.006, stx, sty - 0.016, stz + 0.035, gunHeld ? cWarn : cTrim, gunHeld ? 0.94 : 0.50, 1.4);
    if (S.stick === 'soviet') {
      // Russian angled paddle brake lever on front of stick!
      seg(stx, sty - 0.015, stz + 0.015, stx - 0.018, sty - 0.065, stz + 0.048, cAmber, 0.62, 1.3);
    }
    poly([[sbx, sby, sbz + 0.07], [sbx + 0.07, sby, sbz], [sbx, sby, sbz - 0.07], [sbx - 0.07, sby, sbz]], cFrame, 0.42, 1.15, true);
    if (isSideStick) {
      poly([[sbx - 0.07, -0.71, 0.60], [sbx + 0.08, -0.71, 0.60], [sbx + 0.08, -0.70, 0.12], [sbx - 0.07, -0.70, 0.12]], cFrame, 0.44, 1.2, true);
    }

    // Throttle Quadrant: 1-lever (left), 2-lever split (left), OR B-2A 4-lever shared center bomber pedestal!
    const thrZ = lerp(0.46, 1.02, clamp((this.thrActual - 0.12) / 1.23, 0, 1));
    const thrCol = isAB ? cAmber : this.airbrake ? cWarn : cHud;
    if (S.thr === 4) {
      // B-2A Spirit 4-Engine Shared Center Pedestal between Pilot (x=0) & Co-Pilot (x=+1.42)
      const pedX0 = 0.54, pedX1 = 0.92, pedY = -0.68;
      poly([[pedX0, pedY, 1.18], [pedX1, pedY, 1.18], [pedX1, pedY, 0.18], [pedX0, pedY, 0.18]], cFrame, 0.50, 1.35, true);
      seg(pedX0, pedY, 1.18, pedX0, -0.98, 1.18, cFrame, 0.36, 1.1);
      seg(pedX1, pedY, 1.18, pedX1, -0.98, 1.18, cFrame, 0.36, 1.1);
      for (let eIdx = 0; eIdx < 4; eIdx++) {
        const ex = lerp(pedX0 + 0.07, pedX1 - 0.07, eIdx / 3);
        const lag = (this.sysDmg.engine > 0.05 && eIdx === 3) ? -0.06 : 0;
        seg(ex, pedY, 0.42, ex, pedY, 1.06, cFrame, 0.38, 1.0);
        seg(ex, pedY, thrZ + lag, ex, pedY + 0.12, thrZ + lag + 0.02, thrCol, 0.78, 1.65);
        box2d(ex - 0.018, pedY + 0.115, ex + 0.018, pedY + 0.138, thrZ + lag + 0.02, thrCol, 0.85, 1.5);
      }
    } else {
      const tRailX = S.wL + 0.12, tRailY = -0.62;
      seg(tRailX, tRailY, 0.40, tRailX, tRailY, 1.06, cFrame, 0.52, 1.45);
      seg(tRailX - 0.068, tRailY, 0.40, tRailX - 0.068, tRailY, 1.06, cFrame, 0.40, 1.1);
      seg(tRailX - 0.082, tRailY + 0.006, 0.87, tRailX + 0.036, tRailY + 0.006, 0.87, cAmber, 0.64, 1.3);
      ringXZ(tRailX + 0.055, tRailY + 0.015, 0.72, 0.024, 0.040, 8, cFrame, 0.46, 1.1);
      if (S.thr === 2) {
        const lag = this.sysDmg.engine > 0.05 ? -0.055 : 0;
        for (let eIdx = 0; eIdx < 2; eIdx++) {
          const ex = eIdx === 0 ? (tRailX - 0.055) : (tRailX + 0.005);
          const ez = thrZ + (eIdx === 1 ? lag : 0);
          seg(ex, tRailY, ez, ex + 0.015, tRailY + 0.11, ez + 0.02, thrCol, 0.78, 1.85);
          poly([[ex - 0.022, tRailY + 0.11, ez], [ex + 0.032, tRailY + 0.11, ez], [ex + 0.032, tRailY + 0.125, ez + 0.042], [ex - 0.022, tRailY + 0.125, ez + 0.042]], thrCol, 0.84, 1.75, true);
        }
      } else {
        seg(tRailX - 0.02, tRailY, thrZ, tRailX + 0.03, tRailY + 0.115, thrZ + 0.02, thrCol, 0.78, 2.0);
        poly([[tRailX - 0.068, tRailY + 0.112, thrZ - 0.008], [tRailX + 0.078, tRailY + 0.112, thrZ - 0.008], [tRailX + 0.072, tRailY + 0.130, thrZ + 0.044], [tRailX - 0.064, tRailY + 0.130, thrZ + 0.044]], thrCol, 0.86, 1.9, true);
      }
    }

    // Animated 3D Rudder Pedals + Ejection Pull Handle between pilot's knees
    const rudOff = clamp(this.rRate * 0.10, -0.08, 0.08);
    for (const s of [-1, 1]) {
      const px = s * 0.25, py = -0.96, pz = 1.24 + s * rudOff;
      box2d(px - 0.06, py - 0.07, px + 0.06, py + 0.045, pz, cFrame, 0.44, 1.25);
      seg(px - 0.05, py + 0.015, pz, px + 0.05, py + 0.015, pz, cTrim, 0.48, 1.15);
      seg(px, py + 0.045, pz, px, py + 0.12, 1.42, cFrame, 0.36, 1.05);
    }
    const ejZ = 0.56, ejY = -0.94;
    poly([[-0.045, ejY, ejZ + 0.05], [0.045, ejY, ejZ + 0.05], [0.035, ejY + 0.065, ejZ - 0.01], [-0.035, ejY + 0.065, ejZ - 0.01]], cAmber, 0.74, 1.75, true);
    seg(-0.02, ejY + 0.065, ejZ - 0.01, 0.02, ejY + 0.065, ejZ - 0.01, cWarn, 0.86, 2.0);

    // Side Consoles (Left Console on S.wL, Right Console on S.wR) + Switches + Gear Lever + Master Arm + O2
    for (const side of [-1, 1]) {
      const xW = side < 0 ? S.wL : S.wR;
      const inX = side < 0 ? 1 : -1;
      poly([[xW + inX * 0.14, -0.72, 1.24], [xW + inX * 0.05, -0.66, 0.38], [xW + inX * 0.08, -0.58, -0.78]], cFrame, 0.44, 1.25, false);
      poly([[xW + inX * 0.06, -0.54, 1.18], [xW - inX * 0.01, -0.49, 0.38], [xW + inX * 0.03, -0.43, -0.76]], cFrame, 0.32, 0.95, false);
      for (const rz of [0.96, 0.50, 0.04, -0.44]) {
        const fz = rz > 0.38 ? (rz - 0.38) / 0.90 : (rz + 0.92) / 1.30;
        const rxS = rz > 0.38 ? lerp(xW - inX * 0.08, xW, fz) : lerp(xW, xW - inX * 0.08, fz);
        const ryS = rz > 0.38 ? lerp(yS + 0.05, yS, fz) : lerp(yS + 0.12, yS + 0.05, fz);
        seg(rxS, ryS, rz, xW + inX * 0.06, -0.66, rz, cFrame, 0.36, 1.05);
        box2d(rxS + inX * 0.02 - 0.012, ryS - 0.024, rxS + inX * 0.02 + 0.012, ryS + 0.004, rz, cTrim, 0.48, 1.1);
      }
      if (side < 0) {
        seg(xW + 0.10, -0.64, 1.16, xW + 0.14, -0.54, 1.16, cTrim, 0.56, 1.4);
        ringXY(xW + 0.14, -0.525, 1.16, 0.018, 6, cHud, 0.64, 1.2);
        box2d(xW + 0.03, -0.59, xW + 0.08, -0.55, 1.14, this.airbrake ? cAmber : cFrame, this.airbrake ? 0.92 : 0.36, 1.3);
        for (let k = 0; k < 5; k++) seg(xW + 0.02, -0.62, 0.28 - k * 0.15, xW + 0.11, -0.62, 0.28 - k * 0.15, k === 1 ? cAmber : cHud, 0.50, 1.25);
        poly([[xW + 0.02, -0.48, 1.08], [xW + 0.08, -0.48, 1.08], [xW + 0.08, -0.55, 1.02], [xW + 0.02, -0.55, 1.02]], cAmber, 0.64, 1.45, true);
      } else {
        const armCol = this.locked ? cWarn : cHud;
        box2d(xW - 0.14, -0.61, xW - 0.08, -0.55, 1.14, armCol, 0.72, 1.35);
        seg(xW - 0.11, -0.58, 1.14, xW - 0.11, -0.53, 1.11, cWarn, 0.76, 1.45);
        const ecmHot = p.flareT > 0 || this.threatCount > 0;
        for (let k = 0; k < 6; k++) {
          const sz = 1.00 - k * 0.16;
          const ledCol = (k === 0 && anyAlert) ? cWarn : (k === 1 && ecmHot) ? cAmber : (k === 2 && isAB) ? cAmber : cHud;
          seg(xW - 0.12, -0.63, sz, xW - 0.03, -0.63, sz, ledCol, 0.52, 1.4);
        }
        ringXZ(xW - 0.06, -0.61, -0.22, 0.042, 0.042, 8, cHud, 0.54, 1.2);
      }
      // Hydraulic canopy strut anchored flush to sill & rear hoop!
      if (!isB2) seg(xW + inX * 0.04, yS + 0.09, -0.78, xW + inX * 0.11, 0.34, -0.95, cTrim, 0.46, 1.4);
    }

    /* =========================================================================
       5. 12 UNIQUE FLUSH-WELDED CANOPY DOMES, WINDSCREENS, MIRRORS & AFT FAIRING
       ========================================================================= */
    const crY = S.crownY;
    const hw = (S.wR - S.wL) * 0.5;
    // Exact 7-point Rear Canopy Hoop welded strictly to SL_AFT and SR_AFT!
    const rearArch = [
      SL_AFT,
      [cxHull - hw * 0.90, 0.36, -0.95],
      [cxHull - hw * 0.47, crY - 0.11, -0.99],
      [cxHull,             crY - 0.04, -1.01],
      [cxHull + hw * 0.47, crY - 0.11, -0.99],
      [cxHull + hw * 0.90, 0.36, -0.95],
      SR_AFT
    ];

    let frontArch;
    let isFramelessBubble = false;
    let isSolidTop = false;
    const bRoll = clamp(this.pRate * 0.04, -0.08, 0.08);

    if (id === 'f16' || id === 'f22') {
      // 1 & 5) F-16C VIPER & F-22A RAPTOR: TRUE FRAMELESS 360° BUBBLE CANOPY!
      // No heavy forward bow obstructing your sky — only sleek curved glass contours welded directly into SL_BOW/SR_BOW, SL_CHK/SR_CHK & S_NOSE!
      isFramelessBubble = true;
      frontArch = [
        SL_BOW,
        [cxHull - hw * 0.90, 0.36, 1.06],
        [cxHull - hw * 0.48, crY - 0.10, 0.84],
        [cxHull,             crY,        0.74],
        [cxHull + hw * 0.48, crY - 0.10, 0.84],
        [cxHull + hw * 0.90, 0.36, 1.06],
        SR_BOW
      ];
      // Ultra-subtle optical bubble glazing reflection lines (no chunky bar!)
      poly(frontArch, cGlass, id === 'f22' ? 0.24 : 0.20, 1.05, false);
      for (const side of [-1, 1]) {
        const sCh = side < 0 ? SL_CHK : SR_CHK;
        const idx1 = side < 0 ? 1 : 5, idx2 = side < 0 ? 2 : 4;
        const mS = [lerp(frontArch[idx1][0], sCh[0], 0.5), 0.04, 1.46];
        segP(frontArch[idx1], mS, cGlass, 0.26, 1.05);
        segP(mS, sCh, cGlass, 0.30, 1.15);
        const mT = [side * 0.30 + bRoll, 0.35, 1.42];
        segP(frontArch[idx2], mT, cGlass, 0.14, 0.9);
        segP(mT, sCh, cGlass, 0.14, 0.9);
      }
      const bAp = [0, 0.38, 1.46];
      segP(frontArch[3], bAp, cGlass, 0.16, 0.9);
      segP(bAp, S_NOSE, cGlass, 0.20, 0.95);
      // F-22 signature stealth sawtooth edge along sill base
      if (id === 'f22') {
        for (const s of [-1, 1]) {
          poly([[s * 0.98, yS, 1.24], [s * 1.02, yS + 0.02, 0.96], [s * 1.06, yS + 0.03, 0.72], [s * 1.08, yS + 0.05, 0.42]], cGlass, 0.38, 1.1, false);
        }
      }
    } else if (id === 'f35') {
      // 9) F-35A LIGHTNING II: Clear open forward bubble + SINGLE THICK STRUCTURAL HOOP directly overhead (z ≈ 0.45)!
      isFramelessBubble = true;
      frontArch = [
        SL_BOW,
        [cxHull - hw * 0.92, 0.36, 0.96],
        [cxHull - hw * 0.50, crY - 0.10, 0.66],
        [cxHull,             crY,        0.52],
        [cxHull + hw * 0.50, crY - 0.10, 0.66],
        [cxHull + hw * 0.92, 0.36, 0.96],
        SR_BOW
      ];
      drawFlushArch(frontArch, 0.048, 0.040, -0.068, cTrim, 0.66, 0.44, 2.0, 1.35);
      for (const side of [-1, 1]) {
        const sCh = side < 0 ? SL_CHK : SR_CHK;
        const mS = [lerp(frontArch[side < 0 ? 1 : 5][0], sCh[0], 0.5), 0.02, 1.44];
        segP(frontArch[side < 0 ? 1 : 5], mS, cGlass, 0.28, 1.1);
        segP(mS, sCh, cGlass, 0.32, 1.15);
      }
      segP(frontArch[3], [0, 0.38, 1.42], cGlass, 0.18, 0.95);
      segP([0, 0.38, 1.42], S_NOSE, cGlass, 0.22, 1.0);
    } else if (id === 'mig31') {
      // 4) MIG-31B FOXHOUND: HEAVY ARMORED SPLIT WINDSCREEN WITH THICK CENTRAL VERTICAL MULLION BAR!
      isSolidTop = true;
      frontArch = [
        SL_BOW, [-0.88, 0.42, 1.24], [-0.46, 0.72, 1.14],
        [ 0.00, crY,  1.08],
        [ 0.46, 0.72, 1.14], [ 0.88, 0.42, 1.24], SR_BOW
      ];
      drawFlushArch(frontArch, 0.055, 0.046, -0.078, cTrim, 0.78, 0.54, 2.45, 1.55);
      // Iconic thick central vertical steel divider strut welded from crown -> S_NOSE!
      segP(frontArch[3], S_NOSE, cTrim, 0.82, 2.45);
      seg(0.022, crY - 0.02, 1.08, 0.022, S_NOSE[1] + 0.02, S_NOSE[2] - 0.02, cFrame, 0.52, 1.3);
      seg(-0.022, crY - 0.02, 1.08, -0.022, S_NOSE[1] + 0.02, S_NOSE[2] - 0.02, cFrame, 0.52, 1.3);
      for (const s of [-1, 1]) {
        const sCh = s < 0 ? SL_CHK : SR_CHK;
        segP(frontArch[s < 0 ? 1 : 5], sCh, cTrim, 0.68, 1.85);
        segP(frontArch[s < 0 ? 2 : 4], sCh, cTrim, 0.68, 1.9);
      }
      // Heavy overhead longitudinal spine + periscope hood above crown!
      box2d(-0.10, crY - 0.07, 0.10, crY - 0.01, 1.02, cTrim, 0.62, 1.45);
    } else if (id === 'a10') {
      // 10) A-10C THUNDERBOLT II: TITANIUM BATHTUB HEAVY FLAT 3-PANE ARMORED WINDSCREEN!
      isSolidTop = true;
      frontArch = [
        SL_BOW, [-0.88, 0.44, 1.26], [-0.46, 0.69, 1.21],
        [ 0.00, crY,  1.20],
        [ 0.46, 0.69, 1.21], [ 0.88, 0.44, 1.26], SR_BOW
      ];
      drawFlushArch(frontArch, 0.052, 0.044, -0.074, cTrim, 0.78, 0.54, 2.5, 1.55);
      for (const s of [-1, 1]) {
        const sCh = s < 0 ? SL_CHK : SR_CHK;
        segP(frontArch[s < 0 ? 1 : 5], sCh, cTrim, 0.68, 1.9);
        segP(frontArch[s < 0 ? 2 : 4], [s * 0.46, yS + 0.06, 1.72], cTrim, 0.76, 2.25);
        // Titanium corner gussets & tubular grab handles
        seg(s * 0.46, 0.55, 1.28, s * 0.34, 0.69, 1.21, cTrim, 0.56, 1.4);
        poly([[s * 0.60, 0.58, 1.22], [s * 0.73, 0.47, 1.24], [s * 0.70, 0.43, 1.19], [s * 0.57, 0.54, 1.17]], cTrim, 0.58, 1.4, true);
      }
    } else if (id === 'f117') {
      // 11) F-117A NIGHTHAWK: 5-PANE FLAT-FACETED STEALTH "HOPELESS DIAMOND" WINDSCREEN + RAM SAWTOOTH EDGES!
      isSolidTop = true;
      frontArch = [
        SL_BOW, [-0.78, 0.30, 1.28], [-0.34, 0.69, 1.14],
        [ 0.00, crY,  1.06],
        [ 0.34, 0.69, 1.14], [ 0.78, 0.30, 1.28], SR_BOW
      ];
      drawFlushArch(frontArch, 0.046, 0.036, -0.062, cTrim, 0.76, 0.50, 2.3, 1.5);
      // 5 stark geometric faceted panes converging onto S_NOSE & SL_CHK/SR_CHK
      segP(frontArch[3], S_NOSE, cTrim, 0.72, 2.1);
      for (const s of [-1, 1]) {
        const sCh = s < 0 ? SL_CHK : SR_CHK;
        segP(frontArch[s < 0 ? 1 : 5], sCh, cTrim, 0.68, 1.85);
        segP(frontArch[s < 0 ? 2 : 4], sCh, cTrim, 0.72, 2.0);
        segP(frontArch[s < 0 ? 2 : 4], S_NOSE, cTrim, 0.72, 2.05);
        // Signature F-117 RAM serrated sawtooth edge around glass boundary!
        poly([
          [s * 0.34, 0.69, 1.14], [s * 0.44, 0.64, 1.08], [s * 0.52, 0.56, 1.20],
          [s * 0.64, 0.46, 1.14], [s * 0.72, 0.36, 1.25], [s * 0.78, 0.30, 1.28]
        ], cGlass, 0.46, 1.25, false);
      }
    } else if (id === 'b2') {
      // 12) B-2A SPIRIT: WIDE 4-PANE CURVED-BROW TWO-SEAT STRATEGIC BOMBER FLIGHT DECK + OVERHEAD ROOF PANEL!
      isSolidTop = true;
      frontArch = [
        SL_BOW,
        [S.wL + 0.16, 0.34, 1.30],
        [cxHull - 0.72, crY - 0.05, 1.18],
        [cxHull,        crY,        1.14],
        [cxHull + 0.72, crY - 0.05, 1.18],
        [S.wR - 0.16, 0.34, 1.30],
        SR_BOW
      ];
      drawFlushArch(frontArch, 0.040, 0.036, -0.064, cTrim, 0.76, 0.50, 2.35, 1.5);
      // 4-pane wide bomber windscreen mullions (center mullion between pilot & co-pilot + left/right side mullions!)
      segP(frontArch[3], S_NOSE, cTrim, 0.76, 2.2);
      segP(frontArch[2], SL_CHK, cTrim, 0.68, 1.9);
      segP(frontArch[4], SR_CHK, cTrim, 0.68, 1.9);
      segP(frontArch[1], SL_CHK, cTrim, 0.58, 1.6);
      segP(frontArch[5], SR_CHK, cTrim, 0.58, 1.6);
      // Overhead Bomber Switch & Circuit Breaker Ceiling Console above pilot & co-pilot!
      const ovL = cxHull - 0.52, ovR = cxHull + 0.52, ovY = crY - 0.04;
      poly([[ovL, ovY, 1.06], [ovR, ovY, 1.06], [ovR, ovY - 0.02, 0.05], [ovL, ovY - 0.02, 0.05]], cFrame, 0.54, 1.45, true);
      for (let k = 0; k < 4; k++) {
        const ozL = lerp(0.92, 0.22, k / 3);
        seg(ovL + 0.08, ovY - 0.01, ozL, ovR - 0.08, ovY - 0.01, ozL, k === 0 && anyAlert ? cWarn : cHud, 0.44, 1.15);
      }
      // Co-pilot ACES-II ejection seat right beside the pilot at x = +1.42!
      const cpx = 1.42;
      box2d(cpx - 0.26, -0.38, cpx + 0.26, 0.34, -0.82, cFrame, 0.44, 1.35);
      box2d(cpx - 0.18, 0.34, cpx + 0.18, 0.48, -0.84, cAmber, 0.48, 1.25);
      seg(cpx - 0.14, 0.26, -0.81, cpx - 0.06, -0.20, -0.78, cTrim, 0.40, 1.15);
      seg(cpx + 0.14, 0.26, -0.81, cpx + 0.06, -0.20, -0.78, cTrim, 0.40, 1.15);
    } else if (id === 'mirage' || id === 'gripen') {
      // 2 & 3) MIRAGE 2000-5 & JAS 39 GRIPEN: CLASSIC EUROPEAN 3-PANE FRAMED DELTA WINDSCREEN!
      isSolidTop = true;
      frontArch = [
        SL_BOW,
        [S.wL + 0.14, 0.36, 1.25],
        [-0.42, crY - 0.08, 1.12],
        [ 0.00, crY,        1.04],
        [ 0.42, crY - 0.08, 1.12],
        [S.wR - 0.14, 0.36, 1.25],
        SR_BOW
      ];
      drawFlushArch(frontArch, 0.044, 0.036, -0.062, cTrim, 0.72, 0.44, 2.1, 1.35);
      for (const s of [-1, 1]) {
        const sCh = s < 0 ? SL_CHK : SR_CHK;
        segP(frontArch[s < 0 ? 1 : 5], sCh, cTrim, 0.54, 1.5);
        segP(frontArch[s < 0 ? 2 : 4], [s * 0.42, yS + 0.06, 1.72], cTrim, 0.66, 1.85);
        if (id === 'mirage') {
          // Mirage oval bow grab loops
          ringXY(s * 0.56, 0.56, 1.18, 0.032, 6, cTrim, 0.48, 1.2);
        }
      }
      segP(frontArch[3], [0, 0.34, 1.56], cGlass, 0.24, 1.0);
      segP([0, 0.34, 1.56], S_NOSE, cGlass, 0.24, 1.0);
    } else if (id === 'sr72') {
      // 5) SR-72 DARKSTAR: LOW-SLUNG HYPERSONIC RECESSED STEALTH VISOR CANOPY + ARMORED THERMAL ROOF SPINE!
      isSolidTop = true;
      frontArch = [
        SL_BOW,
        [-0.82, 0.25, 1.28],
        [-0.44, 0.60, 1.18],
        [ 0.00, crY,  1.12],
        [ 0.44, 0.60, 1.18],
        [ 0.82, 0.25, 1.28],
        SR_BOW
      ];
      drawFlushArch(frontArch, 0.048, 0.036, -0.065, cTrim, 0.80, 0.52, 2.35, 1.5);
      // Wide central hypersonic quartz-glass visor framed by twin sleek canted thermal-shield mullions (no center bar blocking aim!)
      for (const s of [-1, 1]) {
        const sCh = s < 0 ? SL_CHK : SR_CHK;
        const cheekBase = [s * 0.44, yS + 0.06, 1.74];
        segP(frontArch[s < 0 ? 1 : 5], sCh, cTrim, 0.72, 1.9);
        segP(frontArch[s < 0 ? 2 : 4], cheekBase, cTrim, 0.78, 2.15);
        // Inner chamfered thermal-tile visor bezel framing the narrow slit glass
        seg(s * 0.42, 0.56, 1.17, s * 0.76, 0.24, 1.26, cGlass, 0.42, 1.2);
        // Subtle glowing stealth seam along upper visor edge
        seg(s * 0.82, 0.25, 1.28, s * 0.84, 0.36, -0.95, cFrame, 0.44, 1.2);
      }
      // Subtle angled thermal quartz glazing sheen across the central forward visor pane
      segP(frontArch[3], [0, 0.26, 1.56], cGlass, 0.20, 0.95);
      segP([0, 0.26, 1.56], S_NOSE, cGlass, 0.22, 1.0);
      // Overhead darkstar hypersonic Mach / thermal-shield ceiling strip (glows cyan/amber past Mach 1!)
      const ovY = crY - 0.025;
      poly([[-0.22, ovY, 1.06], [0.22, ovY, 1.06], [0.18, ovY + 0.02, 0.14], [-0.18, ovY + 0.02, 0.14]], cFrame, 0.56, 1.4, true);
      const ovCol = this.mach >= 1.8 ? (fastBlink ? PAL.white : cAmber) : this.mach >= 1.0 ? cAmber : cHud;
      for (let k = 0; k < 3; k++) {
        const ozS = lerp(0.92, 0.34, k / 2);
        seg(-0.14, ovY + 0.005, ozS, 0.14, ovY + 0.005, ozS, k === 0 && anyAlert ? cWarn : ovCol, 0.54, 1.2);
      }
    } else if (id === 'shinden') {
      // 9) SU-47 BERKUT: EXPERIMENTAL HEX-FACETED PANORAMIC PROTOTYPE CANOPY!
      frontArch = [
        SL_BOW, [-0.88, 0.34, 1.16], [-0.46, 0.74, 0.96],
        [ 0.00, crY,  0.86],
        [ 0.46, 0.74, 0.96], [ 0.88, 0.34, 1.16], SR_BOW
      ];
      drawFlushArch(frontArch, 0.044, 0.034, -0.056, cHud, 0.62, 0.38, 1.8, 1.15);
      for (const s of [-1, 1]) {
        const sCh = s < 0 ? SL_CHK : SR_CHK;
        segP(frontArch[s < 0 ? 1 : 5], sCh, cGlass, 0.44, 1.35);
        segP(frontArch[s < 0 ? 2 : 4], sCh, cHud, 0.34, 1.15);
        // Glowing futuristic cockpit canopy rim line
        seg(s * 0.88, 0.34, 1.16, s * 0.86, 0.36, -0.95, cHud, 0.30, 1.05);
      }
      segP(frontArch[3], S_NOSE, cGlass, 0.24, 1.0);
    } else {
      // 6 & 7) SU-35S FLANKER & SU-57 FELON: HIGH RUSSIAN PANORAMIC BUBBLE CANOPY + SIGNATURE CURVED FRONT BOW!
      frontArch = [
        SL_BOW,
        [S.wL + 0.12, 0.38, 1.14],
        [-0.50, crY - 0.10, 0.92],
        [ 0.00, crY,        0.82],
        [ 0.50, crY - 0.10, 0.92],
        [S.wR - 0.12, 0.38, 1.14],
        SR_BOW
      ];
      drawFlushArch(frontArch, 0.044, 0.036, -0.058, cTrim, id === 'su57' ? 0.62 : 0.58, 0.38, 1.85, 1.2);
      for (const s of [-1, 1]) {
        const sCh = s < 0 ? SL_CHK : SR_CHK;
        const mS = [s * 0.82, 0.05, 1.48];
        segP(frontArch[s < 0 ? 1 : 5], mS, cGlass, 0.34, 1.2);
        segP(mS, sCh, cGlass, 0.38, 1.25);
        poly([[s * 0.58, 0.67, 0.96], [s * 0.72, 0.54, 1.02], [s * 0.70, 0.50, 0.97], [s * 0.56, 0.63, 0.91]], cFrame, 0.46, 1.2, false);
      }
      segP(frontArch[3], [0, 0.38, 1.50], cGlass, 0.22, 1.0);
      segP([0, 0.38, 1.50], S_NOSE, cGlass, 0.26, 1.05);
    }

    // Weld EVERY longitudinal canopy dome rib directly from frontArch[k] -> curved mid-dome -> rearArch[k]!
    for (let k = 1; k <= 5; k++) {
      const fP = frontArch[k], rP = rearArch[k];
      const isCrown = (k === 3), isUpper = (k === 2 || k === 4);
      if (isFramelessBubble && !isCrown) continue;
      if (!isSolidTop && !isCrown && !isUpper) continue;
      const bulgeY = isCrown ? 0.065 : isUpper ? 0.048 : 0.028;
      const bulgeX = Math.sign(fP[0] - cxHull) * (isUpper ? 0.035 : 0.052);
      const midPt = [(fP[0] + rP[0]) * 0.5 + bulgeX, (fP[1] + rP[1]) * 0.5 + bulgeY, (fP[2] + rP[2]) * 0.5];
      const ribCol = isSolidTop ? cFrame : cGlass;
      const ribA   = isSolidTop ? (isCrown ? 0.44 : isUpper ? 0.46 : 0.38) : (isCrown ? 0.26 : 0.16);
      const ribW   = isSolidTop ? (isUpper ? 1.45 : 1.25) : 1.0;
      segP(fP, midPt, ribCol, ribA, ribW);
      segP(midPt, rP, ribCol, ribA, ribW);
    }

    // Flush-seated Rear Canopy Hoop welded strictly to SL_AFT / SR_AFT!
    drawFlushArch(rearArch, 0.044, 0.034, -0.062, cFrame, 0.58, 0.36, 1.85, 1.15);

    // Aft Canopy Fairing / Turtledeck smoothly blending rearArch down into fuselage dorsal spine!
    const spineMid = [cxHull, 0.52, -1.58];
    const spineEnd = [cxHull, 0.16, -2.35];
    segP(rearArch[3], spineMid, cTrim, 0.50, 1.5);
    segP(spineMid, spineEnd, cTrim, 0.46, 1.45);
    segP(spineEnd, S_SPINE, cFrame, 0.40, 1.2);
    for (const s of [-1, 1]) {
      const sDk = s < 0 ? SL_DECK : SR_DECK;
      const shMid = [cxHull + s * hw * 0.56, 0.34, -1.58];
      segP(rearArch[s < 0 ? 2 : 4], shMid, cFrame, 0.42, 1.3);
      segP(shMid, spineEnd, cFrame, 0.38, 1.2);
      segP(rearArch[s < 0 ? 1 : 5], sDk, cFrame, 0.42, 1.25);
      segP(spineMid, shMid, cFrame, 0.36, 1.1);
      segP(shMid, sDk, cFrame, 0.36, 1.1);
    }

    // Live Deployable 3D Dorsal Speedbrake Door behind canopy (opens when holding Ctrl/Z!)
    if (this.airbrake && !isB2) {
      poly([[-0.22, 0.48, -1.52], [0.22, 0.48, -1.52], [0.18, 0.86, -2.06], [-0.18, 0.86, -2.06]], cAmber, 0.80, 1.75, true);
      seg(0, 0.48, -1.52, 0, 0.86, -2.06, cAmber, 0.60, 1.2);
      seg(0, 0.30, -1.86, 0, 0.72, -1.88, cTrim, 0.65, 1.35);
    }

    // Rear-View Mirrors + Live 3D Standby Magnetic Whiskey Compass (omitted on stealth B-2/F-117 roof)
    const mirZ = isFramelessBubble ? 0.86 : id === 'a10' ? 1.18 : 1.04;
    const mirY = crY - (isFramelessBubble ? 0.10 : 0.08);
    const mirCol = (this.tailThreat > 0 && blink) ? cWarn : cTrim;
    if (id !== 'f117' && id !== 'b2' && id !== 'sr72') {
      poly([[-0.11, mirY, mirZ], [0.11, mirY, mirZ], [0.09, mirY - 0.056, mirZ - 0.01], [-0.09, mirY - 0.056, mirZ - 0.01]], mirCol, this.tailThreat > 0 ? 0.90 : 0.48, 1.4, true);
      seg(0, mirY, mirZ, 0, mirY + 0.055, mirZ - 0.02, cFrame, 0.42, 1.1);
      // Side bow mirrors on framed / Flanker / Warthog canopies
      if (!isFramelessBubble) {
        for (const s of [-1, 1]) {
          const smx = s * 0.42, smy = mirY - 0.055, smz = mirZ + 0.08;
          poly([[smx - 0.072, smy, smz], [smx + 0.072, smy, smz], [smx + 0.060, smy - 0.044, smz - 0.01], [smx - 0.060, smy - 0.044, smz - 0.01]], mirCol, this.tailThreat > 0 ? 0.82 : 0.38, 1.2, true);
        }
      }
    }
    // Live Standby Whiskey Compass cylinder (rotates with heading!)
    const cmpY = (id === 'b2' || id === 'f117' || id === 'sr72') ? crY - 0.10 : mirY - 0.092;
    const cmpZ = (id === 'b2' || id === 'f117' || id === 'sr72') ? 1.12 : mirZ + 0.02;
    ringXZ(0, cmpY, cmpZ, 0.036, 0.026, 8, cFrame, 0.48, 1.15);
    const hdgRad = Math.atan2(p.dir.x, p.dir.z);
    const nOff = Math.sin(hdgRad) * 0.028;
    seg(0, cmpY - 0.014, cmpZ - 0.026, 0, cmpY + 0.014, cmpZ - 0.026, cAmber, 0.75, 1.25);
    seg(nOff, cmpY - 0.010, cmpZ - 0.024, nOff, cmpY + 0.010, cmpZ - 0.024, cHud, 0.85, 1.5);

    // Aircraft-Specific Ejection Seat behind Pilot (ACES-II / K-36D w/ side horns / Reclined F-16 ACES / Martin-Baker Mk.10)
    const seatZ = S.seat === 'aces30' ? -0.76 : -0.82;
    const seatTilt = S.seat === 'aces30' ? -0.14 : -0.04;
    poly([[-0.27, -0.38, seatZ], [0.27, -0.38, seatZ], [0.27, 0.34, seatZ + seatTilt], [-0.27, 0.34, seatZ + seatTilt]], cFrame, 0.48, 1.45, true);
    for (const s of [-1, 1]) {
      seg(s * 0.16, 0.28, seatZ + seatTilt + 0.01, s * 0.07, -0.22, seatZ + 0.04, cTrim, 0.46, 1.25);
    }
    for (let k = 0; k < 3; k++) {
      const f = (k + 1) / 4;
      seg(-0.23, lerp(-0.34, 0.30, f), lerp(seatZ, seatZ + seatTilt, f) + 0.005, 0.23, lerp(-0.34, 0.30, f), lerp(seatZ, seatZ + seatTilt, f) + 0.005, cFrame, 0.32, 0.95);
    }
    const hbZ = seatZ + seatTilt - 0.02;
    box2d(-0.19, 0.34, 0.19, 0.49, hbZ, cAmber, 0.54, 1.35);
    if (S.seat === 'k36') {
      // Russian K-36D signature twin telescoping stabilization horns!
      for (const s of [-1, 1]) seg(s * 0.20, 0.44, hbZ, s * 0.26, 0.56, hbZ - 0.05, cTrim, 0.62, 1.4);
    } else if (S.seat === 'mk10') {
      // European Martin-Baker Mk.10 overhead face-curtain pull loop!
      poly([[-0.08, 0.49, hbZ], [-0.05, 0.55, hbZ + 0.02], [0.05, 0.55, hbZ + 0.02], [0.08, 0.49, hbZ]], cAmber, 0.74, 1.5, false);
    } else {
      for (const s of [-1, 1]) ringXY(s * 0.13, 0.52, hbZ, 0.028, 6, cAmber, 0.72, 1.45);
    }

    /* =========================================================================
       6. SIGNATURE EXTERIOR DETAILS: IRST PODS, BOX INTAKES, WELDED NOSE, WINGS & TAILS
       ========================================================================= */
    // Su-35S spherical OLS-35 IRST ball & Su-57 faceted 101KS-V IRST sensor mounted on right nose cheek!
    if (S.irst === 'ball') {
      ringXY(0.32, yS + 0.12, 1.88, 0.068, 10, cTrim, 0.66, 1.35);
      ringXZ(0.32, yS + 0.12, 1.88, 0.068, 0.068, 10, cGlass, 0.56, 1.15);
      seg(0.25, yS + 0.06, 1.88, 0.39, yS + 0.06, 1.88, cFrame, 0.54, 1.3);
    } else if (S.irst === 'faceted') {
      poly([[0.24, yS + 0.07, 1.84], [0.38, yS + 0.07, 1.84], [0.34, yS + 0.17, 1.90], [0.28, yS + 0.17, 1.90]], cTrim, 0.68, 1.4, true);
      seg(0.31, yS + 0.17, 1.90, 0.31, yS + 0.07, 2.02, cGlass, 0.62, 1.2);
    }
    // MiG-31B massive slab-sided supersonic box air intakes flanking the cockpit!
    if (S.boxIntakes) {
      for (const s of [-1, 1]) {
        poly([[s * 1.18, -0.46, 1.18], [s * 1.72, -0.48, 1.05], [s * 1.72, -0.98, 1.05], [s * 1.18, -0.96, 1.18]], cTrim, 0.56, 1.55, true);
        seg(s * 1.72, -0.48, 1.05, s * 1.70, -0.52, -1.45, cFrame, 0.44, 1.35);
      }
    }
    // F-117A recessed grid-mesh stealth intake grilles on nose cheeks!
    if (S.grilles) {
      for (const s of [-1, 1]) {
        poly([[s * 0.84, -0.48, 1.48], [s * 1.32, -0.54, 1.16], [s * 1.24, -0.78, 1.14], [s * 0.80, -0.72, 1.44]], cTrim, 0.56, 1.4, true);
        for (let k = 1; k <= 3; k++) {
          const f = k / 4;
          seg(s * lerp(0.84, 1.32, f), lerp(-0.48, -0.54, f), lerp(1.48, 1.16, f), s * lerp(0.80, 1.24, f), lerp(-0.72, -0.78, f), lerp(1.44, 1.14, f), cFrame, 0.42, 1.0);
        }
      }
    }
    // SR-72 Darkstar twin parallel low-drag scramjet intake nacelles & compression louvers flanking the cockpit!
    if (S.scramIntakes) {
      for (const s of [-1, 1]) {
        poly([[s * 1.06, -0.44, 1.32], [s * 1.66, -0.52, 1.02], [s * 1.66, -0.82, 1.02], [s * 1.06, -0.74, 1.32]], cTrim, 0.60, 1.55, true);
        seg(s * 1.66, -0.52, 1.02, s * 1.68, -0.54, -2.35, cFrame, 0.48, 1.4);
        seg(s * 1.06, -0.44, 1.32, s * 1.14, -0.42, -2.35, cFrame, 0.42, 1.25);
        for (let k = 1; k <= 3; k++) {
          const lz = lerp(0.95, 0.25, k / 3);
          seg(s * 1.12, -0.44, lz, s * 1.62, -0.52, lz - 0.14, isAB ? cAmber : cHud, 0.44, 1.1);
        }
      }
    }

    // Welded Nose Radome (anchored strictly to CL_CHK, CR_CHK & C_NOSE!)
    const noseTip = [cxHull, -0.68, S.noseL];
    segP(CL_CHK, noseTip, cTrim, 0.52, 1.6);
    segP(CR_CHK, noseTip, cTrim, 0.52, 1.6);
    segP(C_NOSE, noseTip, cFrame, 0.36, 1.25);
    for (const frac of [0.38, 0.68]) {
      const nz = lerp(1.74, S.noseL, frac);
      const nxl = lerp(CL_CHK[0], cxHull, frac), nxr = lerp(CR_CHK[0], cxHull, frac);
      const nyS = lerp(CL_CHK[1], -0.68, frac),  nyT = lerp(C_NOSE[1], -0.68, frac);
      poly([[nxl, nyS, nz], [cxHull, nyT, nz], [nxr, nyS, nz]], cFrame, frac < 0.5 ? 0.36 : 0.28, 1.05, false);
    }
    if (!isB2) {
      seg(S.wL * 0.48, -0.50, 2.22, S.wL * 0.60, -0.52, 2.48, cTrim, 0.40, 1.05);
      seg(S.wR * 0.48, -0.50, 2.22, S.wR * 0.60, -0.52, 2.48, cTrim, 0.40, 1.05);
    }

    // Cannon Muzzle Flash
    if (gunHeld && !this.gunOverheated && this.gunCd > 0.01 && !this.wheelOpen && this.glocT <= 0) {
      const gx = id === 'a10' ? 0 : this.gunSide * 0.55;
      toWorld(gx, -0.48, 2.35, _gmP);
      GLOW.dot(_gmP, id === 'a10' ? 2.5 : 1.6, PAL.flare, 0.80);
      const fR = id === 'a10' ? 0.32 : 0.20;
      seg(gx - fR, -0.48, 2.45, gx + fR, -0.48, 2.45, PAL.white, 0.72, 1.5);
      seg(gx, -0.48 - fR * 0.7, 2.45, gx, -0.48 + fR * 0.7, 2.45, PAL.flare, 0.72, 1.5);
    }

    // Welded Aircraft-Specific Wings + Live Deflecting Ailerons/Canards + A-10 Twin Nacelles
    const dmgWingSide = this.sysDmg.wing > 0.05 ? this.sysDmg.wingSide : 0;
    const strobe = (Math.floor(T * 2.4) % 2) === 0;
    const loadArr = this.loadout;
    for (const s of [-1, 1]) {
      const wc = (dmgWingSide === s && blink) ? cWarn : cFrame;
      const cBw = s < 0 ? CL_BOW : CR_BOW;
      const cMd = s < 0 ? CL_MID : CR_MID;
      const cAf = s < 0 ? CL_AFT : CR_AFT;
      const tipX = cxHull + s * S.wSpan;
      const wRootF = [cMd[0], cMd[1], S.leadZ];
      const wRootA = [cAf[0], cAf[1] - 0.03, -2.55];
      segP(cBw, wRootF, wc, 0.46, 1.4);
      segP(cAf, wRootA, wc, 0.38, 1.25);

      seg(wRootF[0], wRootF[1], wRootF[2], tipX, -0.70, S.tipZ, wc, 0.54, 1.65);
      seg(tipX, -0.70, S.tipZ, tipX - s * 0.22, -0.72, S.tipZ - 1.05, wc, 0.50, 1.55);
      seg(tipX - s * 0.22, -0.72, S.tipZ - 1.05, wRootA[0], wRootA[1], wRootA[2], wc, 0.40, 1.3);
      for (const ribF of [0.38, 0.68]) {
        const rxA = lerp(wRootF[0], tipX, ribF), rxB = lerp(wRootA[0], tipX - s * 0.22, ribF);
        seg(rxA, lerp(wRootF[1], -0.70, ribF), lerp(S.leadZ, S.tipZ, ribF), rxB, lerp(wRootA[1], -0.72, ribF), lerp(wRootA[2], S.tipZ - 1.05, ribF), wc, 0.26, 1.0);
      }

      // Live Animated Aileron / Flaperon Control Surface
      const defl = clamp(s * this.pRate * 0.14 - this.qRate * 0.08, -0.26, 0.26);
      const ax0 = lerp(wRootA[0], tipX - s * 0.22, 0.52), ax1 = lerp(wRootA[0], tipX - s * 0.22, 0.88);
      const az0 = lerp(wRootA[2], S.tipZ - 1.05, 0.52),   az1 = lerp(wRootA[2], S.tipZ - 1.05, 0.88);
      const ay0 = lerp(wRootA[1], -0.72, 0.52),           ay1 = lerp(wRootA[1], -0.72, 0.88);
      poly([[ax0, ay0, az0 + 0.34], [ax1, ay1, az1 + 0.30], [ax1, ay1 + defl, az1 - 0.18], [ax0, ay0 + defl, az0 - 0.18]], cTrim, 0.54, 1.35, true);

      if (loadArr && loadArr.some(Boolean) && !isB2 && id !== 'f117' && id !== 'sr72') {
        const railX = tipX + s * 0.06;
        seg(railX, -0.70, S.tipZ + 0.55, railX, -0.71, S.tipZ - 1.35, cTrim, 0.46, 1.35);
      }
      // Visible live underwing stores on this wing when glancing left/right from 3D cockpit!
      if (loadArr && ac.hardpoints) {
        const wGeo = ac.wingGeo || WING_GEO.f16;
        const wSpanG = Math.max(0.2, wGeo.tX - wGeo.rX);
        const cdMulC = this.getTuningBonuses(ac).weapCdMul;
        for (let hi = 0; hi < ac.slots; hi++) {
          const hp = ac.hardpoints[hi], wid = loadArr[hi];
          if (!hp || !wid || (hp.name && hp.name.includes('ОТСЕК'))) continue;
          if (hp.m[0] * s <= 0.15) continue;
          const wObj = WEAPON_BY_ID[wid], gSt = STORE_GLYPHS[wid];
          if (!wObj || !gSt) continue;
          const spanF = clamp((Math.abs(hp.m[0]) - wGeo.rX) / wSpanG, 0.18, 0.90);
          const wx = lerp(wRootF[0], tipX, spanF);
          const wy = lerp(wRootF[1], -0.70, spanF);
          const wz = lerp(S.leadZ, S.tipZ, spanF) - 0.55;
          // Pylon blade hanging down from cockpit wing underside
          seg(wx, wy, wz + 0.35, wx, wy - 0.24, wz + 0.35, cFrame, 0.52, 1.2);
          seg(wx, wy, wz - 0.35, wx, wy - 0.24, wz - 0.35, cFrame, 0.52, 1.2);
          seg(wx, wy - 0.24, wz + 0.42, wx, wy - 0.24, wz - 0.42, cTrim, 0.56, 1.25);

          const isPermC = wid === 'tls';
          const fixedG = wid === 'rktl' ? STORE_GLYPHS.rktl_pod : wid === 'mk82' ? STORE_GLYPHS.mk82_rack : wid === 'aam4' ? STORE_GLYPHS.aam4_rack : null;
          toWorld(wx, wy - 0.36, wz, _gmP);
          if (fixedG) {
            drawGlyphProgress(fixedG, _gmP, _gmR, _gmUp, p.dir, 1.55, wid === 'rktl' ? cAmber : cTrim, 0.76, 1.2, 1);
          }
          const cdVal = isPermC ? 0 : Math.max(this.slotCd[hi] || 0, this.slotVisCd[hi] || 0);
          const maxCd = this.slotCd[hi] > 0 ? Math.max(0.1, wObj.cd * cdMulC) : 0.65;
          let frac = 1.0;
          if (cdVal > 0) {
            const raw = clamp(1 - cdVal / maxCd, 0, 1);
            frac = raw < 0.14 ? 0 : (raw - 0.14) / 0.86;
          }
          if (frac > 0.001) {
            storeColor(wid, _stCol);
            if (isPermC && (this.slotCd[hi] || 0) > 0 && !(this.laserT > 0 && hi === this.tlsSlot)) _stCol.lerp(cFrame, 0.35);
            else if (frac < 0.999) _stCol.lerp(cHud, 0.55 * (1 - frac));
            const drewTip = drawGlyphProgress(gSt, _gmP, _gmR, _gmUp, p.dir, 1.55, _stCol, frac < 0.999 ? (0.38 + frac * 0.48) : 0.84, 1.25, frac, _gmT);
            if (drewTip) GLOW.dot(_gmT, 0.75, PAL.white, 0.92);
          }
        }
      }
      if (S.canards) {
        const cDefl = clamp(this.qRate * 0.11, -0.20, 0.20);
        seg(cBw[0], cBw[1], 1.30, cxHull + s * 2.38, -0.54 + cDefl, 0.62, cFrame, 0.48, 1.4);
        seg(cxHull + s * 2.38, -0.54 + cDefl, 0.62, cMd[0], cMd[1], 0.38, cFrame, 0.38, 1.2);
      }
      if (S.nacelles) {
        // A-10C signature twin high-mounted rear TF34 turbofan engine pods!
        ringXY(s * 1.15, 0.38, -2.05, 0.36, 10, cTrim, 0.52, 1.4);
        ringXY(s * 1.15, 0.38, -3.15, 0.32, 10, cFrame, 0.40, 1.15);
        seg(s * 1.15, 0.74, -2.05, s * 1.15, 0.70, -3.15, cFrame, 0.44, 1.2);
        seg(s * 0.79, 0.38, -2.05, s * 0.83, 0.38, -3.15, cFrame, 0.44, 1.2);
      }
      if (dmgWingSide === s) {
        const wd = this.sysDmg.wing;
        const surfPt = (fS, fC) => {
          const lx = lerp(wRootF[0], tipX, fS), tx = lerp(wRootA[0], tipX - s * 0.22, fS);
          const ly = lerp(wRootF[1], -0.70, fS), ty = lerp(wRootA[1], -0.72, fS);
          const lz = lerp(S.leadZ, S.tipZ, fS),  tz = lerp(wRootA[2], S.tipZ - 1.05, fS);
          return [lerp(lx, tx, fC), lerp(ly, ty, fC), lerp(lz, tz, fC)];
        };
        const [bx, by, bz] = surfPt(0.56, 0.48);
        const [ex0, ey0, ez0] = surfPt(0.54, 0.90);
        const [ex1, ey1, ez1] = surfPt(0.76, 0.90);
        const tailL = 2.2 + wd * 2.5;
        seg(ex0, ey0 + 0.03, ez0, ex0 + Math.sin(T * 32) * 0.16, ey0 + 0.10, ez0 - tailL, cAmber, 0.86, 1.65);
        seg(ex1, ey1 + 0.03, ez1, ex1 + Math.sin(T * 36 + 2.1) * 0.14, ey1 + 0.08, ez1 - tailL * 0.72, cWarn, 0.78, 1.45);
        // Breach spark seated strictly on the 3D wing surface
        seg(bx - 0.18, by + 0.04, bz - 0.14, bx + 0.18, by + 0.04, bz + 0.14, cWarn, 0.88, 1.5);
        seg(bx - 0.14, by + 0.04, bz + 0.18, bx + 0.14, by + 0.04, bz - 0.18, cAmber, 0.84, 1.4);
        toWorld(bx, by + 0.06, bz, _gmP);
        GLOW.dot(_gmP, (1.4 + wd * 1.3) / 9, blink ? cWarn : cAmber, 0.88);
      }
      if (strobe) {
        toWorld(tipX, -0.68, S.tipZ - 0.15, _gmP);
        GLOW.dot(_gmP, 1.15, s < 0 ? PAL.warn : PAL.hud, 0.76);
      }
    }

    // Aircraft-Specific Vertical Tail Fin(s) behind the cockpit (visible when checking 6 with Alt!)
    if (S.tails === 'single') {
      poly([[0, 0.10, -2.35], [0, 1.78, -3.55], [0, 1.78, -4.15], [0, -0.10, -3.85]], cFrame, 0.44, 1.4, true);
    } else if (S.tails !== 'none') {
      const baseX = S.tails === 'htail' ? 2.15 : S.tails === 'vtail' ? 0.52 : 0.88;
      const tipX  = S.tails === 'htail' ? 2.15 : S.tails === 'twin_v' ? 1.05 : 1.54;
      const tipY  = S.tails === 'htail' ? 1.25 : 1.56;
      for (const s of [-1, 1]) {
        poly([[s * baseX, -0.18, -2.35], [s * tipX, tipY, -3.45], [s * tipX, tipY, -4.05], [s * baseX, -0.22, -3.75]], cFrame, 0.42, 1.35, true);
      }
    }

    /* =========================================================================
       7. CANOPY WINDSCREEN RAIN STREAKS (in Rain / Storm below cloud deck)
       ========================================================================= */
    if (typeof ATMOS !== 'undefined' && ATMOS.wx > 0.60) {
      const rainAmt = clamp((ATMOS.wx - 0.60) / 0.28, 0, 1) * ATMOS.rainAltFactor(p.pos.y);
      if (rainAmt > 0.08) {
        const nDrops = Math.floor(8 + rainAmt * 10);
        const rPhase = this.rainPhase;
        for (let k = 0; k < nDrops; k++) {
          const side = (k % 2 === 0) ? -1 : 1;
          const phase = (rPhase * (1.2 + (k % 4) * 0.32) + k * 0.37) % 1;
          const rx = side * (0.42 + ((k * 0.19) % 0.48));
          const ry = lerp(-0.28, 0.60, phase);
          const rz = lerp(1.42, 0.96, phase);
          const dLen = 0.06 + rainAmt * 0.06;
          const da = Math.sin(phase * Math.PI) * rainAmt * 0.42;
          if (da > 0.03) seg(rx, ry, rz, rx + side * 0.018, ry + dLen, rz - dLen * 0.55, ATMOS.colRain, da, 1.05);
        }
      }
    }
  },

  /* ---- Shared 3D Wireframe Jet Engine Exhaust (4-rib flame cone + shock-diamond rings + damaged-engine coughing afterburner) ---- */
  drawJetExhaust(pos, dir, up, ac, thrVal, baseCol, phase, alphaMul, dmg) {
    const aMul = alphaMul == null ? 1 : alphaMul;
    if (aMul < 0.03) return;
    const thr = clamp(thrVal, 0.1, 1.35);
    const isAB = thr > 1.03;
    const baseFlick = 0.85 + Math.sin(T * 58 + (phase || 0)) * 0.15;
    const baseLen = (1.6 + thr * 2.8 + (isAB ? 2.5 : 0)) * baseFlick;
    const baseExCol = isAB ? PAL.flare : (baseCol || PAL.friend);
    _gmR.crossVectors(dir, up);
    if (_gmR.lengthSq() < 1e-4) _gmR.set(1, 0, 0); else _gmR.normalize();
    _gmUp.crossVectors(_gmR, dir).normalize();

    const single = !ac || ac.engines === 1;
    const sides = single ? [0] : [-1, 1];
    const nSep = (ac && ac.nozzleX) || 0.48;
    const nUp  = (ac && ac.nozzleY) || 0;
    const nBack = (ac && ac.nozzleZ) || 2.7;
    const r0Base = single ? (isAB ? 0.56 : 0.38) : (isAB ? 0.44 : 0.30);
    const baseRings = isAB ? 3 : 2;

    for (const side of sides) {
      const nx = pos.x - dir.x * nBack + _gmR.x * (nSep * side) + _gmUp.x * nUp;
      const ny = pos.y - dir.y * nBack + _gmR.y * (nSep * side) + _gmUp.y * nUp;
      const nz = pos.z - dir.z * nBack + _gmR.z * (nSep * side) + _gmUp.z * nUp;

      let exLen = baseLen, r0 = r0Base, rings = baseRings, nMul = aMul;
      let exCol = baseExCol, tipOffR = 0, tipOffU = 0;
      const isDmgNozzle = !!(dmg && dmg.sev > 0.05 && (single || side === dmg.side || dmg.sev > 0.72));

      if (isDmgNozzle) {
        const kNoz = (single || side === dmg.side) ? 1.0 : 0.38;
        const sev = dmg.sev * kNoz;
        const cough = (dmg.cough || 0) * kNoz;
        const backfire = (dmg.backfire || 0) * kNoz;

        // Ragged continuous combustion instability when damaged (strongest on afterburner!)
        const ragWave = Math.sin(T * 43 + side * 2.1) * Math.sin(T * 19.3 + 0.7);
        const microCut = (isAB && ragWave < -0.52) ? (1 - sev * 0.55) : 1.0;
        const jitter = 1 + ragWave * sev * (isAB ? 0.34 : 0.16);

        if (cough > 0.06) {
          // Choking cutout: flame collapses, dims & stutters erratically
          const stutter = (Math.floor(T * 42) % 3 === 0) ? 0.22 : 1.0;
          exLen *= clamp((1 - cough * 0.78) * stutter, 0.14, 1.0);
          r0 *= clamp(1 - cough * 0.35, 0.55, 1.0);
          nMul *= clamp((1 - cough * 0.68) * (0.45 + 0.55 * stutter), 0.10, 1.0);
          rings = cough > 0.45 ? 1 : Math.max(1, rings - 1);
          exCol = PAL.warn;
        } else if (backfire > 0.06) {
          // Violent backfire sneeze/pop: flame surges longer & flares orange-red!
          exLen *= (1.08 + backfire * (isAB ? 0.58 : 0.38));
          r0 *= (1.0 + backfire * 0.46);
          nMul = Math.min(1.0, nMul * (1.0 + backfire * 0.25));
          exCol = (Math.floor(T * 36) % 2 === 0) ? PAL.warn : PAL.flare;
          GLOW.dot(_gmP.set(nx, ny, nz), (1.4 + backfire * 1.6) * (isAB ? 1.15 : 0.8), PAL.warn, backfire * 0.92);
        } else {
          exLen *= clamp(jitter * microCut, 0.32, 1.28);
          nMul *= clamp(microCut * (1 - sev * 0.14), 0.22, 1.0);
          if (isAB && ragWave < -0.22) exCol = PAL.warn;
        }

        // Lateral flame whip / sputter sway on damaged engine
        const whip = (sev * (isAB ? 0.26 : 0.10) + cough * 0.24 + backfire * 0.36);
        tipOffR = Math.sin(T * 51 + side) * whip;
        tipOffU = Math.cos(T * 37 + side * 1.7) * whip;
      }

      if (nMul < 0.03) continue;
      const tipX = nx - dir.x * exLen + _gmR.x * tipOffR + _gmUp.x * tipOffU;
      const tipY = ny - dir.y * exLen + _gmR.y * tipOffR + _gmUp.y * tipOffU;
      const tipZ = nz - dir.z * exLen + _gmR.z * tipOffR + _gmUp.z * tipOffU;

      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI * 0.5 + 0.785;
        const ox = (_gmR.x * Math.cos(a) + _gmUp.x * Math.sin(a)) * r0;
        const oy = (_gmR.y * Math.cos(a) + _gmUp.y * Math.sin(a)) * r0;
        const oz = (_gmR.z * Math.cos(a) + _gmUp.z * Math.sin(a)) * r0;
        LINES.add(nx + ox, ny + oy, nz + oz, tipX, tipY, tipZ, exCol, (isAB ? 0.92 : 0.55) * nMul, 0.05 * nMul, isAB ? 1.45 : 1.05);
      }
      for (let m = 1; m <= rings; m++) {
        const f = m / (rings + 1);
        const rx = lerp(nx, tipX, f), ry = lerp(ny, tipY, f), rz = lerp(nz, tipZ, f);
        const rr = r0 * (1 - f * 0.76) * (m % 2 === 1 ? 1.12 : 0.78);
        const ra = (1 - f) * (isAB ? 0.85 : 0.45) * nMul;
        const ringCol = (isAB && m === 1 && (!isDmgNozzle || !(dmg.cough > 0.25))) ? PAL.white : exCol;
        for (let k = 0; k < 4; k++) {
          const a0 = k * Math.PI * 0.5, a1 = (k + 1) * Math.PI * 0.5;
          const x0 = rx + (_gmR.x * Math.cos(a0) + _gmUp.x * Math.sin(a0)) * rr;
          const y0 = ry + (_gmR.y * Math.cos(a0) + _gmUp.y * Math.sin(a0)) * rr;
          const z0 = rz + (_gmR.z * Math.cos(a0) + _gmUp.z * Math.sin(a0)) * rr;
          const x1 = rx + (_gmR.x * Math.cos(a1) + _gmUp.x * Math.sin(a1)) * rr;
          const y1 = ry + (_gmR.y * Math.cos(a1) + _gmUp.y * Math.sin(a1)) * rr;
          const z1 = rz + (_gmR.z * Math.cos(a1) + _gmUp.z * Math.sin(a1)) * rr;
          LINES.add(x0, y0, z0, x1, y1, z1, ringCol, ra, ra, 1.0);
        }
      }
    }
  },

  /* ---- 3D Hardpoint World Coordinates, Exact Store Scale & Live Underwing / Stealth-Bay Weapon Stores ---- */
  getHardpointScale(ac, slotIdx) {
    const a = ac || this.aircraft;
    const hps = a.hardpoints || [];
    const hp = hps[slotIdx] || hps[0] || { m: [0, -0.3], name: '' };
    const isBay = !!(hp.name && hp.name.includes('ОТСЕК'));
    return 2.2 * (isBay ? 0.76 : 0.96);
  },

  getHardpointWorldPos(p, ac, slotIdx, out, subOffX, subOffY) {
    const a = ac || this.aircraft;
    const hps = a.hardpoints || [];
    const hp = hps[slotIdx] || hps[0] || { m: [0, -0.3], name: '' };
    const sc = 2.2;
    const isBay = !!(hp.name && hp.name.includes('ОТСЕК'));
    const isCenter = !isBay && Math.abs(hp.m[0]) < 0.08;
    const yLocal = isBay ? -0.26 : isCenter ? -0.40 : -0.30;
    _gmR.crossVectors(p.dir, p.up);
    if (_gmR.lengthSq() < 1e-4) _gmR.set(1, 0, 0); else _gmR.normalize();
    _gmUp.crossVectors(_gmR, p.dir).normalize();
    const lx = hp.m[0] * sc + (subOffX || 0);
    const ly = yLocal * sc + (subOffY || 0);
    const lz = hp.m[1] * sc;
    return out.set(
      p.pos.x + _gmR.x * lx + _gmUp.x * ly + p.dir.x * lz,
      p.pos.y + _gmR.y * lx + _gmUp.y * ly + p.dir.y * lz,
      p.pos.z + _gmR.z * lx + _gmUp.z * ly + p.dir.z * lz
    );
  },

  drawHardpoints3D(p, ac, opts) {
    const a = ac || this.aircraft;
    if (!a || !a.hardpoints || !a.slots) return;
    const o = opts || {};
    const isPlayer = !!o.isPlayer;
    const loadout = this.getLoadoutFor(a);
    if (!loadout || !loadout.length) return;
    const sc = 2.2;

    _gmR.crossVectors(p.dir, p.up);
    if (_gmR.lengthSq() < 1e-4) _gmR.set(1, 0, 0); else _gmR.normalize();
    _gmUp.crossVectors(_gmR, p.dir).normalize();
    const R = _gmR, U = _gmUp, F = p.dir;

    const cdMul = isPlayer ? this.getTuningBonuses(a).weapCdMul : 1;
    const pt = (lx, ly, lz, out) => out.set(
      p.pos.x + R.x * lx + U.x * ly + F.x * lz,
      p.pos.y + R.y * lx + U.y * ly + F.y * lz,
      p.pos.z + R.z * lx + U.z * ly + F.z * lz
    );

    for (let i = 0; i < a.slots; i++) {
      const hp = a.hardpoints[i];
      const wid = loadout[i];
      if (!hp || !wid) continue;
      const w = WEAPON_BY_ID[wid];
      const g = STORE_GLYPHS[wid];
      if (!w || !g) continue;

      const isBay = !!(hp.name && hp.name.includes('ОТСЕК'));
      const isCenter = !isBay && Math.abs(hp.m[0]) < 0.08;
      const isAct = isPlayer && this.state === 'play' && i === this.activeSlot;
      const isPermanent = wid === 'tls'; // Laser pod is never expended and NEVER vanishes/redraws!
      const isLaserFiring = isPermanent && isPlayer && this.laserT > 0 && i === this.tlsSlot;

      // Determine vanish & progressive CAD redraw fraction ONLY for expendable ordnance (not TLS!)
      let frac = 1.0, reloading = false, flash = 0, cooling = false, coolFrac = 1;
      if (isPlayer && this.state === 'play') {
        const realCd = this.slotCd[i] || 0;
        const visCd  = this.slotVisCd[i] || 0;
        if (isPermanent) {
          if (realCd > 0) {
            cooling = true;
            coolFrac = clamp(1 - realCd / Math.max(0.1, w.cd * cdMul), 0, 1);
          }
          flash = this.slotFlash[i] || 0;
        } else {
          if (realCd > 0) {
            reloading = true;
            const maxCd = Math.max(0.1, w.cd * cdMul);
            const raw = clamp(1 - realCd / maxCd, 0, 1);
            frac = raw < 0.14 ? 0 : clamp((raw - 0.14) / 0.86, 0, 1);
          } else if (visCd > 0) {
            reloading = true;
            const raw = clamp(1 - visCd / 0.65, 0, 1);
            frac = raw < 0.16 ? 0 : clamp((raw - 0.16) / 0.84, 0, 1);
          }
          flash = this.slotFlash[i] || 0;
        }
      }

      const mx = hp.m[0] * sc;
      const mz = hp.m[1] * sc;
      const topY = (isBay ? -0.10 : isCenter ? -0.15 : -0.02) * sc;
      const railY = (isBay ? -0.20 : isCenter ? -0.32 : -0.22) * sc;
      const storeY = (isBay ? -0.26 : isCenter ? -0.40 : -0.30) * sc;
      const stScale = sc * (isBay ? 0.76 : 0.96);

      // 1. Pylon strut (external wing/center) OR recessed stealth weapon bay with hinged doors
      const rackCol = isAct ? PAL.hud : PAL.friend;
      const rackA = isAct ? 0.74 : 0.46;
      if (isBay) {
        const bw = 0.24 * sc, bl = 0.42 * sc;
        const doorOpen = (isAct || reloading || isLaserFiring || flash > 0) ? 1.0 : 0.48;
        const doorDrop = (0.06 + doorOpen * 0.16) * sc;
        const doorOut  = (0.04 + doorOpen * 0.08) * sc;
        pt(mx - bw, topY, mz + bl, _gmP); pt(mx + bw, topY, mz + bl, _gmT);
        LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, rackCol, rackA, rackA, 1.05);
        pt(mx - bw, topY, mz - bl, _gmP); pt(mx + bw, topY, mz - bl, _gmT);
        LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, rackCol, rackA, rackA, 1.05);
        for (const s of [-1, 1]) {
          const hx = mx + s * bw, ex = mx + s * (bw + doorOut), ey = topY - doorDrop;
          pt(hx, topY, mz + bl, _gmP); pt(hx, topY, mz - bl, _gmT);
          LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, rackCol, rackA, rackA, 1.1);
          pt(ex, ey, mz + bl, _gmP); pt(ex, ey, mz - bl, _gmT);
          LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, rackCol, rackA * 0.9, rackA * 0.9, 1.05);
          pt(hx, topY, mz + bl, _gmP); pt(ex, ey, mz + bl, _gmT);
          LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, rackCol, rackA * 0.8, rackA * 0.8, 1.0);
          pt(hx, topY, mz - bl, _gmP); pt(ex, ey, mz - bl, _gmT);
          LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, rackCol, rackA * 0.8, rackA * 0.8, 1.0);
        }
      } else {
        const pl = 0.28 * sc;
        pt(mx, topY, mz + pl * 0.9, _gmP); pt(mx, railY, mz + pl * 0.65, _gmT);
        LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, rackCol, rackA, rackA, 1.15);
        pt(mx, topY, mz - pl * 0.9, _gmP); pt(mx, railY, mz - pl * 0.85, _gmT);
        LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, rackCol, rackA, rackA, 1.15);
        pt(mx, railY, mz + pl, _gmP); pt(mx, railY, mz - pl, _gmT);
        LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, rackCol, rackA * 1.15, rackA * 1.15, 1.25);
      }

      // 2. Fixed reusable hardware attached to pylon (RKTL cylindrical tube pod, MK-82 twin rack, 4AAM quad rack)
      pt(mx, storeY, mz, _gmP);
      const fixedG = wid === 'rktl' ? STORE_GLYPHS.rktl_pod : wid === 'mk82' ? STORE_GLYPHS.mk82_rack : wid === 'aam4' ? STORE_GLYPHS.aam4_rack : null;
      if (fixedG) {
        if (wid === 'rktl') storeColor('rktl', _stCol); else _stCol.copy(rackCol);
        drawGlyphProgress(fixedG, _gmP, R, U, F, stScale, _stCol, isAct ? 0.90 : 0.72, 1.25, 1);
      }

      // 3. Actual 3D Weapon Model hanging on pylon / inside bay
      if (frac <= 0.001) continue;

      storeColor(wid, _stCol);
      if (isLaserFiring) {
        _stCol.lerp(PAL.white, 0.35 + Math.sin(T * 48) * 0.15);
      } else if (cooling) {
        // TLS pod stays 100% solid while recharging capacitor — only subtle cooling tint
        _stCol.lerp(PAL.friend, 0.32 * (1 - coolFrac));
      } else if (reloading) {
        _stCol.lerp(PAL.hud, 0.55 * (1 - frac));
      } else if (flash > 0) {
        _stCol.lerp(PAL.white, clamp(flash / 0.42, 0, 1) * 0.85);
      } else if (isAct) {
        _stCol.lerp(PAL.white, 0.20);
      }

      const stAlpha = reloading
        ? (0.36 + frac * 0.54)
        : cooling
          ? (0.68 + coolFrac * 0.24)
          : (isAct ? 0.98 : (isPlayer ? 0.84 : 0.72));
      const stWidth = reloading ? 1.25 : (isAct || isLaserFiring ? 1.55 : 1.30);

      const drewTip = drawGlyphProgress(g, _gmP, R, U, F, stScale, _stCol, stAlpha, stWidth, frac, _gmT);
      if (drewTip) {
        GLOW.dot(_gmT, 0.95, PAL.white, 0.95);
      } else if (isLaserFiring) {
        pt(mx, storeY - 0.02 * stScale, mz + 0.34 * stScale, _gmT);
        GLOW.dot(_gmT, 2.4, PAL.white, 0.98);
      } else if (cooling) {
        pt(mx, storeY - 0.02 * stScale, mz + 0.34 * stScale, _gmT);
        GLOW.dot(_gmT, 0.55 + coolFrac * 0.55, PAL.ally, 0.35 + coolFrac * 0.45);
      } else if (flash > 0) {
        GLOW.dot(_gmP, 1.65 * (flash / 0.42), PAL.white, clamp(flash / 0.42, 0, 1) * 0.85);
      }
    }
  },


  drawDebugEnemyRanges() {
    if (!this.debugRanges || !ENEMIES.getRanges) return;
    const p0 = SQUAD.planes[0], camP = camera.position;
    if (!p0) return;
    const pulse = 0.78 + Math.sin(T * 10) * 0.22;

    for (const e of ENEMIES.list) {
      if (!e.alive) continue;
      if (e.pos.distanceToSquared(camP) > 1250 * 1250) continue;
      const ranges = ENEMIES.getRanges(e);
      if (!ranges.length) continue;

      const distToPlayer = e.pos.distanceTo(p0.pos);
      const isSea = e.ty.cls === 'sea', isGnd = e.ty.cls === 'ground';
      const baseY = isSea ? 0.65 : isGnd ? e.pos.y + 0.8 : e.pos.y;

      for (const rg of ranges) {
        const R = rg.r;
        const inZone = this.alive && distToPlayer <= R;
        const isShort = rg.kind === 'mg' || rg.kind === 'aa' || rg.kind === 'gun';
        const col = inZone ? (isShort ? PAL.white : PAL.warn) : (isShort ? PAL.flare : rg.kind === 'spec' ? PAL.warn : PAL.enemy);
        const alpha = inZone ? 0.92 * pulse : (isShort ? 0.66 : 0.36);
        const lw = inZone ? 2.2 : (isShort ? 1.55 : 1.15);

        const segs = 40;
        let px = e.pos.x + R, pz = e.pos.z;
        let py = isGnd ? TERRAIN.height(px, pz) + 0.8 : baseY;
        for (let i = 1; i <= segs; i++) {
          const a = (i / segs) * TAU;
          const nx = e.pos.x + Math.cos(a) * R, nz = e.pos.z + Math.sin(a) * R;
          const ny = isGnd ? TERRAIN.height(nx, nz) + 0.8 : baseY;
          if (isShort || inZone || (i & 1) === 1) LINES.add(px, py, pz, nx, ny, nz, col, alpha, alpha, lw);
          px = nx; py = ny; pz = nz;
        }

        // 3D altitude dome arcs for ship machine-gun zone (6 sea cells hemisphere)
        if (rg.kind === 'mg') {
          const arcSegs = 16;
          const domeA = inZone ? 0.44 * pulse : 0.24;
          for (let axis = 0; axis < 2; axis++) {
            let ax0 = e.pos.x + (axis === 0 ? R : 0), ay0 = baseY, az0 = e.pos.z + (axis === 1 ? R : 0);
            for (let i = 1; i <= arcSegs; i++) {
              const a = (i / arcSegs) * Math.PI;
              const ca = Math.cos(a) * R, sa = Math.sin(a) * R;
              const ax1 = e.pos.x + (axis === 0 ? ca : 0);
              const ay1 = baseY + sa;
              const az1 = e.pos.z + (axis === 1 ? ca : 0);
              if ((i & 1) === 1 || inZone) LINES.add(ax0, ay0, az0, ax1, ay1, az1, col, domeA, domeA, 1.0);
              ax0 = ax1; ay0 = ay1; az0 = az1;
            }
          }
        }

        // Line to player when inside the enemy's firing radius
        if (inZone && isShort) {
          LINES.add(e.pos.x, baseY + 2, e.pos.z, p0.pos.x, p0.pos.y, p0.pos.z, PAL.warn, 0.32 * pulse, 0.12, 1.1);
        }
      }
    }
  },

  drawDebugChunks() {
    if (!this.debugChunks || !TERRAIN.getChunkDebugInfo) return;
    const info = TERRAIN.getChunkDebugInfo(camera);
    if (!info) return;
    const p0 = SQUAD.planes[0];
    const px = p0 ? p0.pos.x : camera.position.x;
    const pz = p0 ? p0.pos.z : camera.position.z;
    const segs = 8;

    const drawEdge = (x0, z0, x1, z1, col, alpha, lw) => {
      let ax = x0, az = z0, ay = TERRAIN.height(ax, az) + 1.6;
      for (let s = 1; s <= segs; s++) {
        const u = s / segs;
        const bx = lerp(x0, x1, u), bz = lerp(z0, z1, u);
        const by = TERRAIN.height(bx, bz) + 1.6;
        LINES.add(ax, ay, az, bx, by, bz, col, alpha, alpha, lw);
        ax = bx; ay = by; az = bz;
      }
    };

    for (const c of info.items) {
      if (c.status !== 'drawn') continue;
      const isCur = px >= c.minX && px < c.maxX && pz >= c.minZ && pz < c.maxZ;
      const col = isCur ? PAL.white : PAL.ally;
      const alpha = isCur ? 0.88 : 0.46;
      const lw = isCur ? 2.1 : 1.3;

      drawEdge(c.minX, c.minZ, c.maxX, c.minZ, col, alpha, lw);
      drawEdge(c.maxX, c.minZ, c.maxX, c.maxZ, col, alpha, lw);
      drawEdge(c.maxX, c.maxZ, c.minX, c.maxZ, col, alpha, lw);
      drawEdge(c.minX, c.maxZ, c.minX, c.minZ, col, alpha, lw);

      // Vertical corner beacons on drawn chunks (taller on the player's current chunk)
      const postH = isCur ? 42 : 20;
      const postA = isCur ? 0.72 : 0.34;
      const corners = [[c.minX, c.minZ], [c.maxX, c.minZ], [c.maxX, c.maxZ], [c.minX, c.maxZ]];
      for (let k = 0; k < 4; k++) {
        const kx = corners[k][0], kz = corners[k][1];
        const ky = TERRAIN.height(kx, kz) + 1.6;
        LINES.add(kx, ky, kz, kx, ky + postH, kz, col, postA, 0.05, isCur ? 1.8 : 1.2);
      }

      // Small center cross marker
      const cy = TERRAIN.height(c.cx, c.cz) + 2.0;
      const cr = isCur ? 28 : 16;
      LINES.add(c.cx - cr, cy, c.cz, c.cx + cr, cy, c.cz, col, alpha * 0.85, alpha * 0.85, lw);
      LINES.add(c.cx, cy, c.cz - cr, c.cx, cy, c.cz + cr, col, alpha * 0.85, alpha * 0.85, lw);
    }
  }
});
