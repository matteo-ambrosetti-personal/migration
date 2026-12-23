// Small and large animals as light 3D models: food, mammals, reptiles, fish and flowers.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lin } from '../gfx/flora.js';
import { TAU, shade, clamp } from '../util.js';

const paint = (g, c, under) => {
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute('uv');
  const a = lin(c), b = lin(under || shade(c, -0.12)), n = g.attributes.normal, col = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) { const q = n.getY(i) < -0.2 ? b : a; col[i * 3] = q.r; col[i * 3 + 1] = q.g; col[i * 3 + 2] = q.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
};
/** Ellipsoid, or a capsule between two points. */
const ball = (c, x, y, z, rx, ry = rx, rz = rx, under, seg = 9) => paint(new THREE.SphereGeometry(1, seg, Math.ceil(seg * 0.7)).scale(rx, ry, rz).translate(x, y, z), c, under);
const rod = (c, a, b, r0, r1 = r0, seg = 6, under) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, l, seg, 1);
  g.translate(0, l / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate(...a);
  return paint(g, c, under);
};
const cone = (c, x, y, z, r, h, rx = 0, rz = 0, seg = 5) => paint(new THREE.ConeGeometry(r, h, seg).rotateX(rx).rotateZ(rz).translate(x, y, z), c);
const quad = (c, pts) => { // flat fin or wing: triangle fan
  const v = [];
  for (let i = 1; i < pts.length - 1; i++) v.push(...pts[0], ...pts[i], ...pts[i + 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2));
  return paint(g, c, c);
};
const join = (...a) => mergeGeometries(a);
export const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
export const wet = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, side: THREE.DoubleSide, transparent: true, opacity: 0.86, depthWrite: true });

// ---------------------------------------------------------------- food (about 1 unit long, forward +x)
const fishGeo = (c, belly, tall = 0.19, stripe) => join(
  ball(c, 0, 0, 0, 0.42, tall, 0.1, belly), quad(c, [[-0.36, 0, 0], [-0.62, 0.2, 0], [-0.54, 0, 0], [-0.62, -0.2, 0]]), quad(shade(c, -0.15), [[0.1, tall * 0.9, 0], [-0.05, tall * 1.5, 0], [-0.22, tall * 0.7, 0]]),
  ball('#111318', 0.3, 0.03, 0.075, 0.025), ball('#111318', 0.3, 0.03, -0.075, 0.025), ...(stripe ? [ball(stripe, 0, 0.05, 0, 0.38, 0.03, 0.104)] : []));
const bug = (c, l, w, h, legs = 1, wing) => join(
  ball(c, 0, h, 0, l * 0.5, w, w), ball(shade(c, -0.25), l * 0.52, h + 0.01, 0, l * 0.15, w * 0.8, w * 0.8),
  ...(legs ? [-1, 1].flatMap((s) => [-0.25, 0.05, 0.3].map((x) => rod(shade(c, -0.3), [x * l, h, s * w * 0.7], [x * l * 1.4, 0, s * w * 2.1], 0.012, 0.008, 3))) : []),
  ...(wing ? [-1, 1].map((s) => quad(wing, [[l * 0.25, h + w * 0.9, 0], [-l * 0.75, h + w * 1.2, s * w * 1.4], [-l * 0.85, h + w * 1.1, s * w * 0.4]])) : []));
const hopper = (c) => join(bug(c, 0.55, 0.075, 0.15, 1, shade(c, -0.15)), ...[-1, 1].flatMap((s) => [rod(c, [-0.05, 0.14, s * 0.08], [-0.28, 0.36, s * 0.16], 0.035, 0.02, 4), rod(shade(c, -0.2), [-0.28, 0.36, s * 0.16], [-0.42, 0, s * 0.18], 0.016, 0.012, 3), rod(shade(c, -0.2), [0.3, 0.18, s * 0.03], [0.62, 0.32, s * 0.12], 0.008, 0.005, 3)]));
const segs = (c, c2, n, r, hair) => join(...Array.from({ length: n }, (_, i) => ball(i % 2 ? c2 : c, (i / (n - 1) - 0.5) * r * n * 1.25, r + Math.sin((i / (n - 1)) * Math.PI) * r * 0.5, 0, r * 0.95, r, r, undefined, 6)),
  ...(hair ? Array.from({ length: n * 5 }, (_, i) => { const a = (i % 5) / 4 * Math.PI, x = ((i / 5 | 0) / (n - 1) - 0.5) * r * n * 1.25; return rod(hair, [x, r, 0], [x + 0.02, r + Math.sin(a) * r * 2.2, Math.cos(a) * r * 2.2], 0.006, 0.002, 3); }) : []));
export const FOOD = {
  smallfish: () => fishGeo('#5c7f93', '#dfe9ec', 0.13),
  capelin: () => fishGeo('#557a6f', '#e8eee9', 0.11),
  menhaden: () => fishGeo('#5f7c86', '#dcd9b8', 0.22, '#c9b25a'),
  mullet: () => fishGeo('#6d7c74', '#dcdfd6', 0.16),
  bonefish: () => fishGeo('#9fb2a4', '#f0f3ec', 0.14),
  reeffish: () => fishGeo('#3f8fa3', '#e7c74e', 0.24, '#e7c74e'),
  riverfish: () => fishGeo('#6c5a3c', '#cfa95c', 0.2, '#3d3222'),
  sardine: () => fishGeo('#3d6f8d', '#e4ecef', 0.12, '#c8d5da'),
  squid: () => join(ball('#d89a8a', 0.1, 0, 0, 0.34, 0.11, 0.11, '#efc8ba'), quad('#d07f72', [[0.42, 0, 0], [0.2, 0, 0.24], [0.12, 0, 0]]), quad('#d07f72', [[0.42, 0, 0], [0.2, 0, -0.24], [0.12, 0, 0]]), ball('#17181c', -0.2, 0.02, 0.09, 0.035), ball('#17181c', -0.2, 0.02, -0.09, 0.035), ...Array.from({ length: 8 }, (_, i) => rod('#d89a8a', [-0.2, Math.sin(i * 0.8) * 0.05, Math.cos(i * 0.8) * 0.05], [-0.62, Math.sin(i * 0.8) * 0.09, Math.cos(i * 0.8) * 0.09], 0.018, 0.006, 4))),
  krill: () => join(ball('#e8705c', 0, 0, 0, 0.13, 0.045, 0.04), rod('#f0a08c', [-0.1, 0, 0], [-0.24, -0.06, 0], 0.03, 0.012, 4), ball('#111', 0.12, 0.03, 0.03, 0.018), ball('#111', 0.12, 0.03, -0.03, 0.018)),
  gnat: () => bug('#3a3230', 0.12, 0.03, 0, 0),
  moth: () => bug('#a08a6c', 0.26, 0.055, 0, 0),
  grasshopper: () => hopper('#8fa044'),
  locust: () => hopper('#c39a4c'),
  cricket: () => hopper('#4c3b2a'),
  beetle: () => bug('#2f3a2e', 0.34, 0.11, 0.11),
  termite: () => bug('#c98f5a', 0.24, 0.05, 0.06),
  sawfly: () => bug('#c08a2c', 0.24, 0.05, 0.07, 1, '#e8e2cc'),
  spider: () => join(ball('#5b4a3a', -0.06, 0.12, 0, 0.1, 0.08, 0.08), ball('#6d5a46', 0.07, 0.11, 0, 0.055), ...[-1, 1].flatMap((s) => [0, 1, 2, 3].flatMap((i) => [rod('#4c3d30', [0.05, 0.11, 0], [0.1 - i * 0.08, 0.2, s * 0.17], 0.01, 0.008, 3), rod('#4c3d30', [0.1 - i * 0.08, 0.2, s * 0.17], [0.17 - i * 0.12, 0, s * 0.28], 0.008, 0.005, 3)]))),
  centipede: () => segs('#8a4f2a', '#6d3d22', 11, 0.035, '#c98a4a'),
  caterpillar: () => segs('#3a3026', '#c8862c', 9, 0.05, '#e9dcc0'),
  worm: () => segs('#c87868', '#b86a5c', 10, 0.035),
  ragworm: () => segs('#b8543c', '#8f6a4a', 12, 0.034, '#d88a6a'),
  clam: () => join(ball('#cdbfa4', 0, 0.09, 0, 0.17, 0.09, 0.13, '#e8dfcb'), ball('#a8957a', 0, 0.11, 0, 0.12, 0.085, 0.1)),
  crab: () => join(ball('#b8653c', 0, 0.1, 0, 0.13, 0.07, 0.18), ...[-1, 1].flatMap((s) => [ball('#c8744a', 0.17, 0.1, s * 0.15, 0.06, 0.045, 0.04), ...[0, 1, 2].map((i) => rod('#a05632', [0.02 - i * 0.05, 0.1, s * 0.14], [0.03 - i * 0.09, 0, s * 0.32], 0.014, 0.008, 3))])),
  snail: () => join(ball('#b0895a', -0.02, 0.13, 0, 0.11, 0.11, 0.08), ball('#8c6a42', -0.02, 0.14, 0, 0.06, 0.06, 0.09), rod('#c8b498', [-0.16, 0.03, 0], [0.18, 0.04, 0], 0.045, 0.03, 5), rod('#c8b498', [0.16, 0.05, 0.02], [0.22, 0.14, 0.05], 0.01, 0.008, 3), rod('#c8b498', [0.16, 0.05, -0.02], [0.22, 0.14, -0.05], 0.01, 0.008, 3)),
  frog: () => join(ball('#7a9440', 0, 0.14, 0, 0.21, 0.11, 0.14, '#e4e2b8'), ball('#7a9440', 0.17, 0.19, 0, 0.11, 0.08, 0.11, '#e4e2b8'), ...[-1, 1].flatMap((s) => [ball('#d8b83c', 0.19, 0.27, s * 0.065, 0.035), ball('#111', 0.21, 0.275, s * 0.075, 0.02), rod('#6d8638', [-0.12, 0.13, s * 0.1], [0.04, 0.12, s * 0.26], 0.045, 0.03, 5), rod('#6d8638', [0.04, 0.12, s * 0.26], [-0.14, 0.01, s * 0.26], 0.03, 0.018, 4), rod('#6d8638', [0.12, 0.12, s * 0.1], [0.16, 0, s * 0.17], 0.024, 0.018, 4)])),
  vole: () => join(ball('#7c5f42', 0, 0.14, 0, 0.24, 0.13, 0.13, '#cbbca4'), ball('#7c5f42', 0.23, 0.15, 0, 0.11, 0.09, 0.09), ball('#111', 0.3, 0.18, 0.055, 0.016), ball('#111', 0.3, 0.18, -0.055, 0.016), ball('#a98870', 0.17, 0.23, 0.07, 0.03), ball('#a98870', 0.17, 0.23, -0.07, 0.03), rod('#5c4632', [-0.22, 0.1, 0], [-0.44, 0.05, 0.05], 0.014, 0.006, 4), ...[-1, 1].flatMap((s) => [ball('#c9a48c', 0.12, 0.02, s * 0.08, 0.035, 0.02, 0.025), ball('#c9a48c', -0.12, 0.02, s * 0.09, 0.04, 0.02, 0.025)])),
  lizard: () => join(ball('#8a7a4c', 0, 0.07, 0, 0.17, 0.05, 0.06, '#d8cfa8'), ball('#8a7a4c', 0.2, 0.09, 0, 0.08, 0.04, 0.05), rod('#7a6a40', [-0.14, 0.06, 0], [-0.46, 0.02, 0.08], 0.03, 0.006, 5), ...[-1, 1].flatMap((s) => [rod('#7a6a40', [0.1, 0.06, s * 0.04], [0.15, 0, s * 0.14], 0.013, 0.01, 3), rod('#7a6a40', [-0.1, 0.06, s * 0.04], [-0.13, 0, s * 0.15], 0.014, 0.01, 3)])),
  grain: () => join(...Array.from({ length: 9 }, (_, i) => ball(i % 2 ? '#d8b45c' : '#c89f48', Math.sin(i * 2.4) * 0.2, 0.03, Math.cos(i * 2.4) * 0.2, 0.05, 0.024, 0.024, undefined, 5))),
};
const cache = new Map();
export const foodGeo = (k) => { if (!cache.has(k)) cache.set(k, (FOOD[k] || FOOD.beetle)()); return cache.get(k); };

/** Nectar flowers: several stems with long tubes the bill fits into. */
export function flowerGeo(color, seed = 0) {
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const a = seed + i * 2.4, r = 0.12 + (i % 3) * 0.16, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.95 + ((i * 37) % 10) * 0.055;
    parts.push(rod('#5d8a3c', [x * 0.4, 0, z * 0.4], [x, h, z], 0.018, 0.012, 4));
    for (let k = 0; k < 3; k++) {
      const b = a + k * 2.1, y = h - k * 0.13, dx = Math.cos(b), dz = Math.sin(b);
      parts.push(rod(color, [x, y, z], [x + dx * 0.15, y + 0.03, z + dz * 0.15], 0.022, 0.05, 6));
      parts.push(ball(shade(color, 0.3), x + dx * 0.16, y + 0.03, z + dz * 0.16, 0.055, 0.05, 0.055, undefined, 6));
    }
    const b = a + 1, lx = Math.cos(b) * 0.24, lz = Math.sin(b) * 0.24;
    parts.push(quad('#6f9c46', [[x * 0.7, h * 0.4, z * 0.7], [x * 0.7 + lx * 0.6 - lz * 0.3, h * 0.5, z * 0.7 + lz * 0.6 + lx * 0.3], [x * 0.7 + lx, h * 0.45, z * 0.7 + lz], [x * 0.7 + lx * 0.6 + lz * 0.3, h * 0.5, z * 0.7 + lz * 0.6 - lx * 0.3]]));
  }
  return join(...parts);
}

// ---------------------------------------------------------------- mammals and reptiles
const BEASTS = {
  fox: { c: '#c8703a', u: '#efe2d0', l: 1.5, h: 0.75, leg: 0.05, ear: 1, tail: 0.8, tip: '#f4ece0', snout: 0.24, voice: 'bark', name: 'Red fox' },
  arcticFox: { c: '#8f8272', u: '#d8cdb8', l: 1.35, h: 0.66, leg: 0.055, ear: 0.7, tail: 0.75, tip: '#d8cdb8', snout: 0.18, voice: 'bark', name: 'Arctic fox' },
  wolf: { c: '#8c8276', u: '#d5cbbb', l: 2.4, h: 1.35, leg: 0.08, ear: 0.9, tail: 0.8, snout: 0.36, voice: 'growl', name: 'Wolf' },
  jackal: { c: '#b08a55', u: '#e6d6b8', l: 1.7, h: 0.95, leg: 0.05, ear: 1.3, tail: 0.6, tip: '#2f2822', snout: 0.28, back: '#5c5148', voice: 'bark', name: 'Black-backed jackal' },
  dog: { c: '#a8794a', u: '#d8bb94', l: 1.9, h: 1.05, leg: 0.07, ear: 0.7, tail: 0.5, snout: 0.3, voice: 'bark', name: 'Stray dog' },
  cat: { c: '#8a7c6c', u: '#e4dccf', l: 1.15, h: 0.6, leg: 0.045, ear: 0.9, tail: 0.75, snout: 0.09, voice: 'mew', name: 'Domestic cat' },
  marten: { c: '#6b4a32', u: '#efe4cc', l: 1.2, h: 0.42, leg: 0.045, ear: 0.6, tail: 0.75, snout: 0.14, voice: 'growl', name: 'Stone marten' },
  genet: { c: '#b8a37c', u: '#e6dac0', l: 1.2, h: 0.42, leg: 0.04, ear: 0.9, tail: 1, snout: 0.15, spots: '#3c3228', voice: 'growl', name: 'Genet' },
  lion: { c: '#c8a062', u: '#e8d4a8', l: 3.2, h: 1.7, leg: 0.13, ear: 0.5, tail: 0.9, tip: '#4a3524', snout: 0.3, voice: 'growl', name: 'Lioness' },
  bear: { c: '#eee8d8', u: '#dcd4c0', l: 3.4, h: 1.9, leg: 0.2, ear: 0.35, tail: 0.1, snout: 0.42, fat: 1.35, voice: 'growl', name: 'Polar bear' },
  fishingCat: { c: '#7c7460', u: '#d5ccb4', l: 1.5, h: 0.72, leg: 0.06, ear: 0.6, tail: 0.45, snout: 0.12, spots: '#33302a', voice: 'growl', name: 'Fishing cat' },
  raccoon: { c: '#807a70', u: '#b8b0a0', l: 1.15, h: 0.55, leg: 0.055, ear: 0.7, tail: 0.6, tip: '#2f2c2a', snout: 0.15, mask: '#26262a', fat: 1.25, voice: 'growl', name: 'Raccoon' },
};
export { BEASTS };
const PART = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
/** A four-legged animal with jointed legs. update(phase, crouch) moves it. */
export class Beast {
  constructor(kind, k = 1) {
    const B = (this.B = BEASTS[kind]), { l, h, c, u } = B, f = B.fat || 1, w = l * 0.12 * f, g = (this.group = new THREE.Group());
    const body = [ball(c, l * 0.02, h, 0, l * 0.31, l * 0.115 * f, w * 0.92, u), ball(c, l * 0.2, h + l * 0.01, 0, l * 0.13, l * 0.13 * f, w, u), ball(c, -l * 0.2, h, 0, l * 0.13, l * 0.12 * f, w, u), rod(c, [l * 0.24, h + l * 0.03, 0], [l * 0.4, h + l * 0.15, 0], l * 0.085 * f, l * 0.065 * f, 8)];
    if (B.back) body.push(ball(B.back, -l * 0.02, h + l * 0.045, 0, l * 0.26, l * 0.08, w * 0.7));
    if (B.spots) for (let i = 0; i < 16; i++) body.push(ball(B.spots, (((i * 7) % 16) / 16 - 0.5) * l * 0.5, h + l * 0.05 * Math.cos(i * 1.9), (i % 2 ? 1 : -1) * w * 0.86, l * 0.02, l * 0.018, l * 0.014, undefined, 5));
    this.body = new THREE.Mesh(join(...body), PART);
    const hr = l * 0.085, s = B.snout * l * 0.42;
    const head = [ball(c, 0, 0, 0, hr * 1.1, hr, hr, u), rod(c, [hr * 0.6, -hr * 0.2, 0], [hr * 0.6 + s, -hr * 0.4, 0], hr * 0.55, hr * 0.3, 7, u), ball('#17181c', hr * 0.65 + s, -hr * 0.3, 0, hr * 0.2)];
    for (const q of [1, -1]) head.push(cone(shade(c, -0.1), -hr * 0.2, hr * (0.8 + B.ear * 0.35), q * hr * 0.6, hr * 0.36, hr * B.ear * 1.1, q * 0.15), ball('#1b1512', hr * 0.78, hr * 0.22, q * hr * 0.52, hr * 0.15), ...(B.mask ? [ball(B.mask, hr * 0.66, hr * 0.16, q * hr * 0.46, hr * 0.3, hr * 0.22, hr * 0.24)] : []));
    this.head = new THREE.Mesh(join(...head), PART);
    this.head.position.set(l * 0.43, h + l * 0.19, 0);
    const tl = B.tail * l * 0.42, tail = [rod(c, [0, 0, 0], [-tl * 0.7, -tl * 0.28, 0], l * 0.03, l * 0.05, 6), rod(B.tip || c, [-tl * 0.7, -tl * 0.28, 0], [-tl, -tl * 0.3, 0], l * 0.05, l * 0.01, 6)];
    this.tail = new THREE.Mesh(join(...tail), PART);
    this.tail.position.set(-l * 0.31, h + l * 0.05, 0);
    this.legs = [[0.22, 1], [0.22, -1], [-0.24, 1], [-0.24, -1]].map(([x, z], i) => {
      const t = B.leg * l * 0.5, a = new THREE.Mesh(join(rod(c, [0, 0, 0], [i < 2 ? -0.02 : -l * 0.05, -h * 0.5, 0], t * 1.6, t, 6), rod(shade(c, -0.12), [i < 2 ? -0.02 : -l * 0.05, -h * 0.5, 0], [0, -h * 0.97, 0], t, t * 0.8, 6), ball(shade(c, -0.12), l * 0.015, -h * 0.97, 0, t * 1.4, t * 0.8, t)), PART);
      a.position.set(x * l, h, z * w * 0.6);
      return a;
    });
    g.add(this.body, this.head, this.tail, ...this.legs);
    g.scale.setScalar(k);
    g.traverse((m) => { m.castShadow = true; m.frustumCulled = false; });
  }
  update(ph, run = 0, crouch = 0, gape = 0) {
    const a = 0.35 + run * 0.4;
    this.legs.forEach((m, i) => (m.rotation.z = Math.sin(ph * TAU + (run > 0.6 ? (i < 2 ? 0 : 2.4) : i === 0 || i === 3 ? 0 : Math.PI)) * a * clamp(run * 3)));
    const y = -crouch * this.B.h * 0.32;
    this.body.position.y = y + Math.abs(Math.sin(ph * TAU)) * run * 0.05;
    this.head.position.y = this.B.h + this.B.l * 0.19 + y * 1.5;
    this.head.rotation.z = -crouch * 0.1 + gape * 0.3;
    this.tail.rotation.z = Math.sin(ph * 5) * 0.08 + run * 0.35;
    this.legs.forEach((m) => (m.position.y = this.B.h + y * 0.6, m.scale.y = 1 - crouch * 0.2));
  }
  dispose() { this.group.removeFromParent(); this.group.traverse((m) => m.geometry?.dispose()); }
}

/** Hunters that wait in the water, drawn from the surface up. */
export const LURKERS = {
  seal: { name: 'Leopard seal', voice: 'growl', geo: () => join(ball('#6d7780', -0.5, 0, 0, 1.5, 0.42, 0.42, '#d5dade', 12), ball('#77828b', 1.1, 0.12, 0, 0.52, 0.27, 0.27, '#e4e8ea', 12), rod('#77828b', [1.3, 0.16, 0], [1.75, 0.12, 0], 0.2, 0.13, 8, '#e4e8ea'), rod('#c9d0d4', [1.25, -0.08, 0], [1.68, -0.12, 0], 0.14, 0.09, 8), ball('#0e0f12', 1.35, 0.27, 0.15, 0.05), ball('#0e0f12', 1.35, 0.27, -0.15, 0.05)) },
  shark: { name: 'Shark', voice: 'growl', geo: () => join(ball('#7f8a90', 0, 0, 0, 1.6, 0.36, 0.36, '#e4e8e8', 12), quad('#6d787e', [[0.35, 0.3, 0], [-0.25, 0.95, 0], [-0.3, 0.3, 0]]), quad('#6d787e', [[-1.5, 0, 0], [-2.1, 0.65, 0], [-1.8, 0, 0], [-2, -0.35, 0]]), quad('#6d787e', [[0.5, -0.1, 0.3], [-0.1, -0.2, 1], [0.05, -0.1, 0.3]]), quad('#6d787e', [[0.5, -0.1, -0.3], [-0.1, -0.2, -1], [0.05, -0.1, -0.3]]), ball('#0e0f12', 1.15, 0.08, 0.2, 0.05), ball('#0e0f12', 1.15, 0.08, -0.2, 0.05)) },
  caiman: { name: 'Black caiman', voice: 'growl', geo: () => join(ball('#33362c', -0.3, 0, 0, 1.1, 0.26, 0.36, '#a89f7c', 12), rod('#33362c', [0.7, 0.06, 0], [1.8, 0.02, 0], 0.24, 0.14, 8, '#a89f7c'), rod('#33362c', [-1.2, 0, 0], [-2.6, -0.02, 0.3], 0.2, 0.04, 7), ball('#3c4034', 0.85, 0.26, 0.13, 0.08), ball('#3c4034', 0.85, 0.26, -0.13, 0.08), ball('#d8b83c', 0.9, 0.29, 0.17, 0.04), ball('#d8b83c', 0.9, 0.29, -0.17, 0.04), ...Array.from({ length: 9 }, (_, i) => cone('#26291f', 0.5 - i * 0.3, 0.28 - Math.max(0, i - 5) * 0.05, 0, 0.09, 0.16))) },
};
export const lurkerMesh = (k) => { const m = new THREE.Mesh(LURKERS[k].geo(), skin); m.frustumCulled = false; return m; };

/** Friendly large animals that make a place feel lived in. */
export const HERDS = { reindeer: ['#8a7460', '#e4dccc', 2.6, 1.7, 1], yak: ['#33291f', '#4a3c2e', 3, 1.6, 1, 1.7], wildebeest: ['#6b6258', '#8a8074', 2.8, 1.8, 1], kob: ['#a8703a', '#efe2cc', 2.2, 1.35, 1], elephant: ['#7f7a74', '#8c8680', 5.5, 3.6, 0, 1.7], muskox: ['#4a3826', '#6b543c', 2.8, 1.5, 1, 1.6], kiang: ['#a8703f', '#f1e6d2', 2.6, 1.65, 0], antelope: ['#b8976c', '#efe6d4', 2, 1.25, 1], cow: ['#8a5a3a', '#efe6da', 3, 1.7, 1, 1.3] };
export function herdBeast(kind) {
  const [c, u, l, h, horns, fat] = HERDS[kind];
  BEASTS['_' + kind] ??= { c, u, l, h, leg: 0.05, ear: 0.7, tail: 0.35, snout: 0.45, fat, name: kind };
  const b = new Beast('_' + kind);
  if (horns) {
    const m = new THREE.Mesh(join(...[1, -1].flatMap((s) => [rod('#4c4238', [0, 0.1, s * 0.08], [-0.15, 0.42, s * 0.34], 0.045, 0.03, 5), rod('#4c4238', [-0.15, 0.42, s * 0.34], [0.05, 0.75, s * 0.3], 0.03, 0.01, 5)])), PART);
    b.head.add(m);
  }
  if (kind === 'elephant') b.head.add(new THREE.Mesh(join(rod(c, [0.5, -0.1, 0], [0.8, -1.8, 0], 0.24, 0.1, 8), ball(c, -0.1, 0, 0.6, 0.3, 0.6, 0.12), ball(c, -0.1, 0, -0.6, 0.3, 0.6, 0.12), rod('#efe8d8', [0.5, -0.3, 0.2], [1, -0.7, 0.28], 0.07, 0.03, 5), rod('#efe8d8', [0.5, -0.3, -0.2], [1, -0.7, -0.28], 0.07, 0.03, 5)), PART));
  return b;
}
