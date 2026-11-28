'use strict';
/* ===== Atmosphere & Shared Flight Scratch Vectors: Clouds, Rain, Lightning, Wakes & Sonic Booms ===== */
const _gmP = new V3(), _gmD = new V3(), _gmR = new V3(), _gmT = new V3(), _gmUp = new V3(), _gmAx = new V3(), _gmV = new V3(), _gmL = new V3();

/* ---- ATMOS: white/gray clouds, overcast decks, rain, lightning storms & airflow speed lines ---- */
const CLOUD_BOX = 2600, CLOUD_HALF = CLOUD_BOX * 0.5, CLOUD_BASE_N = 26, CLOUD_EXTRA_N = 32, CLOUD_N = CLOUD_BASE_N + CLOUD_EXTRA_N;
const WIND_N = 40, RAIN_N = 115, BOLT_N = 4, HEAT_ARC_N = 8, RAIN_CEIL = 225;
const WAKE_N = 150, SHIP_WAKE_N = 480, SPRAY_N = 90, WAKE_ALT = 13, BOOM_N = 6;
const SHIP_SMOKE_N = 150, SHIP_FOAM_N = 68, CLOUD_FLAKE_N = 36;
const SKY_R = 5220, SKY_BODY_R = 5140, SKY_BODY_EL = 13.5 * DEG;
const _atBg = new THREE.Color(), _atCol = new THREE.Color(), _atDark = new THREE.Color(0x5a626c), _atWake = new THREE.Color(), _atVapor = new THREE.Color();
const _atSmoke = new THREE.Color(), _atSkyGrid = new THREE.Color(), _atSkyTint = new THREE.Color(), _atSkyBody = new THREE.Color();

const ATMOS = {
  clouds: [], wind: [], rain: [], bolts: [], heatArcs: [],
  wakes: [], wakeIdx: 0, shipWakes: [], shipWakeIdx: 0, sprays: [], sprayIdx: 0,
  booms: [], boomIdx: 0,
  shipSmokes: [], shipSmokeIdx: 0, shipFoams: [], shipFoamIdx: 0,
  colCloud: new THREE.Color(0xd4dae0),
  colWind: new THREE.Color(0xdde6ee),
  colRain: new THREE.Color(0xa9bacb),
  colBolt: new THREE.Color(0xe6f2ff),
  colSmoke: new THREE.Color(0x98a6b6),
  skyGroup: null, skyGridMat: null, skyStarMat: null, skyCrossMat: null,
  skyMoonMesh: null, skyMoonMat: null, skySunMesh: null, skySunMat: null,
  skyAz: 0, celestialMode: 'auto',
  cloudFlakes: [], cloudVeil: 0, cloudPassT: 0, cloudPassDur: 1.15, cloudCd: 0, cloudBand: 0, inCloud: false,
  wx: 0.25, wxTarget: 0.25, wxState: 'ЯСНО', wxOverride: null,
  flash: 0, boltCd: 3.0, heatCd: 1.4, pendingBolt: null,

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
        rad, rot, pts, thick: extra ? rand(6, 13) : rand(4, 8.5),
        drift: rand(1.6, 4.4),
        extra,
        shade: rand(0.76, 1.0),
        heat: 0, heatT: 0, heatDur: 0.45, heatSeed: 0
      });
    }
    this.wind = [];
    for (let i = 0; i < WIND_N; i++) this.wind.push({ p: new V3(), life: 0, maxLife: 1 });
    this.rain = [];
    for (let i = 0; i < RAIN_N; i++) this.rain.push({ p: new V3(), len: rand(2.2, 4.5), on: false });
    this.bolts = [];
    for (let i = 0; i < BOLT_N; i++) this.bolts.push({ on: false, t: 0, life: 0.35, segs: [], hit: new V3() });
    this.heatArcs = [];
    for (let i = 0; i < HEAT_ARC_N; i++) this.heatArcs.push({ on: false, cloud: null, t: 0, life: 0.35, segs: [], seed: 0 });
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
    this.shipSmokes = []; this.shipSmokeIdx = 0;
    for (let i = 0; i < SHIP_SMOKE_N; i++) {
      this.shipSmokes.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 6, vz: 0, r0: 1.5, r1: 5, age: 0, life: 4, rot: 0, spin: 0, hot: 0, tilt: 0 });
    }
    this.shipFoams = []; this.shipFoamIdx = 0;
    for (let i = 0; i < SHIP_FOAM_N; i++) {
      this.shipFoams.push({ on: false, x: 0, z: 0, r0: 2, r1: 9, age: 0, life: 2.6, amp: 0.8, rot: 0 });
    }
    this.cloudFlakes = [];
    for (let i = 0; i < CLOUD_FLAKE_N; i++) {
      this.cloudFlakes.push({ on: false, p: new V3(), size: 1.4, life: 0, maxLife: 0.5, rot: 0 });
    }
    this.buildSky();
  },

  /* ---- High-Altitude Vector Celestial Sphere: Twinkling Stars, Coordinate Grid & Horizon Moon/Sun ---- */
  buildSky() {
    if (this.skyGroup || typeof scene === 'undefined' || !scene) return;
    const grp = new THREE.Group();
    this.skyAz = (typeof ROUTE !== 'undefined' ? ROUTE.heading : 0) + 0.30;
    grp.rotation.y = this.skyAz;
    grp.visible = false;

    const lineVS = `
      attribute float aAlpha;
      varying float vA;
      void main() {
        vA = aAlpha;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`;
    const lineFS = `
      uniform vec3 uColor;
      uniform float uAlpha;
      varying float vA;
      void main() {
        gl_FragColor = vec4(uColor * (vA * uAlpha), 1.0);
      }`;
    const makeSkyLines = (posArr, alpArr, order) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
      geo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(alpArr, 1));
      const mat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(0xffffff) }, uAlpha: { value: 0 } },
        vertexShader: lineVS, fragmentShader: lineFS,
        transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending
      });
      const mesh = new THREE.LineSegments(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      grp.add(mesh);
      return { mesh, mat };
    };

    const sph = (az, el, R) => {
      const ce = Math.cos(el);
      return [Math.sin(az) * ce * R, Math.sin(el) * R, Math.cos(az) * ce * R];
    };
    const pushSeg = (pos, alp, a, b, a0, a1) => {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      alp.push(a0, a1 == null ? a0 : a1);
    };

    const bEl = SKY_BODY_EL;
    const bDir = [0, Math.sin(bEl), Math.cos(bEl)];
    const tRight = [1, 0, 0];
    const tUp = [0, Math.cos(bEl), -Math.sin(bEl)];

    // 1. Celestial Sphere Coordinate Grid (parallels, meridians, zenith reticle, horizon ticks & ecliptic arc)
    const gPos = [], gAlp = [];
    for (const elDeg of [0, 15, 30, 45, 60, 75]) {
      const el = elDeg * DEG;
      const al = elDeg === 0 ? 0.54 : (elDeg % 30 === 0 ? 0.34 : 0.20);
      const segs = 72;
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU;
        if (elDeg === 15) {
          const midA = angleWrap((a0 + a1) * 0.5);
          if (Math.abs(midA) < 5.4 * DEG) continue;
        }
        pushSeg(gPos, gAlp, sph(a0, el, SKY_R), sph(a1, el, SKY_R), al, al);
      }
    }
    for (let azDeg = 0; azDeg < 360; azDeg += 15) {
      const az = azDeg * DEG;
      const major = azDeg % 45 === 0;
      const elMin = major ? -3 : 0, elMax = major ? 82 : 75, step = major ? 3 : 5;
      const baseAl = major ? 0.34 : 0.17;
      for (let eDeg = elMin; eDeg < elMax; eDeg += step) {
        if (azDeg === 0 && eDeg >= 7 && eDeg < 20) continue;
        const e0 = eDeg * DEG, e1 = Math.min(elMax, eDeg + step) * DEG;
        const al0 = baseAl * smoothstep(-3.5, 2.0, eDeg);
        const al1 = baseAl * smoothstep(-3.5, 2.0, Math.min(elMax, eDeg + step));
        pushSeg(gPos, gAlp, sph(az, e0, SKY_R), sph(az, e1, SKY_R), al0, al1);
      }
    }
    // Zenith astronomical reticle ring (+82°) + crosshair
    for (let i = 0; i < 36; i++) {
      const a0 = (i / 36) * TAU, a1 = ((i + 1) / 36) * TAU;
      pushSeg(gPos, gAlp, sph(a0, 82 * DEG, SKY_R), sph(a1, 82 * DEG, SKY_R), 0.40, 0.40);
    }
    for (let k = 0; k < 4; k++) {
      const az = k * Math.PI * 0.5;
      pushSeg(gPos, gAlp, sph(az, 85.5 * DEG, SKY_R), sph(az, 89.2 * DEG, SKY_R), 0.44, 0.44);
    }
    // Fine degree ticks along the celestial horizon
    for (let azDeg = 0; azDeg < 360; azDeg += 5) {
      const az = azDeg * DEG, big = azDeg % 15 === 0;
      pushSeg(gPos, gAlp, sph(az, -0.5 * DEG, SKY_R), sph(az, (big ? 1.3 : 0.75) * DEG, SKY_R), big ? 0.46 : 0.28, big ? 0.46 : 0.28);
    }
    // Tilted dashed ecliptic great-circle passing cleanly through the horizon Moon/Sun
    const eclTilt = 21 * DEG, ct = Math.cos(eclTilt), st = Math.sin(eclTilt);
    const e2 = [tRight[0] * ct + tUp[0] * st, tRight[1] * ct + tUp[1] * st, tRight[2] * ct + tUp[2] * st];
    const eclPt = t => {
      const c = Math.cos(t), s = Math.sin(t);
      return [(bDir[0] * c + e2[0] * s) * SKY_R, (bDir[1] * c + e2[1] * s) * SKY_R, (bDir[2] * c + e2[2] * s) * SKY_R];
    };
    const eclN = 120;
    for (let i = 0; i < eclN; i += 2) {
      const t0 = (i / eclN) * TAU, t1 = ((i + 1) / eclN) * TAU;
      if (Math.abs(angleWrap((t0 + t1) * 0.5)) < 6.0 * DEG) continue;
      const p0 = eclPt(t0), p1 = eclPt(t1);
      if (p0[1] < -SKY_R * 0.03 && p1[1] < -SKY_R * 0.03) continue;
      const f0 = smoothstep(-SKY_R * 0.03, SKY_R * 0.05, p0[1]);
      const f1 = smoothstep(-SKY_R * 0.03, SKY_R * 0.05, p1[1]);
      pushSeg(gPos, gAlp, p0, p1, 0.36 * f0, 0.36 * f1);
    }
    this.skyGridMat = makeSkyLines(gPos, gAlp, -6).mat;

    // 2. Twinkling Starfield + 4-Point Vector Sparkle Crosses for Brightest Stars
    let seed = 133742;
    const sRand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const stPos = [], stCol = [], stSz = [], stPh = [], stSp = [];
    const crPos = [], crAlp = [], crPh = [], crSp = [];
    const bodyCosCut = Math.cos(5.8 * DEG);
    const galTilt = 29 * DEG, gCt = Math.cos(galTilt), gSt = Math.sin(galTilt);

    let made = 0, guard = 0;
    while (made < 380 && guard < 1200) {
      guard++;
      let dx, dy, dz;
      if (made < 120) {
        // Gentle galactic band concentration across upper hemisphere
        const a = sRand() * TAU;
        const off = (sRand() + sRand() - 1) * 0.30;
        const x0 = Math.cos(a) * Math.cos(off), y0 = Math.sin(off), z0 = Math.sin(a) * Math.cos(off);
        dx = x0;
        dy = y0 * gCt + z0 * gSt;
        dz = -y0 * gSt + z0 * gCt;
        if (dy < -0.02) continue;
      } else {
        const az = sRand() * TAU;
        const sinEl = -0.015 + sRand() * 1.01;
        const el = Math.asin(clamp(sinEl, -0.015, 0.999));
        const ce = Math.cos(el);
        dx = Math.sin(az) * ce; dy = Math.sin(el); dz = Math.cos(az) * ce;
      }
      // Keep stars clear of the Moon/Sun wireframe disc
      if (dx * bDir[0] + dy * bDir[1] + dz * bDir[2] > bodyCosCut) continue;

      const hFade = smoothstep(-0.015, 0.08, dy);
      const isBright = sRand() < 0.085;
      const sz = isBright ? (4.6 + sRand() * 2.4) : (2.1 + Math.pow(sRand(), 1.55) * 2.4);
      const tintR = sRand();
      const cr = (tintR < 0.34 ? 0.78 : tintR < 0.80 ? 1.00 : 1.00) * hFade;
      const cg = (tintR < 0.34 ? 0.90 : tintR < 0.80 ? 1.00 : 0.94) * hFade;
      const cb = (tintR < 0.34 ? 1.00 : tintR < 0.80 ? 1.00 : 0.80) * hFade;
      const phase = sRand() * TAU, speed = 1.2 + sRand() * 3.1;

      const Rst = 5200;
      const sx = dx * Rst, sy = dy * Rst, szp = dz * Rst;
      stPos.push(sx, sy, szp);
      stCol.push(cr, cg, cb);
      stSz.push(sz); stPh.push(phase); stSp.push(speed);

      if (isBright && hFade > 0.35) {
        // Tangent 4-point vector star-cross sparkle
        const arm = 26 + (sz - 4.6) * 8;
        let rx = -dz, ry = 0, rz = dx;
        const rl = Math.hypot(rx, rz);
        if (rl < 1e-3) { rx = 1; rz = 0; } else { rx /= rl; rz /= rl; }
        const ux = dy * rz - dz * ry, uy = dz * rx - dx * rz, uz = dx * ry - dy * rx;
        const Rc = 5190;
        const cx = dx * Rc, cy = dy * Rc, cz = dz * Rc;
        crPos.push(
          cx - rx * arm, cy - ry * arm, cz - rz * arm, cx + rx * arm, cy + ry * arm, cz + rz * arm,
          cx - ux * arm, cy - uy * arm, cz - uz * arm, cx + ux * arm, cy + uy * arm, cz + uz * arm
        );
        for (let k = 0; k < 4; k++) { crAlp.push(0.75 * hFade); crPh.push(phase); crSp.push(speed); }
      }
      made++;
    }

    const stGeo = new THREE.BufferGeometry();
    stGeo.setAttribute('position', new THREE.Float32BufferAttribute(stPos, 3));
    stGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(stCol, 3));
    stGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(stSz, 1));
    stGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(stPh, 1));
    stGeo.setAttribute('aSpeed', new THREE.Float32BufferAttribute(stSp, 1));
    this.skyStarMat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: TEX.glow }, uTint: { value: new THREE.Color(0xffffff) }, uTime: { value: 0 }, uAlpha: { value: 0 }, uPR: { value: 1 } },
      vertexShader: `
        attribute vec3 aColor; attribute float aSize, aPhase, aSpeed;
        uniform float uTime, uPR;
        varying vec3 vC; varying float vTw;
        void main() {
          float tw = 0.56 + 0.44 * sin(uTime * aSpeed + aPhase) * (0.72 + 0.28 * cos(uTime * aSpeed * 0.41 + aPhase * 1.63));
          vC = aColor; vTw = tw;
          gl_PointSize = clamp(aSize * uPR * (0.72 + 0.42 * tw), 1.4, 28.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uTex; uniform vec3 uTint; uniform float uAlpha;
        varying vec3 vC; varying float vTw;
        void main() {
          vec4 t = texture2D(uTex, gl_PointCoord);
          gl_FragColor = vec4(vC * uTint * (t.r * t.a * vTw * uAlpha), 1.0);
        }`,
      transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const stPts = new THREE.Points(stGeo, this.skyStarMat);
    stPts.frustumCulled = false; stPts.renderOrder = -5;
    grp.add(stPts);

    const crGeo = new THREE.BufferGeometry();
    crGeo.setAttribute('position', new THREE.Float32BufferAttribute(crPos, 3));
    crGeo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(crAlp, 1));
    crGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(crPh, 1));
    crGeo.setAttribute('aSpeed', new THREE.Float32BufferAttribute(crSp, 1));
    this.skyCrossMat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0xffffff) }, uTime: { value: 0 }, uAlpha: { value: 0 } },
      vertexShader: `
        attribute float aAlpha, aPhase, aSpeed; uniform float uTime; varying float vA;
        void main() {
          vA = aAlpha * (0.42 + 0.58 * sin(uTime * aSpeed + aPhase));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: lineFS,
      transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const crMesh = new THREE.LineSegments(crGeo, this.skyCrossMat);
    crMesh.frustumCulled = false; crMesh.renderOrder = -5;
    grp.add(crMesh);

    // 3. Minimalist Wireframe Horizon Disc: Moon & Sun
    const discPt = (u, v, rad) => {
      const px = bDir[0] * SKY_BODY_R + (tRight[0] * u + tUp[0] * v) * rad;
      const py = bDir[1] * SKY_BODY_R + (tRight[1] * u + tUp[1] * v) * rad;
      const pz = bDir[2] * SKY_BODY_R + (tRight[2] * u + tUp[2] * v) * rad;
      const k = SKY_BODY_R / Math.hypot(px, py, pz);
      return [px * k, py * k, pz * k];
    };
    const pushCircle = (pos, alp, cu, cv, r, segs, rad, al) => {
      let prev = discPt(cu + r, cv, rad);
      for (let i = 1; i <= segs; i++) {
        const a = (i / segs) * TAU;
        const cur = discPt(cu + Math.cos(a) * r, cv + Math.sin(a) * r, rad);
        pushSeg(pos, alp, prev, cur, al, al);
        prev = cur;
      }
    };

    // 3a. Minimalist Wireframe Moon (outer rim, halo, crescent terminator, sparse meridians/parallels, 3 craters)
    const mPos = [], mAlp = [], mRad = SKY_BODY_R * Math.tan(4.2 * DEG);
    pushCircle(mPos, mAlp, 0, 0, 1.00, 56, mRad, 1.00);
    pushCircle(mPos, mAlp, 0, 0, 1.12, 48, mRad, 0.26);
    for (const [xScale, al] of [[-0.34, 0.78], [0.26, 0.28], [0.70, 0.24]]) {
      const segs = 28;
      for (let i = 0; i < segs; i++) {
        const a0 = -Math.PI * 0.5 + (i / segs) * Math.PI;
        const a1 = -Math.PI * 0.5 + ((i + 1) / segs) * Math.PI;
        pushSeg(mPos, mAlp, discPt(xScale * Math.cos(a0), Math.sin(a0), mRad), discPt(xScale * Math.cos(a1), Math.sin(a1), mRad), al, al);
      }
    }
    for (const latV of [-0.42, 0.42]) {
      const wMax = Math.sqrt(1 - latV * latV);
      const uL = -0.34 * wMax, uR = wMax;
      const segs = 14;
      for (let i = 0; i < segs; i++) {
        const u0 = lerp(uL, uR, i / segs), u1 = lerp(uL, uR, (i + 1) / segs);
        pushSeg(mPos, mAlp, discPt(u0, latV, mRad), discPt(u1, latV, mRad), 0.24, 0.24);
      }
    }
    pushCircle(mPos, mAlp, 0.36, 0.26, 0.16, 18, mRad, 0.44);
    pushCircle(mPos, mAlp, 0.15, -0.34, 0.21, 20, mRad, 0.40);
    pushCircle(mPos, mAlp, 0.58, -0.10, 0.11, 14, mRad, 0.38);
    pushSeg(mPos, mAlp, discPt(0, -1.16, mRad), discPt(0, -1.78, mRad), 0.28, 0.04);
    const moonObj = makeSkyLines(mPos, mAlp, -4);
    this.skyMoonMesh = moonObj.mesh; this.skyMoonMat = moonObj.mat;

    // 3b. Minimalist Wireframe Sun (concentric discs, lower horizontal horizon slices & delicate radial corona ticks)
    const sPos = [], sAlp = [], sRad = SKY_BODY_R * Math.tan(4.6 * DEG);
    pushCircle(sPos, sAlp, 0, 0, 1.00, 56, sRad, 1.00);
    pushCircle(sPos, sAlp, 0, 0, 0.85, 48, sRad, 0.46);
    pushCircle(sPos, sAlp, 0, 0, 1.16, 48, sRad, 0.20);
    for (const [vLine, al] of [[-0.16, 0.56], [-0.36, 0.66], [-0.56, 0.74], [-0.74, 0.78]]) {
      const hw = Math.sqrt(Math.max(0.01, 1 - vLine * vLine));
      pushSeg(sPos, sAlp, discPt(-hw, vLine, sRad), discPt(hw, vLine, sRad), al, al);
    }
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const rIn = 1.05, rOut = (k % 2 === 0) ? 1.32 : 1.21, al = (k % 2 === 0) ? 0.68 : 0.42;
      pushSeg(sPos, sAlp, discPt(ca * rIn, sa * rIn, sRad), discPt(ca * rOut, sa * rOut, sRad), al, al * 0.25);
    }
    pushSeg(sPos, sAlp, discPt(0, -1.20, sRad), discPt(0, -1.80, sRad), 0.28, 0.04);
    const sunObj = makeSkyLines(sPos, sAlp, -4);
    this.skySunMesh = sunObj.mesh; this.skySunMat = sunObj.mat;

    scene.add(grp);
    this.skyGroup = grp;
  },

  cycleCelestialMode() {
    this.celestialMode = this.celestialMode === 'auto' ? 'moon' : (this.celestialMode === 'moon' ? 'sun' : 'auto');
    return this.celestialMode;
  },

  updateSky() {
    if (!this.skyGroup || typeof camera === 'undefined' || !camera) return;
    this.skyGroup.position.copy(camera.position);
    const camY = camera.position.y;
    const aboveClouds = smoothstep(200, 265, camY);
    const wxClear = lerp(1 - smoothstep(0.45, 0.85, this.wx) * 0.74, 1.0, aboveClouds);

    const bodyVis = smoothstep(105, 245, camY) * wxClear;
    const starVis = smoothstep(125, 290, camY) * wxClear;
    const gridVis = smoothstep(155, 325, camY) * (0.45 + 0.55 * wxClear);

    const show = bodyVis > 0.004 || starVis > 0.004 || gridVis > 0.004;
    this.skyGroup.visible = show;
    if (!show) return;

    const pr = (typeof renderer !== 'undefined' && renderer && renderer.domElement) ? clamp(renderer.domElement.height / 1080, 0.75, 2.5) : 1;
    const isSun = this.celestialMode === 'sun'
      ? true
      : this.celestialMode === 'moon'
        ? false
        : (PAL.hud.r > 0.75 && PAL.hud.r - PAL.hud.b > 0.30);

    _atSkyGrid.copy(PAL.grid).lerp(PAL.ally, 0.35).lerp(PAL.white, 0.24);
    this.skyGridMat.uniforms.uColor.value.copy(_atSkyGrid);
    this.skyGridMat.uniforms.uAlpha.value = gridVis * 0.42;

    _atSkyTint.copy(PAL.white).lerp(PAL.ally, 0.16);
    this.skyStarMat.uniforms.uTint.value.copy(_atSkyTint);
    this.skyStarMat.uniforms.uTime.value = T;
    this.skyStarMat.uniforms.uAlpha.value = starVis * 0.96;
    this.skyStarMat.uniforms.uPR.value = pr;

    this.skyCrossMat.uniforms.uColor.value.copy(_atSkyTint);
    this.skyCrossMat.uniforms.uTime.value = T;
    this.skyCrossMat.uniforms.uAlpha.value = starVis * 0.62;

    this.skyMoonMesh.visible = !isSun && bodyVis > 0.004;
    if (this.skyMoonMesh.visible) {
      _atSkyBody.copy(PAL.land).lerp(PAL.white, 0.62);
      this.skyMoonMat.uniforms.uColor.value.copy(_atSkyBody);
      this.skyMoonMat.uniforms.uAlpha.value = bodyVis * 0.88;
    }

    this.skySunMesh.visible = isSun && bodyVis > 0.004;
    if (this.skySunMesh.visible) {
      _atSkyBody.copy(PAL.flare).lerp(PAL.white, 0.25);
      this.skySunMat.uniforms.uColor.value.copy(_atSkyBody);
      this.skySunMat.uniforms.uAlpha.value = bodyVis * 0.90;
    }
  },

  spawnShipSmoke(pos, shipScale, hotFrac) {
    const s = this.shipSmokes[this.shipSmokeIdx];
    this.shipSmokeIdx = (this.shipSmokeIdx + 1) % SHIP_SMOKE_N;
    const sc = shipScale || 2.4;
    const hot = clamp(hotFrac || 0, 0, 1);
    s.on = true;
    s.x = pos.x; s.y = pos.y; s.z = pos.z;
    s.vx = rand(-1.1, 1.1) + 1.6;
    s.vy = rand(5.2, 8.8) * clamp(sc / 2.5, 0.85, 1.45);
    s.vz = rand(-1.1, 1.1) + 0.5;
    s.r0 = (0.8 + sc * 0.36) * rand(0.82, 1.16);
    s.r1 = (3.0 + sc * 1.25) * rand(0.90, 1.35);
    s.age = 0; s.life = rand(3.2, 5.2);
    s.rot = rand(0, TAU); s.spin = rand(-0.75, 0.75);
    s.hot = hot; s.tilt = rand(-0.22, 0.22);
    if (hot > 0.25) {
      GLOW.spawn(pos, {
        c: Math.random() < 0.45 ? PAL.enemy : PAL.flare,
        s: rand(1.1, 2.2) * clamp(sc / 2.5, 0.8, 1.5),
        life: rand(0.45, 0.95),
        v: _gmV.set(rand(-2.2, 2.2), rand(3.5, 7.5), rand(-2.2, 2.2))
      });
    }
  },

  spawnShipFoam(x, z, r0, r1, life, amp) {
    const f = this.shipFoams[this.shipFoamIdx];
    this.shipFoamIdx = (this.shipFoamIdx + 1) % SHIP_FOAM_N;
    f.on = true; f.x = x; f.z = z;
    f.r0 = r0; f.r1 = r1;
    f.age = 0; f.life = life || 2.6;
    f.amp = amp == null ? 0.85 : amp;
    f.rot = rand(0, TAU);
  },

  clearWakes() {
    for (const w of this.wakes) { w.on = false; w.prev = null; }
    for (const w of this.shipWakes) { w.on = false; w.prev = null; }
    for (const s of this.sprays) s.on = false;
    for (const b of this.booms) b.on = false;
    for (const s of this.shipSmokes) s.on = false;
    for (const f of this.shipFoams) f.on = false;
    for (const f of this.cloudFlakes) f.on = false;
    this.cloudVeil = 0; this.cloudPassT = 0; this.cloudCd = 0; this.cloudBand = 0; this.inCloud = false;
    this.pendingBolt = null;
    for (const a of this.heatArcs) { a.on = false; a.cloud = null; }
    for (const c of this.clouds) { c.heat = 0; c.heatT = 0; }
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

  pickStormCloud(ref, minDist, maxDist) {
    const min2 = minDist * minDist, max2 = maxDist * maxDist;
    let pref = null, fallback = null;
    let prefN = 0, fallN = 0;
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      const dx = c.x - ref.x, dz = c.z - ref.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < min2 || d2 > max2) continue;
      if (c.extra && c.heat < 0.15) {
        prefN++;
        if (Math.random() < 1 / prefN) pref = c;
      } else {
        fallN++;
        if (Math.random() < 1 / fallN) fallback = c;
      }
    }
    return pref || fallback;
  },

  spawnHeatArc(c, isPrecursor) {
    if (!c || !c.pts || c.pts.length < 3) return;
    let arc = this.heatArcs.find(x => !x.on);
    if (!arc && isPrecursor) arc = this.heatArcs[Math.floor(Math.random() * this.heatArcs.length)];
    if (!arc) return;

    const pts = c.pts, n = pts.length;
    const i0 = Math.floor(Math.random() * n);
    const i1 = (i0 + Math.floor(n * 0.35 + Math.random() * (n * 0.35))) % n;
    const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
    const s0 = rand(0.28, 0.78), s1 = rand(0.32, 0.84);
    const p0 = pts[i0], p1 = pts[i1];
    const ax = (p0[0] * cs - p0[1] * sn) * s0, az = (p0[0] * sn + p0[1] * cs) * s0;
    const bx = (p1[0] * cs - p1[1] * sn) * s1, bz = (p1[0] * sn + p1[1] * cs) * s1;
    const ay = rand(-c.thick * 0.35, c.thick * 0.65);
    const by = rand(-c.thick * 0.45, c.thick * 0.65);

    const segs = [];
    const steps = 6;
    let cx = ax, cy = ay, cz = az;
    const jitter = Math.min(20, (c.rad || 80) * 0.18);
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const env = Math.sin(u * Math.PI);
      const nx = lerp(ax, bx, u) + (i < steps ? rand(-jitter, jitter) * env : 0);
      const ny = lerp(ay, by, u) + (i < steps ? rand(-c.thick * 0.45, c.thick * 0.45) * env : 0);
      const nz = lerp(az, bz, u) + (i < steps ? rand(-jitter, jitter) * env : 0);
      segs.push([cx, cy, cz, nx, ny, nz, isPrecursor ? 0.92 : 0.72]);
      // Short internal fork branching sideways inside the cloud
      if (i > 1 && i < steps - 1 && Math.random() < (isPrecursor ? 0.72 : 0.48)) {
        let fx = nx, fy = ny, fz = nz;
        const fdx = rand(-16, 16), fdz = rand(-16, 16);
        for (let j = 0; j < 2; j++) {
          const fnx = fx + fdx + rand(-6, 6);
          const fny = fy + rand(-c.thick * 0.35, c.thick * 0.35);
          const fnz = fz + fdz + rand(-6, 6);
          segs.push([fx, fy, fz, fnx, fny, fnz, 0.46]);
          fx = fnx; fy = fny; fz = fnz;
        }
      }
      cx = nx; cy = ny; cz = nz;
    }

    arc.on = true;
    arc.cloud = c;
    arc.t = 0;
    arc.life = isPrecursor ? rand(0.32, 0.56) : rand(0.22, 0.42);
    arc.segs = segs;
    arc.seed = rand(0, 100);
  },

  triggerHeatLightning(c, isPrecursor, ref) {
    if (!c) return;
    c.heat = isPrecursor ? 1.0 : rand(0.65, 0.95);
    c.heatT = 0;
    c.heatDur = isPrecursor ? rand(0.52, 0.80) : rand(0.34, 0.62);
    c.heatSeed = rand(0, 100);

    const arcCount = isPrecursor ? (Math.random() < 0.45 ? 3 : 2) : 1;
    for (let k = 0; k < arcCount; k++) this.spawnHeatArc(c, isPrecursor);

    // Diffuse soft secondary sheet glow into up to 2 neighboring storm clouds
    let neigh = 0;
    for (let i = 0; i < this.clouds.length && neigh < 2; i++) {
      const nc = this.clouds[i];
      if (nc === c || !nc.extra) continue;
      const dx = nc.x - c.x, dz = nc.z - c.z;
      if (dx * dx + dz * dz < 260 * 260) {
        if (nc.heat < c.heat * 0.45) {
          nc.heat = c.heat * rand(0.36, 0.52);
          nc.heatT = 0;
          nc.heatDur = c.heatDur * 0.86;
          nc.heatSeed = c.heatSeed + 1.7;
        }
        neigh++;
      }
    }

    const dist = Math.hypot(c.x - ref.x, c.z - ref.z);
    const proximity = clamp(1 - dist / 1150, 0.15, 0.95);
    const rmFlash = (CFG.a11y && CFG.a11y.reduceMotion) ? 0.14 : 1.0;
    // Soft ambient sheet illumination (much gentler than full ground strike!)
    this.flash = Math.max(this.flash, (isPrecursor ? 0.18 : 0.10) * proximity * rmFlash);
    if (GAME.state === 'play' && (isPrecursor || (proximity > 0.35 && Math.random() < 0.38))) {
      SFX.heatRumble(proximity * (isPrecursor ? 0.92 : 0.60));
    }
  },

  spawnLightning(ref, srcCloud) {
    const b = this.bolts.find(x => !x.on);
    if (!b) return;
    let sx, sz, topY, dist;
    if (srcCloud) {
      const rSpan = (srcCloud.rad || 80) * 0.32;
      sx = srcCloud.x + rand(-rSpan, rSpan);
      sz = srcCloud.z + rand(-rSpan, rSpan);
      topY = srcCloud.y - srcCloud.thick * 0.35;
      dist = Math.hypot(sx - ref.x, sz - ref.z);
      // Re-illuminate the parent storm cell brightly as the main ground bolt punches out
      srcCloud.heat = 1.0;
      srcCloud.heatT = 0;
      srcCloud.heatDur = 0.48;
      srcCloud.heatSeed = rand(0, 100);
    } else {
      const ang = rand(0, TAU);
      dist = rand(180, 780);
      sx = ref.x + Math.cos(ang) * dist;
      sz = ref.z + Math.sin(ang) * dist;
      topY = rand(215, 260);
    }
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
    const rmFlash = (CFG.a11y && CFG.a11y.reduceMotion) ? 0.14 : 1.0;
    this.flash = Math.max(this.flash, (0.55 + proximity * 0.45) * rmFlash);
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
      if (c.heat > 0) {
        c.heatT += dt;
        if (c.heatT >= c.heatDur) { c.heat = 0; c.heatT = 0; }
      }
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

    // Intra-cloud Heat Lightning (periodic flashes in heavy rain/storm + precursor charge before main ground bolts!)
    this.flash = Math.max(0, this.flash - dt * 2.6);
    if (this.wx >= 0.72) {
      const heatRate = 0.65 + clamp((this.wx - 0.72) / 0.28, 0, 1) * 1.95;
      this.heatCd -= dt * heatRate;
      if (this.heatCd <= 0) {
        const hc = this.pickStormCloud(ref, 140, 1180);
        if (hc) this.triggerHeatLightning(hc, false, ref);
        this.heatCd = rand(0.75, 2.15);
      }
    } else {
      this.heatCd = Math.min(this.heatCd, 1.4);
    }

    if (this.pendingBolt) {
      this.pendingBolt.t -= dt;
      if (this.pendingBolt.t <= 0) {
        const pb = this.pendingBolt;
        this.pendingBolt = null;
        if (this.wx >= 0.74) {
          const pc = pb.cloud;
          const okCloud = pc && ((pc.x - ref.x) * (pc.x - ref.x) + (pc.z - ref.z) * (pc.z - ref.z) < 960 * 960);
          this.spawnLightning(ref, okCloud ? pc : null);
        }
      }
    } else if (this.wx >= 0.78) {
      this.boltCd -= dt * (0.7 + (this.wx - 0.78) * 5.0);
      if (this.boltCd <= 0) {
        const sc = this.pickStormCloud(ref, 180, 780);
        if (sc) {
          // Precursor internal cloud discharge lights up the storm cloud 0.45..0.85s BEFORE the main ground strike!
          this.triggerHeatLightning(sc, true, ref);
          this.pendingBolt = { cloud: sc, t: rand(0.45, 0.85) };
        } else {
          this.spawnLightning(ref, null);
        }
        this.boltCd = rand(2.2, 5.8);
      }
    } else {
      this.boltCd = Math.min(this.boltCd, 2.0);
    }
    for (const a of this.heatArcs) {
      if (!a.on) continue;
      a.t += dt;
      if (a.t >= a.life || !a.cloud) { a.on = false; a.cloud = null; }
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
    // Update sinking ship smoke columns & expanding white foam rings
    for (const s of this.shipSmokes) {
      if (!s.on) continue;
      s.age += dt;
      if (s.age >= s.life) { s.on = false; continue; }
      s.x += (s.vx + this.wx * 2.2) * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.vy *= Math.max(0, 1 - dt * 0.26);
      s.rot += s.spin * dt;
    }
    for (const f of this.shipFoams) {
      if (!f.on) continue;
      f.age += dt;
      if (f.age >= f.life) f.on = false;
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

    // Speed-sense airflow streaks & cloud-transit mist around the player's forward flight corridor
    if (GAME.state !== 'play' || !GAME.alive) {
      if (this.cloudVeil > 0) this.cloudVeil = Math.max(0, this.cloudVeil - dt * 5);
      this.cloudPassT = 0; this.inCloud = false;
      return;
    }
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

    // ---- Cloud-Layer Fly-Through Detection (~1.15s white veil + accelerated 3D/HUD fog flakes) ----
    if (this.cloudCd > 0) this.cloudCd = Math.max(0, this.cloudCd - dt);
    if (this.cloudPassT > 0) this.cloudPassT = Math.max(0, this.cloudPassT - dt);

    const overcastK = clamp((this.wx - 0.36) / 0.32, 0, 1);
    let insideCell = false;
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      if (c.extra && overcastK < 0.14) continue;
      const dy = p.pos.y - c.y;
      if (dy < -c.thick * 2.2 || dy > c.thick * 2.8) continue;
      const dx = p.pos.x - c.x, dz = p.pos.z - c.z;
      const rHit = (c.rad || 72) * 1.05;
      if (dx * dx + dz * dz < rHit * rHit) { insideCell = true; break; }
    }

    // Main cloud deck band: lower & thicker in cloudy/rain/storm, higher in clear weather
    const deckLo = lerp(255, 206, overcastK);
    const deckHi = lerp(338, 272, overcastK);
    const curBand = p.pos.y < deckLo ? -1 : p.pos.y > deckHi ? 1 : 0;
    const crossedDeck = this.cloudBand !== 0 && curBand !== this.cloudBand && (curBand === 0 || (this.cloudBand * curBand < 0));
    const enteredCell = insideCell && !this.inCloud;
    this.cloudBand = curBand;
    this.inCloud = insideCell;

    const canCloudFx = !GAME.ordCam.active && GAME.takeoverT <= 0;
    if (canCloudFx && (crossedDeck || enteredCell) && this.cloudCd <= 0) {
      this.cloudPassDur = clamp(1.05 + (overcastK * 0.32) + (insideCell ? 0.18 : 0), 1.0, 1.45);
      this.cloudPassT = this.cloudPassDur;
      this.cloudCd = 1.85;
      SFX.cloudWhoosh(0.55 + overcastK * 0.45);
    }

    let wantVeil = 0;
    if (canCloudFx) {
      if (this.cloudPassT > 0) {
        const u = 1 - this.cloudPassT / Math.max(0.2, this.cloudPassDur);
        // Quick smooth ramp-in (first 18%), soft lingering ~1s white mist fade-out
        const env = u < 0.18 ? smoothstep(0, 0.18, u) : Math.pow(1 - (u - 0.18) / 0.82, 1.35);
        wantVeil = Math.max(wantVeil, env * (0.76 + overcastK * 0.24));
      }
      if (insideCell) {
        wantVeil = Math.max(wantVeil, 0.46 + overcastK * 0.30);
      }
    }
    this.cloudVeil += (wantVeil - this.cloudVeil) * Math.min(1, dt * (wantVeil > this.cloudVeil ? 10.5 : 4.2));
    if (this.cloudVeil < 0.004 && wantVeil === 0) this.cloudVeil = 0;

    // Update accelerated 3D fog flakes whipping past the aircraft while crossing clouds
    const wantFlakes = this.cloudVeil > 0.04 ? Math.ceil(CLOUD_FLAKE_N * clamp(this.cloudVeil * 1.15, 0.2, 1)) : 0;
    const flakePush = p.speed * 0.55 + 18;
    for (let i = 0; i < CLOUD_FLAKE_N; i++) {
      const f = this.cloudFlakes[i];
      if (f.on) {
        f.life -= dt;
        // Drift backwards faster relative to aircraft to emphasize crisp cloud-transit speed
        f.p.addScaledVector(_gmV, -flakePush * dt);
        f.rot += dt * 1.8;
        if (f.life <= 0 || f.p.distanceToSquared(p.pos) > 120 * 120) f.on = false;
      }
      if (!f.on && i < wantFlakes) {
        const ang = rand(0, TAU), rad = rand(5.5, 34), ahead = rand(26, 98);
        f.on = true;
        f.p.copy(p.pos)
          .addScaledVector(_gmV, ahead)
          .addScaledVector(_gmR, Math.cos(ang) * rad)
          .addScaledVector(_gmUp, Math.sin(ang) * rad);
        f.size = rand(1.1, 2.8);
        f.maxLife = rand(0.32, 0.64);
        f.life = f.maxLife;
        f.rot = rand(0, TAU);
      }
    }
  },

  draw() {
    this.updateSky();
    const camP = camera.position;
    const overcastK = clamp((this.wx - 0.36) / 0.32, 0, 1);
    const stormK = clamp((this.wx - 0.65) / 0.30, 0, 1);

    // 1. White / gray wireframe cloud layers (thicker & darker slate-gray in overcast/storms, lit internally by Heat Lightning)
    const rmOn = !!(CFG.a11y && CFG.a11y.reduceMotion);
    for (const c of this.clouds) {
      const layerVis = c.extra ? overcastK : 1;
      if (layerVis < 0.03) continue;
      const dx = c.x - camP.x, dy = c.y - camP.y, dz = c.z - camP.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 1450 * 1450 || d2 < 24 * 24) continue;
      const d = Math.sqrt(d2);
      const fade = (1 - smoothstep(720, 1450, d)) * smoothstep(24, 90, d);

      // Internal Heat Lightning glow pulse inside individual storm cells
      let hGlow = 0;
      if (c.heat > 0.01 && c.heatDur > 0.01) {
        const hu = clamp(c.heatT / c.heatDur, 0, 1);
        const env = hu < 0.14 ? (hu / 0.14) : Math.pow(1 - (hu - 0.14) / 0.86, 1.35);
        const flick = rmOn ? 0.82 : (0.56 + 0.44 * Math.abs(Math.sin(c.heatT * 34 + c.heatSeed)));
        hGlow = c.heat * env * flick * (rmOn ? 0.42 : 1.0);
      }

      const aOuter = (0.17 + overcastK * 0.14 + this.flash * 0.25 + hGlow * 0.56) * fade * layerVis;
      if (aOuter < 0.015) continue;

      // White/light-gray in clear skies, brooding dark slate-gray in storm cells, electric blue-white when lit from within
      _atCol.copy(this.colCloud).lerp(_atDark, stormK * 0.58 + (c.extra ? 0.14 : 0)).multiplyScalar(c.shade);
      if (this.flash > 0.02) _atCol.lerp(PAL.white, this.flash * 0.7);
      if (hGlow > 0.02) _atCol.lerp(this.colBolt, clamp(hGlow * 0.90, 0, 1)).lerp(PAL.white, clamp(hGlow * 0.45, 0, 1));

      const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
      const pts = c.pts, n = pts.length;
      const wMain = (c.extra ? 1.3 : 1.1) + hGlow * 0.75;
      for (let k = 0; k < n; k++) {
        const q0 = pts[k], q1 = pts[(k + 1) % n];
        const x0 = c.x + q0[0] * cs - q0[1] * sn, z0 = c.z + q0[0] * sn + q0[1] * cs;
        const x1 = c.x + q1[0] * cs - q1[1] * sn, z1 = c.z + q1[0] * sn + q1[1] * cs;
        LINES.add(x0, c.y, z0, x1, c.y, z1, _atCol, aOuter, aOuter, wMain);
        const ix0 = c.x + (q0[0] * cs - q0[1] * sn) * 0.58, iz0 = c.z + (q0[0] * sn + q0[1] * cs) * 0.58;
        const ix1 = c.x + (q1[0] * cs - q1[1] * sn) * 0.58, iz1 = c.z + (q1[0] * sn + q1[1] * cs) * 0.58;
        LINES.add(ix0, c.y + c.thick, iz0, ix1, c.y + c.thick, iz1, _atCol, aOuter * (0.72 + hGlow * 0.25), aOuter * (0.72 + hGlow * 0.25), 0.95 + hGlow * 0.45);
        // Extra bottom storm-base contour in heavy clouds/storm
        if (c.extra && overcastK > 0.4) {
          const bx0 = c.x + (q0[0] * cs - q0[1] * sn) * 0.78, bz0 = c.z + (q0[0] * sn + q0[1] * cs) * 0.78;
          const bx1 = c.x + (q1[0] * cs - q1[1] * sn) * 0.78, bz1 = c.z + (q1[0] * sn + q1[1] * cs) * 0.78;
          LINES.add(bx0, c.y - c.thick * 0.7, bz0, bx1, c.y - c.thick * 0.7, bz1, _atCol, aOuter * (0.52 + hGlow * 0.35), aOuter * (0.52 + hGlow * 0.35), 0.9 + hGlow * 0.5);
        }
        // Internal radial sheet-lightning veins glowing from the cloud's belly out to the rim
        if (hGlow > 0.06 && (k & 1) === 0) {
          LINES.add(c.x, c.y + c.thick * 0.15, c.z, ix0, c.y + c.thick * 0.65, iz0, this.colBolt, hGlow * 0.72 * fade, hGlow * 0.12 * fade, 1.35);
        }
      }
      // Internal luminous sheet-lightning core glow tucked inside the cloud cell
      if (hGlow > 0.04) {
        const coreSz = (18 + (c.rad || 80) * 0.24) * (0.75 + hGlow * 0.45);
        GLOW.dot(_gmP.set(c.x, c.y + c.thick * 0.1, c.z), coreSz, this.colBolt, hGlow * 0.72 * fade * layerVis);
        GLOW.dot(_gmP.set(c.x, c.y - c.thick * 0.25, c.z), coreSz * 0.55, PAL.white, hGlow * 0.55 * fade * layerVis);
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

    // 2b. Intra-cloud horizontal Heat Lightning arcs crackling inside storm cells
    for (const a of this.heatArcs) {
      if (!a.on || !a.cloud) continue;
      const c = a.cloud;
      const d2 = (c.x - camP.x) * (c.x - camP.x) + (c.y - camP.y) * (c.y - camP.y) + (c.z - camP.z) * (c.z - camP.z);
      if (d2 > 1450 * 1450) continue;
      const fade = 1 - smoothstep(820, 1450, Math.sqrt(d2));
      const u = a.t / a.life;
      const flick = rmOn
        ? (1 - u) * 0.50
        : (u < 0.52 ? (Math.floor(a.t * 40 + a.seed) % 2 === 0 ? 1.0 : 0.38) : (1 - (u - 0.52) / 0.48));
      const al = flick * fade;
      if (al <= 0.03) continue;
      for (const s of a.segs) {
        const isMain = s[6] > 0.65;
        LINES.add(c.x + s[0], c.y + s[1], c.z + s[2], c.x + s[3], c.y + s[4], c.z + s[5], this.colBolt, al * s[6], al * s[6], isMain ? 2.1 : 1.15);
        if (isMain) LINES.add(c.x + s[0], c.y + s[1], c.z + s[2], c.x + s[3], c.y + s[4], c.z + s[5], PAL.white, al * 0.85, al * 0.85, 0.95);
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

    // Sinking ship expanding white foam rings on water surface
    for (const f of this.shipFoams) {
      if (!f.on) continue;
      const dxC = f.x - camP.x, dzC = f.z - camP.z;
      if (dxC * dxC + dzC * dzC > 1450 * 1450) continue;
      const u = f.age / f.life;
      const fade = Math.pow(1 - u, 1.35) * f.amp;
      if (fade < 0.025) continue;
      const ease = 1 - Math.pow(1 - u, 2.2);
      const r = lerp(f.r0, f.r1, ease);
      _gmP.set(f.x, 0.22, f.z);
      LINES.circle(_gmP, r, PAL.white, fade * 0.92, true, 1.65, 22);
      if (u < 0.78) {
        LINES.circle(_gmP, r * 0.65, PAL.white, fade * 0.54, true, 1.15, 16);
      }
      if (u < 0.68) {
        for (let k = 0; k < 6; k++) {
          const a = f.rot + (k / 6) * TAU;
          const ca = Math.cos(a), sa = Math.sin(a);
          const rIn = r * 0.80, rOut = r * 1.12;
          LINES.add(f.x + ca * rIn, 0.22, f.z + sa * rIn, f.x + ca * rOut, 0.22, f.z + sa * rOut, PAL.white, fade * 0.45, 0.04, 1.0);
        }
      }
    }

    // Sinking ship rising billowing wireframe smoke columns
    for (const s of this.shipSmokes) {
      if (!s.on) continue;
      const dxC = s.x - camP.x, dzC = s.z - camP.z;
      if (dxC * dxC + dzC * dzC > 1550 * 1550) continue;
      const u = s.age / s.life;
      const env = Math.sin(Math.min(1, u * 4.5) * Math.PI * 0.5) * Math.pow(1 - u, 1.35);
      if (env < 0.025) continue;
      const r = lerp(s.r0, s.r1, Math.pow(u, 0.78));
      const hotK = s.hot * clamp(1 - u * 3.8, 0, 1);
      _atSmoke.copy(this.colSmoke);
      if (hotK > 0.02) _atSmoke.lerp(PAL.flare, hotK * 0.72);
      const segs = 8;
      let px = s.x + Math.cos(s.rot) * r, pz = s.z + Math.sin(s.rot) * r, py = s.y + Math.sin(s.rot) * r * s.tilt;
      for (let k = 1; k <= segs; k++) {
        const a = s.rot + (k / segs) * TAU;
        const nx = s.x + Math.cos(a) * r, nz = s.z + Math.sin(a) * r, ny = s.y + Math.sin(a) * r * s.tilt;
        LINES.add(px, py, pz, nx, ny, nz, _atSmoke, env * 0.68, env * 0.68, 1.25);
        px = nx; py = ny; pz = nz;
      }
      // Rising vertical smoke column ribs linking puffs into a cohesive billowing plume
      const hSpan = r * 0.82;
      for (let k = 0; k < 2; k++) {
        const a = s.rot + k * Math.PI + 0.6;
        const ox = Math.cos(a) * r * 0.48, oz = Math.sin(a) * r * 0.48;
        LINES.add(s.x + ox, Math.max(0.25, s.y - hSpan), s.z + oz, s.x - ox * 0.5, s.y + hSpan, s.z - oz * 0.5, _atSmoke, env * 0.48, env * 0.16, 1.05);
      }
      if (hotK > 0.25) {
        GLOW.dot(_gmP.set(s.x, s.y, s.z), 1.45 * hotK, PAL.enemy, env * 0.75);
      }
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

    // 5. Accelerated 3D cloud mist flakes streaking past aircraft during cloud-layer transit
    if (this.cloudVeil > 0.02) {
      const cv = this.cloudVeil;
      const tailL = 3.2 + clamp(p.speed / 28, 0.6, 2.6) * 4.8;
      const R = CAM.right, U = CAM.upv;
      for (let i = 0; i < CLOUD_FLAKE_N; i++) {
        const f = this.cloudFlakes[i];
        if (!f.on) continue;
        const u = f.life / f.maxLife;
        const a = Math.sin(u * Math.PI) * cv * 0.56;
        if (a < 0.025) continue;
        // Elongated rushing fog streak + wispy cross-flake diamond
        LINES.add(
          f.p.x, f.p.y, f.p.z,
          f.p.x - _gmV.x * tailL, f.p.y - _gmV.y * tailL, f.p.z - _gmV.z * tailL,
          PAL.white, a, 0.02, 1.45
        );
        const cs = Math.cos(f.rot) * f.size, sn = Math.sin(f.rot) * f.size;
        const wx = R.x * cs + U.x * sn, wy = R.y * cs + U.y * sn, wz = R.z * cs + U.z * sn;
        LINES.add(f.p.x - wx, f.p.y - wy, f.p.z - wz, f.p.x + wx, f.p.y + wy, f.p.z + wz, PAL.white, a * 0.62, a * 0.62, 1.1);
        GLOW.dot(f.p, f.size * 1.15, PAL.white, a * 0.42);
      }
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
    for (const s of this.shipSmokes) { if (s.on) { s.x -= dx; s.z -= dz; } }
    for (const f of this.shipFoams) { if (f.on) { f.x -= dx; f.z -= dz; } }
    for (const f of this.cloudFlakes) { if (f.on) { f.p.x -= dx; f.p.z -= dz; } }
    for (const b of this.bolts) {
      if (!b.on) continue;
      b.hit.x -= dx; b.hit.z -= dz;
      for (const s of b.segs) { s[0] -= dx; s[2] -= dz; s[3] -= dx; s[5] -= dz; }
    }
  }
};
