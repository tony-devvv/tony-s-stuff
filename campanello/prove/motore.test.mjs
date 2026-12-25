import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process';
import { RADICE, progetto, dimostrazioni, contrasto, gettoni } from '../motore/lib.mjs'; import { esamina } from '../motore/controlla.mjs'; import { VIETATE } from '../motore/moduli/frasi.js'; import { probabilita, giudizio } from '../motore/confronto.mjs'; import { prepara, slugDi } from '../motore/coda.mjs';
// Le prove costruiscono in una cartella loro: così non cambiano public/ sotto il naso di chi la sta guardando.
const USCITA = fs.mkdtempSync(path.join(os.tmpdir(), 'campanello-')); test.after(() => fs.rmSync(USCITA, { recursive: true, force: true }));
const nodo = (f, ...a) => execFileSync(process.execPath, [path.join(RADICE, 'motore', f), ...a], { env: { ...process.env, USCITA }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const T = 'zz-prova-motore', dirT = path.join(RADICE, 'clienti', T), pulisci = () => fs.rmSync(dirT, { recursive: true, force: true });

test('le pagine pubblicate passano tutti i controlli', () => { for (const s of ['campanello', ...dimostrazioni()]) assert.deepEqual(esamina(s).no, [], s); });
test('contrasto: valori noti', () => { assert.equal(contrasto('#000000', '#FFFFFF').toFixed(0), '21'); assert.ok(contrasto('#777777', '#FFFFFF') < 4.5); });
test('ogni colore del marchio diventa una variabile', () => { const m = progetto('battente').marchio, t = gettoni(m); for (const c of m.colori) assert.ok(t.includes(`--${c.id}:${c.hex}`)); });
test('l’ordine della pagina è quello del copione', () => { nodo('costruisci.mjs'); for (const s of dimostrazioni()) { const h = fs.readFileSync(path.join(USCITA, 'demo', s, 'index.html'), 'utf8'), p = progetto(s); let da = -1; for (const x of p.copione.sezioni) { const i = h.indexOf(fs.readFileSync(path.join(p.pagina, 'sezioni', x.file + '.html'), 'utf8').trim()); assert.ok(i > da, `${s}: ${x.file}`); da = i; } } });
test('le demo restano fuori dai motori di ricerca e hanno le linee guida', () => { for (const s of dimostrazioni()) { assert.match(fs.readFileSync(path.join(USCITA, 'demo', s, 'index.html'), 'utf8'), /name="robots" content="noindex"/); assert.ok(fs.existsSync(path.join(USCITA, 'demo', s, 'marchio/index.html'))); } });
test('una cartella nuova è bloccata finché non è completa', (t) => { t.after(pulisci); pulisci(); nodo('nuovo.mjs', T, 'Prova', 'Tende'); const r = esamina(T); assert.ok(r.no.some((x) => /non ancora approvato/.test(x))); assert.ok(r.no.some((x) => /privacyUrl/.test(x))); assert.throws(() => nodo('nuovo.mjs', T, 'Prova')); });
test('un cliente vero non finisce nella vetrina dell’agenzia', (t) => { t.after(pulisci); pulisci(); nodo('nuovo.mjs', T, 'Prova', 'Tende'); nodo('costruisci.mjs'); assert.ok(!fs.existsSync(path.join(USCITA, 'demo', T))); });
test('una proposta non si pubblica e non raccoglie dati', (t) => {
  t.after(pulisci); pulisci(); fs.cpSync(path.join(RADICE, 'clienti/battente'), dirT, { recursive: true });
  const f = path.join(dirT, '1-brief.json'), b = JSON.parse(fs.readFileSync(f, 'utf8')); fs.writeFileSync(f, JSON.stringify({ ...b, tipo: 'proposta', azienda: 'Prova' }));
  assert.ok(esamina(T).no.some((x) => /letto/.test(x))); fs.writeFileSync(f, JSON.stringify({ ...b, tipo: 'proposta', azienda: 'Prova', letto: '2026-12-23', daConfermare: ['x'] })); assert.deepEqual(esamina(T).no, []);
  const cfg = path.join(dirT, '4-pagina/js/config.js'); fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace("endpoint: ''", "endpoint: 'https://x.test'")); assert.ok(esamina(T).no.some((x) => /endpoint/.test(x)));
  const costruisci = (env) => execFileSync(process.execPath, [path.join(RADICE, 'motore/costruisci.mjs')], { env: { ...process.env, USCITA, CLIENTE: T, ...env }, stdio: 'pipe' });
  assert.throws(() => costruisci({ VERCEL: '1' }), /non si pubblica/); costruisci({}); assert.match(fs.readFileSync(path.join(USCITA, 'index.html'), 'utf8'), /Non è il loro sito/);
  nodo('costruisci.mjs'); assert.ok(!fs.existsSync(path.join(USCITA, 'demo', T)));
});
test('un file solo: niente resta fuori, e le immagini chiamate dal codice viaggiano dentro', async (t) => {
  t.after(pulisci); execFileSync(process.execPath, [path.join(RADICE, 'motore/costruisci.mjs')], { env: { ...process.env, USCITA, CLIENTE: 'battente' }, stdio: 'pipe' });
  const { unFile } = await import('../motore/esporta.mjs'), html = fs.readFileSync(path.join(USCITA, 'index.html'), 'utf8'), uno = await unFile(html, USCITA);
  assert.doesNotMatch(uno, /(src|href)="(img|js|css|m)\//); assert.match(uno, /globalThis\.FILE=\{"img\/finestra-\d+\.webp":"data:image\/webp/); assert.doesNotMatch(uno, /<script type="module"/);
});
test('clic necessari: gli stessi delle tabelle statistiche', async () => { const { clicNecessari: c } = await import('../motore/kit.mjs'); assert.ok(Math.abs(c(.05, .1) - 870) < 6, c(.05, .1)); assert.ok(Math.abs(c(.05, .075) - 2940) < 12); });
test('il cancello ferma terze parti, cookie, consensi già spuntati e caratteri altrui', (t) => {
  t.after(pulisci); const con = (f, fn) => { pulisci(); fs.cpSync(path.join(RADICE, 'clienti/battente'), dirT, { recursive: true }); const x = path.join(dirT, f); fs.writeFileSync(x, fn(fs.readFileSync(x, 'utf8'))); return esamina(T).no.join('\n'); };
  assert.equal(con('1-brief.json', (s) => s), '');
  assert.match(con('4-pagina/sezioni/hero.html', (s) => s + '<iframe src="https://www.youtube.com/embed/x"></iframe>'), /terze parti/);
  assert.match(con('4-pagina/js/main.js', (s) => s + "\nconst l='https://fonts.googleapis.com/css2';"), /terze parti/);
  assert.match(con('4-pagina/js/main.js', (s) => s + '\nlocalStorage.x = 1;'), /cookie o archivio/);
  assert.match(con('4-pagina/sezioni/conto.html', (s) => s.replace('Montaggio e IVA compresi', 'Montaggio compreso, IVA esclusa')), /IVA inclusa/);
  assert.match(con('4-pagina/sezioni/conto.html', (s) => s.replace('Montaggio e IVA compresi', 'Montaggio compreso')), /non dice se/);
  assert.match(con('4-pagina/sezioni/richiesta.html', (s) => s.replace('type="checkbox"', 'type="checkbox" checked')), /già spuntato/);
  assert.match(con('2-marchio.json', (s) => s.replace('family=Geologica', 'family=Altro')), /caratteri: mancano/);
  assert.match(con('1-brief.json', (s) => JSON.stringify({ ...JSON.parse(s), tipo: 'cliente', daConfermare: ['IVA?'] })), /ancora da confermare/);
});
test('non si raccolgono dati senza dire chi ne risponde', (t) => { t.after(() => delete process.env.RICHIESTE_ATTIVE); assert.deepEqual(esamina('campanello').no, []); process.env.RICHIESTE_ATTIVE = '1'; const n = esamina('campanello').no.join(); for (const k of ['titolare', 'contatto', 'rimborsi']) assert.match(n, new RegExp('manca ' + k)); });
test('cancellare: trova la persona comunque abbia scritto il recapito, e i dati troppo vecchi', async () => {
  const { daCancellare: d } = await import('../motore/cancella.mjs'), r = { recapito: '+39 333 123 4567', ricevuta: '2026-01-10T10:00:00Z' }, oggi = new Date('2027-01-05');
  assert.ok(d(r, { recapito: '3331234567' })); assert.ok(!d(r, { recapito: '3331234568' })); assert.ok(!d({ recapito: '' }, { recapito: '---' })); assert.ok(d({ recapito: 'Anna@Esempio.it' }, { recapito: 'anna@esempio.it ' }));
  assert.ok(!d(r, { mesi: 12, oggi })); assert.ok(d(r, { mesi: 12, oggi: new Date('2027-01-11') }));
});
test('le aziende vere restano fuori dal repository', () => { const git = (f) => { try { execFileSync('git', ['check-ignore', '-q', f], { cwd: RADICE }); return true; } catch { return false; } }; assert.ok(git('clienti/azienda-vera/1-brief.json')); assert.ok(git('consegna/x.html')); assert.ok(!git('clienti/battente/1-brief.json')); });
test('frasi fatte: prende quelle vere e lascia stare le altre', () => { const presa = (s) => VIETATE.some(([re]) => re.test(s)); for (const s of ['Leader nel settore', 'soluzioni innovative', 'un servizio a 360°', 'Scopri di più', 'risultati garantiti', 'Bolletta zero', 'prezzo — subito']) assert.ok(presa(s), s); for (const s of ['Il tetto guarda solo a nord.', 'Costa 1.500 €', 'Se la vecchia rende di più, tieni la vecchia.', 'Apri, chiudi, ascolti.']) assert.ok(!presa(s), s); });
test('confronto: chi vince, e quando non si può dire', () => {
  assert.ok(Math.abs(probabilita({ clic: 100, contatti: 5 }, { clic: 100, contatti: 5 }) - .5) < .01);
  assert.equal(giudizio({ vecchia: { clic: 1000, contatti: 20, spesa: 800 }, nuova: { clic: 1000, contatti: 45, spesa: 800 } }).esito, 'nuova');
  assert.equal(giudizio({ vecchia: { clic: 1000, contatti: 45, spesa: 800 }, nuova: { clic: 1000, contatti: 20, spesa: 800 } }).esito, 'vecchia');
  assert.equal(giudizio({ vecchia: { clic: 120, contatti: 3, spesa: 90 }, nuova: { clic: 120, contatti: 5, spesa: 90 } }).esito, 'incerto');
  assert.throws(() => giudizio({ vecchia: { clic: 0 }, nuova: { clic: 1 } }));
});
test('coda: da richiesta a cartella, con i dati personali fuori da git', (t) => {
  t.after(pulisci); pulisci(); assert.equal(slugDi('Caffè & Infissi S.r.l.'), 'caffe-infissi-s-r-l');
  const r = { id: 'x1', azienda: 'ZZ prova motore', settore: 'Finestre', link: '', domanda: 'Quanto costa?', prezzo: '', nome: 'Persona Inventata', recapito: 'prova@example.com', campagna: {} };
  assert.equal(prepara(r), T); assert.equal(prepara(r), null, 'la stessa richiesta non crea due cartelle');
  assert.ok(!fs.readFileSync(path.join(dirT, '1-brief.json'), 'utf8').includes('Persona Inventata'));
  assert.match(execFileSync('git', ['check-ignore', path.join(dirT, 'riservato.json')], { cwd: RADICE, encoding: 'utf8' }), /riservato/);
});
