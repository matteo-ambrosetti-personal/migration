// The task list of one place. Each mission has start, update, a marker and an end.
import * as THREE from 'three';
import { NPCS } from '../data/npcs.js';
import { BEASTS, LURKERS } from './models.js';
import { d3 } from './life.js';
import { FlockBird } from './life.js';
import { clamp, damp, TAU } from '../util.js';

const GOLD = new THREE.MeshBasicMaterial({ color: '#ffc845', transparent: true, opacity: 0.9, fog: false });
const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color('#ffc845') } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform vec3 c; void main(){ gl_FragColor = vec4(c, .34 * (1. - u.y) * (1. - u.y)); }' });
/** A gold ring in the air, with a light rising from the ground when wanted. */
export class Light {
  constructor(scene, x, y, z, r = 2.4, beam = true, ground = 0) {
    Object.assign(this, { x, y, z, r });
    this.g = new THREE.Group();
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.11, 8, 40), GOLD);
    this.ring.position.set(x, y, z);
    this.g.add(this.ring);
    if (beam) { const b = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 70, 18, 1, true), beamMat); b.position.set(x, ground + 35, z); b.renderOrder = 4; this.g.add(b); }
    scene.add(this.g);
  }
  update(t, yaw) { this.ring.rotation.y = yaw !== undefined ? yaw + Math.PI / 2 : t * 0.8; this.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.05); }
  dispose() { this.g.removeFromParent(); this.g.traverse((m) => m.geometry?.dispose()); }
}

const M = {
  see: {
    start(D, m) {
      const { W, P } = D.play, L = D.play.life;
      m.pts = [];
      for (let i = 0; i < m.n; i++) {
        const a = P.yaw + (i / m.n) * TAU + 0.5, d = 48 + (i % 2) * 34, x = P.x + Math.cos(a) * d, z = P.z - Math.sin(a) * d, k = Math.min(1, (W.bounds - 30) / Math.max(1, Math.hypot(x, z)));
        const g = Math.max(0, W.ground(x * k, z * k));
        m.pts.push(new Light(D.play.scene, x * k, g + 5 + (i % 3) * 2.5, z * k, 2.6, true, g));
      }
      void L;
    },
    update(D, m) {
      const P = D.play.P;
      m.pts = m.pts.filter((p) => { p.update(D.t); if (d3(p, P) < 4.4 || (Math.hypot(p.x - P.x, p.z - P.z) < 2.6 && Math.abs(p.y - P.y) < 9)) { p.dispose(); D.step(); return false; } return true; });
    },
    marker: (D, m) => near(m.pts, D.play.P),
    end: (D, m) => m.pts.forEach((p) => p.dispose()),
  },
  rings: {
    start(D, m) {
      const { W, P } = D.play;
      m.pts = [];
      m.goal = 0;
      const down = m.how === 'dive', low = D.play.F.wave || W.sea;
      let x = P.x, z = P.z, a = P.yaw;
      const top = Math.max(0, W.ground(P.x, P.z)) + 50;
      for (let i = 0; i < m.n; i++) {
        const st = i === 0 ? 30 : down ? 9 : 24;
        const bx = x + Math.cos(a) * st, bz = z - Math.sin(a) * st;
        if (Math.hypot(bx, bz) > W.bounds * 0.88) a += 1.5; else if (!down) a += Math.sin(i * 1.7 + 0.5) * 0.45;
        x += Math.cos(a) * st; z -= Math.sin(a) * st;
        const g = Math.max(0, W.ground(x, z));
        const y = down ? top - i * 9 : g + (low ? 2.4 + (i % 2) * 0.9 : 6 + Math.sin(i * 1.3) * 3);
        m.pts.push(new Light(D.play.scene, x, y, z, down ? 4.4 : 2.9, false));
      }
    },
    update(D, m) {
      const P = D.play.P;
      m.pts.forEach((p, i) => { p.update(D.t, P.yaw); p.ring.visible = i >= m.goal; p.ring.material = i === m.goal ? GOLD : PALE; });
      const p = m.pts[m.goal];
      if (p && d3(p, P) < p.r + 1.1 && (m.how !== 'dive' || m.goal === 0 || P.vy < -4)) { m.goal++; if (m.how === 'dive' && m.goal === 1) m.pts.forEach((q, i) => { if (i) { q.x = P.x + Math.cos(P.yaw) * i * 9; q.z = P.z - Math.sin(P.yaw) * i * 9; q.ring.position.set(q.x, q.y, q.z); } }); D.step(); D.play.fx.burst(p.x, p.y, p.z, 10, { color: '#ffd566', v: 4, g: 1 }); }
      // Missed the fall: begin again at the top
      if (m.how === 'dive' && m.goal > 0 && p && P.y < p.y - 9) { m.goal = 0; D.n = 0; D.play.say('Climb back to the top ring and fall again.'); }
    },
    marker: (D, m) => m.pts[m.goal],
    end: (D, m) => m.pts.forEach((p) => p.dispose()),
  },
  climb: {
    start(D, m) { const { W, P } = D.play, x = P.x * 0.6, z = P.z * 0.6; m.p = new Light(D.play.scene, x, Math.max(0, W.ground(x, z)) + m.h, z, 5, true, Math.max(0, W.ground(x, z))); W.thin = 1; m.free = D.play.flags.thin; if (m.free) W.thin = 0; },
    update(D, m) { m.p.update(D.t); if (Math.abs(D.play.P.y - m.p.y) < 6 && Math.hypot(D.play.P.x - m.p.x, D.play.P.z - m.p.z) < 11) D.step(); },
    marker: (D, m) => m.p,
    end(D, m) { m.p.dispose(); D.play.W.thin = 0; },
  },
  thermal: {
    start(D, m) {
      const { W, P, life } = D.play, s = life.spot((h, x, z) => h > 0.6 && Math.hypot(x, z) < W.bounds - 40, P, 34, 70) || { x: P.x + 40, z: P.z }, g = Math.max(0, W.ground(s.x, s.z));
      m.h2 = g + m.h;
      m.T = { x: s.x, z: s.z, r: 13, top: m.h2 + 14, k: 6.4 * (D.play.F.lift || 1) };
      W.thermals.push(m.T);
      m.p = new Light(D.play.scene, s.x, m.h2, s.z, 6, false);
      m.b = Array.from({ length: 4 }, (_, i) => ({ b: new FlockBird(D.play.scene, NPCS[D.play.S.npc].look, 1), i }));
    },
    update(D, m, dt) {
      const P = D.play.P, T = m.T;
      m.p.update(D.t);
      for (const { b, i } of m.b) { const a = D.t * 0.55 + i * 1.6, y = m.h2 - 34 + ((D.t * 1.6 + i * 9) % 36); b.update(dt, T.x + Math.cos(a) * 8, y, T.z - Math.sin(a) * 8, a + Math.PI / 2, 0.4, 0.12, 0, -0.35); }
      if (P.lift > 0.5 && !m.said) { m.said = 1; D.play.say('You are in the thermal. Keep turning with A or D, and stop flapping.'); }
      if (P.y > m.h2 - 3 && Math.hypot(P.x - T.x, P.z - T.z) < 26) D.step();
    },
    marker: (D, m) => { const P = D.play.P; return P.lift > 0.3 ? { ...pt(m.p) } : { x: m.T.x, y: Math.max(P.y, 4), z: m.T.z }; },
    end(D, m) { m.p.dispose(); m.b.forEach((q) => q.b.dispose()); const W = D.play.W; setTimeout(() => { W.thermals = W.thermals.filter((t) => t !== m.T); }, 20000); },
  },
  eat: {
    start() {},
    on(D, m, k, d) { if (k === 'ate' && m.f.includes(d.id)) D.step(); },
    marker(D, m) { if (D.play.P.carry) { const p = D.play.P.findPerch(D.play.W, 60); return p && { ...pt(p), name: 'Perch' }; } const f = D.play.life.nearestFood(m.f); return f && { x: f.x, y: f.y + 0.9, z: f.z }; },
  },
  friend: {
    start(D, m) { m.f = D.play.life.folk.find((n) => n.id === m.id && !n.friend) || D.play.life.addFolk(m.id); },
    on(D, m, k, d) { if (k === 'friend' && d.id === m.id) { m.f = d; D.step(); } },
    marker: (D, m) => ({ x: m.f.s.x, y: m.f.s.y + 1, z: m.f.s.z }),
  },
  follow: {
    start(D, m) { m.f = D.play.life.folk.find((n) => n.id === m.id) || D.play.life.addFolk(m.id); m.i = 0; M.follow.next(D, m); },
    next(D, m) { const p = D.play.life.spot((h) => h > 0.8, m.f.s, 16, 30) || m.f.s; m.go = { x: p.x, y: Math.max(0, p.y || 0) + 1.2, z: p.z }; m.f.arrived = false; if (m.walk) { m.f.goal = m.go; m.f.mode = 'walk'; m.f.wait = 99; m.f.friend = true; } else m.f.lead = m.go; },
    update(D, m) { const f = m.f, there = m.walk ? Math.hypot(f.s.x - m.go.x, f.s.z - m.go.z) < 1 : f.arrived; if (m.walk) f.wait = 99; if (there && d3(f.s, D.play.P) < 5.5) { D.step(); if (D.n < m.n) M.follow.next(D, m); } },
    marker: (D, m) => ({ x: m.f.s.x, y: m.f.s.y + 1, z: m.f.s.z }),
    end(D, m) { m.f.lead = null; m.f.wait = 2; },
  },
  evade: {
    start(D, m) { m.h = D.play.life.addHunter(m.id, { attacks: m.n, first: BEASTS[m.id] ? 1 : 4 }); m.name = (NPCS[m.id] || BEASTS[m.id] || LURKERS[m.id]).name; if (LURKERS[m.id]) m.h.cool = 0; },
    update(D, m, dt) { if (m.h.dead || m.h.state === 'gone') { if ((m.w = (m.w || 0) + dt) > 5) { m.w = 0; M.evade.start(D, m); } } if (BEASTS[m.id] && m.h.state === 'far' && Math.hypot(m.h.x - D.play.P.x, m.h.z - D.play.P.z) > 26) { m.h.hx = D.play.P.x; m.h.hz = D.play.P.z; } },
    on(D, m, k, d) { if (k === 'evaded' && d.h === m.h) D.step(); if (k === 'gone' && d.scared && d.h === m.h) { D.n = m.n - 1; D.step(); } },
    marker(D, m) { const h = m.h; if (h.state === 'gone') return null; if (h.type === 'water') { if (h.state !== 'far') return null; const w = m.w0 ??= D.play.life.spot((q) => q < -3, D.play.P, 10, 90); return w && { x: w.x, y: 0.6, z: w.z, name: 'Fly low here' }; } const p = D.play.life.hunterPos(h); return { x: p.x, y: (p.y ?? 0) + 1.6, z: p.z, name: m.name }; },
  },
  raid: {
    start(D, m) {
      const P = D.play, L = P.life, nest = D.nest || P.home, s = L.spot((h, x, z) => h > 0.5 && Math.hypot(x - nest.x, z - nest.z) > 34, nest, 36, 56) || { x: nest.x + 40, z: nest.z };
      m.h = L.addHunter(m.id, { at: s });
      m.h.raid = nest;
      m.h.need = m.n;
      m.p = new Light(P.scene, nest.x, P.W.ground(nest.x, nest.z) + 0.3, nest.z, 2, true, P.W.ground(nest.x, nest.z));
    },
    update(D, m) { m.p.update(D.t); D.set(m.h.hits || 0); if (m.h.state === 'gone') D.set(m.n); },
    marker: (D, m) => ({ x: m.h.x, y: D.play.W.ground(m.h.x, m.h.z) + 1.6, z: m.h.z, name: m.h.name }),
    end: (D, m) => m.p.dispose(),
  },
  storm: {
    start(D, m) {
      const W = D.play.W, t = (m.t + m.d).toLowerCase();
      W.rainKind = /sand/.test(t) ? 'sand' : /blizzard|snow/.test(t) ? 'snow' : 'rain';
      W.cloudTo = W.rainKind === 'sand' ? 0.55 : 1;
      W.haze0 = W.haze || 0;
      if (W.rainKind !== 'rain') { W.haze = 0.82; W.light(); }
      W.stormTo = 1;
      m.s = 0;
      m.need = W.sea ? 20 : 12;
      D.play.life.calm = true;
      D.play.calm = true;
    },
    update(D, m, dt) {
      const { P, W } = D.play;
      const low = W.sea && P.y < 3.4, tree = P.mode === 'perch' && !/post|pylon|tower|buoy/.test(P.perch?.kind || ''), bush = P.mode !== 'air' && W.T.cover.some((c) => Math.hypot(c.x - P.x, c.z - P.z) < c.r + 1.4), rock = P.mode === 'ground' && W.solids.some((c) => Math.hypot(c.x - P.x, c.z - P.z) < c.r + 2);
      m.safe = low || tree || bush || rock || P.mode === 'float';
      if (m.safe) m.s += dt;
      else if (W.storm > 0.6) { P.breath = Math.max(0, P.breath - dt * 0.045); m.out = (m.out || 0) + dt; if (m.out > 9) { m.out = 0; D.play.say(W.sea ? 'Too high. Come down close to the waves.' : 'You are out in the open. Get under cover.'); } }
      if (m.s >= m.need) D.step();
    },
    bar: (D, m) => clamp(m.s / m.need),
    marker(D, m) {
      const { P, W } = D.play;
      if (m.safe || W.sea) return null;
      if (!m.to || D.t > (m.tt || 0)) { m.tt = D.t + 2; m.to = near(W.T.cover, P) || near(W.perches, P); }
      return m.to && { x: m.to.x, y: W.ground(m.to.x, m.to.z) + 1.4, z: m.to.z, name: 'Shelter' };
    },
    end(D) { const W = D.play.W; W.stormTo = 0; W.cloudTo = 0; W.haze = W.haze0; W.light(); D.play.calm = false; },
  },
  fuel: {
    start(D, m) { const P = D.play.P; P.fat = Math.max(P.fat, 140 + (D.play.traits.mods.fat || 0)); m.goal = P.fat * 0.8; if (P.energy > m.goal - 25) P.energy = m.goal - 25; m.e0 = P.energy; },
    update(D, m) { m.e0 = Math.min(m.e0, D.play.P.energy); if (D.play.P.energy >= m.goal) D.step(); },
    bar: (D, m) => clamp(D.play.P.energy / m.goal),
    marker(D) { return M.eat.marker(D, { f: D.foods }); },
  },
  rest: {
    start(D, m) {
      const { W, P, life } = D.play;
      const c = m.cover ? W.T.cover : W.perches.filter((p) => !/post|pylon/.test(p.kind) && p.y > W.ground(p.x, p.z) + 0.3 && p.y < 40 && Math.hypot(p.x, p.z) < W.bounds);
      const far = c.filter((p) => Math.hypot(p.x - P.x, p.z - P.z) > 24);
      let s = P.F.under || !P.F.walk ? null : null;
      s = P.F.swim && !m.cover && !W.perches.some((p) => p.kind === 'floe') ? life.spot((h) => (W.sea ? h < -1 : h > 0.8 && h < 4), P, 22, 60) : near(far.length ? far : c, P) || life.spot((h) => h > 0.6, P, 15, 40);
      m.s = { x: s.x, y: m.cover ? W.ground(s.x, s.z) : W.perches.includes(s) ? s.y : Math.max(0, W.ground(s.x, s.z)), z: s.z, perch: W.perches.includes(s) ? s : null };
      m.p = new Light(D.play.scene, s.x, m.s.y + 0.3, s.z, 1.5, true, m.s.y);
    },
    update(D, m) {
      const P = D.play, B = P.P;
      m.p.update(D.t);
      D.offer = null;
      const d = Math.hypot(B.x - m.s.x, B.z - m.s.z);
      if (d < 5.5 && Math.abs(B.y - m.s.y) < 6) D.offer = { text: 'Hold to rest here', hold: 0.9, at: B, done: () => { D.offer = null; if (m.s.perch) B.settle(m.s.perch); else { B.x = m.s.x; B.z = m.s.z; B.y = Math.max(m.s.y, 0) + B.foot; B.mode = P.W.ground(B.x, B.z) < -0.1 ? 'float' : 'ground'; B.vy = 0; } P.freeze = true; P.game.blink(() => { const W = P.W; B.health = 3; B.breath = 1; B.energy = Math.max(B.energy, 50); P.freeze = false; if (!P.S.night) W.setTime(0.3); D.step(); }, 900); } };
    },
    marker: (D, m) => ({ x: m.s.x, y: m.s.y + 1.4, z: m.s.z, name: 'Rest' }),
    end(D, m) { m.p.dispose(); D.offer = null; },
  },
  /** A chick has one defence: to sit still. */
  freeze: {
    start(D, m) { const { P, W, life } = D.play; m.s = 0; m.b = new FlockBird(D.play.scene, NPCS[m.id].look, 2.6); m.a = 0; life.calm = true; D.play.snd.call(D.play.S.call, 0.5); D.play.snd.hit('warn', 0.5); void P; void W; },
    update(D, m, dt, i) {
      const P = D.play.P, g = D.play.W.ground(P.x, P.z);
      m.a += dt * 0.7;
      const x = P.x + Math.cos(m.a) * 13, z = P.z - Math.sin(m.a) * 13;
      m.b.update(dt, x, g + 9 + Math.sin(m.a * 2) * 2, z, m.a + Math.PI / 2, 0.8, 0.25, 0, -0.4);
      const still = i.down && !i.x && !i.y;
      D.play.crouching = i.down;
      m.s = clamp(m.s + (still ? dt : -dt * 1.5), 0, 6);
      D.play.life.warn(still ? 0.4 : 1, { x, y: g + 9, z }, still ? 'Do not move' : 'Hold Shift and stay still', still ? '' : 'now');
      if (m.s >= 6) D.step();
    },
    bar: (D, m) => m.s / 6,
    end(D, m) { m.b.dispose(); D.play.crouching = false; },
  },
  trap: {
    n: 3,
    start(D, m) {
      const { life, scene, W, P } = D.play, s = life.spot((h) => h > 1, P, 40, 70) || { x: P.x + 50, y: 1, z: P.z };
      m.c = s;
      m.dove = life.addFolk('dove', { mode: 'walk', at: { x: s.x, y: s.y, z: s.z } });
      m.dove.pinned = true;
      m.dove.o = { spread: 0.8 };
      m.ring = new THREE.Mesh(new THREE.RingGeometry(12.4, 13, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#e23424', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthTest: false }));
      m.ring.position.set(s.x, s.y + 1.2, s.z);
      scene.add(m.ring);
      m.pts = [0, 1, 2].map((i) => { const a = i * 2.1 + 0.6, x = s.x + Math.cos(a) * 27, z = s.z + Math.sin(a) * 27, g = Math.max(0, W.ground(x, z)); return new Light(scene, x, g + 7, z, 2.6, true, g); });
    },
    update(D, m) {
      const P = D.play.P, d = Math.hypot(P.x - m.c.x, P.z - m.c.z);
      M.see.update(D, m);
      if (d < 12.5 && P.y < m.c.y + 14 && P.hurt(1, 'A net snaps shut behind you. You tear yourself free.')) { D.play.snd.hit('thud', 0.6); D.play.shake(1.2); P.yaw = P.cam = Math.atan2(-(P.z - m.c.z), P.x - m.c.x); P.takeOff(1.3); }
    },
    marker: (D, m) => near(m.pts, D.play.P),
    end(D, m) { m.pts.forEach((p) => p.dispose()); m.ring.removeFromParent(); m.dove.pinned = false; m.dove.flee = 4; },
  },
  nets: {
    n: 3,
    start(D, m) {
      const { P, scene } = D.play, a = P.yaw, fx = Math.cos(a), fz = -Math.sin(a);
      m.o = { x: P.x + fx * 45, z: P.z + fz * 45 };
      m.f = { x: fx, z: fz };
      m.g = new THREE.Group();
      const net = new THREE.Mesh(new THREE.PlaneGeometry(110, 9, 80, 9), new THREE.MeshBasicMaterial({ color: '#9fd0c4', wireframe: true, transparent: true, opacity: 0.45 }));
      net.position.set(m.o.x, -4.6, m.o.z);
      net.rotation.y = a + Math.PI / 2;
      m.g.add(net);
      const fl = new THREE.SphereGeometry(0.4, 10, 8), fm = new THREE.MeshStandardMaterial({ color: '#f2622c' });
      for (let i = -13; i <= 13; i++) { const b = new THREE.Mesh(fl, fm); b.position.set(m.o.x - fz * i * 4.2, 0.1, m.o.z + fx * i * 4.2); m.g.add(b); }
      scene.add(m.g);
      m.pts = [16, 34, 52].map((d, i) => new Light(scene, m.o.x + fx * d - fz * (i - 1) * 12, 2.5, m.o.z + fz * d + fx * (i - 1) * 12, 2.8));
    },
    update(D, m) {
      const P = D.play.P, s = (P.x - m.o.x) * m.f.x + (P.z - m.o.z) * m.f.z, w = Math.abs(-(P.x - m.o.x) * m.f.z + (P.z - m.o.z) * m.f.x);
      M.see.update(D, m);
      if (P.mode === 'under' && Math.abs(s) < 0.9 && w < 55 && P.hurt(1, 'The net catches your wing. Go over it, not under.')) { P.breath = Math.max(0.3, P.breath); P.x -= m.f.x * 3 * Math.sign(-s || 1) * -1; P.vy = 6; D.play.shake(1); }
    },
    marker: (D, m) => near(m.pts, D.play.P),
    end(D, m) { m.pts.forEach((p) => p.dispose()); m.g.removeFromParent(); },
  },
};
const PALE = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, fog: false });
const pt = (p) => ({ x: p.x, y: p.y, z: p.z });
const near = (list, P) => { let b = null, bd = 1e9; for (const p of list) { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < bd) { bd = d; b = p; } } return b; };

/** Runs the missions of a place one after another. */
export class Director {
  constructor(play, stop, done) {
    this.play = play;
    this.stop = stop;
    this.list = stop.m.map((m) => ({ ...m }));
    this.i = -1;
    this.t = 0;
    this.n = 0;
    this.foods = stop.f.map((f) => f[0]);
    this.done = done;
    this.pause = 1.2;
    this.extra = 45;
    play.director = this;
  }
  get m() { return this.list[this.i]; }
  step() { this.set(this.n + 1); }
  set(n) {
    const m = this.m;
    if (!m || m.over || n <= this.n) { if (m && n < this.n) this.n = n; return; }
    this.n = n;
    if (n >= (m.n || M[m.k].n || 1)) this.finish();
    else this.play.snd.hit('ring', 0.4);
  }
  finish() {
    const m = this.m;
    m.over = true;
    M[m.k].end?.(this, m);
    this.offer = null;
    this.play.snd.hit('done', 0.4);
    this.play.say(`Done: ${m.t}`);
    this.play.ui.task(null);
    this.play.stat.missions++;
    this.play.P.feed(4);
    this.pause = this.play.game.fast ? 0.1 : 2;
    if (this.i === this.list.length - 1) { this.over = true; }
  }
  next() {
    this.i++;
    this.n = 0;
    const m = this.m;
    if (!m) return;
    if (m.k === 'eat' && !this.play.life.food.some((f) => m.f.includes(f.id))) for (const f of m.f) this.play.life.addFood(f, 6);
    M[m.k].start(this, m);
    this.play.snd.hit('page', 0.6);
    this.shown = false;
  }
  update(dt, i) {
    this.t += dt;
    if (this.pause > 0) { this.pause -= dt; if (this.pause <= 0) { if (this.over) { if (!this.sent) { this.sent = true; this.done(); } } else this.next(); } }
    const m = this.m;
    if (m && !m.over) { M[m.k].update?.(this, m, dt, i); if (!m.over) this.play.ui.task(m, this.n, m.n || M[m.k].n || 1, M[m.k].bar?.(this, m)); }
    // Now and then a hunter of this place tries its luck
    if (this.stop.hunters && this.i > 0 && !this.over && !['evade', 'storm', 'raid'].includes(m?.k) && !this.play.life.hunters.length && (this.extra -= dt) < 0) {
      this.extra = 75;
      const h = this.stop.hunters[Math.floor(this.play.life.r() * this.stop.hunters.length)];
      this.play.life.addHunter(h, { attacks: 1, first: 3 });
    }
  }
  on(k, d) { const m = this.m; if (m && !m.over) M[m.k].on?.(this, m, k, d); }
  marker() { const m = this.m; return m && !m.over ? M[m.k].marker?.(this, m) : null; }
  dispose() { const m = this.m; if (m && !m.over) M[m.k].end?.(this, m); }
}
export { M as KINDS };
