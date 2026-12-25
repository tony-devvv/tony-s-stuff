// Scarica i caratteri di un marchio nella sua cartella, con la licenza. Così chi visita non passa dai server di Google.
//   npm run caratteri -- slug [slug...]     dopo aver scritto o cambiato caratteri.google in 2-marchio.json
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process'; import { progetto } from './lib.mjs';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36', breve = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const prendi = async (u) => { const r = await fetch(u, { headers: { 'user-agent': UA } }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r; };
export async function scarica(slug) {
  const p = progetto(slug), dir = path.join(p.marchioDir, 'caratteri'), g = p.marchio.caratteri.google, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'caratteri-'));
  const css = await (await prendi(`https://fonts.googleapis.com/css2?${g}&display=swap`)).text(), latini = css.split('/*').filter((b) => /^ latin \*\//.test(b)).map((b) => b.slice(b.indexOf('@')).trim()); if (!latini.length) throw new Error('nessun carattere latino per ' + slug);
  const visti = new Map(), righe = [];
  for (const b of latini) { const u = b.match(/url\((https:[^)]+)\)/)[1], fam = b.match(/font-family: '([^']+)'/)[1]; if (!visti.has(u)) { const n = `${breve(fam)}-${[...visti.values()].filter((x) => x.startsWith(breve(fam) + '-')).length + 1}.woff2`; fs.writeFileSync(path.join(tmp, n), Buffer.from(await (await prendi(u)).arrayBuffer())); visti.set(u, n); } righe.push(b.replace(u, visti.get(u))); }
  for (const fam of new Set(latini.map((b) => b.match(/font-family: '([^']+)'/)[1]))) {
    const t = fs.mkdtempSync(path.join(os.tmpdir(), 'licenza-')), nome = '@fontsource/' + breve(fam), pacco = JSON.parse(execFileSync('npm', ['pack', nome, '--json', '--pack-destination', t], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))[0].filename;
    const lic = execFileSync('tar', ['-xzOf', path.join(t, pacco.replace('@fontsource/', 'fontsource-')), 'package/LICENSE'], { encoding: 'utf8' }); if (!/SIL OPEN FONT LICENSE|Open Font License/i.test(lic)) throw new Error(`${fam}: licenza da controllare a mano`); fs.writeFileSync(path.join(tmp, `LICENZA-${breve(fam)}.txt`), lic); fs.rmSync(t, { recursive: true, force: true });
  }
  fs.writeFileSync(path.join(tmp, 'caratteri.css'), `/* da: ${g} */\n${righe.join('\n')}\n`); fs.rmSync(dir, { recursive: true, force: true }); fs.cpSync(tmp, dir, { recursive: true }); fs.rmSync(tmp, { recursive: true, force: true });
  return fs.readdirSync(dir).map((f) => `${f} ${Math.round(fs.statSync(path.join(dir, f)).size / 1024)}K`);
}
if (process.argv[1] === import.meta.filename) { const chi = process.argv.slice(2); if (!chi.length) { console.error('Uso: npm run caratteri -- slug'); process.exit(1); } for (const s of chi) console.log(s, (await scarica(s)).join(', ')); }
