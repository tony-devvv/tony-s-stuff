import test from 'node:test'; import assert from 'node:assert/strict';
import { CONFIG as c } from '../4-pagina/js/config.js'; import { conto, guadagno } from '../4-pagina/js/calc.js';
const d = new Date('2026-06-10');
test('somma delle finestre', () => { const r = conto({ una: 1, due: 3, porta: 1 }, 'pvc', d, c); assert.deepEqual([r.pezzi, r.da, r.a], [5, 6400, 9400]); assert.equal(r.aliquota, .5); assert.equal(r.torna[0], 3200); });
test('l’alluminio costa di più', () => { const q = { due: 2 }; assert.ok(conto(q, 'alluminio', d, c).da > conto(q, 'pvc', d, c).da); });
test('niente finestre, niente cifra', () => assert.deepEqual([conto({}, 'pvc', d, c).pezzi, conto({}, 'pvc', d, c).a], [0, 0]));
test('a dicembre vale la quota dell’anno dopo', () => assert.equal(conto({ due: 1 }, 'pvc', new Date('2026-12-23'), c).aliquota, .36));
test('fra due vetri la differenza di volume è quella dei decibel', () => { const diff = 20 * Math.log10(guadagno(c.vetri.singolo) / guadagno(c.vetri.acustico)); assert.ok(Math.abs(diff - 15) < 1e-9); });
