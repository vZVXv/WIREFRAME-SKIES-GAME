'use strict';
/* ===== 3D Cockpit, Evasion Corridor, CCIP Ground Sight, Jet Exhaust & 3D Debug Overlays (extends GAME) ===== */
Object.assign(GAME, {
  /* ---- Procedural 3D High-G Evasion Corridor (20% Chance on Tail-Chase -> 100% Guaranteed Shake-off!) ---- */
  clearEvasionCorridor(keepRolled) {
    const c = this.corridor;
    c.active = false;
    if (!keepRolled) c.rolled = false;
    c.style = '';
    c.gates = [];
    c.idx = 0;
    c.life = 0;
    c.clearT = 0;
    c.hasPrev = false;
  },

  spawnEvasionCorridor(force) {
    const c = this.corridor;
    if (!force && c.active) return;
    const p = SQUAD.planes[0];
    if (!this.alive || !p) return;

    const total = 5;
    const stepD = 66;
    const side = Math.random() < 0.5 ? -1 : 1;
    // Aggressive high-G dogfight escape profiles (tight 45°–62° turns per gate & bold vertical climbs/dives!)
    const profiles = [
      { name: 'РЕЗКИЙ ВИРАЖ',       yaw: [0.16, 0.78,  0.94,  0.96,  0.86], pitch: [-0.18,  0.26, -0.24,  0.30, -0.12] },
      { name: 'НОЖНИЦЫ',            yaw: [0.18, 0.82, -1.08,  1.06, -0.88], pitch: [ 0.14, -0.34,  0.38, -0.32,  0.24] },
      { name: 'СПИРАЛЬ ВВЕРХ',      yaw: [0.15, 0.76,  0.92,  0.96,  0.90], pitch: [ 0.30,  0.40,  0.34,  0.24, -0.14] },
      { name: 'ПИКИРОВАНИЕ',        yaw: [0.16, 0.74,  0.92, -0.88, -0.76], pitch: [-0.42, -0.38, -0.12,  0.32,  0.40] },
      { name: 'ШТОПОРНЫЙ РАЗВОРОТ', yaw: [0.12, 0.70,  0.95,  0.98,  0.84], pitch: [ 0.36,  0.24, -0.36, -0.26,  0.30] }
    ];
    // Prefer climbing spiral if already very low, steep dive-break if high
    let prof;
    if (p.agl < 46) prof = profiles[Math.random() < 0.60 ? 2 : 1];
    else if (p.agl > 130 && Math.random() < 0.45) prof = profiles[3];
    else prof = pick(profiles);

    let hdg = Math.atan2(p.dir.x, p.dir.z);
    let pitch = clamp(Math.asin(clamp(p.dir.y, -0.55, 0.55)), -0.40, 0.40);
    const cur = p.pos.clone();
    const gates = [];

    for (let i = 0; i < total; i++) {
      hdg += prof.yaw[i] * side;
      pitch = clamp(pitch * 0.32 + prof.pitch[i], -0.56, 0.56);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const dist = i === 0 ? 70 : stepD;
      const dx = Math.sin(hdg) * cp, dy = sp, dz = Math.cos(hdg) * cp;
      cur.x += dx * dist;
      cur.y += dy * dist;
      cur.z += dz * dist;

      // Guarantee terrain & ceiling clearance for every procedural gate!
      const gnd = TERRAIN.height(cur.x, cur.z);
      cur.y = clamp(cur.y, gnd + 24, CEIL - 36);

      gates.push({
        pos: cur.clone(),
        dir: new V3(dx, dy, dz).normalize(),
        right: new V3(1, 0, 0),
        up: new V3(0, 1, 0),
        radius: i === 0 ? 27 : 24,
        passed: false,
        passT: 0
      });
    }

    // Orient each gate cleanly along the 3D spline tangent from prev -> next
    for (let i = 0; i < total; i++) {
      const g = gates[i];
      if (i === 0) _gmD.subVectors(gates[1].pos, p.pos);
      else if (i === total - 1) _gmD.subVectors(g.pos, gates[i - 1].pos);
      else _gmD.subVectors(gates[i + 1].pos, gates[i - 1].pos);
      if (_gmD.lengthSq() > 1e-4) g.dir.copy(_gmD).normalize();
      g.right.crossVectors(g.dir, UP);
      if (g.right.lengthSq() < 1e-4) g.right.set(1, 0, 0); else g.right.normalize();
      g.up.crossVectors(g.right, g.dir).normalize();
    }

    c.active = true;
    c.rolled = true;
    c.style = prof.name;
    c.gates = gates;
    c.idx = 0;
    c.total = total;
    c.life = 10.0;
    c.clearT = 0;
    c.prevPos.copy(p.pos);
    c.hasPrev = true;
    this.flashWeapHint(`◈ КОРИДОР УХОДА (${prof.name}): 5 ВРАТ ЗА 10С — 100% СБРОС ХВОСТА`, false);
  },

  completeEvasionCorridor() {
    const p0 = SQUAD.planes[0];
    let shaken = 0;
    for (const e of ENEMIES.list) {
      if (!e.alive || !e.plane) continue;
      const chasing = e.tailGunT > 0 || (e.ty.rival && e.target === p0 && e.pos.distanceTo(p0.pos) < 260);
      if (!chasing) continue;
      e.tailGunT = 0;
      e.tailLostT = 0;
      e.ready = 0;
      e.tailGunCd = rand(20, 28);
      e.extendT = rand(4.8, 6.8);
      e.plane.accel = 9;
      e.plane.speed = Math.max(18, e.plane.speed * 0.76);
      tryManeuver(e.plane, ['breakTurn', 'splitS', 'immelmann', 'barrel']);
      shaken++;
    }
    // Also break lock on any enemy missiles currently homing on us!
    for (const m of MISSILES.pool) {
      if (m.on && m.enemy && m.target === p0) { m.lock = 0; m.hit = false; }
    }

    this.tailThreat = 0;
    this.tailHunterName = '';
    this.corridor.clearT = 1.1;
    this.corridor.rolled = false;
    this.score += 150;
    if (this.score > this.hiScore) {
      this.hiScore = this.score;
      if (!PROGRESSION.tempMode) try { localStorage.setItem(HI_KEY, String(this.hiScore)); } catch (err) {}
    }
    this.grantXP(25);
    SFX.corridorClear();
    this.flashWeapHint('✓ КОРИДОР ПРОЙДЕН — ХВОСТ СБРОШЕН НА 100% (+150 · +25 XP)', false);
    this.pushFeed(`✓ КОРИДОР УХОДА ПРОЙДЕН — ПРОТИВНИК СБРОШЕН (${Math.max(1, shaken)}) · +25 XP`, 'ally');
  },

  updateEvasionCorridor(dt) {
    const c = this.corridor;
    const p0 = SQUAD.planes[0];

    // Fade out recently cleared gates nicely
    if (c.clearT > 0) {
      c.clearT = Math.max(0, c.clearT - dt);
      for (const g of c.gates) if (g.passT > 0) g.passT = Math.max(0, g.passT - dt);
      if (c.clearT <= 0 && !c.active) c.gates = [];
    }

    // Reset per-episode 20% roll once tail is clear!
    if (this.tailThreat <= 0) {
      if (c.active) this.clearEvasionCorridor(false);
      else c.rolled = false;
      return;
    }

    // Roll ONCE per tail-chase episode: 20% chance to generate an evasion corridor, 80% handle it yourself!
    if (!c.rolled && !c.active && this.takeoverT <= 0) {
      c.rolled = true;
      if (Math.random() < 0.20) {
        this.spawnEvasionCorridor(true);
      } else {
        this.flashWeapHint('⚠ НА ХВОСТЕ: КОРИДОРА НЕТ — СРЫВАЙ МАНЁВРОМ!', true);
      }
    }

    if (!c.active) return;

    for (const g of c.gates) {
      if (g.passT > 0) g.passT = Math.max(0, g.passT - dt);
    }

    c.life -= dt;
    const curG = c.gates[c.idx];
    if (!curG) { this.clearEvasionCorridor(); return; }

    // Fast-speed safe gate crossing check (distance OR segment closest point to gate center)
    const dCur = p0.pos.distanceTo(curG.pos);
    let passed = dCur <= curG.radius * 1.12;
    if (!passed && c.hasPrev) {
      const segD2 = this.segDistSq(c.prevPos, p0.pos, curG.pos);
      if (segD2 <= (curG.radius * 1.08) * (curG.radius * 1.08)) passed = true;
    }
    c.prevPos.copy(p0.pos);
    c.hasPrev = true;

    if (passed) {
      curG.passed = true;
      curG.passT = 0.78;
      // Burst glowing particles around the passed gate rim!
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        _gmP.copy(curG.pos)
          .addScaledVector(curG.right, Math.cos(a) * curG.radius)
          .addScaledVector(curG.up, Math.sin(a) * curG.radius);
        GLOW.spawn(_gmP, { c: PAL.white, s: 2.6, life: 0.35 });
      }
      c.idx++;
      if (c.idx >= c.total) {
        c.active = false;
        this.completeEvasionCorridor();
      } else {
        SFX.gatePass(c.idx - 1, c.total);
      }
      return;
    }

    // Strict 10-second expiration (or far off-course): remove corridor completely so it never hangs in the air!
    if (c.life <= 0 || dCur > 420) {
      const timedOut = c.life <= 0;
      this.clearEvasionCorridor(true);
      this.flashWeapHint(timedOut ? '⚠ КОРИДОР ИСЧЕЗ (10С) — СПРАВЛЯЙСЯ МАНЁВРОМ!' : '⚠ КОРИДОР УХОДА УПУЩЕН — СПРАВЛЯЙСЯ МАНЁВРОМ!', true);
    }
  },

  drawEvasionCorridor() {
    const c = this.corridor;
    if (!c.gates || !c.gates.length) return;
    const segs = 8;
    const pulse = 0.82 + Math.sin(T * 10) * 0.18;
    const cCyan = PAL.ally;
    const cAct  = _atVapor.copy(PAL.ally).lerp(PAL.white, 0.52);

    // Helper: compute octagon vertex k on gate g at radius scale s
    const vtx = (g, k, s, out) => {
      const a = (k / segs) * TAU + Math.PI / segs;
      const ca = Math.cos(a) * g.radius * s, sa = Math.sin(a) * g.radius * s;
      return out.set(
        g.pos.x + g.right.x * ca + g.up.x * sa,
        g.pos.y + g.right.y * ca + g.up.y * sa,
        g.pos.z + g.right.z * ca + g.up.z * sa
      );
    };

    for (let i = 0; i < c.gates.length; i++) {
      const g = c.gates[i];
      if (g.passed) {
        if (g.passT <= 0) continue;
        // Expanding white-green confirmation flash ring after flying through!
        const u = 1 - g.passT / 0.78;
        const sc = 1 + u * 0.52;
        const al = (1 - u) * 0.92;
        vtx(g, segs - 1, sc, _gmP);
        for (let k = 0; k < segs; k++) {
          vtx(g, k, sc, _gmT);
          LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, PAL.white, al, al, 2.4 * (1 - u * 0.5));
          _gmP.copy(_gmT);
        }
        continue;
      }

      if (!c.active) continue;
      const isNext = (i === c.idx);
      const stepFromNext = i - c.idx;
      const col = isNext ? cAct : cCyan;
      const al = isNext ? 0.96 * pulse : clamp(0.70 - stepFromNext * 0.12, 0.24, 0.70);
      const lw = isNext ? 2.6 : 1.55;

      // 1. Main octagonal gate ring
      vtx(g, segs - 1, 1.0, _gmP);
      for (let k = 0; k < segs; k++) {
        vtx(g, k, 1.0, _gmT);
        LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, col, al, al, lw);
        _gmP.copy(_gmT);
      }

      // 2. Active next gate: inner pulsing ring + 4 inward guiding chevrons!
      if (isNext) {
        const innerS = 0.78 + Math.sin(T * 12) * 0.05;
        vtx(g, segs - 1, innerS, _gmP);
        for (let k = 0; k < segs; k++) {
          vtx(g, k, innerS, _gmT);
          LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, PAL.flare, 0.78 * pulse, 0.78 * pulse, 1.45);
          _gmP.copy(_gmT);
        }
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI * 0.5;
          const ca = Math.cos(a), sa = Math.sin(a);
          const rx = g.right.x * ca + g.up.x * sa;
          const ry = g.right.y * ca + g.up.y * sa;
          const rz = g.right.z * ca + g.up.z * sa;
          const r0 = g.radius * 1.18, r1 = g.radius * 0.66;
          LINES.add(
            g.pos.x + rx * r0, g.pos.y + ry * r0, g.pos.z + rz * r0,
            g.pos.x + rx * r1, g.pos.y + ry * r1, g.pos.z + rz * r1,
            PAL.white, 0.88 * pulse, 0.35, 1.7
          );
        }
      }

      // 3. Four longitudinal 3D corridor tunnel rails connecting this gate to the next gate!
      if (i + 1 < c.gates.length && !c.gates[i + 1].passed) {
        const gn = c.gates[i + 1];
        const railA0 = isNext ? 0.52 : 0.30;
        const railA1 = isNext ? 0.28 : 0.16;
        for (let k = 0; k < segs; k += 2) {
          vtx(g, k, 1.0, _gmP);
          vtx(gn, k, 1.0, _gmT);
          LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, cCyan, railA0, railA1, isNext ? 1.35 : 0.95);
        }
      }
    }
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

  /* ---- Enhanced 3D Wireframe Tactical Fighter Cockpit (Mode [C] КАБИНА — 3 Live MFDs, HOTAS, Double Canopy Bow, Mirror & Wings!) ---- */
  drawCockpit3D() {
    const p = SQUAD.planes[0], ac = this.aircraft;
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
    const poly = (pts, col, a, w, close) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const a0 = pts[i], a1 = pts[i + 1];
        seg(a0[0], a0[1], a0[2], a1[0], a1[1], a1[2], col, a, w);
      }
      if (close && pts.length > 2) {
        const a0 = pts[pts.length - 1], a1 = pts[0];
        seg(a0[0], a0[1], a0[2], a1[0], a1[1], a1[2], col, a, w);
      }
    };
    const box2d = (x0, y0, x1, y1, z, col, a, w) => {
      seg(x0, y0, z, x1, y0, z, col, a, w);
      seg(x1, y0, z, x1, y1, z, col, a, w);
      seg(x1, y1, z, x0, y1, z, col, a, w);
      seg(x0, y1, z, x0, y0, z, col, a, w);
    };
    const boxHood = (x0, y0, x1, y1, zFront, zBack, col, a, w) => {
      // Sculpted 3D recessed bezel + angled glare hood over an MFD
      box2d(x0, y0, x1, y1, zFront, col, a, w);
      seg(x0, y1, zFront, x0 - 0.015, y1 + 0.025, zBack, col, a * 0.85, w * 0.85);
      seg(x1, y1, zFront, x1 + 0.015, y1 + 0.025, zBack, col, a * 0.85, w * 0.85);
      seg(x0 - 0.015, y1 + 0.025, zBack, x1 + 0.015, y1 + 0.025, zBack, col, a * 0.9, w * 0.9);
      seg(x0, y0, zFront, x0 - 0.012, y0 - 0.012, zBack + 0.04, col, a * 0.45, w * 0.7);
      seg(x1, y0, zFront, x1 + 0.012, y0 - 0.012, zBack + 0.04, col, a * 0.45, w * 0.7);
    };
    const drawDoubleArch = (innerPts, dz, dy, col, aIn, aOut, wIn, wOut) => {
      poly(innerPts, col, aIn, wIn, false);
      const outer = innerPts.map(pt => [pt[0] * 1.045, pt[1] + dy, pt[2] + dz]);
      poly(outer, col, aOut, wOut, false);
      for (let i = 0; i < innerPts.length; i++) {
        seg(innerPts[i][0], innerPts[i][1], innerPts[i][2], outer[i][0], outer[i][1], outer[i][2], col, aOut * 0.9, 1.15);
      }
    };

    const cFrame = _atCol.copy(PAL.friend).lerp(PAL.hud, 0.42);
    const cTrim  = _atWake.copy(PAL.friend).lerp(PAL.white, 0.28);
    const cHud   = PAL.hud;
    const cGlass = _atVapor.copy(PAL.hud).lerp(PAL.white, 0.40);
    const cWarn  = PAL.warn;
    const cAmber = PAL.flare;
    const blink  = (Math.floor(T * 6) % 2) === 0;
    const fastBlink = (Math.floor(T * 10) % 2) === 0;
    const anyAlert = this.threatCount > 0 || this.tailThreat > 0 || this.inSpin || this.stalling ||
                     this.sysDmg.wing > 0.05 || this.sysDmg.engine > 0.05 || this.sysDmg.hud > 0.05;

    const id = ac.id;
    const style = (id === 'f117' || id === 'b2') ? 'stealth'
      : id === 'a10' ? 'armored'
      : (id === 'mirage' || id === 'gripen' || id === 'mig31') ? 'framed'
      : 'bubble';

    /* ---- 1. Sculpted 3D Glare Shield & Dashboard Coaming ---- */
    const glareTop = [
      [-1.06, -0.43, 1.24], [-0.88, -0.35, 1.54], [-0.40, -0.34, 1.70],
      [ 0.00, -0.35, 1.75], [ 0.40, -0.34, 1.70], [ 0.88, -0.35, 1.54], [1.06, -0.43, 1.24]
    ];
    const glareLip = [
      [-1.00, -0.46, 1.20], [-0.84, -0.39, 1.44], [-0.38, -0.38, 1.55],
      [ 0.00, -0.39, 1.58], [ 0.38, -0.38, 1.55], [ 0.84, -0.39, 1.44], [1.00, -0.46, 1.20]
    ];
    const glareBot = [
      [-0.96, -0.84, 1.38], [-0.36, -0.80, 1.46], [0.36, -0.80, 1.46], [0.96, -0.84, 1.38]
    ];
    poly(glareTop, cTrim, 0.72, 2.0, false);
    poly(glareLip, cFrame, 0.56, 1.55, false);
    poly(glareBot, cFrame, 0.34, 1.15, false);
    for (let i = 0; i < glareTop.length; i++) {
      seg(glareTop[i][0], glareTop[i][1], glareTop[i][2], glareLip[i][0], glareLip[i][1], glareLip[i][2], cFrame, 0.42, 1.15);
    }

    // Eyebrow Warning Annunciator Indicator Blocks along upper glare-shield brow!
    const isAB = this.thrActual > 1.04;
    const gLim = Math.abs(this.gLoad) > 5.8 || this.gBlackout > 0.35 || this.gRedout > 0.35;
    box2d(-0.74, -0.355, -0.58, -0.328, 1.50, this.locked ? (fastBlink ? cWarn : cAmber) : cFrame, this.locked ? 0.92 : 0.32, this.locked ? 1.8 : 1.0);
    box2d(-0.55, -0.352, -0.41, -0.325, 1.53, isAB ? cAmber : this.airbrake ? cWarn : cFrame, (isAB || this.airbrake) ? 0.85 : 0.28, (isAB || this.airbrake) ? 1.7 : 1.0);
    box2d( 0.41, -0.352,  0.55, -0.325, 1.53, gLim ? (blink ? cWarn : cAmber) : cFrame, gLim ? 0.88 : 0.28, gLim ? 1.7 : 1.0);
    box2d( 0.58, -0.355,  0.74, -0.328, 1.50, anyAlert ? (blink ? cWarn : cAmber) : cFrame, anyAlert ? 0.95 : 0.32, anyAlert ? 1.9 : 1.0);

    /* ---- 2. Stepped Twin-Pane Holographic 3D HUD Combiner Assembly ---- */
    const hzB = 1.66, hzT = 1.49;
    const hxB = 0.31, hxT = 0.27, hyB = -0.35, hyT = 0.26;
    // Lower combiner lens emitter housing on glare shield
    box2d(-0.22, -0.37, 0.22, -0.34, 1.66, cHud, 0.50, 1.35);
    seg(-0.14, -0.355, 1.66, 0.14, -0.355, 1.66, cGlass, 0.65, 2.0);
    // Primary angled optical combiner glass frame
    seg(-hxB, hyB, hzB, -hxT, hyT, hzT, cGlass, 0.38, 1.45);
    seg( hxB, hyB, hzB,  hxT, hyT, hzT, cGlass, 0.38, 1.45);
    seg(-hxT, hyT, hzT, -hxT * 0.54, hyT + 0.045, hzT - 0.025, cGlass, 0.34, 1.35);
    seg(-hxT * 0.54, hyT + 0.045, hzT - 0.025, hxT * 0.54, hyT + 0.045, hzT - 0.025, cGlass, 0.28, 1.2);
    seg( hxT * 0.54, hyT + 0.045, hzT - 0.025, hxT, hyT, hzT, cGlass, 0.34, 1.35);
    // Secondary stepped upper optical glass plate (authentic F-16/F-22 dual-combiner look)
    seg(-hxT * 0.92, hyT - 0.12, hzT + 0.055, -hxT * 0.90, hyT + 0.02, hzT + 0.025, cGlass, 0.22, 1.0);
    seg( hxT * 0.92, hyT - 0.12, hzT + 0.055,  hxT * 0.90, hyT + 0.02, hzT + 0.025, cGlass, 0.22, 1.0);
    // Machined combiner side support arms
    poly([[-hxB - 0.02, hyB - 0.03, hzB + 0.02], [-hxB - 0.01, hyB + 0.12, hzB - 0.04], [-hxB, hyB + 0.12, hzB - 0.04]], cTrim, 0.64, 1.8, false);
    poly([[ hxB + 0.02, hyB - 0.03, hzB + 0.02], [ hxB + 0.01, hyB + 0.12, hzB - 0.04], [ hxB, hyB + 0.12, hzB - 0.04]], cTrim, 0.64, 1.8, false);

    /* ---- 3. Left MFD — Live 3D Systems / Damage / Tuning Screen ---- */
    const mz = 1.44;
    const lx0 = -0.80, lx1 = -0.41, my0 = -0.76, my1 = -0.38;
    const lDmg = this.sysDmg.engine > 0.05 || this.sysDmg.wing > 0.05 || this.sysDmg.hud > 0.05;
    boxHood(lx0, my0, lx1, my1, mz, mz - 0.075, lDmg && blink ? cWarn : cHud, lDmg ? 0.85 : 0.66, lDmg ? 2.0 : 1.65);
    for (let k = 1; k <= 3; k++) {
      const bx = lerp(lx0, lx1, k / 4), by = lerp(my0, my1, k / 4);
      seg(bx - 0.013, my1 + 0.012, mz - 0.008, bx + 0.013, my1 + 0.012, mz - 0.008, cFrame, 0.45, 1.25);
      seg(bx - 0.013, my0 - 0.012, mz - 0.008, bx + 0.013, my0 - 0.012, mz - 0.008, cFrame, 0.45, 1.25);
      seg(lx0 - 0.012, by - 0.013, mz - 0.008, lx0 - 0.012, by + 0.013, mz - 0.008, cFrame, 0.45, 1.25);
    }
    const ins = 0.012;
    toWorld(lx0 + ins, my1 - ins, mz, this.cockpitLeftMfd.tl);
    toWorld(lx1 - ins, my1 - ins, mz, this.cockpitLeftMfd.tr);
    toWorld(lx0 + ins, my0 + ins, mz, this.cockpitLeftMfd.bl);
    toWorld(lx1 - ins, my0 + ins, mz, this.cockpitLeftMfd.br);
    this.cockpitLeftMfd.valid = true;

    /* ---- 4. Center UFC & Live Weapon / Caution Display ---- */
    const cx0 = -0.31, cx1 = 0.31, cy0 = -0.74, cy1 = -0.41;
    boxHood(cx0, cy0, cx1, cy1, mz + 0.03, mz - 0.035, anyAlert && blink ? cWarn : cFrame, anyAlert ? 0.82 : 0.56, anyAlert ? 1.8 : 1.45);
    toWorld(cx0 + ins, cy1 - ins, mz + 0.03, this.cockpitCenterMfd.tl);
    toWorld(cx1 - ins, cy1 - ins, mz + 0.03, this.cockpitCenterMfd.tr);
    toWorld(cx0 + ins, cy0 + ins, mz + 0.03, this.cockpitCenterMfd.bl);
    toWorld(cx1 - ins, cy0 + ins, mz + 0.03, this.cockpitCenterMfd.br);
    this.cockpitCenterMfd.valid = true;

    /* ---- 5. Right MFD — LIVE 3D COCKPIT TACTICAL RADAR SCREEN ---- */
    const rx0 = 0.41, rx1 = 0.80, rmy0 = -0.76, rmy1 = -0.38;
    const rAlert = this.threatCount > 0 || this.tailThreat > 0;
    const mfdCol = rAlert && blink ? cWarn : cHud;
    boxHood(rx0, rmy0, rx1, rmy1, mz, mz - 0.075, mfdCol, rAlert ? 0.90 : 0.68, rAlert ? 2.1 : 1.7);
    for (let k = 1; k <= 3; k++) {
      const bx = lerp(rx0, rx1, k / 4), by = lerp(rmy0, rmy1, k / 4);
      seg(bx - 0.013, rmy1 + 0.012, mz - 0.008, bx + 0.013, rmy1 + 0.012, mz - 0.008, cFrame, 0.45, 1.25);
      seg(bx - 0.013, rmy0 - 0.012, mz - 0.008, bx + 0.013, rmy0 - 0.012, mz - 0.008, cFrame, 0.45, 1.25);
      seg(rx1 + 0.012, by - 0.013, mz - 0.008, rx1 + 0.012, by + 0.013, mz - 0.008, cFrame, 0.45, 1.25);
    }
    toWorld(rx0 + ins, rmy1 - ins, mz, this.cockpitRadar.tl);
    toWorld(rx1 - ins, rmy1 - ins, mz, this.cockpitRadar.tr);
    toWorld(rx0 + ins, rmy0 + ins, mz, this.cockpitRadar.bl);
    toWorld(rx1 - ins, rmy0 + ins, mz, this.cockpitRadar.br);
    this.cockpitRadar.valid = true;

    /* ---- 6. Animated 3D Center Control Stick & Left Console HOTAS Throttle Quadrant ---- */
    // Center control stick tilts realistically with pitch (qRate) & roll (pRate)!
    const stkRoll = clamp(this.pRate * 0.08, -0.14, 0.14);
    const stkPitch = clamp(-this.qRate * 0.09, -0.12, 0.12);
    const sbx = 0, sby = -0.98, sbz = 0.92;
    const stx = sbx + stkRoll, sty = sby + 0.25, stz = sbz + stkPitch;
    seg(sbx, sby, sbz, stx, sty, stz, cTrim, 0.56, 2.0);
    // Stick grip head + trigger guard
    poly([[stx - 0.032, sty - 0.03, stz], [stx - 0.038, sty + 0.055, stz - 0.015], [stx + 0.038, sty + 0.055, stz - 0.015], [stx + 0.032, sty - 0.03, stz]], cHud, 0.52, 1.4, true);
    // Base boot diamond
    poly([[sbx, sby, sbz + 0.07], [sbx + 0.07, sby, sbz], [sbx, sby, sbz - 0.07], [sbx - 0.07, sby, sbz]], cFrame, 0.36, 1.1, true);

    // Left Console HOTAS Throttle Rail + Sliding Throttle Grip (glows amber in Afterburner!)
    const tRailX = -0.88, tRailY = -0.62;
    seg(tRailX, tRailY, 0.42, tRailX, tRailY, 1.04, cFrame, 0.48, 1.4);
    seg(tRailX - 0.05, tRailY, 0.42, tRailX - 0.05, tRailY, 1.04, cFrame, 0.34, 1.0);
    // MIL & AB detent ticks
    seg(tRailX - 0.06, tRailY + 0.005, 0.87, tRailX + 0.03, tRailY + 0.005, 0.87, cAmber, 0.55, 1.2);
    const thrZ = lerp(0.46, 1.00, clamp((this.thrActual - 0.12) / 1.23, 0, 1));
    const thrCol = isAB ? cAmber : this.airbrake ? cWarn : cHud;
    seg(tRailX - 0.02, tRailY, thrZ, tRailX + 0.03, tRailY + 0.11, thrZ + 0.02, thrCol, 0.72, 1.9);
    seg(tRailX - 0.07, tRailY + 0.11, thrZ + 0.02, tRailX + 0.08, tRailY + 0.11, thrZ + 0.02, thrCol, 0.82, 2.3);

    /* ---- 7. Sculpted Side Consoles, Switch Panels & Canopy Sills (visible when glancing sideways with Alt!) ---- */
    for (const s of [-1, 1]) {
      // Upper canopy sill rail (double thickness)
      poly([[s * 1.02, -0.43, 1.28], [s * 1.10, -0.37, 0.38], [s * 1.05, -0.30, -0.68], [s * 0.90, -0.23, -1.36]], cTrim, 0.64, 1.9, false);
      poly([[s * 0.97, -0.47, 1.24], [s * 1.04, -0.41, 0.36], [s * 0.99, -0.34, -0.68], [s * 0.85, -0.27, -1.32]], cFrame, 0.44, 1.3, false);
      // Lower side console deck
      poly([[s * 0.86, -0.72, 1.24], [s * 0.96, -0.66, 0.36], [s * 0.92, -0.58, -0.68]], cFrame, 0.38, 1.2, false);
      // Diagonal structural side-wall ribs & switch-bank lines
      for (const rz of [0.95, 0.52, 0.06, -0.42]) {
        seg(s * 1.06, -0.38, rz, s * 0.94, -0.66, rz, cFrame, 0.34, 1.05);
      }
      // Glowing side switch-bank indicator bars on right console
      if (s === 1) {
        for (let k = 0; k < 4; k++) {
          const sz = 0.96 - k * 0.16;
          seg(0.88, -0.63, sz, 0.94, -0.63, sz, k === 0 && anyAlert ? cWarn : cHud, 0.48, 1.4);
        }
      }
    }

    /* ---- 8. Double-Walled Aircraft-Specific 3D Canopy Bow, Rear-View Mirror & Ejection Seat ---- */
    if (style === 'stealth') {
      // Angular faceted stealth canopy (F-117A / B-2A)
      const arch = [
        [-1.04, -0.42, 1.28], [-0.80, 0.34, 1.32], [-0.36, 0.72, 1.16],
        [ 0.00,  0.78, 1.10], [ 0.36, 0.72, 1.16], [ 0.80, 0.34, 1.32], [1.04, -0.42, 1.28]
      ];
      drawDoubleArch(arch, -0.06, 0.035, cTrim, 0.68, 0.44, 2.2, 1.4);
      seg(-0.36, 0.72, 1.16, -0.48, 0.64, -0.96, cFrame, 0.46, 1.5);
      seg( 0.36, 0.72, 1.16,  0.48, 0.64, -0.96, cFrame, 0.46, 1.5);
      seg(-0.80, 0.34, 1.32, -0.86, 0.22, -0.96, cFrame, 0.40, 1.3);
      seg( 0.80, 0.34, 1.32,  0.86, 0.22, -0.96, cFrame, 0.40, 1.3);
    } else if (style === 'armored') {
      // Heavy squared-off A-10C armoured windscreen
      const arch = [
        [-1.05, -0.42, 1.28], [-0.88, 0.48, 1.26], [-0.46, 0.70, 1.22],
        [ 0.46,  0.70, 1.22], [ 0.88, 0.48, 1.26], [ 1.05, -0.42, 1.28]
      ];
      drawDoubleArch(arch, -0.07, 0.04, cTrim, 0.72, 0.48, 2.4, 1.5);
      seg(-0.48, -0.36, 1.64, -0.46, 0.70, 1.22, cTrim, 0.62, 2.0);
      seg( 0.48, -0.36, 1.64,  0.46, 0.70, 1.22, cTrim, 0.62, 2.0);
      seg(-0.46,  0.70, 1.22, -0.54, 0.62, -0.96, cFrame, 0.42, 1.4);
      seg( 0.46,  0.70, 1.22,  0.54, 0.62, -0.96, cFrame, 0.42, 1.4);
    } else if (style === 'framed') {
      // Classic interceptor windscreen (Mirage 2000 / Gripen / MiG-31B)
      const arch = [
        [-1.04, -0.42, 1.26], [-0.86, 0.38, 1.26], [-0.44, 0.74, 1.12],
        [ 0.00,  0.82, 1.04], [ 0.44, 0.74, 1.12], [ 0.86, 0.38, 1.26], [1.04, -0.42, 1.26]
      ];
      drawDoubleArch(arch, -0.06, 0.035, cTrim, 0.64, 0.40, 2.0, 1.3);
      seg(-0.44, -0.36, 1.66, -0.44, 0.74, 1.12, cTrim, 0.52, 1.65);
      seg( 0.44, -0.36, 1.66,  0.44, 0.74, 1.12, cTrim, 0.52, 1.65);
      seg( 0.00,  0.82, 1.04,  0.00, 0.76, -0.96, cFrame, 0.36, 1.3);
    } else {
      // Panoramic bubble canopy (F-16C / F-22A / F-35A / Su-35S / Su-57 / Shinden II)
      const arch = [
        [-1.05, -0.42, 1.26], [-0.94, 0.36, 1.12], [-0.52, 0.76, 0.90],
        [ 0.00,  0.86, 0.80], [ 0.52, 0.76, 0.90], [ 0.94, 0.36, 1.12], [1.05, -0.42, 1.26]
      ];
      drawDoubleArch(arch, -0.055, 0.032, cFrame, 0.50, 0.30, 1.65, 1.1);
      // Canopy upper reflection highlight spine
      seg(0.0, 0.86, 0.80, 0.0, 0.76, -0.96, cGlass, 0.24, 1.05);
    }

    // Compact fighter rear-view mirror housing at top-center of canopy arch (flashes faintly if enemy on 6!)
    const mirZ = style === 'bubble' ? 0.84 : 1.08;
    const mirY = style === 'bubble' ? 0.77 : 0.71;
    const mirCol = (this.tailThreat > 0 && blink) ? cWarn : cTrim;
    poly([[-0.11, mirY, mirZ], [0.11, mirY, mirZ], [0.09, mirY - 0.055, mirZ - 0.01], [-0.09, mirY - 0.055, mirZ - 0.01]], mirCol, this.tailThreat > 0 ? 0.85 : 0.42, 1.35, true);
    seg(0, mirY, mirZ, 0, mirY + 0.06, mirZ - 0.02, cFrame, 0.38, 1.1);

    // Rear shoulder canopy hoop & sculpted ejection-seat headrest (visible during Alt Free Look / Padlock!)
    const rearArch = [
      [-1.00, -0.30, -0.92], [-0.90, 0.38, -0.96], [-0.46, 0.72, -1.00],
      [ 0.00,  0.78, -1.02], [ 0.46, 0.72, -1.00], [ 0.90, 0.38, -0.96], [1.00, -0.30, -0.92]
    ];
    drawDoubleArch(rearArch, -0.06, 0.03, cFrame, 0.50, 0.32, 1.7, 1.1);
    box2d(-0.24, -0.22, 0.24, 0.34, -0.82, cFrame, 0.42, 1.35);
    box2d(-0.18,  0.34, 0.18, 0.46, -0.84, cAmber, 0.45, 1.25); // ejection seat headbox / pull handle accent

    /* ---- 9. Detailed Nose Radome, Gun Muzzle Flash & Aircraft-Specific Wings + Nav Strobes ---- */
    const noseL = (id === 'b2' || id === 'a10') ? 3.5 : 4.8;
    seg(-0.56, -0.44, 1.74,  0.00, -0.68, noseL, cTrim,  0.48, 1.5);
    seg( 0.56, -0.44, 1.74,  0.00, -0.68, noseL, cTrim,  0.48, 1.5);
    seg( 0.00, -0.40, 1.78,  0.00, -0.68, noseL, cFrame, 0.32, 1.15);
    // Subtle nose radome ring
    poly([[-0.30, -0.55, noseL * 0.62], [0.0, -0.52, noseL * 0.62], [0.30, -0.55, noseL * 0.62]], cFrame, 0.30, 1.0, false);

    // Gun muzzle flash glow reflected on nose when firing cannon!
    if (this.mouseL && this.gunCd > 0.01 && !this.wheelOpen && this.glocT <= 0) {
      const gx = id === 'a10' ? 0 : this.gunSide * 0.55;
      toWorld(gx, -0.48, 2.35, _gmP);
      GLOW.dot(_gmP, id === 'a10' ? 2.4 : 1.5, PAL.flare, 0.75);
    }

    // Aircraft-specific visible left & right wings (great spatial awareness in Alt Free Look / Padlock!)
    const wSpan = id === 'b2' ? 6.4 : id === 'a10' ? 5.8 : (id === 'su35' || id === 'su57') ? 5.1 : 4.6;
    const leadZ = id === 'mirage' || id === 'gripen' ? 0.95 : id === 'shinden' ? -0.4 : 0.45;
    const tipZ  = id === 'shinden' ? 1.15 : id === 'a10' ? -1.1 : id === 'b2' ? -2.2 : -2.6;
    const dmgWingSide = this.sysDmg.wing > 0.05 ? this.sysDmg.wingSide : 0;
    const strobe = (Math.floor(T * 2.4) % 2) === 0;
    for (const s of [-1, 1]) {
      const wc = (dmgWingSide === s && blink) ? cWarn : cFrame;
      // Wing leading edge, wingtip, trailing edge & mid-wing rib
      seg(s * 1.15, -0.58, leadZ, s * wSpan, -0.70, tipZ, wc, 0.50, 1.6);
      seg(s * wSpan, -0.70, tipZ, s * wSpan * 0.96, -0.72, tipZ - 1.05, wc, 0.46, 1.5);
      seg(s * wSpan * 0.96, -0.72, tipZ - 1.05, s * 1.15, -0.66, -2.75, wc, 0.36, 1.25);
      seg(s * (wSpan * 0.58), -0.65, lerp(leadZ, tipZ, 0.55), s * (wSpan * 0.56), -0.68, lerp(-2.75, tipZ - 1.05, 0.55), wc, 0.24, 1.0);
      // Forward canards on Gripen & Shinden II
      if (id === 'gripen' || id === 'shinden') {
        seg(s * 1.05, -0.52, 1.35, s * 2.35, -0.56, 0.65, wc, 0.42, 1.3);
        seg(s * 2.35, -0.56, 0.65, s * 1.05, -0.56, 0.40, wc, 0.32, 1.1);
      }
      // Trailing ember streak & small breach glow on the hit wing from inside the 3D cockpit
      if (dmgWingSide === s) {
        const wd = this.sysDmg.wing;
        const mx = s * (wSpan * 0.62);
        const mz = lerp(leadZ, tipZ, 0.52);
        const dc = blink ? cWarn : cAmber;
        seg(mx, -0.62, mz - 0.25, mx + Math.sin(T * 32) * 0.18, -0.56, mz - (2.4 + wd * 2.6), cAmber, 0.82, 1.6);
        toWorld(mx, -0.60, mz - 0.10, _gmP);
        GLOW.dot(_gmP, (1.4 + wd * 1.3) / 9, dc, 0.88);
      }
      // Subtle aviation wingtip navigation lights (port red, starboard green)
      if (strobe) {
        toWorld(s * wSpan, -0.68, tipZ - 0.15, _gmP);
        GLOW.dot(_gmP, 1.1, s < 0 ? PAL.warn : PAL.hud, 0.72);
      }
    }
  },

  /* ---- Shared 3D Wireframe Jet Engine Exhaust (4-rib flame cone + shock-diamond rings; used by Player, Wingmen & Allied Fighters) ---- */
  drawJetExhaust(pos, dir, up, ac, thrVal, baseCol, phase, alphaMul) {
    const aMul = alphaMul == null ? 1 : alphaMul;
    if (aMul < 0.03) return;
    const thr = clamp(thrVal, 0.1, 1.35);
    const isAB = thr > 1.03;
    const flick = 0.85 + Math.sin(T * 58 + (phase || 0)) * 0.15;
    const exLen = (1.6 + thr * 2.8 + (isAB ? 2.5 : 0)) * flick;
    const exCol = isAB ? PAL.flare : (baseCol || PAL.friend);
    _gmR.crossVectors(dir, up);
    if (_gmR.lengthSq() < 1e-4) _gmR.set(1, 0, 0); else _gmR.normalize();
    _gmUp.crossVectors(_gmR, dir).normalize();

    const single = !ac || ac.engines === 1;
    const sides = single ? [0] : [-1, 1];
    const nSep = (ac && ac.nozzleX) || 0.48;
    const nUp  = (ac && ac.nozzleY) || 0;
    const nBack = (ac && ac.nozzleZ) || 2.7;
    const r0 = single ? (isAB ? 0.56 : 0.38) : (isAB ? 0.44 : 0.30);
    const rings = isAB ? 3 : 2;

    for (const side of sides) {
      const nx = pos.x - dir.x * nBack + _gmR.x * (nSep * side) + _gmUp.x * nUp;
      const ny = pos.y - dir.y * nBack + _gmR.y * (nSep * side) + _gmUp.y * nUp;
      const nz = pos.z - dir.z * nBack + _gmR.z * (nSep * side) + _gmUp.z * nUp;
      const tipX = nx - dir.x * exLen, tipY = ny - dir.y * exLen, tipZ = nz - dir.z * exLen;

      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI * 0.5 + 0.785;
        const ox = (_gmR.x * Math.cos(a) + _gmUp.x * Math.sin(a)) * r0;
        const oy = (_gmR.y * Math.cos(a) + _gmUp.y * Math.sin(a)) * r0;
        const oz = (_gmR.z * Math.cos(a) + _gmUp.z * Math.sin(a)) * r0;
        LINES.add(nx + ox, ny + oy, nz + oz, tipX, tipY, tipZ, exCol, (isAB ? 0.92 : 0.55) * aMul, 0.05 * aMul, isAB ? 1.45 : 1.05);
      }
      for (let m = 1; m <= rings; m++) {
        const f = m / (rings + 1);
        const rx = lerp(nx, tipX, f), ry = lerp(ny, tipY, f), rz = lerp(nz, tipZ, f);
        const rr = r0 * (1 - f * 0.76) * (m % 2 === 1 ? 1.12 : 0.78);
        const ra = (1 - f) * (isAB ? 0.85 : 0.45) * aMul;
        for (let k = 0; k < 4; k++) {
          const a0 = k * Math.PI * 0.5, a1 = (k + 1) * Math.PI * 0.5;
          const x0 = rx + (_gmR.x * Math.cos(a0) + _gmUp.x * Math.sin(a0)) * rr;
          const y0 = ry + (_gmR.y * Math.cos(a0) + _gmUp.y * Math.sin(a0)) * rr;
          const z0 = rz + (_gmR.z * Math.cos(a0) + _gmUp.z * Math.sin(a0)) * rr;
          const x1 = rx + (_gmR.x * Math.cos(a1) + _gmUp.x * Math.sin(a1)) * rr;
          const y1 = ry + (_gmR.y * Math.cos(a1) + _gmUp.y * Math.sin(a1)) * rr;
          const z1 = rz + (_gmR.z * Math.cos(a1) + _gmUp.z * Math.sin(a1)) * rr;
          LINES.add(x0, y0, z0, x1, y1, z1, isAB && m === 1 ? PAL.white : exCol, ra, ra, 1.0);
        }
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
