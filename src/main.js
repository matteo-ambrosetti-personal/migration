import * as THREE from 'three';
import roster from './data/roster.json';
import { STORIES, ORDER } from './data/stories.js';
import { LOOKS } from './data/looks.js';
import { NPCS } from './data/npcs.js';
import { FLY } from './data/flight.js';
import { drawBird, flapPose } from './render/bird.js';
import { UI, $, el, esc } from './game/ui.js';
import { Input } from './game/input.js';
import { Sound } from './game/audio.js';
import { Place } from './game/place.js';
import { Corridor } from './game/corridor.js';
import { Play } from './game/play.js';
import { Director, Light } from './game/missions.js';
import { Journey } from './game/journey.js';
import { RouteMap } from './game/map.js';
import { Avatar } from './game/avatar.js';
import { d3 } from './game/life.js';
import { buildNest, EggStage, EvictStage, FeedStage, VoiceStage, WingStage } from './game/nest.js';
import { clamp } from './util.js';

const BIRDS = Object.fromEntries(roster.birds.map((b) => [b.id, b]));
const KEY = 'flyway.v1';
const TRAIN = {
  wings: { name: 'Strong wings', t: 'You can climb and fly fast for longer.', mods: { breath: 1.18 } },
  belly: { name: 'Deep reserves', t: 'Food lasts longer.', mods: { energy: 1.16 } },
  eyes: { name: 'Sharp eyes', t: 'You catch food from a little further away.', mods: { reach: 1.13 } },
};
const fresh = () => ({ eaten: {}, friends: [], missions: 0, escapes: 0, missed: 0, faints: 0, flights: 0, dist: 0, high: 0, time: 0 });

class Game {
  constructor() {
    this.view = $('#view');
    const r = (this.r = new THREE.WebGLRenderer({ canvas: this.view, antialias: true, powerPreference: 'high-performance' }));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    this.exposure = 0.92;
    this.ui = new UI();
    this.snd = new Sound();
    this.input = new Input(this.view);
    this.input.onpause = () => this.pause();
    // Esc frees the mouse first, so that counts as a pause too
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.input.on && !this.ui.open) this.pause(); });
    $('#pause').onclick = () => this.pause();
    this.q = 1;
    this.scene = null;
    this.mode = null;
    addEventListener('resize', () => this.size());
    this.size();
    try { this.save = JSON.parse(localStorage.getItem(KEY)) || {}; if (!STORIES[this.save.bird]) this.save = { done: this.save.done, opt: this.save.opt }; } catch { this.save = {}; }
    this.save.done ??= [];
    this.save.opt ??= { sens: 1, mute: false };
    this.input.sens = this.save.opt.sens;
    this.snd.on = !this.save.opt.mute;
    this.last = 0;
    this.slow = 0;
    this.fast = false;
    if (!location.hash.includes('manual')) requestAnimationFrame((t) => this.loop(t));
    this.title();
  }
  get aspect() { return innerWidth / innerHeight; }
  size() {
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * this.q);
    this.r.setSize(innerWidth, innerHeight, false);
    const c = this.mode?.rig?.cam;
    if (c) { c.aspect = this.aspect; c.updateProjectionMatrix(); }
  }
  store() { try { localStorage.setItem(KEY, JSON.stringify(this.save)); } catch { /* private windows may refuse */ } }

  // ---- the clock
  loop(t) {
    requestAnimationFrame((q) => this.loop(q));
    const dt = Math.min(0.05, (t - this.last) / 1000 || 0.016);
    this.quality((t - this.last) / 1000);
    this.last = t;
    this.tick(dt);
    this.draw();
  }
  /** Draws fewer pixels when the computer cannot keep up. */
  quality(raw) {
    if (!this.mode || this.ui.open || document.hidden || raw > 0.5) return;
    this.slow = this.slow * 0.97 + raw * 0.03;
    this.qt = (this.qt || 0) + raw;
    if (this.qt < 3) return;
    if (this.slow > 0.027 && this.q > 0.45) { this.q -= 0.15; this.qt = 0; this.size(); } else if (this.slow < 0.0125 && this.q < 1 && !this.eased) { this.q = Math.min(1, this.q + 0.1); this.qt = -6; this.size(); }
    if (this.q < 0.75) this.eased = true;
    this.ease();
  }
  /** A slower computer also gets half the grass and no moving shadows. */
  ease() {
    const g = this.mode?.W?.T?.grass?.geometry;
    if (g && this.eased) g.instanceCount = Math.round((g.userData.n ??= g.instanceCount) * 0.45);
    if (this.eased && this.r.shadowMap.enabled) { this.r.shadowMap.enabled = false; this.scene?.traverse((m) => { if (m.material) for (const q of [m.material].flat()) q.needsUpdate = true; }); }
  }
  tick(dt) {
    const m = this.mode;
    if (!m) return;
    const i = this.input.read();
    if (this.ui.open && !m.back) return;
    if (this.stats) this.stats.time += dt;
    m.update(dt, i);
    if (this.mode === m) m.frame?.(dt);
  }
  draw() { const m = this.mode; if (m && this.scene) { this.r.toneMappingExposure = this.exposure; this.r.render(this.scene, m.rig.cam); } }
  clear() { this.mode?.dispose?.(); this.mode = null; this.scene = null; this.exposure = 0.92; }
  async blink(fn, hold = 250) { await this.ui.black(true); if (!this.fast) await new Promise((r) => setTimeout(r, hold)); fn(); await this.ui.black(false); }

  // ---- who the bird is right now
  get story() { return STORIES[this.save.bird] || STORIES.osprey; }
  get bird() { return BIRDS[this.save.bird] || BIRDS.osprey; }
  order() { return this.story.order || [0, 1, 2, 3]; }
  traits() {
    const run = this.save.run || { powers: 0, train: [] }, S = this.story, T = { mods: {}, flags: {}, f: S.f, list: [] }, mul = (m) => { for (const k in m) T.mods[k] = k === 'fat' ? (T.mods[k] || 0) + m[k] : (T.mods[k] ?? 1) * m[k]; };
    for (const i of this.order().slice(0, run.powers)) { const f = S.fx[i]; if (f.mods) mul(f.mods); if (f.flag) T.flags[f.flag] = true; if (f.f) T.f = f.f; T.list.push(i); }
    for (const t of run.train) mul(TRAIN[t].mods);
    return T;
  }
  /** The whole life as a list of stages. */
  stages(S = this.story) {
    const L = ['egg', ...(S.nest.evict ? ['evict'] : []), S.nest.rear === 'walk' ? 'chick' : 'feed', 'voice', 'wings'];
    S.stops.forEach((_, i) => { L.push('stop' + i); if (i < S.stops.length - 1) L.push('leg' + i); });
    L.push('home', 'return', 'end');
    return L;
  }

  // ---- title and choosing
  title() {
    this.clear();
    this.ui.play(false);
    this.input.on = false;
    $('#title')?.remove(); $('#choose')?.remove();
    this.backdrop();
    const run = this.save.run, S = run && STORIES[this.save.bird];
    const t = el(`<div id="title"><h1>Flyway</h1><p>Break out of the egg, learn to live, then fly a real migration as one of ten real birds.</p><div class="row">${S ? `<button class="btn" id="go">Continue as the ${esc(this.bird.name.toLowerCase())}</button><button class="btn plain" id="new">Choose a bird</button>` : '<button class="btn" id="new">Choose your bird</button>'}<button class="btn plain" id="how">How to play</button></div></div>`);
    document.documentElement.style.setProperty('--ring', S?.ring || '#e2562a');
    this.ui.root.append(t);
    t.querySelector('#new').onclick = () => { this.snd.start(); this.choose(); };
    t.querySelector('#how').onclick = () => { this.snd.start(); this.how(); };
    const g = t.querySelector('#go');
    if (g) g.onclick = () => { this.snd.start(); t.remove(); this.enter(); };
  }
  /** An osprey circles behind the title. */
  backdrop() {
    const scene = (this.scene = new THREE.Scene()), W = new Place(scene, 'newengland', { tod: 0.69, density: 1.4 }), A = new Avatar(scene, LOOKS.osprey.adult, { shadow: true });
    const cam = new THREE.PerspectiveCamera(46, this.aspect, 0.1, 9000), s = { x: 0, y: 12, z: 0, yaw: 0, pitch: 0, roll: -0.35, speed: 9, mode: 'air', effort: 0.05, fold: 0, hovering: 0 };
    let t = 2.2;
    this.mode = {
      back: true, rig: { cam },
      update(dt) {
        t += dt * 0.12;
        Object.assign(s, { x: 40 + Math.cos(t) * 70, z: -Math.sin(t) * 60, yaw: t + Math.PI / 2, y: 13 + Math.sin(t * 3) * 1.5, effort: Math.sin(t * 9) > 0.55 ? 0.6 : 0.05 });
        A.update(dt, s, FLY.osprey);
        W.update(dt, s);
        const a = s.yaw + 2.5 + Math.sin(t * 1.4) * 0.5;
        cam.position.set(s.x + Math.cos(a) * 3.7, s.y + 0.7, s.z - Math.sin(a) * 3.7);
        cam.position.y = Math.max(cam.position.y, W.ground(cam.position.x, cam.position.z) + 1);
        cam.lookAt(s.x + Math.cos(a + 1.57) * 0.95, s.y - 0.4, s.z - Math.sin(a + 1.57) * 0.95);
      },
      dispose() { A.dispose(); W.dispose(); },
    };
  }
  choose() {
    $('#title')?.remove();
    const c = el(`<div id="choose"><div class="grid"><h1>Which bird will you be?</h1></div><div class="info"></div></div>`), grid = c.querySelector('.grid'), info = c.querySelector('.info');
    const pick = (id) => {
      const b = BIRDS[id], S = STORIES[id];
      this.picked = id;
      document.documentElement.style.setProperty('--ring', S.ring);
      grid.querySelectorAll('.b').forEach((x) => { x.classList.toggle('on', x.dataset.id === id); x.setAttribute('aria-pressed', x.dataset.id === id); });
      const order = S.order || [0, 1, 2, 3];
      info.innerHTML = `<h2>${esc(b.name)}</h2><div class="tag">${esc(S.tag)}</div><dl><dt>Size</dt><dd>${b.size.length_cm.join(' to ')} cm long, ${b.size.weight_g.map((g) => g.toLocaleString('en')).join(' to ')} g</dd><dt>Home</dt><dd>${esc(b.population)}</dd><dt>Eats</dt><dd>${esc(b.foods.map((f) => f.food).join('. '))}</dd><dt>Flight</dt><dd>${esc(b.flapping)}</dd><dt>Powers</dt><dd>${order.map((i) => `<b>${esc(b.powers[i].name)}.</b> ${esc(S.fx[i].t)}`).join('<br>')}</dd><dt>Journey</dt><dd>${esc(b.distance)}</dd></dl><canvas class="route" width="760" height="430"></canvas><div class="go"><button class="btn">Begin in the egg</button><button class="btn plain">Back</button></div>`;
      new RouteMap(b).draw(info.querySelector('canvas'), { color: S.ring });
      const [go, back] = info.querySelectorAll('.go button');
      go.onclick = async () => {
        if (this.save.run && !(await this.ask('Start a new life?', `This replaces your saved journey as the ${this.bird.name.toLowerCase()}.`, 'Start new'))) return;
        c.remove();
        this.begin(id);
      };
      back.onclick = () => this.title();
    };
    for (const id of ORDER) {
      const b = BIRDS[id], S = STORIES[id], x = el(`<button class="b" data-id="${id}" style="--c:${S.ring}"><canvas width="380" height="250"></canvas>${esc(b.name)}<em>${esc(b.population.split(',').slice(-2).join(',').trim())} to ${esc(b.route[S.stops.length - 1 - (b.loop ? (id === 'common-cuckoo' ? 2 : 1) : 0)].name.split(',').slice(-1)[0].trim())}</em>${this.save.done.includes(id) ? '<u>Came home</u>' : ''}</button>`);
      const g = x.querySelector('canvas').getContext('2d'), L = LOOKS[S.look].adult, w = L.wing.span * 1.75;
      drawBird(g, L, { open: 1, ...flapPose(0.12, 0.8) }, 190, 160, Math.min(390 / w, 265 / (L.body[0] + L.neck[0] + 30)), 1);
      x.onclick = () => { this.snd.start(); this.snd.call(S.call, 0.3); pick(id); };
      grid.append(x);
    }
    this.ui.root.append(c);
    pick(this.picked || this.save.bird || 'arctic-tern');
  }
  ask(h, p, yes, no = 'Cancel') { return this.ui.page(`<h1>${esc(h)}</h1><p>${esc(p)}</p><div class="row"><button class="btn" value="yes">${esc(yes)}</button><button class="btn plain" value="">${esc(no)}</button></div>`).then((v) => v === 'yes'); }
  controls() {
    const T = document.body.classList.contains('touch'), k = T
      ? [['Left stick', 'Walk. In the air: forward is fast, back is slow or hover, sideways turns.'], ['Drag the view', 'Look around and aim the flight'], ['Up, Down', 'Climb or dive'], ['Act', 'Eat, catch, perch'], ['Call', 'Call and answer'], ['Power', "Your bird's own defence"]]
      : [['<kbd>W</kbd><kbd>S</kbd>', 'Fly faster, slow down or hover. On the ground: walk'], ['<kbd>A</kbd><kbd>D</kbd>', 'Turn'], ['Mouse', 'Look and steer. Click the view first'], ['<kbd>Space</kbd>', 'Take off and climb'], ['<kbd>Shift</kbd>', 'Dive. On the ground: walk softly'], ['<kbd>E</kbd>', 'Eat, catch, perch. Hold when it says so'], ['<kbd>Q</kbd>', 'Call, and answer other birds'], ['<kbd>F</kbd>', "Your bird's own defence"], ['<kbd>Esc</kbd>', 'Pause']];
    return `<div class="keys">${k.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}</div>`;
  }
  how() { return this.ui.page(`<h1>How to play</h1><p><b>Your goal:</b> live one full year as a bird and come home. Follow the gold marker: it always shows the next task.</p><p><b>Food</b> keeps you flying. <b>Breath</b> is wing strength: it drops when you climb or hurry, and returns when you glide or rest. Three hits by hunters or storms and you wake up again nearby.</p>${this.controls()}<div class="row"><button class="btn">Good</button></div>`); }
  async pause() {
    if (this.ui.open || !this.mode || this.mode.back) return;
    this.input.clear();
    const o = this.save.opt, v = await this.ui.page(`<h1>Paused</h1>${this.controls()}<p><label>Mouse speed <input type="range" id="sens" min="0.4" max="2" step="0.1" value="${o.sens}"></label></p><div class="row"><button class="btn" value="on">Go on</button><button class="btn plain" value="mute">${o.mute ? 'Sound on' : 'Sound off'}</button><button class="btn plain" value="again">Restart this chapter</button><button class="btn plain" value="title">Save and leave</button></div>`, 'pausepage');
    if (v === 'mute') { o.mute = !o.mute; this.snd.mute(o.mute); this.store(); this.pause(); } else if (v === 'again') this.enter(); else if (v === 'title') this.title();
    this.input.clear();
  }

  // ---- the life
  begin(id) {
    this.save.bird = id;
    this.save.run = { stage: 0, powers: 0, train: [], stats: fresh(), ring: ringNo(id), energy: 70 };
    this.store();
    this.enter();
  }
  get stats() { return this.save.run?.stats; }
  next() {
    const R = this.save.run;
    if (this.moving) return;
    this.moving = true;
    if (this.mode?.P) { R.energy = this.mode.P.energy; }
    R.stage++;
    this.store();
    setTimeout(async () => { this.moving = false; await this.enter(); }, this.fast ? 0 : 900);
  }
  async load(fn) { await this.ui.black(true); this.clear(); $('#title')?.remove(); fn(); this.input.clear(); this.tick(0.016); this.draw(); await this.ui.black(false); }
  open(id, o) { const scene = (this.scene = new THREE.Scene()); return new Place(scene, id, o); }
  page(no, h, hand, body = '', btn = 'Go on') { return this.ui.page(`<span class="no">${esc(no)}</span><h1>${esc(h)}</h1>${hand ? `<p class="hand">${esc(hand)}</p>` : ''}${body}<div class="row"><button class="btn">${esc(btn)}</button></div>`); }

  async enter() {
    const R = this.save.run, S = this.story, b = this.bird, list = this.stages(), st = list[R.stage] || 'end', n = +st.replace(/\D/g, '');
    const age = R.stage;
    document.documentElement.style.setProperty('--ring', S.ring);
    this.ui.ring = S.ring;
    this.run = st;
    this.ui.play(false);
    this.input.on = false;
    const home = S.stops[0], H = { scale: FLY[S.look].world, seed: home.seed, tod: home.tod };
    const site = (W) => buildNest(W, this.scene, S.nest.kind);
    const start = () => { this.ui.play(true); this.input.on = true; this.input.clear(); };
    const no = R.ring;
    if (st === 'egg') {
      await this.load(() => { const W = this.open(home.b, H); this.mode = new EggStage(this, this.scene, W, site(W)); });
      await this.page('Chapter 1', 'The egg', `${b.population}. ${b.route[0].month}. ${S.nest.evict ? "One egg in this reed warbler's nest is a little too large." : `One egg, ${b.egg.colour.toLowerCase().split(',')[0]}, is moving.`}`, `<p>It is dark, warm and far too tight. Break the shell from the inside, piece by piece.</p><small>${esc(b.egg.nest)}. Eggs hatch after ${b.egg.incubation_days.join(' to ')} days.</small>`, 'Break the egg');
    } else if (st === 'evict') {
      await this.load(() => { const W = this.open(home.b, H); this.mode = new EvictStage(this, this.scene, W, site(W)); });
    } else if (st === 'feed') {
      await this.load(() => { const W = this.open(home.b, H); this.mode = new FeedStage(this, this.scene, W, site(W)); });
      await this.page('Chapter 2', 'Hungry', this.hatchling(), `<p>${S.nest.evict ? 'Reed warblers feed whatever begs in their nest. You must sound like four chicks at once.' : 'You cannot find food yet. All you can do is ask for it.'}</p>`);
    } else if (st === 'chick') {
      await this.load(() => {
        const W = this.open(home.b, H), s = site(W), stop = { f: [[S.nest.food, 12]], n: [], m: [
          { k: 'follow', id: S.npc, walk: true, n: 3, t: 'Stay with your parent', d: 'You can walk from the first day. Follow your parent with W, A, S and D.' },
          { k: 'eat', f: [S.nest.food], n: 5, t: 'Your first meals', d: S.nest.food === 'grass' ? 'Nobody feeds a gosling. Walk onto a bright patch of grass and hold E.' : 'Nobody feeds a godwit chick. Catch sawflies with E, and walk softly with Shift.' },
          { k: 'freeze', n: 1, id: S.nest.food === 'grass' ? 'goldenEagle' : 'skua', t: 'Shadow', d: 'Your parent gives the alarm. Hold Shift and do not move until the hunter has gone.' }] };
        this.mode = new Play(this, this.scene, W, { model: LOOKS[S.look].chick, canFly: false, voice: S.chickCall, start: { x: s.x + 0.9, z: s.z, yaw: 0.5 }, scale: 0.7, near: 0.8 });
        const L = this.mode.life, k = L.addFolk(S.npc, { near: s, look: LOOKS[S.look].adult, at: { x: s.x + 3, y: W.ground(s.x + 3, s.z + 1), z: s.z + 1 }, mode: 'walk', name: 'Your parent' });
        k.friend = true;
        L.addFood(S.nest.food, 12, s);
        new Director(this.mode, stop, () => this.next());
      });
      await this.page('Chapter 2', 'On your own feet', this.hatchling(), `<p>${esc(b.leaves_nest)}.</p>`);
    } else if (st === 'voice') {
      await this.load(() => { const W = this.open(home.b, H); this.mode = new VoiceStage(this, this.scene, W, site(W)); });
      const v = b.voice.find((q) => /flight|song|male|alarm|clatter|chase|burrow/.test(q.kind)) || b.voice[0];
      await this.page('Chapter 3', 'A voice of your own', `${v.sounds_like[0].toUpperCase() + v.sounds_like.slice(1)}.`, `<p>Your down is falling out and feathers push through. Learn the call that your own kind will know you by.</p><small>The sound is made by the game from the pitch and rhythm of the real call. It is not a recording${v.basis === 'estimate' ? ', and the pitch is an estimate' : ''}.</small>`);
    } else if (st === 'wings') {
      await this.load(() => { const W = this.open(home.b, H); this.mode = new WingStage(this, this.scene, W, site(W)); });
      await this.page(no, 'Ringed', `Ringed today: one young ${b.name.toLowerCase()}, healthy, loud, bites. Number ${no}. I wonder how far this one will go.`, `<p>A person lifts you up, closes a coloured ring around your leg and puts you back. It weighs almost nothing. You forget it at once.</p><p>${esc(b.leaves_nest)}.</p>`);
    } else if (st.startsWith('stop')) await this.stop(n, start);
    else if (st.startsWith('leg')) await this.leg(n, start);
    else if (st === 'home') await this.leg(S.stops.length - 1, start, true);
    else if (st === 'return') await this.comeHome(start);
    else { await this.ending(); return; }
    start();
    void age;
  }
  hatchling() { const t = this.bird.hatchling.replace(/^.*?: /, ''); return `Newly hatched: ${t}.`; }
  lookNow(i) { const L = LOOKS[this.story.look], n = this.story.stops.length; return i >= n - 1 || (this.save.bird === 'bar-tailed-godwit' && i >= 2) ? L.adult : L.juv; }

  async stop(n) {
    const S = this.story, b = this.bird, st = S.stops[n], r = b.route[n], R = this.save.run;
    await this.load(() => {
      const W = this.open(st.b, { scale: FLY[S.look].world, seed: st.seed, tod: st.tod });
      let s = { x: 0, z: 20 };
      let nest = null;
      if (n === 0) { nest = buildNest(W, this.scene, S.nest.kind); s = { x: nest.x, z: nest.z, y: nest.y + 1.2, yaw: Math.atan2(nest.z, -nest.x), fly: true }; }
      else { const y = Math.max(0, W.ground(0, 20)) + 13; s = { x: 0, z: 20, y, fly: true }; }
      const P = (this.mode = new Play(this, this.scene, W, { model: this.lookNow(n), ring: S.ring, start: s, energy: Math.max(45, R.energy) }));
      P.P.breath = 1;
      if (n === 0) P.P.vy = 4;
      P.home = { x: s.x, y: Math.max(0, W.ground(s.x, s.z)) + P.P.foot, z: s.z };
      if (nest && ['platform', 'roof', 'cup', 'hole', 'reedcup'].includes(nest.kind)) P.home.y = nest.y + P.P.foot;
      const L = P.life;
      for (const [f, k] of st.f) L.addFood(f, k);
      for (const id of st.n) { const f = L.addFolk(id); if (id === S.npc) f.name = n === 0 && !S.nest.evict ? 'Your family' : `Another ${b.name.toLowerCase()}`; }
      if (st.herd) L.addHerd(st.herd, st.herd === 'elephant' ? 3 : st.herd === 'wildebeest' ? 9 : 5);
      const list = n === 0 ? { ...st, m: [{ k: 'rings', n: 5, t: 'Your first flight', d: 'Fly through the rings. Space climbs, W is fast, A or D turns. You cannot break anything.' }, ...st.m] } : st;
      const D = new Director(P, list, () => this.stopDone(n));
      D.nest = nest;
    });
    const names = r.neighbours.join(', ').toLowerCase();
    await this.page(n === 0 ? 'Chapter 4' : `Stop ${n} of ${S.stops.length - 1}`, n === 0 ? 'The world outside' : r.name, st.note, `<p>${n === 0 ? 'You are flying, more or less. Get to know the place, find your own food and learn whom to fear.' : `${esc(r.month[0].toUpperCase() + r.month.slice(1))}. ${esc(r.habitat)}. Stay: ${esc(r.stay)}.`}</p><small>${esc(`Lives here: ${names}. Dangers: ${r.dangers.join(', ')}.`)} ${{ tracked: 'Tagged birds were followed to this place.', corridor: 'This lies on a tracked route. The exact spot was chosen for the game.', range: 'This is inside the known range. The exact spot was chosen for the game.' }[r.basis] || ''}</small>`, n === 0 ? 'Fly' : 'Land here');
  }
  async stopDone(n) {
    const S = this.story, R = this.save.run, b = this.bird;
    this.input.on = false;
    let gain = '';
    const o = this.order();
    if (R.powers < 4 && R.powers <= n) { const i = o[R.powers], p = b.powers[i]; R.powers++; gain = `<div class="gain"><b>New power: ${esc(p.name)}</b>${esc(S.fx[i].t)}<small style="margin-top:6px">${esc(p.real)}.</small></div>`; }
    const last = n === S.stops.length - 1;
    const v = await this.ui.page(`<span class="no">${esc(R.ring)}</span><h1>${last ? 'Time to go home' : n === 0 ? 'The pull' : 'Ready to go on'}</h1><p class="hand">${last ? 'The days are changing again. This time you know where you are going.' : n === 0 ? 'One evening you cannot sit still. Nobody tells you why. You keep looking the same way.' : 'You are rested and strong. The next stretch waits.'}</p>${gain}<p>Choose what you have practised most:</p><div class="pick">${Object.entries(TRAIN).map(([k, t]) => `<button value="${k}"><b>${t.name}</b>${t.t}</button>`).join('')}</div>`);
    if (TRAIN[v]) R.train.push(v);
    this.snd.hit('good', 0.4);
    this.next();
  }
  async leg(i, start, home = false) {
    const S = this.story, R = this.save.run, b = this.bird, L = home ? S.home : S.legs[i], map = new RouteMap(b), km = home && b.loop ? map.km(i) || loopKm(b) : map.km(i);
    const to = home ? b.route[b.loop && S.stops.length < b.route.length ? S.stops.length : 0] : b.route[i + 1];
    await this.ui.black(true);
    this.clear();
    $('#title')?.remove();
    this.ui.fade.classList.remove('on');
    const p = this.ui.page(`<canvas width="1400" height="760"></canvas><div class="row"><div><h1 style="font-size:26px">${home ? 'The way home' : `To ${esc(to.name)}`}</h1><span>${esc(L.t)}. About ${km.toLocaleString('en')} km${L.days ? `, ${L.days} days` : ''}. ${esc(b.travel.group[0].toUpperCase() + b.travel.group.slice(1))}, ${esc(b.travel.time)}.</span></div><button class="btn">Fly</button></div>`, 'map');
    const c = this.ui.pageEl.querySelector('canvas');
    const li = home && b.loop && S.stops.length < b.route.length ? i : i;
    let k = this.fast ? 1 : 0;
    const anim = () => { if (!c.isConnected) return; k = Math.min(1, k + 0.012); map.draw(c, { leg: li, t: k, color: S.ring, labels: true }); if (k < 1) requestAnimationFrame(anim); };
    document.fonts?.ready.then(anim);
    await p;
    await this.load(() => {
      const scene = (this.scene = new THREE.Scene()), night = L.night;
      const W = new Corridor(scene, L, { seed: 11 + i * 7, tod: night ? 0.76 : 0.3, tod1: night ? 1.27 : L.days ? 0.3 + Math.min(4, L.days - 1) : 0.7, calm: (L.haz || []).map((h, j) => (h === 'calm' ? (L.len * (j + 0.75)) / (L.haz.length + 0.5) : -1)).filter((x) => x > 0) });
      const z = W.pathZ(0), y = W.pathY(0) + 4;
      const P = (this.mode = new Play(this, scene, W, { model: home ? LOOKS[S.look].adult : this.lookNow(i), ring: S.ring, start: { x: 0, z, y, yaw: 0, fly: true }, fat: 40, energy: Math.max(R.energy + 20, 95) }));
      new Journey(P, { leg: L, flockLook: LOOKS[S.look].adult, km, done: () => this.next() });
    });
  }
  async comeHome() {
    const S = this.story, b = this.bird, R = this.save.run, st = S.stops[0];
    await this.load(() => {
      const W = this.open(st.b, { scale: FLY[S.look].world, seed: st.seed, tod: S.night ? 0.86 : 0.34 }), nest = buildNest(W, this.scene, S.nest.kind);
      const a = Math.atan2(nest.z, -nest.x), sx = nest.x - Math.cos(a) * 90, sz = nest.z + Math.sin(a) * 90;
      const P = (this.mode = new Play(this, this.scene, W, { model: LOOKS[S.look].adult, ring: S.ring, start: { x: sx, z: sz, y: Math.max(0, W.ground(sx, sz)) + 22, yaw: a, fly: true }, energy: 70 }));
      const L = P.life;
      for (const [f, k] of st.f) L.addFood(f, k);
      for (const id of st.n) if (id !== S.npc) L.addFolk(id);
      const mate = L.addFolk(S.npc, { look: LOOKS[S.look].adult, at: { x: nest.x + 1.1, y: nest.y - 0.05, z: nest.z + 0.3 }, mode: 'walk', name: 'A stranger with your voice' });
      mate.pinned = true;
      if (nest.kind === 'platform' || nest.kind === 'roof' || nest.kind === 'hole') { mate.s.x = nest.x + 0.4; mate.s.y = nest.y + mate.av.foot; }
      let phase = 0;
      const light = new Light(this.scene, nest.x, nest.y + 1.2, nest.z, 2.4, true, nest.y);
      const D = (P.director = {
        t: 0, n: 0,
        update(dt) {
          D.t += dt;
          light.update(D.t);
          if (phase === 0) { P.ui.task({ t: 'The place you know', d: 'You have been here before. Fly to the light.' }, 0, 1); if (d3(P.P, nest) < 9) { phase = 1; P.snd.hit('ring', 0.4); P.say('Someone is standing at the old nest.'); } } else if (phase === 1) {
            mate.pinned = false; mate.mode = 'walk'; mate.wait = 9; mate.goal = { x: mate.s.x, z: mate.s.z };
            const y = mate.s.y; void y;
            P.ui.task({ t: 'Say who you are', d: 'Land close by and call with Q. Answer when the rings meet.' }, P.talk?.n || 0, P.flags.quickfriend ? 2 : 3);
          }
        },
        on(k, d) { if (k === 'friend' && d === mate && phase === 1) { phase = 2; P.ui.task(null); setTimeout(() => P.game.next(), P.game.fast ? 0 : 1500); } },
        marker: () => (phase === 0 ? light : phase === 1 ? { x: mate.s.x, y: mate.s.y + 1, z: mate.s.z } : null),
        dispose() { light.dispose(); },
      });
    });
    await this.page('Last chapter', 'Home', `${b.route[0].name}. Almost a year has passed. The place is smaller than you remember.`, `<p>You wear the feathers of an adult now, and still the coloured ring.</p>`);
    void R;
  }
  async ending() {
    const S = this.story, b = this.bird, R = this.save.run, s = R.stats;
    if (!this.save.done.includes(this.save.bird)) this.save.done.push(this.save.bird);
    this.store();
    this.ui.play(false);
    if (!this.mode) this.backdrop();
    const top = Object.entries(s.eaten).sort((a, c) => c[1] - a[1]).slice(0, 3).map(([k, v]) => `${v} ${k}`).join(', ');
    this.snd.start();
    this.snd.hit('done', 0.5);
    const v = await this.ui.page(`<span class="no">${esc(R.ring)}</span><h1>Seen again: ${esc(R.ring)}</h1><p class="hand">Ring read through the telescope this morning. Same ${esc(b.name.toLowerCase())}, same place, adult feathers, and not alone. Welcome back.</p><p>${esc(S.end)}</p><div class="gain"><b>Your year</b>${s.missions} tasks done, ${s.friends.length} friends (${esc([...new Set(s.friends)].slice(0, 4).join(', '))}), ${s.escapes} escapes. Eaten: ${esc(top || 'very little')}.</div><small><b>How we know.</b> ${esc(b.caveat)} ${esc(b.return_path?.note || '')} Sources: ${b.sources.slice(0, 5).map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(new URL(u).hostname.replace('www.', ''))}</a>`).join(', ')}. Coastlines: Natural Earth.</small><div class="row"><button class="btn" value="new">Live as another bird</button><button class="btn plain" value="title">Title page</button></div>`);
    this.save.run = null;
    this.store();
    this.title();
    if (v === 'new') this.choose();
  }
}
const ringNo = (id) => `${(id.includes('-') ? id.split('-').map((w) => w[0]).join('') : id).slice(0, 2).toUpperCase()} ${100 + Math.floor(Math.random() * 900)}`;
const loopKm = (b) => { const a = b.route.at(-1), c = b.route[0], r = Math.PI / 180, q = Math.sin(((c.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(c.lat * r) * Math.sin(((c.lon - a.lon) * r) / 2) ** 2; return Math.round((12742 * Math.asin(Math.sqrt(q))) / 10) * 10; };
window.game = new Game();
export { NPCS, clamp };
