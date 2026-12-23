// One articulated bird, driven entirely by a "look" (see data/looks.js).
//
// The body is a tube around a bent centre line. A point on it is addressed as (u, v):
// u runs from the tail base (0) to the face (1), v from the belly (-1) to the back (+1).
// Plumage is painted as patches in (u, v), so a cap stays a cap in every pose.
// Wings are small 3D skeletons, projected, with every flight feather drawn.
import { clamp, lerp, css, shade, mix, hash, TAU } from '../util.js';

const N = 34; // samples along the centre line
const KEYS = [0, 0.2, 0.4, 0.58, 0.72, 0.88, 1];

function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
}

/** Builds the centre line for a pose. Local space: x forward, y up, origin mid torso. */
function spine(L, pose) {
  const stand = pose.stand || 0;
  const th = L.body[0], H = L.body[1];
  const pitch = lerp(0, L.stance ?? 0.35, stand) + (pose.bodyPitch || 0);
  const c = Math.cos(pitch), s = Math.sin(pitch);
  const at = (x, y) => [x * c - y * s, x * s + y * c];
  const crouch = pose.crouch || 0;
  const chest = at(th * 0.42, H * 0.05);
  const nl = L.neck[0] * (1 + 0.35 * (pose.stretch || 0)) * (1 - 0.45 * crouch);
  const nr = L.neck[1];
  const flyA = L.neckFly ?? 0.12;
  const na = lerp(flyA, L.neckStand ?? 0.95, clamp(stand + (pose.stretch || 0) * 0.5)) * (1 - 0.6 * crouch) + (pose.neck || 0);
  const hr = L.head;
  const ha = (pose.head || 0) + lerp(L.headFly ?? 0, 0, stand);
  const tuck = lerp(L.neckTuck || 0, 0, stand); // herons and godwits pull the neck in a little
  const len = nl * (1 - tuck);
  const hx = chest[0] + Math.cos(na) * (len + hr * 0.7);
  const hy = chest[1] + Math.sin(na) * (len + hr * 0.7) + H * 0.12;
  const sBend = (L.neckBend || 0) * stand * nl;
  const mid = [lerp(chest[0], hx, 0.5) + Math.sin(na) * sBend, lerp(chest[1], hy, 0.5) - Math.cos(na) * sBend];
  const P = [
    at(-th * 0.5, H * 0.04), at(-th * 0.22, -H * 0.02), at(th * 0.12, -H * 0.03), chest, mid, [hx, hy],
    [hx + Math.cos(ha) * hr * 0.98, hy + Math.sin(ha) * hr * 0.98 - hr * 0.12],
  ];
  const R = [H * 0.16, H * 0.42 * (L.rump ?? 1), H * 0.5, H * 0.42 * (L.chest ?? 1), lerp(H * 0.4, nr, clamp(nl / (H * 0.6))), hr, hr * (L.face ?? 0.42)];
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    let k = 0;
    while (k < KEYS.length - 2 && u > KEYS[k + 1]) k++;
    const t = (u - KEYS[k]) / (KEYS[k + 1] - KEYS[k]);
    const a = Math.max(0, k - 1), b = k, d = k + 1, e = Math.min(KEYS.length - 1, k + 2);
    pts.push([
      cr(P[a][0], P[b][0], P[d][0], P[e][0], t),
      cr(P[a][1], P[b][1], P[d][1], P[e][1], t),
      Math.max(0.6, cr(R[a], R[b], R[d], R[e], t)),
    ]);
  }
  // Normals, smoothed so tight necks do not fold over themselves.
  for (let i = 0; i <= N; i++) {
    const a = pts[Math.max(0, i - 2)], b = pts[Math.min(N, i + 2)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    pts[i][3] = -dy / l;
    pts[i][4] = dx / l;
  }
  return { pts, pitch, ha, face: P[6], head: P[5], th, H, hr, at };
}

function uv(S, u, v) {
  const f = clamp(u) * N, i = Math.min(N - 1, f | 0), t = f - i;
  const a = S.pts[i], b = S.pts[i + 1];
  const r = lerp(a[2], b[2], t);
  return [lerp(a[0], b[0], t) + lerp(a[3], b[3], t) * v * r, -(lerp(a[1], b[1], t) + lerp(a[4], b[4], t) * v * r)];
}

function outline(g, S, grow = 1) {
  g.beginPath();
  const top = [], bot = [];
  for (let i = 0; i <= N; i++) {
    top.push(uv(S, i / N, grow));
    bot.push(uv(S, i / N, -grow));
  }
  const all = top.concat(bot.reverse());
  curve(g, all, true);
}

function curve(g, p, closed) {
  const n = p.length;
  if (closed) {
    g.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2);
    for (let i = 0; i < n; i++) {
      const q = p[(i + 1) % n];
      g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + q[0]) / 2, (p[i][1] + q[1]) / 2);
    }
    g.closePath();
  } else {
    g.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    g.lineTo(p[n - 1][0], p[n - 1][1]);
  }
}

/** Fills a patch given by (u, v) corners, following the body between them. */
function patch(g, S, pts, color, alpha = 1) {
  g.beginPath();
  let first = true;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const steps = Math.max(1, Math.ceil(Math.abs(b[0] - a[0]) * 26));
    for (let k = 0; k < steps; k++) {
      const p = uv(S, lerp(a[0], b[0], k / steps), lerp(a[1], b[1], k / steps));
      if (first) g.moveTo(p[0], p[1]);
      else g.lineTo(p[0], p[1]);
      first = false;
    }
  }
  g.closePath();
  g.fillStyle = css(color, alpha);
  g.fill();
}

function feather(g, x0, y0, x1, y1, w) {
  // A blade with a rounded tip.
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
  const nx = (-dy / l) * w, ny = (dx / l) * w;
  g.moveTo(x0 + nx * 0.5, y0 + ny * 0.5);
  g.quadraticCurveTo(x0 + dx * 0.55 + nx, y0 + dy * 0.55 + ny, x1 + nx * 0.18, y1 + ny * 0.18);
  g.quadraticCurveTo(x1 + (dx / l) * w * 0.5, y1 + (dy / l) * w * 0.5, x1 - nx * 0.18, y1 - ny * 0.18);
  g.quadraticCurveTo(x0 + dx * 0.55 - nx, y0 + dy * 0.55 - ny, x0 - nx * 0.5, y0 - ny * 0.5);
}

/** An open wing. side: +1 near the viewer, -1 far. */
function wing(g, S, L, pose, side) {
  const W = L.wing, C = W.colors;
  const span = W.span, armF = W.arm ?? 0.42;
  const fold = clamp(pose.fold || 0), beat = pose.beat || 0; // beat: -1 down .. +1 up
  const amp = pose.amp ?? 1;
  const lag = pose.lag ?? beat;
  const upstroke = clamp(pose.up || 0);
  const flex = clamp(fold + upstroke * (W.flex ?? 0.28) * amp);
  const phi = (W.dihedral ?? 0.12) + beat * (W.amp ?? 0.85) * amp;
  const phi2 = phi * 0.55 + (W.droop ?? 0) + lag * (W.amp ?? 0.85) * amp * 0.75;
  const root = uv(S, 0.5, 0.32);
  const kx = -0.3, ky = 0.42;
  const P = (x, y, z) => [root[0] + x + z * side * kx, root[1] - y + z * side * ky];
  const armL = span * armF * (1 - 0.45 * flex);
  const armSweep = 0.26 + flex * 0.5;
  const wr = [
    armL * Math.sin(armSweep) * 0.8,
    armL * Math.sin(phi) * Math.cos(armSweep * 0.5),
    armL * Math.cos(phi) * Math.cos(armSweep * 0.5),
  ];
  const handL = span * (1 - armF);
  const sweep = (W.sweep ?? 0.35) + flex * (1.35 - (W.sweep ?? 0.35)) + (pose.sweep || 0);
  // Hand direction and the chord direction square to it.
  const hd = [-Math.sin(sweep), Math.sin(phi2) * Math.cos(sweep), Math.cos(phi2) * Math.cos(sweep)];
  const cd = [-Math.cos(sweep) * 0.96, Math.sin(phi2) * -Math.sin(sweep) * 0.4 - 0.06, -Math.sin(sweep) * 0.7 * Math.cos(phi2)];
  const upper = side > 0 ? Math.sin(phi) < ky * Math.cos(phi) * 1.15 : Math.sin(phi) > -ky * Math.cos(phi) * 1.15;
  const c = upper ? C.up : C.under;
  const lit = upper ? 0.06 : -0.1;
  const far = side < 0 ? -0.16 : 0;
  const tint = (col, k = 0) => css(shade(col, clamp(lit + far + k, -0.8, 0.5)));
  const nS = W.nSec ?? 10, nP = W.nPri ?? 10;
  const cr0 = W.chord, crT = W.chordTip ?? W.chord * 0.75;
  // Primaries first (outermost at the back), then secondaries, then coverts on top.
  const drawFeather = (x, y, z, fx, fy, fz, w, color, tip) => {
    const a = P(x, y, z), b = P(x + fx, y + fy, z + fz);
    g.fillStyle = color;
    g.beginPath();
    feather(g, a[0], a[1], b[0], b[1], w);
    g.fill();
    if (tip) {
      g.fillStyle = tip.c;
      g.beginPath();
      feather(g, lerp(a[0], b[0], 1 - tip.k), lerp(a[1], b[1], 1 - tip.k), b[0], b[1], w * 0.92);
      g.fill();
    }
    g.strokeStyle = 'rgba(12,18,32,.16)';
    g.lineWidth = 0.5;
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
  };
  const boneL = handL * (W.bone ?? 0.42);
  const fingers = W.fingers || 0;
  for (let i = nP - 1; i >= 0; i--) {
    const t = i / (nP - 1);
    const along = boneL * Math.pow(t, 0.9);
    const ang = lerp(1.35, W.tipAngle ?? 0.06, Math.pow(t, 0.8)) * (1 - flex * 0.75); // from chordwise out to spanwise
    const full = lerp(crT, handL - boneL, Math.pow(t, W.point ?? 1.1)) * (t > 0.9 && W.round ? 0.86 : 1);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const curl = fingers && t > 1 - fingers / nP ? handL * 0.07 * (0.6 + beat * -0.5) : 0;
    const base = c.pri;
    const isTip = c.tip && t >= (C.tipFrom ?? 0);
    drawFeather(
      wr[0] + hd[0] * along, wr[1] + hd[1] * along, wr[2] + hd[2] * along,
      (hd[0] * ca + cd[0] * sa) * full, (hd[1] * ca + cd[1] * sa) * full + curl, (hd[2] * ca + cd[2] * sa) * full,
      (W.featherW ?? span * 0.045) * (fingers && t > 1 - fingers / nP ? 0.72 : 1),
      tint(base, (i % 2) * 0.05 - 0.02),
      isTip ? { c: tint(c.tip), k: C.tipLen ?? 0.35 } : null,
    );
  }
  for (let i = nS - 1; i >= 0; i--) {
    const t = i / (nS - 1); // 0 at body
    const chord = lerp(cr0, crT * 1.02, t) * (1 - flex * 0.12);
    drawFeather(
      wr[0] * t, wr[1] * t, wr[2] * t,
      -chord * 0.96, -chord * 0.1, -chord * 0.1 * (1 - t) + hd[2] * chord * 0.1 * t,
      Math.max(2.2, (armL / nS) * 1.05),
      tint(c.sec, (i % 2) * 0.05),
      c.edge ? { c: tint(c.edge), k: 0.16 } : null,
    );
  }
  // Coverts: two smooth bands along the leading edge.
  const tipB = [wr[0] + hd[0] * boneL, wr[1] + hd[1] * boneL, wr[2] + hd[2] * boneL];
  const band = (k0, k1, color) => {
    const q = [];
    q.push(P(0, 0, 0), P(wr[0] * 0.55 + 1.5, wr[1] * 0.5, wr[2] * 0.5), P(...wr), P(...tipB));
    q.push(P(tipB[0] + cd[0] * crT * k1 * 0.5, tipB[1] + cd[1] * crT * k1 * 0.5, tipB[2] + cd[2] * crT * k1 * 0.5));
    q.push(P(wr[0] - crT * k1, wr[1], wr[2]), P(-cr0 * k0, 0, 0));
    g.beginPath();
    g.moveTo(...q[0]);
    g.quadraticCurveTo(...q[1], ...q[2]);
    g.lineTo(...q[3]);
    g.quadraticCurveTo(...q[4], ...q[5]);
    g.lineTo(...q[6]);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  };
  band(0.62, 0.6, tint(c.gcov || c.cov, -0.03));
  band(0.42, 0.4, tint(c.cov));
  if (c.bar) {
    // carpal bar
    const a = P(0, 0, 0), m = P(wr[0] * 0.5 - cr0 * 0.18, wr[1] * 0.5, wr[2] * 0.5), b = P(...wr);
    g.strokeStyle = tint(c.bar);
    g.lineWidth = cr0 * 0.13;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.quadraticCurveTo(m[0], m[1], b[0], b[1]);
    g.stroke();
  }
  if (c.wrist) {
    const p = P(wr[0] - crT * 0.24, wr[1], wr[2]);
    g.fillStyle = tint(c.wrist);
    g.beginPath();
    g.ellipse(p[0], p[1], span * 0.075, crT * 0.22, 0.2, 0, TAU);
    g.fill();
  }
  if (c.barring) {
    g.strokeStyle = tint(c.barring);
    g.globalAlpha = 0.45;
    g.lineWidth = Math.max(0.8, cr0 * 0.045);
    for (let k = 0; k < 4; k++) {
      const f = 0.42 + k * 0.16;
      const a = P(-cr0 * f, -cr0 * f * 0.1, 0), m = P(wr[0] - crT * f, wr[1], wr[2]);
      const b = P(tipB[0] + cd[0] * crT * f * 0.95 + hd[0] * handL * 0.16, tipB[1] + cd[1] * crT * f + hd[1] * handL * 0.16, tipB[2] + hd[2] * handL * 0.16);
      g.beginPath();
      g.moveTo(...a);
      g.lineTo(...m);
      g.lineTo(...b);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  // Leading edge light
  g.strokeStyle = side > 0 ? 'rgba(255,250,235,.28)' : 'rgba(255,250,235,.12)';
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(...P(0, 0, 0));
  g.quadraticCurveTo(...P(wr[0] * 0.55 + 1.5, wr[1] * 0.5, wr[2] * 0.5), ...P(...wr));
  g.lineTo(...P(...tipB));
  g.stroke();
}

function foldedWing(g, S, L) {
  const W = L.wing, c = W.colors.up, f = W.fold || {};
  const ext = f.ext ?? 0.1; // how far tips pass the tail base, in torso lengths
  const drop = f.drop ?? 0;
  const { th, H } = S;
  const q = (x, y) => {
    const p = S.at(x * th, y * H);
    return [p[0], -p[1]];
  };
  const tipX = -0.5 - ext;
  const shape = (x0, y0, xt, yt, lowY, color) => {
    g.beginPath();
    g.moveTo(...q(x0, y0));
    g.bezierCurveTo(...q(x0 - 0.12, y0 + 0.3), ...q(lerp(x0, xt, 0.6), 0.5), ...q(xt, yt));
    g.bezierCurveTo(...q(lerp(x0, xt, 0.66), lowY - 0.02), ...q(lerp(x0, xt, 0.3), lowY - 0.16), ...q(x0, y0));
    g.closePath();
    g.fillStyle = color;
    g.fill();
  };
  // Primaries, layered
  const tipC = c.foldTip || c.tip || c.pri;
  for (let k = 0; k < 4; k++) {
    shape(0.02, 0.02, tipX + k * 0.07, 0.12 + drop - k * 0.03, -0.12, css(shade(tipC, 0.03 * (k % 2) + 0.02 * k)));
  }
  shape(0.2, 0.04, -0.44, 0.1, -0.3, css(shade(c.sec, 0.02)));
  if (c.edge) {
    g.strokeStyle = css(c.edge, 0.9);
    g.lineWidth = Math.max(0.9, H * 0.05);
    g.beginPath();
    g.moveTo(...q(-0.42, 0.06));
    g.quadraticCurveTo(...q(-0.12, -0.24), ...q(0.12, -0.2));
    g.stroke();
  }
  shape(0.36, 0.0, -0.24, 0.16, -0.36, css(c.gcov || c.cov));
  shape(0.4, 0.04, -0.06, 0.2, -0.26, css(shade(c.cov, 0.05)));
  if (c.bar) {
    g.strokeStyle = css(c.bar, 0.85);
    g.lineWidth = H * 0.09;
    g.beginPath();
    g.moveTo(...q(0.36, 0));
    g.quadraticCurveTo(...q(0.28, -0.24), ...q(0.1, -0.26));
    g.stroke();
  }
  // Feather edges
  g.strokeStyle = css(c.scallop || shade(c.cov, 0.35), c.scallop ? 0.9 : 0.35);
  g.lineWidth = c.scallop ? 0.9 : 0.6;
  g.beginPath();
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 6; i++) {
      const x = 0.3 - i * 0.1 - r * 0.045, y = 0.22 - r * 0.13;
      if (x < -0.28) continue;
      g.moveTo(...q(x + 0.03, y));
      g.quadraticCurveTo(...q(x - 0.05, y - 0.02), ...q(x - 0.01, y - 0.12));
    }
  g.stroke();
  g.strokeStyle = 'rgba(10,16,30,.22)';
  g.lineWidth = 0.6;
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    g.moveTo(...q(-0.02 - i * 0.05, -0.2 + i * 0.05));
    g.quadraticCurveTo(...q(-0.24 - i * 0.03, -0.12 + i * 0.05), ...q(-0.44 - ext * 0.5, 0.06 + i * 0.012 + drop * 0.5));
  }
  g.stroke();
}

function tail(g, S, L, pose) {
  const T = L.tail, b = S.pts[1];
  const ang = S.pitch + (pose.tail || 0) + (T.lift ?? 0) + Math.PI;
  const spread = (T.spread ?? 0.3) * (0.7 + (pose.fan ?? 0.35)) * lerp(1, 0.45, pose.stand || 0);
  const n = T.n ?? 7;
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? (i / (n - 1)) * 2 - 1 : 0; // -1 lower edge .. 1 upper edge
    const e = Math.abs(t);
    let l = T.len;
    if (T.shape === 'fork') l *= lerp(0.45, 1, e * e);
    else if (T.shape === 'round') l *= lerp(1, 0.86, e * e);
    else if (T.shape === 'wedge') l *= lerp(1, 0.65, e);
    else if (T.shape === 'long') l *= lerp(1, 0.55, e);
    if (T.streamer && e === 1) l += T.streamer;
    const a = ang + t * spread * -1;
    const x0 = b[0], y0 = -b[1] - t * S.H * 0.06;
    const x1 = x0 + Math.cos(a) * l, y1 = y0 - Math.sin(a) * l;
    const w = T.streamer && e === 1 ? T.width * 0.6 : T.width;
    const col = T.outer && e > 0.7 ? T.outer : i % 2 ? T.color : css(shade(T.color, -0.06));
    g.fillStyle = typeof col === 'string' ? col : css(col);
    g.beginPath();
    feather(g, x0, y0, x1, y1, w);
    g.fill();
    const mark = (from, to, color) => {
      g.strokeStyle = css(color);
      g.lineWidth = Math.max(0.8, (to - from) * l);
      g.lineCap = 'butt';
      const m = (from + to) / 2, nx = Math.sin(a) * w * 0.7, ny = Math.cos(a) * w * 0.7;
      const px = lerp(x0, x1, m), py = lerp(y0, y1, m);
      g.beginPath();
      g.moveTo(px - nx, py - ny);
      g.lineTo(px + nx, py + ny);
      g.stroke();
    };
    if (T.bars) for (let k = 0; k < T.bars[1]; k++) mark(0.35 + (k * 0.55) / T.bars[1], 0.35 + (k * 0.55) / T.bars[1] + 0.05, T.bars[0]);
    if (T.band) mark(T.band[1], T.band[2], T.band[0]);
  }
  if (T.rump) {
    g.fillStyle = css(T.rump);
    const p = uv(S, 0.05, 0.3);
    g.beginPath();
    g.ellipse(p[0], p[1], S.th * 0.1, S.H * 0.17, -S.pitch, 0, TAU);
    g.fill();
  }
}

function leg(g, S, L, pose, near) {
  const G = L.legs;
  const stand = pose.stand || 0;
  const hip = uv(S, near ? 0.29 : 0.35, -0.55);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const col = css(shade(G.color, near ? 0 : -0.3));
  const strike = pose.strike || 0;
  let knee, foot, toe;
  if (stand > 0.5 || pose.dangle) {
    const ph = (pose.walk || 0) * TAU + (near ? 0 : Math.PI);
    const st = pose.walking ? 1 : 0;
    const sw = Math.sin(ph) * st * G.len * 0.42;
    const lift = Math.max(0, Math.cos(ph)) * st * G.len * 0.24;
    const gy = pose.footY ?? hip[1] + S.H * 0.3 + G.len;
    foot = [hip[0] + sw + (near ? 1 : 4) + G.len * 0.02, gy - lift];
    knee = [hip[0] + sw * 0.35 - G.len * 0.16, lerp(hip[1] + S.H * 0.22, foot[1], 0.42)];
    toe = 0;
  } else if (strike > 0) {
    foot = [hip[0] + G.len * lerp(0.2, 1.0, strike), hip[1] + G.len * lerp(0.7, 0.55, strike)];
    knee = [hip[0] + G.len * 0.15, hip[1] + G.len * 0.45];
    toe = 0.5;
  } else {
    if (!G.trail) return;
    const b = S.pts[2];
    foot = [b[0] - S.th * 0.12 - G.len * G.trail, -b[1] + S.H * 0.2 + (near ? 1.5 : 0)];
    knee = [hip[0] - S.th * 0.2, hip[1] + S.H * 0.05];
    toe = Math.PI;
  }
  // feathered thigh
  g.fillStyle = css(shade(G.thigh || L.colors.belly, near ? -0.06 : -0.22));
  g.beginPath();
  g.moveTo(hip[0] - S.H * 0.2, hip[1] - S.H * 0.12);
  g.quadraticCurveTo(knee[0] - S.H * 0.1, knee[1], knee[0], knee[1] + 1);
  g.quadraticCurveTo(knee[0] + S.H * 0.16, knee[1] - 1, hip[0] + S.H * 0.22, hip[1] - S.H * 0.12);
  g.fill();
  g.strokeStyle = col;
  g.lineWidth = G.w;
  g.beginPath();
  g.moveTo(knee[0], knee[1]);
  g.lineTo(foot[0], foot[1]);
  g.stroke();
  const tl = G.toe ?? G.len * 0.32;
  const ca = Math.cos(toe), sa = Math.sin(toe);
  const tp = (x, y) => [foot[0] + x * ca - y * sa, foot[1] + x * sa + y * ca];
  if (G.web && stand > 0.5) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(...tp(-1, -1));
    g.lineTo(...tp(tl, 1.2));
    g.lineTo(...tp(-tl * 0.1, 1.6));
    g.fill();
  }
  g.lineWidth = G.w * 0.8;
  g.beginPath();
  g.moveTo(...tp(-tl * 0.35, 1));
  g.lineTo(...tp(0, 0));
  g.lineTo(...tp(tl, 1));
  g.moveTo(...tp(0, 0));
  g.lineTo(...tp(tl * 0.7, 1.8));
  g.stroke();
  if (G.talon) {
    g.strokeStyle = '#15161c';
    g.lineWidth = G.w * 0.6;
    g.beginPath();
    for (const [x, y] of [[tl, 1], [tl * 0.7, 1.8], [-tl * 0.35, 1]]) {
      g.moveTo(...tp(x, y));
      g.quadraticCurveTo(...tp(x + 2, y), ...tp(x + 2.2, y + 2.6));
    }
    g.stroke();
  }
  if (pose.ring && near && stand > 0.5) {
    g.strokeStyle = pose.ring;
    g.lineWidth = G.w + 1.8;
    g.lineCap = 'butt';
    g.beginPath();
    g.moveTo(lerp(knee[0], foot[0], 0.52), lerp(knee[1], foot[1], 0.52));
    g.lineTo(lerp(knee[0], foot[0], 0.74), lerp(knee[1], foot[1], 0.74));
    g.stroke();
  }
}

function bill(g, S, L, pose) {
  const B = L.bill;
  const ha = S.ha + (B.angle || 0);
  const f = S.pts[N];
  const base = [f[0] - Math.cos(ha) * B.depth * 0.3, -f[1]];
  const gape = clamp(pose.gape || 0) * (B.gape ?? 0.55);
  const half = (sgn, a, len, dep, curve_, hook) => {
    const c = Math.cos(a), s = Math.sin(a);
    const p = (x, y) => [base[0] + x * c + y * s, base[1] - x * s + y * c];
    g.beginPath();
    g.moveTo(...p(-dep * 0.2, 0));
    g.lineTo(...p(0, sgn * dep));
    if (hook && sgn < 0) {
      g.quadraticCurveTo(...p(len * 0.75, -dep * 1.05), ...p(len, dep * 0.35));
      g.quadraticCurveTo(...p(len * 0.86, dep * 0.55), ...p(len * 0.8, dep * 0.2));
    } else {
      g.quadraticCurveTo(...p(len * 0.55, sgn * dep * 0.6 - curve_ * len), ...p(len, -curve_ * len * 0.6 + sgn * 0.2));
    }
    g.lineTo(...p(len * 0.1, 0));
    g.closePath();
    g.fill();
    return p;
  };
  if (gape > 0.05) {
    g.fillStyle = css(B.mouth || '#c8503c');
    g.beginPath();
    g.moveTo(base[0] - Math.cos(ha) * 2, base[1]);
    g.lineTo(base[0] + Math.cos(ha + gape * 0.5) * B.len * 0.6, base[1] - Math.sin(ha + gape * 0.5) * B.len * 0.6);
    g.lineTo(base[0] + Math.cos(ha - gape) * B.len * 0.6, base[1] - Math.sin(ha - gape) * B.len * 0.6);
    g.fill();
  }
  const cv = B.curve || 0;
  g.fillStyle = css(B.lower || shade(B.color, -0.12));
  half(1, ha - gape, B.len * (B.hook ? 0.8 : 0.97), B.depth * 0.42, -cv === 0 ? 0 : cv, false);
  g.fillStyle = css(B.color);
  const p = half(-1, ha + gape * 0.45, B.len, B.depth * 0.6, cv, B.hook);
  if (B.tip) {
    g.save();
    g.beginPath();
    g.moveTo(...p(B.len * (1 - B.tip[1]), -B.depth * 2 - Math.abs(cv) * B.len));
    g.lineTo(...p(B.len * 1.2, -B.depth * 2 - Math.abs(cv) * B.len));
    g.lineTo(...p(B.len * 1.2, B.depth * 3));
    g.lineTo(...p(B.len * (1 - B.tip[1]), B.depth * 3));
    g.clip();
    g.fillStyle = css(B.tip[0]);
    half(1, ha - gape, B.len * (B.hook ? 0.8 : 0.97), B.depth * 0.42, cv, false);
    half(-1, ha + gape * 0.45, B.len, B.depth * 0.6, cv, B.hook);
    g.restore();
  }
  if (B.cere) {
    g.fillStyle = css(B.cere);
    g.beginPath();
    g.ellipse(...p(B.len * 0.1, -B.depth * 0.22), B.len * 0.17, B.depth * 0.4, -ha, 0, TAU);
    g.fill();
  }
  if (B.tube) {
    g.fillStyle = css(shade(B.color, 0.12));
    g.beginPath();
    g.ellipse(...p(B.len * 0.24, -B.depth * 0.62), B.len * 0.2, B.depth * 0.2, -ha, 0, TAU);
    g.fill();
  }
  if (pose.carry) pose.carry(g, ...p(B.len * 0.9, B.depth * 0.6), S);
}

function eye(g, S, L, pose) {
  const E = L.eye;
  const p = uv(S, E.u ?? 0.9, E.v ?? 0.24);
  const r = E.r;
  if (E.disc) {
    g.fillStyle = css(E.disc);
    g.beginPath();
    g.ellipse(p[0] + r * 0.2, p[1] + r * 0.2, r * 2.1, r * 2.2, 0, 0, TAU);
    g.fill();
    g.strokeStyle = css(shade(E.disc, -0.45), 0.8);
    g.lineWidth = r * 0.24;
    g.stroke();
  }
  if (E.ring) {
    g.fillStyle = css(E.ring);
    g.beginPath();
    g.arc(p[0], p[1], r * 1.4, 0, TAU);
    g.fill();
  }
  if (pose.blink) {
    g.strokeStyle = 'rgba(15,18,28,.8)';
    g.lineWidth = r * 0.5;
    g.beginPath();
    g.arc(p[0], p[1] - r * 0.3, r, 0.3, Math.PI - 0.3);
    g.stroke();
    return;
  }
  g.fillStyle = css(E.iris || '#1c1410');
  g.beginPath();
  g.arc(p[0], p[1], r, 0, TAU);
  g.fill();
  g.fillStyle = '#0a0a0e';
  g.beginPath();
  g.arc(p[0] + r * 0.05, p[1], r * (E.iris ? 0.6 : 0.95), 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.92)';
  g.beginPath();
  g.arc(p[0] + r * 0.3, p[1] - r * 0.36, r * 0.27, 0, TAU);
  g.fill();
}

function plumage(g, S, L, seed, flat = false) {
  const C = L.colors;
  g.save();
  if (flat) { // painting the texture of the 3D model
    g.fillStyle = css(C.belly);
    g.fillRect(0, 0, flat.w, flat.h);
  } else {
    outline(g, S);
    g.fillStyle = css(C.belly);
    g.fill();
    g.clip();
  }
  // Back colour, with the line where it meets the belly
  const d = L.divide ?? [[0, 0.05], [0.4, 0.0], [0.6, 0.1], [0.75, 0.2], [1, 0.1]];
  patch(g, S, [...d, [1, 1.3], [0, 1.3]], C.back);
  if (C.head) patch(g, S, [[0.76, 1.3], [1, 1.3], [1, -1.3], [0.79, -1.3]], C.head);
  for (const m of L.marks || []) {
    if (m.p) patch(g, S, m.p, m.c, m.a ?? 1);
    else if (m.bars) {
      const [u0, u1, v0, v1, n] = m.bars;
      for (let i = 0; i < n; i++) {
        const u = lerp(u0, u1, i / (n - 1));
        patch(g, S, [[u, v0], [u + 0.012, lerp(v0, v1, 0.5) - 0.05], [u, v1], [u - 0.013, lerp(v0, v1, 0.5)]], m.c, m.a ?? 0.85);
      }
    } else if (m.streaks) {
      const [u0, u1, v0, v1, n] = m.streaks;
      g.strokeStyle = css(m.c, m.a ?? 0.8);
      g.lineWidth = m.w ?? 1.2;
      g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const u = lerp(u0, u1, hash(i, 3)), v = lerp(v0, v1, hash(i, 7));
        g.moveTo(...uv(S, u, v));
        g.lineTo(...uv(S, u - (m.l ?? 0.03), v));
      }
      g.stroke();
    }
  }
  // Fine feather texture, then form shading
  g.lineWidth = 0.7;
  g.lineCap = 'round';
  for (const [col, off] of [['rgba(255,252,240,.2)', 0], ['rgba(14,20,36,.16)', 50]]) {
    g.strokeStyle = col;
    g.beginPath();
    for (let i = 0; i < 46; i++) {
      const u = 0.03 + hash(i + off, seed) * 0.9, v = hash(i + off, seed + 5) * 1.8 - 0.9;
      const a = uv(S, u, v), b = uv(S, u - 0.03, v * 0.97 - 0.03);
      g.moveTo(...a);
      g.lineTo(...b);
    }
    g.stroke();
  }
  if (flat) return g.restore();
  patch(g, S, [[0, -0.35], [0.5, -0.45], [0.8, -0.5], [1, -0.5], [1, -1.3], [0, -1.3]], '#16203a', 0.13);
  patch(g, S, [[0, -0.68], [0.5, -0.74], [0.85, -0.76], [0.85, -1.3], [0, -1.3]], '#16203a', 0.14);
  patch(g, S, [[0.05, 0.62], [0.5, 0.6], [0.9, 0.62], [0.97, 1.3], [0.05, 1.3]], '#fff6dc', 0.13);
  g.restore();
}

function down(g, S, L, seed) {
  // Fluffy outline for chicks
  g.lineCap = 'round';
  g.lineWidth = Math.max(0.8, S.H * 0.05);
  for (const side of [1, -1]) {
    g.strokeStyle = css(shade(side > 0 ? L.colors.back : L.colors.belly, side > 0 ? 0.12 : -0.05), 0.85);
    g.beginPath();
    for (let i = 0; i < 40; i++) {
      const u = i / 40 + hash(i, seed) * 0.02;
      if (u > 0.95) continue;
      const a = uv(S, u, side * 0.9), b = uv(S, u - 0.03, side * (1.1 + hash(i, seed + 2) * 0.16));
      g.moveTo(...a);
      g.lineTo(...b);
    }
    g.stroke();
  }
}

/**
 * Draws a bird facing right with its torso centre at (x, y).
 * pose: open 0..1, beat, lag, up, fold, stand, pitch, gape, head, neck, stretch, crouch, walk, walking, strike, fan, blink, ring
 */
export function drawBird(g, L, pose, x, y, scale = 1, dir = 1) {
  g.save();
  g.translate(x, y);
  g.scale(scale * dir, scale);
  if (pose.pitch) g.rotate(-pose.pitch);
  const S = spine(L, pose);
  const seed = L.seed || 1;
  const open = pose.open ?? 1;
  if (pose.stand > 0.5 && pose.footY === undefined) pose = { ...pose, footY: standHeight(L) };
  if (open > 0.05 && !L.chick) wing(g, S, L, { ...pose, fold: Math.max(pose.fold || 0, 1 - open) }, -1);
  leg(g, S, L, pose, false);
  tail(g, S, L, pose);
  if (L.legs.front !== false && (pose.stand || 0) > 0.5) leg(g, S, L, pose, true);
  bill(g, S, L, pose);
  plumage(g, S, L, seed);
  if (L.fluff) down(g, S, L, seed);
  if (L.tufts) {
    const p = uv(S, 0.86, 0.85);
    g.fillStyle = css(L.tufts);
    g.beginPath();
    g.moveTo(p[0] - S.hr * 0.35, p[1] + 1);
    g.lineTo(p[0] - S.hr * 0.3, p[1] - S.hr * 0.62 * (pose.tufts ?? 1));
    g.lineTo(p[0] + S.hr * 0.22, p[1] + 1);
    g.fill();
  }
  eye(g, S, L, pose);
  if (L.over) L.over(g, S, uv, pose);
  if (L.chick) stub(g, S, L, pose);
  else if (open > 0.05) wing(g, S, L, { ...pose, fold: Math.max(pose.fold || 0, 1 - open) }, 1);
  else foldedWing(g, S, L);
  if ((pose.stand || 0) <= 0.5) leg(g, S, L, pose, true);
  g.restore();
}

function stub(g, S, L, pose) {
  const p = uv(S, 0.46, 0.2), w = S.th * 0.26;
  const a = 0.5 + (pose.beat || 0) * 0.9;
  g.save();
  g.translate(p[0], p[1]);
  g.rotate(a - 0.4 - S.pitch);
  g.fillStyle = css(shade(L.colors.back, -0.1));
  g.beginPath();
  g.ellipse(-w * 0.7, 0, w, S.H * 0.15, 0, 0, TAU);
  g.fill();
  g.restore();
}

/** Distance from the torso centre down to the soles when standing, before scale. */
export function standHeight(L) {
  return L.body[1] * 0.42 + L.legs.len * 0.92;
}

/** Wing motion for a flapping cycle. phase in turns. */
export function flapPose(phase, amp = 1) {
  const p = phase * TAU;
  return { beat: Math.sin(p), lag: Math.sin(p - 0.9), up: Math.max(0, Math.cos(p)), amp };
}

/** Low-detail bird for distant flocks: a few strokes. */
export function drawFar(g, x, y, s, beat, color, dir = 1, neck = 0) {
  g.save();
  g.translate(x, y);
  g.scale(s * dir, s);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-6 - neck * 0.4, 0.3);
  g.quadraticCurveTo(0, -2.2, 5 + neck, -0.6);
  g.quadraticCurveTo(0, 2.4, -6 - neck * 0.4, 0.3);
  for (const k of [1, 0.75]) {
    const by = -beat * 8 * k;
    g.moveTo(2.4, -0.5);
    g.quadraticCurveTo(1.2, by * 0.8 - 1, -2.5, by - 0.5);
    g.quadraticCurveTo(-1.6, by * 0.4, -1.8, -0.2);
  }
  g.fill();
  g.restore();
}
export { uv, spine, plumage, N as RINGS };
