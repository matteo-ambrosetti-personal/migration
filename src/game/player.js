// The bird you command. No drawing in here: Avatar (avatar.js) turns this state into a pose.
import { clamp, damp, lerp, TAU } from '../util.js';

export const angle = (a) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const noInput = () => ({ x: 0, y: 0, up: false, down: false, act: false, actHeld: false, call: false, power: false, lookX: 0, lookY: 0 });

/**
 * World interface: ground(x,z), wave(x,z), wind(p,out), lift(p), perches, solids, bounds, ceiling.
 * Yaw 0 looks along +x and grows counter-clockwise, as seen from above.
 */
export class Player {
  constructor(F, foot = 0.35) {
    this.F = F;
    this.foot = foot; // height of the body centre when standing
    this.x = this.z = 0;
    this.y = foot;
    this.vx = this.vy = this.vz = 0;
    this.yaw = this.cam = Math.PI / 2; // the way the bird faces, and the way you look
    this.pitch = 0;
    this.look = 0; // up or down look, in radians
    this.roll = 0;
    this.speed = 0;
    this.mode = 'ground'; // ground, air, perch, float, under
    this.breath = 1;
    this.energy = 75;
    this.fat = 100; // the most energy the bird can hold
    this.health = 3;
    this.hurtT = 0;
    this.effort = 0;
    this.phase = 0;
    this.walkPhase = 0;
    this.fold = 0;
    this.hovering = 0;
    this.canFly = true;
    this.mods = { breath: 1, energy: 1, speed: 1, turn: 1, reach: 1, sink: 1 };
    this.t = 0;
    this.events = [];
    this.safe = null;
    this.stuck = 0;
  }
  emit(k, v) { this.events.push([k, v]); }
  place(x, y, z, yaw = this.yaw) {
    Object.assign(this, { x, y, z, yaw, cam: yaw, vx: 0, vy: 0, vz: 0, speed: 0, pitch: 0, roll: 0, perch: null });
  }
  get airborne() { return this.mode === 'air' || this.mode === 'under'; }
  /** Nearest free perch within reach, preferring what lies ahead. */
  findPerch(W, reach = 6) {
    let best = null, bd = reach;
    const fx = Math.cos(this.cam), fz = -Math.sin(this.cam);
    for (const p of W.perches) {
      const dx = p.x - this.x, dy = p.y - this.y, dz = p.z - this.z;
      if (Math.abs(dx) > reach || Math.abs(dz) > reach || Math.abs(dy) > reach) continue;
      const d = Math.hypot(dx, dy, dz) - (dx * fx + dz * fz) * 0.25;
      if (d < bd && p !== this.perch) { bd = d; best = p; }
    }
    return best;
  }
  takeOff(boost = 1) {
    if (!this.canFly) { this.emit('flutter'); this.vy = 1.6; return; }
    const F = this.F;
    this.mode = 'air';
    this.perch = null;
    this.y += 0.12;
    this.vy = F.climb * 0.95 * boost;
    this.speed = Math.max(this.speed, F.cruise * (F.hover ? 0.35 : 0.6));
    this.effort = 1;
    this.launch = 0.9;
    this.emit('takeoff');
  }
  settle(p) {
    this.mode = 'perch';
    this.perch = p;
    this.speed = this.vy = 0;
    this.emit('perch', p);
  }
  hurt(n, why) {
    if (this.hurtT > 0 || this.safeMode) return false;
    this.health = Math.max(0, this.health - n);
    this.hurtT = 2.4;
    this.emit('hurt', why);
    return true;
  }
  feed(e) { this.energy = Math.min(this.fat, this.energy + e); }

  update(dt, i, W) {
    const F = this.F, M = this.mods;
    this.t += dt;
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.launch = Math.max(0, (this.launch || 0) - dt);
    // Looking around. A and D steer in the air; on the ground they walk sideways relative to the view.
    this.cam = angle(this.cam - i.lookX);
    this.look = clamp(this.look - i.lookY, -1.1, 0.9);
    const steer = this.mode === 'air' || this.mode === 'under';
    if (steer) this.cam = angle(this.cam - i.x * dt * lerp(1.25, 1.75, clamp(F.turn / 4)));
    // The view settles back to level when you stop moving the mouse
    this.idle = i.lookY || i.lookX ? 0 : (this.idle || 0) + dt;
    if (steer && this.idle > 1.2) this.look = damp(this.look, 0, 0.8, dt);
    const g = W.ground(this.x, this.z);
    this['on_' + this.mode](dt, i, W, g);
    // Edges of the area turn the bird back gently
    if (W.bounds) {
      const d = Math.hypot(this.x, this.z), over = d - W.bounds;
      if (over > 0) {
        this.x -= (this.x / d) * over * Math.min(1, dt * 1.6);
        this.z -= (this.z / d) * over * Math.min(1, dt * 1.6);
        if (!this.edge) this.emit('edge');
        this.edge = 2;
      } else this.edge = Math.max(0, (this.edge || 0) - dt);
    }
    this.solids(W);
    // Breath is the short-term strength of the wing muscles; energy is food in the body
    const rest = this.mode === 'perch' ? 0.34 : this.mode === 'ground' || this.mode === 'float' ? 0.24 : 0;
    const use = this.mode === 'under' ? 0.075 / (M.under || 1) : this.mode === 'air' ? (this.effort - 0.42) * 0.17 * (W.thin ? 1.35 : 1) : 0;
    this.breath = clamp(this.breath + (rest - use / M.breath + (this.draft || 0) * 0.12) * dt);
    if (this.breath <= 0.02) this.spent = true;
    if (this.breath > 0.22) this.spent = false;
    const burn = this.mode === 'air' ? 0.16 + this.effort * 0.42 : this.mode === 'under' ? 0.5 : 0.1;
    this.energy = Math.max(0, this.energy - burn * (W.burn ?? 1) * (this.draft ? 0.55 : 1) / M.energy * dt);
  }

  walkBody(dt, i, W, speedK = 1) {
    const F = this.F, m = Math.min(1, Math.hypot(i.x, i.y));
    if (m > 0.1) {
      const want = this.cam + Math.atan2(-i.x, i.y);
      this.yaw = angle(this.yaw + clamp(angle(want - this.yaw), -7 * dt, 7 * dt));
    }
    const top = (F.walk || 0.5) * 1.7 * speedK * (i.down ? 0.42 : 1);
    this.speed = damp(this.speed, m > 0.1 ? top * m : 0, 9, dt);
    this.x += Math.cos(this.yaw) * this.speed * dt;
    this.z -= Math.sin(this.yaw) * this.speed * dt;
    this.walkPhase += (this.speed * dt) / 0.62;
    this.roll = damp(this.roll, 0, 8, dt);
    this.pitch = damp(this.pitch, 0, 8, dt);
    this.effort = 0;
    this.hovering = 0;
  }
  on_ground(dt, i, W, g) {
    this.walkBody(dt, i, W);
    g = W.ground(this.x, this.z);
    const float = 0.12;
    if (g < -float && !W.noWater) {
      if (this.F.swim) { this.mode = 'float'; this.emit('float'); return; }
      if (g < -0.32) { // too deep to wade
        this.x -= Math.cos(this.yaw) * this.speed * dt * 1.2;
        this.z += Math.sin(this.yaw) * this.speed * dt * 1.2;
        g = W.ground(this.x, this.z);
      }
    }
    // Small hops for a chick that cannot fly yet
    this.vy = this.vy > 0 || this.y > g + this.foot + 0.02 ? this.vy - 9 * dt : 0;
    this.y += this.vy * dt;
    if (this.y <= g + this.foot) { this.y = damp(this.y, g + this.foot, 22, dt); if (this.y < g + this.foot - 0.12) this.y = g + this.foot - 0.12; this.vy = Math.max(0, this.vy); }
    this.fold = damp(this.fold, 1, 7, dt);
    if (i.up && !this.wasUp) this.takeOff();
    this.wasUp = i.up;
  }
  on_float(dt, i, W, g) {
    this.walkBody(dt, i, W, 1.25);
    const w = W.wave(this.x, this.z);
    this.y = damp(this.y, w + 0.06, 9, dt);
    this.fold = damp(this.fold, 1, 7, dt);
    if (g > -0.08) { this.mode = 'ground'; return; }
    if (i.down && this.F.under && this.breath > 0.3) { this.mode = 'under'; this.vy = -3; this.emit('splash', 0.6); return; }
    if (i.up && !this.wasUp) this.takeOff();
    this.wasUp = i.up;
  }
  on_air(dt, i, W, g) {
    const F = this.F, M = this.mods, tired = this.spent || this.energy <= 0;
    const wave = g < 0 && !W.noWater ? W.wave(this.x, this.z) : -1e9, floor = Math.max(g, wave);
    const high = this.y - floor;
    // Heading follows the view
    const dy = angle(this.cam - this.yaw), rate = F.turn * M.turn * (this.hovering > 0.5 ? 1.8 : 1) * (this.speed > F.fast * 1.25 ? 0.62 : 1);
    const turn = clamp(dy * 3.4, -rate, rate);
    this.yaw = angle(this.yaw + turn * dt);
    this.roll = damp(this.roll, clamp(-turn * 0.42 * (1 - this.hovering * 0.8), -1.1, 1.1), 5, dt);

    const push = Math.max(0, i.y), brake = Math.max(0, -i.y);
    const aim = this.look * (Math.abs(this.look) > 0.1 ? 1 : 0); // the view also points the flight path
    if (!i.down) this.dived = false; // one plunge for each press
    const dive = i.down && !this.dived ? 1 : 0;
    const hover = F.hover && brake > 0.3 && !i.down ? F.hover : 0;
    this.hovering = damp(this.hovering, hover && !tired ? 1 : 0, 5, dt);
    // Speed
    let want = lerp(F.cruise, F.fast, push * (tired ? 0.2 : 1)) * M.speed;
    if (brake) want = lerp(want, F.hover ? (F.back ? -3.2 : 0.4) : F.cruise * 0.52, brake);
    if (F.soar && !push && !i.up) want *= 0.92;
    const fall = -this.vy;
    if (dive && F.plunge) want = brake || this.hovering > 0.2 ? 0.6 : F.cruise * 0.45; // plunge-divers fall almost straight down
    else if (dive) want = Math.max(want, lerp(F.fast, F.dive, clamp(fall / (F.dive * 0.55))));
    this.speed = damp(this.speed, want * (1 + (W.tail || 0)), want > this.speed ? 1.5 : dive ? (F.plunge ? 3.2 : 0.5) : brake ? 2.6 : 0.75, dt);
    // Height
    const power = tired ? 0.45 : 1;
    let vy = -F.sink * M.sink * 0.25;
    const glideFar = F.glide > 0.5 && !push;
    if (glideFar) vy = -F.sink * M.sink;
    if (this.hovering > 0.5) vy = 0;
    if (i.up) vy = F.climb * power * (this.hovering > 0.5 ? 0.7 : 1);
    if (dive) vy = -F.dive * (F.stoop ? 0.78 : 0.62) * lerp(0.5, 1, clamp((this.t - (this.diveT || this.t)) / 1.1));
    else vy += Math.sin(aim) * this.speed * (aim > 0 ? 0.5 * power : 0.95);
    if (tired && !dive) vy = Math.min(vy, -0.9);
    if (dive && !this.diving) this.diveT = this.t;
    this.diving = dive;
    const wind = W.wind ? W.wind(this) : null, lift = W.lift ? W.lift(this) : 0;
    this.lift = lift;
    vy += lift * (F.soar ? 1.25 : 0.8);
    if (this.launch > 0 && !dive) vy = Math.max(vy, F.climb * 0.8 * power);
    const cap = W.ceiling ?? 140;
    if (this.y > cap - 12) vy = Math.min(vy, (cap - this.y) * 0.4);
    // The air near the water or ground holds the bird up, unless you mean to go down
    if (high < 1.7 && !dive && aim > -0.12 && vy < 0 && !tired) vy *= clamp((high - (F.wave ? 0.5 : 0.8)) * 1.1);
    this.vy = damp(this.vy, vy, dive ? 2.6 : 4, dt);
    const s = this.speed;
    this.vx = Math.cos(this.yaw) * s + (wind ? wind.x : 0);
    this.vz = -Math.sin(this.yaw) * s + (wind ? wind.z : 0);
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.y += (this.vy + (wind ? wind.y : 0)) * dt;
    this.pitch = damp(this.pitch, clamp(Math.atan2(this.vy, Math.max(4, Math.abs(s))) * (this.hovering > 0.5 ? 0.2 : 0.85) + this.hovering * 0.55, -1.35, 0.9), 6, dt);
    // Wingbeats
    let e = i.up ? 1 : push ? 0.78 : this.hovering > 0.5 ? 0.86 : F.glide > 0.5 ? 0.06 : lerp(0.44, 0.3, F.glide);
    if (F.back) e = Math.min(e, 0.62) ; // hummingbirds live by hovering
    if (dive) e = 0;
    if (lift > 0.6 && !i.up) e = 0.05;
    if (this.draft) e *= 0.7;
    if (this.vy < -2.4 && !push) e = Math.min(e, 0.12);
    this.effort = damp(this.effort, e, 5, dt);
    this.fold = damp(this.fold, dive ? (F.stoop ? 1 : 0.75) : 0, dive ? 4 : 7, dt);

    // Meeting the ground or the water
    const nf = Math.max(W.ground(this.x, this.z), wave);
    if (this.y < nf + this.foot) {
      if (nf === wave) {
        if (F.under && dive) { this.mode = 'under'; this.emit('splash', 1); return; }
        if (F.plunge && dive) { this.dived = true; this.emit('plunge'); this.y = nf + 0.05; this.vy = F.climb * 1.15; this.speed *= 0.4; this.launch = 1.1; this.breath = Math.max(0.12, this.breath - 0.07); return; }
        if (F.swim && (this.speed < F.cruise * 1.1 || !dive)) { this.mode = 'float'; this.speed *= 0.3; this.emit('splash', 0.5); return; }
        this.y = nf + this.foot;
        this.vy = F.climb * 0.8;
        this.launch = 0.7;
        this.breath = Math.max(0, this.breath - 0.12);
        this.emit('wet');
        if (this.energy <= 0 && this.hurt(1, 'You are too weak to stay above the water. Eat soon.')) this.energy = 12;
        return;
      }
      this.y = nf + this.foot;
      if (dive && this.speed > F.fast * 1.05 && high > -1) { this.breath *= 0.6; this.emit('bump'); }
      this.mode = 'ground';
      this.speed = Math.min(this.speed, 2.5);
      this.vy = 0;
      this.wasUp = i.up;
      this.emit('land');
    }
  }
  on_under(dt, i, W, g) {
    const F = this.F, wave = W.wave(this.x, this.z);
    const dy = angle(this.cam - this.yaw);
    this.yaw = angle(this.yaw + clamp(dy * 4, -2.9, 2.9) * dt);
    this.roll = damp(this.roll, clamp(-dy, -0.7, 0.7), 5, dt);
    this.speed = damp(this.speed, i.y > 0 ? 8.6 : 5.6, 2, dt);
    const vy = (i.up ? 5 : 0) - (i.down ? 5 : 0) + Math.sin(this.look) * this.speed + (i.up || i.down ? 0 : 0.8);
    this.vy = damp(this.vy, vy, 4, dt);
    this.x += Math.cos(this.yaw) * this.speed * dt;
    this.z -= Math.sin(this.yaw) * this.speed * dt;
    this.y = Math.max(this.y + this.vy * dt, g + 0.5);
    this.pitch = damp(this.pitch, Math.atan2(this.vy, this.speed), 5, dt);
    this.effort = 0.6;
    this.fold = damp(this.fold, 0.55, 5, dt);
    this.hovering = 0;
    if (this.breath <= 0.03) this.vy = 6;
    if (this.y > wave - 0.05) {
      this.emit('splash', 0.7);
      if (i.up || this.breath <= 0.05) { this.mode = 'air'; this.y = wave + 0.3; this.vy = F.climb * 1.1; this.speed = F.cruise * 0.7; this.launch = 0.8; this.breath = Math.max(this.breath, 0.25); } else { this.mode = 'float'; this.wasUp = true; }
    }
  }
  /** Trunks, rocks and walls push the bird sideways. */
  solids(W) {
    if (this.mode === 'perch') return;
    for (const s of W.solids) {
      const dx = this.x - s.x, dz = this.z - s.z;
      if (Math.abs(dx) > s.r + 1 || Math.abs(dz) > s.r + 1 || this.y > s.top) continue;
      const d = Math.hypot(dx, dz), r = s.r + 0.3;
      if (d < r && d > 0.001) {
        this.x = s.x + (dx / d) * r;
        this.z = s.z + (dz / d) * r;
        if (this.speed > 6) { this.speed *= 0.5; this.emit('bump'); }
      }
    }
  }
  /** Sitting on a branch: look about, hop off to fly. */
  on_perch(dt, i) {
    const p = this.perch;
    if (!p) { this.mode = 'air'; return; }
    const k = 1 - Math.exp(-9 * dt);
    this.x += (p.x - this.x) * k;
    this.z += (p.z - this.z) * k;
    this.y += (p.y + this.foot - this.y) * k;
    this.speed = 0;
    this.effort = 0;
    this.hovering = 0;
    this.pitch = damp(this.pitch, 0, 7, dt);
    this.roll = damp(this.roll, 0, 7, dt);
    this.fold = damp(this.fold, 1, 6, dt);
    const d = angle(this.cam - this.yaw);
    if (Math.abs(d) > 0.9 || i.x || i.y) this.yaw = angle(this.yaw + clamp(d, -3 * dt, 3 * dt));
    if ((i.up && !this.wasUp) || i.y > 0.5) this.takeOff();
    this.wasUp = i.up;
  }
}
