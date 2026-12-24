// What happens on a migration flight: wind lanes, the flock, storms, hunters, wires, night and arrival.
import { Avatar } from './avatar.js';
import { FlockBird, d3 } from './life.js';
import { angle } from './player.js';
import { clamp, damp, lerp } from '../util.js';

export class Journey {
  /** o: { leg, flockLook, km, done } */
  constructor(play, o) {
    Object.assign(this, o);
    this.play = play;
    play.director = this;
    const { W, P, F } = play;
    this.W = W;
    this.t = 0;
    this.check = 0;
    W.laneK = play.flags.lane ? 1.4 : 1;
    W.burn = 1;
    W.thin = o.leg.thin && !play.flags.thin ? 1 : 0;
    const n = (o.leg.haz || []).length;
    this.haz = (o.leg.haz || []).map((h, i) => ({ h, x: W.len * ((i + 0.75) / (n + 0.5)), on: false }));
    let side = 1;
    for (const h of this.haz) { if (h.h === 'storm') { W.addCell(h.x, (side = -side)); } else if (h.h === 'wires') W.addWires(h.x); }
    if (o.leg.therm && F.soar) for (let x = 170; x < W.len - 150; x += 330) { const z = W.pathZ(x) + Math.sin(x) * 18; if (W.height(x, z) > 1) W.thermals.push({ x, z, r: 15, top: Math.max(0, W.height(x, z)) + 58, k: 6 * (F.lift || 1), birds: [0, 1, 2].map((i) => ({ b: new FlockBird(play.scene, o.flockLook, 1), i })) }); }
    this.flock = [];
    if (o.leg.flock) for (let i = 0; i < 6; i++) {
      const row = Math.ceil(i / 2), s = i % 2 ? 1 : -1;
      this.flock.push({ a: new Avatar(play.scene, o.flockLook, { shadow: false, scale: 1 }), back: row * 3, side: s * row * 2.6, s: { x: P.x + 12, y: P.y + 1, z: P.z, yaw: 0, pitch: 0, roll: 0, speed: 10, mode: 'air', effort: 0.42, fold: 0, hovering: 0, vy: 0 } });
    }
    this.fx = P.x + 14;
    this.fv = F.cruise;
    play.say(o.leg.t + '.', 4);
    this.tips = [[5, 'White streaks are rivers of wind. Fly inside them: they carry you and save strength.'], [14, o.leg.flock ? 'Stay close behind another bird. The air there is easier.' : o.leg.night ? 'You travel by night, alone. Follow the gold marker.' : 'Follow the gold marker from one wind lane to the next.']];
    if (o.leg.therm && F.soar) this.tips.push([24, 'Turning dust and circling birds show rising air. Circle there to climb without effort.']);
    if (o.leg.thin) this.tips.push([33, 'The air is thin here. Beat your wings less, and rest your breath in the wind lanes.']);
  }
  update(dt) {
    const { play, W } = this, P = play.P, L = play.life;
    this.t += dt;
    if (this.tips[0] && this.t > this.tips[0][0]) play.say(this.tips.shift()[1], 5);
    const k = clamp(P.x / W.len), km = this.km;
    const day = this.leg.days ? `Day ${Math.min(this.leg.days, Math.floor(k * this.leg.days) + 1)} of ${this.leg.days}, ` : '';
    play.ui.way(k, `${day}${Math.round((km * k) / 10) * 10} of ${km} km`);
    // Wind lanes carry and rest you
    if (W.lane > 0.3) { P.breath = clamp(P.breath + dt * 0.13 * W.lane); P.energy = Math.min(P.fat, P.energy + dt * 0.12); if (!this.inLane) { this.inLane = true; play.snd.hit('ring', 0.25); } } else if (W.lane < 0.05) this.inLane = false;
    // The flock flies the same road a little ahead
    let near = 99;
    if (this.flock.length) {
      const gap = this.fx - P.x, want = P.F.cruise * (gap > 40 ? 0.45 : gap > 22 ? 0.9 : gap < 5 ? 1.9 : 1.25);
      this.fv = damp(this.fv, want, 1.2, dt);
      this.fx += this.fv * dt;
      const lane = W.lanes.find((l) => this.fx > l.a - 40 && this.fx < l.b + 20);
      this.off = damp(this.off ?? 0, lane ? lane.dz : 0, 0.5, dt);
      this.flock.forEach((f, i) => {
        const x = this.fx - f.back, z = W.pathZ(x) + this.off + f.side + Math.sin(this.t * 0.6 + i) * 0.4, y = Math.max(W.pathY(x) + 1 + Math.sin(this.t * 0.8 + i * 1.3) * 0.5, W.ground(x, z) + 4), s = f.s;
        const yaw = Math.atan2(-(W.pathZ(x + 6) - W.pathZ(x)), 6);
        s.roll = damp(s.roll, clamp(angle(s.yaw - yaw) * 6, -0.6, 0.6), 3, dt);
        s.x = x; s.y = damp(s.y, y, 2, dt); s.z = damp(s.z, z, 3, dt); s.yaw = yaw; s.speed = this.fv; s.effort = P.F.glide > 0.6 ? 0.08 : 0.44;
        f.a.update(dt, s, P.F, { every: Math.abs(x - P.x) > 60 ? 3 : 1 });
        const d = d3(s, P);
        if (s.x > P.x - 1) near = Math.min(near, d);
      });
      if ((this.honk = (this.honk ?? 5) - dt) < 0) { this.honk = 6 + Math.random() * 9; const f = this.flock[(Math.random() * 6) | 0]; f.a.call(0.6); play.snd.call(play.S.call, 0.22 / (1 + d3(f.s, P) * 0.05)); }
    }
    P.draft = near < 5.5 && P.mode === 'air' ? (play.flags.draft ? 1.8 : 1) : 0;
    if (P.draft && !this.drafted) { this.drafted = true; play.say('You feel the lift from the wings ahead. Stay here to rest.'); }
    // Thermal company
    for (const h of W.thermals) if (Math.abs(h.x - P.x) < 420) for (const { b, i } of h.birds || []) { const a = this.t * 0.55 + i * 2.1, y = h.top - 30 + ((this.t * 1.6 + i * 9) % 28); b.update(dt, h.x + Math.cos(a) * 9, y, h.z - Math.sin(a) * 9, a + Math.PI / 2, 0.4, 0.12, 0, -0.35); }
    // Hazards announce themselves
    for (const h of this.haz) {
      const d = h.x - P.x;
      if (h.on || d > (h.h.startsWith('raptor') ? 40 : 210)) continue;
      h.on = true;
      play.snd.hit('warn', 0.35);
      if (h.h === 'storm') play.say('A storm stands on your way. Fly around the dark column.', 4);
      else if (h.h === 'wires') play.say('Power lines ahead. Climb well above them.', 4);
      else if (h.h === 'calm') play.say('No wind here. Save your strength until the next lane.', 4);
      else if (!L.hunters.length) L.addHunter(h.h.split(':')[1], { attacks: 2, first: 0.5 });
    }
    if (W.storm > 0.5) { P.breath = Math.max(0, P.breath - dt * 0.07); this.wet = (this.wet || 0) + dt; if (this.wet > 5) { this.wet = 0; P.hurt(1, 'Hail and wind tear at your feathers. Get out of the storm.'); play.shake(1); } } else this.wet = Math.max(0, (this.wet || 0) - dt);
    if (W.wires.length && W.wireHit(P) && P.hurt(1, 'You hit a power line.')) { play.shake(1.6); play.snd.hit('thud', 0.8); P.vy = -4; play.fx.feathers(P.x, P.y, P.z, play.look.colors.back, 14); }
    // Checkpoints
    const c = Math.floor(P.x / (W.len / 4));
    if (c > this.check) { this.check = c; this.cp = { energy: P.energy }; }
    if (P.energy <= 0 && P.mode === 'air' && !this.weak) { this.weak = true; play.say('No fat left. Find a wind lane or stay behind the flock.', 5); }
    if (P.energy <= 0 && (W.lane > 0.3 || P.draft)) P.energy = 3;
    if (P.energy > 8) this.weak = false;
    if (P.x > W.len && !this.over) { this.over = true; play.snd.hit('done', 0.5); this.done(); }
    if (P.mode !== 'air' && P.mode !== 'under') { this.sat = (this.sat || 0) + dt; if (this.sat > 7 && this.sat < 7.1) play.say('The way is long. Press Space to go on.'); } else this.sat = 0;
  }
  marker() {
    const { W } = this, P = this.play.P;
    const l = W.lanes.find((q) => q.b > P.x + 40);
    if (!l) return { x: W.len, y: W.pathY(W.len), z: W.pathZ(W.len), name: 'Land ahead' };
    const x = P.x + 45 < l.a ? l.a + 6 : Math.min(l.b, P.x + 60), q = W.laneAt(l, x);
    return { x, y: q.y, z: q.z, name: 'Wind' };
  }
  revive() {
    const { W } = this, P = this.play.P, x = Math.max(4, this.check * (W.len / 4)), y = W.pathY(x) + 3;
    P.place(x, Math.max(y, W.height(x, W.pathZ(x)) + 6), W.pathZ(x), 0);
    P.mode = 'air';
    P.speed = P.F.cruise;
    P.energy = Math.max(P.energy, 55);
    this.fx = x + 14;
    for (const h of this.haz) if (h.x > x) h.on = false;
  }
  dispose() { for (const f of this.flock) f.a.dispose(); for (const h of this.W.thermals) for (const b of h.birds || []) b.b.dispose(); this.play.ui.way(null); }
}
export { lerp };
