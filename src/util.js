export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent approach: moves a toward b at `rate` per second. */
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Stable random number in 0..1 for an integer cell and a seed. */
export function hash(i, seed = 0) {
  let t = (Math.imul(i | 0, 374761393) + Math.imul(seed | 0, 668265263)) | 0;
  t = Math.imul(t ^ (t >>> 13), 1274126177);
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash(i, seed), hash(i + 1, seed), u) * 2 - 1;
}
export function fbm(x, seed = 0, oct = 4) {
  let a = 0.5, s = 0, n = 0;
  for (let o = 0; o < oct; o++) {
    s += a * noise(x, seed + o * 17);
    n += a;
    x *= 2.03;
    a *= 0.5;
  }
  return s / n;
}
export function strSeed(str) {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

const cache = new Map();
export function rgb(hex) {
  if (Array.isArray(hex)) return hex;
  let c = cache.get(hex);
  if (!c) {
    const h = hex.slice(1);
    const f = h.length === 3 ? [...h].map((x) => x + x).join('') : h;
    c = [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16));
    cache.set(hex, c);
  }
  return c;
}
export function mix(a, b, t) {
  const p = rgb(a), q = rgb(b);
  return [0, 1, 2].map((i) => Math.round(lerp(p[i], q[i], t)));
}
export const css = (c, a = 1) => {
  const [r, g, b] = rgb(c);
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
};
export const shade = (c, k) => (k < 0 ? mix(c, '#101a2b', -k) : mix(c, '#fff8e8', k));
