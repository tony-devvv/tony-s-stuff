export const regola = (anno, c) => c.detrazioni.find((d) => anno >= d.dal && anno <= d.al) || null;
export const annoPagamento = (oggi) => oggi.getFullYear() + (oggi.getMonth() === 11 ? 1 : 0);
export function conto(quante, telaio, oggi, c) {
  const k = c.telaio[telaio], pezzi = c.tipi.reduce((a, t) => a + (quante[t.id] || 0), 0), anno = annoPagamento(oggi), aliquota = regola(anno, c)?.casa ?? 0;
  const somma = (i) => Math.round((c.tipi.reduce((a, t) => a + (quante[t.id] || 0) * t.prezzo[i], 0) * k) / 100) * 100;
  return { pezzi, da: somma(0), a: somma(1), anno, aliquota, torna: [somma(0) * aliquota, somma(1) * aliquota] };
}
/** Quanto si abbassa il suono rispetto alla finestra spalancata, che da sola toglie circa 10 dB. */
export const guadagno = (db) => 10 ** (-(db - 10) / 20);
