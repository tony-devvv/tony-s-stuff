// Il cancello: se una di queste regole non passa, la pagina non si pubblica.
//   npm run controlla [slug]
import fs from 'node:fs'; import path from 'node:path';
import { progetto, clienti, contrasto, hex, testoVisibile, esiste } from './lib.mjs';
import { VIETATE } from './moduli/frasi.js';

const NUMERO = /(?:€\s?)?\d[\d.,]*(?:\s?[–-]\s?\d[\d.,]*)?\s?(?:€|euro\b|%|kWh\b|kW\b|dB\b|cm\b|anni\b|giorni\b)/g;
export const normale = (s) => s.toLowerCase().replace(/euro/g, '€').replace(/\s|\.(?=\d{3})/g, '').replace(/–/g, '-');

export function esamina(slug) {
  const p = progetto(slug), { marchio: m, copione: c, brief: b } = p, no = [], forse = [];
  // Marchio
  for (const [a, f, u] of m.coppie) { const k = contrasto(hex(m, a), hex(m, f)); if (k < 4.5) no.push(`contrasto ${a} su ${f} = ${k.toFixed(1)}, serve 4,5 (${u})`); }
  if (!m.idea || m.idea.length < 30) no.push('marchio: manca l’idea in una frase');
  if ((m.contro || []).length < 2) no.push('marchio: servono almeno due differenze rispetto ai concorrenti');
  if (new Set([m.caratteri.titoli.famiglia, m.caratteri.testo.famiglia]).size > 2) no.push('marchio: più di due famiglie di caratteri');
  if (/Inter\b|Poppins|Fraunces|Space Grotesk/.test(m.caratteri.titoli.famiglia + m.caratteri.testo.famiglia) && !m.caratteri.motivo) no.push('marchio: carattere da valore predefinito, scrivi il motivo o cambialo');
  if (m.immagini.src && !esiste(path.join(p.pagina, 'img', m.immagini.src))) no.push(`marchio: manca img/${m.immagini.src}`);
  if (m.logo.icona && !esiste(path.join(p.pagina, 'img', m.logo.icona))) no.push(`marchio: manca img/${m.logo.icona}`);
  // Copione
  const file = (s) => path.join(p.pagina, 'sezioni', s + '.html');
  for (const s of c.sezioni) { if (!s.domanda || !s.compito) no.push(`copione: ${s.nome} senza domanda o compito`); if (!esiste(file(s.file))) no.push(`copione: manca sezioni/${s.file}.html`); }
  const ok = c.sezioni.filter((s) => esiste(file(s.file))), html = Object.fromEntries(ok.map((s) => [s.file, fs.readFileSync(file(s.file), 'utf8')])), tutto = Object.values(html).join('\n');
  const testata = ['_testata', '_piede'].filter((f) => esiste(file(f))).map((f) => fs.readFileSync(file(f), 'utf8')).join('\n');
  if (ok[0]?.file !== 'hero') no.push('copione: la prima sezione deve essere la hero');
  if ((tutto.match(/<h1[\s>]/g) || []).length !== 1) no.push('serve un solo h1');
  const h1 = testoVisibile((tutto.match(/<h1[\s\S]*?<\/h1>/) || [''])[0]).join(' '); if (h1.split(/\s+/).length > 12) no.push(`h1 troppo lungo: ${h1.split(/\s+/).length} parole`);
  if (!new RegExp(`id="${(c.azione || '#').slice(1)}"`).test(tutto)) no.push(`azione principale ${c.azione} senza destinazione`);
  if (!new RegExp(`href="${c.azione}"`).test(html.hero || '')) no.push('la hero non porta all’azione principale');
  if (!/<form/.test(tutto)) no.push('manca il modulo');
  // Testi
  const righe = testoVisibile(tutto + testata), js = ['js/main.js', 'js/config.js'].map((f) => path.join(p.pagina, f)).filter(esiste).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const eccezioni = c.citazioni || [];
  for (const r of righe) { if (eccezioni.some((e) => r.includes(e))) continue; for (const [re, perche] of VIETATE) if (re.test(r)) no.push(`testo: «${r.slice(0, 90)}» ${perche}`); }
  if (righe.filter((r) => r.includes('!')).length > 1) no.push('troppi punti esclamativi');
  for (const r of righe) for (const f of r.split(/(?<=[.?!])\s/)) if (f.split(/\s+/).length > 32) forse.push(`frase lunga (${f.split(/\s+/).length} parole): «${f.slice(0, 70)}…»`);
  // Numeri: ognuno deve stare in 1-brief.json, con la fonte
  const noti = new Set((b.fatti || []).flatMap((f) => { if (!f.fonte) no.push(`fatto senza fonte: ${f.valori}`); return f.valori.map(normale); }));
  for (const r of righe) { if (eccezioni.some((e) => r.includes(e))) continue; for (const n of r.match(NUMERO) || []) if (!noti.has(normale(n))) no.push(`numero senza fonte nel brief: ${n} in «${r.slice(0, 80)}»`); }
  // Pagina
  for (const t of tutto.match(/<img[^>]*>/g) || []) { if (!/\salt=/.test(t)) no.push(`immagine senza alt: ${t.slice(0, 80)}`); if (!/\swidth=/.test(t)) no.push(`immagine senza misure: ${t.slice(0, 80)}`); const s = t.match(/src="([^"]+)"/)?.[1]; if (s && !/^(https?:|data:)/.test(s) && !esiste(path.join(p.pagina, s))) no.push(`immagine mancante: ${s}`); }
  if (/<button(?![^>]*type=)/.test(tutto)) no.push('bottone senza type');
  // Clienti veri: niente lancio senza dati legali e senza un posto dove arrivano i contatti
  if (b.tipo === 'cliente') { for (const k of ['ragioneSociale', 'privacyUrl', 'endpoint']) if (!new RegExp(`${k}:\\s*['"\`][^'"\`]+`).test(js)) no.push(`cliente vero: manca ${k} in config.js`); for (const k of ['marchio', 'copione']) if (b.approvato?.[k] !== true) no.push(`cliente vero: ${k} non ancora approvato dal cliente (1-brief.json, approvato.${k})`); }
  // Proposte: l'azienda non sa ancora niente, quindi la bozza non raccoglie dati e dice da quando sono i prezzi
  if (b.tipo === 'proposta') { if (/endpoint:\s*['"`][^'"`]+/.test(js)) no.push('proposta: endpoint deve restare vuoto, non si raccolgono dati per conto di altri'); if (!/^\d{4}-\d{2}-\d{2}$/.test(b.letto || '')) no.push('proposta: manca "letto", la data in cui hai letto il loro sito'); if (!(b.daConfermare || []).length) no.push('proposta: manca "daConfermare", le cose da chiedere all’azienda'); if (c.indicizza) no.push('proposta: indicizza deve essere falso'); }
  return { slug, no: [...new Set(no)], forse };
}
if (process.argv[1] === import.meta.filename) {
  const chi = process.argv[2] ? [process.argv[2]] : process.env.CLIENTE ? [process.env.CLIENTE] : ['campanello', ...clienti()]; let male = 0;
  for (const s of chi) { const r = esamina(s); male += r.no.length; console.log(`${r.no.length ? 'NO ' : 'ok '} ${s}`); r.no.forEach((x) => console.log('     ✗', x)); r.forse.forEach((x) => console.log('     ?', x)); }
  process.exit(male ? 1 : 0);
}
