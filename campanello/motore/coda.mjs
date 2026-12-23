// Scarica le richieste nuove e prepara una cartella per ognuna. Serve BLOB_READ_WRITE_TOKEN nell'ambiente.
// Nome e recapito finiscono in riservato.json, che git ignora: nel repository va solo il brief.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { RADICE } from './lib.mjs';
export const slugDi = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'cliente';
export function prepara(r) {
  let slug = slugDi(r.azienda); const base = slug; for (let i = 2; fs.existsSync(path.join(RADICE, 'clienti', slug)); i++) { const v = path.join(RADICE, 'clienti', slug, 'riservato.json'); if (fs.existsSync(v) && JSON.parse(fs.readFileSync(v, 'utf8')).id === r.id) return null; slug = `${base}-${i}`; }
  execFileSync(process.execPath, [path.join(RADICE, 'motore/nuovo.mjs'), slug, r.azienda, r.settore || ''], { stdio: 'ignore' });
  const dir = path.join(RADICE, 'clienti', slug), f = path.join(dir, '1-brief.json'), b = JSON.parse(fs.readFileSync(f, 'utf8'));
  Object.assign(b, { tipo: 'cliente', link: r.link, domandaPrincipale: r.domanda, prezzoDichiarato: r.prezzo }); fs.writeFileSync(f, JSON.stringify(b, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'riservato.json'), JSON.stringify({ id: r.id, ricevuta: r.ricevuta, nome: r.nome, recapito: r.recapito, campagna: r.campagna }, null, 2)); return slug;
}
if (process.argv[1] === import.meta.filename) {
  const { list, get } = await import('@vercel/blob'); const { blobs } = await list({ prefix: 'richieste/' }); let n = 0;
  for (const x of blobs) { const r = await get(x.pathname, { access: 'private' }); const s = prepara(JSON.parse(await new Response(r.stream).text())); if (s) { n++; console.log('Nuova cartella: clienti/' + s); } }
  console.log(n ? `${n} richieste nuove.` : 'Nessuna richiesta nuova.');
}
