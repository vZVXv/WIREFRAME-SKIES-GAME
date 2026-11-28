'use strict';
/* ===== World origin, terrain fields, dual-quality chunked single-pass ground & animated ocean shaders =====
   7x7 frustum-culled & fog-culled static world chunks eliminate off-screen vertices; smooth low-frequency noise octaves
   (256..4096) are evaluated once per vertex and interpolated across triangles, cutting land fragment noise from 11 to 3
   octaves (and sea from 5 to 1).
   HIGH ('high'): unified single-pass mesh combining land relief, pixel-exact anti-aliased shorelines & 3D animated ocean
   waves/ripples — physically eliminates water/seabed Z-fighting & dark coastal bands at any altitude (0..10 000 m)
   while cutting terrain draw calls in half!
   LOW  ('low'):  1-layer classic static water + land (single opaque pass; skips wave animation & sea relief noise). */
const GROUND_STEP = 32, GROUND_CELLS = 240, WATER_CELLS = 120, CHUNK_N = 7;
const CHUNK_LAND_CELLS = 40;                       // 40 cells * 32 = 1280 units per static world chunk
const CHUNK_SIZE = GROUND_STEP * CHUNK_LAND_CELLS; // 1280 units
const CHUNK_HALF_DIAG = Math.SQRT2 * CHUNK_SIZE * 0.5;
const _tFrust = new THREE.Frustum(), _tProjM = new THREE.Matrix4(), _tSph = new THREE.Sphere();
const GRID_P = 1200; // LCM(40, 200, 16, 48): exact period for sea/land grids, sea dots & city blocks
const wrapG = v => ((v % GRID_P) + GRID_P) % GRID_P;

const RECENTER = 1500, RECENTER_STEP = 64; // multiple of both GROUND_STEP (32) and grid steps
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

const LAND_VS_LOW = NOISE_GLSL + `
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
    w.y = land > 0.0 ? relV * ${HSCALE.toFixed(1)} : 0.0;
    vP = w.xyz;
    vNoiseA = vec4(landLo, mt, pk, r512);
    vCityN = cityN;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const LAND_VS_HIGH = NOISE_GLSL + `
  varying vec3 vP;
  varying vec4 vNoiseA;
  varying float vCityN;
  varying float vWave;
  uniform vec2 uOrigin;
  uniform float uTime;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    vec2 p = w.xz + uOrigin;
    float big = vnoise(p, 4096.0, 1.0);
    float landLo = vnoise(p, 1024.0, 2.0) * 0.5 + vnoise(p, 512.0, 3.0) * 0.27 + vnoise(p, 256.0, 4.0) * 0.15 - 0.5 + (big - 0.5) * 0.5;
    float land = landLo + vnoise(p, 128.0, 5.0) * 0.08;
    float mt = 0.0, pk = 0.0, r512 = 0.0, cityN = 0.0, relV = 0.0, waveV = 0.0;
    if (land > -0.18) {
      mt = clamp((mountField(p) - 0.40) / 0.35, 0.0, 1.0);
      pk = clamp((vnoise(p, 1024.0, 12.0) - 0.48) / 0.38, 0.0, 1.0);
      r512 = vnoise(p, 512.0, 7.0) * 0.55;
      cityN = clamp((vnoise(p, 512.0, 10.0) - 0.62) / 0.12, 0.0, 1.0);
    }
    if (land > 0.0) {
      float rV = r512 + vnoise(p, 128.0, 8.0) * 0.30 + vnoise(p, 64.0, 9.0) * 0.15;
      float cm = min(1.0, land * 10.0);
      relV = land * (1.35 + mt * 5.6 + pk * pk * 6.4) + (mt * 1.7 + pk * pk * 3.2) * rV * cm;
      w.y = relV * ${HSCALE.toFixed(1)};
    } else {
      // Seamless 3D animated ocean waves that taper smoothly to y = 0 right at the coastline
      vec2 wp = mod(p, 1024.0);
      float openSea = smoothstep(0.015, 0.10, -land);
      float w1 = sin(wp.x * 0.04908739 + wp.y * 0.03681554 + uTime * 1.35);
      float w2 = sin(wp.x * -0.03067962 + wp.y * 0.06135923 + uTime * 1.75);
      float w3 = sin((wp.x + wp.y) * 0.07363108 - uTime * 2.15);
      float wh = w1 * 0.45 + w2 * 0.35 + w3 * 0.20;
      w.y = wh * (0.36 * openSea);
      waveV = wh * openSea;
    }
    vP = w.xyz;
    vNoiseA = vec4(landLo, mt, pk, r512);
    vCityN = cityN;
    vWave = waveV;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const TERRAIN = {
  land(x, z) { return landField(WORLD.wx(x), WORLD.wz(z)); },
  height(x, z) { const wx = WORLD.wx(x), wz = WORLD.wz(z); return heightField(wx, wz, landField(wx, wz)); },
  isSea(x, z) { return this.land(x, z) < -0.04; },
  isLand(x, z) { return this.land(x, z) > 0.02; },
  quality: 'high',
  landGroup: null, landChunks: [],
  lowMat: null, highMat: null, uniforms: null,
  build(scene) {
    this.uniforms = {
      uOrigin: { value: new THREE.Vector2() }, uGridOrigin: { value: new THREE.Vector2() }, uCam: { value: new V3() },
      uGrid: { value: PAL.grid }, uLandFill: { value: PAL.landFill }, uLand: { value: PAL.land }, uBg: { value: PAL.bg },
      uFog: { value: new THREE.Vector2(700, 2600) }, uFlash: { value: 0 },
      uTime: { value: 0 }, uStorm: { value: 0 }, uChroma: { value: 0 }
    };

    // LOW quality: 1-layer classic static water + land (only 1 vnoise on sea pixels, 3 on land pixels)
    this.lowMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, extensions: { derivatives: true },
      vertexShader: LAND_VS_LOW,
      fragmentShader: NOISE_GLSL + `
        varying vec3 vP; varying vec4 vNoiseA; varying float vCityN; uniform vec3 uCam;
        uniform vec2 uOrigin, uGridOrigin; uniform vec3 uGrid, uLandFill, uLand, uBg; uniform vec2 uFog; uniform float uFlash, uChroma;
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
          if (uChroma > 0.05) {
            vec2 chOff = dFdx(gp) * (uChroma * 1.8);
            float gFade = 1.0 - smoothstep(0.08, 0.30, px / 40.0);
            float rG = max(lineAA((gp.x + chOff.x) / 40.0, 0.20), lineAA((gp.y + chOff.y) / 40.0, 0.20)) * gFade;
            float bG = max(lineAA((gp.x - chOff.x) / 40.0, 0.20), lineAA((gp.y - chOff.y) / 40.0, 0.20)) * gFade;
            float cK = clamp(uChroma * 0.14, 0.0, 0.75);
            litSurf.r += rG * cK * 0.45;
            litSurf.b += bG * cK * 0.55;
          }
          gl_FragColor = vec4(mix(skyBg, litSurf, fog), 1.0);
        }`
    });

    // HIGH quality: unified single-pass land + animated ocean swells/ripples (zero Z-fighting at any altitude!)
    this.highMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, extensions: { derivatives: true },
      vertexShader: LAND_VS_HIGH,
      fragmentShader: NOISE_GLSL + `
        varying vec3 vP; varying vec4 vNoiseA; varying float vCityN; varying float vWave;
        uniform vec3 uCam; uniform vec2 uOrigin, uGridOrigin;
        uniform vec3 uGrid, uLandFill, uLand, uBg; uniform vec2 uFog; uniform float uFlash, uTime, uChroma;
        float lineAA(float v, float w){ float d = abs(fract(v - 0.5) - 0.5) / max(fwidth(v), 1e-4); return 1.0 - clamp(d - w, 0.0, 1.0); }
        void main(){
          vec2 p = vP.xz + uOrigin;
          vec2 gp = vP.xz + uGridOrigin;
          vec2 wp = mod(p, 1024.0);
          float land = vNoiseA.x + vnoise(p, 128.0, 5.0) * 0.08;
          float px = length(fwidth(vP.xz));
          float fwL = max(fwidth(land), 1e-5);

          // Multi-directional animated surface swells & wave-warped sea grid (evaluated uniformly for clean fwidth AA!)
          float openSea = smoothstep(0.0, 0.075, -land);
          float r1 = sin(wp.x * 0.09817477 + wp.y * 0.07363108 + uTime * 1.55);
          float r2 = sin(wp.x * -0.06135923 + wp.y * 0.12271846 - uTime * 1.95);
          float r3 = sin(wp.x * 0.24543693 - wp.y * 0.19634954 + uTime * 2.90);
          float swell = r1 * 0.50 + r2 * 0.35 + r3 * 0.15;

          // On land openSea == 0.0 -> warp == vec2(0.0) -> gpw == gp (crisp unwarped land grid!)
          vec2 warp = vec2(r1 - r2 * 0.7, r2 + r3 * 0.5) * 1.05 * openSea;
          vec2 gpw = gp + warp;
          float gMin = max(lineAA(gpw.x / 40.0, 0.20), lineAA(gpw.y / 40.0, 0.20)) * (1.0 - smoothstep(0.08, 0.30, px / 40.0));
          float gMaj = max(lineAA(gpw.x / 200.0, 0.45), lineAA(gpw.y / 200.0, 0.45)) * (1.0 - smoothstep(0.08, 0.30, px / 200.0));

          vec3 surf;
          if (land <= -fwL) {
            // Pure animated ocean pixel: skips all land relief, contours & city noise
            float shallow = 1.0 - clamp(-land * 11.0, 0.0, 1.0);
            vec3 seaCol = uBg + uGrid * (0.29 + 0.18 * shallow + (vWave * 0.06 + swell * 0.07));
            seaCol += uGrid * max(gMin * 0.42, gMaj * 0.80);
            vec2 dp = gp + warp * 0.45;
            vec2 q = (fract(dp / 16.0) - 0.5) * 16.0;
            float dt = (1.0 - smoothstep(0.6, 1.4, length(q) / max(px, 1e-3))) * (1.0 - smoothstep(0.10, 0.25, px / 16.0));
            surf = seaCol + uGrid * dt * (0.58 + 0.35 * r1) * clamp(-land * 25.0, 0.0, 1.0);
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
              // Seamless anti-aliased shoreline contour where animated ocean meets land (zero flicker / zero black fringe!)
              float shallow = 1.0 - clamp(-land * 11.0, 0.0, 1.0);
              vec3 seaCol = uBg + uGrid * (0.29 + 0.18 * shallow + (vWave * 0.06 + swell * 0.07));
              seaCol += uGrid * max(gMin * 0.42, gMaj * 0.80);
              float isLand = smoothstep(-fwL, fwL, land);
              surf = mix(seaCol, landCol, isLand);
              float coast = 1.0 - clamp(abs(land) / fwL - 0.65, 0.0, 1.0);
              surf += uLand * coast * 0.82;
            }
          }

          float fog = 1.0 - smoothstep(uFog.x, uFog.y, distance(vP, uCam));
          vec3 skyBg = uBg + vec3(0.45, 0.50, 0.58) * uFlash;
          vec3 litSurf = surf + vec3(0.28, 0.32, 0.38) * uFlash;
          if (uChroma > 0.05) {
            vec2 chOff = dFdx(gpw) * (uChroma * 1.8);
            float gFade = 1.0 - smoothstep(0.08, 0.30, px / 40.0);
            float rG = max(lineAA((gpw.x + chOff.x) / 40.0, 0.20), lineAA((gpw.y + chOff.y) / 40.0, 0.20)) * gFade;
            float bG = max(lineAA((gpw.x - chOff.x) / 40.0, 0.20), lineAA((gpw.y - chOff.y) / 40.0, 0.20)) * gFade;
            float cK = clamp(uChroma * 0.14, 0.0, 0.75);
            litSurf.r += rG * cK * 0.45;
            litSurf.b += bG * cK * 0.55;
          }
          gl_FragColor = vec4(mix(skyBg, litSurf, fog), 1.0);
        }`
    });

    // Shared chunk geometry with tight bounding volume covering full vertex displacement [-2 .. HMAX + 6]
    const halfC = CHUNK_SIZE * 0.5;
    const landGeo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, CHUNK_LAND_CELLS, CHUNK_LAND_CELLS);
    landGeo.rotateX(-Math.PI / 2);
    landGeo.boundingBox = new THREE.Box3(new V3(-halfC, -2, -halfC), new V3(halfC, HMAX + 6, halfC));
    landGeo.boundingSphere = new THREE.Sphere(new V3(0, (HMAX + 4) * 0.5, 0), Math.hypot(halfC, halfC, (HMAX + 8) * 0.5));

    this.landGroup = new THREE.Group();
    this.landChunks = [];

    const halfGrid = (CHUNK_N - 1) * 0.5;
    for (let iz = 0; iz < CHUNK_N; iz++) {
      for (let ix = 0; ix < CHUNK_N; ix++) {
        const ox = (ix - halfGrid) * CHUNK_SIZE;
        const oz = (iz - halfGrid) * CHUNK_SIZE;

        const lm = new THREE.Mesh(landGeo, this.highMat);
        lm.position.set(ox, 0, oz);
        lm.userData.ix = ix;
        lm.userData.iz = iz;
        lm.renderOrder = -10;
        lm.frustumCulled = true;
        this.landGroup.add(lm);
        this.landChunks.push(lm);
      }
    }

    scene.add(this.landGroup);
    this.setQuality(CFG.graphics);
  },
  setQuality(q) {
    this.quality = q === 'low' ? 'low' : 'high';
    if (!this.landChunks.length) return;
    const mat = this.quality === 'high' ? this.highMat : this.lowMat;
    for (const m of this.landChunks) m.material = mat;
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

    if (this.quality === 'high') {
      this.uniforms.uTime.value = typeof T === 'number' ? T : 0;
      this.uniforms.uStorm.value = 0;
    }

    const maxD = far + CHUNK_HALF_DIAG + 64, maxD2 = maxD * maxD;
    const camX = cam.position.x, camZ = cam.position.z;
    for (const m of this.landChunks) {
      const dx = gx + m.position.x - camX, dz = gz + m.position.z - camZ;
      m.visible = (dx * dx + dz * dz) <= maxD2;
    }
  }
};
