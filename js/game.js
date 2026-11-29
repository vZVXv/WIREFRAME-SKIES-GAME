'use strict';
/* ===== Core Game Controller: Flight Aerodynamics, Input, Weapons, Combat, Ordnance Cam & Loop ===== */
/* ===== Rebindable Controls Schema & Key Label Formatter (Keyboard + Mouse Buttons) ===== */
const DEFAULT_BINDS = {
  pitchUp:     'KeyW',
  pitchDown:   'KeyS',
  rollLeft:    'KeyA',
  rollRight:   'KeyD',
  yawLeft:     'KeyQ',
  yawRight:    'KeyE',
  afterburner: 'ShiftLeft',
  airbrake:    'ControlLeft',
  fireGun:     'Mouse0',
  fireWeapon:  'Mouse2',
  dropBomb:    'Space',
  flares:      'KeyX',
  slot1:       'Digit1',
  slot2:       'Digit2',
  slot3:       'Digit3',
  slot4:       'Digit4',
  slot5:       'Digit5',
  lockAim:     'Mouse1',
  cycleTarget: 'KeyT',
  autoTarget:  'KeyY',
  wheel:       'Tab',
  camera:      'KeyC',
  freeLook:    'AltLeft',
  padlock:     'KeyV',
  radar:       'KeyM',
  horizon:     'KeyG',
  mute:        'KeyN',
  pause:       'KeyP'
};
const BIND_ALIASES = {
  pitchUp:     ['ArrowUp'],
  pitchDown:   ['ArrowDown'],
  rollLeft:    ['ArrowLeft'],
  rollRight:   ['ArrowRight'],
  afterburner: ['ShiftRight'],
  airbrake:    ['ControlRight', 'KeyZ'],
  fireWeapon:  ['KeyF', 'Enter'],
  freeLook:    ['AltRight', 'Backquote']
};
function keyCodeLabel(code, shortMode) {
  if (!code) return '---';
  if (code === 'Mouse0') return 'ЛКМ';
  if (code === 'Mouse1') return 'СКМ';
  if (code === 'Mouse2') return 'ПКМ';
  if (code === 'Mouse3') return 'БОК.1';
  if (code === 'Mouse4') return 'БОК.2';
  if (code === 'Space') return shortMode ? 'ПРБ' : 'ПРОБЕЛ';
  if (code === 'ShiftLeft') return 'SHIFT';
  if (code === 'ShiftRight') return 'R-SHIFT';
  if (code === 'ControlLeft') return 'CTRL';
  if (code === 'ControlRight') return 'R-CTRL';
  if (code === 'AltLeft') return 'ALT';
  if (code === 'AltRight') return 'R-ALT';
  if (code === 'Tab') return 'TAB';
  if (code === 'Enter' || code === 'NumpadEnter') return 'ENTER';
  if (code === 'Backquote') return 'Ё';
  if (code === 'Escape') return 'ESC';
  if (code === 'Backspace') return 'BKSP';
  if (code === 'CapsLock') return 'CAPS';
  if (code === 'Delete') return 'DEL';
  if (code === 'Insert') return 'INS';
  if (code === 'PageUp') return 'PGUP';
  if (code === 'PageDown') return 'PGDN';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  if (code === 'BracketLeft') return '[';
  if (code === 'BracketRight') return ']';
  if (code === 'Minus') return '-';
  if (code === 'Equal') return '=';
  if (code === 'Comma') return ',';
  if (code === 'Period') return '.';
  if (code === 'Slash') return '/';
  if (code === 'Backslash') return '\\';
  if (code === 'Semicolon') return ';';
  if (code === 'Quote') return "'";
  if (code.startsWith('Key') && code.length === 4) return code[3];
  if (code.startsWith('Digit') && code.length === 6) return code[5];
  if (code.startsWith('Numpad')) return 'NUM' + code.slice(6);
  return code.toUpperCase();
}

/* ===== Main Playable Game Controller ===== */
const GAME = {
  state: window.wallpaperRegisterAudioListener || new URLSearchParams(location.search).get('autopilot') === '1' ? 'wallpaper' : 'menu',
  get active() { return this.state === 'play'; },
  alive: true, paused: false, godMode: false, noCooldown: false, debugRanges: false, debugChunks: false, takeoverT: 0, takeoverMaxT: 0,
  hp: 100, maxHp: 100, invuln: 0,
  score: 0, hiScore: 0, kills: 0, bossKills: 0, runT: 0, runXP: 0, lvlBanner: '', lvlBannerT: 0,
  camIdx: 0, get camMode() { return CAM_MODES[this.camIdx]; },
  ctrlIdx: 0, get ctrlMode() { return CTRL_MODES[this.ctrlIdx]; },
  invertPitch: false,
  mouseSens: 100,
  autoTarget: true,
  autoTargetManual: false,
  autoTargetSwitchCd: 0,
  binds: Object.assign({}, DEFAULT_BINDS),

  // Hangar: 12 Aircraft + Per-Aircraft Loadouts (1..5 weapon slots) + 3 Passive Tuning Slots
  acIdx: 0, // Mirage 2000-5 (starter unlocked)
  loadouts: {},
  tuning: {},
  slotCd: [0, 0, 0, 0, 0],
  slotFlash: [0, 0, 0, 0, 0],
  slotVisCd: [0, 0, 0, 0, 0],
  activeSlot: 0, // 0 .. aircraft.slots - 1 (keys 1..5)
  get aircraft() { return AIRCRAFT[this.acIdx]; },
  getLoadoutFor(ac) {
    if (!this.loadouts[ac.id]) this.loadouts[ac.id] = ac.defLoadout.slice();
    const arr = this.loadouts[ac.id];
    if (arr.length > ac.slots) arr.length = ac.slots;
    while (arr.length < ac.slots) arr.push(null);
    const out = new Array(ac.slots);
    for (let i = 0; i < ac.slots; i++) {
      const cur = arr[i];
      if (!cur) {
        out[i] = null; // intentionally empty slot — never auto-refill!
      } else if (WEAPON_BY_ID[cur] && ac.allowed.includes(cur) && PROGRESSION.isWeapUnlocked(cur)) {
        out[i] = cur;
      } else {
        out[i] = null; // locked or incompatible — stays empty without erasing saved preference
      }
    }
    return out;
  },
  get loadout() {
    return this.getLoadoutFor(this.aircraft);
  },
  getActiveWeapon() {
    const l = this.loadout;
    if (!l.length) return null;
    const idx = clamp(this.activeSlot, 0, l.length - 1);
    const id = l[idx];
    return id ? (WEAPON_BY_ID[id] || null) : null;
  },
  findBombSlot() {
    const l = this.loadout;
    for (let i = 0; i < l.length; i++) {
      const w = WEAPON_BY_ID[l[i]];
      if (w && w.cat === 'bomb') return i;
    }
    return -1;
  },
  getTuningFor(ac) {
    const a = ac || this.aircraft;
    if (!this.tuning[a.id]) this.tuning[a.id] = [null, null, null];
    const raw = this.tuning[a.id];
    const norm = [null, null, null];
    // Strictly align each equipped mod into its dedicated branch slot (def->0, eng->1, wpn->2);
    // seamlessly migrates any legacy save where a mod sat in another slot!
    for (let i = 0; i < 3; i++) {
      const id = raw[i];
      const mod = id ? TUNING_BY_ID[id] : null;
      if (!mod || !PROGRESSION.isModUnlocked(id)) continue;
      const slot = TUNING_SLOT_BY_CAT[mod.cat];
      if (slot && !norm[slot.idx]) norm[slot.idx] = id;
    }
    raw[0] = norm[0]; raw[1] = norm[1]; raw[2] = norm[2];
    return raw;
  },
  get activeTuning() {
    return this.getTuningFor(this.aircraft);
  },
  getTuningBonuses(ac) {
    const arr = this.getTuningFor(ac || this.aircraft);
    const has = id => arr.includes(id);
    const S = TUNING_SPECS;
    return {
      hpMul:        has('armor')        ? S.armor.hpMul             : 1.0,
      armorRes:     has('armor')        ? S.armor.armorRes          : 1.0,
      sysDmgMul:    has('self_seal')    ? S.self_seal.sysDmgMul     : 1.0,
      repairMul:    has('self_seal')    ? S.self_seal.repairMul     : 1.0,
      gTolMul:      has('g_suit')       ? S.g_suit.gTolMul          : 1.0,
      thrustMul:    has('engine')       ? S.engine.thrustMul        : 1.0,
      topSpdMul:    has('engine')       ? S.engine.topSpdMul        : 1.0,
      agiMul:       has('actuators')    ? S.actuators.agiMul        : 1.0,
      rollMul:      has('actuators')    ? S.actuators.rollMul       : 1.0,
      spinMul:      has('actuators')    ? S.actuators.spinMul       : 1.0,
      flareMax:     has('flares_ext')   ? S.flares_ext.flareMax     : 1,
      lockRateMul:  has('seeker')       ? S.seeker.lockRateMul      : 1.0,
      lockRangeMul: has('seeker')       ? S.seeker.lockRangeMul     : 1.0,
      gunCdMul:     has('gun_cool')     ? S.gun_cool.gunCdMul       : 1.0,
      gunDmgMul:    has('gun_cool')     ? S.gun_cool.gunDmgMul      : 1.0,
      gunHeatMul:   has('gun_cool')     ? S.gun_cool.gunHeatMul     : 1.0,
      gunCoolMul:   has('gun_cool')     ? S.gun_cool.gunCoolMul     : 1.0,
      weapCdMul:    has('pylon_reload') ? S.pylon_reload.weapCdMul  : 1.0
    };
  },

  // Ordnance Tracking Camera (Hold Space -> Bomb Cam, Hold RMB -> Missile Cam) + Safety Autopilot
  lastBomb: null, lastBombName: '', lastBombWasOn: false,
  lastMissile: null, lastMissileName: '', lastMissileWasOn: false,
  spaceDownT: 0, rmbDownT: 0,
  ordCam: {
    active: false, type: '', name: '', obj: null,
    impactPos: new V3(), impactT: 0, impactR: 48, orbitAng: 0,
    pos: new V3(), look: new V3(), init: false
  },

  // Contextual weapon flash hint toast
  weapToast: '', weapToastT: 0, weapToastWarn: false,

  // Concentric Bullseye Radial Wingman Command Wheel (Hold TAB + Mouse: Inner 6 Orders + Outer 5 Formations)
  wheelOpen: false, wheelX: 0, wheelY: 0, wheelRing: null, wheelSel: -1, wheelFormSel: -1, wheelOuterOpen: false, wheelOuterAnim: 0, wheelLatchedOrd: -1, wheelOpenT: 0, wheelLastCX: null, wheelLastCY: null, wheelClicked: false,

  // Progressive Guided Missile Seeker Lock-On
  target: null, targetGen: 0, lockProgress: 0, locked: false, wasLocked: false, seekSoundT: 0,

  // CCIP Bomb Impact Prediction
  ccip: { valid: false, pos: new V3(), radius: 26, time: 0 },
  bombs: [],

  // Aerodynamic Flight, Spin (Штопор) & Mouse Aim state
  aimDir: new V3(0, 0, 1), aimYaw: 0, aimPitch: 0,
  pRate: 0, qRate: 0, rRate: 0,
  thrSetting: 0.58, thrActual: 0.58,
  airbrake: false,
  ptrLocked: false, mouseNX: 0, mouseNY: 0, mouseDX: 0, mouseDY: 0, mouseMoved: false,
  gLoad: 1.0, maxG: 1.0, aoa: 2.8, beta: 0.0, kmh: 780, mach: 0.64, vsi: 0,
  speedOfSoundKmh(altM) {
    // ISA speed of sound: ~1234 km/h at sea level, decreasing with altitude down to tropopause (~1062 km/h)
    return Math.max(1062, 1234 - Math.max(0, altM || 0) * 0.0145);
  },
  speedToKmh(spd, ac) {
    const a = ac || this.aircraft;
    const sKmh = a.stallKmh || 240, mKmh = a.maxKmh || 1650;
    if (spd <= a.stallSpd) return Math.max(0, sKmh * (spd / Math.max(1, a.stallSpd)));
    const span = Math.max(1, (a.refMaxSpd || 60) - a.stallSpd);
    return sKmh + (spd - a.stallSpd) * (mKmh - sKmh) / span;
  },
  getMaxSpeedKmh(ac, tb) {
    const a = ac || this.aircraft;
    const b = tb || { thrustMul: 1, topSpdMul: 1 };
    const rho = Math.exp(-100 / 960); // standard 1000 m combat altitude
    const effTop = a.topSpd * (b.topSpdMul || 1);
    const cd = 8.2 / Math.max(0.75, effTop * effTop * 0.92);
    const thrustAcc = (15.4 + 16.8) * a.thrust * (b.thrustMul || 1) * (0.38 + 0.62 * rho);
    const vEq = Math.min(70.0 * effTop, AERO_CRUISE * Math.sqrt(thrustAcc / (rho * cd)));
    return Math.round(this.speedToKmh(vEq, a));
  },
  getVneSpd(ac, tb) {
    const a = ac || this.aircraft;
    const b = tb || this.getTuningBonuses();
    const effTop = a.topSpd * (b.topSpdMul || 1);
    const cd = 8.2 / Math.max(0.75, effTop * effTop * 0.92);
    const rho55 = Math.exp(-550 / 960); // max level-flight speed at 5500 m (just under 6000 m sputter band)
    const t55 = (15.4 + 16.8) * a.thrust * (b.thrustMul || 1) * (0.38 + 0.62 * rho55);
    const v55 = AERO_CRUISE * Math.sqrt(t55 / (rho55 * cd));
    return Math.max(70.0 * effTop * 1.02, v55 * 1.025);
  },
  getVneKmh(ac, tb) {
    return Math.round(this.speedToKmh(this.getVneSpd(ac, tb), ac || this.aircraft));
  },
  stalling: false, buffet: 0,
  inSpin: false, spinDir: 1, spinEnergy: 0, spinGrace: 0, spinAlarmT: 0,

  // Active TLS laser & RKTL staggered salvo runtime state
  laserT: 0, laserDur: 2.1, laserDmg: 0.85, laserHitAcc: 0, tlsSlot: -1, rktQueue: 0, rktTotal: 8, rktDmg: 0.6, rktRad: 16, rktAcc: 0, rktSlot: -1,
  vortex: [[], []],

  // Input & weapons
  keys: {}, mouseL: false, mouseR: false,
  gunCd: 0, gunHeat: 0, gunOverheated: false, gunHeatDelay: 0, gunJamCd: 0, gunSmokeT: 0, gunSide: 1, fireGap: 0, mslSide: 1,
  flareCd: 0, flareCharges: 1, flareGap: 0,
  bullets: [], bi: 0,

  // Combat feedback, G-LOC/Redout, Subsystem Damage & Free Look / Padlock camera state
  threatCount: 0, warnSoundT: 0, hitMarkT: 0, flashT: 0, shake: 0,
  waterSkim: 0, wasAB: false, wasSupersonic: false, wasAirbrake: false, sonicPulse: 0, chromaPulse: 0, hiSpeedK: 0, speedPhase: 0, cloudPhase: 0, rainPhase: 0, vaporConeK: 0,
  pullUpAlarmT: 0, stallAlarmT: 0, flybyCd: 0,
  vneKmh: 1974, overspeed: 0, overspeedStress: 0, overspeedAlarmT: 0, overspeedDmgT: 0, overspeedSparkT: 0, overspeedWarned: false,
  gBlackout: 0, gRedout: 0, glocT: 0, gDazeT: 0, glocRed: false, glocHiSpd: false, gHeartT: 0, gStrainT: 0,
  sysDmg: { wing: 0, wingSide: 1, engine: 0, hud: 0 },
  sputterT: 0, engCough: 0, engBackfire: 0, engCoughT: 0, engCoughDur: 0.42, dmgSmokeT: 0, wingSmokeT: 0, hudGlitchT: 0, hudGlitchAmt: 0,
  altStarve: 0, altFlameout: 0, altSputterT: 0, altEngineOff: false, wasHighAlt: false, thrEffMul: 1,
  freeLook: false, freeYaw: 0, freePitch: 0, freeZoom: 1.0, freeLastCX: null, freeLastCY: null, padlock: false,
  headX: 0, headY: 0, headZ: 0, recoilZ: 0, tailThreat: 0, tailHunterName: '',
  cockpitRadar:     { valid: false, tl: new V3(), tr: new V3(), bl: new V3(), br: new V3() },
  cockpitLeftMfd:   { valid: false, tl: new V3(), tr: new V3(), bl: new V3(), br: new V3() },
  cockpitCenterMfd: { valid: false, tl: new V3(), tr: new V3(), bl: new V3(), br: new V3() },
  cockpitRwrMfd:    { valid: false, tl: new V3(), tr: new V3(), bl: new V3(), br: new V3() },
  cockpitMeta:      { rwrStyle: 'square', mfdTheme: 'std', acId: 'mirage' },
  deathTitle: 'БОРТ УНИЧТОЖЕН',
  shark: { timer: 0, warnStage: 0, active: false, phase: '', t: 0, dur: 0.92, eaten: false, splashedDown: false, isSea: true, jaw: 0.7, scale: 4.6, ringT: 0, pos: new V3(), breachPos: new V3(), dir: new V3(0, 0, -1), up: new V3(0, 1, 0), vel: new V3() },
  beatAcc: 0, beatStep: 0, bossNextKills: 14,
  crashPos: new V3(), feed: [],

  init() {
    try { this.hiScore = parseInt(localStorage.getItem(HI_KEY) || '0', 10) || 0; } catch (e) {}
    PROGRESSION.load();
    this.loadControlPrefs();
    this.loadHangarPrefs();
    this.maxHp = this.hp = Math.round(this.aircraft.hp * this.getTuningBonuses().hpMul);
    this.flareCharges = this.getTuningBonuses().flareMax;
    for (let i = 0; i < 90; i++) this.bullets.push({ on: false, p: new V3(), prev: new V3(), v: new V3(), life: 0, dmg: 0.20, heavy: false });
    for (let i = 0; i < 40; i++) this.bombs.push({ on: false, p: new V3(), v: new V3(), life: 0, radius: 26, dmg: 2, cluster: 0, isSub: false, isFaeb: false, wid: 'mk82', scale: 2.1 });
    this.vortex = [[], []];

    const origDamage = ENEMIES.damage.bind(ENEMIES);
    ENEMIES.damage = (e, dmg, byPlayer) => {
      const wasAlive = e.alive;
      if (byPlayer) e._playerHitT = T;
      origDamage(e, dmg);
      if (this.state !== 'play') return;
      if (byPlayer) this.onHit(e, wasAlive && !e.alive);
      else if (wasAlive && !e.alive) this.onAllyKill(e);
    };

    ATMOS.build();
    HUD.init();
    this.bindInput();
    this.syncPlayerPose();
    HUD.applyState();

    if (this.state === 'menu') {
      AUD.combat = true; AUD.holdUntil = 0; AUD.heavy = 0.45;
      ENEMIES.wasFighting = true; ENEMIES.near = true; ENEMIES.waveT = 1.5;
    }
    HUD.updateBadges();
    HUD.updateMenu();
    HUD.syncControlUI();
    HUD.syncHangarUI();
    HUD.syncWeaponBar();
  },

  flashWeapHint(text, isWarn) {
    this.weapToast = text;
    this.weapToastT = 2.1;
    this.weapToastWarn = !!isWarn;
  },

  triggerTestUnlockAll() {
    const res = PROGRESSION.toggleTestUnlock(this.aircraft.id);
    if (res.enabled) {
      if (HUD.hangarViewId && AIRCRAFT_BY_ID[HUD.hangarViewId]) {
        this.setAircraft(HUD.hangarViewId);
      }
    } else {
      const wantAc = (res.acId && PROGRESSION.isAcUnlocked(res.acId)) ? res.acId : STARTER_AC[0];
      this.setAircraft(wantAc);
      HUD.hangarViewId = this.aircraft.id;
    }
    HUD.syncHangarUI();
    HUD.syncTechTreeUI();
    HUD.updateMenu();
    HUD.syncWeaponBar();
    HUD.updateBadges();
    HUD.showHangarTestToast(
      res.enabled
        ? '★ ТЕСТ [F4]: ВСЁ РАЗБЛОКИРОВАНО (ПОВТОРНЫЙ [F4] ВЕРНЁТ ПРОФИЛЬ)'
        : '↺ ТЕСТ [F4] ВЫКЛ: ПРОФИЛЬ ВОЗВРАЩЁН В ИСХОДНОЕ СОСТОЯНИЕ'
    );
  },

  resetProgress() {
    PROGRESSION.resetAll();
    this.hiScore = 0;
    this.loadouts = {};
    this.tuning = {};
    for (const a of AIRCRAFT) { this.loadouts[a.id] = a.defLoadout.slice(); this.tuning[a.id] = [null, null, null]; }
    this.acIdx = 0;
    this.activeSlot = 0;
    this.slotCd = [0, 0, 0, 0, 0];
    this.maxHp = this.aircraft.hp;
    if (this.state !== 'play') this.hp = this.maxHp;
    else this.hp = Math.min(this.hp, this.maxHp);
    HUD.hangarViewId = this.aircraft.id;
    HUD.hangarSlot = 0;
    this.saveHangarPrefs();
    SFX.damage();
    HUD.syncHangarUI();
    HUD.syncTechTreeUI();
    HUD.updateMenu();
    HUD.syncWeaponBar();
    HUD.updateBadges();
    if (this.state === 'play') this.pushFeed('↺ ПРОГРЕСС ПРОФИЛЯ СБРОШЕН', 'boss');
  },

  enterDebugProfile() {
    if (PROGRESSION.tempMode) return;
    PROGRESSION.tempMode = true;
    PROGRESSION.callsign = 'ДЕБАГ (ВРЕМ.)';
    PROGRESSION.level = 1;
    PROGRESSION.xp = 0;
    PROGRESSION.sp = START_SP;
    PROGRESSION.totalXP = 0;
    PROGRESSION.unlockedAc = STARTER_AC.slice();
    PROGRESSION.unlockedWeap = STARTER_WEAP.slice();
    PROGRESSION.unlockedMods = [];
    PROGRESSION.testMode = false;
    PROGRESSION.testBackup = null;

    this.hiScore = 0;
    this.loadouts = {};
    this.tuning = {};
    for (const a of AIRCRAFT) {
      this.loadouts[a.id] = a.defLoadout.slice();
      this.tuning[a.id] = [null, null, null];
    }
    this.acIdx = 0;
    this.activeSlot = 0;
    this.slotCd = [0, 0, 0, 0, 0];
    this.flareCharges = this.getTuningBonuses().flareMax;
    this.flareCd = 0;
    this.maxHp = Math.round(this.aircraft.hp * this.getTuningBonuses().hpMul);
    if (this.state !== 'play') this.hp = this.maxHp;
    else this.hp = Math.min(this.hp, this.maxHp);
    HUD.hangarViewId = this.aircraft.id;
    HUD.hangarSlot = 0;
    HUD.updateMenu();
    HUD.syncHangarUI();
    HUD.syncTechTreeUI();
    HUD.syncWeaponBar();
    HUD.updateBadges();
  },

  exitDebugProfile() {
    if (!PROGRESSION.tempMode) return;
    PROGRESSION.tempMode = false;
    this.godMode = false;
    this.noCooldown = false;
    this.debugRanges = false;
    this.debugChunks = false;
    PROGRESSION.callsign = '';
    PROGRESSION.level = 1; PROGRESSION.xp = 0; PROGRESSION.sp = START_SP; PROGRESSION.totalXP = 0;
    PROGRESSION.unlockedAc = STARTER_AC.slice();
    PROGRESSION.unlockedWeap = STARTER_WEAP.slice();
    PROGRESSION.unlockedMods = [];
    PROGRESSION.testMode = false; PROGRESSION.testBackup = null;
    PROGRESSION.load();
    try { this.hiScore = parseInt(localStorage.getItem(HI_KEY) || '0', 10) || 0; } catch (e) { this.hiScore = 0; }
    this.loadHangarPrefs();
    this.slotCd = [0, 0, 0, 0, 0];
    this.flareCharges = this.getTuningBonuses().flareMax;
    this.flareCd = 0;
    this.maxHp = Math.round(this.aircraft.hp * this.getTuningBonuses().hpMul);
    if (this.state !== 'play') this.hp = this.maxHp;
    else this.hp = Math.min(this.hp, this.maxHp);
    HUD.hangarViewId = this.aircraft.id;
    HUD.hangarSlot = 0;
    HUD.debugAuthed = false;
    HUD.updateMenu();
    HUD.syncHangarUI();
    HUD.syncTechTreeUI();
    HUD.syncWeaponBar();
    HUD.updateBadges();
  },

  setGodMode(v) {
    this.godMode = v != null ? !!v : !this.godMode;
    if (this.godMode && this.alive) { this.hp = this.maxHp; this.repairSystems(1); }
    HUD.updateBadges();
  },

  setNoCooldown(v) {
    this.noCooldown = v != null ? !!v : !this.noCooldown;
    if (this.noCooldown) { this.slotCd = [0, 0, 0, 0, 0]; this.flareCd = 0; this.flareGap = 0; this.flareCharges = this.getTuningBonuses().flareMax; }
    HUD.updateBadges();
  },

  setDebugRanges(v) {
    this.debugRanges = v != null ? !!v : !this.debugRanges;
    HUD.updateBadges();
  },

  setDebugChunks(v) {
    this.debugChunks = v != null ? !!v : !this.debugChunks;
    HUD.updateBadges();
  },

  repairSystems(amount) {
    const s = this.sysDmg;
    if (amount == null || amount >= 1) {
      s.wing = 0; s.engine = 0; s.hud = 0;
      this.engCough = 0; this.engBackfire = 0; this.engCoughT = 0;
      this.hudGlitchAmt = 0; this.hudGlitchT = 0;
      this.gBlackout = 0; this.gRedout = 0; this.glocT = 0; this.gDazeT = 0; this.glocRed = false; this.glocHiSpd = false;
      return;
    }
    // Field stabilization: trim most damaged subsystem first
    const keys = ['wing', 'engine', 'hud'].filter(k => s[k] > 0).sort((a, b) => s[b] - s[a]);
    if (!keys.length) return;
    const k = keys[0];
    s[k] = Math.max(0, s[k] - amount * this.getTuningBonuses().repairMul);
    if (s[k] <= 0.01) {
      s[k] = 0;
      const lbl = k === 'wing' ? 'КРЫЛО' : k === 'engine' ? 'ДВИГАТЕЛЬ' : 'АВИОНИКА ИЛС';
      this.pushFeed(`✓ СИСТЕМА СТАБИЛИЗИРОВАНА: ${lbl}`, 'ally');
    }
  },

  applySystemDamage(dmg, forceKey) {
    if (this.godMode && !forceKey) return;
    const s = this.sysDmg;
    const hpRatio = this.hp / Math.max(1, this.maxHp);
    const tb = this.getTuningBonuses();
    if (!forceKey && hpRatio > 0.78 && dmg < 18) return;
    if (!forceKey && tb.armorRes < 1 && Math.random() > tb.armorRes) return;

    const pool = ['wing', 'engine', 'hud'];
    let key = forceKey;
    if (!key) {
      // Prefer damaging an intact system first; otherwise worsen an existing one
      const intact = pool.filter(k => s[k] < 0.15);
      key = intact.length ? pick(intact) : pick(pool);
    }
    const delta = forceKey ? 0.65 : clamp((0.32 + (1 - hpRatio) * 0.42) * tb.sysDmgMul, 0.22, 0.72);
    const prev = s[key];
    s[key] = clamp(s[key] + delta, 0, 1);

    if (key === 'wing') {
      if (prev < 0.05) s.wingSide = Math.random() < 0.5 ? -1 : 1;
      const sideTxt = s.wingSide > 0 ? 'ПРАВОЕ' : 'ЛЕВОЕ';
      this.pushFeed(`⚠ ПОВРЕЖДЕНИЕ: ${sideTxt} КРЫЛО (УВОД КРЕНА)`, 'boss');
    } else if (key === 'engine') {
      this.pushFeed('⚠ ПОВРЕЖДЕНИЕ: ДВИГАТЕЛЬ (ПОТЕРЯ ТЯГИ И ДЫМ)', 'boss');
    } else if (key === 'hud') {
      this.hudGlitchAmt = 1.0; this.hudGlitchT = 0.55;
      this.pushFeed('⚠ ПОВРЕЖДЕНИЕ: АВИОНИКА ИЛС (ПОМЕХИ И СБОЙ ГСН)', 'boss');
    }
    SFX.sysFail();
  },

  debugDamageSystems() {
    this.applySystemDamage(20, 'wing');
    this.applySystemDamage(20, 'engine');
    this.applySystemDamage(20, 'hud');
    this.hp = Math.min(this.hp, Math.max(25, Math.round(this.maxHp * 0.48)));
  },

  togglePadlock(force) {
    const want = force != null ? !!force : !this.padlock;
    if (!want) {
      if (this.padlock) {
        this.padlock = false;
        SFX.padlock(false);
        this.flashWeapHint('СЛЕЖЕНИЕ ОТКЛЮЧЕНО', false);
        HUD.updateBadges();
      }
      return;
    }
    if (!this.target || !this.target.alive) this.lockTargetUnderAim();
    if (!this.target || !this.target.alive) {
      this.padlock = false;
      this.flashWeapHint('СЛЕЖЕНИЕ: НЕТ ЦЕЛИ В РАДИУСЕ', true);
      SFX.click();
      return;
    }
    this.padlock = true;
    this.freeLook = false; this.freeYaw = 0; this.freePitch = 0;
    SFX.padlock(true);
    this.flashWeapHint(`◎ СЛЕЖЕНИЕ [${this.keyLbl('padlock')}]: ${this.target.name}`, false);
    HUD.updateBadges();
  },

  debugGrantLevel(n = 1) {
    for (let i = 0; i < n; i++) {
      PROGRESSION.level++;
      PROGRESSION.sp += SP_PER_LEVEL;
    }
    PROGRESSION.save();
    SFX.levelUp();
    HUD.updateMenu();
    HUD.syncHangarUI();
    HUD.syncTechTreeUI();
  },

  debugGrantSP(n = 5) {
    PROGRESSION.sp += n;
    PROGRESSION.save();
    SFX.unlockNode();
    HUD.updateMenu();
    HUD.syncHangarUI();
    HUD.syncTechTreeUI();
  },

  debugGrantXP(amount = 100) {
    this.grantXP(amount);
    HUD.updateMenu();
    HUD.syncHangarUI();
    HUD.syncTechTreeUI();
  },

  loadControlPrefs() {
    try {
      const rawV2 = localStorage.getItem(CTRL_KEY);
      const s = JSON.parse(rawV2 || localStorage.getItem(CTRL_KEY_OLD) || '{}') || {};
      if (rawV2 && (s.mode === 'mouse' || s.mode === 'mouse_expert')) {
        this.ctrlIdx = CTRL_MODES.indexOf(s.mode);
      } else {
        this.ctrlIdx = CTRL_MODES.indexOf('mouse_expert');
      }
      if (typeof s.invertPitch === 'boolean') this.invertPitch = s.invertPitch;
      if (typeof s.mouseSens === 'number' && Number.isFinite(s.mouseSens)) this.mouseSens = clamp(Math.round(s.mouseSens), 40, 220);
      if (typeof s.autoTarget === 'boolean') this.autoTarget = s.autoTarget;
      this.binds = Object.assign({}, DEFAULT_BINDS);
      if (s.binds && typeof s.binds === 'object') {
        for (const act in DEFAULT_BINDS) {
          const val = s.binds[act];
          if (typeof val === 'string' && val.length > 0 && val !== 'Escape' && val !== 'F4') {
            this.binds[act] = val;
          }
        }
      }
    } catch (e) {}
  },

  saveControlPrefs() {
    try {
      localStorage.setItem(CTRL_KEY, JSON.stringify({
        mode: this.ctrlMode, invertPitch: this.invertPitch, mouseSens: this.mouseSens,
        autoTarget: this.autoTarget, binds: this.binds
      }));
    } catch (e) {}
  },

  isCodeBound(code) {
    for (const act in this.binds) if (this.binds[act] === code) return true;
    return false;
  },

  isActionCode(act, code) {
    const prim = this.binds[act] || DEFAULT_BINDS[act];
    if (code === prim) return true;
    if (prim === DEFAULT_BINDS[act] && BIND_ALIASES[act]) {
      if (BIND_ALIASES[act].includes(code) && !this.isCodeBound(code)) return true;
    }
    return false;
  },

  isActionDown(act) {
    const prim = this.binds[act] || DEFAULT_BINDS[act];
    if (this.keys[prim]) return true;
    if (prim === DEFAULT_BINDS[act] && BIND_ALIASES[act]) {
      for (const al of BIND_ALIASES[act]) {
        if (this.keys[al] && !this.isCodeBound(al)) return true;
      }
    }
    return false;
  },

  keyLbl(act, shortMode) {
    return keyCodeLabel(this.binds[act] || DEFAULT_BINDS[act], shortMode);
  },

  setKeybind(act, code) {
    if (!DEFAULT_BINDS[act] || !code || code === 'Escape' || code === 'F4') return null;
    const prev = this.binds[act];
    let swapped = null;
    if (prev !== code) {
      for (const other in this.binds) {
        if (other !== act && this.binds[other] === code) {
          this.binds[other] = prev;
          swapped = other;
          break;
        }
      }
      this.binds[act] = code;
    }
    this.saveControlPrefs();
    HUD.updateBadges();
    HUD.syncWeaponBar();
    HUD.syncControlUI();
    return swapped;
  },

  resetKeybinds(act) {
    if (act && DEFAULT_BINDS[act]) {
      this.setKeybind(act, DEFAULT_BINDS[act]);
      return;
    }
    this.binds = Object.assign({}, DEFAULT_BINDS);
    this.saveControlPrefs();
    HUD.updateBadges();
    HUD.syncWeaponBar();
    HUD.syncControlUI();
  },

  setAutoTarget(v) {
    this.autoTarget = !!v;
    this.autoTargetManual = false;
    this.autoTargetSwitchCd = 0;
    this.saveControlPrefs();
    HUD.updateBadges();
    HUD.syncControlUI();
  },

  toggleAutoTarget() {
    if (this.autoTarget && this.autoTargetManual) {
      this.autoTargetManual = false;
      this.autoTargetSwitchCd = 0;
      SFX.targetSwitch();
      this.flashWeapHint('◎ АВТОЗАХВАТ ЦЕЛИ: ВОЗОБНОВЛЁН', false);
      HUD.updateBadges();
      return;
    }
    this.autoTarget = !this.autoTarget;
    this.autoTargetManual = false;
    this.autoTargetSwitchCd = 0;
    this.saveControlPrefs();
    SFX.click();
    this.flashWeapHint(this.autoTarget ? '◎ АВТОЗАХВАТ ЦЕЛИ: ВКЛ' : '◎ АВТОЗАХВАТ ЦЕЛИ: ВЫКЛ', false);
    HUD.updateBadges();
    HUD.syncControlUI();
  },

  loadHangarPrefs() {
    this.loadouts = {};
    this.tuning = {};
    for (const a of AIRCRAFT) {
      this.loadouts[a.id] = a.defLoadout.slice();
      this.tuning[a.id] = [null, null, null];
    }
    try {
      const s = JSON.parse(localStorage.getItem(HANGAR_KEY) || '{}') || {};
      const ai = AIRCRAFT.findIndex(a => a.id === s.aircraft);
      if (ai >= 0) this.acIdx = ai;
      if (s.loadouts && typeof s.loadouts === 'object') {
        for (const a of AIRCRAFT) {
          const arr = s.loadouts[a.id];
          if (Array.isArray(arr) && arr.length === a.slots && arr.every(id => id === null || (WEAPON_BY_ID[id] && a.allowed.includes(id)))) {
            this.loadouts[a.id] = arr.slice();
          }
        }
      }
      if (s.tuning && typeof s.tuning === 'object') {
        for (const a of AIRCRAFT) {
          const tarr = s.tuning[a.id];
          if (Array.isArray(tarr) && tarr.length === 3) {
            const aligned = [null, null, null];
            for (const id of tarr) {
              const mod = id ? TUNING_BY_ID[id] : null;
              const slot = mod ? TUNING_SLOT_BY_CAT[mod.cat] : null;
              if (slot && !aligned[slot.idx]) aligned[slot.idx] = id;
            }
            this.tuning[a.id] = aligned;
          }
        }
      }
    } catch (e) {}
    if (!PROGRESSION.isAcUnlocked(this.aircraft.id)) this.acIdx = 0;
    this.activeSlot = clamp(this.activeSlot, 0, this.aircraft.slots - 1);
    const _initLoad = this.loadout;
    if (!_initLoad[this.activeSlot]) {
      const _firstEq = _initLoad.findIndex(Boolean);
      if (_firstEq >= 0) this.activeSlot = _firstEq;
    }
  },

  saveHangarPrefs() {
    if (PROGRESSION.tempMode) return;
    try {
      localStorage.setItem(HANGAR_KEY, JSON.stringify({ aircraft: this.aircraft.id, loadouts: this.loadouts, tuning: this.tuning }));
    } catch (e) {}
  },

  setTuningSlot(slotIdx, modId, acObj) {
    const ac = acObj || this.aircraft;
    const slotMeta = TUNING_SLOTS[slotIdx];
    if (!slotMeta) return;
    const arr = this.getTuningFor(ac);
    if (!modId) {
      arr[slotIdx] = null;
    } else {
      const mod = TUNING_BY_ID[modId];
      if (!mod || mod.cat !== slotMeta.cat || !PROGRESSION.isModUnlocked(modId)) return;
      arr[slotIdx] = (arr[slotIdx] === modId) ? null : modId; // clicking active mod toggles cell empty
    }
    this.maxHp = Math.round(this.aircraft.hp * this.getTuningBonuses().hpMul);
    if (this.state !== 'play') { this.hp = this.maxHp; this.flareCharges = this.getTuningBonuses().flareMax; this.flareCd = 0; }
    this.saveHangarPrefs();
    HUD.updateBadges();
    HUD.updateMenu();
    HUD.syncHangarUI();
    HUD.syncWeaponBar();
  },

  setAircraft(id) {
    if (this.state === 'play') return; // aircraft switching strictly via Main Menu only
    if (!PROGRESSION.isAcUnlocked(id)) return;
    const idx = AIRCRAFT.findIndex(a => a.id === id);
    if (idx < 0) return;
    const prevMax = this.maxHp || 100;
    this.acIdx = idx;
    this.maxHp = Math.round(this.aircraft.hp * this.getTuningBonuses().hpMul);
    if (this.state === 'play' && this.alive) this.hp = Math.max(1, Math.round((this.hp / prevMax) * this.maxHp));
    else this.hp = this.maxHp;
    this.activeSlot = clamp(this.activeSlot, 0, this.aircraft.slots - 1);
    this.slotCd = [0, 0, 0, 0, 0]; this.slotFlash = [0, 0, 0, 0, 0]; this.slotVisCd = [0, 0, 0, 0, 0]; this.gunHeat = 0; this.gunOverheated = false; this.gunHeatDelay = 0; this.gunJamCd = 0; this.gunSmokeT = 0;
    this.flareCharges = this.getTuningBonuses().flareMax; this.flareCd = 0; this.flareGap = 0;
    this.lockProgress = 0; this.locked = false; this.wasLocked = false;
    if (typeof HUD !== 'undefined' && HUD.hangarSlot >= this.aircraft.slots) HUD.hangarSlot = 0;
    this.saveHangarPrefs();
    HUD.updateBadges();
    HUD.updateMenu();
    HUD.syncHangarUI();
    HUD.syncWeaponBar();
  },

  setSlotWeapon(slotIdx, weaponId, acObj) {
    const ac = acObj || this.aircraft;
    if (slotIdx < 0 || slotIdx >= ac.slots) return;
    if (!this.loadouts[ac.id]) this.loadouts[ac.id] = ac.defLoadout.slice();
    const arr = this.loadouts[ac.id];
    while (arr.length < ac.slots) arr.push(null);
    if (!weaponId) {
      arr[slotIdx] = null;
    } else {
      if (!WEAPON_BY_ID[weaponId] || !ac.allowed.includes(weaponId) || !PROGRESSION.isWeapUnlocked(weaponId)) return;
      const curEff = this.getLoadoutFor(ac)[slotIdx];
      arr[slotIdx] = (curEff === weaponId) ? null : weaponId; // clicking active weapon toggles slot empty
    }
    if (ac === this.aircraft) {
      this.slotCd[slotIdx] = 0; this.slotFlash[slotIdx] = 0; this.slotVisCd[slotIdx] = 0;
      this.lockProgress = 0; this.locked = false; this.wasLocked = false;
    }
    this.saveHangarPrefs();
    HUD.updateBadges();
    HUD.updateMenu();
    HUD.syncHangarUI();
    HUD.syncWeaponBar();
  },

  clearAllWeapons(acObj) {
    const ac = acObj || this.aircraft;
    this.loadouts[ac.id] = new Array(ac.slots).fill(null);
    if (ac === this.aircraft) {
      this.slotCd = [0, 0, 0, 0, 0]; this.slotFlash = [0, 0, 0, 0, 0]; this.slotVisCd = [0, 0, 0, 0, 0];
      this.lockProgress = 0; this.locked = false; this.wasLocked = false;
    }
    this.saveHangarPrefs();
    HUD.updateBadges();
    HUD.updateMenu();
    HUD.syncHangarUI();
    HUD.syncWeaponBar();
  },

  clearAllTuning(acObj) {
    const ac = acObj || this.aircraft;
    this.tuning[ac.id] = [null, null, null];
    this.maxHp = Math.round(this.aircraft.hp * this.getTuningBonuses().hpMul);
    if (this.state !== 'play') { this.hp = this.maxHp; this.flareCharges = this.getTuningBonuses().flareMax; this.flareCd = 0; }
    this.saveHangarPrefs();
    HUD.updateBadges();
    HUD.updateMenu();
    HUD.syncHangarUI();
    HUD.syncWeaponBar();
  },

  resetDefaultLoadout(acObj) {
    const ac = acObj || this.aircraft;
    const unlockedAllowed = ac.allowed.filter(id => PROGRESSION.isWeapUnlocked(id));
    if (!unlockedAllowed.length) {
      this.loadouts[ac.id] = ac.defLoadout.slice();
    } else {
      const pref = ac.defLoadout.filter(id => unlockedAllowed.includes(id));
      const pool = pref.length ? pref : unlockedAllowed;
      this.loadouts[ac.id] = Array.from({ length: ac.slots }, (_, i) => {
        const d = ac.defLoadout[i];
        return (d && unlockedAllowed.includes(d)) ? d : (pool[i % pool.length] || null);
      });
    }
    if (ac === this.aircraft) {
      this.slotCd = [0, 0, 0, 0, 0];
      this.activeSlot = clamp(this.activeSlot, 0, ac.slots - 1);
    }
    this.saveHangarPrefs();
    HUD.updateBadges();
    HUD.updateMenu();
    HUD.syncHangarUI();
    HUD.syncWeaponBar();
  },

  selectSlot(n) {
    const maxS = this.aircraft.slots;
    if (n < 1 || n > maxS) return;
    const idx = n - 1;
    if (idx === this.activeSlot) return;
    this.activeSlot = idx;
    this.lockProgress = 0; this.locked = false; this.wasLocked = false;
    const w = this.getActiveWeapon();
    SFX.weapSwitch(w ? w.cat : 'msl');
    if (w) {
      const kB = this.keyLbl('dropBomb'), kW = this.keyLbl('fireWeapon'), kL = this.keyLbl('lockAim');
      const hint = w.cat === 'bomb'
        ? `${w.name}: [${kB}] СБРОС · УДЕРЖ. [${kB}] КАМЕРА БОМБЫ`
        : w.guided
          ? `${w.name}: [${kL}] ЦЕЛЬ → [${kW}] ПУСК · УДЕРЖ. [${kW}] КАМЕРА`
          : w.id === 'rktl'
            ? `${w.name}: [${kW}] ЗАЛП НАР · УДЕРЖ. [${kW}] КАМЕРА`
            : `${w.name}: [${kW}] ТАКТИЧЕСКИЙ ЛАЗЕР`;
      this.flashWeapHint(hint, false);
    } else {
      this.flashWeapHint(PROGRESSION.unlockedWeap.length ? 'СЛОТ ПУСТ — СНАРЯДИТЕ В АНГАРЕ' : 'СЛОТ ПУСТ — ОТКРОЙТЕ МОДУЛИ В [★ ПРОКАЧКА]', true);
    }
    HUD.syncWeaponBar();
  },

  setCtrlMode(mode) {
    const idx = CTRL_MODES.indexOf(mode);
    if (idx < 0) return;
    this.ctrlIdx = idx;
    this.syncPlayerPose();
    this.saveControlPrefs();
    HUD.updateBadges();
    HUD.updateMenu();
    HUD.syncControlUI();
    if (typeof window.syncControlSettingsUI === 'function') window.syncControlSettingsUI();
  },

  setInvertPitch(v) {
    this.invertPitch = !!v;
    this.saveControlPrefs();
    HUD.updateBadges();
    HUD.syncControlUI();
    if (typeof window.syncControlSettingsUI === 'function') window.syncControlSettingsUI();
  },

  setMouseSens(v) {
    this.mouseSens = clamp(Math.round(v), 40, 220);
    this.saveControlPrefs();
    HUD.syncControlUI();
    if (typeof window.syncControlSettingsUI === 'function') window.syncControlSettingsUI();
  },

  syncPlayerPose() {
    const p = SQUAD.planes[0];
    const spd = Math.max(24, p.speed || AERO_CRUISE);
    p.vel.copy(p.dir).multiplyScalar(spd);
    p.speed = spd;
    this.aimYaw = Math.atan2(p.dir.x, p.dir.z);
    this.aimPitch = clamp(Math.asin(clamp(p.dir.y, -0.95, 0.95)), -1.35, 1.35);
    this.aimDir.copy(p.dir).normalize();
    this.pRate = this.qRate = this.rRate = 0;
    this.mouseDX = 0; this.mouseDY = 0;
  },

  openSettingsDrawer(toggle, tab) {
    if (window.SETTINGS_UI) {
      if (toggle === false) window.SETTINGS_UI.close(true);
      else if (toggle === true) window.SETTINGS_UI.open(tab, this.state === 'menu' ? 'menu' : 'pause');
      else if (window.SETTINGS_UI.isOpen()) window.SETTINGS_UI.close(false);
      else window.SETTINGS_UI.open(tab, this.state === 'menu' ? 'menu' : 'pause');
      return;
    }
    const d = document.getElementById('cfg');
    if (!d) return;
    if (toggle === false) d.classList.remove('open');
    else d.classList.toggle('open');
  },

  requestLock() {
    if (this.state !== 'play' || this.paused || !this.alive || HUD.controlsOpen || HUD.settingsOpen || (HUD.hangarOpen || HUD.treeOpen || HUD.debugOpen || HUD.dbgAuthOpen)) return;
    const c = document.getElementById('c');
    if (c && c.requestPointerLock && document.pointerLockElement !== c) {
      try {
        const res = c.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch (e) {}
    }
  },
  releaseLock() {
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (e) {}
    }
  },

  /* ---- Ordnance Camera Manager (Bomb Cam on Hold Space / Missile Cam on Hold RMB) ---- */
  resetOrdCam(smoothReturn) {
    const wasActive = this.ordCam.active;
    this.ordCam.active = false;
    this.ordCam.type = '';
    this.ordCam.name = '';
    this.ordCam.obj = null;
    this.ordCam.impactT = 0;
    this.ordCam.init = false;
    if (wasActive && smoothReturn) {
      this.syncPlayerPose();
      CAM.beginTransition(0.28);
    }
  },

  updateOrdnanceCam(dt) {
    const oc = this.ordCam;

    // Detect lastBomb detonation/impact while Space is held or Bomb Cam is watching
    if (this.lastBomb) {
      if (this.lastBomb.on) {
        this.lastBombWasOn = true;
        oc._lastBombPos = oc._lastBombPos || new V3();
        oc._lastBombPos.copy(this.lastBomb.p);
        oc._lastBombR = this.lastBomb.radius || 32;
      } else if (this.lastBombWasOn) {
        this.lastBombWasOn = false;
        if (this.isActionDown('dropBomb') || (oc.active && oc.type === 'bomb')) {
          oc.type = 'bomb';
          oc.name = this.lastBombName || 'БОМБА';
          oc.obj = null;
          oc.impactPos.copy(oc._lastBombPos || this.lastBomb.p);
          oc.impactT = 1.75;
          oc.impactR = clamp((oc._lastBombR || 32) * 1.15, 36, 72);
          oc.orbitAng = Math.atan2(camera.position.x - oc.impactPos.x, camera.position.z - oc.impactPos.z);
        }
      }
    }

    // Detect lastMissile impact/detonation while RMB is held or Missile Cam is watching
    if (this.lastMissile) {
      if (this.lastMissile.on) {
        this.lastMissileWasOn = true;
        oc._lastMslPos = oc._lastMslPos || new V3();
        oc._lastMslPos.copy(this.lastMissile.p);
      } else if (this.lastMissileWasOn) {
        this.lastMissileWasOn = false;
        if (this.isActionDown('fireWeapon') || (oc.active && oc.type === 'missile')) {
          oc.type = 'missile';
          oc.name = this.lastMissileName || 'РАКЕТА';
          oc.obj = null;
          oc.impactPos.copy(oc._lastMslPos || this.lastMissile.p);
          oc.impactT = 1.55;
          oc.impactR = 44;
          oc.orbitAng = Math.atan2(camera.position.x - oc.impactPos.x, camera.position.z - oc.impactPos.z);
        }
      }
    }

    if (oc.impactT > 0) oc.impactT = Math.max(0, oc.impactT - dt);

    const holdSpace = this.isActionDown('dropBomb') && !this.wheelOpen && (T - this.spaceDownT > 0.16);
    const holdRmb   = this.isActionDown('fireWeapon') && !this.wheelOpen && (T - this.rmbDownT > 0.16);

    const canBombLive   = !!(this.lastBomb && this.lastBomb.on);
    const canBombBlast  = oc.type === 'bomb' && oc.impactT > 0;
    const canMslLive    = !!(this.lastMissile && this.lastMissile.on);
    const canMslBlast   = oc.type === 'missile' && oc.impactT > 0;

    const wantBomb = holdSpace && (canBombLive || canBombBlast);
    const wantMsl  = holdRmb && (canMslLive || canMslBlast);

    if (wantBomb) {
      if (!oc.active || oc.type !== 'bomb') oc.init = false;
      oc.active = true;
      oc.type = 'bomb';
      oc.name = this.lastBombName || 'БОМБА';
      oc.obj = canBombLive ? this.lastBomb : null;
    } else if (wantMsl) {
      if (!oc.active || oc.type !== 'missile') oc.init = false;
      oc.active = true;
      oc.type = 'missile';
      oc.name = this.lastMissileName || 'РАКЕТА';
      oc.obj = canMslLive ? this.lastMissile : null;
    } else if (oc.active) {
      this.resetOrdCam(true);
    }
  },

  /* ---- Concentric Bullseye Radial Wingman Command Wheel (Inner 6 Orders + Outer 5-Formation Target Ring) ---- */
  openWheel() {
    if (this.wheelOpen || this.state !== 'play' || this.paused || !this.alive || HUD.controlsOpen || HUD.settingsOpen || (HUD.hangarOpen || HUD.treeOpen || HUD.debugOpen || HUD.dbgAuthOpen)) return;
    this.wheelOpen = true;
    this.wheelX = 0; this.wheelY = 0;
    this.wheelRing = null; this.wheelSel = -1; this.wheelFormSel = -1;
    this.wheelOuterOpen = false; this.wheelOuterAnim = 0; this.wheelLatchedOrd = -1;
    this.wheelOpenT = T;
    this.wheelLastCX = null; this.wheelLastCY = null;
    this.wheelClicked = false;
    this.mouseDX = 0; this.mouseDY = 0;
    SFX.wheelOpen();
  },
  updateWheelSelection() {
    const dist = Math.hypot(this.wheelX, this.wheelY);
    // Center hub deadzone prevents accidental selection when tapping TAB
    if (dist < 46) {
      this.wheelRing = null;
      this.wheelSel = -1;
      this.wheelFormSel = -1;
      this.wheelOuterOpen = false;
      this.wheelLatchedOrd = -1;
      return;
    }

    let ang = Math.atan2(this.wheelX, -this.wheelY);
    if (ang < 0) ang += TAU;

    // Outer concentric formation target ring (only active once cursor touches a formation-capable inner order!)
    if (this.wheelOuterOpen && dist >= 152 && this.wheelLatchedOrd >= 0) {
      const nF = WHEEL_FORM_ORDERS.length;
      const stepF = TAU / nF;
      const fIdx = Math.floor(((ang + stepF * 0.5) % TAU) / stepF) % nF;
      this.wheelRing = 'outer';
      this.wheelSel = this.wheelLatchedOrd;
      this.wheelFormSel = clamp(fIdx, 0, nF - 1);
      return;
    }

    // Inner primary 6-sector combat order ring
    const nO = WHEEL_AI_ORDERS.length;
    const stepO = TAU / nO;
    const oIdx = clamp(Math.floor(((ang + stepO * 0.5) % TAU) / stepO) % nO, 0, nO - 1);
    const ord = WHEEL_AI_ORDERS[oIdx];
    this.wheelRing = 'inner';
    this.wheelSel = oIdx;
    this.wheelFormSel = -1;

    if (ord && ord.hasForm) {
      if (!this.wheelOuterOpen) SFX.click();
      this.wheelOuterOpen = true;
      this.wheelLatchedOrd = oIdx;
    } else {
      this.wheelOuterOpen = false;
      this.wheelLatchedOrd = -1;
      if (dist > 146) {
        this.wheelX = this.wheelX / dist * 146;
        this.wheelY = this.wheelY / dist * 146;
      }
    }
  },
  applyWheelHover() {
    if (this.wheelSel < 0 || this.wheelSel >= WHEEL_AI_ORDERS.length) return false;
    const ord = WHEEL_AI_ORDERS[this.wheelSel];
    let changed = false;

    if (this.wheelRing === 'outer' && this.wheelFormSel >= 0 && this.wheelFormSel < WHEEL_FORM_ORDERS.length) {
      const fm = WHEEL_FORM_ORDERS[this.wheelFormSel];
      if (SQUAD.order !== ord.id) { SQUAD.setOrder(ord.id); changed = true; }
      if (SQUAD.form !== fm.id) { SQUAD.setFormation(fm.id); changed = true; }
      if (changed) {
        SFX.radio();
        HUD.updateBadges();
        this.pushFeed(`КРЫЛО: ${ord.label} · ${fm.label}`, 'ally');
      } else {
        SFX.click();
      }
      return true;
    }

    if (SQUAD.order !== ord.id) {
      SQUAD.setOrder(ord.id);
      SFX.radio();
      HUD.updateBadges();
      this.pushFeed(ord.hasForm ? `КРЫЛО: ${ord.label} · ${SQUAD_FORMATIONS[SQUAD.form]}` : `ИИ КРЫЛА: ${ord.label}`, 'ally');
    } else {
      SFX.click();
    }
    return true;
  },
  closeWheel(confirm) {
    if (!this.wheelOpen) return;
    if (confirm && !this.wheelClicked) {
      this.applyWheelHover();
    }
    this.wheelOpen = false;
    this.wheelX = 0; this.wheelY = 0;
    this.wheelRing = null; this.wheelSel = -1; this.wheelFormSel = -1;
    this.wheelOuterOpen = false; this.wheelOuterAnim = 0; this.wheelLatchedOrd = -1;
    this.wheelLastCX = null; this.wheelLastCY = null;
    this.wheelClicked = false;
  },

  startPlay(hardReset) {
    this.openSettingsDrawer(false);
    HUD.closeControls(true);
    HUD.closeHangar(true);
    HUD.closeTechTree(true);
    HUD.closeCredits(true);
    HUD.closeGuide(true);
    HUD.closeEncy(true);
    HUD.closeLangModal(true);
    HUD.closeEarlyAccess(true);
    HUD.closeCallsign(true);
    HUD.closeDebugAuth(true);
    HUD.closeDebug(true);
    this.closeWheel(false);
    this.resetOrdCam(false);
    const wasMenuOrWall = this.state !== 'play';
    this.state = 'play';
    this.alive = true;
    this.paused = false;
    this.maxHp = Math.round(this.aircraft.hp * this.getTuningBonuses().hpMul);
    this.hp = this.maxHp;
    this.invuln = 2.5;
    if (!PROGRESSION.isAcUnlocked(this.aircraft.id)) this.acIdx = 0;
    this.score = 0; this.kills = 0; this.bossKills = 0; this.runT = 0; this.runXP = 0; this.lvlBannerT = 0;
    this.gLoad = 1.0; this.maxG = 1.0; this.aoa = 2.8; this.beta = 0; this.mach = 0.68; this.vsi = 0;
    this.stalling = false; this.buffet = 0;
    this.inSpin = false; this.spinEnergy = 0; this.spinGrace = 1.5; this.spinAlarmT = 0;
    this.activeSlot = clamp(this.activeSlot, 0, this.aircraft.slots - 1);
    this.slotCd = [0, 0, 0, 0, 0]; this.slotFlash = [0, 0, 0, 0, 0]; this.slotVisCd = [0, 0, 0, 0, 0]; this.fireGap = 0; this.flareCd = 0; this.flareGap = 0; this.flareCharges = this.getTuningBonuses().flareMax; this.gunCd = 0; this.gunHeat = 0; this.gunOverheated = false; this.gunHeatDelay = 0; this.gunJamCd = 0; this.gunSmokeT = 0;
    this.laserT = 0; this.tlsSlot = -1; this.rktQueue = 0; this.rktAcc = 0; this.rktSlot = -1;
    this.lastBomb = null; this.lastBombWasOn = false;
    this.lastMissile = null; this.lastMissileWasOn = false;
    this.weapToast = ''; this.weapToastT = 0;
    this.thrSetting = 0.62; this.thrActual = 0.62; this.airbrake = false;
    this.bossNextKills = 14;
    this.target = null; this.autoTargetManual = false; this.autoTargetSwitchCd = 0; this.lockProgress = 0; this.locked = false; this.wasLocked = false;
    this.threatCount = 0; this.shake = 0; this.flashT = 0; this.hitMarkT = 0;
    this.waterSkim = 0; this.wasAB = false; this.wasSupersonic = false; this.wasAirbrake = false; this.sonicPulse = 0; this.chromaPulse = 0; this.hiSpeedK = 0; this.speedPhase = 0; this.cloudPhase = 0; this.rainPhase = 0; this.vaporConeK = 0;
    if (typeof HUD !== 'undefined' && HUD.clearChroma) HUD.clearChroma();
    this.pullUpAlarmT = 0; this.stallAlarmT = 0; this.flybyCd = 0;
    this.vneKmh = this.getVneKmh(); this.overspeed = 0; this.overspeedStress = 0; this.overspeedAlarmT = 0; this.overspeedDmgT = 0; this.overspeedSparkT = 0; this.overspeedWarned = false;
    this.gBlackout = 0; this.gRedout = 0; this.glocT = 0; this.gDazeT = 0; this.glocRed = false; this.glocHiSpd = false; this.gHeartT = 0; this.gStrainT = 0;
    this.sysDmg = { wing: 0, wingSide: 1, engine: 0, hud: 0 };
    this.sputterT = 0; this.engCough = 0; this.engBackfire = 0; this.engCoughT = 0; this.dmgSmokeT = 0; this.wingSmokeT = 0; this.hudGlitchT = 0; this.hudGlitchAmt = 0;
    this.altStarve = 0; this.altFlameout = 0; this.altSputterT = 0; this.altEngineOff = false; this.wasHighAlt = false; this.thrEffMul = 1;
    this.freeLook = false; this.freeYaw = 0; this.freePitch = 0; this.freeLastCX = null; this.freeLastCY = null; this.padlock = false;
    this.headX = 0; this.headY = 0; this.headZ = 0; this.recoilZ = 0; this.tailThreat = 0; this.tailHunterName = '';
    this.cockpitRadar.valid = false; this.cockpitRwrMfd.valid = false;
    this.deathTitle = 'БОРТ УНИЧТОЖЕН';
    this.resetSharkAttack();
    this.vortex = [[], []];
    this.feed = [];
    SQUAD.order = 'free'; SQUAD.form = 'finger'; SQUAD.formLocked = true;
    HUD.renderFeed(this.feed);
    HUD.hideModal();

    const p0 = SQUAD.planes[0];
    if (hardReset) {
      for (const m of MISSILES.pool) { m.on = false; m.dying = 0; m._gTagged = false; m._playerDumb = false; }
      for (const s of BOSSES.shells) s.on = false;
      for (const b of BOSSES.beams) b.on = false;
      for (const b of this.bullets) b.on = false;
      for (const b of this.bombs) b.on = false;
      for (const b of BURSTS.pool) b.t = b.life;
      for (const q of GLOW.parts) q.age = q.life;
      for (const f of FLARES.pool) f.on = false;
      if (typeof DEBRIS !== 'undefined') DEBRIS.clear();
      ATMOS.flash = 0;
      for (const b of ATMOS.bolts) b.on = false;
      ATMOS.clearWakes();
      if (TERRAIN.uniforms && TERRAIN.uniforms.uFlash) TERRAIN.uniforms.uFlash.value = 0;
      if (scene && scene.background) {
        if (scene.background === PAL.bg) scene.background = PAL.bg.clone();
        scene.background.copy(PAL.bg);
      }
      for (const e of ENEMIES.list.slice()) ENEMIES.free(e);

      const h = rand(0, TAU);
      const y = Math.max(105, TERRAIN.height(0, 0) + 75);
      p0.alive = true; p0.man = null; p0.flareT = 0;
      p0.place(_gmP.set(0, y, 0), h, 0);
      p0.speed = p0.tgtSpeed = AERO_CRUISE;
      p0.vel.copy(p0.dir).multiplyScalar(p0.speed);
      p0.trail.reset(p0.pos);
      ROUTE.syncToPlane(p0);
      for (let i = 1; i < SQUAD.planes.length; i++) {
        const w = SQUAD.planes[i];
        w.man = null; w.mode = 'reposition'; w.modeT = 1;
        ROUTE.slot(FORMATIONS.finger[i], _gmP);
        w.place(_gmP, h, 0);
        w.trail.reset(w.pos);
      }
      this.takeoverT = 0;
      this.takeoverMaxT = 0;
      CAM.chaseInit = false;
      CAM.transDur = 0;
      CAM.transAnchor = null;
    } else {
      p0.alive = true; p0.man = null; p0.evadeAt = -1;
      const minY = TERRAIN.height(p0.pos.x, p0.pos.z) + 22;
      if (p0.pos.y < minY) p0.pos.y = minY;
      p0.speed = Math.max(p0.speed, AERO_CRUISE);
      p0.vel.copy(p0.dir).multiplyScalar(p0.speed);
      if (p0.pos.y < minY + 12 && p0.vel.y < 0) p0.vel.y = 0;
      ROUTE.syncToPlane(p0);
      for (const m of MISSILES.pool) if (m.on && m.enemy && m.target === p0) { m.lock = 0; m.hit = false; }
      if (wasMenuOrWall) {
        // Smooth autopilot leveling + anchored camera swoop right behind the visible showcase jet!
        this.takeoverT = 1.25;
        this.takeoverMaxT = 2.50;
        this.invuln = 3.6;
        CAM.beginTransition(1.25, p0.pos);
      } else {
        this.takeoverT = 0;
        this.takeoverMaxT = 0;
      }
    }

    this.syncPlayerPose();
    AUD.combat = true; AUD.holdUntil = 0; AUD.heavy = 0.45;
    if (ENEMIES.resetDirector) ENEMIES.resetDirector();
    if (ENEMIES.alive < 2) { ENEMIES.wasFighting = true; ENEMIES.near = true; ENEMIES.waveT = 1.0; }

    HUD.applyState();
    HUD.updateBadges();
    HUD.syncWeaponBar();
    this.pushFeed(this.takeoverT > 0 ? '◎ АВТОПИЛОТ: ВЫРАВНИВАНИЕ БОРТА...' : `${CFG.squad} 1 — УПРАВЛЕНИЕ ПРИНЯТО`, 'ally');
    this.requestLock();
  },

  returnToMenu() {
    this.releaseLock();
    this.openSettingsDrawer(false);
    HUD.closeControls(true);
    HUD.closeHangar(true);
    HUD.closeTechTree(true);
    HUD.closeCredits(true);
    HUD.closeGuide(true);
    HUD.closeEncy(true);
    HUD.closeLangModal(true);
    HUD.closeEarlyAccess(true);
    HUD.closeCallsign(true);
    HUD.closeDebugAuth(true);
    HUD.closeDebug(true);
    this.closeWheel(false);
    this.resetOrdCam(false);
    this.paused = false;
    this.keys = {}; this.mouseL = this.mouseR = false; this.mouseDX = this.mouseDY = 0;
    HUD.hideModal();
    const p0 = SQUAD.planes[0];
    p0.alive = true; p0.mode = 'reposition'; p0.modeT = 1;
    if (!this.alive) {
      p0.pos.y = Math.max(95, TERRAIN.height(p0.pos.x, p0.pos.z) + 60);
      p0.trail.reset(p0.pos);
      this.alive = true;
    }
    this.takeoverT = 0; this.takeoverMaxT = 0;
    this.waterSkim = 0; this.sonicPulse = 0; this.chromaPulse = 0; this.hiSpeedK = 0; if (typeof HUD !== 'undefined' && HUD.clearChroma) HUD.clearChroma(); this.freeLook = false; this.freeYaw = 0; this.freePitch = 0; this.padlock = false; this.gBlackout = 0; this.gRedout = 0; this.glocT = 0; this.gDazeT = 0; this.glocRed = false; this.glocHiSpd = false; this.cockpitRadar.valid = false; this.cockpitRwrMfd.valid = false; this.resetSharkAttack(); SFX.silenceLoops();
    this.state = 'menu';
    if (typeof SQUAD.resetMenuOrbit === 'function') SQUAD.resetMenuOrbit(p0);
    CAM.beginTransition(1.1, p0.pos);
    HUD.applyState();
    HUD.updateMenu();
  },

  enterWallpaper() {
    this.releaseLock();
    this.openSettingsDrawer(false);
    HUD.closeControls(true);
    HUD.closeHangar(true);
    HUD.closeTechTree(true);
    HUD.closeCredits(true);
    HUD.closeGuide(true);
    HUD.closeEncy(true);
    HUD.closeLangModal(true);
    HUD.closeEarlyAccess(true);
    HUD.closeCallsign(true);
    HUD.closeDebugAuth(true);
    HUD.closeDebug(true);
    this.closeWheel(false);
    this.resetOrdCam(false);
    this.paused = false;
    this.takeoverT = 0; this.takeoverMaxT = 0;
    this.waterSkim = 0; this.sonicPulse = 0; this.chromaPulse = 0; this.hiSpeedK = 0; if (typeof HUD !== 'undefined' && HUD.clearChroma) HUD.clearChroma(); this.freeLook = false; this.freeYaw = 0; this.freePitch = 0; this.padlock = false; this.gBlackout = 0; this.gRedout = 0; this.glocT = 0; this.gDazeT = 0; this.glocRed = false; this.glocHiSpd = false; this.cockpitRadar.valid = false; this.cockpitRwrMfd.valid = false; this.resetSharkAttack(); SFX.silenceLoops();
    this.state = 'wallpaper';
    SQUAD.planes[0].alive = true;
    SQUAD.planes[0].mode = 'rejoin';
    HUD.applyState();
  },

  togglePause(force) {
    this.paused = force != null ? force : !this.paused;
    this.keys = {}; this.mouseL = this.mouseR = false; this.mouseDX = this.mouseDY = 0;
    this.freeLook = false; this.freeYaw = 0; this.freePitch = 0; this.freeLastCX = null; this.freeLastCY = null;
    this.closeWheel(false);
    this.resetOrdCam(false);
    if (this.paused) {
      this.chromaPulse = 0;
      if (typeof HUD !== 'undefined' && HUD.clearChroma) HUD.clearChroma();
      SFX.silenceLoops();
      this.releaseLock();
      HUD.showModal('ПАУЗА', false);
    } else {
      this.openSettingsDrawer(false);
      HUD.closeControls(true);
      HUD.closeHangar(true);
      HUD.hideModal();
      this.requestLock();
    }
  },

  bindInput() {
    const typing = () => {
      const a = document.activeElement;
      return a && (a.tagName === 'INPUT' || a.tagName === 'SELECT' || a.tagName === 'TEXTAREA');
    };
    const preventCodes = new Set(['Space', 'Tab', 'F4', 'AltLeft', 'AltRight', 'Backquote', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    const isGameModCombo = e => {
      if (!e.altKey && !e.ctrlKey) return false;
      if (this.state !== 'play' || this.paused || !this.alive) return false;
      if (HUD.controlsOpen || HUD.settingsOpen || HUD.hangarOpen || HUD.treeOpen || HUD.debugOpen || HUD.dbgAuthOpen) return false;
      return /^(Key[A-Z]|Digit[0-9]|Space|Tab|Enter|Backquote|Arrow|Alt|Control)/.test(e.code);
    };
    const canvas = document.getElementById('c');

    const handleActionDown = code => {
      if (this.isActionCode('freeLook', code)) {
        if (!this.wheelOpen && !this.ordCam.active && this.takeoverT <= 0) {
          this.freeLook = true;
          this.freeLastCX = null; this.freeLastCY = null;
          this.mouseDX = 0; this.mouseDY = 0;
        }
        return true;
      }
      if (this.isActionCode('padlock', code)) { if (this.takeoverT <= 0) this.togglePadlock(); return true; }
      if (this.isActionCode('wheel', code)) { if (this.takeoverT <= 0) this.openWheel(); return true; }
      if (this.isActionCode('dropBomb', code)) {
        if (this.takeoverT > 0) return true;
        this.spaceDownT = T;
        this.dropSelectedBomb();
        return true;
      }
      if (this.isActionCode('fireWeapon', code)) {
        if (this.takeoverT > 0) return true;
        this.rmbDownT = T;
        this.fireSelectedSlot();
        return true;
      }
      if (this.isActionCode('lockAim', code)) {
        if (this.freeLook) {
          this.lockTargetUnderAim();
          if (this.target && this.target.alive) this.togglePadlock(true);
        } else {
          this.lockTargetUnderAim();
        }
        return true;
      }
      if (this.isActionCode('cycleTarget', code)) { this.cycleTarget(); return true; }
      if (this.isActionCode('autoTarget', code))  { this.toggleAutoTarget(); return true; }
      if (this.isActionCode('slot1', code)) { this.selectSlot(1); return true; }
      if (this.isActionCode('slot2', code)) { this.selectSlot(2); return true; }
      if (this.isActionCode('slot3', code)) { this.selectSlot(3); return true; }
      if (this.isActionCode('slot4', code)) { this.selectSlot(4); return true; }
      if (this.isActionCode('slot5', code)) { this.selectSlot(5); return true; }
      if (this.isActionCode('camera', code)) { this.camIdx = (this.camIdx + 1) % CAM_MODES.length; CAM.chaseInit = false; HUD.updateBadges(); return true; }
      if (this.isActionCode('horizon', code)) { HUD.toggleHorizon(); return true; }
      if (this.isActionCode('radar', code)) { HUD.cycleRadar(); return true; }
      if (this.isActionCode('mute', code)) { SFX.setMuted(!SFX.muted); HUD.updateBadges(); return true; }
      if (this.isActionCode('flares', code)) { this.popFlares(); return true; }
      return false;
    };

    const handleActionUp = code => {
      if (this.isActionCode('freeLook', code) && !this.isActionDown('freeLook')) {
        this.freeLook = false;
        this.freeYaw = 0; this.freePitch = 0;
        this.freeLastCX = null; this.freeLastCY = null;
        if (typeof CAM !== 'undefined') CAM.lookYaw = angleWrap(CAM.lookYaw);
      }
      if (this.isActionCode('wheel', code) && this.wheelOpen && !this.isActionDown('wheel')) {
        this.closeWheel(true);
      }
    };

    window.addEventListener('keydown', e => {
      if (typing()) return;
      if (window.SETTINGS_UI && window.SETTINGS_UI.isCapturing && window.SETTINGS_UI.isCapturing()) return;
      SFX.unlock();
      if (preventCodes.has(e.code) || isGameModCombo(e)) e.preventDefault();
      const wasDown = !!this.keys[e.code];
      this.keys[e.code] = true;
      if (wasDown) return;

      // F4 toggles the universal Debug Menu from ANY screen (Main Menu, Hangar, Tech Tree, In-Game, Pause)
      if (e.code === 'F4') {
        e.preventDefault();
        SFX.click();
        HUD.toggleDebug();
        return;
      }
      if (HUD.dbgAuthOpen) {
        if (e.code === 'Escape') { SFX.click(); HUD.closeDebugAuth(); }
        return;
      }
      if (HUD.debugOpen) {
        if (e.code === 'Escape') { SFX.click(); HUD.closeDebug(); }
        return;
      }
      if (HUD.settingsOpen && window.SETTINGS_UI) {
        if (e.code === 'Escape') { SFX.click(); window.SETTINGS_UI.close(false); }
        return;
      }
      if (HUD.controlsOpen) {
        if (e.code === 'Escape') { SFX.click(); HUD.closeControls(); }
        return;
      }
      if (HUD.treeOpen) {
        if (e.code === 'Escape') { SFX.click(); HUD.closeTechTree(); }
        return;
      }
      if (HUD.langOpen) {
        if (e.code === 'Enter' && HUD.langModal.confirm) HUD.langModal.confirm();
        return;
      }
      if (HUD.eaOpen) {
        if ((e.code === 'Enter' || e.code === 'Escape' || e.code === 'Space') && HUD.eaModal.confirm) HUD.eaModal.confirm();
        return;
      }
      if (HUD.callsignOpen) {
        if (e.code === 'Escape') { SFX.click(); HUD.closeCallsign(); }
        return;
      }
      if (HUD.creditsOpen) {
        if (e.code === 'Escape') { SFX.click(); HUD.closeCredits(); }
        return;
      }
      if (HUD.guideOpen) {
        if (e.code === 'Escape') { SFX.click(); HUD.closeGuide(); }
        return;
      }
      if (HUD.encyOpen) {
        if (e.code === 'Escape') { SFX.click(); HUD.closeEncy(); }
        return;
      }
      if (HUD.hangarOpen) {
        if (e.code === 'Escape') { SFX.click(); HUD.closeHangar(); }
        else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp')   { e.preventDefault(); SFX.click(); HUD.stepAircraft(-1); }
        else if (e.code === 'ArrowRight' || e.code === 'ArrowDown') { e.preventDefault(); SFX.click(); HUD.stepAircraft(1); }
        return;
      }

      if (this.state === 'menu') {
        if (e.code === 'Enter' || e.code === 'Space') { SFX.click(); HUD.closeSupport(); this.startPlay(false); }
        else if (e.code === 'Escape') { HUD.closeSupport(); this.openSettingsDrawer(false); }
        return;
      }
      if (this.state === 'wallpaper') {
        if (e.code === 'KeyO' || e.code === 'Escape') this.returnToMenu();
        return;
      }

      if (e.code === 'KeyO' && !this.isCodeBound('KeyO')) { this.returnToMenu(); return; }
      if (e.code === 'Escape' || this.isActionCode('pause', e.code)) {
        if (this.wheelOpen) { this.closeWheel(false); return; }
        if (this.alive) this.togglePause();
        else if (HUD.el && HUD.el.modal && !HUD.el.modal.classList.contains('on')) HUD.showModal(this.deathTitle || 'БОРТ УНИЧТОЖЕН', true);
        return;
      }
      if (e.code === 'KeyR' && (!this.alive || this.paused)) { this.startPlay(true); return; }
      if (this.paused || !this.alive) return;

      handleActionDown(e.code);
    }, true);

    window.addEventListener('keyup', e => {
      this.keys[e.code] = false;
      if (isGameModCombo(e)) e.preventDefault();
      if (this.isActionCode('freeLook', e.code) || this.isActionCode('wheel', e.code)) e.preventDefault();
      handleActionUp(e.code);
    }, true);

    window.addEventListener('blur', () => {
      SFX.silenceLoops();
      this.freeLook = false; this.freeYaw = 0; this.freePitch = 0; this.freeLastCX = null; this.freeLastCY = null;
      this.keys = {}; this.mouseL = this.mouseR = false; this.mouseDX = this.mouseDY = 0;
      this.closeWheel(false);
      this.resetOrdCam(false);
    });

    document.addEventListener('pointerlockchange', () => {
      const nowLocked = document.pointerLockElement === canvas;
      if (this.ptrLocked && !nowLocked && this.state === 'play' && this.alive && !this.paused && !HUD.controlsOpen && !HUD.settingsOpen && !(HUD.hangarOpen || HUD.treeOpen || HUD.debugOpen || HUD.dbgAuthOpen)) {
        this.togglePause(true);
      }
      this.ptrLocked = nowLocked;
    });

    window.addEventListener('mousemove', e => {
      if (this.state !== 'play' || this.paused || !this.alive || HUD.controlsOpen || HUD.settingsOpen || (HUD.hangarOpen || HUD.treeOpen || HUD.debugOpen || HUD.dbgAuthOpen)) return;

      if (this.wheelOpen) {
        // Ignore first 55ms of residual flight steering momentum right as TAB is pressed
        if (T - this.wheelOpenT < 0.055) {
          this.wheelLastCX = e.clientX;
          this.wheelLastCY = e.clientY;
          return;
        }
        let dx = 0, dy = 0;
        if (this.ptrLocked) {
          dx = e.movementX * 0.85;
          dy = e.movementY * 0.85;
        } else {
          if (this.wheelLastCX != null) {
            const invU = 0.95 / ((HUD.uiScale || 1) * (HUD.wheelScale || 1));
            dx = (e.clientX - this.wheelLastCX) * invU;
            dy = (e.clientY - this.wheelLastCY) * invU;
          }
          this.wheelLastCX = e.clientX;
          this.wheelLastCY = e.clientY;
        }
        this.wheelX += dx;
        this.wheelY += dy;
        const d = Math.hypot(this.wheelX, this.wheelY);
        const maxR = this.wheelOuterOpen ? 230 : 146;
        if (d > maxR) { this.wheelX = this.wheelX / d * maxR; this.wheelY = this.wheelY / d * maxR; }
        this.updateWheelSelection();
        return;
      }

      // While autopilot flies the plane or pilot is unconscious (G-LOC), ignore mouse steering!
      if (this.ordCam.active || this.takeoverT > 0 || this.glocT > 0) return;

      // Free Look (Hold Alt): orbit view around jet or look around cockpit WITHOUT changing flight heading!
      if (this.freeLook) {
        let dx = 0, dy = 0;
        if (this.ptrLocked) {
          dx = e.movementX;
          dy = e.movementY;
        } else {
          if (this.freeLastCX != null) {
            dx = e.clientX - this.freeLastCX;
            dy = e.clientY - this.freeLastCY;
          }
          this.freeLastCX = e.clientX;
          this.freeLastCY = e.clientY;
        }
        const sensX = (this.camMode === 'cockpit' ? 0.0038 : 0.0036) * (this.mouseSens / 100);
        const sensY = (this.camMode === 'cockpit' ? 0.0030 : 0.0026) * (this.mouseSens / 100);
        if (this.camMode === 'cockpit') {
          this.freeYaw = clamp(this.freeYaw - dx * sensX, -2.68, 2.68);
          this.freePitch = clamp(this.freePitch - dy * sensY, -1.18, 1.32);
        } else {
          // External 360° aircraft inspection orbit: unlimited yaw, gentle pitch
          this.freeYaw -= dx * sensX;
          this.freePitch = clamp(this.freePitch - dy * sensY, -1.08, 1.24);
        }
        return;
      }

      this.mouseMoved = true;
      this.mouseNX = clamp((e.clientX / Math.max(1, window.innerWidth)) * 2 - 1, -1, 1);
      this.mouseNY = clamp((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1, -1, 1);
      if (this.ptrLocked) {
        const mdx = clamp(e.movementX || 0, -120, 120);
        const mdy = clamp(e.movementY || 0, -120, 120);
        this.mouseDX += mdx;
        this.mouseDY += mdy;
      }
    });

    window.addEventListener('wheel', e => {
      if (this.state !== 'play' || this.paused || !this.alive || HUD.controlsOpen || HUD.settingsOpen || (HUD.hangarOpen || HUD.treeOpen || HUD.debugOpen || HUD.dbgAuthOpen) || this.wheelOpen || this.ordCam.active || this.takeoverT > 0) return;
      const raw = e.deltaMode === 1 ? e.deltaY * 33.33 : e.deltaMode === 2 ? e.deltaY * 120 : e.deltaY;
      if (!raw) return;
      if (this.freeLook && this.camMode !== 'cockpit') {
        const zStep = clamp(raw / 100, -1.6, 1.6) * 0.09;
        this.freeZoom = clamp((this.freeZoom || 1) + zStep, 0.55, 1.9);
        return;
      }
      // Smooth proportional throttle step: ~3% per standard wheel click, sub-percent on smooth trackpads
      const step = clamp(-raw / 100, -1.6, 1.6) * 0.03;
      this.thrSetting = clamp(this.thrSetting + step, 0.12, 1.35);
    }, { passive: true });

    canvas.addEventListener('mousedown', e => {
      if (this.state !== 'play' || this.paused || !this.alive || HUD.controlsOpen || HUD.settingsOpen || (HUD.hangarOpen || HUD.treeOpen || HUD.debugOpen || HUD.dbgAuthOpen)) return;
      if (e.button === 1 || e.button === 3 || e.button === 4) e.preventDefault();
      SFX.unlock();
      if (this.wheelOpen) {
        if (e.button === 0) {
          if (this.applyWheelHover()) {
            this.wheelClicked = true;
            if (this.wheelRing === 'outer' || !this.wheelOuterOpen) {
              this.closeWheel(false);
            }
          }
        } else if (e.button === 2) {
          this.closeWheel(false);
        }
        return;
      }
      if (!this.ptrLocked) this.requestLock();
      const mCode = `Mouse${e.button}`;
      const wasDown = !!this.keys[mCode];
      this.keys[mCode] = true;
      if (e.button === 0) this.mouseL = true;
      else if (e.button === 2) this.mouseR = true;
      if (!wasDown) handleActionDown(mCode);
    });
    canvas.addEventListener('auxclick', e => { if ((e.button === 1 || e.button === 3 || e.button === 4) && this.state === 'play') e.preventDefault(); });
    window.addEventListener('mouseup', e => {
      const mCode = `Mouse${e.button}`;
      this.keys[mCode] = false;
      if (e.button === 0) this.mouseL = false;
      else if (e.button === 2) this.mouseR = false;
      handleActionUp(mCode);
    });
    // Block browser right-click context menu everywhere (menus, modals, HUD & canvas)
    window.addEventListener('contextmenu', e => { e.preventDefault(); }, { capture: true });
    document.oncontextmenu = () => false;
  },

  pushFeed(text, cls) {
    this.feed.unshift({ text, cls: cls || '', t: 4.0 });
    if (this.feed.length > 5) this.feed.pop();
    HUD.renderFeed(this.feed);
  },

  /* ---- Aerodynamic Flight Model + Safety Autopilot during Bomb/Missile Camera ---- */
  controlPlane(p, dt) {
    const ac = this.aircraft;
    const tb = this.getTuningBonuses(ac);
    const isTakeover = this.takeoverT > 0;
    const autoSafe = this.ordCam.active || isTakeover;
    const upK = !autoSafe && this.isActionDown('pitchUp') ? 1 : 0;
    const dnK = !autoSafe && this.isActionDown('pitchDown') ? 1 : 0;
    const ltK = !autoSafe && this.isActionDown('rollLeft') ? 1 : 0;
    const rtK = !autoSafe && this.isActionDown('rollRight') ? 1 : 0;
    const yL  = !autoSafe && this.isActionDown('yawLeft') ? 1 : 0;
    const yR  = !autoSafe && this.isActionDown('yawRight') ? 1 : 0;
    const ab  = !autoSafe && this.isActionDown('afterburner') ? 1 : 0;
    const brk = !autoSafe && this.isActionDown('airbrake') ? 1 : 0;

    let pitchKey = upK - dnK;
    if (this.invertPitch) pitchKey = -pitchKey;
    const rollKey = rtK - ltK;
    const yawKey  = yR - yL;

    _gmR.crossVectors(p.dir, p.up);
    if (_gmR.lengthSq() < 1e-6) _gmR.set(1, 0, 0); else _gmR.normalize();

    let spd = p.vel.length();
    if (spd < 1) { p.vel.copy(p.dir).multiplyScalar(AERO_CRUISE); spd = AERO_CRUISE; }
    _gmV.copy(p.vel).divideScalar(spd);

    const rho = Math.exp(-Math.max(0, p.pos.y) / 960);
    const q = (spd * spd) / (AERO_CRUISE * AERO_CRUISE) * rho;

    let vFwd = p.vel.dot(p.dir);
    let vUp  = p.vel.dot(p.up);
    let vRgt = p.vel.dot(_gmR);
    let aoaRad  = Math.atan2(-vUp, Math.max(2.0, vFwd));
    let betaRad = Math.atan2(vRgt, Math.max(2.0, vFwd));
    const aoaDegNow = aoaRad / DEG;
    const betaDegNow = betaRad / DEG;

    const stallSpd = ac.stallSpd;
    const critAoA = 20.5 * ac.spinResist * tb.spinMul;
    const ctrlEff = clamp(q / 0.44, 0.18, 1.12);
    const gComp = clamp(AERO_CRUISE / Math.max(AERO_CRUISE, spd * 0.82), 0.50, 1.0);
    const stallK = clamp((stallSpd - spd) / 5.5, 0, 1);

    let rollCmd = 0, pitchCmd = 0, yawCmd = 0;

    if (autoSafe) {
      /* ---- Safety Leveling & Terrain-Avoidance Autopilot (Launch Handover & Ordnance Cam) ---- */
      this.airbrake = false;
      this.mouseDX = 0; this.mouseDY = 0;
      // Sample terrain ahead along horizontal heading to smoothly climb over water & mountains!
      _gmD.set(p.dir.x, 0, p.dir.z);
      if (_gmD.lengthSq() < 0.01) _gmD.set(0, 0, 1); else _gmD.normalize();
      let maxGnd = TERRAIN.height(p.pos.x, p.pos.z);
      for (const dist of [45, 110, 190, 290, 380]) {
        maxGnd = Math.max(maxGnd, TERRAIN.height(p.pos.x + _gmD.x * dist, p.pos.z + _gmD.z * dist));
      }
      const minClear = isTakeover ? 76 : 65;
      const safeAlt = clamp(Math.max(p.pos.y, maxGnd + minClear), maxGnd + minClear, CEIL - 35);
      const wantPitch = clamp((safeAlt - p.pos.y) * (isTakeover ? 0.022 : 0.016), -0.05, 0.44);
      const cp = Math.cos(wantPitch), sp = Math.sin(wantPitch);
      _gmT.set(_gmD.x * cp, sp, _gmD.z * cp).normalize();

      // Add trim AoA to maintain level flight against gravity
      const reqAoA = clamp((1.0 / Math.max(0.35, q) - 0.22) / 17.5, -0.05, 0.24);
      _gmUp.copy(UP).addScaledVector(p.dir, -p.dir.y);
      if (_gmUp.lengthSq() < 0.01) _gmUp.copy(p.up); else _gmUp.normalize();
      _gmT.addScaledVector(_gmUp, reqAoA).normalize();

      const pitchErr = Math.atan2(_gmT.dot(p.up), Math.max(0.1, _gmT.dot(p.dir)));
      const yawErr   = Math.atan2(_gmT.dot(_gmR), Math.max(0.1, _gmT.dot(p.dir)));
      _gmAx.crossVectors(p.up, _gmUp);
      const bankErr  = Math.atan2(_gmAx.dot(p.dir), p.up.dot(_gmUp));

      rollCmd  = clamp(bankErr * (isTakeover ? 3.2 : 2.4), -1, 1);
      // Wait for wings to roll mostly upright if inverted before pulling strongly on pitch
      const uprightK = p.up.y < 0.15 ? 0.25 : 1.0;
      pitchCmd = clamp(pitchErr * (isTakeover ? 3.8 : 3.4) * uprightK, -1, 1);
      yawCmd   = clamp(yawErr * 1.9, -1, 1);

      // Keep speed comfortably above cruise/stall, boost thrust if climbing
      const thrSafe = (spd < Math.max(stallSpd + 12, AERO_CRUISE) || wantPitch > 0.12) ? 1.18 : 0.72;
      this.thrActual += (thrSafe - this.thrActual) * Math.min(1, dt * 4.2);

      // Keep aimDir synced smoothly to plane nose so handover has zero jerk
      this.aimDir.copy(p.dir);
      this.aimYaw = Math.atan2(p.dir.x, p.dir.z);
      this.aimPitch = clamp(Math.asin(clamp(p.dir.y, -0.95, 0.95)), -1.35, 1.35);

      // Clear any spin/stall smoothly during autopilot
      this.spinEnergy = Math.max(0, this.spinEnergy - dt * 2.5);
      if (this.inSpin && this.spinEnergy < 0.25) this.inSpin = false;

      // Launch handover timer: finish when camera arrived AND plane is level & safely above water/terrain!
      if (isTakeover) {
        this.takeoverT = Math.max(0, this.takeoverT - dt);
        this.takeoverMaxT = Math.max(0, this.takeoverMaxT - dt);
        const levelAndSafe = p.up.y > 0.90 && p.dir.y > -0.07 && p.vel.y > -3.0 && p.agl > 36;
        if (this.takeoverT <= 0) {
          if (!levelAndSafe && this.takeoverMaxT > 0) {
            this.takeoverT = 0.08;
          } else {
            this.takeoverT = 0;
            this.takeoverMaxT = 0;
            this.invuln = Math.max(this.invuln, 1.4);
            this.syncPlayerPose();
            SFX.radio();
            this.pushFeed(`${CFG.squad} 1 — УПРАВЛЕНИЕ ПЕРЕДАНО`, 'ally');
          }
        }
      }
    } else {
      // Normal manual throttle & mouse/keyboard flight control
      this.airbrake = !!brk;
      const thrCmd = ab ? 1.35 : brk ? 0.12 : this.thrSetting;
      this.thrActual += (thrCmd - this.thrActual) * (1 - Math.exp(-dt * (ab ? 5.2 : 3.8)));

      if (this.ctrlMode === 'mouse') {
        const sens = 0.0023 * (this.mouseSens / 100);
        // Strictly world-horizon-aligned 3D mouse aim (UP is always world UP — world never tilts in Arcade!)
        let dYaw = 0, dPit = 0;
        if (this.ptrLocked) {
          dYaw = -this.mouseDX * sens;
          dPit = (this.invertPitch ? 1 : -1) * this.mouseDY * sens;
          this.mouseDX = 0; this.mouseDY = 0;
        } else if (this.mouseMoved && !this.wheelOpen) {
          const dz = (v, d) => Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d);
          const mx = dz(this.mouseNX, 0.06), my = dz(this.mouseNY, 0.06);
          const sensK = this.mouseSens / 100;
          dYaw = -mx * 2.0 * sensK * dt;
          dPit = my * (this.invertPitch ? 1 : -1) * 1.35 * sensK * dt;
        }
        if (dYaw) this.aimDir.applyAxisAngle(UP, dYaw);
        if (dPit) {
          _gmD.crossVectors(this.aimDir, UP);
          if (_gmD.lengthSq() > 1e-4) {
            _gmD.normalize();
            const curPit = Math.asin(clamp(this.aimDir.y, -1, 1));
            const newPit = clamp(curPit + dPit, -1.28, 1.28); // ±73° clean arcade pitch envelope
            const dp = newPit - curPit;
            if (Math.abs(dp) > 1e-6) this.aimDir.applyAxisAngle(_gmD, dp);
          }
        }
        this.aimDir.normalize();

        // Clamp aimDir within 1.12 rad (~64°) of nose & within ±74° vertical so cursor & level horizon never break
        const dDotA = clamp(p.dir.dot(this.aimDir), -1, 1);
        const dAngA = Math.acos(dDotA);
        if (dAngA > 1.12) {
          _gmAx.crossVectors(p.dir, this.aimDir);
          if (_gmAx.lengthSq() < 1e-8) _gmAx.copy(UP);
          _gmAx.normalize();
          this.aimDir.copy(p.dir).applyAxisAngle(_gmAx, 1.12).normalize();
        }
        if (Math.abs(this.aimDir.y) > 0.96) {
          const sgn = this.aimDir.y < 0 ? -1 : 1;
          const hl = Math.hypot(this.aimDir.x, this.aimDir.z);
          const sc = Math.sqrt(1 - 0.96 * 0.96) / Math.max(1e-4, hl);
          this.aimDir.set(this.aimDir.x * sc, sgn * 0.96, this.aimDir.z * sc);
        }
        this.aimYaw = Math.atan2(this.aimDir.x, this.aimDir.z);
        this.aimPitch = clamp(Math.asin(clamp(this.aimDir.y, -0.96, 0.96)), -1.28, 1.28);

        if (pitchKey !== 0 || yawKey !== 0) {
          // Manual W/S/Q/E override syncs aimDir cleanly; A/D rolls freely
          rollCmd = rollKey; pitchCmd = pitchKey; yawCmd = yawKey;
          this.aimDir.copy(p.dir);
          this.aimYaw = Math.atan2(p.dir.x, p.dir.z);
          this.aimPitch = clamp(Math.asin(clamp(p.dir.y, -0.96, 0.96)), -1.28, 1.28);
        } else {
          // True Positive-G Bank-to-Turn Arcade Instructor: aircraft banks smoothly inside a rock-steady level world!
          const aFwd = this.aimDir.dot(p.dir);
          const ang  = Math.acos(clamp(aFwd, -1, 1));
          _gmT.copy(this.aimDir).addScaledVector(p.dir, -aFwd);
          const perpLen = _gmT.length();

          _gmL.set(-p.dir.x * p.dir.y, 1 - p.dir.y * p.dir.y, -p.dir.z * p.dir.y);
          if (_gmL.lengthSq() > 0.01) _gmL.normalize(); else _gmL.copy(p.up);
          _gmD.crossVectors(p.dir, _gmL);
          if (_gmD.lengthSq() > 1e-6) _gmD.normalize(); else _gmD.copy(_gmR);

          if (perpLen > 1e-4) {
            _gmT.multiplyScalar(1 / perpLen);
            const latComp  = Math.abs(_gmT.dot(_gmD));
            const downComp = Math.max(0, -_gmT.dot(_gmL));
            let turnW = clamp(ang / 0.34, 0, 1);
            // Straight downward dive without strong lateral turn: stay upright (no upside-down flip!)
            if (downComp > 0.65 && latComp < 0.42) {
              turnW *= clamp(latComp / 0.42, 0, 1);
            }
            const gravW = 1 - 0.85 * turnW;
            _gmUp.copy(_gmT).multiplyScalar(turnW * 2.4).addScaledVector(_gmL, gravW);
            _gmUp.addScaledVector(p.dir, -_gmUp.dot(p.dir));
            if (_gmUp.lengthSq() > 1e-4) _gmUp.normalize(); else _gmUp.copy(_gmL);
          } else {
            _gmUp.copy(_gmL);
          }

          _gmAx.crossVectors(p.up, _gmUp);
          let bankErr = Math.atan2(_gmAx.dot(p.dir), p.up.dot(_gmUp));
          if (Math.abs(bankErr) > 2.80 && Math.abs(this.pRate) > 0.25 && bankErr * this.pRate < 0) {
            bankErr -= Math.sign(bankErr) * TAU;
          }

          const aUp  = this.aimDir.dot(p.up);
          const aRgt = this.aimDir.dot(_gmR);
          let pitchErr = Math.atan2(aUp,  Math.max(0.14, aFwd));
          const yawErr = Math.atan2(aRgt, Math.max(0.14, aFwd));

          // Gate rudder during heavy bank-in to eliminate sideslip/corkscrew; keep full rudder for crisp fine aiming!
          const yawGate = ang < 0.22 ? 1.0 : clamp(1 - Math.abs(bankErr) / 0.82, 0.12, 1.0);
          if (pitchErr < -0.15 && Math.abs(bankErr) > 0.52 && ang > 0.42) pitchErr *= 0.22;

          rollCmd  = rollKey !== 0 ? rollKey : clamp(bankErr  * 2.45 - this.pRate * 0.26, -1, 1);
          pitchCmd = clamp(pitchErr * 3.45 - this.qRate * 0.24, -1, 1);
          yawCmd   = clamp(yawErr   * 2.15 * yawGate - this.rRate * 0.22, -1, 1);

          // Gentle Arcade AoA limiter so Instructor never stalls/spins during sharp turns
          if (aoaRad > 0.28 && pitchCmd > 0) pitchCmd *= clamp((0.39 - aoaRad) / 0.11, 0, 1);
          else if (aoaRad < -0.22 && pitchCmd < 0) pitchCmd *= clamp((0.30 + aoaRad) / 0.08, 0, 1);
        }
      } else {
        rollCmd = rollKey;
        const sens = 0.0024 * (this.mouseSens / 100);
        _gmD.crossVectors(this.aimDir, p.up);
        if (_gmD.lengthSq() < 1e-4) _gmD.copy(_gmR); else _gmD.normalize();
        if (this.ptrLocked) {
          if (this.mouseDX) this.aimDir.applyAxisAngle(p.up, -this.mouseDX * sens);
          if (this.mouseDY) this.aimDir.applyAxisAngle(_gmD, (this.invertPitch ? 1 : -1) * this.mouseDY * sens);
          this.mouseDX = 0; this.mouseDY = 0;
        } else if (this.mouseMoved && !this.wheelOpen) {
          const dz = (v, d) => Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d);
          const mx = dz(this.mouseNX, 0.06), my = dz(this.mouseNY, 0.06);
          const sensK = this.mouseSens / 100;
          if (mx) this.aimDir.applyAxisAngle(p.up, -mx * 2.0 * sensK * dt);
          if (my) this.aimDir.applyAxisAngle(_gmD, my * (this.invertPitch ? 1 : -1) * 1.35 * sensK * dt);
        }
        this.aimDir.normalize();

        const dDot = clamp(p.dir.dot(this.aimDir), -1, 1);
        const dAng = Math.acos(dDot);
        if (dAng > 1.08) {
          _gmAx.crossVectors(p.dir, this.aimDir);
          if (_gmAx.lengthSq() < 1e-8) _gmAx.copy(p.up);
          _gmAx.normalize();
          this.aimDir.copy(p.dir).applyAxisAngle(_gmAx, 1.08).normalize();
        }

        if (pitchKey !== 0 || yawKey !== 0) {
          pitchCmd = pitchKey; yawCmd = yawKey; this.aimDir.copy(p.dir);
        } else {
          const pitchErr = Math.atan2(this.aimDir.dot(p.up), Math.max(0.1, this.aimDir.dot(p.dir)));
          const yawErr   = Math.atan2(this.aimDir.dot(_gmR), Math.max(0.1, this.aimDir.dot(p.dir)));
          pitchCmd = clamp(pitchErr * 3.6, -1, 1);
          yawCmd   = clamp(yawErr   * 2.6, -1, 1);
        }
      }

      // Departure & Spin (ШТОПОР) — disabled while Safety Autopilot is active
      if (this.spinGrace > 0) this.spinGrace -= dt;
      const overAoA = Math.max(0, Math.abs(aoaDegNow) - critAoA) / 7.5;
      const underSpd = Math.max(0, (stallSpd + 2.5) - spd) / 5.5;
      const asym = Math.abs(rollCmd) * 0.78 + Math.abs(yawCmd) * 1.25 + Math.abs(betaDegNow) * 0.08;

      if (!this.inSpin) {
        if (this.spinGrace <= 0) {
          let build = (overAoA * (0.48 + asym * 1.45) + underSpd * (0.36 + asym * 1.15)) / (ac.spinResist * tb.spinMul);
          if (this.ctrlMode === 'mouse' && pitchKey === 0 && yawKey === 0) build *= 0.28;
          if (build > 0.05) this.spinEnergy = Math.min(1.25, this.spinEnergy + build * dt * 1.35);
          else this.spinEnergy = Math.max(0, this.spinEnergy - dt * 0.85);
          if (this.spinEnergy >= 1.0) {
            this.inSpin = true;
            const dirHint = yawCmd !== 0 ? yawCmd : rollCmd !== 0 ? rollCmd : (betaRad !== 0 ? betaRad : (Math.random() < 0.5 ? -1 : 1));
            this.spinDir = dirHint >= 0 ? 1 : -1;
            this.spinEnergy = 1.05;
            this.spinAlarmT = 0;
            this.pushFeed(`⚠ СВАЛИВАНИЕ В ШТОПОР (${this.spinDir > 0 ? 'ПРАВЫЙ' : 'ЛЕВЫЙ'})`, 'boss');
          }
        } else {
          this.spinEnergy = Math.max(0, this.spinEnergy - dt * 1.5);
        }
      } else {
        const oppRudder = (-yawKey * this.spinDir) > 0.2 ? 1 : 0;
        const proRudder = (yawKey * this.spinDir) > 0.2 ? 1 : 0;
        const noseDown  = (pitchKey < -0.1 || pitchCmd < -0.35 || p.dir.y < -0.58) ? 1 : 0;
        const pullUp    = (pitchKey > 0.1 || pitchCmd > 0.45) ? 1 : 0;
        const airspeedHelp = clamp((spd - stallSpd - 2) / 14, 0, 1);
        const recovery = oppRudder * 0.92 + noseDown * 0.42 + airspeedHelp * 0.48 + (this.thrActual > 0.85 ? 0.14 : 0);
        const deepen   = proRudder * 0.55 + pullUp * 0.42 + (spd < stallSpd ? 0.16 : 0);
        this.spinEnergy = clamp(this.spinEnergy + (deepen - recovery) * dt, 0, 1.35);
        this.spinAlarmT -= dt;
        if (this.spinAlarmT <= 0) { this.spinAlarmT = 0.36; SFX.spin(); }
        if (this.spinEnergy <= 0.12) {
          this.inSpin = false; this.spinEnergy = 0; this.spinGrace = 1.6;
          this.pRate *= 0.35; this.rRate *= 0.35;
          this.aimYaw = Math.atan2(p.dir.x, p.dir.z);
          this.aimPitch = clamp(Math.asin(clamp(p.dir.y, -0.95, 0.95)), -1.35, 1.35);
          this.aimDir.copy(p.dir);
          this.pushFeed('✓ ВЫХОД ИЗ ШТОПОРА — УПРАВЛЕНИЕ ВОССТАНОВЛЕНО', 'ally');
        }
      }
    }

    // Apply G-LOC unconsciousness (limp pilot + uncontrolled drift) & post-G-LOC disorientation
    const isGloc = !autoSafe && this.glocT > 0;
    if (isGloc) {
      const driftRoll = (this.glocHiSpd ? 0.20 : 0.10) * (this.pRate >= 0 ? 1 : -1);
      rollCmd = rollCmd * 0.04 + driftRoll;
      pitchCmd = pitchCmd * 0.02 - (this.glocHiSpd ? 0.11 : 0.05);
      yawCmd = 0;
      this.airbrake = false;
      this.thrActual += (0.58 - this.thrActual) * Math.min(1, dt * 1.6);
      this.aimDir.lerp(p.dir, Math.min(1, dt * 4)).normalize();
      this.aimYaw = Math.atan2(this.aimDir.x, this.aimDir.z);
      this.aimPitch = clamp(Math.asin(clamp(this.aimDir.y, -0.95, 0.95)), -1.35, 1.35);
    } else if (!autoSafe) {
      const gStrainK = Math.max(clamp((this.gBlackout - 0.55) / 0.45, 0, 1), clamp((this.gRedout - 0.45) / 0.55, 0, 1));
      const dazeK = clamp(this.gDazeT / 2.2, 0, 1);
      if (gStrainK > 0 || dazeK > 0) {
        const auth = clamp(1 - gStrainK * 0.38 - dazeK * 0.42, 0.25, 1);
        rollCmd = rollCmd * auth + Math.sin(T * 5.2) * dazeK * 0.16;
        pitchCmd = pitchCmd * auth + Math.cos(T * 4.1) * dazeK * 0.08;
        yawCmd *= auth;
      }
    }

    // Localized Wing Damage: gentle asymmetric roll pull & slightly reduced roll authority
    const wingDmg = this.sysDmg.wing * tb.sysDmgMul;
    const wingRollBias = (!autoSafe && wingDmg > 0.02) ? (wingDmg * this.sysDmg.wingSide * 0.42 * ctrlEff) : 0;
    const wingRollMul = 1 - wingDmg * 0.22;

    let tgtP, tgtQ, tgtR;
    if (this.inSpin) {
      const kSp = clamp(this.spinEnergy, 0.4, 1.35);
      tgtP = this.spinDir * (2.35 * kSp) + rollKey * 0.65;
      tgtR = this.spinDir * (2.85 * kSp) + yawKey * 0.95;
      tgtQ = -0.55 * kSp + (pitchKey < 0 ? -0.95 : pitchKey > 0 ? 0.35 : 0);
    } else {
      let aoaRestore = -aoaRad * 1.05 * stallK;
      if (Math.abs(aoaRad) > 0.50) aoaRestore -= (aoaRad - Math.sign(aoaRad) * 0.50) * 1.6;
      const yawComp = clamp(AERO_CRUISE / Math.max(AERO_CRUISE, spd * 0.65), 0.72, 1.0);
      tgtP = rollCmd  * (2.68 * ac.roll * tb.rollMul * wingRollMul) * ctrlEff + wingRollBias;
      tgtQ = pitchCmd * (1.58 * ac.agility * tb.agiMul) * ctrlEff * gComp + aoaRestore;
      tgtR = yawCmd   * (0.92 * ac.agility * tb.agiMul) * ctrlEff * yawComp + betaRad * (0.16 * ctrlEff);
    }

    this.pRate += (tgtP - this.pRate) * Math.min(1, dt * 7.6);
    this.qRate += (tgtQ - this.qRate) * Math.min(1, dt * 6.8);
    this.rRate += (tgtR - this.rRate) * Math.min(1, dt * 6.0);

    if (Math.abs(this.pRate) > 1e-5) { p.up.applyAxisAngle(p.dir, this.pRate * dt); p.orthoUp(); _gmR.crossVectors(p.dir, p.up).normalize(); }
    if (Math.abs(this.qRate) > 1e-5) { p.dir.applyAxisAngle(_gmR, this.qRate * dt); p.up.applyAxisAngle(_gmR, this.qRate * dt); }
    if (Math.abs(this.rRate) > 1e-5) { p.dir.applyAxisAngle(p.up, -this.rRate * dt); }
    p.dir.normalize(); p.orthoUp();
    _gmR.crossVectors(p.dir, p.up).normalize();

    if (this.inSpin) {
      this.aimDir.lerp(p.dir, Math.min(1, dt * 3.5)).normalize();
      this.aimYaw = Math.atan2(this.aimDir.x, this.aimDir.z);
      this.aimPitch = clamp(Math.asin(clamp(this.aimDir.y, -0.95, 0.95)), -1.35, 1.35);
    }

    vFwd = p.vel.dot(p.dir); vUp = p.vel.dot(p.up); vRgt = p.vel.dot(_gmR);
    aoaRad = Math.atan2(-vUp, Math.max(2.0, vFwd));
    betaRad = Math.atan2(vRgt, Math.max(2.0, vFwd));

    const aoaStall = 0.39 * Math.min(1.18, ac.spinResist);
    let cl;
    if (this.inSpin) cl = 0.25 + 4.0 * clamp(aoaRad, -0.5, 0.5);
    else if (Math.abs(aoaRad) <= aoaStall) cl = 0.22 + 17.5 * aoaRad;
    else {
      const sgn = aoaRad > 0 ? 1 : -1;
      cl = (0.22 + 17.5 * aoaStall * sgn) * Math.max(0.32, 1 - (Math.abs(aoaRad) - aoaStall) * 1.55);
    }
    const liftAcc = q * cl * AERO_G * (1 - wingDmg * 0.08);
    const sideAcc = -q * (this.inSpin ? 4.5 : 10.5) * betaRad * AERO_G;

    // High-altitude thin-air engine physics: >6000 m sputter & thrust drop, >8000 m full engine flameout (ballistic inertia only!)
    const thinAlt = typeof ALT_THIN !== 'undefined' ? ALT_THIN : 600;
    const cutAlt  = typeof ALT_CUTOFF !== 'undefined' ? ALT_CUTOFF : 800;
    const starve  = p.pos.y > thinAlt ? clamp((p.pos.y - thinAlt) / Math.max(1, cutAlt - thinAlt), 0, 1) : 0;
    this.altStarve = starve;

    if (p.pos.y >= cutAlt) {
      if (!this.altEngineOff) {
        this.altEngineOff = true;
        this.wasHighAlt = true;
        this.altFlameout = 1.0;
        this.shake = Math.min(1.3, this.shake + 0.34);
        SFX.engineFlameout();
        this.pushFeed('⚠ ВЫСОТА >8000 М — ДВИГАТЕЛЬ ВЫКЛЮЧЕН! ПОЛЁТ ПО ИНЕРЦИИ', 'boss');
      }
    } else if (this.altEngineOff && p.pos.y < cutAlt - 10) {
      // Relight once descending cleanly back below ~7900 m
      this.altEngineOff = false;
      this.altFlameout = 0.35;
      this.altSputterT = rand(0.55, 1.0);
      SFX.afterburnerIgnite();
      this.pushFeed('✓ НИЖЕ 8000 М — ПОВТОРНЫЙ ЗАПУСК ДВИГАТЕЛЯ', 'ally');
    }

    if (this.altEngineOff) {
      this.altFlameout = 1.0;
    } else if (starve > 0.01) {
      if (!this.wasHighAlt) {
        this.wasHighAlt = true;
        this.altSputterT = rand(0.35, 0.75);
        this.pushFeed('⚠ ВЫСОТА >6000 М: РАЗРЕЖЁННЫЙ ВОЗДУХ — ДВИГАТЕЛЬ ГЛОХНЕТ!', 'boss');
      }
      this.altFlameout = Math.max(0, this.altFlameout - dt * 1.85);
      this.altSputterT -= dt;
      if (this.altSputterT <= 0) {
        this.altSputterT = lerp(rand(1.45, 2.55), rand(0.36, 0.88), starve);
        this.altFlameout = clamp(0.45 + starve * 0.55, 0.45, 1.0);
        this.shake = Math.min(1.2, this.shake + 0.12 + starve * 0.24);
        SFX.engineSputter();
        const sideN = ac.engines === 1 ? 0 : (Math.random() < 0.5 ? -1 : 1);
        _gmP.copy(p.pos).addScaledVector(p.dir, -(ac.nozzleZ || 2.7)).addScaledVector(_gmR, (ac.nozzleX || 0.48) * sideN);
        GLOW.spawn(_gmP, {
          c: Math.random() < 0.5 ? PAL.flare : PAL.warn,
          s: 1.5 + starve * 1.6, life: 0.32,
          v: _gmD.copy(p.dir).multiplyScalar(-16).add(_gmT.set(rand(-2.5, 2.5), rand(-2.5, 2.5), rand(-2.5, 2.5)))
        });
      }
    } else {
      if (this.wasHighAlt && p.pos.y < thinAlt - 18) {
        this.wasHighAlt = false;
        this.pushFeed('✓ НИЖЕ 6000 М — РАБОТА ДВИГАТЕЛЯ СТАБИЛИЗИРОВАНА', 'ally');
      }
      this.altFlameout = Math.max(0, this.altFlameout - dt * 3.5);
    }
    const altThrMul = this.altEngineOff ? 0 : (starve > 0 ? clamp((1 - starve * 0.72) * (1 - this.altFlameout * 0.72), 0.08, 1) : 1);
    this.thrEffMul = altThrMul;

    const engDmg = this.sysDmg.engine * tb.sysDmgMul;
    const coughDip = this.engCough > 0.02 ? (1 - this.engCough * (ac.engines === 1 ? 0.38 : 0.22)) : 1;
    const engMul = (1 - engDmg * 0.28) * tb.thrustMul * altThrMul * coughDip;
    const effTop = ac.topSpd * tb.topSpdMul;
    const tMil = Math.min(1, this.thrActual) * (15.4 * ac.thrust * engMul);
    const tAb  = Math.max(0, this.thrActual - 1) / 0.35 * (16.8 * ac.thrust * engMul * (1 - this.engCough * 0.55));
    const thrustAcc = this.altEngineOff ? 0 : (tMil + tAb) * (0.38 + 0.62 * rho);
    const baseCd = 8.2 / Math.max(0.75, effTop * effTop * 0.92);
    const vneSpd = this.getVneSpd(ac, tb) * (1 - engDmg * 0.06);
    const absMaxSpd = vneSpd * 1.32;
    // Smooth overspeed wave drag begins just below Vne: caps level flight safely below Vne while letting steep dives punch +25..33% past maxKmh!
    const ovEx = Math.max(0, (spd - vneSpd * 0.96) / Math.max(1, vneSpd * 0.22));
    const spdRatio = spd / AERO_CRUISE;
    const waveDrag = spdRatio * spdRatio * (0.35 + 0.65 * rho) * baseCd * (ovEx * ovEx * 1.15);
    const dragAcc = q * (baseCd + (this.inSpin ? 14.0 : 0) + (this.airbrake ? 19.0 : 0) + wingDmg * 1.4 + 128.0 * aoaRad * aoaRad + 45.0 * betaRad * betaRad) + waveDrag;
    // Realistic free-fall dive momentum along velocity vector when diving nose-down
    const diveSin = clamp(-_gmV.y, 0, 1);
    const diveAcc = diveSin * diveSin * AERO_G * 1.15;

    p.vel.x += (p.dir.x * thrustAcc + p.up.x * liftAcc + _gmR.x * sideAcc + _gmV.x * (diveAcc - dragAcc)) * dt;
    p.vel.y += (p.dir.y * thrustAcc + p.up.y * liftAcc + _gmR.y * sideAcc + _gmV.y * (diveAcc - dragAcc) - AERO_G) * dt;
    p.vel.z += (p.dir.z * thrustAcc + p.up.z * liftAcc + _gmR.z * sideAcc + _gmV.z * (diveAcc - dragAcc)) * dt;

    spd = p.vel.length();
    if (spd < 8.5) { p.vel.copy(p.dir).multiplyScalar(8.5); spd = 8.5; }
    else if (spd > absMaxSpd) { p.vel.multiplyScalar(absMaxSpd / spd); spd = absMaxSpd; }
    p.speed = spd;
    p.pos.addScaledVector(p.vel, dt);

    this.aoa = aoaRad / DEG; this.beta = betaRad / DEG;
    const altM = Math.max(0, p.pos.y * 10);
    this.kmh = this.speedToKmh(spd, ac);
    this.vneKmh = Math.round(this.speedToKmh(vneSpd, ac));
    this.mach = this.kmh / this.speedOfSoundKmh(altM);
    this.vsi = p.vel.y * 10;

    // ---- Overspeed (Vne) Airframe Flutter & Structural Stress Physics ----
    const ovDepth = spd > vneSpd ? clamp((spd - vneSpd) / Math.max(1, vneSpd * 0.14), 0, 1.5) : 0;
    this.overspeed = autoSafe ? 0 : ovDepth;
    if (this.overspeed > 0.01) {
      const rigMul = tb.armorRes || 1; // Reinforced armor slightly resists flutter fatigue
      this.overspeedStress = Math.min(1, this.overspeedStress + (0.09 + this.overspeed * 0.26) * rigMul * dt);
      // Flutter sparks peeling off the wings as airframe approaches structural limit
      if (this.overspeedStress > 0.42) {
        this.overspeedSparkT -= dt;
        if (this.overspeedSparkT <= 0) {
          this.overspeedSparkT = lerp(0.14, 0.045, (this.overspeedStress - 0.42) / 0.58);
          const sideS = Math.random() < 0.5 ? -1 : 1;
          const wp = wingLocalXZ(ac, sideS, rand(0.45, 0.95), rand(0.35, 0.85));
          _gmP.copy(p.pos).addScaledVector(_gmR, wp.x * 2.2).addScaledVector(p.dir, wp.z * 2.2);
          GLOW.spawn(_gmP, {
            c: Math.random() < 0.55 ? PAL.warn : PAL.flare,
            s: 0.75 + this.overspeedStress * 1.15, life: 0.24,
            v: _gmD.copy(p.dir).multiplyScalar(-16).add(_gmT.set(rand(-3, 3), rand(-2, 2), rand(-3, 3)))
          });
        }
      }
      if (!this.godMode && this.overspeedStress >= 1) {
        this.overspeedDmgT -= dt;
        if (this.overspeedDmgT <= 0) {
          this.overspeedDmgT = 1.15;
          this.shake = Math.min(1.5, this.shake + 0.36);
          SFX.airframeStress();
          if (!this.overspeedWarned) {
            this.overspeedWarned = true;
            this.pushFeed('⚠ ФЛАТТЕР ОТ ПРЕВЫШЕНИЯ СКОРОСТИ — ПОВРЕЖДЕНИЕ ПЛАНЕРА!', 'boss');
            if (this.sysDmg.wing < 0.35) this.applySystemDamage(16, 'wing');
          } else if (this.sysDmg.wing < 0.85 && Math.random() < 0.42) {
            this.applySystemDamage(14, 'wing');
          }
          this.damagePlayer(5, 'РАЗРУШЕНИЕ ПЛАНЕРА (ФЛАТТЕР)');
        }
      }
    } else {
      this.overspeedStress = Math.max(0, this.overspeedStress - dt * (this.airbrake ? 0.42 : 0.24));
      this.overspeedDmgT = 0;
      if (this.overspeedStress < 0.2) this.overspeedWarned = false;
    }

    const hiSpdK = clamp((this.kmh - 2000) / 500, 0, 1.5);
    const rawG = clamp(liftAcc / AERO_G, -6.5, 14.5);
    this.gLoad += (rawG - this.gLoad) * Math.min(1, dt * 11);
    if (this.gLoad > this.maxG) this.maxG = this.gLoad;

    // ---- G-LOC (Blackout) & Redout Pilot Tolerance Physics (sharply amplified during turns >2000 km/h) ----
    if (autoSafe || this.godMode) {
      this.glocT = 0; this.gDazeT = 0; this.glocRed = false; this.glocHiSpd = false;
      this.gBlackout = Math.max(0, this.gBlackout - dt * 1.4);
      this.gRedout = Math.max(0, this.gRedout - dt * 1.4);
    } else {
      const gTol = tb.gTolMul;
      const spdMul = 1 + hiSpdK * 1.15;
      const gPosThr = Math.max(4.2, (5.8 + (gTol - 1) * 2.4) - hiSpdK * 1.5);
      const gNegThr = Math.min(-1.1, (-1.8 - (gTol - 1) * 1.0) + hiSpdK * 0.7);

      if (this.glocT > 0) {
        this.glocT = Math.max(0, this.glocT - dt * gTol);
        if (this.glocRed) {
          this.gRedout = Math.max(this.glocT > 0.45 ? 0.88 : 0.42, this.gRedout - dt * 0.18 * gTol);
        } else {
          this.gBlackout = Math.max(this.glocT > 0.45 ? 0.88 : 0.42, this.gBlackout - dt * 0.18 * gTol);
        }
        if (this.glocT <= 0) {
          this.pushFeed(this.gDazeT > 0.5 ? '⚠ СОЗНАНИЕ ВОЗВРАЩАЕТСЯ — ДЕЗОРИЕНТАЦИЯ!' : '✓ СОЗНАНИЕ ВОССТАНОВЛЕНО', 'ally');
        }
      } else {
        if (this.gDazeT > 0) {
          this.gDazeT = Math.max(0, this.gDazeT - dt * gTol);
          if (this.gDazeT <= 0 && this.glocHiSpd) {
            this.glocHiSpd = false;
            this.pushFeed('✓ ПИЛОТ ПРИШЁЛ В СЕБЯ', 'ally');
          }
        }
        const recMul = this.gDazeT > 0 ? 0.48 : 1.0;

        if (this.gLoad > gPosThr) {
          const ex = this.gLoad - gPosThr;
          this.gBlackout = Math.min(1, this.gBlackout + (0.115 * ex + 0.036 * ex * ex) * spdMul * dt / gTol);
          if (this.gBlackout >= 0.995) {
            this.glocRed = false;
            this.glocHiSpd = hiSpdK > 0.05;
            this.glocT = (2.15 + hiSpdK * 2.2) / gTol;
            this.gDazeT = (1.1 + hiSpdK * 1.9) / gTol;
            this.shake = Math.min(1.5, this.shake + 0.45 + hiSpdK * 0.35);
            this.pushFeed(this.glocHiSpd ? '⚠ ПОТЕРЯ СОЗНАНИЯ — ВИРАЖ НА >2000 КМ/Ч!' : '⚠ ПОТЕРЯ СОЗНАНИЯ ОТ ПЕРЕГРУЗКИ!', 'boss');
            SFX.heartbeat(1.0);
          }
        } else if (this.gLoad < gPosThr - 0.8) {
          this.gBlackout = Math.max(0, this.gBlackout - dt * 0.44 * gTol * recMul);
        }

        if (this.gLoad < gNegThr) {
          const exN = gNegThr - this.gLoad;
          this.gRedout = Math.min(1, this.gRedout + (0.28 * exN + 0.08 * exN * exN) * spdMul * dt / gTol);
          if (this.gRedout >= 0.995) {
            this.glocRed = true;
            this.glocHiSpd = hiSpdK > 0.05;
            this.glocT = (1.85 + hiSpdK * 2.0) / gTol;
            this.gDazeT = (1.0 + hiSpdK * 1.6) / gTol;
            this.shake = Math.min(1.5, this.shake + 0.45 + hiSpdK * 0.35);
            this.pushFeed(this.glocHiSpd ? '⚠ КРАСНАЯ ПЕЛЕНА (>2000 КМ/Ч) — ПОТЕРЯ КОНТРОЛЯ!' : '⚠ КРАСНАЯ ПЕЛЕНА — ПОТЕРЯ КОНТРОЛЯ!', 'boss');
            SFX.heartbeat(1.0);
          }
        } else if (this.gLoad > gNegThr + 0.8) {
          this.gRedout = Math.max(0, this.gRedout - dt * 0.52 * gTol * recMul);
        }
      }

      // Heartbeat thump & anti-G suit strain breathing audio
      const gStress = Math.max(this.gBlackout, this.gRedout, this.glocT > 0 ? 0.95 : clamp(this.gDazeT * 0.25, 0, 0.55));
      if (gStress > 0.32) {
        this.gHeartT -= dt;
        if (this.gHeartT <= 0) {
          this.gHeartT = lerp(0.76, 0.38, clamp(gStress, 0, 1));
          SFX.heartbeat(gStress);
        }
      } else {
        this.gHeartT = Math.min(this.gHeartT, 0.15);
      }
      if ((this.gLoad > gPosThr + 0.3 || (hiSpdK > 0.05 && Math.abs(this.gLoad) > 4.6)) && this.glocT <= 0) {
        this.gStrainT -= dt;
        if (this.gStrainT <= 0) {
          this.gStrainT = hiSpdK > 0.1 ? 0.48 : 0.65;
          SFX.gStrain(clamp((Math.abs(this.gLoad) - 4.4) / 4.2 + hiSpdK * 0.25, 0.35, 1));
        }
      }
    }

    this.stalling = !this.inSpin && ((spd < stallSpd + 1.2 && Math.abs(this.aoa) > 9) || Math.abs(this.aoa) > critAoA - 1.5);
    const stormTurb = (ATMOS.wx > 0.78 ? (ATMOS.wx - 0.78) * 0.75 : 0) * ATMOS.rainAltFactor(p.pos.y);
    const hiSpdBuffet = hiSpdK * clamp((Math.abs(this.gLoad) - 3.0) / 5.0, 0, 1) * 0.62;
    const ovBuffet = this.overspeed > 0.01 ? clamp(this.overspeed * 0.42 + this.overspeedStress * 0.36, 0, 0.78) : 0;
    const wantBuffet = Math.max(
      this.inSpin ? 0.62 : this.stalling ? 0.34 : Math.abs(this.gLoad) > 5.2 ? clamp((Math.abs(this.gLoad) - 5.2) * 0.09, 0, 0.32) : 0,
      hiSpdBuffet,
      ovBuffet,
      stormTurb
    );
    this.buffet = (CFG.a11y && CFG.a11y.reduceMotion) ? 0 : (this.buffet + (wantBuffet - this.buffet) * Math.min(1, dt * 8));

    const pullVortex = this.inSpin || Math.abs(this.gLoad) > 3.5 || Math.abs(this.aoa) > 11.5;
    for (let s = 0; s < 2; s++) {
      const arr = this.vortex[s];
      if (pullVortex) {
        const side = s === 0 ? -1 : 1;
        const tip = wingLocalXZ(ac, side, 1.0, 0.85);
        const vx = tip.x * 2.2, vz = tip.z * 2.2;
        arr.unshift({
          x: p.pos.x + _gmR.x * vx + p.dir.x * vz,
          y: p.pos.y + _gmR.y * vx + p.dir.y * vz,
          z: p.pos.z + _gmR.z * vx + p.dir.z * vz,
          a: clamp((Math.abs(this.gLoad) - 3.2) * 0.22 + (Math.abs(this.aoa) - 10) * 0.04 + (this.inSpin ? 0.35 : 0), 0.15, 0.78)
        });
        if (arr.length > 18) arr.pop();
      } else if (arr.length) arr.pop();
      for (let i = 0; i < arr.length; i++) arr[i].a *= Math.max(0, 1 - dt * 2.4);
    }

    if (p.pos.y > CEIL) {
      p.pos.y = CEIL;
      if (p.vel.y > 0) p.vel.y *= 0.2;
      if (p.dir.y > 0) {
        p.dir.y = 0; p.dir.normalize(); p.orthoUp();
        if (this.aimDir.y > 0) { this.aimDir.y = 0; this.aimDir.normalize(); }
        this.aimPitch = Math.min(this.aimPitch, 0);
      }
    }

    // Terrain floor: Safety Autopilot / God Mode guarantees clearance; manual crash is fatal!
    const gh = TERRAIN.height(p.pos.x, p.pos.z);
    if (autoSafe || this.godMode) {
      const clr = isTakeover ? 26 : autoSafe ? 18 : 8;
      if (p.pos.y < gh + clr) {
        p.pos.y = gh + clr;
        if (p.vel.y < 3) p.vel.y = 5;
        if (p.dir.y < 0.1) { p.dir.y = 0.15; p.dir.normalize(); p.orthoUp(); }
      }
    } else if (p.pos.y <= gh + 1.1) {
      p.pos.y = gh + 0.6;
      BURSTS.spawn(p.pos, PAL.enemy, 6.2, true);
      this.damagePlayer(999, 'СТОЛКНОВЕНИЕ С ЗЕМЛЁЙ', true);
      return;
    }

    p.target = this.target && this.target.alive ? this.target : null;
  },

  /* ---- Weapons: Gun (LMB always!), Bombs (Space ONLY when selected!), Guided Missiles & Specials (RMB/F) ---- */
  fireGun() {
    const p = SQUAD.planes[0], g = this.aircraft.gun, tb = this.getTuningBonuses();
    if (this.gunOverheated && !this.noCooldown) {
      if (this.gunJamCd <= 0) {
        this.gunJamCd = 0.42;
        SFX.gunJam();
      }
      return;
    }
    this.gunCd = g.cd * tb.gunCdMul;
    this.gunSide = -this.gunSide;
    _gmR.crossVectors(p.dir, p.up);
    if (_gmR.lengthSq() < 1e-4) _gmR.set(1, 0, 0); else _gmR.normalize();
    const xOff = this.aircraft.id === 'a10' ? 0 : this.gunSide * 1.1;
    _gmP.copy(p.pos).addScaledVector(p.dir, 3.4).addScaledVector(_gmR, xOff).addScaledVector(p.up, -0.35);
    const b = this.bullets[this.bi]; this.bi = (this.bi + 1) % this.bullets.length;
    b.on = true; b.p.copy(_gmP); b.prev.copy(_gmP); b.dmg = g.dmg * tb.gunDmgMul; b.heavy = !!g.heavy;
    // Hot barrels slightly widen dispersion above 60% heat
    const heatSpread = 1 + clamp((this.gunHeat - 0.60) / 0.40, 0, 1) * 0.45;
    const sp = g.spread * heatSpread;
    b.v.copy(p.dir).add(_gmD.set(rand(-sp, sp), rand(-sp, sp), rand(-sp, sp))).normalize().multiplyScalar(g.speed).add(p.vel);
    b.life = 1.35;
    this.recoilZ = Math.min(0.055, this.recoilZ + (g.heavy ? 0.026 : 0.014));
    if (g.heavy) SFX.cannon30(); else SFX.gun();

    if (!this.noCooldown) {
      const hStep = (g.heat != null ? g.heat : 0.023) * tb.gunHeatMul;
      this.gunHeat = Math.min(1, this.gunHeat + hStep);
      this.gunHeatDelay = 0.26;
      if (this.gunHeat >= 1) {
        this.gunHeat = 1;
        this.gunOverheated = true;
        this.gunJamCd = 0.55;
        this.gunSmokeT = 0;
        SFX.gunOverheat();
        this.flashWeapHint(`⚠ ${g.short}: ПЕРЕГРЕВ СТВОЛА! ОХЛАЖДЕНИЕ...`, true);
        // Immediate hot vent puff from the overheated barrel
        for (let k = 0; k < 4; k++) {
          GLOW.spawn(_gmP, {
            c: k === 0 ? PAL.flare : PAL.white,
            s: rand(0.9, 1.8), life: rand(0.28, 0.52),
            v: _gmV.copy(p.vel).multiplyScalar(0.55).addScaledVector(p.dir, rand(2, 8)).add(_gmT.set(rand(-2.5, 2.5), rand(-1.5, 3.0), rand(-2.5, 2.5)))
          });
        }
      }
    }
  },

  splashDamage(center, radius, dmg, color, ground, exclude) {
    BURSTS.spawn(center, color || PAL.flare, clamp(radius * 0.16, 2.2, 8.5), !!ground);
    if (radius > 55) BURSTS.spawn(_gmT.copy(center).setY(center.y + 4), PAL.white, clamp(radius * 0.11, 3, 7), false);
    const r2 = radius * radius;
    const minDmg = dmg * 0.25;
    for (const e of ENEMIES.list) {
      if (!e.alive || e === exclude) continue;
      const d2 = e.pos.distanceToSquared(center);
      if (d2 <= r2) {
        const falloff = 1 - Math.sqrt(d2) / (radius * 1.25);
        ENEMIES.damage(e, Math.max(minDmg, dmg * falloff), true);
      }
    }
  },

  spawnBomb(pos, vel, w, isSub, scale) {
    const b = this.bombs.find(x => !x.on);
    if (!b) return null;
    b.on = true; b.p.copy(pos); b.v.copy(vel);
    b.life = isSub ? 4.5 : 14.0;
    b.radius = isSub ? 20 : w.radius;
    b.dmg = w.dmg;
    b.cluster = isSub ? 0 : (w.cluster || 0);
    b.isSub = !!isSub;
    b.isFaeb = !isSub && w.id === 'faeb';
    b.wid = isSub ? 'cbu_sub' : (w.id || 'mk82');
    b.scale = isSub ? 1.55 : (scale || 2.1);
    return b;
  },

  /* Strictly drops bomb ONLY if the currently active slot IS a bomb! */
  dropSelectedBomb() {
    const slotIdx = this.activeSlot;
    const w = this.getActiveWeapon();
    if (!w || w.cat !== 'bomb') {
      // Do NOT drop bombs when not selected! Still let player hold Space if a bomb is already falling.
      if (!(this.lastBomb && this.lastBomb.on)) {
        const bIdx = this.findBombSlot();
        if (bIdx >= 0) this.flashWeapHint(`БОМБА НЕ ВЫБРАНА — ЖМИ [${this.keyLbl('slot' + (bIdx + 1))}] (${WEAPON_BY_ID[this.loadout[bIdx]].name})`, true);
        else this.flashWeapHint(PROGRESSION.unlockedWeap.length ? 'НА ЭТОМ САМОЛЁТЕ НЕТ БОМБ' : 'НЕТ ПОДВЕСОВ — ОТКРОЙТЕ МОДУЛИ В ПРОКАЧКЕ', true);
        SFX.click();
      }
      return false;
    }
    if (this.slotCd[slotIdx] > 0) return false;

    const p = SQUAD.planes[0], ac = this.aircraft;
    const stScale = this.getHardpointScale(ac, slotIdx);
    const cnt = w.count || 1;
    let tracked = null;
    for (let i = 0; i < cnt; i++) {
      const subOffX = cnt === 1 ? 0 : (i === 0 ? -0.14 : 0.14) * stScale;
      const subOffY = cnt === 1 ? 0 : -0.04 * stScale;
      this.getHardpointWorldPos(p, ac, slotIdx, _gmP, subOffX, subOffY);
      _gmV.copy(p.vel).addScaledVector(p.up, -2.5);
      const b = this.spawnBomb(_gmP, _gmV, w, false, stScale);
      if (b && !tracked) tracked = b;
    }
    if (tracked) {
      this.lastBomb = tracked;
      this.lastBombName = w.name;
      this.lastBombWasOn = true;
    }
    this.slotCd[slotIdx] = this.noCooldown ? 0 : w.cd * this.getTuningBonuses().weapCdMul;
    this.slotVisCd[slotIdx] = this.noCooldown ? 0.65 : 0;
    this.slotFlash[slotIdx] = 0;
    this.fireGap = this.noCooldown ? 0.10 : 0.20;
    SFX.bomb();
    this.pushFeed(`СБРОС: ${w.name}${cnt > 1 ? ' (x' + cnt + ')' : ''}`, 'ally');
    return true;
  },

  /* RMB / F fires selected missile or special weapon (bombs strictly use SPACE!) */
  fireSelectedSlot() {
    if (this.fireGap > 0) return;
    const slotIdx = this.activeSlot;
    const w = this.getActiveWeapon();
    if (!w) { this.flashWeapHint(PROGRESSION.unlockedWeap.length ? (this.loadout.some(Boolean) ? 'СЛОТ ПУСТ — ВЫБЕРИ ДРУГОЙ [1–5]' : `БЕЗ ПОДВЕСОВ — ТОЛЬКО ПУШКА [${this.keyLbl('fireGun')}]`) : 'НЕТ ПОДВЕСОВ — ОТКРОЙТЕ МОДУЛИ В [★ ПРОКАЧКА]', true); SFX.click(); return; }

    if (w.cat === 'bomb') {
      this.flashWeapHint(`БОМБЫ СБРАСЫВАЮТСЯ НА [${this.keyLbl('dropBomb')}]`, true);
      SFX.click();
      return;
    }

    if (this.slotCd[slotIdx] > 0) return;

    const p = SQUAD.planes[0];
    _gmR.crossVectors(p.dir, p.up).normalize();

    if (w.cat === 'msl' && w.guided) {
      if (!this.target || !this.target.alive) {
        this.flashWeapHint(`${w.name}: ВЫБЕРИ ЦЕЛЬ — [${this.keyLbl('lockAim')}] ИЛИ [${this.keyLbl('cycleTarget')}]`, true); SFX.click(); return;
      }
      if (!this.locked) {
        this.flashWeapHint(`${w.name}: ИДЁТ ЗАХВАТ ГСН (${Math.round(this.lockProgress * 100)}%)`, true); SFX.seek(this.lockProgress); return;
      }
      const salvo = w.salvo || 1;
      const targets = [];
      if (salvo > 1) {
        const cands = [];
        for (const e of ENEMIES.list) {
          if (!e.alive) continue;
          const d = e.pos.distanceTo(p.pos);
          if (d > w.range) continue;
          _gmD.subVectors(e.pos, p.pos).normalize();
          const dot = Math.max(p.dir.dot(_gmD), this.aimDir.dot(_gmD));
          if (dot < w.cone) continue;
          const s = d + (1 - dot) * 260 + (e === this.target ? -300 : 0);
          cands.push({ e, s });
        }
        cands.sort((a, b) => a.s - b.s);
        for (const c of cands.slice(0, salvo)) targets.push(c.e);
      } else {
        targets.push(this.target);
      }
      if (!targets.length) return;

      let fired = 0, trackedM = null;
      const stScale = this.getHardpointScale(this.aircraft, slotIdx);
      const col = storeColor(w.id, new THREE.Color());
      const aam4Pts = [[-0.12, 0.04], [0.12, 0.04], [-0.09, -0.11], [0.09, -0.11]];
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        const subOffX = salvo > 1 ? aam4Pts[i % 4][0] * stScale : 0;
        const subOffY = salvo > 1 ? aam4Pts[i % 4][1] * stScale : 0;
        this.getHardpointWorldPos(p, this.aircraft, slotIdx, _gmP, subOffX, subOffY);
        const m = MISSILES.fire({
          p: _gmP, d: p.dir, speed: Math.max(22, p.speed + 4), target: t, hit: true, c: col, scale: w.scale || 1,
          wid: w.id, storeScale: stScale,
          maxSpeed:  w.maxSpd    || 100,
          turn:      w.turn      || 4.8,
          burnTime:  w.burnTime  || 2.6,
          maxLife:   w.maxLife   || 7.5,
          accel:     w.accel     || 68,
          drag:      w.drag      || 0.0020,
          grav:      w.grav      || 7.4,
          turnBleed: w.turnBleed || 0.20,
          dropT:     0.15,
          seekerCos: w.seekerCos != null ? w.seekerCos : 0.12,
          proxR:     w.proxR     || 5.6,
          loft:      w.loft      || 0,
          lock:      w.maxLife   || 8.0,
          onHit: () => {
            t.incoming = Math.max(0, t.incoming - 1);
            ENEMIES.damage(t, w.dmg, true);
            if (w.splash > 0) this.splashDamage(t.pos, w.splash, w.dmg * 0.65, col, t.ground, t);
          }
        });
        if (!m) break;
        if (!trackedM) trackedM = m;
        t.incoming++;
        fired++;
        GLOW.spawn(_gmP, { c: col, s: 2.8, life: 0.22 });
      }
      if (fired > 0) {
        if (trackedM) {
          this.lastMissile = trackedM;
          this.lastMissileName = w.name;
          this.lastMissileWasOn = true;
        }
        this.slotCd[slotIdx] = this.noCooldown ? 0 : w.cd * this.getTuningBonuses().weapCdMul;
        this.slotVisCd[slotIdx] = this.noCooldown ? 0.65 : 0;
        this.slotFlash[slotIdx] = 0;
        this.fireGap = this.noCooldown ? 0.10 : 0.22;
        SFX.missile();
        this.pushFeed(`${w.name}: ПУСК${fired > 1 ? ' (' + fired + 'x)' : ' → ' + targets[0].name}`, 'ally');
      }
      return;
    }

    if (w.id === 'tls') {
      this.laserDur = w.dur || 2.1; this.laserDmg = w.dmg || 0.85; this.laserT = this.laserDur; this.laserHitAcc = 0; this.tlsSlot = slotIdx;
      this.slotCd[slotIdx] = this.noCooldown ? 0 : w.cd * this.getTuningBonuses().weapCdMul; this.slotVisCd[slotIdx] = 0; this.slotFlash[slotIdx] = 0; this.fireGap = this.noCooldown ? 0.12 : 0.25;
      SFX.laser();
      this.pushFeed('TLS: ТАКТИЧЕСКИЙ ЛАЗЕР АКТИВЕН', 'ally');
    } else if (w.id === 'rktl') {
      this.rktTotal = w.count || 8; this.rktDmg = w.dmg || 0.6; this.rktRad = w.radius || 16; this.rktQueue = this.rktTotal; this.rktAcc = 0; this.rktSlot = slotIdx;
      this.slotCd[slotIdx] = this.noCooldown ? 0 : w.cd * this.getTuningBonuses().weapCdMul; this.slotVisCd[slotIdx] = this.noCooldown ? 0.65 : 0; this.slotFlash[slotIdx] = 0; this.fireGap = this.noCooldown ? 0.12 : 0.25;
      this.pushFeed(`RKTL: ЗАЛП НАР (${this.rktTotal}x)`, 'ally');
    }
  },

  popFlares() {
    const maxCh = this.getTuningBonuses().flareMax;
    if (!this.noCooldown && (this.flareCharges <= 0 || this.flareGap > 0)) return;
    const p = SQUAD.planes[0];
    p.flareT = 1.4;
    if (!this.noCooldown) {
      this.flareCharges = Math.max(0, this.flareCharges - 1);
      this.flareGap = 0.35;
      if (this.flareCd <= 0) this.flareCd = 6.5;
    } else {
      this.flareCharges = maxCh;
      this.flareCd = 0;
    }
    let spoofed = 0;
    for (const m of MISSILES.pool) {
      if (m.on && m.enemy && m.target === p) { m.lock = 0; m.hit = false; spoofed++; }
    }
    SFX.flare();
    if (spoofed > 0) this.pushFeed(`ЛОВУШКИ: СБИТО РАКЕТ (${spoofed})`, 'ally');
  },

  callBoss() {
    if (BOSSES.boss) { this.pushFeed(`БОСС УЖЕ В СЕКТОРЕ: ${BOSSES.boss.name}`, 'boss'); return; }
    if (ENEMIES.alive >= ENEMIES.cap) {
      const far = ENEMIES.list.find(e => e.alive && !e.ty.boss);
      if (far) ENEMIES.free(far);
    }
    if (BOSSES.wave()) {
      const b = BOSSES.boss;
      this.pushFeed(`⚠ ОБНАРУЖЕН БОСС: ${b ? b.name : 'СУПЕРОРУЖИЕ'}`, 'boss');
      SFX.boss();
    }
  },

  cycleTarget() {
    const p = SQUAD.planes[0];
    const list = ENEMIES.list.filter(e => e.alive && e.pos.distanceTo(p.pos) < 950);
    if (!list.length) {
      this.target = null; this.autoTargetManual = false;
      this.lockProgress = 0; this.locked = false; this.wasLocked = false;
      HUD.updateBadges();
      return;
    }
    list.sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos));
    const idx = list.indexOf(this.target);
    this.target = list[(idx + 1) % list.length];
    this.targetGen = this.target.gen;
    this.autoTargetManual = true;
    this.lockProgress = 0; this.locked = false; this.wasLocked = false;
    SFX.targetSwitch();
    HUD.updateBadges();
  },

  lockTargetUnderAim() {
    const p = SQUAD.planes[0];
    let best = null, bestScore = Infinity;
    for (const e of ENEMIES.list) {
      if (!e.alive) continue;
      const d = e.pos.distanceTo(p.pos);
      if (d > 950) continue;
      _gmD.subVectors(e.pos, p.pos).normalize();
      const dot = Math.max(this.aimDir.dot(_gmD), p.dir.dot(_gmD));
      if (dot < 0.86) continue;
      const ang = Math.acos(clamp(dot, -1, 1));
      const score = ang + d * 0.00018 + (e === this.target && this.autoTargetManual ? 0.14 : 0);
      if (score < bestScore) { bestScore = score; best = e; }
    }
    if (best) {
      if (best !== this.target) { this.lockProgress = 0; this.locked = false; this.wasLocked = false; }
      this.target = best; this.targetGen = best.gen;
      this.autoTargetManual = true;
      SFX.targetSwitch();
      this.pushFeed(`ЦЕЛЬ: ${best.name}`, 'ally');
      HUD.updateBadges();
    } else {
      this.cycleTarget();
      if (this.target) this.pushFeed(`ЦЕЛЬ: ${this.target.name}`, 'ally');
    }
  },

  /* ---- Auto-Target Nearest to Reticle + Progressive Guided Missile Seeker Lock-On ---- */
  updateTarget(dt) {
    const p = SQUAD.planes[0];
    const lookDir = this.aimDir;
    if (this.autoTargetSwitchCd > 0) this.autoTargetSwitchCd = Math.max(0, this.autoTargetSwitchCd - dt);

    if (this.target && (!this.target.alive || this.target.gen !== this.targetGen || this.target.pos.distanceTo(p.pos) > 950)) {
      const wasManual = this.autoTargetManual;
      this.target = null;
      this.autoTargetManual = false;
      this.autoTargetSwitchCd = 0;
      this.lockProgress = 0; this.locked = false; this.wasLocked = false;
      if (this.padlock) {
        this.padlock = false;
        SFX.padlock(false);
        this.flashWeapHint('СЛЕЖЕНИЕ СНЯТО: ЦЕЛЬ ПОТЕРЯНА', false);
        HUD.updateBadges();
      } else if (wasManual) {
        HUD.updateBadges();
      }
    }

    // Auto-Target nearest enemy to the reticle (paused during manual selection until target dies/lost or toggle key pressed)
    if (this.autoTarget && !this.autoTargetManual && !this.padlock) {
      let bestCone = null, bestConeScore = Infinity;
      let bestAny  = null, bestAnyScore  = Infinity;
      const stickBonus = this.lockProgress > 0.35 ? 0.085 : 0.048;

      for (const e of ENEMIES.list) {
        if (!e.alive) continue;
        const d = e.pos.distanceTo(p.pos);
        if (d > 880) continue;
        _gmD.subVectors(e.pos, p.pos).normalize();
        const dot = Math.max(lookDir.dot(_gmD), p.dir.dot(_gmD) * 0.985);
        const ang = Math.acos(clamp(dot, -1, 1));
        if (dot > 0.72) {
          let sc = ang + d * 0.00012;
          if (e === this.target) sc -= stickBonus;
          if (sc < bestConeScore) { bestConeScore = sc; bestCone = e; }
        }
        if (!this.target && d < 780) {
          const sAny = ang * 1.35 + d * 0.0007 + (e.ty.boss ? -0.14 : 0);
          if (sAny < bestAnyScore) { bestAnyScore = sAny; bestAny = e; }
        }
      }

      if (bestCone) {
        if (bestCone !== this.target && (!this.target || this.autoTargetSwitchCd <= 0)) {
          this.target = bestCone;
          this.targetGen = bestCone.gen;
          this.lockProgress = 0; this.locked = false; this.wasLocked = false;
          this.autoTargetSwitchCd = 0.22;
        }
      } else if (!this.target && bestAny) {
        this.target = bestAny;
        this.targetGen = bestAny.gen;
        this.lockProgress = 0; this.locked = false; this.wasLocked = false;
      }
    }

    const w = this.getActiveWeapon();
    const isGuided = !!(w && w.guided);

    if (!isGuided || !this.target || this.ordCam.active) {
      this.lockProgress = Math.max(0, this.lockProgress - dt * 2.5);
      this.locked = false;
      this.wasLocked = false;
      return;
    }

    const tb = this.getTuningBonuses();
    const d = this.target.pos.distanceTo(p.pos);
    _gmD.subVectors(this.target.pos, p.pos).normalize();
    const inCone = d < (w.range || 420) * tb.lockRangeMul && (p.dir.dot(_gmD) > (w.cone || 0.72) || lookDir.dot(_gmD) > (w.cone || 0.72));

    if (inCone) {
      const rate = (1 - this.sysDmg.hud * tb.sysDmgMul * 0.36) * tb.lockRateMul / Math.max(0.25, w.lockTime || 0.75);
      this.lockProgress = Math.min(1, this.lockProgress + rate * dt);
      if (this.lockProgress < 1) {
        this.seekSoundT -= dt;
        if (this.seekSoundT <= 0) { this.seekSoundT = 0.20; SFX.seek(this.lockProgress); }
      }
    } else {
      this.lockProgress = Math.max(0, this.lockProgress - dt * 1.8);
    }

    this.locked = this.lockProgress >= 0.999;
    if (this.locked && !this.wasLocked) SFX.lock();
    this.wasLocked = this.locked;
  },

  computeCCIP() {
    const w = this.getActiveWeapon();
    if (!this.alive || !w || w.cat !== 'bomb') {
      this.ccip.valid = false;
      return;
    }
    const p = SQUAD.planes[0];
    let x = p.pos.x, y = p.pos.y - 1.1, z = p.pos.z;
    let vx = p.vel.x, vy = p.vel.y - 2.5, vz = p.vel.z;
    const stepDt = 0.14;
    let prevX = x, prevY = y, prevZ = z;
    this.ccip.valid = false;

    for (let i = 1; i <= 85; i++) {
      prevX = x; prevY = y; prevZ = z;
      vy -= AERO_G * stepDt;
      x += vx * stepDt; y += vy * stepDt; z += vz * stepDt;
      const gh = TERRAIN.height(x, z);
      if (y <= gh) {
        let lo = 0, hi = 1;
        for (let k = 0; k < 5; k++) {
          const mid = (lo + hi) * 0.5;
          const mx = lerp(prevX, x, mid), my = lerp(prevY, y, mid), mz = lerp(prevZ, z, mid);
          if (my <= TERRAIN.height(mx, mz)) hi = mid; else lo = mid;
        }
        const ix = lerp(prevX, x, hi), iz = lerp(prevZ, z, hi);
        this.ccip.pos.set(ix, TERRAIN.height(ix, iz) + 0.35, iz);
        this.ccip.radius = w.radius || 26;
        this.ccip.time = (i - 1 + hi) * stepDt;
        this.ccip.valid = true;
        return;
      }
    }
  },

  onThreat() { this.warnSoundT = Math.min(this.warnSoundT, 0); },

  grantXP(amount) {
    this.runXP += amount;
    const lvls = PROGRESSION.addXP(amount);
    if (lvls > 0) {
      SFX.levelUp();
      this.lvlBanner = `★ УРОВЕНЬ ПРОФИЛЯ ${PROGRESSION.level}! (+${lvls * SP_PER_LEVEL} ОЧК. ПРОКАЧКИ)`;
      this.lvlBannerT = 4.2;
      this.pushFeed(this.lvlBanner, 'boss');
    }
  },

  onHit(e, killed) {
    this.hitMarkT = 0.14;
    if (!killed) { SFX.hit(); return; }
    const B = BALANCE;
    const pts = e.ty.boss ? B.pts.boss : e.ty.rival ? (e.ace ? B.pts.rivalAce : B.pts.rival) : e.ace ? B.pts.ace : e.ty.cls === 'sea' ? B.pts.sea : B.pts.unit;
    const xpGain = e.ty.boss ? B.xp.boss : e.ty.rival ? (e.ace ? B.xp.rivalAce : B.xp.rival) : e.ace ? B.xp.ace : e.ty.cls === 'sea' ? B.xp.sea : B.xp.unit;
    this.score += pts;
    this.kills++;
    if (e.ty.boss) {
      this.bossKills++;
      this.hp = Math.min(this.maxHp, this.hp + B.repair.boss);
      this.repairSystems(0.65);
      this.pushFeed(`★ +${pts} (+${xpGain} XP) ${e.name} УНИЧТОЖЕН!`, 'boss');
    } else {
      this.hp = Math.min(this.maxHp, this.hp + B.repair.unit);
      this.repairSystems(0.14);
      this.pushFeed(`+${pts} · +${xpGain} XP · ${e.name}`);
    }
    if (this.score > this.hiScore) {
      this.hiScore = this.score;
      if (!PROGRESSION.tempMode) try { localStorage.setItem(HI_KEY, String(this.hiScore)); } catch (err) {}
    }
    SFX.kill(!!e.ty.boss, e.ty.cls === 'sea' || TERRAIN.isSea(e.pos.x, e.pos.z) && e.pos.y < 14);
    this.grantXP(xpGain);
    if (this.kills >= this.bossNextKills && !BOSSES.boss) {
      this.bossNextKills += B.bossEveryKills;
      this.callBoss();
    }
  },

  onAllyKill(e) {
    if (e._playerHitT && T - e._playerHitT < 4) {
      const aPts = BALANCE.pts.assist, aXp = BALANCE.xp.assist;
      this.score += aPts;
      this.pushFeed(`+${aPts} · +${aXp} XP ПОМОЩЬ: ${e.name}`, 'ally');
      this.grantXP(aXp);
    } else {
      this.pushFeed(`СОЮЗНИК СБИЛ: ${e.name}`, 'ally');
    }
  },

  damagePlayer(dmg, reason, fatal, modalTitle) {
    if (!this.alive || this.godMode || (!fatal && this.invuln > 0)) return;
    this.hp = Math.max(0, this.hp - dmg);
    this.flashT = 0.35;
    this.shake = Math.min(1.6, this.shake + 0.9);
    this.invuln = 0.45;
    SFX.damage();
    if (reason) this.pushFeed(`⚠ ${reason} (-${dmg} HP)`, 'boss');
    if (this.hp > 0 && !fatal) this.applySystemDamage(dmg);
    if (this.hp <= 0) {
      this.alive = false;
      this.closeWheel(false);
      this.resetOrdCam(false);
      this.releaseLock();
      const p0 = SQUAD.planes[0];
      this.crashPos.copy(p0.pos);
      BURSTS.spawn(p0.pos, PAL.friend, 5.5, false);
      BURSTS.spawn(p0.pos, PAL.enemy, 3.8, false);
      if (typeof DEBRIS !== 'undefined') DEBRIS.spawn(p0.pos, p0.vel, PAL.friend, { kind: 'air', scale: 1.35, count: 5 });
      this.sonicPulse = 0; this.chromaPulse = 0; this.hiSpeedK = 0; this.overspeed = 0; this.overspeedStress = 0; this.overspeedAlarmT = 0; this.overspeedDmgT = 0; this.overspeedWarned = false;
      if (typeof HUD !== 'undefined' && HUD.clearChroma) HUD.clearChroma();
      SFX.silenceLoops();
      SFX.explosion(1.9, TERRAIN.isSea(p0.pos.x, p0.pos.z) && p0.pos.y < 10);
      this.deathTitle = modalTitle || 'БОРТ УНИЧТОЖЕН';
      HUD.showModal(this.deathTitle, true);
    }
  },

  update(dt) {
    ATMOS.update(dt);
    if (this.state === 'wallpaper') return;

    AUD.combat = true; AUD.holdUntil = 0;
    AUD.heavy = this.state === 'play' ? clamp(0.4 + this.kills * 0.015, 0.4, 1.0) : 0.45;

    if (!DEMO.on && !window.wallpaperRegisterAudioListener) {
      this.beatAcc += dt;
      if (this.beatAcc >= 0.55) {
        this.beatAcc -= 0.55;
        this.beatStep = (this.beatStep + 1) % 3;
        onBeat(this.beatStep === 0 ? 'low' : 'mid', 1.5);
      }
    }

    if (this.state !== 'play') return;

    if (this.wheelOpen) {
      const wTgt = this.wheelOuterOpen ? 1 : 0;
      this.wheelOuterAnim += (wTgt - this.wheelOuterAnim) * Math.min(1, dt * 16);
      if (Math.abs(this.wheelOuterAnim - wTgt) < 0.005) this.wheelOuterAnim = wTgt;
    } else if (this.wheelOuterAnim > 0) this.wheelOuterAnim = 0;
    if (this.hitMarkT > 0) this.hitMarkT -= dt;
    if (this.flashT > 0) this.flashT -= dt;
    if (this.weapToastT > 0) this.weapToastT = Math.max(0, this.weapToastT - dt);
    if (this.lvlBannerT > 0) this.lvlBannerT = Math.max(0, this.lvlBannerT - dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.8);
    if (CFG.a11y && CFG.a11y.reduceMotion) {
      this.shake = 0; this.buffet = 0; this.flashT = 0; this.chromaPulse = 0; this.hudGlitchAmt = 0;
    }
    if (this.invuln > 0) this.invuln -= dt;

    let feedDirty = false;
    for (let i = this.feed.length - 1; i >= 0; i--) {
      if ((this.feed[i].t -= dt) <= 0) { this.feed.splice(i, 1); feedDirty = true; }
    }
    if (feedDirty) HUD.renderFeed(this.feed);

    if (this.shark && this.shark.active && !this.alive) this.updateSharkAttack(dt);
    if (!this.alive) return;
    this.runT += dt;

    if (this.gunCd > 0) this.gunCd -= dt;
    if (this.gunJamCd > 0) this.gunJamCd = Math.max(0, this.gunJamCd - dt);
    if (this.noCooldown) {
      this.gunHeat = 0; this.gunOverheated = false; this.gunHeatDelay = 0;
    } else if (this.gunHeat > 0 || this.gunOverheated) {
      const gCfg = this.aircraft.gun, tbG = this.getTuningBonuses(), pG = SQUAD.planes[0];
      if (!this.gunOverheated && this.gunHeatDelay > 0) {
        this.gunHeatDelay = Math.max(0, this.gunHeatDelay - dt);
      } else {
        const airFlow = 0.92 + clamp(pG.speed / 68, 0, 0.24);
        const rate = (this.gunOverheated ? (gCfg.ohCool || 0.23) : (gCfg.cool || 0.34)) * tbG.gunCoolMul * airFlow;
        this.gunHeat = Math.max(0, this.gunHeat - rate * dt);
        if (this.gunOverheated && this.gunHeat <= 0) {
          this.gunOverheated = false;
          SFX.gunCooled();
        }
      }
      if (this.gunOverheated) {
        this.gunSmokeT -= dt;
        if (this.gunSmokeT <= 0) {
          this.gunSmokeT = 0.085;
          _gmR.crossVectors(pG.dir, pG.up);
          if (_gmR.lengthSq() < 1e-4) _gmR.set(1, 0, 0); else _gmR.normalize();
          const xOff = this.aircraft.id === 'a10' ? 0 : this.gunSide * 0.9;
          _gmP.copy(pG.pos).addScaledVector(pG.dir, 3.2).addScaledVector(_gmR, xOff).addScaledVector(pG.up, -0.35);
          GLOW.spawn(_gmP, {
            c: this.gunHeat > 0.55 ? PAL.flare : PAL.white,
            s: 0.45 + this.gunHeat * 0.55, life: 0.26,
            v: _gmV.copy(pG.vel).multiplyScalar(0.5).add(_gmT.set(rand(-1.8, 1.8), rand(-1.0, 2.2), rand(-1.8, 1.8)))
          });
        }
      }
    }
    if (this.fireGap > 0) this.fireGap -= dt;
    if (this.flareGap > 0) this.flareGap = Math.max(0, this.flareGap - dt);
    const flareMax = this.getTuningBonuses().flareMax;
    if (this.flareCharges > flareMax) this.flareCharges = flareMax;
    if (this.flareCharges < flareMax) {
      if (this.flareCd <= 0) this.flareCd = 6.5;
      this.flareCd -= dt;
      if (this.flareCd <= 0) {
        this.flareCharges = Math.min(flareMax, this.flareCharges + 1);
        this.flareCd = this.flareCharges < flareMax ? 6.5 : 0;
      }
    } else {
      this.flareCd = 0;
    }
    for (let i = 0; i < 5; i++) {
      if (this.slotCd[i] > 0) {
        this.slotCd[i] = Math.max(0, this.slotCd[i] - dt);
        if (this.slotCd[i] <= 0) this.slotFlash[i] = 0.42;
      }
      if (this.slotVisCd[i] > 0) {
        this.slotVisCd[i] = Math.max(0, this.slotVisCd[i] - dt);
        if (this.slotVisCd[i] <= 0 && this.slotCd[i] <= 0) this.slotFlash[i] = 0.32;
      }
      if (this.slotFlash[i] > 0) this.slotFlash[i] = Math.max(0, this.slotFlash[i] - dt);
    }

    // RKTL staggered unguided rocket salvo (track first rocket for Missile Cam!)
    if (this.rktQueue > 0) {
      this.rktAcc -= dt;
      if (this.rktAcc <= 0) {
        const firstRkt = this.rktQueue === (this.rktTotal || 8);
        this.rktQueue--; this.rktAcc = 0.055;
        const p = SQUAD.planes[0], side = this.rktQueue % 2 === 0 ? -1 : 1;
        if (this.rktSlot >= 0 && this.rktSlot < this.aircraft.slots) {
          this.getHardpointWorldPos(p, this.aircraft, this.rktSlot, _gmP, side * 0.14);
          _gmP.addScaledVector(p.dir, 0.95);
        } else {
          _gmR.crossVectors(p.dir, p.up).normalize();
          _gmP.copy(p.pos).addScaledVector(p.dir, 2.4).addScaledVector(_gmR, side * 1.9).addScaledVector(p.up, -0.55);
        }
        _gmD.copy(p.dir).add(_gmT.set(rand(-0.022, 0.022), rand(-0.022, 0.022), rand(-0.022, 0.022))).normalize();
        const rSc = this.rktSlot >= 0 ? this.getHardpointScale(this.aircraft, this.rktSlot) : 2.0;
        const m = MISSILES.fire({
          p: _gmP, d: _gmD, speed: p.speed + 28, target: null, hit: false, c: PAL.flare, scale: 0.78,
          wid: 'rktl', storeScale: rSc,
          maxSpeed: 120, accel: 110, burnTime: 1.05, maxLife: 4.2, drag: 0.0024, grav: 9.2, dropT: 0, lock: 0
        });
        if (m) {
          m._playerDumb = true; m._rktSplash = true; m._rktDmg = this.rktDmg; m._rktRad = this.rktRad;
          if (firstRkt) { this.lastMissile = m; this.lastMissileName = 'RKTL'; this.lastMissileWasOn = true; }
        }
        SFX.rocket();
      }
    }

    // TLS continuous tactical laser damage tick
    if (this.laserT > 0) {
      this.laserT = Math.max(0, this.laserT - dt);
      this.laserHitAcc -= dt;
      if (this.laserHitAcc <= 0) {
        this.laserHitAcc = 0.11;
        const p = SQUAD.planes[0];
        _gmP.copy(p.pos).addScaledVector(p.dir, 3.0);
        _gmT.copy(_gmP).addScaledVector(p.dir, 460);
        for (const e of ENEMIES.list) {
          if (!e.alive) continue;
          const r = e.ty.scale * (e.ty.boss ? 3.5 : 2.5) + 5.0;
          if (this.segDistSq(_gmP, _gmT, e.pos) < r * r) {
            GLOW.spawn(e.pos, { c: PAL.white, s: 3.5, life: 0.16 });
            ENEMIES.damage(e, this.laserDmg || 0.85, true);
          }
        }
      }
    }

    // LMB always fires gun (disabled during wheel, ordnance cam, or G-LOC)
    if (this.isActionDown('fireGun') && !this.wheelOpen && !this.ordCam.active && this.takeoverT <= 0 && this.glocT <= 0 && this.gunCd <= 0) this.fireGun();

    this.updateTarget(dt);
    this.computeCCIP();

    // Update free-fall ballistic bombs (including CBU-87 cluster handoff to Bomb Cam!)
    for (const b of this.bombs) {
      if (!b.on) continue;
      b.life -= dt;
      if (b.life <= 0) { b.on = false; continue; }
      b.v.y -= AERO_G * dt;
      b.p.addScaledVector(b.v, dt);
      const gh = TERRAIN.height(b.p.x, b.p.z);

      if (b.cluster > 0 && b.v.y < -3 && b.p.y - gh < 26) {
        const n = b.cluster;
        const wasTracked = (this.lastBomb === b);
        b.on = false;
        BURSTS.spawn(b.p, PAL.flare, 2.5, false);
        const subW = { radius: 22, dmg: b.dmg, cluster: 0, id: 'sub' };
        let firstSub = null;
        for (let i = 0; i < n; i++) {
          const ang = (i / n) * TAU + rand(-0.2, 0.2);
          const spr = rand(11, 20);
          _gmV.copy(b.v).add(_gmT.set(Math.cos(ang) * spr, rand(-3, 2), Math.sin(ang) * spr));
          const sb = this.spawnBomb(b.p, _gmV, subW, true);
          if (sb && !firstSub) firstSub = sb;
        }
        if (wasTracked && firstSub) {
          this.lastBomb = firstSub;
          this.lastBombWasOn = true;
        }
        continue;
      }

      if (b.p.y <= gh + 0.5) {
        b.p.y = gh + 0.3;
        b.on = false;
        this.splashDamage(b.p, b.radius, b.dmg, b.isFaeb ? PAL.warn : PAL.flare, true);
        SFX.explosion(b.isFaeb ? 2.1 : b.radius > 35 ? 1.5 : 1.05, TERRAIN.isSea(b.p.x, b.p.z));
      }
    }

    // Update gun bullets
    for (const b of this.bullets) {
      if (!b.on) continue;
      b.life -= dt;
      if (b.life <= 0) { b.on = false; continue; }
      b.prev.copy(b.p);
      b.p.addScaledVector(b.v, dt);
      if (b.p.y < HMAX && b.p.y < TERRAIN.height(b.p.x, b.p.z)) {
        b.on = false;
        BURSTS.spawn(b.p, PAL.flare, 0.7, true);
        continue;
      }
      for (const e of ENEMIES.list) {
        if (!e.alive) continue;
        const r = e.ty.scale * (e.ty.boss ? 2.4 : 1.85) + 2.4;
        if (this.segDistSq(b.prev, b.p, e.pos) < r * r) {
          b.on = false;
          const isArmored = !!(e.ty.boss || e.ty.cls === 'sea');
          const ga = BALANCE.gunArmor;
          const armorMul = isArmored ? (b.heavy ? ga.heavyGunVsArmor : ga.heavyTarget) : ga.light;
          GLOW.spawn(b.p, { c: PAL.flare, s: isArmored && !b.heavy ? 1.5 : 2.2, life: 0.16 });
          ENEMIES.damage(e, (b.dmg || 0.20) * armorMul, true);
          break;
        }
      }
    }

    const p0 = SQUAD.planes[0];
    let threats = 0;
    for (const m of MISSILES.pool) {
      if (!m.on) { m._gTagged = false; m._playerDumb = false; m._rktSplash = false; continue; }
      if (m._playerDumb) {
        let hit = false;
        for (const e of ENEMIES.list) {
          if (!e.alive) continue;
          const r = e.ty.scale * 2.5 + 6;
          if (m.p.distanceToSquared(e.pos) < r * r) {
            MISSILES.detonate(m, false);
            if (m._rktSplash) this.splashDamage(m.p, m._rktRad || 16, m._rktDmg || 0.6, PAL.flare, e.ground);
            else ENEMIES.damage(e, 1, true);
            hit = true;
            break;
          }
        }
        if (!hit && m._rktSplash && m.p.y < HMAX && m.p.y < TERRAIN.height(m.p.x, m.p.z) + 1.2) {
          MISSILES.detonate(m, false);
          this.splashDamage(m.p, m._rktRad || 16, m._rktDmg || 0.6, PAL.flare, true);
          SFX.explosion(0.75, TERRAIN.isSea(m.p.x, m.p.z));
        }
      } else if (m.enemy && m.target === p0) {
        if (!m._gTagged) { m._gTagged = true; m.lock = 5.0; m.maxSpeed = 58; m.turn = 1.9; }
        if (p0.flareT > 0) { m.lock = 0; m.hit = false; }
        if (m.age < m.lock) {
          threats++;
          if (m.p.distanceTo(p0.pos) < 5.5) {
            MISSILES.detonate(m, false);
            this.damagePlayer(22, 'ПОПАДАНИЕ РАКЕТЫ');
          }
        }
      }
    }
    this.threatCount = threats;
    if (threats > 0) {
      this.warnSoundT -= dt;
      if (this.warnSoundT <= 0) { this.warnSoundT = 0.48; SFX.warn(); }
    }

    for (const s of BOSSES.shells) {
      if (!s.on) continue;
      if (s.p.distanceTo(p0.pos) < 9) {
        s.on = false;
        BURSTS.spawn(s.p, PAL.enemy, s.r, false);
        this.damagePlayer(18, 'ПОПАДАНИЕ РЕЛЬСОТРОНА');
      }
    }

    // Update Bomb/Missile Tracking Camera state AFTER bombs & missiles updated!
    this.updateOrdnanceCam(dt);

    // ---- Dynamic Flight & Environment Audio (Engines, Afterburner, Sonic Boom, Airbrake, GPWS, Stall & Flyby) ----
    const isABNow = this.thrActual > 1.06 && !this.altEngineOff;
    if (isABNow && !this.wasAB && this.takeoverT <= 0) SFX.afterburnerIgnite();
    this.wasAB = isABNow;

    // Supersonic barrier breach (with clean hysteresis: triggers at Mach 1.00, re-arms below Mach 0.94)
    if (this.sonicPulse > 0) this.sonicPulse = Math.max(0, this.sonicPulse - dt * 1.45);
    if (this.chromaPulse > 0) this.chromaPulse = Math.max(0, this.chromaPulse - dt * 2.15);
    if (this.mach >= 1.0 && !this.wasSupersonic && this.takeoverT <= 0) {
      this.wasSupersonic = true;
      this.sonicPulse = 1.0;
      this.chromaPulse = 1.0;
      ATMOS.spawnSonicBoom(p0.pos, p0.dir, p0.up);
      SFX.sonicBoom();
      this.shake = Math.min(1.4, this.shake + 0.48);
      this.pushFeed('⚡ ЗВУКОВОЙ БАРЬЕР ПРОЙДЕН (МАХ 1.0+)', 'ally');
    } else if (this.mach < 0.94) {
      this.wasSupersonic = false;
    }

    // High-speed vignette & corner radial speed lines factor (> 1500 km/h) + strictly monotonic effect phases
    const canSpeedFx = !this.ordCam.active && this.camMode !== 'tactical' && this.camMode !== 'cinematic';
    const rawSpdK = (canSpeedFx && this.kmh > 1500) ? clamp((this.kmh - 1500) / 800, 0, 1) : 0;
    const wantSpdK = rawSpdK > 0 ? clamp(rawSpdK * (this.thrActual > 1.05 ? 1.12 : 1.0), 0, 1) : 0;
    this.hiSpeedK += (wantSpdK - this.hiSpeedK) * Math.min(1, dt * 6.5);
    if (this.hiSpeedK < 0.002 && wantSpdK === 0) this.hiSpeedK = 0;
    const abPhaseBoost = this.thrActual > 1.05 && !this.altEngineOff ? 1.18 : 1.0;
    this.speedPhase += dt * (1.35 + this.hiSpeedK * 1.65) * abPhaseBoost;
    this.cloudPhase += dt * clamp(p0.speed / 30, 0.75, 2.5);
    this.rainPhase  += dt * clamp(p0.speed / 35, 0.60, 2.2);

    // Live Prandtl-Glauert transonic condensation dome (0.80..1.00 Mach, peaking right before breaking Mach 1.0)
    const coneIn  = smoothstep(0.80, 0.95, this.mach);
    const coneOut = 1 - smoothstep(0.99, 1.035, this.mach);
    const transonic = coneIn * coneOut;
    const humidBoost = 0.85 + ATMOS.wx * 0.25 + this.waterSkim * 0.25;
    const wantCone = clamp(Math.max(Math.pow(transonic, 0.85) * humidBoost, this.sonicPulse), 0, 1);
    this.vaporConeK += (wantCone - this.vaporConeK) * Math.min(1, dt * 8.5);

    if (this.airbrake && !this.wasAirbrake) SFX.airbrakeDeploy();
    this.wasAirbrake = this.airbrake;

    // GPWS Pull-Up & Stall cockpit warnings
    const pullUpNow = !this.ordCam.active && this.takeoverT <= 0 && p0.agl < 16 && p0.vel.y < -3.5;
    if (pullUpNow) {
      this.pullUpAlarmT -= dt;
      if (this.pullUpAlarmT <= 0) { this.pullUpAlarmT = 0.62; SFX.pullUp(); }
    } else {
      this.pullUpAlarmT = 0;
    }
    if (this.stalling && !this.inSpin && !this.ordCam.active && this.takeoverT <= 0) {
      this.stallAlarmT -= dt;
      if (this.stallAlarmT <= 0) { this.stallAlarmT = 0.44; SFX.stall(); }
    } else {
      this.stallAlarmT = 0;
    }
    if (this.overspeed > 0.04 && !this.ordCam.active && this.takeoverT <= 0) {
      this.overspeedAlarmT -= dt;
      if (this.overspeedAlarmT <= 0) {
        this.overspeedAlarmT = lerp(0.56, 0.28, clamp(this.overspeedStress, 0, 1));
        SFX.overspeed(this.overspeedStress);
      }
    } else {
      this.overspeedAlarmT = 0;
    }

    // Doppler flyby whoosh when an enemy jet or wingman screams past close to camera
    if (this.flybyCd > 0) this.flybyCd -= dt;
    else {
      const camP = camera.position;
      let bestFly = 0;
      for (const e of ENEMIES.list) {
        if (!e.alive || !e.plane) continue;
        const d2 = e.pos.distanceToSquared(camP);
        if (d2 < 36 * 36) bestFly = Math.max(bestFly, 1 - Math.sqrt(d2) / 36);
      }
      for (let i = 1; i < SQUAD.planes.length; i++) {
        const d2 = SQUAD.planes[i].pos.distanceToSquared(camP);
        if (d2 < 26 * 26) bestFly = Math.max(bestFly, (1 - Math.sqrt(d2) / 26) * 0.72);
      }
      if (bestFly > 0.22) {
        SFX.flyby(bestFly);
        this.flybyCd = 1.6;
      }
    }

    // ---- Pilot Head Inertia (for 3D Cockpit Parallax under G-loads, Roll, Afterburner & Gun Recoil) ----
    this.recoilZ = Math.max(0, this.recoilZ - dt * 0.28);
    const wantHX = clamp(-this.pRate * 0.032 - this.beta * 0.004, -0.09, 0.09);
    const wantHY = clamp(-(this.gLoad - 1.0) * 0.013, -0.095, 0.075);
    const wantHZ = clamp(-(this.thrActual - 0.62) * 0.075 - this.recoilZ, -0.10, 0.05);
    const hk = Math.min(1, dt * 8.5);
    this.headX += (wantHX - this.headX) * hk;
    this.headY += (wantHY - this.headY) * hk;
    this.headZ += (wantHZ - this.headZ) * hk;

    // Track Level 3+ rival fighters actively glued on our tail for gun runs
    let tailCnt = 0, tailName = '', tailBestD = Infinity;
    for (const e of ENEMIES.list) {
      if (e.alive && e.tailGunT > 0 && e.target === p0) {
        tailCnt++;
        const d = e.pos.distanceTo(p0.pos);
        if (d < tailBestD) { tailBestD = d; tailName = e.name; }
      }
    }
    this.tailThreat = tailCnt;
    this.tailHunterName = tailName;
    this.updateSharkAttack(dt);

    // ---- Damaged System Runtime Effects (Wing Smoke/Sparks, Engine Smoke/Sputter & HUD CRT Glitches) ----
    if (this.sysDmg.wing > 0.05) {
      this.wingSmokeT -= dt;
      if (this.wingSmokeT <= 0) {
        const wd = this.sysDmg.wing;
        this.wingSmokeT = lerp(0.13, 0.042, wd);
        const ac = this.aircraft;
        const side = this.sysDmg.wingSide || 1;
        _gmR.crossVectors(p0.dir, p0.up);
        if (_gmR.lengthSq() < 1e-4) _gmR.set(1, 0, 0); else _gmR.normalize();
        const wp = wingLocalXZ(ac, side, rand(0.32, 0.88), rand(0.28, 0.90));
        _gmP.copy(p0.pos)
          .addScaledVector(_gmR, wp.x * 2.2)
          .addScaledVector(p0.dir, wp.z * 2.2)
          .addScaledVector(p0.up, rand(-0.18, 0.18));
        const rCol = Math.random();
        GLOW.spawn(_gmP, {
          c: rCol < 0.42 ? PAL.warn : rCol < 0.82 ? PAL.flare : PAL.white,
          s: (1.15 + wd * 1.85) / 9,
          life: 0.36 + wd * 0.38,
          v: _gmV.copy(p0.dir).multiplyScalar(-10 - wd * 5).add(_gmT.set(rand(-2.6, 2.6), rand(-1.8, 3.2), rand(-2.6, 2.6)))
        });
      }
    }
    if (this.sysDmg.engine > 0.05 && !this.altEngineOff) {
      const ed = this.sysDmg.engine;
      const ac = this.aircraft;
      const onAB = this.thrActual > 1.03;
      const side = ac.engines === 1 ? 0 : 1;
      _gmR.crossVectors(p0.dir, p0.up);
      if (_gmR.lengthSq() < 1e-4) _gmR.set(1, 0, 0); else _gmR.normalize();
      _gmUp.crossVectors(_gmR, p0.dir).normalize();

      this.dmgSmokeT -= dt;
      if (this.dmgSmokeT <= 0) {
        this.dmgSmokeT = lerp(0.14, 0.045, ed);
        _gmP.copy(p0.pos).addScaledVector(p0.dir, -(ac.nozzleZ || 2.7)).addScaledVector(_gmR, (ac.nozzleX || 0.48) * side).addScaledVector(_gmUp, ac.nozzleY || 0);
        GLOW.spawn(_gmP, {
          c: Math.random() < 0.38 ? PAL.warn : PAL.flare,
          s: (1.5 + ed * 2.2) * 0.25,
          life: 0.45 + ed * 0.4,
          v: _gmV.copy(p0.dir).multiplyScalar(-12).add(_gmT.set(rand(-3, 3), rand(-2, 4), rand(-3, 3)))
        });
      }

      // Intermittent engine / afterburner coughing cycle (choke cutout -> fiery backfire pop!)
      this.sputterT -= dt;
      if (this.sputterT <= 0) {
        const rateMul = onAB ? 2.65 : 1.0;
        this.sputterT = rand(1.45, 3.65) / ((0.55 + ed * 1.15) * rateMul);
        this.engCoughDur = onAB ? rand(0.30, 0.52) : rand(0.24, 0.42);
        this.engCoughT = this.engCoughDur;
        if (onAB) this.shake = Math.min(1.25, this.shake + 0.09 + ed * 0.14);
        SFX.engineSputter(onAB);

        // Emit backfire sparks & ember puffs directly out of the damaged nozzle
        _gmP.copy(p0.pos).addScaledVector(p0.dir, -(ac.nozzleZ || 2.7)).addScaledVector(_gmR, (ac.nozzleX || 0.48) * side).addScaledVector(_gmUp, ac.nozzleY || 0);
        const burstN = onAB ? 5 : 2;
        for (let k = 0; k < burstN; k++) {
          GLOW.spawn(_gmP, {
            c: k === 0 ? PAL.white : (k % 2 === 0 ? PAL.warn : PAL.flare),
            s: (onAB ? rand(1.1, 2.2) : rand(0.7, 1.3)) * (0.75 + ed * 0.45),
            life: rand(0.22, 0.46),
            v: _gmV.copy(p0.dir).multiplyScalar(-rand(18, 34)).add(_gmT.set(rand(-3.5, 3.5), rand(-3.5, 3.5), rand(-3.5, 3.5)))
          });
        }
      }

      if (this.engCoughT > 0) {
        this.engCoughT = Math.max(0, this.engCoughT - dt);
        const u = 1 - this.engCoughT / Math.max(0.05, this.engCoughDur);
        if (u < 0.56) {
          // Choke/starve cutout phase: flame collapses & flickers
          this.engCough = Math.sin((u / 0.56) * Math.PI) * (0.68 + ed * 0.32);
          this.engBackfire = 0;
        } else {
          // Violent re-ignition backfire pop right after the choke!
          const bu = (u - 0.56) / 0.44;
          this.engCough = 0;
          this.engBackfire = Math.sin(bu * Math.PI) * (onAB ? (0.75 + ed * 0.35) : (0.35 + ed * 0.25));
        }
      } else {
        this.engCough = Math.max(0, this.engCough - dt * 6);
        this.engBackfire = Math.max(0, this.engBackfire - dt * 6);
      }
    } else {
      this.engCough = 0;
      this.engBackfire = 0;
      this.engCoughT = 0;
    }
    if (this.sysDmg.hud > 0.05) {
      if (this.hudGlitchT > 0) {
        this.hudGlitchT -= dt;
        this.hudGlitchAmt = Math.max(0, this.hudGlitchAmt - dt * 1.4);
      } else {
        this.hudGlitchT = rand(1.1, 3.6) / (0.55 + this.sysDmg.hud);
        this.hudGlitchAmt = 0.45 + this.sysDmg.hud * 0.55;
      }
    } else {
      this.hudGlitchAmt = 0;
    }

    // Feed live flight telemetry into the continuous Web Audio jet engine synthesizer
    SFX.updateFlight({
      active: !this.paused && this.alive,
      acId: this.aircraft.id,
      thr: this.thrActual,
      speed: p0.speed,
      gLoad: this.gLoad,
      airbrake: this.airbrake,
      buffet: this.buffet,
      waterSkim: this.waterSkim,
      rain: clamp((ATMOS.wx - 0.58) / 0.30, 0, 1) * ATMOS.rainAltFactor(p0.pos.y),
      cockpit: this.camMode === 'cockpit',
      ordCam: this.ordCam.active,
      gloc: clamp(Math.max(this.gBlackout * 0.9, this.gRedout * 0.65, this.glocT > 0 ? 1 : 0, clamp(this.gDazeT * 0.30, 0, 0.62)), 0, 1),
      engDmg: Math.max(this.sysDmg.engine, this.altStarve * 0.95),
      altStarve: this.altStarve,
      altFlameout: this.altFlameout,
      altEngineOff: this.altEngineOff,
      engCough: this.engCough
    });
  },

  segDistSq(a, b, c) {
    const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
    const len2 = abx * abx + aby * aby + abz * abz;
    const t = len2 > 1e-6 ? clamp(((c.x - a.x) * abx + (c.y - a.y) * aby + (c.z - a.z) * abz) / len2, 0, 1) : 0;
    const dx = a.x + abx * t - c.x, dy = a.y + aby * t - c.y, dz = a.z + abz * t - c.z;
    return dx * dx + dy * dy + dz * dz;
  },


  draw() {
    ATMOS.draw();
    if (this.state !== 'play') return;

    this.cockpitRadar.valid = false;
    this.cockpitLeftMfd.valid = false;
    this.cockpitCenterMfd.valid = false;
    this.cockpitRwrMfd.valid = false;
    if (this.alive && this.ccip.valid && !this.ordCam.active) this.drawCCIP();
    if (this.shark && this.shark.active) this.drawSharkAttack();
    if (this.debugRanges && !this.ordCam.active) this.drawDebugEnemyRanges();
    if (this.debugChunks && !this.ordCam.active) this.drawDebugChunks();

    // High-speed afterburner flare behind rival fighters burning afterburner or chasing on our tail!
    for (const e of ENEMIES.list) {
      if (!e.alive || !e.plane || (!e.inAB && !(e.tailGunT > 0))) continue;
      const pl = e.plane;
      const tailHot = e.tailGunT > 0;
      const flk = (tailHot ? 4.2 : 2.9) + Math.sin(T * 62 + (e.gen || 0)) * 0.85;
      _gmP.copy(e.pos).addScaledVector(pl.dir, -2.6);
      _gmT.copy(_gmP).addScaledVector(pl.dir, -flk);
      LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, PAL.flare, tailHot ? 0.95 : 0.72, 0.05, tailHot ? 2.5 : 1.7);
      GLOW.dot(_gmP, tailHot ? 1.95 : 1.35, tailHot ? PAL.warn : PAL.flare, tailHot ? 0.85 : 0.62);
    }

    for (const b of this.bombs) {
      if (!b.on) continue;
      _gmD.copy(b.v).normalize();
      _gmR.crossVectors(_gmD, UP);
      if (_gmR.lengthSq() < 1e-4) _gmR.set(1, 0, 0); else _gmR.normalize();
      _gmUp.crossVectors(_gmR, _gmD).normalize();
      const bKey = b.wid === 'mk82' ? 'mk82_single' : (b.wid || 'mk82_single');
      const gBomb = STORE_GLYPHS[bKey] || GLYPHS.bomb;
      storeColor(b.wid || 'mk82', _stCol);
      drawGlyphProgress(gBomb, b.p, _gmR, _gmUp, _gmD, b.scale || 2.1, _stCol, 0.98, 1.55, 1);
      LINES.add(b.p.x, b.p.y, b.p.z, b.p.x - b.v.x * 0.08, b.p.y - b.v.y * 0.08, b.p.z - b.v.z * 0.08, _stCol, 0.45, 0.05, 0.9);
    }

    const showOwnshipExt = this.alive && (this.camMode !== 'cockpit' || this.ordCam.active);
    if (this.alive && this.camMode === 'cockpit' && !this.ordCam.active) this.drawCockpit3D();

    if (showOwnshipExt) {
      for (let s = 0; s < 2; s++) {
        const arr = this.vortex[s];
        for (let i = 0; i < arr.length - 1; i++) {
          const p0 = arr[i], p1 = arr[i + 1];
          const k0 = p0.a * (1 - i / arr.length), k1 = p1.a * (1 - (i + 1) / arr.length);
          if (k0 < 0.02) continue;
          LINES.add(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, PAL.white, k0, k1, 1.3);
        }
      }

      const p = SQUAD.planes[0], ac = this.aircraft;
      if (!this.altEngineOff) {
        const exThr = clamp(this.thrActual * (this.thrEffMul != null ? this.thrEffMul : 1), 0.06, 1.35);
        const exAlpha = this.altFlameout > 0.15 ? clamp(1 - this.altFlameout * (0.55 + Math.sin(T * 75) * 0.35), 0.12, 1) : 1;
        const dmgEx = this.sysDmg.engine > 0.05
          ? { sev: this.sysDmg.engine, cough: this.engCough, backfire: this.engBackfire, side: ac.engines === 1 ? 0 : 1 }
          : null;
        this.drawJetExhaust(p.pos, p.dir, p.up, ac, exThr, PAL.friend, 0, exAlpha, dmgEx);
      }
      if (this.drawHardpoints3D) this.drawHardpoints3D(p, ac, { isPlayer: true });
      _gmR.crossVectors(p.dir, p.up);
      if (_gmR.lengthSq() < 1e-4) _gmR.set(1, 0, 0); else _gmR.normalize();
      _gmUp.crossVectors(_gmR, p.dir).normalize();

      // Visual 3D Damaged Wing Indication (exact glyph wing highlight + exact wing-surface breach & trailing embers)
      if (this.sysDmg.wing > 0.05) {
        const wd = this.sysDmg.wing;
        const side = this.sysDmg.wingSide || 1;
        const sc = 2.2;
        const blinkW = (Math.floor(T * 7) % 2) === 0;
        const wCol = blinkW ? PAL.warn : PAL.flare;
        const wA = clamp(0.55 + wd * 0.45, 0.55, 1.0);

        const wPt = (lx, ly, lz, out) => out.set(
          p.pos.x + _gmR.x * lx + _gmUp.x * ly + p.dir.x * lz,
          p.pos.y + _gmR.y * lx + _gmUp.y * ly + p.dir.y * lz,
          p.pos.z + _gmR.z * lx + _gmUp.z * ly + p.dir.z * lz
        );

        // 1. Exact damaged-wing wireframe overlay directly from GLYPHS[ac.glyph] (100% aligned to any wing sweep!)
        const gl = GLYPHS[ac.glyph] || GLYPHS.arrow;
        for (let i = 0; i < gl.length; i += 6) {
          const x0 = gl[i], y0 = gl[i + 1], z0 = gl[i + 2];
          const x1 = gl[i + 3], y1 = gl[i + 4], z1 = gl[i + 5];
          if (!isWingSegment(ac, side, x0, z0, x1, z1)) continue;
          wPt(x0 * sc, y0 * sc, z0 * sc, _gmP);
          wPt(x1 * sc, y1 * sc, z1 * sc, _gmT);
          LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, wCol, wA, wA, 2.15);
        }

        // 2. Streaming ember & smoke vector streaks anchored directly on the damaged wing's actual trailing edge
        const tailLen = (2.2 + wd * 3.8) * (0.82 + Math.sin(T * 46) * 0.18);
        const emSpans = [0.48, 0.78];
        for (let k = 0; k < emSpans.length; k++) {
          const ep = wingLocalXZ(ac, side, emSpans[k], 0.90);
          const sx = ep.x * sc, sz = ep.z * sc;
          const jit = Math.sin(T * 34 + k * 2.4) * 0.18;
          wPt(sx, 0.06, sz, _gmP);
          wPt(sx + jit, 0.14 + jit * 0.5, sz - tailLen * (k === 0 ? 1.0 : 0.74), _gmT);
          LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, k === 0 ? PAL.flare : PAL.warn, wA * 0.92, 0.04, 1.65);
        }

        // 3. Hot-spot breach glow & jagged fracture cross seated squarely on mid-wing surface
        const bp = wingLocalXZ(ac, side, 0.58, 0.46);
        const bx = bp.x * sc, bz = bp.z * sc;
        wPt(bx, 0.10, bz, _gmP);
        GLOW.dot(_gmP, (1.2 + wd * 1.4) * (blinkW ? 1.15 : 0.8) / 9, wCol, wA);
        const cr = 0.28 + wd * 0.24;
        wPt(bx - cr, 0.08, bz - cr * 0.6, _gmP); wPt(bx + cr, 0.08, bz + cr * 0.6, _gmT);
        LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, PAL.warn, wA, wA * 0.6, 1.45);
        wPt(bx - cr * 0.7, 0.08, bz + cr, _gmP); wPt(bx + cr * 0.7, 0.08, bz - cr, _gmT);
        LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, PAL.flare, wA, wA * 0.6, 1.35);
      }

      // Prandtl-Glauert Transonic Vapor Cone (Mach condensation cloud wrapping the fuselage & wings)
      if (this.vaporConeK > 0.03) {
        const ck = this.vaporConeK;
        const pulse = this.sonicPulse;
        const shim = 0.88 + Math.sin(T * 52) * 0.12;
        const coneRings = 4;
        const coneSegs = 22;
        const apexZ = 0.75;           // starts just behind cockpit / nose shock
        const baseZ = -4.8 - pulse * 1.4;
        const maxR = (ac.id === 'b2' ? 6.8 : ac.id === 'a10' ? 6.0 : 5.4) * (0.78 + ck * 0.28 + pulse * 0.24);
        _atVapor.copy(PAL.ally).lerp(PAL.white, 0.78);

        // Draw 4 expanding circular condensation rings along the cone
        for (let m = 0; m < coneRings; m++) {
          const f = (m + 0.35) / coneRings;
          const zOff = lerp(apexZ, baseZ, f);
          const rr = lerp(0.95, maxR, Math.pow(f, 0.88)) * (1 + Math.sin(T * 38 + m * 1.7) * 0.035);
          const ra = ck * shim * (0.92 - f * 0.42);
          const cx = p.pos.x + p.dir.x * zOff;
          const cy = p.pos.y + p.dir.y * zOff;
          const cz = p.pos.z + p.dir.z * zOff;
          const ringCol = m === 0 || pulse > 0.35 ? PAL.white : _atVapor;
          const lw = (m === coneRings - 1 ? 2.1 : 1.45) * (0.8 + ck * 0.4);

          let px = cx + _gmR.x * rr, py = cy + _gmR.y * rr, pz = cz + _gmR.z * rr;
          for (let k = 1; k <= coneSegs; k++) {
            const a = (k / coneSegs) * TAU;
            const ca = Math.cos(a), sa = Math.sin(a);
            const nx = cx + (_gmR.x * ca + _gmUp.x * sa) * rr;
            const ny = cy + (_gmR.y * ca + _gmUp.y * sa) * rr;
            const nz = cz + (_gmR.z * ca + _gmUp.z * sa) * rr;
            LINES.add(px, py, pz, nx, ny, nz, ringCol, ra, ra, lw);
            px = nx; py = ny; pz = nz;
          }
        }

        // 12 radial Mach-cone shock ribs streaming from the apex back past the cone rim
        const ribN = 12;
        const ax = p.pos.x + p.dir.x * apexZ, ay = p.pos.y + p.dir.y * apexZ, az = p.pos.z + p.dir.z * apexZ;
        const bx = p.pos.x + p.dir.x * (baseZ - 0.8), by = p.pos.y + p.dir.y * (baseZ - 0.8), bz = p.pos.z + p.dir.z * (baseZ - 0.8);
        for (let k = 0; k < ribN; k++) {
          const a = (k / ribN) * TAU + T * 0.9;
          const ca = Math.cos(a), sa = Math.sin(a);
          const rx = _gmR.x * ca + _gmUp.x * sa;
          const ry = _gmR.y * ca + _gmUp.y * sa;
          const rz = _gmR.z * ca + _gmUp.z * sa;
          LINES.add(
            ax + rx * 0.65, ay + ry * 0.65, az + rz * 0.65,
            bx + rx * (maxR * 1.12), by + ry * (maxR * 1.12), bz + rz * (maxR * 1.12),
            PAL.white, ck * 0.72 * shim, 0.02, 1.25
          );
          if ((k & 1) === 0) {
            _gmP.set(bx + rx * (maxR * 0.92), by + ry * (maxR * 0.92), bz + rz * (maxR * 0.92));
            GLOW.dot(_gmP, 1.15 + ck * 1.4, PAL.white, ck * 0.58 * shim);
          }
        }
      }
    }

    if (this.alive && this.laserT > 0) {
      const p = SQUAD.planes[0];
      const u = this.laserT / (this.laserDur || 2.1);
      const la = (u < 0.15 ? u / 0.15 : 1) * (0.85 + Math.sin(T * 70) * 0.15);
      if (this.camMode !== 'cockpit' && this.tlsSlot >= 0 && this.tlsSlot < this.aircraft.slots) {
        this.getHardpointWorldPos(p, this.aircraft, this.tlsSlot, _gmP);
        _gmP.addScaledVector(p.dir, 0.85);
      } else {
        _gmP.copy(p.pos).addScaledVector(p.dir, 3.2).addScaledVector(p.up, -0.35);
      }
      _gmT.copy(_gmP).addScaledVector(p.dir, 460);
      LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, PAL.ally, la, la * 0.25, 4.4);
      LINES.add(_gmP.x, _gmP.y, _gmP.z, _gmT.x, _gmT.y, _gmT.z, PAL.white, la, la * 0.18, 1.6);
      GLOW.dot(_gmP, 2.8, PAL.ally, la);
    }

    for (const b of this.bullets) {
      if (!b.on) continue;
      LINES.add(b.p.x, b.p.y, b.p.z, b.p.x - b.v.x * 0.022, b.p.y - b.v.y * 0.022, b.p.z - b.v.z * 0.022, PAL.flare, 0.95, 0.12, 1.0);
      GLOW.dot(b.p, 0.65, PAL.white, 0.8);
    }

    HUD.draw();
  },

  shift(dx, dz) {
    ATMOS.shift(dx, dz);
    this.crashPos.x -= dx; this.crashPos.z -= dz;
    this.ccip.pos.x -= dx; this.ccip.pos.z -= dz;
    this.ordCam.impactPos.x -= dx; this.ordCam.impactPos.z -= dz;
    this.ordCam.pos.x -= dx; this.ordCam.pos.z -= dz;
    this.ordCam.look.x -= dx; this.ordCam.look.z -= dz;
    if (this.ordCam._lastBombPos) { this.ordCam._lastBombPos.x -= dx; this.ordCam._lastBombPos.z -= dz; }
    if (this.ordCam._lastMslPos)  { this.ordCam._lastMslPos.x -= dx;  this.ordCam._lastMslPos.z -= dz; }
    for (let s = 0; s < 2; s++) for (const q of this.vortex[s]) { q.x -= dx; q.z -= dz; }
    for (const b of this.bombs) { b.p.x -= dx; b.p.z -= dz; }
    for (const b of this.bullets) { b.p.x -= dx; b.p.z -= dz; b.prev.x -= dx; b.prev.z -= dz; }
    if (this.shark) { this.shark.pos.x -= dx; this.shark.pos.z -= dz; this.shark.breachPos.x -= dx; this.shark.breachPos.z -= dz; }
  }
};
