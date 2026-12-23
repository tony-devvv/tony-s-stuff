import test from 'node:test'; import assert from 'node:assert/strict'; import { POST } from '../api/richiesta.js';
const ok = { azienda: 'Prova', settore: 'Finestre', nome: 'Persona', recapito: 'prova@example.com', consenso: true, tempo: 9000 };
const manda = (b, h = {}) => POST(new Request('http://sito.test/api/richiesta', { method: 'POST', headers: { host: 'sito.test', ...h }, body: typeof b === 'string' ? b : JSON.stringify(b) }));
delete process.env.RICHIESTE_ATTIVE;
test('in anteprima non salva, e lo dice', async () => { const r = await manda(ok); assert.equal(r.status, 503); assert.equal((await r.json()).prova, true); });
test('senza consenso o senza recapito rifiuta', async () => { assert.equal((await manda({ ...ok, consenso: false })).status, 422); assert.equal((await manda({ ...ok, recapito: '' })).status, 422); });
test('i robot ricevono un ok finto', async () => { assert.equal((await manda({ ...ok, sito_web: 'x' })).status, 200); assert.equal((await manda({ ...ok, tempo: 200 })).status, 200); });
test('corpi rotti, enormi o da altri siti', async () => { assert.equal((await manda('{')).status, 400); assert.equal((await manda('null')).status, 400); assert.equal((await manda('x'.repeat(9000))).status, 413); assert.equal((await manda(ok, { origin: 'https://altro.test' })).status, 403); });
