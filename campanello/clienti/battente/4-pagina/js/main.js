import { $, $$, euro, oggi, evento, calmo } from '../m/base.js';
import { Sequenza } from '../m/sequenza.js';
import { modulo } from '../m/modulo.js';
import { CONFIG as C } from './config.js';
import { conto, regola } from './calc.js';
import { Strada } from './strada.js';

if (C.telefono) $$('[data-tel]').forEach((a) => { a.hidden = false; a.href = 'tel:' + C.telefono.replace(/\s/g, ''); a.textContent = C.telefono; });
if (C.privacyUrl) { const a = $('[data-privacy]'); a.href = C.privacyUrl; a.hidden = false; }
if (C.ragioneSociale) { const p = $('[data-ragione]'); p.textContent = C.ragioneSociale; p.hidden = false; }
$('[data-demo]').hidden = !C.dimostrazione;

/* ---- finestra: suono, colore e peso delle lettere vanno insieme ---- */
const strada = new Strada(), hero = $('[data-hero]'), h1 = $('h1'), vetri = $$('[data-vetro]'), FOTO = 14;
const seq = new Sequenza($('.scena canvas'), Array.from({ length: FOTO }, (_, i) => `img/finestra-${i}.webp`));
if (document.readyState === 'complete') seq.resto(); else addEventListener('load', () => seq.resto());
let aperta = false, timer = 0, scelto = null;
const chiusura = $('[data-finestra]');
function battito() {
  // Il titolo segue il volume vero dell'audio, non un'animazione a parte.
  const v = strada.livello(), k = Math.min(1, v * 3.2); hero.style.setProperty('--chiasso', aperta ? (calmo.matches ? 1 : .55 + .45 * k).toFixed(3) : 0);
  if (strada.attiva) requestAnimationFrame(battito);
}
async function apri(si) {
  aperta = si; clearTimeout(timer); chiusura.setAttribute('aria-pressed', si); $('span', chiusura).textContent = si ? 'Chiudi la finestra' : 'Apri la finestra'; hero.classList.toggle('aperta', si); evento('finestra', { aperta: si });
  seq.verso(si ? FOTO - 1 : 0, calmo.matches ? 0 : 520);
  if (si) { segna(null); try { await strada.avvia(); strada.vetroDa(null); } catch { /* senza audio resta la scena */ } battito(); timer = setTimeout(() => apri(false), 14000); }
  else { hero.style.setProperty('--chiasso', 0); if (strada.attiva) { strada.vetroDa(C.vetri.acustico, .35); timer = setTimeout(() => { if (!scelto) strada.ferma(1); }, 3500); } }
}
chiusura.addEventListener('click', () => apri(!aperta));
function segna(b) { scelto = b; vetri.forEach((x) => x.setAttribute('aria-pressed', x === b)); }
vetri.forEach((b) => b.addEventListener('click', async () => {
  clearTimeout(timer); if (aperta) { aperta = false; apri(false); clearTimeout(timer); }
  if (scelto === b) { segna(null); return strada.ferma(); }
  segna(b); evento('vetro', { vetro: b.dataset.vetro }); await strada.avvia(); strada.vetroDa(C.vetri[b.dataset.vetro]); timer = setTimeout(() => { segna(null); strada.ferma(1); }, 14000);
}));
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (aperta) apri(false); segna(null); clearTimeout(timer); strada.ferma(.1); } });

/* ---- conto ---- */
const f = $('#calcolo'), quante = Object.fromEntries(C.tipi.map((t) => [t.id, t.inizio])), DISEGNI = { una: ['44 64', 'M2 2h40v60H2z'], due: ['68 64', 'M2 2h32v60H2zM34 2h32v60H34z'], porta: ['60 88', 'M2 2h28v84H2zM30 2h28v84H30z'] };
C.tipi.forEach((t) => {
  const r = document.createElement('div'); r.className = 'tipo'; r.innerHTML = `<div class="disegno" aria-hidden="true"></div><div class="che"><b></b><span></span></div><div class="passo"><button type="button" aria-label="Una in meno: ${t.nome}">−</button><output aria-label="${t.nome}"></output><button type="button" aria-label="Una in più: ${t.nome}">+</button></div>`;
  $('b', r).textContent = t.nome; $('.che span', r).textContent = `${t.misura}`; const [meno, piu] = $$('button', r), cambia = (d) => { quante[t.id] = Math.max(0, Math.min(12, quante[t.id] + d)); disegna(); evento('calcolo', { campo: t.id }); };
  meno.addEventListener('click', () => cambia(-1)); piu.addEventListener('click', () => cambia(1)); $('[data-tipi]').append(r);
});
const tondo = (n) => Math.round(n / 50) * 50, fascia = (a, b) => `${euro(a).replace('\u00a0€', '')} – ${euro(b)}`;
function disegna() {
  const r = conto(quante, f.telaio.value, oggi, C);
  C.tipi.forEach((t, i) => { const el = $$('.tipo')[i], n = quante[t.id]; $('output', el).textContent = n; el.classList.toggle('zero', !n); $$('button', el)[0].disabled = !n; $('.disegno', el).innerHTML = Array.from({ length: Math.max(1, n) }, () => `<svg viewBox="0 0 ${DISEGNI[t.id][0]}"><path d="${DISEGNI[t.id][1]}"/></svg>`).join(''); });
  $('[data-totale]').textContent = r.pezzi ? fascia(r.da, r.a) : 'Aggiungi una finestra';
  $('[data-dettaglio]').textContent = r.pezzi ? `per ${r.pezzi} ${r.pezzi === 1 ? 'finestra' : 'finestre'} in ${f.telaio.value === 'pvc' ? 'PVC' : 'alluminio'}, montate.`.replace('1 finestra', 'una finestra').replace(/(una finestra.*)montate/, '$1montata') : '';
  $('[data-detrazione]').textContent = r.pezzi ? `Se è la casa in cui vivi e paghi nel ${r.anno}, ne recuperi il ${Math.round(r.aliquota * 100)}% in dieci anni: ${fascia(tondo(r.torna[0]), tondo(r.torna[1]))}.` : '';
  $('[data-riassunto]').textContent = r.pezzi ? `Alleghiamo il tuo conto: ${r.pezzi} ${r.pezzi === 1 ? 'finestra' : 'finestre'}, ${fascia(r.da, r.a)}.` : '';
  return r;
}
f.addEventListener('change', disegna); f.addEventListener('submit', (e) => e.preventDefault()); disegna();

/* ---- detrazione ---- */
{
  const y = oggi.getFullYear(), t = $('[data-anni]'); t.innerHTML = '<thead><tr><th scope="col">Quando paghi</th><th scope="col">Casa in cui vivi</th><th scope="col">Altre case</th></tr></thead><tbody></tbody>';
  for (const a of [y, y + 1]) { const r = regola(a, C); if (r) $('tbody', t).insertAdjacentHTML('beforeend', `<tr><th scope="row">${a === y ? `Entro il 31 dicembre ${a}` : `Nel ${a}`}</th><td>${Math.round(r.casa * 100)}%</td><td>${Math.round(r.altro * 100)}%</td></tr>`); }
  if (oggi <= new Date(C.avvisoNorma.finoAl + 'T23:59:59')) { const p = $('[data-norma]'); p.textContent = C.avvisoNorma.testo; p.hidden = false; }
}
modulo($('[data-modulo]'), { endpoint: C.endpoint, riuscita: ['Richiesta ricevuta', 'Ti sentiamo per fissare quando venire a misurare.'], extra: () => { const r = disegna(); return { finestre: C.tipi.filter((t) => quante[t.id]).map((t) => `${quante[t.id]} × ${t.nome.toLowerCase()}`).join(', '), telaio: f.telaio.value, stima: r.pezzi ? fascia(r.da, r.a) : '' }; } });
