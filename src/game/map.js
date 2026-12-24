// The route on a real map: coastlines from Natural Earth, stops and path from the roster.
import land from 'world-atlas/land-50m.json';
import { feature } from 'topojson-client';
import { clamp, lerp } from '../util.js';

let polys;
const shapes = () => (polys ??= feature(land, land.objects.land).features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)));
/** Longitudes made continuous, so that a line may cross the Pacific. */
const unwrap = (pts) => { const o = []; for (const [la, lo] of pts) { let l = lo; if (o.length) { const p = o.at(-1)[1]; while (l - p > 180) l -= 360; while (l - p < -180) l += 360; } o.push([la, l]); } return o; };
const merc = (la) => (Math.log(Math.tan(Math.PI / 4 + (clamp(la, -82, 84) * Math.PI) / 360)) * 180) / Math.PI;

export class RouteMap {
  constructor(bird) {
    this.bird = bird;
    const all = unwrap([...bird.path, ...(bird.return_path?.points || [])]);
    this.path = all.slice(0, bird.path.length);
    this.back = bird.return_path?.points?.length ? [this.path.at(-1), ...all.slice(bird.path.length)] : [];
    this.stops = bird.route.map((s) => { let l = s.lon, b = null; for (const k of [-360, 0, 360]) for (const [la, lo] of this.path) { const d = Math.abs(l + k - lo) + Math.abs(s.lat - la); if (!b || d < b.d) b = { d, k }; } return [s.lat, l + b.k]; });
    // Where along the path each stop lies
    this.at = this.stops.map(([la, lo]) => { let b = 0, bd = 1e9; this.path.forEach((p, i) => { const d = Math.hypot(p[0] - la, p[1] - lo); if (d < bd) { bd = d; b = i; } }); return b; });
    this.at[0] = 0;
    for (let i = 1; i < this.at.length; i++) if (this.at[i] <= this.at[i - 1]) { const la = this.at[i - 1]; const nx = this.path.findIndex((p, j) => j > la && Math.hypot(p[0] - this.stops[i][0], p[1] - this.stops[i][1]) < 6); this.at[i] = nx > 0 ? nx : Math.min(this.path.length - 1, la + 1); }
  }
  /** Points of one leg, from stop i to i + 1. The leg after the last stop is the way home. */
  legPts(i) { return i >= this.stops.length - 1 ? this.back : [this.stops[i], ...this.path.slice(this.at[i] + 1, this.at[i + 1]), this.stops[i + 1]]; }
  km(i) {
    const p = this.legPts(i), R = 6371, r = Math.PI / 180;
    let s = 0;
    for (let j = 1; j < p.length; j++) { const [a, b] = p[j - 1], [c, d] = p[j], q = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2; s += 2 * R * Math.asin(Math.sqrt(q)); }
    return Math.max(10, Math.round(s / 10) * 10);
  }
  view(w, h, pts, pad) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [la, lo] of pts) { const y = merc(la); x0 = Math.min(x0, lo); x1 = Math.max(x1, lo); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const s = Math.min((w - pad * 2) / Math.max(12, x1 - x0), (h - pad * 2) / Math.max(12, y1 - y0));
    return { s, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w, h };
  }
  draw(c, o = {}) {
    const g = c.getContext('2d'), w = c.width, h = c.height, pts = [...this.path, ...this.back];
    const V = this.view(w, h, pts, o.pad ?? Math.min(w, h) * 0.13), X = (lo) => (lo - V.cx) * V.s + w / 2, Y = (la) => h / 2 - (merc(la) - V.cy) * V.s;
    if (!this.base || this.base.width !== w || this.base.height !== h) {
      // The land is drawn once
      const b = (this.base = document.createElement('canvas'));
      b.width = w; b.height = h;
      const q = b.getContext('2d');
      q.fillStyle = '#a9c4cb';
      q.fillRect(0, 0, w, h);
      q.fillStyle = '#eef0e4';
      q.strokeStyle = '#6d8c93';
      q.lineWidth = Math.max(0.7, w / 1400);
      for (const off of [-360, 0, 360]) {
        if (X(180 + off) < 0 || X(-180 + off) > w) continue;
        q.beginPath();
        for (const p of shapes()) for (const ring of p) { ring.forEach(([lo, la], i) => (i && Math.abs(ring[i - 1][0] - lo) < 90 ? q.lineTo(X(lo + off), Y(la)) : q.moveTo(X(lo + off), Y(la)))); q.closePath(); }
        q.fill('evenodd');
        // Coast line, without the cuts that the data makes along the date line and the pole
        q.beginPath();
        for (const p of shapes()) for (const ring of p) { let up = true; ring.forEach(([lo, la], i) => { const n = ring[i - 1], cut = Math.abs(lo) > 179.9 || la < -84 || (n && Math.abs(n[0] - lo) > 90); if (cut) { up = true; return; } if (up) q.moveTo(X(lo + off), Y(la)); else q.lineTo(X(lo + off), Y(la)); up = false; }); }
        q.stroke();
      }
      q.strokeStyle = 'rgba(40,80,90,.16)';
      q.lineWidth = 1;
      for (const la of [-60, -30, 0, 30, 60]) { q.beginPath(); q.moveTo(0, Y(la)); q.lineTo(w, Y(la)); q.stroke(); }
    }
    g.drawImage(this.base, 0, 0);
    const k = w / 1000, ring = o.color || '#c8372c';
    const line = (p, t = 1) => { g.beginPath(); const n = (p.length - 1) * t; let last = null; for (let i = 0; i <= Math.ceil(n); i++) { const a = p[Math.min(i, p.length - 1)], b = p[Math.max(0, i - 1)], f = i > n ? n - (i - 1) : 1, la = lerp(b[0], a[0], f), lo = lerp(b[1], a[1], f); last = [X(lo), Y(la)]; i ? g.lineTo(...last) : g.moveTo(...last); } g.stroke(); return last; };
    g.lineCap = g.lineJoin = 'round';
    g.setLineDash([k * 3, k * 9]);
    g.lineWidth = 3 * k;
    g.strokeStyle = 'rgba(24,39,43,.5)';
    line(this.path);
    if (this.back.length) { g.globalAlpha = 0.6; line(this.back); g.globalAlpha = 1; }
    g.setLineDash([]);
    g.strokeStyle = ring;
    g.lineWidth = 5.5 * k;
    let head = null;
    const done = o.leg ?? -1;
    for (let i = 0; i <= done; i++) { const p = this.legPts(i); if (p.length > 1) head = line(p, i === done ? o.t ?? 1 : 1); }
    this.stops.forEach(([la, lo], i) => {
      const x = X(lo), y = Y(la), was = i <= done + (o.t >= 1 ? 1 : 0) || i === 0;
      g.beginPath();
      g.arc(x, y, 8 * k, 0, 7);
      g.fillStyle = was ? ring : '#fff';
      g.fill();
      g.lineWidth = 3 * k;
      g.strokeStyle = was ? '#fff' : '#18272b';
      g.stroke();
    });
    if (o.labels) {
      g.font = `600 ${Math.round(17 * k)}px Slab, serif`;
      g.textBaseline = 'middle';
      const used = [];
      this.bird.route.forEach((s, i) => {
        const [la, lo] = this.stops[i], x = X(lo), y = Y(la), t = `${i + 1}  ${s.name.split(',')[0]}`, tw = g.measureText(t).width + 14 * k, right = x + tw + 18 * k < w;
        let ly = y;
        for (const u of used) if (Math.abs(u.y - ly) < 25 * k && Math.abs(u.x - x) < tw + 30 * k) ly = u.y + 26 * k;
        if (ly > h - 14 * k) ly = y - 28 * k;
        used.push({ x, y: ly });
        const lx = right ? x + 15 * k : x - 15 * k - tw;
        g.fillStyle = 'rgba(24,39,43,.86)';
        g.beginPath();
        g.roundRect(lx, ly - 12 * k, tw, 24 * k, 5 * k);
        g.fill();
        g.fillStyle = '#fff';
        g.fillText(t, lx + 7 * k, ly + k);
      });
    }
    if (head && o.t !== undefined && o.t < 1) { g.beginPath(); g.arc(head[0], head[1], 10 * k, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 5 * k; g.strokeStyle = ring; g.stroke(); }
  }
}
