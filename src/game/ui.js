// The interface: what you read while playing, and the pages between chapters.
import { clamp } from '../util.js';

const $ = (s) => document.querySelector(s);
const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const FEATHER = '<svg viewBox="0 0 24 24"><path d="M20 3C12 3 6 8 5 16l-2 5 1.4.6L6.500 17C14 17.500 19 13 20 3zM8 14c3-4 6-6 9-8-2 3-5 6-9 8z"/></svg>';

export class UI {
  constructor() {
    this.root = $('#ui');
    this.hud = el(`<div id="hud" class="hide"><div id="red"></div><div id="task"><h2></h2><p></p><div class="n"></div></div>
      <div id="way" class="hide"><span></span><div class="t"><b></b></div></div>
      <div id="body"><div class="r"><span>Health</span><div class="f">${FEATHER.repeat(3)}</div></div><div class="r"><span>Food</span><div class="m food"><b></b></div></div><div class="r"><span>Breath</span><div class="m breath"><b></b></div></div></div>
      <div id="keys"></div><div id="mark" class="hide"></div><div id="arrow" class="hide"></div><div id="alarm" class="hide"></div>
      <svg id="echo" class="hide" viewBox="0 0 118 118"><circle cx="59" cy="59" r="26" fill="none" stroke="#fff" stroke-width="5"/><circle class="c" cx="59" cy="59" r="50" fill="none" stroke="#ffcf5a" stroke-width="5"/><text x="59" y="67" text-anchor="middle" font-family="Slab" font-weight="600" font-size="23" fill="#fff"></text></svg>
      <div id="probe" class="hide"><b></b></div><div id="do" class="hide"><span></span><div class="h"><b></b></div></div><canvas id="strip" class="hide" width="1200" height="300" style="width:min(600px,92vw)"></canvas><div id="say" role="status"><span></span></div></div>`);
    this.root.append(this.hud);
    this.fade = $('#fade');
    this.q = {};
    for (const id of ['task', 'way', 'body', 'keys', 'mark', 'arrow', 'alarm', 'echo', 'probe', 'do', 'strip', 'say', 'red']) this.q[id] = this.hud.querySelector('#' + id);
    this.last = {};
  }
  show(k, on) { this.q[k].classList.toggle('hide', !on); if (k === 'strip') this.q.say.style.bottom = on ? '195px' : ''; }
  play(on) { this.q.say.classList.remove('on'); this.hud.classList.toggle('hide', !on); $('#pause').classList.toggle('hide', !on); $('#touch').classList.toggle('hide', !on || !document.body.classList.contains('touch')); }
  task(m, n, of, bar) {
    const key = m ? `${m.t}|${n}|${of}|${bar === undefined ? '' : Math.round(bar * 100)}` : '';
    if (key === this.last.task) return;
    this.last.task = key;
    this.show('task', !!m);
    if (!m) return;
    this.q.task.children[0].textContent = m.t;
    this.q.task.children[1].innerHTML = this.keysIn(m.d);
    const box = this.q.task.children[2];
    box.innerHTML = bar !== undefined ? `<div class="bar"><b style="width:${bar * 100}%"></b></div>` : of > 1 ? (of <= 8 ? '<i class="on"></i>'.repeat(n) + '<i></i>'.repeat(Math.max(0, of - n)) : '') + `<span>${n} of ${of}</span>` : '';
    box.classList.toggle('hide', !box.innerHTML);
  }
  /** Turns the key names inside a sentence into keycaps. */
  keysIn(s) {
    const T = document.body.classList.contains('touch'), names = { Q: 'Call', E: 'Act', F: 'Power', Space: 'Up', Shift: 'Down' };
    return esc(s).replace(/\b(Space|Shift|W|A|S|D|E|Q|F)\b(?!')/g, (k, _, i, all) => (k === 'A' && !/^( or D|, S)/.test(all.slice(i + 1, i + 6)) ? k : T && names[k] ? `<b>${names[k]}</b>` : `<kbd>${k}</kbd>`));
  }
  body(P) {
    const h = this.q.body, L = this.last;
    const f = Math.round((P.energy / P.fat) * 100), b = Math.round(P.breath * 100);
    if (L.f !== f || L.fat !== P.fat) { const m = h.querySelector('.food'); m.firstChild.style.width = f + '%'; m.classList.toggle('low', P.energy < 20); L.f = f; L.fat = P.fat; }
    if (L.b !== b) { const m = h.querySelector('.breath'); m.firstChild.style.width = b + '%'; m.classList.toggle('low', !!P.spent); L.b = b; }
    if (L.h !== P.health) { h.querySelectorAll('svg').forEach((s, i) => s.classList.toggle('on', i < P.health)); L.h = P.health; }
    const r = clamp((P.hurtT - 1.4) * 1.2);
    if (r !== L.r) { this.q.red.style.opacity = r; L.r = r; }
  }
  keys(html) { if (html !== this.last.keys) { this.last.keys = html; this.q.keys.innerHTML = html; } }
  power(ready) { const p = this.q.keys.querySelector('#power'); if (p) p.classList.toggle('wait', !ready); }
  say(text, secs) {
    const s = this.q.say;
    s.firstChild.innerHTML = this.keysIn(text);
    s.classList.add('on');
    clearTimeout(this.sayT);
    this.sayT = setTimeout(() => s.classList.remove('on'), (secs ?? 2 + text.length * 0.055) * 1000);
  }
  act(o, held = 0) {
    const key = o ? (o.key || 'E') + o.text + !!o.hold : '';
    if (key !== this.last.act) {
      this.last.act = key;
      this.show('do', !!o);
      if (o) {
        const T = document.body.classList.contains('touch');
        this.q.do.firstChild.innerHTML = `<kbd>${T ? { E: 'Act', Q: 'Call' }[o.key || 'E'] || o.key : o.key || 'E'}</kbd> ${esc(o.text)}`;
        this.q.do.children[1].classList.toggle('hide', !o.hold);
      }
    }
    if (o?.hold) this.q.do.children[1].firstChild.style.width = clamp(held / o.hold) * 100 + '%';
    const p = o && o.signal !== undefined;
    this.show('probe', p);
    if (p) { this.q.probe.firstChild.style.width = o.signal * 100 + '%'; this.q.probe.classList.toggle('hit', !!o.hit); }
  }
  /** Gold marker on the thing the mission points at, held at the screen edge when out of view. */
  mark(p, label) {
    const m = this.q.mark;
    this.show('mark', !!p);
    if (!p) return;
    m.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translateX(-50%)`;
    m.classList.toggle('edge', p.edge);
    if (label !== this.last.mark) { m.textContent = label; this.last.mark = label; }
  }
  alarm(text, now, angle) {
    const k = text ? text + now : '';
    if (k !== this.last.alarm) { this.last.alarm = k; this.show('alarm', !!text); this.show('arrow', !!text); this.q.alarm.textContent = text || ''; this.q.alarm.classList.toggle('now', !!now); this.q.arrow.classList.toggle('now', !!now); }
    if (text) this.q.arrow.style.transform = `rotate(${angle}rad)`;
  }
  /** A ring that closes on the moment to press. t runs from 1 to 0. */
  echo(t, key = 'Q') {
    this.show('echo', t !== null);
    if (t === null) return;
    const c = this.q.echo.querySelector('.c');
    c.setAttribute('r', 26 + clamp(t, -0.3, 1) * 31);
    c.setAttribute('stroke', Math.abs(t) < 0.28 ? '#9dff7a' : '#ffcf5a');
    this.q.echo.querySelector('text').textContent = key;
  }
  way(k, text) { this.show('way', k !== null); if (k === null) return; this.q.way.querySelector('b').style.left = clamp(k) * 100 + '%'; if (text !== this.last.way) { this.last.way = text; this.q.way.firstChild.textContent = text; } }
  async black(on) { this.fade.classList.toggle('on', on); await new Promise((r) => setTimeout(r, this.fast ? 0 : 600)); }

  /** Shows a page and resolves with the value of the button pressed. */
  page(html, id = '') {
    this.open = true;
    document.exitPointerLock?.();
    const p = el(`<div class="page" ${id ? `id="${id}"` : ''} role="dialog"><div class="card">${html}</div></div>`);
    this.root.append(p);
    this.pageEl = p;
    const first = p.querySelector('.btn');
    first?.focus({ preventScroll: true });
    return new Promise((ok) => {
      const done = (v) => { p.remove(); this.open = false; this.pageEl = null; this.onpage?.(); ok(v); };
      this.closePage = done;
      p.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.dataset.stay) done(b.value || b.dataset.v || true); });
    });
  }
}
export { $, el };
