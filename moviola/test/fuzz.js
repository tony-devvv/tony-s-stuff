// Genera programmi C++ casuali ma privi di comportamenti indefiniti e confronta
// l'output con quello di g++. I programmi sono raggruppati: un solo processo di
// compilazione ne verifica molti.
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { run, gpp } from './helpers.js';

export function generate(seed) {
  let s = seed * 2654435761 >>> 0 || 1;
  const rnd = n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; };
  const pick = a => a[rnd(a.length)];
  const TYPES = ['int', 'long long', 'unsigned int', 'short', 'char', 'unsigned char', 'bool', 'double', 'float', 'unsigned long long'];
  let id = 0, depth = 0;
  const scopes = [[]];
  const vars = f => scopes.flat().filter(f);
  const lit = t => (t === 'double' || t === 'float' ? `${rnd(200) - 100}.${pick(['0', '5', '25', '125', '1'])}${t === 'float' ? 'f' : ''}`
    : t === 'bool' ? pick(['true', 'false']) : t === 'char' ? `'${String.fromCharCode(97 + rnd(26))}'`
      : t === 'long long' ? `${rnd(1e9)}LL * ${rnd(5000)}` : t.startsWith('unsigned') ? `${rnd(250)}u` : String(rnd(200) - 100));
  function expr(d = 0) {
    const r = rnd(d > 3 ? 3 : 14), vs = vars(v => !v.arr);
    if (r < 2 && vs.length) return pick(vs).name;
    if (r <= 2) return `(${lit(pick(TYPES))})`;
    if (r === 3) { const a = vars(v => v.arr); if (a.length) { const v = pick(a); return `${v.name}[(unsigned)(${int(d + 1)}) % ${v.arr}]`; } }
    if (r === 4) return `(${expr(d + 1)} ${pick(['<', '>', '<=', '>=', '==', '!='])} ${expr(d + 1)})`;
    if (r === 5) return `(${expr(d + 1)} ${pick(['&&', '||'])} ${expr(d + 1)})`;
    if (r === 6) return `(${int(d + 1)} ${pick(['/', '%'])} (((${int(d + 1)}) & 15) + 1))`;
    if (r === 7) return `(${int(d + 1)} ${pick(['&', '|', '^'])} ${int(d + 1)})`;
    if (r === 8) return `(${int(d + 1)} ${pick(['<<', '>>'])} ((${int(d + 1)}) & 7))`;
    if (r === 9) return `(${expr(d + 1)} ? ${expr(d + 1)} : ${expr(d + 1)})`;
    if (r === 10) return `(${pick(['-', '~'])}(${int(d + 1)}))`;
    if (r === 11) return `f${rnd(2)}(${int(d + 1)}, ${int(d + 1)})`;
    return `(${expr(d + 1)} ${pick(['+', '-', '*'])} ${expr(d + 1)})`;
  }
  // I double si limitano prima di convertirli: fuori intervallo sarebbe UB.
  function int(d) { return `I(${expr(d)})`; }
  const stmts = n => { let o = ''; scopes.push([]); depth++; while (n-- > 0) o += stmt(); depth--; scopes.pop(); return o; };
  function stmt() {
    const r = rnd(12), ind = '  '.repeat(depth);
    if (r < 3) { const t = pick(TYPES), name = 'v' + id++, e = conv(t, expr()); scopes.at(-1).push({ name, t }); return `${ind}${t} ${name} = ${e};\n`; }
    if (r === 3) { const t = pick(['int', 'long long', 'short', 'double', 'char']), n = 2 + rnd(6), name = 'a' + id++; const items = Array.from({ length: rnd(n + 1) }, () => (t === 'double' ? lit('double') : String(rnd(100)))); scopes.at(-1).push({ name, t, arr: n }); return `${ind}${t} ${name}[${n}] = {${items}};\n`; }
    if (r === 4 && depth < 4) return `${ind}if (${expr()}) {\n${stmts(1 + rnd(3))}${ind}} else {\n${stmts(rnd(3))}${ind}}\n`;
    if (r === 5 && depth < 3) { const i = 'i' + id++; const b = () => { scopes.push([{ name: i, t: 'int', ro: true }]); const x = stmts(1 + rnd(3)); scopes.pop(); return x; }; return `${ind}for (int ${i} = 0; ${i} < ${1 + rnd(5)}; ${i}++) {\n${b()}${ind}  if (${expr(2)}) ${pick(['break', 'continue'])};\n${ind}}\n`; }
    if (r === 6 && depth < 3) return `${ind}switch (I(${expr()}) & 3) {\n${ind}case 0: { ${stmts(1).trim()} }\n${ind}${pick(['break;', ''])}\n${ind}case 1: { ${stmts(1).trim()} } break;\n${ind}default: { ${stmts(1).trim()} }\n${ind}}\n`;
    const vs = vars(v => !v.arr && !v.ro), as = vars(v => v.arr);
    if (r < 9 && vs.length) {
      const v = pick(vs);
      if (rnd(4) === 0 && v.t !== 'bool' && v.t !== 'float' && v.t !== 'double') return `${ind}${v.name}${pick(['++', '--'])};\n`;
      if (rnd(3) === 0 && !['bool', 'double', 'float'].includes(v.t)) return `${ind}${v.name} ${pick(['+=', '-=', '*=', '^=', '|=', '&='])} ${int(1)};\n`;
      return `${ind}${v.name} = ${conv(v.t, expr())};\n`;
    }
    if (r === 9 && as.length) { const a = pick(as); return `${ind}${a.name}[(unsigned)(${int(1)}) % ${a.arr}] = ${conv(a.t, expr())};\n`; }
    return `${ind}cout << ${rnd(6) === 0 ? `fixed << setprecision(${rnd(5)}) << ` : ''}(${expr()}) << " " << ${expr(2)} << defaultfloat << setprecision(6) << endl;\n`;
  }
  const conv = (t, e) => (t === 'double' || t === 'bool' ? e : t === 'float' ? `(float)(${e})` : `(${t})I(${e})`);
  const body = stmts(14 + rnd(10));
  return { body };
}
const PRE = `#include <iostream>
#include <iomanip>
using namespace std;
long long I(double x) { if (x != x) return 0; if (x > 1000000000.0) return 1000000000; if (x < -1000000000.0) return -1000000000; return (long long)x; }
long long I(float x) { return I((double)x); }
long long I(long long x) { return x; }
long long I(unsigned long long x) { return (long long)x; }
long long I(int x) { return x; }
long long I(unsigned int x) { return x; }
long long I(bool x) { return x; }
long long I(char x) { return x; }
long long I(unsigned char x) { return x; }
long long I(short x) { return x; }
int f0(int a, short b) { return (a & 1023) * 3 - b; }
long long f1(long long a, unsigned char b) { if ((a & 7) == 3) return b; return a / 3 + b; }
`;
export const program = (from, n) => {
  let fns = '', calls = '';
  for (let k = 0; k < n; k++) { const g = generate(from + k); fns += `void t${k}() {\n${g.body}}\n`; calls += `  cout << "#${from + k}" << endl; t${k}();\n`; }
  return PRE + fns + `int main() {\n${calls}  return 0;\n}\n`;
};
export function compare(from, n) {
  const src = program(from, n), want = gpp(src), got = run(src);
  if (got.status !== 'done') return { seed: from, src, why: `stato ${got.status}: ${got.error?.message}` };
  if (got.out === want) return null;
  const a = got.out.split('\n'), b = want.split('\n'), i = a.findIndex((l, j) => l !== b[j]);
  let k = i; while (k >= 0 && !/^#\d+$/.test(b[k])) k--;
  return { seed: from, src, why: `${b[k]}, riga ${i}: Moviola "${a[i]}", g++ "${b[i]}"` };
}

// node test/fuzz.js <quanti> <primo seme>: divide il lavoro tra i processori.
if (process.argv[1]?.endsWith('fuzz.js')) {
  const total = +process.argv[2] || 300, base = +process.argv[3] || 1, size = 25;
  if (process.argv[4] === 'figlio') {
    for (let s = base; s < base + total; s += size) {
      let r; try { r = compare(s, size); } catch (e) { r = { why: String(e.stderr || e.stack).slice(0, 600) }; }
      if (r) { process.exitCode = 1; console.log(`semi ${s}..${s + size - 1}: ${r.why}`); }
    }
  } else {
    const n = Math.max(1, availableParallelism() - 1), each = Math.ceil(total / n / size) * size;
    const codes = await Promise.all(Array.from({ length: n }, (_, k) => new Promise(ok => {
      spawn(process.execPath, [process.argv[1], each, base + k * each, 'figlio'], { stdio: 'inherit' }).on('exit', ok);
    })));
    process.exitCode = codes.some(c => c !== 0) ? 1 : 0;
    console.log(process.exitCode ? 'Trovate differenze' : `${each * n} programmi casuali: output identico a g++`);
  }
}
