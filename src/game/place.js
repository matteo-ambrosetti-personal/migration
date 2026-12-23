// One stop as a living scene: terrain, sky, water, weather and the interface the bird moves through.
import * as THREE from 'three';
import { Terrain, Sky, makeWater, waveAt, R } from '../gfx/terrain.js';
import { lin, wind as plantWind } from '../gfx/flora.js';
import { clamp, damp, lerp, noise, strSeed } from '../util.js';

export class Place {
  constructor(scene, id, o = {}) {
    this.scene = scene;
    this.id = id;
    this.sky = new Sky(scene);
    this.T = new Terrain(scene, id, o.seed ?? (strSeed(id) % 900) + 3);
    this.B = this.T.B;
    this.T.plant(o.scale ?? 1, o.density ?? 1);
    this.water = makeWater(this.T.tex, this.sky.u);
    scene.add(this.water);
    const w = this.water.material;
    w.depthWrite = false; // fish are drawn over the surface
    w.uniforms.col.value.copy(lin(this.B.water));
    w.uniforms.sea.value = this.sea = this.B.shape === 'sea' ? 1 : 0;
    this.swell = this.B.swell ?? (this.sea ? 1 : ['coast', 'strait'].includes(this.B.shape) ? 0.4 : 0.16);
    this.noWater = this.B.shape === 'dry';
    this.water.visible = !this.noWater;
    w.uniforms.swell.value = this.swell;
    this.perches = this.T.perches;
    this.solids = this.T.solids;
    this.bounds = R * 0.93;
    this.ceiling = 130;
    this.t = 0;
    this.tod = o.tod ?? 0.4;
    this.cloud = this.cloudTo = o.cloud ?? 0;
    this.storm = 0;
    this.gust = new THREE.Vector3();
    this.thermals = [];
    this.windK = this.B.wind ?? 0.6;
    this.windA = 0.7;
    this.light();
  }
  light() {
    this.sky.set(this.id, this.tod, { cloud: this.cloud, haze: this.haze || 0 });
    const f = this.scene.fog, u = this.water.material.uniforms;
    u.fogC.value.copy(f.color);
    u.fogR.value.set(f.near, f.far);
    this.night = this.sky.L.night;
  }
  ground(x, z) { return this.T.ground(x, z); }
  wave(x, z) { return this.noWater ? -1e9 : waveAt(x, z, this.t, this.swell); }
  wind(p) {
    const k = this.storm * 5.5;
    const g = this.gust;
    g.set(0, 0, 0);
    if (k > 0.05) {
      const n = noise(this.t * 0.7, 3) * 0.6 + 0.7;
      g.set(Math.cos(this.windA) * k * n, noise(this.t * 1.3, 8) * k * 0.35, Math.sin(this.windA) * k * n);
    }
    return g;
  }
  lift(p) {
    let l = 0;
    for (const h of this.thermals) {
      const d = Math.hypot(p.x - h.x, p.z - h.z);
      if (d < h.r && p.y < h.top) l = Math.max(l, h.k * clamp((1 - d / h.r) * 2.2) * clamp((h.top - p.y) / 10));
    }
    return l;
  }
  underCover(p) {
    return this.T.cover.some((c) => (c.x - p.x) ** 2 + (c.z - p.z) ** 2 < c.r * c.r && p.y - this.ground(c.x, c.z) < 1.8);
  }
  update(dt, focus) {
    this.t += dt;
    if (Math.abs(this.cloud - this.cloudTo) > 0.004) { this.cloud = damp(this.cloud, this.cloudTo, 0.5, dt); this.light(); }
    this.storm = damp(this.storm, this.stormTo || 0, 0.5, dt);
    plantWind.force.value = lerp(this.windK, 2.6, this.storm);
    this.sky.update(this.t, focus);
    this.T.update(this.t, focus);
    this.water.position.set(Math.round(focus.x / 8) * 8, 0, Math.round(focus.z / 8) * 8);
  }
  setTime(tod) { this.tod = tod; this.light(); }
  dispose() {
    this.T.dispose();
    this.scene.remove(this.sky.mesh, this.sky.hemi, this.sky.sun, this.sky.sun.target, this.water);
    this.sky.sun.shadow.map?.dispose();
    this.water.geometry.dispose();
    this.water.material.dispose();
  }
}
