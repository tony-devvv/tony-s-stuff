// La strada, sintetizzata: nessun file audio. Parte solo dopo un gesto.
import { guadagno } from './calc.js';
export class Strada {
  constructor() { this.attiva = false; }
  async avvia() {
    if (!this.c) this.monta();
    if (this.c.state !== 'running') await this.c.resume();
    this.attiva = true; clearTimeout(this.fine);
  }
  monta() {
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)(), n = c.sampleRate * 6, b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let u = 0, rosa = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; u = (u + .02 * w) / 1.02; rosa = .97 * rosa + .03 * w; d[i] = u * 2.6 + rosa * 1.2; } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[n - 4000 + i] * (1 - k); } }
    this.rumore = b;
    // Il vetro toglie più acuti che bassi: un passa-basso, poi il volume.
    this.vetro = c.createBiquadFilter(); this.vetro.type = 'lowpass'; this.vetro.frequency.value = 400; this.vetro.Q.value = .3;
    this.volume = c.createGain(); this.volume.gain.value = 0; this.misura = c.createAnalyser(); this.misura.fftSize = 1024; const tetto = c.createDynamicsCompressor();
    this.vetro.connect(this.volume); this.volume.connect(tetto); tetto.connect(this.misura); this.misura.connect(c.destination);
    const fondo = c.createBufferSource(), g = c.createGain(); fondo.buffer = b; fondo.loop = true; fondo.loopEnd = 6 - 4000 / c.sampleRate; g.gain.value = .5; fondo.connect(g).connect(this.vetro); fondo.start();
    this.dati = new Float32Array(this.misura.fftSize);
    const giro = () => { if (this.attiva && this.c.state === 'running') this.passa(); this.t = setTimeout(giro, 1300 + Math.random() * 2300); }; giro();
  }
  /** Un mezzo che passa da un lato all'altro: motore, gomme, e ogni tanto un motorino. */
  passa() {
    const c = this.c, t = c.currentTime, che = Math.random(), dur = che > .7 ? 2.4 : 3.6 + Math.random() * 1.5, g = c.createGain(), p = c.createStereoPanner(), verso = Math.random() > .5 ? 1 : -1, s = c.createBufferSource(), f = c.createBiquadFilter();
    p.pan.setValueAtTime(-.9 * verso, t); p.pan.linearRampToValueAtTime(.9 * verso, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(1, t + dur * .48); g.gain.exponentialRampToValueAtTime(.0001, t + dur); g.connect(p).connect(this.vetro);
    s.buffer = this.rumore; f.type = 'bandpass'; f.Q.value = .5; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1100, t + dur / 2); f.frequency.linearRampToValueAtTime(480, t + dur); const gs = c.createGain(); gs.gain.value = 1.5; s.connect(f).connect(gs).connect(g); s.start(t, Math.random() * 2, dur);
    const o = c.createOscillator(), go = c.createGain(), base = che > .7 ? 125 : 46 + Math.random() * 18; o.type = 'sawtooth'; o.frequency.setValueAtTime(base * 1.08, t); o.frequency.linearRampToValueAtTime(base * (che > .7 ? 1.5 : 1.12), t + dur * .5); o.frequency.linearRampToValueAtTime(base * .9, t + dur); go.gain.value = che > .7 ? .13 : .26; o.connect(go).connect(g); o.start(t); o.stop(t + dur);
    if (che < .16) for (const [k, q] of [[430, 0], [540, 0], [430, .28], [540, .28]]) { const h = c.createOscillator(), gh = c.createGain(), q0 = t + dur * .42 + q; h.type = 'square'; h.frequency.value = k; gh.gain.setValueAtTime(0, q0); gh.gain.linearRampToValueAtTime(.09, q0 + .02); gh.gain.setValueAtTime(.09, q0 + .16); gh.gain.linearRampToValueAtTime(0, q0 + .2); h.connect(gh).connect(g); h.start(q0); h.stop(q0 + .25); }
  }
  /** db = null: finestra aperta. Altrimenti quanto toglie il vetro. */
  vetroDa(db, tempo = .5) { const t = this.c.currentTime, set = (p, v) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tempo / 3); }; set(this.vetro.frequency, db == null ? 9000 : Math.max(260, 2600 - db * 55)); set(this.volume.gain, (db == null ? 1 : guadagno(db) * 1.6) * .8); }
  livello() { if (!this.attiva) return 0; this.misura.getFloatTimeDomainData(this.dati); let s = 0; for (const v of this.dati) s += v * v; return Math.sqrt(s / this.dati.length); }
  ferma(tempo = .6) { if (!this.c) return; const t = this.c.currentTime; this.volume.gain.cancelScheduledValues(t); this.volume.gain.setTargetAtTime(0, t, tempo / 4); this.attiva = false; this.fine = setTimeout(() => this.c.suspend(), tempo * 1000 + 300); }
}
