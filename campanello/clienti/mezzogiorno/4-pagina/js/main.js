import { $, $$, euro, num, oggi, evento, calmo } from '../m/base.js';
import { Sequenza } from '../m/sequenza.js';
import { modulo } from '../m/modulo.js';
import { CONFIG as C } from './config.js';
import { conto, regola, giornata, produce, consuma, annoPagamento } from './calc.js';

if (C.telefono) $$('[data-tel]').forEach((a) => { a.hidden = false; a.href = 'tel:' + C.telefono.replace(/\s/g, ''); a.textContent = C.telefono; });
if (C.privacyUrl) { const a = $('[data-privacy]'); a.href = C.privacyUrl; a.hidden = false; }
if (C.ragioneSociale) { const p = $('[data-ragione]'); p.textContent = C.ragioneSociale; p.hidden = false; }
$('[data-demo]').hidden = !C.dimostrazione;

/* ---- l'ora: casa, cielo e numeri si muovono insieme ---- */
{
  const ora = $('#ora'), hero = $('[data-hero]'), css = getComputedStyle(document.documentElement), rgb = (n) => { const h = css.getPropertyValue('--' + n).trim(); return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const cielo = [[6, rgb('alba')], [9.5, rgb('sole')], [16.5, rgb('sole')], [19, rgb('sera')], [20, rgb('sera')]];
  const seq = new Sequenza($('.scena canvas'), Array.from({ length: 29 }, (_, i) => `img/ora-${6 + i / 2}.webp`), 14);
  const disegna = () => {
    const h = +ora.value, i = Math.max(1, cielo.findIndex(([x]) => x >= h)), [a, x] = cielo[i - 1], [b, y] = cielo[i], k = Math.min(1, Math.max(0, (h - a) / (b - a)));
    hero.style.setProperty('--cielo', `rgb(${x.map((v, j) => Math.round(v + (y[j] - v) * k))})`);
    const t = `${Math.floor(h)}:${h % 1 ? '30' : '00'}`, p = produce(h), c = consuma(h); $('[data-orologio]').textContent = t; ora.setAttribute('aria-valuetext', 'ore ' + t);
    $('[data-lettura]').textContent = `Il tetto produce ${num(p, 1)} kW, in casa ne servono ${num(c, 1)}. ` + (p > c * 3 ? 'Quasi tutto esce di casa.' : p > c ? 'Per un po’ basta il sole.' : p > c / 3 ? 'Il sole copre una parte, il resto si compra.' : 'Quello che manca si compra.');
    seq.vai((h - 6) * 2);
  };
  ora.addEventListener('input', disegna); ora.addEventListener('change', () => evento('ora', { ora: ora.value })); disegna();
  const resto = () => seq.resto(); if (document.readyState === 'complete') resto(); else addEventListener('load', resto);
}

/* ---- il conto ---- */
const f = $('#calcolo'), scelte = () => ({ ...Object.fromEntries(new FormData(f)), bolletta: +f.bolletta.value });
const eur10 = (n) => euro(Math.round(n / 10) * 10), eur100 = (n) => euro(Math.round(n / 100) * 100);
const fasciaAnni = ([a, b]) => { const x = Math.max(1, Math.floor(a)), y = Math.ceil(b); return b > 20 ? 'più di 20 anni' : `${x} – ${y} anni`; };
let vista = 'senza';
function disegnaConto() {
  const s = scelte(), r = conto(s, oggi, C), k = r.scelto, perc = Math.round(k.quota * 100), quotaBolletta = Math.round((k.annuo / (s.bolletta * 12)) * 100);
  $('[data-bolletta]').textContent = euro(s.bolletta);
  $('[data-risparmio]').textContent = eur10(k.annuo);
  $('[data-quanto]').textContent = quotaBolletta >= 100 ? 'all’anno, contando quello che vendi.' : `all’anno, cioè ${quotaBolletta} euro ogni 100 che spendi oggi.`;
  const u = $('[data-barra-uso]'); u.children[0].style.flexGrow = k.quota; u.children[1].style.flexGrow = 1 - k.quota; u.setAttribute('aria-label', `Usi in casa il ${perc}% di quello che produci, vendi il ${100 - perc}%`);
  $('[data-usata]').textContent = `Usi in casa il ${perc}%, e non compri ${eur10(k.bollettaTolta)} di energia`;
  $('[data-venduta]').textContent = `Vendi il ${100 - perc}%, e incassi ${eur10(k.incasso)}`;
  const dl = $('[data-righe]'); dl.replaceChildren();
  for (const [a, b] of [['Impianto', `${num(r.kw, r.kw % 1 ? 1 : 0)} kW${s.batteria === 'si' ? ' + batteria' : ''}`], ['Costo, montaggio e IVA compresi', `${eur100(k.da).replace('\u00a0€', '')} – ${eur100(k.a)}`], [`Detrazione se paghi nel ${r.anno}`, `${Math.round(r.aliquota * 100)}%`], ['Rientri in', fasciaAnni(k.rientro)]]) { const d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = a; v.textContent = b; d.append(t, v); dl.append(d); }
  $('[data-ipotesi]').replaceChildren(...[
    `L’energia che non compri vale ${num(C.energia, 2)} € per kWh. Quella che vendi vale ${num(C.vendita, 4)} €, il minimo garantito dal GSE per il 2026.`,
    `Con ${euro(s.bolletta)} al mese consumi circa ${num(Math.round(r.consumo / 100) * 100)} kWh l’anno. L’impianto ne produce ${num(Math.round(r.produzione / 100) * 100)}.`,
    `La detrazione è quella per la casa in cui vivi, in dieci rate. ${r.anno > oggi.getFullYear() ? `Chi parte adesso paga nel ${r.anno}.` : ''}`,
    'Il costo è una stima fra i prezzi pubblicati da installatori italiani nel 2026. Non ci sono manutenzione, inflazione e calo di resa: spostano il conto di poco, ma lo spostano.',
  ].map((t) => { const l = document.createElement('li'); l.textContent = t; return l; }));
  const [a, b] = r.soloBatteria, media = (a + b) / 2, v = $('[data-verdetto]');
  const chi = `Con una bolletta da ${euro(s.bolletta)} e ${{ nessuno: 'la casa vuota di giorno', qualcuno: 'qualcuno in casa mezza giornata', spesso: 'qualcuno quasi sempre in casa' }[s.casa]}`;
  v.textContent = media > C.batteria.vita ? `${chi}, la batteria non conviene: per ripagarsi ci mette ${b > 20 ? 'anche più di 20 anni' : fasciaAnni([a, b])}, e di solito dura meno.` : b <= C.batteria.vita - 2 ? `${chi}, la batteria si ripaga in ${fasciaAnni([a, b])}. Ha senso, se il preventivo resta in questa fascia.` : `${chi}, la batteria si ripaga in ${fasciaAnni([a, b])}. È al limite: si può aggiungere dopo, scegliendo da subito un inverter adatto.`;
  $('[data-riassunto]').textContent = `Alleghiamo il tuo conto: ${eur10(k.annuo)} all’anno, rientro in ${fasciaAnni(k.rientro)}.`;
  $('[data-barra-testo]').textContent = `${eur10(k.annuo)} all’anno`;
  return r;
}
f.addEventListener('input', disegnaConto);
f.addEventListener('change', (e) => { evento('calcolo', { campo: e.target.name }); if (e.target.name === 'batteria') mostra(e.target.value === 'si' ? 'con' : 'senza'); });

/* ---- la giornata: un grafico solo, stessa scala per tutto ---- */
const G = $('[data-grafico] svg'), punti = giornata();
function disegnaGrafico() {
  const w = Math.max(320, G.parentElement.clientWidth), stretto = w < 640, h = stretto ? 330 : 430, m = { t: 34, r: 8, b: 34, l: 52 }, X = (o) => m.l + ((w - m.l - m.r) * o) / 24, Y = (k) => h - m.b - ((h - m.t - m.b) * k) / 3.5;
  G.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const area = (su, giu) => 'M' + punti.map((p) => `${X(p.h).toFixed(1)} ${Y(su(p)).toFixed(1)}`).join('L') + 'L' + [...punti].reverse().map((p) => `${X(p.h).toFixed(1)} ${Y(giu(p)).toFixed(1)}`).join('L') + 'Z';
  const con = vista === 'con';
  $('g', G).innerHTML = [0, 1, 2, 3].map((k) => `<path class="g-linea" d="M${m.l} ${Y(k)}H${w - m.r}"/><text class="g-asse" x="${m.l - 10}" y="${Y(k) + 5}" text-anchor="end">${k}${k === 3 ? ' kW' : ''}</text>`).join('')
    + [0, 6, 12, 18, 24].map((o) => `<text class="g-asse" x="${X(o)}" y="${h - 8}" text-anchor="${o === 0 ? 'start' : o === 24 ? 'end' : 'middle'}">${o}:00</text>`).join('')
    + `<path class="g-prod" d="${area((p) => p.produce, () => 0)}"/><path class="g-batt" opacity="${con ? 1 : 0}" d="${area((p) => p.diretta + p.batteria, (p) => p.diretta)}"/>
    <path class="g-cons" d="M${punti.map((p) => `${X(p.h).toFixed(1)} ${Y(p.consuma).toFixed(1)}`).join('L')}"/>
    <text x="${X(13)}" y="${Y(3.28) - 12}" text-anchor="middle" fill="var(--sole)" style="fill:var(--sole)">Quello che produce il tetto</text>
    <text x="${X(stretto ? 24 : 19.6)}" y="${Y(2.1) - 14}" text-anchor="${stretto ? 'end' : 'start'}">${stretto ? 'Consumi' : 'Quello che consumi in casa'}</text>
    ${con ? `<text x="${X(20.6)}" y="${Y(.55)}" text-anchor="middle" style="fill:var(--ombra)">${stretto ? 'batteria' : 'dalla batteria'}</text>` : ''}<path class="g-mira" d="" />`;
  G.onpointermove = (e) => { const r = G.getBoundingClientRect(), o = Math.min(24, Math.max(0, ((((e.clientX - r.left) / r.width) * w - m.l) / (w - m.l - m.r)) * 24)), p = punti[Math.round(o / .25)]; $('.g-mira', G).setAttribute('d', `M${X(p.h)} ${m.t}V${h - m.b}`); $('[data-lettura-g]').textContent = `Alle ${Math.floor(p.h)}:${String((p.h % 1) * 60).padStart(2, '0')} il tetto produce ${num(p.produce, 1)} kW, in casa se ne usano ${num(p.consuma, 1)}${vista === 'con' && p.batteria > .05 ? `, di cui ${num(p.batteria, 1)} dalla batteria` : ''}.`; };
  G.onpointerleave = riposo; riposo();
  function riposo() { $('.g-mira', G)?.setAttribute('d', ''); const t = (k) => punti.reduce((a, p) => a + p[k], 0) * .25; $('[data-lettura-g]').textContent = `In questa giornata il tetto produce ${num(t('produce'))} kWh. In casa se ne usano ${num(t('diretta') + (con ? t('batteria') : 0))}${con ? ', batteria compresa' : ''}.`; }
}
function mostra(v) { vista = v; $$('[data-vista]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.vista === v)); disegnaGrafico(); }
$$('[data-vista]').forEach((b) => b.addEventListener('click', () => { mostra(b.dataset.vista); evento('batteria', { vista }); }));
let largo = 0; new ResizeObserver(([e]) => { if (Math.abs(e.contentRect.width - largo) > 1) { largo = e.contentRect.width; disegnaGrafico(); } }).observe(G.parentElement);

/* ---- detrazione per anno ---- */
{
  const box = $('[data-anni]'), y = oggi.getFullYear();
  for (const a of [y, y + 1]) { const r = regola(a, C); if (!r) continue; const d = document.createElement('div'); d.innerHTML = `<p><b>${a === y ? `Se paghi entro il 31 dicembre ${a}` : `Se paghi nel ${a}`}</b></p><p class="quota">${Math.round(r.casa * 100)}%</p><p>per la casa in cui vivi. ${Math.round(r.altro * 100)}% per le altre.</p>`; box.append(d); }
  if (oggi <= new Date(C.avvisoNorma.finoAl + 'T23:59:59')) { const p = document.createElement('p'); p.className = 'norma'; p.textContent = C.avvisoNorma.testo; box.append(p); }
}

/* ---- modulo e barra sul telefono ---- */
modulo($('[data-modulo]'), { endpoint: C.endpoint, riuscita: ['Richiesta ricevuta', 'Ti sentiamo per fissare quando venire a guardare il tetto.'],
  extra: () => { const s = scelte(), r = conto(s, oggi, C); return { bolletta: euro(s.bolletta) + ' al mese', zona: s.zona, casa_di_giorno: s.casa, batteria: s.batteria, stima: `${num(r.kw, 1)} kW, ${eur10(r.scelto.annuo)} l’anno` }; } });
{
  const barra = $('[data-barra]'), visti = new Set(), io = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? visti.add(e.target) : visti.delete(e.target))); barra.hidden = visti.size > 0; });
  ['.hero', '.conto', '.richiesta', '.piede'].forEach((s) => io.observe($(s)));
  let toccato = false; f.addEventListener('input', () => { if (toccato) return; toccato = true; barra.href = '#richiesta'; $('b', barra).textContent = 'Fai guardare il tetto'; });
}
disegnaConto(); disegnaGrafico();
