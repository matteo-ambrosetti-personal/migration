import * as THREE from 'three';
import { BirdModel } from '../src/gfx/birdmodel.js';
import { flapPose } from '../src/render/bird.js';
import { LOOKS } from '../src/data/looks.js';
const q = new URLSearchParams(location.search);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(1800, 1300); document.body.append(r.domElement); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
const s = new THREE.Scene(); s.background = new THREE.Color('#9fc4d4');
s.add(new THREE.HemisphereLight('#dff0ff', '#8c8a70', 1.7)); const d = new THREE.DirectionalLight('#fff0d8', 2.6); d.position.set(3, 6, 5); s.add(d);
const cam = new THREE.PerspectiveCamera(24, 1800 / 1300, 0.1, 100);
const view = +(q.get('v') || 0);
const keys = Object.keys(LOOKS).slice(+(q.get('p') || 0) * 5, +(q.get('p') || 0) * 5 + 5);
keys.forEach((k, i) => {
  const y = 3.6 - i * 1.85, L = LOOKS[k];
  const put = (l, p, x, ry, dy = 0) => { const b = new BirdModel(l, { ring: '#e33' }); b.pose(p); b.group.position.set(x, y + dy + (p.stand ? b.footDrop - .5 : 0), 0); b.group.rotation.y = ry; s.add(b.group); };
  put(L.chick, { stand: 1, open: 0, gape: .7 }, -5.6, -.5);
  put(L.juv, { stand: 1, open: 0 }, -3.7, -.5);
  put(L.adult, { stand: 1, open: 0, look: .5 }, -1.7, 3.6);
  put(L.adult, { ...flapPose(.2) }, .5, -.6);
  put(L.adult, { beat: .05, lag: .05 }, 2.7, 1.15);
  put(L.adult, { beat: .1, lag: .1, fold: .95, bodyPitch: -.6 }, 4.4, -.3);
  put(L.juv, { ...flapPose(.65) }, 6, 2.4);
});
if (q.get('z')) { cam.fov = 9; cam.updateProjectionMatrix(); }
cam.position.set(0, q.get('z') ? 5 : 1.2, 25); cam.lookAt(+(q.get('x')||0), +(q.get('y')||0), 0); r.render(s, cam);
