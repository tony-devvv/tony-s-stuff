import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process';
import { RADICE, progetto, clienti, contrasto, gettoni } from '../motore/lib.mjs'; import { esamina } from '../motore/controlla.mjs'; import { VIETATE } from '../motore/moduli/frasi.js'; import { probabilita, giudizio } from '../motore/confronto.mjs'; import { prepara, slugDi } from '../motore/coda.mjs';
// Le prove costruiscono in una cartella loro: così non cambiano public/ sotto il naso di chi la sta guardando.
const USCITA = fs.mkdtempSync(path.join(os.tmpdir(), 'campanello-')); test.after(() => fs.rmSync(USCITA, { recursive: true, force: true }));
const nodo = (f, ...a) => execFileSync(process.execPath, [path.join(RADICE, 'motore', f), ...a], { env: { ...process.env, USCITA }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const T = 'zz-prova-motore', dirT = path.join(RADICE, 'clienti', T), pulisci = () => fs.rmSync(dirT, { recursive: true, force: true });

test('le pagine pubblicate passano tutti i controlli', () => { for (const s of ['campanello', ...clienti()]) assert.deepEqual(esamina(s).no, [], s); });
test('contrasto: valori noti', () => { assert.equal(contrasto('#000000', '#FFFFFF').toFixed(0), '21'); assert.ok(contrasto('#777777', '#FFFFFF') < 4.5); });
test('ogni colore del marchio diventa una variabile', () => { const m = progetto('battente').marchio, t = gettoni(m); for (const c of m.colori) assert.ok(t.includes(`--${c.id}:${c.hex}`)); });
test('l’ordine della pagina è quello del copione', () => { nodo('costruisci.mjs'); for (const s of clienti()) { const h = fs.readFileSync(path.join(USCITA, 'demo', s, 'index.html'), 'utf8'), p = progetto(s); let da = -1; for (const x of p.copione.sezioni) { const i = h.indexOf(fs.readFileSync(path.join(p.pagina, 'sezioni', x.file + '.html'), 'utf8').trim()); assert.ok(i > da, `${s}: ${x.file}`); da = i; } } });
test('le demo restano fuori dai motori di ricerca e hanno le linee guida', () => { for (const s of clienti()) { assert.match(fs.readFileSync(path.join(USCITA, 'demo', s, 'index.html'), 'utf8'), /name="robots" content="noindex"/); assert.ok(fs.existsSync(path.join(USCITA, 'demo', s, 'marchio/index.html'))); } });
test('una cartella nuova è bloccata finché non è completa', (t) => { t.after(pulisci); pulisci(); nodo('nuovo.mjs', T, 'Prova', 'Tende'); const r = esamina(T); assert.ok(r.no.some((x) => /non ancora approvato/.test(x))); assert.ok(r.no.some((x) => /privacyUrl/.test(x))); assert.throws(() => nodo('nuovo.mjs', T, 'Prova')); });
test('un cliente vero non finisce nella vetrina dell’agenzia', (t) => { t.after(pulisci); pulisci(); nodo('nuovo.mjs', T, 'Prova', 'Tende'); nodo('costruisci.mjs'); assert.ok(!fs.existsSync(path.join(USCITA, 'demo', T))); });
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
