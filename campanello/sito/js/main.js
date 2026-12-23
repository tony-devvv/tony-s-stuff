import { $, $$, evento } from '../m/base.js';
import { modulo } from '../m/modulo.js';
import { VIETATE } from '../m/frasi.js';
import { CONFIG as C } from './config.js';

if (C.privacyUrl) { const a = $('[data-privacy]'); a.href = C.privacyUrl; a.hidden = false; }
if (C.ragioneSociale) { const p = $('[data-ragione]'); p.textContent = C.ragioneSociale; p.hidden = false; }
$('[data-demo]').hidden = !C.anteprima;

/* ---- il gesto del marchio: ogni riga si allarga finché riempie il suo spazio ---- */
function riempi(el) {
  const spazio = el.parentElement.clientWidth - (parseFloat(getComputedStyle(el.parentElement).paddingLeft) + parseFloat(getComputedStyle(el.parentElement).paddingRight)) - (el.dataset.meno || 0);
  if (spazio <= 0) return; el.style.fontSize = ''; let a = 50, b = 150;
  for (let i = 0; i < 7; i++) { const m = (a + b) / 2; el.style.fontStretch = m + '%'; if (el.getBoundingClientRect().width > spazio) b = m; else a = m; }
  el.style.fontStretch = a + '%'; const w = el.getBoundingClientRect().width; if (w > spazio) el.style.fontSize = `${(parseFloat(getComputedStyle(el).fontSize) * spazio) / w * .99}px`;
}
const righe = $$('[data-riempi]'), tutte = () => righe.forEach(riempi);
document.fonts.load("800 40px Anybody").then(() => document.fonts.ready).then(tutte); let largo = innerWidth; addEventListener('resize', () => { if (innerWidth !== largo) { largo = innerWidth; tutte(); } });

/* ---- il ronzio del citofono, solo quando si preme ---- */
let ctx; const ronza = () => { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); const t = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = .8; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + .01); g.gain.setValueAtTime(.07, t + .2); g.gain.linearRampToValueAtTime(0, t + .26); for (const k of [98, 102]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = k; o.connect(f); o.start(t); o.stop(t + .28); } f.connect(g).connect(ctx.destination); } catch { /* senza audio va bene lo stesso */ } };
$$('.targhette a').forEach((a) => a.addEventListener('click', ronza));

/* ---- 27 targhette, una per annuncio ---- */
{
  const q = $('[data-quadro]'), ORDINE = [13, 4, 20, 8, 17, 1, 24, 11, 6]; q.append(...Array.from({ length: 27 }, () => document.createElement('i')));
  const mostra = (n) => { [...q.children].forEach((e, i) => e.classList.toggle('accesa', ORDINE.slice(0, n).includes(i))); $('[data-risultato]').textContent = `${n} su 27`; $$('[data-conta]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.conta === n)); };
  $$('[data-conta]').forEach((b) => b.addEventListener('click', () => mostra(+b.dataset.conta))); mostra(1);
}

/* ---- stesso testo, tre marchi ---- */
const CARATTERI = { disopra: 'family=Gabarito:wght@700&family=Wix+Madefor+Text:wght@400;700', mezzogiorno: 'family=Dela+Gothic+One&family=Kumbh+Sans:wght@400;700', battente: 'family=Geologica:wght@200..700' }, caricati = new Set();
const carica = (m) => { if (caricati.has(m)) return; caricati.add(m); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?${CARATTERI[m]}&display=swap`; document.head.append(l); };
$$('[data-marchio]').forEach((b) => b.addEventListener('click', () => { carica(b.dataset.marchio); $('.provino').dataset.provino = b.dataset.marchio; $$('[data-marchio]').forEach((x) => x.setAttribute('aria-pressed', x === b)); evento('cambia_marchio', { marchio: b.dataset.marchio }); }));
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { Object.keys(CARATTERI).forEach(carica); o.disconnect(); } }, { rootMargin: '600px' }).observe($('.provino'));

/* ---- prova il testo ---- */
const testo = $('#testo');
function esamina() {
  const t = testo.value, trovate = [];
  for (const [re, perche] of VIETATE) for (const m of t.matchAll(new RegExp(re.source, re.flags.replace('g', '') + 'g'))) { const coda = t.slice(m.index + m[0].length).match(/^[\p{L}\p{N}]*/u)[0], intera = (m[0] + coda).replace(/\s+$/, ''); trovate.push([m.index, m.index + intera.length, intera, perche]); }
  trovate.sort((a, b) => a[0] - b[0]); const buone = trovate.filter((x, i) => !trovate.slice(0, i).some((y) => x[0] < y[1]));
  const s = $('[data-segnato]'); s.replaceChildren(); let i = 0; for (const [a, b] of buone) { s.append(t.slice(i, a)); const m = document.createElement('mark'); m.textContent = t.slice(a, b); s.append(m); i = b; } s.append(t.slice(i));
  $('[data-quante]').textContent = !t.trim() ? 'Aspetto il testo' : !buone.length ? 'Nessuna frase fatta' : buone.length === 1 ? 'Una frase fatta' : `${buone.length} frasi fatte`;
  $('[data-perche]').replaceChildren(...(buone.length ? buone.map(([, , f, p]) => { const l = document.createElement('li'), b = document.createElement('b'); b.textContent = `«${f.trim()}» `; l.append(b, p + '.'); return l; }) : t.trim() ? [Object.assign(document.createElement('li'), { textContent: 'Buon segno. Resta la domanda vera: nella prima riga c’è la risposta a quello che ti chiedono al telefono?' })] : []));
}
testo.addEventListener('input', esamina); testo.addEventListener('change', () => evento('prova_testo')); esamina();

/* ---- modulo: il nome compare sulla targhetta mentre lo scrivi ---- */
const targa = $('[data-targa]'); $('#azienda').addEventListener('input', (e) => { targa.textContent = e.target.value.trim() || 'La tua azienda'; targa.closest('.targhettona').classList.toggle('accesa', !!e.target.value.trim()); riempi(targa); });
modulo($('[data-modulo]'), { endpoint: C.endpoint, riuscita: ['Abbiamo sentito suonare', 'Leggiamo le tue risposte e ti ricontattiamo al recapito che hai lasciato.'] });
