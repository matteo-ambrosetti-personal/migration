// The way between two places: a long strip of sea and land that is built ahead of the bird.
// It answers the same questions as Place (ground, wave, wind, lift), so the same bird can fly in it.
import * as THREE from 'three';
import { Sky, makeWater, waveAt, fbm2, colorGround, groundMat } from '../gfx/terrain.js';
import { BIOMES } from '../data/biomes.js';
import { lin, kit, wind as plantWind, SMALL } from '../gfx/flora.js';
import { clamp, damp, lerp, smooth, noise, rng, TAU, mix } from '../util.js';

const CX = 140, NX = 24, HALF = 640, NZ = 84;
const mat = groundMat();
export class Corridor {
  constructor(scene, leg, o) {
    this.scene = scene;
    this.leg = leg;
    this.len = leg.len;
    this.seed = o.seed;
    this.segs = [];
    let x = 0;
    for (const [k, type, biome] of leg.over) { this.segs.push({ x0: x, x1: x + k * leg.len, type, biome, B: BIOMES[biome] }); x += k * leg.len; }
    this.segs[0].x0 = -600;
    this.segs.at(-1).x1 = leg.len + 1200;
    this.sky = new Sky(scene);
    this.water = makeWater(new THREE.DataTexture(new Uint8Array(4), 1, 1), this.sky.u);
    this.water.material.uniforms.sea.value = 1;
    this.water.material.depthWrite = false;
    scene.add(this.water);
    this.sea = 1;
    this.B = { shape: 'sea' };
    this.T = { cover: [], seed: o.seed };
    this.perches = [];
    this.solids = [];
    this.thermals = [];
    this.wires = [];
    this.bounds = 0;
    this.ceiling = 120;
    this.night = 0;
    this.storm = 0;
    this.rain = 0;
    this.rainKind = 'rain';
    this.gust = new THREE.Vector3();
    this.cells = [];
    this.t = 0;
    this.swell = 1;
    this.chunks = new Map();
    this.tod0 = o.tod;
    this.tod1 = o.tod1;
    this.lane = 0;
    this.calmAt = [];
    this.lanes = this.makeLanes(o.calm || []);
    this.sheet = this.makeStreaks();
    this.update(0, { x: 0, y: 10, z: 0 });
  }
  seg(x) { return this.segs.find((s) => x < s.x1) || this.segs.at(-1); }
  typeH(s, x, z) {
    const sd = this.seed, n = fbm2(x * 0.007, z * 0.007, sd, 4);
    if (s.type === 'sea' || s.type === 'ice') return -24;
    if (s.type === 'coast') return lerp(8 + n * 13, -20, smooth(-46, 46, z + fbm2(x * 0.006, 3, sd + 5, 3) * 90));
    if (s.type === 'desert') { const k = x * 0.8 + z * 0.35 + fbm2(x * 0.005, z * 0.005, sd + 5, 3) * 80, t = (((k % 80) + 80) % 80) / 80; return 5 + (t < 0.7 ? smooth(0, 0.7, t) : 1 - smooth(0.7, 1, t)) * (6 + n * 6) + n * 8; }
    const ridge = 1 - Math.abs(fbm2(x * 0.0042, z * 0.0042, sd + 40, 5)), pass = smooth(20, 260, Math.abs(z - this.pathZ(x)));
    if (s.type === 'mount') return 9 + n * 9 + ridge * ridge * 78 * (0.12 + pass * 0.9);
    if (s.type === 'himalaya') return 26 + n * 10 + ridge * ridge * 210 * (0.1 + pass * 0.95);
    return 8 + n * 14; // land
  }
  height(x, z) {
    const s = this.seg(x), i = this.segs.indexOf(s), h = this.typeH(s, x, z), W = 110, wob = noise(z * 0.013, this.seed) * 46;
    const next = this.segs[i + 1], prev = this.segs[i - 1];
    if (next && x > s.x1 - W) return lerp(h, this.typeH(next, x, z), smooth(s.x1 - W, s.x1 + W, x + wob * (1 - Math.abs(x - s.x1) / W)));
    if (prev && x < s.x0 + W) return lerp(this.typeH(prev, x, z), h, smooth(s.x0 - W, s.x0 + W, x + wob * (1 - Math.abs(x - s.x0) / W)));
    return h;
  }
  /** The road itself: a gentle curve that lanes, rings and mountain passes follow. */
  pathZ(x) { return Math.sin(x * 0.0052 + this.seed) * 58 + Math.sin(x * 0.0021 + 2) * 40; }
  pathY(x) { const s = this.seg(x), hi = s.type === 'himalaya' ? 62 : s.type === 'mount' ? 32 : s.type === 'land' || s.type === 'desert' ? 26 : 12; return hi + Math.sin(x * 0.009 + this.seed * 2) * (hi > 20 ? 5 : 4); }
  ground(x, z) {
    const c = this.chunks.get(Math.floor(x / CX));
    if (!c || Math.abs(z) > HALF - 20) return this.height(x, z);
    if (c.sea) return -24;
    const u = (x - c.x) / CX * NX, q = Math.sign(z) * Math.pow(Math.abs(z) / HALF, 1 / 1.7), v = (q * 0.5 + 0.5) * NZ, i = Math.min(NX - 1, u | 0), j = Math.min(NZ - 1, v | 0), a = u - i, b = v - j, w = NX + 1, k = j * w + i;
    return lerp(lerp(c.h[k], c.h[k + 1], a), lerp(c.h[k + w], c.h[k + w + 1], a), b);
  }
  wave(x, z) { return waveAt(x, z, this.t, this.swell); }
  build(ci) {
    const x0 = ci * CX, c = { x: x0, g: new THREE.Group(), perches: [], solids: [], cover: [], sea: true }, w = NX + 1;
    const zs = Array.from({ length: NZ + 1 }, (_, j) => { const q = (j / NZ) * 2 - 1; return Math.sign(q) * Math.pow(Math.abs(q), 1.7) * HALF; });
    c.h = new Float32Array(w * (NZ + 1));
    for (let j = 0; j <= NZ; j++) for (let i = 0; i < w; i++) { const h = (c.h[j * w + i] = this.height(x0 + (i / NX) * CX, zs[j])); if (h > -23) c.sea = false; }
    if (!c.sea) {
      const pos = new Float32Array(c.h.length * 3), col = new Float32Array(c.h.length * 3), nor = new Float32Array(c.h.length * 3), idx = [], v = new THREE.Vector3();
      for (let j = 0; j <= NZ; j++) for (let i = 0; i < w; i++) {
        const k = j * w + i, x = x0 + (i / NX) * CX, z = zs[j], h = c.h[k], e = 5;
        pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
        const hx = i < NX ? (c.h[k + 1] - h) / (CX / NX) : (this.height(x + e, z) - h) / e, hz = j < NZ ? (c.h[k + w] - h) / (zs[j + 1] - z) : 0;
        v.set(-hx, 1, -hz).normalize();
        nor[k * 3] = v.x; nor[k * 3 + 1] = v.y; nor[k * 3 + 2] = v.z;
        const B = this.landB(x), q = lin(colorGround(B, '', h, 1 - v.y, x, z, this.seed, this.seg(x).type === 'himalaya' ? 62 : this.seg(x).type === 'mount' ? 74 : 1e9));
        col[k * 3] = q.r; col[k * 3 + 1] = q.g; col[k * 3 + 2] = q.b;
        if (i < NX && j < NZ) idx.push(k, k + w, k + 1, k + 1, k + w, k + w + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setIndex(idx);
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      c.g.add(m);
      this.plants(c, x0);
    } else if (this.seg(x0 + CX / 2).type === 'ice') this.ice(c, x0);
    this.scene.add(c.g);
    this.chunks.set(ci, c);
    this.collect();
  }
  landB(x) { const s = this.seg(x); if (s.B.shape !== 'sea') return s.B; const i = this.segs.indexOf(s); return (this.segs[i + 1] || this.segs[i - 1] || s).B; }
  scatter(c, kind, color, spots, far) {
    const k = kit(kind, color, 0, far), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    for (const q of k.parts) {
      const m = new THREE.InstancedMesh(q.geo, q.mat, spots.length);
      m.frustumCulled = false;
      spots.forEach(([x, y, z, s, a], i) => m.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, a), new THREE.Vector3(s, s, s))));
      c.g.add(m);
    }
    for (const [x, y, z, s, a] of spots) {
      if (k.r) c.solids.push({ x, z, r: k.r * s * 0.55, top: y + (k.perches.at(-1)?.[1] ?? 4) * s, kind });
      if (Math.abs(z - this.pathZ(x)) < 200) for (const [px, py, pz, pr] of k.perches) c.perches.push({ x: x + (px * Math.cos(a) + pz * Math.sin(a)) * s, y: y + py * s, z: z + (-px * Math.sin(a) + pz * Math.cos(a)) * s, r: pr * s, kind });
    }
  }
  plants(c, x0) {
    const r = rng(this.seed * 13 + Math.round(x0)), B = this.landB(x0 + CX / 2);
    for (const [kind, per, color] of B.plants) {
      if ((SMALL.has(kind) && kind !== 'bush' && kind !== 'rock') || kind === 'reeds' || kind === 'pylon') continue;
      const spots = [], n = Math.round(per * (SMALL.has(kind) ? 5 : 15));
      for (let i = 0; i < n * 3 && spots.length < n; i++) {
        const x = x0 + r() * CX, z = (r() * 2 - 1) * (r() < 0.6 ? 210 : 560), h = this.height(x, z);
        if (h < 1 || h > 48 || Math.abs(this.height(x + 3, z) - h) > 2.4) continue;
        spots.push([x, h - 0.2, z, 0.9 + r() * 0.7, r() * TAU]);
      }
      if (spots.length) this.scatter(c, kind, color, spots, 1);
    }
  }
  ice(c, x0) {
    const r = rng(this.seed * 7 + Math.round(x0)), a = [], b = [];
    for (let i = 0; i < 16; i++) (i < 13 ? a : b).push([x0 + r() * CX, 0, (r() * 2 - 1) * 260, 0.8 + r() * 1.2, r() * TAU]);
    this.scatter(c, 'floe', undefined, a, 0);
    this.scatter(c, 'berg', undefined, b, 0);
  }
  /** A row of pylons with wires across the way. */
  addWires(x) {
    const g = new THREE.Group(), pts = [], zc = this.pathZ(x), k = kit('pylon', undefined, 0);
    const towers = [];
    for (let i = -4; i <= 4; i++) { const z = zc + i * 46, y = Math.max(0, this.height(x, z)); towers.push([x, y, z]); for (const q of k.parts) { const m = new THREE.Mesh(q.geo, q.mat); m.position.set(x, y, z); m.rotation.y = Math.PI / 2; g.add(m); } }
    const lines = [];
    for (let i = 0; i < towers.length - 1; i++) for (const [h, off] of [[13, -3.2], [13, 3.2], [10.8, -3.8], [10.8, 3.8]]) {
      const A = towers[i], B = towers[i + 1];
      for (let s = 0; s < 10; s++) { const p = (t) => [x + off, lerp(A[1], B[1], t) + h - Math.sin(t * Math.PI) * 1.8, lerp(A[2], B[2], t)]; pts.push(...p(s / 10), ...p((s + 1) / 10)); }
      lines.push({ x: x + off, h, a: A, b: B });
    }
    const L = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: '#262e33' }));
    g.add(L);
    this.scene.add(g);
    this.wires.push({ x, g, lines });
  }
  wireHit(P) {
    for (const w of this.wires) if (Math.abs(P.x - w.x) < 5) for (const l of w.lines) {
      if (Math.abs(P.x - l.x) > 0.75) continue;
      const t = (P.z - l.a[2]) / (l.b[2] - l.a[2]);
      if (t < 0 || t > 1) continue;
      if (Math.abs(P.y - (lerp(l.a[1], l.b[1], t) + l.h - Math.sin(t * Math.PI) * 1.8)) < 0.55) return true;
    }
    return false;
  }
  // ---- wind lanes: rivers of moving air
  makeLanes(calm) {
    const L = [];
    for (let x = 90; x < this.len - 90;) {
      const l = 190 + ((x * 7) % 90);
      if (!calm.some((c) => x < c + 230 && x + l > c)) L.push({ a: x, b: x + l, dz: Math.sin(x * 1.7) * 24, dy: Math.sin(x * 2.3) * 4 });
      x += l + 70;
    }
    return L;
  }
  laneAt(l, x) { return { z: this.pathZ(x) + l.dz, y: Math.max(this.pathY(x) + l.dy, 6) }; }
  inLane(p) {
    for (const l of this.lanes) if (p.x > l.a && p.x < l.b) { const q = this.laneAt(l, p.x); const d = Math.hypot(p.z - q.z, (p.y - q.y) * 0.9); return clamp((10.5 - d) / 4); }
    return 0;
  }
  makeStreaks() {
    const n = 170, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(4.6, 0.055), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, fog: false }), n);
    m.frustumCulled = false;
    m.renderOrder = 4;
    this.scene.add(m);
    const r = rng(5);
    this.st = Array.from({ length: n }, () => ({ u: r(), a: r() * TAU, d: Math.sqrt(r()) * 8, v: 0.7 + r() * 0.6 }));
    return m;
  }
  // ---- storms
  addCell(x, side) {
    const z = this.pathZ(x) + side * 26, g = new THREE.Group(), r = rng(x | 0);
    // Heaped cloud: dark and flat below, brighter towards the top
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: true, uniforms: { f: { value: this.scene.fog.color }, night: this.sky.u.night }, vertexShader: 'varying vec3 n; varying vec3 w; varying vec3 v; void main(){ n = normalize(mat3(modelMatrix) * normal); vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; v = normalize(cameraPosition - w); gl_Position = projectionMatrix * viewMatrix * q; }', fragmentShader: `uniform vec3 f; uniform float night; varying vec3 n, w, v; void main(){ float t = smoothstep(62., 112., w.y + n.y * 12.); vec3 c = mix(vec3(.075,.095,.12), vec3(.5,.55,.6), t * (.45 + .55 * max(n.y, 0.))) * mix(1., .16, night); float d = distance(w, cameraPosition); c = mix(c, f, smoothstep(150., 900., d) * .75); float e = smoothstep(.0, .55, abs(dot(n, v))); gl_FragColor = vec4(c, e * .96);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    for (let i = 0; i < 58; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 52, b = new THREE.Mesh(BLOB, m), s = 9 + r() * 13; b.position.set(x + Math.cos(a) * d, 70 + r() * 34 * (1 - d / 62), z + Math.sin(a) * d); b.scale.set(s, s * 0.72, s); g.add(b); }
    const veil = new THREE.Mesh(new THREE.CylinderGeometry(44, 34, 76, 40, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: this.cellT ??= { value: 0 }, night: this.sky.u.night }, vertexShader: 'varying vec2 u; varying vec3 n, v; void main(){ u = uv; vec4 q = modelMatrix * vec4(position, 1.); n = normalize(mat3(modelMatrix) * normal); v = normalize(cameraPosition - q.xyz); gl_Position = projectionMatrix * viewMatrix * q; }', fragmentShader: `uniform float t, night; varying vec2 u; varying vec3 n, v; float h(float x){ return fract(sin(x * 91.7) * 4375.5); } void main(){ float c = u.x * 150., s = mix(h(floor(c)), h(floor(c) + 1.), smoothstep(0., 1., fract(c))), r = .55 + .45 * sin(u.y * 9. + t * 7. + s * 20.); float e = smoothstep(.0, .75, abs(dot(n, v))); gl_FragColor = vec4(vec3(.27, .34, .4) * mix(1., .2, night), e * (.3 + s * .22 * r) * smoothstep(0., .12, u.y));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }));
    veil.position.set(x, 37, z);
    veil.renderOrder = 3;
    g.add(veil);
    this.scene.add(g);
    this.cells.push({ x, z, r: 40, g });
  }
  wind(p) {
    const g = this.gust, k = this.storm * 6.5;
    g.set(0, 0, 0);
    if (this.lane) { const l = this.lanes.find((q) => p.x > q.a && p.x < q.b); if (l) { const q = this.laneAt(l, p.x); g.set(this.lane * 7 * (this.laneK || 1), (q.y - p.y) * 0.22 * this.lane, (q.z - p.z) * 0.22 * this.lane); } }
    if (k > 0.1) { g.x += noise(this.t * 0.9, 1) * k - k * 0.5; g.y += noise(this.t * 1.4, 2) * k * 0.6; g.z += noise(this.t * 0.8, 3) * k; }
    // The road pulls gently, so that nobody gets lost
    const off = p.z - this.pathZ(p.x);
    if (Math.abs(off) > 120) g.z -= Math.sign(off) * (Math.abs(off) - 120) * 0.12;
    if (p.x < -30) g.x += (-30 - p.x) * 0.3;
    return g;
  }
  lift(p) { let l = 0; for (const h of this.thermals) { const d = Math.hypot(p.x - h.x, p.z - h.z); if (d < h.r && p.y < h.top) l = Math.max(l, h.k * clamp((1 - d / h.r) * 2.2) * clamp((h.top - p.y) / 10)); } return l; }
  underCover() { return false; }
  collect() {
    const all = [...this.chunks.values()];
    this.perches = all.flatMap((c) => c.perches);
    this.solids = all.flatMap((c) => c.solids);
  }
  update(dt, P) {
    this.t += dt;
    const c0 = Math.floor(P.x / CX);
    // Build a piece ahead each frame; keep a little behind
    let made = 0;
    for (let c = c0 - 1; c <= c0 + 8; c++) if (!this.chunks.has(c) && (made++ < 1 || dt === 0)) this.build(c);
    for (const [k, c] of this.chunks) if (k < c0 - 2 || k > c0 + 10) { c.g.removeFromParent(); c.g.traverse((m) => { if (m.isInstancedMesh) m.dispose(); else m.geometry?.dispose(); }); this.chunks.delete(k); this.collect(); }
    const s = this.seg(P.x), next = this.segs[this.segs.indexOf(s) + 1], b = next ? smooth(s.x1 - 260, s.x1 + 40, P.x) : 0, k = clamp(P.x / this.len);
    this.lane = this.inLane(P);
    if (this.cellT) this.cellT.value = this.t;
    let st = 0;
    for (const c of this.cells) st = Math.max(st, smooth(c.r + 12, c.r - 14, Math.hypot(P.x - c.x, P.z - c.z)));
    this.storm = damp(this.storm, st, 1.5, dt);
    this.rain = this.storm;
    if ((this.lt = (this.lt || 0) - dt) < 0) {
      this.lt = 0.25;
      const sk = s.B.sky.map((q, i) => (next ? mix(q, next.B.sky[i], b) : q));
      this.sky.set({ ...s.B, sky: sk, shape: 'sea', mist: 0 }, (this.tod0 + (this.tod1 - this.tod0) * k) % 1, { cloud: this.storm * 0.9, far: 1250, haze: this.storm * 0.5 });
      this.night = this.sky.L.night;
      const u = this.water.material.uniforms, wc = (q) => (q.B.shape === 'dry' ? '#3f7f96' : q.B.water);
      u.col.value.copy(lin(next ? mix(wc(s), wc(next), b) : wc(s)));
      u.fogC.value.copy(this.scene.fog.color);
      u.fogR.value.set(this.scene.fog.near, this.scene.fog.far);
      this.swell = lerp(s.B.swell ?? 0.9, next?.B.swell ?? 0.9, b);
      u.swell.value = this.swell;
      this.sheet.material.opacity = 0.55 - this.night * 0.25;
    }
    plantWind.force.value = 0.8;
    plantWind.time.value = this.t;
    this.sky.update(this.t, P);
    this.water.position.set(Math.round(P.x / 8) * 8, 0, Math.round(P.z / 8) * 8);
    // Streaks flow through the lane ahead
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), sp = 340;
    for (let i = 0; i < this.st.length; i++) {
      const q = this.st[i], x = P.x - 50 + ((q.u * sp + this.t * 19 * q.v - P.x) % sp + sp) % sp;
      const l = this.lanes.find((e) => x > e.a && x < e.b);
      if (!l) { M.makeScale(0, 0, 0); this.sheet.setMatrixAt(i, M); continue; }
      const c = this.laneAt(l, x), c2 = this.laneAt(l, Math.min(l.b, x + 4)), fade = clamp(Math.min(x - l.a, l.b - x) / 20);
      E.set(q.a, Math.atan2(-(c2.z - c.z), 4), Math.atan2(c2.y - c.y, 4), 'YZX');
      this.sheet.setMatrixAt(i, M.compose(V.set(x, c.y + Math.sin(q.a) * q.d * 0.8, c.z + Math.cos(q.a) * q.d), Q.setFromEuler(E), S.setScalar(fade)));
    }
    this.sheet.instanceMatrix.needsUpdate = true;
  }
  light() {}
  dispose() {
    for (const c of this.chunks.values()) { c.g.removeFromParent(); c.g.traverse((m) => { if (m.isInstancedMesh) m.dispose(); else m.geometry?.dispose(); }); }
    for (const w of [...this.wires, ...this.cells]) w.g.removeFromParent();
    this.sheet.removeFromParent();
    this.scene.remove(this.sky.mesh, this.sky.hemi, this.sky.sun, this.sky.sun.target, this.water);
    this.sky.sun.shadow.map?.dispose();
  }
}
const BLOB = new THREE.SphereGeometry(1, 12, 9);
