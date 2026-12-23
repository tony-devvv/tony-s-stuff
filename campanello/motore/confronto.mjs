// Pagina vecchia contro pagina nuova: chi rende di più, e quanto ci si può credere.
//   node motore/confronto.mjs <slug>   legge clienti/<slug>/5-confronto.json
import path from 'node:path'; import { RADICE, leggi } from './lib.mjs';
const lg = (x) => { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, .1208650973866179e-2, -.5395239384953e-5]; let y = x, t = x + 5.5, s = 1.000000000190015; t -= (x + .5) * Math.log(t); for (const k of c) s += k / ++y; return -t + Math.log(2.5066282746310005 * s / x); };
const beta = (x, a, b) => Math.exp((a - 1) * Math.log(x) + (b - 1) * Math.log(1 - x) + lg(a + b) - lg(a) - lg(b));
/** Probabilità che la pagina nuova trasformi più clic in contatti della vecchia (a priori: non ne sappiamo niente). */
export function probabilita(vecchia, nuova, passi = 20000) {
  let cumA = 0, p = 0; const [a1, b1, a2, b2] = [vecchia.contatti + 1, vecchia.clic - vecchia.contatti + 1, nuova.contatti + 1, nuova.clic - nuova.contatti + 1];
  for (let i = 0; i < passi; i++) { const x = (i + .5) / passi, f = beta(x, a1, b1) / passi; p += (beta(x, a2, b2) / passi) * (cumA + f / 2); cumA += f; } return Math.min(1, Math.max(0, p));
}
export function giudizio(d) {
  for (const k of ['vecchia', 'nuova']) if (!(d[k]?.clic > 0) || d[k].contatti > d[k].clic) throw new Error(`Dati mancanti o impossibili: ${k}`);
  const costo = (x) => (x.contatti ? x.spesa / x.contatti : Infinity), p = probabilita(d.vecchia, d.nuova);
  const esito = p >= .95 ? 'nuova' : p <= .05 ? 'vecchia' : 'incerto';
  return { costoVecchia: costo(d.vecchia), costoNuova: costo(d.nuova), probabilita: p, esito, frase: { nuova: 'La nuova rende di più: passa tutto il traffico lì.', vecchia: 'La vecchia rende di più: tieni la vecchia, e capiamo perché.', incerto: 'Non si può ancora dire. Servono più clic, oppure la differenza è troppo piccola per contare.' }[esito] };
}
if (process.argv[1] === import.meta.filename) { const g = giudizio(leggi(path.join(RADICE, 'clienti', process.argv[2] || '', '5-confronto.json'))), e = (n) => (Number.isFinite(n) ? n.toFixed(2).replace('.', ',') + ' €' : 'nessun contatto'); console.log(`Costo per contatto valido: vecchia ${e(g.costoVecchia)}, nuova ${e(g.costoNuova)}\nProbabilità che la nuova converta meglio: ${Math.round(g.probabilita * 100)}%\n${g.frase}`); }
