// Prova la pagina in un browser vero: node clienti/disopra/prove/ui.mjs (serve Playwright; prima: npm run costruisci)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const radice = path.resolve(import.meta.dirname, '../../../public/demo/disopra'), tipi = { html: 'text/html', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', webp: 'image/webp', mp4: 'video/mp4' };
let config = null, risposta = 200, ricevute = [];
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0];
  if (u === '/richieste') { let b = ''; q.on('data', (d) => (b += d)); q.on('end', () => { ricevute.push(JSON.parse(b)); r.writeHead(risposta); r.end(); }); return; }
  if (u === '/js/config.js' && config) { r.writeHead(200, { 'content-type': tipi.js }); return r.end(config(fs.readFileSync(radice + u, 'utf8'))); }
  fs.readFile(path.join(radice, u.replace(/\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': tipi[u.split('.').pop()] || tipi.html }); r.end(d); });
});
await new Promise((r) => srv.listen(0, r));
const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(); let falliti = 0;
async function prova(nome, fn, opz = {}) {
  const c = await b.newContext({ viewport: { width: opz.w || 1280, height: 860 }, reducedMotion: opz.fermo ? 'reduce' : 'no-preference' }), p = await c.newPage(), errori = [];
  p.on('pageerror', (e) => errori.push(e.message));
  if (opz.prima || opz.errore) { config = (t) => t.replace("endpoint: ''", "endpoint: '/richieste'"); if (opz.errore) risposta = 500; }
  try { await p.goto(base + (opz.q || '')); await fn(p); assert.deepEqual(errori, []); console.log('ok  ', nome); } catch (e) { falliti++; console.log('NO  ', nome, '\n     ', e.message.split('\n').slice(0, 6).join('\n      ')); }
  await c.close(); config = null; risposta = 200; ricevute = [];
}
const oggi = '?oggi=2026-12-22', compila = async (p) => { await p.fill('#nome', 'Prova'); await p.fill('#telefono', '333 1234567'); await p.fill('#cap', '00184'); await p.check('#consenso'); };
await prova('la cifra compare con una risposta sola', async (p) => { assert.ok(await p.isVisible('[data-vuoto]')); await p.check('[value=dritta]'); assert.equal(await p.innerText('[data-cifra]'), '3.000 – 5.000 €'); assert.equal(await p.locator('.anno').count(), 0); });
await prova('detrazione: due anni a dicembre 2026', async (p) => { await p.check('[value=dritta]'); await p.check('[value=titolare]'); const t = await p.innerText('.conto'); for (const s of ['2026: 50%', '1.500 – 2.500 €', '2027: 36%', '1.080 – 1.800 €', 'Manca il Senato']) assert.ok(t.includes(s), s); }, { q: oggi });
await prova('a gennaio 2027 il 50% e l’avviso spariscono', async (p) => { await p.check('[value=dritta]'); await p.check('[value=titolare]'); const t = await p.innerText('.conto') + await p.innerText('[data-anni]'); assert.ok(!t.includes('50%') && !t.includes('Senato') && t.includes('36%')); }, { q: '?oggi=2027-01-02' });
await prova('l’annuncio per le curve apre la scelta giusta', async (p) => assert.equal(await p.innerText('[data-cifra]'), '7.000 – 9.500 €'), { q: '?scala=curva' });
await prova('un parametro sbagliato non rompe niente', async (p) => assert.ok(await p.isVisible('[data-vuoto]')), { q: '?scala=toString&oggi=2026-99-99' });
await prova('larghezza: cambia il verdetto', async (p) => { await p.locator('#cm').fill('90'); assert.match(await p.innerText('[data-verdetto]'), /55 cm/); await p.locator('#cm').fill('60'); assert.match(await p.innerText('[data-verdetto]'), /almeno 70/); await p.check('[value=curva]'); assert.match(await p.innerText('[data-verdetto]'), /almeno 78/); });
await prova('il modulo segnala gli errori e porta al primo', async (p) => { await p.click('#richiesta button'); assert.equal(await p.locator('.errore:not(:empty)').count(), 4); assert.equal(await p.evaluate(() => document.activeElement.id), 'nome'); });
await prova('senza indirizzo di raccolta lo dice, e non finge', async (p) => { await compila(p); await p.click('#richiesta button'); assert.match(await p.innerText('[data-esito]'), /non è partita/); assert.ok(await p.isVisible('#richiesta')); });
await prova('con l’indirizzo la richiesta arriva completa', async (p) => { await p.check('[value=curva]'); await compila(p); await p.click('#richiesta button'); await p.waitForSelector('text=Richiesta ricevuta'); const r = ricevute[0]; assert.deepEqual([r.telefono, r.scala, r.stima, r.campagna.utm_source], ['333 1234567', 'curva', '7.000 – 9.500 €', 'meta']); assert.ok(await p.isHidden('#richiesta')); }, { q: '?utm_source=meta', prima: 1 });
await prova('se il server non risponde i dati restano nel modulo', async (p) => { await compila(p); await p.click('#richiesta button'); await p.waitForSelector('text=non è partita'); assert.equal(await p.inputValue('#nome'), 'Prova'); assert.ok(await p.isEnabled('#richiesta button')); }, { errore: 1 });
await prova('la poltrona sale, si ferma, scende', async (p) => { const f = p.locator('[data-comando]'); await p.waitForFunction(() => document.querySelector('[data-comando]').textContent.includes('scendere'), null, { timeout: 15000 }); await f.click(); await p.waitForFunction(() => document.querySelector('[data-comando]').textContent.includes('salire'), null, { timeout: 15000 }); await f.click(); await p.waitForFunction(() => document.querySelector('[data-comando]').textContent.includes('scendere'), null, { timeout: 15000 }); });
await prova('con le animazioni ridotte la poltrona aspetta', async (p) => { await p.waitForSelector('[data-comando]:not([hidden])'); await p.waitForTimeout(1200); assert.equal(await p.innerText('[data-comando]'), 'Falla salire'); }, { fermo: true });
await prova('telefono: la cifra segue in basso', async (p) => { await p.locator('#prezzo').scrollIntoViewIfNeeded(); await p.check('[value=dritta]'); await p.waitForSelector('[data-barra]:not([hidden])'); assert.match(await p.innerText('[data-barra]'), /3\.000 – 5\.000 €\s*Vedi il conto/); }, { w: 390 });
for (const w of [320, 360, 390, 700, 768, 1024, 1920]) await prova(`nessuno scorrimento laterale a ${w}px, bersagli da 44px`, async (p) => {
  await p.check('[value=piani]'); await p.check('[value=titolare]');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'pagina');
  const piccoli = await p.evaluate(() => [...document.querySelectorAll('button,.bottone,summary,.scelta,input:not([type=radio]):not([type=checkbox]),select')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 44).map((e) => e.className || e.tagName)); assert.deepEqual(piccoli, []);
}, { w });
await prova('dossier: nessuno scorrimento laterale a 360px', async (p) => { await p.goto(base + 'analisi/'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }, { w: 360 });
await b.close(); srv.close(); console.log(falliti ? `${falliti} falliti` : 'tutto a posto'); process.exit(falliti ? 1 : 0);
