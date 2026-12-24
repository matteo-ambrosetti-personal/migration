// Before the first flight: the egg, the begging, the voice and the wing exercises.
import * as THREE from 'three';
import { Avatar } from './avatar.js';
import { Rig } from './camera.js';
import { Fx } from './fx.js';
import { FLY } from '../data/flight.js';
import { LOOKS } from '../data/looks.js';
import { NPCS } from '../data/npcs.js';
import { foodGeo, skin } from './models.js';
import { limb, blades, lin, clean, tint, rough } from '../gfx/flora.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { UNIT } from '../gfx/birdmodel.js';
import { clamp, damp, lerp, rng, TAU, shade, smooth } from '../util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
const add = (g, geos) => { const m = new THREE.Mesh(mergeGeometries(geos.map((q) => clean(q))), mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };

/** Picks a spot in the home place and builds the nest of the species there. */
export function buildNest(W, scene, kind) {
  const r = rng(17), T = W.T, g = new THREE.Group();
  let best = null;
  const high = kind === 'cliff', low = kind === 'reedcup' || kind === 'burrow';
  for (let i = 0; i < 3000 && !(best && i > 500); i++) {
    // Looks further away when the middle of the place is water
    const a = r() * TAU, d = 15 + r() * (95 + i * 0.09), x = Math.cos(a) * d, z = 12 + Math.sin(a) * d, h = W.ground(x, z);
    const slope = Math.abs(W.ground(x + 2, z) - W.ground(x - 2, z)) + Math.abs(W.ground(x, z + 2) - W.ground(x, z - 2));
    if (h < 1.3 || slope > (high ? 5 : i > 1500 ? 2.2 : 1.1) || W.solids.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 6) || T.cover.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 2)) continue;
    const s = (high ? h : low ? -h : 0) - slope - d * 0.02;
    if (!best || s > best.s) best = { x, z, h, s };
  }
  best ??= { x: 0, z: 20, h: W.ground(0, 20) };
  let { x, z, h: y } = best;
  if (kind === 'platform' || kind === 'roof') { const p = T.put(kind === 'roof' ? 'house' : 'platform', x, z)[0]; x = p.x; y = p.y; z = p.z; }
  if (kind === 'cup') { const p = T.put('oak', x, z, 1.7).filter((q) => q.y > y + 2).sort((a, b) => a.y - b.y); const q = p[0] || { x, y: y + 4, z }; x = q.x; y = q.y; z = q.z; }
  const G = [];
  const ring = (n, R, h, th, cols, len = 0.7) => { for (let i = 0; i < n; i++) { const a = r() * TAU, q = R + (r() - 0.5) * 0.28, yy = r() * h, l = len * (0.6 + r() * 0.7), b = a + Math.PI / 2 + (r() - 0.5) * 0.9; const cx = Math.cos(a) * q, cz = Math.sin(a) * q; G.push(limb([cx - Math.cos(b) * l * 0.5, yy, cz - Math.sin(b) * l * 0.5], [cx + Math.cos(b) * l * 0.5, yy + (r() - 0.4) * 0.14, cz + Math.sin(b) * l * 0.5], th, th * 0.7, cols[(r() * cols.length) | 0], 4)); } };
  const bowl = (R, h, c1, c2) => { const b = new THREE.SphereGeometry(R, 22, 9, 0, TAU, Math.PI / 2, Math.PI / 2); b.scale(1, h / R, 1); b.translate(0, h * 0.75, 0); G.push(tint(b, c1, c2, 0, h)); };
  let floor = 0.06, R = 0.72;
  if (kind === 'platform' || kind === 'roof') { ring(150, 0.95, 0.34, 0.032, ['#7a624c', '#927a60', '#5e4a3a'], 1.05); bowl(0.86, 0.3, '#8a7354', '#a48c68'); floor = 0.1; R = 0.82; }
  else if (kind === 'cup' || kind === 'reedcup') {
    if (kind === 'reedcup') { y += 1.2; for (let i = 0; i < 26; i++) { const a = r() * TAU, d = i < 5 ? 0.62 : 0.9 + r() * 2.6, cx = Math.cos(a) * d, cz = Math.sin(a) * d; if (i > 4 && cx > 0.2 && Math.abs(cz) < 1.7) continue; G.push(limb([cx, -1.4, cz], [cx + (r() - 0.5) * 0.4, 2.2 + r() * 1.4, cz + (r() - 0.5) * 0.4], 0.028, 0.012, ['#a7a860', '#8d9a4c', '#bfae70'][(r() * 3) | 0], 5)); } G.push(blades(r, 90, 3, 3.4, 0.05, ['#8d9a4c', '#a7a860'], 0.25, 3).translate(-2.6, -1.4, 0)); }
    ring(170, 0.6, 0.42, 0.016, kind === 'cup' ? ['#a9b59a', '#8b9a7c', '#c5cbb6'] : ['#b8a06a', '#a28a56', '#cbb888'], 0.6); bowl(0.58, 0.4, '#c9bfa2', '#e4dcc4'); floor = 0.09; R = 0.5;
  } else if (kind === 'hole') {
    const t = new THREE.CylinderGeometry(1.05, 1.35, 3.6, 18, 5, true); t.translate(0, -1.1, 0);
    G.push(tint(rough(t, r, 0.12), '#5a4836', '#83705a', -3, 0.8)); y += 2.9;
    const inn = new THREE.CylinderGeometry(0.95, 0.9, 0.8, 18, 1, true); inn.translate(0, 0.32, 0); G.push(tint(inn, '#2c2018', '#5a4632', 0, 0.7)); bowl(0.92, 0.16, '#5c4630', '#7a6044'); floor = 0.03;
    for (let i = 0; i < 5; i++) { const a = 2 + i * 0.7; G.push(limb([Math.cos(a) * 1, 0.2, Math.sin(a) * 1], [Math.cos(a) * 1.7, 1.5 + r(), Math.sin(a) * 1.7], 0.16, 0.05, '#6b5844', 7)); }
  } else if (kind === 'burrow') {
    const p = new THREE.SphereGeometry(1.9, 20, 9, 0, TAU, 0, Math.PI / 2); p.scale(1, 0.72, 1.1); p.translate(-1.55, -0.12, 0); G.push(tint(rough(p, r, 0.12), '#5b4a34', '#6f6a3c', 0, 1.2));
    const hole = new THREE.CircleGeometry(0.6, 20); hole.scale(1.15, 0.86, 1); hole.rotateY(Math.PI / 2); hole.translate(0.24, 0.36, 0); G.push(tint(hole, '#0c0806', '#120c08'));
    G.push(blades(r, 170, 1.7, 1.5, 0.035, ['#9a9a52', '#b8ac66', '#7f8644'], 0.7, 3).translate(-1.7, 0.9, 0)); ring(46, 0.7, 0.05, 0.018, ['#a49a62', '#8a7f4e'], 0.5); bowl(0.7, 0.08, '#6a5840', '#7c6a4c');
  } else {
    // A scrape on the ground: pebbles, moss and dry stems
    for (let i = 0; i < 44; i++) { const a = r() * TAU, d = 0.62 + r() * 0.75, s = 0.04 + r() * 0.08, q = new THREE.IcosahedronGeometry(s, 0); q.scale(1, 0.6, 1); q.translate(Math.cos(a) * d, 0.02, Math.sin(a) * d); G.push(tint(q, '#8f8a7e', '#b9b3a4')); }
    ring(kind === 'ground' ? 130 : 36, 0.62, kind === 'ground' ? 0.16 : 0.04, 0.014, kind === 'cliff' ? ['#c4ab7c', '#a88f64'] : ['#b7ad74', '#98944f', '#e9e2cf'], 0.45);
    bowl(0.7, 0.09, high ? '#b79c6c' : '#8c7c52', high ? '#c9b084' : '#a59a66');
    if (!high) G.push(...[0, 1, 2, 3].map((i) => blades(r, 26, 0.35, 0.5, 0.02, ['#8f9a4a', '#a9a85a'], 0.4, 2).translate(Math.cos(2 + i * 0.8) * 1.15, 0, Math.sin(2 + i * 0.8) * 1.15)));
  }
  add(g, G);
  g.position.set(x, y, z);
  scene.add(g);
  const side = { x, y: y + floor, z, r: R, kind, g };
  W.perches.push({ x, y: y + floor, z, r: R, kind: 'nest', base: y + floor });
  return side;
}

/** Notes that travel to a line: hold the key while a note crosses it. */
export class Strip {
  constructor(ui, snd, voice) { this.ui = ui; this.snd = snd; this.voice = voice; this.c = ui.q.strip; this.g = this.c.getContext('2d'); }
  start(notes, listen, key = 'Q') {
    this.notes = notes.map(([t, d], i) => ({ t: t + (listen ? 0.6 : 1.7), d, i, score: 0, held: 0, state: 0 }));
    this.end = Math.max(...this.notes.map((n) => n.t + n.d)) + 0.5;
    this.t = 0;
    this.listen = listen;
    this.key = key;
    this.ui.show('strip', true);
    this.over = false;
  }
  update(dt, hit, held) {
    if (this.over) return true;
    this.t += dt;
    for (const n of this.notes) {
      if (this.listen) { if (!n.state && this.t >= n.t) { n.state = 1; this.snd.lesson(this.voice, n.d, 1 - (n.i % 2) * 0.1, 0.4); this.sang = true; } continue; }
      if (n.state === 0 && hit && Math.abs(this.t - n.t) < 0.27) { n.state = 1; n.err = Math.abs(this.t - n.t); this.snd.lesson(this.voice, n.d, 1 - (n.i % 2) * 0.1, 0.5); this.sang = true; hit = false; }
      if (n.state === 0 && this.t > n.t + 0.27) n.state = 3;
      if (n.state === 1) { if (held || n.d < 0.32) n.held += dt; if (this.t > n.t + n.d) { n.state = 2; n.score = n.d < 0.32 ? 1 : clamp(n.held / (n.d * 0.62)); } }
    }
    if (hit && !this.listen) { this.wrong = 0.25; this.snd.hit('step', 0.4); }
    this.wrong = Math.max(0, (this.wrong || 0) - dt);
    this.draw();
    if (this.t > this.end) { this.over = true; this.score = this.notes.reduce((a, n) => a + n.score, 0) / this.notes.length; this.ui.show('strip', false); return true; }
    return false;
  }
  draw() {
    const g = this.g, w = this.c.width, h = this.c.height, X = (t) => 250 + (t - this.t) * 330, col = this.ui.ring || '#c33';
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#c4d0cc';
    g.lineWidth = 2;
    for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, (h * i) / 6); g.lineTo(w, (h * i) / 6); g.stroke(); }
    // Notes look like the marks of a sonogram
    for (const n of this.notes) {
      const x = X(n.t), l = n.d * 330, y = h * (0.42 + (n.i % 2) * 0.16);
      g.fillStyle = this.listen ? '#51646a' : n.state === 3 ? '#b9b3a8' : n.state ? '#2f8a56' : col;
      g.globalAlpha = n.state === 3 ? 0.6 : 1;
      g.beginPath();
      g.moveTo(x, y + 26);
      g.quadraticCurveTo(x + l * 0.35, y - 66, x + l, y - 6);
      g.lineTo(x + l, y + 22);
      g.quadraticCurveTo(x + l * 0.4, y - 20, x, y + 58);
      g.fill();
      g.globalAlpha = 1;
    }
    g.fillStyle = this.wrong ? '#c51f1f' : '#18272b';
    g.fillRect(246, 0, 8, h);
    g.font = '600 38px Slab, serif';
    g.fillText(this.listen ? 'Listen' : `${this.key}`, 24, 52);
  }
}

class NestBase {
  constructor(game, scene, W, site) {
    Object.assign(this, { game, scene, W, site, ui: game.ui, snd: game.snd, S: game.story });
    this.rig = new Rig(game.aspect);
    this.fx = new Fx(scene);
    this.t = 0;
    this.F = FLY[this.S.look];
    this.ui.keys('');
    this.ui.show('body', false);
    this.yaw = 0.35;
    this.av = [];
    this.rig.snap();
  }
  bird(look, scale, x, z, yaw, o = {}) {
    const a = new Avatar(this.scene, look, { shadow: true, scale, ...o }), s = { x: this.site.x + x, y: 0, z: this.site.z + z, yaw, pitch: 0, roll: 0, speed: 0, mode: 'ground', effort: 0, fold: 1, hovering: 0, walkPhase: 0, vy: 0 };
    const b = { a, s, scale, look, o: {} };
    b.size = (k) => { b.scale = k; a.model.inner.scale.setScalar(UNIT * k); };
    b.sit = () => { s.y = this.site.y + a.foot * 0.62; };
    b.sit();
    this.av.push(b);
    return b;
  }
  look(dt, i, dist, h, up = 0.3, fov) {
    this.yaw = this.yaw - i.lookX * 0.8 + Math.sin(this.t * 0.25) * 0.0006;
    this.up = clamp((this.up ?? 0) + i.lookY * 0.6, -0.12, 0.5);
    const n = this.site, y = n.y + up;
    const c = V(n.x + Math.cos(this.yaw) * dist, y + h + this.up * dist, n.z - Math.sin(this.yaw) * dist);
    c.y = Math.max(c.y, this.W.ground(c.x, c.z) + 0.3);
    this.rig.hold(dt, c, V(n.x, y - (this.strip ? dist * 0.2 : 0), n.z), 3.5, fov);
  }
  base(dt) {
    this.t += dt;
    this.W.update(dt, this.site);
    this.fx.update(dt);
    for (const b of this.av) if (!b.gone) b.a.update(dt, b.s, this.F, b.o);
    this.snd.bed('wind', 0.03);
  }
  frame() {}
  finish() { if (!this.over) { this.over = true; this.ui.task(null); this.ui.echo(null); this.ui.show('strip', false); this.snd.hit('done', 0.4); this.game.next(); } }
  dispose() { this.ui.show('body', true); this.ui.echo(null); this.ui.show('strip', false); this.ui.task(null); this.ui.act(null); for (const b of this.av) b.a.dispose(); this.egg?.removeFromParent(); this.W.dispose(); this.snd.bed('wind', 0); }
}

function eggTexture([c, spots], seed = 3) {
  const k = document.createElement('canvas'), g = k.getContext('2d'), r = rng(seed);
  k.width = 256; k.height = 128;
  g.fillStyle = c;
  g.fillRect(0, 0, 256, 128);
  if (spots) for (let i = 0; i < 190; i++) { g.globalAlpha = 0.35 + r() * 0.6; g.fillStyle = r() < 0.3 ? shade(spots, 0.25).join ? `rgb(${shade(spots, 0.25)})` : spots : spots; g.beginPath(); g.ellipse(r() * 256, 128 * Math.pow(r(), 0.8), 1 + r() * r() * 7, 1 + r() * r() * 4, r() * 3, 0, 7); g.fill(); }
  else for (let i = 0; i < 300; i++) { g.globalAlpha = 0.05; g.fillStyle = r() < 0.5 ? '#8a7a5c' : '#fff'; g.fillRect(r() * 256, r() * 128, 3, 2); }
  const t = new THREE.CanvasTexture(k);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const eggShape = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 - 0.17 * y - 0.06 * y * y; p.setXYZ(i, p.getX(i) * 0.255 * k, y * 0.34, p.getZ(i) * 0.255 * k); } g.computeVertexNormals(); return g; };
const wholeEgg = (cols, seed) => { const m = new THREE.Mesh(eggShape(new THREE.SphereGeometry(1, 26, 18)), new THREE.MeshStandardMaterial({ map: eggTexture(cols, seed), roughness: 0.55 })); m.castShadow = true; return m; };

const CHIPS = 9, T0 = 0.86, T1 = 1.12;
export class EggStage extends NestBase {
  constructor(...a) {
    super(...a);
    const N = this.S.nest, m = new THREE.MeshStandardMaterial({ map: eggTexture(N.egg), roughness: 0.55, side: THREE.DoubleSide });
    const E = (this.egg = new THREE.Group()), part = (p0, pl, t0, tl) => { const q = new THREE.Mesh(eggShape(new THREE.SphereGeometry(1, 30, 12, p0, pl, t0, tl)), m); q.castShadow = true; return q; };
    this.shell = part(0, TAU, T1, Math.PI - T1);
    this.capG = new THREE.Group();
    this.capG.add(part(0, TAU, 0, T0));
    this.chips = Array.from({ length: CHIPS }, (_, i) => { const q = part((i / CHIPS) * TAU, TAU / CHIPS, T0, T1 - T0); q.userData.left = 1; E.add(q); return q; });
    const dark = new THREE.Mesh(eggShape(new THREE.SphereGeometry(0.93, 20, 14)), new THREE.MeshStandardMaterial({ color: '#2a1610', roughness: 1 }));
    this.dark = dark;
    this.tip = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.12, 7).rotateZ(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e9dfc8', roughness: 0.4 }));
    E.add(this.shell, this.capG, dark, this.tip);
    E.position.set(this.site.x, this.site.y + 0.33, this.site.z);
    E.rotation.z = 0;
    this.scene.add(E);
    this.others = Array.from({ length: N.evict || N.sibs }, (_, i) => { const e = wholeEgg(N.other || N.egg, 5 + i), a = 2.2 + i * 1.5; e.position.set(Math.cos(a) * 0.42, -0.08, Math.sin(a) * 0.42); e.rotation.set(1.3, a, 0.4); if (N.evict) e.scale.setScalar(0.72); this.g2 ??= new THREE.Group(); this.g2.add(e); return e; });
    if (this.g2) { this.g2.position.copy(E.position); this.scene.add(this.g2); }
    this.sel = 0;
    this.turn = 0;
    this.breath = 1;
    this.ring = 1;
    this.phase = 'peck';
    this.push = 0;
    this.say = 0;
    this.ui.say(this.game.bird.egg.incubation_days ? `Day ${this.game.bird.egg.incubation_days[1]}. There is no more room in here.` : 'There is no more room in here.', 4);
  }
  left() { return this.chips.filter((c) => c.visible).length; }
  update(dt, i) {
    this.base(dt);
    this.look(dt, i, 1.75, 0.55, 0.32, 40);
    const done = CHIPS - this.left(), E = this.egg;
    if (this.phase === 'peck') {
      this.ui.task({ t: 'Break the egg', d: 'Press Space when the gold ring meets the white one. When a piece breaks, turn with A or D to the next.' }, done, CHIPS);
      const step = (i.dHit ? 1 : 0) - (i.aHit ? 1 : 0);
      if (step) { this.sel += step; this.snd.hit('step', 0.5); }
      // The chick turns inside the egg, so the piece you work on always faces you
      const want = this.yaw + Math.PI - ((this.sel + 0.5) / CHIPS) * TAU + 0.0;
      this.turn = damp(this.turn, want, 7, dt);
      E.rotation.y = this.turn;
      this.g2 && (this.g2.rotation.y = 0);
      const chip = this.chips[((this.sel % CHIPS) + CHIPS) % CHIPS], open = !chip.visible;
      const a = ((((this.sel % CHIPS) + CHIPS) % CHIPS) + 0.5) / CHIPS * TAU, th = (T0 + T1) / 2, rr = 0.255 * Math.sin(th) * (1 - 0.17 * Math.cos(th)), out = (this.hitT = Math.max(0, (this.hitT || 0) - dt)) * 0.45;
      this.tip.position.set(-Math.cos(a) * (rr - 0.04 + out), Math.cos(th) * 0.34, Math.sin(a) * (rr - 0.04 + out));
      this.tip.rotation.y = Math.PI - a + Math.PI * 0;
      this.tip.rotation.set(0, Math.atan2(-Math.sin(a), -Math.cos(a)), 0);
      this.breath = clamp(this.breath + dt * 0.16);
      if (this.tired && this.breath > 0.6) this.tired = false;
      if (open) { this.ui.echo(null); this.ring = 1; if ((this.nag = (this.nag || 0) + dt) > 2.5) { this.nag = -4; this.ui.say('This piece is gone. Turn with A or D.'); } } else {
        this.nag = 0;
        this.ring -= dt / (this.tired ? 2.2 : 1.15);
        if (this.ring < -0.34) this.ring = 1;
        this.ui.echo(this.ring, document.body.classList.contains('touch') ? 'Up' : '');
        if (i.upHit) {
          const good = Math.abs(this.ring) < 0.28;
          this.hitT = 0.14;
          this.breath = Math.max(0, this.breath - 0.15);
          this.snd.hit(good ? 'crack' : 'tap', 0.6);
          E.rotation.x = (Math.random() - 0.5) * 0.12;
          chip.userData.left -= good ? 1 : 0.34;
          chip.scale.setScalar(1.012);
          if (this.breath < 0.08 && !this.tired) { this.tired = true; this.ui.say('Out of breath. Rest a little: real chicks rest for hours between pecks.'); }
          this.ring = 1;
          const p = this.chipAt(a, th, rr);
          this.fx.burst(p.x, p.y, p.z, good ? 9 : 3, { color: this.S.nest.egg[0], v: 0.6, up: 0.7, g: 4, size: 0.03, life: 0.7 });
          if (chip.userData.left <= 0.02) { chip.visible = false; if (this.left() === 0) { this.phase = 'push'; this.ui.echo(null); this.ui.say('The crack goes all the way round. Now push!'); } }
        }
      }
      E.rotation.x = damp(E.rotation.x, 0, 8, dt);
      if (i.call && this.t > this.say) {
        this.say = this.t + 3;
        this.snd.call(this.S.chickCall, 0.25);
        setTimeout(() => this.snd.call(this.S.nest.parent ? NPCS[this.S.nest.parent].call : this.S.call, 0.3), 900);
        this.breath = clamp(this.breath + 0.3);
        this.ui.say(this.S.nest.evict ? 'You peep. A small bird answers. It has no idea who you are.' : 'You peep inside the egg, and your parent answers.');
      }
      if (this.t > 14 && !this.told) { this.told = true; this.ui.say('Press Q to peep through the shell.'); }
    } else if (this.phase === 'push') {
      this.ui.task({ t: 'Push the cap off', d: 'Hold Space and stretch.' }, 0, 1, clamp(this.push));
      this.push = clamp(this.push + dt * (i.up ? 0.42 : -0.25), 0, 1);
      E.rotation.x = i.up ? Math.sin(this.t * 38) * 0.02 : 0;
      this.capG.position.y = this.push * 0.05;
      this.capG.rotation.z = this.push * 0.24;
      if (this.push >= 1) this.hatch();
    } else {
      this.open = Math.min(1, this.open + dt * 1.1);
      const k = smooth(0, 1, this.open);
      this.capG.position.set(-0.36 * k * 1.2, 0.05 + Math.sin(k * Math.PI) * 0.25 - 0.2 * k, 0);
      this.capG.rotation.z = 0.24 + k * 2.4;
      this.chick.s.y = this.site.y + this.chick.a.foot * 0.62 + 0.02 + k * 0.2;
      this.chick.o = { gape: this.t % 1.4 < 0.4 ? 0.7 : 0, stretch: 0.4 * k };
      if (this.t % 1.4 < dt) this.snd.call(this.S.chickCall, 0.25);
      if ((this.wait -= dt) < 0) this.finish();
    }
  }
  chipAt(a, th, rr) { return this.egg.localToWorld(V(-Math.cos(a) * rr, Math.cos(th) * 0.34, Math.sin(a) * rr)); }
  hatch() {
    this.phase = 'out';
    this.open = 0;
    this.wait = 3.4;
    this.dark.visible = false;
    this.ui.task(null);
    this.snd.hit('crack', 0.9);
    this.chick = this.bird(LOOKS[this.S.look].chick, 0.6, 0, 0, this.yaw - 0.5);
    const p = this.egg.position;
    this.fx.burst(p.x, p.y + 0.2, p.z, 24, { color: this.S.nest.egg[0], v: 1, up: 1.4, g: 4, size: 0.04 });
    this.ui.say('Light, wind, and a face looking down at you.', 4);
  }
  dispose() { super.dispose(); this.g2?.removeFromParent(); }
}

/** The young cuckoo pushes the other eggs over the rim. */
export class EvictStage extends NestBase {
  constructor(...a) {
    super(...a);
    this.chick = this.bird(LOOKS[this.S.look].chick, 0.6, 0.05, 0, this.yaw);
    this.eggs = Array.from({ length: this.S.nest.evict }, (_, i) => { const e = wholeEgg(this.S.nest.other, 5 + i); e.scale.setScalar(0.72); this.scene.add(e); return { e, a: 2.2 + i * 1.5, k: 0 }; });
    this.n = 0;
    this.ring = 1;
    this.ui.say('You are blind, naked and ten hours old. Something tells you that you must be alone here.', 5);
  }
  update(dt, i) {
    this.base(dt);
    this.look(dt, i, 2.1, 0.95, 0.3, 42);
    const N = this.eggs.length, q = this.eggs[this.n];
    this.ui.task({ t: 'Alone in the nest', d: "A cuckoo chick pushes its hosts' eggs out with its back. Press Space each time the rings meet to push one up the wall." }, this.n, N);
    this.ring -= dt / 0.95;
    if (this.ring < -0.34) { this.ring = 1; if (q) q.to = Math.max(0, (q.to || 0) - 0.12); }
    this.ui.echo(q ? this.ring : null, '');
    if (i.upHit && q) { const good = Math.abs(this.ring) < 0.28; q.to = Math.min(1, (q.to || 0) + (good ? 0.26 : 0.05)); this.snd.hit(good ? 'thud' : 'step', 0.3); this.ring = 1; this.push = 0.3; }
    this.push = Math.max(0, (this.push || 0) - dt);
    this.eggs.forEach((g, j) => {
      g.k = damp(g.k, g.to || 0, 5, dt);
      let r = 0.3, y = 0.2;
      if (j === this.n) { r = lerp(0.3, 0.66, g.k); y = 0.2 + Math.sin(g.k * 1.5) * 0.36; }
      if (g.out) { g.out += dt; r = 0.7 + g.out * 0.8; y = 0.55 - 4.5 * g.out * g.out; g.e.visible = g.out < 1; }
      g.e.position.set(this.site.x + Math.cos(g.a) * r, this.site.y + y, this.site.z + Math.sin(g.a) * r);
      g.e.rotation.set(1.2 + g.k * 3, g.a, 0.4);
    });
    if (q) {
      const s = this.chick.s, a = q.a;
      s.x = this.site.x + Math.cos(a) * (0.02 + q.k * 0.26); s.z = this.site.z + Math.sin(a) * (0.02 + q.k * 0.26);
      s.yaw = Math.atan2(Math.sin(a), -Math.cos(a));
      s.y = this.site.y + this.chick.a.foot * 0.62 + q.k * 0.14;
      this.chick.o = { bodyPitch: -0.35 - q.k * 0.3 + (this.push ? -0.15 : 0), neck: -0.3 };
      if (q.k > 0.93) { q.out = 0.01; this.n++; this.ring = 1; this.snd.hit('good', 0.3); if (this.n >= N) this.endT = 2.6; }
    } else if ((this.endT -= dt) < 0) this.finish();
  }
  dispose() { super.dispose(); for (const g of this.eggs) g.e.removeFromParent(); }
}

export class FeedStage extends NestBase {
  constructor(...a) {
    super(...a);
    const N = this.S.nest, L = LOOKS[this.S.look];
    this.chick = this.bird(L.chick, 0.62, N.sibs ? 0.24 : 0.05, 0.05, this.yaw);
    this.sib = Array.from({ length: Math.min(2, N.sibs) }, (_, i) => this.bird(L.chick, 0.56, -0.26, i ? 0.3 : -0.26, this.yaw + (i ? 0.5 : -0.6)));
    const pl = N.parent ? NPCS[N.parent].look : L.adult;
    this.parent = this.bird(pl, N.parent ? 0.55 : 1, 40, 0, 0);
    this.food = new THREE.Mesh(foodGeo(N.model), skin);
    this.food.scale.setScalar((N.model === 'gnat' ? 260 : N.model === 'worm' || N.model === 'beetle' || N.model === 'grasshopper' ? 45 : 34));
    this.strip = new Strip(this.ui, this.snd, this.S.chickCall);
    this.n = 0;
    this.of = 4;
    this.state = 'wait';
    this.w = 1;
    this.pa = this.yaw + 2.3;
    this.parentS(1);
  }
  /** Flies the parent in: k = 1 far away, 0 on the rim. */
  parentS(k) {
    const n = this.site, a = this.pa, s = this.parent.s, r = n.r + 0.16 + (this.parent.scale < 0.8 ? 0 : 0.3), e = k * k;
    s.x = n.x + Math.cos(a) * (r + e * 26);
    s.z = n.z - Math.sin(a) * (r + e * 26);
    const base = n.kind === 'burrow' || ['scrape', 'ground', 'cliff'].includes(n.kind) ? this.W.ground(s.x, s.z) - n.y : n.kind === 'hole' ? 0.65 : 0.3;
    s.y = n.y + base + this.parent.a.foot + e * 9;
    s.yaw = Math.atan2(Math.sin(a), -Math.cos(a)) * 1 + 0;
    s.yaw = a + Math.PI + (this.leaving ? Math.PI : 0);
    s.mode = k > 0.03 ? 'air' : 'perch';
    s.effort = 0.9;
    s.hovering = k > 0.03 ? clamp(1 - k * 2) : 0;
    this.parent.a.model.group.visible = k < 0.98;
  }
  grow() { const k = lerp(0.62, 1, this.n / this.of); this.chick.size(k); this.chick.sit(); this.sib.forEach((b) => { b.size(k * 0.92); b.sit(); }); }
  update(dt, i) {
    this.base(dt);
    this.look(dt, i, 2.5 + this.n * 0.12, 0.75, 0.42, 46);
    const N = this.S.nest, U = this.ui;
    this.ui.task({ t: 'Beg for food', d: `Your ${N.parent ? 'foster parents bring' : 'parents bring'} ${N.meal}. Press Q as each mark crosses the line${N.sibs ? ', and be louder than the others' : ''}. Then press E to swallow.` }, this.n, this.of);
    const c = this.chick;
    c.o = { gape: 0, stretch: 0 };
    this.sib.forEach((b, j) => (b.o = { gape: 0, stretch: 0 }) && j);
    const beg = this.state === 'beg' || this.state === 'offer';
    if (beg) this.sib.forEach((b, j) => (b.o = { gape: 0.4 + 0.5 * Math.abs(Math.sin(this.t * 5 + j * 2)), stretch: 0.5 + 0.3 * Math.sin(this.t * 6 + j) }));
    if (this.state === 'wait') {
      U.act(null);
      if ((this.w -= dt) < 0) { this.state = 'come'; this.k = 1; this.leaving = false; this.parent.a.model.carry.add(this.food); this.food.visible = true; this.snd.call(N.parent ? NPCS[N.parent].call : this.S.call, 0.25); }
    } else if (this.state === 'come') {
      this.k = Math.max(0, this.k - dt / 1.7);
      this.parentS(this.k);
      if (this.k === 0) { this.state = 'beg'; this.strip.start(this.S.beg.map(([t, d]) => [t * (1 - this.n * 0.06), d]), false); }
    } else if (this.state === 'beg') {
      const o = this.strip.update(dt, i.call, i.callHeld);
      if (this.strip.sang) { this.strip.sang = false; c.a.call(0.3); this.loud = 0.35; }
      this.loud = Math.max(0, (this.loud || 0) - dt);
      c.o = { gape: this.loud ? 1 : 0.25, stretch: this.loud ? 1 : 0.35 };
      if (o) { if (this.strip.score >= 0.55) { this.state = 'offer'; this.w = 3.2; } else { this.state = 'lost'; this.w = 1.6; U.say(N.sibs ? 'Another chick was louder. It gets this one. Press Q when a mark reaches the line.' : 'Not loud enough. Press Q when a mark reaches the line.'); } }
    } else if (this.state === 'offer') {
      c.o = { gape: 1, stretch: 1 };
      this.parent.o = { crouch: 0.8, look: 0 };
      U.act({ text: 'Swallow', key: 'E' });
      if (i.act) {
        this.food.visible = false; this.n++; this.snd.hit('gulp', 0.7); c.a.peck(); this.grow(); this.state = 'go'; U.act(null);
        U.say(['Warm, and gone. More!', 'You are growing.', 'You have doubled your weight.', 'Full, for the first time.'][this.n - 1]);
      } else if ((this.w -= dt) < 0) { this.state = 'lost'; this.w = 0.8; U.act(null); U.say('Too slow. Press E to swallow.'); }
    } else if (this.state === 'lost') { this.food.visible = this.w > 0.5; if ((this.w -= dt) < 0) this.state = 'go'; } else if (this.state === 'go') {
      this.parent.o = {};
      this.leaving = true;
      this.k = Math.min(1, this.k + dt / 1.5);
      this.parentS(this.k);
      if (this.k >= 1) { if (this.n >= this.of) this.finish(); else { this.state = 'wait'; this.w = 0.7; } }
    }
  }
}

export class VoiceStage extends NestBase {
  constructor(...a) {
    super(...a);
    const L = LOOKS[this.S.look], self = this.S.nest.evict;
    this.me = this.bird(L.juv, 0.95, self ? 0 : 0.35, 0.05, this.yaw + 0.5);
    this.teacher = self ? null : this.bird(L.adult, 1, -0.45, 0, this.yaw - 0.6);
    this.strip = new Strip(this.ui, this.snd, this.S.call);
    this.n = 0;
    this.listen = true;
    this.w = 1.4;
    this.on = false;
  }
  update(dt, i) {
    this.base(dt);
    this.look(dt, i, 2.7, 0.7, 0.5, 46);
    const V3 = this.S.voice, v = this.game.bird.voice[0], T = this.S.nest.evict;
    this.ui.task({ t: this.S.look === 'whiteStork' ? 'Learn to clatter' : 'Find your voice', d: T ? 'Nobody teaches a cuckoo its call: you are born with it. Listen, then press and hold Q as each mark crosses the line.' : `Listen, then answer. Press and hold Q as each mark crosses the line.` }, this.n, V3.length);
    void v;
    if (!this.on) { if ((this.w -= dt) < 0) { this.on = true; this.strip.start(V3[this.n], this.listen); } return; }
    const who = this.listen ? this.teacher || this.me : this.me;
    const over = this.strip.update(dt, i.call, i.callHeld);
    if (this.strip.sang) { this.strip.sang = false; who.a.call(0.4); }
    who.o = { stretch: 0.5 };
    if (over) {
      who.o = {};
      this.on = false;
      this.w = 0.6;
      if (this.listen) this.listen = false;
      else if (this.strip.score >= 0.55) { this.n++; this.listen = true; this.snd.hit('good', 0.4); if (this.n >= V3.length) this.finish(); } else { this.listen = true; this.ui.say('Almost. Listen once more, and press when the mark touches the line.'); }
    }
  }
}

export class WingStage extends NestBase {
  constructor(...a) {
    super(...a);
    this.me = this.bird(LOOKS[this.S.look].juv, 1, 0, 0, this.yaw + 1.2, { ring: this.S.ring });
    this.n = 0;
    this.of = 8;
    this.ring = 1;
    this.lift = 0;
    this.v = 0;
  }
  update(dt, i) {
    this.base(dt);
    this.look(dt, i, 3.4, 0.8, 0.6, 48);
    const s = this.me.s;
    this.beat = Math.max(0, (this.beat || 0) - dt);
    s.mode = this.beat > 0 ? 'air' : 'ground';
    s.effort = this.beat > 0 ? 1 : 0;
    s.fold = this.beat > 0 ? 0 : 1;
    this.me.o = this.beat > 0 ? { stand: 1, spread: 1 } : { spread: 0.45 };
    this.v -= 5 * dt;
    this.lift = Math.max(0, this.lift + this.v * dt);
    if (this.lift === 0) this.v = 0;
    this.me.sit();
    s.y += this.me.a.foot * 0.38 + this.lift;
    if (this.n < this.of) {
      this.ui.task({ t: 'Strengthen your wings', d: 'Beat your wings above the nest. Press Space each time the rings meet.' }, this.n, this.of);
      this.ring -= dt / Math.max(0.62, 1.1 - this.n * 0.06);
      if (this.ring < -0.34) this.ring = 1;
      this.ui.echo(this.ring, '');
      if (i.upHit) {
        if (Math.abs(this.ring) < 0.28) { this.n++; this.v = 0.9 + this.n * 0.16; this.beat = 0.7; this.snd.hit('flap', 1); this.fx.feathers(s.x, s.y, s.z, '#f4f1e8', 3); } else { this.beat = 0.25; this.snd.hit('flap', 0.4); }
        this.ring = 1;
      }
    } else {
      this.ui.echo(null);
      this.ui.task({ t: 'Your first flight', d: 'There is nothing left to learn up here. Press Space.' }, 0, 1);
      if (i.upHit && !this.gone) { this.gone = true; this.beat = 2; this.v = 2.6; this.snd.hit('flap', 1); this.finish(); }
    }
  }
}
export { lin };
