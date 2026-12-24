// The camera that follows behind the bird.
import * as THREE from 'three';
import { clamp, damp, lerp } from '../util.js';

export class Rig {
  constructor(aspect) {
    this.cam = new THREE.PerspectiveCamera(58, aspect, 0.08, 9000);
    this.d = 3.4;
    this.shake = 0;
    this.at = new THREE.Vector3();
    this.zoom = 1;
  }
  snap() { this.fresh = true; }
  follow(dt, P, W) {
    const air = P.mode === 'air', fast = clamp((P.speed - P.F.cruise) / 14);
    const want = (air ? lerp(3.5, 4.5, fast) : P.mode === 'under' ? 3.6 : 2.5) * (this.span || 1) * this.zoom;
    this.d = this.fresh ? want : damp(this.d, want, 2.6, dt);
    const tilt = (air ? 0.2 : 0.26) - P.look * 0.85 - (air ? clamp(P.vy * 0.018, -0.42, 0.22) : 0);
    this.tilt = this.fresh ? tilt : damp(this.tilt, tilt, 5, dt);
    const a = P.cam, c = Math.cos(this.tilt), s = Math.sin(this.tilt), lift = air ? 0.35 : 0.3;
    // The bird is kept steady on screen; the point looked at trails very slightly
    const k = this.fresh ? 1 : 1 - Math.exp(-16 * dt);
    this.at.x += (P.x - this.at.x) * (this.fresh ? 1 : 1);
    this.at.z += (P.z - this.at.z) * (this.fresh ? 1 : 1);
    this.at.y += (P.y - this.at.y) * k;
    let x = this.at.x - Math.cos(a) * this.d * c, z = this.at.z + Math.sin(a) * this.d * c, y = this.at.y + lift + this.d * s;
    const under = P.mode === 'under';
    // Never look out from inside a house or a rock
    for (const q of W.solids) { if (q.r < 1.5 || y > q.top) continue; const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz), r = q.r + 0.7; if (d < r && d > 0.01) { x = q.x + (dx / d) * r; z = q.z + (dz / d) * r; } }
    if (!under) y = Math.max(y, W.ground(x, z) + 0.45, W.noWater ? -99 : W.wave(x, z) + 0.4);
    else y = Math.min(y, -0.35);
    this.cam.position.set(x, y, z);
    this.shake = Math.max(0, this.shake - dt * 1.8);
    if (this.shake > 0) {
      const q = this.shake * this.shake * 0.16, t = performance.now() * 0.03;
      this.cam.position.x += Math.sin(t * 1.3) * q;
      this.cam.position.y += Math.sin(t * 1.7) * q;
    }
    this.cam.lookAt(this.at.x + Math.cos(a) * 1.6, this.at.y + lift, this.at.z - Math.sin(a) * 1.6);
    const fov = 58 + (air ? fast * 11 : 0);
    this.cam.fov = this.fresh ? fov : damp(this.cam.fov, fov, 3, dt);
    this.cam.updateProjectionMatrix();
    this.fresh = false;
  }
  /** Looks at a point from a chosen place, for the egg and the nest. */
  hold(dt, from, to, rate = 3, fov = 42) {
    this._p ??= new THREE.Vector3();
    this._t ??= new THREE.Vector3();
    const k = this.fresh ? 1 : 1 - Math.exp(-rate * dt);
    if (this.fresh) { this._p.copy(from); this._t.copy(to); }
    this._p.lerp(from, k);
    this._t.lerp(to, k);
    this.cam.position.copy(this._p);
    this.cam.lookAt(this._t);
    this.cam.fov = this.fresh ? fov : damp(this.cam.fov, fov, 3, dt);
    this.cam.updateProjectionMatrix();
    this.fresh = false;
  }
}
