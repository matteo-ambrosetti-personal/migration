// Turns the state of a flying, walking or swimming bird into a pose of its 3D model.
import { BirdModel } from '../gfx/birdmodel.js';
import { clamp, damp, lerp, TAU } from '../util.js';

export class Avatar {
  constructor(scene, look, opts = {}) {
    this.scene = scene;
    this.opts = opts;
    this.set(look);
    this.t = Math.random() * 9;
    this.phase = Math.random();
    this.anim = {}; // timers for peck, call, shake
    this.open = 1;
  }
  set(look) {
    const old = this.model;
    this.look = look;
    this.model = new BirdModel(look, this.opts);
    this.model.inner.rotation.order = 'ZXY';
    if (old) {
      this.model.group.position.copy(old.group.position);
      this.model.group.rotation.copy(old.group.rotation);
      old.dispose();
    }
    this.scene.add(this.model.group);
  }
  get foot() { return this.model.footDrop; }
  peck() { this.anim.peck = 0.42; }
  call(d = 0.35) { this.anim.call = d; }
  /** Moves the model and works out the pose. s: x y z yaw pitch roll speed mode effort fold hovering walkPhase */
  update(dt, s, F, o = {}) {
    const m = this.model, A = this.anim;
    this.t += dt;
    for (const k in A) A[k] = Math.max(0, A[k] - dt);
    const air = s.mode === 'air', under = s.mode === 'under', land = !air && !under, floating = s.mode === 'float';
    this.open = damp(this.open, land && !o.spread ? 0 : 1, land ? 9 : 14, dt);
    // Wingbeats: speed and depth follow the effort
    const e = o.spread ? o.spread : clamp(s.effort ?? 0);
    const hz = F.flap * (under ? 0.35 : lerp(0.72, 1.12, e));
    // Soaring birds beat in bouts and then glide
    const bout = e > 0.36 || F.glide < 0.2 ? 1 : clamp(Math.sin(this.t * 0.8) * 3 + 0.6 - F.glide * 2);
    this.amp = damp(this.amp ?? 0, e < 0.1 ? 0 : clamp(0.35 + e * 0.75) * bout, 7, dt);
    this.phase += dt * hz * (this.amp > 0.04 ? 1 : 0.15);
    const p = this.phase * TAU, blur = F.flap > 12 ? 1.1 : 1;
    const call = A.call > 0 ? 0.35 + 0.65 * Math.abs(Math.sin(this.t * 22)) : 0;
    const peck = A.peck > 0 ? Math.sin((A.peck / 0.42) * Math.PI) : 0;
    const flapping = this.amp > 0.05;
    this.wag = damp(this.wag ?? 0, clamp((s.roll || 0) * 0.5, -0.5, 0.5), 6, dt);
    const idle = land && (s.speed || 0) < 0.15;
    if (idle && Math.random() < dt * 0.6) this.lookTo = (Math.random() - 0.5) * 1.7;
    if (!idle) this.lookTo = 0;
    this.head = damp(this.head ?? 0, o.look ?? this.lookTo ?? 0, 5, dt);
    const pose = {
      open: this.open, beat: Math.sin(p) * this.amp * blur + (flapping ? 0 : Math.sin(this.t * 1.7) * 0.03), lag: Math.sin(p - 0.9) * this.amp * blur, up: flapping ? Math.max(0, Math.cos(p)) * this.amp : 0,
      amp: 1, fold: land ? 0 : s.fold || 0, warp: -this.wag * 0.35, stand: land && !floating ? 1 : o.stand ?? 0,
      gape: Math.max(o.gape || 0, call, peck * 0.7), look: this.head, tail: (s.hovering || 0) * -0.5 - clamp((s.vy || 0) * 0.02, -0.2, 0.2), fan: 0.3 + (s.hovering || 0) * 0.7 + clamp(Math.abs(s.roll || 0)) * 0.4,
      walk: (s.walkPhase || 0) % 1, walking: land && (s.speed || 0) > 0.2 && !floating, strike: o.strike || 0, blink: o.sleep || (this.t % 3.7) < 0.12,
      crouch: Math.max(peck * 0.85, o.crouch || 0), stretch: o.stretch || 0, bodyPitch: peck * -0.5 + (o.bodyPitch || 0), stub: o.stub, neck: o.neck,
    };
    if (peck > 0) pose.head = -1.2 * peck;
    if (o.sleep) pose.neck = -0.5;
    if (floating) pose.stand = 0;
    if (air && s.launch > 0.5) pose.dangle = 1;
    // Birds far away move their wings on fewer frames
    this.skip = (this.skip || 0) + 1;
    if (!o.every || this.skip % o.every === 0) m.pose(pose);
    m.group.position.set(s.x, s.y + (o.lift || 0) + (floating ? Math.sin(this.t * 1.4) * 0.015 : 0), s.z);
    m.group.rotation.y = s.yaw;
    m.inner.rotation.z = (s.pitch || 0) + (this.hop || 0);
    m.inner.rotation.x = s.roll || 0;
  }
  dispose() { this.model.dispose(); }
}
