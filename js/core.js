'use strict';
/* ===== Shared utils, settings, palette, label textures ===== */
const V3 = THREE.Vector3;
const DEG = Math.PI / 180, TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function angleWrap(a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }
function approachAngle(cur, target, maxStep) { const d = angleWrap(target - cur); return cur + clamp(d, -maxStep, maxStep); }
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
function wpick(cands) { let r = Math.random() * cands.reduce((s, c) => s + c.w, 0); for (const c of cands) if ((r -= c.w) <= 0) return c; return cands[cands.length - 1]; }
const UP = new V3(0, 1, 0);

/* Settings (overridden by Wallpaper Engine user properties) */
const CFG = {
  camMode: 'cinematic', // 'cinematic' (the director cuts between shots) | 'fixed'
  zoom: 100,            // %, bigger = closer
  fixedAz: 200,         // fixed camera: azimuth relative to the flight's heading, degrees (180 = straight behind)
  fixedElev: 32,        // fixed camera: elevation, degrees
  shotLen: 22,          // cinematic: average shot length, s
  sens: 100,            // audio sensitivity, %
  density: 100,         // enemy density, %
  enemyFire: true,      // enemies shoot back (they never hit)
  bossEvery: 10,        // a boss every N minutes of combat with music (0 = never)
  maneuvers: 5,         // how often the flight shows off (0..10)
  colors: {
    friend: '#46ff78', enemy: '#ff5a2e', ally: '#4fd4ff',
    grid: '#2c6fd0', landFill: '#2f3236', land: '#d4dce2', bg: '#02060f', cloud: '#d4dae0',
    hud: '#42ff72', warn: '#ff5233', missile: '#e8f6ff', flare: '#ffe6a0'
  },
  allies: true,         // allied ships, ground units and aircraft on the map
  trail: 14,            // trail length, s (0 = off)
  dropLines: true,      // altitude lines down to the ground
  labels: true,         // callsigns / target names
  squad: 'СТРАЙДЕР',     // the flight's callsign; planes are '<squad> 1..4'
  speed: 100,           // flight speed, %
  graphics: 'high',     // 'low' (1-layer classic water) | 'high' (2-layer animated water)
  a11y: {
    uiScale: 100,       // %, 80..150 (multiplies responsive viewport scale)
    fontScale: 100,     // %, 100..150 (scales menus, HUD fonts & 3D world labels)
    radarScale: 100,    // %, 80..180 (scales top-left mini-radar size)
    wheelScale: 100,    // %, 80..160 (scales TAB wingman command wheel size)
    lineScale: 100,     // %, 100..200 (scales 3D wireframe & HUD line thickness)
    highContrast: false,// high-contrast dark backing plates & bright text
    reduceMotion: false,// disables flashes, screen shake, CRT glitches & RGB-shift
    cbMode: 'none'      // 'none' | 'protan' | 'deutan' | 'tritan' | 'highc'
  }
};

/* ===== Palette (THREE.Color, kept in sync with CFG.colors by applyColors) ===== */
const PAL = {
  friend: new THREE.Color(), enemy: new THREE.Color(), ally: new THREE.Color(),
  grid: new THREE.Color(), landFill: new THREE.Color(), land: new THREE.Color(), bg: new THREE.Color(), cloud: new THREE.Color(),
  hud: new THREE.Color(), warn: new THREE.Color(),
  white: new THREE.Color(0xffffff), missile: new THREE.Color(), flare: new THREE.Color()
};
const DEFAULT_COLORS = Object.assign({}, CFG.colors);
const rgbFromWE = str => '#' + str.split(' ').map(c => Math.round(clamp(parseFloat(c), 0, 1) * 255).toString(16).padStart(2, '0')).join('');
function syncPalette() { for (const k in CFG.colors) if (PAL[k]) PAL[k].set(CFG.colors[k]); }
syncPalette();
const cssOf = c => '#' + c.getHexString();

/* ===== Canvas textures ===== */
function radialTex(stops, size) {
  size = size || 64;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(s => gr.addColorStop(s[0], s[1]));
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}
const TEX = {
  glow: radialTex([[0, 'rgba(255,255,255,1)'], [0.15, 'rgba(255,255,255,0.85)'], [0.4, 'rgba(255,255,255,0.22)'], [1, 'rgba(255,255,255,0)']])
};

/* ===== Text labels =====
   One texture per (text, colour, struck), shared through LABEL_CACHE and reference-counted by setLabel: when no sprite
   shows a label any more (a colour or the squadron name changed) its texture is freed, so edits never pile up. Sprites with sizeAttenuation off keep a constant size on screen.
   The look of the replay: wide-spaced, light, a near-white core with a glow in the side's colour. */
const LABEL_FONT = 26, LABEL_H = 44, LABEL_PAD = 12;
const LABEL_FACE = `400 ${LABEL_FONT}px "Bahnschrift", "Eurostile", "DIN Alternate", "Segoe UI", Arial, sans-serif`;
const LABEL_CACHE = new Map();
const LABEL_VERT = `
  uniform vec2 uCenter;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec2 scale = vec2(
      length(vec3(modelMatrix[0].x, modelMatrix[0].y, modelMatrix[0].z)),
      length(vec3(modelMatrix[1].x, modelMatrix[1].y, modelMatrix[1].z))
    );
    scale *= -mvPosition.z;
    mvPosition.xy += (position.xy - (uCenter - vec2(0.5))) * scale;
    gl_Position = projectionMatrix * mvPosition;
  }`;
const LABEL_FRAG = `
  uniform sampler2D uMap;
  uniform float uClip;
  varying vec2 vUv;
  void main() {
    if (vUv.x > uClip) discard;
    vec4 c = texture2D(uMap, vUv);
    if (c.a < 0.004) discard;
    gl_FragColor = c;
  }`;
function labelTex(text, color, struck) {
  const key = text + '|' + color + '|' + (struck ? 1 : 0);
  let rec = LABEL_CACHE.get(key);
  if (rec) return rec;
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const font = () => { g.font = LABEL_FACE; g.letterSpacing = '3px'; };
  font(); const w = Math.ceil(g.measureText(text).width) + LABEL_PAD * 2;
  c.width = w; c.height = LABEL_H; font();
  const core = '#' + new THREE.Color(color).lerp(PAL.white, 0.55).getHexString(), y = LABEL_H / 2 + 1;
  g.textBaseline = 'middle'; g.shadowColor = color;
  g.fillStyle = color; g.shadowBlur = 14; g.fillText(text, LABEL_PAD, y); g.shadowBlur = 6; g.fillText(text, LABEL_PAD, y);
  g.shadowBlur = 0; g.fillStyle = core; g.fillText(text, LABEL_PAD, y);
  if (struck) { g.strokeStyle = core; g.shadowColor = color; g.shadowBlur = 8; g.lineWidth = 3; g.beginPath(); g.moveTo(LABEL_PAD - 6, y); g.lineTo(w - LABEL_PAD + 6, y); g.stroke(); }
  const tex = new THREE.CanvasTexture(c); tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  rec = { tex, aspect: w / LABEL_H, padFrac: LABEL_PAD / w, key, refs: 0 };
  LABEL_CACHE.set(key, rec);
  return rec;
}
/* label sprite: bottom-left corner at the anchor; pooled ShaderMaterial shares 1 GPU program and clips cleanly via uClip */
const LABEL_SCALE = 0.027;   // height at distance 1 (camera fov 40°: ≈ 3.7 % of the screen height, the glow included)
const LABEL_MIN_K = 0.55, LABEL_SPRITES = [];   // every label sprite ever made (pooled with its unit: bounded)
let LABEL_K = 1;
function makeLabel() {
  const m = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: null }, uClip: { value: 1.0 }, uCenter: { value: new THREE.Vector2(0.02, 0.3) } },
    vertexShader: LABEL_VERT, fragmentShader: LABEL_FRAG,
    transparent: true, depthWrite: false, depthTest: false
  });
  const s = new THREE.Sprite(m);
  s.center.set(0.02, 0.3);
  m.uniforms.uCenter.value = s.center;
  s.renderOrder = 10;
  LABEL_SPRITES.push(s);
  return s;
}
function sizeLabel(s) {
  const rec = s.userData.labelRec;
  if (!rec) return;
  const fK = (CFG.a11y && CFG.a11y.fontScale) ? clamp(CFG.a11y.fontScale / 100, 1, 1.55) : 1;
  const k = LABEL_SCALE * LABEL_K * fK;
  s.scale.set(k * rec.aspect, k, 1);
}
function setLabelScale(aspect) { LABEL_K = clamp(aspect, LABEL_MIN_K, 1); for (const s of LABEL_SPRITES) sizeLabel(s); }
function setLabel(s, text, color, struck) {
  s.userData.rawLabel = text;
  s.userData.rawColor = color;
  s.userData.rawStruck = !!struck;
  const shown = (typeof I18N !== 'undefined' && I18N.trLabel) ? I18N.trLabel(text) : text;
  const rec = labelTex(shown, color, struck), old = s.userData.labelRec;
  if (old === rec) return;
  rec.refs++;
  if (old && --old.refs <= 0) { LABEL_CACHE.delete(old.key); old.tex.dispose(); }
  s.userData.labelRec = rec;
  s.material.uniforms.uMap.value = rec.tex;
  sizeLabel(s);
}
function relabelAllSprites() {
  for (const s of LABEL_SPRITES) {
    if (s.userData && s.userData.rawLabel) {
      setLabel(s, s.userData.rawLabel, s.userData.rawColor, s.userData.rawStruck);
    }
  }
}
function setLabelClip(s, frac) {
  const rec = s.userData.labelRec;
  if (!rec || !s.material.uniforms) return;
  if (frac >= 0.999) { s.material.uniforms.uClip.value = 1.0; return; }
  const p = rec.padFrac;
  s.material.uniforms.uClip.value = frac <= 0 ? 0.0 : (p + (1 - 2 * p) * frac);
}

/* ===== Line-segment builder (glyphs) ===== */
class Seg {
  constructor() { this.p = []; }
  line(a, b) { this.p.push(a[0], a[1], a[2], b[0], b[1], b[2]); return this; }
  poly(pts, closed) { for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) this.line(pts[i], pts[(i + 1) % pts.length]); return this; }
  ring(cx, cy, cz, r, n, axis) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, u = Math.cos(a) * r, v = Math.sin(a) * r;
      pts.push(axis === 'y' ? [cx + u, cy, cz + v] : axis === 'x' ? [cx, cy + u, cz + v] : [cx + u, cy + v, cz]);
    }
    return this.poly(pts, true);
  }
}
