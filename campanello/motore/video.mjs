// Un giro della pagina sul telefono, in mp4: si guarda anche dentro WhatsApp, dove un allegato HTML può restare fermo.
//   npm run video -- slug        i passi stanno in clienti/slug/proposta/giro.json. Servono Playwright e ffmpeg.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { RADICE, leggi } from './lib.mjs';
const slug = process.argv[2], dest = path.resolve(process.env.CONSEGNA || path.join(RADICE, 'consegna'), slug || ''), pagina = path.join(dest, `${slug}-pagina.html`); if (!slug || !fs.existsSync(pagina)) { console.error('Prima: npm run esporta -- slug'); process.exit(1); }
const { chromium } = createRequire(import.meta.url)('playwright'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'giro-')), b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), p = await c.newPage(), foto = [];
await p.goto(pathToFileURL(pagina).href); await p.evaluate(() => document.fonts.ready);
// il dito: un cerchio dove si tocca, così chi guarda capisce che cosa è successo
await p.addStyleTag({ content: '.dito{position:fixed;z-index:99;width:52px;height:52px;margin:-26px;border-radius:50%;background:#1b1a1c80;border:3px solid #fff;pointer-events:none;transition:opacity .35s,scale .35s}.dito.via{opacity:0;scale:1.5}html{scroll-behavior:auto!important}' });
const cdp = await c.newCDPSession(p); cdp.on('Page.screencastFrame', (f) => { const n = path.join(tmp, String(foto.length).padStart(5, '0') + '.jpg'); fs.writeFileSync(n, Buffer.from(f.data, 'base64')); foto.push([n, f.metadata.timestamp]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 780, maxHeight: 1688 });
const aspetta = (ms) => p.waitForTimeout(ms), scorri = (sel, ms = 1100, aria = 24) => p.evaluate(([s, ms, aria]) => new Promise((ok) => { const da = scrollY, a = Math.max(0, document.querySelector(s).getBoundingClientRect().top + scrollY - aria), t0 = performance.now(); (function g(t) { const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; scrollTo(0, da + (a - da) * e); if (k < 1) requestAnimationFrame(g); else ok(); })(t0); }), [sel, ms, aria]);
for (const passo of leggi(path.join(RADICE, 'clienti', slug, 'proposta/giro.json'))) {
  if (passo.vai) await scorri(passo.vai, passo.ms, passo.aria);
  if (passo.tocca) { const q = await p.locator(passo.tocca).boundingBox(); await p.evaluate(([x, y]) => { const d = document.createElement('i'); d.className = 'dito'; d.style.cssText = `left:${x}px;top:${y}px`; document.body.append(d); setTimeout(() => d.classList.add('via'), 260); setTimeout(() => d.remove(), 700); }, [q.x + q.width / 2, q.y + q.height / 2]); await aspetta(200); await p.locator(passo.tocca).dispatchEvent('click'); }
  if (passo.scrivi) await p.locator(passo.scrivi[0]).pressSequentially(passo.scrivi[1], { delay: 70 });
  if (passo.scegli) await p.selectOption(...passo.scegli);
  await aspetta(passo.fermo ?? 900);
}
await cdp.send('Page.stopScreencast'); await b.close();
const elenco = foto.map(([f, t], i) => `file '${f}'\nduration ${Math.max(.001, (foto[i + 1]?.[1] ?? t + 1) - t).toFixed(4)}`).join('\n') + `\nfile '${foto.at(-1)[0]}'\n`; fs.writeFileSync(path.join(tmp, 'elenco.txt'), elenco);
const mp4 = path.join(dest, `${slug}-video.mp4`); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'elenco.txt'), '-vf', 'fps=30,scale=780:1688:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-movflags', '+faststart', mp4]);
fs.rmSync(tmp, { recursive: true, force: true }); console.log(path.relative(RADICE, mp4), foto.length, 'fotogrammi', Math.round(fs.statSync(mp4).size / 1024) + ' KB');
