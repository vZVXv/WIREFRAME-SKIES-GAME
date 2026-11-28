'use strict';
/* ===== Effects: authentic wireframe trails, dynamic lines, glow points, bursts, triangle missiles, compact gun tracers =====
   Every pool is allocated once and reused; everything is additive vector line art. */

/* ---- Trail: authentic wireframe tactical flight path (dashed telemetry spine + periodic cross-ticks) ---- */
const TRAIL_DT = 0.085, TRAIL_MAX = 600;
class Trail {
  constructor(scene, color) {
    this.pts = new Float32Array(TRAIL_MAX * 3);
    // Up to 2 segments (4 vertices) per sample: dashed spine segment + periodic cross-tick
    this.segPos = new Float32Array(TRAIL_MAX * 12);
    this.segCol = new Float32Array(TRAIL_MAX * 12);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.segPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.segCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.line = new THREE.LineSegments(g, new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending
    }));
    this.line.frustumCulled = false; this.line.renderOrder = 1;
    this.n = 0; this.acc = 0; this.color = new THREE.Color(color); this.len = -1; this.gain = 0.78;
    this.vCount = 0; this.dirty = true;
    scene.add(this.line);
  }
  get max() { return Math.min(TRAIL_MAX, Math.round(CFG.trail / TRAIL_DT)); }
  recolor(color, gain) {
    if (color) this.color.copy(color);
    if (gain != null) this.gain = gain;
    this.len = this.max;
    this.dirty = true;
  }
  reset(p) {
    this.n = 1; this.acc = 0;
    this.pts[0] = p.x; this.pts[1] = p.y; this.pts[2] = p.z;
    this.vCount = 0; this.dirty = true;
    this.sync();
  }
  update(dt, p, visible) {
    const m = this.max;
    if (this.len !== m) this.recolor();
    const vis = visible && m > 1;
    if (vis && !this.line.visible) this.dirty = true;
    this.line.visible = vis;
    this.acc += dt;
    if (this.acc >= TRAIL_DT) {
      this.acc %= TRAIL_DT;
      this.pts.copyWithin(3, 0, (TRAIL_MAX - 1) * 3);
      this.n = Math.min(m, this.n + 1);
      this.dirty = true;
    }
    if (this.n > m) { this.n = m; this.dirty = true; }
    this.pts[0] = p.x; this.pts[1] = p.y; this.pts[2] = p.z;
    if (!vis || this.n <= 1) {
      if (this.vCount > 0) { this.vCount = 0; this.sync(); }
      this.dirty = true;
      return;
    }
    if (this.dirty || this.vCount < 2) {
      this.rebuild();
      this.dirty = false;
    } else {
      // Fast path (~85% of frames): only the head segment attached to the aircraft changes
      const P = this.pts, SP = this.segPos;
      const ax = P[0], ay = P[1], az = P[2];
      SP[0] = ax; SP[1] = ay; SP[2] = az;
      SP[3] = ax + (P[3] - ax) * 0.92; SP[4] = ay + (P[4] - ay) * 0.92; SP[5] = az + (P[5] - az) * 0.92;
      const ap = this.line.geometry.attributes.position;
      ap.needsUpdate = true; ap.updateRange.offset = 0; ap.updateRange.count = 6;
    }
  }
  rebuild() {
    const P = this.pts, SP = this.segPos, SC = this.segCol;
    const n = this.n, m = Math.max(2, this.max);
    const cr = this.color.r, cg = this.color.g, cb = this.color.b, gain = this.gain;
    let vi = 0;

    const pushSeg = (ax, ay, az, bx, by, bz, f0, f1) => {
      const o = vi * 3;
      SP[o] = ax; SP[o + 1] = ay; SP[o + 2] = az;
      SP[o + 3] = bx; SP[o + 4] = by; SP[o + 5] = bz;
      SC[o] = cr * f0; SC[o + 1] = cg * f0; SC[o + 2] = cb * f0;
      SC[o + 3] = cr * f1; SC[o + 4] = cg * f1; SC[o + 5] = cb * f1;
      vi += 2;
    };

    for (let i = 0; i < n - 1; i++) {
      const k0 = i * 3, k1 = k0 + 3;
      const ax = P[k0], ay = P[k0 + 1], az = P[k0 + 2];
      const bx = P[k1], by = P[k1 + 1], bz = P[k1 + 2];
      const f0 = Math.pow(1 - i / m, 1.55) * gain;
      const f1 = Math.pow(1 - (i + 1) / m, 1.55) * gain;
      if (f0 < 0.012) break;

      const dx = bx - ax, dy = by - ay, dz = bz - az;
      const lenSq = dx * dx + dy * dy + dz * dz;
      if (i > 0 && lenSq < 1e-6) continue;

      // Dashed vector flight spine (solid near nozzle, crisp tactical dashes further back)
      const dash = i < 4 ? 0.92 : 0.62;
      pushSeg(ax, ay, az, ax + dx * dash, ay + dy * dash, az + dz * dash, f0, f1 * 0.85);

      // Periodic orthogonal vector telemetry ticks (every 3rd sample)
      if (i > 1 && i % 3 === 0) {
        const hl = Math.hypot(dx, dz);
        let rx, rz;
        if (hl > 1e-4) { rx = -dz / hl; rz = dx / hl; } else { rx = 1; rz = 0; }
        const tw = (1.15 - (i / m) * 0.65);
        const tf = f0 * 0.55;
        pushSeg(ax - rx * tw, ay, az - rz * tw, ax + rx * tw, ay, az + rz * tw, tf, tf);
      }
    }
    this.vCount = vi;
    this.sync();
  }
  sync() {
    const g = this.line.geometry;
    const ap = g.attributes.position, ac = g.attributes.color;
    ap.needsUpdate = true; ap.updateRange.offset = 0; ap.updateRange.count = Math.max(2, this.vCount) * 3;
    ac.needsUpdate = true; ac.updateRange.offset = 0; ac.updateRange.count = Math.max(2, this.vCount) * 3;
    g.setDrawRange(0, this.vCount);
  }
  shift(dx, dz) {
    for (let i = 0; i < TRAIL_MAX * 3; i += 3) { this.pts[i] -= dx; this.pts[i + 2] -= dz; }
    for (let i = 0; i < this.vCount * 3; i += 3) { this.segPos[i] -= dx; this.segPos[i + 2] -= dz; }
    if (this.vCount > 0) this.sync();
  }
}

/* ---- LINES: per-frame glowing line segments (glyphs, altitude lines, poles, cross-outs, tracers, missiles, weather) ---- */
const LINE_W = 1.6;
const LINES = {
  cap: 12000, n: 0, mesh: null,
  build(scene) {
    const N = this.cap, g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    const at = (k, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a.array; };
    this.A = at('iA', 3); this.B = at('iB', 3); this.CA = at('iCA', 3); this.CB = at('iCB', 3); this.W = at('iW', 1);
    g.instanceCount = 0;
    this.uniforms = { uRes: { value: new THREE.Vector2(1, 1) }, uPR: { value: 1 }, uChroma: { value: 0 } };
    const m = new THREE.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 iA, iB, iCA, iCB; attribute float iW; uniform vec2 uRes; uniform float uPR; uniform float uChroma;
        varying vec3 vC; varying float vS, vH, vR;
        void main(){
          mat4 pv = projectionMatrix * viewMatrix;
          vec4 a = pv * vec4(iA, 1.0), b = pv * vec4(iB, 1.0);
          const float NW = 0.05;
          if (a.w < NW && b.w < NW) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          if (a.w < NW) a = mix(a, b, (NW - a.w) / (b.w - a.w));
          if (b.w < NW) b = mix(b, a, (NW - b.w) / (a.w - b.w));
          vec2 sa = a.xy / a.w * uRes, sb = b.xy / b.w * uRes, d = sb - sa;
          d = length(d) > 1e-4 ? normalize(d) : vec2(1.0, 0.0);
          vec2 n = vec2(-d.y, d.x);
          float hw = iW * uPR * 0.5, R0 = hw + (3.0 + iW * 2.0) * uPR, R = R0 + uChroma;
          vec4 p = mix(a, b, position.x);
          vec2 off = n * position.y * R + d * (position.x * 2.0 - 1.0) * hw;
          p.xy += off / uRes * p.w;
          vC = mix(iCA, iCB, position.x); vS = position.y * R; vH = hw; vR = R0;
          gl_Position = p;
        }`,
      fragmentShader: `
        varying vec3 vC; varying float vS, vH, vR; uniform float uChroma;
        void main(){
          if (uChroma > 0.05) {
            float dR = abs(vS - uChroma);
            float dG = abs(vS);
            float dB = abs(vS + uChroma);
            float hR = 1.0 - smoothstep(vH, vR, dR);
            float hG = 1.0 - smoothstep(vH, vR, dG);
            float hB = 1.0 - smoothstep(vH, vR, dB);
            float eR = (1.0 - smoothstep(vH - 0.6, vH + 0.6, dR)) + hR * hR * 0.45;
            float eG = (1.0 - smoothstep(vH - 0.6, vH + 0.6, dG)) + hG * hG * 0.45;
            float eB = (1.0 - smoothstep(vH - 0.6, vH + 0.6, dB)) + hB * hB * 0.45;
            float cm = clamp(uChroma * 0.25, 0.0, 1.0);
            float lum = max(vC.r, max(vC.g, vC.b));
            float rCh = mix(vC.r, max(vC.r, lum * 0.68), cm);
            float bCh = mix(vC.b, max(vC.b, lum * 0.72), cm);
            gl_FragColor = vec4(rCh * eR, vC.g * eG, bCh * eB, 1.0);
          } else {
            float d = abs(vS);
            float core = 1.0 - smoothstep(vH - 0.6, vH + 0.6, d);
            float halo = 1.0 - smoothstep(vH, vR, d); halo *= halo * 0.45;
            gl_FragColor = vec4(vC * (core + halo), 1.0);
          }
        }`
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh);
  },
  begin() { this.n = 0; },
  add(ax, ay, az, bx, by, bz, c, a0, a1, w) {
    if (this.n >= this.cap) return;
    const i = this.n++, j = i * 3; if (a1 == null) a1 = a0;
    this.A[j] = ax; this.A[j + 1] = ay; this.A[j + 2] = az; this.B[j] = bx; this.B[j + 1] = by; this.B[j + 2] = bz;
    this.CA[j] = c.r * a0; this.CA[j + 1] = c.g * a0; this.CA[j + 2] = c.b * a0; this.CB[j] = c.r * a1; this.CB[j + 1] = c.g * a1; this.CB[j + 2] = c.b * a1;
    this.W[i] = w || LINE_W;
  },
  drop(p, c, a, w, grow) {
    const g = TERRAIN.height(p.x, p.z), top = g + (p.y - g) * (grow == null ? 1 : grow);
    this.add(p.x, top, p.z, p.x, g, p.z, c, a * 0.8, a * 0.35, w || 2.2);
    const s = 1.4; this.add(p.x - s, g, p.z, p.x + s, g, p.z, c, a * 0.6, a * 0.6, 1.4); this.add(p.x, g, p.z - s, p.x, g, p.z + s, c, a * 0.6, a * 0.6, 1.4);
  },
  cross(p, r, c, a, w) {
    const R = CAM.right, U = CAM.upv; w = w || 2.6;
    this.add(p.x + (-R.x - U.x) * r, p.y + (-R.y - U.y) * r, p.z + (-R.z - U.z) * r, p.x + (R.x + U.x) * r, p.y + (R.y + U.y) * r, p.z + (R.z + U.z) * r, c, a, a, w);
    this.add(p.x + (-R.x + U.x) * r, p.y + (-R.y + U.y) * r, p.z + (-R.z + U.z) * r, p.x + (R.x - U.x) * r, p.y + (R.y - U.y) * r, p.z + (R.z - U.z) * r, c, a, a, w);
  },
  circle(p, r, c, a, flat, w, n) {
    n = n || 20; const R = flat ? _cx.set(1, 0, 0) : CAM.right, U = flat ? _cz.set(0, 0, 1) : CAM.upv;
    let px = p.x + R.x * r, py = p.y + R.y * r, pz = p.z + R.z * r;
    for (let i = 1; i <= n; i++) {
      const t = i / n * TAU, cs = Math.cos(t) * r, sn = Math.sin(t) * r;
      const x = p.x + R.x * cs + U.x * sn, y = p.y + R.y * cs + U.y * sn, z = p.z + R.z * cs + U.z * sn;
      this.add(px, py, pz, x, y, z, c, a, a, w); px = x; py = y; pz = z;
    }
  },
  end(width, height, pr, chromaPx) {
    const g = this.mesh.geometry; g.instanceCount = this.n;
    this.uniforms.uRes.value.set(width / 2, height / 2); this.uniforms.uPR.value = pr;
    this.uniforms.uChroma.value = chromaPx || 0;
    for (const k of ['iA', 'iB', 'iCA', 'iCB', 'iW']) { const at = g.attributes[k]; at.needsUpdate = true; at.updateRange.offset = 0; at.updateRange.count = Math.max(1, this.n) * at.itemSize; }
  }
};
const _cx = new V3(), _cz = new V3();

/* ---- GLOW: additive glow points — transient particles (sparks, flares) plus per-frame dots ---- */
const GLOW = {
  cap: 900, n: 0, parts: [], pi: 0, PARTS: 500,
  build(scene) {
    this.pos = new Float32Array(this.cap * 3); this.col = new Float32Array(this.cap * 3); this.size = new Float32Array(this.cap);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.uniforms = { uTex: { value: TEX.glow }, uScale: { value: 500 } };
    const m = new THREE.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; uniform float uScale;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vC = color; gl_PointSize = clamp(size * uScale / -mv.z, 1.5, 128.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D uTex; varying vec3 vC; void main(){ vec4 t = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(vC * t.r * t.a, 1.0); }` });
    this.mesh = new THREE.Points(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; scene.add(this.mesh);
    for (let i = 0; i < this.PARTS; i++) this.parts.push({ life: 0, age: 1, p: new V3(), v: new V3(), c: new THREE.Color(), s: 1, drag: 0, grav: 0 });
  },
  spawn(p, o) {
    const q = this.parts[this.pi]; this.pi = (this.pi + 1) % this.PARTS;
    q.p.copy(p); q.v.copy(o.v || UP).multiplyScalar(o.v ? 1 : 0); q.c.copy(o.c || PAL.white); q.s = o.s || 1; q.life = o.life || 1; q.age = 0;
    q.drag = o.drag || 0; q.grav = o.grav || 0; q.a = o.a == null ? 1 : o.a;
  },
  begin() { this.n = 0; },
  dot(p, s, c, a) {
    if (this.n >= this.cap) return;
    const i = this.n++; this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
    this.col[i * 3] = c.r * a; this.col[i * 3 + 1] = c.g * a; this.col[i * 3 + 2] = c.b * a; this.size[i] = s;
  },
  update(dt) {
    for (const q of this.parts) {
      if (q.age >= q.life) continue;
      q.age += dt; q.v.multiplyScalar(Math.max(0, 1 - q.drag * dt)); q.v.y -= q.grav * dt; q.p.addScaledVector(q.v, dt);
    }
  },
  drawParts() { for (const q of this.parts) if (q.age < q.life) this.dot(q.p, q.s, q.c, q.a * (1 - q.age / q.life)); },
  end(camera, height) {
    this.uniforms.uScale.value = height / (2 * Math.tan(camera.fov * DEG / 2));
    const g = this.mesh.geometry, cnt = Math.max(1, this.n);
    g.setDrawRange(0, this.n);
    const ap = g.attributes.position, ac = g.attributes.color, as = g.attributes.size;
    ap.needsUpdate = true; ap.updateRange.offset = 0; ap.updateRange.count = cnt * 3;
    ac.needsUpdate = true; ac.updateRange.offset = 0; ac.updateRange.count = cnt * 3;
    as.needsUpdate = true; as.updateRange.offset = 0; as.updateRange.count = cnt;
  },
  shift(dx, dz) { for (const q of this.parts) { q.p.x -= dx; q.p.z -= dz; } }
};

/* ---- BURSTS: expanding circles (camera-facing in the air, flat on the ground) + sparks ---- */
const BURSTS = {
  pool: [], N: 24,
  build() { for (let i = 0; i < this.N; i++) this.pool.push({ p: new V3(), c: new THREE.Color(), t: 1, life: 1, r: 1, ground: false }); },
  spawn(p, color, r, ground) {
    const b = this.pool.find(x => x.t >= x.life) || this.pool.reduce((a, x) => (x.t / x.life > a.t / a.life ? x : a));
    b.t = 0; b.life = ground ? 1.6 : 1.1; b.r = r; b.ground = ground; b.p.copy(p); b.c.copy(color); b.gy = ground ? TERRAIN.height(p.x, p.z) : 0;
    const n = Math.round(8 + r * 2);
    for (let i = 0; i < n; i++) GLOW.spawn(p, { v: _bv.set(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(rand(4, 14) * r / 3), c: i % 3 ? PAL.flare : color, s: rand(0.6, 1.3), a: 0.8, life: rand(0.4, 1.1), drag: 1.5, grav: ground ? 6 : 2 });
    GLOW.spawn(p, { c: PAL.white, s: r * 2.6, life: 0.3 });
  },
  update(dt) { for (const b of this.pool) if (b.t < b.life) b.t += dt; },
  draw() {
    for (const b of this.pool) {
      if (b.t >= b.life) continue;
      const u = Math.min(1, b.t / b.life), e = 1 - Math.pow(1 - u, 3), a = (1 - u) * 0.9;
      LINES.circle(b.p, b.r * (0.4 + e * 1.6), b.c, a, false, 2, 18);
      if (b.r > 2) LINES.circle(b.p, b.r * (0.2 + e * 0.9), b.c, a * 0.6, false, 1.4, 14);
      if (b.ground) LINES.circle(_bg.set(b.p.x, b.gy + 0.2, b.p.z), b.r * (0.6 + e * 3), b.c, a * 0.8, true, 1.6, 24);
    }
  },
  shift(dx, dz) { for (const b of this.pool) { b.p.x -= dx; b.p.z -= dz; } }
};
const _bg = new V3(), _bv = new V3();

/* ---- MISSILES: realistic launch drop/ignition, booster burnout, drag, gravity arc, PN lead, lofting, seeker gimbal limit & proximity fuse ---- */
const MSL_HIST = 16, MSL_HDT = 0.055;
const _mv = new V3(), _mt = new V3(), _ms = new V3(), _mp = new V3(), _mr = new V3(), _mu = new V3();
const MISSILES = {
  pool: [], N: 60,
  build() {
    for (let i = 0; i < this.N; i++) {
      this.pool.push({
        on: false, p: new V3(), prev: new V3(), d: new V3(), speed: 0, age: 0,
        hist: new Float32Array(MSL_HIST * 3), hn: 0, hacc: 0,
        target: null, hit: false, onHit: null, enemy: false, c: PAL.missile, lock: 0, dying: 0,
        burnTime: 3.2, maxLife: 8.0, accel: 58, drag: 0.0022, grav: 7.5, turnBleed: 0.24,
        dropT: 0, seekerCos: 0.12, proxR: 5.0, minSpeed: 18, loft: 0, lost: false, ignited: false, wid: null, storeScale: 0
      });
    }
  },
  get live() { let k = 0; for (const m of this.pool) if (m.on || m.dying > 0) k++; return k; },
  fire(o) {
    const m = this.pool.find(x => !x.on && x.dying <= 0); if (!m) return null;
    m.on = true; m.p.copy(o.p); m.prev.copy(o.p); m.d.copy(o.d).normalize();
    m.speed = o.speed || 30; m.age = 0; m.target = o.target; m.hit = !!o.hit;
    m.onHit = o.onHit || null; m.gen = o.target ? o.target.gen : undefined;
    m.enemy = !!o.enemy; m.c = o.c || (o.enemy ? PAL.enemy : PAL.missile);
    m.lock = o.lock != null ? o.lock : (o.hit ? 14 : rand(1.2, 2.2));
    m.hn = 1; m.hacc = 0; m.dying = 0;
    m.hist[0] = m.p.x; m.hist[1] = m.p.y; m.hist[2] = m.p.z;
    m.maxSpeed  = o.maxSpeed  != null ? o.maxSpeed  : (o.enemy ? 58 : 82);
    m.turn      = o.turn      != null ? o.turn      : (o.enemy ? 1.8 : 3.6);
    m.scale     = o.scale     || 1;
    // Realistic rocket kinematics parameters (overridable per weapon)
    m.burnTime  = o.burnTime  != null ? o.burnTime  : (o.enemy ? 3.2 : 3.6);
    m.maxLife   = o.maxLife   != null ? o.maxLife   : (o.enemy ? 7.2 : 8.5);
    m.accel     = o.accel     != null ? o.accel     : (o.enemy ? 42 : 62);
    m.drag      = o.drag      != null ? o.drag      : 0.0020;
    m.grav      = o.grav      != null ? o.grav      : 7.8;
    m.turnBleed = o.turnBleed != null ? o.turnBleed : 0.22;
    m.dropT     = o.dropT     != null ? o.dropT     : 0;
    m.seekerCos = o.seekerCos != null ? o.seekerCos : (o.enemy ? 0.20 : 0.05);
    m.proxR     = o.proxR     != null ? o.proxR     : 5.2;
    m.minSpeed  = o.minSpeed  != null ? o.minSpeed  : 17;
    m.loft      = o.loft      != null ? o.loft      : 0;
    m.lost      = false;
    m.ignited   = m.dropT <= 0.01;
    m._coverWing = o.coverWing || 0;
    m.wid = o.wid || null;
    m.storeScale = o.storeScale || 0;
    return m;
  },
  update(dt) {
    for (const m of this.pool) {
      if (!m.on) { if (m.dying > 0) m.dying -= dt; continue; }
      m.age += dt;
      m.prev.copy(m.p);

      // Finite fuel / self-destruct fuse — missiles never fly forever!
      if (m.age >= m.maxLife) { this.detonate(m, false); continue; }

      const dropping = m.age < m.dropT;
      if (!dropping && !m.ignited) {
        m.ignited = true;
        GLOW.spawn(m.p, { c: PAL.flare, s: 2.6 * m.scale, life: 0.22 });
      }
      const burning = !dropping && m.age <= (m.dropT + m.burnTime);

      // 1. Propulsion (booster phase) vs aerodynamic drag (coasting phase)
      if (burning) {
        m.speed = Math.min(m.maxSpeed, m.speed + m.accel * dt);
      } else if (!dropping) {
        // Quadratic air drag after rocket motor burnout
        m.speed = Math.max(6, m.speed - m.drag * m.speed * m.speed * dt);
      }

      // 2. Guidance (Proportional Navigation + optional lofting + seeker gimbal FOV limit)
      const t = m.target;
      const tValid = !!(t && t.alive && t.gen === m.gen);
      const canGuide = !dropping && !m.lost && tValid && m.age < m.lock && m.speed > m.minSpeed * 0.85;
      let pulledAng = 0;

      if (canGuide) {
        const rawDist = m.p.distanceTo(t.pos);
        // Lead intercept point (Proportional Navigation approximation)
        const tti = clamp(rawDist / Math.max(20, m.speed), 0, 2.2);
        _mt.copy(t.pos);
        if (t.vel) _mt.addScaledVector(t.vel, tti * 0.92);

        // Long-range radar / cruise missile high-altitude lofting when far from target
        if (m.loft > 0 && rawDist > 120) {
          _mt.y += Math.min(rawDist * m.loft, 68);
        }

        _mv.subVectors(_mt, m.p);
        const distLead = _mv.length();
        if (distLead > 1e-4) _mv.multiplyScalar(1 / distLead);

        // Seeker gimbal limit: if target breaks cleanly outside seeker cone, missile loses lock & goes ballistic!
        const losDot = m.d.dot(_mp.subVectors(t.pos, m.p).normalize());
        if (m.age > m.dropT + 0.35 && losDot < m.seekerCos) {
          m.lost = true;
          m.hit = false;
          m.lock = m.age;
        } else {
          // Aerodynamic fin authority scales smoothly with airspeed (drops when coasting slowly!)
          const aeroAuth = clamp((m.speed - m.minSpeed * 0.6) / Math.max(18, m.maxSpeed * 0.45), 0.18, 1.15);
          const maxStep = m.turn * aeroAuth * dt;
          const ang = Math.acos(clamp(m.d.dot(_mv), -1, 1));
          if (ang > 1e-4) {
            const frac = Math.min(1, maxStep / ang);
            pulledAng = ang * frac;
            m.d.lerp(_mv, frac).normalize();
            // High-G turns bleed kinetic energy (induced drag)
            m.speed = Math.max(8, m.speed * Math.max(0.7, 1 - pulledAng * m.turnBleed));
          }
        }
      } else if (!dropping) {
        // Ballistic unguided flight (rocket pod / lost lock / motor dead): realistic gravity arc pulls trajectory down!
        if (!tValid || m.age >= m.lock) { m.lost = true; m.hit = false; }
        const gCurve = (m.grav / Math.max(12, m.speed)) * dt;
        m.d.y -= gCurve;
        m.d.normalize();
      } else {
        // Initial rail-drop separation (drops slightly beneath wing before ignition!)
        m.d.y -= (m.grav * 0.85 / Math.max(18, m.speed)) * dt;
        m.d.normalize();
      }

      // Gravity still gently affects coasting guided missiles when energy fades
      if (!burning && !dropping && m.speed < m.maxSpeed * 0.65) {
        m.d.y -= (m.grav * 0.25 / Math.max(12, m.speed)) * dt;
        m.d.normalize();
      }

      // Advance missile position
      m.p.addScaledVector(m.d, m.speed * dt);

      // 3. True closest-point-of-approach proximity fuse check against target (no fake teleport hits!)
      if (tValid && m.hit && !m.lost && m.age > m.dropT + 0.08) {
        const abx = m.p.x - m.prev.x, aby = m.p.y - m.prev.y, abz = m.p.z - m.prev.z;
        const len2 = abx * abx + aby * aby + abz * abz;
        const u = len2 > 1e-6 ? clamp(((t.pos.x - m.prev.x) * abx + (t.pos.y - m.prev.y) * aby + (t.pos.z - m.prev.z) * abz) / len2, 0, 1) : 1;
        const cx = m.prev.x + abx * u - t.pos.x, cy = m.prev.y + aby * u - t.pos.y, cz = m.prev.z + abz * u - t.pos.z;
        const hitR = m.proxR + (t.ty ? t.ty.scale * (t.ty.boss ? 2.4 : 0.9) : 0);
        if (cx * cx + cy * cy + cz * cz <= hitR * hitR) {
          this.detonate(m, true);
          continue;
        }
      }

      // Self-destruct if kinetic energy dies out after burnout or lost lock expired
      if (!burning && !dropping && m.speed <= m.minSpeed) { this.detonate(m, false); continue; }
      if (m.lost && m.age > m.lock + 2.8) { this.detonate(m, false); continue; }

      // Terrain / sea impact
      if (m.p.y < HMAX && m.p.y < TERRAIN.height(m.p.x, m.p.z) + 0.5) {
        this.detonate(m, false);
        continue;
      }

      m.hacc += dt;
      if (m.hacc >= MSL_HDT) {
        m.hacc %= MSL_HDT;
        m.hist.copyWithin(3, 0, (MSL_HIST - 1) * 3);
        m.hn = Math.min(MSL_HIST, m.hn + 1);
      }
      m.hist[0] = m.p.x; m.hist[1] = m.p.y; m.hist[2] = m.p.z;
    }
  },
  draw() {
    const camP = camera.position;
    for (const m of this.pool) {
      if (m.on) {
        const burning = m.age >= m.dropT && m.age <= (m.dropT + m.burnTime);
        this.drawTrail(m, burning ? 1.0 : 0.42);
        const sc = m.scale || 1;
        // Orthonormal basis perpendicular to missile velocity axis m.d
        _mr.crossVectors(m.d, UP);
        if (_mr.lengthSq() < 1e-4) _mr.set(1, 0, 0); else _mr.normalize();
        _mu.crossVectors(_mr, m.d).normalize();

        let bx, by, bz;
        const gKey = m.wid === 'aam4' ? 'aam4_single' : m.wid === 'rktl' ? 'rkt_single' : m.wid;
        const gMsl = (gKey && typeof STORE_GLYPHS !== 'undefined') ? STORE_GLYPHS[gKey] : null;
        if (gMsl) {
          // Exact 3D wireframe missile/rocket model matching what left the pylon!
          const mSc = (m.storeScale || (2.1 * sc));
          drawGlyphProgress(gMsl, m.p, _mr, _mu, m.d, mSc, m.c, 1.0, 1.4, 1);
          const tailOff = 0.44 * mSc;
          bx = m.p.x - m.d.x * tailOff; by = m.p.y - m.d.y * tailOff; bz = m.p.z - m.d.z * tailOff;
        } else {
          // Wireframe triangle billboarded around missile velocity axis m.d (AI/enemy missiles)
          _mv.subVectors(camP, m.p);
          _ms.crossVectors(m.d, _mv);
          if (_ms.lengthSq() < 1e-6) _ms.crossVectors(m.d, UP);
          if (_ms.lengthSq() < 1e-6) _ms.set(1, 0, 0);
          _ms.normalize();
          const Lf = 1.2 * sc, Lb = 0.7 * sc, W = 0.62 * sc;
          const tx = m.p.x + m.d.x * Lf, ty = m.p.y + m.d.y * Lf, tz = m.p.z + m.d.z * Lf;
          bx = m.p.x - m.d.x * Lb; by = m.p.y - m.d.y * Lb; bz = m.p.z - m.d.z * Lb;
          const lx = bx + _ms.x * W, ly = by + _ms.y * W, lz = bz + _ms.z * W;
          const rx = bx - _ms.x * W, ry = by - _ms.y * W, rz = bz - _ms.z * W;
          LINES.add(tx, ty, tz, lx, ly, lz, m.c, 1, 0.9, 1.35);
          LINES.add(tx, ty, tz, rx, ry, rz, m.c, 1, 0.9, 1.35);
          LINES.add(lx, ly, lz, rx, ry, rz, m.c, 0.85, 0.85, 1.1);
        }
        // Aircraft-style 3D wireframe rocket engine exhaust (flickering 4-rib plume + shock diamond rings) while burning!
        if (burning) {
          const burnLeft = (m.dropT + m.burnTime) - m.age;
          const bFade = clamp(burnLeft / 0.28, 0.15, 1.0);
          const flick = 0.84 + Math.sin(T * 68 + m.p.x * 0.3) * 0.16;
          const exLen = (3.4 + (m.speed / Math.max(40, m.maxSpeed)) * 2.2) * sc * flick * bFade;
          const r0 = (gMsl ? 0.24 : 0.34) * sc * (0.75 + 0.25 * bFade);
          const exCol = m.enemy ? PAL.enemy : PAL.flare;

          const tipX = bx - m.d.x * exLen, tipY = by - m.d.y * exLen, tipZ = bz - m.d.z * exLen;
          // 4 longitudinal exhaust cone ribs
          for (let k = 0; k < 4; k++) {
            const a = k * Math.PI * 0.5 + 0.785;
            const ox = (_mr.x * Math.cos(a) + _mu.x * Math.sin(a)) * r0;
            const oy = (_mr.y * Math.cos(a) + _mu.y * Math.sin(a)) * r0;
            const oz = (_mr.z * Math.cos(a) + _mu.z * Math.sin(a)) * r0;
            LINES.add(bx + ox, by + oy, bz + oz, tipX, tipY, tipZ, exCol, 0.94 * bFade, 0.05, 1.35);
          }
          // 3 shock-diamond wireframe rings along the exhaust cone (innermost bright white core)
          const rings = 3;
          for (let rm = 1; rm <= rings; rm++) {
            const f = rm / (rings + 1);
            const rx = lerp(bx, tipX, f), ry = lerp(by, tipY, f), rz = lerp(bz, tipZ, f);
            const rr = r0 * (1 - f * 0.76) * (rm % 2 === 1 ? 1.15 : 0.76);
            const ra = (1 - f) * 0.88 * bFade;
            const rc = rm === 1 ? PAL.white : exCol;
            for (let k = 0; k < 4; k++) {
              const a0 = k * Math.PI * 0.5, a1 = (k + 1) * Math.PI * 0.5;
              const x0 = rx + (_mr.x * Math.cos(a0) + _mu.x * Math.sin(a0)) * rr;
              const y0 = ry + (_mr.y * Math.cos(a0) + _mu.y * Math.sin(a0)) * rr;
              const z0 = rz + (_mr.z * Math.cos(a0) + _mu.z * Math.sin(a0)) * rr;
              const x1 = rx + (_mr.x * Math.cos(a1) + _mu.x * Math.sin(a1)) * rr;
              const y1 = ry + (_mr.y * Math.cos(a1) + _mu.y * Math.sin(a1)) * rr;
              const z1 = rz + (_mr.z * Math.cos(a1) + _mu.z * Math.sin(a1)) * rr;
              LINES.add(x0, y0, z0, x1, y1, z1, rc, ra, ra, 1.0);
            }
          }
        }
      } else if (m.dying > 0) this.drawTrail(m, m.dying / 0.8);
    }
  },
  drawTrail(m, a) {
    const c = m.c, h = m.hist;
    for (let i = 0; i < m.hn - 1; i++) {
      const k = i * 3;
      const f0 = a * 0.62 * (1 - i / MSL_HIST), f1 = a * 0.62 * (1 - (i + 1) / MSL_HIST);
      const ax = h[k], ay = h[k + 1], az = h[k + 2];
      const bx = h[k + 3], by = h[k + 4], bz = h[k + 5];
      LINES.add(ax, ay, az, ax + (bx - ax) * 0.72, ay + (by - ay) * 0.72, az + (bz - az) * 0.72, c, f0, f1, 1.1);
    }
  },
  detonate(m, onTarget) {
    m.on = false; m.dying = 0.8;
    if (onTarget && m.onHit) m.onHit(m);
    else BURSTS.spawn(m.p, m.c, 1.3, m.p.y < HMAX && m.p.y < TERRAIN.height(m.p.x, m.p.z) + 2);
  },
  shift(dx, dz) {
    for (const m of this.pool) {
      m.p.x -= dx; m.p.z -= dz; m.prev.x -= dx; m.prev.z -= dz;
      for (let i = 0; i < MSL_HIST * 3; i += 3) { m.hist[i] -= dx; m.hist[i + 2] -= dz; }
    }
  }
};

/* ---- TRACERS: compact gun bursts (2x smaller) ---- */
const TRACERS = {
  pool: [], N: 160, i: 0,
  build() { for (let k = 0; k < this.N; k++) this.pool.push({ p: new V3(), v: new V3(), life: 0, enemy: false }); },
  spawn(p, v, life, enemy) { const t = this.pool[this.i]; this.i = (this.i + 1) % this.N; t.p.copy(p); t.v.copy(v); t.life = life; t.enemy = enemy; },
  update(dt) {
    for (const t of this.pool) {
      if (t.life <= 0) continue;
      t.life -= dt; t.p.addScaledVector(t.v, dt);
    }
  },
  draw() {
    for (const t of this.pool) {
      if (t.life <= 0) continue;
      LINES.add(t.p.x, t.p.y, t.p.z, t.p.x - t.v.x * 0.017, t.p.y - t.v.y * 0.017, t.p.z - t.v.z * 0.017, t.enemy ? PAL.enemy : PAL.flare, 0.85, 0.1, 0.8);
    }
  },
  shift(dx, dz) { for (const t of this.pool) { t.p.x -= dx; t.p.z -= dz; } }
};

/* ---- FLARES: chaotic, stylized wireframe countermeasure decoys (tumbling 3D spark stars + jagged smoke tails) ---- */
const FLARE_HIST = 6, FLARE_HDT = 0.055;
const _flR = new V3(), _flU = new V3(), _flC = new THREE.Color();
const FLARES = {
  pool: [], N: 90, idx: 0,
  build() {
    this.pool = [];
    for (let i = 0; i < this.N; i++) {
      this.pool.push({
        on: false, p: new V3(), v: new V3(),
        age: 0, life: 1, rot: 0, rotV: 0, tilt: 0, size: 1, seed: 0,
        hist: new Float32Array(FLARE_HIST * 3), hn: 0, hacc: 0
      });
    }
  },
  /* emit 1-2 asymmetric chaotic wireframe countermeasure flares from aircraft pos/dir/up/vel */
  emit(pos, dir, up, vel, sideBias) {
    _flR.crossVectors(dir, up);
    if (_flR.lengthSq() < 1e-4) _flR.set(1, 0, 0); else _flR.normalize();
    _flU.crossVectors(_flR, dir).normalize();
    const count = Math.random() < 0.45 ? 2 : 1;
    for (let k = 0; k < count; k++) {
      const f = this.pool[this.idx]; this.idx = (this.idx + 1) % this.N;
      const side = sideBias != null && k === 0 ? sideBias : (Math.random() < 0.5 ? -1 : 1);
      f.on = true; f.age = 0; f.life = rand(1.15, 2.05);
      f.rot = rand(0, TAU); f.rotV = (Math.random() < 0.5 ? -1 : 1) * rand(8, 16);
      f.tilt = rand(-1.2, 1.2); f.size = rand(0.75, 1.35); f.seed = rand(0, 100);
      f.p.copy(pos)
        .addScaledVector(dir, rand(-2.4, -0.8))
        .addScaledVector(_flR, side * rand(0.6, 1.6))
        .addScaledVector(_flU, rand(-0.7, 0.2));
      // Inherit partial aircraft velocity + chaotic asymmetric ejection cartridge impulse
      f.v.copy(vel || dir).multiplyScalar(vel ? rand(0.45, 0.72) : 10)
        .addScaledVector(dir, rand(-12, -3))
        .addScaledVector(_flR, side * rand(7, 17) + rand(-3, 3))
        .addScaledVector(_flU, rand(-11, 4));
      f.hn = 1; f.hacc = 0;
      f.hist[0] = f.p.x; f.hist[1] = f.p.y; f.hist[2] = f.p.z;
    }
  },
  update(dt) {
    for (const f of this.pool) {
      if (!f.on) continue;
      f.age += dt;
      if (f.age >= f.life) { f.on = false; continue; }
      const drag = Math.max(0, 1 - 1.45 * dt);
      f.v.multiplyScalar(drag);
      f.v.y -= 7.8 * dt;
      // Aerodynamic flutter / chaotic drift as flare tumbles
      const w = f.age * 9.5 + f.seed;
      f.v.x += Math.sin(w) * 6.5 * dt;
      f.v.z += Math.cos(w * 1.17) * 6.5 * dt;
      f.p.addScaledVector(f.v, dt);
      if (f.p.y < HMAX && f.p.y < TERRAIN.height(f.p.x, f.p.z) + 0.3) { f.on = false; continue; }
      f.rot += f.rotV * dt;
      f.hacc += dt;
      if (f.hacc >= FLARE_HDT) {
        f.hacc %= FLARE_HDT;
        f.hist.copyWithin(3, 0, (FLARE_HIST - 1) * 3);
        f.hn = Math.min(FLARE_HIST, f.hn + 1);
      }
      f.hist[0] = f.p.x; f.hist[1] = f.p.y; f.hist[2] = f.p.z;
    }
  },
  draw() {
    const R = CAM.right, U = CAM.upv;
    for (const f of this.pool) {
      if (!f.on) continue;
      const u = f.age / f.life;
      const flick = (Math.floor((T * 28 + f.seed) % 3) === 0 ? 0.65 : 1.0);
      const a = Math.pow(1 - u, 1.35) * flick;
      if (a < 0.03) continue;

      // White-hot on ignition -> PAL.flare -> dimmer ember tail
      _flC.copy(PAL.white).lerp(PAL.flare, clamp(u * 2.2, 0, 1));
      const r = f.size * (1.05 - u * 0.45);

      // 3 tumbling vector spark axes (6-point wireframe star burst)
      const c1 = Math.cos(f.rot) * r, s1 = Math.sin(f.rot) * r;
      const c2 = Math.cos(f.rot + 1.047) * r * 0.85, s2 = Math.sin(f.rot + 1.047) * r * 0.85;
      const c3 = Math.cos(f.rot + 2.094) * r * 0.85, s3 = Math.sin(f.rot + 2.094) * r * 0.85;
      const px = f.p.x, py = f.p.y, pz = f.p.z;

      LINES.add(px - R.x * c1 - U.x * s1, py - R.y * c1 - U.y * s1, pz - R.z * c1 - U.z * s1,
                px + R.x * c1 + U.x * s1, py + R.y * c1 + U.y * s1, pz + R.z * c1 + U.z * s1, _flC, a, a, 1.35);
      LINES.add(px - R.x * c2 - U.x * s2, py - R.y * c2 - U.y * s2, pz - R.z * c2 - U.z * s2,
                px + R.x * c2 + U.x * s2, py + R.y * c2 + U.y * s2, pz + R.z * c2 + U.z * s2, PAL.flare, a * 0.9, a * 0.9, 1.15);
      LINES.add(px - R.x * c3 - U.x * s3, py - R.y * c3 - U.y * s3, pz - R.z * c3 - U.z * s3,
                px + R.x * c3 + U.x * s3, py + R.y * c3 + U.y * s3, pz + R.z * c3 + U.z * s3, PAL.flare, a * 0.85, a * 0.85, 1.1);

      // Crisp small center flash
      GLOW.dot(f.p, 0.95 * (1 - u * 0.5), _flC, a * 0.9);

      // Jagged dashed wireframe smoke tail
      const h = f.hist;
      for (let i = 0; i < f.hn - 1; i++) {
        const k = i * 3;
        const tf0 = a * 0.55 * (1 - i / FLARE_HIST), tf1 = a * 0.55 * (1 - (i + 1) / FLARE_HIST);
        const ax = h[k], ay = h[k + 1], az = h[k + 2];
        const bx = h[k + 3], by = h[k + 4], bz = h[k + 5];
        LINES.add(ax, ay, az, ax + (bx - ax) * 0.68, ay + (by - ay) * 0.68, az + (bz - az) * 0.68, PAL.flare, tf0, tf1, 0.9);
      }
    }
  },
  shift(dx, dz) {
    for (const f of this.pool) {
      f.p.x -= dx; f.p.z -= dz;
      for (let i = 0; i < FLARE_HIST * 3; i += 3) { f.hist[i] -= dx; f.hist[i + 2] -= dz; }
    }
  }
};

/* ---- DEBRIS: 3–5 tumbling 3D wireframe wing/fuselage/hull fragments with short smoky tails on kill ---- */
const DEBRIS_HIST = 8, DEBRIS_HDT = 0.045;
const DEBRIS_SHAPES = {
  // Swept wing section with sheared root & internal spar
  wing: new Float32Array([
    -1.05, 0.0,  0.48,  1.15, 0.0, -0.34,
     1.15, 0.0, -0.34,  0.96, 0.0, -0.68,
     0.96, 0.0, -0.68, -0.88, 0.0, -0.42,
    -0.88, 0.0, -0.42, -1.05, 0.0,  0.48,
    -0.45, 0.0,  0.18,  0.42, 0.0, -0.48,
    -0.96, 0.12, 0.08, -0.88, -0.10, -0.42
  ]),
  // Broken hollow fuselage ring / shell section
  fuselage: new Float32Array([
    -0.48,  0.34,  0.88,  0.48,  0.34,  0.76,
     0.48,  0.34,  0.76,  0.54, -0.32,  0.66,
     0.54, -0.32,  0.66, -0.46, -0.32,  0.82,
    -0.46, -0.32,  0.82, -0.48,  0.34,  0.88,
    -0.48,  0.34,  0.88, -0.38,  0.24, -0.92,
     0.48,  0.34,  0.76,  0.42,  0.22, -0.82,
    -0.38,  0.24, -0.92,  0.42,  0.22, -0.82,
     0.54, -0.32,  0.66,  0.36, -0.24, -0.78
  ]),
  // Snapped vertical tail stabilizer fin
  tail: new Float32Array([
     0.0, -0.48,  0.68,  0.0,  0.88, -0.26,
     0.0,  0.88, -0.26,  0.0,  0.84, -0.72,
     0.0,  0.84, -0.72,  0.0, -0.44, -0.58,
     0.0, -0.44, -0.58,  0.0, -0.48,  0.68,
     0.0,  0.12,  0.16,  0.0,  0.12, -0.62
  ]),
  // Jagged nose / canopy frame chunk
  canopy: new Float32Array([
     0.0,  0.0,   1.12, -0.44,  0.08, -0.58,
     0.0,  0.0,   1.12,  0.44,  0.08, -0.58,
     0.0,  0.0,   1.12,  0.0,   0.46, -0.36,
    -0.44, 0.08, -0.58,  0.0,   0.46, -0.36,
     0.44, 0.08, -0.58,  0.0,   0.46, -0.36,
    -0.44, 0.08, -0.58,  0.44,  0.08, -0.58
  ]),
  // Twisted armor / hull plate (tanks, ships, SAMs)
  plate: new Float32Array([
    -0.86,  0.10,  0.56,  0.82, -0.06,  0.48,
     0.82, -0.06,  0.48,  0.94,  0.08, -0.54,
     0.94,  0.08, -0.54, -0.78, -0.08, -0.62,
    -0.78, -0.08, -0.62, -0.86,  0.10,  0.56,
    -0.86,  0.10,  0.56,  0.94,  0.08, -0.54
  ]),
  // Broken radar / mast / superstructure truss lattice
  truss: new Float32Array([
    -0.34, -0.92, -0.28, -0.18,  0.96, -0.16,
     0.34, -0.92,  0.28,  0.18,  0.96,  0.16,
    -0.34, -0.92, -0.28,  0.34, -0.92,  0.28,
    -0.18,  0.96, -0.16,  0.18,  0.96,  0.16,
    -0.30, -0.45, -0.24,  0.22,  0.32,  0.20,
     0.30, -0.45,  0.24, -0.22,  0.32, -0.20
  ])
};
const _dbC = new THREE.Color(), _dbSmk = new THREE.Color(), _dbSmkGray = new THREE.Color(0x8e9ba8);
const _dbP = new V3(), _dbV = new V3();

const DEBRIS = {
  pool: [], N: 96, idx: 0,
  build() {
    this.pool = [];
    for (let i = 0; i < this.N; i++) {
      this.pool.push({
        on: false, dying: 0, p: new V3(), v: new V3(),
        ax: new V3(0, 1, 0), rx: new V3(1, 0, 0), ry: new V3(0, 1, 0), rz: new V3(0, 0, 1),
        angV: 6, size: 1, age: 0, life: 3, drag: 0.35, grav: 15, bounces: 0,
        shape: DEBRIS_SHAPES.wing, c: new THREE.Color(),
        hist: new Float32Array(DEBRIS_HIST * 3), hn: 0, hacc: 0, seed: 0
      });
    }
  },
  clear() {
    for (const d of this.pool) { d.on = false; d.dying = 0; }
  },
  spawn(pos, vel, color, opts) {
    if (!this.pool.length) return;
    const o = opts || {};
    const kind = o.kind || 'air';
    const isAir = kind === 'air';
    const count = clamp(o.count != null ? o.count : randi(3, 5), 3, 6);
    const baseSize = o.scale != null ? o.scale : 1.15;
    const shapes = isAir
      ? [DEBRIS_SHAPES.wing, DEBRIS_SHAPES.fuselage, DEBRIS_SHAPES.wing, DEBRIS_SHAPES.tail, DEBRIS_SHAPES.canopy]
      : kind === 'sea'
        ? [DEBRIS_SHAPES.plate, DEBRIS_SHAPES.truss, DEBRIS_SHAPES.fuselage, DEBRIS_SHAPES.plate, DEBRIS_SHAPES.wing]
        : [DEBRIS_SHAPES.plate, DEBRIS_SHAPES.truss, DEBRIS_SHAPES.plate, DEBRIS_SHAPES.fuselage, DEBRIS_SHAPES.truss];
    const azBase = rand(0, TAU);

    for (let k = 0; k < count; k++) {
      const d = this.pool[this.idx];
      this.idx = (this.idx + 1) % this.N;
      d.on = true; d.dying = 0; d.age = 0;
      d.life = isAir ? rand(2.5, 4.2) : rand(1.9, 3.3);
      d.shape = shapes[k % shapes.length];
      d.size = baseSize * rand(0.76, 1.32);
      d.c.copy(color || PAL.enemy);
      d.drag = isAir ? rand(0.24, 0.45) : rand(0.18, 0.34);
      d.grav = isAir ? rand(12.5, 16.5) : rand(17.5, 22.0);
      d.bounces = 0;
      d.seed = rand(0, 100);

      // Evenly spread blast directions around full 360° with natural jitter
      const az = azBase + (k / count) * TAU + rand(-0.42, 0.42);
      const outSpd = (isAir ? rand(14, 30) : rand(11, 24)) * clamp(0.75 + baseSize * 0.25, 0.8, 1.65);
      const vyBlast = isAir ? rand(-7, 16) : rand(13, 27);
      d.p.copy(pos).add(_dbP.set(Math.cos(az) * rand(0.6, 1.8), isAir ? rand(-0.8, 1.0) : rand(0.4, 1.6), Math.sin(az) * rand(0.6, 1.8)));
      d.v.set(Math.cos(az) * outSpd, vyBlast, Math.sin(az) * outSpd);
      if (vel) d.v.addScaledVector(vel, isAir ? rand(0.45, 0.68) : 0.35);

      // Random initial 3D orientation basis & tumble spin axis
      d.ax.set(rand(-1, 1), rand(-1, 1), rand(-1, 1));
      if (d.ax.lengthSq() < 1e-4) d.ax.set(0, 1, 0); else d.ax.normalize();
      d.angV = (Math.random() < 0.5 ? -1 : 1) * rand(4.6, 11.2);

      d.rx.set(rand(-1, 1), rand(-1, 1), rand(-1, 1));
      if (d.rx.lengthSq() < 1e-4) d.rx.set(1, 0, 0); else d.rx.normalize();
      d.ry.crossVectors(d.ax, d.rx);
      if (d.ry.lengthSq() < 1e-4) d.ry.set(0, 1, 0); else d.ry.normalize();
      d.rz.crossVectors(d.rx, d.ry).normalize();

      d.hn = 1; d.hacc = 0;
      d.hist[0] = d.p.x; d.hist[1] = d.p.y; d.hist[2] = d.p.z;
    }
  },
  update(dt) {
    for (const d of this.pool) {
      if (!d.on) {
        if (d.dying > 0) d.dying = Math.max(0, d.dying - dt);
        continue;
      }
      d.age += dt;
      if (d.age >= d.life) { d.on = false; d.dying = 0.42; continue; }

      const damp = Math.max(0, 1 - d.drag * dt);
      d.v.multiplyScalar(damp);
      d.v.y -= d.grav * dt;
      // Subtle aerodynamic flutter for flat tumbling wreckage
      const w = d.age * 7.5 + d.seed;
      d.v.x += Math.sin(w) * 2.2 * dt;
      d.v.z += Math.cos(w * 1.13) * 2.2 * dt;
      d.p.addScaledVector(d.v, dt);

      // Rotate fragment's 3D orthonormal basis around spin axis
      const stepA = d.angV * dt;
      d.rx.applyAxisAngle(d.ax, stepA);
      d.ry.applyAxisAngle(d.ax, stepA);
      d.rz.crossVectors(d.rx, d.ry).normalize();

      // Terrain / ocean impact check
      if (d.p.y < HMAX + 4) {
        const gy = TERRAIN.height(d.p.x, d.p.z);
        if (d.p.y <= gy + 0.25) {
          d.p.y = gy + 0.25;
          const isSea = TERRAIN.isSea(d.p.x, d.p.z);
          if (isSea || d.bounces >= 1 || Math.abs(d.v.y) < 5) {
            d.on = false; d.dying = 0.45;
            GLOW.spawn(d.p, { c: isSea ? PAL.white : PAL.flare, s: isSea ? 1.8 : 1.5, life: 0.35, v: _dbV.set(rand(-2, 2), rand(3, 7), rand(-2, 2)) });
            continue;
          }
          d.bounces++;
          d.v.y = Math.abs(d.v.y) * 0.36;
          d.v.x *= 0.55; d.v.z *= 0.55;
          d.angV *= 0.72;
          GLOW.spawn(d.p, { c: PAL.flare, s: 1.4, life: 0.28, v: _dbV.set(rand(-3, 3), rand(2, 6), rand(-3, 3)) });
        }
      }

      d.hacc += dt;
      if (d.hacc >= DEBRIS_HDT) {
        d.hacc %= DEBRIS_HDT;
        d.hist.copyWithin(3, 0, (DEBRIS_HIST - 1) * 3);
        d.hn = Math.min(DEBRIS_HIST, d.hn + 1);
      }
      d.hist[0] = d.p.x; d.hist[1] = d.p.y; d.hist[2] = d.p.z;
    }
  },
  drawTail(d, aScale) {
    const h = d.hist;
    const R = CAM.right, U = CAM.upv;
    for (let i = 0; i < d.hn - 1; i++) {
      const k = i * 3;
      const frac = i / DEBRIS_HIST;
      const f0 = aScale * 0.62 * (1 - frac), f1 = aScale * 0.62 * (1 - (i + 1) / DEBRIS_HIST);
      if (f0 < 0.025) break;
      const ax = h[k], ay = h[k + 1], az = h[k + 2];
      const bx = h[k + 3], by = h[k + 4], bz = h[k + 5];
      _dbSmk.copy(PAL.flare).lerp(_dbSmkGray, clamp(frac * 2.1 + 0.18, 0, 1));
      const dash = i < 2 ? 0.88 : 0.68;
      LINES.add(ax, ay, az, ax + (bx - ax) * dash, ay + (by - ay) * dash, az + (bz - az) * dash, _dbSmk, f0, f1, 1.15 - frac * 0.3);
      // Short wispy smoke puff ticks along the tail
      if (i > 0 && (i & 1) === 1) {
        const w = (0.38 + frac * 0.55) * d.size;
        const wa = f0 * 0.45;
        LINES.add(ax - R.x * w, ay - R.y * w, az - R.z * w, ax + R.x * w, ay + R.y * w, az + R.z * w, _dbSmkGray, wa, wa, 0.9);
      }
    }
  },
  draw() {
    const camP = camera.position;
    for (const d of this.pool) {
      if (!d.on && d.dying <= 0) continue;
      if (d.p.distanceToSquared(camP) > 1550 * 1550) continue;
      if (!d.on) {
        this.drawTail(d, d.dying / 0.45);
        continue;
      }
      const u = d.age / d.life;
      const fade = 1 - smoothstep(0.68, 1.0, u);
      if (fade < 0.02) continue;

      this.drawTail(d, fade);

      // Flash hot white/amber right after explosion, then cool to unit's wireframe color
      _dbC.copy(d.c);
      if (u < 0.26) _dbC.lerp(PAL.flare, (1 - u / 0.26) * 0.75);

      const g = d.shape, sc = d.size;
      const rx = d.rx.x * sc, ry = d.rx.y * sc, rz = d.rx.z * sc;
      const ux = d.ry.x * sc, uy = d.ry.y * sc, uz = d.ry.z * sc;
      const fx = d.rz.x * sc, fy = d.rz.y * sc, fz = d.rz.z * sc;
      const px = d.p.x, py = d.p.y, pz = d.p.z;
      for (let i = 0; i < g.length; i += 6) {
        const x0 = g[i], y0 = g[i + 1], z0 = g[i + 2], x1 = g[i + 3], y1 = g[i + 4], z1 = g[i + 5];
        LINES.add(
          px + rx * x0 + ux * y0 + fx * z0, py + ry * x0 + uy * y0 + fy * z0, pz + rz * x0 + uz * y0 + fz * z0,
          px + rx * x1 + ux * y1 + fx * z1, py + ry * x1 + uy * y1 + fy * z1, pz + rz * x1 + uz * y1 + fz * z1,
          _dbC, fade * 0.96, fade * 0.96, 1.45
        );
      }
      if (u < 0.52) {
        GLOW.dot(d.p, (0.75 + d.size * 0.28) * (1 - u * 1.4), u < 0.18 ? PAL.white : PAL.flare, (1 - u / 0.52) * 0.72);
      }
    }
  },
  shift(dx, dz) {
    for (const d of this.pool) {
      d.p.x -= dx; d.p.z -= dz;
      for (let i = 0; i < DEBRIS_HIST * 3; i += 3) { d.hist[i] -= dx; d.hist[i + 2] -= dz; }
    }
  }
};
