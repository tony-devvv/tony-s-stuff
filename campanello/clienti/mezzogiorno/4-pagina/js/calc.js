// Il conto, senza niente di grafico: si può provare da solo.
export const regola = (anno, c) => c.detrazioni.find((d) => anno >= d.dal && anno <= d.al) || null;
/** A dicembre chi inizia adesso paga l'anno dopo. */
export const annoPagamento = (oggi) => oggi.getFullYear() + (oggi.getMonth() === 11 ? 1 : 0);

export function anni(costo, annuo, detrazione, max = 40) {
  let resto = costo;
  for (let a = 1; a <= max; a++) { const b = annuo + (a <= 10 ? detrazione / 10 : 0); if (b <= 0) return Infinity; if (resto <= b) return a - 1 + resto / b; resto -= b; }
  return Infinity;
}
export function conto({ bolletta, zona, casa, batteria }, oggi, c) {
  const consumo = (bolletta * 12) / c.energia, resa = c.resa[zona];
  const kw = Math.min(c.taglia.max, Math.max(c.taglia.min, Math.round((consumo / resa) * 1.15 * 2) / 2));
  const produzione = kw * resa, aliquota = regola(annoPagamento(oggi), c)?.casa ?? 0;
  const caso = (i) => {
    const usata = Math.min(produzione * c.uso[casa][i], consumo * c.tettoUso[i]), venduta = produzione - usata;
    const annuo = usata * c.energia + venduta * c.vendita;
    const da = c.costo.da[0] + c.costo.da[1] * kw + (i ? c.batteria.da : 0), a = c.costo.a[0] + c.costo.a[1] * kw + (i ? c.batteria.a : 0);
    return { usata, venduta, quota: usata / produzione, bollettaTolta: usata * c.energia, incasso: venduta * c.vendita, annuo, da, a, detrazione: [da * aliquota, a * aliquota], rientro: [anni(da, annuo, da * aliquota), anni(a, annuo, a * aliquota)] };
  };
  const senza = caso(0), con = caso(1), extra = con.annuo - senza.annuo;
  const soloBatteria = [anni(c.batteria.da, extra, c.batteria.da * aliquota), anni(c.batteria.a, extra, c.batteria.a * aliquota)];
  return { consumo, kw, produzione, aliquota, anno: annoPagamento(oggi), senza, con, scelto: batteria === 'si' ? con : senza, soloBatteria, extra };
}
/* ---- la giornata tipo, a mezz'ore ---- */
export const produce = (h, kw = 4) => (h <= 5.6 || h >= 20.4 ? 0 : kw * 0.82 * Math.sin(((h - 5.6) / 14.8) * Math.PI) ** 1.7);
const BASE = [[0, .22], [6, .25], [7, 1.3], [7.75, 1.0], [8.5, .24], [17, .24], [18, .9], [19.5, 2.1], [21, 1.7], [23, .6], [24, .22]];
export function consuma(h) { for (let i = 1; i < BASE.length; i++) if (h <= BASE[i][0]) { const [a, x] = BASE[i - 1], [b, y] = BASE[i], k = (h - a) / (b - a); return x + (y - x) * k * k * (3 - 2 * k); } return BASE.at(-1)[1]; }
/** Batteria da 10 kWh: si carica con l'avanzo, si scarica finché c'è. La mattina parte vuota. */
export function giornata(passo = 0.25, capienza = 10, kw = 4) {
  let carica = 0; const p = [];
  for (let h = 0; h <= 24; h += passo) { const pr = produce(h, kw), co = consuma(h), diretta = Math.min(pr, co), avanzo = pr - diretta; carica = Math.min(capienza, carica + avanzo * passo * .92); const da = Math.min(co - diretta, 3, carica / passo); carica -= da * passo; p.push({ h, produce: pr, consuma: co, diretta, batteria: da }); }
  return p;
}
