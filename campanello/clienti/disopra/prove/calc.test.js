import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../4-pagina/js/config.js';
import { preventivo, detrazione, larghezza, telefonoValido, capValido, euro, fascia } from '../4-pagina/js/calc.js';
const d = (s) => new Date(s + 'T12:00:00');

test('senza la forma della scala non esce nessuna cifra', () => assert.equal(preventivo({}, d('2026-12-22'), CONFIG), null));
test('senza sapere chi paga non si promette nessuna detrazione', () => {
  const p = preventivo({ scala: 'dritta' }, d('2026-12-22'), CONFIG);
  assert.deepEqual([p.da, p.a, p.detrazioni.length], [3000, 5000, 0]);
});
test('dicembre 2026, titolare: 50% quest’anno e 36% il prossimo', () => {
  const p = preventivo({ scala: 'dritta', chi: 'titolare' }, d('2026-12-22'), CONFIG);
  assert.deepEqual(p.detrazioni.map((x) => [x.anno, x.da.totale, x.a.totale, x.a.rata]), [[2026, 1500, 2500, 250], [2027, 1080, 1800, 180]]);
});
test('chi non possiede la casa ha 36% e poi 30%', () => {
  const p = preventivo({ scala: 'curva', chi: 'nontitolare' }, d('2026-06-01'), CONFIG);
  assert.deepEqual(p.detrazioni.map((x) => x.da.aliquota), [0.36, 0.3]);
});
test('il 1° gennaio 2027 il 50% sparisce da solo', () => {
  const p = preventivo({ scala: 'dritta', chi: 'titolare' }, d('2027-01-01'), CONFIG);
  assert.deepEqual(p.detrazioni.map((x) => [x.anno, x.da.aliquota]), [[2027, 0.36], [2028, 0.3]]);
});
test('se l’aliquota non cambia si mostra un anno solo', () => {
  assert.equal(preventivo({ scala: 'dritta', chi: 'titolare' }, d('2029-05-01'), CONFIG).detrazioni.length, 1);
});
test('oltre gli anni conosciuti non si inventa', () => {
  assert.equal(detrazione(3000, 2034, 'titolare', CONFIG), null);
  assert.equal(preventivo({ scala: 'dritta', chi: 'titolare' }, d('2040-01-01'), CONFIG).detrazioni.length, 0);
});
test('il tetto di spesa limita la detrazione', () => assert.equal(detrazione(100000, 2026, 'titolare', CONFIG).totale, 48000));
test('fascia aperta', () => {
  const p = preventivo({ scala: 'piani', chi: 'titolare', luogo: 'esterno' }, d('2026-12-22'), CONFIG);
  assert.equal(p.a, null); assert.equal(p.detrazioni[0].a, null); assert.equal(p.esterno, true);
  assert.equal(fascia(p.da, p.a), 'da 9.500 € in su');
});
test('larghezza', () => {
  assert.deepEqual(larghezza(90, 'dritta', CONFIG), { minima: 70, basta: true, liberoChiuso: 55, liberoAperto: 25 });
  assert.equal(larghezza(74, 'curva', CONFIG).basta, false);
  assert.equal(larghezza(60, 'dritta', CONFIG).liberoAperto, 0);
});
test('telefoni e CAP', () => {
  for (const t of ['333 1234567', '+39 333-123.4567', '02 12345678', '0039 0541123456']) assert.ok(telefonoValido(t), t);
  for (const t of ['', '123', '333', 'abc', '5551234567']) assert.ok(!telefonoValido(t), t);
  assert.ok(capValido('00184')); assert.ok(!capValido('184'));
});
test('formati', () => { assert.equal(euro(12500), '12.500 €'); assert.equal(fascia(3000, 5000), '3.000 – 5.000 €'); });
