// Keyboard, mouse and touch, all reduced to the same few commands.
import { noInput } from './player.js';
import { clamp } from '../util.js';

const KEY = { KeyW: 'w', ArrowUp: 'w', KeyS: 's', ArrowDown: 's', KeyA: 'a', ArrowLeft: 'a', KeyD: 'd', ArrowRight: 'd', Space: 'up', ShiftLeft: 'down', ShiftRight: 'down', KeyE: 'act', Enter: 'act', KeyQ: 'call', KeyF: 'power' };
export class Input {
  constructor(view) {
    this.k = {};
    this.once = {};
    this.lx = this.ly = 0;
    this.stick = { x: 0, y: 0 };
    this.on = false;
    this.sens = 1;
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) this.onpause?.(); return; }
      const a = KEY[e.code];
      if (!a || !this.on || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      if (!e.repeat) { this.k[a] = true; this.once[a] = true; this.touchless = true; }
    });
    addEventListener('keyup', (e) => { const a = KEY[e.code]; if (a) this.k[a] = false; });
    addEventListener('blur', () => { this.k = {}; });
    // Mouse: click the view to steer with it, or drag
    view.addEventListener('mousedown', (e) => { if (!this.on || e.button) return; this.drag = true; if (!document.pointerLockElement) { try { view.requestPointerLock?.()?.catch?.(() => {}); } catch { /* dragging still works */ } } });
    addEventListener('mouseup', () => (this.drag = false));
    addEventListener('mousemove', (e) => { if (this.on && (document.pointerLockElement === view || this.drag)) { this.lx += clamp(e.movementX, -160, 160) * 0.0024 * this.sens; this.ly += clamp(e.movementY, -160, 160) * 0.0021 * this.sens; } });
    this.touch(view);
  }
  touch(view) {
    const root = document.querySelector('#touch'), s = document.querySelector('#stick'), nub = s.firstElementChild;
    const enable = () => { document.body.classList.add('touch'); if (this.on) root.classList.remove('hide'); };
    if (matchMedia('(pointer: coarse)').matches) enable();
    addEventListener('touchstart', enable, { once: true, passive: true });
    let id = null;
    const move = (e) => { for (const t of e.changedTouches) if (t.identifier === id) { const r = s.getBoundingClientRect(), x = clamp((t.clientX - r.left - 66) / 48, -1, 1), y = clamp((t.clientY - r.top - 66) / 48, -1, 1); this.stick = { x, y: -y }; nub.style.transform = `translate(${x * 40}px, ${y * 40}px)`; } e.preventDefault(); };
    s.addEventListener('touchstart', (e) => { id = e.changedTouches[0].identifier; move(e); }, { passive: false });
    s.addEventListener('touchmove', move, { passive: false });
    for (const ev of ['touchend', 'touchcancel']) s.addEventListener(ev, () => { id = null; this.stick = { x: 0, y: 0 }; nub.style.transform = ''; });
    for (const b of document.querySelectorAll('#pads button')) {
      const a = b.dataset.k;
      b.addEventListener('touchstart', (e) => { this.k[a] = true; this.once[a] = true; e.preventDefault(); }, { passive: false });
      for (const ev of ['touchend', 'touchcancel']) b.addEventListener(ev, () => (this.k[a] = false));
    }
    let look = null;
    view.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; look = { id: t.identifier, x: t.clientX, y: t.clientY }; }, { passive: true });
    view.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (look && t.identifier === look.id) { this.lx += (t.clientX - look.x) * 0.0062; this.ly += (t.clientY - look.y) * 0.005; look.x = t.clientX; look.y = t.clientY; } }, { passive: true });
  }
  read() {
    const i = noInput(), k = this.k, o = this.once;
    i.x = clamp((k.d ? 1 : 0) - (k.a ? 1 : 0) + this.stick.x, -1, 1);
    i.y = clamp((k.w ? 1 : 0) - (k.s ? 1 : 0) + this.stick.y, -1, 1);
    i.up = !!k.up || !!o.up;
    i.down = !!k.down;
    i.upHit = !!o.up;
    i.actHeld = !!k.act;
    i.callHeld = !!k.call;
    i.act = !!o.act;
    i.call = !!o.call;
    i.power = !!o.power;
    i.aHit = !!o.a;
    i.dHit = !!o.d;
    i.lookX = this.lx;
    i.lookY = this.ly;
    this.lx = this.ly = 0;
    this.once = {};
    return i;
  }
  clear() { this.k = {}; this.once = {}; this.lx = this.ly = 0; }
}
