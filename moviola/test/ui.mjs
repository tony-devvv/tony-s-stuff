// Prova l'interfaccia in un browser vero. Richiede Playwright: node test/ui.mjs
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('..', import.meta.url).pathname, mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const sv = createServer((q, r) => { const f = join(root, q.url === '/' ? 'index.html' : q.url); if (!existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': mime[extname(f)] || 'text/plain' }).end(readFileSync(f)); }).listen(0);
const url = `http://localhost:${sv.address().port}`, b = await chromium.launch(); let bad = 0;
async function t(name, fn, opt = {}) {
  const c = await b.newContext({ viewport: { width: 1280, height: 850 }, ...opt }), p = await c.newPage(), errs = []; p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.stack));
  try { await p.goto(url); await p.waitForFunction(() => /^Passo/.test(document.getElementById('where').textContent)); await fn(p); assert.deepEqual(errs, []); console.log('ok   ', name); } catch (e) { bad++; console.log('ERRORE', name, e.message.slice(0, 700)); }
  await c.close();
}
const write = async (p, code) => { await p.fill('#source', code); await p.waitForTimeout(700); }, where = p => p.textContent('#where');
const M = s => `#include <iostream>\nusing namespace std;\nint main() {\n${s}\n}\n`;
await Promise.all([
  t('tutti gli esempi, tutte le viste, nessuno scroll laterale', async p => {
    for (const w of [1280, 700, 360]) { await p.setViewportSize({ width: w, height: 800 });
      for (const v of await p.$$eval('#example option', o => o.map(x => x.value))) { await p.selectOption('#example', v); await p.waitForTimeout(120);
        for (const m of ['lines', 'calls', 'val']) await p.click(`[data-m=${m}]`);
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), v + ' a ' + w);
        assert.ok(await p.evaluate(() => [...document.querySelectorAll('.cells')].every(c => c.getBoundingClientRect().right <= document.getElementById('stage').getBoundingClientRect().right)), 'array tagliato: ' + v + ' a ' + w); } } }),
  t('avanti, indietro, tastiera, riproduzione', async p => {
    const a = await where(p); await p.click('[data-k=fwd]'); await p.waitForTimeout(60); assert.notEqual(await where(p), a); await p.click('[data-k=back]'); await p.waitForTimeout(60); assert.equal(await where(p), a);
    await p.focus('#film'); await p.keyboard.press('Home'); await p.waitForTimeout(60); assert.match(await where(p), /^Passo 0 /);
    await p.keyboard.press('Space'); await p.waitForTimeout(700); assert.doesNotMatch(await where(p), /^Passo 0 /); await p.keyboard.press('End'); await p.waitForTimeout(60); assert.match(await where(p), /^Passo 445 di 445/); }),
  t('trascinare sulla pellicola', async p => { const f = await p.locator('#film').boundingBox(); await p.mouse.move(f.x + 50, f.y + 60); await p.mouse.down(); await p.mouse.move(f.x + f.width / 2, f.y + 60, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(60); assert.match(await where(p), /^Passo 22[1-4] /); }),
  t('cin interattivo', async p => {
    await write(p, M('int a, b; cout << "Due numeri: "; cin >> a >> b; cout << a * b;')); assert.ok(await p.isVisible('#answer')); await p.fill('#answer', '6'); await p.keyboard.press('Enter'); await p.waitForTimeout(150); await p.fill('#answer', '7'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
    assert.match(await p.textContent('#console'), /6\s+7\s+42/); assert.ok(!(await p.isVisible('#answer'))); assert.equal(await p.inputValue('#example'), 'mio'); }),
  t('perché: dalla somma sbagliata alla variabile mai inizializzata', async p => {
    await p.selectOption('#example', 'media'); await p.waitForTimeout(200); assert.match(await p.textContent('#notes'), /Leggi "somma" prima/);
    await p.locator('.var', { hasText: 'somma' }).first().locator('.v').first().click(); assert.match(await p.textContent('#why'), /somma vale .*Ha usato somma = .*voti\[4\] = 7/s);
    await p.locator('#why .from button', { hasText: 'voti[4]' }).click(); assert.match(await p.textContent('#why'), /voti\[4\] vale 7/); }),
  t('errore di compilazione e ripresa', async p => { await write(p, M('int a = 5\nreturn 0;')); assert.match(await p.textContent('#notes'), /Riga 4.*punto e virgola/); await write(p, M('int a = 5;\nreturn 0;')); assert.equal(await p.textContent('#notes'), ''); assert.match(await where(p), /^Passo/); }),
  t('ciclo infinito: si ferma da solo', async p => { const t0 = Date.now(); await p.fill('#source', M('int i = 0; while (true) { i = (i + 1) % 100; }')); await p.waitForSelector('#notes .err', { timeout: 15000 }); assert.match(await p.textContent('#notes'), /ciclo infinito/); console.log('       ciclo infinito registrato in', Date.now() - t0, 'ms'); const t1 = Date.now(); await p.focus('#film'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(100); console.log('       passo indietro in', Date.now() - t1 - 100, 'ms'); }),
  t('il codice non diventa HTML', async p => { await write(p, M('cout << "<img src=x onerror=alert(1)>";')); assert.equal(await p.locator('img').count(), 0); assert.match(await p.textContent('#console'), /<img/); }),
  t('il programma scritto resta dopo il ricaricamento', async p => { await write(p, M('cout << 12345;')); await p.reload(); await p.waitForTimeout(600); assert.match(await p.inputValue('#source'), /12345/); }),
]);
await b.close(); sv.close(); process.exitCode = bad ? 1 : 0;
