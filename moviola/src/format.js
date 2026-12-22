// Stampa dei double identica a quella di iostream.
// toFixed/toPrecision di JavaScript arrotondano i pareggi verso l'alto, il C++
// verso il pari (2.5 -> "2"): quindi si lavora sul valore binario esatto con BigInt.

const f64 = new Float64Array(1), u64 = new BigUint64Array(f64.buffer);

function decompose(x) {
  f64[0] = Math.abs(x);
  const e = Number(u64[0] >> 52n) & 0x7ff, m = u64[0] & 0xfffffffffffffn;
  return e ? [m | 0x10000000000000n, e - 1075] : [m, -1074];
}
// round(|x| * 10^p), pareggi al pari
function scaled(x, p) {
  let [m, e] = decompose(x), den = 1n;
  if (p >= 0) m *= 10n ** BigInt(p); else den = 10n ** BigInt(-p);
  if (e >= 0) m <<= BigInt(e); else den <<= BigInt(-e);
  let q = m / den; const r2 = (m % den) * 2n;
  if (r2 > den || (r2 === den && q & 1n)) q++;
  return q;
}
const neg = x => x < 0 || Object.is(x, -0);

export function fixed(x, p) {
  if (!Number.isFinite(x)) return special(x);
  let s = scaled(x, p).toString();
  if (p > 0) { s = s.padStart(p + 1, '0'); s = s.slice(0, -p) + '.' + s.slice(-p); }
  return (neg(x) ? '-' : '') + s;
}
const special = x => (Number.isNaN(x) ? 'nan' : x > 0 ? 'inf' : '-inf');

function sci(x, digits) {
  if (x === 0) return ['0'.repeat(digits), 0];
  let e = Math.floor(Math.log10(Math.abs(x)));
  for (;;) {
    const s = scaled(x, digits - 1 - e).toString();
    if (s.length > digits) e++; else if (s.length < digits) e--; else return [s, e];
  }
}
const expo = e => (e < 0 ? 'e-' : 'e+') + String(Math.abs(e)).padStart(2, '0');

export function scientific(x, p) {
  if (!Number.isFinite(x)) return special(x);
  const [d, e] = sci(x, p + 1);
  return (neg(x) ? '-' : '') + d[0] + (p ? '.' + d.slice(1) : '') + expo(e);
}
export function general(x, p) {
  if (!Number.isFinite(x)) return special(x);
  p = p || 1;
  const [d, e] = sci(x, p);
  const cut = s => (s.includes('.') ? s.replace(/\.?0+$/, '') : s);
  let s;
  if (e < -4 || e >= p) s = cut(d[0] + (p > 1 ? '.' + d.slice(1) : '')) + expo(e);
  else if (e >= 0) s = cut(d.slice(0, e + 1) + (p > e + 1 ? '.' + d.slice(e + 1) : ''));
  else s = cut('0.' + '0'.repeat(-e - 1) + d);
  return (neg(x) ? '-' : '') + s;
}
