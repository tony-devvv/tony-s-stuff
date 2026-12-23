// Una bozza da mandare a mano: un solo file HTML con dentro stile, codice, immagini e caratteri. Si apre anche senza rete.
//   npm run esporta -- slug        scrive in consegna/slug/ (fuori da git)
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process'; import { build } from 'esbuild';
import { RADICE, esiste } from './lib.mjs';

const TIPI = { webp: 'image/webp', svg: 'image/svg+xml', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', mp4: 'video/mp4' };
const dentro = (f) => `data:${TIPI[f.split('.').pop()]};base64,${fs.readFileSync(f).toString('base64')}`;
/** Google manda il woff2 solo a chi si presenta come un browser recente. Bastano i caratteri latini. */
async function caratteri(url) {
  const css = await (await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36' } })).text();
  const latini = css.split('/*').filter((b) => /^ latin \*\//.test(b)).map((b) => b.slice(b.indexOf('@')).trim()); if (!latini.length) throw new Error('caratteri non trovati: ' + url);
  return (await Promise.all(latini.map(async (b) => { const u = b.match(/url\((https:[^)]+)\)/)[1], d = Buffer.from(await (await fetch(u)).arrayBuffer()); return b.replace(u, `data:font/woff2;base64,${d.toString('base64')}`); }))).join('\n');
}
export async function unFile(html, cartella) {
  const qui = (r) => path.join(cartella, r);
  const font = html.match(/<link[^>]+href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"[^>]*>/); if (font) { const css = await caratteri(font[1].replaceAll('&amp;', '&')); html = html.replace(/<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>\s*/g, '').replace('</title>', () => `</title>\n<style>${css}</style>`); }
  html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, f) => `<style>${fs.readFileSync(qui(f), 'utf8').replace(/url\(["']?([^)"']+\.\w+)["']?\)/g, (t, u) => /^(data|https?):/.test(u) ? t : `url(${dentro(path.join(path.dirname(qui(f)), u))})`)}</style>`);
  const codice = html.match(/<script type="module" src="([^"]+)"><\/script>/);
  if (codice) {
    const r = await build({ entryPoints: [qui(codice[1])], bundle: true, minify: true, format: 'iife', target: 'es2022', charset: 'utf8', write: false }), js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
    // Le immagini che il codice chiama per nome viaggiano in una tabella: base.js le cerca lì prima che in rete.
    const img = qui('img'), nelTesto = new Set([...html.matchAll(/(?:src|href)="(img\/[^"]+)"/g)].map((m) => m[1])), usate = fs.readdirSync(img).filter((f) => TIPI[f.split('.').pop()]).map((f) => 'img/' + f).filter((f) => !nelTesto.has(f) && js.includes(f.replace(/\d+\.\w+$/, '')));
    html = html.replace(codice[0], () => `<script>globalThis.FILE=${JSON.stringify(Object.fromEntries(usate.map((f) => [f, dentro(qui(f))])))}</script>\n<script>${js}</script>`);
  }
  html = html.replace(/(src|href)="((?:\.\.\/)*img\/[^"]+)"/g, (t, a, f) => (esiste(qui(f)) ? `${a}="${dentro(qui(f))}"` : t));
  const fuori = [...html.matchAll(/(?:src|href)="(?!data:|#|\?|\.\/|https?:|tel:|mailto:|\/?")([^"]{1,80})"/g)].map((m) => m[1]); if (fuori.length) throw new Error('restano file esterni: ' + fuori.join(', '));
  return html;
}
if (process.argv[1] === import.meta.filename) {
  const slug = process.argv[2]; if (!slug || !esiste(path.join(RADICE, 'clienti', slug))) { console.error('Uso: npm run esporta -- slug'); process.exit(1); }
  execFileSync(process.execPath, [path.join(RADICE, 'motore/controlla.mjs'), slug], { stdio: 'inherit' });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'esporta-')), dest = path.resolve(process.env.CONSEGNA || path.join(RADICE, 'consegna'), slug); fs.mkdirSync(dest, { recursive: true });
  execFileSync(process.execPath, [path.join(RADICE, 'motore/costruisci.mjs')], { env: { ...process.env, CLIENTE: slug, USCITA: tmp } });
  for (const [da, nome] of [['', 'pagina'], ['marchio', 'linee-guida']]) { const f = path.join(tmp, da, 'index.html'); if (!esiste(f)) continue; const t = await unFile(fs.readFileSync(f, 'utf8').replaceAll('href="../"', `href="./${slug}-pagina.html"`), path.dirname(f)), a = path.join(dest, `${slug}-${nome}.html`); fs.writeFileSync(a, t); console.log(path.relative(RADICE, a), Math.round(t.length / 1024) + ' KB'); }
  fs.rmSync(tmp, { recursive: true, force: true });
  // La cartella non sta in git: la copia da conservare è questa.
  try { const z = path.join(dest, `${slug}-cartella.zip`); fs.rmSync(z, { force: true }); execFileSync('zip', ['-qr', z, slug], { cwd: path.join(RADICE, 'clienti') }); console.log(path.relative(RADICE, z)); } catch { console.log('zip non installato: conserva a mano clienti/' + slug); }
}
