import { file } from './base.js';
// Una scena fatta di fotogrammi: si muove quando la muove chi guarda.
export class Sequenza {
  constructor(canvas, indirizzi, inizio = 0) {
    this.c = canvas; this.x = canvas.getContext('2d'); this.u = indirizzi; this.f = []; this.i = inizio; this.richiesta = 0; this.disegnato = -1;
    this.prendi(inizio).then(() => this.disegna(inizio));
  }
  prendi(i) { return this.f[i] ??= new Promise((ok) => { const m = new Image(); m.onload = () => { m.pronta = true; this.f[i].m = m; ok(m); }; m.onerror = () => ok(null); m.src = file(this.u[i]); }); }
  /** Il resto arriva dopo, dal più vicino al più lontano, così la prima schermata resta leggera. */
  async resto() { const o = this.u.map((_, i) => i).sort((a, b) => Math.abs(a - this.i) - Math.abs(b - this.i)); for (let k = 0; k < o.length; k += 4) { await Promise.all(o.slice(k, k + 4).map((i) => this.prendi(i))); this.vai(this.i); } }
  /** Se il fotogramma non è ancora arrivato usa il più vicino. */
  disegna(i) {
    let j = -1; for (let d = 0; d < this.u.length && j < 0; d++) for (const k of [i - d, i + d]) if (this.f[k]?.m?.pronta) { j = k; break; }
    if (j < 0 || j === this.disegnato) return; const m = this.f[j].m;
    if (this.c.width !== m.naturalWidth) { this.c.width = m.naturalWidth; this.c.height = m.naturalHeight; }
    this.x.clearRect(0, 0, this.c.width, this.c.height); this.x.drawImage(m, 0, 0); this.disegnato = j; this.c.classList.add('viva');
  }
  vai(i) { this.i = Math.max(0, Math.min(this.u.length - 1, i)); this.disegna(Math.round(this.i)); }
  verso(fine, ms, passo = () => {}) {
    cancelAnimationFrame(this.richiesta); const da = this.i, t0 = performance.now();
    return new Promise((ok) => { const g = (t) => { const k = ms ? Math.min(1, (t - t0) / ms) : 1, e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; this.vai(da + (fine - da) * e); passo(e); if (k < 1) this.richiesta = requestAnimationFrame(g); else ok(); }; this.richiesta = requestAnimationFrame(g); });
  }
}
