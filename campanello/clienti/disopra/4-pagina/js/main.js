import { CONFIG } from './config.js';
import { preventivo, larghezza, telefonoValido, capValido, euro, perc, fascia, regola } from './calc.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, cls, testo) => { const n = document.createElement(tag); if (cls) n.className = cls; if (testo != null) n.textContent = testo; return n; };
const params = new URLSearchParams(location.search);
// ?oggi=2027-01-10 serve solo a controllare come cambia la pagina col calendario.
const oggi = /^\d{4}-\d{2}-\d{2}$/.test(params.get('oggi') || '') ? new Date(params.get('oggi') + 'T12:00:00') : new Date();
const lento = matchMedia('(prefers-reduced-motion: reduce)');

// Aggancio per le statistiche: il sito emette eventi, chi installa decide dopo il consenso a chi mandarli.
const evento = (nome, dati = {}) => dispatchEvent(new CustomEvent('disopra', { detail: { nome, ...dati } }));
$$('[data-evento]').forEach((a) => a.addEventListener('click', () => evento(a.dataset.evento)));

/* ---- recapiti e note legali ---- */
if (CONFIG.telefono) $$('[data-tel]').forEach((a) => { a.hidden = false; a.href = 'tel:' + CONFIG.telefono.replace(/\s/g, ''); a.textContent = CONFIG.telefono; });
if (CONFIG.telefono || CONFIG.whatsapp) {
  const p = $('[data-altri]'); p.hidden = false; p.append('Oppure ');
  if (CONFIG.telefono) { const a = el('a', '', 'chiama il ' + CONFIG.telefono); a.href = 'tel:' + CONFIG.telefono.replace(/\s/g, ''); p.append(a); }
  if (CONFIG.telefono && CONFIG.whatsapp) p.append(' o ');
  if (CONFIG.whatsapp) { const a = el('a', '', 'scrivi su WhatsApp'); a.href = 'https://wa.me/' + CONFIG.whatsapp; p.append(a); }
  p.append('.');
}
if (CONFIG.privacyUrl) { const a = $('[data-privacy]'); a.href = CONFIG.privacyUrl; a.hidden = false; }
if (CONFIG.ragioneSociale) { const p = $('[data-ragione]'); p.textContent = CONFIG.ragioneSociale; p.hidden = false; }
$('[data-demo]').hidden = !CONFIG.dimostrazione;

/* ---- hero: un solo video, prima metà salita, seconda metà discesa ---- */
{
  const v = $('.scena video'), b = $('[data-comando]'), largo = matchMedia('(min-width:1000px)');
  let inCima = false, pronto = false, inMoto = false;
  const etichetta = () => { $('span', b).textContent = inCima ? 'Falla scendere' : 'Falla salire'; b.classList.toggle('giu', inCima); };
  const carica = () => { pronto = inCima = inMoto = false; v.classList.remove('vivo'); b.hidden = true; v.src = largo.matches ? 'img/hero-desk.mp4' : 'img/hero-mob.mp4'; v.load(); };
  const arrivata = (su) => { inMoto = false; inCima = su; b.disabled = false; etichetta(); };
  // Non si salta mai a un punto preciso: certi server non lo permettono e il video tornerebbe all'inizio.
  const osserva = () => { if (!inMoto || inCima) return; if (v.currentTime >= v.duration / 2 - 0.04) { v.pause(); arrivata(true); } else requestAnimationFrame(osserva); };
  const muovi = () => {
    if (!pronto || inMoto) return;
    inMoto = true; b.disabled = true;
    v.play().then(() => { v.classList.add('vivo'); osserva(); }, () => arrivata(inCima));
  };
  v.addEventListener('ended', () => arrivata(false));
  v.addEventListener('loadeddata', () => { if (pronto) return; pronto = true; b.hidden = false; etichetta(); if (!lento.matches) setTimeout(muovi, 500); });
  b.addEventListener('click', () => { evento('hero_poltrona'); muovi(); });
  largo.addEventListener('change', carica);
  if (document.readyState === 'complete') carica(); else addEventListener('load', carica);
}

/* ---- calcolo ---- */
const NOMI = { dritta: 'Scala dritta', curva: 'Scala con una curva', piani: 'Scala su più piani' };
const calcolo = $('#calcolo'), conto = $('.conto');
const scelte = () => Object.fromEntries(new FormData(calcolo));
const intervallo = (a, b) => (b == null ? 'da ' + euro(a) : a === b ? euro(a) : fascia(a, b));

function disegnaConto() {
  const s = scelte(), p = preventivo(s, oggi, CONFIG);
  $('[data-vuoto]').hidden = !!p; $('[data-pieno]').hidden = !p;
  if (!p) return;
  $('[data-nome]').textContent = NOMI[p.scala] + (p.esterno ? ', all’aperto' : '');
  $('[data-cifra]').textContent = fascia(p.da, p.a);
  $('[data-nota]').textContent = p.esterno ? 'Fascia indicativa, IVA e montaggio compresi. All’aperto di solito si sale un po’, per i materiali che reggono pioggia e sole.' : 'Fascia indicativa per un montascale a poltroncina, IVA e montaggio compresi.';
  const box = $('[data-detr]'); box.replaceChildren();
  if (!s.chi) box.append(el('p', 'invito', 'Dicci chi paga e ti mostriamo quanto torna indietro con la detrazione.'));
  p.detrazioni.forEach((d) => {
    const r = el('div', 'anno');
    r.append(el('p', 'anno-titolo', `Se paghi nel ${d.anno}: ${perc(d.da.aliquota)}`));
    const dl = el('dl');
    const riga = (k, v, c) => { const w = el('div', c); w.append(el('dt', '', k), el('dd', '', v)); dl.append(w); };
    riga('Ti torna in dieci anni', intervallo(d.da.totale, d.a?.totale));
    riga('Ogni anno', intervallo(d.da.rata, d.a?.rata));
    riga('Ti resta a carico', intervallo(d.da.netto, d.a?.netto), 'forte');
    r.append(dl); box.append(r);
  });
  if (p.detrazioni.length && oggi <= new Date(CONFIG.avvisoNorma.finoAl + 'T23:59:59') && s.chi === 'titolare') box.append(el('p', 'nota', CONFIG.avvisoNorma.testo));
  const ri = $('[data-riassunto]'); ri.hidden = false; ri.textContent = `La tua stima: ${NOMI[p.scala].toLowerCase()}${p.esterno ? ' all’aperto' : ''}, ${fascia(p.da, p.a)}.`;
  $('[data-barra-testo]').textContent = fascia(p.da, p.a); aggiornaBarra();
}
calcolo.addEventListener('change', (e) => { disegnaConto(); evento('calcolo', { campo: e.target.name, valore: e.target.value }); if (e.target.name === 'scala') disegnaPianta(); });

/* ---- voci di prezzo: elenco e punti sulla foto sono la stessa cosa ---- */
{
  const POSTI = [[88, 40], [17, 88], [53, 44], [36, 83]];
  const voci = $$('[data-voci] li'), box = $('[data-punti]');
  const apri = (i) => { voci.forEach((l, j) => $('button', l).setAttribute('aria-expanded', j === i)); $$('button', box).forEach((b, j) => b.classList.toggle('acceso', j === i)); };
  voci.forEach((l, i) => {
    $('button', l).addEventListener('click', () => apri(i));
    const b = el('button', 'punto'); b.type = 'button'; b.style.left = POSTI[i][0] + '%'; b.style.top = POSTI[i][1] + '%';
    b.setAttribute('aria-label', $('b', l).textContent); b.addEventListener('click', () => apri(i)); box.append(b);
  });
  apri(0);
}

/* ---- larghezza ---- */
const cm = $('#cm');
function disegnaPianta() {
  const w = +cm.value, scala = scelte().scala || 'dritta', r = larghezza(w, scala, CONFIG), k = 3.7, x0 = 76, y = 372;
  $('[data-cm]').textContent = w + ' cm'; cm.setAttribute('aria-valuetext', w + ' centimetri');
  const X = (c) => x0 + c * k, c = CONFIG.misure.chiuso, a = CONFIG.misure.aperto;
  const libero = r.liberoChiuso;
  const g = X(0), f = X(c), q = X(w);
  $('[data-pianta]').innerHTML = `
    <rect width="${x0}" height="${y}" class="p-muro"/><rect y="150" width="${x0}" height="${y - 150}" class="p-zoccolo"/>
    <rect y="${y}" width="${q + 16}" height="26" class="p-gradino"/>
    ${a <= w ? `<path d="M${X(a)} ${y - 4}V${y - 262}" class="p-aperta"/><text x="${X(a)}" y="${y - 274}" text-anchor="middle" class="p-t">aperta</text>` : ''}
    <path d="M${q} ${y}V${y - 218}" class="p-ringhiera"/><circle cx="${q}" cy="${y - 226}" r="12" class="p-pomo"/>
    <path d="M${g + 16} ${y}v-40" class="p-piede"/><rect x="${g + 2}" y="${y - 66}" width="30" height="34" rx="6" class="p-guida"/>
    <rect x="${g + 24}" y="${y - 134}" width="66" height="112" rx="16" class="p-corpo"/><path d="M${g + 56} ${y - 130}v-46" class="p-asta"/>
    <rect x="${f - 20}" y="${y - 128}" width="14" height="104" rx="7" class="p-corpo"/><path d="M${g + 84} ${y - 40}H${f - 14}" class="p-asta sottile"/>
    <rect x="${g + 16}" y="${y - 322}" width="42" height="172" rx="20" class="p-sedia"/>
    <rect x="${g + 63}" y="${y - 262}" width="38" height="112" rx="18" class="p-sedia scura"/>
    <path d="M${g + 38} ${y - 196}V${y - 292}" class="p-bracciolo"/>
    <path d="M${f} ${y + 52}H${q}M${f} ${y + 43}v18M${q} ${y + 43}v18" class="p-quota"/>
    <text x="${(f + q) / 2}" y="${y + 84}" text-anchor="middle" class="p-n">${libero} cm liberi</text>`;
  const v = $('[data-verdetto]'); v.classList.toggle('attento', !r.basta);
  v.textContent = r.basta
    ? `Con la poltroncina chiusa restano circa ${libero} cm per chi sale a piedi.`
    : `Per una scala ${scala === 'dritta' ? 'dritta' : 'con curve'} si chiedono di solito almeno ${r.minima} cm. Con ${w} va misurata: a volte un modello compatto ci sta, a volte no.`;
}
cm.addEventListener('input', disegnaPianta);

/* ---- anni della detrazione ---- */
{
  const box = $('[data-anni]'), y = oggi.getFullYear();
  [y, y + 1].forEach((a) => {
    const r = regola(a, CONFIG); if (!r) return;
    const d = el('div', 'colonna'); d.append(el('p', 'quando', a === y ? `Paghi entro il 31 dicembre ${a}` : `Paghi nel ${a}`));
    const g = el('p', 'percento', perc(r.casa)); d.append(g, el('p', '', 'se possiedi la casa e ci vivi tu o un parente stretto'));
    d.append(el('p', 'altro', r.altro === r.casa ? 'La stessa quota vale negli altri casi.' : `${perc(r.altro)} negli altri casi`)); box.append(d);
  });
  if (oggi <= new Date(CONFIG.avvisoNorma.finoAl + 'T23:59:59')) box.append(el('p', 'norma', CONFIG.avvisoNorma.testo));
}

/* ---- richiesta ---- */
{
  const f = $('#richiesta'), esito = $('[data-esito]');
  const regole = {
    nome: (v) => (v.trim().length > 1 ? '' : 'Scrivi il tuo nome.'),
    telefono: (v) => (telefonoValido(v) ? '' : 'Controlla il numero: cellulare o fisso, con prefisso.'),
    cap: (v) => (capValido(v) ? '' : 'Il CAP ha cinque cifre.'),
    consenso: () => (f.consenso.checked ? '' : 'Senza questo consenso non possiamo richiamarti.'),
  };
  const controlla = (n) => { const m = regole[n](f[n].value); $('#e-' + n).textContent = m; f[n].setAttribute('aria-invalid', !!m); f[n].setAttribute('aria-describedby', 'e-' + n); return !m; };
  // L'errore sparisce mentre si scrive e compare un attimo dopo l'uscita: così la pagina non si sposta durante un clic.
  Object.keys(regole).forEach((n) => { if (n === 'consenso') return f[n].addEventListener('change', () => controlla(n)); f[n].addEventListener('input', () => { if (f[n].getAttribute('aria-invalid') === 'true') controlla(n); }); f[n].addEventListener('blur', () => setTimeout(() => { if (f[n].value) controlla(n); }, 200)); });
  const mostra = (titolo, testo, dati, chiudi) => {
    esito.replaceChildren(el('h3', '', titolo), el('p', '', testo));
    if (dati) esito.append(el('pre', '', dati));
    esito.hidden = false; f.hidden = chiudi; esito.focus();
  };
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const male = Object.keys(regole).filter((n) => !controlla(n));
    if (male.length) { f[male[0]].focus(); return; }
    const p = preventivo(scelte(), oggi, CONFIG);
    const dati = { nome: f.nome.value.trim(), telefono: f.telefono.value.trim(), cap: f.cap.value.trim(), quando: f.quando.value, larghezza_cm: +cm.value, ...scelte(), stima: p ? fascia(p.da, p.a) : null,
      campagna: Object.fromEntries([...params].filter(([k]) => /^utm_/.test(k))), inviata: new Date().toISOString() };
    const testo = `${dati.nome}, ${dati.telefono}\nCAP ${dati.cap}, chiamare ${{ mattina: 'di mattina', pomeriggio: 'di pomeriggio', sera: 'dopo le 18' }[dati.quando]}\n${p ? `${NOMI[p.scala]}, ${dati.stima}` : 'Scala non indicata'}`;
    if (!CONFIG.endpoint) { mostra('La richiesta non è partita', 'Questa è una pagina dimostrativa e non è collegata a nessuno. In quella vera arriverebbe questo:', testo, false); return; }
    const b = $('button[type=submit]', f); b.disabled = true; b.textContent = 'Invio in corso';
    try {
      const r = await fetch(CONFIG.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dati) });
      if (!r.ok) throw new Error(r.status);
      evento('richiesta_inviata', { scala: dati.scala || null }); mostra('Richiesta ricevuta', 'Ti chiamiamo per fissare il giorno in cui misurare la scala.', testo, true);
    } catch { mostra('La richiesta non è partita', CONFIG.telefono ? `C’è stato un problema. Riprova, oppure chiama il ${CONFIG.telefono}.` : 'C’è stato un problema di collegamento. Quello che hai scritto è ancora qui: riprova tra poco.', null, false); }
    b.disabled = false; b.textContent = 'Fissa la misura della scala';
  });
}

/* ---- barra sul telefono: dopo la prima risposta porta con sé la cifra ---- */
const barra = $('[data-barra]'), visti = new Set(), [hero, sezPrezzo, sezContatto] = [$('.hero'), $('.prezzo'), $('.contatto')];
function aggiornaBarra() {
  const scelta = !!scelte().scala, nelCalcolo = visti.has(sezPrezzo);
  barra.hidden = (visti.has(hero) && !scelta) || visti.has(conto) || visti.has(sezContatto) || (nelCalcolo && !scelta);
  $('b', barra).textContent = !scelta ? 'Calcola' : nelCalcolo ? 'Vedi il conto' : 'Cifra esatta';
  barra.href = !scelta ? '#prezzo' : nelCalcolo ? '#conto' : '#contatto';
}
{
  const io = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? visti.add(e.target) : visti.delete(e.target))); aggiornaBarra(); });
  [hero, sezPrezzo, conto, sezContatto].forEach((n) => io.observe(n));
}

// L'annuncio sulle scale curve può aprire la pagina già impostata: ?scala=curva
const da = params.get('scala'); if (da && NOMI[da]) calcolo.elements.scala.value = da;
disegnaConto(); disegnaPianta();
