// Terrain, parallax layers, water and sky. Painted into cached chunks, lit per frame.
import { BIOMES } from '../data/biomes.js';
import { PLANTS, blob, dabs } from './plants.js';
import { clamp, lerp, smooth, hash, fbm, noise, rng, css, shade, mix, rgb, TAU } from '../util.js';

const CW = 1024; // chunk width in layer units
const makeCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
};

// ---------------------------------------------------------------- light
// time of day 0..1 (0 midnight, .5 noon). Each key: sky top, middle, horizon, grade, sun colour
const KEYS = [
  [0, '#0a1430', '#16264d', '#2b4168', '#7488c4', 0],
  [0.2, '#101d40', '#2b3b66', '#5c5f80', '#8394c6', 0],
  [0.25, '#2c4677', '#8a7f9c', '#f0b18c', '#d6c1cf', 1],
  [0.31, '#5c8fbd', '#c3c3c0', '#fbd9a8', '#ffeeda', 1],
  [0.4, null, null, null, '#ffffff', 1],
  [0.62, null, null, null, '#ffffff', 1],
  [0.7, '#4d86b4', '#c9b9a2', '#fbc987', '#ffe9cb', 1],
  [0.76, '#34487c', '#b06f7c', '#fb9a5c', '#f2bfae', 1],
  [0.82, '#1a2850', '#544a78', '#b0728a', '#9c93c4', 0],
  [0.88, '#0d1836', '#1d2f5a', '#3b4a76', '#7a8bc6', 0],
  [1, '#0a1430', '#16264d', '#2b4168', '#7488c4', 0],
];
export function light(tod, sky) {
  tod = ((tod % 1) + 1) % 1;
  let i = 0;
  while (i < KEYS.length - 2 && tod > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = smooth(a[0], b[0], tod);
  const c = (k) => mix(a[k] || sky[k - 1], b[k] || sky[k - 1], t);
  const night = clamp(1 - (smooth(0.21, 0.3, tod) - smooth(0.74, 0.84, tod)));
  return { top: c(1), mid: c(2), low: c(3), grade: c(4), night, tod };
}

let starTile, grain;
function stars() {
  if (starTile) return starTile;
  starTile = makeCanvas(900, 500);
  const g = starTile.getContext('2d'), r = rng(5);
  for (let i = 0; i < 260; i++) {
    const s = Math.pow(r(), 5) * 1.7 + 0.45;
    g.fillStyle = `rgba(${220 + r() * 35},${225 + r() * 25},255,${0.35 + r() * 0.65})`;
    g.beginPath();
    g.arc(r() * 900, r() * 500, s, 0, TAU);
    g.fill();
  }
  return starTile;
}
const clouds = [];
function cloudSprite(i) {
  if (clouds[i]) return clouds[i];
  const c = makeCanvas(460, 200), g = c.getContext('2d'), r = rng(i * 91 + 3);
  const n = 5 + ((r() * 4) | 0), w = 340;
  for (const [col, dy, k] of [['rgba(150,168,192,.5)', 12, 1], ['rgba(236,240,245,.78)', 0, 0.96], ['rgba(255,254,250,.95)', -8, 0.76]]) {
    const r2 = rng(i * 91 + 3);
    r2();
    g.fillStyle = col;
    g.beginPath();
    for (let j = 0; j < n; j++) {
      const t = j / (n - 1), x = 60 + t * w, s = (26 + r2() * 34) * (0.45 + Math.sin(t * Math.PI) * 0.85) * k;
      g.moveTo(x + s, 122 - s * 0.5 + dy);
      g.ellipse(x, 122 - s * 0.5 + dy, s * 1.25, s, 0, 0, TAU);
    }
    g.fill();
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(230, 128 + dy, 190 * k, 15, 0, 0, TAU);
    g.fill();
  }
  // Soft flat base
  g.globalCompositeOperation = 'destination-out';
  const gr = g.createLinearGradient(0, 118, 0, 150);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = gr;
  g.fillRect(0, 118, 460, 90);
  return (clouds[i] = c);
}

export function drawSky(g, V, L, t, o = {}) {
  const gr = g.createLinearGradient(0, 0, 0, V.h * 0.86);
  gr.addColorStop(0, css(L.top));
  gr.addColorStop(0.55, css(L.mid));
  gr.addColorStop(1, css(L.low));
  g.fillStyle = gr;
  g.fillRect(0, 0, V.w, V.h);
  if (L.night > 0.05) {
    g.globalAlpha = L.night * (1 - (o.cloud || 0) * 0.8);
    const s = stars();
    for (let x = -(((o.scroll || 0) * 0.01) % 900); x < V.w; x += 900) g.drawImage(s, x, 0);
    g.globalAlpha = 1;
  }
  // Sun and moon travel on an arc
  const a = (L.tod - 0.25) / 0.5;
  const hz = V.h * 0.72;
  if (a > -0.08 && a < 1.08 && !o.noSun) {
    const x = V.w * lerp(0.12, 0.88, a), y = hz - Math.sin(clamp(a, 0, 1) * Math.PI) * V.h * 0.56 + (a < 0 || a > 1 ? 40 : 0);
    const warm = 1 - Math.sin(clamp(a) * Math.PI);
    const c = mix('#fff8df', '#ffc27a', warm);
    const rad = g.createRadialGradient(x, y, 0, x, y, 330);
    rad.addColorStop(0, css(c, 0.75));
    rad.addColorStop(0.12, css(c, 0.4));
    rad.addColorStop(1, css(c, 0));
    g.fillStyle = rad;
    g.fillRect(x - 330, y - 330, 660, 660);
    g.fillStyle = css(shade(c, 0.3), 1 - (o.cloud || 0) * 0.7);
    g.beginPath();
    g.arc(x, y, 25, 0, TAU);
    g.fill();
  }
  if (L.night > 0.1) {
    const x = V.w * 0.76, y = V.h * 0.17;
    const rad = g.createRadialGradient(x, y, 0, x, y, 170);
    rad.addColorStop(0, css('#dfe8ff', 0.34 * L.night));
    rad.addColorStop(1, css('#dfe8ff', 0));
    g.fillStyle = rad;
    g.fillRect(x - 170, y - 170, 340, 340);
    g.fillStyle = css('#f1f3f4', L.night);
    g.beginPath();
    g.arc(x, y, 23, 0, TAU);
    g.fill();
    g.fillStyle = css('#cdd6e2', L.night * 0.7);
    g.beginPath();
    g.arc(x - 7, y - 5, 5, 0, TAU);
    g.arc(x + 7, y + 7, 7, 0, TAU);
    g.fill();
  }
  const n = 5 + Math.round((o.cloud || 0) * 9);
  for (let i = 0; i < n; i++) {
    const s = 0.5 + hash(i, 2) * 0.85, p = 0.03 + s * 0.05;
    const span = V.w + 760;
    let x = (hash(i, 4) * span - (o.scroll || 0) * p - t * 5 * s) % span;
    if (x < 0) x += span;
    g.globalAlpha = lerp(0.8, 0.2, L.night) * (0.6 + hash(i, 9) * 0.4);
    g.drawImage(cloudSprite(i % 6), x - 500, V.h * (0.04 + hash(i, 6) * 0.42) - (o.camY || 0) * p * 0.6, 460 * s, 200 * s);
  }
  g.globalAlpha = 1;
}

/** Final colour grade over everything: night and dusk tint, vignette, paper grain. */
export function grade(g, V, L, o = {}) {
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = css(mix(L.grade, '#8c93a0', (o.cloud || 0) * 0.45));
  g.fillRect(0, 0, V.w, V.h);
  g.globalCompositeOperation = 'source-over';
  const r = g.createRadialGradient(V.w / 2, V.h * 0.46, V.h * 0.45, V.w / 2, V.h * 0.5, V.w * 0.72);
  r.addColorStop(0, 'rgba(12,20,40,0)');
  r.addColorStop(1, 'rgba(12,20,40,.3)');
  g.fillStyle = r;
  g.fillRect(0, 0, V.w, V.h);
  if (!grain) {
    grain = makeCanvas(256, 256);
    const q = grain.getContext('2d'), d = q.createImageData(256, 256), rr = rng(8);
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i] = d.data[i + 1] = d.data[i + 2] = rr() < 0.5 ? 0 : 255;
      d.data[i + 3] = rr() * 8;
    }
    q.putImageData(d, 0, 0);
  }
  g.fillStyle = g.createPattern(grain, 'repeat');
  g.fillRect(0, 0, V.w, V.h);
}

// ---------------------------------------------------------------- far layers
const TOP = 620, LOW = 130;
function ridge(L, x, seed) {
  if (L.kind === 'mountains') {
    // Straight facets between scattered corner points read as rock.
    const at = (i) => {
      const v = (i + hash(i, seed) * 0.7) * 46, m = 1 - Math.abs(noise(v * L.f * 1.7, seed + 40));
      return [v, clamp(0.3 + fbm(v * L.f, seed, 3) * 0.62 + m * m * 0.42 + (hash(i, seed + 7) - 0.5) * 0.24, 0.02, 1.4)];
    };
    let i = Math.floor(x / 46);
    if (at(i)[0] > x) i--;
    const a = at(i), b = at(i + 1);
    return L.y - L.amp * lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])) + noise(x * 0.12, seed) * 2;
  }
  if (L.kind === 'dunes') {
    const w = 420, k = x + noise(x * 0.002, seed) * 160, t = (((k % w) + w) % w) / w;
    const a = 0.4 + hash(Math.floor(k / w), seed) * 0.6;
    return L.y - L.amp * a * (t < 0.72 ? smooth(0, 0.72, t) : 1 - smooth(0.72, 1, t)) - 6;
  }
  if (L.kind === 'cliffs') return L.y - L.amp * (0.7 + 0.3 * Math.round(fbm(x * 0.004, seed) * 4) * 0.5) - fbm(x * 0.05, seed + 3) * 5;
  return L.y - (L.amp || 10) * (0.5 + fbm(x * 0.0021, seed, 4) * 0.75);
}
function paintLayer(g, L, x0, seed) {
  const c = L.c, X = (x) => x - x0;
  const from = x0 - 100, to = x0 + CW + 100;
  const body = (yf, col, step = 6) => {
    g.fillStyle = css(col);
    g.beginPath();
    g.moveTo(X(from), LOW + 5);
    for (let x = from; x <= to; x += step) g.lineTo(X(x), yf(x));
    g.lineTo(X(to), LOW + 5);
    g.fill();
  };
  const each = (cell, fn) => {
    for (let i = Math.floor(from / cell) - 1; i <= to / cell + 1; i++) fn(i, rng((i * 7919 + seed * 131) >>> 0));
  };
  const y = (x) => ridge(L, x, seed);
  if (L.kind === 'sea') {
    g.fillStyle = css(c);
    g.fillRect(0, 0, CW, LOW + 5);
    for (const [col, n] of [[shade(c, 0.25), 60], [shade(c, -0.15), 60]]) {
      g.fillStyle = css(col, 0.55);
      each(CW, (i, r) => {
        for (let k = 0; k < n; k++) {
          const yy = 2 + Math.pow(r(), 1.6) * LOW, w = 12 + r() * 60 * (0.3 + yy / 60);
          g.fillRect(X(i * CW + r() * CW), yy, w, 0.8 + yy * 0.016);
        }
      });
    }
    g.fillStyle = css(shade(c, 0.35), 0.8);
    g.fillRect(0, 0, CW, 1.2);
    return;
  }
  if (L.kind === 'ice') {
    each(L.big ? 330 : 240, (i, r) => {
      if (r() < 0.25) return;
      const w = (L.big ? 90 : 50) + r() * 110, h = (L.big ? 26 : 12) + r() * (L.big ? 70 : 30), x = X(i * (L.big ? 330 : 240) + r() * 200);
      g.fillStyle = css(shade(c, -0.22));
      g.beginPath();
      g.moveTo(x - w, 3);
      g.lineTo(x - w * 0.86, -h * 0.8);
      g.lineTo(x - w * 0.3, -h);
      g.lineTo(x + w * 0.6, -h * 0.9);
      g.lineTo(x + w, 3);
      g.fill();
      g.fillStyle = css(c);
      g.beginPath();
      g.moveTo(x - w * 0.86, -h * 0.8);
      g.lineTo(x - w * 0.3, -h);
      g.lineTo(x + w * 0.6, -h * 0.9);
      g.lineTo(x + w * 0.3, -h * 0.62);
      g.lineTo(x - w * 0.5, -h * 0.5);
      g.lineTo(x - w * 0.62, 1);
      g.lineTo(x - w, 3);
      g.fill();
    });
    return;
  }
  if (L.kind === 'flats') {
    g.fillStyle = css(c);
    g.fillRect(0, L.y, CW, LOW);
    each(260, (i, r) => {
      for (let k = 0; k < 5; k++) {
        const yy = L.y + 3 + Math.pow(r(), 1.5) * 90, w = 60 + r() * 220;
        g.fillStyle = css(k % 2 ? shade(c, -0.12) : mix(c, '#cfe3ea', 0.65), 0.7);
        g.beginPath();
        g.ellipse(X(i * 260 + r() * 260), yy, w, 1.4 + yy * 0.05, 0, 0, TAU);
        g.fill();
      }
    });
    return;
  }
  body(y, c, L.kind === 'mountains' ? 4 : 6);
  if (L.kind === 'mountains') {
    for (let x = Math.floor(from / 5) * 5; x < to; x += 5) {
      const a = y(x), b = y(x + 5), s = y(x + 3) - y(x - 2) > 0 ? 1.6 : -1.6, len = 16 + (0.5 + noise(x * 0.05, seed + 2) * 0.5) * L.amp * 0.5;
      const h = (L.y - a) / L.amp;
      const light_ = s < 0;
      g.fillStyle = css(shade(c, light_ ? 0.15 : -0.17), 0.5);
      g.beginPath();
      g.moveTo(X(x), a);
      g.lineTo(X(x + 5), b);
      g.lineTo(X(x + 5 + s * 1.4), b + len);
      g.lineTo(X(x + s * 1.4), a + len);
      g.fill();
      if (h > L.snow) {
        const d = (h - L.snow) * L.amp * (0.6 + noise(x * 0.09, seed + 9) * 0.45) + 3;
        g.fillStyle = css(light_ ? '#fbfcfc' : '#c3d3e2', 0.95);
        g.beginPath();
        g.moveTo(X(x) - 0.4, a - 0.6);
        g.lineTo(X(x + 5) + 0.4, b - 0.6);
        g.lineTo(X(x + 5 + s * 0.6), b + d);
        g.lineTo(X(x + s * 0.6), a + d);
        g.fill();
      }
    }
  } else if (L.kind === 'dunes') {
    for (let x = Math.floor(from / 4) * 4; x < to; x += 4) {
      const a = y(x), s = y(x + 4) - a;
      g.fillStyle = css(shade(c, s > 0.35 ? -0.22 : 0.09), 0.6);
      g.fillRect(X(x), a, 4.3, s > 0.35 ? 60 : 16);
    }
    if (L.grass) each(70, (i, r) => {
      const x = i * 70 + r() * 70;
      dabs(g, r, X(x), y(x) - 2, 22, 5, 9, L.grass, 4);
    });
  } else if (L.kind === 'cliffs') {
    for (let k = 1; k < 9; k++) {
      g.strokeStyle = css(shade(c, k % 2 ? -0.16 : 0.14), 0.7);
      g.lineWidth = 3 + hash(k, seed) * 5;
      g.beginPath();
      for (let x = from; x <= to; x += 16) {
        const yy = lerp(y(x), 40, k / 9) + noise(x * 0.02, seed + k) * 3;
        x === from ? g.moveTo(X(x), yy) : g.lineTo(X(x), yy);
      }
      g.stroke();
    }
  } else {
    // Rolling ground: soft light bands, then what grows on it
    for (let k = 1; k < 5; k++) {
      g.fillStyle = css(shade(c, k % 2 ? 0.08 : -0.07), 0.5);
      g.beginPath();
      g.moveTo(X(from), LOW + 5);
      for (let x = from; x <= to; x += 12) g.lineTo(X(x), lerp(y(x), 60, k * 0.17) + noise(x * 0.006, seed + k * 5) * 12);
      g.lineTo(X(to), LOW + 5);
      g.fill();
    }
    if (L.dots) each(34, (i, r) => {
      const x = i * 34 + r() * 34, yy = y(x) + r() * 60;
      dabs(g, r, X(x), yy, 16, 4, 5, shade(L.dots, r() * 0.2 - 0.1), 4 + r() * 3);
    });
    if (L.kind === 'fields') each(150, (i, r) => {
      const x = i * 150, w = 120 + r() * 120, yy = y(x + w / 2) + 10 + r() * 46;
      g.fillStyle = css(mix(c, ['#d8c35a', '#8fa84c', '#c9a35c', '#a8b860'][(r() * 4) | 0], 0.55), 0.8);
      g.beginPath();
      g.moveTo(X(x), yy + 4);
      g.lineTo(X(x + w * 0.2), yy - 5);
      g.lineTo(X(x + w), yy - 3);
      g.lineTo(X(x + w * 0.9), yy + 8);
      g.fill();
      if (r() < 0.6) dabs(g, r, X(x + w * 0.5), yy - 6, w * 0.4, 3, 9, shade(c, -0.3), 5);
    });
    if (L.kind === 'forest') {
      const kinds = L.tree;
      each(kinds === 'round' ? 34 : 26, (i, r) => {
        const x = i * (kinds === 'round' ? 34 : 26) + r() * 20, yy = y(x) + 3, s = 0.7 + r() * 0.6;
        const col = L.autumn ? mix(c, ['#c8702c', '#d8a03c', '#8f8a40'][(r() * 3) | 0], 0.6) : shade(c, r() * 0.24 - 0.12);
        const kind = kinds === 'mixed' ? (r() < 0.45 ? 'pine' : 'round') : kinds;
        if (kind === 'pine') {
          g.fillStyle = css(shade(col, -0.1));
          for (let k = 0; k < 4; k++) {
            const w = (15 - k * 3.4) * s, b = yy - k * 12 * s;
            g.beginPath();
            g.moveTo(X(x) - w, b);
            g.lineTo(X(x), b - 21 * s);
            g.lineTo(X(x) + w, b);
            g.fill();
          }
        } else if (kind === 'palm' && r() < 0.4) {
          g.strokeStyle = css(shade(col, -0.2));
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(X(x), yy);
          g.lineTo(X(x) + 4, yy - 46 * s);
          for (let k = 0; k < 7; k++) {
            const a = lerp(-0.2, Math.PI + 0.2, k / 6);
            g.moveTo(X(x) + 4, yy - 46 * s);
            g.quadraticCurveTo(X(x) + 4 + Math.cos(a) * 11, yy - 46 * s - Math.sin(a) * 9 - 5, X(x) + 4 + Math.cos(a) * 20, yy - 40 * s - Math.sin(a) * 9);
          }
          g.stroke();
        } else blob(g, r, X(x), yy - 14 * s, 23 * s, 19 * s, col);
      });
    }
    if (L.kind === 'reedband') each(9, (i, r) => {
      const x = i * 9 + r() * 9, h = 18 + r() * 26;
      g.strokeStyle = css(shade(c, r() * 0.4 - 0.2));
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(X(x), y(x) + 14);
      g.lineTo(X(x) + 4, y(x) - h);
      g.stroke();
    });
    if (L.kind === 'savannaline') {
      each(7, (i, r) => {
        const x = i * 7 + r() * 7;
        g.strokeStyle = css(shade(c, r() * 0.3 - 0.15));
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(X(x), y(x) + 5);
        g.lineTo(X(x) + 3, y(x) - 4 - r() * 6);
        g.stroke();
      });
      each(L.near ? 190 : 120, (i, r) => {
        if (r() < 0.3) return;
        const cell = L.near ? 190 : 120, x = i * cell + r() * cell, s = (L.near ? 0.42 : 0.24) * (0.8 + r() * 0.5);
        g.save();
        g.translate(X(x), y(x) + 4);
        g.scale(s, s);
        PLANTS[L.round ? 'oak' : r() < 0.85 ? 'acacia' : 'baobab'](g, r, L.round ? '#6f8248' : undefined);
        g.restore();
      });
    }
    if (L.kind === 'village') {
      each(L.dense ? 46 : 130, (i, r) => {
        const cell = L.dense ? 46 : 130, x = i * cell + r() * cell * 0.6, n = L.dense ? 1 : 1 + ((r() * 3) | 0);
        for (let k = 0; k < n; k++) {
          const w = 13 + r() * 9, h = 14 + r() * (L.dense ? 26 : 10), xx = X(x + k * 30), yy = y(x) + 6 + r() * (L.dense ? 34 : 6);
          const wall = shade(c, r() * 0.2 - 0.05);
          g.fillStyle = css(wall);
          g.fillRect(xx - w, yy - h, w * 2, h + 6);
          g.fillStyle = css(shade(wall, -0.18));
          g.fillRect(xx + w * 0.3, yy - h, w * 0.7, h + 6);
          g.fillStyle = css(mix('#b0604a', c, r() * 0.35));
          g.beginPath();
          g.moveTo(xx - w - 3, yy - h + 1);
          g.lineTo(xx - w * 0.5, yy - h - 10);
          g.lineTo(xx + w * 0.5, yy - h - 10);
          g.lineTo(xx + w + 3, yy - h + 1);
          g.fill();
          g.fillStyle = 'rgba(60,70,80,.6)';
          for (let q = 0; q < 3; q++) g.fillRect(xx - w * 0.6 + q * w * 0.5, yy - h + 6, 3, 5);
        }
        if (r() < (L.dense ? 0.07 : 0.3)) {
          g.fillStyle = css(shade(c, 0.1));
          g.fillRect(X(x) - 5, y(x) - 66, 10, 74);
          g.fillStyle = '#7f5a50';
          g.beginPath();
          g.moveTo(X(x) - 7, y(x) - 65);
          g.lineTo(X(x), y(x) - 94);
          g.lineTo(X(x) + 7, y(x) - 65);
          g.fill();
        }
        if (r() < 0.7) blob(g, r, X(x + 60), y(x + 60) - 3, 17, 15, '#76905a');
      });
    }
  }
}

// ---------------------------------------------------------------- the land itself
const PT = 760, PB = 330; // play-layer chunk extents above and below sea level

export class Land {
  constructor(biome, o = {}) {
    this.id = biome;
    this.b = BIOMES[biome];
    this.seed = o.seed ?? 1;
    this.w = o.width ?? 6400;
    this.shape = o.shape ?? this.b.shape;
    this.endless = !!o.endless;
    this.cache = new Map();
    this.props = [];
    this.perches = [];
    this.floats = [];
    this.scale = 1;
    if (!this.endless) this.place(0, this.w);
  }

  /** Surface height at x. Negative is above sea level, positive is under water. */
  ground(x) {
    const s = this.seed, w = this.w;
    const n = fbm(x * 0.0016, s, 3), fine = fbm(x * 0.011, s + 9, 2) * 9;
    const land = -70 - n * 74 + fine;
    if (this.endless) {
      if (this.shape === 'sea') return 420;
      if (this.id === 'highpass') return -160 - Math.abs(fbm(x * 0.0009, s, 4)) * 700;
      return this.shape === 'flat' ? -8 + n * 34 : land + smooth(0.1, 0.5, noise(x * 0.0007, s + 3)) * 200 * (this.shape === 'dry' ? 0 : 1);
    }
    const u = x / w;
    const edge = (smooth(0.06, 0, u) + smooth(0.94, 1, u)) * 130; // land rises at the ends of the area
    const bed = 170 + fbm(x * 0.004, s + 4, 2) * 60;
    const wet = (a, b, soft = 0.045) => smooth(a - soft, a + soft, u) * (1 - smooth(b - soft, b + soft, u));
    switch (this.shape) {
      case 'sea': return 430 + n * 60;
      case 'coast': return lerp(land - edge * (u < 0.5 ? 1 : 0), bed * 1.6, smooth(0.52, 0.62, u));
      case 'lake': return lerp(land - edge, bed, wet(0.44, 0.76));
      case 'river': return lerp(land - edge, bed * 0.72, Math.max(wet(0.36, 0.48, 0.03), wet(0.72, 0.84, 0.03)));
      case 'pond': return lerp(land - edge, bed * 0.5, Math.max(wet(0.3, 0.37, 0.02), wet(0.7, 0.8, 0.02)));
      case 'strait': return lerp(land - edge * 1.4, bed * 1.6, wet(0.36, 0.66, 0.03));
      case 'island': return lerp(bed * 1.5, land * 0.8, wet(0.28, 0.7, 0.05));
      case 'flat': return lerp(-16 + fbm(x * 0.003, s, 3) * 34 - edge * 0.8, bed * 0.7, wet(0.62, 0.86, 0.03));
      default: return land - edge;
    }
  }

  place(x0, x1) {
    const r = rng(this.seed * 977 + 5);
    let last = {};
    for (const [kind, per, color] of this.b.plants) {
      const n = Math.round((per * (x1 - x0)) / 1000);
      for (let i = 0; i < n; i++) {
        const x = x0 + ((i + r()) / n) * (x1 - x0);
        const y = this.ground(x);
        const wetKind = kind === 'reeds' || kind === 'mangrove' || kind === 'post' || kind === 'stack';
        if (y > (wetKind ? 46 : -10)) continue;
        if (kind === 'reeds' && y < -52 && r() < 0.75) continue;
        const big = PLANTS_BIG.has(kind);
        if (big && Math.abs(x - (last.big ?? -999)) < 130) continue;
        if (big) last.big = x;
        const slope = Math.abs(this.ground(x + 30) - this.ground(x - 30));
        if (big && slope > 46) continue;
        this.add(kind, x, y, big ? 0.85 + r() * 0.35 : 0.8 + r() * 0.5, color, (r() * 1e9) | 0);
      }
    }
    this.props.sort((a, b) => (PLANTS_BIG.has(b.kind) ? 1 : 0) - (PLANTS_BIG.has(a.kind) ? 1 : 0) || a.x - b.x);
    if (this.b.float) for (const [kind, per] of this.b.float) {
      const n = Math.max(1, Math.round((per * (x1 - x0)) / 1000));
      for (let i = 0; i < n; i++) {
        const x = x0 + ((i + 0.2 + r() * 0.6) / n) * (x1 - x0), seed = (r() * 1e9) | 0;
        const c = makeCanvas(620, 420), g = c.getContext('2d');
        g.translate(310, 330);
        const p = PLANTS[kind](g, rng(seed));
        const f = { kind, x, canvas: c, ph: r() * 9, perches: [] };
        for (const [px, py, pw] of p) {
          const q = { x: x + px, y: py, w: pw, float: f, base: py };
          this.perches.push(q);
          f.perches.push(q);
        }
        this.floats.push(f);
      }
    }
  }
  add(kind, x, y, s, color, seed) {
    // Run the painter on a scratch context to learn where a bird can perch.
    scratch ??= makeCanvas(4, 4).getContext('2d');
    const p = PLANTS[kind](scratch, rng(seed), color);
    const prop = { kind, x, y: y + 3, s, color, seed };
    this.props.push(prop);
    for (const [px, py, pw] of p) this.perches.push({ x: x + px * s, y: y + 3 + py * s, w: pw * s, prop });
    return prop;
  }

  chunk(key, paint, w, h) {
    let c = this.cache.get(key);
    if (!c) {
      c = makeCanvas(w * this.scale, h * this.scale);
      const g = c.getContext('2d');
      g.scale(this.scale, this.scale);
      paint(g);
      this.cache.set(key, c);
      if (this.cache.size > 34) this.cache.delete(this.cache.keys().next().value);
    } else {
      this.cache.delete(key);
      this.cache.set(key, c);
    }
    return c;
  }

  /** Far layers and land, drawn on a transparent canvas so that haze touches only the land. */
  drawFar(g, V, cam, L, o = {}) {
    const hz = V.h * 0.64;
    this.b.layers.forEach((l, i) => {
      const p = l.p, z = lerp(1, cam.z, p);
      const oy = hz + (-cam.y - 120) * p * 0.62 * z + (o.drop || 0) * p;
      const ox = cam.x * p;
      const k0 = Math.floor((ox - V.w / 2 / z) / CW), k1 = Math.floor((ox + V.w / 2 / z) / CW);
      for (let k = k0; k <= k1; k++) {
        const c = this.chunk(`f${i}:${k}`, (q) => {
          q.translate(0, TOP);
          paintLayer(q, l, k * CW, this.seed + i * 31);
        }, CW, TOP + LOW);
        g.drawImage(c, (k * CW - ox) * z + V.w / 2, oy - TOP * z, CW * z + 1, (TOP + LOW) * z);
      }
      const by = oy + LOW * z - 1;
      if (by < V.h && l.kind !== 'ice') {
        g.fillStyle = css(shade(l.c, l.kind === 'sea' ? -0.12 : -0.05));
        g.fillRect(0, by, V.w, V.h - by);
      }
      // Haze gathers over each layer, so the farthest get the most.
      g.globalCompositeOperation = 'source-atop';
      const hg = g.createLinearGradient(0, oy - 170 * z, 0, oy + 150);
      const a = (0.3 - p * 0.32) * (this.b.mist ? 1.7 : 1) + (o.haze || 0) * (0.65 - p * 0.5);
      hg.addColorStop(0, css(L.mid, clamp(a * 0.6)));
      hg.addColorStop(0.55, css(L.low, clamp(a * 1.35)));
      hg.addColorStop(1, css(L.low, clamp(a * 0.25)));
      g.fillStyle = hg;
      g.fillRect(0, 0, V.w, V.h);
      g.globalCompositeOperation = 'source-over';
    });
  }

  drawLand(g, V, cam) {
    if (this.shape === 'sea') return this.bed(g, V, cam);
    const z = cam.z, l = cam.x - V.w / 2 / z, r = cam.x + V.w / 2 / z;
    const hw = CW;
    for (let k = Math.floor(l / hw); k <= Math.floor(r / hw); k++) {
      const c = this.chunk(`p:${k}`, (q) => this.paintPlay(q, k * hw), hw, PT + PB);
      g.drawImage(c, (k * hw - cam.x) * z + V.w / 2, (-PT - cam.y) * z + V.h / 2, hw * z + 0.8, (PT + PB) * z);
    }
    const by = (PB - cam.y) * z + V.h / 2 - 1;
    if (by < V.h) {
      g.fillStyle = css(shade(this.b.ground[2], -0.12));
      g.fillRect(0, by, V.w, V.h - by);
    }
  }
  bed(g, V, cam) {
    const z = cam.z, y = (430 - cam.y) * z + V.h / 2;
    g.fillStyle = css(this.b.ground[0]);
    if (y < V.h) g.fillRect(0, y, V.w, V.h - y);
  }

  paintPlay(g, x0) {
    const B = this.b, [cTop, cMid, cLow] = B.ground;
    g.translate(-x0, PT);
    const x1 = x0 + CW;
    const plants = this.endless ? this.scatter(x0 - 200, x1 + 200) : this.props;
    const near = (p) => p.x > x0 - 220 && p.x < x1 + 220;
    const drawProp = (p) => {
      g.save();
      g.translate(p.x, p.y);
      g.scale(p.s, p.s);
      PLANTS[p.kind](g, rng(p.seed), p.color);
      g.restore();
    };
    for (const p of plants) if (near(p) && PLANTS_BIG.has(p.kind)) drawProp(p);
    const path = (dy, amp = 0, seed = 0) => {
      g.beginPath();
      g.moveTo(x0 - 10, PB + 5);
      for (let x = x0 - 10; x <= x1 + 10; x += 8) g.lineTo(x, this.ground(x) + dy + (amp ? fbm(x * 0.005, seed, 3) * amp : 0));
      g.lineTo(x1 + 10, PB + 5);
      g.closePath();
    };
    path(0);
    const gr = g.createLinearGradient(0, -260, 0, PB);
    gr.addColorStop(0, css(shade(cTop, -0.05)));
    gr.addColorStop(1, css(shade(cTop, -0.12)));
    g.fillStyle = gr;
    g.fill();
    g.save();
    path(0);
    g.clip();
    path(17, 12, this.seed + 1);
    g.fillStyle = css(mix(cTop, cMid, 0.55));
    g.fill();
    path(42, 24, this.seed + 2);
    g.fillStyle = css(cMid);
    g.fill();
    path(100, 44, this.seed + 3);
    g.fillStyle = css(cLow);
    g.fill();
    path(180, 50, this.seed + 4);
    g.fillStyle = css(shade(cLow, -0.2));
    g.fill();
    const r = rng(x0 + this.seed * 13);
    for (let i = 0; i < 150; i++) {
      const x = x0 + r() * CW, d = 30 + r() * 190, y = this.ground(x) + d;
      g.fillStyle = css(shade(d > 100 ? cLow : cMid, r() * 0.4 - 0.2), 0.7);
      g.beginPath();
      g.ellipse(x, y, 3 + r() * 9, 2 + r() * 4, r() - 0.5, 0, TAU);
      g.fill();
    }
    if (B.wet) for (let i = 0; i < 16; i++) {
      const x = x0 + r() * CW, y = this.ground(x) + 5 + r() * 9;
      g.fillStyle = css('#dfeaea', 0.42);
      g.beginPath();
      g.ellipse(x, y, 24 + r() * 60, 1.8 + r() * 2, 0, 0, TAU);
      g.fill();
    }
    g.restore();
    // Sunlit rim
    g.strokeStyle = css(shade(cTop, 0.3), 0.75);
    g.lineWidth = 2.4;
    g.beginPath();
    for (let x = x0 - 10; x <= x1 + 10; x += 8) g.lineTo(x, this.ground(x) + 0.8);
    g.stroke();
    if (!B.wet) {
      g.lineWidth = 1.5;
      g.lineCap = 'round';
      for (const k of [-0.14, 0.05, 0.22]) {
        g.strokeStyle = css(shade(cTop, k));
        g.beginPath();
        for (let i = 0; i < 90; i++) {
          const x = x0 + r() * CW, y = this.ground(x);
          if (y > -6) continue;
          const h = 4 + r() * 9;
          g.moveTo(x, y + 3);
          g.lineTo(x + r() * 5 - 1, y - h);
        }
        g.stroke();
      }
    }
    for (const p of plants) if (near(p) && !PLANTS_BIG.has(p.kind)) drawProp(p);
  }

  /** Plants for endless land (migration flights): decided cell by cell. */
  scatter(a, b) {
    const out = [];
    this.b.plants.forEach(([kind, per, color], j) => {
      const cell = 1000 / per;
      for (let i = Math.floor(a / cell); i <= b / cell; i++) {
        const x = (i + hash(i, this.seed + j * 7)) * cell, y = this.ground(x);
        if (y > -10) continue;
        out.push({ kind, x, y: y + 3, s: 0.8 + hash(i, j + 50) * 0.4, color, seed: (hash(i, j + 99) * 1e9) | 0 });
      }
    });
    return out.sort((p, q) => (PLANTS_BIG.has(q.kind) ? 1 : 0) - (PLANTS_BIG.has(p.kind) ? 1 : 0));
  }

  wave(x, t) {
    const s = this.b.swell ?? (this.shape === 'sea' ? 1 : 0.35);
    return (Math.sin(x * 0.011 + t * 0.9) * 5 + Math.sin(x * 0.027 - t * 1.4) * 2.6 + Math.sin(x * 0.0042 + t * 0.5) * 9) * s;
  }

  drawFloats(g, t) {
    for (const f of this.floats) {
      const y = this.wave(f.x, t);
      for (const p of f.perches) p.y = p.base + y;
      g.save();
      g.translate(f.x, y);
      g.rotate(Math.sin(t * 0.8 + f.ph) * 0.03);
      g.drawImage(f.canvas, -310, -330);
      g.restore();
    }
  }

  /** Water, in world coordinates. Draw after what swims and before what flies. */
  drawWater(g, V, cam, L, t) {
    const z = cam.z, l = cam.x - V.w / 2 / z - 20, r = cam.x + V.w / 2 / z + 20, bot = cam.y + V.h / 2 / z + 20;
    if (bot < -20) return;
    const c = mix(this.b.water, L.low, 0.12);
    const spans = [];
    if (this.shape === 'sea') spans.push([l, r]);
    else {
      let s = null;
      for (let x = Math.floor(l / 16) * 16; x <= r + 16; x += 16) {
        const wet = this.ground(x) > -2;
        if (wet && s === null) s = x - 12;
        if (!wet && s !== null) {
          spans.push([s, x + 4]);
          s = null;
        }
      }
      if (s !== null) spans.push([s, r]);
    }
    for (const [a, b] of spans) {
      const deep = this.shape === 'sea';
      const edge = (k) => {
        for (let x = a; x < b; x += 14) g.lineTo(x, this.wave(x, t) * k + 1);
        g.lineTo(b, this.wave(b, t) * k + 1);
      };
      g.beginPath();
      edge(1);
      if (deep) {
        g.lineTo(b, bot);
        g.lineTo(a, bot);
      } else for (let x = b; x >= a; x -= 14) g.lineTo(x, Math.min(this.ground(x) + 7, 420));
      g.closePath();
      const gr = g.createLinearGradient(0, -10, 0, 380);
      gr.addColorStop(0, css(shade(c, 0.12), 0.6));
      gr.addColorStop(0.25, css(c, 0.74));
      gr.addColorStop(1, css(shade(c, -0.5), 0.95));
      g.fillStyle = gr;
      g.fill();
      // Surface: light edge, then broken glints
      g.strokeStyle = css(mix(L.low, '#ffffff', 0.55), 0.85);
      g.lineWidth = 2;
      g.beginPath();
      edge(1);
      g.stroke();
      g.strokeStyle = css(mix(L.low, '#ffffff', 0.4), 0.34);
      g.lineWidth = 1.6;
      g.beginPath();
      for (let i = Math.floor(a / 46); i < b / 46; i++) {
        const d = 7 + hash(i, 3) * 46, w = 12 + hash(i, 5) * 34, x = i * 46 + Math.sin(t * 0.7 + i) * 9;
        if (x < a + 8 || x + w > b - 8) continue;
        const y = this.wave(x, t) * 0.8 + d;
        if (!deep && this.ground(x) < y + 4) continue;
        g.moveTo(x, y);
        g.quadraticCurveTo(x + w / 2, y - 3, x + w, y);
      }
      g.stroke();
    }
  }
}
let scratch;
const PLANTS_BIG = new Set(['spruce', 'pine', 'oak', 'maple', 'birch', 'poplar', 'willow', 'olive', 'holmoak', 'argan', 'acacia', 'baobab', 'palm', 'mangrove', 'kapok', 'stack', 'platform', 'house', 'tower', 'pylon', 'cactus', 'termite', 'fence', 'reeds', 'burrow']);
export { makeCanvas, rgb };
