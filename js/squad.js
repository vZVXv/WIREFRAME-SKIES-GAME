'use strict';
/* ===== The flight: route, formation, combat behaviour (+ player lead hook) ===== */
const CRUISE = 24;
const SAME_SEA_T = 60, SAME_LAND_T = 150, SCOUT_R = 3000;
const ROUTE_CLEAR = 35;
const MOPUP_T = 14, MOPUP_R = 450;
const NOAIM_T = 3, ATTACK_AGL = 75;
const ANCHOR_R = 700, AREA_R = 250;
const FORMATIONS = {
  finger:  [[0, 0, 0], [-9, 0, -7], [9, 0, -7], [18, 0, -14]],
  diamond: [[0, 0, 0], [-9, -1, -7], [9, -1, -7], [0, -2, -14]],
  echelon: [[0, 0, 0], [9, 0, -7], [18, 0, -14], [27, 0, -21]],
  abreast: [[0, 0, 0], [-12, 0, -1], [12, 0, -1], [24, 0, -2]],
  trail:   [[0, 0, 0], [0, -1.5, -12], [0, -3, -24], [0, -4.5, -36]]
};
const COMBAT_SPREAD = [[0, 0, 0], [-12, -1, -9], [36, 2, -5], [48, 1, -14]];
const ROUTE = {
  pos: new V3(0, 70, 0), heading: 0, tgtHeading: 0, alt: 70, tgtAlt: 70, speed: CRUISE, turnT: 25, altT: 12,
  fwd: new V3(0, 0, 1), right: new V3(-1, 0, 0), combat: false, overLand: false, sameT: 0, scouted: false, clearT: 0, ground: 0,
  get cruise() { return CRUISE * CFG.speed / 100; },
  syncToPlane(p) {
    this.pos.copy(p.pos);
    this.alt = this.tgtAlt = p.pos.y;
    this.speed = p.speed;
    if (p.dir.x * p.dir.x + p.dir.z * p.dir.z > 0.0025) this.heading = this.tgtHeading = Math.atan2(p.dir.x, p.dir.z);
    this.fwd.set(Math.sin(this.heading), 0, Math.cos(this.heading));
    this.right.set(-Math.cos(this.heading), 0, Math.sin(this.heading));
  },
  update(dt) {
    this.turnT -= dt; this.altT -= dt;
    const over = TERRAIN.land(this.pos.x, this.pos.z) > 0;
    if (over !== this.overLand) { this.overLand = over; this.sameT = 0; this.scouted = false; } else this.sameT += dt;
    if (!this.scouted && this.sameT > (over ? SAME_LAND_T : SAME_SEA_T)) { this.scouted = true; this.turnT = Math.min(this.turnT, 0); }
    if (this.turnT <= 0) {
      this.turnT = rand(18, 50);
      const coast = this.scouted && this.sameT > 1 ? this.scout(!over) : null;
      this.tgtHeading = coast != null ? coast : this.heading + (Math.random() < 0.5 ? -1 : 1) * rand(15, 75) * DEG;
    }
    if (this.altT <= 0) { this.altT = rand(10, 30); this.tgtAlt = rand(38, 140); }
    this.heading = approachAngle(this.heading, this.tgtHeading, 0.06 * dt);
    if ((this.clearT -= dt) <= 0) {
      this.clearT = 0.5; this.ground = 0;
      for (let d = 0; d <= 600; d += 100) this.ground = Math.max(this.ground, TERRAIN.height(this.pos.x + this.fwd.x * d, this.pos.z + this.fwd.z * d));
    }
    const g = this.ground;
    const want = Math.max(this.tgtAlt, g + ROUTE_CLEAR);
    this.alt += clamp(want - this.alt, -3.5 * dt, (this.alt < g + ROUTE_CLEAR ? 10 : 3.5) * dt);
    let slow = false;
    if (this.combat && SQUAD.foes) { _ra.subVectors(SQUAD.anchor, this.pos).setY(0); if (_ra.length() > 120) this.tgtHeading = Math.atan2(_ra.x, _ra.z); slow = _ra.dot(this.fwd) < 80; }
    const sp = this.combat ? this.cruise * (slow ? 0.2 : 0.45) : this.cruise * (SQUAD.alert ? 1.15 : 1); this.speed += clamp(sp - this.speed, -6 * dt, 4 * dt);
    this.fwd.set(Math.sin(this.heading), 0, Math.cos(this.heading)); this.right.set(-Math.cos(this.heading), 0, Math.sin(this.heading));
    this.pos.addScaledVector(this.fwd, this.speed * dt); this.pos.y = this.alt;
  },
  scout(wantLand) {
    let best = null, bd = Infinity;
    for (let a = -90; a <= 90; a += 15) {
      const h = this.heading + a * DEG, sx = Math.sin(h), sz = Math.cos(h);
      for (let d = 150; d <= SCOUT_R && d < bd; d += 150)
        if ((TERRAIN.land(this.pos.x + sx * d, this.pos.z + sz * d) > 0) === wantLand) { if (d + Math.abs(a) < bd) { bd = d + Math.abs(a); best = h; } break; }
    }
    return best;
  },
  slot(o, out) { return out.copy(this.pos).addScaledVector(this.right, o[0]).addScaledVector(this.fwd, o[2]).setY(this.pos.y + o[1]); },
  shift(dx, dz) { this.pos.x -= dx; this.pos.z -= dz; }
};

const _sl = new V3(), _tg = new V3(), _D = new V3(), _c = new V3(), _lp = new V3(), _fp = new V3(), _gv = new V3(), _ra = new V3();
const isPlayerOn = () => typeof GAME !== 'undefined' && GAME.state === 'play';
const isMenuOn   = () => typeof GAME !== 'undefined' && GAME.state === 'menu';

const SQUAD_ORDERS = {
  attack: 'АТАКА ЦЕЛИ',
  cover:  'ПРИКРЫТИЕ',
  free:   'СВОБ. ОХОТА',
  ground: 'ПО НАЗЕМНЫМ',
  escort: 'БОЕВОЙ СТРОЙ',
  form:   'ТОЛЬКО СТРОЙ'
};
const SQUAD_FORMATIONS = {
  finger:  'КЛИН',
  diamond: 'РОМБ',
  echelon: 'ПЕЛЕНГ',
  abreast: 'ФРОНТ',
  trail:   'КОЛОННА'
};
const SQUAD = {
  planes: [], form: 'finger', formLocked: false, formT: 60, stuntT: 40, fireRR: 0, wasArmed: false, shots: 0, mopT: 0, anchor: new V3(), foes: 0, alert: false,
  order: 'free', menuCenter: new V3(), menuAng: 0, menuInit: false,
  resetMenuOrbit(p0) {
    const p = p0 || this.planes[0];
    if (!p) return;
    // Place orbit center to the right of p0 so p0 seamlessly continues into a graceful right-hand circle
    const h = Math.atan2(p.dir.x, p.dir.z);
    const R = 128;
    const rx = -Math.cos(h), rz = Math.sin(h);
    this.menuCenter.set(p.pos.x + rx * R, p.pos.y, p.pos.z + rz * R);
    this.menuAng = Math.atan2(p.pos.x - this.menuCenter.x, p.pos.z - this.menuCenter.z);
    this.menuInit = true;
    p.man = null; p.target = null; p.mode = 'form';
  },
  flyMenuOrbit(p, dt) {
    const R = 128;
    if (!this.menuInit) this.resetMenuOrbit(p);
    // Gentle clockwise orbit at safe altitude so player's jet is ALWAYS circling right in front of the menu
    const cruiseSpd = Math.max(24, CRUISE * CFG.speed / 100);
    p.tgtSpeed = cruiseSpd;
    p.man = null; p.mode = 'form'; p.target = null;
    this.menuAng -= (cruiseSpd / R) * dt;
    const leadAng = this.menuAng - 0.34;
    const tx = this.menuCenter.x + Math.sin(leadAng) * R;
    const tz = this.menuCenter.z + Math.cos(leadAng) * R;
    // Keep altitude comfortably above water & any mountain peaks along the orbit!
    let maxG = TERRAIN.height(p.pos.x, p.pos.z);
    for (const step of [0.18, 0.40, 0.70]) {
      const a = this.menuAng - step;
      maxG = Math.max(maxG, TERRAIN.height(this.menuCenter.x + Math.sin(a) * R, this.menuCenter.z + Math.cos(a) * R));
    }
    const wantAlt = clamp(Math.max(115, maxG + 78), 115, CEIL - 45);
    _D.set(tx - p.pos.x, clamp((wantAlt - p.pos.y) * 0.45, -18, 28), tz - p.pos.z).normalize();
    _D.y = clamp(_D.y, -0.22, 0.32);
    _D.normalize();
    p.rateMul = 1.25;
    p.steer(_D, dt);
    p.move(dt);
    p.vel.copy(p.dir).multiplyScalar(p.speed);
    p.trail.update(dt, p.pos, true);
    this.flares(p, dt);
  },
  setFormation(fmt) {
    if (!FORMATIONS[fmt]) return;
    this.form = fmt;
    this.formLocked = true;
    this.formT = 9999;
  },
  findTailThreat(p0) {
    let best = null, bd = Infinity;
    for (const e of ENEMIES.list) {
      if (!e.alive || !e.plane) continue;
      if (e.tailGunT > 0 && e.target === p0) {
        const d = e.pos.distanceTo(p0.pos);
        if (d < bd) { bd = d; best = e; }
      }
    }
    if (best) return best;
    // Secondary check: fast enemy fighter closing right behind player's 6 o'clock
    for (const e of ENEMIES.list) {
      if (!e.alive || !e.plane || e.ty.boss) continue;
      const d = e.pos.distanceTo(p0.pos);
      if (d > 240) continue;
      _tg.subVectors(p0.pos, e.pos).normalize();
      if (_tg.dot(p0.dir) > 0.22 && e.plane.dir.dot(_tg) > 0.65 && d < bd) {
        bd = d; best = e;
      }
    }
    return best;
  },
  setOrder(ord) {
    if (!SQUAD_ORDERS[ord]) return;
    this.order = ord;
    const p0 = this.planes[0];
    const tailThreat = ord === 'cover' ? this.findTailThreat(p0) : null;
    for (let i = 1; i < this.planes.length; i++) {
      const p = this.planes[i];
      if (ord === 'form' || ord === 'escort') {
        this.release(p); p.mode = 'rejoin'; p.man = null;
      } else if (ord === 'attack') {
        this.release(p);
        if (typeof GAME !== 'undefined' && GAME.target && GAME.target.alive) {
          p.target = GAME.target; GAME.target.chasers++;
          p.mode = 'engage'; p.modeT = 28; p.ready = 0; p.noAim = 0; p.extendT = 0;
        } else {
          p.mode = 'reposition'; p.modeT = 0.2;
        }
      } else if (ord === 'cover' && tailThreat) {
        this.release(p);
        p.man = null;
        p.target = tailThreat; tailThreat.chasers++;
        p.mode = 'engage'; p.modeT = 24; p.ready = 0.2; p.noAim = 0; p.extendT = 0;
      } else {
        this.release(p); p.mode = 'reposition'; p.modeT = 0.15;
      }
    }
  },
  get engaged() { return AUD.armed || this.mopT > 0; },
  get firing() { return AUD.fighting || this.mopT > 0; },
  build(scene) {
    for (let i = 0; i < 4; i++) {
      const p = new Plane({ speed: CRUISE, turnRate: 0.5, rollRate: 2.6 });
      p.idx = i; p.alive = true; p.mode = 'form'; p.target = null; p.modeT = 0; p.cd = rand(0, 1); p.ready = 0; p.evadeAt = -1; p.flareT = 0; p.inAB = false; p.gunCd = 0;
      p.vel = new V3(); p.last = null; p.lastGen = 0;
      p.label = makeLabel(); scene.add(p.label);
      p.trail = new Trail(scene, PAL.friend);
      ROUTE.slot(FORMATIONS.finger[i], _sl); p.place(_sl, ROUTE.heading, 0); p.trail.reset(p.pos);
      this.planes.push(p);
    }
    this.anchor.copy(ROUTE.pos);
    this.relabel();
  },
  relabel() { this.planes.forEach((p, i) => setLabel(p.label, `${CFG.squad} ${i + 1}`, cssOf(PAL.friend))); },
  recolor() { for (const p of this.planes) p.trail.recolor(PAL.friend); this.relabel(); },
  centroid(out) { out.set(0, 0, 0); for (const p of this.planes) out.add(p.pos); return out.multiplyScalar(1 / this.planes.length); },

  update(dt) {
    const playerMode = isPlayerOn();
    const menuMode = isMenuOn();
    const armed = AUD.armed;
    if (armed && !this.wasArmed) { if (this.mopT > 0) this.resume(); else this.alertAll(); }
    if (!armed && this.wasArmed) this.startMopUp();
    this.wasArmed = armed;
    if (this.mopT > 0 && ((this.mopT -= dt) <= 0 || !ENEMIES.list.some(e => e.alive && e.mop))) this.endMopUp();
    if (this.alert && ENEMIES.list.some(e => e.alive && e.t >= APPEAR_T * 0.6)) this.contact();
    this.updateAnchor(dt);
    const engaged = this.engaged, fighting = engaged && !this.alert; ROUTE.combat = fighting;

    if (playerMode) {
      const p0 = this.planes[0];
      p0.alive = GAME.alive;
      if (GAME.alive) {
        GAME.controlPlane(p0, dt);
        ROUTE.syncToPlane(p0);
        p0.trail.update(dt, p0.pos, GAME.camMode !== 'cockpit' || GAME.ordCam.active);
        this.flares(p0, dt);
      } else {
        p0.trail.line.visible = false;
      }
    } else if (menuMode) {
      const p0 = this.planes[0];
      p0.alive = true;
      this.flyMenuOrbit(p0, dt);
      ROUTE.syncToPlane(p0);
      if (!engaged) this.peace(dt);
    } else {
      this.menuInit = false;
      this.planes[0].alive = true;
      ROUTE.update(dt);
      if (!engaged) this.peace(dt);
    }

    for (let i = (playerMode || menuMode) ? 1 : 0; i < this.planes.length; i++) {
      const p = this.planes[i];
      if (playerMode && this.order === 'form') {
        this.keepSlot(p, dt);
      } else if (playerMode && this.order === 'escort') {
        this.escortFormation(p, dt);
      } else if (fighting && p.mode !== 'form') {
        this.fight(p, dt);
      } else if (playerMode && fighting && this.order !== 'form' && this.order !== 'escort') {
        p.mode = 'reposition'; p.modeT = 0.2;
        this.fight(p, dt);
      } else {
        this.keepSlot(p, dt);
      }
      p.steer(_D, dt); p.move(dt);
      p.vel.copy(p.dir).multiplyScalar(p.speed);
      p.trail.update(dt, p.pos, true);
      this.flares(p, dt);
    }
  },
  peace(dt) {
    this.formT -= dt;
    if (this.formT <= 0) { this.formT = rand(45, 110); this.form = pick(Object.keys(FORMATIONS).filter(k => k !== this.form)); }
    if (CFG.maneuvers > 0) {
      this.stuntT -= dt * CFG.maneuvers / 5;
      if (this.stuntT <= 0) {
        this.stuntT = rand(30, 70);
        const free = this.planes.filter(p => !p.maneuvering && p.mode === 'form');
        if (free.length === 4 && Math.random() < 0.3) { const s = Math.random() < 0.5 ? 1 : -1; for (const p of free) p.maneuver('aileron', MANEUVERS.aileron.segs(p.speed, s)); }
        else if (free.length) tryManeuver(pick(free), Math.random() < 0.8 ? ['aileron', 'barrel'] : ['loop', 'barrel']);
      }
    }
  },
  keepSlot(p, dt) {
    const useSpread = !isPlayerOn() && this.alert;
    const far = this.follow(p, ROUTE.slot((useSpread ? COMBAT_SPREAD : FORMATIONS[this.form])[p.idx], _sl), ROUTE.fwd, ROUTE.speed);
    p.rateMul = far > 40 ? 1.6 : 1;
    if (p.mode !== 'form' && far < 25) p.mode = 'form';
  },
  /* БОЕВОЙ СТРОЙ: wingmen hold the selected formation tightly beside the player and engage enemies passing in range */
  escortFormation(p, dt) {
    p.cd -= dt;
    p.gunCd = Math.max(0, (p.gunCd || 0) - dt);
    if (p.evadeAt > 0 && T >= p.evadeAt) {
      p.evadeAt = -1; p.flareT = 1.3;
      if (MANEUVERS.breakTurn.need(p)) p.maneuver('breakTurn', MANEUVERS.breakTurn.segs(p.speed, Math.random() < 0.5 ? 1 : -1));
    }
    this.keepSlot(p, dt);
    if (!this.firing || p.maneuvering) return;

    const p0 = this.planes[0];
    // Pick best target within formation engagement envelope (prioritize tail threats & player's locked target)
    let best = null, bestS = Infinity;
    for (const e of ENEMIES.list) {
      if (!e.alive || e.hp - e.incoming <= 0) continue;
      const d = p.pos.distanceTo(e.pos);
      if (d < 22 || d > 290) continue;
      _tg.subVectors(e.pos, p.pos).normalize();
      const dot = p.dir.dot(_tg);
      const isTail = e.tailGunT > 0 && e.target === p0;
      if (!isTail && dot < 0.42) continue;
      let s = d + (1 - dot) * 140;
      if (isTail) s -= 600;
      else if (typeof GAME !== 'undefined' && GAME.target === e) s -= 180;
      if (s < bestS) { bestS = s; best = e; }
    }
    if (!best) return;

    const dBest = p.pos.distanceTo(best.pos);
    _tg.subVectors(best.pos, p.pos).normalize();
    const aim = p.dir.dot(_tg);
    if (p.cd <= 0 && dBest < 275 && aim > 0.48) {
      _fp.copy(p.pos).addScaledVector(p.dir, 3).addScaledVector(p.up, -0.6);
      const isTail = best.tailGunT > 0 && best.target === p0;
      const m = MISSILES.fire({
        p: _fp, d: _tg, speed: p.speed + 12, target: best, hit: true,
        maxSpeed: 98, turn: 5.2, accel: 76, burnTime: 2.9, maxLife: 7.5,
        coverWing: isTail ? (p.idx + 1) : 0,
        onHit: () => { best.incoming = Math.max(0, best.incoming - 1); ENEMIES.damage(best, 1); }
      });
      if (m) {
        p.cd = rand(2.2, 3.6);
        best.incoming++; this.shots++; p.last = best; p.lastGen = best.gen;
        GLOW.spawn(_fp, { c: PAL.missile, s: 3, life: 0.25 });
      }
    } else if (!best.ground && p.gunCd <= 0 && dBest < 120 && aim > 0.88) {
      p.gunCd = rand(0.42, 0.72);
      const prevT = p.target;
      p.target = best;
      this.guns(p, false);
      p.target = prevT;
    }
  },
  follow(p, at, fwd, speed) {
    const err = _tg.subVectors(at, p.pos), along = err.dot(fwd), far = err.length();
    _D.copy(fwd).multiplyScalar(Math.max(speed, 10) * 1.3).add(err);
    if (far > 120) _D.copy(err);
    _D.normalize(); _D.y = clamp(_D.y, -0.5, 0.5); _D.normalize();
    if (isPlayerOn()) {
      p.accel = far > 55 ? 24 : 18;
      p.tgtSpeed = clamp(speed + along * 0.72, Math.max(18, speed - 10), Math.max(speed + 24, 86));
      p.inAB = p.tgtSpeed > 44;
    } else {
      p.accel = 9;
      p.tgtSpeed = clamp(speed + along * 0.6, speed - 8, speed + 16);
      p.inAB = false;
    }
    return far;
  },
  updateAnchor(dt) {
    if (isPlayerOn()) _c.copy(this.planes[0].pos); else this.centroid(_c);
    _tg.set(0, 0, 0);
    let w = 0, n = 0;
    for (const e of ENEMIES.list) {
      if (!e.alive || (this.mopT > 0 && !e.mop)) continue;
      const d = e.pos.distanceTo(_c); if (d > ANCHOR_R) continue;
      const k = 1 / (1 + d / 150); _tg.addScaledVector(e.pos, k); w += k; n++;
    }
    this.foes = n;
    if (n) _tg.multiplyScalar(1 / w); else _tg.copy(ROUTE.pos).addScaledVector(ROUTE.fwd, 120);
    this.anchor.lerp(_tg, 1 - Math.exp(-dt / 1.5));
  },
  mate(p) { return this.planes[p.idx ^ 1]; },
  isWing(p) { return p.idx % 2 === 1; },
  onTail(p, e) { for (const q of this.planes) if (q !== p && q.pos.distanceTo(e.pos) < 120) return true; return false; },
  started(p, e) { return p.last === e && p.lastGen === e.gen; },
  alertAll() {
    this.alert = true;
    const start = isPlayerOn() ? 1 : 0;
    for (let i = start; i < this.planes.length; i++) { const p = this.planes[i]; this.release(p); if (p.mode !== 'form') p.mode = 'rejoin'; }
  },
  contact() {
    this.alert = false;
    this.centroid(_c); _tg.set(0, 0, 0); let w = 0;
    for (const e of ENEMIES.list) if (e.alive) { const k = 1 / (1 + e.pos.distanceTo(_c) / 150); _tg.addScaledVector(e.pos, k); w += k; }
    if (w > 0) _tg.multiplyScalar(1 / w);
    const playerMode = isPlayerOn();
    for (let i = playerMode ? 1 : 0; i < this.planes.length; i++) {
      const p = this.planes[i];
      p.mode = 'reposition'; p.modeT = this.isWing(p) ? rand(0.6, 1.1) : rand(0.3, 0.8);
    }
    for (const lead of this.planes) {
      if (this.isWing(lead) || (playerMode && lead.idx === 0)) continue;
      const wing = this.mate(lead);
      _lp.subVectors(_tg, lead.pos).normalize();
      if (lead.dir.dot(_lp) > -0.2 || lead.maneuvering || wing.maneuvering || !MANEUVERS.breakTurn.need(lead) || !MANEUVERS.breakTurn.need(wing)) continue;
      _gv.crossVectors(lead.up, lead.dir);
      const s = _gv.dot(_lp) > 0 ? -1 : 1;
      for (const p of [lead, wing]) p.maneuver('breakTurn', MANEUVERS.breakTurn.segs(p.speed, s));
    }
  },
  startMopUp() {
    this.centroid(_c);
    for (const e of ENEMIES.list) {
      if (!e.alive) continue;
      e.mop = !this.alert && e.pos.distanceTo(_c) < MOPUP_R && CAM.onScreen(e.pos, 0.05);
      if (!e.mop) ENEMIES.retreat(e);
    }
    this.mopT = MOPUP_T;
    if (!ENEMIES.list.some(e => e.alive && e.mop)) this.endMopUp();
  },
  endMopUp() {
    this.mopT = 0;
    for (const e of ENEMIES.list) if (e.alive) ENEMIES.retreat(e);
    this.rejoin();
  },
  resume() { this.mopT = 0; for (const e of ENEMIES.list) e.mop = false; },
  rejoin() {
    if (!isPlayerOn()) {
      this.centroid(_c); _tg.set(0, 0, 0); for (const p of this.planes) _tg.add(p.dir);
      ROUTE.pos.copy(_c); ROUTE.heading = ROUTE.tgtHeading = Math.atan2(_tg.x, _tg.z);
      ROUTE.alt = ROUTE.tgtAlt = clamp(_c.y, 40, 140); ROUTE.speed = ROUTE.cruise * 0.7; ROUTE.turnT = rand(15, 30);
      ROUTE.pos.addScaledVector(_tg.setY(0).normalize(), -10);
    }
    for (let i = isPlayerOn() ? 1 : 0; i < this.planes.length; i++) {
      const p = this.planes[i]; this.release(p); p.mode = 'rejoin'; p.evadeAt = -1;
    }
    this.formT = rand(45, 110); this.alert = false;
  },
  pickTarget(p) {
    const playerMode = isPlayerOn(), ord = playerMode ? this.order : 'free';
    if (ord === 'form') return null;
    const p0 = this.planes[0];
    if (ord === 'attack' && typeof GAME !== 'undefined' && GAME.target && GAME.target.alive) {
      return GAME.target;
    }
    // In ПРИКРЫТИЕ (cover), an active tail-hunter on the player's six ALWAYS takes absolute #1 priority!
    if (ord === 'cover') {
      const tail = this.findTailThreat(p0);
      if (tail) return tail;
    }
    let best = null, bs = Infinity;
    const mop = this.mopT > 0, mate = this.mate(p), lead = this.isWing(p) ? mate : null;
    const lt = lead && (lead.mode === 'engage' || (playerMode && lead.idx === 0)) ? lead.target : null;
    for (const e of ENEMIES.list) {
      const isTail = playerMode && e.alive && e.tailGunT > 0 && e.target === p0;
      if (!e.alive || (!isTail && e.hp - e.incoming <= 0) || (mop && !e.mop)) continue;
      const dPlayer = e.pos.distanceTo(p0.pos);
      if (ord === 'cover' && !isTail && dPlayer > 420) continue;
      const d = p.pos.distanceTo(e.pos);
      _tg.subVectors(e.pos, p.pos).normalize();
      let s = d + (1 - p.dir.dot(_tg)) * 120 + Math.max(0, e.pos.distanceTo(this.anchor) - AREA_R) * 2 + Math.random() * 60;
      if (ord === 'cover') {
        s = dPlayer * 1.15 + d * 0.45 + (e.plane ? -220 : 180);
        if (e.target === p0) s -= 260;
        if (isTail) s -= 1000;
      } else if (ord === 'ground') {
        s += (e.ground || e.ty.cls === 'sea' || e.ty.boss) ? -420 : 320;
      } else if (lt) {
        s += e === lt ? (e.hp - e.incoming > 1 || e.plane ? -150 : 300) : e.chasers * 160 + e.pos.distanceTo(lt.pos) * 0.8;
      } else {
        s += e.chasers * 160 + (lead ? e.pos.distanceTo(lead.pos) * 0.5 : 0);
      }
      if (isTail) s -= 420;
      if (this.started(p, e) || this.started(mate, e)) s -= 200;
      if (e.hurt) s -= 180;
      if (mop) s += (e.hp - e.incoming - 1) * 400;
      s -= Math.min(e.t, 60) * 5;
      if (e.plane && e.mode === 'dogfight' && this.onTail(p, e)) s -= 120;
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  },
  fight(p, dt) {
    const playerMode = isPlayerOn();
    const isCoverOrd = playerMode && this.order === 'cover';
    const p0 = this.planes[0];
    p.cd -= dt; p.modeT -= dt;
    p.gunCd = Math.max(0, (p.gunCd || 0) - dt);
    p.rateMul = 1.9;
    p.accel = playerMode ? 18 : 9;
    p.inAB = false;

    if (p.evadeAt > 0 && T >= p.evadeAt) {
      p.evadeAt = -1; p.flareT = 1.3;
      if (MANEUVERS.breakTurn.need(p)) p.maneuver('breakTurn', MANEUVERS.breakTurn.segs(p.speed, Math.random() < 0.5 ? 1 : -1));
      if (p.mode === 'engage' && p.target) { p.ready = 0; p.noAim = -NOAIM_T; }
      else { p.mode = 'reposition'; p.modeT = rand(2.5, 4); this.release(p); }
    }

    // ---- ПРИКРЫТИЕ (Cover) Instant Tail-Rescue Interrupt! ----
    // Wingmen immediately drop any old target, ignite afterburner, and dive onto the bandit on your six!
    if (isCoverOrd && p.idx > 0 && GAME.alive) {
      const tailThreat = this.findTailThreat(p0);
      if (tailThreat && (!p.target || !p.target.alive || !(p.target.tailGunT > 0 && p.target.target === p0))) {
        if (p.target !== tailThreat) {
          this.release(p);
          p.target = tailThreat;
          tailThreat.chasers++;
          p.mode = 'engage';
          p.modeT = 22;
          p.ready = Math.max(p.ready || 0, 0.25);
          p.noAim = 0;
          p.extendT = 0;
          if (p.man && p.man.name !== 'breakTurn') p.man = null;
        }
      }
    }

    if (p.mode === 'rejoin') p.mode = 'reposition';
    const tgtIsActiveTail = playerMode && p.target && p.target.alive && p.target.tailGunT > 0 && p.target.target === p0;
    if (p.target && (!p.target.alive || (!tgtIsActiveTail && p.target.hp - p.target.incoming <= 0))) this.release(p);
    if (p.mode === 'engage' && !p.target) { p.mode = 'reposition'; p.modeT = isCoverOrd ? rand(0.15, 0.4) : rand(0.5, 1.5); }
    if (p.mode === 'reposition' && p.modeT <= 0 && !p.maneuvering) {
      const t = this.firing ? this.pickTarget(p) : null;
      if (t) { p.target = t; t.chasers++; p.mode = 'engage'; p.modeT = 25; p.ready = 0; p.noAim = 0; p.extendT = 0; }
      else p.modeT = isCoverOrd ? 0.45 : rand(1, 2);
    }
    if (p.mode === 'engage' && p.modeT <= 0) { this.release(p); p.mode = 'reposition'; p.modeT = isCoverOrd ? 0.25 : 1; }

    const t = p.target;
    const isCoverRescue = isCoverOrd && t && t.alive && (t.tailGunT > 0 || (t.plane && t.pos.distanceTo(p0.pos) < 250));

    // Dynamic high-speed wingman combat envelope (scales with player & afterburning rival speeds!)
    if (playerMode) {
      const p0Spd = Math.max(34, p0.speed || 34);
      const tSpd = (t && t.plane) ? (t.plane.speed || 40) : 38;
      if (isCoverRescue) {
        p.accel = 28;
        p.rateMul = 2.4;
        const dT = p.pos.distanceTo(t.pos);
        p.tgtSpeed = dT > 95
          ? clamp(Math.max(p0Spd + 18, tSpd + 16, 62), 48, 96)
          : clamp(Math.max(tSpd + 6, p0Spd + 6, 46), 40, 92);
        p.inAB = p.tgtSpeed > 44;
      } else {
        p.tgtSpeed = clamp(Math.max(ROUTE.cruise * 1.6, p0Spd + 6, tSpd + 6), 36, 80);
        p.inAB = p.tgtSpeed > 46;
      }
    } else {
      p.tgtSpeed = ROUTE.cruise * 1.3;
    }

    if (p.mode === 'engage' && t && p.extendT > 0) {
      p.extendT -= dt; p.ready = 0;
      if (t.ground && p.pos.distanceTo(t.pos) > 190) p.extendT = 0;
      if (p.extendT <= 0) p.noAim = -NOAIM_T;
      _D.subVectors(p.pos, t.pos).setY(0); if (_D.lengthSq() < 1) _D.copy(p.dir).setY(0); _D.normalize();
      _D.y = clamp((ATTACK_AGL - p.agl) * 0.01, -0.3, 0.4); _D.normalize();
    } else if (p.mode === 'engage' && t) {
      const d = p.pos.distanceTo(t.pos);
      const leadDiv = isCoverRescue ? 130 : 70;
      _lp.copy(t.pos); if (t.vel) _lp.addScaledVector(t.vel, Math.min(1.6, d / leadDiv));
      if (t.ground) {
        if (d > 230) _lp.y = t.pos.y + clamp(p.pos.y - t.pos.y, 55, 110); else _lp.y = t.pos.y + 3;
      }
      _D.subVectors(_lp, p.pos).normalize();
      if (t.ground && p.agl < 34 && _D.y < 0) _D.y = 0.15;
      _D.y = clamp(_D.y, -0.65, 0.65); _D.normalize();
      const aim = p.dir.dot(_tg.subVectors(t.pos, p.pos).normalize());
      const maxR = t.ground ? 190 : (isCoverRescue ? 290 : 230);
      const minAim = isCoverRescue ? 0.78 : 0.86;
      const inRange = d > 24 && d < maxR && aim > minAim;
      p.ready = inRange && p.cd <= 0 && !p.maneuvering ? p.ready + dt : 0;
      p.noAim = inRange || d > (isCoverRescue ? 340 : 260) ? 0 : (p.noAim || 0) + dt;
      if (t.ground && d < 130 && aim < 0.5 && !p.maneuvering) p.noAim = NOAIM_T + 1;
      if (p.noAim > (isCoverRescue ? NOAIM_T * 1.4 : NOAIM_T)) { p.noAim = 0; p.extendT = t.ground ? 7 : (isCoverRescue ? rand(1.4, 2.2) : rand(3, 4.5)); }
      const fireDelay = isCoverRescue ? 0.42 : (this.mopT > 0 ? 0.7 : 1.35);
      if (this.firing && p.ready > fireDelay) this.shoot(p, isCoverRescue);
      // Continuous high-cadence suppressing gun fire in Cover Rescue to immediately peel the bandit off your six!
      if (isCoverRescue && this.firing && p.gunCd <= 0 && d < 145 && aim > 0.88 && !p.maneuvering) {
        p.gunCd = rand(0.32, 0.52);
        this.guns(p, true);
      }
      if (!p.maneuvering && (d < 22 || (t.ground && d < 45 && p.agl < 30))) { this.release(p); this.afterShot(p, isCoverRescue); }
    } else if (isCoverOrd && !p.maneuvering) this.cover(p, p0);
    else if (this.isWing(p) && !p.maneuvering) this.cover(p, this.mate(p));
    else if (!p.maneuvering) {
      _c.subVectors(this.anchor, p.pos).setY(0); const far = _c.length();
      _D.copy(p.dir); if (far > AREA_R * 0.7) _D.lerp(_c.normalize(), clamp((far - AREA_R * 0.7) / 250, 0.2, 0.7));
      _D.y = clamp(_D.y + (70 - p.agl) * 0.006, -0.4, 0.5); _D.normalize();
    }
  },
  cover(p, lead) {
    _gv.crossVectors(lead.dir, UP); if (_gv.lengthSq() < 1e-4) _gv.crossVectors(lead.dir, lead.up); _gv.normalize();
    const guardMode = isPlayerOn() && lead.idx === 0 && this.order === 'cover';
    const slot = (!guardMode && isPlayerOn() && lead.idx === 0 && FORMATIONS[this.form]) ? FORMATIONS[this.form][p.idx] : null;
    // In ПРИКРЫТИЕ, hold tight 5/7/6-o'clock high defensive escort positions right behind the player!
    const lat = guardMode ? (p.idx === 1 ? -20 : p.idx === 2 ? 20 : 0) : (slot ? -slot[0] * 1.25 : (p.idx === 1 ? -14 : p.idx === 2 ? 14 : 0));
    const bk  = guardMode ? (p.idx === 3 ? -32 : -22) : (slot ? (slot[2] * 1.35 - 6) : (p.idx === 3 ? -26 : -16));
    const vy  = guardMode ? (p.idx === 3 ? 7 : 4) : (slot ? slot[1] : 0);
    this.follow(p, _sl.copy(lead.pos).addScaledVector(lead.dir, bk).addScaledVector(_gv, lat).setY(lead.pos.y + vy), lead.dir, lead.speed);
    if (p.agl < 40) { _D.y = Math.min(0.5, _D.y + (40 - p.agl) * 0.006); _D.normalize(); }
  },
  release(p) {
    if (p.target) p.target.chasers = Math.max(0, p.target.chasers - 1);
    p.target = null; if (p.mode === 'engage') { p.mode = 'reposition'; p.modeT = (isPlayerOn() && this.order === 'cover') ? rand(0.15, 0.45) : rand(0.5, 1.5); }
  },
  afterShot(p, fastCover) {
    if (fastCover || (isPlayerOn() && this.order === 'cover')) {
      p.mode = 'reposition'; p.modeT = rand(0.45, 0.95);
      return;
    }
    p.mode = 'reposition'; p.modeT = rand(2, 4.5);
    if (Math.random() < 0.35 + CFG.maneuvers * 0.06) tryManeuver(p, ['loop', 'immelmann', 'splitS', 'barrel', 'breakTurn', 'wingover', 'aileron']);
  },
  shoot(p, isCoverRescue) {
    const t = p.target; if (!t || !t.alive) return false;
    _fp.copy(p.pos).addScaledVector(p.dir, 3).addScaledVector(p.up, -0.6);
    const fast = !!isCoverRescue || (isPlayerOn() && t.tailGunT > 0);
    const m = MISSILES.fire({
      p: _fp, d: p.dir, speed: p.speed + (fast ? 16 : 8), target: t, hit: true,
      maxSpeed: fast ? 112 : 84, turn: fast ? 6.0 : 4.2, accel: fast ? 86 : 62, burnTime: fast ? 3.2 : 2.6, maxLife: 7.5,
      coverWing: fast ? (p.idx + 1) : 0,
      onHit: () => { t.incoming = Math.max(0, t.incoming - 1); ENEMIES.damage(t, 1); }
    });
    if (!m) { p.cd = 0.5; return false; }
    p.cd = fast ? rand(0.95, 1.55) : rand(1.4, 2.4); p.ready = 0; t.incoming++; this.shots++; p.last = t; p.lastGen = t.gen;
    GLOW.spawn(_fp, { c: PAL.missile, s: 3, life: 0.25 });
    this.release(p); this.afterShot(p, fast);
    return true;
  },
  guns(p, isCoverRescue) {
    const t = p.target; if (!t || !t.alive || t.ground) return;
    const d = p.pos.distanceTo(t.pos);
    const maxD = isCoverRescue ? 145 : 95;
    if (d > maxD) return;
    _tg.subVectors(t.pos, p.pos).normalize();
    if (p.dir.dot(_tg) < (isCoverRescue ? 0.88 : 0.94)) return;
    const spd = isCoverRescue ? 145 : 115;
    for (let i = 0; i < 4; i++) {
      _fp.copy(p.pos).addScaledVector(p.dir, 2.5 + i * 2.5);
      TRACERS.spawn(_fp, _gv.set(rand(-0.028, 0.028), rand(-0.028, 0.028), rand(-0.028, 0.028)).add(_tg).normalize().multiplyScalar(spd), Math.min(0.9, d / spd));
    }
    const hitChance = isCoverRescue ? 0.48 : (t.ty.boss ? 0.15 : 0.35);
    if (Math.random() < hitChance) ENEMIES.damage(t, 1);
    // Suppressing fire on an enemy tail-hunter immediately spooks them off the player's six!
    if (t.alive && t.tailGunT > 0 && t.plane && isPlayerOn() && t.target === this.planes[0]) {
      t.tailGunT = 0;
      t.tailLostT = 0;
      t.tailGunCd = rand(12, 18);
      t.extendT = rand(3.0, 4.6);
      t.flareT = 1.25;
      t.plane.accel = 9;
      if (!t.plane.maneuvering) tryManeuver(t.plane, ['breakTurn', 'barrel', 'wingover']);
      SFX.radio();
      GAME.pushFeed(`✓ ${CFG.squad} ${p.idx + 1}: ОГНЁМ СНЯЛ ${t.name} С ХВОСТА!`, 'ally');
    }
  },
  onBeat(band, strength) {
    const playerMode = isPlayerOn();
    if (band === 'low') {
      for (let k = 0; k < 4; k++) {
        const p = this.planes[(this.fireRR + k) % 4];
        if (playerMode && p.idx === 0) continue;
        if (p.mode === 'engage' && p.ready > 0.15) { this.fireRR = (p.idx + 1) % 4; this.shoot(p); break; }
      }
    } else if (band === 'mid') {
      for (const p of this.planes) {
        if (playerMode && p.idx === 0) continue;
        if (p.mode === 'engage') this.guns(p);
      }
    }
  },
  threat(p) {
    if (isPlayerOn() && p.idx === 0) { GAME.onThreat(); return; }
    if (isMenuOn() && p.idx === 0) { p.flareT = 0.8; return; }
    if (p.evadeAt < 0) p.evadeAt = T + rand(0.4, 1.0);
  },
  flares(p, dt) {
    if (p.flareT <= 0) { p.flareNext = 0; return; }
    p.flareT -= dt;
    p.flareNext = (p.flareNext || 0) - dt;
    if (p.flareNext <= 0) {
      p.flareNext = rand(0.055, 0.135);
      p.flareSide = -(p.flareSide || 1);
      FLARES.emit(p.pos, p.dir, p.up, p.vel, Math.random() < 0.72 ? p.flareSide : null);
    }
  },
  draw() {
    const playerMode = isPlayerOn();
    for (const p of this.planes) {
      if (playerMode && p.idx === 0 && (!GAME.alive || (GAME.camMode === 'cockpit' && !GAME.ordCam.active))) {
        p.label.visible = false;
        continue;
      }
      const gKey = (typeof GAME !== 'undefined' && GAME.aircraft && GLYPHS[GAME.aircraft.glyph]) ? GAME.aircraft.glyph : 'arrow';
      drawGlyph(GLYPHS[gKey], p.pos, p.dir, p.up, 2.2, PAL.friend, 1, 1.65);
      if (typeof GAME !== 'undefined' && GAME.drawJetExhaust && (!playerMode || p.idx > 0)) {
        const wThr = p.inAB
          ? clamp(1.12 + (p.speed - 44) / 85, 1.12, 1.35)
          : clamp(0.45 + (p.speed - 20) / 34, 0.45, 0.98);
        GAME.drawJetExhaust(p.pos, p.dir, p.up, GAME.aircraft, wThr, PAL.friend, p.idx * 2.1, 1);
      }
      if (typeof GAME !== 'undefined' && GAME.drawHardpoints3D && (!playerMode || p.idx > 0)) {
        if (p.idx === 0 || p.pos.distanceToSquared(camera.position) < 260 * 260) {
          GAME.drawHardpoints3D(p, GAME.aircraft, { isPlayer: false });
        }
      }
      if (CFG.dropLines) LINES.drop(p.pos, PAL.friend, 0.95, 3.2);
      p.label.visible = CFG.labels && !(playerMode && p.idx === 0 && (GAME.camMode === 'chase' || GAME.camMode === 'close'));
      p.label.position.copy(p.pos).y += 2.5;
    }
  },
  shift(dx, dz) { this.anchor.x -= dx; this.anchor.z -= dz; this.menuCenter.x -= dx; this.menuCenter.z -= dz; for (const p of this.planes) { p.pos.x -= dx; p.pos.z -= dz; p.trail.shift(dx, dz); } }
};
