'use strict';
/* ===== Scene, Wallpaper Engine properties, Main Loop ===== */
let scene, camera, renderer;
let T = 0, paused = false, fpsLimit = 0, lastMs = 0, ready = false;

const QS = new URLSearchParams(location.search);
const qNum = k => { const v = parseFloat(QS.get(k)); return Number.isFinite(v) ? v : null; };
if (qNum('zoom') != null) CFG.zoom = qNum('zoom');
if (QS.has('cam')) CFG.camMode = QS.get('cam') === 'fixed' ? 'fixed' : 'cinematic';

const squadName = s => (String(s || '').toUpperCase().replace(/[^A-Z0-9 \-]/g, '').trim().slice(0, 14)) || 'STRIDER';
window.wallpaperPropertyListener = {
  applyUserProperties(p) {
    const has = k => p[k] !== undefined && p[k] !== null;
    if (has('cameramode')) CFG.camMode = p.cameramode.value === 'fixed' ? 'fixed' : 'cinematic';
    if (has('zoom')) CFG.zoom = p.zoom.value;
    if (has('fixedazimuth')) CFG.fixedAz = p.fixedazimuth.value;
    if (has('fixedelevation')) CFG.fixedElev = p.fixedelevation.value;
    if (has('shotlength')) CFG.shotLen = p.shotlength.value;
    if (has('audiosensitivity')) CFG.sens = p.audiosensitivity.value;
    if (has('enemydensity')) CFG.density = p.enemydensity.value;
    if (has('enemiesfire')) CFG.enemyFire = p.enemiesfire.value;
    if (has('bossevery')) CFG.bossEvery = p.bossevery.value;
    if (has('maneuvers')) CFG.maneuvers = p.maneuvers.value;
    if (has('friendcolor')) CFG.colors.friend = rgbFromWE(p.friendcolor.value);
    if (has('enemycolor')) CFG.colors.enemy = rgbFromWE(p.enemycolor.value);
    if (has('gridcolor')) CFG.colors.grid = rgbFromWE(p.gridcolor.value);
    if (has('landcolor')) CFG.colors.land = rgbFromWE(p.landcolor.value);
    if (has('traillength')) CFG.trail = p.traillength.value;
    if (has('droplines')) CFG.dropLines = p.droplines.value;
    if (has('labels')) CFG.labels = p.labels.value;
    if (has('allies')) CFG.allies = p.allies.value;
    if (has('allycolor')) CFG.colors.ally = rgbFromWE(p.allycolor.value);
    if (has('squadname')) CFG.squad = squadName(p.squadname.value);
    if (has('flightspeed')) CFG.speed = p.flightspeed.value;
    applySettings();
  },
  applyGeneralProperties(p) { if (p.fps !== undefined) fpsLimit = p.fps; },
  setPaused(v) { paused = v; if (v && typeof SFX !== 'undefined') SFX.silenceLoops(); }
};

function applySettings() {
  syncPalette();
  const rootStyle = document.documentElement.style;
  const toRgb = c => `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`;
  rootStyle.setProperty('--hud', CFG.colors.hud);
  rootStyle.setProperty('--hud-rgb', toRgb(PAL.hud));
  rootStyle.setProperty('--warn', CFG.colors.warn);
  rootStyle.setProperty('--warn-rgb', toRgb(PAL.warn));
  rootStyle.setProperty('--enemy', CFG.colors.enemy);
  rootStyle.setProperty('--enemy-rgb', toRgb(PAL.enemy));
  rootStyle.setProperty('--ally', CFG.colors.ally);
  rootStyle.setProperty('--ally-rgb', toRgb(PAL.ally));
  rootStyle.setProperty('--friend', CFG.colors.friend);
  rootStyle.setProperty('--friend-rgb', toRgb(PAL.friend));
  if (document.body) document.body.style.background = CFG.colors.bg;
  if (scene && scene.background && scene.background !== PAL.bg) scene.background.copy(PAL.bg);
  if (typeof ATMOS !== 'undefined') {
    ATMOS.colCloud.copy(PAL.cloud);
    ATMOS.colWind.copy(PAL.land).lerp(PAL.white, 0.35);
  }
  if (typeof TERRAIN !== 'undefined' && TERRAIN.setQuality) TERRAIN.setQuality(CFG.graphics);
  if (renderer) {
    const wantDpr = targetPixelRatio();
    if (Math.abs(renderer.getPixelRatio() - wantDpr) > 0.01) {
      renderer.setPixelRatio(wantDpr);
      renderer.setSize(window.innerWidth, window.innerHeight, false);
    }
  }
  const a11y = CFG.a11y || {};
  const fMul = clamp((a11y.fontScale || 100) / 100, 1.0, 1.5);
  const rMul = clamp((a11y.radarScale || 100) / 100, 0.8, 1.8);
  rootStyle.setProperty('--fs', fMul.toFixed(4));
  rootStyle.setProperty('--radar', rMul.toFixed(4));
  if (document.body) {
    document.body.classList.toggle('a11y-hc', !!a11y.highContrast);
    document.body.classList.toggle('a11y-rm', !!a11y.reduceMotion);
  }
  if (typeof HUD !== 'undefined') { HUD.rMapT = 0; HUD.resize(); }
  if (typeof camera !== 'undefined' && camera) setLabelScale(camera.aspect);
  if (!ready) return;
  SQUAD.recolor(); ENEMIES.recolor(); ALLIES.recolor();
  CAM.shotT = Math.min(CAM.shotT, CFG.shotLen * 1.2); CAM.heroT = Math.min(CAM.heroT, CFG.shotLen * 1.2);
}

/* ---- init ---- */
function init() {
  const canvas = document.getElementById('c');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, precision: 'highp', powerPreference: 'high-performance' });
  renderer.setPixelRatio(targetPixelRatio());
  scene = new THREE.Scene(); scene.background = PAL.bg.clone();
  camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.25, 6000);
  TERRAIN.build(scene);
  LINES.build(scene); GLOW.build(scene); BURSTS.build(); MISSILES.build(); TRACERS.build(); FLARES.build(); DEBRIS.build(); BOSSES.build();
  ROUTE.heading = ROUTE.tgtHeading = rand(0, TAU); ROUTE.update(0);
  SQUAD.build(scene);
  GAME.init();
  for (const sys of [ROUTE, SQUAD, ENEMIES, ALLIES, BOSSES, MISSILES, TRACERS, FLARES, DEBRIS, GLOW, BURSTS, CAM, GAME]) WORLD.onShift((dx, dz) => sys.shift(dx, dz));
  CAM.nextShot();
  ready = true;
  window.addEventListener('resize', resize);
  applySettings(); resize(); CAM.update(0);
  requestAnimationFrame(frame);
}

function targetPixelRatio() {
  const dpr = window.devicePixelRatio || 1;
  if (CFG.graphics === 'low') return 1;
  // Already native 4K+ logical viewport: 1:1 physical pixels keeps crisp 4K without oversampling to 6K
  if (window.innerWidth * window.innerHeight >= 3000 * 1700) return 1;
  return Math.min(dpr, 1.5);
}

function resize() {
  renderer.setPixelRatio(targetPixelRatio());
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight); camera.updateProjectionMatrix();
  setLabelScale(camera.aspect);
  HUD.resize();
}

/* ---- simulation step (sim time T) ---- */
const SPLASH_T = 1.1;
let splash = document.getElementById('splash');
function step(dt) {
  T += dt;
  const bootReady = !window.BOOT || (window.BOOT.done && window.BOOT.errors === 0);
  if (splash && bootReady && T > SPLASH_T) {
    const s = splash; splash = null;
    s.classList.add('off');
    setTimeout(() => s.remove(), 800);
    if (typeof HUD !== 'undefined' && HUD.onBootFinished) setTimeout(() => HUD.onBootFinished(), 260);
  }
  if (GAME.state === 'wallpaper') updateArming();
  SQUAD.update(dt);
  ENEMIES.update(dt);
  ALLIES.update(dt);
  MISSILES.update(dt);
  TRACERS.update(dt);
  FLARES.update(dt);
  DEBRIS.update(dt);
  GLOW.update(dt);
  BURSTS.update(dt);
  GAME.update(dt);
  CAM.update(dt);
  WORLD.recenter(ROUTE.pos.x, ROUTE.pos.z);
}

/* ---- per-frame visuals ---- */
function draw() {
  LINES.begin(); GLOW.begin();
  SQUAD.draw(); ALLIES.draw(); ENEMIES.draw(); BOSSES.draw(); MISSILES.draw();
  TRACERS.draw(); FLARES.draw(); DEBRIS.draw(); BURSTS.draw(); GAME.draw(); GLOW.drawParts();
  const c = renderer.domElement;
  const a11yLine = (CFG.a11y && CFG.a11y.lineScale) ? clamp(CFG.a11y.lineScale / 100, 1.0, 2.0) : 1;
  const lineScale = clamp((c.height / 1080) * a11yLine, 0.72, 4.2);
  let chromaPx = 0;
  if (GAME.state === 'play' && GAME.alive && !GAME.paused && !GAME.ordCam.active && GAME.chromaPulse > 0.01 && !(CFG.a11y && CFG.a11y.reduceMotion)) {
    const cp = GAME.chromaPulse;
    const env = Math.pow(cp, 1.45) * (0.82 + 0.28 * Math.sin(cp * Math.PI * 3.0));
    chromaPx = Math.max(0, env * 6.5 * clamp(c.height / 1080, 0.72, 2.6));
  }
  LINES.end(c.width, c.height, lineScale, chromaPx); GLOW.end(camera, c.height);
  TERRAIN.update(camera, CAM.focus);
  if (TERRAIN.uniforms && TERRAIN.uniforms.uChroma) TERRAIN.uniforms.uChroma.value = chromaPx;
  renderer.render(scene, camera);
}

/* ---- main loop ---- */
const TIME_SCALE = Math.max(1, Math.round(qNum('ts') || 1));
let frameDue = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  if (paused || (GAME.state === 'play' && GAME.paused)) { lastMs = ms; return; }
  if (fpsLimit > 0) {
    if (ms < frameDue - 2) return;
    frameDue += 1000 / fpsLimit; if (frameDue <= ms) frameDue = ms + 1000 / fpsLimit;
  }
  const el = clamp((ms - lastMs) / 1000, 0, 0.25); lastMs = ms;
  const n = Math.max(1, Math.ceil(el / 0.05)), dt = el / n;
  for (let i = 0; i < n * TIME_SCALE; i++) step(dt);
  draw();
}

init();
