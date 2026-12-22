// La pellicola: l'intera esecuzione su un canvas. Lo sfondo (costoso) si
// ridisegna solo quando cambiano vista o contenuto; la testina a ogni passo.
import { STR, PTR, CHAR, BOOL } from './types.js';

export const DYES = ['#35c5e8', '#f0479b', '#ffd83a', '#8be04e', '#ff8a3c', '#b79bff'];
const RAMP = [[38, 32, 104], [139, 30, 141], [232, 66, 122], [255, 160, 60], [255, 244, 140]];
export function ramp(x) {
  x = Math.max(0, Math.min(1, x)) * (RAMP.length - 1); const i = Math.min(RAMP.length - 2, Math.floor(x)), f = x - i;
  return `rgb(${RAMP[i].map((c, k) => Math.round(c + (RAMP[i + 1][k] - c) * f)).join()})`;
}
const HOLE = 20, FONT = '13px "JetBrains Mono", monospace';

export class Film {
  constructor(canvas) {
    this.cv = canvas; this.cx = canvas.getContext('2d'); this.bg = document.createElement('canvas');
    this.mode = 'lines'; this.pos = 0; this.a = 0; this.b = 1; this.vm = null; this.focus = null; this.dirty = true;
    this.ro = new ResizeObserver(() => { this.dirty = true; this.draw(); }); this.ro.observe(canvas);
  }
  load(vm, ins) { this.vm = vm; this.ins = ins; this.n = Math.max(1, vm.stepCount); this.a = 0; this.b = this.n; this.focus = null; this.dirty = true; }
  view(a, b) {
    const w = Math.max(Math.min(12, this.n), Math.min(this.n, b - a));
    this.a = Math.max(0, Math.min(this.n - w, a)); this.b = this.a + w; this.dirty = true;
  }
  zoom(f, at = this.pos) { const r = (at - this.a) / (this.b - this.a), w = (this.b - this.a) * f; this.view(at - r * w, at - r * w + w); this.draw(); }
  follow() { const w = this.b - this.a; if (this.pos < this.a || this.pos > this.b - w * 0.05) if (w < this.n) this.view(this.pos - w * 0.15, this.pos + w * 0.85); }
  x(s) { return (s - this.a) / (this.b - this.a) * this.w; }
  step(px) { return Math.max(0, Math.min(this.n, this.a + px / this.w * (this.b - this.a))); }

  draw() {
    const { cv, cx } = this, dpr = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    if (this.w !== w || this.h !== h || this.dpr !== dpr) { Object.assign(this, { w, h, dpr, dirty: true }); for (const c of [cv, this.bg]) { c.width = w * dpr; c.height = h * dpr; } }
    if (this.dirty) { this.dirty = false; this.paint(); }
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(this.bg, 0, 0); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!this.vm) return;
    const x = this.x(this.pos);
    cx.fillStyle = 'rgba(8,9,10,.52)'; cx.fillRect(x, HOLE, w - x, h - 2 * HOLE); // il futuro, non ancora proiettato
    cx.fillStyle = '#ff3b38'; cx.fillRect(x - 1, 0, 3, h);
    cx.beginPath(); cx.moveTo(x - 8, 0); cx.lineTo(x + 9, 0); cx.lineTo(x + .5, 13); cx.fill();
  }
  paint() {
    const c = this.c = this.bg.getContext('2d'), { w, h } = this;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.fillStyle = '#08090a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#17191b'; c.fillRect(0, HOLE, w, h - 2 * HOLE);
    // Perforazioni: scorrono con la pellicola quando ci si sposta.
    const gap = 26, off = -((this.vm ? this.a / (this.b - this.a) * w : 0) % gap);
    c.fillStyle = '#ece9e2';
    for (let x = off + 6; x < w; x += gap) for (const y of [5, h - 15]) { c.beginPath(); c.roundRect(x, y, 14, 10, 2.5); c.fill(); }
    if (!this.vm) return;
    c.save(); c.beginPath(); c.rect(0, HOLE, w, h - 2 * HOLE); c.clip(); c.font = FONT; c.textBaseline = 'middle';
    this.top = HOLE + 4; this.H = h - 2 * HOLE - 8;
    this[this.mode](c); c.restore();
    for (const d of this.vm.diags) { const x = this.x(Math.min(d.step, this.n - .5)); c.fillStyle = '#ffd83a'; c.beginPath(); c.moveTo(x, HOLE + 2); c.lineTo(x + 6, HOLE + 13); c.lineTo(x - 6, HOLE + 13); c.fill(); }
  }
  dye(fn) { return DYES[fn % DYES.length]; }

  // Asse y = riga del sorgente. I cicli diventano denti di sega.
  lines(c) {
    const { vm, w } = this, I = vm.steps.info.a, info = vm.prog.steps, C = vm.steps.call.a, F = vm.calls.fn.a, D = vm.steps.depth.a;
    let lo = Infinity, hi = 0; for (const s of info) { lo = Math.min(lo, s.line); hi = Math.max(hi, s.line); }
    const rh = this.H / (hi - lo + 1), a = Math.floor(this.a), b = Math.min(this.n, Math.ceil(this.b)), sw = w / (this.b - this.a);
    this.rows = { lo, rh };
    c.fillStyle = '#212426'; for (const s of info) c.fillRect(0, this.top + (s.line - lo + .5) * rh, w, 1);
    const last = new Int32Array(hi + 1).fill(-1), bh = Math.max(2, rh * .78);
    for (let k = a; k < b; k++) {
      const l = info[I[k]].line, x = this.x(k), px = Math.floor(x);
      if (sw < 1 && last[l] === px) continue; last[l] = px;
      c.fillStyle = D[k] ? this.dye(F[C[k]]) : '#ece9e2';
      c.fillRect(sw < 1 ? px : x, this.top + (l - lo) * rh + (rh - bh) / 2, Math.max(1, sw > 4 ? sw - 1 : sw), bh);
    }
  }
  // Asse y = profondità della chiamata.
  calls(c) {
    const { vm, w } = this, k = vm.calls, n = k.fn.length;
    let max = 0; for (let i = 0; i < n; i++) if (k.depth.a[i] > max) max = k.depth.a[i];
    const rh = Math.min(44, this.H / (max + 1)), last = new Float64Array(max + 1).fill(-1);
    this.rows = { rh };
    for (let i = 0; i < n; i++) {
      const s = k.start.a[i], e = Math.min(k.end.a[i], this.n); if (e < this.a || s > this.b) continue;
      const d = k.depth.a[i], x = this.x(s), x2 = Math.max(x + .8, this.x(e)); if (x2 <= last[d] + .3) continue; last[d] = x2;
      const y = this.top + d * rh, ww = x2 - x; c.fillStyle = this.dye(k.fn.a[i]);
      if (ww < 3) c.globalAlpha = .75; c.fillRect(x, y, ww > 3 ? ww - 1 : ww, Math.max(1, rh - (rh > 6 ? 2 : 0))); c.globalAlpha = 1;
      const vx = Math.max(0, x), vw = Math.min(w, x2) - vx;
      if (rh > 14 && vw > 34) {
        const t = this.ins.callText(i), r = this.ins.retText(i), full = r ? `${t} = ${r}` : t, fit = Math.floor((vw - 10) / 7.9);
        c.fillStyle = '#08090a'; const show = full.length <= fit ? full : t.length <= fit ? t : ''; if (show) c.fillText(show, vx + 5, y + rh / 2);
      }
    }
  }
  callAt(px, py) {
    if (this.mode !== 'calls' || !this.rows) return -1;
    const d = Math.floor((py - this.top) / this.rows.rh), s = this.step(px), k = this.vm.calls; let best = -1;
    for (let i = 0; i < k.fn.length; i++) if (k.depth.a[i] === d && k.start.a[i] <= s && Math.min(k.end.a[i], this.n) > s) best = i;
    return best;
  }
  // Un oggetto nel tempo: una traccia per ogni cella.
  setFocus(f) {
    this.focus = f; this.dirty = true; if (!f) return;
    const hist = this.ins.history(f.addr, f.size, f.from), at = new Map(f.leaves.map((l, i) => [l.addr, i]));
    f.tracks = f.leaves.map(() => []); f.lo = Infinity; f.hi = -Infinity;
    for (const h of hist) { const i = at.get(h.addr); if (i === undefined || h.step > f.to) continue; f.tracks[i].push(h); if (h.code !== STR && h.code !== PTR) { f.lo = Math.min(f.lo, h.val); f.hi = Math.max(f.hi, h.val); } }
    if (f.global) f.tracks.forEach((t, i) => { if (f.leaves[i].code <= 10 && t[0]?.step !== 0) { t.unshift({ step: 0, val: 0, code: f.leaves[i].code }); f.lo = Math.min(f.lo, 0); f.hi = Math.max(f.hi, 0); } });
  }
  val(c) {
    const f = this.focus;
    if (!f) { c.fillStyle = '#c9c6bf'; c.fillText('Tocca una variabile per vedere la sua storia qui.', 18, this.top + this.H / 2); return; }
    const n = f.tracks.length, rh = this.H / n, end = Math.min(f.to, this.n); this.rows = { rh };
    if (n === 1 && ![STR, PTR, CHAR, BOOL].includes(f.leaves[0].code)) return this.curve(c, f, end);
    const span = f.hi - f.lo || 1, bh = rh > 5 ? rh - 1 : rh;
    f.tracks.forEach((t, i) => {
      let lastX = -1;
      for (let j = 0; j < t.length; j++) {
        const s = t[j].step + 1, e = j + 1 < t.length ? t[j + 1].step + 1 : end; if (e < this.a || s > this.b || e <= s) continue;
        const x = this.x(Math.max(s, this.a)), x2 = this.x(Math.min(e, this.b)); if (x2 - lastX < .4) continue; lastX = x2;
        const num = t[j].code !== STR && t[j].code !== PTR;
        c.fillStyle = num ? ramp((t[j].val - f.lo) / span) : DYES[(t[j].code === PTR ? t[j].val / 16 : t[j].val) % 6 | 0];
        c.fillRect(x, this.top + i * rh, x2 - x + .5, bh);
        if (rh > 15 && x2 - x > 34) {
          const s2 = this.ins.text(t[j].code, t[j].val); if (s2.length * 7.9 < x2 - x - 8) { c.fillStyle = !num || (t[j].val - f.lo) / span > .45 ? '#08090a' : '#fff'; c.fillText(s2, x + 5, this.top + i * rh + bh / 2); }
        }
      }
    });
  }
  curve(c, f, end) {
    const t = f.tracks[0], span = f.hi - f.lo || 1, y = v => this.top + this.H - 10 - (v - f.lo) / span * (this.H - 24), base = this.top + this.H;
    if (!t.length) return;
    c.beginPath(); c.moveTo(this.x(t[0].step + 1), base); let py = null, px = -9;
    for (let j = 0; j < t.length; j++) {
      const x = this.x(t[j].step + 1), e = this.x(j + 1 < t.length ? t[j + 1].step + 1 : end);
      if (e < 0) { continue; } if (x > this.w) break; if (e - px < .3) continue; px = e;
      py = y(t[j].val); c.lineTo(x, py); c.lineTo(e, py);
    }
    c.lineTo(px, base); c.fillStyle = DYES[0]; c.fill();
    c.fillStyle = '#ece9e2'; c.fillText(`${f.name}: da ${this.ins.text(f.leaves[0].code, f.lo)} a ${this.ins.text(f.leaves[0].code, f.hi)}`, 14, this.top + 10);
  }
}
