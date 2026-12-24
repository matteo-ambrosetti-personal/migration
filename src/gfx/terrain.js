// The ground, water, sky and light of one place.
import * as THREE from 'three';
import { BIOMES } from '../data/biomes.js';
import { clamp, lerp, smooth, fbm, noise, hash, mix, shade, rgb, TAU, rng } from '../util.js';
import { lin, kit, SMALL, COVER, wind, blades } from './flora.js';

const NC = 250, NF = 330; // ground quads across the playable area, and across the whole mesh
export const R = 460; // half the playable width
const fbm2 = (x, z, s, o = 4) => {
  // 2D value noise built from the 1D hash
  let a = 0.5, v = 0, n = 0;
  for (let i = 0; i < o; i++) {
    const X = Math.floor(x), Z = Math.floor(z), fx = x - X, fz = z - Z;
    const u = fx * fx * (3 - 2 * fx), w = fz * fz * (3 - 2 * fz), h = (p, q) => hash(p * 7349 + q * 9151, s + i * 13);
    v += a * (lerp(lerp(h(X, Z), h(X + 1, Z), u), lerp(h(X, Z + 1), h(X + 1, Z + 1), u), w) * 2 - 1);
    n += a;
    a *= 0.5;
    x = x * 2.03 + 11.3;
    z = z * 2.03 + 5.7;
  }
  return v / n;
};
export { fbm2 };

/** Height of the ground at (x, z). Water stands at 0. */
export function makeHeight(id, seed) {
  const B = BIOMES[id], shape = B.shape;
  const far = B.layers.reduce((m, l) => (['mountains', 'hills', 'cliffs', 'dunes', 'forest', 'fields'].includes(l.kind) ? Math.max(m, l.kind === 'mountains' ? l.amp * 1.9 : (l.amp || 20) * 0.95) : m), 0);
  const seaRing = B.layers.some((l) => l.kind === 'sea') && !['lake', 'river', 'pond', 'dry'].includes(shape);
  const dunes = B.ground[0] === '#e4b878' || B.ground[0] === '#ddb47c';
  return (x, z) => {
    const d = Math.hypot(x, z), n = fbm2(x * 0.0085, z * 0.0085, seed, 4);
    const wob = fbm2(x * 0.006, z * 0.006, seed + 5, 3) * 60;
    let land = 8 + n * 13 + fbm2(x * 0.04, z * 0.04, seed + 9, 2) * 0.9;
    if (dunes) {
      const k = x * 0.8 + z * 0.35 + wob * 1.4, t = (((k % 70) + 70) % 70) / 70;
      land = 3 + (t < 0.7 ? smooth(0, 0.7, t) : 1 - smooth(0.7, 1, t)) * (5 + n * 5) + n * 2;
    }
    let wet = 0, deep = -9;
    switch (shape) {
      case 'sea': return -32 + n * 6;
      case 'coast': wet = smooth(20, 105, x + wob); deep = -20; break;
      case 'lake': wet = 1 - smooth(110, 170, Math.hypot(x - 40, z * 1.15) + wob * 0.7); deep = -14; break;
      case 'river': wet = 1 - smooth(20, 46, Math.abs(x + Math.sin(z * 0.008 + seed) * 90 + wob * 0.5)); deep = -7; break;
      case 'pond': wet = Math.max(1 - smooth(26, 54, Math.hypot(x - 90, z + 40) + wob * 0.4), 1 - smooth(20, 46, Math.hypot(x + 120, z - 110) + wob * 0.4)); deep = -5; break;
      case 'strait': wet = 1 - smooth(70, 120, Math.abs(x + wob * 0.8)); deep = -18; break;
      case 'island': wet = smooth(150, 230, d + wob * 1.1); deep = -10; break;
      case 'flat': land = 0.75 + n * 1.5 + fbm2(x * 0.05, z * 0.05, seed + 3, 2) * 0.35; wet = smooth(60, 190, x + wob * 1.6); deep = -8; break;
    }
    let h = lerp(land, deep + n * 2, wet);
    // Beyond the playable area the land rises to whatever stands on this horizon.
    const out = smooth(R * 0.95, R * 2.6, d);
    if (out > 0) {
      if (id === 'highpass' || (far > 0 && !(seaRing && shape !== 'strait' && shape === 'island'))) {
        const ridge = 1 - Math.abs(fbm2(x * 0.0021, z * 0.0021, seed + 40, 5));
        const low = shape === 'river' || shape === 'strait' ? 1 - wet : seaRing ? 1 - smooth(-260, 0, x) : 1;
        h = lerp(seaRing ? lerp(h, -22, smooth(R, R * 1.7, d) * smooth(-60, 60, x)) : h, far * (0.1 + ridge * ridge * 0.62) * (0.45 + 0.55 * smooth(R, R * 5, d)), out * low);
      } else if (seaRing) h = lerp(h, -22, smooth(R, R * 1.7, d) * (shape === 'island' ? 1 : smooth(-120, 60, x)));
    }
    return h;
  };
}

// ---------------------------------------------------------------- light and sky
const KEYS = [
  [0, '#070d22', '#12204a', '#26385f', '#7f97d8', 0.3, 0.26],
  [0.21, '#101c40', '#2b3b66', '#67658a', '#8ea0d8', 0.34, 0.3],
  [0.26, '#2f4c80', '#9a8aa2', '#f3b48e', '#ffb184', 1.3, 0.75],
  [0.33, null, null, '#fbdcae', '#ffdcae', 2.5, 1.1],
  [0.42, null, null, null, '#fff3dd', 3.1, 1.35],
  [0.6, null, null, null, '#fff3dd', 3.1, 1.35],
  [0.69, '#4d86b4', '#c4b7a4', '#fbcb8a', '#ffcf92', 2.7, 1.1],
  [0.75, '#34487c', '#b06f7c', '#fb9a5c', '#ff9a5e', 1.7, 0.8],
  [0.8, '#1a2850', '#544a78', '#b0728a', '#c98fb0', 0.5, 0.45],
  [0.87, '#0a1430', '#182850', '#344270', '#8296d4', 0.32, 0.28],
  [1, '#070d22', '#12204a', '#26385f', '#7f97d8', 0.3, 0.26],
];
export function light(tod, sky, cloud = 0) {
  tod = ((tod % 1) + 1) % 1;
  let i = 0;
  while (i < KEYS.length - 2 && tod > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = smooth(a[0], b[0], tod);
  const grey = (c, k) => mix(c, mix('#8d97a3', c, 0.3), cloud * k);
  const c = (k) => grey(mix(a[k] || sky[k - 1], b[k] || sky[k - 1], t), 0.85);
  const night = clamp(1 - (smooth(0.2, 0.29, tod) - smooth(0.74, 0.83, tod)));
  return { top: c(1), mid: c(2), low: c(3), sun: mix(a[4], b[4], t), power: lerp(a[5], b[5], t) * (1 - cloud * 0.72), fill: lerp(a[6], b[6], t) * (1 - cloud * 0.2), night, tod };
}

export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.u = {
      top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sunC: { value: new THREE.Color() },
      sunD: { value: new THREE.Vector3(0, 1, 0) }, moonD: { value: new THREE.Vector3(-0.4, 0.55, -0.5).normalize() }, night: { value: 0 }, cloud: { value: 0.3 }, t: { value: 0 },
    };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, sunC, sunD, moonD; uniform float night, cloud, t;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float f5(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * n(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
        void main(){
          vec3 v = normalize(d); float y = max(v.y, 0.);
          vec3 c = mix(low, mid, smoothstep(0., .22, y)); c = mix(c, top, smoothstep(.14, .75, y));
          float s = max(dot(v, sunD), 0.);
          c += sunC * (pow(s, 900.) * 6. + pow(s, 60.) * .28 + pow(s, 7.) * .13) * (1. - night) * (1. - cloud * .7);
          if (night > .02 && v.y > 0.) {
            vec2 q = v.xz / (v.y + .35) * 90.; vec2 id = floor(q); float r = h(id);
            float tw = .65 + .35 * sin(t * 2. + r * 60.);
            c += vec3(.85,.9,1.) * smoothstep(.985, 1., r) * smoothstep(.42, .0, length(fract(q) - .5)) * night * tw * 1.5;
            c += vec3(.45,.5,.75) * pow(f5(v.xz * 3. + v.y * 2.), 4.) * night * .5;
            float m = dot(v, moonD); c = mix(c, vec3(.96,.96,.9) * (.86 + .14 * n(v.xy * 90.)), smoothstep(.99935, .9995, m) * night);
            c += vec3(.5,.6,.85) * pow(max(m, 0.), 120.) * .4 * night;
          }
          if (v.y > .015) {
            vec2 p = v.xz / (v.y + .12) * 1.15 + vec2(t * .006, t * .002);
            float k = f5(p * 1.4); float cov = mix(.62, .3, cloud);
            float a = smoothstep(cov, cov + .22, k) * smoothstep(.015, .16, v.y);
            float shade = f5(p * 1.4 + sunD.xz * .18);
            vec3 lit = mix(mix(sunC, vec3(1.), .5) * mix(1.02, .24, night), mix(mid, top, .4) * .95, smoothstep(cov - .1, cov + .45, shade) * .75);
            c = mix(c, lit, a * .9);
          }
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.hemi = new THREE.HemisphereLight('#ffffff', '#888866', 1);
    this.sun = new THREE.DirectionalLight('#ffffff', 3);
    this.sun.castShadow = true;
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -46;
    c.right = c.top = 46;
    c.near = 1;
    c.far = 260;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    scene.add(this.hemi, this.sun, this.sun.target);
    scene.fog = new THREE.Fog('#ffffff', 60, 1500);
  }
  set(biome, tod, o = {}) {
    const B = typeof biome === 'string' ? BIOMES[biome] : biome, L = light(tod, B.sky, o.cloud || 0);
    this.L = L;
    this.u.top.value.copy(lin(L.top));
    this.u.mid.value.copy(lin(L.mid));
    this.u.low.value.copy(lin(L.low));
    this.u.sunC.value.copy(lin(L.sun));
    this.u.night.value = L.night;
    this.u.cloud.value = clamp(0.25 + (o.cloud || 0) * 0.75);
    const a = clamp((tod - 0.25) / 0.5, 0.02, 0.98) * Math.PI;
    if (L.night > 0.6) this.u.sunD.value.set(-0.4, 0.55, -0.5).normalize();
    else this.u.sunD.value.set(Math.cos(a) * 0.95, Math.max(0.09, Math.sin(a) * 0.86), 0.42).normalize();
    this.sun.color.copy(lin(L.sun));
    this.sun.intensity = L.power;
    this.hemi.color.copy(lin(mix(L.mid, '#ffffff', 0.35 * (1 - L.night))));
    this.hemi.groundColor.copy(lin(mix(B.ground[0], L.mid, 0.25)));
    this.hemi.intensity = L.fill * (B.shape === 'sea' ? 1.15 : 1);
    // Moonlight: blue and dim, but bright enough to hunt by
    this.hemi.color.lerp(lin('#8fa8de'), L.night * 0.85);
    this.hemi.groundColor.lerp(lin('#4c5a80'), L.night * 0.5);
    this.hemi.intensity = lerp(this.hemi.intensity, 1.5, L.night);
    this.sun.color.lerp(lin('#b9ccff'), L.night * 0.8);
    this.sun.intensity = lerp(this.sun.intensity, 1.5, L.night);
    this.scene.fog.color.copy(lin(mix(L.low, L.mid, 0.35)));
    const haze = (B.mist ? 0.55 : 1) * (1 - (o.haze || 0) * 0.86);
    this.scene.fog.near = 40 * haze;
    this.scene.fog.far = (o.far || 1900) * haze;
  }
  update(t, focus) {
    this.u.t.value = t;
    const d = this.u.sunD.value;
    this.sun.target.position.copy(focus);
    this.sun.position.copy(focus).addScaledVector(d, 120);
  }
}

// ---------------------------------------------------------------- water
export function makeWater(heightTex, u) {
  const m = new THREE.ShaderMaterial({
    transparent: true, fog: false,
    uniforms: { ...u, hm: { value: heightTex }, col: { value: new THREE.Color() }, fogC: { value: new THREE.Color() }, fogR: { value: new THREE.Vector2(60, 1500) }, ext: { value: R * 1.05 }, off: { value: new THREE.Vector2() }, swell: { value: 1 }, sea: { value: 0 } },
    vertexShader: `uniform float t, swell; varying vec3 w; varying float up;
      float wave(vec2 p){ return (sin(p.x*.11 + t*.9)*.35 + sin(p.y*.09 - t*.7 + p.x*.05)*.4 + sin((p.x+p.y)*.23 + t*1.5)*.12) * swell; }
      void main(){ vec4 q = modelMatrix * vec4(position, 1.); float f = smoothstep(500., 60., distance(q.xz, cameraPosition.xz)); up = wave(q.xz) * f; q.y += up; w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }`,
    fragmentShader: `uniform vec3 top, mid, low, sunC, sunD, col, fogC; uniform vec2 fogR, off; uniform float t, night, swell, cloud, sea, ext; uniform sampler2D hm; varying vec3 w; varying float up;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float hh(vec2 p){ return n(p*.35 + t*.25) * 1.1 + n(p*.9 - t*.4)*.45 + n(p*2.3 + t*.7)*.26 + n(p*5. - t)*.1; }
      void main(){
        vec3 v = cameraPosition - w; float d = length(v); v /= d;
        float e = .25 + d * .004, k = .3 * (.6 + .4*swell) * smoothstep(1100., 0., d);
        vec3 N = normalize(vec3(hh(w.xz) - hh(w.xz + vec2(e,0.)), e / max(k, .02), hh(w.xz) - hh(w.xz + vec2(0.,e))));
        vec2 uv = (w.xz - off) / (2. * ext) + .5; float g = sea > .5 ? -20. : (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1. ? texture2D(hm, uv).r : -9.);
        float depth = max(0., up - g);
        float F = .03 + .97 * pow(1. - max(dot(N, v), 0.), 5.); F = min(F, .85);
        vec3 r = reflect(-v, N); r.y = abs(r.y); vec3 sky = mix(low, mid, smoothstep(0., .22, r.y)); sky = mix(sky, top, smoothstep(.14, .75, r.y));
        vec3 body = mix(col * 1.35, col * .5, smoothstep(0., 13., depth)) * mix(1., .16, night) * (1. - cloud*.25); body += col * max(up, 0.) * .35 * (1.-night);
        vec3 c = mix(body, sky, F);
        c += sunC * pow(max(dot(r, sunD), 0.), 260.) * mix(5., 1.4, night) * (1. - cloud * .6);
        float foam = smoothstep(.55, .0, depth) * smoothstep(.35, .75, n(w.xz * 1.4 + t * .5) + .25 * sin(t * 1.2 + depth * 9.));
        foam = max(foam, smoothstep(.62, .85, up / max(swell, .4)) * smoothstep(.5, .8, n(w.xz * .8 + t*.3)) * step(1.2, swell));
        c = mix(c, vec3(.96, .98, 1.) * mix(1., .3, night), foam * .75);
        float a = mix(.5, .93, smoothstep(0., 5., depth)); a = max(a, F); a = max(a, foam * .8);
        c = mix(c, fogC, smoothstep(fogR.x, fogR.y, d));
        gl_FragColor = vec4(c, a * smoothstep(-.02, .12, depth));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

  // Rings of quads: fine near the centre, coarse far away
  const g = new THREE.PlaneGeometry(1, 1, 150, 150);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = (v) => Math.sign(v) * Math.pow(Math.abs(v) * 2, 2.6) * 6000;
    p.setX(i, f(p.getX(i)));
    p.setZ(i, f(p.getZ(i)));
  }

  const w = new THREE.Mesh(g, m);
  w.frustumCulled = false;
  w.renderOrder = 2;
  return w;
}
export const waveAt = (x, z, t, swell = 1) => (Math.sin(x * 0.11 + t * 0.9) * 0.35 + Math.sin(z * 0.09 - t * 0.7 + x * 0.05) * 0.4 + Math.sin((x + z) * 0.23 + t * 1.5) * 0.12) * swell;

// ---------------------------------------------------------------- ground
export const groundMat = () => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;').replace('#include <fog_vertex>', '#include <fog_vertex>\nwP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 wP;
      float h_(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n_(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h_(i), h_(i+vec2(1,0)), f.x), mix(h_(i+vec2(0,1)), h_(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float gd = n_(wP.xz * .16) * .5 + n_(wP.xz * .7) * .3 + n_(wP.xz * 4.) * .2 * smoothstep(90., 10., length(vViewPosition));
      diffuseColor.rgb *= .5 + gd * .72;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.5,.56,.6), smoothstep(.9, -.4, wP.y) * .75);`);
  };
  return m;
};
export function colorGround(B, id, h, slope, x, z, seed, snowline) {
  const [a, b, c] = B.ground;
  let col = mix(a, b, smooth(0.25, 0.75, slope * 1.5 + fbm2(x * 0.03, z * 0.03, seed + 21, 2) * 0.3));
  if (h < 1.6 && !B.wet) col = mix(col, mix(b, '#d9c79a', 0.4), smooth(1.6, 0.2, h));
  if (h < 0) col = mix(col, c, smooth(0, -5, h));
  if (h > snowline) col = mix(col, '#f3f7fa', smooth(snowline, snowline + 26, h - slope * 46) );
  else if (h > 46) col = mix(col, '#8c9095', smooth(46, 130, h) * 0.65);
  return col;
}

/** Grass that travels with the bird: each clump wraps around and finds its height in the shader. */
const GRASS = { savanna: [1.5, 1], greensavanna: [1.2, 1], tundra: [0.45, 1], tundracliff: [0.5, 1], desertcoast: [0.7, 0.05], saharacoast: [0.7, 0.03], redseacoast: [0.7, 0.05], dryisland: [0.6, 0.2], flats: [0.6, 0.35], dunecoast: [1, 0.5], mudflat: [0.35, 0.12], bay: [0.4, 0.15], ricefield: [0.9, 0.8], plateau: [0.4, 0.8], tussockisle: [0.9, 1], sierra: [0.6, 0.6], arganwood: [0.6, 0.4], euphrates: [0.6, 0.35], highpass: [0, 0] };
function makeGrass(T) {
  const [tall, dens] = GRASS[T.id] || [0.75, 1];
  if (!dens || T.B.shape === 'sea') return null;
  const base = blades(rng(3), 9, 0.42, 1, 0.03, ['#ffffff', '#e8e8e8', '#cfcfcf'], 0.35, 2), g = new THREE.InstancedBufferGeometry();
  for (const k of ['position', 'normal', 'color']) g.setAttribute(k, base.attributes[k]);
  const n = Math.round(9500 * Math.max(dens, 0.2)), off = new Float32Array(n * 4), r = rng(12);
  for (let i = 0; i < n * 4; i++) off[i] = r();
  g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4));
  g.instanceCount = n;
  const u = { hm: { value: T.tex }, ext: { value: T.S }, eye: { value: new THREE.Vector3() }, cA: { value: lin(shade(T.B.ground[0], -0.05)) }, cB: { value: lin(shade(T.B.ground[0], 0.22)) }, tall: { value: tall }, dens: { value: dens } };
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { wt: wind.time, wf: wind.force });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 off; uniform sampler2D hm; uniform float ext, tall, dens, wt, wf; uniform vec3 eye, cA, cB;
      float gh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(gh(i), gh(i+vec2(1,0)), f.x), mix(gh(i+vec2(0,1)), gh(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <begin_vertex>', `const float SZ = 120.;
      vec2 gp = mod(off.xy * SZ - eye.xz + SZ * .5, SZ) - SZ * .5 + eye.xz;
      float d = distance(gp, eye.xz); vec2 guv = gp / (2. * ext) + .5; float gy = texture2D(hm, guv).r;
      float pat = gn(gp * .06) * .6 + gn(gp * .3) * .4;
      float sc = smoothstep(60., 38., d) * smoothstep(.5, 1.3, gy) * smoothstep(1.02 - dens, 1.1 - dens, pat + .35 * dens) * (.55 + off.w * .7) * step(max(abs(gp.x), abs(gp.y)), ext);
      float ga = off.z * 6.283; mat2 rm = mat2(cos(ga), -sin(ga), sin(ga), cos(ga));
      vec3 transformed = position * vec3(1., tall, 1.) * sc; transformed.xz = rm * transformed.xz;
      float gb = position.y * position.y * tall * .2 * wf * sc;
      transformed.x += (sin(wt * 1.7 + gp.x * .2 + gp.y * .13) + .5) * gb; transformed.z += cos(wt * 1.3 + gp.x * .15) * gb * .6;
      transformed += vec3(gp.x, gy - .05, gp.y);
      vColor.rgb *= mix(cA, cB, pat * .7 + off.w * .4);`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.userData.eye = u.eye.value;
  return mesh;
}

export class Terrain {
  constructor(scene, id, seed) {
    this.id = id;
    this.B = BIOMES[id];
    this.seed = seed;
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.h = makeHeight(id, seed);
    this.perches = [];
    this.solids = [];
    this.cover = [];
    this.floats = [];
    const m = this.B.layers.find((l) => l.kind === 'mountains');
    this.snow = id === 'highpass' ? 60 : m && m.snow < 1 ? 40 + m.amp * 1.1 * m.snow + 30 : 1e9;
    // Height map, shared by water and by the bird
    const N = (this.N = NC + 1), S = (this.S = R * 1.05), hm = (this.hm = new Float32Array(N * N));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hm[j * N + i] = this.h((i / (N - 1) - 0.5) * 2 * S, (j / (N - 1) - 0.5) * 2 * S);
    this.tex = new THREE.DataTexture(Uint16Array.from(hm, THREE.DataUtils.toHalfFloat), N, N, THREE.RedFormat, THREE.HalfFloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
    this.grass = makeGrass(this);
    if (this.grass) this.group.add(this.grass);
    if (this.B.shape !== 'sea') this.mesh();
    else {
      const far = this.B.layers.find((l) => l.kind === 'mountains');
      if (far) this.mesh();
    }
  }
  ground(x, z) {
    const N = this.N, S = this.S, u = ((x / S) * 0.5 + 0.5) * (N - 1), v = ((z / S) * 0.5 + 0.5) * (N - 1);
    if (u < 0 || v < 0 || u >= N - 1 || v >= N - 1) return this.h(x, z);
    const i = u | 0, j = v | 0, a = u - i, b = v - j, m = this.hm, q = j * N + i;
    return lerp(lerp(m[q], m[q + 1], a), lerp(m[q + N], m[q + N + 1], a), b);
  }
  mesh() {
    const n = NF, k0 = NC / NF, g = new THREE.PlaneGeometry(1, 1, n, n);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    const f = (v) => { const a = Math.abs(v) * 2; return Math.sign(v) * (a <= k0 ? (a / k0) * R * 1.05 : R * 1.05 + Math.pow((a - k0) / (1 - k0), 2.3) * 4600); };
    const sea = this.B.shape === 'sea';
    for (let i = 0; i < p.count; i++) {
      const x = f(p.getX(i)), z = f(p.getZ(i));
      const d = Math.hypot(x, z);
      p.setXYZ(i, x, sea ? this.farRange(x, z, d) : this.h(x, z), z);
    }
    g.computeVertexNormals();
    const nn = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const c = lin(colorGround(this.B, this.id, p.getY(i), 1 - nn.getY(i), p.getX(i), p.getZ(i), this.seed, sea ? 30 : this.snow));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, groundMat());
    m.receiveShadow = true;
    m.frustumCulled = false;
    this.group.add(m);
  }
  farRange(x, z, d) {
    const r = 1 - Math.abs(fbm2(x * 0.0016, z * 0.0016, this.seed + 40, 5));
    return z < -900 ? lerp(-30, 190 * r * r, smooth(2300, 3600, d)) : -40;
  }

  /** Scatters plants and objects. treeScale makes the world larger for small birds. */
  plant(treeScale = 1, density = 1) {
    const r = rng(this.seed * 71 + 9), B = this.B, taken = [];
    const list = [...B.plants, ...(B.float || []).map(([k, n]) => [k, n * 3.2, undefined, true])];
    for (const [kind, per, color, floating] of list) {
      const small = SMALL.has(kind), big = !small;
      const n = Math.round(per * (small ? 90 : 62) * density / (big ? Math.max(1, treeScale * 0.9) : 1));
      const variants = big && n > 6 ? 2 : 1, spots = Array.from({ length: variants }, () => []);
      let tries = 0, made = 0, cx = 0, cz = 0;
      while (made < n && tries++ < n * 7) {
        // Plants grow in clumps
        if (made % 4 === 0 || r() < 0.3) {
          cx = (r() * 2 - 1) * R * 0.96;
          cz = (r() * 2 - 1) * R * 0.96;
        }
        const x = cx + (r() - 0.5) * 46, z = cz + (r() - 0.5) * 46;
        if (Math.hypot(x, z) > R * 1.02) continue;
        const h = this.ground(x, z);
        if (floating) {
          if (h > -4) continue;
        } else if (kind === 'reeds' || kind === 'post' || kind === 'mangrove') {
          if (h > 2.4 || h < -1.4) continue;
        } else if (h < 0.7 && !(B.wet && h > 0.15 && small)) continue;
        if (Math.hypot(x, z - 12) < (big ? 13 : 2)) continue; // keep the starting spot open
        const s = (0.8 + r() * 0.45) * (small ? 1 : treeScale);
        const k = kit(kind, color, 0);
        if (big && !floating) {
          const slope = Math.abs(this.ground(x + 2, z) - this.ground(x - 2, z)) + Math.abs(this.ground(x, z + 2) - this.ground(x, z - 2));
          if (slope > 3) continue;
          if (taken.some((t) => (t[0] - x) ** 2 + (t[1] - z) ** 2 < ((k.r + t[2]) * s * 1.5) ** 2)) continue;
        }
        const v = made % variants;
        spots[v].push([x, h, z, s, r() * TAU]);
        taken.push([x, z, k.r]);
        made++;
      }
      spots.forEach((sp, v) => sp.length && this.instance(kind, color, v, sp, floating));
      // The same trees go on beyond the playable area, in a cheaper version
      if (big && !floating && kit(kind, color, 0).parts.some((q) => q.mat.map)) {
        const ring = [];
        for (let i = 0; i < n * 9 && ring.length < Math.min(420, n * 3); i++) {
          const a = r() * TAU, d = R * (1.03 + Math.pow(r(), 1.5) * 1.5), x = Math.cos(a) * d, z = Math.sin(a) * d, h = this.h(x, z);
          if (h < 1 || h > 80 || h > this.snow) continue;
          ring.push([x, h, z, (0.9 + r() * 0.5) * treeScale, r() * TAU]);
        }
        if (ring.length) this.instance(kind, color, 0, ring, false, 1);
      }
    }
  }
  /** Places one object at a chosen spot. Returns its perches. */
  put(kind, x, z, s = 1, ry = 0, color) {
    const before = this.perches.length;
    this.instance(kind, color, 0, [[x, this.ground(x, z), z, s, ry]], kit(kind, color, 0).floats);
    return this.perches.slice(before);
  }
  instance(kind, color, v, spots, floating, far = 0) {
    const k = kit(kind, color, v, far), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
    const meshes = k.parts.map((q) => {
      const m = new THREE.InstancedMesh(q.geo, q.mat, spots.length);
      m.castShadow = !q.small && !far;
      m.receiveShadow = true;
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    });
    spots.forEach(([x, h, z, s, a], i) => {
      const y = floating ? 0 : h - 0.08 * s;
      M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, a), S.setScalar(s));
      meshes.forEach((m) => m.setMatrixAt(i, M));
      if (far) return;
      const list = k.perches.map(([px, py, pz, pr]) => {
        const c = Math.cos(a), n = Math.sin(a);
        return { x: x + (px * c + pz * n) * s, y: y + py * s, z: z + (-px * n + pz * c) * s, r: pr * s, kind, base: y + py * s };
      });
      this.perches.push(...list);
      if (floating) this.floats.push({ x, z, s, a, i, meshes, perches: list });
      if (k.r) this.solids.push({ x, z, r: k.r * s * 0.55, top: y + (k.perches.at(-1)?.[1] ?? 4) * s, kind });
      if (COVER.has(kind)) this.cover.push({ x, z, r: 1.7 * s });
    });
    meshes.forEach((m) => (m.instanceMatrix.needsUpdate = true));
  }
  update(t, focus) {
    wind.time.value = t;
    if (this.grass && focus) this.grass.userData.eye.copy(focus);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), sw = this.B.swell ?? 1;
    for (const f of this.floats) {
      const y = waveAt(f.x, f.z, t, sw);
      E.set(Math.sin(t * 0.7 + f.x) * 0.03 * sw, f.a, Math.cos(t * 0.6 + f.z) * 0.03 * sw);
      M.compose(P.set(f.x, y, f.z), Q.setFromEuler(E), S.setScalar(f.s));
      for (const m of f.meshes) {
        m.setMatrixAt(f.i, M);
        m.instanceMatrix.needsUpdate = true;
      }
      for (const p of f.perches) p.y = p.base + y;
    }
  }
  dispose() {
    this.group.removeFromParent();
    this.group.traverse((m) => {
      if (m.isInstancedMesh) m.dispose();
      else if (m.isMesh) m.geometry.dispose();
    });
    this.tex.dispose();
  }
}
export { shade, noise, fbm };
