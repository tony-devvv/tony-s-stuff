// Server locale: serve public/ e le funzioni in api/, come farebbe Vercel.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { RADICE } from './lib.mjs';
const tipi = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', svg: 'image/svg+xml', webp: 'image/webp', mp4: 'video/mp4', json: 'application/json' };
export function avvia(porta = 0) {
  const srv = http.createServer(async (q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    const api = u.match(/^\/api\/([a-z-]+)\/?$/)?.[1]; if (api && fs.existsSync(path.join(RADICE, 'api', api + '.js'))) {
      let b = ''; for await (const c of q) b += c;
      const m = await import(path.join(RADICE, 'api', api + '.js')), f = m[q.method]; if (!f) { r.writeHead(405); return r.end(); }
      const x = await f(new Request('http://' + q.headers.host + q.url, { method: q.method, headers: q.headers, body: b || undefined }));
      r.writeHead(x.status, Object.fromEntries(x.headers)); return r.end(await x.text());
    }
    let f = path.join(RADICE, 'public', path.normalize(u)); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) { if (!u.endsWith('/')) { r.writeHead(308, { location: u + '/' }); return r.end(); } f = path.join(f, 'index.html'); }
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': tipi[f.split('.').pop()] || 'application/octet-stream' }); r.end(e ? 'Non trovato' : d); });
  });
  return new Promise((ok) => srv.listen(porta, () => ok({ srv, base: `http://localhost:${srv.address().port}/` })));
}
if (process.argv[1] === import.meta.filename) console.log('Aperto su', (await avvia(8080)).base);
