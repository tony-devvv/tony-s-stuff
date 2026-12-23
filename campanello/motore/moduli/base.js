export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const params = new URLSearchParams(location.search);
export const calmo = matchMedia('(prefers-reduced-motion: reduce)');
export const euro = (n) => Math.round(n).toLocaleString('it-IT', { useGrouping: 'always' }) + '\u00a0€';
export const num = (n, d = 0) => n.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
/** ?oggi=2027-01-10 serve solo a vedere la pagina in un'altra data. */
export const oggi = /^\d{4}-\d{2}-\d{2}$/.test(params.get('oggi') || '') ? new Date(params.get('oggi') + 'T12:00:00') : new Date();
/** Le statistiche si agganciano a questi eventi, e solo dopo il consenso. */
export const evento = (nome, dati = {}) => dispatchEvent(new CustomEvent('campanello', { detail: { nome, ...dati } }));
$$('[data-evento]').forEach((a) => a.addEventListener('click', () => evento(a.dataset.evento)));
/** Nel file unico di motore/esporta.mjs le immagini sono già dentro la pagina. */
export const file = (u) => globalThis.FILE?.[u] || u;
