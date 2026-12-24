// Living as the bird in a scene: joins the controls, the body, the animals and the current task.
import * as THREE from 'three';
import { Player, angle } from './player.js';
import { Avatar } from './avatar.js';
import { Rig } from './camera.js';
import { Fx } from './fx.js';
import { Life, d3 } from './life.js';
import { FLY } from '../data/flight.js';
import { foodGeo, skin } from './models.js';
import { clamp, damp } from '../util.js';

const v3 = new THREE.Vector3();
export class Play {
  /** o: { look, model (2D look of the bird), ring, start:{x,y,z,yaw}, traits } */
  constructor(game, scene, W, o) {
    this.game = game;
    this.ui = game.ui;
    this.snd = game.snd;
    this.scene = scene;
    this.W = W;
    this.S = game.story;
    const T = (this.traits = o.traits || game.traits());
    this.flags = T.flags;
    this.F = { ...FLY[this.S.look] };
    if (T.mods.climb) this.F.climb *= T.mods.climb;
    if (T.mods.dive) this.F.dive *= T.mods.dive;
    if (T.mods.lift) this.F.lift = T.mods.lift;
    this.A = new Avatar(scene, o.model, { shadow: true, ring: o.ring, scale: o.scale });
    this.look = o.model;
    const P = (this.P = new Player(this.F, this.A.foot));
    Object.assign(P.mods, T.mods, { climb: undefined });
    if (T.flags.dive) P.mods.under = 2;
    P.fat = 100 + (T.mods.fat || 0) + (o.fat || 0);
    P.energy = Math.min(P.fat, o.energy ?? 70);
    P.canFly = o.canFly ?? true;
    this.rig = new Rig(game.aspect);
    this.rig.span = o.near || 1;
    this.fx = new Fx(scene);
    this.hidden = false;
    this.voice = o.voice || this.S.call;
    this.life = new Life(this);
    this.power = T.f;
    this.powerT = 0;
    this.hold = 0;
    this.t = 0;
    this.stat = game.stats;
    const s = o.start || { x: 0, z: 20 }, g = W.ground(s.x, s.z);
    P.place(s.x, s.y ?? Math.max(g, W.noWater ? g : 0) + P.foot, s.z, s.yaw ?? Math.PI / 2);
    if (s.fly) { P.mode = 'air'; P.speed = this.F.cruise; P.fold = 0; } else if (s.perch) P.settle(s.perch);
    else if (g < -0.1 && !W.noWater) P.mode = this.F.swim ? 'float' : 'air';
    if (P.mode === 'air') P.speed = this.F.cruise;
    this.home = { x: P.x, y: P.y, z: P.z };
    this.rig.snap();
    this.keyHelp();
    if (this.F.plunge && !this.F.under) {
      this.aim = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false, fog: false }));
      this.aim.renderOrder = 5;
      this.aim.visible = false;
      scene.add(this.aim);
    }
  }
  /** Shows where a plunge would hit the water. The ring turns green over a fish, and a falling bird corrects towards it. */
  aiming(dt) {
    const P = this.P, W = this.W, a = this.aim;
    if (!a) return;
    const on = P.mode === 'air' && !P.carry && P.y > 1.5 && P.y < 34 && W.ground(P.x, P.z) < -0.6 && !W.noWater;
    a.visible = on;
    if (!on) return;
    const t = P.diving ? P.y / 14 : 0.45, x = P.x + (P.vx || 0) * t, z = P.z + (P.vz || 0) * t, r = (this.flags.refract ? 4.6 : 3.4) * (P.mods.reach || 1);
    let q = null, bd = r;
    for (const f of this.life.food) if (f.D.mode === 'fish' && Math.hypot(f.x - x, f.z - z) < 14) for (const k of f.items) if (k.on) { const d = Math.hypot(k.x - x, k.z - z); if (d < bd) { bd = d; q = k; } }
    a.position.set(x, W.wave(x, z) + 0.12, z);
    a.material.color.set(q ? '#8dff6a' : '#ffffff');
    a.material.opacity = q ? 0.95 : 0.4;
    if (q && P.diving) { const k = Math.min(1, (dt * 4.5) / Math.max(bd, 0.01)); P.x += (q.x - x) * k; P.z += (q.z - z) * k; }
  }
  shake(k) { this.rig.shake = Math.max(this.rig.shake, k); }
  say(t, s) { this.ui.say(t, s); }
  keyHelp() {
    const F = this.F, P = this.P, k = (a, b) => `<kbd>${a}</kbd>${b}<br>`;
    this.ui.keys(P.canFly
      ? k('W', 'Fast') + k('S', F.back ? 'Hover, fly back' : F.hover > 0.5 ? 'Hover' : 'Slow') + k('A</kbd><kbd>D', 'Turn') + k('Space', 'Up') + k('Shift', F.under ? 'Down, dive under' : 'Dive') + k('E', 'Eat, perch') + k('Q', 'Call') + `<span id="power"><kbd>F</kbd>${this.power.name}</span>`
      : k('W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D', 'Walk') + k('Shift', 'Crouch') + k('E', 'Peck') + k('Q', 'Call'));
  }
  emit(name, d) {
    this.director?.on?.(name, d);
    const P = this.P;
    if (name === 'ate') {
      if (this.flags.hairy && d.id === 'caterpillar') P.feed(d.e * 0.5);
      this.stat.eaten[d.name] = (this.stat.eaten[d.name] || 0) + 1;
      this.A.peck();
      this.snd.hit(['gnats', 'flies', 'moths', 'krill', 'deepkrill'].includes(d.id) ? 'snap' : 'gulp', 0.5);
      if (P.health < 3 && (this.healed = (this.healed || 0) + d.e) > 45) { this.healed = 0; P.health++; this.say('You feel stronger.'); }
    } else if (name === 'spotted') this.alert = 1;
    else if (name === 'evaded') { this.snd.hit('good', 0.45); this.stat.escapes++; this.say({ hid: 'It lost sight of you.', dodge: 'It missed you.', flew: 'You got away.', climbed: 'It snapped at empty air.' }[d.how]); }
    else if (name === 'gone' && d.scared) this.say(`${d.h.name} gives up.`);
    else if (name === 'missed') this.say('It jumped away. Go slowly with Shift, and strike when it sits still.');
    else if (name === 'dodged') this.say('Too slow: the flock slips aside. Start higher and hold Shift.');
    else if (name === 'probe') this.probes = (this.probes || 0) + 1;
    else if (name === 'mobbed') this.say(`You hit the ${d.name.toLowerCase()}. Turn and dive again.`);
  }
  events() {
    const P = this.P, snd = this.snd;
    for (const [k, v] of P.events.splice(0)) {
      if (k === 'splash') { this.fx.splash(P.x, P.z, v); snd.hit('splash', 0.35 * v + 0.1); }
      else if (k === 'plunge') this.plunge();
      else if (k === 'wet') { this.fx.splash(P.x, P.z, 0.9); snd.hit('splash', 0.35); if (!this.wetSaid) { this.wetSaid = 1; this.say(P.F.swim ? 'You can rest on the water.' : 'You cannot rest on the water. Stay above it.'); } }
      else if (k === 'takeoff') { snd.hit('flap', 0.6); if (P.mode === 'air') this.stat.flights++; }
      else if (k === 'flutter') { snd.hit('flap', 0.3); this.A.flutter = 0.5; }
      else if (k === 'land' || k === 'perch') { snd.hit('step', 0.4); this.P.carry && this.say('Hold E to eat your fish.'); }
      else if (k === 'bump') { this.shake(0.7); snd.hit('thud', 0.3); }
      else if (k === 'edge') this.say('Nothing for you out there yet. The wind turns you back.');
      else if (k === 'hurt') { this.say(v, 3); this.dropCarry(); }
      this.director?.on?.('body:' + k, v);
    }
  }
  plunge() {
    const P = this.P;
    this.fx.splash(P.x, P.z, 1.5);
    this.snd.hit('splash', 0.6);
    this.shake(0.4);
    if (this.flags.shake) P.breath = Math.min(1, P.breath + 0.07);
    if (P.carry) return;
    const feet = P.F.feet, hit = this.life.plunge(P.x, P.z, (feet ? 1.75 : 1.6) * (P.mods.reach || 1));
    if (!hit) { this.stat.missed++; this.misses = (this.misses || 0) + 1; this.say(this.misses % 3 === 1 ? 'Missed. Dive when the ring on the water turns green.' : 'Missed.'); return; }
    const [f, q] = hit;
    if (!feet) { this.life.eat(f, q); return; }
    if (!this.flags.grip && Math.random() < 0.22) { this.say('The fish slipped out of your grip.'); return; }
    q.on = false;
    q.m.visible = false;
    const m = new THREE.Mesh(foodGeo(f.D.model), skin);
    m.scale.setScalar(0.85 * (f.D.size || 1));
    m.position.set(0.05, -0.32, 0);
    this.A.model.group.add(m);
    P.carry = { f, m };
    this.snd.hit('good', 0.5);
    this.say('You have it! Carry it to a perch or to the shore, then hold E to eat.');
    this.director?.on?.('grab', f);
  }
  dropCarry() { if (this.P.carry) { this.P.carry.m.removeFromParent(); this.P.carry = null; this.say('You dropped the fish.'); } }

  usePower() {
    const P = this.P, f = this.power;
    if (this.powerT > 0 || !P.canFly) return;
    if (f.type === 'hide') {
      if (P.mode === 'air') { this.say('First sit down on a branch or on the ground.'); return; }
      this.branch = true;
      this.say(f.t);
      this.powerT = 2;
      return;
    }
    this.powerT = f.type === 'dart' ? 5 : 11;
    this.snd.call(this.voice, 0.5);
    this.A.call(0.9);
    if (f.type === 'dart') {
      if (P.mode !== 'air') P.takeOff();
      P.speed = P.F.fast * 1.7;
      const s = this.dartSide = -(this.dartSide || 1);
      P.cam = angle(P.cam + s * 0.9);
      P.yaw = angle(P.yaw + s * 0.9);
      let n = 0;
      for (const h of this.life.hunters) if (['strike', 'rush'].includes(h.state)) { h.state = h.type === 'air' ? 'climb' : 'far'; h.t = 0; h.cool = 8; this.life.escape(h, 'dodge'); n++; }
      if (!n) this.say(f.t);
    } else {
      const n = this.life.repel(f.r);
      this.fx.burst(P.x, P.y, P.z, 14, { color: this.S.ring, v: 5, up: 0.4, g: 0, life: 0.5, drag: 2 });
      this.say(n ? f.t : `${f.name}: nothing close enough to scare.`);
      if (this.flags.guard) this.life.guard = true;
    }
    this.director?.on?.('power', f);
  }

  /** Calling makes friends: call, and answer when the ring closes. */
  callOut() {
    const P = this.P, d = this.snd.call(this.voice, 0.42);
    this.A.call(Math.min(1, d || 0.4));
    this.director?.on?.('called');
    const T = this.talk;
    if (T) {
      if (T.t !== null && Math.abs(T.t) < 0.28) {
        T.n++;
        this.snd.hit('ring', 0.35);
        this.fx.burst(T.f.s.x, T.f.s.y + 0.5, T.f.s.z, 5, { color: '#ffcf5a', v: 0.8, up: 1.2, g: 0.5 });
        if (T.n >= T.of) { T.f.friend = true; this.stat.friends.push(T.f.name); this.snd.hit('done', 0.4); this.say(`${T.f.name}: you are friends now.`); if (T.f.mode === 'fly') T.f.follow = T.f.follow || 1; const f = T.f; this.endTalk(); this.emit('friend', f); return; }
      } else if (T.t !== null) this.say('Not yet. Answer when the gold ring meets the white one.');
      T.t = null;
      T.wait = 0.5;
      return;
    }
    const n = this.life.nearestFolk(13, (f) => !f.friend);
    if (n) { this.talk = { f: n, n: 0, of: this.flags.quickfriend ? 2 : 3, t: null, wait: 0.5 }; if (n.mode === 'fly') n.follow = 1; this.say(`${n.name} looks at you. Answer with Q when the ring closes.`); }
  }
  endTalk() { if (this.talk && !this.talk.f.friend) this.talk.f.follow = 0; this.talk = null; this.ui.echo(null); }
  talkUpdate(dt) {
    const T = this.talk;
    if (!T) return;
    if (d3(T.f.s, this.P) > 32) { this.say(`${T.f.name} did not hear you. Get closer.`); this.endTalk(); return; }
    if (T.t === null) { this.ui.echo(null); if ((T.wait -= dt) < 0) { this.life.callOf(T.f, 1.2); T.t = 1; } return; }
    T.t -= dt / 1.05;
    if (T.t < -0.32) { T.t = null; T.wait = 0.6; }
    this.ui.echo(T.t);
  }

  update(dt, i) {
    const P = this.P, W = this.W, L = this.life;
    this.t += dt;
    if (this.freeze) Object.assign(i, { x: 0, y: 0, up: false, down: false, act: false, actHeld: false, call: false, power: false });
    // Eating takes the bird's attention: it stands still
    const o = this.offer;
    if (o?.hold && i.actHeld && o.at) {
      this.hold += dt * (this.flags.quickHold && o.at.D?.mode === 'flower' ? 2 : 1);
      if (P.mode === 'air' && P.F.back) { P.vy *= 0.8; i.x = i.y = 0; i.y = -0.62; }
      if (o.peck && Math.random() < dt * 5) this.A.peck();
      if (this.hold >= o.hold) { this.hold = 0; o.done(); }
    } else this.hold = 0;
    if (i.act && o && !o.hold) o.done();
    if (i.call) this.callOut();
    if (i.power) this.usePower();
    this.powerT = Math.max(0, this.powerT - dt);
    if (this.branch && (i.x || i.y || i.up || P.mode === 'air')) this.branch = false;
    this.hidden = !!this.branch || (P.speed < 0.6 && P.mode !== 'air' && W.underCover(P)) || (P.mode === 'perch' && /oak|spruce|pine|willow|olive|mangrove|kapok|broadleaf|maple/.test(P.perch?.kind || '') && W.night > 0.5 && P.F.quiet);
    // Movement in small steps so that fast dives stay exact
    const n = Math.ceil(dt / 0.02);
    const lx = i.lookX / n, ly = i.lookY / n;
    for (let k = 0; k < n; k++) P.update(dt / n, { ...i, lookX: lx, lookY: ly }, W);
    this.events();
    this.aiming(dt);
    L.update(dt);
    this.talkUpdate(dt);
    this.offer = this.choose();
    this.director?.update(dt, i);
    if (P.health <= 0 && !this.down) this.faint();
    if (P.energy <= 0) {
      this.starve = (this.starve || 0) + dt;
      if (this.starve > 1 && !this.hungry) { this.hungry = true; this.say('You are starving. Eat something now.'); }
      if (this.starve > 26) { this.starve = 6; P.hurt(1, 'Hunger is wearing you down.'); }
    } else { this.starve = 0; if (P.energy > 25) this.hungry = false; }
    if (this.flags.torpor && P.energy < 16) P.energy = Math.min(16, P.energy + 0.12 * dt);
    if (P.mode !== 'air' && P.mode !== 'under' && P.health < 3 && !L.danger && (this.restT = (this.restT || 0) + dt) > 16) { this.restT = 0; P.health++; this.say('A short rest helps.'); }
    W.update(dt, P);
    this.fxUpdate(dt);
    this.fx.update(dt);
    this.sound(dt, i);
    this.stat.dist += Math.abs(P.speed) * dt;
    this.stat.high = Math.max(this.stat.high, P.y);
  }
  choose() {
    const P = this.P, W = this.W, f = this.life.offer;
    if (this.director?.offer) return this.director.offer;
    if (P.carry && P.mode !== 'air') return { text: 'Hold to eat the fish', hold: 1.3, at: P, peck: true, done: () => { const c = P.carry; c.m.removeFromParent(); P.carry = null; this.life.eat(c.f, null); } };
    if (f && (f.signal === undefined || P.mode !== 'air')) return f;
    if (P.mode === 'air') { const p = P.findPerch(W, 6.5); if (p) return { text: 'Perch', done: () => { P.settle(p); } }; }
    return null;
  }
  faint() {
    this.down = true;
    this.dropCarry();
    this.endTalk();
    this.stat.faints++;
    this.freeze = true;
    this.snd.hit('bad', 0.5);
    this.game.blink(() => {
      const P = this.P;
      this.down = this.freeze = false;
      P.health = 3;
      P.energy = Math.max(P.energy, 45);
      P.breath = 1;
      for (const h of this.life.hunters) { if (h.type === 'air') { h.state = 'far'; h.s.y += 30; } else h.state = 'far'; h.cool = 16; }
      if (this.director?.revive) this.director.revive(); else { P.place(this.home.x, this.home.y, this.home.z); P.mode = this.W.ground(P.x, P.z) < -0.1 ? (P.F.swim ? 'float' : 'air') : 'ground'; if (P.mode === 'air') P.y += 5; }
      this.rig.snap();
      this.say('You wake up sore, but alive. Try again.');
    });
  }
  fxUpdate(dt) {
    const W = this.W, P = this.P, c = this.rig.cam.position;
    const st = W.rain ?? W.storm;
    if (st > 0.15 && this.t > 0.2) {
      const snow = W.rainKind === 'snow', sand = W.rainKind === 'sand', n = st * dt * (sand ? 260 : 620);
      for (let i = 0; i < n; i++) this.fx.add(c.x + (Math.random() - 0.5) * 26, c.y + (sand ? (Math.random() - 0.5) * 12 : 9 + Math.random() * 5), c.z + (Math.random() - 0.5) * 26, { vx: W.gust.x * 1.6, vz: W.gust.z * 1.6, vy: snow ? -4 : sand ? 0 : -24, g: 0, life: snow ? 3 : sand ? 1.2 : 0.7, size: snow ? 0.07 : sand ? 0.12 : 0.045, c: sand ? SAND : RAIN, a: 0.6 });
      if (!snow && !sand && Math.random() < dt * 0.14 * st) { this.flash = 1; setTimeout(() => this.snd.hit('thunder', 0.7), 500); }
    }
    this.flash = damp(this.flash || 0, 0, 7, dt);
    this.game.exposure = 0.92 * (1 + this.flash * 1.4);
    // Warm air shows as turning dust
    for (const h of W.thermals) {
      if (Math.hypot(h.x - P.x, h.z - P.z) > (this.flags.thermsee ? 420 : 170)) continue;
      if (Math.random() < dt * 34) { const a = Math.random() * 6.283, r = h.r * (0.3 + Math.random() * 0.6); this.fx.add(h.x + Math.cos(a) * r, Math.max(0, W.ground(h.x, h.z)) + Math.random() * (h.top * 0.8), h.z + Math.sin(a) * r, { vx: -Math.sin(a) * 4, vz: Math.cos(a) * 4, vy: 5, life: 3.6, size: 0.36, c: DUST, a: 0.55 }); }
    }
    if (P.mode === 'under' && Math.random() < dt * 9) this.fx.add(P.x, P.y, P.z, { vy: 1.6, life: 1.6, size: 0.07, a: 0.7 });
    // Sharp senses: a glint rises over every feeding place around
    if (this.flags.sight) for (const f of this.life.food) if (f.on && f.left !== 0 && Math.random() < dt * 2.2) { const d = Math.hypot(f.x - P.x, f.z - P.z); if (d > 12 && d < 320) this.fx.add(f.x, Math.max(f.y, W.ground(f.x, f.z), 0) + 2, f.z, { vy: 3.5, life: 2.4, size: 0.25 + d * 0.004, c: DUST, a: 0.8 }); }
    if (this.flags.mudsee && P.mode === 'ground') for (const f of this.life.food) if (f.D.mode === 'mud' && f.on && Math.hypot(f.x - P.x, f.z - P.z) < 11 && Math.random() < dt * 2.4) this.fx.add(f.x, f.y + 0.05, f.z, { vy: 0.3, life: 0.9, size: 0.16, c: DUST, a: 0.8 });
  }
  sound(dt) {
    const P = this.P, W = this.W, s = this.snd, air = P.mode === 'air';
    if ((this.bedT = (this.bedT || 0) - dt) < 0) {
      this.bedT = 0.12;
      const h = P.y - Math.max(0, W.ground(P.x, P.z)), under = P.mode === 'under';
      s.bed('wind', under ? 0 : 0.02 + W.storm * 0.22 + clamp(P.y / 90) * 0.05, 300 + W.storm * 300);
      s.bed('rush', air ? clamp((P.speed - 5) / 34) * 0.22 : 0, 700 + P.speed * 46);
      s.bed('sea', under ? 0 : W.ground(P.x, P.z) < 0.6 || W.sea ? 0.085 * clamp(1.2 - h / 45) * (0.5 + (W.swell || 0.3)) : 0.01);
      s.bed('rain', (W.rain ?? W.storm) > 0.2 && W.rainKind !== 'sand' ? 0.09 * (W.rain ?? W.storm) : 0);
      s.bed('under', under ? 0.5 : 0);
      s.bed('hum', air && P.F.flap > 12 ? 0.05 + P.effort * 0.05 : 0);
    }
    const ph = Math.floor(this.A.phase);
    if (ph !== this.lastBeat && air && this.A.amp > 0.25 && P.F.flap < 9) s.hit('flap', 0.12 * this.A.amp * (P.F.quiet ? 0.4 : 1));
    this.lastBeat = ph;
    if (P.mode === 'ground' && P.speed > 0.4) { const w = Math.floor(P.walkPhase * 2); if (w !== this.lastStep) { this.lastStep = w; s.hit('step', 0.12); } }
  }
  /** Things that only matter when a picture is drawn. */
  frame(dt) {
    const P = this.P, ui = this.ui, L = this.life, W = this.W;
    this.A.flutter = Math.max(0, (this.A.flutter || 0) - dt);
    this.A.update(dt, P, P.F, { stretch: this.branch ? 1 : 0, crouch: this.crouching ? 0.6 : 0, spread: this.A.flutter > 0 ? 1 : 0, strike: P.carry ? 0.45 : P.F.feet && P.diving && P.y < 6 ? clamp((6 - P.y) / 4) : 0 });
    if (P.hurtT > 1.4) this.A.model.group.visible = Math.floor(P.hurtT * 14) % 2 === 0; else this.A.model.group.visible = true;
    this.rig.follow(dt, P, W);
    ui.body(P);
    ui.power(this.powerT <= 0);
    ui.act(this.freeze ? null : this.offer, this.hold);
    const D = L.danger;
    if (D) ui.alarm(D.text, D.key === 'now', -angle(Math.atan2(-(D.z - P.z), D.x - P.x) - P.cam)); else ui.alarm(null);
    const m = this.director?.marker?.();
    if (m) {
      const cam = this.rig.cam, w = innerWidth, h = innerHeight;
      v3.set(m.x, m.y, m.z).project(cam);
      const back = v3.z > 1;
      let x = v3.x * (back ? -1 : 1), y = back ? -0.9 : v3.y, edge = back || Math.abs(x) > 0.93 || Math.abs(y) > 0.8;
      if (back) x = Math.sign(x || 1) * Math.max(0.5, Math.abs(x) * 2);
      x = clamp(x, -0.93, 0.93); y = clamp(y, -0.62, 0.74);
      ui.mark({ x: (x * 0.5 + 0.5) * w, y: (0.5 - y * 0.5) * h - 24, edge }, `${m.name ? m.name + ' ' : ''}${Math.round(d3(m, P))} m`);
    } else ui.mark(null);
  }
  dispose() {
    this.endTalk();
    this.aim?.removeFromParent();
    this.director?.dispose?.();
    this.life.dispose();
    this.A.dispose();
    this.W.dispose();
    for (const k of ['wind', 'rush', 'sea', 'rain', 'under', 'hum']) this.snd.bed(k, 0);
    this.ui.alarm(null); this.ui.mark(null); this.ui.act(null); this.ui.echo(null); this.ui.way(null); this.ui.task(null);
  }
}
const RAIN = new THREE.Color('#cfe0ea'), SAND = new THREE.Color('#c89a5c'), DUST = new THREE.Color('#ffe2a4');
