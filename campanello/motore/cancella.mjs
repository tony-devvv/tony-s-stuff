// Cancella i dati di una persona, o quelli troppo vecchi. Senza --conferma fa solo vedere che cosa cancellerebbe.
//   npm run cancella -- mario@esempio.it [--conferma]      telefono o email, come l'ha scritto o quasi
//   npm run cancella -- --scaduti [--conferma]             tutto quello che supera i mesi scritti in marchio/legale.json
// Per le richieste arrivate dal sito serve BLOB_READ_WRITE_TOKEN. Le cartelle dei clienti si guardano sempre.
import fs from 'node:fs'; import path from 'node:path'; import { RADICE, leggi } from './lib.mjs';
export const chiave = (s) => { const t = String(s || '').trim().toLowerCase(); if (t.includes('@')) return t; return t.replace(/\D/g, '').replace(/^(00)?39(?=\d{8,})/, ''); };
export function daCancellare(r, { recapito, mesi, oggi = new Date() }) {
  if (recapito) return !!chiave(recapito) && chiave(r.recapito) === chiave(recapito);
  const limite = new Date(oggi); limite.setMonth(limite.getMonth() - mesi); return !!mesi && new Date(r.ricevuta) < limite;
}
export function locali(regola, radice = path.join(RADICE, 'clienti')) {
  return fs.readdirSync(radice).map((d) => path.join(radice, d, 'riservato.json')).filter((f) => fs.existsSync(f) && daCancellare(leggi(f), regola));
}
if (process.argv[1] === import.meta.filename) {
  const a = process.argv.slice(2), si = a.includes('--conferma'), scaduti = a.includes('--scaduti'), recapito = a.find((x) => !x.startsWith('--'));
  if (!scaduti && !chiave(recapito)) { console.error('Uso: npm run cancella -- recapito [--conferma]   oppure   npm run cancella -- --scaduti [--conferma]'); process.exit(1); }
  const regola = scaduti ? { mesi: leggi(path.join(RADICE, 'marchio/legale.json')).conservazioneMesi } : { recapito }; let n = 0;
  for (const f of locali(regola)) { n++; console.log(si ? 'cancellato' : 'da cancellare', path.relative(RADICE, f)); if (si) fs.rmSync(f); }
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { list, get, del } = await import('@vercel/blob'); let cursor;
    do { const l = await list({ prefix: 'richieste/', cursor }); cursor = l.hasMore ? l.cursor : null; for (const x of l.blobs) { const r = JSON.parse(await new Response((await get(x.pathname, { access: 'private' })).stream).text()); if (daCancellare(r, regola)) { n++; console.log(si ? 'cancellata' : 'da cancellare', x.pathname); if (si) await del(x.pathname); } } } while (cursor);
  } else console.log('Archivio delle richieste non collegato: guardate solo le cartelle.');
  console.log(n ? `${n} trovati.${si ? '' : ' Per cancellare davvero aggiungi --conferma.'}` : 'Niente da cancellare.');
}
