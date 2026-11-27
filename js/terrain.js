'use strict';
/* ===== World origin, terrain fields, dual-quality chunked ground & water shaders =====
   6x6 frustum-culled & fog-culled chunks eliminate ~60-65% of off-screen vertices; smooth low-frequency noise octaves
   (256..4096) are evaluated once per vertex and interpolated across triangles, cutting land fragment noise from 11 to 3
   octaves (and LOW sea from 5 to 1) with zero visible loss.
   HIGH ('high'): water chunks draw BEFORE land chunks (renderOrder -10 vs -9) so Early-Z rejects submerged seabed.
   LOW  ('low'):  1-layer classic water + land (single opaque pass; skips relief/city/contour noise on sea pixels). */
const GROUND_STEP = 32, GROUND_CELLS = 240, WATER_CELLS = 120, CHUNK_N = 7;
const CHUNK_LAND_CELLS = 40;                       // 40 cells * 32 = 1280 units per static world chunk
const CHUNK_WATER_CELLS = 20;                      // 20 cells * 64 = 1280 units per static world chunk
const CHUNK_SIZE = GROUND_STEP * CHUNK_LAND_CELLS; // 1280 units
const CHUNK_HALF_DIAG = Math.SQRT2 * CHUNK_SIZE * 0.5;
const _tFrust = new THREE.Frustum(), _tProjM = new THREE.Matrix4(), _tSph = new THREE.Sphere();
const GRID_P = 1200; // LCM(40, 200, 16, 48): exact period for sea/land grids, sea dots & city blocks
const wrapG = v => ((v % GRID_P) + GRID_P) % GRID_P;

const RECENTER = 1500, RECENTER_STEP = 64; // multiple of both GROUND_STEP (32) and water cell step (64)
const WORLD = { origin: { x: 0, z: 0 }, shifts: 0, handlers: [],
  onShift(fn) { this.handlers.push(fn); },
  recenter(cx, cz) {
    if (Math.abs(cx) < RECENTER && Math.abs(cz) < RECENTER) return false;
    const dx = Math.round(cx / RECENTER_STEP) * RECENTER_STEP;
    const dz = Math.round(cz / RECENTER_STEP) * RECENTER_STEP;
    if (!dx && !dz) return false;
    this.origin.x += dx; this.origin.z += dz; this.shifts++;
    for (const fn of this.handlers) fn(dx, dz);
    return true;
  },
  wx(x) { return wrapP(x + this.origin.x); }, wz(z) { return wrapP(z + this.origin.z); }
};

const LAND_VS_COMMON = NOISE_GLSL + `
  varying vec3 vP;
  varying vec4 vNoiseA;
  varying float vCityN;
  uniform vec2 uOrigin;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    vec2 p = w.xz + uOrigin;
    float big = vnoise(p, 4096.0, 1.0);
    float landLo = vnoise(p, 1024.0, 2.0) * 0.5 + vnoise(p, 512.0, 3.0) * 0.27 + vnoise(p, 256.0, 4.0) * 0.15 - 0.5 + (big - 0.5) * 0.5;
    float land = landLo + vnoise(p, 128.0, 5.0) * 0.08;
    float mt = 0.0, pk = 0.0, r512 = 0.0, cityN = 0.0, relV = 0.0;
    if (land > -0.18) {
      mt = clamp((mountField(p) - 0.40) / 0.35, 0.0, 1.0);
      pk = clamp((vnoise(p, 1024.0, 12.0) - 0.48) / 0.38, 0.0, 1.0);
      r512 = vnoise(p, 512.0, 7.0) * 0.55;
      cityN = clamp((vnoise(p, 512.0, 10.0) - 0.62) / 0.12, 0.0, 1.0);
      if (land > 0.0) {
        float rV = r512 + vnoise(p, 128.0, 8.0) * 0.30 + vnoise(p, 64.0, 9.0) * 0.15;
        float cm = min(1.0, land * 10.0);
        relV = land * (1.35 + mt * 5.6 + pk * pk * 6.4) + (mt * 1.7 + pk * pk * 3.2) * rV * cm;
      }
    }
    w.y = land > 0.0 ? relV * ${HSCALE.toFixed(1)} : __SEA_Y__;
    vP = w.xyz;
    vNoiseA = vec4(landLo, mt, pk, r512);
    vCityN = cityN;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const TERRAIN = {
  land(x, z) { return landField(WORLD.wx(x), WORLD.wz(z)); },
  height(x, z) { const wx = WORLD.wx(x), wz = WORLD.wz(z); return heightField(wx, wz, landField(wx, wz)); },
  isSea(x, z) { return this.land(x, z) < -0.04; },
  isLand(x, z) { return this.land(x, z) > 0.02; },
  quality: 'high',
  landGroup: null, waterGroup: null, landChunks: [], waterChunks: [],
  lowMat: null, highLandMat: null, waterMat: null, uniforms: null,
  build(scene) {
    this.uniforms = {
      uOrigin: { value: new THREE.Vector2() }, uGridOrigin: { value: new THREE.Vector2() }, uCam: { value: new V3() },
      uGrid: { value: PAL.grid }, uLandFill: { value: PAL.landFill }, uLand: { value: PAL.land }, uBg: { value: PAL.bg },
      uFog: { value: new THREE.Vector2(700, 2600) }, uFlash: { value: 0 },
      uTime: { value: 0 }, uStorm: { value: 0 }
    };

    // LOW quality: 1-layer classic water + land (only 1 vnoise on sea pixels, 3 on land pixels!)
    this.lowMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, extensions: { derivatives: true },
      vertexShader: LAND_VS_COMMON.replace('__SEA_Y__', '0.0'),
      fragmentShader: NOISE_GLSL + `
        varying vec3 vP; varying vec4 vNoiseA; varying float vCityN; uniform vec3 uCam;
        uniform vec2 uOrigin, uGridOrigin; uniform vec3 uGrid, uLandFill, uLand, uBg; uniform vec2 uFog; uniform float uFlash;
        float lineAA(float v, float w){ float d = abs(fract(v - 0.5) - 0.5) / max(fwidth(v), 1e-4); return 1.0 - clamp(d - w, 0.0, 1.0); }
        void main(){
          vec2 p = vP.xz + uOrigin;
          vec2 gp = vP.xz + uGridOrigin;
          float land = vNoiseA.x + vnoise(p, 128.0, 5.0) * 0.08;
          float px = length(fwidth(vP.xz));
          float fwL = max(fwidth(land), 1e-5);

          // grid: minor every 40, major every 200 units (seamless across world recenter via uGridOrigin)
          float gMin = max(lineAA(gp.x / 40.0, 0.2), lineAA(gp.y / 40.0, 0.2)) * (1.0 - smoothstep(0.08, 0.3, px / 40.0));
          float gMaj = max(lineAA(gp.x / 200.0, 0.45), lineAA(gp.y / 200.0, 0.45)) * (1.0 - smoothstep(0.08, 0.3, px / 200.0));

          vec3 surf;
          if (land <= -fwL) {
            // Pure sea pixel: skip relief, city, contours & city lots completely
            float shallow = 1.0 - clamp(-land * 10.0, 0.0, 1.0);
            vec3 seaCol = uBg + uGrid * (0.30 + 0.16 * shallow);
            seaCol += uGrid * max(gMin * 0.40, gMaj * 0.78);
            vec2 q = (fract(gp / 16.0) - 0.5) * 16.0;
            float dt = (1.0 - smoothstep(0.6, 1.4, length(q) / max(px, 1e-3))) * (1.0 - smoothstep(0.1, 0.25, px / 16.0));
            surf = seaCol + uGrid * dt * 0.85 * clamp(-land * 25.0, 0.0, 1.0);
          } else {
            float l = max(land, 0.0);
            float mt = vNoiseA.y, pk = vNoiseA.z;
            float r = vNoiseA.w + vnoise(p, 128.0, 8.0) * 0.30 + vnoise(p, 64.0, 9.0) * 0.15;
            float cm = min(1.0, l * 10.0);
            float relief = l * (1.35 + mt * 5.6 + pk * pk * 6.4) + (mt * 1.7 + pk * pk * 3.2) * r * cm;
            float city = vCityN * clamp(land * 30.0, 0.0, 1.0) * clamp((0.2 - land) * 10.0, 0.0, 1.0);

            float elev = clamp(relief / 6.2, 0.0, 1.0);
            vec3 landCol = uLandFill * (0.88 + elev * 1.15);
            vec3 landGrid = mix(uLandFill, uLand, 0.48);
            landCol += landGrid * max(gMin * 0.28, gMaj * 0.55);

            float k = relief * 10.5, idx = mod(floor(k + 0.5), 5.0);
            float c = lineAA(k, 0.15) * (1.0 - smoothstep(0.25, 0.6, fwidth(k))) * smoothstep(0.002, 0.015, land);
            landCol += uLand * c * (idx < 0.5 ? 0.46 : 0.22);

            if (city > 0.001) {
              vec2 ci = floor(p / 8.0), gcp = gp / 8.0, cf = fract(gcp);
              float h = hashU(mod(ci.x, 8192.0), mod(ci.y, 8192.0), 11.0);
              vec2 blk = mod(floor(gcp), 6.0);
              float lot = step(h, city * 0.5) * step(0.5, blk.x) * step(0.5, blk.y) * step(0.18, cf.x) * step(cf.x, 0.82 - h * 0.3) * step(0.15, cf.y) * step(cf.y, 0.85);
              landCol += uLand * lot * (0.14 + h * 0.26) * (1.0 - smoothstep(0.15, 0.5, px / 8.0));
            }

            if (land >= fwL) {
              surf = landCol;
            } else {
              float shallow = 1.0 - clamp(-land * 10.0, 0.0, 1.0);
              vec3 seaCol = uBg + uGrid * (0.30 + 0.16 * shallow) + uGrid * max(gMin * 0.40, gMaj * 0.78);
              float isLand = smoothstep(-fwL, fwL, land);
              surf = mix(seaCol, landCol, isLand);
              float coast = 1.0 - clamp(abs(land) / fwL - 0.7, 0.0, 1.0);
              surf += uLand * coast * 0.85;
            }
          }

          float fog = 1.0 - smoothstep(uFog.x, uFog.y, distance(vP, uCam));
          vec3 skyBg = uBg + vec3(0.45, 0.50, 0.58) * uFlash;
          vec3 litSurf = surf + vec3(0.28, 0.32, 0.38) * uFlash;
          gl_FragColor = vec4(mix(skyBg, litSurf, fog), 1.0);
        }`
    });

    // HIGH quality Layer 2 (rendered AFTER water for Early-Z): Land terrain (only 3 vnoise per land pixel!)
    this.highLandMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, extensions: { derivatives: true },
      vertexShader: LAND_VS_COMMON.replace('__SEA_Y__', 'max(-32.0, -0.35 + land * 140.0)'),
      fragmentShader: NOISE_GLSL + `
        varying vec3 vP; varying vec4 vNoiseA; varying float vCityN; uniform vec3 uCam;
        uniform vec2 uOrigin, uGridOrigin; uniform vec3 uGrid, uLandFill, uLand, uBg; uniform vec2 uFog; uniform float uFlash;
        float lineAA(float v, float w){ float d = abs(fract(v - 0.5) - 0.5) / max(fwidth(v), 1e-4); return 1.0 - clamp(d - w, 0.0, 1.0); }
        void main(){
          // Submerged seabed safety exit (most sea pixels already Early-Z rejected by water pass!)
          if (vP.y < -0.55) {
            gl_FragColor = vec4(uBg, 1.0);
            return;
          }
          vec2 p = vP.xz + uOrigin;
          vec2 gp = vP.xz + uGridOrigin;
          float px = length(fwidth(vP.xz));
          float fwY = max(fwidth(vP.y), 0.08);
          float land = vNoiseA.x + vnoise(p, 128.0, 5.0) * 0.08;
          float l = max(land, 0.0);
          float mt = vNoiseA.y, pk = vNoiseA.z;
          float r = vNoiseA.w + vnoise(p, 128.0, 8.0) * 0.30 + vnoise(p, 64.0, 9.0) * 0.15;
          float cm = min(1.0, l * 10.0);
          float relief = max(l * (1.35 + mt * 5.6 + pk * pk * 6.4) + (mt * 1.7 + pk * pk * 3.2) * r * cm, max(vP.y, 0.0) / 30.0);
          float city = vCityN * clamp(land * 30.0, 0.0, 1.0) * clamp((0.2 - land) * 10.0, 0.0, 1.0);

          float gMin = max(lineAA(gp.x / 40.0, 0.2), lineAA(gp.y / 40.0, 0.2)) * (1.0 - smoothstep(0.08, 0.3, px / 40.0));
          float gMaj = max(lineAA(gp.x / 200.0, 0.45), lineAA(gp.y / 200.0, 0.45)) * (1.0 - smoothstep(0.08, 0.3, px / 200.0));

          float elev = clamp(relief / 6.2, 0.0, 1.0);
          vec3 landCol = uLandFill * (0.88 + elev * 1.15);
          vec3 landGrid = mix(uLandFill, uLand, 0.48);
          landCol += landGrid * max(gMin * 0.28, gMaj * 0.55);

          float k = relief * 10.5, idx = mod(floor(k + 0.5), 5.0);
          float c = lineAA(k, 0.15) * (1.0 - smoothstep(0.25, 0.6, fwidth(k))) * smoothstep(-0.15, 0.35, vP.y);
          landCol += uLand * c * (idx < 0.5 ? 0.46 : 0.22);

          if (city > 0.001) {
            vec2 ci = floor(p / 8.0), gcp = gp / 8.0, cf = fract(gcp);
            float h = hashU(mod(ci.x, 8192.0), mod(ci.y, 8192.0), 11.0);
            vec2 blk = mod(floor(gcp), 6.0);
            float lot = step(h, city * 0.5) * step(0.5, blk.x) * step(0.5, blk.y) * step(0.18, cf.x) * step(cf.x, 0.82 - h * 0.3) * step(0.15, cf.y) * step(cf.y, 0.85);
            landCol += uLand * lot * (0.14 + h * 0.26) * (1.0 - smoothstep(0.15, 0.5, px / 8.0));
          }

          // crisp thin shoreline contour right where land meets sea level (y = 0)
          float shore = 1.0 - smoothstep(0.0, fwY * 1.1 + 0.14, abs(vP.y));
          vec3 surf = landCol + uLand * shore * 0.60;

          float fog = 1.0 - smoothstep(uFog.x, uFog.y, distance(vP, uCam));
          vec3 skyBg = uBg + vec3(0.45, 0.50, 0.58) * uFlash;
          vec3 litSurf = surf + vec3(0.28, 0.32, 0.38) * uFlash;
          gl_FragColor = vec4(mix(skyBg, litSurf, fog), 1.0);
        }`
    });

    // HIGH quality Layer 1 (rendered FIRST for Early-Z): Animated ocean surface (ZERO fragment vnoise!)
    this.waterMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, extensions: { derivatives: true },
      transparent: false, depthTest: true, depthWrite: true,
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
      vertexShader: NOISE_GLSL + `
        varying vec3 vP; varying float vWave; varying float vLand;
        uniform vec2 uOrigin; uniform float uTime;
        void main(){
          vec4 w = modelMatrix * vec4(position, 1.0);
          vec2 p = w.xz + uOrigin;
          float land = landField(p);
          vec2 wp = mod(p, 1024.0);
          float openSea = smoothstep(0.025, 0.11, -land);
          float amp = 0.36 * openSea;
          // Exact integer harmonics of 2*PI/1024 -> 100% seamless across world recentering, constant speed
          float w1 = sin(wp.x * 0.04908739 + wp.y * 0.03681554 + uTime * 1.35);
          float w2 = sin(wp.x * -0.03067962 + wp.y * 0.06135923 + uTime * 1.75);
          float w3 = sin((wp.x + wp.y) * 0.07363108 - uTime * 2.15);
          float wh = w1 * 0.45 + w2 * 0.35 + w3 * 0.20;
          w.y = -0.04 + wh * amp;
          vP = w.xyz; vWave = wh; vLand = land;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        varying vec3 vP; varying float vWave; varying float vLand;
        uniform vec3 uCam; uniform vec2 uOrigin, uGridOrigin;
        uniform vec3 uGrid, uBg; uniform vec2 uFog; uniform float uFlash, uTime;
        float lineAA(float v, float w){ float d = abs(fract(v - 0.5) - 0.5) / max(fwidth(v), 1e-4); return 1.0 - clamp(d - w, 0.0, 1.0); }
        void main(){
          vec2 p = vP.xz + uOrigin;
          vec2 gBase = vP.xz + uGridOrigin;
          vec2 wp = mod(p, 1024.0);
          float px = length(fwidth(vP.xz));
          float openSea = smoothstep(0.0, 0.075, -vLand);
          float shallow = 1.0 - clamp(-vLand * 11.0, 0.0, 1.0);

          // Multi-directional animated surface swells & ripples (constant calm speed, weather-independent)
          float r1 = sin(wp.x * 0.09817477 + wp.y * 0.07363108 + uTime * 1.55);
          float r2 = sin(wp.x * -0.06135923 + wp.y * 0.12271846 - uTime * 1.95);
          float r3 = sin(wp.x * 0.24543693 - wp.y * 0.19634954 + uTime * 2.90);
          float swell = r1 * 0.50 + r2 * 0.35 + r3 * 0.15;

          // Undulating tactical sea grid (40 minor / 200 major) warped smoothly by passing waves
          vec2 warp = vec2(r1 - r2 * 0.7, r2 + r3 * 0.5) * 1.05 * openSea;
          vec2 gp = gBase + warp;
          float gMin = max(lineAA(gp.x / 40.0, 0.20), lineAA(gp.y / 40.0, 0.20)) * (1.0 - smoothstep(0.08, 0.30, px / 40.0));
          float gMaj = max(lineAA(gp.x / 200.0, 0.45), lineAA(gp.y / 200.0, 0.45)) * (1.0 - smoothstep(0.08, 0.30, px / 200.0));

          // Base deep-to-shallow ocean tint modulated by moving wave brightness
          vec3 seaCol = uBg + uGrid * (0.29 + 0.18 * shallow + (vWave * 0.06 + swell * 0.07));
          seaCol += uGrid * max(gMin * 0.42, gMaj * 0.80);

          // Animated tactical sea dots gently pulsing with the swells
          vec2 dp = gBase + warp * 0.45;
          vec2 q = (fract(dp / 16.0) - 0.5) * 16.0;
          float dt = (1.0 - smoothstep(0.6, 1.4, length(q) / max(px, 1e-3))) * (1.0 - smoothstep(0.10, 0.25, px / 16.0));
          seaCol += uGrid * dt * (0.58 + 0.35 * r1) * clamp(-vLand * 25.0, 0.0, 1.0);

          float fog = 1.0 - smoothstep(uFog.x, uFog.y, distance(vP, uCam));
          vec3 skyBg = uBg + vec3(0.45, 0.50, 0.58) * uFlash;
          vec3 litSurf = seaCol + vec3(0.30, 0.35, 0.42) * uFlash;
          gl_FragColor = vec4(mix(skyBg, litSurf, fog), 1.0);
        }`
    });

    // Shared chunk geometries with tight bounding volumes covering full vertex displacement [-34 .. HMAX]
    const halfC = CHUNK_SIZE * 0.5;
    const landGeo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, CHUNK_LAND_CELLS, CHUNK_LAND_CELLS);
    landGeo.rotateX(-Math.PI / 2);
    landGeo.boundingBox = new THREE.Box3(new V3(-halfC, -34, -halfC), new V3(halfC, HMAX + 6, halfC));
    landGeo.boundingSphere = new THREE.Sphere(new V3(0, (HMAX - 28) * 0.5, 0), Math.hypot(halfC, halfC, (HMAX + 40) * 0.5));

    const waterGeo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, CHUNK_WATER_CELLS, CHUNK_WATER_CELLS);
    waterGeo.rotateX(-Math.PI / 2);
    waterGeo.boundingBox = new THREE.Box3(new V3(-halfC, -3, -halfC), new V3(halfC, 3, halfC));
    waterGeo.boundingSphere = new THREE.Sphere(new V3(0, 0, 0), Math.hypot(halfC, halfC, 3));

    this.landGroup = new THREE.Group();
    this.waterGroup = new THREE.Group();
    this.landChunks = [];
    this.waterChunks = [];

    const halfGrid = (CHUNK_N - 1) * 0.5;
    for (let iz = 0; iz < CHUNK_N; iz++) {
      for (let ix = 0; ix < CHUNK_N; ix++) {
        const ox = (ix - halfGrid) * CHUNK_SIZE;
        const oz = (iz - halfGrid) * CHUNK_SIZE;

        const lm = new THREE.Mesh(landGeo, this.highLandMat);
        lm.position.set(ox, 0, oz);
        lm.userData.ix = ix;
        lm.userData.iz = iz;
        lm.renderOrder = -9;
        lm.frustumCulled = true;
        this.landGroup.add(lm);
        this.landChunks.push(lm);

        const wm = new THREE.Mesh(waterGeo, this.waterMat);
        wm.position.set(ox, 0, oz);
        wm.renderOrder = -10;
        wm.frustumCulled = true;
        this.waterGroup.add(wm);
        this.waterChunks.push(wm);
      }
    }

    scene.add(this.waterGroup);
    scene.add(this.landGroup);
    this.setQuality(CFG.graphics);
  },
  setQuality(q) {
    this.quality = q === 'low' ? 'low' : 'high';
    if (!this.landChunks.length) return;
    const isHigh = this.quality === 'high';
    const mat = isHigh ? this.highLandMat : this.lowMat;
    for (const m of this.landChunks) m.material = mat;
    if (this.waterGroup) this.waterGroup.visible = isHigh;
  },
  getChunkDebugInfo(cam) {
    if (!this.landGroup || !this.landChunks.length || !cam) return null;
    cam.updateMatrixWorld();
    _tProjM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    _tFrust.setFromProjectionMatrix(_tProjM);
    const gx = this.landGroup.position.x, gz = this.landGroup.position.z;
    const ox = WORLD.origin.x, oz = WORLD.origin.z;
    const half = CHUNK_SIZE * 0.5;
    const baseSph = this.landChunks[0].geometry.boundingSphere;
    const items = [];
    let drawn = 0, frustum = 0, fog = 0;
    for (const m of this.landChunks) {
      const cx = gx + m.position.x, cz = gz + m.position.z;
      const wx = Math.round((cx + ox) / CHUNK_SIZE);
      const wz = Math.round((cz + oz) / CHUNK_SIZE);
      let status;
      if (!m.visible) {
        status = 'fog';
        fog++;
      } else {
        _tSph.center.set(cx + baseSph.center.x, baseSph.center.y, cz + baseSph.center.z);
        _tSph.radius = baseSph.radius;
        if (_tFrust.intersectsSphere(_tSph)) {
          status = 'drawn';
          drawn++;
        } else {
          status = 'frustum';
          frustum++;
        }
      }
      items.push({
        ix: m.userData.ix, iz: m.userData.iz, wx, wz,
        cx, cz, minX: cx - half, maxX: cx + half, minZ: cz - half, maxZ: cz + half,
        status
      });
    }
    return { n: CHUNK_N, size: CHUNK_SIZE, total: items.length, drawn, frustum, fog, items };
  },
  update(cam, focus) {
    // Lock chunks statically to fixed world-space CHUNK_SIZE (1280) lattice — borders never drift with the aircraft!
    const CS = CHUNK_SIZE, ox = WORLD.origin.x, oz = WORLD.origin.z;
    const gx = Math.round((focus.x + ox) / CS) * CS - ox;
    const gz = Math.round((focus.z + oz) / CS) * CS - oz;
    this.landGroup.position.set(gx, 0, gz);
    this.uniforms.uOrigin.value.set(wrapP(WORLD.origin.x), wrapP(WORLD.origin.z));
    this.uniforms.uGridOrigin.value.set(wrapG(WORLD.origin.x), wrapG(WORLD.origin.z));
    this.uniforms.uCam.value.copy(cam.position);

    const dF = cam.position.distanceTo(focus);
    const far = Math.min(GROUND_STEP * GROUND_CELLS * 0.45, Math.max(1800, cam.position.y * 4 + 1200, dF * 2.5));
    this.uniforms.uFog.value.set(Math.min(far * 0.8, Math.max(far * 0.3, dF * 1.15)), far);

    const maxD = far + CHUNK_HALF_DIAG + 64, maxD2 = maxD * maxD;
    const camX = cam.position.x, camZ = cam.position.z;
    for (const m of this.landChunks) {
      const dx = gx + m.position.x - camX, dz = gz + m.position.z - camZ;
      m.visible = (dx * dx + dz * dz) <= maxD2;
    }

    if (this.quality === 'high' && this.waterGroup) {
      // CHUNK_SIZE (1280) is an exact multiple of water step (64), so water chunks share the same static lattice
      this.waterGroup.position.set(gx, 0, gz);
      this.uniforms.uTime.value = typeof T === 'number' ? T : 0;
      this.uniforms.uStorm.value = 0;
      for (const m of this.waterChunks) {
        const dx = gx + m.position.x - camX, dz = gz + m.position.z - camZ;
        m.visible = (dx * dx + dz * dz) <= maxD2;
      }
    }
  }
};
