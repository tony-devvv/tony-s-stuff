import fs from 'node:fs'; import path from 'node:path';
export const RADICE = path.resolve(import.meta.dirname, '..');
export const leggi = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
export const esiste = (p) => fs.existsSync(p);
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Una cartella = un cliente. L'agenzia stessa segue le stesse regole, con cartelle diverse. */
export function progetto(slug) {
  const agenzia = slug === 'campanello';
  const dir = agenzia ? RADICE : path.join(RADICE, 'clienti', slug);
  const p = (f) => path.join(dir, f);
  const marchioDir = agenzia ? p('marchio') : dir, pagina = agenzia ? p('sito') : p('4-pagina');
  return {
    slug, dir, pagina, marchioDir, agenzia,
    brief: leggi(path.join(marchioDir, '1-brief.json')),
    marchio: leggi(path.join(marchioDir, '2-marchio.json')),
    copione: leggi(path.join(marchioDir, '3-copione.json')),
  };
}
export const clienti = () => fs.readdirSync(path.join(RADICE, 'clienti')).filter((d) => !d.startsWith('_') && !d.startsWith('.') && esiste(path.join(RADICE, 'clienti', d, '3-copione.json'))).sort();
/** Solo le demo inventate vanno nella vetrina. Clienti e proposte restano fuori. */
export const dimostrazioni = () => clienti().filter((s) => progetto(s).brief.tipo === 'demo');

/* ---- colore ---- */
const canale = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const luminanza = (h) => { const [r, g, b] = [1, 3, 5].map((i) => canale(parseInt(h.slice(i, i + 2), 16) / 255)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrasto = (a, b) => { const [x, y] = [luminanza(a), luminanza(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const hex = (m, id) => { const c = m.colori.find((k) => k.id === id); if (!c) throw new Error(`Colore sconosciuto: ${id}`); return c.hex; };

/** Il marchio diventa variabili CSS. È l'unico posto in cui colori e caratteri entrano nella pagina. */
export function gettoni(m) {
  return ':root{' + m.colori.map((c) => `--${c.id}:${c.hex}`).join(';') + `;--titoli:${m.caratteri.titoli.css};--testo:${m.caratteri.testo.css};--r:${m.forma.raggio};color-scheme:light}`;
}
export const linkCaratteri = (m) => `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${m.caratteri.google.replace(/&/g, '&amp;')}&amp;display=swap">`;

/** Testo visibile di un pezzo di HTML, una riga per blocco. */
export const testoVisibile = (h) => h.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ').replace(/<\/(p|h\d|li|b|dt|dd|td|th|summary|button|a|label|legend|figcaption|option|div)>/g, '\n').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[ \t]+/g, ' ').split('\n').map((r) => r.trim()).filter(Boolean);
