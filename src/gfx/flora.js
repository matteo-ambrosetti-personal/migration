// Trees, plants and ground objects as instanced 3D models.
// kit(kind) returns { geo, mat, perches: [[x, y, z, radius]], r } with the foot at the origin.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, lerp, shade, rgb, TAU, mix } from '../util.js';

const lin = (c) => new THREE.Color().setRGB(...rgb(c).map((v) => v / 255), THREE.SRGBColorSpace);

// ---------------------------------------------------------------- materials
let leafTex;
function leafTexture() {
  if (leafTex) return leafTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'), r = rng(4);
  g.fillStyle = 'rgba(255,255,255,0)';
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU, d = r() * 40, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, s = 12 + r() * 9;
    g.save();
    g.translate(x, y);
    g.rotate(a + r() - 0.5);
    const v = 205 + r() * 50;
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.beginPath();
    g.moveTo(-s, 0);
    g.quadraticCurveTo(0, -s * 0.62, s, 0);
    g.quadraticCurveTo(0, s * 0.62, -s, 0);
    g.fill();
    g.restore();
  }
  leafTex = new THREE.CanvasTexture(c);
  leafTex.colorSpace = THREE.SRGBColorSpace;
  leafTex.generateMipmaps = false; // mipmaps would thin the leaves away in the distance
  leafTex.minFilter = THREE.LinearFilter;
  return leafTex;
}
export const wind = { time: { value: 0 }, force: { value: 1 } };
const sway = (s, k) => {
  s.uniforms.wt = wind.time;
  s.uniforms.wf = wind.force;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wt, wf;').replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vec3 wp = instanceMatrix[3].xyz;
    #else
      vec3 wp = vec3(0.);
    #endif
    float bendK = position.y * ${k.toFixed(4)};
    transformed.x += (sin(wt * 1.3 + wp.x * .13 + wp.z * .1 + position.y * .35) + .5 * sin(wt * 3.1 + position.x * 1.7 + position.z)) * bendK * wf;
    transformed.z += cos(wt * 1.1 + wp.x * .11 + position.y * .3) * bendK * .6 * wf;`);
};
const mats = {};
/** Light leaves by the soft normals of the whole canopy, not by each card. */
const softNormals = (s) => {
  s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
};
function mat(kind) {
  if (mats[kind]) return mats[kind];
  let m;
  if (kind === 'leaf') {
    m = new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.9 });
    m.onBeforeCompile = (s) => { sway(s, 0.012); softNormals(s); };
  } else if (kind === 'blade') {
    m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 0.9 });
    m.onBeforeCompile = (s) => { sway(s, 0.09); softNormals(s); };
    m.customProgramCacheKey = () => 'blade';
  } else m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: kind === 'rock' });
  return (mats[kind] = m);
}

// ---------------------------------------------------------------- shapes
function tint(geo, a, b, y0 = 0, y1 = 0.1) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3), A = lin(a), B = lin(b ?? a);
  for (let i = 0; i < p.count; i++) {
    const t = b ? Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0))) : 0;
    c[i * 3] = lerp(A.r, B.r, t); c[i * 3 + 1] = lerp(A.g, B.g, t); c[i * 3 + 2] = lerp(A.b, B.b, t);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}
const clean = (g) => {
  const q = g.index ? g : g;
  for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k);
  return q.index ? q.toNonIndexed() : q;
};
/** Tapered limb between two points */
function limb(a, b, r0, r1, color, seg = 7) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, l, seg, 1);
  g.translate(0, l / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate(...a);
  return clean(tint(g, shade(color, -0.12), shade(color, 0.12), a[1], b[1] + 0.01));
}
/** A canopy puff: leaf cards scattered through an ellipsoid, lit as one soft shape */
let lod = 0; // 1 while building the far, cheaper version of a tree
function puff(r, x, y, z, rx, ry, rz, n, size, color) {
  if (lod) {
    n = Math.max(4, Math.round(n * 0.24));
    size *= 1.9;
  }
  const pos = [], nor = [], uv = [], col = [];
  const lo = lin(shade(color, -0.42)), mid = lin(color), hi = lin(shade(color, 0.28));
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, v = r() * 2 - 1, k = Math.pow(r(), 0.34), s = Math.sqrt(1 - v * v);
    const dx = Math.cos(a) * s, dy = v, dz = Math.sin(a) * s;
    const c = new THREE.Vector3(x + dx * rx * k, y + dy * ry * k, z + dz * rz * k);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6));
    const sz = size * (0.7 + r() * 0.6);
    const t = dy * k * 0.5 + 0.5, cc = t < 0.5 ? lo.clone().lerp(mid, t * 2) : mid.clone().lerp(hi, t * 2 - 1);
    cc.multiplyScalar(0.88 + r() * 0.24);
    const N = new THREE.Vector3(dx, dy * 0.8 + 0.35, dz).normalize();
    const P = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const [u, w] of P) {
      const p = new THREE.Vector3(u * sz, w * sz, 0).applyQuaternion(q).add(c);
      pos.push(p.x, p.y, p.z);
      nor.push(N.x, N.y, N.z);
      uv.push(u * 0.5 + 0.5, w * 0.5 + 0.5);
      col.push(cc.r, cc.g, cc.b);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a, d] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, d));
  return g;
}
function blades(r, n, spread, h, w, colors, lean = 0.25, seg = 3) {
  const pos = [], nor = [], col = [], uv = [];
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * spread, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const hh = h * (0.55 + r() * 0.6), f = r() * TAU, wx = Math.cos(f) * w, wz = Math.sin(f) * w;
    const la = r() * TAU, lx = Math.cos(la) * lean * hh, lz = Math.sin(la) * lean * hh;
    const c = lin(colors[(r() * colors.length) | 0]);
    const at = (t) => [x + lx * t * t, hh * t, z + lz * t * t];
    for (let k = 0; k < seg; k++) {
      const t0 = k / seg, t1 = (k + 1) / seg, A = at(t0), B = at(t1), w0 = 1 - t0 * 0.85, w1 = k === seg - 1 ? 0 : 1 - t1 * 0.85;
      const v = [[A, -w0, t0], [A, w0, t0], [B, w1, t1], [A, -w0, t0], [B, w1, t1], [B, -w1, t1]];
      for (const [p, q, t] of v) {
        pos.push(p[0] + wx * q, p[1], p[2] + wz * q);
        nor.push(0, 1, 0);
        uv.push(0, 0);
        const m = 0.5 + t * 0.62;
        col.push(c.r * m, c.g * m, c.b * m);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a, d] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, d));
  return g;
}
const dotCloud = (r, n, spread, y0, y1, size, color) => {
  const list = [];
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * spread, g = new THREE.IcosahedronGeometry(size * (0.7 + r() * 0.6), 0);
    g.translate(Math.cos(a) * d, lerp(y0, y1, r()), Math.sin(a) * d);
    list.push(clean(tint(g, color)));
  }
  return mergeGeometries(list);
};
const box = (w, h, d, x, y, z, c, c2) => clean(tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c, c2, y - h / 2, y + h / 2));
function rough(geo, r, k, squash = 1) {
  const p = geo.attributes.position, m = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
    if (!m.has(key)) m.set(key, 1 + (r() - 0.5) * k);
    const q = m.get(key);
    p.setXYZ(i, p.getX(i) * q, p.getY(i) * q * squash, p.getZ(i) * q);
  }
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------- the plants. 1 unit is about a large bird's length.
const T = {
  spruce(r, c = '#2f5a48') {
    const h = 13, wood = [limb([0, -0.5, 0], [0, h, 0], 0.34, 0.05, '#5a4536')], leaf = [];
    for (let i = 0; i < 11; i++) {
      const t = i / 10, R = lerp(3, 0.3, Math.pow(t, 0.9));
      leaf.push(puff(r, 0, lerp(1.6, h, t), 0, R, 0.5, R, Math.round(lerp(26, 6, t)), lerp(0.85, 0.4, t), c));
    }
    return { wood, leaf, perches: [[0, h + 0.3, 0, 0.9]], r: 2.2 };
  },
  pine(r, c = '#4d7350') {
    const h = 12, wood = [limb([0, -0.5, 0], [0.4, h, 0], 0.45, 0.16, '#8a5a40'), limb([0.25, 7.4, 0], [3, 9.4, 0.6], 0.16, 0.08, '#8a5a40'), limb([0.3, 8.6, 0], [-2.7, 10.6, -0.8], 0.16, 0.08, '#8a5a40'), limb([0.2, 6, 0], [-1.8, 6.6, 2], 0.12, 0.06, '#8a5a40')];
    return { wood, leaf: [puff(r, 3.2, 9.8, 0.6, 1.9, 0.75, 1.7, 46, 0.55, c), puff(r, -2.8, 11, -0.8, 2, 0.8, 1.8, 48, 0.55, c), puff(r, 0.5, 12.4, 0, 2.6, 1.1, 2.4, 70, 0.6, c)], perches: [[-1.8, 6.65, 2, 0.8], [3.2, 10.5, 0.6, 1.2], [0.5, 13.5, 0, 1.5]], r: 1.4 };
  },
  oak(r, c = '#5f8a42') {
    const h = 9, w = '#66503e';
    const wood = [limb([0, -0.6, 0], [0.2, 5, 0], 0.7, 0.42, w), limb([0.1, 3.6, 0], [-3, 6.6, 0.6], 0.32, 0.14, w), limb([0.1, 3.9, 0], [3, 7, -0.8], 0.32, 0.14, w), limb([0.1, 3.4, 0], [0.8, 6.4, 3], 0.28, 0.12, w), limb([0.1, 2.9, 0], [4.6, 3.7, 1.2], 0.2, 0.08, w), limb([0.2, 4.8, 0], [0, 8, -0.6], 0.36, 0.16, w)];
    return { wood, leaf: [puff(r, -3, 7.2, 0.6, 2.4, 1.6, 2.2, 74, 0.72, c), puff(r, 3, 7.6, -0.8, 2.4, 1.7, 2.3, 76, 0.72, c), puff(r, 0.8, 7.2, 3, 2.2, 1.5, 2, 64, 0.7, c), puff(r, 0, 9.2, -0.4, 3.1, 2, 3, 104, 0.78, c)], perches: [[4.2, 3.72, 1.1, 0.9], [-3, 8.7, 0.6, 1.4], [0, 11, -0.4, 1.8]], r: 1.5 };
  },
  birch(r, c = '#8cac4e') {
    const w = '#e2ded4', wood = [limb([0, -0.5, 0], [0.4, 10.5, 0], 0.26, 0.08, w), limb([0.2, 5, 0], [1.7, 7.4, 0.7], 0.1, 0.05, w), limb([0.2, 6, 0], [-1.4, 8, -0.8], 0.1, 0.05, w)];
    for (let i = 0; i < 6; i++) wood.push(limb([0.02 + i * 0.05, 0.8 + i * 1.1, 0], [0.02 + i * 0.05, 0.92 + i * 1.1, 0], 0.265 - i * 0.016, 0.265 - i * 0.016, '#33302e'));
    return { wood, leaf: [puff(r, 1.5, 7.6, 0.6, 1.4, 1.5, 1.4, 48, 0.5, c), puff(r, -1.2, 8.2, -0.7, 1.4, 1.5, 1.4, 48, 0.5, c), puff(r, 0.4, 10.4, 0, 1.6, 1.9, 1.6, 64, 0.52, c)], perches: [[1.5, 9, 0.6, 1], [0.4, 12.2, 0, 1]], r: 1 };
  },
  poplar(r, c = '#6d9150') {
    return { wood: [limb([0, -0.5, 0], [0, 14, 0], 0.34, 0.06, '#7c6a58')], leaf: [puff(r, 0, 4.4, 0, 1.1, 2.4, 1.1, 54, 0.6, c), puff(r, 0, 8.2, 0, 1.4, 3.2, 1.4, 86, 0.62, c), puff(r, 0, 12.4, 0, 0.95, 2.6, 0.95, 50, 0.55, c)], perches: [[0, 15, 0, 0.8]], r: 1.1 };
  },
  willow(r, c = '#86a45c') {
    const leaf = [puff(r, 0, 7.6, 0, 3.6, 1.9, 3.6, 120, 0.7, c)];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      leaf.push(puff(r, Math.cos(a) * 3.5, 5, Math.sin(a) * 3.5, 0.42, 2.2, 0.42, 14, 0.42, shade(c, r() * 0.16 - 0.08)));
    }
    return { wood: [limb([0, -0.5, 0], [-0.3, 5.4, 0], 0.7, 0.42, '#6b5a47'), limb([-0.2, 4.4, 0], [2, 7.4, 0.6], 0.3, 0.12, '#6b5a47'), limb([-0.2, 4.6, 0], [-2.2, 7.4, -0.6], 0.3, 0.12, '#6b5a47')], leaf, perches: [[0, 9.4, 0, 1.8]], r: 1.6 };
  },
  olive(r, c = '#8d9c74') {
    const w = '#7f7263';
    return { wood: [limb([0.2, -0.5, 0], [-0.3, 2.6, 0], 0.72, 0.42, w), limb([-0.3, 2.3, 0], [-2, 4, 0.5], 0.3, 0.12, w), limb([-0.3, 2.4, 0], [2, 4.2, -0.4], 0.3, 0.12, w), limb([-0.2, 2, 0], [2.8, 2.6, 1.6], 0.17, 0.07, w)], leaf: [puff(r, -1.9, 4.6, 0.5, 1.8, 1.2, 1.7, 60, 0.5, c), puff(r, 1.9, 4.8, -0.4, 1.9, 1.3, 1.8, 62, 0.5, c), puff(r, 0, 5.7, 0, 2, 1.3, 2, 66, 0.5, c)], perches: [[2.5, 2.62, 1.5, 0.8], [0, 6.8, 0, 1.3]], r: 1.2 };
  },
  acacia(r, c = '#7f9447') {
    const w = '#6b5140';
    return { wood: [limb([0, -0.5, 0], [0.4, 4.6, 0], 0.42, 0.28, w), limb([0.4, 4.3, 0], [-3.2, 8.2, 0.8], 0.2, 0.07, w), limb([0.4, 4.3, 0], [3.7, 8.2, -0.6], 0.2, 0.07, w), limb([0.4, 4.3, 0], [0.4, 8.6, 2.6], 0.18, 0.07, w), limb([0.4, 4.3, 0], [0.5, 8.6, -2.8], 0.18, 0.07, w)], leaf: [puff(r, -3, 8.6, 0.8, 2.5, 0.5, 2.3, 58, 0.55, c), puff(r, 3.5, 8.6, -0.6, 2.5, 0.5, 2.3, 58, 0.55, c), puff(r, 0.4, 9.2, 0, 3.4, 0.6, 3.4, 96, 0.58, c)], perches: [[0.4, 9.85, 0, 2.4], [-3.4, 9.1, 0.8, 1.2]], r: 1 };
  },
  baobab(r, c = '#7d9150') {
    const w = '#97857a', wood = [limb([0, -0.6, 0], [0, 6, 0], 2.1, 1.35, w, 11)], leaf = [], perches = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU, x = Math.cos(a) * 3.6, z = Math.sin(a) * 3.6, y = 9 + r() * 1.6;
      wood.push(limb([x * 0.24, 5.4, z * 0.24], [x, y, z], 0.5, 0.12, w));
      leaf.push(puff(r, x, y + 0.4, z, 1.3, 0.65, 1.3, 26, 0.48, c));
      perches.push([x, y + 1, z, 0.9]);
    }
    return { wood, leaf, perches: perches.slice(0, 3), r: 2.6 };
  },
  palm(r, c = '#6c9148') {
    const wood = [], leaf = [], h = 9.5;
    let p = [0, -0.5, 0];
    for (let i = 1; i <= 7; i++) {
      const t = i / 7, q = [1.5 * t * t, h * t, 0.3 * t];
      wood.push(limb(p, q, 0.36 - t * 0.12, 0.33 - t * 0.12, i % 2 ? '#8c7358' : '#7d664e'));
      p = q;
    }
    const pos = [], nor = [], col = [], uv = [], a = lin(shade(c, 0.12)), b = lin(shade(c, -0.25));
    for (let i = 0; i < 15; i++) {
      const an = (i / 15) * TAU + r() * 0.3, l = 3.8 + r(), lift = r() * 0.9 + (i % 2) * 0.7, dx = Math.cos(an), dz = Math.sin(an);
      const at = (t) => [p[0] + dx * l * t, p[1] + lift * Math.sin(t * 2.2) * 1.5 - t * t * 2.6 + 0.1, p[2] + dz * l * t];
      for (let k = 1; k < 17; k++) {
        const t = k / 17, m = at(t), f = 1.05 * Math.sin(Math.min(1, t * 1.6 + 0.2) * 1.7) * (1.1 - t * 0.75);
        for (const s of [-1, 1]) {
          const e = [m[0] - dz * s * f + dx * 0.5, m[1] - 0.45 * f, m[2] + dx * s * f + dz * 0.5], n = at(t + 0.05), q = i % 2 ? a : b;
          for (const v of [m, n, e]) {
            pos.push(...v);
            nor.push(dx * 0.4, 0.9, dz * 0.4);
            uv.push(0, 0);
            col.push(q.r, q.g, q.b);
          }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    for (const [k, v, d] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, d));
    return { wood, blade: [g], bladeStiff: true, perches: [[p[0], p[1] + 0.6, p[2], 0.8]], r: 0.8 };
  },
  mangrove(r, c = '#4f8450') {
    const wood = [limb([0, 1.8, 0], [0, 4, 0], 0.3, 0.2, '#6b5344')];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU, d = 1.3 + r() * 0.9;
      wood.push(limb([Math.cos(a) * d, -1.6, Math.sin(a) * d], [Math.cos(a) * d * 0.55, 1.1, Math.sin(a) * d * 0.55], 0.09, 0.1, '#6b5344', 5), limb([Math.cos(a) * d * 0.55, 1.1, Math.sin(a) * d * 0.55], [0, 2.2, 0], 0.1, 0.12, '#6b5344', 5));
    }
    return { wood, leaf: [puff(r, -1.5, 4.2, 0.5, 2, 1.2, 1.9, 60, 0.56, c), puff(r, 1.6, 4.3, -0.5, 2, 1.2, 1.9, 60, 0.56, c), puff(r, 0, 5.2, 0, 2.3, 1.3, 2.3, 76, 0.58, c)], perches: [[0, 6.4, 0, 1.5], [-1.7, 5.3, 0.5, 1]], r: 1.6 };
  },
  kapok(r, c = '#3f7a45') {
    const w = '#a3978a', wood = [limb([0, -0.5, 0], [0, 16, 0], 0.85, 0.4, w, 9)];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      wood.push(limb([Math.cos(a) * 2, -0.5, Math.sin(a) * 2], [Math.cos(a) * 0.4, 3.4, Math.sin(a) * 0.4], 0.3, 0.12, w, 4));
    }
    wood.push(limb([0, 12.6, 0], [-4.4, 16.4, 1], 0.32, 0.12, w), limb([0, 13, 0], [4.6, 17, -1], 0.32, 0.12, w), limb([0, 13.4, 0], [0.4, 17, 4], 0.3, 0.12, w), limb([0, 7, 0], [-3.8, 8.3, 1.2], 0.2, 0.08, w), limb([0, 9, 0], [3.2, 10.2, -1.6], 0.2, 0.08, w));
    return { wood, leaf: [puff(r, -4.4, 17, 1, 3, 1.3, 2.8, 84, 0.85, c), puff(r, 4.6, 17.6, -1, 3, 1.4, 2.8, 84, 0.85, c), puff(r, 0.4, 17.6, 4, 2.8, 1.3, 2.6, 74, 0.85, c), puff(r, 0, 19, 0, 4.2, 1.8, 4, 130, 0.95, c), puff(r, -3.8, 8.9, 1.2, 1.2, 0.6, 1.2, 22, 0.5, c)], perches: [[-3.1, 8.05, 1, 0.8], [2.9, 10.15, -1.4, 0.8], [0, 20.6, 0, 2]], r: 2 };
  },
  broadleaf(r) {
    const list = [];
    for (let i = 0; i < 9; i++) {
      const g = new THREE.PlaneGeometry(0.75, 2.4, 2, 5), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const t = (p.getY(k) + 1.2) / 2.4, w = Math.sin(Math.min(1, t * 1.1 + 0.06) * Math.PI);
        p.setXYZ(k, p.getX(k) * w, t * 2.4 - t * t * 0.9, Math.abs(p.getX(k)) * 0.3 * w + t * t * 1.3);
      }
      g.rotateX(0.35 + r() * 0.3);
      g.rotateY((i / 9) * TAU + r());
      g.computeVertexNormals();
      list.push(clean(tint(g, shade('#3f7f42', r() * 0.2 - 0.1), '#7ab05c', 0, 2.2)));
    }
    return { blade: list, bladeStiff: true, perches: [], r: 0 };
  },
  bush(r, c = '#6f8f4a') {
    return { wood: [limb([0, -0.4, 0], [0.2, 1, 0], 0.12, 0.07, '#6b5744')], leaf: [puff(r, -0.7, 0.9, 0.2, 1.1, 0.8, 1, 34, 0.42, c), puff(r, 0.7, 1.1, -0.2, 1.2, 0.9, 1.1, 38, 0.42, c)], perches: [[0.7, 1.95, -0.2, 0.8]], r: 0 };
  },
  dwarfwillow(r) {
    return { leaf: [puff(r, 0, 0.32, 0, 1.2, 0.34, 1, 30, 0.3, r() < 0.5 ? '#8a9450' : '#a08c4a')], perches: [], r: 0 };
  },
  thorn(r) {
    const wood = [];
    for (let i = 0; i < 12; i++) {
      const a = r() * TAU, l = 1 + r() * 1.2, u = 0.5 + r() * 0.9;
      wood.push(limb([0, -0.2, 0], [Math.cos(a) * l * 0.8, l * u, Math.sin(a) * l * 0.8], 0.05, 0.015, '#8a7560', 4));
    }
    return { wood, leaf: [puff(r, 0, 1.1, 0, 1.3, 0.7, 1.3, 16, 0.2, '#9aa06a')], perches: [], r: 0 };
  },
  reeds(r) {
    const g = blades(r, 54, 1.6, 4.2, 0.05, ['#9aa35a', '#b8a868', '#7f9250', '#c4b47c'], 0.16, 3), heads = [];
    for (let i = 0; i < 7; i++) {
      const a = r() * TAU, d = r() * 1.3, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 3.4 + r();
      heads.push(limb([x, 0, z], [x + 0.2, h, z], 0.03, 0.025, '#8c8a50', 4), limb([x + 0.2, h, z], [x + 0.24, h + 0.6, z], 0.11, 0.1, '#6b4a33', 6));
    }
    return { blade: [g, ...heads], perches: [[0.2, 3.7, 0, 0.7]], r: 0 };
  },
  tussock: (r) => ({ blade: [blades(r, 56, 0.35, 1.5, 0.035, ['#8c8a4c', '#b0a45c', '#c4b878'], 0.55)], perches: [], r: 0 }),
  grass: (r, c = '#7ca04c') => ({ blade: [blades(r, 40, 0.9, 0.75, 0.035, [shade(c, -0.12), c, shade(c, 0.2)], 0.35)], perches: [], r: 0 }),
  tallgrass: (r, c = '#c3a758') => ({ blade: [blades(r, 52, 1.1, 1.8, 0.035, [shade(c, -0.15), c, shade(c, 0.22)], 0.35)], perches: [], r: 0 }),
  cotton: (r) => ({ blade: [blades(r, 20, 0.7, 0.8, 0.02, ['#7f8f54', '#98a568'], 0.2), dotCloud(r, 9, 0.7, 0.75, 1, 0.11, '#fbfaf4')], perches: [], r: 0 }),
  poppies: (r) => ({ blade: [blades(r, 26, 0.9, 0.6, 0.03, ['#7ca04c', '#94b45c'], 0.3), dotCloud(r, 6, 0.9, 0.55, 0.85, 0.12, '#d8402f'), dotCloud(r, 7, 0.9, 0.4, 0.65, 0.075, '#f4f0dc')], perches: [], r: 0 }),
  tundraflowers: (r) => ({ blade: [blades(r, 22, 0.7, 0.32, 0.03, ['#8c8f52', '#a3a066'], 0.3), dotCloud(r, 8, 0.7, 0.2, 0.36, 0.07, '#b06a9a'), dotCloud(r, 6, 0.7, 0.2, 0.36, 0.07, '#ece7cb')], perches: [], r: 0 }),
  rock(r, c = '#8d8f90') {
    const g = rough(new THREE.IcosahedronGeometry(1.1, 1), r, 0.4, 0.72);
    return { rock: [clean(tint(g, shade(c, -0.18), shade(c, 0.16), -0.4, 0.8))], perches: [[0, 0.75, 0, 0.7]], r: 0.9 };
  },
  stack(r, c = '#8a857e') {
    const list = [];
    for (let i = 0; i < 6; i++) {
      const g = rough(new THREE.CylinderGeometry(2.5 - i * 0.22, 2.8 - i * 0.22, 2.1, 9, 1), r, 0.22);
      g.translate(r() * 0.4, -1 + i * 2, r() * 0.4);
      list.push(clean(tint(g, shade(c, i % 2 ? -0.12 : 0.05), shade(c, 0.16), -2, 12)));
    }
    return { rock: list, leaf: [puff(r, 0.2, 10.2, 0.2, 1.4, 0.2, 1.4, 20, 0.35, '#8c9a5a')], perches: [[0.2, 10.15, 0.2, 1.5]], r: 2.6 };
  },
  driftwood: () => ({ wood: [limb([-1.8, 0.1, 0], [1.8, 0.42, 0.4], 0.24, 0.12, '#a39383'), limb([0.4, 0.3, 0], [1.1, 1.3, -0.4], 0.1, 0.04, '#a39383')], perches: [[0, 0.5, 0.2, 1]], r: 0 }),
  post: () => ({ wood: [limb([0, -2.4, 0], [0, 2.6, 0], 0.2, 0.17, '#7c6a58')], perches: [[0, 2.62, 0, 0.5]], r: 0.2 }),
  fence() {
    const wood = [];
    for (let i = -2; i < 3; i++) wood.push(limb([i * 1.6, -0.4, 0], [i * 1.6, 1.5, 0], 0.09, 0.08, '#84725f', 5));
    wood.push(limb([-3.2, 1.2, 0], [3.2, 1.2, 0], 0.045, 0.045, '#84725f', 4), limb([-3.2, 0.65, 0], [3.2, 0.65, 0], 0.045, 0.045, '#84725f', 4));
    return { wood, perches: [[0, 1.52, 0, 0.7]], r: 0 };
  },
  platform(r) {
    const wood = [limb([0, -2, 0], [0, 7.4, 0], 0.26, 0.2, '#7c6a58')];
    for (let i = 0; i < 34; i++) {
      const a = r() * TAU, x = Math.cos(a) * r() * 1.2, z = Math.sin(a) * r() * 1.2, b = r() * TAU, y = 7.4 + r() * 0.6;
      wood.push(limb([x - Math.cos(b), y, z - Math.sin(b)], [x + Math.cos(b), y + r() * 0.2, z + Math.sin(b)], 0.05, 0.03, r() < 0.5 ? '#6b5644' : '#8a735c', 4));
    }
    return { wood, perches: [[0, 8.05, 0, 1.3]], r: 0.3 };
  },
  house(r) {
    const c = ['#e8dcc6', '#e2c9a4', '#d9d6cc'][(r() * 3) | 0], wood = [box(7, 4.4, 5, 0, 1.8, 0, shade(c, -0.06), c)];
    const roof = new THREE.CylinderGeometry(0.05, 3.7, 2.6, 4, 1);
    roof.rotateY(Math.PI / 4);
    roof.scale(1.5, 1, 1.12);
    roof.translate(0, 5.25, 0);
    wood.push(clean(tint(roof.index ? roof.toNonIndexed() : roof, '#93482f', '#b5644a', 4, 6.4)));
    wood.push(box(0.7, 2, 0.7, 2, 6, 0.4, '#9a7a66', '#a88874'));
    for (const x of [-2.2, 0, 2.2]) for (const z of [2.52, -2.52]) {
      wood.push(box(0.9, 1.2, 0.06, x, 2.4, z, '#3f4b54'), box(1.1, 0.1, 0.12, x, 1.75, z, '#f1ece0'));
    }
    return { wood, perches: [[2, 7.05, 0.4, 0.7], [0, 6.55, 0, 0.7]], r: 4 };
  },
  tower() {
    const wood = [box(2.6, 11, 2.6, 0, 5, 0, '#cbbb9e', '#ddd0b6')], roof = new THREE.ConeGeometry(2.3, 4, 4);
    roof.rotateY(Math.PI / 4);
    roof.translate(0, 12.5, 0);
    wood.push(clean(tint(roof, '#7f4636', '#9a5c48', 10, 14)));
    for (const [x, z] of [[0, 1.32], [0, -1.32], [1.32, 0], [-1.32, 0]]) wood.push(box(x ? 0.06 : 0.9, 1.6, z ? 0.06 : 0.9, x, 8.4, z, '#33393f'));
    return { wood, perches: [[0, 14.5, 0, 0.6]], r: 2 };
  },
  pylon() {
    const wood = [], h = 15;
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) wood.push(limb([x * 1.7, -0.4, z * 1.7], [x * 0.3, h, z * 0.3], 0.08, 0.05, '#7d858c', 4));
    for (let i = 0; i < 6; i++) {
      const a = lerp(1.7, 0.3, i / 6), b = lerp(1.7, 0.3, (i + 1) / 6), y = (h * i) / 6, y2 = (h * (i + 1)) / 6;
      wood.push(limb([-a, y, a], [b, y2, b], 0.035, 0.035, '#7d858c', 3), limb([a, y, -a], [-b, y2, -b], 0.035, 0.035, '#7d858c', 3), limb([a, y, a], [b, y2, -b], 0.035, 0.035, '#7d858c', 3), limb([-a, y, -a], [-b, y2, b], 0.035, 0.035, '#7d858c', 3));
    }
    wood.push(limb([0, 13, -3.4], [0, 13, 3.4], 0.08, 0.08, '#7d858c', 4), limb([0, 10.8, -4], [0, 10.8, 4], 0.08, 0.08, '#7d858c', 4));
    return { wood, perches: [[0, h + 0.1, 0, 0.6]], r: 1.4, wires: [[13, -3.2], [13, 3.2], [10.8, -3.8], [10.8, 3.8]] };
  },
  floe(r) {
    const g = rough(new THREE.CylinderGeometry(5, 4.4, 1.5, 11, 1), r, 0.3);
    return { rock: [clean(tint(g, '#8fc0d6', '#f6fafb', -0.7, 0.4))], perches: [[0, 0.75, 0, 3.6]], r: 0, floats: true };
  },
  berg(r) {
    const a = rough(new THREE.CylinderGeometry(5, 8, 13, 9, 2), r, 0.32), b = rough(new THREE.CylinderGeometry(2.4, 4.4, 9, 7, 2), r, 0.3);
    a.translate(0, 3.4, 0);
    b.translate(4.6, 2, 3);
    return { rock: [clean(tint(a, '#7fb4cf', '#f8fbfc', -2, 6)), clean(tint(b, '#7fb4cf', '#f8fbfc', -2, 5))], perches: [[0, 10, 0, 3]], r: 6.5, floats: true };
  },
  log: (r) => ({ wood: [limb([-2.6, 0, 0], [2.6, 0.1, 0.3], 0.42, 0.32, '#6f5a48', 9), limb([0.8, 0.1, 0], [1.5, 1.2, -0.5], 0.12, 0.06, '#6f5a48', 5)], leaf: [puff(r, 1, -0.2, 0.6, 1.6, 0.16, 0.9, 16, 0.3, '#5d7a4a')], perches: [[0, 0.42, 0.1, 1.8]], r: 0, floats: true }),
  buoy() {
    const wood = [limb([0, -0.8, 0], [0, 0.6, 0], 1.3, 1.1, '#c23a2c', 12), box(0.5, 0.5, 0.5, 0, 4.1, 0, '#f2cf5a')];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      wood.push(limb([Math.cos(a), 0.5, Math.sin(a)], [Math.cos(a) * 0.3, 3.9, Math.sin(a) * 0.3], 0.07, 0.07, '#b8402f', 5));
    }
    return { wood, perches: [[0, 4.38, 0, 0.7]], r: 1.1, floats: true };
  },
  termite(r) {
    const g = rough(new THREE.ConeGeometry(1.4, 4.6, 9, 4), r, 0.3);
    g.translate(0, 1.9, 0);
    return { rock: [clean(tint(g, '#94512f', '#c07a4e', 0, 4))], perches: [[0, 4.1, 0, 0.6]], r: 1.1 };
  },
  cactus() {
    const c = '#6d8f58';
    return { wood: [limb([0, -0.4, 0], [0, 6, 0], 0.5, 0.42, c, 9), limb([0, 2.4, 0], [1.4, 2.7, 0], 0.3, 0.3, c, 8), limb([1.4, 2.5, 0], [1.4, 4.6, 0], 0.32, 0.28, c, 8), limb([0, 3.4, 0], [-1.2, 3.6, 0.3], 0.28, 0.28, c, 8), limb([-1.2, 3.4, 0.3], [-1.2, 5.2, 0.3], 0.3, 0.26, c, 8)], perches: [[0, 6.05, 0, 0.5]], r: 0.8 };
  },
  burrow(r) {
    const g = new THREE.SphereGeometry(1.5, 12, 6, 0, TAU, 0, Math.PI / 2);
    g.scale(1, 0.55, 1);
    const hole = new THREE.CircleGeometry(0.45, 12);
    hole.rotateY(Math.PI / 2);
    hole.translate(1.42, 0.3, 0);
    return { wood: [clean(tint(g, '#6b5638', '#8a7350', 0, 0.8)), clean(tint(hole, '#120c08'))], blade: [blades(r, 40, 0.8, 1.3, 0.035, ['#8c8a4c', '#b0a45c'], 0.5).translate(-0.5, 0.6, 0)], perches: [], r: 0 };
  },
};
T.maple = (r, c = '#6f9a44') => T.oak(r, c);
T.holmoak = (r, c = '#5a6f45') => T.oak(r, c);
T.argan = (r, c = '#7a8a4c') => T.olive(r, c);

export const SMALL = new Set(['grass', 'tallgrass', 'tussock', 'cotton', 'poppies', 'tundraflowers', 'dwarfwillow', 'thorn', 'broadleaf', 'driftwood', 'bush', 'rock', 'reeds']);
export const COVER = new Set(['bush', 'tallgrass', 'reeds', 'dwarfwillow', 'broadleaf', 'tussock', 'mangrove', 'thorn', 'burrow']);
const kits = new Map();
export function kit(kind, color, variant = 0, far = 0) {
  const key = `${kind}|${color || ''}|${variant}|${far}`;
  if (kits.has(key)) return kits.get(key);
  lod = far;
  const k = T[kind](rng(variant * 101 + kind.length * 7 + 3), color);
  lod = 0;
  const parts = [];
  for (const [n, m] of [['wood', 'bark'], ['rock', 'rock'], ['leaf', 'leaf'], ['blade', k.bladeStiff ? 'bark' : 'blade']])
    if (k[n]?.length) {
      const geo = mergeGeometries(k[n].map((g) => clean(g)));
      let material = mat(m);
      if (n === 'blade' && k.bladeStiff) {
        material = mats.frond ??= Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), { onBeforeCompile: (s) => { sway(s, 0.008); softNormals(s); }, customProgramCacheKey: () => 'frond' });
      }
      parts.push({ geo, mat: material, small: SMALL.has(kind) });
    }
  const out = { parts, perches: k.perches, r: k.r, floats: k.floats, wires: k.wires };
  kits.set(key, out);
  return out;
}
export { lin, blades, puff, limb, clean, tint, rough, box, mat, mix, softNormals };
