// Trees, plants and ground objects, painted once into cached chunks.
// Every painter draws with its foot at (0, 0), y up is negative, r is a random function.
import { css, shade, mix, lerp, TAU } from '../util.js';

export function dabs(g, r, cx, cy, rx, ry, n, color, size, flat = 0.6, a = 1) {
  g.fillStyle = css(color, a);
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const t = r() * TAU, k = Math.sqrt(r());
    const x = cx + Math.cos(t) * rx * k, y = cy + Math.sin(t) * ry * k, s = size * (0.6 + r() * 0.8);
    g.moveTo(x + s, y);
    g.ellipse(x, y, s, s * flat, r() * 0.8 - 0.4, 0, TAU);
  }
  g.fill();
}
function blob(g, r, cx, cy, rx, ry, c) {
  // A leafy mass: dark underside, body, sunlit upper left
  const d = Math.max(3, (rx + ry) * 0.12);
  g.fillStyle = css(shade(c, -0.25));
  g.beginPath();
  g.ellipse(cx, cy, rx * 0.95, ry * 0.92, 0, 0, TAU);
  g.fill();
  const n = Math.round(12 + rx * 0.45);
  dabs(g, r, cx, cy + ry * 0.2, rx, ry * 0.85, n, shade(c, -0.25), d);
  dabs(g, r, cx - rx * 0.04, cy - ry * 0.1, rx * 0.95, ry * 0.85, n, c, d);
  dabs(g, r, cx - rx * 0.16, cy - ry * 0.32, rx * 0.72, ry * 0.52, n, shade(c, 0.13), d * 0.8);
  dabs(g, r, cx - rx * 0.24, cy - ry * 0.5, rx * 0.5, ry * 0.32, n * 0.7, shade(c, 0.28), d * 0.6);
}
function trunk(g, x0, y0, x1, y1, w0, w1, c) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  g.fillStyle = css(c);
  g.beginPath();
  g.moveTo(x0 - nx * w0, y0 - ny * w0);
  g.quadraticCurveTo((x0 + x1) / 2 - nx * w1 * 1.2, (y0 + y1) / 2 - ny * w1 * 1.2, x1 - nx * w1, y1 - ny * w1);
  g.lineTo(x1 + nx * w1, y1 + ny * w1);
  g.quadraticCurveTo((x0 + x1) / 2 + nx * w1 * 1.2, (y0 + y1) / 2 + ny * w1 * 1.2, x0 + nx * w0, y0 + ny * w0);
  g.fill();
  g.strokeStyle = css(shade(c, 0.22), 0.6);
  g.lineWidth = Math.max(0.6, w1 * 0.35);
  g.beginPath();
  g.moveTo(x0 + nx * w0 * 0.5, y0 + ny * w0 * 0.5);
  g.lineTo(x1 + nx * w1 * 0.5, y1 + ny * w1 * 0.5);
  g.stroke();
}
function blades(g, r, n, w, h, colors, lean = 0.2, lw = 1.4) {
  for (const c of colors) {
    g.strokeStyle = css(c);
    g.lineWidth = lw;
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < n / colors.length; i++) {
      const x = (r() - 0.5) * w, hh = h * (0.5 + r() * 0.6), l = (r() - 0.5 + lean) * hh * 0.5;
      g.moveTo(x, 2);
      g.quadraticCurveTo(x + l * 0.2, -hh * 0.6, x + l, -hh);
    }
    g.stroke();
  }
}

export const PLANTS = {
  spruce(g, r, c = '#2f5a48') {
    const h = 300 + r() * 60, w = 62;
    trunk(g, 0, 4, 0, -h, 6, 1.5, '#5a4536');
    for (let i = 0; i < 15; i++) {
      const t = i / 14, y = lerp(-26, -h + 8, t), ww = lerp(w, 5, Math.pow(t, 0.85)) * (0.86 + r() * 0.24);
      for (const s of [-1, 1]) {
        g.fillStyle = css(shade(c, s < 0 ? 0.08 + t * 0.12 : -0.14 + t * 0.08));
        g.beginPath();
        g.moveTo(0, y - 24);
        g.quadraticCurveTo(s * ww * 0.5, y - 8, s * ww, y + 9 + r() * 5);
        g.quadraticCurveTo(s * ww * 0.6, y + 5, s * ww * 0.42, y + 10);
        g.quadraticCurveTo(s * ww * 0.25, y + 3, 0, y + 6);
        g.fill();
      }
    }
    return [[-34, -118, 40], [0, -h - 2, 24]];
  },
  pine(g, r, c = '#4d7350') {
    const h = 270 + r() * 60, b = r() * 24 - 12;
    trunk(g, 0, 4, b, -h, 11, 4, '#8a5a40');
    trunk(g, b * 0.6, -h * 0.62, 64, -h * 0.78, 5, 2, '#8a5a40');
    trunk(g, b * 0.6, -h * 0.7, -58, -h * 0.88, 5, 2, '#8a5a40');
    blob(g, r, 66, -h * 0.82, 40, 17, c);
    blob(g, r, -60, -h * 0.92, 42, 18, c);
    blob(g, r, b + 6, -h - 8, 56, 27, c);
    return [[66, -h * 0.82 - 16, 56], [-60, -h * 0.92 - 17, 56], [b + 6, -h - 34, 60]];
  },
  oak(g, r, c = '#5f8a42') {
    const h = 200 + r() * 40;
    trunk(g, 0, 5, 4, -h * 0.62, 15, 8, '#66503e');
    trunk(g, 2, -h * 0.4, -66, -h * 0.72, 7, 3, '#66503e');
    trunk(g, 2, -h * 0.45, 72, -h * 0.8, 7, 3, '#66503e');
    blob(g, r, -66, -h * 0.84, 52, 36, c);
    blob(g, r, 70, -h * 0.9, 54, 38, c);
    blob(g, r, 2, -h * 1.06, 70, 50, c);
    trunk(g, 4, -h * 0.34, 112, -h * 0.42, 5, 2, '#66503e');
    return [[92, -h * 0.42 - 3, 48], [-66, -h * 0.84 - 34, 60], [4, -h * 1.06 - 48, 70]];
  },
  maple(g, r) {
    return PLANTS.oak(g, r, '#6f9a44');
  },
  birch(g, r, c = '#8cac4e') {
    const h = 240 + r() * 50, b = r() * 20 - 10;
    trunk(g, 0, 4, b, -h, 7, 2.4, '#e6e2d8');
    g.strokeStyle = '#3d3a38';
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i < 12; i++) {
      const y = -20 - i * h * 0.06, x = (b * -y) / h;
      g.moveTo(x - 4, y);
      g.lineTo(x + r() * 5 - 1, y - 1);
    }
    g.stroke();
    blob(g, r, b - 20, -h * 0.72, 32, 32, c);
    blob(g, r, b + 24, -h * 0.84, 34, 34, c);
    blob(g, r, b, -h * 1.02, 34, 38, c);
    return [[b + 24, -h * 0.84 - 32, 44], [b, -h * 1.02 - 36, 40]];
  },
  poplar(g, r, c = '#6d9150') {
    const h = 320 + r() * 50;
    trunk(g, 0, 4, 0, -h, 7, 2, '#7c6a58');
    blob(g, r, 0, -h * 0.32, 24, 58, c);
    blob(g, r, 0, -h * 0.6, 28, 72, c);
    blob(g, r, 0, -h * 0.88, 20, 56, c);
    return [[14, -h * 0.5, 34], [0, -h - 8, 26]];
  },
  willow(g, r, c = '#86a45c') {
    const h = 190 + r() * 30;
    trunk(g, 0, 5, -6, -h * 0.6, 16, 10, '#6b5a47');
    blob(g, r, 0, -h * 0.86, 84, 44, c);
    for (const k of [-0.15, 0.1]) {
      g.strokeStyle = css(shade(c, k), 0.85);
      g.lineWidth = 2.6;
      g.beginPath();
      for (let i = 0; i < 34; i++) {
        const x = (r() * 2 - 1) * 84, y = -h * 0.82 - Math.sqrt(Math.max(0, 1 - (x / 86) ** 2)) * 20 * r();
        g.moveTo(x, y);
        g.quadraticCurveTo(x * 1.12, y + 40, x * 1.14, y + 60 + r() * 56);
      }
      g.stroke();
    }
    return [[0, -h * 0.86 - 42, 90]];
  },
  olive(g, r, c = '#8d9c74') {
    const h = 130 + r() * 24;
    trunk(g, 8, 5, -8, -h * 0.45, 17, 10, '#7f7263');
    trunk(g, -8, -h * 0.4, -46, -h * 0.72, 8, 3, '#7f7263');
    trunk(g, -6, -h * 0.4, 46, -h * 0.76, 8, 3, '#7f7263');
    g.fillStyle = '#2c2622';
    g.beginPath();
    g.ellipse(0, -h * 0.26, 6, 9, 0.2, 0, TAU);
    g.fill();
    blob(g, r, -44, -h * 0.88, 44, 30, c);
    blob(g, r, 44, -h * 0.92, 46, 32, c);
    blob(g, r, 0, -h * 1.06, 48, 32, c);
    trunk(g, 0, -h * 0.36, 84, -h * 0.46, 5, 2, '#7f7263');
    return [[66, -h * 0.46 - 3, 42], [0, -h * 1.06 - 30, 56]];
  },
  holmoak(g, r) {
    return PLANTS.oak(g, r, '#5a6f45');
  },
  argan(g, r) {
    return PLANTS.olive(g, r, '#7a8a4c');
  },
  acacia(g, r, c = '#7f9447') {
    const h = 190 + r() * 60;
    trunk(g, 0, 5, 10, -h * 0.55, 9, 6, '#6b5140');
    trunk(g, 10, -h * 0.5, -70, -h * 0.94, 5, 2, '#6b5140');
    trunk(g, 10, -h * 0.5, 84, -h * 0.94, 5, 2, '#6b5140');
    trunk(g, 10, -h * 0.5, 8, -h, 5, 2, '#6b5140');
    blob(g, r, -64, -h * 0.98, 58, 13, c);
    blob(g, r, 78, -h * 0.98, 60, 13, c);
    blob(g, r, 6, -h * 1.08, 84, 15, c);
    return [[6, -h * 1.08 - 14, 130], [-86, -h * 0.98 - 11, 50]];
  },
  baobab(g, r, c = '#7d9150') {
    const h = 230 + r() * 40;
    g.fillStyle = css('#8f7c6c');
    g.beginPath();
    g.moveTo(-44, 6);
    g.bezierCurveTo(-34, -60, -46, -110, -26, -h * 0.7);
    g.lineTo(28, -h * 0.7);
    g.bezierCurveTo(48, -110, 36, -60, 48, 6);
    g.fill();
    g.strokeStyle = 'rgba(70,55,48,.4)';
    g.lineWidth = 2;
    g.beginPath();
    for (let i = -3; i < 4; i++) {
      g.moveTo(i * 11, 2);
      g.quadraticCurveTo(i * 12 + 3, -80, i * 7, -h * 0.66);
    }
    g.stroke();
    const P = [];
    for (const [x, y] of [[-96, -0.92], [-50, -1.08], [0, -1.16], [52, -1.08], [100, -0.9]]) {
      trunk(g, x * 0.2, -h * 0.66, x, h * y, 9, 2.5, '#8f7c6c');
      blob(g, r, x, h * y - 6, 34, 15, c);
      P.push([x, h * y - 20, 46]);
    }
    return P;
  },
  palm(g, r, c = '#6c9148') {
    const h = 210 + r() * 80, b = (r() - 0.4) * 60;
    g.strokeStyle = '#8c7358';
    g.lineWidth = 11;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, 5);
    g.quadraticCurveTo(b * 0.1, -h * 0.6, b, -h);
    g.stroke();
    g.strokeStyle = 'rgba(60,45,35,.35)';
    g.lineWidth = 1.6;
    g.beginPath();
    for (let i = 1; i < 16; i++) {
      const t = i / 16, x = b * t * t, y = -h * t;
      g.moveTo(x - 6, y);
      g.lineTo(x + 6, y - 2);
    }
    g.stroke();
    for (let i = 0; i < 13; i++) {
      const a = lerp(-0.35, Math.PI + 0.35, i / 12), l = 84 + r() * 24;
      const ex = b + Math.cos(a) * l, ey = -h - Math.sin(a) * l * 0.55 + 26;
      const mx = b + Math.cos(a) * l * 0.5, my = -h - Math.sin(a) * l * 0.66 - 16;
      g.strokeStyle = css(shade(c, i % 3 === 0 ? 0.18 : i % 3 === 1 ? -0.12 : 0));
      g.lineWidth = 1.7;
      g.beginPath();
      for (let k = 1; k <= 15; k++) {
        const t = k / 15;
        const x = (1 - t) ** 2 * b + 2 * (1 - t) * t * mx + t * t * ex, y = (1 - t) ** 2 * -h + 2 * (1 - t) * t * my + t * t * ey;
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * 9 - 4, y + 19 * (1 - t * 0.6));
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * 11 + 4, y + 13 * (1 - t * 0.6));
      }
      g.moveTo(b, -h);
      g.quadraticCurveTo(mx, my, ex, ey);
      g.stroke();
    }
    return [[b, -h - 12, 44]];
  },
  mangrove(g, r, c = '#4f8450') {
    const h = 120 + r() * 40;
    g.strokeStyle = '#6b5344';
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const x = lerp(-62, 62, i / 8);
      g.lineWidth = 3.4;
      g.beginPath();
      g.moveTo(x, 26);
      g.quadraticCurveTo(x * 0.9, -h * 0.35, x * 0.18, -h * 0.5);
      g.stroke();
    }
    blob(g, r, -50, -h * 0.78, 54, 32, c);
    blob(g, r, 50, -h * 0.8, 54, 34, c);
    blob(g, r, 0, -h, 62, 36, c);
    return [[0, -h - 34, 80], [-62, -h * 0.78 - 30, 50]];
  },
  kapok(g, r, c = '#3f7a45') {
    const h = 420 + r() * 80;
    trunk(g, 0, 6, 0, -h * 0.82, 16, 9, '#a3978a');
    for (const s of [-1, 1]) {
      g.fillStyle = '#93877b';
      g.beginPath();
      g.moveTo(s * 10, -76);
      g.quadraticCurveTo(s * 16, -12, s * 50, 8);
      g.lineTo(0, 8);
      g.fill();
    }
    trunk(g, 0, -h * 0.66, -100, -h * 0.86, 7, 3, '#a3978a');
    trunk(g, 0, -h * 0.7, 104, -h * 0.9, 7, 3, '#a3978a');
    blob(g, r, -96, -h * 0.94, 66, 30, c);
    blob(g, r, 100, -h * 0.98, 68, 32, c);
    blob(g, r, 0, -h * 1.05, 92, 42, c);
    trunk(g, 0, -h * 0.4, -88, -h * 0.46, 5, 2, '#a3978a');
    g.strokeStyle = '#56703f';
    g.lineWidth = 2;
    g.beginPath();
    for (const x of [-60, 48, 84]) {
      g.moveTo(x, -h * 0.88);
      g.quadraticCurveTo(x + 14, -h * 0.6, x + 4, -h * 0.42);
    }
    g.stroke();
    return [[-66, -h * 0.46 - 3, 44], [-96, -h * 0.94 - 28, 80], [0, -h * 1.05 - 40, 100]];
  },
  broadleaf(g, r) {
    for (let i = 0; i < 9; i++) {
      const a = lerp(0.25, Math.PI - 0.25, r()), l = 50 + r() * 50, c = shade('#4a8a48', r() * 0.3 - 0.15);
      g.save();
      g.rotate(-a);
      g.fillStyle = css(c);
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(l * 0.5, -19, l, 3);
      g.quadraticCurveTo(l * 0.5, 17, 0, 0);
      g.fill();
      g.strokeStyle = css(shade(c, 0.3));
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(l * 0.5, -2, l, 3);
      g.stroke();
      g.restore();
    }
    return [];
  },
  reeds(g, r, c) {
    const h = 130;
    blades(g, r, 34, 110, h, ['#9aa35a', '#b8a868', '#7f9250'], 0.12, 2.6);
    for (let i = 0; i < 8; i++) {
      const x = (r() - 0.5) * 100, hh = h * (0.8 + r() * 0.4);
      g.strokeStyle = '#8c8a50';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 7, -hh);
      g.stroke();
      if (r() < 0.6) {
        g.fillStyle = '#6b4a33';
        g.beginPath();
        g.ellipse(x + 7, -hh - 10, 4, 14, 0.06, 0, TAU);
      } else {
        g.fillStyle = '#b79d78';
        g.beginPath();
        g.ellipse(x + 11, -hh - 8, 5, 15, 0.45, 0, TAU);
      }
      g.fill();
    }
    return r() < 0.5 ? [[7, -h * 0.98, 30]] : [];
  },
  tussock(g, r) {
    blades(g, r, 46, 40, 46, ['#8c8a4c', '#b0a45c', '#c4b878'], 0.05, 1.7);
    return [];
  },
  grass(g, r, c) {
    blades(g, r, 26, 60, 26, [shade(c || '#7ca04c', -0.12), c || '#7ca04c', shade(c || '#7ca04c', 0.2)], 0.2, 1.7);
    return [];
  },
  tallgrass(g, r, c) {
    blades(g, r, 30, 80, 66, [shade(c || '#c3a758', -0.15), c || '#c3a758', shade(c || '#c3a758', 0.22)], 0.25, 1.8);
    return [];
  },
  cotton(g, r) {
    blades(g, r, 12, 50, 26, ['#7f8f54', '#98a568'], 0.1, 1.4);
    dabs(g, r, 6, -30, 28, 9, 8, '#fbfaf4', 4.4, 0.9);
    return [];
  },
  poppies(g, r) {
    PLANTS.grass(g, r);
    dabs(g, r, 0, -24, 30, 8, 7, '#d8402f', 3.6, 0.85);
    dabs(g, r, 0, -18, 30, 8, 7, '#f4f0dc', 2.6, 0.9);
    return [];
  },
  tundraflowers(g, r) {
    blades(g, r, 14, 46, 13, ['#8c8f52', '#a3a066'], 0, 1.5);
    dabs(g, r, 0, -10, 24, 5, 10, r() < 0.5 ? '#e9e4c4' : '#b06a9a', 2.8, 0.85);
    return [];
  },
  dwarfwillow(g, r) {
    blob(g, r, -14, -12, 26, 13, '#8a9450');
    blob(g, r, 18, -10, 24, 11, '#a08c4a');
    return [];
  },
  bush(g, r, c) {
    blob(g, r, -20, -20, 30, 22, c || '#6f8f4a');
    blob(g, r, 20, -24, 34, 26, c || '#6f8f4a');
    return [[18, -48, 44]];
  },
  thorn(g, r) {
    g.strokeStyle = '#7d6a55';
    g.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const a = lerp(0.3, Math.PI - 0.3, r()), l = 24 + r() * 36;
      g.lineWidth = 1 + r() * 1.6;
      g.beginPath();
      g.moveTo(0, 2);
      g.quadraticCurveTo(Math.cos(a) * l * 0.4, -Math.sin(a) * l * 0.7, Math.cos(a) * l, -Math.sin(a) * l);
      g.stroke();
    }
    dabs(g, r, 0, -32, 40, 18, 16, '#9aa06a', 2.6);
    return [];
  },
  rock(g, r, c = '#8d8f90') {
    const w = 34 + r() * 34, h = 22 + r() * 26;
    const p = [[-w, 5], [-w * 0.86, -h * 0.5], [-w * 0.35, -h], [w * 0.3, -h * 0.94], [w * 0.8, -h * 0.5], [w, 5]];
    g.fillStyle = css(shade(c, -0.12));
    g.beginPath();
    p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
    g.fill();
    g.fillStyle = css(shade(c, 0.18));
    g.beginPath();
    g.moveTo(...p[1]);
    g.lineTo(...p[2]);
    g.lineTo(...p[3]);
    g.lineTo(w * 0.05, -h * 0.5);
    g.lineTo(-w * 0.4, -h * 0.34);
    g.fill();
    dabs(g, r, 0, -h * 0.5, w * 0.7, h * 0.3, 8, r() < 0.5 ? '#c9a94c' : '#6d7f5a', 2.6, 0.7, 0.8);
    return [[0, -h * 0.95, w]];
  },
  stack(g, r, c = '#77736e') {
    const h = 210 + r() * 120, w = 60 + r() * 30;
    g.fillStyle = css(c);
    g.beginPath();
    g.moveTo(-w * 1.15, 60);
    g.lineTo(-w * 0.9, -h * 0.5);
    g.lineTo(-w * 0.62, -h);
    g.lineTo(w * 0.62, -h * 0.97);
    g.lineTo(w * 0.86, -h * 0.4);
    g.lineTo(w * 1.2, 60);
    g.fill();
    for (let i = 0; i < 22; i++) {
      const y = -h * r() * 0.94, x = (r() * 2 - 1) * w * 0.6;
      g.fillStyle = css(shade(c, x < 0 ? 0.16 : -0.22), 0.8);
      g.fillRect(x - 12, y, 18 + r() * 26, 5 + r() * 9);
    }
    dabs(g, r, 0, -h + 3, w * 0.6, 4, 22, '#8c9a5a', 6);
    dabs(g, r, 0, -h * 0.6, w * 0.7, h * 0.3, 18, '#f3f1ea', 3, 0.5, 0.8);
    return [[0, -h - 1, w * 1.1]];
  },
  driftwood(g, r) {
    trunk(g, -60, 0, 62, -14, 9, 4, '#a39383');
    trunk(g, 10, -8, 40, -46, 4, 1.6, '#a39383');
    return [[-6, -17, 80]];
  },
  post(g, r) {
    const h = 70 + r() * 30;
    trunk(g, 0, 60, 0, -h, 6, 5, '#7c6a58');
    return [[0, -h - 1, 20]];
  },
  fence(g, r) {
    for (let i = -2; i < 3; i++) trunk(g, i * 46, 5, i * 46 + 2, -46, 4, 3.4, '#84725f');
    g.strokeStyle = '#6d5e4f';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-94, -36);
    g.lineTo(94, -38);
    g.moveTo(-94, -20);
    g.lineTo(94, -22);
    g.stroke();
    return [[0, -47, 180]];
  },
  platform(g, r) {
    trunk(g, 0, 60, 0, -210, 7, 5, '#7c6a58');
    g.strokeStyle = '#5f4c3b';
    g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      g.lineWidth = 1.6 + r() * 2;
      g.beginPath();
      const x = (r() - 0.5) * 100, y = -210 - r() * 30;
      g.moveTo(x - 24, y + r() * 10 - 5);
      g.lineTo(x + 24, y + r() * 10 - 5);
      g.stroke();
    }
    return [[0, -238, 100]];
  },
  house(g, r) {
    const w = 78, h = 92, wall = ['#e8dcc6', '#e2c9a4', '#d9d6cc'][(r() * 3) | 0];
    g.fillStyle = wall;
    g.fillRect(-w, -h, w * 2, h + 10);
    g.fillStyle = 'rgba(60,40,40,.12)';
    g.fillRect(w * 0.35, -h, w * 0.65, h + 10);
    g.fillStyle = '#a85840';
    g.beginPath();
    g.moveTo(-w - 14, -h + 2);
    g.lineTo(-w * 0.62, -h - 66);
    g.lineTo(w * 0.62, -h - 66);
    g.lineTo(w + 14, -h + 2);
    g.fill();
    g.strokeStyle = 'rgba(80,30,25,.35)';
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 1; i < 6; i++) {
      g.moveTo(-w - 14 + i * 5.6, -h + 2 - i * 11);
      g.lineTo(w + 14 - i * 5.6, -h + 2 - i * 11);
    }
    g.stroke();
    for (const x of [-46, 0, 46]) {
      g.fillStyle = '#4d5a63';
      g.fillRect(x - 10, -h + 24, 20, 28);
      g.fillStyle = '#f4efe2';
      g.fillRect(x - 1, -h + 24, 2, 28);
    }
    g.fillStyle = '#9a7a66';
    g.fillRect(26, -h - 92, 22, 38);
    return [[37, -h - 93, 26], [-10, -h - 67, 90]];
  },
  tower(g, r) {
    g.fillStyle = '#d8c9ae';
    g.fillRect(-30, -240, 60, 250);
    g.fillStyle = 'rgba(60,40,40,.14)';
    g.fillRect(8, -240, 22, 250);
    g.fillStyle = '#8f5140';
    g.beginPath();
    g.moveTo(-38, -238);
    g.lineTo(0, -330);
    g.lineTo(38, -238);
    g.fill();
    g.fillStyle = '#40474e';
    g.beginPath();
    g.arc(0, -196, 10, Math.PI, 0);
    g.rect(-10, -196, 20, 26);
    g.fill();
    return [[0, -331, 14], [-34, -238, 20]];
  },
  pylon(g) {
    g.strokeStyle = '#6a7178';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-34, 6);
    g.lineTo(-8, -330);
    g.lineTo(8, -330);
    g.lineTo(34, 6);
    for (let i = 0; i < 9; i++) {
      const t = i / 9, u = (i + 1) / 9, a = lerp(34, 8, t), b = lerp(34, 8, u);
      g.moveTo(-a, lerp(6, -330, t));
      g.lineTo(b, lerp(6, -330, u));
      g.moveTo(a, lerp(6, -330, t));
      g.lineTo(-b, lerp(6, -330, u));
    }
    for (const y of [-300, -250]) {
      g.moveTo(-70, y);
      g.lineTo(70, y);
    }
    g.stroke();
    return [[0, -331, 20]];
  },
  floe(g, r) {
    const w = 110 + r() * 70;
    g.fillStyle = '#bfd8e4';
    g.beginPath();
    g.moveTo(-w, -8);
    g.lineTo(-w * 0.8, 40);
    g.lineTo(w * 0.84, 40);
    g.lineTo(w, -8);
    g.fill();
    g.fillStyle = '#f7fafb';
    g.beginPath();
    g.moveTo(-w, -8);
    g.quadraticCurveTo(-w * 0.8, -24, -w * 0.5, -22);
    g.lineTo(w * 0.2, -27);
    g.quadraticCurveTo(w * 0.9, -22, w, -8);
    g.fill();
    return [[0, -23, w * 1.5]];
  },
  berg(g, r) {
    const w = 170 + r() * 80, h = 150 + r() * 110;
    g.fillStyle = '#a9cbdc';
    g.beginPath();
    g.moveTo(-w, 60);
    g.lineTo(-w * 0.86, -h * 0.7);
    g.lineTo(-w * 0.5, -h);
    g.lineTo(w * 0.4, -h * 0.94);
    g.lineTo(w * 0.8, -h * 0.5);
    g.lineTo(w, 60);
    g.fill();
    g.fillStyle = '#f2f7f9';
    g.beginPath();
    g.moveTo(-w * 0.86, -h * 0.7);
    g.lineTo(-w * 0.5, -h);
    g.lineTo(w * 0.4, -h * 0.94);
    g.lineTo(w * 0.2, -h * 0.6);
    g.lineTo(-w * 0.3, -h * 0.5);
    g.lineTo(-w * 0.5, 10);
    g.lineTo(-w * 0.94, 10);
    g.fill();
    return [[-10, -h * 0.97, w * 0.9]];
  },
  log(g, r) {
    g.fillStyle = '#6f5a48';
    g.beginPath();
    g.ellipse(0, 0, 84, 13, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#8c755f';
    g.beginPath();
    g.ellipse(-6, -5, 74, 5, 0, 0, TAU);
    g.fill();
    dabs(g, r, 20, 8, 50, 8, 16, '#5d7a4a', 5, 0.5);
    return [[0, -11, 130]];
  },
  buoy(g) {
    g.fillStyle = '#c23a2c';
    g.beginPath();
    g.moveTo(-34, 14);
    g.lineTo(-26, -14);
    g.lineTo(26, -14);
    g.lineTo(34, 14);
    g.fill();
    g.strokeStyle = '#b8402f';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-20, -14);
    g.lineTo(-9, -84);
    g.lineTo(9, -84);
    g.lineTo(20, -14);
    g.moveTo(-16, -44);
    g.lineTo(16, -44);
    g.stroke();
    g.fillStyle = '#f2cf5a';
    g.fillRect(-7, -98, 14, 14);
    return [[0, -99, 30]];
  },
  termite(g, r) {
    const h = 90 + r() * 60;
    g.fillStyle = '#a8653f';
    g.beginPath();
    g.moveTo(-34, 6);
    g.quadraticCurveTo(-20, -h * 0.5, -10, -h);
    g.quadraticCurveTo(4, -h * 1.1, 12, -h * 0.8);
    g.quadraticCurveTo(20, -h * 0.4, 38, 6);
    g.fill();
    dabs(g, r, -10, -h * 0.4, 14, h * 0.36, 12, '#c98558', 4, 1, 0.7);
    return [[0, -h, 24]];
  },
  cactus(g) {
    g.strokeStyle = '#6d8f58';
    g.lineCap = 'round';
    g.lineWidth = 17;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -150);
    g.moveTo(0, -60);
    g.quadraticCurveTo(36, -58, 36, -106);
    g.moveTo(0, -84);
    g.quadraticCurveTo(-32, -84, -32, -124);
    g.stroke();
    return [[0, -160, 16]];
  },
  nest(g, r) {
    g.strokeStyle = '#7a634c';
    g.lineCap = 'round';
    for (let i = 0; i < 30; i++) {
      g.lineWidth = 1.5 + r() * 1.5;
      g.beginPath();
      const x = (r() - 0.5) * 56, y = -r() * 10;
      g.moveTo(x - 14, y);
      g.lineTo(x + 14, y - 3 + r() * 6);
      g.stroke();
    }
    return [];
  },
  burrow(g, r) {
    g.fillStyle = '#8a7350';
    g.beginPath();
    g.ellipse(0, 0, 60, 26, 0, Math.PI, 0);
    g.fill();
    g.fillStyle = '#1f1712';
    g.beginPath();
    g.ellipse(10, 0, 24, 15, 0, Math.PI, 0);
    g.fill();
    g.save();
    g.translate(-30, -14);
    PLANTS.tussock(g, r);
    g.restore();
    return [];
  },
};
export { blob, trunk, blades, mix };
