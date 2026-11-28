'use strict';
/* ===== Allies: fleets, armour columns, fighter pairs, an AWACS — in peace and in a fight =====
   A group appears ahead of the flight every so often (CFG.allies): a fleet where the map ahead is sea, a column where
   it is land, or aircraft. They are passed and left behind (Force fades them at FAR_BEHIND). In a fight allied
   ships, SAMs and fighters fire at enemies on the beat — their missiles always hit. Allies are never targeted. */
const ALLY_TYPES = {
  aegis:     { cls: 'sea', glyph: 'aegis', scale: 2.7, speed: 3, names: ['ЭГИДА'], w: 2, fires: 'missile', max: 6 },
  destroyer: { cls: 'sea', glyph: 'destroyer', scale: 2.6, speed: 3, names: ['ЭСМИНЕЦ'], w: 1.5, fires: 'missile', max: 4 },
  carrier:   { cls: 'sea', glyph: 'carrier', scale: 3.0, speed: 2.5, names: ['АВИАНОСЕЦ'], w: 0, max: 1 },
  tank:      { cls: 'ground', glyph: 'tank', scale: 2.3, speed: 2.5, names: ['ТАНК'], w: 3, max: 8 },
  apc:       { cls: 'ground', glyph: 'apc', scale: 2.1, speed: 3, names: ['БТР'], w: 2, max: 6 },
  sam:       { cls: 'ground', glyph: 'sam', scale: 2.4, names: ['ЗРК'], w: 0.8, fires: 'missile', max: 4 },
  hq:        { cls: 'ground', glyph: 'hq', scale: 2.6, names: ['ШТАБ'], w: 0.3, max: 2 },
  fighter:   { cls: 'air', glyph: 'fighter_jet', scale: 2.05, speed: 25, turn: 0.55, names: ['СОЮЗНИК'], alt: [70, 140], fires: 'missile', max: 6 },
  awacs:     { cls: 'air', glyph: 'awacs', scale: 2.20, speed: 14, turn: 0.15, names: ['ДРЛО'], alt: [170, 200], max: 1 }
};
const ALLY_CALLSIGNS = ['ГАДЮКА', 'КОБРА', 'УЛАН', 'СОКОЛ', 'ЯСТРЕБ', 'САБЛЯ', 'РАПИРА', 'КОГОТЬ'];
const ALLY_CAP = 14;
const SEP_R = 24, SEP_K = 1.6, FORM_R = 8;   // allied aircraft keep apart: chasing the same enemy they merged into one glyph

const _a = new V3(), _ad = new V3(), _ab = new V3(), _as = new V3();
class AllyForce extends Force {
  constructor() { super(ALLY_TYPES, 'ally'); this.groupT = rand(8, 20); this.fireT = 2; this.shots = 0; }
  update(dt) {
    this.groupT -= dt;
    if (this.groupT <= 0) { this.groupT = rand(35, 80) * (AUD.armed ? 0.6 : 1); if (CFG.allies && this.alive < ALLY_CAP - 3) this.group(); }
    if (AUD.fighting) this.fireT = Math.max(-1, this.fireT - dt);
    // allies switched off: the ones on the map fade out
    if (!CFG.allies) for (const e of this.list) if (e.state === 'live') this.vanish(e);
    super.update(dt);
  }
  group() {
    const room = ALLY_CAP - this.alive, h = ROUTE.heading + rand(-0.6, 0.6);
    _a.copy(ROUTE.pos).addScaledVector(ROUTE.fwd, rand(450, 700)).addScaledVector(ROUTE.right, rand(-220, 220));
    const land = TERRAIN.land(_a.x, _a.z), r = Math.random();
    if (r < 0.3 || (land > -0.06 && land < 0.03)) return this.airGroup(room);
    if (land <= -0.06) {
      const cv = Math.random() < 0.25 ? this.seaGroup(_a, 1, ['carrier'], 20, h) : 0;
      return cv + this.seaGroup(_a, Math.min(room - cv, randi(2, 4)), ['aegis', 'destroyer'], 75, h);
    }
    return this.groundGroup(_a, Math.min(room, randi(3, 6)), ['tank', 'apc', 'sam', 'hq'], 40, h);
  }
  airGroup(room) {
    if (Math.random() < 0.25) {   // an AWACS high above, slowly crossing
      _a.y = TERRAIN.height(_a.x, _a.z) + rand(170, 200); return this.spawn('awacs', _a, ROUTE.heading + rand(-1.2, 1.2)) ? 1 : 0;
    }
    const cs = pick(ALLY_CALLSIGNS), n = Math.min(room, Math.random() < 0.5 ? 2 : 4), h = ROUTE.heading + (Math.random() < 0.5 ? rand(-0.3, 0.3) : Math.PI + rand(-0.3, 0.3));
    _a.y = TERRAIN.height(_a.x, _a.z) + rand(70, 140); _ab.set(Math.cos(h), 0, -Math.sin(h));
    let made = 0;
    for (let i = 0; i < n; i++) {
      const k = Math.ceil(i / 2);   // finger formation: 9 to the side, 7 back per pair
      _ad.copy(_a).addScaledVector(_ab, (i % 2 ? 1 : -1) * k * 9); _ad.x -= Math.sin(h) * k * 7; _ad.z -= Math.cos(h) * k * 7;
      if (this.spawn('fighter', _ad, h, `${cs} ${i + 1}`)) made++;
    }
    return made;
  }
  fly(e, dt) {
    const pl = e.plane;
    if (e.type === 'fighter' && SQUAD.engaged) {
      // in a fight: chase an enemy aircraft near the battle area (spread over them, see pickAir)
      if (!e.target || !e.target.alive) e.target = this.pickAir(e);
      if (e.target) {
        _a.copy(e.target.pos).addScaledVector(e.target.vel, 1).sub(e.pos);
        if (e.wing) { _ab.set(-_a.z, 0, _a.x).normalize(); _a.addScaledVector(_ab, (e.wing % 2 ? 1 : -1) * Math.ceil(e.wing / 2) * 16); }   // a second / third one on it: to its side
        return this.steerAir(e, _a.normalize(), dt, 1.6);
      }
    }
    e.target = null;
    // cruise: hold the heading and the altitude band
    _a.set(Math.sin(e.heading), 0, Math.cos(e.heading)); _a.y = ((e.ty.alt[0] + e.ty.alt[1]) / 2 - pl.agl) * 0.01;
    this.steerAir(e, _a, dt, 1);
  }
  /* the nearest enemy aircraft within 500, each other allied fighter already on it counts 150 farther (they spread out);
     e.wing = the first place on it nobody else holds (0 = on it, then beside it; a place freed stays unique) */
  pickAir(e) {
    let best = null, bs = Infinity;
    for (const x of ENEMIES.list) {
      if (!x.alive || !x.plane) continue;
      let s = x.pos.distanceTo(e.pos), n = 0; if (s > 500) continue;
      for (const o of this.list) if (o !== e && o.alive && o.target === x) n++;
      s += n * 150; if (s < bs) { bs = s; best = x; }
    }
    let w = 0; if (best) while (this.list.some(o => o !== e && o.alive && o.target === best && o.wing === w)) w++;
    e.wing = w; return best;
  }
  /* allied aircraft keep apart (and clear of the flight): the wish D is pushed away from any closer than SEP_R — but a
     group cruising on its common heading in peace keeps its formation (spawned 9 / 7 apart; FORM_R) */
  steerAir(e, D, dt, rateMul) {
    airWish(e, D); this.separate(e, D, this.list); this.separate(e, D, SQUAD.planes);
    super.steerAir(e, D, dt, rateMul);
  }
  separate(e, D, list) {
    for (const o of list) {
      if (o === e || (o.force && (!o.plane || o.state !== 'live'))) continue;
      const R = o.force && !SQUAD.engaged && o.heading === e.heading ? FORM_R : SEP_R;   // formation mates cruising in peace: only never too close
      _as.subVectors(e.pos, o.pos); const d = _as.length();
      if (d < R && d > 1e-3) { _as.y *= 0.5; D.addScaledVector(_as, SEP_K * (1 - d / R) / d); }
    }
  }
  /* in a fight: one allied missile per beat at most, from a ship / SAM / fighter with an enemy in range */
  onBeat(band) {
    if (band === 'low' || this.fireT > 0 || !CFG.allies) return;
    const cands = [];
    for (const s of this.list) {
      if (!s.alive || s.ty.fires !== 'missile' || s.cd > 0) continue;
      const t = ENEMIES.nearest(s.pos, s.plane ? COMBAT_RANGES.allyAirMsl : COMBAT_RANGES.allyGroundMsl, x => x.hp - x.incoming > 0 && (s.plane ? !!x.plane : true));
      if (t) cands.push([s, t]);
    }
    if (!cands.length) return;
    const [s, t] = pick(cands);
    if (s.plane) { _a.copy(s.pos).addScaledVector(s.plane.dir, 2); _ad.copy(s.plane.dir); }
    else { const ly = s.ty.cls === 'sea' ? (s.pos.y + 0.15 + 0.45 * (s.ty.scale || 2.6)) : (s.pos.y + 2.4); _a.set(s.pos.x, ly, s.pos.z); _ad.subVectors(t.pos, _a).normalize(); _ad.y = Math.max(_ad.y, 0.5); _ad.normalize(); }
    if (!MISSILES.fire({ p: _a, d: _ad, speed: s.plane ? s.plane.speed + 6 : 14, target: t, hit: true, c: PAL.ally, onHit: () => { t.incoming = Math.max(0, t.incoming - 1); ENEMIES.damage(t, 1); } })) return;
    t.incoming++;
    GLOW.spawn(_a, { c: PAL.ally, s: 3, life: 0.3 });
    s.cd = rand(5, 9); this.fireT = rand(1.5, 3); this.shots++;
  }
}
const _ALLY_JET_NOZZLE = { engines: 1, nozzleX: 0, nozzleY: 0, nozzleZ: 2.35 };
ALLY_TYPES.fighter.extra = (e, c, a) => {
  if (!e.alive || !e.plane || typeof GAME === 'undefined' || !GAME.drawJetExhaust) return;
  const thr = e.target ? 1.16 : 0.72;
  GAME.drawJetExhaust(e.pos, e.plane.dir, e.plane.up, _ALLY_JET_NOZZLE, thr, PAL.ally, (e.gen || 0) * 1.7, a);
};
const ALLIES = new AllyForce();
