// A simple player for tests. It uses the same commands as a person: keys and mouse, nothing else.
window.makeBot = (game) => {
  const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a)), cl = (v, a, b) => Math.min(b, Math.max(a, v));
  const no = () => ({ x: 0, y: 0, up: false, down: false, act: false, actHeld: false, call: false, callHeld: false, power: false, upHit: false, aHit: false, dHit: false, lookX: 0, lookY: 0 });
  let T = 0, tap = {}, mem = {};
  const every = (k, s) => { if (T - (tap[k] ?? -9) >= s) { tap[k] = T; return true; } return false; };
  const near = (list, P) => list.filter((q) => q.on).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y, a.z - P.z) - Math.hypot(b.x - P.x, b.y - P.y, b.z - P.z))[0];

  function strip(m, i) {
    const s = m.strip;
    if (!s || s.over || s.listen || !s.notes) return;
    for (const n of s.notes) { if (n.state === 0 && Math.abs(s.t - n.t) < 0.06 && every('n' + n.t + s.end, 0.5)) i.call = true; if (s.t > n.t - 0.05 && s.t < n.t + n.d) i.callHeld = true; }
  }
  function fly(P, to, i, o = {}) {
    const dx = to.x - P.x, dz = to.z - P.z, d = Math.hypot(dx, dz), dy = to.y - P.y, da = ang(Math.atan2(-dz, dx) - P.cam), F = P.F;
    if (P.mode === "ground" || P.mode === "float" || P.mode === "perch") { if (d > 6 || dy > 2 || P.y < 0.3) i.up = Math.floor(T * 3) % 2 === 0; else { i.y = 1; } i.lookX = -cl(da, -0.12, 0.12); return d; }
    // Too close for the turning circle: fly on a little first
    if (d < 9 && Math.abs(da) > 1.1 && !F.hover) mem.out = T + 1.1;
    if ((mem.out || 0) > T) { i.y = 0; } else i.lookX = -cl(da, -0.1, 0.1);
    const want = cl(Math.atan2(dy, Math.max(d, 3)), -1, 0.7);
    i.lookY = -cl(want - P.look, -0.08, 0.08);
    if (dy > 1.2 && P.breath > (mem.tired ? 0.5 : 0.08)) { i.up = true; mem.tired = false; } else if (P.breath <= 0.08) mem.tired = true;
    i.y = o.fast && d > 14 && P.breath > 0.3 ? 1 : d < 5 && F.hover ? (d < 1.5 ? -0.8 : -0.3) : d < 12 && !F.hover ? -0.4 : 0;
    if (Math.abs(da) > 1 && F.hover) i.y = -0.5;
    return d;
  }
  function walk(P, to, i, soft) { const dx = to.x - P.x, dz = to.z - P.z, a = ang(Math.atan2(-dz, dx) - P.cam); i.lookX = -cl(a, -0.15, 0.15); i.y = Math.cos(a); i.x = -Math.sin(a); if (soft) i.down = true; }
  function eat(G, ids, i) {
    const P = G.P, L = G.life, W = G.W, o = G.offer;
    if (P.carry) {
      if (P.mode === 'perch' || P.mode === 'ground') { i.actHeld = true; return; }
      const p = P.findPerch(W, 90) || L.spot((h) => h > 0.8, P, 5, 200);
      if (o?.text === 'Perch') { i.act = every('act', 0.4); }
      fly(P, { x: p.x, y: p.y + 0.6, z: p.z }, i);
      return;
    }
    const foods = L.food.filter((f) => ids.includes(f.id) && f.on && f.left !== 0 && f.ready !== false);
    if (!foods.length) { fly(P, { x: Math.cos(T * 0.1) * 60, y: 14, z: Math.sin(T * 0.1) * 60 }, i); return; }
    foods.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
    const f = foods[0], m = f.D.mode, d = Math.hypot(f.x - P.x, f.z - P.z);
    if (P.mode === 'perch') { i.up = every('hop', 0.5); return; }
    if (m === 'mud') {
      if (P.mode === 'air') { fly(P, { x: f.x, y: Math.max(0, W.ground(f.x, f.z)) + 0.2, z: f.z }, i); if (d < 9) i.down = true; return; }
      if (P.mode === 'float' || d > 40) { fly(P, { x: f.x, y: f.y + 5, z: f.z }, i); return; }
      if (o?.hit) { i.act = every('act', 0.3); return; }
      walk(P, f, i); return;
    }
    if (m === 'fish' && !P.F.under) {
      const q = near(f.items, P);
      if (!q) return;
      const dd = Math.hypot(q.x - P.x, q.z - P.z), high = 9;
      if (mem.dive > T) { i.down = true; const a = ang(Math.atan2(-(q.z - P.z), q.x - P.x) - P.cam); i.lookX = -cl(a, -0.1, 0.1); i.y = dd < 2 ? -1 : 0; return; }
      const s = P.F.hover ? 1.3 : Math.max(3, P.y * 0.5);
      fly(P, { x: q.x, y: high, z: q.z }, i);
      if (dd < s && P.y > 6 && P.y < 16) mem.dive = T + 2.2;
      return;
    }
    if (m === 'deep' || (m === 'fish' && P.F.under)) {
      const q = near(f.items, P);
      if (!q) return;
      if (P.mode === 'under') {
        const dx = q.x - P.x, dz = q.z - P.z, dh = Math.hypot(dx, dz);
        i.lookX = -cl(ang(Math.atan2(-dz, dx) - P.cam), -0.2, 0.2);
        i.lookY = -cl(cl(Math.atan2(q.y - P.y - 0.2, dh), -1, 0.8) - P.look, -0.15, 0.15);
        i.down = q.y < P.y - 0.5 && dh < 5; i.up = P.breath < 0.15 || (q.y > P.y + 0.6 && dh < 4); i.y = 1;
        return;
      }
      if (d > 12) { fly(P, { x: f.x, y: 4, z: f.z }, i); return; }
      if (P.mode === 'float') { if (P.breath > 0.6) i.down = true; else i.y = 0; return; }
      fly(P, { x: f.x, y: 1, z: f.z }, i); i.down = true; return;
    }
    if (m === 'skim' || m === 'air') { const q = near(f.items, P); if (q) fly(P, { x: q.x, y: Math.max(q.y, W.wave ? W.wave(q.x, q.z) + 0.55 : 0), z: q.z }, i); if (m === 'air') { if (P.F.hover && i.y < 0) i.y = -0.1; } return; }
    if (m === 'prey') {
      const q = near(f.items, P) || f, dd = Math.hypot(q.x - P.x, q.z - P.z), over = P.y - q.y;
      if (mem.stoop > T) { const lead = cl(Math.hypot(dd, over) / 34, 0, 1), vx = (f.x - (mem.fx ?? f.x)) / 0.0334, vz = (f.z - (mem.fz ?? f.z)) / 0.0334; const tx = q.x + vx * lead, tz = q.z + vz * lead, a = ang(Math.atan2(-(tz - P.z), tx - P.x) - P.cam); i.lookX = -cl(a, -0.2, 0.2); const w = Math.atan2(q.y - P.y, Math.hypot(tx - P.x, tz - P.z)); i.lookY = -cl(w - P.look, -0.2, 0.2); i.down = over > 3 && w < -0.35; i.y = 1; if (over < -6) mem.stoop = 0; } else { fly(P, { x: q.x, y: q.y + 32, z: q.z }, i, { fast: true }); if (over > 24 && dd < 34) mem.stoop = T + 3.6; }
      mem.fx = f.x; mem.fz = f.z;
      return;
    }
    // On the ground: land next to it, sneak, and take it
    if (o && o.at === f) { if (o.hold) { i.actHeld = true; if (P.mode === 'air' && P.F.back) i.y = -0.6; } else if (!(f.jump > 0.12) || P.mode === 'air') i.act = every('act', 0.3); if (!o.hold || m !== 'flower') return; }
    if (P.mode === 'air') { fly(P, { x: f.x, y: m === 'flower' ? f.y + 0.1 : f.y + 0.4, z: f.z }, i); if (m !== 'flower' && d < 6 && P.y - f.y > 3) i.down = true; return; }
    if (P.F.walk && d < 25 && P.mode === 'ground') walk(P, f, i, f.D.hop && d < 5); else fly(P, { x: f.x, y: f.y + 3, z: f.z }, i);
    if (every('stuckchk', 6)) { if (mem.sx !== undefined && Math.hypot(P.x - mem.sx, P.z - mem.sz) < 0.6 && P.mode === 'ground') mem.hop = T + 1.4; mem.sx = P.x; mem.sz = P.z; }
    if (mem.hop > T) { i.up = Math.floor(T * 6) % 2 === 0; }
  }
  // Walkers are easiest to greet from the ground
  function greet(G, mk, i) {
    const P = G.P, d = Math.hypot(mk.x - P.x, mk.z - P.z), g = G.W.ground(P.x, P.z);
    if (P.mode === 'ground' && d < 16) return;
    if (P.mode === 'perch' && d < 10) return;
    fly(P, mk, i);
    if (P.mode === 'air' && d < 9 && g > 0.3 && P.F.walk) { i.up = false; i.y = -1; i.down = true; }
  }
  function play(G, i) {
    const P = G.P, L = G.life, W = G.W, D = G.director, m = D?.m, dang = L.danger;
    if (G.freeze) return;
    if (G.talk && G.talk.t !== null && Math.abs(G.talk.t) < 0.1) i.call = every('q', 0.4);
    // Danger first
    const raid = m?.k === 'raid';
    if (dang?.key === 'now' && m?.k !== 'freeze') { if (/climb/.test(dang.text) || P.mode !== 'air') { i.up = Math.floor(T * 8) % 2 === 0 || P.mode === 'air'; i.y = 1; if (every('pw', 4)) i.power = true; } else { i.x = 1; i.y = 1; if (every('pw', 4)) i.power = true; } return; }
    if (D?.leg) { // migration flight
      const t = D.marker(), to = { ...t, y: t.y + 0.3 };
      for (const c of W.cells || []) { const d = c.x - P.x; if (d > -30 && d < 120 && Math.abs(c.z - P.z) < c.r + 18) { to.x = P.x + 40; to.z = c.z + (P.z > c.z ? 1 : -1) * (c.r + 25); to.y = P.y; } }
      for (const w of W.wires || []) { const d = w.x - P.x; if (d > -6 && d < 90) to.y = Math.max(to.y, 8 + Math.max(...w.lines.map((l) => Math.max(l.a[1], l.b[1]) + l.h))); }
      fly(P, to, i); if (i.y < 0) i.y = 0;
      return;
    }
    const hungry = P.energy < (mem.hungry ? 45 : 22) && P.canFly && D?.foods; mem.hungry = hungry;
    if (hungry && !['storm', 'rest'].includes(m?.k)) return eat(G, D.foods, i);
    const mk = D?.marker?.();
    if (!m && D && !D.stop) { if (mk) { const f = L.folk.find((q) => q.pinned === false || q.name.startsWith('A str')); if (f) greet(G, mk, i); else fly(P, mk, i); if (f && Math.hypot(mk.x - P.x, mk.y - P.y, mk.z - P.z) < 11 && !G.talk && every('q', 2)) i.call = true; } return; }
    if (!m || m.over) { if (P.mode === 'air') fly(P, { x: Math.cos(T * 0.2) * 40, y: 14, z: Math.sin(T * 0.2) * 40 }, i); return; }
    if (m.k === 'eat') return eat(G, m.f, i);
    if (m.k === 'fuel') return eat(G, D.foods, i);
    if (m.k === 'freeze') { i.down = true; return; }
    if (m.k === 'follow' && m.walk) { if (mk) walk(P, mk, i); return; }
    if (m.k === 'friend') { const d = Math.hypot(mk.x - P.x, mk.y - P.y, mk.z - P.z); if (d < 10 && !G.talk && every('q', 2)) i.call = true; if (['walk', 'perch'].includes(m.f.mode)) greet(G, mk, i); else if (d > 6) fly(P, mk, i); else if (P.mode === 'air') fly(P, { x: mk.x + 4, y: mk.y + 1, z: mk.z }, i); return; }
    if (m.k === 'evade') {
      const h = m.h;
      if (h.type === 'air') { fly(P, { x: Math.cos(T * 0.2) * 50, y: Math.max(0, W.ground(P.x, P.z)) + 10, z: Math.sin(T * 0.2) * 50 }, i); return; }
      if (h.type === 'water') { const t = mk || { x: P.x + 10, y: 0, z: P.z }; fly(P, { x: t.x, y: 2, z: t.z }, i); if (P.mode === 'air' && P.y < 2.4) { i.lookY = P.look; i.up = P.y < 1.2; } return; }
      const d = Math.hypot(h.x - P.x, h.z - P.z);
      if (P.mode === 'ground' && d < 24) return;
      const s = { x: h.x + (P.x - h.x) / (d || 1) * 15, z: h.z + (P.z - h.z) / (d || 1) * 15 };
      if (Math.hypot(s.x - P.x, s.z - P.z) < 5) { if (P.mode === 'air') { i.down = P.y - W.ground(P.x, P.z) > 2; i.y = -0.5; } else if (P.mode === 'perch') i.up = every('hop', 0.6); return; }
      fly(P, { x: s.x, y: Math.max(0, W.ground(s.x, s.z)) + 1, z: s.z }, i); return;
    }
    if (m.k === 'raid') { if (P.mode !== 'air') { i.up = Math.floor(T * 4) % 2 === 0; return; } fly(P, { x: mk.x, y: mk.y - 0.6, z: mk.z }, i); if (i.y < 0) i.y = 0; return; }
    if (m.k === 'storm') { if (m.safe && !W.sea) return; if (W.sea) { fly(P, { x: P.x + Math.cos(P.cam) * 20, y: 1.8, z: P.z - Math.sin(P.cam) * 20 }, i); return; } if (mk) { if (P.mode === 'ground' && Math.hypot(mk.x - P.x, mk.z - P.z) < 14) walk(P, mk, i); else { fly(P, { ...mk, y: mk.y - 0.8 }, i); if (G.offer?.text === 'Perch') i.act = every('act', 0.4); if (Math.hypot(mk.x - P.x, mk.z - P.z) < 5) i.down = true; } } return; }
    if (m.k === 'rest') { if (G.offer?.hold) { i.actHeld = true; } if (mk) { const t = { x: mk.x, y: mk.y - 0.8, z: mk.z }; if (P.mode === 'ground' && Math.hypot(t.x - P.x, t.z - P.z) < 10 && Math.abs(t.y - P.y) < 2) walk(P, t, i); else fly(P, t, i); } return; }
    if (m.k === 'thermal') { if (P.lift > 0.4) { const a = Math.atan2(-(m.T.z - P.z), m.T.x - P.x), d = Math.hypot(m.T.x - P.x, m.T.z - P.z); i.lookX = -cl(ang(a + (d < 7 ? 1.4 : 0.9) - P.cam), -0.06, 0.06); i.y = -0.2; if (P.mode !== 'air') i.up = Math.floor(T * 4) % 2 === 0; } else fly(P, mk, i); return; }
    if (m.how === 'dive' && m.goal > 0) { const a = ang(Math.atan2(-(mk.z - P.z), mk.x - P.x) - P.cam); i.lookX = -cl(a, -0.1, 0.1); i.down = true; return; }
    if (mk) fly(P, { ...mk, y: m.k === 'trap' || m.k === 'nets' ? Math.max(mk.y, 2) : mk.y }, i);
  }
  const read = () => {
    const i = no(), m = game.mode;
    if (!m) return i;
    if (m.P) play(m, i);
    else if (m.capG) {
      if (m.phase === 'peck') { const n = m.chips.length, c = m.chips[((m.sel % n) + n) % n]; if (!c.visible) i.dHit = every('d', 0.2); else if (Math.abs(m.ring) < 0.1) i.upHit = every('u', 0.2); } else i.up = true;
    } else if (m.eggs) i.upHit = Math.abs(m.ring) < 0.1 && every('u', 0.2);
    else if (m.lift !== undefined) i.upHit = (m.n >= m.of || Math.abs(m.ring) < 0.1) && every('u', 0.2);
    else if (m.strip) { strip(m, i); if (m.state === 'offer') i.act = every('act', 0.4); }
    return i;
  };
  game.input.read = read;
  return { step(dt) { T += dt; game.tick(dt); }, get t() { return T; }, mem };
};
