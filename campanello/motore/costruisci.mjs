// Monta le pagine: marchio -> variabili CSS, copione -> ordine delle sezioni.
//   npm run costruisci             sito dell'agenzia con tutte le demo
//   CLIENTE=slug npm run costruisci  solo quel cliente, alla radice (un progetto Vercel per cliente)
import fs from 'node:fs'; import path from 'node:path';
import { RADICE, progetto, dimostrazioni, gettoni, linkCaratteri, conLegale, leggi, esc, esiste } from './lib.mjs';
import { lineeGuida } from './linee-guida.mjs';

const FUORI = path.resolve(process.env.USCITA || path.join(RADICE, 'public')), MODULI = path.join(RADICE, 'motore/moduli');
const scrivi = (f, t) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
const copia = (da, a) => { if (esiste(da)) fs.cpSync(da, a, { recursive: true, filter: (f) => !/\/(sezioni|pagine|\.DS_Store)$/.test(f) }); };

export function testa(p, { titolo, descrizione, stili = [], indicizza = false, og = '' }) {
  const m = p.marchio;
  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<title>${esc(titolo)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${esc(descrizione)}">
${indicizza ? '' : '<meta name="robots" content="noindex">\n'}<meta name="theme-color" content="${m.colori.find((c) => c.id === (m.fondo || m.colori[1].id)).hex}">
<meta property="og:title" content="${esc(titolo)}"><meta property="og:description" content="${esc(descrizione)}">${og}
<link rel="icon" href="${stili.radice || ''}img/${m.logo.icona}" type="image/svg+xml">
${linkCaratteri(stili.radice)}
<style>${gettoni(m)}</style>
${stili.map((s) => `<link rel="stylesheet" href="${s}">`).join('\n')}
</head>`;
}

function monta(slug, dest, daSolo = false) {
  const p = progetto(slug), c = p.copione, demo = p.brief.tipo === 'demo', proposta = p.brief.tipo === 'proposta';
  // Una proposta porta il nome di un'azienda che non l'ha chiesta: si mostra a loro, non si pubblica.
  if (proposta && process.env.VERCEL) throw new Error(`${slug} è una proposta: non si pubblica. Quando l'azienda dice sì, in 1-brief.json diventa tipo "cliente".`);
  copia(p.pagina, dest); copia(path.join(p.marchioDir, 'caratteri'), path.join(dest, 'caratteri')); copia(MODULI, path.join(dest, 'm'));
  const sezioni = c.sezioni.map((s) => fs.readFileSync(path.join(p.pagina, 'sezioni', s.file + '.html'), 'utf8').trim());
  const pezzo = (n) => { const f = path.join(p.pagina, 'sezioni', n + '.html'); return esiste(f) ? fs.readFileSync(f, 'utf8').trim() : ''; };
  // L'immagine che compare quando si condivide il link vuole un indirizzo completo: lo dice Vercel quando costruisce.
  const casa = process.env.VERCEL_PROJECT_PRODUCTION_URL, rel = path.relative(FUORI, dest).split(path.sep).join('/');
  const og = casa && esiste(path.join(p.pagina, 'img/anteprima.jpg')) ? `<meta property="og:image" content="https://${casa}/${rel ? rel + '/' : ''}img/anteprima.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">` : '';
  const nastro = demo && !daSolo ? `<aside class="nastro"><p><b>Questa è una demo di Campanello.</b> L’azienda non esiste, il metodo sì. Il modulo non spedisce niente.</p><p><a href="marchio/">Linee guida e copione</a><a href="/#porte">Le altre demo</a><a href="/#richiesta">Voglio la mia</a><a href="/privacy/">Privacy</a></p></aside>` : proposta ? `<aside class="nastro"><p><b>Bozza preparata da Campanello per ${esc(p.brief.azienda)}.</b> Non è il loro sito. Prezzi e testi vengono da quello che hanno pubblicato, letto il ${new Date(p.brief.letto + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>${p.brief.varianti ? `<p>${p.brief.varianti.map(([t, u]) => `<a href="${u}">${esc(t)}</a>`).join('')}</p>` : ''}</aside>` : '';
  const legale = p.agenzia ? leggi(path.join(p.marchioDir, 'legale.json')) : null, riempi = (t) => (legale ? conLegale(t, legale) : t);
  const html = `${testa(p, { titolo: c.titolo, descrizione: c.descrizione, stili: ['m/comune.css', 'css/style.css'], indicizza: c.indicizza === true, og })}
<body>
<a class="salta" href="${c.azione}">${esc(c.saltoTesto || 'Vai al contenuto')}</a>
${proposta ? `<aside class="nastro sopra" aria-label="Bozza"><p>Bozza di Campanello per ${esc(p.brief.azienda)}. Non è il loro sito.</p></aside>\n<div class="pagina">\n` : ''}${pezzo('_testata')}
<main>
${sezioni.join('\n\n')}
</main>
${riempi(pezzo('_piede'))}${proposta ? '\n</div>' : ''}
${nastro}
<script type="module" src="js/main.js"></script>
</body>
</html>
`;
  scrivi(path.join(dest, 'index.html'), html.replace(/\n{3,}/g, '\n\n'));
  if (!daSolo || demo || proposta) {
    scrivi(path.join(dest, 'marchio/index.html'), lineeGuida(p, testa));
    for (const extra of ['analisi']) if (esiste(path.join(p.dir, extra + '.html')) && !p.agenzia) scrivi(path.join(dest, extra, 'index.html'), fs.readFileSync(path.join(p.dir, extra + '.html'), 'utf8').replace(/(src|href)="(img|css)\//g, '$1="../$2/').replace('<link rel="stylesheet" href="../css', `<style>${gettoni(p.marchio)}</style>\n<link rel="stylesheet" href="../css`));
  }
  if (legale) for (const [f, titolo, descrizione] of [['privacy', 'Privacy e cookie | Campanello', 'Che dati raccoglie questo sito, perché, e come farli cancellare.'], ['condizioni', 'Condizioni | Campanello', 'Che cosa è compreso, quanto costa, di chi è la pagina e come si smette.']]) {
    const stili = ['../m/comune.css', '../css/style.css']; stili.radice = '../';
    scrivi(path.join(dest, f, 'index.html'), `${testa(p, { titolo, descrizione, stili })}\n<body class="legale">\n<a class="salta" href="#testo">Vai al testo</a>\n<header><a class="targa" href="../" aria-label="Campanello, torna al sito"><span>campanello</span><i></i></a></header>\n<main id="testo">\n${riempi(fs.readFileSync(path.join(p.pagina, 'pagine', f + '.html'), 'utf8')).trim()}\n</main>\n${riempi(pezzo('_piede')).replaceAll('href="', 'href="../')}\n</body>\n</html>\n`);
  }
  return html.length;
}

if (process.argv[1] === import.meta.filename) {
  fs.rmSync(FUORI, { recursive: true, force: true });
  const solo = process.env.CLIENTE;
  if (solo) { monta(solo, FUORI, true); console.log('Costruito', solo); } else {
    monta('campanello', FUORI);
    // I clienti veri non finiscono mai nella vetrina dell'agenzia: solo le demo.
    const demo = dimostrazioni();
    demo.forEach((s) => monta(s, path.join(FUORI, 'demo', s)));
    console.log('Costruiti: sito e', demo.join(', '));
  }
}
