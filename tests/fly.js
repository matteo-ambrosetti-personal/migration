// Steering study: a scripted input drives the bird. window.step(n) advances n frames of 1/30 s.
import * as THREE from 'three';
import { Player, noInput } from '../src/game/player.js';
import { Avatar } from '../src/game/avatar.js';
import { Place } from '../src/game/place.js';
import { Rig } from '../src/game/camera.js';
import { Fx } from '../src/game/fx.js';
import { FLY } from '../src/data/flight.js';
import { LOOKS } from '../src/data/looks.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; r.shadowMap.enabled = true;
window.make = (id, biome, script, o = {}) => {
  const s = new THREE.Scene(), W = new Place(s, biome, { scale: FLY[id].world, tod: o.tod ?? 0.4, density: o.density ?? 1.4 }), A = new Avatar(s, LOOKS[id][o.age || 'juv'], { shadow: true });
  const P = new Player(FLY[id], A.foot), rig = new Rig(innerWidth / innerHeight), fx = new Fx(s);
  P.place(o.x || 0, 0, o.z ?? 20, o.yaw ?? Math.PI / 2); P.y = W.ground(P.x, P.z) + P.foot; rig.snap();
  let f = 0, log = [];
  window.P = P; window.W = W;
  window.step = (n, draw = true) => {
    for (let k = 0; k < n; k++) {
      const i = noInput(), t = f++ / 30;
      for (const [a, b, v] of script) if (t >= a && t < b) { if (v.perch) { if (!P.perch) { const p = P.findPerch(W, 60); if (p) P.settle(p); } } else Object.assign(i, v); }
      for (let q = 0; q < 2; q++) { P.update(1 / 60, i, W); W.update(1 / 60, P); }
      for (const e of P.events.splice(0)) { log.push([t.toFixed(1), e[0]]); if (['splash', 'plunge', 'wet'].includes(e[0])) fx.splash(P.x, P.z, 1.3); }
      A.update(1 / 30, P, FLY[id]); fx.update(1 / 30); rig.follow(1 / 30, P, W);
    }
    if (draw) r.render(s, rig.cam);
    return [f / 30, P.mode, P.x.toFixed(0), P.y.toFixed(1), P.z.toFixed(0), P.speed.toFixed(1), P.breath.toFixed(2), JSON.stringify(log.splice(0))].join(' ');
  };
};
window.ready = true;
