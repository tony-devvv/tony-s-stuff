// npm run nuovo -- <slug> "<Nome azienda>" "<settore>"
import fs from 'node:fs'; import path from 'node:path'; import { RADICE } from './lib.mjs';
const [slug, nome, settore = ''] = process.argv.slice(2);
if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(slug || '') || !nome) { console.error('Uso: npm run nuovo -- nome-breve "Nome azienda" "settore"'); process.exit(1); }
const dir = path.join(RADICE, 'clienti', slug); if (fs.existsSync(dir)) { console.error('La cartella esiste già:', dir); process.exit(1); }
fs.cpSync(path.join(RADICE, 'clienti/_modello'), dir, { recursive: true });
for (const f of ['1-brief.json', '2-marchio.json']) { const p = path.join(dir, f), j = JSON.parse(fs.readFileSync(p, 'utf8')); if (f[0] === '1') { j.azienda = nome; j.creato = new Date().toISOString().slice(0, 10); } else j.nome = nome; j.settore = settore; fs.writeFileSync(p, JSON.stringify(j, null, 2) + '\n'); }
console.log(`Creata clienti/${slug}. Ordine di lavoro: 1-brief, 2-marchio (da approvare), 3-copione, 4-pagina.`);
