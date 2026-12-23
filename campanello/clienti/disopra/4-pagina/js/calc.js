// Logica pura del preventivo: nessun accesso alla pagina, così si può provare da sola.
export const SCALE = ['dritta', 'curva', 'piani'];
export const LUOGHI = ['interno', 'esterno'];
export const CHI = ['titolare', 'seconda', 'nontitolare'];

export function regola(anno, config) {
  return config.detrazioni.find((d) => anno >= d.dal && anno <= d.al) || null;
}

export function detrazione(spesa, anno, chi, config) {
  const r = regola(anno, config);
  if (!r) return null;
  const aliquota = chi === 'titolare' ? r.casa : r.altro;
  const totale = Math.round(Math.min(spesa, r.tetto) * aliquota);
  return { anno, aliquota, totale, rata: Math.round(totale / config.rate), netto: spesa - totale };
}

// Ritorna null finché non si sa la forma della scala: senza quella non esiste una cifra onesta.
export function preventivo({ scala, luogo, chi }, oggi, config) {
  if (!SCALE.includes(scala)) return null;
  const [da, a] = config.prezzi[scala];
  const anno = oggi.getFullYear();
  const anni = [anno, anno + 1];
  let detrazioni = [];
  if (CHI.includes(chi)) {
    detrazioni = anni
      .map((y) => ({ anno: y, da: detrazione(da, y, chi, config), a: a === null ? null : detrazione(a, y, chi, config) }))
      .filter((d) => d.da);
    // L'anno prossimo si mostra solo se cambia qualcosa per chi legge.
    if (detrazioni.length === 2 && detrazioni[0].da.aliquota === detrazioni[1].da.aliquota) detrazioni.pop();
  }
  return { scala, da, a, esterno: luogo === 'esterno', detrazioni };
}

export function larghezza(cm, scala, config) {
  const m = config.misure;
  const minima = scala === 'dritta' ? m.minimaDritta : m.minimaCurva;
  return { minima, basta: cm >= minima, liberoChiuso: Math.max(0, cm - m.chiuso), liberoAperto: Math.max(0, cm - m.aperto) };
}

export function telefonoValido(t) {
  const s = String(t).replace(/[\s.\-/()]/g, '').replace(/^(\+39|0039)/, '');
  return /^(3\d{8,9}|0\d{5,10})$/.test(s);
}
export const capValido = (c) => /^\d{5}$/.test(String(c).trim());

export const euro = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.') + ' €';
export const perc = (x) => Math.round(x * 100) + '%';
export function fascia(da, a) {
  return a === null ? `da ${euro(da)} in su` : `${euro(da).slice(0, -2)} – ${euro(a)}`;
}
