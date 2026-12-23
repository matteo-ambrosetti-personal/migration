// Prey, mammals and sea animals. All face right, centred on (0, 0) unless noted.
import { css, shade, TAU, lerp, hash } from '../util.js';

export function fish(g, x, y, s, dir, t, c = '#8fb0c4', kind = 'slim') {
  g.save();
  g.translate(x, y);
  g.scale(s * dir, s);
  const w = Math.sin(t * 9) * 2.4;
  const h = kind === 'deep' ? 7.5 : kind === 'flat' ? 9 : 4.6;
  g.fillStyle = css(shade(c, -0.25));
  g.beginPath();
  g.moveTo(-12, 0);
  g.lineTo(-20, -6 + w);
  g.lineTo(-17.5, w * 0.7);
  g.lineTo(-20, 6 + w);
  g.fill();
  g.fillStyle = css(c);
  g.beginPath();
  g.moveTo(15, 0);
  g.quadraticCurveTo(4, -h * 1.5, -14, w * 0.2);
  g.quadraticCurveTo(4, h * 1.5, 15, 0);
  g.fill();
  g.fillStyle = css(shade(c, -0.35), 0.75);
  g.beginPath();
  g.moveTo(14, -0.4);
  g.quadraticCurveTo(4, -h * 1.5, -14, w * 0.2);
  g.quadraticCurveTo(4, -h * 0.5, 14, -0.4);
  g.fill();
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(10, -0.8, 1.5, 0, TAU);
  g.fill();
  g.fillStyle = '#111';
  g.beginPath();
  g.arc(10.3, -0.8, 0.8, 0, TAU);
  g.fill();
  g.restore();
}
export function squid(g, x, y, s, dir, t) {
  g.save();
  g.translate(x, y);
  g.scale(s * dir, s);
  g.fillStyle = '#d98f86';
  g.beginPath();
  g.moveTo(16, 0);
  g.quadraticCurveTo(6, -6, -6, -4);
  g.lineTo(-6, 4);
  g.quadraticCurveTo(6, 6, 16, 0);
  g.moveTo(15, 0);
  g.lineTo(7, -8);
  g.lineTo(6, 8);
  g.fill();
  g.strokeStyle = '#e4a89c';
  g.lineWidth = 1.5;
  g.beginPath();
  for (let i = -2; i < 3; i++) {
    g.moveTo(-6, i * 1.4);
    g.quadraticCurveTo(-12, i * 2 + Math.sin(t * 6 + i) * 3, -19, i * 2.2);
  }
  g.stroke();
  g.fillStyle = '#1b1416';
  g.beginPath();
  g.arc(-4, -1.6, 1.4, 0, TAU);
  g.fill();
  g.restore();
}
export function krill(g, x, y, s, dir, t) {
  g.save();
  g.translate(x, y);
  g.scale(s * dir, s);
  g.strokeStyle = '#ee8a70';
  g.lineWidth = 3;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(6, 0);
  g.quadraticCurveTo(-1, -4, -7, 2 + Math.sin(t * 12) * 1.4);
  g.stroke();
  g.lineWidth = 0.8;
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    g.moveTo(4 - i * 2, -1);
    g.lineTo(3 - i * 2, 4);
  }
  g.moveTo(6, 0);
  g.lineTo(13, -3);
  g.stroke();
  g.fillStyle = '#201418';
  g.fillRect(5, -1.6, 1.6, 1.6);
  g.restore();
}
/** Flying insects: kind gnat, moth, fly, butterfly, dragonfly, bee, locust */
export function insect(g, x, y, s, dir, t, kind = 'gnat') {
  g.save();
  g.translate(x, y);
  g.scale(s * dir, s);
  const f = Math.abs(Math.sin(t * (kind === 'moth' || kind === 'butterfly' ? 14 : 40)));
  if (kind === 'moth' || kind === 'butterfly') {
    g.fillStyle = kind === 'moth' ? '#d9c9a8' : '#e8842f';
    for (const k of [1, 0.75]) {
      g.beginPath();
      g.moveTo(1, 0);
      g.quadraticCurveTo(5, -13 * f * k - 2, -5, -11 * f * k - 1);
      g.quadraticCurveTo(-8, -4, -1, 0);
      g.fill();
      g.fillStyle = kind === 'moth' ? '#c3b08c' : '#c9641f';
    }
    g.fillStyle = '#4a3a2c';
    g.fillRect(-4, -1, 8, 2);
  } else {
    const c = { gnat: '#2c2a2e', fly: '#2f4a45', dragonfly: '#2f7fae', bee: '#d8a02a', locust: '#a3a042' }[kind] || '#2c2a2e';
    const l = kind === 'dragonfly' ? 12 : kind === 'locust' ? 9 : kind === 'gnat' ? 3.6 : 5;
    g.fillStyle = css(c);
    g.beginPath();
    g.ellipse(0, 0, l, kind === 'dragonfly' ? 1.4 : 2.4, 0, 0, TAU);
    g.fill();
    if (kind === 'bee') {
      g.fillStyle = '#2a1e14';
      g.fillRect(-2, -2.3, 1.6, 4.6);
      g.fillRect(1, -2.2, 1.4, 4.4);
    }
    g.fillStyle = 'rgba(235,244,250,.75)';
    g.beginPath();
    g.ellipse(-1, -3 - f * 3, 2.4, 5 + (kind === 'dragonfly' ? 3 : 0), -0.4, 0, TAU);
    g.ellipse(1.6, -3 - f * 3, 2, 5 + (kind === 'dragonfly' ? 3 : 0), 0.3, 0, TAU);
    g.fill();
  }
  g.restore();
}
/** Things on the ground, foot at (0, 0): frog, hopper, vole, caterpillar, beetle, crab, lizard, snail, spider */
export function ground(g, x, y, s, dir, t, kind, hop = 0) {
  g.save();
  g.translate(x, y - hop);
  g.scale(s * dir, s);
  g.lineCap = 'round';
  const leg = (c, w, pts) => {
    g.strokeStyle = css(c);
    g.lineWidth = w;
    g.beginPath();
    for (const p of pts) {
      g.moveTo(p[0], p[1]);
      g.quadraticCurveTo(p[2], p[3], p[4], p[5]);
    }
    g.stroke();
  };
  const el = (c, ex, ey, a, b, r = 0) => {
    g.fillStyle = css(c);
    g.beginPath();
    g.ellipse(ex, ey, a, b, r, 0, TAU);
    g.fill();
  };
  if (kind === 'frog') {
    leg('#5f7f3a', 3, [[-5, -4, -13, -9, -7, 0], [5, -4, 8, -3, 7, 0]]);
    el('#76994a', 0, -6, 10, 5.4, -0.25);
    el('#cfd49a', 3, -4, 6, 2.6, -0.2);
    el('#8fb05a', 6, -10.5, 3, 3);
    el('#16140f', 6.8, -10.8, 1.3, 1.3);
  } else if (kind === 'hopper') {
    leg('#7f8a3a', 1.8, [[-2, -4, -10, -15, -12, 0], [4, -3, 6, -2, 6, 0]]);
    el('#a3ad4a', 0, -5, 10, 3, -0.1);
    el('#8c9640', 8, -6, 3.4, 3);
    leg('#6d7632', 0.8, [[9, -8, 14, -12, 17, -11]]);
    el('#1c1a10', 9, -6.6, 1, 1);
  } else if (kind === 'vole') {
    leg('#7a6352', 1.4, [[-10, -3, -16, -1, -20, -4]]);
    el('#8c7260', 0, -6, 11, 6.4);
    el('#9a8070', 9, -5.6, 5, 4.2, 0.2);
    el('#b89c8c', 6, -10, 2, 2);
    el('#14100e', 10.6, -6.6, 1, 1);
  } else if (kind === 'caterpillar') {
    for (let i = 0; i < 6; i++) {
      const yy = -4 - Math.abs(Math.sin(t * 3 + i * 0.9)) * 2.4;
      leg('#e8cf8a', 0.7, [[-10 + i * 4, yy, -11 + i * 4, yy - 6, -13 + i * 4, yy - 8], [-10 + i * 4, yy, -8 + i * 4, yy - 6, -7 + i * 4, yy - 9]]);
      el(i % 2 ? '#3a2c26' : '#b8622c', -10 + i * 4, yy, 3.2, 3.2);
    }
    el('#1f1714', 13, -4, 2.8, 2.8);
  } else if (kind === 'beetle') {
    leg('#1c1a22', 1.1, [[-4, -2, -8, -2, -8, 0], [0, -2, 0, -1, 0, 0], [4, -2, 8, -2, 8, 0]]);
    el('#2f3f5a', -1, -4, 7, 4);
    el('#20222c', 6, -3.6, 3, 2.8);
  } else if (kind === 'crab') {
    const w = Math.sin(t * 8);
    leg('#b8683c', 1.6, [[-6, -4, -13, -7, -13 + w, 0], [-4, -3, -9, -4, -8 - w, 0], [6, -4, 13, -7, 13 + w, 0], [4, -3, 9, -4, 8 - w, 0], [7, -6, 13, -13, 9, -13], [-7, -6, -13, -13, -9, -13]]);
    el('#cf7a48', 0, -5, 8.4, 4.8);
    el('#15120f', 2.6, -10, 1.1, 1.1);
    el('#15120f', -2.6, -10, 1.1, 1.1);
  } else if (kind === 'lizard') {
    leg('#a08a5a', 2.4, [[-8, -3, -18, -2, -24, -5]]);
    leg('#a08a5a', 1.5, [[-5, -3, -8, -4, -8, 0], [6, -3, 9, -4, 9, 0]]);
    el('#b39c68', 0, -4, 10, 3);
    el('#bda673', 11, -5, 4.4, 2.6, -0.2);
    el('#14110c', 12.4, -5.8, 0.9, 0.9);
  } else if (kind === 'snail') {
    el('#c9b48c', 2, -1.8, 8, 1.8);
    el('#9a6b44', -1, -5, 5, 4.6);
    leg('#6d4a30', 1, [[-3, -5, -1, -8, 1, -5]]);
    leg('#c9b48c', 0.9, [[8, -2, 10, -6, 11, -7]]);
  } else if (kind === 'spider') {
    leg('#3a302a', 0.9, [[-2, -4, -9, -10, -10, 0], [-1, -4, -5, -9, -5, 0], [2, -4, 9, -10, 10, 0], [1, -4, 5, -9, 5, 0]]);
    el('#5a4636', -1.4, -4.6, 3.6, 3.2);
    el('#43352a', 2.4, -4, 2, 1.9);
  }
  g.restore();
}

const Q = {
  redFox: { c: '#c4662e', b: '#f3ece0', leg: '#3a2620', tail: ['#c4662e', '#fbf6ec'], s: 1 },
  arcticFox: { c: '#8f8579', b: '#d9d0c0', leg: '#6b6259', tail: ['#8f8579', '#b8ad9c'], s: 0.9 },
  tibetanFox: { c: '#bf9560', b: '#d5d0c5', leg: '#8a6f50', tail: ['#a8a294', '#fbf6ec'], s: 1 },
  jackal: { c: '#b08c58', b: '#e4d2ac', leg: '#a37c4a', tail: ['#8a6f48', '#2c241d'], s: 1.1 },
  wolf: { c: '#8f8a80', b: '#d8d0c0', leg: '#a39a88', tail: ['#7d786f', '#4c4843'], s: 1.45 },
  dog: { c: '#a8793f', b: '#d9bd8c', leg: '#a8793f', tail: ['#a8793f', '#a8793f'], s: 1.25, thin: true },
  cat: { c: '#8a7f74', b: '#e2dbd0', leg: '#8a7f74', tail: ['#6b6158', '#3c3631'], s: 0.8, thin: true, short: true, stripes: '#4c443c' },
  fishingCat: { c: '#9a8f70', b: '#ded3b4', leg: '#9a8f70', tail: ['#8a7f60', '#3c3631'], s: 1.05, thin: true, short: true, stripes: '#3c362a' },
  genet: { c: '#b8a37c', b: '#dccdac', leg: '#6b5a44', tail: ['#b8a37c', '#33291f'], s: 0.85, thin: true, low: true, stripes: '#33291f' },
  marten: { c: '#6b4a34', b: '#efe2c4', leg: '#4a3324', tail: ['#5c3f2c', '#4a3324'], s: 0.75, low: true },
  weasel: { c: '#8f5a34', b: '#f3ead8', leg: '#8f5a34', tail: ['#8f5a34', '#2c1f18'], s: 0.6, low: true, thin: true },
  lion: { c: '#c99a56', b: '#e6cc98', leg: '#c08f4c', tail: ['#c08f4c', '#4a3020'], s: 2.1, thin: true, short: true },
  weka: { c: '#7a5636', b: '#a8825a', leg: '#9a5a44', tail: ['#4a3322', '#4a3322'], s: 0.7, low: true },
};
/** A four-legged hunter, feet at (0, 0). mode: 'walk' | 'creep' | 'run' */
export function beast(g, x, y, s, dir, t, id, mode = 'walk') {
  const q = Q[id] || Q.redFox;
  g.save();
  g.translate(x, y);
  g.scale(s * q.s * dir, s * q.s);
  const sp = mode === 'run' ? 13 : mode === 'creep' ? 3.4 : 6, st = mode === 'run' ? 15 : 7;
  const h = (q.low ? 16 : 26) * (mode === 'creep' ? 0.72 : 1);
  const limb = (px, ph, c) => {
    const a = Math.sin(t * sp + ph) * st, l = Math.max(0, Math.cos(t * sp + ph)) * 5;
    g.strokeStyle = css(c);
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(px, -h);
    g.lineTo(px + a * 0.3 - 2, -h * 0.48);
    g.lineTo(px + a, -l);
    g.lineTo(px + a + 3, -l);
    g.stroke();
  };
  limb(19, 1.6, shade(q.leg, -0.25));
  limb(-19, 4.6, shade(q.leg, -0.25));
  // tail
  const w = Math.sin(t * 2.4) * 5;
  g.lineCap = 'round';
  for (const [k, c, lw] of [[1, q.tail[1], q.thin ? 4 : 10], [0.72, q.tail[0], q.thin ? 4 : 11]]) {
    g.strokeStyle = css(c);
    g.lineWidth = lw;
    g.beginPath();
    g.moveTo(-26, -h - 5);
    g.quadraticCurveTo(-26 - 18 * k, -h + 3, -26 - 32 * k, -h + 4 + w * k);
    g.stroke();
  }
  g.fillStyle = css(q.c);
  g.beginPath();
  g.moveTo(-29, -h - 2);
  g.bezierCurveTo(-24, -h - 15, 6, -h - 11, 24, -h - 15);
  g.quadraticCurveTo(34, -h - 10, 28, -h + 3);
  g.bezierCurveTo(10, -h + 9, -8, -h + 1, -24, -h + 6);
  g.fill();
  g.fillStyle = css(q.b);
  g.beginPath();
  g.moveTo(30, -h - 6);
  g.quadraticCurveTo(28, -h + 6, 12, -h + 5);
  g.quadraticCurveTo(-4, -h + 1, -20, -h + 5);
  g.quadraticCurveTo(4, -h - 1, 30, -h - 6);
  g.fill();
  if (q.stripes) {
    g.fillStyle = css(q.stripes, 0.6);
    for (let i = 0; i < 9; i++) g.fillRect(-22 + i * 5, -h - 9 + hash(i, 2) * 5, 2.4, 5);
  }
  limb(23, 4.6, q.leg);
  limb(-22, 1.6, q.leg);
  const hx = 35, hy = -h - 14 + (mode === 'creep' ? 7 : 0);
  g.fillStyle = css(shade(q.c, -0.15));
  g.beginPath();
  g.moveTo(hx - 9, hy - 3);
  g.lineTo(hx - 8, hy - (q.short ? 13 : 18));
  g.lineTo(hx - 1, hy - 7);
  g.fill();
  g.fillStyle = css(q.c);
  g.beginPath();
  g.ellipse(hx - 2, hy, 10.5, 8.5, 0.1, 0, TAU);
  g.fill();
  g.beginPath();
  g.moveTo(hx - 3, hy - 7);
  g.lineTo(hx + (q.short ? 11 : 20), hy + 2);
  g.lineTo(hx + (q.short ? 10 : 18), hy + 5.6);
  g.lineTo(hx - 4, hy + 7.6);
  g.fill();
  g.fillStyle = css(q.b);
  g.beginPath();
  g.moveTo(hx + (q.short ? 10 : 18), hy + 4);
  g.lineTo(hx - 3, hy + 8);
  g.lineTo(hx + 1, hy + 2);
  g.fill();
  g.fillStyle = css(q.c);
  g.beginPath();
  g.moveTo(hx - 5, hy - 5);
  g.lineTo(hx - 3, hy - (q.short ? 14 : 20));
  g.lineTo(hx + 4, hy - 5);
  g.fill();
  g.fillStyle = '#181313';
  g.beginPath();
  g.arc(hx + (q.short ? 11 : 19.6), hy + 2.8, 1.8, 0, TAU);
  g.fill();
  g.fillStyle = '#f3c84a';
  g.beginPath();
  g.arc(hx + 3, hy - 1.6, 1.7, 0, TAU);
  g.fill();
  g.fillStyle = '#120f0f';
  g.beginPath();
  g.arc(hx + 3.4, hy - 1.6, 0.9, 0, TAU);
  g.fill();
  g.restore();
}
/** Hunters that wait in the water: seal, shark, caiman. up 0..1 is how far they have risen. */
export function lurker(g, x, y, s, dir, t, id, up) {
  g.save();
  g.translate(x, y);
  g.scale(s * dir, s);
  g.rotate(-up * (id === 'caiman' ? 0.5 : 0.95));
  const open = up * 0.5;
  const c = { seal: '#6d7681', shark: '#74828c', caiman: '#33372f' }[id] || '#6d7681';
  const len = id === 'caiman' ? 128 : 110, h = id === 'caiman' ? 15 : 27;
  g.fillStyle = css(c);
  g.beginPath();
  g.moveTo(len * 0.5, -3);
  g.bezierCurveTo(len * 0.3, -h, -len * 0.4, -h, -len * 0.95, 0);
  g.lineTo(-len * 1.1, -13 + Math.sin(t * 5) * 6);
  g.lineTo(-len, 7);
  g.bezierCurveTo(-len * 0.4, h * 0.85, len * 0.2, h * 0.7, len * 0.44, 6);
  g.fill();
  g.fillStyle = css(shade(c, 0.55), 0.8);
  g.beginPath();
  g.moveTo(len * 0.42, 6);
  g.bezierCurveTo(len * 0.1, h * 0.75, -len * 0.4, h * 0.8, -len * 0.8, 4);
  g.quadraticCurveTo(-len * 0.2, h * 0.3, len * 0.42, 6);
  g.fill();
  if (id === 'shark') {
    g.fillStyle = css(shade(c, -0.1));
    g.beginPath();
    g.moveTo(-4, -h * 0.7);
    g.lineTo(-26, -h * 1.7);
    g.lineTo(-34, -h * 0.6);
    g.fill();
  } else if (id === 'caiman') {
    g.fillStyle = css(shade(c, 0.12));
    for (let i = 0; i < 11; i++) {
      g.beginPath();
      g.moveTo(8 - i * 11, -10);
      g.lineTo(3 - i * 11, -18);
      g.lineTo(-2 - i * 11, -10);
      g.fill();
    }
  } else {
    g.fillStyle = css(shade(c, -0.3), 0.7);
    for (let i = 0; i < 12; i++) {
      g.beginPath();
      g.ellipse(24 - hash(i, 4) * 100, 4 - hash(i, 7) * 18, 3, 2, 0, 0, TAU);
      g.fill();
    }
  }
  // jaws
  const jl = id === 'caiman' ? 60 : 34;
  for (const k of [-1, 1]) {
    g.save();
    g.translate(len * 0.42, 1);
    g.rotate(k * open);
    g.fillStyle = css(shade(c, k < 0 ? 0 : 0.3));
    g.beginPath();
    g.moveTo(-10, k * 10);
    g.quadraticCurveTo(jl * 0.6, k * 11, jl, k * 2);
    g.lineTo(-6, 0);
    g.fill();
    g.fillStyle = '#fff';
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(5 + (i * jl) / 8, 0);
      g.lineTo(7 + (i * jl) / 8, -k * 4);
      g.lineTo(9 + (i * jl) / 8, 0);
      g.fill();
    }
    g.restore();
  }
  g.fillStyle = '#101010';
  g.beginPath();
  g.arc(len * 0.37, -8, 2.6, 0, TAU);
  g.fill();
  g.restore();
}
/** Nectar flowers, stem foot at (0, 0). Returns nothing; heads sit at FLOWER_HEADS[kind]. */
export const FLOWER = {
  jewelweed: { h: 120, c: '#ee8f2c', dot: '#b8401f', leaf: '#6fa04c' },
  cardinal: { h: 150, c: '#d3202c', dot: '#fbe9d8', leaf: '#5a8f46' },
  trumpet: { h: 170, c: '#e2561f', dot: '#f3b84a', leaf: '#4f8a40' },
  turkscap: { h: 130, c: '#dc2b32', dot: '#f6d45a', leaf: '#6fa04c' },
  tropical: { h: 180, c: '#e8362c', dot: '#f6d13a', leaf: '#3f8a4c' },
};
export function flower(g, x, y, kind, fill, t, seed) {
  const f = FLOWER[kind] || FLOWER.cardinal;
  g.save();
  g.translate(x, y);
  const sw = Math.sin(t * 1.3 + seed) * 5;
  g.strokeStyle = css(shade(f.leaf, -0.2));
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, 4);
  g.quadraticCurveTo(-6, -f.h * 0.5, sw, -f.h);
  g.stroke();
  for (let i = 0; i < 6; i++) {
    const k = 0.14 + i * 0.12, d = i % 2 ? 1 : -1;
    g.save();
    g.translate(sw * k * k - 3, -f.h * k);
    g.rotate(d * 0.9);
    g.fillStyle = css(shade(f.leaf, i % 3 === 0 ? 0.12 : -0.05));
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(-10, -20, 0, -40);
    g.quadraticCurveTo(10, -20, 0, 0);
    g.fill();
    g.restore();
  }
  for (let i = 0; i < 5; i++) {
    const d = i % 2 ? 1 : -1, yy = -f.h + i * 13, xx = sw * (1 - i * 0.12);
    g.save();
    g.translate(xx, yy);
    g.scale(d, 1);
    const c = mixFill(f.c, fill);
    g.fillStyle = css(shade(c, -0.12));
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(12, -7, 25, -10);
    g.lineTo(27, 6);
    g.quadraticCurveTo(12, 3, 0, 2);
    g.fill();
    g.fillStyle = css(c);
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.ellipse(27 + Math.cos(lerp(-1.4, 1.4, k / 3)) * 5, -2 + Math.sin(lerp(-1.4, 1.4, k / 3)) * 9, 6, 4.4, lerp(-1.2, 1.2, k / 3), 0, TAU);
      g.fill();
    }
    g.fillStyle = css(f.dot);
    g.beginPath();
    g.arc(26, -2, 2.6, 0, TAU);
    g.fill();
    g.restore();
  }
  g.restore();
}
const mixFill = (c, f) => shade(c, f > 0.5 ? 0 : 0.3 * (1 - f * 2));
