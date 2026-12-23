// A bird as a 3D model, built from the same "look" that drives the field-guide drawings.
// The body is a tube with painted plumage; every flight feather is its own blade.
// Shapes are recomputed on the CPU each frame from the pose, which keeps joints seamless.
import * as THREE from 'three';
import { spine, plumage, RINGS } from '../render/bird.js';
import { clamp, lerp, shade, mix, rgb, TAU, hash } from '../util.js';

export const UNIT = 0.01; // one look unit in world units
const SEG = 16;
const toLin = (c) => new THREE.Color().setRGB(...rgb(c).map((v) => v / 255), THREE.SRGBColorSpace);
const texCache = new Map();

function bodyTexture(L) {
  if (texCache.has(L)) return texCache.get(L);
  const w = 512, h = 256, c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const pts = [];
  for (let i = 0; i <= RINGS; i++) pts.push([(i / RINGS) * w, -h / 2, h / 2, 0, 1]);
  const S = { pts, th: w * 0.6, H: h * 0.4, hr: 10 };
  // Marks are specified in look units; scale strokes to the texture.
  const k = w / (L.body[0] + L.neck[0] + L.head * 2) / 1.4;
  const LL = { ...L, marks: (L.marks || []).map((m) => (m.streaks ? { ...m, w: (m.w ?? 1.2) * k } : m)) };
  plumage(g, S, LL, L.seed || 1, { w, h });
  // Small overlapping feather edges, finer toward the head
  for (let row = 0; row < 26; row++)
    for (let i = 0; i < 46; i++) {
      const u = i / 46 + (row % 2) / 92, x = u * w, y = (row / 26) * h;
      const s = lerp(9, 4, u);
      g.strokeStyle = hash(i + row * 50, 3) < 0.5 ? 'rgba(12,18,34,.1)' : 'rgba(255,252,240,.1)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(x, y, s, Math.PI * 0.62, Math.PI * 1.38);
      g.stroke();
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  texCache.set(L, t);
  return t;
}

/** Feathers show one colour from above and another from below. */
let featherMat;
function featherMaterial() {
  if (featherMat) return featherMat;
  featherMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 0.82, metalness: 0 });
  featherMat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 under; varying vec3 vUnder;').replace('#include <color_vertex>', '#include <color_vertex>\nvUnder = under;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vUnder;').replace('#include <color_fragment>', 'diffuseColor.rgb *= gl_FrontFacing ? vColor.rgb : vUnder;')
      // Light whichever side faces the viewer, whatever the winding of that wing
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); if (dot(normal, vViewPosition) < 0.) normal = -normal; vec3 nonPerturbedNormal = normal;');
  };
  return featherMat;
}

let fluffTex;
function fluffTexture() {
  if (fluffTex) return fluffTex;
  const n = 128, d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) d[i * 4 + 3] = d[i * 4] = hash(i, 77) * 255;
  fluffTex = new THREE.DataTexture(d, n, n);
  fluffTex.wrapS = fluffTex.wrapT = THREE.RepeatWrapping;
  fluffTex.minFilter = THREE.LinearFilter;
  fluffTex.magFilter = THREE.LinearFilter;
  fluffTex.needsUpdate = true;
  return fluffTex;
}

const ROWS = 6; // points along a feather
class Feathers {
  constructor(count, armRings) {
    this.n = count;
    const verts = count * ROWS * 2 + armRings * 9;
    this.pos = new Float32Array(verts * 3);
    this.nor = new Float32Array(verts * 3);
    this.col = new Float32Array(verts * 3);
    this.und = new Float32Array(verts * 3);
    const idx = [];
    for (let f = 0; f < count; f++)
      for (let r = 0; r < ROWS - 1; r++) {
        const a = (f * ROWS + r) * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    this.armBase = count * ROWS * 2;
    this.armRings = armRings;
    const per = armRings / 2;
    for (let s = 0; s < 2; s++)
      for (let r = 0; r < per - 1; r++)
        for (let k = 0; k < 8; k++) {
          const a = this.armBase + (s * per + r) * 9 + k;
          s === 0 ? idx.push(a, a + 9, a + 1, a + 1, a + 9, a + 10) : idx.push(a, a + 1, a + 9, a + 1, a + 10, a + 9);
        }
    this.geo = new THREE.BufferGeometry();
    for (const [k, v] of [['position', this.pos], ['normal', this.nor], ['color', this.col], ['under', this.und]]) this.geo.setAttribute(k, new THREE.BufferAttribute(v, 3));
    for (const k of ['position', 'normal']) this.geo.attributes[k].setUsage(THREE.DynamicDrawUsage);
    this.geo.setIndex(idx);
  }
  paint(f, side, colorAt) {
    for (let r = 0; r < ROWS; r++) {
      const [up, un] = colorAt(r / (ROWS - 1));
      const a = toLin(up), b = toLin(un);
      for (let s = 0; s < 2; s++) {
        const i = ((f * ROWS + r) * 2 + s) * 3, vane = s ? 0.93 : 1.05;
        const [top, bot] = side > 0 ? [b, a] : [a, b]; // winding flips between the sides
        this.col[i] = top.r * vane; this.col[i + 1] = top.g * vane; this.col[i + 2] = top.b * vane;
        this.und[i] = bot.r * vane; this.und[i + 1] = bot.g * vane; this.und[i + 2] = bot.b * vane;
      }
    }
  }
  /** base, tip, width vector, normal; curve bends the blade along the normal */
  set(f, bx, by, bz, tx, ty, tz, wx, wy, wz, nx, ny, nz, bend = 0) {
    for (let r = 0; r < ROWS; r++) {
      const t = r / (ROWS - 1);
      const w = t > 0.93 ? 0.16 : 0.55 + Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62) * 0.55 - (t > 0.75 ? (t - 0.75) * 1.7 : 0);
      const k = bend * t * t;
      const x = lerp(bx, tx, t) + nx * k, y = lerp(by, ty, t) + ny * k, z = lerp(bz, tz, t) + nz * k;
      for (let s = 0; s < 2; s++) {
        const i = ((f * ROWS + r) * 2 + s) * 3, d = s ? w : -w;
        this.pos[i] = x + wx * d; this.pos[i + 1] = y + wy * d; this.pos[i + 2] = z + wz * d;
        this.nor[i] = nx + wx * d * 0.12; this.nor[i + 1] = ny + wy * d * 0.12; this.nor[i + 2] = nz + wz * d * 0.12;
      }
    }
  }
}

function tube(path, radii, seg = 7, color, tipColor, tipFrom = 1) {
  // Small static tube used for bills and toes. path: [[x,y,z]], radii: [[rx, ry]]
  const pos = [], idx = [], col = [], n = path.length;
  const a = toLin(color), b = toLin(tipColor || color);
  for (let i = 0; i < n; i++)
    for (let k = 0; k <= seg; k++) {
      const t = (k / seg) * TAU;
      pos.push(path[i][0], path[i][1] + Math.sin(t) * radii[i][1], path[i][2] + Math.cos(t) * radii[i][0]);
      const c = i / (n - 1) >= tipFrom ? b : a;
      col.push(c.r, c.g, c.b);
    }
  for (let i = 0; i < n - 1; i++)
    for (let k = 0; k < seg; k++) {
      const q = i * (seg + 1) + k;
      idx.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const hornMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide });
const eyeMat = new THREE.MeshStandardMaterial({ color: '#07070a', roughness: 0.08 });
const flat = (c, r = 0.7) => new THREE.MeshStandardMaterial({ color: toLin(c), roughness: r });
const glint = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const sphere = new THREE.SphereGeometry(1, 14, 10);
const limbGeo = new THREE.CylinderGeometry(1, 1, 1, 7, 1);
limbGeo.translate(0, -0.5, 0);
const thighGeo = new THREE.CylinderGeometry(1, 0.32, 1, 9, 1);
thighGeo.translate(0, -0.5, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DOWN = V(0, -1, 0);

export class BirdModel {
  /** opts.shadow: cast shadows. opts.ring: colour of the leg ring. */
  constructor(L, opts = {}) {
    this.L = L;
    this.group = new THREE.Group();
    this.inner = new THREE.Group(); // carries pitch and roll
    this.inner.scale.setScalar(UNIT * (opts.scale || 1));
    this.group.add(this.inner);
    this.stand = 0;
    const W = L.wing;

    // Body
    const nv = (RINGS + 1) * (SEG + 1);
    this.bpos = new Float32Array(nv * 3);
    this.bnor = new Float32Array(nv * 3);
    const uvs = new Float32Array(nv * 2), idx = [];
    for (let i = 0; i <= RINGS; i++)
      for (let k = 0; k <= SEG; k++) {
        const q = i * (SEG + 1) + k;
        uvs[q * 2] = clamp(i / RINGS, 0.004, 0.996);
        uvs[q * 2 + 1] = 0.5 + Math.sin((k / SEG) * TAU) * 0.497;
        if (i < RINGS && k < SEG) idx.push(q, q + SEG + 1, q + 1, q + 1, q + SEG + 1, q + SEG + 2);
      }
    const bg = (this.bodyGeo = new THREE.BufferGeometry());
    bg.setAttribute('position', new THREE.BufferAttribute(this.bpos, 3).setUsage(THREE.DynamicDrawUsage));
    bg.setAttribute('normal', new THREE.BufferAttribute(this.bnor, 3).setUsage(THREE.DynamicDrawUsage));
    bg.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    bg.setIndex(idx);
    const tex = bodyTexture(L);
    const bodyMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.86 });
    this.body = new THREE.Mesh(bg, bodyMat);
    this.inner.add(this.body);
    if (L.fluff && !opts.far) {
      const N = 7;
      for (let i = 1; i <= N; i++) {
        const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, alphaTest: 0.5 });
        m.onBeforeCompile = (s) => {
          s.uniforms.fl = { value: fluffTexture() };
          s.uniforms.lv = { value: i / N };
          s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float lv;').replace('#include <begin_vertex>', `vec3 transformed = position + normal * lv * ${(L.body[1] * 0.13).toFixed(2)} + vec3(-lv*lv*${(L.body[1] * 0.07).toFixed(2)}, -lv*lv*1.2, 0.);`);
          s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D fl; uniform float lv;').replace('#include <map_fragment>', '#include <map_fragment>\nfloat fu = texture2D(fl, vMapUv * vec2(1.3, 1.7)).r; diffuseColor.a = fu > lv * .92 + .06 ? 1. : 0.; diffuseColor.rgb *= .78 + lv * .36;');
        };
        m.customProgramCacheKey = () => 'fluff' + L.body[1].toFixed(2);
        this.inner.add(new THREE.Mesh(bg, m));
      }
    }

    // Feathers: wings, tail
    this.nP = L.chick ? 0 : W.nPri ?? 10;
    this.nS = L.chick ? 0 : W.nSec ?? 10;
    this.nC = L.chick ? 0 : this.nS + 6; // greater coverts
    this.nT = L.tail.n ?? 7;
    if (L.tail.shape !== 'long' && !L.chick) this.nT = Math.max(this.nT, 8);
    const per = this.nP + this.nS + this.nC;
    this.F = new Feathers(per * 2 + this.nT, L.chick ? 10 : 20);
    this.per = per;
    this.paintFeathers();
    this.feathers = new THREE.Mesh(this.F.geo, featherMaterial());
    this.inner.add(this.feathers);

    // Bill: upper and lower halves on a hinge
    const B = L.bill, half = (sgn, len, dep, hook) => {
      const path = [], rad = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8, bow = (B.curve || 0) * len * t * t * 0.62;
        const drop = hook && sgn > 0 ? -dep * 0.8 * Math.pow(t, 3.2) : 0;
        const r = Math.pow(1 - t, hook ? 0.55 : 0.7);
        path.push([len * t * (hook ? 1 - 0.1 * t * t : 1), bow + drop + sgn * dep * 0.24 * r, 0]);
        rad.push([dep * (hook ? 0.46 : 0.42) * r + 0.12, dep * (sgn > 0 ? 0.36 : 0.24) * r + 0.1]);
      }
      return tube(path, rad, 8, sgn > 0 ? B.color : B.lower || shade(B.color, -0.12), B.tip?.[0], B.tip ? 1 - B.tip[1] : 1.1);
    };
    this.bill = new THREE.Group();
    this.upper = new THREE.Mesh(half(1, B.len, B.depth, B.hook), hornMat);
    this.lower = new THREE.Mesh(half(-1, B.len * (B.hook ? 0.8 : 0.97), B.depth, false), hornMat);
    this.bill.add(this.upper, this.lower);
    if (B.cere) {
      const m = new THREE.Mesh(sphere, flat(B.cere));
      m.scale.set(B.depth * 0.36, B.depth * 0.42, B.depth * 0.5);
      m.position.set(B.len * 0.06, B.depth * 0.18, 0);
      this.bill.add(m);
    }
    this.mouth = new THREE.Mesh(sphere, flat(B.mouth || '#c8503c'));
    this.mouth.scale.set(B.len * 0.34, B.depth * 0.5, B.depth * 0.4);
    this.mouth.visible = false;
    this.bill.add(this.mouth);
    this.carry = new THREE.Group(); // what the bird holds in its bill
    this.bill.add(this.carry);
    this.inner.add(this.bill);

    // Eyes
    this.eyes = [];
    const E = L.eye;
    for (const s of [1, -1]) {
      const e = new THREE.Group();
      const add = (mat, sx, sy, sz, x = 0, y = 0, z = 0) => {
        const m = new THREE.Mesh(sphere, mat);
        m.scale.set(sx, sy, sz);
        m.position.set(x, y, z);
        e.add(m);
        return m;
      };
      const r = E.r * 1.08;
      if (E.disc) add(flat(E.disc, 0.95), r * 2.1, r * 2.2, r * 0.45, 0, 0, -r * 0.5);
      if (E.ring) add(flat(E.ring), r * 1.42, r * 1.42, r * 0.5);
      if (E.iris) add(flat(E.iris, 0.2), r * 1.08, r * 1.08, r * 0.72);
      add(eyeMat, r * (E.iris ? 0.66 : 1), r * (E.iris ? 0.66 : 1), r * 0.8, 0, 0, E.iris ? r * 0.1 : 0);
      add(glint, r * 0.2, r * 0.2, r * 0.14, r * 0.3, r * 0.36, r * 0.74);
      this.lids = this.lids || [];
      const lid = add(flat(shade(L.colors.head || L.colors.back, -0.15), 0.9), r * 1.22, r * 1.22, r * 0.95);
      lid.visible = false;
      this.lids.push(lid);
      e.userData.s = s;
      this.eyes.push(e);
      this.inner.add(e);
    }
    // Head ornaments
    this.orn = new THREE.Group();
    const cone = (h, w, c, x, y, z, ax, az) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(w, h, 6), flat(c, 0.9));
      m.geometry.translate(0, h / 2, 0);
      m.position.set(x, y, z);
      m.rotation.set(ax, 0, az);
      this.orn.add(m);
    };
    const hr = L.head;
    if (L.tufts) for (const s of [1, -1]) cone(hr * 0.85, hr * 0.24, L.tufts, -hr * 0.05, hr * 0.62, s * hr * 0.48, s * 0.42, 0.12);
    if (opts.crown) for (let i = 0; i < 16; i++) cone(hr * 1.5, 0.35, '#d8a93a', -hr * 0.3, hr * 0.7, 0, Math.sin(i * 2.4) * 0.6, 0.35 + Math.cos(i * 2.4) * 0.5);
    if (opts.crest) for (let i = 0; i < 6; i++) cone(hr * (1.3 - Math.abs(i - 2.2) * 0.12), hr * 0.12, i % 2 ? '#d69a6a' : '#c98a58', hr * (0.45 - i * 0.24), hr * 0.72, 0, 0, 0.1 + i * 0.26);
    this.inner.add(this.orn);

    // Legs
    const G = L.legs;
    this.legs = [];
    const legMat = flat(G.color, 0.6), thighMat = flat(shade(G.thigh || L.colors.belly, -0.04), 0.9);
    for (const s of [1, -1]) {
      const o = { s, thigh: new THREE.Mesh(thighGeo, thighMat), shank: new THREE.Mesh(limbGeo, legMat), foot: new THREE.Group() };
      const tl = G.toe ?? G.len * 0.32;
      for (const [a, l] of [[0, 1], [0.55, 0.88], [-0.55, 0.88], [Math.PI, 0.45]]) {
        const m = new THREE.Mesh(limbGeo, legMat);
        m.scale.set(G.w * 0.34, tl * l, G.w * 0.34);
        m.rotation.set(0, -a, Math.PI / 2 - 0.1, 'YXZ');
        o.foot.add(m);
        if (G.talon) {
          const c = new THREE.Mesh(new THREE.ConeGeometry(G.w * 0.34, 4, 6), flat('#17181d', 0.3));
          c.position.set(Math.cos(a) * tl * l, 0.2, -Math.sin(a) * tl * l);
          c.rotation.set(0, -a, -2.3, 'YXZ');
          o.foot.add(c);
        }
      }
      if (G.web) {
        const g = new THREE.BufferGeometry(), c = Math.cos(0.55) * 0.86, z = Math.sin(0.55) * 0.86;
        g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.4, 0, tl, 0.2, 0, tl * c, 0.2, tl * z, 0, 0.4, 0, tl * c, 0.2, -tl * z, tl, 0.2, 0], 3));
        g.computeVertexNormals();
        const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: toLin(G.color), side: THREE.DoubleSide, roughness: 0.7 }));
        o.foot.add(m);
      }
      if (opts.ring && s > 0) {
        o.ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10), new THREE.MeshStandardMaterial({ color: opts.ring, roughness: 0.3 }));
        this.inner.add(o.ring);
      }
      this.legs.push(o);
      this.inner.add(o.thigh, o.shank, o.foot);
    }
    this.group.traverse((m) => {
      if (m.isMesh) {
        m.frustumCulled = false;
        m.castShadow = opts.shadow ?? false;
      }
    });
    this.pose({});
  }

  paintFeathers() {
    const L = this.L, W = L.wing, F = this.F, T = L.tail;
    const up = W.colors.up, un = W.colors.under;
    for (const side of [1, -1]) {
      const o = side > 0 ? 0 : this.per;
      for (let i = 0; i < this.nP; i++) {
        const t = i / (this.nP - 1), k = (i % 2) * 0.05;
        F.paint(o + i, side, (r) => {
          const tip = r > 1 - (W.colors.tipLen ?? 0.35) && t >= (W.colors.tipFrom ?? 0);
          const bar = (c, b) => (b && Math.round(r * 5) % 2 ? mix(c, b, 0.45) : c);
          return [shade(tip && up.tip ? up.tip : bar(up.pri, up.barring), k), shade(tip && un.tip ? un.tip : bar(un.pri, un.barring), k)];
        });
      }
      for (let i = 0; i < this.nS; i++)
        F.paint(o + this.nP + i, side, (r) => {
          const bar = (c, b) => (b && Math.round(r * 5) % 2 ? mix(c, b, 0.45) : c);
          return [r > 0.85 && up.edge ? up.edge : shade(bar(up.sec, up.barring), (i % 2) * 0.05), r > 0.85 && un.edge ? un.edge : bar(un.sec, un.barring)];
        });
      for (let i = 0; i < this.nC; i++)
        F.paint(o + this.nP + this.nS + i, side, (r) => {
          const c = up.gcov || up.cov;
          return [r > 0.72 && up.scallop ? mix(c, up.scallop, 0.7) : shade(c, (i % 2) * 0.05 - (r > 0.8 ? 0.06 : 0)), un.wrist && Math.abs(i - this.nS) < 2 ? un.wrist : un.gcov || un.cov];
        });
    }
    for (let i = 0; i < this.nT; i++) {
      const e = Math.abs((i / (this.nT - 1)) * 2 - 1);
      F.paint(this.per * 2 + i, -1, (r) => {
        let c = T.outer && e > 0.7 ? T.outer : shade(T.color, (i % 2) * -0.06);
        if (T.bars && Math.round(r * 5) % 2 && r > 0.2) c = mix(c, T.bars[0], 0.8);
        if (T.band && r >= T.band[1] - 0.05 && r <= T.band[2] + 0.02) c = T.band[0];
        if (T.rump && r < 0.25) c = T.rump;
        return [c, shade(c, 0.12)];
      });
    }
    // Arm: the thick leading part of the wing, covered in small feathers
    const half = F.armRings / 2;
    for (let s = 0; s < 2; s++)
      for (let r = 0; r < half; r++)
        for (let k = 0; k < 9; k++) {
          const i = (F.armBase + (s * half + r) * 9 + k) * 3, v = Math.sin((k / 8) * TAU);
          let c = v > -0.15 ? shade(up.cov, 0.03 + (r % 2) * 0.05) : un.cov;
          if (up.bar && v > 0.2 && k >= 1 && k <= 2) c = up.bar;
          if (L.chick) c = shade(L.colors.back, -0.06);
          const q = toLin(c);
          for (const a of [F.col, F.und]) {
            a[i] = q.r; a[i + 1] = q.g; a[i + 2] = q.b;
          }
        }
    for (const k of ['color', 'under']) F.geo.attributes[k].needsUpdate = true;
  }

  /**
   * p: open, beat, lag, up, amp, fold, stand, gape, head, look (head turn), neck, stretch, crouch, bodyPitch,
   *    walk, walking, strike, fan, tail, blink, dangle, footY
   */
  pose(p) {
    const L = this.L, S = spine(L, p), open = L.chick ? 0 : p.open ?? 1;
    this.S = S;
    const wf = L.width ?? 0.92;
    const turn = p.look || 0;
    const H = S.head;
    const ct = Math.cos(turn), st = Math.sin(turn);
    // The head and front of the neck swing around a vertical axis through the neck.
    const neckAt = S.pts[Math.round(RINGS * 0.66)];
    const twist = (x, z, u) => {
      const k = clamp((u - 0.62) / 0.2);
      if (!k || !turn) return [x, z];
      const a = turn * k, dx = x - neckAt[0];
      return [neckAt[0] + dx * Math.cos(a) - z * Math.sin(a), dx * Math.sin(a) + z * Math.cos(a)];
    };
    const P = this.bpos, M = this.bnor;
    for (let i = 0; i <= RINGS; i++) {
      const [x, y, r, nx, ny] = S.pts[i], u = i / RINGS;
      const w = wf * (u > 0.8 ? lerp(1, 0.92, (u - 0.8) * 5) : 1) * (u < 0.1 ? 1.3 : 1);
      const rr = i === RINGS || i === 0 ? r * 0.3 : r;
      const p0 = S.pts[Math.max(0, i - 1)], p1 = S.pts[Math.min(RINGS, i + 1)];
      const dr = (p1[2] - p0[2]) / (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1);
      for (let k = 0; k <= SEG; k++) {
        const t = (k / SEG) * TAU, s = Math.sin(t), c = Math.cos(t), q = (i * (SEG + 1) + k) * 3;
        const X = x + nx * s * rr, Z = c * rr * w;
        const T = twist(X, Z, u);
        P[q] = T[0]; P[q + 1] = y + ny * s * rr; P[q + 2] = T[1];
        // Normal leans along the body where it tapers
        let a = nx * s - ny * -dr * -1 * 0.9, b = ny * s, d = c / w;
        a = nx * s - dr * ny * 0.9;
        b = ny * s + dr * nx * 0.9;
        const l = Math.hypot(a, b, d) || 1;
        M[q] = a / l; M[q + 1] = b / l; M[q + 2] = d / l;
      }
    }
    this.bodyGeo.attributes.position.needsUpdate = true;
    this.bodyGeo.attributes.normal.needsUpdate = true;

    this.wings(p, S, open);
    this.tail(p, S);
    this.F.geo.attributes.position.needsUpdate = true;
    this.F.geo.attributes.normal.needsUpdate = true;

    // Bill
    const f = S.pts[RINGS], ba = S.ha + (L.bill.angle || 0), g = clamp(p.gape || 0) * (L.bill.gape ?? 0.55);
    const ft = twist(f[0] - L.bill.depth * 0.45, 0, 1);
    this.bill.position.set(ft[0], f[1], ft[1]);
    this.bill.rotation.set(0, -turn, ba, 'YXZ');
    this.upper.rotation.z = g * 0.45;
    this.lower.rotation.z = -g;
    this.mouth.visible = g > 0.12;
    this.carry.position.set(L.bill.len * 0.9, -L.bill.depth * 0.4, 0);

    // Eyes
    const E = L.eye;
    for (const e of this.eyes) {
      const s = e.userData.s;
      let ex, ey, ez, ry;
      if (E.disc) { // owls look forward
        ex = H[0] + L.head * 0.72; ey = H[1] + L.head * 0.12; ez = s * L.head * 0.42;
        ry = Math.PI / 2 - s * 0.32;
      } else {
        const u = E.u ?? 0.9, q = S.pts[Math.round(u * RINGS)], v = E.v ?? 0.24, c = Math.sqrt(1 - v * v);
        ex = q[0] + q[3] * v * q[2]; ey = q[1] + q[4] * v * q[2]; ez = s * (c * q[2] * wf * 0.9 + (L.fluff ? L.body[1] * 0.07 : 0));
        ry = s > 0 ? 0.2 : Math.PI - 0.2;
      }
      const T = twist(ex, ez, 0.95);
      e.position.set(T[0], ey, T[1]);
      e.rotation.set(0, ry - turn, 0);
      if (!E.disc && s < 0) e.children.forEach((m) => (m.position.x = -Math.abs(m.position.x)));
    }
    for (const l of this.lids) l.visible = !!p.blink;
    const O = twist(H[0], 0, 0.95);
    this.orn.position.set(O[0], H[1], O[1]);
    this.orn.rotation.set(0, -turn, S.ha, 'YXZ');
    this.legsPose(p, S);
  }

  wings(p, S, open) {
    const L = this.L, W = L.wing, F = this.F, H = L.body[1], th = L.body[0], half = F.armRings / 2;
    const root = S.pts[Math.round(RINGS * 0.5)];
    const Rx = root[0] + root[3] * root[2] * 0.4, Ry = root[1] + root[4] * root[2] * 0.4, Rz = root[2] * 0.72;
    if (L.chick) {
      for (const side of [1, -1]) {
        const flap = 0.5 + (p.beat || 0) * 0.9 * (p.stub ?? 1);
        for (let r = 0; r < half; r++) {
          const t = r / (half - 1), l = th * 0.42 * t;
          const c = [Rx + th * 0.08 - l * 0.85, Ry - l * 0.5 + l * flap * 0.7, side * (Rz + root[2] * 0.2 + l * clamp(flap) * 0.7)];
          this.ring(side, r, c, H * 0.13 * Math.sin((0.25 + t * 0.75) * Math.PI) + 0.2, H * 0.07 * (1 - t * 0.6) + 0.1, 0.4);
        }
      }
      return;
    }
    const span = W.span, armF = W.arm ?? 0.42, amp = p.amp ?? 1;
    const beat = p.beat || 0, lag = p.lag ?? beat;
    const flex = clamp((p.fold || 0) + clamp(p.up || 0) * (W.flex ?? 0.28) * amp);
    const crT = W.chordTip ?? W.chord * 0.75, handL = span * (1 - armF), boneL = handL * (W.bone ?? 0.42);
    const fingers = W.fingers || 0;
    for (const side of [1, -1]) {
      const o = side > 0 ? 0 : this.per;
      const roll = (p.warp || 0) * side; // lifts one wing and drops the other in a turn
      const phi = (W.dihedral ?? 0.12) + beat * (W.amp ?? 0.85) * amp + roll;
      const phi2 = phi * 0.55 + (W.droop ?? 0) + lag * (W.amp ?? 0.85) * amp * 0.75;
      const armL = span * armF * (1 - 0.45 * flex), aS = 0.26 + flex * 0.5;
      const wr = [armL * Math.sin(aS) * 0.8, armL * Math.sin(phi) * Math.cos(aS * 0.5), armL * Math.cos(phi) * Math.cos(aS * 0.5)];
      const sweep = (W.sweep ?? 0.35) + flex * (1.35 - (W.sweep ?? 0.35)) + (p.sweep || 0);
      const hd = [-Math.sin(sweep), Math.sin(phi2) * Math.cos(sweep), Math.cos(phi2) * Math.cos(sweep)];
      const cd = [-Math.cos(sweep) * 0.98, -Math.sin(phi2) * Math.sin(sweep) * 0.5 - 0.05, -Math.sin(sweep) * Math.cos(phi2) * 0.8];
      const nA = [0.05, Math.cos(phi), -Math.sin(phi)], nH = [0.05, Math.cos(phi2), -Math.sin(phi2)];
      // Blend between the open skeleton and the wing laid along the flank.
      const e = open * open * (3 - 2 * open);
      const w = (a, b) => b + (a - b) * e;
      const side_ = (x, y) => { // point on the flank, in torso units
        const q = S.at(x * th, y * H), k = clamp(1 - Math.pow(Math.abs(x) / 0.72, 2.4), 0.05);
        return [q[0], q[1], H * 0.5 * (L.width ?? 0.92) * Math.sqrt(k) * (1 - 0.28 * Math.max(0, y) * 2)];
      };
      const ext = W.fold?.ext ?? 0.1, drop = W.fold?.drop ?? 0;
      const put = (f, b, t, wd, wv, n, fb, ft, fw, layer, bend = 0) => {
        const off = 0.5 + layer;
        const sp = S.pitch, fwx = Math.sin(sp) * fw, fwy = -Math.cos(sp) * fw;
        F.set(f,
          w(Rx + b[0], fb[0]), w(Ry + b[1], fb[1]), side * w(Rz + b[2], fb[2] + off),
          w(Rx + t[0], ft[0]), w(Ry + t[1], ft[1]), side * w(Rz + t[2], ft[2] + off),
          w(wv[0] * wd, fwx), w(wv[1] * wd, fwy), side * w(wv[2] * wd, 0.25 * fw),
          w(n[0], 0) , w(n[1], 0.25), side * w(n[2], 0.95), bend);
      };
      for (let i = 0; i < this.nP; i++) {
        const t = i / (this.nP - 1), al = boneL * Math.pow(t, 0.9);
        const ang = lerp(1.35, W.tipAngle ?? 0.06, Math.pow(t, 0.8)) * (1 - flex * 0.75);
        const full = lerp(crT, handL - boneL, Math.pow(t, W.point ?? 1.1)) * (t > 0.9 && W.round ? 0.86 : 1);
        const ca = Math.cos(ang), sa = Math.sin(ang), fing = fingers && t > 1 - fingers / this.nP;
        const d = [hd[0] * ca + cd[0] * sa, hd[1] * ca + cd[1] * sa, hd[2] * ca + cd[2] * sa];
        const b = [wr[0] + hd[0] * al, wr[1] + hd[1] * al - t * 0.4, wr[2] + hd[2] * al];
        const wd = (W.featherW ?? span * 0.045) * (fing ? 0.72 : 1.05);
        const wv = [hd[0] * sa - cd[0] * ca, hd[1] * sa - cd[1] * ca, hd[2] * sa - cd[2] * ca];
        const fx = lerp(-0.06, -0.24, t), tx = -0.5 - ext + (1 - t) * 0.3;
        put(o + i, b, [b[0] + d[0] * full, b[1] + d[1] * full, b[2] + d[2] * full], wd, wv, nH,
          side_(fx, 0.06 - t * 0.04), side_(tx, 0.1 + drop - t * 0.02), H * 0.075, (1 - t) * 0.5, fing ? handL * 0.09 * (0.7 - beat * 0.6) : -handL * 0.03);
      }
      for (let i = 0; i < this.nS; i++) {
        const t = i / (this.nS - 1), ch = lerp(W.chord, crT * 1.02, t) * (1 - flex * 0.12);
        const b = [wr[0] * t, wr[1] * t, wr[2] * t];
        put(o + this.nP + i, b, [b[0] - ch * 0.98, b[1] - ch * 0.08, b[2] + hd[2] * ch * 0.12 * t], Math.max(2.4, (armL / this.nS) * 0.9), [0, nA[2] * -1, nA[1]], nA,
          side_(lerp(-0.12, 0.2, t), lerp(0.34, -0.12, t)), side_(lerp(-0.5, -0.3, t), lerp(0.2, -0.16, t)), H * 0.075, 0.6 + t * 0.35, -ch * 0.06);
      }
      for (let i = 0; i < this.nC; i++) {
        const onArm = i < this.nS, t = onArm ? i / (this.nS - 1) : (i - this.nS + 1) / 6;
        const b = onArm ? [wr[0] * t, wr[1] * t + 0.5, wr[2] * t] : [wr[0] + hd[0] * boneL * t, wr[1] + hd[1] * boneL * t + 0.5, wr[2] + hd[2] * boneL * t];
        const ch = onArm ? lerp(W.chord * 0.6, crT * 0.58, t) : crT * 0.55 * (1 - t * 0.3);
        const d = onArm ? [-1, -0.05, 0.02] : [cd[0] * 0.9 + hd[0] * 0.4, cd[1] * 0.9 + hd[1] * 0.4, cd[2] * 0.9 + hd[2] * 0.4];
        const n = onArm ? nA : nH, ft = onArm ? t : 1;
        put(o + this.nP + this.nS + i, b, [b[0] + d[0] * ch, b[1] + d[1] * ch + 0.35, b[2] + d[2] * ch], Math.max(2.4, (armL / this.nS) * 0.95), onArm ? [0, -nA[2], nA[1]] : [hd[0], hd[1], hd[2]], n,
          side_(lerp(0.02, 0.32, ft), lerp(0.34, -0.1, ft) + (onArm ? 0 : 0.03 * (i - this.nS))), side_(lerp(-0.26, -0.08, ft), lerp(0.24, -0.2, ft) + (onArm ? 0 : 0.03 * (i - this.nS))), H * 0.08, 1.1 + ft * 0.4);
      }
      // Arm tube
      for (let r = 0; r < half; r++) {
        const t = r / (half - 1), k = t * 1.55;
        let c, cw;
        if (k <= 1) {
          c = [wr[0] * k + Math.sin(k * Math.PI) * span * 0.02, wr[1] * k, wr[2] * k];
          cw = lerp(W.chord * 0.3, crT * 0.26, k);
        } else {
          const q = (k - 1) / 0.55;
          c = [wr[0] + hd[0] * boneL * q, wr[1] + hd[1] * boneL * q, wr[2] + hd[2] * boneL * q];
          cw = lerp(crT * 0.26, crT * 0.07, q);
        }
        const fc = side_(lerp(0.36, -0.06, t), lerp(0.02, 0.14, t));
        const thick = lerp(H * 0.13, H * 0.03, Math.sqrt(t));
        const cen = [w(Rx + c[0] - cw * 0.7, fc[0]), w(Ry + c[1], fc[1]), side * w(Rz + c[2], fc[2] + 0.4)];
        const bulge = Math.sin(clamp(t * 0.9 + 0.12) * Math.PI);
        this.ring(side, r, cen, w(cw, H * 0.26 * bulge + 0.3), w(thick, H * 0.09 * bulge + 0.2), 1 - e, k <= 1 ? phi : phi2);
      }
    }
  }
  /** One ring of the arm: a flat ellipse, chordwise when open, upright against the flank when folded. */
  ring(side, r, c, a, b, folded, phi = 0) {
    const F = this.F, half = F.armRings / 2, base = F.armBase + ((side > 0 ? 0 : 1) * half + r) * 9;
    const fa = folded * Math.PI / 2 * 0.9, sp = this.S.pitch * folded;
    for (let k = 0; k < 9; k++) {
      const t = (k / 8) * TAU, x = Math.cos(t), y = Math.sin(t), i = (base + k) * 3;
      // open: long axis along x, thickness along the wing normal; folded: long axis along body-up, thickness along z
      const ox = x * a, oy = y * b;
      const px = ox * (1 - folded) - Math.sin(sp) * ox * folded, py = oy * Math.cos(phi) * (1 - folded) + Math.cos(sp) * ox * folded;
      const pz = -oy * Math.sin(phi) * (1 - folded) + oy * folded;
      F.pos[i] = c[0] + px; F.pos[i + 1] = c[1] + py; F.pos[i + 2] = c[2] + side * pz;
      F.nor[i] = x * 0.4 * (1 - folded); F.nor[i + 1] = y * (1 - folded) + x * 0.5 * folded; F.nor[i + 2] = side * (y * folded + 0.05);
    }
    void fa;
  }

  tail(p, S) {
    const T = this.L.tail, F = this.F, b = S.pts[1];
    const a = S.pitch + (p.tail || 0) + (T.lift ?? 0) * 0.8, stand = p.stand || 0;
    const spread = (T.spread ?? 0.3) * (0.55 + (p.fan ?? 0.35) * 1.6) * lerp(1, 0.4, stand);
    const n = this.nT, dx = -Math.cos(a), dy = -Math.sin(a), ux = -Math.sin(a), uy = Math.cos(a);
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * 2 - 1, e = Math.abs(t);
      let l = T.len;
      if (T.shape === 'fork') l *= lerp(0.45, 1, e * e);
      else if (T.shape === 'round') l *= lerp(1, 0.86, e * e);
      else if (T.shape === 'wedge') l *= lerp(1, 0.65, e);
      else if (T.shape === 'long') l *= lerp(1, 0.55, e);
      if (T.streamer && e === 1) l += T.streamer;
      const s = Math.sin(t * spread * 1.3), c = Math.cos(t * spread * 1.3), w = T.width * (T.streamer && e === 1 ? 0.6 : 0.95);
      const h = (1 - e) * 0.7;
      const x0 = b[0] + ux * h + 3, y0 = b[1] + uy * h, z0 = t * this.L.body[1] * 0.12;
      const L_ = l + 3;
      F.set(this.per * 2 + i, x0, y0, z0, x0 + dx * L_ * c, y0 + dy * L_ * c, z0 + s * L_, -dx * s * w, -dy * s * w, c * w, ux, uy, -t * 0.12);
    }
  }

  legsPose(p, S) {
    const L = this.L, G = L.legs, stand = p.stand || 0, strike = p.strike || 0;
    for (const o of this.legs) {
      const s = o.s, q = S.pts[Math.round(RINGS * 0.31)];
      const hip = V(q[0] + q[3] * q[2] * -0.55, q[1] - q[4] * q[2] * 0.55, s * q[2] * 0.42);
      let knee, foot, fa = 0, show = true;
      if (stand > 0.5 || p.dangle) {
        const ph = (p.walk || 0) * TAU + (s > 0 ? 0 : Math.PI), w = p.walking ? 1 : 0;
        const sw = Math.sin(ph) * w * G.len * 0.45, lift = Math.max(0, Math.cos(ph)) * w * (G.len * 0.25 + 1);
        const gy = p.footY ?? -this.standHeight();
        foot = V(hip.x + sw + G.len * 0.02, gy + lift, s * Math.max(L.body[1] * 0.16, q[2] * 0.36));
        knee = V(hip.x + sw * 0.35 - G.len * 0.14, lerp(hip.y - L.body[1] * 0.2, foot.y, 0.4), hip.z);
        fa = lift > 0.5 ? -0.5 : 0;
      } else if (strike > 0) {
        foot = V(hip.x + G.len * lerp(0.2, 1.05, strike), hip.y - G.len * lerp(0.7, 0.6, strike), hip.z * 0.9);
        knee = V(hip.x + G.len * 0.15, hip.y - G.len * 0.42, hip.z);
        fa = 0.5;
      } else if (G.trail) {
        const b = S.pts[2];
        foot = V(b[0] - L.body[0] * 0.1 - G.len * G.trail, b[1] - L.body[1] * 0.2, hip.z * 0.4);
        knee = V(hip.x - L.body[0] * 0.2, hip.y - L.body[1] * 0.02, hip.z * 0.7);
        fa = -2.7;
      } else show = false;
      o.thigh.visible = o.shank.visible = o.foot.visible = show;
      if (o.ring) o.ring.visible = show;
      if (!show) continue;
      const limb = (m, a, b, r) => {
        const d = b.clone().sub(a), l = d.length() || 0.1;
        m.position.copy(a);
        m.quaternion.setFromUnitVectors(DOWN, d.divideScalar(l));
        m.scale.set(r, l, r);
      };
      const top = hip.clone().add(V(0, L.body[1] * 0.1, 0));
      limb(o.thigh, top, knee, L.body[1] * 0.15);
      limb(o.shank, knee, foot, G.w * 0.42);
      o.foot.position.copy(foot);
      o.foot.rotation.set(0, 0, fa);
      if (o.ring) {
        o.ring.position.lerpVectors(knee, foot, 0.62);
        o.ring.quaternion.copy(o.shank.quaternion);
        o.ring.scale.set(G.w * 0.72, Math.max(2.4, G.len * 0.2), G.w * 0.72);
      }
    }
  }
  standHeight() {
    return this.L.body[1] * 0.42 + this.L.legs.len * 0.92;
  }
  /** Height of the body centre above the ground when standing, in world units. */
  get footDrop() {
    return this.standHeight() * this.inner.scale.x;
  }
  dispose() {
    this.group.removeFromParent();
    this.bodyGeo.dispose();
    this.F.geo.dispose();
  }
}
