// Everything alive around the player: food, neighbours and hunters.
import * as THREE from 'three';
import { FOODS } from '../data/foods.js';
import { NPCS } from '../data/npcs.js';
import { FLY } from '../data/flight.js';
import { Avatar } from './avatar.js';
import { foodGeo, flowerGeo, skin, Beast, BEASTS, LURKERS, lurkerMesh, herdBeast } from './models.js';
import { lin, blades } from '../gfx/flora.js';
import { angle } from './player.js';
import { clamp, damp, lerp, TAU, rng, rgb, shade } from '../util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const yawTo = (a, b) => Math.atan2(-(b.z - a.z), b.x - a.x);
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** A light bird for flocks: a body and two hinged wings. */
export class FlockBird {
  constructor(scene, look, size) {
    const L = look, g = (this.group = new THREE.Group()), m = (c) => new THREE.MeshStandardMaterial({ color: lin(c), roughness: 0.9, side: THREE.DoubleSide });
    const body = new THREE.Mesh(BODY, m(L.colors.back)), head = new THREE.Mesh(BALL, m(L.colors.head || L.colors.back)), belly = new THREE.Mesh(BODY, m(L.colors.belly));
    head.scale.setScalar(0.075);
    head.position.set(0.27, 0.05, 0);
    belly.scale.set(0.95, 0.9, 0.95);
    belly.position.y = -0.03;
    const w = m(L.wing.colors.up.sec || L.wing.colors.up.cov);
    this.w = [1, -1].map((s) => { const q = new THREE.Mesh(s > 0 ? WL : WR, w); q.position.y = 0.05; return q; });
    const tail = new THREE.Mesh(TAIL, m(L.tail.color));
    g.add(body, head, belly, tail, ...this.w);
    g.scale.setScalar(size);
    g.traverse((q) => (q.castShadow = true));
    this.ph = Math.random();
    scene.add(g);
  }
  update(dt, x, y, z, yaw, hz = 4, amp = 0.8, pitch = 0, roll = 0) {
    this.ph += dt * hz;
    const b = Math.sin(this.ph * TAU) * amp;
    this.w[0].rotation.x = -b;
    this.w[1].rotation.x = b;
    this.group.position.set(x, y, z);
    this.group.rotation.set(roll, yaw, pitch, 'YZX');
  }
  dispose() { this.group.removeFromParent(); this.group.traverse((m) => m.material?.dispose()); }
}
const BODY = new THREE.SphereGeometry(1, 9, 6).scale(0.3, 0.1, 0.1), BALL = new THREE.SphereGeometry(1, 8, 6);
const tri = (...p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); g.computeVertexNormals(); return g; };
const wing = (s) => tri([0.13, 0, 0], [-0.13, 0, 0], [0.14, 0, s * 0.3], [-0.13, 0, 0], [-0.1, 0, s * 0.3], [0.14, 0, s * 0.3], [0.14, 0, s * 0.3], [-0.1, 0, s * 0.3], [-0.12, 0, s * 0.68]);
const WL = wing(1), WR = wing(-1), TAIL = tri([-0.24, 0.02, 0.03], [-0.5, 0.02, 0.09], [-0.5, 0.02, -0.09]);

const FLYERS = new Set(['skua', 'corys', 'booby', 'albatross', 'laysan', 'tropicbird', 'frigatebird', 'swallow', 'tern', 'sabinesGull', 'shearwater', 'gull', 'harrier', 'buzzard', 'steppeBuzzard']);
const FLOATERS = new Set(['eider', 'duck', 'pelican', 'whitePelican']);
const WALKERS = new Set(['shelduck', 'emperorGoose', 'penguin', 'yellowEyedPenguin', 'kakapo', 'crane', 'demoiselle', 'blackNeckedCrane', 'crownedCrane', 'flamingo', 'blueHeron', 'bittern', 'blackStork', 'marabou', 'shoebill', 'oystercatcher', 'dunlin', 'curlew', 'plover', 'goldenPlover', 'crabPlover', 'ptarmigan', 'partridge', 'francolin', 'stork', 'goose', 'godwit', 'nightjar', 'hoopoe', 'pipit']);
const NF = { flap: 4, glide: 0.35 };

export class Life {
  /** G: { scene, P, W, fx, snd, emit(name, data), say(text), hidden, reach } */
  constructor(G) {
    this.G = G;
    this.r = rng((G.W.T.seed || 1) * 31 + 7);
    this.food = [];
    this.folk = [];
    this.hunters = [];
    this.herds = [];
    this.danger = null;
    this.t = 0;
  }
  /** Finds a random place that passes the test. */
  spot(test, near = { x: 0, z: 0 }, r0 = 12, r1 = 170) {
    const W = this.G.W;
    for (let i = 0; i < 260; i++) {
      const a = this.r() * TAU, d = lerp(r0, r1, Math.sqrt(this.r())) * (i > 160 ? 1.8 : 1), x = near.x + Math.cos(a) * d, z = near.z + Math.sin(a) * d;
      if (Math.hypot(x, z) > W.bounds) continue;
      const h = W.ground(x, z);
      if (test(h, x, z)) return { x, y: h, z };
    }
    return null;
  }
  open(x, z, r = 1.2) { return !this.G.W.solids.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + r); }

  // ------------------------------------------------------------ food
  addFood(id, n = 6, near) {
    const D = { id, ...FOODS[id] }, W = this.G.W, wet = W.B.wet, c = near || this.G.P;
    for (let i = 0; i < n; i++) {
      let p;
      if (D.mode === 'fish' || D.mode === 'deep' || D.mode === 'skim') p = this.spot((h) => h < (D.mode === 'deep' ? -4 : -1.6), c, 14, 130);
      else if (D.mode === 'mud') p = this.spot((h) => h > -0.1 && h < 1.5, c, 5, 70);
      else if (D.mode === 'air' || D.mode === 'prey') p = this.spot((h) => W.sea || h > -1, c, D.mode === 'prey' ? 40 : 14, D.mode === 'prey' ? 150 : 100);
      else if (D.wet) p = this.spot((h) => h > (wet ? -0.1 : 0.15) && h < 2.2, c, 8, 150);
      else p = this.spot((h, x, z) => h > (wet ? 0.3 : 0.9) && this.open(x, z), c, 7, 80);
      if (!p) continue;
      this.food.push(this.makeFood(D, p));
    }
  }
  mesh(geo, mat = skin, k = 1) {
    const m = new THREE.Mesh(geo, mat);
    m.scale.setScalar(k);
    m.castShadow = true;
    this.G.scene.add(m);
    return m;
  }
  makeFood(D, p) {
    const f = { D, id: D.id, ...p, hx: p.x, hz: p.z, t: this.r() * 9, on: true, items: [], yaw: this.r() * TAU }, r = this.r, G = this.G;
    const k = D.size || 1;
    if (D.mode === 'fish' || D.mode === 'deep') {
      const deep = D.mode === 'deep';
      f.y = deep ? -lerp(1.6, Math.min(9, -p.y - 1), r()) : -0.3;
      for (let i = 0; i < (D.n || 6); i++) {
        const m = this.mesh(foodGeo(D.model), deep ? skin : fishMat, k);
        m.renderOrder = deep ? 1 : 3;
        m.castShadow = false;
        f.items.push({ m, a: r() * TAU, d: 0.5 + r() * (deep ? 2.6 : 2), h: (r() - 0.5) * (deep ? 2 : 0.3), s: 0.7 + r() * 0.6, on: true, x: p.x, y: f.y, z: p.z });
      }
    } else if (D.mode === 'skim') {
      for (let i = 0; i < D.n; i++) {
        const m = this.mesh(foodGeo('krill'), krillMat, 1);
        m.renderOrder = 3;
        f.items.push({ m, a: r() * TAU, d: Math.sqrt(r()) * 4.5, h: 0, s: 1, on: true, x: p.x, y: 0, z: p.z });
      }
    } else if (D.mode === 'air') {
      f.y = Math.max(0, p.y) + 2 + r() * 5;
      for (let i = 0; i < D.n; i++) {
        const g = new THREE.Group(), b = this.mesh(foodGeo(D.model), skin, k), wm = wingMat(D.wing);
        g.add(b, ...[1, -1].map((s) => { const w = new THREE.Mesh(BUGWING, wm); w.scale.set(k * (D.model === 'moth' ? 0.26 : 0.13), 1, s * k * (D.model === 'moth' ? 0.3 : 0.16)); return w; }));
        G.scene.add(g);
        f.items.push({ m: g, w: g.children.slice(1), a: r() * TAU, d: 0.5 + r() * 2.2, h: r() * TAU, s: 0.6 + r(), on: true, x: p.x, y: f.y, z: p.z });
      }
    } else if (D.mode === 'prey') {
      f.y = Math.max(0, p.y) + 7 + r() * 9;
      const N = NPCS[D.look];
      for (let i = 0; i < D.n; i++) f.items.push({ b: new FlockBird(G.scene, N.look, N.k * 1.05), ox: (r() - 0.5) * 7, oy: (r() - 0.5) * 2.4, oz: (r() - 0.5) * 7, on: true, x: p.x, y: f.y, z: p.z, s: r() });
    } else if (D.mode === 'flower') {
      f.m = this.mesh(flowerGeo(D.color, r() * 6), skin, 1.25);
      f.y = p.y + 1.25;
      f.m.position.set(p.x, p.y - 0.05, p.z);
      f.full = 1;
    } else if (D.mode === 'graze') {
      f.m = this.mesh(blades(rng(i32(p.x)), 260, 1.7, D.wet ? 0.6 : 0.34, 0.05, [shade(D.color, -0.1), D.color, shade(D.color, 0.15)], 0.4, 2), grazeMat);
      f.m.position.set(p.x, p.y - 0.03, p.z);
      f.full = 3;
    } else if (D.mode === 'mud') {
      f.m = null;
    } else {
      f.m = this.mesh(foodGeo(D.model), skin, 0.9 * k);
      f.m.position.set(p.x, p.y, p.z);
      f.wait = r() * 4;
    }
    return f;
  }
  eat(f, it, e = f.D.e) {
    const G = this.G, P = G.P;
    if (it) { it.on = false; if (it.m) it.m.visible = false; }
    else if (['ground', 'mud'].includes(f.D.mode)) { f.on = false; if (f.m) f.m.visible = false; f.back = 24 + this.r() * 20; }
    P.feed(e);
    G.emit('ate', { id: f.id, name: f.D.name, e, x: P.x, y: P.y, z: P.z, model: f.D.model });
  }
  foodUpdate(dt) {
    const G = this.G, P = G.P, W = G.W, reach = (P.mods.reach || 1), air = P.mode === 'air';
    let best = null, bd = 99;
    const offer = (d, o) => { if (d < bd) { bd = d; best = o; } };
    this.mudSignal = 0;
    for (const f of this.food) {
      const D = f.D, dist = Math.hypot(f.x - P.x, f.z - P.z);
      f.t += dt;
      f.far = dist > 150;
      if (f.far && D.mode !== 'prey') continue;
      if (D.mode === 'fish' || D.mode === 'deep' || D.mode === 'skim') {
        // Schools drift around their home water and scatter from splashes
        const a = f.t * 0.11 + f.hx;
        f.x = f.hx + Math.cos(a) * 7;
        f.z = f.hz + Math.sin(a * 1.3) * 7;
        f.scare = Math.max(0, (f.scare || 0) - dt * 0.5);
        const under = P.mode === 'under';
        if (under && dist < 5) f.scare = Math.min(1, f.scare + dt * 0.5);
        let left = 0;
        for (const q of f.items) {
          if (!q.on) continue;
          left++;
          const s = q.s * (1 + f.scare * 3) * (D.mode === 'skim' ? 0.12 : 0.55);
          q.a += dt * s;
          const R = q.d * (1 + f.scare * 1.3), x = f.x + Math.cos(q.a) * R, z = f.z + Math.sin(q.a) * R * 0.8;
          const y = D.mode === 'deep' ? f.y + q.h + Math.sin(f.t + q.a) * 0.2 : W.wave(x, z) - (D.mode === 'skim' ? 0.02 : 0.12);
          q.m.position.set(x, y, z);
          q.m.rotation.y = -q.a - Math.PI / 2 + Math.sin(f.t * 9 * q.s + q.d) * 0.16;
          q.x = x; q.y = y; q.z = z;
          if (D.mode === 'deep' && under && d3(q, P) < 0.95 * reach) this.eat(f, q);
          if (D.mode === 'deep' && P.mode === 'float' && y > -1.3 && d3(q, P) < 1.4) this.eat(f, q);
          if (D.mode === 'skim' && (air || P.mode === 'float' || under) && Math.hypot(x - P.x, z - P.z) < 0.85 * reach && Math.abs(P.y - y) < 1.1) { this.eat(f, q); G.fx.splash(x, z, 0.25); }
        }
        if (left < f.items.length * 0.4) { f.regrow = (f.regrow || 0) + dt; if (f.regrow > 20) { f.regrow = 0; f.items.forEach((q) => { q.on = true; q.m.visible = true; }); } }
        f.left = left;
      } else if (D.mode === 'air') {
        const cy = Math.max(0, W.ground(f.hx, f.hz)) + 2.6 + Math.sin(f.t * 0.3) * 1.4 + (f.hx % 3);
        f.x = f.hx + Math.sin(f.t * 0.17) * 6;
        f.z = f.hz + Math.cos(f.t * 0.13) * 6;
        f.y = cy;
        let left = 0;
        for (const q of f.items) {
          if (!q.on) continue;
          left++;
          q.a += dt * (1.1 + q.s);
          const x = f.x + Math.cos(q.a + Math.sin(f.t * 1.9 + q.h)) * q.d, z = f.z + Math.sin(q.a * 0.9 + q.h) * q.d, y = cy + Math.sin(f.t * 1.7 * q.s + q.h) * 0.9;
          q.x = x; q.y = y; q.z = z;
          q.m.position.set(x, y, z);
          q.m.rotation.y = -q.a;
          const b = Math.sin(f.t * 46 + q.h) * 0.9;
          q.w[0].rotation.x = b;
          q.w[1].rotation.x = -b;
          if (d3(q, P) < (air ? 0.85 : 1) * reach && P.mode !== 'under') this.eat(f, q);
        }
        if (left < f.items.length * 0.35) { f.regrow = (f.regrow || 0) + dt; if (f.regrow > 14) { f.regrow = 0; f.items.forEach((q) => { q.on = true; q.m.visible = true; }); } }
        f.left = left;
      } else if (D.mode === 'prey') this.prey(f, dt, dist);
      else if (D.mode === 'flower') {
        f.full = Math.min(1, f.full + dt / (this.guard ? 16 : 34));
        const d = Math.hypot(P.x - f.x, (P.y - f.y) * 0.8, P.z - f.z);
        if (f.full > 0.4 && d < 1.7 * reach && (P.speed < 5 || P.mode !== 'air')) offer(d, { text: `Hold to drink ${D.name}`, hold: 0.9, at: f, look: true, done: () => { f.full = 0; this.eat(f); } });
        f.ready = f.full > 0.4;
      } else if (D.mode === 'graze') {
        if (f.full < 3) f.full = Math.min(3, f.full + dt / 14);
        f.m.scale.y = damp(f.m.scale.y, 0.25 + 0.25 * Math.floor(f.full + 0.01), 4, dt);
        f.ready = f.full >= 1;
        if (f.ready && dist < 1.9 && !air) offer(dist, { text: `Hold to graze on ${D.name}`, hold: 0.75, at: f, peck: true, done: () => { f.full -= 1; this.eat(f); } });
      } else if (!f.on) {
        f.back -= dt;
        if (f.back < 0) {
          const p = this.spot((h, x, z) => (D.mode === 'mud' ? h > -0.1 && h < 1.5 : h > 0.3 && this.open(x, z)), { x: f.hx, z: f.hz }, 2, 26);
          if (p) { Object.assign(f, p, { on: true }); if (f.m) { f.m.visible = true; f.m.position.set(p.x, p.y, p.z); } }
        }
      } else if (D.mode === 'mud') {
        const s = clamp(1 - dist / 6);
        if (!air && s > this.mudSignal) { this.mudSignal = s; this.mudAt = f; this.mudD = dist; }
      } else this.critter(f, dt, dist, offer, reach);
    }
    // Probing the mud: the pulse tells how close the hidden animal is
    if (this.mudFood === undefined) this.mudFood = this.food.some((f) => f.D.mode === 'mud');
    if (this.mudFood && P.mode === 'ground' && P.canProbe !== false) {
      const f = this.mudAt, hit = this.mudSignal > 0 && this.mudD < 1.15 * reach;
      if (this.mudSignal > 0 || W.ground(P.x, P.z) < 1.5) offer(3, { text: hit ? 'Pull it out!' : 'Probe the mud', signal: this.mudSignal, hit, peck: true, done: () => {
        if (hit) { G.fx.burst(P.x + Math.cos(P.yaw) * 0.6, P.y - 0.2, P.z - Math.sin(P.yaw) * 0.6, 8, { color: '#6d5e50', v: 1, up: 1.6 }); this.eat(f); } else { G.snd.hit('step', 0.5); G.emit('probe'); }
      } });
    }
    return best;
  }
  critter(f, dt, dist, offer, reach) {
    const G = this.G, P = G.P, W = G.W, D = f.D, m = f.m;
    const quiet = P.F.quiet ? 0.55 : 1, loud = (P.mode === 'air' ? 1.2 : P.speed > 1.9 ? 1 : 0.38) * quiet;
    f.wait -= dt;
    const fleeR = D.slow ? 0 : 3.3 * loud * (P.mods.quiet || 1);
    if (f.jump > 0) {
      // Mid hop
      f.jump -= dt;
      f.x += Math.cos(f.yaw) * f.v * dt;
      f.z -= Math.sin(f.yaw) * f.v * dt;
      const g = W.ground(f.x, f.z);
      if (g < 0) f.yaw += Math.PI;
      f.y = g + Math.sin(clamp(f.jump / f.jumpT) * Math.PI) * f.jh;
    } else if (dist < fleeR || f.wait < 0) {
      const scared = dist < fleeR;
      f.wait = scared ? 0.35 : 2 + this.r() * 4;
      f.yaw = scared ? yawTo(P, f) + (this.r() - 0.5) * 1.3 : this.r() * TAU;
      if (scared && D.hop) this.G.emit('scared');
      f.v = D.slow ? 0.12 : D.hop ? (scared ? 4 : 1.4) : (D.run || 0.5) * (scared ? 3.4 : 0.9);
      f.jumpT = f.jump = D.hop ? 0.5 : scared ? 0.8 : 1.4;
      f.jh = D.hop ? (scared ? 0.9 : 0.3) : 0;
      if (Math.hypot(f.x - f.hx, f.z - f.hz) > 16) f.yaw = yawTo(f, { x: f.hx, z: f.hz });
    } else f.y = W.ground(f.x, f.z);
    m.position.set(f.x, f.y + 0.01, f.z);
    m.rotation.y = f.yaw;
    const air = P.mode === 'air', r = (air ? 2.4 : 1.55) * reach, dd = Math.hypot(dist, (P.y - f.y) * (air ? 0.7 : 0.4));
    if (dd < r) offer(dd, { text: `Catch the ${D.name}`, at: f, peck: true, done: () => {
      if (f.jump > 0.12 && D.hop && !air) { G.snd.hit('snap', 0.4); G.emit('missed'); return; }
      if (air) { P.x = f.x; P.z = f.z; P.y = f.y + P.foot + 0.05; P.speed = 1; P.vy = 0; P.mode = 'ground'; P.wasUp = true; P.emit('land'); }
      this.eat(f);
    } });
  }
  prey(f, dt, dist) {
    const G = this.G, P = G.P, W = G.W, D = f.D;
    // The flock flies a wide loop, bunches up and jinks when a falcon is close
    const fast = P.mode === 'air' && P.speed > 23, near = dist < 26 && P.mode === 'air' && !G.hidden;
    f.alarm = damp(f.alarm || 0, near ? 1 : 0, near ? 1.6 : 0.5, dt);
    f.w = damp(f.w ?? 0.2, 0.17 + f.alarm * 0.24 * (fast ? 0.4 : 1), 2, dt) * (D.slow ? 0.98 : 1);
    f.a = (f.a ?? f.hx) + dt * f.w * (D.slow ? 0.6 : 1);
    const R = 34 + (Math.abs(f.hz) % 20), px = f.x, pz = f.z;
    f.x = f.hx + Math.cos(f.a) * R;
    f.z = f.hz + Math.sin(f.a) * R;
    const base = Math.max(0, W.ground(f.x, f.z));
    f.y = damp(f.y, base + 8 + (Math.abs(f.hx) % 8) - f.alarm * 3 + Math.sin(f.t * 0.6) * 1.6, 1.2, dt);
    const yaw = Math.atan2(-(f.z - pz), f.x - px);
    let left = 0;
    for (const q of f.items) {
      if (q.fall) {
        // Struck: tumbles, and is taken in the feet
        q.vy -= 7 * dt;
        q.y += q.vy * dt;
        q.x += q.vx * dt;
        q.z += q.vz * dt;
        q.spin += dt * 9;
        q.b.update(0, q.x, q.y, q.z, q.spin, 0, 0, q.spin * 0.7, q.spin);
        if (q.y < W.ground(q.x, q.z) || d3(q, P) < 1.6 || (q.age += dt) > 1.6) { q.fall = false; q.b.group.visible = false; G.emit('struck', f); this.eat(f, null); }
        continue;
      }
      if (!q.on) continue;
      left++;
      const k = lerp(1, 0.55, f.alarm), j = f.alarm * 1.6;
      q.x = f.x + (q.ox * Math.cos(yaw) + q.oz * Math.sin(yaw)) * k + Math.sin(f.t * 3 + q.s * 40) * j * 0.6;
      q.y = f.y + q.oy * k + Math.sin(f.t * 2.4 + q.s * 30) * 0.3 * (1 + j);
      q.z = f.z + (q.oz * Math.cos(yaw) - q.ox * Math.sin(yaw)) * k;
      if (dist < 260) q.b.update(dt, q.x, q.y, q.z, yaw, 5.5 + f.alarm * 2, 0.85);
      const d = d3(q, P);
      if (d < 1.55 * (P.mods.reach || 1) && P.mode === 'air' && !(this.struckT > 0)) {
        this.struckT = 1.2;
        if (P.speed > 21) {
          Object.assign(q, { fall: true, on: false, vy: 1, vx: P.vx * 0.55, vz: P.vz * 0.55, spin: 0, age: 0 });
          G.fx.feathers(q.x, q.y, q.z, G.look ? NPCS[D.look].look.colors.back : '#888', 22);
          G.snd.hit('thud', 0.5);
          G.shake(0.8);
        } else G.emit('dodged');
      }
    }
    if (left < 2) { f.regrow = (f.regrow || 0) + dt; if (f.regrow > 14) { f.regrow = 0; f.items.forEach((q) => { q.on = true; q.b.group.visible = true; }); } }
    f.left = left;
    this.struckT = Math.max(0, (this.struckT || 0) - dt / this.food.length);
  }

  // ------------------------------------------------------------ neighbours
  addFolk(id, o = {}) {
    const N = NPCS[id], G = this.G, W = G.W;
    if (!N) throw new Error('No such bird: ' + id);
    const mode = o.mode || (W.sea ? (FLOATERS.has(id) || id === 'penguin' ? 'float' : 'fly') : FLYERS.has(id) ? 'fly' : FLOATERS.has(id) ? 'float' : WALKERS.has(id) || N.ground ? 'walk' : 'perch');
    const look = o.look || N.look, av = new Avatar(G.scene, look, { shadow: true, scale: o.k ?? N.k, crown: N.crown, crest: N.crest, ring: o.ring });
    const n = { id, N, av, mode, name: o.name || N.name, s: { x: 0, y: 0, z: 0, yaw: this.r() * TAU, pitch: 0, roll: 0, speed: 0, mode: 'ground', effort: 0, fold: 0, hovering: 0, walkPhase: 0, vy: 0 }, wait: this.r() * 3, t: this.r() * 20, friend: false, replies: 0, F: o.F || NF };
    const c = o.near || G.P;
    let p;
    if (mode === 'perch') { const ps = W.perches.filter((q) => Math.hypot(q.x - c.x, q.z - c.z) < 110 && q.y > W.ground(q.x, q.z) + 0.8); p = ps[(this.r() * ps.length) | 0]; if (!p) n.mode = 'walk'; else n.perch = p; }
    if (n.mode === 'float') p = this.spot((h) => h < -0.7, c, 14, 120);
    if (n.mode === 'walk') p = this.spot((h, x, z) => h > (W.B.wet ? 0.1 : 0.7) && this.open(x, z), c, 14, 70);
    if (n.mode === 'fly' || !p) { p = this.spot(() => true, c, 20, 70); n.mode = 'fly'; p.y = Math.max(0, p.y) + 5; }
    if (o.at) p = o.at;
    Object.assign(n.s, { x: p.x, y: p.y + (n.mode === 'float' ? 0 : av.foot), z: p.z });
    n.home = { x: p.x, z: p.z };
    n.goal = { x: p.x, z: p.z };
    this.folk.push(n);
    return n;
  }
  /** Moves one neighbour. n.lead makes it guide the player to a point; n.follow keeps it near you. */
  folkUpdate(n, dt) {
    const G = this.G, P = G.P, W = G.W, s = n.s, dist = d2(s, P);
    n.t += dt;
    n.wait -= dt;
    if (n.pinned) { n.av.update(dt, s, n.F, n.o || {}); return; }
    const land = n.lead || n.flee || (n.friend && n.follow) || n.mode === 'fly';
    const cruise = n.F.cruise || 9;
    if (land) {
      let gx, gz, gy;
      if (n.flee) { gx = s.x + (s.x - P.x); gz = s.z + (s.z - P.z); gy = s.y + 6; if ((n.flee -= dt) <= 0) { n.flee = 0; n.home = { x: s.x, z: s.z }; } }
      else if (n.lead) { gx = n.lead.x; gz = n.lead.z; gy = Math.max(n.lead.y ?? 0, W.ground(s.x, s.z) + 5, 4); if (d2(s, n.lead) < 4) { n.arrived = true; } }
      else if (n.follow) { const a = P.yaw + 2.5 * n.follow; gx = P.x + Math.cos(a) * 3.4; gz = P.z - Math.sin(a) * 3.4; gy = P.mode === 'air' ? P.y + 0.4 : P.y + 1.6; }
      else { const a = n.t * 0.16 + n.home.x, R = 22 + (Math.abs(n.home.z) % 16); gx = n.home.x + Math.cos(a) * R; gz = n.home.z + Math.sin(a) * R; gy = Math.max(0, W.ground(s.x, s.z)) + 5 + Math.sin(n.t * 0.31) * 3; }
      const far = Math.hypot(gx - s.x, gz - s.z);
      let v = n.lead ? (dist > 20 ? 1.2 : cruise * 0.95) : n.follow ? clamp(far * 1.5, 0, Math.max(P.speed * 1.25, 7)) : 6.5;
      if (n.arrived) v = 0;
      s.speed = damp(s.speed, v, 2, dt);
      const da = angle(yawTo(s, { x: gx, z: gz }) - s.yaw), tr = clamp(da * 2.6, -2.2, 2.2);
      if (far > 0.6) s.yaw = angle(s.yaw + tr * dt);
      s.roll = damp(s.roll, clamp(-tr * 0.4, -0.8, 0.8), 4, dt);
      s.x += Math.cos(s.yaw) * s.speed * dt;
      s.z -= Math.sin(s.yaw) * s.speed * dt;
      s.vy = clamp((gy - s.y) * 1.4, -4, 5);
      s.y = Math.max(s.y + s.vy * dt, Math.max(W.ground(s.x, s.z), W.sea ? 0 : -99) + 0.6);
      s.mode = 'air';
      s.effort = s.vy > 0.6 || s.speed < 4 ? 0.85 : 0.42;
      s.hovering = damp(s.hovering, s.speed < 2 ? 1 : 0, 3, dt);
      s.fold = 0;
      s.pitch = damp(s.pitch, s.vy * 0.06, 4, dt);
    } else if (n.mode === 'perch') {
      const p = n.perch;
      if (n.hop) {
        // Flying across to another branch
        n.hop = Math.min(1, n.hop + dt / n.hopT);
        const k = n.hop, a = n.from;
        s.x = lerp(a.x, p.x, k); s.z = lerp(a.z, p.z, k);
        s.y = lerp(a.y, p.y + n.av.foot, k) + Math.sin(k * Math.PI) * 1.5;
        s.yaw = yawTo(a, p);
        s.mode = 'air';
        s.effort = 0.8;
        if (n.hop >= 1) { n.hop = 0; n.wait = 7 + this.r() * 9; }
      } else {
        s.mode = 'perch';
        s.effort = 0;
        s.pitch = s.roll = 0;
        s.x = p.x; s.y = p.y + n.av.foot; s.z = p.z;
        if (dist < 9) { const a = angle(yawTo(s, P) - s.yaw); if (Math.abs(a) > 1) s.yaw += a * dt * 2; }
        if (n.wait < 0 && dist > 9) {
          const ps = W.perches.filter((q) => q !== p && Math.hypot(q.x - n.home.x, q.z - n.home.z) < 26 && Math.abs(q.y - p.y) < 6);
          if (ps.length) { n.from = { x: s.x, y: s.y, z: s.z }; n.perch = ps[(this.r() * ps.length) | 0]; n.hop = 0.001; n.hopT = Math.max(0.6, Math.hypot(n.perch.x - s.x, n.perch.z - s.z) / 8); }
          n.wait = 6;
        }
      }
    } else {
      const fl = n.mode === 'float';
      s.mode = fl ? 'float' : 'ground';
      s.effort = 0;
      s.pitch = damp(s.pitch, 0, 6, dt);
      s.roll = damp(s.roll, 0, 6, dt);
      if (n.wait < 0) {
        n.wait = 3 + this.r() * 6;
        const p = this.r() < 0.6 ? this.spot((h, x, z) => (fl ? h < -0.6 : h > (W.B.wet ? 0.05 : 0.5) && this.open(x, z)), n.home, 1, 10) : null;
        n.goal = p || { x: s.x, z: s.z };
        if (!p && !fl && this.r() < 0.7) n.av.peck();
      }
      const far = Math.hypot(n.goal.x - s.x, n.goal.z - s.z), stop = dist < 4.5 && !n.friend;
      const v = far > 0.7 && !stop ? (fl ? 0.8 : 1.1) : 0;
      s.speed = damp(s.speed, v, 4, dt);
      const da = angle((stop ? yawTo(s, P) : yawTo(s, n.goal)) - s.yaw);
      if (v || (stop && Math.abs(da) > 0.6)) s.yaw = angle(s.yaw + clamp(da * 3, -2.4, 2.4) * dt);
      s.x += Math.cos(s.yaw) * s.speed * dt;
      s.z -= Math.sin(s.yaw) * s.speed * dt;
      s.walkPhase += (s.speed * dt) / 0.7;
      s.y = fl ? Math.max(W.wave(s.x, s.z), W.ground(s.x, s.z)) + 0.05 : W.ground(s.x, s.z) + n.av.foot;
    }
    if (dist < 190) n.av.update(dt, s, n.F, { every: dist > 60 ? 4 : dist > 26 ? 2 : 1 });
    // Everyday calls
    n.say = (n.say ?? 3 + this.r() * 9) - dt;
    if (n.say < 0) { n.say = 8 + this.r() * 15; if (dist < 60 && !G.quiet) this.callOf(n, 0.5); }
  }
  callOf(n, k = 1) {
    const P = this.G.P, d = d3(n.s, P), a = angle(yawTo(P, n.s) - P.cam);
    n.av.call(0.7);
    return this.G.snd.call(n.N.call, (0.34 * k) / (1 + d * 0.06), -Math.sin(a) * 0.7, 1);
  }
  nearestFolk(r = 9, test = () => true) {
    let b = null, bd = r;
    for (const n of this.folk) { const d = d3(n.s, this.G.P); if (d < bd && !n.pinned && test(n)) { bd = d; b = n; } }
    return b;
  }
  addHerd(kind, n = 4) {
    const c = this.spot((h) => h > 1.2 && h < 30, this.G.P, 34, 110);
    if (!c) return;
    for (let i = 0; i < n; i++) {
      const b = herdBeast(kind), x = c.x + (this.r() - 0.5) * 18, z = c.z + (this.r() - 0.5) * 18;
      this.G.scene.add(b.group);
      this.herds.push({ b, x, z, yaw: this.r() * TAU, wait: this.r() * 6, v: 0, ph: 0, hx: c.x, hz: c.z, l: b.B.l });
    }
  }

  // ------------------------------------------------------------ hunters
  /** kind: raptor id, beast id or lurker id. */
  addHunter(id, o = {}) {
    const G = this.G, W = G.W, h = { id, o, state: 'far', t: 0, left: o.attacks ?? 2, cool: o.first ?? 6 };
    if (LURKERS[id]) {
      h.type = 'water';
      h.name = LURKERS[id].name;
      h.m = lurkerMesh(id);
      h.m.visible = false;
      G.scene.add(h.m);
      Object.assign(h, { x: 0, y: -4, z: 0, yaw: 0 });
    } else if (BEASTS[id]) {
      h.type = 'ground';
      h.name = BEASTS[id].name;
      h.b = new Beast(id, 1);
      G.scene.add(h.b.group);
      const p = o.at || this.spot((q, x, z) => q > 0.4 && this.open(x, z, 2), G.P, 30, 70) || { x: 40, z: 40 };
      Object.assign(h, { x: p.x, z: p.z, y: 0, yaw: this.r() * TAU, v: 0, ph: 0, hx: p.x, hz: p.z, crouch: 0 });
    } else {
      const N = NPCS[id];
      h.type = 'air';
      h.name = N.name;
      h.N = N;
      h.av = new Avatar(G.scene, N.look, { shadow: true, scale: N.k * 1.05 });
      const a = this.r() * TAU, y = Math.max(0, W.ground(G.P.x, G.P.z)) + 34;
      h.s = { x: G.P.x + Math.cos(a) * 70, y, z: G.P.z + Math.sin(a) * 70, yaw: 0, pitch: 0, roll: 0, speed: 9, mode: 'air', effort: 0.1, fold: 0, hovering: 0, vy: 0 };
    }
    this.hunters.push(h);
    return h;
  }
  hunterPos(h) { return h.s || h; }
  /** The bird's defence reaches every hunter around it. */
  repel(r = 16) {
    let n = 0;
    for (const h of this.hunters) {
      const p = this.hunterPos(h);
      if (h.state !== 'gone' && d3({ x: p.x, y: p.y ?? 0, z: p.z }, this.G.P) < r) { n++; this.driveOff(h, true); }
    }
    return n;
  }
  driveOff(h, scared) {
    if (h.state === 'gone') return;
    h.state = 'gone';
    h.t = 0;
    this.G.emit('gone', { h, scared });
  }
  escape(h, how) {
    h.left--;
    this.G.emit('evaded', { h, how });
    if (h.left <= 0) this.driveOff(h);
  }
  hunterUpdate(h, dt) {
    h.t += dt;
    h.cool -= dt;
    this['hunt_' + h.type](h, dt);
  }
  warn(level, p, text, key) {
    if (!this.danger || level > this.danger.level) this.danger = { level, x: p.x, y: p.y ?? 0, z: p.z, text, key };
  }
  hunt_air(h, dt) {
    const G = this.G, P = G.P, W = G.W, s = h.s, d = d3(s, P);
    const seen = !G.hidden && P.mode !== 'under' && !P.safeMode;
    let gx, gy, gz, v = 9, turn = 1.3, k = 2;
    if (h.state === 'far' || h.state === 'climb') {
      const a = h.t * 0.22 + h.N.k * 9, R = 34;
      gx = P.x + Math.cos(a) * R; gz = P.z + Math.sin(a) * R; gy = Math.max(P.y + 14, Math.max(0, W.ground(s.x, s.z)) + 22);
      v = h.state === 'climb' ? 13 : 10;
      s.effort = h.state === 'climb' ? 0.75 : 0.06;
      if (h.state === 'climb' && h.t > 3) h.state = 'far';
      if (h.cool < 0 && seen && !G.calm) { h.state = 'stalk'; h.t = 0; this.cry(h); G.emit('spotted', h); }
    } else if (h.state === 'stalk') {
      // Comes in from behind and above, in plain sight for a moment
      const a = P.yaw + Math.PI + 0.7;
      gx = P.x + Math.cos(a) * 17; gz = P.z - Math.sin(a) * 17; gy = P.y + 9;
      v = clamp(Math.hypot(gx - s.x, gz - s.z) * 1.6, 8, 26); turn = 2.6; k = 3;
      s.effort = 0.7;
      this.warn(0.5, s, `${h.name} above you`);
      if (!seen) { h.state = 'climb'; h.t = 0; h.cool = 6; this.escape(h, 'hid'); }
      else if (h.t > 2.4 && d < 26) { h.state = 'strike'; h.t = 0; h.close = d; s.speed = 15; G.snd.hit('warn', 0.6); }
    } else if (h.state === 'strike') {
      const lead = clamp(d / 30, 0, 0.7);
      gx = P.x + (P.vx || 0) * lead; gz = P.z + (P.vz || 0) * lead; gy = P.y + (P.mode === 'air' ? P.vy * lead : 0);
      v = 25; k = 9; turn = 1.15;
      s.effort = 0;
      s.fold = damp(s.fold, 1, 4, dt);
      this.warn(1, s, P.mode === 'air' ? 'Turn hard or dive now' : 'Take off or hide now', 'now');
      h.close = Math.min(h.close, d);
      if (d < 1.25) {
        h.state = 'climb'; h.t = 0; h.cool = 9;
        if (P.hurt(1, `The ${h.name.toLowerCase()} hit you.`)) { G.fx.feathers(P.x, P.y, P.z, G.look?.colors.back || '#888', 14); G.shake(1.4); G.snd.hit('thud', 0.7); }
        h.left--;
        G.emit('caught', h);
        if (h.left <= 0) this.driveOff(h);
        return;
      }
      if (!seen || d > h.close + 4 || h.t > 3.6) { h.state = 'climb'; h.t = 0; h.cool = 6; this.escape(h, seen ? 'dodge' : 'hid'); }
    } else {
      gx = s.x + Math.cos(s.yaw) * 50; gz = s.z - Math.sin(s.yaw) * 50; gy = s.y + 30; v = 15; s.effort = 0.8;
      if (h.t > 7) h.dead = true;
    }
    const want = yawTo(s, { x: gx, z: gz }), da = angle(want - s.yaw), tr = clamp(da * 3, -turn, turn);
    s.yaw = angle(s.yaw + tr * dt);
    s.roll = damp(s.roll, clamp(-tr * 0.55, -1, 1), 4, dt);
    s.speed = damp(s.speed, v, 2.4, dt);
    const flat = Math.max(1, Math.hypot(gx - s.x, gz - s.z));
    s.vy = damp(s.vy, clamp(((gy - s.y) / flat) * s.speed, -24, 7), k, dt);
    s.x += Math.cos(s.yaw) * s.speed * dt;
    s.z -= Math.sin(s.yaw) * s.speed * dt;
    s.y = Math.max(s.y + s.vy * dt, Math.max(0, W.ground(s.x, s.z)) + 0.5);
    s.pitch = damp(s.pitch, Math.atan2(s.vy, s.speed), 5, dt);
    if (h.state !== 'strike') s.fold = damp(s.fold, 0, 5, dt);
    h.av.update(dt, s, { flap: 2.4, glide: 0.7 }, { strike: h.state === 'strike' && d < 9 ? 1 : 0, every: d > 50 ? 3 : 1 });
  }
  cry(h) {
    const P = this.G.P, p = this.hunterPos(h), a = angle(yawTo(P, p) - P.cam);
    this.G.snd.call(h.N?.call || BEASTS[h.id]?.voice || 'growl', 0.4, -Math.sin(a) * 0.8, 0.85);
  }
  hunt_ground(h, dt) {
    const G = this.G, P = G.P, W = G.W, dx = P.x - h.x, dz = P.z - h.z, d = Math.hypot(dx, dz), low = P.y - W.ground(P.x, P.z) < 1.9 && P.mode !== 'under' && !(P.mode === 'perch' && P.y - W.ground(P.x, P.z) > 1.6);
    const seen = low && !G.hidden && !P.safeMode && !G.calm;
    let v = 0, to = null, crouch = 0;
    if (h.raid) { // walks up to the nest: fly at it to drive it away
      to = h.raid; v = d2(h, h.raid) > 2 ? 1.5 : 0;
      this.warn(0.6, { x: h.x, y: W.ground(h.x, h.z) + 1, z: h.z }, `${h.name} near the nest: dive at it`);
      h.hitT = Math.max(0, (h.hitT || 0) - dt);
      if (P.mode === 'air' && P.speed > 5 && Math.hypot(d, P.y - W.ground(h.x, h.z) - h.b.B.h) < 2.9 && !h.hitT) {
        h.hitT = 2; h.hits = (h.hits || 0) + 1; G.snd.hit('thud', 0.35); G.snd.call(G.voice || 'tern', 0.4); G.fx.burst(h.x, W.ground(h.x, h.z) + h.b.B.h, h.z, 6, { color: '#e8dcc6' });
        G.emit('mobbed', h);
        if (h.hits >= (h.need || 3)) { h.raid = null; this.driveOff(h, true); }
      }
      if (v === 0) { h.wait = (h.wait || 0) + dt; if (h.wait > 40) { h.wait = 0; } }
    } else if (h.state === 'far') {
      if (seen && d < 24 && h.cool < 0) { h.state = 'sneak'; h.t = 0; G.emit('spotted', h); this.cry(h); }
      h.wait = (h.wait ?? 0) - dt;
      if (h.wait < 0) { h.wait = 4 + this.r() * 5; h.goal = this.spot((q, x, z) => q > 0.3 && this.open(x, z, 2), { x: lerp(h.hx, P.x, 0.4), z: lerp(h.hz, P.z, 0.4) }, 4, 26); }
      to = h.goal; v = to && d2(h, to) > 1 ? 1.5 : 0;
    } else if (h.state === 'sneak') {
      to = P; v = 1.7; crouch = 1;
      this.warn(0.55, { x: h.x, y: W.ground(h.x, h.z) + 1, z: h.z }, `${h.name} is stalking you`);
      if (!seen) { if ((h.lost = (h.lost || 0) + dt) > 0.5) { h.state = 'far'; h.cool = 7; h.lost = 0; this.escape(h, G.hidden ? 'hid' : 'flew'); } } else h.lost = 0;
      if (d < 7.5) { h.state = 'rush'; h.t = 0; G.snd.hit('warn', 0.6); }
      if (h.t > 14) { h.state = 'far'; h.cool = 8; }
    } else if (h.state === 'rush') {
      to = P; v = 7;
      this.warn(1, { x: h.x, y: W.ground(h.x, h.z) + 1, z: h.z }, 'Take off now', 'now');
      if (d < 1.2 + h.b.B.l * 0.25 && P.y - W.ground(P.x, P.z) < 1.5) {
        if (P.hurt(1, `The ${h.name.toLowerCase()} caught you.`)) { G.fx.feathers(P.x, P.y, P.z, G.look?.colors.back || '#888', 14); G.shake(1.4); G.snd.hit('thud', 0.7); if (P.canFly) { P.takeOff(1.2); } }
        h.state = 'far'; h.cool = 10; h.left--; G.emit('caught', h);
        if (h.left <= 0) this.driveOff(h);
      } else if (!low || h.t > 2.6) { h.state = 'far'; h.cool = 8; this.escape(h, 'flew'); }
    } else { to = { x: h.x - dx, z: h.z - dz }; v = 6.5; if (h.t > 6) h.dead = true; }
    if (to && v) {
      const da = angle(yawTo(h, to) - h.yaw);
      h.yaw = angle(h.yaw + clamp(da * 4, -3.2, 3.2) * dt);
      const nx = h.x + Math.cos(h.yaw) * v * dt, nz = h.z - Math.sin(h.yaw) * v * dt;
      if (W.ground(nx, nz) > -0.15) { h.x = nx; h.z = nz; } else h.wait = 0;
    }
    h.v = damp(h.v, v, 5, dt);
    h.ph += (h.v * dt) / (h.b.B.l * 0.62);
    h.crouch = damp(h.crouch, crouch, 5, dt);
    h.y = W.ground(h.x, h.z);
    h.b.group.position.set(h.x, h.y, h.z);
    h.b.group.rotation.y = h.yaw;
    h.b.update(h.ph, clamp(h.v / 7), h.crouch, h.state === 'rush' ? 1 : 0);
  }
  hunt_water(h, dt) {
    const G = this.G, P = G.P, W = G.W, low = (P.mode === 'float' || (P.mode === 'air' && P.y - W.wave(P.x, P.z) < 2.6) || P.mode === 'under') && W.ground(P.x, P.z) < -1.4;
    if (h.state === 'far') {
      h.m.visible = false;
      h.low = Math.max(0, (h.low || 0) + (low ? dt : -dt));
      if (h.low > 1.8 && h.cool < 0 && !G.calm && !P.safeMode) { h.state = 'rise'; h.t = 0; h.x = P.x + Math.cos(P.yaw) * P.speed * 0.8; h.z = P.z - Math.sin(P.yaw) * P.speed * 0.8; h.yaw = this.r() * TAU; G.emit('spotted', h); G.snd.hit('warn', 0.6); }
    } else if (h.state === 'rise') {
      h.m.visible = true;
      h.x = damp(h.x, P.x, 0.9, dt); h.z = damp(h.z, P.z, 0.9, dt);
      h.y = lerp(-3.4, -0.9, clamp(h.t / 1.7));
      if (Math.random() < dt * 26) G.fx.burst(h.x + (Math.random() - 0.5) * 2, 0.05, h.z + (Math.random() - 0.5) * 2, 1, { color: '#e8f4f8', v: 0.3, up: 0.7, g: 2, size: 0.16 });
      this.warn(1, { x: h.x, y: 0, z: h.z }, 'Something below: climb!', 'now');
      if (h.t > 1.9) { h.state = 'lunge'; h.t = 0; G.fx.splash(h.x, h.z, 2.4); G.snd.hit('splash', 0.8); }
    } else if (h.state === 'lunge') {
      const k = h.t / 1.1;
      h.y = -0.9 + Math.sin(clamp(k) * Math.PI) * 2.3;
      if (h.t > 0.12 && h.t < 0.8 && !h.done && Math.hypot(P.x - h.x, P.z - h.z) < 1.9 && P.y < h.y + 1.1) { h.done = true; if (P.hurt(1, `The ${h.name.toLowerCase()} snapped at you.`)) { G.shake(1.5); P.mode = 'air'; P.vy = 6; P.launch = 1; P.y = Math.max(P.y, 0.6); G.emit('caught', h); } }
      if (k > 1) { G.fx.splash(h.x, h.z, 1.8); h.state = 'far'; h.cool = 14; h.m.visible = false; if (h.done) { h.left--; h.done = false; if (h.left <= 0) this.driveOff(h); } else this.escape(h, 'climbed'); }
    } else { h.m.visible = false; h.dead = true; }
    h.m.position.set(h.x, h.y, h.z);
    h.m.rotation.set(0, h.yaw, h.state === 'lunge' ? 0.9 * Math.cos(clamp(h.t / 1.1) * Math.PI) : 0.25, 'YZX');
  }

  update(dt) {
    this.t += dt;
    this.danger = null;
    for (const n of this.folk) this.folkUpdate(n, dt);
    for (const h of this.hunters) this.hunterUpdate(h, dt);
    this.hunters = this.hunters.filter((h) => { if (h.dead) { h.av?.dispose(); h.b?.dispose(); h.m?.removeFromParent(); } return !h.dead; });
    const W = this.G.W;
    for (const b of this.herds) {
      b.wait -= dt;
      if (b.wait < 0) { b.wait = 3 + this.r() * 7; b.go = this.r() < 0.5; b.want = Math.hypot(b.x - b.hx, b.z - b.hz) > 14 ? yawTo(b, { x: b.hx, z: b.hz }) : this.r() * TAU; }
      b.v = damp(b.v, b.go ? 0.9 : 0, 2, dt);
      if (b.go) b.yaw += clamp(angle((b.want ?? 0) - b.yaw), -0.8 * dt, 0.8 * dt);
      const x = b.x + Math.cos(b.yaw) * b.v * dt, z = b.z - Math.sin(b.yaw) * b.v * dt;
      if (W.ground(x, z) > 0.4) { b.x = x; b.z = z; } else b.want = b.yaw + Math.PI;
      b.ph += (b.v * dt) / (b.l * 0.6);
      b.b.group.position.set(b.x, W.ground(b.x, b.z), b.z);
      b.b.group.rotation.y = b.yaw;
      b.b.update(b.ph, b.v * 0.25, 0);
    }
    this.offer = this.foodUpdate(dt);
  }
  /** Where the nearest food of a kind is, for the marker. */
  nearestFood(ids) {
    let b = null, bd = 1e9;
    for (const f of this.food) {
      if (ids && !ids.includes(f.id)) continue;
      if (!f.on || f.D.mode === 'mud' || f.left === 0 || f.ready === false) continue;
      const d = d2(f, this.G.P);
      if (d < bd) { bd = d; b = f; }
    }
    return b;
  }
  /** Plunge-divers: did the splash land on a fish? */
  plunge(x, z, r) {
    let b = null, bd = r;
    for (const f of this.food) if (f.D.mode === 'fish' && Math.hypot(f.x - x, f.z - z) < 14) for (const q of f.items) if (q.on) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; b = [f, q]; } }
    for (const f of this.food) if (f.D.mode === 'fish' && Math.hypot(f.x - x, f.z - z) < 8) f.scare = 1;
    return b;
  }
  dispose() {
    for (const n of this.folk) n.av.dispose();
    for (const h of this.hunters) { h.av?.dispose(); h.b?.dispose(); h.m?.removeFromParent(); }
    for (const b of this.herds) b.b.dispose();
    for (const f of this.food) { f.m?.removeFromParent(); for (const q of f.items) { q.m?.removeFromParent(); q.b?.dispose(); } }
    this.food = []; this.folk = []; this.hunters = []; this.herds = [];
  }
}
const i32 = (v) => Math.abs(Math.round(v * 7)) + 1;
const fishMat = new THREE.MeshBasicMaterial({ color: '#0d2a33', transparent: true, opacity: 0.62, depthWrite: false });
const krillMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: '#7a2a1c', emissiveIntensity: 0.35, transparent: true });
const grazeMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 });
const BUGWING = tri([0.4, 0, 0], [-0.6, 0, 0.2], [0.1, 0, 1], [-0.6, 0, 0.2], [-0.7, 0, 0.8], [0.1, 0, 1]);
const wms = {};
const wingMat = (c = '#d8dce0') => (wms[c] ??= new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity: 0.75 }));
export { FLY, rgb };
