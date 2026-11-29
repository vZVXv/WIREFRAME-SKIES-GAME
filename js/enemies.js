'use strict';
/* ===== Enemies: expanded enemy pool (including all 12 player-model rival jets from Profile Level 3+ with Allied-Squadron AI),
   waves, dogfight tactics, defensive flares/evasion, hostile fire & Debug Spawner ===== */
const ENEMY_TYPES = {
  // Classic enemy pool (available from Level 1) — fast jet speeds with realistic sweeping turn arcs
  fighter:   { cls: 'air', glyph: 'fighter_jet', scale: 2.05, hp: 1, speed: 31, turn: 0.42, names: ['МИГ-29А', 'МИГ-31Б', 'СУ-27', 'СУ-30М2', 'СУ-35С', 'F-16C', 'F-15C', 'F-14D', 'ТАЙФУН', 'МИРАЖ 2000'], w: 4, fires: 'missile', alt: [50, 150], max: 10 },
  bomber:    { cls: 'air', glyph: 'bomber_sweep', scale: 2.15, hp: 3, speed: 21, turn: 0.16, names: ['ТУ-95', 'ТУ-160', 'B-52H', 'B-1B'], w: 1, alt: [70, 130], ai: 'course', pack: 2, max: 4 },
  attacker:  { cls: 'air', glyph: 'attacker_jet', scale: 2.05, hp: 1, speed: 25, turn: 0.34, names: ['A-10C', 'СУ-34', 'F-117A', 'ТОРНАДО'], w: 1.5, alt: [35, 70], ai: 'course', max: 6 },
  transport: { cls: 'air', glyph: 'transport_cargo', scale: 2.20, hp: 2, speed: 19, turn: 0.12, names: ['C-130', 'ИЛ-76', 'C-17A', 'C-1'], w: 0.8, alt: [60, 110], ai: 'course', pack: 2, max: 4 },
  heli:      { cls: 'air', glyph: 'heli', scale: 1.85, hp: 1, speed: 9, turn: 0.32, names: ['МИ-24', 'КА-52', 'AH-64D'], w: 1.2, alt: [28, 40], max: 6 },
  sam:       { cls: 'ground', glyph: 'sam', scale: 2.4, hp: 1, names: ['ЗРК'], w: 2, fires: 'missile', max: 8 },
  aagun:     { cls: 'ground', glyph: 'aagun', scale: 2.2, hp: 1, names: ['ЗЕНИТКА'], w: 2.5, fires: 'guns', max: 8 },
  tank:      { cls: 'ground', glyph: 'tank', scale: 2.3, hp: 1, speed: 2, names: ['ТАНК'], w: 2, max: 8 },
  radar:     { cls: 'ground', glyph: 'radar', scale: 2.4, hp: 1, names: ['РЛС'], w: 0.8, max: 4 },
  frigate:   { cls: 'sea', glyph: 'frigate', scale: 2.1, hp: 2, speed: 3, names: ['ФРЕГАТ', 'КОРВЕТ'], w: 2, fires: 'missile', aa: true, max: 5 },
  destroyer: { cls: 'sea', glyph: 'destroyer', scale: 2.7, hp: 3, speed: 3, names: ['ЭСМИНЕЦ', 'КРЕЙСЕР'], w: 1, fires: 'missile', aa: true, max: 3 },
  carrier:   { cls: 'sea', glyph: 'carrier', scale: 3.0, hp: 4, speed: 2.5, names: ['АВИАНОСЕЦ'], w: 0, max: 1 },

  // Rival Squadron Pool — exact same 12 aircraft models as player (standard enemy guns & missiles only, NO player specials!)
  // Tuned for authentic high-speed jet combat envelopes & wide sweeping dogfight turn arcs (R ~ 50..95 units)
  // Spawns naturally starting at Profile Level 3+ (Tier 2 stealth/prototypes ramp in at Level 5+)
  e_f16:     { cls: 'air', rival: true, ai: 'squad', minLvl: 3, glyph: 'f16',     scale: 2.15, hp: 2, speed: 40, maxSpd: 57, turn: 0.54, names: ['F-16C VIPER'],      w: 2.2, fires: 'missile', alt: [60, 155], pack: 4, max: 6 },
  e_mirage:  { cls: 'air', rival: true, ai: 'squad', minLvl: 3, glyph: 'mirage',  scale: 2.15, hp: 2, speed: 42, maxSpd: 60, turn: 0.52, names: ['MIRAGE 2000-5'],    w: 2.0, fires: 'missile', alt: [65, 160], pack: 4, max: 6 },
  e_gripen:  { cls: 'air', rival: true, ai: 'squad', minLvl: 3, glyph: 'gripen',  scale: 2.15, hp: 2, speed: 38, maxSpd: 55, turn: 0.56, names: ['JAS 39 GRIPEN'],    w: 2.0, fires: 'missile', alt: [60, 150], pack: 4, max: 6 },
  e_a10:     { cls: 'air', rival: true, ai: 'squad', minLvl: 3, glyph: 'a10',     scale: 2.25, hp: 4, speed: 32, maxSpd: 44, turn: 0.46, names: ['A-10C'],            w: 1.3, fires: 'missile', alt: [45, 105], pack: 3, max: 4 },
  e_mig31:   { cls: 'air', rival: true, ai: 'squad', minLvl: 3, glyph: 'mig31',   scale: 2.25, hp: 3, speed: 48, maxSpd: 66, turn: 0.42, names: ['MIG-31B FOXHOUND'], w: 1.6, fires: 'missile', alt: [85, 185], pack: 3, max: 5 },
  e_f35:     { cls: 'air', rival: true, ai: 'squad', minLvl: 4, glyph: 'f35',     scale: 2.20, hp: 3, speed: 41, maxSpd: 58, turn: 0.50, names: ['F-35A LIGHTNING'],  w: 1.7, fires: 'missile', alt: [65, 160], pack: 4, max: 5 },
  e_f22:     { cls: 'air', rival: true, ai: 'squad', minLvl: 5, glyph: 'f22',     scale: 2.20, hp: 3, speed: 43, maxSpd: 61, turn: 0.56, names: ['F-22A RAPTOR'],     w: 1.7, fires: 'missile', alt: [75, 170], pack: 4, max: 5 },
  e_su35:    { cls: 'air', rival: true, ai: 'squad', minLvl: 5, glyph: 'su35',    scale: 2.25, hp: 3, speed: 43, maxSpd: 61, turn: 0.60, names: ['SU-35S FLANKER'],   w: 1.7, fires: 'missile', alt: [70, 165], pack: 4, max: 5 },
  e_f117:    { cls: 'air', rival: true, ai: 'squad', minLvl: 5, glyph: 'f117',    scale: 2.25, hp: 3, speed: 35, maxSpd: 48, turn: 0.42, names: ['F-117A NIGHTHAWK'], w: 1.1, fires: 'missile', alt: [60, 140], pack: 2, max: 4 },
  e_su57:    { cls: 'air', rival: true, ai: 'squad', minLvl: 6, glyph: 'su57',    scale: 2.25, hp: 3, speed: 45, maxSpd: 63, turn: 0.58, names: ['SU-57 FELON'],      w: 1.5, fires: 'missile', alt: [75, 175], pack: 3, max: 5 },
  e_b2:      { cls: 'air', rival: true, ai: 'squad', minLvl: 6, glyph: 'b2',      scale: 2.65, hp: 5, speed: 34, maxSpd: 46, turn: 0.34, names: ['B-2A SPIRIT'],      w: 0.9, fires: 'missile', alt: [100, 185], pack: 2, max: 3 },
  e_shinden: { cls: 'air', rival: true, ai: 'squad', minLvl: 7, glyph: 'shinden', scale: 2.25, hp: 4, speed: 46, maxSpd: 64, turn: 0.62, names: ['SU-47 BERKUT'],     w: 1.2, fires: 'missile', alt: [75, 175], pack: 2, max: 4 },
  e_sr72:    { cls: 'air', rival: true, ai: 'squad', minLvl: 7, glyph: 'sr72',    scale: 2.35, hp: 3, speed: 54, maxSpd: 72, turn: 0.38, names: ['SR-72 DARKSTAR'],   w: 1.0, fires: 'missile', alt: [100, 195], pack: 2, max: 4 }
};

const RIVAL_KEYS = Object.keys(ENEMY_TYPES).filter(k => ENEMY_TYPES[k].rival);
const RIVAL_CALLSIGNS = ['КРИМСОН', 'СОЛ', 'СТРИГОН', 'ЖЁЛТЫЙ', 'ГЕЛЬБ', 'ВАЛЬКИРИЯ', 'ОБСИДИАН', 'СУВЕРЕН', 'ГОРГОНА', 'БУРЯ'];

const COMBAT_RANGES = {
  aa: 220, sam: 300, airMsl: 200,
  rivalGun: 155, rivalMsl: 250,
  bossAirSpec: 380, bossLaser: 300, bossSalvo: 420, bossGroundSpec: 450,
  allyAirMsl: 220, allyGroundMsl: 380
};
const SEA_CELL = 40;       // 1 малая морская клетка сетки (40 ед.)
const SHIP_MG_CELLS_MIN = 3, SHIP_MG_CELLS_MAX = 5;
const SHIP_MG_CELLS_MAP = {
  frigate: 3,      // 120 ед. (малый корабль)
  destroyer: 3.5,  // 140 ед. (средний корабль)
  carrier: 4,      // 160 ед. (крупный корабль)
  subcarrier: 4.5, // 180 ед. (субмарина-босс)
  alicorn: 5       // 200 ед. (супербосс, ниже нижней кромки облаков ~205 ед.)
};
function shipMgCells(e) {
  if (!e || !e.ty || e.ty.cls !== 'sea') return 0;
  if (e.ty.mgCells != null) return e.ty.mgCells;
  if (SHIP_MG_CELLS_MAP[e.type] != null) return SHIP_MG_CELLS_MAP[e.type];
  return clamp(Math.round((2.2 + (e.ty.scale || 2.1) * 0.45) * 2) / 2, SHIP_MG_CELLS_MIN, SHIP_MG_CELLS_MAX);
}
function shipMgRange(e) { return shipMgCells(e) * SEA_CELL; }
const SHIP_DECK_Y_MAP = {
  frigate: 0.36,     // deck 0.34, bow turret 0.35..0.48
  destroyer: 0.44,   // deck 0.40, superfiring turrets 0.42..0.64
  aegis: 0.45,       // VLS deck 0.45
  carrier: 0.62,     // flight deck 0.62
  subcarrier: 0.35,  // hull top / VLS hatches 0.34..0.36
  alicorn: 0.39      // main spine deck 0.38..0.40
};
function shipHullY(e) {
  const k = SHIP_DECK_Y_MAP[e.type] || 0.40;
  return e.pos.y + 0.15 + k * (e.ty.scale || 2.4);
}
const SHIP_MG_MISS_P = 0.40; // 40% шанс, что даже наведённая пуля корабля пролетит мимо
const AA_MAX = 4;          // AA streams per beat (the tracer pool is a ring: more would cut live streams short)
const UNTOUCHED_MAX = 5;       // legacy total fallback
const UNTOUCHED_AIR_MAX = 4;   // separate cap for untouched air contacts (× density over 100%)
const UNTOUCHED_SURF_MAX = 4;  // separate cap for untouched ground/sea contacts (× density over 100%)
const ACE_P = 0.15, ACE_CALLSIGNS = ['ТЕНЬ', 'ВОРОН', 'СПЕКТР', 'КОЧЕВНИК', 'ПРИЗРАК', 'ШАКАЛ', 'БОГОМОЛ', 'БАНШИ', 'КОЙОТ', 'ГИДРА'];
const RIVAL_SEP_R = 24, RIVAL_SEP_K = 1.5;

const _e = new V3(), _e2 = new V3(), _r = new V3(), _q = new V3(), _b = new V3(), _rs = new V3();

class EnemyForce extends Force {
  constructor() {
    super(ENEMY_TYPES, 'enemy');
    this.waveT = 0; this.fireT = 3; this.missiles = 0; this.wasFighting = false; this.near = false;
    this.breatherT = 0; this.lastDomain = ''; this.domainStreak = 0;
  }
  get cap() { return Math.round(clamp(16 * CFG.density / 100, 0, 36)); }
  makeAce(s) { s.ace = true; s.hp += 1; }
  resetDirector() {
    this.breatherT = 0;
    this.lastDomain = '';
    this.domainStreak = 0;
  }
  onBossDefeated() {
    const p = this.getPaceContext();
    this.breatherT = rand(6.2, 8.2) * clamp(p.cdMul, 0.78, 1.12);
    this.waveT = Math.max(this.waveT, this.breatherT);
  }
  onGone(e) {
    for (const p of SQUAD.planes) if (p.target === e) SQUAD.release(p);
    if (e.ty.boss && e.downed) this.onBossDefeated();
  }
  spawn(type, pos, heading, name) {
    const s = super.spawn(type, pos, heading, name);
    if (!s) return null;
    s.glyph = null;
    if (s.ty.boss) BOSSES.arm(s);
    const nm = s.name || '';
    if (type === 'heli') {
      s.glyph = nm.includes('КА-52') ? 'heli_ka52'
              : nm.includes('AH-64') ? 'heli_ah64'
              : nm.includes('МИ-24') ? 'heli_mi24'
              : pick(['heli_mi24', 'heli_ka52', 'heli_ah64']);
    } else if (type === 'fighter') {
      s.glyph = nm.includes('МИГ-31') ? 'mig31'
              : (nm.includes('СУ-35') || nm.includes('СУ-27') || nm.includes('СУ-30')) ? 'su35'
              : nm.includes('F-16') ? 'f16'
              : nm.includes('МИРАЖ') ? 'mirage'
              : nm.includes('ТАЙФУН') ? 'gripen'
              : 'fighter_jet';
    } else if (type === 'attacker') {
      s.glyph = nm.includes('A-10') ? 'a10'
              : nm.includes('F-117') ? 'f117'
              : 'attacker_jet';
    } else if (type === 'bomber') {
      s.glyph = (nm.includes('ТУ-95') || nm.includes('B-52')) ? 'bomber_heavy' : 'bomber_sweep';
    }
    s.extendT = 0;
    if (s.ty.cls === 'sea') {
      s.mgCd = rand(0.25, 0.75); s.mgBurst = 0; s.mgTick = 0; s.mgHitCd = 0; s.mgWhizCd = 0;
    }
    if (s.ty.ai === 'squad') {
      s.mode = 'engage'; s.modeT = rand(12, 22);
      s.ready = 0; s.noAim = 0; s.extendT = 0;
      s.gunCd = rand(0.4, 1.2); s.evadeCd = rand(1.5, 3.0); s.flareT = 0; s.flareNext = 0; s.flareSide = 1;
      s.wing = 0; s.targetT = 0;
      s.tailGunT = 0; s.tailGunCd = rand(2.5, 6.5); s.tailLostT = 0; s.gunHitCd = 0; s.whizCd = 0; s.inAB = false;
    }
    return s;
  }

  /* ---- AI Director: Speed-Scaled Pacing, Sortie Escalation & Soft Aircraft/Loadout Role Bias ---- */
  getPaceContext() {
    const inPlay = typeof GAME !== 'undefined' && GAME.state === 'play';
    const p0 = (typeof SQUAD !== 'undefined' && SQUAD.planes) ? SQUAD.planes[0] : null;
    const baseSpd = typeof AERO_CRUISE !== 'undefined' ? AERO_CRUISE : 32;
    const curSpd = (inPlay && p0 && p0.speed > 5) ? p0.speed : baseSpd;
    const spdRatio = clamp(curSpd / baseSpd, 0.65, 2.25);
    // Slow A-10C gets closer spawns (~0.80x); hypersonic SR-72/MiG-31B gets farther forward spawns (~1.42x) & faster wave cadence
    const distMul = clamp(0.76 + (spdRatio - 0.75) * 0.42, 0.78, 1.46);
    const kills = inPlay ? (GAME.kills || 0) : 0;
    const bossKills = inPlay ? (GAME.bossKills || 0) : 0;
    const esc = inPlay ? clamp(kills / 45 + bossKills * 0.22, 0, 1.0) : 0;
    const bossActiveMul = (typeof BOSSES !== 'undefined' && BOSSES.boss) ? 1.25 : 1.0;
    const cdMul = clamp(1.16 - (spdRatio - 0.80) * 0.34, 0.56, 1.22) * lerp(1.06, 0.80, esc) * bossActiveMul;
    return { inPlay, spdRatio, distMul, cdMul, esc };
  }

  getPlayerRoleBias() {
    if (typeof GAME === 'undefined' || GAME.state !== 'play' || !GAME.aircraft) {
      return { airProb: 0.50, highSpeedAir: false, strikeBias: false };
    }
    const ac = GAME.aircraft;
    const id = ac.id;
    let acBias = 0;
    if (id === 'a10' || id === 'f117' || id === 'b2') acBias = -0.12;
    else if (id === 'f35') acBias = -0.05;
    else if (id === 'mig31' || id === 'sr72') acBias = 0.14;
    else if (id === 'f22' || id === 'su35' || id === 'su57' || id === 'shinden' || id === 'mirage') acBias = 0.06;

    let a2aScore = 0, a2gScore = 0;
    const loadout = GAME.loadout || [];
    for (let i = 0; i < loadout.length; i++) {
      const wid = loadout[i];
      if (!wid || typeof WEAPON_BY_ID === 'undefined') continue;
      const w = WEAPON_BY_ID[wid];
      if (!w) continue;
      if (w.cat === 'bomb') a2gScore += 1.2;
      else if (w.cat === 'msl') {
        if ((w.splash || 0) > 0) a2gScore += 1.0;
        else a2aScore += 1.0;
      } else if (w.id === 'rktl') {
        a2gScore += 0.8;
      } else {
        a2aScore += 0.5;
        a2gScore += 0.5;
      }
    }
    let loadBias = 0;
    if (a2aScore + a2gScore > 0.01) {
      loadBias = ((a2aScore - a2gScore) / (a2aScore + a2gScore)) * 0.16;
    } else if (!(ac.gun && ac.gun.heavy)) {
      loadBias = 0.05;
    }

    // Soft shift (~32/68 to ~72/28): never removes any enemy domain, only favors matching targets!
    const airProb = clamp(0.50 + acBias + loadBias, 0.32, 0.72);
    const highSpeedAir = (id === 'mig31' || id === 'sr72') || airProb >= 0.64;
    const strikeBias   = (id === 'a10' || id === 'f117' || id === 'b2') || airProb <= 0.40;
    return { airProb, highSpeedAir, strikeBias };
  }

  findSurfaceSpot(baseDist) {
    const s = Math.random() < 0.5 ? 1 : -1;
    const offsets = [0, 130 * s, -130 * s, 235 * s, -235 * s];
    const d0 = clamp(baseDist, 300, FAR_BEHIND - 150);
    let fallbackGround = null, fallbackSea = null;
    for (let i = 0; i < offsets.length; i++) {
      const lat = offsets[i] + rand(-38, 38);
      const dist = clamp(d0 + rand(-55, 55), 290, FAR_BEHIND - 140);
      const x = ROUTE.pos.x + ROUTE.fwd.x * dist + ROUTE.right.x * lat;
      const z = ROUTE.pos.z + ROUTE.fwd.z * dist + ROUTE.right.z * lat;
      const land = TERRAIN.land(x, z);
      if (land > 0.04) {
        if (i === 0) return { cls: 'ground', x, z };
        if (!fallbackGround) fallbackGround = { cls: 'ground', x, z };
      } else if (land < -0.06) {
        if (i === 0) return { cls: 'sea', x, z };
        if (!fallbackSea) fallbackSea = { cls: 'sea', x, z };
      }
    }
    if (fallbackGround && fallbackSea) return Math.random() < 0.5 ? fallbackGround : fallbackSea;
    return fallbackGround || fallbackSea || null;
  }

  /* ---- waves ---- */
  wave(opts) {
    const n0 = this.list.length, room = this.cap - this.alive; if (room <= 0) return 0;
    const heavy = AUD.heavy, k = this.near ? 0.75 : 1; this.near = false;
    const pace = this.getPaceContext();
    const role = this.getPlayerRoleBias();
    const allowAir  = !opts || opts.allowAir  !== false;
    const allowSurf = !opts || opts.allowSurf !== false;

    const surfSpot = allowSurf ? this.findSurfaceSpot(rand(370, 540) * k * pace.distMul) : null;
    let airP;
    if (!allowAir && surfSpot) airP = 0;
    else if (!allowSurf || !surfSpot) airP = 1;
    else {
      airP = role.airProb;
      if (this.domainStreak >= 3) airP = clamp(airP + (this.lastDomain === 'air' ? -0.16 : 0.16), 0.24, 0.78);
    }

    const pickAir = Math.random() < airP;
    if (pickAir) {
      const airN = Math.min(room, randi(2, 3 + Math.round(heavy * 1.4 + pace.esc * 1.6)));
      this.airGroup(airN, k, pace, role);
    } else if (surfSpot.cls === 'sea') {
      _e.set(surfSpot.x, 0, surfSpot.z);
      const h = rand(0, TAU);
      const cvChance = clamp(0.22 + pace.esc * 0.14 + (role.strikeBias ? 0.08 : 0), 0.20, 0.45);
      const cv = room > 1 && Math.random() < cvChance ? this.seaGroup(_e, 1, ['carrier'], 20, h) : 0;
      const escN = Math.min(room - cv, randi(1, 2 + Math.round(pace.esc * 1.5)));
      this.seaGroup(_e, escN, ['frigate', 'destroyer'], 70, h);
    } else {
      _e.set(surfSpot.x, 0, surfSpot.z);
      const gndN = Math.min(room, randi(3, 4 + Math.round(heavy * 1.4 + pace.esc * 2.0)));
      this.groundGroup(_e, gndN, ['sam', 'aagun', 'tank', 'radar'], 45);
    }

    const dom = pickAir ? 'air' : 'surface';
    if (dom === this.lastDomain) this.domainStreak++;
    else { this.lastDomain = dom; this.domainStreak = 1; }
    return this.list.length - n0;
  }

  airGroup(n, k = 1, paceIn, roleIn) {
    const pace = paceIn || this.getPaceContext();
    const role = roleIn || this.getPlayerRoleBias();
    const lvl = (typeof PROGRESSION !== 'undefined' && typeof GAME !== 'undefined' && GAME.state === 'play') ? PROGRESSION.level : 1;
    let type = null;
    if (lvl >= 3) {
      let rivalChance = (lvl >= 6 ? 0.56 : lvl >= 4 ? 0.44 : 0.34) + pace.esc * 0.12;
      if (role.highSpeedAir) rivalChance += 0.08;
      else if (role.strikeBias) rivalChance -= 0.10;
      rivalChance = clamp(rivalChance, 0.20, 0.74);
      const eligible = RIVAL_KEYS.filter(rk => (ENEMY_TYPES[rk].minLvl || 3) <= lvl);
      if (eligible.length && Math.random() < rivalChance) {
        type = wpick(eligible.map(rk => ({ k: rk, w: ENEMY_TYPES[rk].w }))).k;
      }
    }
    if (!type) {
      const airKinds = ['fighter', 'bomber', 'attacker', 'transport', 'heli'].map(kk => {
        let w = ENEMY_TYPES[kk].w;
        if (role.highSpeedAir) {
          if (kk === 'bomber') w *= 1.60;
          else if (kk === 'transport') w *= 1.30;
          else if (kk === 'fighter') w *= 1.15;
          else if (kk === 'heli') w *= 0.45;
        } else if (role.strikeBias) {
          if (kk === 'heli') w *= 1.45;
          else if (kk === 'attacker') w *= 1.35;
          else if (kk === 'bomber') w *= 1.15;
        }
        return { k: kk, w };
      });
      type = wpick(airKinds).k;
    }

    const ty = ENEMY_TYPES[type];
    const baseAhead = (type === 'heli' ? rand(290, 430) : rand(460, 680)) * k * pace.distMul;
    const ahead = clamp(baseAhead, 260, FAR_BEHIND - 115);
    _e.copy(ROUTE.pos).addScaledVector(ROUTE.fwd, ahead).addScaledVector(ROUTE.right, rand(-280, 280));
    _e.y = TERRAIN.height(_e.x, _e.z) + rand(ty.alt[0], ty.alt[1]);

    const toward = Math.atan2(ROUTE.pos.x - _e.x, ROUTE.pos.z - _e.z) + rand(-0.45, 0.45);
    _r.set(Math.cos(toward), 0, -Math.sin(toward)); _b.set(Math.sin(toward), 0, Math.cos(toward));

    const isRival = !!ty.rival;
    const aceP = isRival ? clamp(0.26 + pace.esc * 0.12, 0.26, 0.44) : clamp(ACE_P + pace.esc * 0.08, ACE_P, 0.28);
    const ace = isRival ? (Math.random() < aceP) : ((type === 'fighter' || type === 'attacker') && Math.random() < aceP);
    const callsign = isRival ? pick(RIVAL_CALLSIGNS) : (ace ? pick(ACE_CALLSIGNS) : pick(ty.names));
    const count = Math.min(n, ty.pack || 4);

    for (let i = 0; i < count; i++) {
      _q.copy(_e).addScaledVector(_r, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 14).addScaledVector(_b, -Math.ceil(i / 2) * 10);
      const label = isRival ? `${callsign} ${i + 1} · ${ty.names[0].split(' ')[0]}` : (ace ? `${callsign} ${i + 1}` : callsign);
      const s = this.spawn(type, _q, toward, label); if (!s) continue;
      if (!isRival) s.mode = type === 'heli' ? 'hover' : 'merge';
      if (ace) this.makeAce(s);
    }
  }

  /* ---- Debug Menu Universal Spawner (works for ALL regular, rival & boss enemy types!) ---- */
  debugSpawn(type, count = 1, asAce = false) {
    const ty = ENEMY_TYPES[type];
    if (!ty) return 0;
    const n = ty.boss ? 1 : clamp(Math.round(count || 1), 1, 6);

    // Ensure combat mode is active so spawned enemies engage immediately
    AUD.combat = true; AUD.holdUntil = 0; this.wasFighting = true; this.breatherT = 0;

    // Guarantee pool slot capacity during debug stress tests
    const pool = this.slots[type] || [];
    const freeSlots = pool.filter(x => !x.inUse).length + Math.max(0, ty.max - pool.length);
    if (freeSlots < n) ty.max = Math.min(ty.boss ? 3 : 24, pool.length + n);

    const p0 = SQUAD.planes[0];
    const refPos = (typeof GAME !== 'undefined' && GAME.state === 'play') ? p0.pos : ROUTE.pos;
    const fwd = _b.set(Math.sin(ROUTE.heading), 0, Math.cos(ROUTE.heading));
    const right = _r.set(-Math.cos(ROUTE.heading), 0, Math.sin(ROUTE.heading));

    // Bosses: use BOSSES.spawnType with guaranteed fallback spot
    if (ty.boss) {
      let spawnedBoss = null;
      for (const dist of [320, 460, 650, 900, 1200]) {
        for (let t = 0; t < 12; t++) {
          const ang = t === 0 ? 0 : rand(-1.3, 1.3);
          const h = ROUTE.heading + ang;
          _e.set(refPos.x + Math.sin(h) * dist, 0, refPos.z + Math.cos(h) * dist);
          spawnedBoss = BOSSES.spawnType(type, _e);
          if (spawnedBoss) break;
        }
        if (spawnedBoss) break;
      }
      if (!spawnedBoss) {
        // Force spawn directly ahead regardless of terrain if none matched
        _e.copy(refPos).addScaledVector(fwd, 360);
        const h = Math.atan2(refPos.x - _e.x, refPos.z - _e.z);
        if (ty.cls === 'air') _e.y = Math.min(TERRAIN.height(_e.x, _e.z) + rand(ty.alt[0], ty.alt[1]), CEIL - 40);
        spawnedBoss = this.spawn(type, _e, h);
      }
      if (spawnedBoss) {
        BOSSES.escort(spawnedBoss, Math.max(0, this.cap - this.alive));
        return 1;
      }
      return 0;
    }

    // Air enemies (including all 12 Rival Squadron jets!)
    if (ty.cls === 'air') {
      const dist = type === 'heli' ? 240 : 320;
      _e.copy(refPos).addScaledVector(fwd, dist).addScaledVector(right, rand(-40, 40));
      const baseAlt = ty.alt ? rand(ty.alt[0], ty.alt[1]) : 90;
      _e.y = clamp(TERRAIN.height(_e.x, _e.z) + baseAlt, FLOOR + 25, CEIL - 35);
      const toward = Math.atan2(refPos.x - _e.x, refPos.z - _e.z);
      const rLat = _r.set(Math.cos(toward), 0, -Math.sin(toward));
      const rFwd = _b.set(Math.sin(toward), 0, Math.cos(toward));
      const cs = ty.rival ? pick(RIVAL_CALLSIGNS) : (asAce ? pick(ACE_CALLSIGNS) : pick(ty.names));
      let made = 0;
      for (let i = 0; i < n; i++) {
        _q.copy(_e).addScaledVector(rLat, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 14).addScaledVector(rFwd, -Math.ceil(i / 2) * 10);
        const varAir = type === 'heli' || type === 'fighter' || type === 'attacker' || type === 'bomber' || type === 'transport';
        const lbl = ty.rival ? `${cs} ${i + 1} · ${ty.names[0].split(' ')[0]}` : (asAce ? `${cs} ${i + 1}` : (varAir ? ty.names[i % ty.names.length] : cs));
        const s = this.spawn(type, _q, toward, lbl);
        if (!s) continue;
        if (!ty.rival) s.mode = type === 'heli' ? 'hover' : 'merge';
        if (asAce) this.makeAce(s);
        made++;
      }
      return made;
    }

    // Ground & Sea enemies: search nearest valid land/sea spot, fallback straight ahead
    let center = null;
    const hSpawn = ROUTE.heading + Math.PI;
    outer: for (const dist of [240, 380, 560, 820, 1150]) {
      for (let t = 0; t < 16; t++) {
        const ang = t === 0 ? 0 : (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 0.28;
        const h = ROUTE.heading + ang;
        const x = refPos.x + Math.sin(h) * dist, z = refPos.z + Math.cos(h) * dist;
        if (this.spotOk(ty.cls, x, z, hSpawn)) { center = _e.set(x, 0, z); break outer; }
      }
    }
    if (!center) center = _e.copy(refPos).addScaledVector(fwd, 280);

    let made = 0;
    const spread = ty.cls === 'sea' ? 45 : 26;
    for (let i = 0; i < n; i++) {
      _q.set(center.x + (i ? rand(-spread, spread) : 0), 0, center.z + (i ? rand(-spread, spread) : 0));
      const s = this.spawn(type, _q, hSpawn + rand(-0.3, 0.3));
      if (s) made++;
    }
    return made;
  }

  debugSpawnTailHunter() {
    const p0 = SQUAD.planes[0];
    if (typeof GAME === 'undefined' || GAME.state !== 'play' || !GAME.alive) return false;
    AUD.combat = true; AUD.holdUntil = 0; this.wasFighting = true;
    const type = pick(['e_su35', 'e_f16', 'e_f22', 'e_su57', 'e_mirage']);
    const ty = ENEMY_TYPES[type];
    const pool = this.slots[type] || [];
    const freeSlots = pool.filter(x => !x.inUse).length + Math.max(0, ty.max - pool.length);
    if (freeSlots < 1) ty.max = Math.min(24, pool.length + 1);

    _e.copy(p0.pos).addScaledVector(p0.dir, -96).addScaledVector(p0.up, 8);
    _e.y = clamp(_e.y, TERRAIN.height(_e.x, _e.z) + FLOOR + 18, CEIL - 30);
    const h = Math.atan2(p0.dir.x, p0.dir.z);
    const cs = pick(RIVAL_CALLSIGNS);
    const s = this.spawn(type, _e, h, `${cs} 1 · ${ty.names[0].split(' ')[0]}`);
    if (!s) return false;
    s.t = APPEAR_T + 1;
    s.target = p0;
    s.targetT = 20;
    s.tailGunT = 16.0;
    s.tailLostT = 0;
    s.tailGunCd = 0;
    const dbgAb = (ty.maxSpd || ty.speed * 1.45) * CFG.speed / 100;
    s.plane.speed = GAME.kmh >= 2000
      ? Math.min(dbgAb, Math.max(30, p0.speed - 8))
      : Math.min(dbgAb, Math.max(p0.speed + 6, dbgAb * 0.92));
    s.plane.tgtSpeed = s.plane.speed;
    s.plane.accel = 28;
    s.inAB = true;
    s.plane.trail.reset(s.pos);
    SFX.tailAlert();
    GAME.pushFeed(`⚠ НА ХВОСТЕ: ${s.name} — ЗАХОДИТ НА ПУШКУ!`, 'boss');
    return true;
  }

  debugClear(explode) {
    let n = 0;
    for (const e of this.list.slice()) {
      if (explode && e.alive) {
        this.damage(e, 9999);
        n++;
      } else {
        if (e.alive) n++;
        this.free(e);
      }
    }
    if (!explode) {
      for (const m of MISSILES.pool) { m.on = false; m.dying = 0; }
      for (const s of BOSSES.shells) s.on = false;
      for (const b of BOSSES.beams) b.on = false;
    }
    return n;
  }

  update(dt) {
    const fighting = AUD.fighting;
    if (fighting && !this.wasFighting) { this.waveT = rand(3.5, 5.2); this.near = true; }
    this.wasFighting = fighting;
    if (fighting && CFG.density > 0) {
      const pace = this.getPaceContext();
      if (this.breatherT > 0) this.breatherT = Math.max(0, this.breatherT - dt);
      const emptyBoost = (this.alive === 0 && this.breatherT <= 0 && pace.inPlay) ? 1.85 : 1.0;
      this.waveT -= dt * emptyBoost;
      if (CFG.bossEvery > 0 && this.breatherT <= 0) BOSSES.t += dt;

      const densOver = Math.max(1, CFG.density / 100);
      const k = Math.max(0.3, CFG.density / 100);
      const wantFrac = clamp(0.42 + AUD.heavy * 0.28 + pace.esc * 0.20, 0.40, 0.90);
      const want = Math.max(3, Math.round(this.cap * wantFrac));
      const airFree  = this.untouched('air')     < UNTOUCHED_AIR_MAX  * densOver;
      const surfFree = this.untouched('surface') < UNTOUCHED_SURF_MAX * densOver;

      if (this.breatherT <= 0 && this.waveT <= 0 && this.alive < want && (airFree || surfFree)) {
        if (!this.near && BOSSES.due() && BOSSES.wave()) {
          this.waveT = rand(10, 14) / k;
        } else {
          this.wave({ allowAir: airFree, allowSurf: surfFree });
          this.waveT = (rand(4.8, 8.2) * pace.cdMul) / k;
        }
      }
    }
    if (fighting) this.fireT = Math.max(-1, this.fireT - dt);
    this.updateShipMG(dt);
    BOSSES.update(dt);
    super.update(dt);
  }

  /* ---- Engagement radii metadata for all enemy types (used by Debug Range Visualizer) ---- */
  getRanges(e) {
    if (!e || !e.ty) return [];
    const ty = e.ty, R = COMBAT_RANGES, out = [];
    if (ty.cls === 'sea') {
      out.push({ kind: 'mg', tag: 'ПЛМ', r: shipMgRange(e) });
      if (ty.fires === 'missile') out.push({ kind: 'msl', tag: 'ЗРК', r: R.sam });
      if (ty.special) out.push({ kind: 'spec', tag: 'СПЕЦ', r: R.bossGroundSpec });
    } else if (ty.cls === 'ground') {
      if (ty.fires === 'guns' || ty.aa) out.push({ kind: 'aa', tag: 'ПВО', r: R.aa });
      if (ty.fires === 'missile') out.push({ kind: 'msl', tag: 'ЗРК', r: R.sam });
      if (ty.special) out.push({ kind: 'spec', tag: 'СПЕЦ', r: R.bossGroundSpec });
    } else {
      if (ty.ai === 'squad') {
        out.push({ kind: 'gun', tag: 'ПУШ', r: R.rivalGun });
        out.push({ kind: 'msl', tag: 'РАК', r: R.rivalMsl });
      } else if (ty.fires === 'missile') {
        out.push({ kind: 'msl', tag: 'РАК', r: R.airMsl });
      }
      if (ty.special) out.push({ kind: 'spec', tag: 'СПЕЦ', r: ty.special === 'laser' ? R.bossLaser : R.bossAirSpec });
      if (ty.special === 'nimbus' || ty.special === 'drones') out.push({ kind: 'msl', tag: 'ЗАЛП', r: R.bossSalvo });
    }
    return out;
  }

  /* ---- Autonomous CIWS / AA Machine-Gun Fire from Enemy Ships within 3..5 sea cells (120..200 units by size) ---- */
  updateShipMG(dt) {
    if (!CFG.enemyFire || typeof GAME === 'undefined' || GAME.state !== 'play' || !GAME.alive || GAME.takeoverT > 0) return;
    const p0 = SQUAD.planes[0];
    if (!p0) return;

    for (const e of this.list) {
      if (!e.alive || e.ty.cls !== 'sea' || e.t < APPEAR_T) continue;
      e.mgCd     = Math.max(0, (e.mgCd || 0) - dt);
      e.mgTick   = Math.max(0, (e.mgTick || 0) - dt);
      e.mgHitCd  = Math.max(0, (e.mgHitCd || 0) - dt);
      e.mgWhizCd = Math.max(0, (e.mgWhizCd || 0) - dt);

      const mgR = shipMgRange(e);
      const d = e.pos.distanceTo(p0.pos);
      if (d > mgR) { e.mgBurst = 0; continue; }

      const heavy = e.type === 'destroyer' || e.type === 'carrier' || e.type === 'alicorn';
      if ((e.mgBurst || 0) <= 0) {
        if (e.mgCd > 0) continue;
        e.mgBurst = heavy ? randi(5, 8) : randi(4, 6);
        e.mgTick = 0;
      }

      if (e.mgTick > 0) continue;
      e.mgBurst--;
      e.mgTick = heavy ? 0.085 : 0.105;
      if (e.mgBurst <= 0) e.mgCd = heavy ? rand(0.65, 1.10) : rand(0.85, 1.35);

      const muzzleY = shipHullY(e);
      const deckZ = rand(-0.85, 0.85) * e.ty.scale;
      _q.set(e.pos.x + Math.sin(e.heading) * deckZ, muzzleY, e.pos.z + Math.cos(e.heading) * deckZ);

      const leadT = clamp(d / 165, 0.05, 1.45);
      _r.copy(p0.pos);
      if (p0.vel) _r.addScaledVector(p0.vel, leadT);
      _r.sub(_q).normalize();

      const spr = lerp(0.032, 0.062, clamp(d / mgR, 0, 1));
      for (let i = 0; i < 2; i++) {
        _b.copy(_r).add(_rs.set(rand(-spr, spr), rand(-spr, spr), rand(-spr, spr))).normalize().multiplyScalar(165);
        _e.copy(_q).addScaledVector(_b, i * 0.024);
        TRACERS.spawn(_e, _b, clamp(d / 155 + 0.25, 0.35, 1.85), true);
      }
      GLOW.spawn(_q, { c: PAL.flare, s: heavy ? 2.1 : 1.7, life: 0.10 });

      if (e.mgWhizCd <= 0 && d < mgR * 0.92) {
        e.mgWhizCd = rand(0.28, 0.46);
        SFX.bulletWhiz();
      }

      if (e.mgHitCd <= 0) {
        const closeness = clamp(1 - d / mgR, 0.18, 1.0);
        const evading = Math.abs(GAME.gLoad) > 3.6 || Math.abs(GAME.pRate) > 1.35 || GAME.inSpin;
        const fastK = GAME.kmh > 1400 ? 0.55 : 1.0;
        const hitP = (heavy ? 0.22 : 0.15) * (0.45 + 0.55 * closeness) * (evading ? 0.25 : 1.0) * fastK;
        if (Math.random() < hitP) {
          if (Math.random() < SHIP_MG_MISS_P) {
            // 40% шанс промаха — пуля просвистела рядом с бортом
            e.mgHitCd = rand(0.35, 0.60);
            if (e.mgWhizCd <= 0.12) { e.mgWhizCd = rand(0.26, 0.42); SFX.bulletWhiz(); }
          } else {
            e.mgHitCd = heavy ? rand(0.90, 1.35) : rand(1.10, 1.60);
            GAME.damagePlayer(heavy ? 4 : 3, `${e.name} ПУЛЕМЁТ`);
          }
        }
      }
    }
  }

  untouched(domain) {
    let n = 0;
    for (const e of this.list) {
      if (!e.alive || e.hurt || e.chasers || e.incoming) continue;
      if (domain === 'air' && e.ground) continue;
      if (domain === 'surface' && !e.ground) continue;
      if (e.plane && _q.subVectors(e.pos, SQUAD.anchor).lengthSq() > 300 * 300 && _q.dot(e.plane.dir) > 0) continue;
      n++;
    }
    return n;
  }

  /* ---- Smart Allied-Squadron AI for Rival Enemy Fighters (no player weapons; pure tactics, evasion, flares & gun/missile runs) ---- */
  pickRivalTarget(e) {
    let best = null, bs = Infinity;
    for (const f of SQUAD.planes) {
      if (f.alive === false) continue;
      const d = e.pos.distanceTo(f.pos);
      if (d > 750) continue;
      let rivalsOn = 0;
      for (const o of this.list) if (o !== e && o.alive && o.ty.ai === 'squad' && o.target === f) rivalsOn++;
      _q.subVectors(f.pos, e.pos).normalize();
      let s = d + (1 - e.plane.dir.dot(_q)) * 120 + rivalsOn * 165;
      // Slightly prefer player if close so battles feel intense and personal, while still dueling wingmen
      if (f.idx === 0 && d < 320) s -= 65;
      if (s < bs) { bs = s; best = f; }
    }
    let w = 0;
    if (best) while (this.list.some(o => o !== e && o.alive && o.ty.ai === 'squad' && o.target === best && o.wing === w)) w++;
    e.wing = w;
    return best;
  }

  rivalCheckEvasion(e, dt) {
    const pl = e.plane;
    if (e.evadeCd > 0) e.evadeCd -= dt;
    // Emit countermeasure flares while flareT > 0
    if (e.flareT > 0) {
      e.flareT -= dt;
      e.flareNext = (e.flareNext || 0) - dt;
      if (e.flareNext <= 0) {
        e.flareNext = rand(0.06, 0.13);
        e.flareSide = -(e.flareSide || 1);
        FLARES.emit(e.pos, pl.dir, pl.up, e.vel, e.flareSide);
      }
    }
    const onTail = e.tailGunT > 0;
    if ((!onTail && e.evadeCd > 0) || pl.maneuvering) return;
    // Scan for incoming friendly/player missiles approaching this rival fighter (wider panic radius if glued on player's tail!)
    const warnR = onTail ? 165 : 115;
    for (const m of MISSILES.pool) {
      if (!m.on || m.enemy || m.target !== e || m.lost) continue;
      const d2 = m.p.distanceToSquared(e.pos);
      if (d2 < warnR * warnR) {
        e.evadeCd = e.ace ? rand(3.5, 5.5) : rand(5.5, 8.5);
        e.flareT = 1.25;
        e.ready = 0; e.noAim = -2.0;
        if (onTail) {
          e.tailGunT = 0;
          e.tailLostT = 0;
          e.tailGunCd = rand(11, 17);
          e.extendT = rand(2.6, 4.2);
          if (m._coverWing && typeof GAME !== 'undefined' && GAME.state === 'play') {
            SFX.radio();
            GAME.pushFeed(`✓ ${CFG.squad} ${m._coverWing}: СОРВАЛ ${e.name} С ХВОСТА!`, 'ally');
          }
        }
        if (MANEUVERS.breakTurn.need(pl)) {
          _r.crossVectors(pl.up, pl.dir);
          _q.subVectors(m.p, e.pos).normalize();
          const s = _r.dot(_q) > 0 ? -1 : 1;
          pl.maneuver('breakTurn', MANEUVERS.breakTurn.segs(pl.speed, s));
        }
        return;
      }
    }
  }

  flyRival(e, dt) {
    const pl = e.plane;
    e.modeT -= dt;
    e.gunCd = Math.max(0, (e.gunCd || 0) - dt);
    e.gunHitCd = Math.max(0, (e.gunHitCd || 0) - dt);
    e.whizCd = Math.max(0, (e.whizCd || 0) - dt);
    e.tailGunCd = Math.max(0, (e.tailGunCd || 0) - dt);
    e.targetT = (e.targetT || 0) - dt;
    this.rivalCheckEvasion(e, dt);

    const isPlay = typeof GAME !== 'undefined' && GAME.state === 'play' && GAME.alive && GAME.takeoverT <= 0;
    const p0 = SQUAD.planes[0];

    // Pick / refresh friendly target (keep current player target locked while in active tail-gun run!)
    if (e.tailGunT > 0) {
      if (!isPlay || e.pos.distanceTo(p0.pos) > 460) {
        e.tailGunT = 0; e.tailGunCd = rand(8, 13);
      } else {
        e.target = p0;
      }
    } else if (!e.target || e.target.alive === false || e.targetT <= 0 || e.pos.distanceTo(e.target.pos) > 650) {
      e.target = this.pickRivalTarget(e);
      e.targetT = rand(5, 9);
    }
    const t = e.target;
    const baseSpd = e.ty.speed * CFG.speed / 100;
    const abSpd = (e.ty.maxSpd || e.ty.speed * 1.45) * CFG.speed / 100;
    let steerMul = e.ace ? 1.28 : 1.15;
    pl.accel = 16;
    e.inAB = false;

    // 1. Extending away to reset energy / angle after overshoot or missile pass
    if (e.extendT > 0) {
      e.tailGunT = 0;
      e.extendT -= dt;
      e.ready = 0;
      if (t) _q.subVectors(e.pos, t.pos).setY(0); else _q.copy(pl.dir).setY(0);
      if (_q.lengthSq() < 1) _q.copy(pl.dir).setY(0);
      _q.normalize();
      _q.y = clamp((90 - pl.agl) * 0.012, -0.25, 0.42);
      _q.normalize();
      pl.tgtSpeed = lerp(baseSpd, abSpd, 0.72);
      e.inAB = true;
      if (e.extendT <= 0 && !pl.maneuvering && Math.random() < 0.55) {
        tryManeuver(pl, ['immelmann', 'splitS', 'wingover', 'breakTurn']);
      }
    } else if (e.tailGunT > 0 && t === p0 && isPlay) {
      // 2. DEDICATED SIX-O'CLOCK TAIL-CHASE & SUSTAINED GUN RUN (Level 3+ Rival Fighters!)
      e.tailGunT -= dt;
      const d = e.pos.distanceTo(t.pos);
      const toPlayer = _r.subVectors(t.pos, e.pos).normalize();
      const aim = pl.dir.dot(toPlayer);
      // behindPlayer > 0 means enemy is genuinely behind player's 3-9 line (on our six!)
      const behindPlayer = toPlayer.dot(t.dir);

      // Compute 6-o'clock saddle point when closing, transition to direct gun-lead tracking inside 95 units
      if (d > 92) {
        _b.crossVectors(t.dir, t.up);
        if (_b.lengthSq() < 1e-4) _b.set(1, 0, 0); else _b.normalize();
        const weave = Math.sin(T * 1.3 + (e.gen || 0)) * 8;
        _q.copy(t.pos)
          .addScaledVector(t.dir, -52)
          .addScaledVector(t.up, 5.5)
          .addScaledVector(_b, weave)
          .sub(e.pos).normalize();
      } else {
        const leadT = clamp(d / 145, 0.08, 1.15);
        _q.copy(t.pos);
        if (t.vel) _q.addScaledVector(t.vel, leadT);
        _q.sub(e.pos).normalize();
      }

      // Honest afterburner pursuit speed (NO rubber-banding!): speeds >2000 km/h always outrun pursuit cleanly
      pl.accel = 24;
      const pSpd = Math.max(24, t.speed || 36);
      const playerFast = GAME.kmh >= 2000;
      const breakawayCap = playerFast
        ? Math.max(baseSpd * 0.85, pSpd - (7 + clamp((GAME.kmh - 2000) / 100, 0, 18)))
        : Infinity;
      const maxChase = Math.min(abSpd * (e.ace ? 1.04 : 1.0), breakawayCap);
      if (d > 78) pl.tgtSpeed = maxChase;
      else if (d < 36) pl.tgtSpeed = Math.min(maxChase, Math.max(22, pSpd - 8));
      else pl.tgtSpeed = clamp(pSpd + (d - 52) * 0.45, 24, maxChase);
      e.inAB = pl.tgtSpeed > baseSpd * 1.05;

      // Aggressive high-G pursuit tracking (still obeys smooth flight.js turn physics)
      steerMul = e.ace ? 1.58 : 1.42;

      // Sustained machine-gun / autocannon tracer bursts while lined up on player's six!
      if (CFG.enemyFire && e.t >= APPEAR_T && d > 22 && d < COMBAT_RANGES.rivalGun && aim > 0.87 && e.gunCd <= 0 && !pl.maneuvering) {
        e.gunCd = e.ace ? rand(0.16, 0.23) : rand(0.20, 0.30);
        const leadT = clamp(d / 145, 0.05, 1.15);
        _b.copy(t.pos);
        if (t.vel) _b.addScaledVector(t.vel, leadT);
        _b.sub(e.pos).normalize();

        // Fire 2 rapid staggered tracers per tick (authentic fighter autocannon stream!)
        const spr = e.ace ? 0.026 : 0.036;
        for (let i = 0; i < 2; i++) {
          _e.copy(e.pos).addScaledVector(pl.dir, 2.8 + i * 2.6).addScaledVector(pl.up, -0.3);
          _rs.copy(_b).add(_e2.set(rand(-spr, spr), rand(-spr, spr), rand(-spr, spr))).normalize().multiplyScalar(142);
          TRACERS.spawn(_e, _rs, clamp(d / 138 + 0.14, 0.25, 1.25), true);
        }
        // Supersonic bullet-whiz sound when tracers zip right past the player's canopy!
        if (e.whizCd <= 0 && d < 135 && aim > 0.90) {
          e.whizCd = rand(0.24, 0.38);
          SFX.bulletWhiz();
        }
        // Evasion-rewarding hit calculation: flying straight takes real gun hits; hard jinking/high-G dodges!
        if (e.gunHitCd <= 0 && d < 122 && aim > 0.942) {
          const evading = Math.abs(GAME.gLoad) > 4.2 || Math.abs(GAME.pRate) > 1.45 || GAME.inSpin;
          const hitP = (e.ace ? 0.44 : 0.30) * (evading ? 0.24 : 1.0);
          if (Math.random() < hitP) {
            e.gunHitCd = e.ace ? rand(0.55, 0.85) : rand(0.75, 1.15);
            GAME.damagePlayer(e.ace ? 7 : 5, `${e.name} ПУШКА`);
          }
        }
      }

      // Track whether player broke sightline via reversal OR pulled away on >2000 km/h supersonic dash
      if (aim < 0.62 || behindPlayer < -0.25) e.tailLostT += dt;
      else if (playerFast && pSpd - pl.speed > 4) e.tailLostT += dt * 0.85;
      else e.tailLostT = Math.max(0, e.tailLostT - dt * 0.85);

      const outran = (playerFast && d > 195) || d > 275;
      if (outran || d < 18 || e.tailLostT > 5.0 || e.tailGunT <= 0) {
        const shookOff = d < 18 || e.tailLostT > 5.0;
        e.tailGunT = 0;
        e.tailLostT = 0;
        e.tailGunCd = outran ? rand(12, 18) : rand(9, 15);
        e.extendT = rand(2.2, 3.6);
        if (outran) {
          GAME.pushFeed(`✓ ОТРЫВ НА СКОРОСТИ: ${e.name} ОТСТАЛ!`, 'ally');
        } else if (shookOff) {
          GAME.pushFeed(`✓ ХВОСТ ЧИСТ: ${e.name} СОРВАЛ ЗАХОД`, 'ally');
          if (Math.random() < 0.55) tryManeuver(pl, ['wingover', 'immelmann', 'barrel']);
        }
      }
    } else if (t) {
      // 3. Standard Lead-Intercept Pursuit + Wingman Flanking + Opportunistic Tail-Gun Commit!
      const d = e.pos.distanceTo(t.pos);
      const leadT = clamp(d / Math.max(30, pl.speed * 2.4), 0, 1.85);
      _q.copy(t.pos);
      if (t.vel) _q.addScaledVector(t.vel, leadT);
      if (e.wing > 0 && d > 55) {
        _r.subVectors(_q, e.pos).setY(0);
        if (_r.lengthSq() > 1) {
          _r.set(-_r.z, 0, _r.x).normalize();
          _q.addScaledVector(_r, (e.wing % 2 ? 1 : -1) * Math.ceil(e.wing / 2) * 18);
        }
      }
      _q.sub(e.pos).normalize();

      // Dynamic MIL + Afterburner combat speed strictly capped (player >2000 km/h always outruns pursuit)
      const turnLoad = clamp((0.88 - pl.dir.dot(_q)) / 0.85, 0, 1);
      const playerFast = isPlay && t === p0 && GAME.kmh >= 2000;
      const effAbSpd = playerFast
        ? Math.min(abSpd, Math.max(baseSpd * 0.85, (p0.speed || 70) - (7 + clamp((GAME.kmh - 2000) / 100, 0, 18))))
        : abSpd;
      const tgtSpdNow = Math.max(baseSpd, (t.speed || baseSpd) + (d > 110 ? 8 : 2));
      const wantSpd = d > 165 ? effAbSpd : clamp(tgtSpdNow, baseSpd * 0.96, effAbSpd);
      pl.tgtSpeed = wantSpd * (1 - turnLoad * 0.17);
      e.inAB = pl.tgtSpeed > baseSpd * 1.10;

      const toTgt = _r.subVectors(t.pos, e.pos).normalize();
      const aim = pl.dir.dot(toTgt);
      const inMslRange = d > 55 && d < COMBAT_RANGES.rivalMsl && aim > 0.84;

      // Level 3+ Rival Fighters have a 35% chance per opportunity to commit to a sustained 6-o'clock gun chase (impossible if player >2000 km/h)
      if (isPlay && t === p0 && !playerFast && e.type !== 'e_b2' && e.t >= APPEAR_T && e.tailGunCd <= 0 && !pl.maneuvering && d > 42 && d < 255) {
        const behindScore = toTgt.dot(p0.dir); // > 0 when enemy is behind player's beam
        if (behindScore > -0.18 && aim > 0.45) {
          let activeHunters = 0; for (const o of this.list) if (o.alive && o.tailGunT > 0) activeHunters++;
          const maxHunters = (typeof PROGRESSION !== 'undefined' && PROGRESSION.level >= 6) ? 2 : 1;
          if (activeHunters < maxHunters) {
            if (Math.random() < 0.35) {
              e.tailGunT = e.ace ? rand(13.0, 18.0) : rand(10.5, 15.0);
              e.tailLostT = 0;
              e.ready = 0;
              SFX.tailAlert();
              GAME.pushFeed(`⚠ НА ХВОСТЕ: ${e.name} — ЗАХОДИТ НА ПУШКУ!`, 'boss');
            } else {
              // Missed the 35% roll — cooldown before next check so it doesn't re-roll every frame
              e.tailGunCd = rand(5.5, 9.5);
            }
          } else {
            e.tailGunCd = rand(3, 6);
          }
        }
      }

      // Opportunistic gun burst when passing through firing solution
      if (CFG.enemyFire && e.t >= APPEAR_T && d > 26 && d < 130 && aim > 0.91 && e.gunCd <= 0 && !pl.maneuvering) {
        e.gunCd = e.ace ? rand(1.1, 1.9) : rand(1.6, 2.8);
        for (let i = 0; i < 4; i++) {
          _e.copy(e.pos).addScaledVector(pl.dir, 2.6 + i * 2.4);
          _b.copy(toTgt).add(_rs.set(rand(-0.04, 0.04), rand(-0.04, 0.04), rand(-0.04, 0.04))).normalize().multiplyScalar(125);
          TRACERS.spawn(_e, _b, Math.min(0.95, d / 120), true);
        }
        if (isPlay && t === p0 && d < 105) SFX.bulletWhiz();
        if (isPlay && t === p0 && d < 92 && aim > 0.96 && Math.random() < (e.ace ? 0.52 : 0.32)) {
          GAME.damagePlayer(e.ace ? 8 : 6, `${e.name} ПУШКА`);
        }
      }

      // Standard enemy missile lock-on & launch (NO player special weapons!)
      e.ready = inMslRange && e.cd <= 0 && !pl.maneuvering ? (e.ready || 0) + dt : 0;
      e.noAim = inMslRange || d > COMBAT_RANGES.rivalMsl ? 0 : (e.noAim || 0) + dt;

      if (CFG.enemyFire && e.t >= APPEAR_T && e.ready > (e.ace ? 0.85 : 1.35)) {
        _e.copy(e.pos).addScaledVector(pl.dir, 3.0).addScaledVector(pl.up, -0.55);
        const m = MISSILES.fire({
          p: _e, d: pl.dir, speed: pl.speed + 8, target: t, hit: false, enemy: true,
          maxSpeed: e.ace ? 66 : 60, turn: e.ace ? 2.3 : 2.0, burnTime: 3.0, maxLife: 7.5
        });
        if (m) {
          GLOW.spawn(_e, { c: PAL.enemy, s: 3, life: 0.25 });
          SQUAD.threat(t);
          e.cd = e.ace ? rand(3.5, 5.5) : rand(5.0, 8.0);
          e.ready = 0; this.missiles++;
          e.extendT = rand(2.2, 3.4);
          if (Math.random() < 0.55) tryManeuver(pl, ['breakTurn', 'barrel', 'immelmann', 'splitS', 'wingover']);
        }
      }

      // Wide boom-and-zoom extension instead of tight stalemate spinning at close range
      if (e.noAim > 3.8 && !pl.maneuvering) {
        e.noAim = 0; e.extendT = rand(2.6, 4.0);
      } else if (d < 46 && !pl.maneuvering) {
        e.extendT = rand(2.4, 3.8);
        if (Math.random() < 0.5) tryManeuver(pl, ['splitS', 'immelmann', 'wingover', 'barrel']);
      }
    } else {
      _q.subVectors(ROUTE.pos, e.pos).normalize();
    }

    // Pull back toward battle area if drifted far away
    if (e.pos.distanceTo(ROUTE.pos) > 580) _q.subVectors(ROUTE.pos, e.pos).normalize();

    // Repel from neighboring rival aircraft so squadrons fly cleanly without merging into 1 icon
    for (const o of this.list) {
      if (o === e || !o.alive || !o.plane) continue;
      _rs.subVectors(e.pos, o.pos);
      const od = _rs.length();
      if (od < RIVAL_SEP_R && od > 1e-3) {
        _rs.y *= 0.5;
        _q.addScaledVector(_rs, RIVAL_SEP_K * (1 - od / RIVAL_SEP_R) / od);
      }
    }

    this.steerAir(e, _q, dt, steerMul);
  }

  fly(e, dt) {
    const pl = e.plane;
    if (e.state === 'retreat') {
      _q.subVectors(e.pos, ROUTE.pos).setY(0).normalize(); _q.y = 0.25;
      pl.tgtSpeed = e.ty.speed * CFG.speed / 100 * 1.15;
      this.steerAir(e, _q, dt, 1.0);
      return;
    }
    if (e.ty.ai === 'squad') {
      this.flyRival(e, dt);
      return;
    }
    e.modeT -= dt;
    const tgt = this.nearestFriend(e.pos);
    const baseSpd = e.ty.speed * CFG.speed / 100;
    if (e.ty.ai === 'orbit' || e.ty.ai === 'solg') {
      BOSSES.wish(e, _q);
      pl.tgtSpeed = baseSpd;
    } else if (e.mode === 'hover') {
      _q.subVectors(ROUTE.pos, e.pos).setY(0); const d = _q.length(); _q.normalize();
      if (d < 120) _q.applyAxisAngle(UP, 1.2);
      _q.y = (34 - pl.agl) * 0.05;
      pl.tgtSpeed = baseSpd;
    } else if (e.ty.ai === 'course') {
      _q.copy(pl.dir); _q.y = (e.ty.alt[0] + 20 - pl.agl) * 0.01;
      pl.tgtSpeed = baseSpd;
    } else {
      // Classic fighters, MQ-101 drones & superaces: fast sweeping passes + wide turn arcs + energy G-bleed
      const d = tgt ? e.pos.distanceTo(tgt.pos) : 999;
      if (e.mode === 'merge' && tgt && d < 210) { e.mode = 'dogfight'; e.modeT = rand(4, 7); }
      if (e.extendT > 0) {
        e.extendT -= dt;
        if (tgt) _q.subVectors(e.pos, tgt.pos).setY(0); else _q.copy(pl.dir).setY(0);
        if (_q.lengthSq() < 1) _q.copy(pl.dir).setY(0);
        _q.normalize();
        _q.y = clamp((85 - pl.agl) * 0.012, -0.2, 0.35);
        _q.normalize();
        pl.tgtSpeed = baseSpd * 1.16;
      } else {
        if (e.mode === 'dogfight' && e.modeT <= 0) {
          e.modeT = e.ace ? rand(3.5, 6.5) : rand(5, 9);
          if (Math.random() < (e.ace ? 0.6 : 0.35)) tryManeuver(pl, ['wingover', 'barrel', 'breakTurn', 'splitS', 'immelmann']);
        }
        if (tgt && d < 44 && !pl.maneuvering) {
          e.extendT = rand(2.2, 3.6);
        }
        _q.subVectors(tgt ? tgt.pos : ROUTE.pos, e.pos).normalize();
        if (e.pos.distanceTo(ROUTE.pos) > 620) _q.subVectors(ROUTE.pos, e.pos).normalize();
        const turnLoad = clamp((0.88 - pl.dir.dot(_q)) / 0.85, 0, 1);
        pl.tgtSpeed = baseSpd * (d > 190 ? 1.15 : 1.04) * (1 - turnLoad * 0.13);
      }
    }
    this.steerAir(e, _q, dt, (e.mode === 'dogfight' ? 1.15 : 0.95) * (e.ace ? 1.15 : 1));
  }

  nearestFriend(p, maxD) { return nearestOf(SQUAD.planes, p, maxD, f => f.alive !== false); }

  /* ---- hostile fire (beats; rivals also fire autonomously via flyRival) ---- */
  onBeat(band) {
    if (!CFG.enemyFire) return;
    BOSSES.onBeat(band);
    if (band === 'mid' && Math.random() < 0.5) {
      const L = this.list, k0 = randi(0, L.length - 1);
      for (let k = 0, shots = 0; k < L.length && shots < AA_MAX; k++) {
        const g = L[(k0 + k) % L.length];
        if (!g.alive || g.t < APPEAR_T || (g.ty.fires !== 'guns' && !g.ty.aa)) continue;
        const aaMaxD = g.ty.cls === 'sea' ? shipMgRange(g) : COMBAT_RANGES.aa;
        const f = this.nearestFriend(g.pos, aaMaxD); if (!f) continue;
        if (g.ty.cls === 'sea' && typeof GAME !== 'undefined' && GAME.state === 'play' && f === SQUAD.planes[0]) continue;
        shots++;
        _q.set(g.pos.x, g.ty.cls === 'sea' ? shipHullY(g) : g.pos.y + 2.2, g.pos.z);
        _r.subVectors(f.pos, _q).normalize().add(_b.set(rand(-0.12, 0.12), rand(0.05, 0.15), rand(-0.12, 0.12))).normalize().multiplyScalar(90);
        for (let i = 0; i < 3; i++) TRACERS.spawn(_e.copy(_q).addScaledVector(_r, i * 0.03), _r, 2.2, true);
      }
    }
    if (band === 'low' || this.fireT > 0) return;
    let s = null, ws = 0;
    for (const e of this.list) {
      if (!e.alive || e.t < APPEAR_T || e.ty.fires !== 'missile' || e.ty.ai === 'squad' || e.cd > 0 || !this.nearestFriend(e.pos, e.plane ? COMBAT_RANGES.airMsl : COMBAT_RANGES.sam)) continue;
      const w = e.plane ? 3 : 1; ws += w; if (Math.random() * ws < w) s = e;
    }
    if (!s) return;
    const f = this.nearestFriend(s.pos, s.plane ? COMBAT_RANGES.airMsl : COMBAT_RANGES.sam);
    if (!f) return;
    if (s.plane) { _r.subVectors(f.pos, s.pos).normalize(); if (s.plane.dir.dot(_r) < 0.5) return; _q.copy(s.pos).addScaledVector(s.plane.dir, 2); _r.copy(s.plane.dir); }
    else { _q.set(s.pos.x, s.ty.cls === 'sea' ? shipHullY(s) : s.pos.y + 2.4, s.pos.z); _r.subVectors(f.pos, _q).normalize(); _r.y = Math.max(_r.y, 0.4); _r.normalize(); }
    if (!MISSILES.fire({ p: _q, d: _r, speed: s.plane ? s.plane.speed + 5 : 12, target: f, hit: false, enemy: true })) return;
    GLOW.spawn(_q, { c: PAL.enemy, s: 3, life: 0.3 });
    SQUAD.threat(f);
    s.cd = s.ace ? rand(3, 5) : rand(5, 9); this.fireT = rand(2, 4.5); this.missiles++;
  }
}
/* ---- Animated 3D spinning main, coaxial & tail rotors for enemy helicopters ---- */
const _hrR = new V3(), _hrF = new V3(), _hrU = new V3();
function drawHeliRotors(e, c, a) {
  if (!e.plane || a < 0.03) return;
  const sc = e.ty.scale, p = e.pos;
  _hrR.crossVectors(e.plane.up, e.plane.dir).multiplyScalar(sc);
  _hrF.copy(e.plane.dir).multiplyScalar(sc);
  _hrU.copy(e.plane.up).multiplyScalar(sc);
  const R = _hrR, F = _hrF, U = _hrU;
  const spinRate = e.state === 'live' ? 1 : (e.downed ? 0.35 : 0.75);
  const phase = T * 16.5 * spinRate + (e.gen || 0) * 1.9;
  const gl = e.glyph || 'heli_mi24';

  const drawMainRotor = (cy, cz, rad, blades, ang) => {
    const cx = p.x + U.x * cy + F.x * cz;
    const cyW = p.y + U.y * cy + F.y * cz;
    const czW = p.z + U.z * cy + F.z * cz;
    for (let i = 0; i < blades; i++) {
      const th = ang + (i / blades) * TAU;
      const cs = Math.cos(th) * rad, sn = Math.sin(th) * rad;
      LINES.add(cx, cyW, czW,
        cx + R.x * cs + F.x * sn, cyW + R.y * cs + F.y * sn, czW + R.z * cs + F.z * sn,
        c, a * 0.95, a * 0.65, 1.55);
    }
    // Subtle translucent rotor tip blur disc
    const segs = 16;
    let px = cx + R.x * rad, py = cyW + R.y * rad, pz = czW + R.z * rad;
    for (let i = 1; i <= segs; i++) {
      const th = (i / segs) * TAU, cs = Math.cos(th) * rad, sn = Math.sin(th) * rad;
      const nx = cx + R.x * cs + F.x * sn, ny = cyW + R.y * cs + F.y * sn, nz = czW + R.z * cs + F.z * sn;
      LINES.add(px, py, pz, nx, ny, nz, c, a * 0.34, a * 0.34, 1.0);
      px = nx; py = ny; pz = nz;
    }
  };

  const drawTailRotor = (lx, ly, lz, rad, blades, ang) => {
    const cx = p.x + R.x * lx + U.x * ly + F.x * lz;
    const cyW = p.y + R.y * lx + U.y * ly + F.y * lz;
    const czW = p.z + R.z * lx + U.z * ly + F.z * lz;
    for (let i = 0; i < blades; i++) {
      const th = ang + (i / blades) * TAU;
      const cs = Math.cos(th) * rad, sn = Math.sin(th) * rad;
      LINES.add(cx, cyW, czW,
        cx + F.x * cs + U.x * sn, cyW + F.y * cs + U.y * sn, czW + F.z * cs + U.z * sn,
        c, a * 0.92, a * 0.60, 1.35);
    }
  };

  if (gl === 'heli_ka52') {
    // Coaxial counter-rotating twin 3-blade rotors (no tail rotor)
    drawMainRotor(0.74, 0.06, 1.62, 3,  phase);
    drawMainRotor(1.06, 0.06, 1.56, 3, -phase * 1.02 + 0.5);
  } else if (gl === 'heli_ah64') {
    // 4-blade main rotor below Longbow radome + 4-blade tail rotor
    drawMainRotor(0.78, 0.06, 1.72, 4, phase);
    drawTailRotor(-0.14, 0.78, -2.38, 0.44, 4, phase * 2.1);
  } else {
    // Mi-24 Hind: 5-blade main rotor + 3-blade tail rotor
    drawMainRotor(0.86, 0.10, 1.78, 5, phase * 0.92);
    drawTailRotor(0.14, 0.70, -2.42, 0.44, 3, phase * 2.0);
  }
}
ENEMY_TYPES.heli.extra = (e, c, a) => drawHeliRotors(e, c, a);

const ENEMIES = new EnemyForce();
