// Small particles: splashes, feathers, rain, snow, dust and glints. One draw call.
import * as THREE from 'three';
import { lin } from '../gfx/flora.js';

const MAX = 1600;
export class Fx {
  constructor(scene) {
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 4);
    this.size = new Float32Array(MAX);
    this.p = [];
    const g = (this.geo = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('tint', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { h: { value: 700 } },
      vertexShader: 'attribute vec4 tint; attribute float size; varying vec4 c; uniform float h; void main(){ c = tint; vec4 v = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(size * h / -v.z, 1., 90.); }',
      fragmentShader: 'varying vec4 c; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(c.rgb, c.a * smoothstep(1., .35, d));\n#include <colorspace_fragment>\n }',
    });
    this.mesh = new THREE.Points(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }
  add(x, y, z, o) {
    if (this.p.length >= MAX) this.p.shift();
    this.p.push({ x, y, z, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, life: 1, t: 0, size: 0.1, a: 1, c: WHITE, ...o });
  }
  burst(x, y, z, n, o = {}) {
    const c = lin(o.color || '#ffffff'), v = o.v ?? 3;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, u = Math.random();
      this.add(x, y, z, { vx: Math.cos(a) * v * u, vz: Math.sin(a) * v * u, vy: (o.up ?? 2) * (0.4 + Math.random()), g: o.g ?? 7, life: (o.life ?? 0.8) * (0.6 + Math.random() * 0.7), size: (o.size ?? 0.1) * (0.6 + Math.random() * 0.8), c, a: o.a ?? 0.9, drag: o.drag ?? 0.4, floor: o.floor });
    }
  }
  splash(x, z, k = 1) { this.burst(x, 0.05, z, Math.round(26 * k), { color: '#eaf6fa', v: 2.4 * k, up: 3.2 * k, size: 0.13, life: 0.8 }); }
  feathers(x, y, z, color, n = 10) { this.burst(x, y, z, n, { color, v: 1.6, up: 0.6, g: 0.7, size: 0.12, life: 2.2, drag: 1.4 }); }
  update(dt) {
    const P = this.p;
    for (let i = P.length - 1; i >= 0; i--) {
      const q = P[i];
      q.t += dt;
      if (q.t > q.life || (q.floor !== undefined && q.y < q.floor)) { P[i] = P[P.length - 1]; P.pop(); continue; }
      const k = Math.exp(-q.drag * dt);
      q.vx *= k; q.vz *= k; q.vy = q.vy * k - q.g * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    }
    for (let i = 0; i < P.length; i++) {
      const q = P[i];
      this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z;
      this.col[i * 4] = q.c.r; this.col[i * 4 + 1] = q.c.g; this.col[i * 4 + 2] = q.c.b; this.col[i * 4 + 3] = q.a * Math.min(1, (1 - q.t / q.life) * 2.5, q.t * 12);
      this.size[i] = q.size;
    }
    this.geo.setDrawRange(0, P.length);
    for (const k of ['position', 'tint', 'size']) this.geo.attributes[k].needsUpdate = true;
  }
  clear() { this.p.length = 0; }
}
const WHITE = new THREE.Color(1, 1, 1);
