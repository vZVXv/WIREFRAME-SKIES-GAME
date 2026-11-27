'use strict';
/* ===== Camera: War Thunder Mouse (horizon level) & Mouse Expert (6-DOF roll follow) + smooth swoop ===== */
const FOCUS_T = 1.6, AUX_RATE = 0.25, AUX_W = 0.3;
const FIT_ASPECT = 1.3;
const HERO_FIT = 0.3, HERO_BACK = 1.8;
const BOSS_R = 650, BOSS_W = 0.4, KILL_W = 0.85;
const SHOTS = [
  { az: 180, el: 22, dist: 115, drift: 0 },
  { az: 140, el: 32, dist: 135, drift: 1.2 },
  { az: 95, el: 14, dist: 120, drift: 0.5 },
  { az: 165, el: 58, dist: 190, drift: 2.5 },
  { az: 30, el: 16, dist: 155, drift: -0.8 },
  { az: 215, el: 30, dist: 220, drift: -1.5 },
  { az: 255, el: 44, dist: 165, drift: 1.8 }
];
const _cf = new V3(), _ce = new V3(), _co = new V3(), _cs = new V3(), _cu = new V3(), _cl = new V3(), _cd = new V3(), _cv = new V3();
function smoothDamp(cur, target, vel, T, dt) {
  const w = 2 / T, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  for (const k of ['x', 'y', 'z']) { const ch = cur[k] - target[k], tmp = (vel[k] + w * ch) * dt; vel[k] = (vel[k] - w * tmp) * e; cur[k] = target[k] + (ch + tmp) * e; }
}
const CAM = {
  focus: new V3(), focusV: new V3(), aux: new V3(), heading: 0, cur: { az: 180, el: 25, dist: 130 }, shot: SHOTS[1], shotT: 0, drift: 0, combatK: 0,
  right: new V3(1, 0, 0), upv: new V3(0, 1, 0), ready: false, back: 1,
  hero: null, heroT: 0,
  bossK: 0, bossW: BOSS_W, bossP: new V3(),
  chasePos: new V3(), chaseLook: new V3(), chaseUp: new V3(0, 1, 0), chaseInit: false, curFov: 40, deathAz: 0,
  lookYaw: 0, lookPitch: 0, freeBlend: 0, padDir: new V3(0, 0, 1), padInit: false,

  transT: 0, transDur: 0, transAnchor: null,
  transPos: new V3(), transLook: new V3(), transOff: new V3(), transLookOff: new V3(),
  transUp: new V3(0, 1, 0), transFov: 40,

  beginTransition(dur, anchorPos) {
    this.transPos.copy(camera.position);
    this.transLook.copy(this.focus);
    this.transAnchor = anchorPos || null;
    if (anchorPos) {
      this.transOff.subVectors(camera.position, anchorPos);
      this.transLookOff.subVectors(this.focus, anchorPos);
    }
    this.transUp.copy(camera.up);
    this.transFov = this.curFov;
    this.transT = 0;
    this.transDur = dur || 1.5;
    this.chaseInit = false;
  },

  nextShot() {
    const others = SHOTS.filter(s => s !== this.shot); this.shot = pick(others);
    this.shotT = CFG.shotLen * rand(0.8, 1.2); this.drift = 0;
    this.pickHero();
  },
  pickHero() {
    let best = null, bs = Infinity;
    for (const p of SQUAD.planes) {
      if (p === this.hero && SQUAD.planes.length > 1) continue;
      const s = p.pos.distanceTo(this.focus) + (p.mode === 'engage' ? 0 : 250) + (p.target && p.target.ty.boss ? -200 : 0) + Math.random() * 60;
      if (s < bs) { bs = s; best = p; }
    }
    this.hero = best;
  },
  target() {
    if (CFG.camMode === 'fixed') return { az: CFG.fixedAz, el: CFG.fixedElev, dist: 150 };
    return { az: this.shot.az + this.drift, el: this.shot.el, dist: this.shot.dist };
  },
  setFov(want, dt) {
    const next = dt > 0 ? lerp(this.curFov, want, 1 - Math.exp(-dt * 6)) : want;
    if (Math.abs(next - this.curFov) > 0.02) {
      this.curFov = next;
      camera.fov = next;
      camera.updateProjectionMatrix();
    }
  },
  applyTransition(pos, look, up, fov, dt) {
    if (this.transDur <= 0) {
      this.setFov(fov, dt);
      camera.position.copy(pos);
      camera.up.copy(up);
      camera.lookAt(look);
      return;
    }
    this.transT += dt;
    const raw = clamp(this.transT / this.transDur, 0, 1);
    // Quintic smootherstep for buttery acceleration & gentle lock-in behind the jet
    const u = raw * raw * raw * (raw * (raw * 6 - 15) + 10);
    const f = lerp(this.transFov, fov, u);
    if (Math.abs(f - this.curFov) > 0.02) { this.curFov = f; camera.fov = f; camera.updateProjectionMatrix(); }
    if (this.transAnchor) {
      _cf.copy(this.transAnchor).add(this.transOff);
      _cd.copy(this.transAnchor).add(this.transLookOff);
      camera.position.lerpVectors(_cf, pos, u);
      _ce.lerpVectors(_cd, look, u);
    } else {
      camera.position.lerpVectors(this.transPos, pos, u);
      _ce.lerpVectors(this.transLook, look, u);
    }
    camera.position.y = Math.max(camera.position.y, TERRAIN.height(camera.position.x, camera.position.z) + 3.5);
    camera.up.lerpVectors(this.transUp, up, u).normalize();
    camera.lookAt(_ce);
    if (raw >= 1) { this.transDur = 0; this.transAnchor = null; }
  },

  updateGame(dt) {
    const p = SQUAD.planes[0], mode = GAME.camMode;
    if (!GAME.alive) {
      this.transDur = 0;
      this.deathAz += dt * 0.4;
      this.setFov(44, dt);
      this.focus.copy(GAME.crashPos);
      const r = 90;
      camera.position.set(this.focus.x + Math.sin(this.deathAz) * r, Math.max(this.focus.y + 34, TERRAIN.height(this.focus.x, this.focus.z) + 18), this.focus.z + Math.cos(this.deathAz) * r);
      camera.up.set(0, 1, 0);
      camera.lookAt(this.focus);
      camera.updateMatrixWorld();
      this.right.setFromMatrixColumn(camera.matrixWorld, 0); this.upv.setFromMatrixColumn(camera.matrixWorld, 1);
      return;
    }

    // Ordnance Camera (Hold Space for Bomb Cam / Hold RMB for Missile Cam — follows flight & watches explosion!)
    if (GAME.ordCam && GAME.ordCam.active) {
      const oc = GAME.ordCam;
      this.transDur = 0;
      this.chaseInit = false;
      let wantPos = _co, wantLook = _cl, wantFov = 46;

      if (oc.obj && oc.obj.on) {
        const obj = oc.obj;
        if (oc.type === 'bomb') {
          _cd.copy(obj.v);
          if (_cd.lengthSq() > 0.2) _cd.normalize(); else _cd.set(0, -1, 0);
          _ce.crossVectors(_cd, UP);
          if (_ce.lengthSq() < 0.01) _ce.set(1, 0, 0); else _ce.normalize();
          wantPos.copy(obj.p).addScaledVector(_cd, -14).addScaledVector(UP, 6.2).addScaledVector(_ce, 3.8);
          wantLook.copy(obj.p).addScaledVector(_cd, 18);
          wantFov = 48;
        } else {
          // Missile tracking view: sleek chase-side angle looking along missile toward its target
          _cd.copy(obj.d);
          if (_cd.lengthSq() > 0.01) _cd.normalize(); else _cd.set(0, 0, 1);
          _ce.crossVectors(_cd, UP);
          if (_ce.lengthSq() < 0.01) _ce.set(1, 0, 0); else _ce.normalize();
          wantPos.copy(obj.p).addScaledVector(_cd, -13.5).addScaledVector(UP, 3.8).addScaledVector(_ce, 3.6);
          wantLook.copy(obj.p).addScaledVector(_cd, 32);
          if (obj.target && obj.target.alive) wantLook.lerp(obj.target.pos, 0.38);
          wantFov = 50;
        }
      } else {
        // Post-impact explosion view: slow cinematic orbit around detonation site!
        oc.orbitAng = (oc.orbitAng || 0) + dt * 0.55;
        const r = oc.impactR || 48;
        wantPos.set(
          oc.impactPos.x + Math.sin(oc.orbitAng) * r,
          Math.max(oc.impactPos.y + r * 0.44, TERRAIN.height(oc.impactPos.x + Math.sin(oc.orbitAng) * r, oc.impactPos.z + Math.cos(oc.orbitAng) * r) + 12),
          oc.impactPos.z + Math.cos(oc.orbitAng) * r
        );
        wantLook.copy(oc.impactPos).setY(oc.impactPos.y + 3.0);
        wantFov = 44;
      }

      wantPos.y = Math.max(wantPos.y, TERRAIN.height(wantPos.x, wantPos.z) + 3.5);
      if (!oc.init || dt <= 0) {
        oc.pos.copy(wantPos);
        oc.look.copy(wantLook);
        oc.init = true;
      } else {
        const kp = 1 - Math.exp(-dt * (oc.obj && oc.obj.on ? 14 : 6));
        const kl = 1 - Math.exp(-dt * (oc.obj && oc.obj.on ? 18 : 9));
        oc.pos.lerp(wantPos, kp);
        oc.look.lerp(wantLook, kl);
      }

      this.setFov(wantFov, dt);
      this.focus.copy(oc.look);
      camera.position.copy(oc.pos);
      camera.up.set(0, 1, 0);
      camera.lookAt(oc.look);
      camera.updateMatrixWorld();
      this.right.setFromMatrixColumn(camera.matrixWorld, 0); this.upv.setFromMatrixColumn(camera.matrixWorld, 1);
      return;
    }

    // Dynamic FOV responds smoothly to true airspeed & afterburner
    const speedFov = clamp((p.speed - 28) * 0.32, -4, 11) + (GAME.thrActual > 1.05 ? 3 : 0);
    const totalShake = GAME.shake + GAME.buffet;

    // Smooth Free Look (Hold Alt) & Padlock (V) gaze offsets
    const freeOn = !!(GAME.freeLook && !GAME.wheelOpen && GAME.takeoverT <= 0);
    const padOn  = !!(!freeOn && GAME.padlock && GAME.target && GAME.target.alive && !GAME.wheelOpen && GAME.takeoverT <= 0);
    const lkRate = dt > 0 ? (1 - Math.exp(-dt * (freeOn ? 18 : 11))) : 1;
    const fbRate = dt > 0 ? (1 - Math.exp(-dt * (freeOn ? 14 : 9))) : 1;
    this.lookYaw   = lerp(this.lookYaw,   freeOn ? GAME.freeYaw   : 0, lkRate);
    this.lookPitch = lerp(this.lookPitch, freeOn ? GAME.freePitch : 0, lkRate);
    this.freeBlend = lerp(this.freeBlend, freeOn ? 1 : 0, fbRate);
    const hasFreeOff = freeOn || this.freeBlend > 0.005 || Math.abs(this.lookYaw) > 0.002 || Math.abs(this.lookPitch) > 0.002;
    if (!padOn) this.padInit = false;

    if (mode === 'cockpit') {
      const wantFov = 56 + speedFov;
      _cv.crossVectors(p.dir, p.up);
      if (_cv.lengthSq() < 1e-4) _cv.set(1, 0, 0); else _cv.normalize();
      _co.copy(p.pos)
        .addScaledVector(p.dir, 2.6 + (GAME.headZ || 0))
        .addScaledVector(p.up,  0.7 + (GAME.headY || 0))
        .addScaledVector(_cv,   (GAME.headX || 0));
      _cd.copy(p.dir);
      if (hasFreeOff) {
        // Rotate pilot head smoothly inside cockpit local frame (yaw around p.up, pitch around local right)
        _ce.crossVectors(p.dir, p.up);
        if (_ce.lengthSq() < 1e-4) _ce.set(1, 0, 0); else _ce.normalize();
        const cy = Math.cos(this.lookYaw), sy = Math.sin(this.lookYaw);
        const cp = Math.cos(this.lookPitch), sp = Math.sin(this.lookPitch);
        _cd.set(0, 0, 0)
          .addScaledVector(p.dir, cy * cp)
          .addScaledVector(_ce, -sy * cp)
          .addScaledVector(p.up, sp)
          .normalize();
      } else if (padOn) {
        _ce.subVectors(GAME.target.pos, _co).normalize();
        // Clamp extreme behind-seat angle slightly so cockpit view stays natural
        if (_ce.dot(p.dir) < -0.82) _ce.lerp(p.up, 0.35).normalize();
        if (!this.padInit || dt <= 0) { this.padDir.copy(_ce); this.padInit = true; }
        else this.padDir.lerp(_ce, 1 - Math.exp(-dt * 9.5)).normalize();
        _cd.copy(this.padDir);
      }
      _cl.copy(_co).addScaledVector(_cd, 140);
      this.focus.copy(_co).addScaledVector(_cd, 90);
      if (totalShake > 0) _co.addScaledVector(this.right, rand(-1, 1) * totalShake * 0.55).addScaledVector(this.upv, rand(-1, 1) * totalShake * 0.55);
      this.applyTransition(_co, _cl, p.up, wantFov, dt);
      camera.updateMatrixWorld();
      this.right.setFromMatrixColumn(camera.matrixWorld, 0); this.upv.setFromMatrixColumn(camera.matrixWorld, 1);
      this.chaseInit = false;
      return;
    }

    if (mode === 'tactical') {
      const k = dt > 0 ? 1 - Math.exp(-dt * 6.5) : 1;
      this.heading = dt > 0 ? approachAngle(this.heading, ROUTE.heading, Math.abs(angleWrap(ROUTE.heading - this.heading)) * dt * 2.8 + 0.002) : ROUTE.heading;
      this.focus.lerp(p.pos, k);
      const dist = 115 * (100 / Math.max(40, CFG.zoom));
      const th = this.heading + Math.PI, el = 34 * DEG;
      _co.set(Math.sin(th) * Math.cos(el), Math.sin(el), Math.cos(th) * Math.cos(el)).multiplyScalar(dist).add(this.focus);
      _co.y = Math.max(_co.y, TERRAIN.height(_co.x, _co.z) + 8);
      this.applyTransition(_co, this.focus, UP, 40, dt);
      camera.updateMatrixWorld();
      this.right.setFromMatrixColumn(camera.matrixWorld, 0); this.upv.setFromMatrixColumn(camera.matrixWorld, 1);
      this.chaseInit = false;
      return;
    }

    if (mode === 'cinematic') {
      // Cinematic camera strictly locked onto OUR aircraft (smooth sweeping angles, never jumps to AI wingmen)
      const k = dt > 0 ? 1 - Math.exp(-dt * 7.5) : 1;
      this.focus.lerp(p.pos, k);
      this.heading = dt > 0 ? approachAngle(this.heading, ROUTE.heading, Math.abs(angleWrap(ROUTE.heading - this.heading)) * dt * 2.0 + 0.002) : ROUTE.heading;
      this.shotT -= dt;
      this.drift += this.shot.drift * dt;
      if (this.shotT <= 0) this.nextShot();
      const tg = this.target(), ck = dt > 0 ? 1 - Math.exp(-dt * 1.4) : 1;
      this.cur.az += angleWrap((tg.az - this.cur.az) * DEG) / DEG * ck;
      this.cur.el = lerp(this.cur.el, clamp(tg.el, 8, 56), ck);
      this.cur.dist = lerp(this.cur.dist, clamp(tg.dist * 0.65, 58, 125), ck);
      const dist = this.cur.dist * (100 / Math.max(40, CFG.zoom));
      const th = this.heading + this.cur.az * DEG, el = clamp(this.cur.el, 6, 75) * DEG;
      _co.set(Math.sin(th) * Math.cos(el), Math.sin(el), Math.cos(th) * Math.cos(el)).multiplyScalar(dist).add(this.focus);
      _co.y = Math.max(_co.y, TERRAIN.height(_co.x, _co.z) + 6);
      this.applyTransition(_co, this.focus, UP, 44, dt);
      camera.updateMatrixWorld();
      this.right.setFromMatrixColumn(camera.matrixWorld, 0); this.upv.setFromMatrixColumn(camera.matrixWorld, 1);
      this.chaseInit = false;
      return;
    }

    // Chase / Close camera — blends aimDir with true velocity so high-AoA pitching & banking feels weighty & visible!
    const isClose = mode === 'close';
    const isMouseExp = GAME.ctrlMode === 'mouse_expert';
    const zoomK = 100 / Math.max(50, CFG.zoom);
    const backD = (isClose ? 11.2 : 34) * zoomK;
    const upD = (isClose ? 3.25 : 9.0) * zoomK;
    const wantFov = (isClose ? 46 : 48) + speedFov;

    _cv.copy(p.vel);
    if (_cv.lengthSq() > 1) _cv.normalize(); else _cv.copy(p.dir);

    if (isMouseExp) {
      // Mouse Expert: camera follows aimDir + velocity lag AND aircraft's exact roll/up (no horizon auto-leveling)
      _cd.copy(GAME.aimDir).multiplyScalar(0.72).addScaledVector(_cv, 0.28).normalize();
      _cu.copy(p.up).normalize();
    } else {
      // War Thunder Arcade: STRICT level world horizon — world NEVER rolls or tilts with the aircraft!
      _cd.copy(GAME.aimDir).multiplyScalar(0.78).addScaledVector(_cv, 0.22).normalize();
      if (Math.abs(_cd.y) > 0.96) {
        const sgn = _cd.y < 0 ? -1 : 1;
        const hl = Math.hypot(_cd.x, _cd.z);
        const sc = Math.sqrt(1 - 0.96 * 0.96) / Math.max(1e-4, hl);
        _cd.set(_cd.x * sc, sgn * 0.96, _cd.z * sc);
      }
      _cu.copy(UP);
    }
    if (hasFreeOff) {
      // Free Look (Hold Alt): true spherical 360° inspection orbit locked directly onto the aircraft!
      const fb = clamp(this.freeBlend, 0, 1);
      // Build strictly orthonormal basis (_cf = forward in orbit plane, _ce = right, _cu = up)
      _ce.crossVectors(_cd, _cu);
      if (_ce.lengthSq() < 1e-4) _ce.set(1, 0, 0); else _ce.normalize();
      _cf.crossVectors(_cu, _ce).normalize();

      const rawDist = Math.hypot(backD, upD);
      const inspectDist = (isClose ? rawDist : rawDist * 0.68) * (GAME.freeZoom || 1);
      const orbitDist = lerp(rawDist, Math.max(8.5, inspectDist), fb);
      const baseEl = Math.atan2(upD, backD);
      const el = clamp(baseEl - this.lookPitch, -1.24, 1.32);
      const cy = Math.cos(this.lookYaw), sy = Math.sin(this.lookYaw);
      const cp = Math.cos(el), sp = Math.sin(el);

      // Rotate horizontal orbit axis around _cu (360° seamless orbit around the aircraft)
      const fx = _cf.x * cy - _ce.x * sy;
      const fy = _cf.y * cy - _ce.y * sy;
      const fz = _cf.z * cy - _ce.z * sy;
      _co.set(
        p.pos.x - fx * (orbitDist * cp) + _cu.x * (orbitDist * sp),
        p.pos.y - fy * (orbitDist * cp) + _cu.y * (orbitDist * sp),
        p.pos.z - fz * (orbitDist * cp) + _cu.z * (orbitDist * sp)
      );
      // Look squarely AT the aircraft center (smoothly blending from normal chase look on enter/exit!)
      const lookFwd = 130 * (1 - fb) * (1 - fb);
      const lookUp  = lerp(isClose ? 1.35 : 1.85, 0.25, fb);
      _cl.set(
        p.pos.x + _cd.x * lookFwd + _cu.x * lookUp,
        p.pos.y + _cd.y * lookFwd + _cu.y * lookUp,
        p.pos.z + _cd.z * lookFwd + _cu.z * lookUp
      );
    } else if (padOn) {
      // Padlock Camera (V): frame our jet in foreground while smoothly tracking target across the sky!
      _ce.subVectors(GAME.target.pos, p.pos);
      if (_ce.lengthSq() > 1) _ce.normalize(); else _ce.copy(_cd);
      if (!this.padInit || dt <= 0) { this.padDir.copy(_ce); this.padInit = true; }
      else this.padDir.lerp(_ce, 1 - Math.exp(-dt * 8.5)).normalize();
      const padDist = Math.max(13.5, backD * 1.08);
      _co.copy(p.pos).addScaledVector(this.padDir, -padDist).addScaledVector(UP, upD * 0.92);
      _cl.copy(p.pos).addScaledVector(this.padDir, 95);
      _cu.copy(UP);
    } else {
      _co.copy(p.pos).addScaledVector(_cd, -backD).addScaledVector(_cu, upD);
      _cl.copy(p.pos).addScaledVector(_cd, 130).addScaledVector(_cu, isClose ? 1.35 : 1.85);
    }

    if (!this.chaseInit || dt <= 0) {
      this.chasePos.copy(_co);
      this.chaseLook.copy(_cl);
      this.chaseUp.copy(_cu);
      this.chaseInit = true;
    } else {
      if (hasFreeOff) {
        // Carry chasePos & chaseLook with aircraft velocity so 360° orbit stays rock-solid centered at Mach 2+
        this.chasePos.addScaledVector(p.vel, dt);
        this.chaseLook.addScaledVector(p.vel, dt);
      }
      const kp = 1 - Math.exp(-dt * (hasFreeOff ? 24.0 : 12.5));
      const kl = 1 - Math.exp(-dt * (hasFreeOff ? 28.0 : 17.0));
      const ku = 1 - Math.exp(-dt * (isMouseExp ? 11.5 : 6.5));
      this.chasePos.lerp(_co, kp);
      this.chaseLook.lerp(_cl, kl);
      if (!isMouseExp) this.chaseUp.copy(UP);
      else if (this.chaseUp.dot(_cu) < -0.95) this.chaseUp.copy(_cu);
      else this.chaseUp.lerp(_cu, ku).normalize();
    }

    _co.copy(this.chasePos);
    _co.y = Math.max(_co.y, TERRAIN.height(_co.x, _co.z) + 2.2);
    if (totalShake > 0) {
      _co.addScaledVector(this.right, rand(-1, 1) * totalShake * 1.45);
      _co.addScaledVector(this.upv, rand(-1, 1) * totalShake * 1.45);
    }
    this.focus.copy(p.pos).addScaledVector(GAME.aimDir, 45);
    this.applyTransition(_co, this.chaseLook, this.chaseUp, wantFov, dt);
    camera.updateMatrixWorld();
    this.right.setFromMatrixColumn(camera.matrixWorld, 0); this.upv.setFromMatrixColumn(camera.matrixWorld, 1);
  },

  updateMenu(dt) {
    const p = SQUAD.planes[0];
    this.chaseInit = false;
    this.hero = p;

    // Gentle showcase camera right beside/behind our circling aircraft, framed in the open RIGHT side of the Menu!
    const h = Math.atan2(p.dir.x, p.dir.z);
    const orbitPhase = Math.sin(T * 0.16) * 18; // subtle breathing sweep
    const az = h + (152 + orbitPhase) * DEG;    // rear-side 3/4 view so transition to chase is short & stays on-screen!
    const el = (16 + Math.sin(T * 0.12) * 3.5) * DEG;
    const dist = 66 * (100 / Math.max(50, CFG.zoom));

    // Target camera position orbiting p
    _co.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(p.pos);
    _co.y = Math.max(_co.y, TERRAIN.height(_co.x, _co.z) + 12);

    // Offset look target slightly to camera's LEFT so the aircraft frames cleanly in the RIGHT half beside the menu panel!
    _cd.subVectors(p.pos, _co).normalize();
    _ce.crossVectors(_cd, UP);
    if (_ce.lengthSq() < 1e-4) _ce.set(1, 0, 0); else _ce.normalize();
    const wideShift = clamp(camera.aspect * 6.5, 4, 13);
    _cl.copy(p.pos).addScaledVector(_ce, -wideShift).addScaledVector(p.dir, 4);

    if (!this.ready || dt <= 0) {
      this.focus.copy(_cl);
      this.focusV.set(0, 0, 0);
      this.heading = h;
      this.ready = true;
      this.applyTransition(_co, this.focus, UP, 42, 0);
    } else {
      const kf = 1 - Math.exp(-dt * 7.5);
      this.focus.lerp(_cl, kf);
      this.heading = approachAngle(this.heading, h, Math.abs(angleWrap(h - this.heading)) * dt * 2.5 + 0.002);
      if (this.transDur > 0) {
        this.applyTransition(_co, this.focus, UP, 42, dt);
      } else {
        const kp = 1 - Math.exp(-dt * 6.5);
        camera.position.lerp(_co, kp);
        camera.position.y = Math.max(camera.position.y, TERRAIN.height(camera.position.x, camera.position.z) + 10);
        this.setFov(42, dt);
        camera.up.lerp(UP, 1 - Math.exp(-dt * 6)).normalize();
        camera.lookAt(this.focus);
      }
    }
    camera.updateMatrixWorld();
    this.right.setFromMatrixColumn(camera.matrixWorld, 0);
    this.upv.setFromMatrixColumn(camera.matrixWorld, 1);
  },

  update(dt) {
    if (typeof GAME !== 'undefined' && GAME.state === 'play') {
      this.updateGame(dt);
      return;
    }
    if (typeof GAME !== 'undefined' && GAME.state === 'menu') {
      this.updateMenu(dt);
      return;
    }
    this.chaseInit = false;

    SQUAD.centroid(_cf);
    this.combatK += ((SQUAD.engaged && !SQUAD.alert ? 1 : 0) - this.combatK) * Math.min(1, dt * 0.4);
    if (!this.hero) this.pickHero();
    const h = this.hero, t = h.target;
    _ce.copy(t && t.alive && t.pos.distanceTo(h.pos) < 320 ? t.pos : h.pos);
    if (!this.ready) { this.aux.copy(_ce); this.focus.copy(_cf); this.focusV.set(0, 0, 0); this.heading = ROUTE.heading; this.cur = Object.assign({}, this.target()); this.ready = true; }
    this.aux.lerp(_ce, 1 - Math.exp(-dt * AUX_RATE));
    if (this.combatK > 0.001) _cf.lerp(_ce.copy(h.pos).lerp(this.aux, AUX_W), this.combatK);
    const b = this.boss(h), ek = 1 - Math.exp(-dt * 0.6);
    if (b) { this.bossP.copy(b.pos); if (b.ground) this.bossP.y += 6; this.bossW += ((!b.alive || b.hp - b.incoming <= 1 ? KILL_W : BOSS_W) - this.bossW) * ek; }
    else if (this.bossK < 0.01) this.bossW = BOSS_W;
    this.bossK += ((b ? 1 : 0) - this.bossK) * ek;
    if (this.bossK > 0.001) _cf.lerp(this.bossP, this.bossW * this.bossK * this.combatK);
    smoothDamp(this.focus, _cf, this.focusV, FOCUS_T, dt);
    this.heading = approachAngle(this.heading, ROUTE.heading, Math.abs(angleWrap(ROUTE.heading - this.heading)) * dt * 0.4 + 0.0005);
    if (CFG.camMode !== 'fixed') { this.shotT -= dt; this.drift += this.shot.drift * dt; if (this.shotT <= 0) this.nextShot(); }
    else if ((this.heroT -= dt) <= 0) { this.heroT = CFG.shotLen * rand(0.8, 1.2); this.pickHero(); }
    const tg = this.target(), k = 1 - Math.exp(-dt * 0.45);
    this.cur.az += angleWrap((tg.az - this.cur.az) * DEG) / DEG * k; this.cur.el = lerp(this.cur.el, tg.el, k); this.cur.dist = lerp(this.cur.dist, tg.dist, k);
    const far = Math.max(h.pos.distanceTo(this.focus), this.bossP.distanceTo(this.focus) * this.bossK);
    const want = clamp(far / (HERO_FIT * this.baseDist()), 1, HERO_BACK) * this.combatK + (1 - this.combatK);
    this.back += (want - this.back) * (1 - Math.exp(-dt * (want > this.back ? 0.8 : 0.25)));
    this.place(dt);
  },
  boss(h) {
    for (const e of ENEMIES.list) if (e.ty.boss && (e.alive || e.downed) && e.pos.distanceTo(h.pos) < BOSS_R * (e.alive ? 1 : 1.5)) return e;
    return null;
  },
  baseDist() { return this.cur.dist * (100 / Math.max(10, CFG.zoom)) * (1 + this.combatK * 0.3) * Math.max(1, FIT_ASPECT / Math.max(0.2, camera.aspect)); },
  place(dt) {
    const dist = this.baseDist() * this.back;
    const th = this.heading + this.cur.az * DEG, el = clamp(this.cur.el, 3, 85) * DEG;
    _co.set(Math.sin(th) * Math.cos(el), Math.sin(el), Math.cos(th) * Math.cos(el)).multiplyScalar(dist).add(this.focus);
    _co.y = Math.max(_co.y, TERRAIN.height(_co.x, _co.z) + 6);
    this.applyTransition(_co, this.focus, UP, 40, dt || 0);
    camera.updateMatrixWorld();
    this.right.setFromMatrixColumn(camera.matrixWorld, 0); this.upv.setFromMatrixColumn(camera.matrixWorld, 1);
  },
  distTo(p) { return camera.position.distanceTo(p); },
  onScreen(p, m) { _cs.copy(p).project(camera); return _cs.z < 1 && Math.abs(_cs.x) < 1 - (m || 0) && Math.abs(_cs.y) < 1 - (m || 0); },
  shift(dx, dz) {
    this.focus.x -= dx; this.focus.z -= dz; this.aux.x -= dx; this.aux.z -= dz; this.bossP.x -= dx; this.bossP.z -= dz;
    this.chasePos.x -= dx; this.chasePos.z -= dz; this.chaseLook.x -= dx; this.chaseLook.z -= dz;
    this.transPos.x -= dx; this.transPos.z -= dz; this.transLook.x -= dx; this.transLook.z -= dz;
    camera.position.x -= dx; camera.position.z -= dz;
    camera.updateMatrixWorld(true);
  }
};
