// La pagina delle linee guida nasce da 2-marchio.json e 3-copione.json: si cambia il file, non la pagina.
import { contrasto, hex, esc, gettoni } from './lib.mjs';
const n1 = (v) => (Math.floor(v * 10) / 10).toLocaleString('it-IT');
export function lineeGuida(p, testa) {
  const m = p.marchio, c = p.copione, [scuro, fondo] = [m.colori[0].id, m.fondo || m.colori[1].id];
  // Bianco o il colore dei testi, quello che si legge meglio. Se non basta nessuno dei due, nero pieno.
  const suScuro = (h) => { const k = contrasto(h, '#FFFFFF') > contrasto(h, m.colori[0].hex) ? '#FFFFFF' : m.colori[0].hex; return contrasto(h, k) >= 4.5 ? k : '#000000'; };
  const lista = (a) => `<ul>${a.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>`;
  const stili = ['../m/comune.css']; stili.radice = '../';
  const inverso = m.colori.map((k) => k.id).filter((id) => id !== scuro && id !== 'bianco' && contrasto(hex(m, id), hex(m, scuro)) >= 4.5)[m.logo.inverso ?? 1];
  return `${testa(p, { titolo: `Linee guida ${m.nome}`, descrizione: `Posizione, logo, colori, caratteri, immagini, voce e copione della pagina di ${m.nome}.`, stili })}
<style>
body{background:#fff;color:var(--${scuro});font:400 1.0625rem/1.55 var(--testo)}
.l{max-width:1200px;margin:0 auto;padding:0 20px} section{padding:clamp(48px,6vw,88px) 0}
h1,h2,h3{font-family:var(--titoli);font-weight:${m.caratteri.titoli.peso};line-height:1.08}
h2{font-size:clamp(1.8rem,1.3rem + 2vw,2.8rem);margin-bottom:.7em} h3{font-size:1.3rem;margin-bottom:.4em} p{margin:0 0 1em;max-width:44em} ul{margin:0;padding-left:1.2em} li{margin-bottom:.5em;max-width:44em}
.apre{background:var(--${fondo});padding:28px 0 clamp(40px,6vw,80px)} .apre a{display:inline-block;padding:10px 0} .marchio{font-family:var(--titoli);line-height:1.1;white-space:nowrap} .apre .l{container-type:inline-size} .apre .marchio{font-size:min(7.5rem,13cqw);margin:.5em 0 .35em} .apre .targa{font-size:min(6.6rem,10.4cqw)}
.apre h1{font:600 1.05rem/1.5 var(--testo);margin:0} .idea{font-size:clamp(1.25rem,1rem + 1vw,1.7rem);line-height:1.4;max-width:32em;margin:0}
.due{display:grid;gap:28px 56px} .tre{display:grid;gap:28px 40px} @media(min-width:800px){.due{grid-template-columns:1fr 1fr}.tre{grid-template-columns:repeat(3,1fr)}}
.loghi{display:grid;gap:12px;margin-bottom:28px} .loghi>div{min-height:200px;display:grid;place-items:center;border-radius:var(--r);overflow:hidden;padding:20px;container-type:inline-size} .loghi .marchio{font-size:min(3.6rem,11cqw)} .loghi .targa{font-size:.88em} @media(min-width:800px){.loghi{grid-template-columns:2fr 2fr 1fr}}
.tinte{border:1px solid var(--${scuro});display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-bottom:28px} .tinte div{min-height:170px;padding:16px;display:flex;flex-direction:column;justify-content:flex-end;line-height:1.35} .tinte b{font-size:1.1rem}
.tab{overflow-x:auto} table{border-collapse:collapse;width:100%;min-width:520px} th,td{text-align:left;padding:12px 16px 12px 0;border-bottom:1px solid color-mix(in srgb,var(--${scuro}) 22%,transparent);vertical-align:top} th{font-weight:700} .prova{display:inline-block;border:1px solid color-mix(in srgb,var(--${scuro}) 22%,transparent);padding:4px 12px;font-weight:600}
.saggio{font-family:var(--titoli);font-weight:${m.caratteri.titoli.peso};font-size:clamp(2.4rem,1.4rem + 5vw,5rem);line-height:1.02;margin:0 0 .25em;max-width:16em} .saggio2{font-size:1.35rem;line-height:1.5}
.scuro{background:var(--${scuro});color:#fff} .scuro th,.scuro td{border-color:rgba(255,255,255,.28)} .scuro blockquote{margin:0 0 1.2em;font-family:var(--titoli);font-weight:${m.caratteri.titoli.peso};font-size:clamp(1.5rem,1.1rem + 1.6vw,2.3rem);line-height:1.25;max-width:26em}
.copione{list-style:none;margin:0;padding:0;counter-reset:s} .copione li{display:grid;gap:2px 28px;padding:16px 0;border-top:1px solid color-mix(in srgb,var(--${scuro}) 22%,transparent);max-width:none;margin:0} @media(min-width:800px){.copione li{grid-template-columns:10em 1fr 1.2fr}} .copione b{font-weight:700}
${m.cssLogo || ''}
</style>
<body>
<header class="apre"><div class="l"><a href="../">Torna alla pagina</a><p class="marchio" aria-hidden="true">${m.logo.html}</p><h1>Linee guida ${esc(m.nome)}. ${esc(m.settore)}</h1><p class="idea">${esc(m.idea)}</p></div></header>
<main>
<section><div class="l"><h2>Posizione</h2><div class="tre"><div><h3>Per chi</h3><p>${esc(m.posizione.per)}</p></div><div><h3>Che cosa promette</h3><p>${esc(m.posizione.promessa)}</p></div><div><h3>Perché crederci</h3><p>${esc(m.posizione.prova)}</p></div></div>
<div class="tab" tabindex="0" role="region" aria-label="Tabella"><table><tr><th>Quello che fanno gli altri</th><th>Quello che facciamo qui</th></tr>${m.contro.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table></div></div></section>
<section style="padding-top:0"><div class="l"><h2>Logo</h2><div class="loghi"><div style="background:var(--${fondo})"><p class="marchio" style="margin:0">${m.logo.html}</p></div><div style="background:var(--${scuro});color:${inverso ? `var(--${inverso})` : '#fff'}"><p class="marchio" style="margin:0">${m.logo.html}</p></div><div style="border:1px solid var(--${scuro})"><img src="../img/${m.logo.icona}" width="88" height="88" alt="Icona di ${esc(m.nome)}"></div></div>${lista(m.logo.regole)}</div></section>
<section style="padding-top:0"><div class="l"><h2>Colori</h2><div class="tinte">${m.colori.map((k) => `<div style="background:${k.hex};color:${suScuro(k.hex)}"><b>${esc(k.nome)}</b>${k.hex}<br>${esc(k.uso)}</div>`).join('')}</div>
<div class="tab" tabindex="0" role="region" aria-label="Tabella"><table><tr><th>Coppia</th><th>Contrasto misurato</th><th>Uso</th></tr>${m.coppie.map(([a, b, u]) => `<tr><td><span class="prova" style="background:${hex(m, b)};color:${hex(m, a)}">${esc(a)} su ${esc(b)}</span></td><td>${n1(contrasto(hex(m, a), hex(m, b)))}</td><td>${esc(u)}</td></tr>`).join('')}${m.vietate.map(([a, b, u]) => `<tr><td>${esc(a)} su ${esc(b)}</td><td>${n1(contrasto(hex(m, a), hex(m, b)))}</td><td><b>Vietata.</b> ${esc(u)}</td></tr>`).join('')}</table></div></div></section>
<section><div class="l"><h2>Caratteri</h2><p class="saggio">${esc(m.caratteri.saggio || c.titolo)}</p><p><b>${esc(m.caratteri.titoli.famiglia)}.</b> ${esc(m.caratteri.titoli.perche)}</p><p class="saggio2">${esc(m.caratteri.saggioTesto || c.descrizione)}</p><p><b>${esc(m.caratteri.testo.famiglia)}.</b> ${esc(m.caratteri.testo.perche)}</p><div class="due" style="margin-top:40px"><div><h3>Forma</h3><p>${esc(m.forma.nota)}</p></div><div><h3>Movimento</h3><p>${esc(m.movimento)}</p></div></div></div></section>
<section style="background:var(--${fondo})"><div class="l"><h2>Immagini</h2><div class="due" style="align-items:center"><img src="../img/${m.immagini.src}" alt="${esc(m.immagini.alt)}" loading="lazy" width="1200" height="1000">${lista(m.immagini.regole)}</div></div></section>
<section class="scuro"><div class="l"><h2>Voce</h2><blockquote>${esc(m.voce.frase)}</blockquote><div class="tab" tabindex="0" role="region" aria-label="Tabella"><table><tr><th>Scriviamo</th><th>Non scriviamo</th></tr>${m.voce.si.map((s, i) => `<tr><td>${esc(s)}</td><td>${esc(m.voce.no[i] || '')}</td></tr>`).join('')}</table></div></div></section>
<section><div class="l"><h2>Copione della pagina</h2><p>${esc(c.obiettivo)} L’ordine segue le domande di chi legge. Per spostare una sezione si sposta la sua riga in <code>3-copione.json</code>.</p><ol class="copione">${c.sezioni.map((s) => `<li><b>${esc(s.nome)}</b><span>${esc(s.domanda)}</span><span>${esc(s.compito)}</span></li>`).join('')}</ol></div></section>
</main></body></html>`;
}
