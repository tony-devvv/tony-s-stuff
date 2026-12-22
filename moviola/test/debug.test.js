import test from 'node:test';
import assert from 'node:assert/strict';
import { run, main, fingerprint } from './helpers.js';
import { EXAMPLES } from '../src/examples.js';
import { compile } from '../src/compiler.js';
import { VM } from '../src/vm.js';

const prog = id => EXAMPLES.find(e => e.id === id);

test('viaggio nel tempo: saltare a un passo equivale ad arrivarci', () => {
  for (const id of ['regine', 'lista', 'quicksort', 'hanoi']) {
    const e = prog(id), { vm } = run(e.code, e.input), n = vm.stepCount;
    const at = Array.from({ length: 60 }, (_, i) => Math.floor(i * n / 60)), want = new Map();
    for (const k of at) { vm.seekStep(k); want.set(k, fingerprint(vm)); }
    const logs = [vm.out, vm.writes.tick.length, vm.calls.fn.length, vm.stepCount];
    let s = 1; const mixed = [...at, ...at].sort(() => { s = s * 16807 % 2147483647; return s % 2 ? 1 : -1; });
    for (const k of mixed) { vm.seekStep(k); assert.equal(fingerprint(vm), want.get(k), `${id}, passo ${k}`); }
    assert.deepEqual([vm.out, vm.writes.tick.length, vm.calls.fn.length, vm.stepCount], logs, 'il replay non deve toccare i registri');
  }
});

test('due esecuzioni danno la stessa registrazione', () => {
  const a = run(prog('quicksort').code).vm, b = run(prog('quicksort').code).vm;
  assert.equal(fingerprint(a), fingerprint(b));
});

test('cin mette in pausa e riprende, anche dopo un salto indietro', () => {
  const vm = new VM(compile(main('int a, b; cin >> a; cout << a * 2 << endl; cin >> b; cout << a + b;')));
  assert.equal(vm.record(), 'input'); vm.feed('21\n'); assert.equal(vm.record(), 'input');
  assert.equal(vm.out, '42\n'); vm.seekStep(0); vm.feed('9\n'); assert.equal(vm.record(), 'done'); assert.equal(vm.out, '42\n30');
});

test('perché: risale da un valore a ciò che lo ha prodotto', () => {
  const { vm, ins } = run(main('int a = 3; int b = a + 1; int c = a * b; c = c - b;'));
  const w = ins.history(0, 1e9).at(-1), e = ins.explain({ write: w.i });
  assert.equal(e.name, 'c'); assert.equal(e.text, '8');
  assert.deepEqual(e.sources.map(s => [s.name, s.text]), [['c', '12'], ['b', '4']]);
  const c0 = ins.explain(e.sources[0]); assert.deepEqual(c0.sources.map(s => s.name), ['a', 'b']);
  assert.equal(c0.line, 10); assert.equal(vm.tick, vm.maxTick, 'la posizione non cambia');
});

test('perché: attraversa i return ricorsivi', () => {
  const { ins, vm } = run(prog('fibonacci').code);
  const all = ins.history(0, 1e9), w = all.find(x => ins.explain({ write: x.i }).name === 'risultato');
  const e = ins.explain({ write: w.i }); assert.deepEqual(e.sources.map(s => s.name + '=' + s.text), ['fib(8)=21']);
  const r = ins.explain(e.sources[0]); assert.deepEqual(r.sources.map(s => s.name + '=' + s.text), ['fib(7)=13', 'fib(6)=8']);
  assert.equal(vm.calls.fn.length, 68);
});

test('perché: un parametro dipende solo dal suo argomento', () => {
  const { ins } = run(`int f(int p, int q) { return p * q; } int main() { int a = 2, b = 3; int r = a + f(a + 1, b); return r; }`);
  const ev = ins.history(0, 1e9).map(w => ins.explain({ write: w.i })), by = n => ev.find(e => e.name === n).sources.map(s => s.name);
  assert.deepEqual(by('p'), ['a']); assert.deepEqual(by('q'), ['b']); assert.deepEqual(by('r'), ['a', 'f(3, 3)']);
});

test('stato: frame, indici e heap', () => {
  const { vm, ins } = run(prog('bubble').code); let marked = false;
  for (let k = 0; k < vm.stepCount; k += 7) { vm.seekStep(k); const s = ins.state(); if ([...s.marks.values()].flat().includes('j')) { marked = true; assert.equal(s.frames.at(-1).name, 'bubbleSort'); } }
  assert.ok(marked);
  const l = run(prog('lista').code); l.vm.seekStep(Math.floor(l.vm.stepCount * 0.5));
  const h = l.ins.state().heap; assert.equal(h.length, 5); assert.equal(h[0].v.fields[0].name, 'valore');
});

const RUNTIME = [
  ['int v[3]={1,2,3}; int i=3; v[i]=1;', /Indice 3 fuori dall'array: gli elementi vanno da 0 a 2/],
  ['int v[3]={1,2,3}; int*p=v; cout<<p[5];', /Indice 5 fuori/],
  ['int v[2][3]={}; int j=3; v[0][j]=1;', /Indice 3/],
  ['int*p=nullptr; *p=3;', /nullo/], ['int*p; *p=3;', /mai inizializzato/],
  ['int*p=new int(3); delete p; cout<<*p;', /già liberata/], ['int*p=new int(3); delete p; delete p;', /due volte/],
  ['int*p; {int x=5; p=&x;} cout<<*p;', /"x", che non esiste più/],
  ['int a=5,b=0; cout<<a/b;', /Divisione per zero/], ['int a=5,b=0; cout<<a%b;', /Divisione per zero|Resto/],
  ['vector<int> v; cout<<v[0];', /vector è vuoto/], ['string s="ab"; s[5]=\'c\';', /Carattere 5/],
  ['vector<int> v={1}; int*p=&v[0]; v.push_back(2); cout<<*p;', /spostato/],
];
for (const [src, re] of RUNTIME) test('errore: ' + src, () => { const r = run(main(src)); assert.equal(r.status, 'error'); assert.match(r.error.message, re); assert.equal(r.error.info.line, 10); });

test('ricorsione infinita, ciclo infinito e return mancante', () => {
  assert.match(run('int f(int n){return f(n+1);} int main(){f(0);}').error.message, /Stack pieno/);
  assert.equal(run('int main(){while(true){}}', '', { maxSteps: 5000 }).status, 'limit');
  assert.match(run('int f(int n){if(n>0) return 1;} int main(){f(0);}').error.message, /senza return/);
});
test('segnalazioni che non fermano il programma', () => {
  const d = s => run(main(s)).diags.map(x => x.msg).join();
  assert.match(d('int s; for(int i=0;i<3;i++) s=s+i;'), /Leggi "s" prima/);
  assert.match(d('int a=2000000000; a=a+a;'), /4000000000 non ci sta in un int e diventa -294967296/);
  assert.match(d('int*p=new int[4]; p[0]=1;'), /16 byte in 1 blocco/);
  assert.equal(d('int a=1; int*p=new int(a); delete p; string s; cout<<s; vector<int> v(3); cout<<v[2];'), '');
});
