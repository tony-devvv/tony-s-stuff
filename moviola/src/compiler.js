// Dall'albero sintattico al bytecode, con controllo dei tipi.
// Ogni espressione passa due volte: ck() ne calcola il tipo, gen*() emette codice.
import { CppError, lex } from './lexer.js';
import { parse } from './parser.js';
import { OP, ARITY, MATH, MATH2, CTYPE, SOP } from './ops.js';
import { GLOBALS } from './vm.js';
import {
  T, ptr, ref, arr, vec, constOf, unconst, isInt, isFloat, isNum, isStr, isPtr, isScalar, isAgg, isCharArr,
  typeName, same, promote, common, BOOL, CHAR, INT, I64, U64, FLOAT, DOUBLE, STR, PTR,
} from './types.js';

const BINOPS = ['+', '-', '*', '/', '%', '==', '!=', '<', '>', '<=', '>=', '&', '|', '^', '<<', '>>'];
const FAST = { '+': 'ADDI', '-': 'SUBI', '*': 'MULI', '<': 'LTI', '<=': 'LEI', '>': 'GTI', '>=': 'GEI', '==': 'EQI', '!=': 'NEI' };
const CMP = new Set(['==', '!=', '<', '>', '<=', '>=']);
const NAMED = { string: 'string', size_t: 'ulong', int64_t: 'long', uint64_t: 'ulong', int32_t: 'int', uint32_t: 'uint', uint8_t: 'uchar', int8_t: 'schar', int16_t: 'short', uint16_t: 'ushort' };
const CONSTS = {
  INT_MAX: [2147483647, T.int], INT_MIN: [-2147483648, T.int], UINT_MAX: [4294967295, T.uint], CHAR_MAX: [127, T.int], CHAR_MIN: [-128, T.int],
  SHRT_MAX: [32767, T.int], SHRT_MIN: [-32768, T.int], RAND_MAX: [32767, T.int],
  LLONG_MAX: [(1n << 63n) - 1n, T.llong], LLONG_MIN: [-(1n << 63n), T.llong], LONG_MAX: [(1n << 63n) - 1n, T.long], LONG_MIN: [-(1n << 63n), T.long],
  ULLONG_MAX: [(1n << 64n) - 1n, T.ullong], M_PI: [Math.PI, T.double], M_E: [Math.E, T.double], DBL_MAX: [Number.MAX_VALUE, T.double],
  DBL_MIN: [2.2250738585072014e-308, T.double], DBL_EPSILON: [2 ** -52, T.double],
};
const MANIPS = { endl: 0, flush: 1, fixed: 5, scientific: 6, left: 7, right: 8, boolalpha: 9, noboolalpha: 10, hex: 11, oct: 12, dec: 13, defaultfloat: 14 };
const MANIP_FN = { setw: 2, setprecision: 3, setfill: 4 };
const LIB_FN = new Set([...MATH, ...MATH2, ...CTYPE, 'abs', 'min', 'max', 'swap', 'rand', 'srand', 'time', 'exit', 'system', 'sort', 'reverse', 'fill',
  'getline', 'to_string', 'stoi', 'stod', 'strlen', 'strcpy', 'strcat', 'strcmp', 'setw', 'setprecision', 'setfill']);
const STD_ONLY = new Set(['cout', 'cin', 'cerr', 'endl', 'setw', 'setprecision', 'setfill', 'fixed', 'left', 'right', 'boolalpha', 'sort', 'swap', 'min', 'max', 'getline', 'to_string', 'stoi', 'stod', 'reverse', 'fill']);
const alignTo = (n, a) => Math.ceil(n / a) * a;

// Distanza di battitura: anche due lettere scambiate contano come un solo errore.
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

class Compiler {
  constructor(ast) {
    this.ast = ast;
    this.code = []; this.lines = []; this.line = 1;
    this.consts = []; this.constIdx = new Map();
    this.types = []; this.steps = []; this.funcs = []; this.byName = new Map();
    this.globals = []; this.data = []; this.gtop = GLOBALS; this.warnings = [];
    this.argStarts = new Map(); this.structs = new Map(); this.initFrame = 0;
    this.scope = { map: new Map(), up: null };
  }
  fail(m, at, h) { throw new CppError(m, at, h); }
  warn(m, at, hint) { if (!this.warnings.some(w => w.start === at.start && w.msg === m)) this.warnings.push({ msg: m, line: at.line, start: at.start, end: at.end, hint }); }

  // ---------- emissione ----------
  emit(op, a, b, c) {
    const at = this.code.length;
    const args = [a, b, c].filter(v => v !== undefined);
    if (args.length !== ARITY[OP[op]]) throw new Error(`Bug del compilatore: ${op} con ${args.length} operandi`);
    for (const v of [OP[op], ...args]) { this.code.push(v); this.lines.push(this.line); }
    return at;
  }
  get pc() { return this.code.length; }
  jump(op) { return this.emit(op, 0) + 1; }
  patch(at) { this.code[at] = this.pc; }
  constant(v) {
    const k = typeof v + (Object.is(v, -0) ? '-0' : v);
    if (!this.constIdx.has(k)) { this.constIdx.set(k, this.consts.length); this.consts.push(v); }
    return this.constIdx.get(k);
  }
  push(v) {
    if (typeof v === 'number' && Number.isInteger(v) && v === (v | 0) && !Object.is(v, -0)) this.emit('PUSHI', v);
    else this.emit('PUSH', this.constant(v));
  }
  tix(t) { let i = this.types.indexOf(t); if (i < 0) { i = this.types.length; this.types.push(t); } return i; }
  stepAt(n, kind = 'stmt') {
    this.line = n.line;
    this.steps.push({ line: n.line, start: n.start, end: n.end, kind, fn: this.fn?.name });
    this.emit('STEP', this.steps.length - 1);
  }

  // ---------- tipi e nomi ----------
  mkArr(of, n) { const t = arr(of, n); t.deep = !!(of.deep || of.k === 'vec'); t.defs = !!(of.defs || of.k === 'vec' || isStr(of)); return t; }
  type(x) {
    let t;
    switch (x.tk) {
      case 'prim': t = T[x.name]; break;
      case 'auto': this.fail('auto ha bisogno di un valore iniziale da cui ricavare il tipo', x);
      case 'vec': t = vec(this.type(x.of)); t.deep = t.defs = true; if (!t.of.size) this.fail('Un vector non può contenere questo tipo', x); break;
      case 'ptr': t = ptr(this.type(x.of)); break;
      case 'ref': t = ref(this.type(x.of)); break;
      case 'arr': {
        const of = this.type(x.of);
        if (of.k === 'void') this.fail('Non esistono array di void', x.at);
        if (!x.dim) { t = { k: 'arr', of, n: -1, size: 0, align: of.align }; break; }
        const n = this.constVal(x.dim, true);
        if (n === null) {
          this.fail("La dimensione di un array deve essere una costante", x.dim, 'In C++ standard il compilatore deve conoscerla prima di partire. Usa "const int N = 100;", oppure un vector se la decidi durante l\'esecuzione.');
        }
        if (!(n > 0)) this.fail(`Un array non può avere ${n} elementi`, x.dim);
        if (n * of.size > 6.4e7) this.fail('Questo array è troppo grande', x.dim);
        t = this.mkArr(of, Number(n)); break;
      }
      case 'name': {
        t = this.lookupType(x.name) || (NAMED[x.name] && T[NAMED[x.name]]);
        if (!t) this.fail(`Non conosco il tipo "${x.name}"`, x.at);
        if (t.incomplete && !this.allowIncomplete) this.fail(`La struct ${x.name} non può contenere se stessa`, x.at, 'Può contenere un puntatore a se stessa.');
        break;
      }
    }
    return x.cst && t.k !== 'ref' ? constOf(t) : t;
  }
  lookupType(n) { return this.structs.get(n); }
  lookup(name) { for (let s = this.scope; s; s = s.up) if (s.map.has(name)) return s.map.get(name); return null; }
  suggest(name) {
    let best = null, bd = 3;
    const see = n => { const d = n.toLowerCase() === name.toLowerCase() ? 0.5 : distance(n, name); if (d < bd && d < Math.max(n.length, name.length) / 2 + 0.1) { bd = d; best = n; } };
    for (let s = this.scope; s; s = s.up) for (const n of s.map.keys()) see(n);
    for (const n of this.byName.keys()) see(n);
    for (const n of [...LIB_FN, 'cout', 'cin', 'endl']) see(n);
    return best;
  }
  declare(name, v, at) {
    if (this.scope.map.has(name)) this.fail(`"${name}" è già stata dichiarata in questo blocco`, at, 'Per cambiarle valore scrivi solo il nome, senza il tipo davanti.');
    this.scope.map.set(name, v); return v;
  }
  slot(size, al = 8) {
    const f = this.fn, off = alignTo(f.top, al);
    f.top = off + size; f.frame = Math.max(f.frame, f.top); return off;
  }
  open() { this.scope = { map: new Map(), up: this.scope, top: this.fn.top, own: this.fn.own, vars: [] }; }
  close() {
    const s = this.scope;
    if (this.fn.own !== s.own) this.emit('SCOPE', s.top);
    for (const v of s.vars) v.to = this.pc;
    this.fn.top = s.top; this.scope = s.up;
  }

  // ---------- costanti ----------
  constVal(n, strict) { // numero JS, oppure null se non è costante
    switch (n.n) {
      case 'num': return n.f ? n.v : n.v <= 9007199254740991n ? Number(n.v) : null;
      case 'chr': case 'bool': return n.v;
      case 'id': {
        const v = this.lookup(n.name);
        if (v?.enumVal !== undefined) return v.enumVal;
        if (v) return v.constVal ?? null;
        return typeof CONSTS[n.name]?.[0] === 'number' ? CONSTS[n.name][0] : null;
      }
      case 'un': { const v = this.constVal(n.e); if (v === null) return null; return n.op === '-' ? -v : n.op === '+' ? v : n.op === '!' ? +!v : n.op === '~' ? ~v : null; }
      case 'bin': {
        const a = this.constVal(n.a), b = this.constVal(n.b);
        if (a === null || b === null) return null;
        const ints = this.isIntExpr(n.a) && this.isIntExpr(n.b);
        let r;
        switch (n.op) {
          case '+': r = a + b; break; case '-': r = a - b; break; case '*': r = a * b; break;
          case '/': if (ints && !b) this.fail('Divisione per zero', n); r = ints ? Math.trunc(a / b) : a / b; break;
          case '%': if (!b) this.fail('Divisione per zero', n); r = a % b; break;
          case '<<': r = a << b; break; case '>>': r = a >> b; break; case '<': r = +(a < b); break; case '>': r = +(a > b); break;
          case '==': r = +(a === b); break; case '&&': r = +(a && b ? 1 : 0); break; case '||': r = +(a || b ? 1 : 0); break;
          default: return null;
        }
        return ints && (r !== (r | 0)) ? null : r;
      }
      case 'sizeof': return Number(this.sizeOf(n));
    }
    return null;
  }
  isIntExpr(n) { const t = this.ck(n); return isInt(t) || t.k === 'enum'; }
  sizeOf(n) { return (n.type ? this.type(n.type) : this.ck(n.e)).size; }

  // ---------- controllo dei tipi ----------
  ck(n) { return n.ty || (n.ty = this.ck1(n)); }
  // Tipo dopo il decadimento array -> puntatore e senza const in cima.
  rv(n) { const t = this.ck(n); return t.k === 'arr' ? ptr(t.of) : isScalar(t) ? unconst(t) : t; }
  std(n, name) {
    if (!n.std && !this.ast.usingStd && STD_ONLY.has(name)) this.fail(`"${name}" vive nel namespace std`, n, `Scrivi "using namespace std;" in cima, oppure std::${name}.`);
    if (['cout', 'cin', 'cerr', 'endl'].includes(name) && !this.ast.includes.has('iostream') && !this.ast.includes.has('bits/stdc++.h')) {
      this.fail(`Per usare ${name} serve la libreria iostream`, n, 'Aggiungi #include <iostream> in cima al file.');
    }
  }
  unknown(n, what = 'variabile') {
    const later = this.ast.decls.find(d => d.n === 'func' && d.name === n.name);
    if (later) this.fail(`La funzione "${n.name}" è definita più sotto, alla riga ${later.line}`, n, 'Spostala sopra, oppure scrivi il suo prototipo prima di usarla.');
    const s = this.suggest(n.name);
    this.fail(`Non conosco ${what === 'funzione' ? 'la funzione' : 'la variabile'} "${n.name}"`, n, s ? `Forse volevi scrivere "${s}"?` : what === 'funzione' ? undefined : 'Va dichiarata prima di usarla, ad esempio: int ' + n.name + ' = 0;');
  }
  ck1(n) {
    switch (n.n) {
      case 'num': {
        if (n.f) return n.suf === 'f' ? T.float : T.double;
        const v = n.v, u = n.suf.includes('u'), l = n.suf.includes('l'), ll = n.suf.includes('ll');
        if (v >= 1n << 64n) this.fail('Numero troppo grande per qualunque tipo intero', n);
        if (!l) { if (!u && v < 1n << 31n) return T.int; if ((u || !n.dec) && v < 1n << 32n) return T.uint; }
        if (!u && v < 1n << 63n) return ll ? T.llong : T.long;
        return ll ? T.ullong : T.ulong;
      }
      case 'chr': return T.char;
      case 'bool': return T.bool;
      case 'null': return T.null;
      case 'npos': return T.ulong;
      case 'str': n.lv = true; return this.mkArr(constOf(T.char), n.v.length + 1);
      case 'id': {
        const v = n.std ? null : this.lookup(n.name);
        if (v) {
          if (v.enumVal !== undefined) { n.enumVal = v.enumVal; return T.int; }
          n.var = v; n.lv = true; return v.type.k === 'ref' ? v.type.to : v.type;
        }
        if (n.name === 'cout' || n.name === 'cerr') { this.std(n, n.name); return T.ostream; }
        if (n.name === 'cin') { this.std(n, n.name); return T.istream; }
        if (n.name in MANIPS) { this.std(n, n.name); return T.manip; }
        if (n.name === 'NULL') return T.null;
        if (CONSTS[n.name]) { n.k = CONSTS[n.name]; return n.k[1]; }
        if (this.byName.has(n.name) || LIB_FN.has(n.name)) this.fail(`"${n.name}" è una funzione: per usarla servono le parentesi`, n, `Scrivi ${n.name}(...).`);
        this.unknown(n);
      }
      case 'un': return this.ckUnary(n);
      case 'inc': {
        const t = this.ck(n.e); this.needLv(n.e, n.d > 0 ? '++' : '--');
        if (!(isNum(t) || isPtr(t)) || t.code === BOOL) this.fail(`Non posso usare ${n.d > 0 ? '++' : '--'} su un ${typeName(t)}`, n);
        if (n.pre && n.e.lv !== 'ch') n.lv = true;
        return t;
      }
      case 'bin': return this.ckBin(n);
      case 'assign': return this.ckAssign(n);
      case 'comma': { this.ck(n.a); const t = this.rv(n.b); return t; }
      case 'cond': {
        this.ckCond(n.c);
        const a = this.rv(n.a), b = this.rv(n.b);
        const sa = isStr(a) || this.isCstr(a), sb = isStr(b) || this.isCstr(b);
        if (isNum(a) && isNum(b)) return same(a, b) ? a : common(a, b);
        if (sa && sb) return isStr(a) || isStr(b) ? T.string : a;
        if (isPtr(a) && (isPtr(b))) return a.isNull ? b : a;
        if (same(a, b)) return a;
        this.fail(`Le due alternative di ? : hanno tipi diversi: ${typeName(a)} e ${typeName(b)}`, n);
      }
      case 'cast': {
        const to = this.type(n.type), from = this.rv(n.e);
        if (to.k === 'void') return to;
        if (isNum(to) && isNum(from)) return unconst(to);
        if (isPtr(to) && isPtr(from)) return to;
        if (isNum(to) && isPtr(from)) this.fail(`Non puoi convertire un ${typeName(from)} in ${typeName(to)}`, n, this.isCstr(from) ? 'Per trasformare un testo in numero usa stoi.' : undefined);
        if (isNum(to) && isStr(from)) this.fail('Una string non si converte così in numero', n, 'Usa stoi(testo) o stod(testo).');
        if (this.rank(n.e, to) < 0) this.fail(`Non puoi convertire un ${typeName(from)} in ${typeName(to)}`, n);
        return to;
      }
      case 'tmp': return unconst(this.type(n.type));
      case 'sizeof': this.sizeOf(n); return T.ulong;
      case 'index': {
        const a = this.ck(n.a), i = this.rv(n.i);
        if (!isInt(i)) this.fail(isFloat(i) ? 'Un indice deve essere un numero intero' : `Un indice non può essere un ${typeName(i)}`, n.i);
        if (isStr(a)) { n.lv = n.a.lv ? 'ch' : false; return a.cst ? constOf(T.char) : T.char; }
        n.lv = true;
        if (a.k === 'arr' || isPtr(a)) {
          if (isPtr(a) && !a.to.size) this.fail('Non puoi indicizzare un void*', n);
          if (n.a.var && n.i.var) (this.fn?.indexers ?? []).push({ arr: n.a.var, idx: n.i.var });
          return a.k === 'arr' ? (a.cst ? constOf(a.of) : a.of) : a.to;
        }
        if (a.k === 'vec') { if (n.a.var && n.i.var) this.fn.indexers.push({ arr: n.a.var, idx: n.i.var }); return a.cst ? constOf(a.of) : a.of; }
        this.fail(isNum(a) ? `"${this.src(n.a)}" è un ${typeName(a)}, non un array: non puoi usare le parentesi quadre` : `Non puoi usare [ ] su un ${typeName(a)}`, n);
      }
      case 'member': return this.ckMember(n);
      case 'call': return this.ckCall(n);
      case 'new': {
        const t = this.type(n.type); if (n.count && !isInt(this.rv(n.count))) this.fail('Il numero di elementi deve essere intero', n.count);
        if (!t.size) this.fail('Non puoi creare questo tipo con new', n);
        return ptr(t);
      }
      case 'delete': { const t = this.rv(n.e); if (!isPtr(t)) this.fail(`delete vuole un puntatore, non un ${typeName(t)}`, n); return T.void; }
      case 'list': return T.list;
    }
    throw new Error('ck? ' + n.n);
  }
  src(n) { return n.n === 'id' ? n.name : n.n === 'index' ? this.src(n.a) + '[...]' : n.n === 'member' ? this.src(n.o) + '.' + n.name : 'questa espressione'; }
  isCstr(t) { return isPtr(t) && t.to.code === CHAR; }
  needLv(n, op) { if (!n.lv) this.fail(`${op} vuole una variabile, qui invece c'è un valore`, n); this.notConst(n); }
  notConst(n) { const t = this.ck(n); if (t.cst) this.fail(`"${this.src(n)}" è const: non si può modificare`, n); }
  ckCond(n) {
    const t = this.rv(n);
    if (t.k === 'istream' || isNum(t) || isPtr(t)) {
      if (n.n === 'assign' && n.op === '=' && !n.paren) this.warn('Qui stai assegnando con =, non confrontando', n, 'Per confrontare servono due uguali: ==');
      return;
    }
    this.fail(`Un ${typeName(t)} non può fare da condizione`, n);
  }
  ckUnary(n) {
    const t = this.ck(n.e), v = this.rv(n.e);
    switch (n.op) {
      case '&': if (!n.e.lv || n.e.n === 'str') this.fail('Solo una variabile ha un indirizzo', n); if (n.e.lv === 'ch') this.fail("L'indirizzo di un carattere di una string non è supportato", n); return ptr(t);
      case '*': if (!isPtr(v)) this.fail(`Davanti a * serve un puntatore, "${this.src(n.e)}" è un ${typeName(v)}`, n); if (!v.to.size) this.fail('Non puoi leggere attraverso un void*', n); n.lv = true; return v.to;
      case '!': if (!isNum(v) && !isPtr(v) && v.k !== 'istream') this.fail(`Non posso negare un ${typeName(v)}`, n); return T.bool;
      case '~': if (!isInt(v)) this.fail('~ funziona solo sugli interi', n); return promote(v);
      default: if (!isNum(v)) this.fail(`Non posso cambiare segno a un ${typeName(v)}`, n); return isInt(v) ? promote(v) : v;
    }
  }
  ckBin(n) {
    const { op } = n, a = this.rv(n.a), b = this.rv(n.b), bad = h => this.fail(`L'operatore ${op} non funziona tra ${typeName(a)} e ${typeName(b)}`, n, h);
    if (op === '<<' && a.k === 'ostream') { this.ckOut(n.b, b); return a; }
    if (op === '>>' && a.k === 'istream') { this.ckIn(n.b); return a; }
    if (a.k === 'ostream') bad(op === '>>' ? 'Con cout si usa <<' : 'Se vuoi stampare il risultato di un confronto, mettilo tra parentesi.');
    if (a.k === 'istream') bad(op === '<<' ? 'Con cin si usa >>' : undefined);
    if (op === '&&' || op === '||') { this.ckCond(n.a); this.ckCond(n.b); return T.bool; }
    const sa = isStr(a), sb = isStr(b);
    if (sa || sb) {
      const ok = t => isStr(t) || this.isCstr(t);
      if (op === '+' && ((ok(a) || a.code === CHAR) && (ok(b) || b.code === CHAR))) return T.string;
      if (CMP.has(op) && ok(a) && ok(b)) return T.bool;
      bad(op === '+' && (isNum(a) || isNum(b)) ? 'Per attaccare un numero a un testo usa to_string(numero).' : (a.code === CHAR || b.code === CHAR) ? 'Un char si confronta con un carattere della stringa, ad esempio s[0].' : undefined);
    }
    if (isPtr(a) || isPtr(b)) {
      if (this.isCstr(a) && this.isCstr(b) && (n.a.n === 'str' || n.b.n === 'str' || op === '+')) {
        if (op === '+') this.fail('Due testi tra virgolette non si sommano', n, 'Almeno uno dei due deve essere una string.');
        if (CMP.has(op)) this.fail('Così confronti due indirizzi, non due testi', n, 'Usa string, oppure strcmp(a, b) == 0.');
      }
      if (op === '+' && isPtr(a) && isInt(b) && a.to.size) return a;
      if (op === '+' && isPtr(b) && isInt(a) && b.to.size) return b;
      if (op === '-' && isPtr(a) && isInt(b) && a.to.size) return a;
      if (op === '-' && isPtr(a) && isPtr(b) && same(a, b)) return T.long;
      const zero = (x, t) => t.isNull || (x.n === 'num' && x.v === 0n);
      if (CMP.has(op) && ((isPtr(a) && zero(n.b, b)) || (isPtr(b) && zero(n.a, a)) || (isPtr(a) && isPtr(b) && same(a, b)))) return T.bool;
      bad(isPtr(a) && isNum(b) ? `Per usare il valore puntato scrivi *${this.src(n.a)}.` : undefined);
    }
    if (!isNum(a) || !isNum(b)) bad(isAgg(a) ? 'Confronta o somma i singoli campi.' : undefined);
    if ('%&|^<<>>'.includes(op) && !CMP.has(op)) {
      if (!isInt(a) || !isInt(b)) bad(op === '%' ? 'Il resto esiste solo tra interi. Per i double c\'è fmod.' : undefined);
      if (op === '^' && n.b.n === 'num') this.warn('^ non è la potenza: è lo XOR tra bit', n, 'Per elevare usa pow(x, 2) oppure x * x.');
      if (op === '<<' || op === '>>') return promote(a);
    }
    if (CMP.has(op)) {
      if (n.a.n === 'bin' && CMP.has(n.a.op) && !n.a.paren && op !== '==' && op !== '!=') this.warn('Un confronto a catena non fa quello che sembra', n, 'Scrivi a < b && b < c.');
      return T.bool;
    }
    return common(a, b);
  }
  ckOut(n, t) {
    if (t.k === 'manip' || isScalar(t)) {
      if (this.ck(n).k === 'arr' && t.to.code !== CHAR) this.warn("Così stampi l'indirizzo dell'array, non i suoi elementi", n, 'Per stampare gli elementi serve un ciclo.');
      return;
    }
    if (t.k === 'vec') this.fail('Un vector non si stampa tutto insieme', n, 'Stampa gli elementi uno a uno con un ciclo.');
    if (t.k === 'struct') this.fail(`Una struct ${t.name} non si stampa tutta insieme`, n, 'Stampa i suoi campi uno a uno.');
    this.fail(t.k === 'void' ? 'Questa funzione non restituisce niente: non c\'è nulla da stampare' : `Non so stampare un ${typeName(t)}`, n);
  }
  ckIn(n) {
    const t = this.ck(n);
    if (t.k === 'manip') this.fail('endl va con cout, non con cin', n);
    if (!n.lv || n.n === 'str') this.fail('Dopo cin >> ci vuole una variabile', n, 'Il messaggio per chi usa il programma va stampato prima, con cout.');
    this.notConst(n);
    if (isCharArr(t) || isStr(t) || (isNum(t) && n.lv !== 'ch')) return;
    this.fail(t.k === 'arr' || t.k === 'vec' ? 'Un array si legge un elemento alla volta' : `Non so leggere un ${typeName(t)} da cin`, n, t.k === 'arr' || t.k === 'vec' ? 'Usa un ciclo e cin >> v[i].' : undefined);
  }
  ckAssign(n) {
    const t = this.ck(n.l);
    if (t.k === 'arr') this.fail('Un array non si può assegnare tutto insieme', n, 'Copia gli elementi uno a uno con un ciclo.');
    if (!n.l.lv) this.fail('A sinistra di = ci vuole una variabile', n.l, n.l.n === 'bin' ? 'Il risultato va a sinistra: totale = a + b;' : undefined);
    this.notConst(n.l);
    if (n.op === '=') {
      if (n.r.n === 'list') { if (!isAgg(t)) this.fail('Una lista { } qui non va', n.r); return t; }
      if (isStr(t) && this.rv(n.r).code === CHAR) return t;
      this.need(n.r, t); return t;
    }
    const op = n.op.slice(0, -1), r = this.rv(n.r);
    if (isStr(t)) { if (op === '+' && (isStr(r) || this.isCstr(r) || r.code === CHAR)) return t; this.fail(`${n.op} non funziona tra string e ${typeName(r)}`, n, isNum(r) ? 'Converti prima il numero con to_string.' : undefined); }
    if (isPtr(t)) { if ('+-'.includes(op) && isInt(r)) return t; this.fail(`${n.op} non funziona su un puntatore`, n); }
    if (!isNum(t) || !isNum(r)) this.fail(`${n.op} non funziona tra ${typeName(t)} e ${typeName(r)}`, n);
    if ('%&|^<<>>'.includes(op) && (!isInt(t) || !isInt(r))) this.fail(`${n.op} funziona solo tra interi`, n);
    return t;
  }
  // Costo di una conversione implicita: 0 identica, 1 promozione, 2 conversione, -1 impossibile.
  rank(n, to) {
    if (n.n === 'list') return isAgg(to) || (isScalar(to) && n.items.length <= 1) ? 1 : -1;
    const from = this.rv(n);
    if (to.k === 'ref') {
      const t = this.ck(n);
      if (n.lv && n.lv !== 'ch' && same(t, to.to) && (!t.cst || to.to.cst)) return to.to.cst && !t.cst ? 0.5 : 0;
      return to.to.cst ? (r => (r < 0 ? r : r + 0.5))(this.rank(n, to.to)) : -1;
    }
    if (isNum(from) && isNum(to)) {
      if (from.code === to.code) return 0;
      return (to.code === INT && from.code < INT) || (to.code === DOUBLE && from.code === FLOAT) ? 1 : 2;
    }
    if (isStr(to)) return isStr(from) ? 0 : this.isCstr(from) ? 2 : -1;
    if (isPtr(to)) {
      if (from.isNull || (n.n === 'num' && n.v === 0n && !n.f)) return 2;
      if (!isPtr(from) || (from.to.cst && !to.to.cst)) return -1;
      return same(from, to) ? (to.to.cst && !from.to.cst ? 0.5 : 0) : to.to.k === 'void' ? 2 : -1;
    }
    if (to.code === BOOL && isPtr(from)) return 2;
    return same(from, to) ? 0 : -1;
  }
  need(n, to) {
    if (this.rank(n, to) >= 0) {
      if (isFloat(to) && n.n === 'bin' && n.op === '/' && isInt(this.ck(n))) this.warn('Questa è una divisione tra interi: i decimali vanno persi', n, 'Trasforma uno dei due in double, ad esempio (double)a / b oppure a / 2.0.');
      return;
    }
    const from = this.rv(n);
    if (from.k === 'void') this.fail('Questa funzione non restituisce nessun valore', n);
    let h;
    if (isStr(to) && from.code === CHAR) h = 'Per un testo usa le virgolette doppie: "a".';
    else if (isStr(to) && isNum(from)) h = 'Usa to_string(numero).';
    else if (isNum(to) && isStr(from)) h = 'Usa stoi(testo) o stod(testo).';
    else if (to.code === CHAR && this.isCstr(from)) h = "Un char contiene un solo carattere, tra apici singoli: 'a'.";
    else if (isPtr(to) && same(to.to, from)) h = `Per avere l'indirizzo scrivi &${this.src(n)}.`;
    else if (isPtr(from) && same(from.to, to)) h = this.ck(n).k === 'arr' ? `Ti serve un elemento solo, ad esempio ${this.src(n)}[0].` : `Per avere il valore puntato scrivi *${this.src(n)}.`;
    else if (isPtr(from) && from.to.cst && isPtr(to)) h = 'Il valore di partenza è const e non può essere modificato da qui.';
    this.fail(`Serve un ${typeName(to)}, ma questo è un ${typeName(from)}`, n, h);
  }
  ckMember(n) {
    let t = this.ck(n.o);
    if (n.arrow) { const p = this.rv(n.o); if (!isPtr(p)) this.fail(`-> si usa con i puntatori, "${this.src(n.o)}" non lo è`, n, 'Usa il punto.'); t = p.to; }
    else if (isPtr(t)) this.fail(`"${this.src(n.o)}" è un puntatore`, n, `Usa la freccia: ${this.src(n.o)}->${n.name}`);
    if (t.k === 'struct') {
      const f = t.fields.find(x => x.name === n.name);
      if (!f) this.fail(`La struct ${t.name} non ha un campo "${n.name}"`, n.at, `I suoi campi sono: ${t.fields.map(x => x.name).join(', ')}.`);
      n.f = f; n.lv = n.arrow || !!n.o.lv; return t.cst ? constOf(f.type) : f.type;
    }
    if (isStr(t) || t.k === 'vec') this.fail(`Dopo .${n.name} servono le parentesi`, n, `Scrivi .${n.name}()`);
    if (t.k === 'arr') this.fail(`Un array non ha ${n.name === 'size' || n.name === 'length' ? 'una dimensione da chiedere' : 'campi'}`, n, 'Tieni la dimensione in una costante, oppure usa un vector.');
    this.fail(`Un ${typeName(t)} non ha campi`, n);
  }

  // ---------- chiamate ----------
  arity(n, name, lo, hi = lo) {
    if (n.args.length < lo || n.args.length > hi) this.fail(`${name} vuole ${lo === hi ? lo : `da ${lo} a ${hi}`} ${hi === 1 ? 'valore' : 'valori'}, ne hai scritti ${n.args.length}`, n);
  }
  ckCall(n) {
    if (n.f.n === 'member') return this.ckMethod(n);
    if (n.f.n !== 'id') this.fail('Questa non è una funzione', n);
    const name = n.f.name, cand = n.f.std ? null : this.byName.get(name);
    if (!n.f.std && this.lookup(name)) this.fail(`"${name}" è una variabile, non una funzione`, n, 'Hai dato lo stesso nome a tutte e due? Oppure manca un operatore, come *.');
    for (const a of n.args) if (a.n !== 'list') this.ck(a);
    if (cand) {
      const ok = [];
      for (const f of cand) {
        if (n.args.length > f.params.length || n.args.length < f.params.filter(p => !p.def).length) continue;
        const rs = n.args.map((a, i) => this.rank(a, f.params[i].type));
        if (rs.every(r => r >= 0)) ok.push({ f, s: rs.reduce((a, b) => a + b, 0) });
      }
      ok.sort((a, b) => a.s - b.s);
      if (!ok.length) {
        if (cand.length === 1) {
          const f = cand[0], ps = f.params;
          if (n.args.length !== ps.length) this.fail(`${name} vuole ${ps.length} ${ps.length === 1 ? 'valore' : 'valori'}, ne hai scritti ${n.args.length}`, n, `È dichiarata così: ${this.sig(f)}`);
          n.args.forEach((a, i) => {
            const t = ps[i].type;
            if (t.k === 'ref' && !t.to.cst && this.rank(a, t) < 0) this.fail(`Il parametro "${ps[i].name}" è un riferimento: vuole una variabile di tipo ${typeName(t.to)}`, a);
            this.need(a, t.k === 'ref' ? t.to : t);
          });
        }
        this.fail(`Nessuna versione di ${name} accetta questi valori`, n);
      }
      if (ok.length > 1 && ok[0].s === ok[1].s) this.fail(`Chiamata ambigua: più versioni di ${name} vanno bene allo stesso modo`, n);
      n.fn = ok[0].f; n.fn.used ??= n;
      n.args.forEach((a, i) => { const t = n.fn.params[i].type; if (t.k !== 'ref' && a.n !== 'list') this.need(a, t); });
      if (n.fn.ret.k === 'ref') { n.lv = true; return n.fn.ret.to; }
      return n.fn.ret;
    }
    if (LIB_FN.has(name)) { this.std(n.f, name); return this.ckLib(n, name); }
    this.unknown(n.f, 'funzione');
  }
  sig(f) { return `${typeName(f.ret)} ${f.name}(${f.params.map(p => typeName(p.type) + (p.name ? ' ' + p.name : '')).join(', ')})`; }
  ckLib(n, name) {
    const a = n.args, t = a.map(x => this.rv(x)), num = i => { if (!isNum(t[i])) this.fail(`${name} lavora sui numeri, non su un ${typeName(t[i])}`, a[i]); };
    n.lib = name;
    if (name in MANIP_FN) { this.arity(n, name, 1); num(0); return T.manip; }
    if (MATH.includes(name)) { this.arity(n, name, 1); num(0); return t[0].code === FLOAT ? T.float : T.double; }
    if (MATH2.includes(name)) { this.arity(n, name, 2); num(0); num(1); return T.double; }
    if (CTYPE.includes(name)) { this.arity(n, name, 1); num(0); return T.int; }
    switch (name) {
      case 'abs': this.arity(n, name, 1); num(0); return isFloat(t[0]) ? t[0] : promote(t[0]);
      case 'min': case 'max':
        this.arity(n, name, 2);
        if (!same(t[0], t[1]) || !(isNum(t[0]) || isStr(t[0]))) this.fail(`${name} vuole due valori dello stesso tipo, qui ci sono ${typeName(t[0])} e ${typeName(t[1])}`, n, 'Converti uno dei due.');
        return t[0];
      case 'swap':
        this.arity(n, name, 2); this.needLv(a[0], 'swap'); this.needLv(a[1], 'swap');
        if (!same(this.ck(a[0]), this.ck(a[1])) || t[0].k === 'arr' || this.ck(a[0]).k === 'arr') this.fail('swap vuole due variabili dello stesso tipo', n);
        return T.void;
      case 'rand': this.arity(n, name, 0); return T.int;
      case 'srand': this.arity(n, name, 1); num(0); return T.void;
      case 'time': this.arity(n, name, 1); return T.long;
      case 'exit': this.arity(n, name, 1); num(0); return T.void;
      case 'system': this.arity(n, name, 1); return T.void;
      case 'sort': case 'reverse': case 'fill': {
        this.arity(n, name, name === 'fill' ? 3 : 2, name === 'fill' ? 3 : 2);
        if (!isPtr(t[0]) || !isPtr(t[1])) this.fail(`${name} vuole inizio e fine`, n, `Per un array: ${name}(v, v + n). Per un vector: ${name}(v.begin(), v.end()).`);
        if (name !== 'fill' && !isScalar(t[0].to)) this.fail(`${name} funziona solo su numeri e testi`, n);
        if (name === 'fill') this.need(a[2], t[0].to);
        return T.void;
      }
      case 'getline': this.arity(n, name, 2); if (t[0].k !== 'istream' || !isStr(t[1]) || a[1].lv !== true) this.fail('getline si usa così: getline(cin, testo), con testo di tipo string', n); return T.istream;
      case 'to_string': this.arity(n, name, 1); num(0); return T.string;
      case 'stoi': case 'stod': this.arity(n, name, 1); this.need(a[0], T.string); return name === 'stoi' ? T.int : T.double;
      case 'strlen': this.arity(n, name, 1); this.needC(a[0]); return T.ulong;
      case 'strcpy': case 'strcat': this.arity(n, name, 2); this.needC(a[0]); this.needC(a[1]); if (t[0].to.cst) this.fail(`Il primo valore di ${name} deve essere un array di char modificabile`, n); return t[0];
      case 'strcmp': this.arity(n, name, 2); this.needC(a[0]); this.needC(a[1]); return T.int;
    }
  }
  needC(n) { if (!this.isCstr(this.rv(n))) this.fail('Qui serve un array di char', n, isStr(this.rv(n)) ? 'Con le string non servono le funzioni str...: usa =, + e ==.' : undefined); }
  ckMethod(n) {
    const m = n.f, o = m.o, name = m.name, a = n.args; let t = this.ck(o);
    if (m.arrow) { const p = this.rv(o); if (!isPtr(p)) this.fail('-> si usa con i puntatori', m); t = p.to; }
    for (const x of a) if (x.n !== 'list') this.ck(x);
    const mod = () => { if (!m.arrow) this.needLv(o, '.' + name); else if (t.cst) this.fail('Questo oggetto è const', n); };
    const int = i => { if (!isInt(this.rv(a[i]))) this.fail('Qui serve un numero intero', a[i]); };
    n.m = name;
    if (t.k === 'istream' && ['ignore', 'fail', 'eof', 'good', 'clear', 'get'].includes(name)) { if (name === 'ignore') this.arity(n, name, 0, 2); n.on = 'cin'; return ['ignore', 'clear', 'get'].includes(name) ? T.void : T.bool; }
    if (t.k === 'ostream' && ['precision', 'width', 'fill'].includes(name)) { this.arity(n, name, 1); n.on = 'cout'; return T.void; }
    if (isStr(t)) {
      n.on = 'str';
      switch (name) {
        case 'length': n.m = 'size'; /* falls through */ case 'size': this.arity(n, name, 0); return T.ulong;
        case 'empty': this.arity(n, name, 0); return T.bool;
        case 'substr': this.arity(n, name, 1, 2); a.forEach((_, i) => int(i)); return T.string;
        case 'find': case 'rfind': this.arity(n, name, 1, name === 'find' ? 2 : 1); if (this.rv(a[0]).code !== CHAR) this.need(a[0], T.string); if (a[1]) int(1); return T.ulong;
        case 'push_back': mod(); this.arity(n, name, 1); this.need(a[0], T.char); return T.void;
        case 'pop_back': case 'clear': mod(); this.arity(n, name, 0); return T.void;
        case 'append': mod(); this.arity(n, name, 1); this.need(a[0], T.string); return T.void;
        case 'erase': mod(); this.arity(n, name, 1, 2); a.forEach((_, i) => int(i)); return T.void;
        case 'insert': mod(); this.arity(n, name, 2); int(0); this.need(a[1], T.string); return T.void;
        case 'at': case 'front': case 'back': {
          this.arity(n, name, name === 'at' ? 1 : 0);
          n.alias = { n: 'index', line: n.line, start: n.start, end: n.end, a: o, i: a[0] || (name === 'front' ? ZERO(n) : LAST(n, o)) };
          const r = this.ck(n.alias); n.lv = n.alias.lv; return r;
        }
      }
      this.fail(`string.${name}() non è supportato`, m.at);
    }
    if (t.k === 'vec') {
      n.on = 'vec'; n.vt = t;
      const el = x => this.need(x, t.of);
      switch (name) {
        case 'size': this.arity(n, name, 0); return T.ulong;
        case 'empty': this.arity(n, name, 0); return T.bool;
        case 'push_back': mod(); this.arity(n, name, 1); el(a[0]); return T.void;
        case 'pop_back': case 'clear': mod(); this.arity(n, name, 0); return T.void;
        case 'resize': mod(); this.arity(n, name, 1, 2); int(0); if (a[1]) el(a[1]); return T.void;
        case 'begin': case 'end': this.arity(n, name, 0); return ptr(t.cst ? constOf(t.of) : t.of);
        case 'erase': mod(); this.arity(n, name, 1); this.need(a[0], ptr(t.of)); return ptr(t.of);
        case 'insert': mod(); this.arity(n, name, 2); this.need(a[0], ptr(t.of)); el(a[1]); return ptr(t.of);
        case 'at': this.arity(n, name, 1); int(0); n.lv = true; return t.cst ? constOf(t.of) : t.of;
        case 'front': case 'back': this.arity(n, name, 0); n.lv = true; return t.cst ? constOf(t.of) : t.of;
      }
      this.fail(`vector.${name}() non è supportato`, m.at);
    }
    if (t.k === 'arr') this.fail(`Un array semplice non ha .${name}()`, n, name === 'size' || name === 'length' ? 'La dimensione te la devi ricordare tu, in una costante. Con vector invece c\'è .size().' : 'Queste funzioni ci sono su string e vector.');
    this.fail(`Un ${typeName(t)} non ha la funzione ${name}()`, m.at);
  }

  // ---------- generazione: valori ----------
  conv(from, to) { if (from.code !== to.code) this.emit('CONV', from.code, to.code); }
  genAs(n, to) {
    if (n.n === 'list') {
      if (isScalar(to)) { if (n.items.length) this.genAs(n.items[0], to); else this.push(isStr(to) ? '' : to.code === I64 || to.code === U64 ? 0n : 0); return; }
      const off = this.temp(to); this.initTo(to, () => this.emit('LEA', off), n, 'list'); this.emit('LEA', off); return;
    }
    const from = this.rv(n);
    if (isStr(to)) {
      if (n.n === 'str') return this.push(n.v);
      this.genVal(n);
      if (from.code === CHAR) this.emit('CONV', CHAR, STR); else if (isPtr(from)) this.emit('C2S');
      return;
    }
    if (isPtr(to) && !isPtr(from)) return this.push(0); // lo 0 letterale
    this.genVal(n);
    if (isNum(to)) this.conv(from, to);
  }
  temp(t) { return this.slot(t.size, t.align); }
  genCond(n) { this.genVal(n); const t = this.rv(n); if (t.k === 'istream') this.emit('INOK'); else if (t.code !== BOOL && t.code !== INT) this.emit('CONV', t.code, BOOL); }

  // Lascia l'indirizzo di un lvalue sullo stack. Con own l'indirizzo porta con
  // sé l'identità dell'oggetto, così la VM può controllarne i limiti.
  genAddr(n, own) {
    this.line = n.line;
    switch (n.n) {
      case 'id': {
        const v = n.var;
        if (v.type.k === 'ref') return this.emit('LDL', PTR, v.off);
        return this.genVar(v, own);
      }
      case 'str': {
        const addr = this.gtop, bytes = [...n.v].map(c => c.charCodeAt(0) << 24 >> 24).concat(0);
        this.gtop += bytes.length; this.data.push({ addr, bytes });
        this.globals.push({ name: 'testo', type: { size: bytes.length }, addr, literal: true });
        return this.emit('LEAGO', this.globals.length, addr);
      }
      case 'un': if (n.op === '*') { this.genVal(n.e); this.emit('CHKP', n.ty.size); return; } break;
      case 'index': {
        const a = this.ck(n.a);
        if (a.k === 'arr') { this.genAddr(n.a, own); this.genVal(n.i); this.emit('IDX', a.n, a.of.size); return; }
        if (a.k === 'vec') { this.genObj(n.a); this.genVal(n.i); this.emit('VIDX', a.of.size); return; }
        this.genVal(n.a); this.genVal(n.i); this.emit('PADD', a.to.size, 1); this.emit('CHKP', a.to.size); return;
      }
      case 'member':
        if (n.arrow) { this.genVal(n.o); this.emit('CHKP', this.rv(n.o).to.size); } else this.genObj(n.o, own);
        if (n.f.off) this.emit('ADDK', n.f.off);
        return;
      case 'inc': this.genInc(n, 0); return this.genAddr(n.e, own);
      case 'call':
        if (n.on === 'vec') {
          this.genRecv(n);
          if (n.m === 'at') this.genVal(n.args[0]);
          else if (n.m === 'front') this.push(0);
          else { this.emit('DUP'); this.emit('VSIZE'); this.push(-1n); this.emit('BIN', 0, I64); }
          return this.emit('VIDX', n.vt.of.size);
        }
        return this.genCall(n);
    }
    this.fail('Questa espressione non ha un indirizzo', n);
  }
  genVar(v, own) {
    if (v.addr !== undefined) return own ? this.emit('LEAGO', v.gid, v.addr) : this.emit('LEAG', v.addr);
    if (own) { this.fn.own++; return this.emit('LEAO', v.off, v.type.size, this.constant(v.name)); }
    this.emit('LEA', v.off);
  }
  // Indirizzo di un oggetto composto, anche temporaneo.
  genObj(n, own) { if (n.lv && n.lv !== 'ch') this.genAddr(n, own); else this.genVal(n); }

  genVal(n) {
    this.line = n.line;
    const t = this.ck(n);
    if (t.k === 'arr' && n.lv) return this.genAddr(n, true);
    switch (n.n) {
      case 'num': return this.push(t.code === I64 || t.code === U64 ? n.v : t.code === FLOAT ? Math.fround(n.v) : Number(n.v));
      case 'chr': case 'bool': return this.push(n.v);
      case 'null': return this.push(0);
      case 'npos': return this.push(0xffffffffffffffffn);
      case 'id':
        if (n.enumVal !== undefined) return this.push(n.enumVal);
        if (n.k) return this.push(n.k[0]);
        if (t.k === 'ostream' || t.k === 'istream') return;
        if (t.isNull) return this.push(0);
        if (t.k === 'manip') this.fail(`${n.name} si usa solo dentro cout <<`, n);
        if (isScalar(t) && n.var.addr === undefined && n.var.type.k !== 'ref') return this.emit('LDL', t.code, n.var.off);
        break;
      case 'un':
        switch (n.op) {
          case '&': return this.genAddr(n.e, true);
          case '!': this.genCond(n.e); return this.emit('NOT');
          case '-': case '+': case '~':
            if (n.op === '-' && n.e.n === 'num') return this.push(n.e.f ? (t.code === FLOAT ? Math.fround(-n.e.v) : -n.e.v) : t.code === I64 ? -n.e.v : t.code === INT ? -Number(n.e.v) : (Number(-n.e.v)) >>> 0);
            this.genVal(n.e); if (isInt(t)) this.conv(this.rv(n.e), t);
            if (n.op !== '+') this.emit(n.op === '-' ? 'NEG' : 'BNOT', t.code);
            return;
        }
        break;
      case 'inc': return this.genInc(n, n.pre ? 1 : 2);
      case 'bin': return this.genBin(n);
      case 'assign': return this.genAssign(n, true);
      case 'comma': this.genVoid(n.a); return this.genVal(n.b);
      case 'cond': {
        this.genCond(n.c); const e = this.jump('JZ');
        this.genAs(n.a, t); const x = this.jump('JMP');
        this.patch(e); this.genAs(n.b, t); this.patch(x); return;
      }
      case 'cast': {
        if (t.k === 'void') return this.genVoid(n.e);
        if (isPtr(t)) return this.genVal(n.e);
        return this.genAs(n.e, t);
      }
      case 'tmp': {
        if (isScalar(t)) { if (n.init.items.length !== 1) this.fail(`${typeName(t)} vuole un solo valore tra parentesi`, n); return this.genAs(n.init.items[0], t); }
        const off = this.temp(t); this.initTo(t, () => this.emit('LEA', off), n.init, n.init.n === 'args' ? 'ctor' : 'list', n); return this.emit('LEA', off);
      }
      case 'sizeof': return this.push(BigInt(this.sizeOf(n)));
      case 'new': return this.genNew(n);
      case 'delete': this.genVal(n.e); return this.emit('DEL', +n.arr);
      case 'call':
        if (n.alias) return this.genVal(n.alias);
        if (n.fn) { this.genCall(n); if (n.fn.ret.k === 'ref' && isScalar(t)) this.emit('LOAD', t.code); return; }
        if (!n.lv) return n.on ? this.genMethod(n) : this.genLib(n);
        break;
      case 'index':
        if (isStr(this.ck(n.a))) { this.genVal(n.a); this.genVal(n.i); return this.emit('SGET'); }
        break;
      case 'member':
        if (!n.lv) { this.genVal(n.o); if (n.f.off) this.emit('ADDK', n.f.off); if (isScalar(t)) this.emit('LOAD', t.code); return; }
        break;
      case 'list': this.fail('Una lista { } qui non va', n);
    }
    this.genAddr(n);
    if (isScalar(t)) this.emit('LOAD', t.code);
  }
  genVoid(n) {
    const t = this.ck(n);
    if (n.n === 'inc') return this.genInc(n, 0);
    if (n.n === 'assign') return this.genAssign(n, false);
    if (n.n === 'comma') { this.genVoid(n.a); return this.genVoid(n.b); }
    this.genVal(n);
    if (!['void', 'ostream', 'istream'].includes(t.k)) this.emit('POP');
  }
  genInc(n, mode) {
    const t = this.ck(n), e = n.e;
    if (e.lv === 'ch') {
      if (mode === 2) this.genVal(e);
      this.genObj(e.a); this.genVal(e.i); this.genVal(e); this.push(n.d); this.emit('ADDI'); this.emit('CONV', INT, CHAR); this.emit('SSET');
      if (mode === 1) this.genVal(e);
      return;
    }
    if (!mode && t.code === INT && e.n === 'id' && e.var.addr === undefined && e.var.type.k !== 'ref') return this.emit('INCL', e.var.off, n.d);
    this.genAddr(e); this.emit('INC', t.code, isPtr(t) ? n.d * t.to.size : n.d, mode);
  }
  arith(op, t) {
    if (t.code === INT && FAST[op]) this.emit(FAST[op]); else this.emit('BIN', BINOPS.indexOf(op), t.code);
  }
  genBin(n) {
    const { op } = n, a = this.rv(n.a), b = this.rv(n.b);
    if (a.k === 'ostream') { this.genVal(n.a); return this.genOut(n.b); }
    if (a.k === 'istream') {
      this.genVal(n.a); const t = this.ck(n.b);
      this.genAddr(n.b); return isCharArr(t) ? this.emit('READS', t.n) : this.emit('READ', t.code);
    }
    if (op === '&&' || op === '||') {
      this.genCond(n.a); this.emit('CONV', INT, BOOL); const j = this.jump(op === '&&' ? 'JZK' : 'JNZK');
      this.genCond(n.b); this.emit('CONV', INT, BOOL); this.patch(j); return;
    }
    if (isStr(a) || isStr(b)) { this.genAs(n.a, T.string); this.genAs(n.b, T.string); return this.emit('BIN', BINOPS.indexOf(op), STR); }
    if (isPtr(a) || isPtr(b)) {
      if (CMP.has(op)) { this.genAs(n.a, isPtr(a) ? a : b); this.genAs(n.b, isPtr(b) ? b : a); return this.emit('BIN', BINOPS.indexOf(op), PTR); }
      if (isPtr(a) && isPtr(b)) { this.genVal(n.a); this.genVal(n.b); return this.emit('PDIFF', a.to.size); }
      if (isPtr(a)) { this.genVal(n.a); this.genVal(n.b); } else { this.genVal(n.a); this.genVal(n.b); this.emit('XCH'); }
      return this.emit('PADD', (isPtr(a) ? a : b).to.size, op === '-' ? -1 : 1);
    }
    if (op === '<<' || op === '>>') { const t = promote(a); this.genAs(n.a, t); this.genAs(n.b, promote(b)); return this.emit('BIN', BINOPS.indexOf(op), t.code); }
    const t = common(a, b);
    this.genAs(n.a, t); this.genAs(n.b, t); this.arith(op, t);
  }
  genOut(n) {
    const t = this.rv(n);
    if (t.k === 'manip') {
      if (n.n === 'id') return this.emit('MANIP', MANIPS[n.name]);
      this.genAs(n.args[0], T.int); return this.emit('MANIP', MANIP_FN[n.lib]);
    }
    if (n.n === 'str') { this.push(n.v); return this.emit('OUT', STR); }
    this.genVal(n);
    if (this.isCstr(t)) this.emit('OUTP'); else this.emit('OUT', t.code);
  }
  genAssign(n, want) {
    const t = this.ck(n.l), l = n.l, op = n.op.slice(0, -1);
    if (l.lv === 'ch') {
      const base = l.n === 'call' ? l.alias : l;
      this.genObj(base.a); this.genVal(base.i);
      if (op) { const r = this.rv(n.r), c = common(t, r); this.genVal(l); this.conv(T.char, c); this.genAs(n.r, c); this.arith(op, c); this.conv(c, T.char); } else this.genAs(n.r, T.char);
      this.emit('SSET'); if (want) this.genVal(l); return;
    }
    if (isAgg(t)) { this.genAddr(l); this.genAs(n.r, t); this.emit('COPYT', this.tix(t)); if (want) this.genAddr(l); return; }
    const local = l.n === 'id' && l.var.addr === undefined && l.var.type.k !== 'ref';
    if (!op) {
      if (local && !want) { this.genAs(n.r, t); return this.emit('STL', t.code, l.var.off); }
      this.genAddr(l); this.genAs(n.r, t);
    } else {
      this.genAddr(l); this.emit('DUP'); this.emit('LOAD', t.code);
      const r = this.rv(n.r);
      if (isStr(t)) { this.genAs(n.r, t); this.emit('BIN', 0, STR); }
      else if (isPtr(t)) { this.genVal(n.r); this.emit('PADD', t.to.size, op === '-' ? -1 : 1); }
      else {
        const c = op === '<<' || op === '>>' ? promote(t) : common(t, r);
        this.conv(t, c); if (op === '<<' || op === '>>') this.genVal(n.r); else this.genAs(n.r, c);
        this.arith(op, c); this.conv(c, t);
      }
    }
    this.emit(want ? 'STOREK' : 'STORE', t.code);
  }
  genArg(n, t) { if (t.k === 'ref') this.genRef(n, t.to); else this.genAs(n, t); }
  // Aggancia un riferimento; i const T& accettano anche valori temporanei.
  genRef(n, to) {
    if (n.n !== 'list' && this.rank(n, ref(unconst(to))) >= 0 || (n.lv === true && same(this.ck(n), to))) return this.genAddr(n, true);
    if (!to.cst) this.fail(`Un riferimento deve agganciarsi a una variabile di tipo ${typeName(to)}`, n);
    if (n.n !== 'list') this.need(n, to);
    const v = { name: 'temporaneo', type: to, off: this.temp(to) };
    if (isAgg(to)) { this.emit('LEA', v.off); this.genAs(n, to); this.emit('COPYT', this.tix(to)); } else { this.genAs(n, to); this.emit('STL', to.code, v.off); }
    this.genVar(v, true);
  }
  genCall(n) {
    const f = n.fn;
    // Dove inizia il codice di ogni argomento: serve al "perché" per sapere quali letture riguardano quale parametro.
    const starts = f.params.map((p, i) => { const at = this.pc; this.genArg(n.args[i] || p.def, p.type); return at; });
    this.line = n.line; this.argStarts.set(this.emit('CALL', f.id), starts);
    if (isAgg(f.ret)) { const off = this.temp(f.ret); this.emit('LEA', off); this.emit('XCH'); this.emit('COPYT', this.tix(f.ret)); this.emit('LEA', off); }
  }
  genLib(n) {
    const name = n.lib, a = n.args, t = this.ck(n);
    if (MATH.includes(name)) { this.genAs(a[0], T.double); this.emit('MATH', MATH.indexOf(name)); return this.conv(T.double, t); }
    if (MATH2.includes(name)) { this.genAs(a[0], T.double); this.genAs(a[1], T.double); return this.emit('MATH', 100 + MATH2.indexOf(name)); }
    if (CTYPE.includes(name)) { this.genAs(a[0], T.int); return this.emit('CTYPE', CTYPE.indexOf(name)); }
    switch (name) {
      case 'abs': {
        this.genAs(a[0], t);
        if (isFloat(t)) return this.emit('MATH', MATH.indexOf('fabs'));
        this.emit('DUP'); this.push(t.code === I64 || t.code === U64 ? 0n : 0); this.emit('BIN', 7, t.code);
        const j = this.jump('JZ'); this.emit('NEG', t.code); this.patch(j); return;
      }
      case 'min': case 'max': this.genVal(a[0]); this.genVal(a[1]); return this.emit('MINMAX', +(name === 'max'), t.code);
      case 'swap': {
        const ty = this.ck(a[0]);
        if (isAgg(ty)) {
          const off = this.temp(ty), x = this.tix(ty);
          this.emit('LEA', off); this.genAddr(a[0]); this.emit('COPYT', x); this.genAddr(a[0]); this.genAddr(a[1]); this.emit('COPYT', x);
          this.genAddr(a[1]); this.emit('LEA', off); return this.emit('COPYT', x);
        }
        this.genVal(a[0]); this.genVal(a[1]);
        for (const x of [a[0], a[1]]) {
          if (x.lv === 'ch') { const b = x.alias || x; this.genObj(b.a); this.genVal(b.i); this.emit('ROT3'); this.emit('SSET'); }
          else { this.genAddr(x); this.emit('XCH'); this.emit('STORE', ty.code); }
        }
        return;
      }
      case 'rand': return this.emit('RAND');
      case 'srand': this.genVal(a[0]); return this.emit('SRAND');
      case 'time': return this.emit('TIME');
      case 'exit': this.genAs(a[0], T.int); return this.emit('EXIT');
      case 'system': return;
      case 'sort': case 'reverse': this.genVal(a[0]); this.genVal(a[1]); return name === 'sort' ? this.emit('SORT', this.tix(this.rv(a[0]).to), 0) : this.emit('REVERSE', this.tix(this.rv(a[0]).to));
      case 'fill': { const el = this.rv(a[0]).to; this.genVal(a[0]); this.genVal(a[1]); this.genAs(a[2], el); return this.emit('FILL', this.tix(el)); }
      case 'getline': this.genAddr(a[1]); return this.emit('GETLINE');
      case 'to_string': { const f = this.rv(a[0]), c = isFloat(f) ? f : promote(f); this.genAs(a[0], c); return this.emit('TOSTR', c.code); }
      case 'stoi': case 'stod': this.genAs(a[0], T.string); return this.emit('SOP', SOP.indexOf(name), 1);
      case 'strlen': this.genVal(a[0]); return this.emit('CSTR', 0);
      case 'strcpy': case 'strcat': case 'strcmp': this.genVal(a[0]); this.genVal(a[1]); return this.emit('CSTR', { strcpy: 1, strcat: 2, strcmp: 3 }[name]);
    }
    this.fail(`${name} si usa solo dentro cout <<`, n);
  }
  genRecv(n) { const m = n.f; if (m.arrow) { this.genVal(m.o); this.emit('CHKP', this.rv(m.o).to.size); } else this.genObj(m.o); }
  genMethod(n) {
    const m = n.m, a = n.args;
    if (n.on === 'cin') {
      if (m === 'clear') return this.emit('INCLR');
      if (m === 'get' || m === 'ignore') { if (a[0]) this.genVal(a[0]); else this.push(1); return this.emit('IGNORE'); }
      this.emit('INOK'); if (m !== 'good') this.emit('NOT'); return;
    }
    if (n.on === 'cout') { this.genAs(a[0], T.int); return this.emit('MANIP', { precision: 3, width: 2, fill: 4 }[m]); }
    if (n.on === 'str') {
      const mod = ['push_back', 'pop_back', 'append', 'clear', 'erase', 'insert'].includes(m);
      if (mod) this.genRecv(n); else if (n.f.arrow) { this.genRecv(n); this.emit('LOAD', STR); } else this.genVal(n.f.o);
      a.forEach((x, i) => {
        if (m === 'push_back') this.genAs(x, T.char);
        else if (m === 'append' || (m === 'insert' && i === 1) || ((m === 'find' || m === 'rfind') && i === 0)) this.genAs(x, T.string);
        else this.genAs(x, T.ulong);
      });
      return this.emit('SOP', SOP.indexOf(m), a.length + 1);
    }
    const t = n.vt, el = t.of; this.genRecv(n);
    switch (m) {
      case 'size': return this.emit('VSIZE');
      case 'empty': this.emit('VSIZE'); return this.emit('NOT');
      case 'push_back': this.genAs(a[0], el); return this.emit('VPUSH', this.tix(t));
      case 'pop_back': return this.emit('VPOP', el.size);
      case 'clear': return this.emit('VCLEAR');
      case 'resize': this.genVal(a[0]); if (a[1]) this.genAs(a[1], el); return this.emit('VRESIZE', this.tix(t), +!!a[1]);
      case 'begin': case 'end': return this.emit('VPTR', +(m === 'end'), el.size);
      case 'erase': this.genVal(a[0]); return this.emit('VERASE', this.tix(t));
      case 'insert': this.genVal(a[0]); this.genAs(a[1], el); return this.emit('VINSERT', this.tix(t));
    }
  }
  genNew(n) {
    const t = this.ck(n).to;
    if (n.count) this.genVal(n.count); else this.push(1);
    this.emit('NEW', this.tix(t), +!!n.count);
    if (n.count) {
      if (n.init) {
        const cnt = this.constVal(n.count); if (cnt === null) this.fail('Con una lista di valori iniziali la dimensione deve essere costante', n.count);
        this.emit('DUP'); this.initTop(this.mkArr(t, cnt), { ...n.init, n: 'list' }, 'list');
      }
      return;
    }
    if (n.init) { this.emit('DUP'); this.initTop(t, n.init, n.init.n === 'args' ? 'ctor' : 'list'); }
  }
  // Inizializza l'oggetto il cui indirizzo è in cima allo stack (e lo consuma).
  initTop(t, init, form) {
    const off = this.slot(8); this.emit('STL', PTR, off);
    this.initTo(t, () => this.emit('LDL', PTR, off), init, form, init);
  }

  // ---------- inizializzazione ----------
  zero(t, addr) { addr(); this.emit('ZERO', t.size); if (t.defs || t.deep) { addr(); this.emit('DEFINIT', this.tix(t)); } }
  initTo(t, addr, init, form, at) {
    const store = n => { addr(); this.genAs(n, t); this.emit('STORE', t.code); };
    if (isScalar(t)) {
      if (init.n === 'list' || init.n === 'args') {
        if (init.items.length > 1) this.fail(`Un ${typeName(t)} può contenere un solo valore`, init);
        if (!init.items.length) { addr(); this.push(isStr(t) ? '' : t.code === I64 || t.code === U64 ? 0n : 0); this.emit('STORE', t.code); return; }
        init = init.items[0];
        if (form === 'list' && isInt(t) && init.n !== 'list' && isFloat(this.ck(init))) this.fail(`Tra graffe un ${typeName(this.ck(init))} non può diventare ${typeName(t)}: perderebbe i decimali`, init);
      }
      if (init.n !== 'list') this.need(init, t);
      return store(init);
    }
    if (t.k === 'arr') {
      if (isCharArr(t) && init.n === 'str') {
        if (init.v.length + 1 > t.n) this.fail(`"${init.v}" ha bisogno di ${init.v.length + 1} char, ma l'array ne ha ${t.n}`, init, 'Un posto in più serve per il terminatore \\0.');
        this.zero(t, addr);
        [...init.v].forEach((c, i) => { addr(); if (i) this.emit('ADDK', i); this.push(c.charCodeAt(0) << 24 >> 24); this.emit('STORE', CHAR); });
        return;
      }
      if (init.n !== 'list') this.fail('Un array si inizializza con una lista tra graffe', init, 'Ad esempio: int v[3] = {1, 2, 3};');
      this.zero(t, addr);
      // Liste "piatte" per le matrici: int m[2][2] = {1, 2, 3, 4};
      let items = init.items;
      if (t.of.k === 'arr' && items.length && items.every(x => x.n !== 'list' && x.n !== 'str')) {
        const leaf = t.of.size / this.leaf(t.of).size, g = [];
        for (let i = 0; i < items.length; i += leaf) g.push({ ...init, items: items.slice(i, i + leaf) });
        items = g;
      }
      if (items.length > t.n) this.fail(`L'array ha ${t.n} elementi, ma hai scritto ${items.length} valori`, init);
      items.forEach((x, i) => this.initTo(t.of, () => { addr(); if (i) this.emit('ADDK', i * t.of.size); }, x, 'list', x));
      return;
    }
    if (t.k === 'struct') {
      if (init.n === 'list') {
        this.zero(t, addr);
        if (init.items.length > t.fields.length) this.fail(`${t.name} ha ${t.fields.length} campi, ma hai scritto ${init.items.length} valori`, init);
        init.items.forEach((x, i) => { const f = t.fields[i]; this.initTo(f.type, () => { addr(); if (f.off) this.emit('ADDK', f.off); }, x, 'list', x); });
        return;
      }
      if (init.n === 'args') { if (!init.items.length) return this.zero(t, addr); if (init.items.length > 1) this.fail(`${t.name} non ha un costruttore`, init, 'Usa le graffe: {valore1, valore2}.'); init = init.items[0]; }
      this.need(init, t); addr(); this.genVal(init); return this.emit('COPYT', this.tix(t));
    }
    if (t.k === 'vec') {
      if (init.n === 'list') {
        this.zero(t, addr);
        for (const x of init.items) { if (x.n !== 'list') this.need(x, t.of); addr(); this.genAs(x, t.of); this.emit('VPUSH', this.tix(t)); }
        return;
      }
      if (init.n === 'args') {
        const a = init.items;
        if (a.length === 1 && this.ck(a[0]).k === 'vec') init = a[0];
        else {
          if (a.length > 2 || (a[0] && !isInt(this.rv(a[0])))) this.fail('Un vector si crea con vector<T> v(quanti) oppure v(quanti, valore)', init);
          this.zero(t, addr);
          if (a.length) { if (a[1]) this.need(a[1], t.of); addr(); this.genVal(a[0]); if (a[1]) this.genAs(a[1], t.of); this.emit('VRESIZE', this.tix(t), +!!a[1]); }
          return;
        }
      }
      if (isInt(this.rv(init))) this.fail('Un vector non si crea da un numero con =', init, 'Usa le parentesi: vector<int> v(10);');
      this.need(init, t); addr(); this.genVal(init); return this.emit('COPYT', this.tix(t));
    }
    this.fail(`Non si può creare una variabile di tipo ${typeName(t)}`, at);
  }
  leaf(t) { while (t.k === 'arr') t = t.of; return t; }

  // ---------- dichiarazioni ----------
  varType(d) {
    if (d.type.tk === 'auto' || (d.type.tk === 'ref' && d.type.of.tk === 'auto') || (d.type.tk === 'ptr' && d.type.of.tk === 'auto')) {
      if (!d.init || d.form === 'list') this.fail('auto ha bisogno di un valore iniziale da cui ricavare il tipo', d);
      const e = d.form === 'ctor' ? d.init.items[0] : d.init, t = d.type.tk === 'ref' ? this.ck(e) : this.rv(e);
      if (d.type.tk === 'ref') return ref(d.type.of.cst ? constOf(t) : t);
      if (t.k === 'void') this.fail('Questa funzione non restituisce nessun valore', e);
      return d.type.cst ? constOf(t) : t;
    }
    let t = this.type(d.type);
    if (t.k === 'arr' && t.n < 0) {
      if (d.init?.n === 'list') {
        const per = t.of.k === 'arr' && d.init.items.every(x => x.n !== 'list' && x.n !== 'str') ? t.of.size / this.leaf(t.of).size : 1;
        t = this.mkArr(t.of, Math.ceil(d.init.items.length / per));
      } else if (d.init?.n === 'str') t = this.mkArr(t.of, d.init.v.length + 1);
      else this.fail(`Quanto è grande l'array "${d.name}"?`, d, 'Scrivi la dimensione tra le quadre, oppure i valori tra graffe.');
      if (!t.n) this.fail('Un array non può avere 0 elementi', d);
    }
    if (t.k === 'void') this.fail('Una variabile non può essere void', d);
    return t;
  }
  local(d) {
    const t = this.varType(d);
    if (this.fn && this.fn.params.some(p => p.name === d.name) && this.scope === this.fn.bodyScope) this.fail(`"${d.name}" è già il nome di un parametro`, d.at);
    const v = { name: d.name, type: t, off: this.slot(t.size, t.align), line: d.line };
    const e = d.form === 'ctor' && d.init.items.length === 1 ? d.init.items[0] : d.init;
    if (t.k === 'ref') {
      if (!d.init) this.fail(`Il riferimento "${d.name}" deve agganciarsi subito a una variabile`, d);
      if (e.n !== 'list') this.ck(e);
      this.genRef(e, t.to); this.emit('STL', PTR, v.off); this.declare(d.name, v, d.at);
    } else {
      if (t.cst && !d.init) this.fail(`La costante "${d.name}" ha bisogno di un valore`, d);
      const lea = () => this.emit('LEA', v.off);
      if (d.init) {
        if (isScalar(t) && e.n !== 'list' && d.form !== 'list') { this.need(e, t); if (t.cst && isNum(t)) v.constVal = this.fold(e, t); this.genAs(e, t); this.emit('STL', t.code, v.off); }
        else this.initTo(t, lea, d.init, d.form, d);
        this.declare(d.name, v, d.at);
      } else {
        this.declare(d.name, v, d.at);
        this.emit('UNINIT', v.off, t.size);
        if (t.defs || t.deep || isStr(t)) { lea(); this.emit('DEFINIT', this.tix(t)); }
      }
    }
    v.from = this.pc; v.to = Infinity; this.fn.vars.push(v); this.scope.vars.push(v);
  }
  fold(e, t) { const c = this.constVal(e); return c === null ? undefined : isInt(t) ? (Number.isSafeInteger(Math.trunc(c)) ? Math.trunc(c) : undefined) : c; }
  global(d) {
    const t = this.varType(d);
    if (t.k === 'ref') this.fail('I riferimenti globali non sono supportati', d);
    this.gtop = alignTo(this.gtop, Math.max(8, t.align));
    const v = { name: d.name, type: t, addr: this.gtop, line: d.line };
    this.gtop += t.size; this.globals.push(v); v.gid = this.globals.length;
    if (this.byName.has(d.name)) this.fail(`"${d.name}" è già il nome di una funzione`, d.at);
    const lea = () => this.emit('LEAG', v.addr);
    if (d.init) {
      this.stepAt(d);
      const e = d.form === 'ctor' && d.init.items.length === 1 ? d.init.items[0] : d.init;
      if (isScalar(t) && e.n !== 'list' && t.cst && isNum(t)) { this.need(e, t); v.constVal = this.fold(e, t); }
      this.initTo(t, lea, d.init, d.form, d);
    } else {
      if (t.cst) this.fail(`La costante "${d.name}" ha bisogno di un valore`, d);
      if (t.defs) { lea(); this.emit('DEFINIT', this.tix(t)); }
    }
    this.declare(d.name, v, d.at);
  }
  struct(d) {
    if (this.structs.has(d.name)) this.fail(`La struct "${d.name}" esiste già`, d.at);
    const t = { k: 'struct', name: d.name, fields: [], size: 0, align: 1, incomplete: true };
    this.structs.set(d.name, t);
    let off = 0;
    for (const f of d.fields) {
      let probe = f.type; while (probe.tk === 'ptr' || probe.tk === 'vec') probe = probe.of;
      this.allowIncomplete = f.type.tk === 'ptr' || f.type.tk === 'vec';
      const ft = this.type(f.type); this.allowIncomplete = false;
      if (ft.k === 'ref') this.fail('I riferimenti dentro le struct non sono supportati', f);
      if (!ft.size) this.fail(`Il campo "${f.name}" ha bisogno di una dimensione`, f);
      if (t.fields.some(x => x.name === f.name)) this.fail(`Il campo "${f.name}" è ripetuto`, f);
      const fd = { name: f.name, type: ft, off: alignTo(off, ft.align) };
      if (f.init) {
        const e = f.init.n === 'list' ? f.init.items[0] : f.init;
        if (!isScalar(ft)) this.fail('Il valore predefinito di questo campo non è supportato', f);
        if (isStr(ft)) { if (e?.n !== 'str') this.fail('Il valore predefinito deve essere un testo', f); fd.def = e.v; }
        else if (isPtr(ft)) { if (e.n !== 'null' && e.name !== 'NULL') this.fail('Il valore predefinito di un puntatore può essere solo nullptr', f); fd.def = 0; }
        else { const c = e ? this.constVal(e) : 0; if (c === null) this.fail('Il valore predefinito deve essere una costante', f); fd.def = ft.code === I64 || ft.code === U64 ? BigInt(Math.trunc(c)) : isInt(ft) ? Math.trunc(c) : c; }
      }
      if (fd.def !== undefined || ft.defs || isStr(ft)) t.defs = true;
      if (ft.deep) t.deep = true;
      off = fd.off + ft.size; t.align = Math.max(t.align, ft.align); t.fields.push(fd);
    }
    t.size = Math.max(alignTo(off, t.align), 1); t.incomplete = false;
  }
  enumDecl(d) {
    if (d.name) this.structs.set(d.name, T.int);
    let v = 0;
    for (const i of d.items) {
      if (i.val) { v = this.constVal(i.val); if (v === null) this.fail('Il valore deve essere costante', i.val); }
      this.declare(i.name, { name: i.name, enumVal: v }, i.at); v++;
    }
  }

  // ---------- istruzioni ----------
  stmt(s) {
    switch (s.n) {
      case 'empty': return;
      case 'block': this.open(); s.body.forEach(x => this.stmt(x)); return this.close();
      case 'decl': for (const d of s.vars) { this.stepAt(d); this.local(d); } return;
      case 'struct': return this.struct(s);
      case 'enum': return this.enumDecl(s);
      case 'typedef': this.structs.set(s.name, this.type(s.type)); return;
      case 'expr': {
        this.stepAt(s); const t = this.ck(s.e);
        if (s.e.n === 'bin' && !['ostream', 'istream'].includes(t.k)) this.warn(s.e.op === '==' ? 'Questo confronto non ha nessun effetto' : 'Il risultato di questo calcolo va perso', s.e, s.e.op === '==' ? 'Per assegnare si usa un solo =' : undefined);
        if (t.k === 'manip') this.fail('Da solo non fa niente: va dentro cout <<', s.e);
        return this.genVoid(s.e);
      }
      case 'if': {
        if (s.emptyAt) this.warn("Il punto e virgola dopo l'if lo rende vuoto", s.emptyAt, 'Il blocco sotto viene eseguito sempre. Togli il ;');
        this.stepAt({ ...s, end: s.c.end + 1 }, 'cond'); this.ckCond(s.c); this.genCond(s.c);
        const e = this.jump('JZ'); this.inner(s.a);
        if (!s.b) return this.patch(e);
        const x = this.jump('JMP'); this.patch(e); this.inner(s.b); return this.patch(x);
      }
      case 'while': {
        if (s.emptyAt) this.warn('Il punto e virgola dopo il while è il suo corpo', s.emptyAt, 'Così il ciclo gira a vuoto, spesso per sempre. Togli il ;');
        const top = this.pc; this.stepAt({ ...s, end: s.c.end + 1 }, 'cond'); this.ckCond(s.c); this.genCond(s.c);
        const e = this.jump('JZ'), L = this.loop(s.body);
        L.conts.forEach(j => { this.code[j] = this.pc; }); this.scopeAfter(L); this.emit('JMP', top);
        this.patch(e); L.breaks.forEach(j => this.patch(j)); return this.scopeAfter(L);
      }
      case 'do': {
        const top = this.pc, L = this.loop(s.body);
        L.conts.forEach(j => this.patch(j)); this.scopeAfter(L);
        this.stepAt(s.c, 'cond'); this.ckCond(s.c); this.genCond(s.c); this.emit('JNZ', top);
        L.breaks.forEach(j => this.patch(j)); return this.scopeAfter(L);
      }
      case 'for': {
        if (s.emptyAt) this.warn('Il punto e virgola dopo il for è il suo corpo', s.emptyAt, 'Il blocco sotto viene eseguito una volta sola. Togli il ;');
        this.open(); if (s.init) this.stmt(s.init);
        const top = this.pc; let e = null;
        if (s.c) { this.stepAt(s.c, 'cond'); this.ckCond(s.c); this.genCond(s.c); e = this.jump('JZ'); }
        const L = this.loop(s.body);
        L.conts.forEach(j => this.patch(j)); this.scopeAfter(L);
        if (s.inc) { this.stepAt(s.inc, 'inc'); this.ck(s.inc); this.genVoid(s.inc); }
        this.emit('JMP', top); if (e !== null) this.patch(e);
        L.breaks.forEach(j => this.patch(j)); this.scopeAfter(L); return this.close();
      }
      case 'range': return this.range(s);
      case 'switch': {
        this.stepAt({ ...s, end: s.v.end + 1 }, 'cond');
        const t = this.rv(s.v); if (!isInt(t)) this.fail(`switch funziona solo con interi e char, non con ${typeName(t)}`, s.v, 'Usa una serie di if / else if.');
        const pt = promote(t); this.open();
        const off = this.slot(8); this.genAs(s.v, pt); this.emit('STL', pt.code, off);
        const seen = new Set(), js = []; let def = null;
        for (const c of s.cases) {
          if (!c.e) { if (def) this.fail('Ci sono due default', c); def = c; js.push(null); continue; }
          this.ck(c.e); const v = this.constVal(c.e); if (v === null) this.fail('Il valore di un case deve essere una costante', c.e);
          if (seen.has(v)) this.fail('Questo case compare due volte', c.e); seen.add(v);
          this.emit('LDL', pt.code, off); this.push(pt.code === I64 || pt.code === U64 ? BigInt(v) : v); this.emit('BIN', 5, pt.code); js.push(this.jump('JNZ'));
        }
        const out = this.jump('JMP'), L = { breaks: [], top: this.fn.top, own: this.fn.own }; this.fn.loops.push(L);
        s.cases.forEach((c, i) => { if (js[i] !== null) this.patch(js[i]); else this.code[out] = this.pc; c.body.forEach(x => this.stmt(x)); });
        this.fn.loops.pop(); if (!def) this.patch(out);
        L.breaks.forEach(j => this.patch(j)); this.scopeAfter(L); return this.close();
      }
      case 'break': case 'continue': {
        const L = s.n === 'break' ? this.fn.loops.at(-1) : this.fn.loops.findLast(l => l.conts);
        if (!L) this.fail(`${s.n} ha senso solo dentro un ciclo${s.n === 'break' ? ' o uno switch' : ''}`, s);
        this.stepAt(s); L[s.n === 'break' ? 'breaks' : 'conts'].push(this.jump('JMP')); return;
      }
      case 'return': {
        this.stepAt(s, 'return'); const r = this.fn.ret;
        if (!s.e) { if (r.k !== 'void') this.fail(`La funzione deve restituire un ${typeName(r)}`, s, 'Scrivi un valore dopo return.'); return this.emit('RET', 0); }
        if (s.e.n !== 'list') this.ck(s.e);
        if (r.k === 'void') this.fail('Una funzione void non restituisce valori', s, 'Cambia il tipo della funzione, oppure scrivi solo return;');
        if (r.k === 'ref') { if (s.e.lv !== true) this.fail('Una funzione che restituisce un riferimento vuole una variabile', s.e); this.genRef(s.e, r.to); }
        else { if (s.e.n !== 'list') this.need(s.e, r); this.genAs(s.e, r); }
        this.line = s.line; return this.emit('RET', 1);
      }
      case 'func': case 'proto': this.fail('Non puoi definire una funzione dentro un\'altra', s, 'Controlla che la funzione sopra sia chiusa con }.');
    }
    throw new Error('stmt? ' + s.n);
  }
  inner(s) { if (s.n === 'block') return this.stmt(s); this.open(); this.stmt(s); this.close(); }
  loop(body) {
    const L = { breaks: [], conts: [], top: this.fn.top, own: this.fn.own };
    this.fn.loops.push(L); this.inner(body); this.fn.loops.pop(); return L;
  }
  scopeAfter(L) { if (this.fn.own !== L.own) this.emit('SCOPE', L.top); }
  range(s) {
    this.open(); const t = this.ck(s.range), head = { ...s, end: s.range.end + 1 };
    const el = t.k === 'arr' || t.k === 'vec' ? (t.cst ? constOf(t.of) : t.of) : isStr(t) ? T.char : null;
    if (!el) this.fail(isPtr(t) ? 'Dentro una funzione un array ricevuto come parametro non sa quanto è lungo' : `Non si può scorrere un ${typeName(t)}`, s.range, isPtr(t) ? 'Usa un for con indice e passa anche la dimensione.' : undefined);
    const isAuto = s.type.tk === 'auto' || (s.type.tk === 'ref' && s.type.of.tk === 'auto');
    const vt = isAuto ? (s.type.tk === 'ref' ? ref(s.type.of.cst ? constOf(el) : el) : s.type.cst ? constOf(el) : unconst(el)) : this.type(s.type);
    const item = { n: 'raw', line: s.at.line, start: s.at.start, end: s.at.end, ty: el, lv: true };
    const p = this.slot(8), e = this.slot(8);
    this.stepAt(head);
    if (isStr(t)) {
      if (vt.k === 'ref' && !vt.to.cst) this.fail('Scorrere una string per riferimento non è supportato', s.at, 'Usa un for con indice: s[i].');
      const copy = this.slot(32); this.genVal(s.range); this.emit('STL', STR, copy); this.push(0); this.emit('STL', INT, p);
      item.load = () => { this.emit('LDL', STR, copy); this.emit('LDL', INT, p); this.emit('SGET'); };
      item.more = () => { this.emit('LDL', INT, p); this.emit('LDL', STR, copy); this.emit('SOP', 0, 1); this.emit('CONV', U64, INT); this.emit('LTI'); };
      item.next = () => this.emit('INCL', p, 1);
    } else {
      if (t.k === 'arr') { this.genAddr(s.range, true); this.emit('DUP'); this.emit('ADDK', t.size); } else { this.genObj(s.range); this.emit('DUP'); this.emit('VPTR', 0, 0); this.emit('XCH'); this.emit('VPTR', 1, el.size); }
      this.emit('STL', PTR, e); this.emit('STL', PTR, p);
      item.addr = () => { this.emit('LDL', PTR, p); this.emit('CHKP', el.size); };
      item.load = () => { item.addr(); if (isScalar(el)) this.emit('LOAD', el.code); };
      item.more = () => { this.emit('LDL', PTR, p); this.emit('LDL', PTR, e); this.emit('BIN', 6, PTR); };
      item.next = () => { this.emit('LEA', p); this.emit('INC', PTR, el.size, 0); };
    }
    const v = { name: s.name, type: vt, off: this.slot(vt.size, vt.align), line: s.line };
    const top = this.pc; item.more(); const x = this.jump('JZ');
    this.stepAt(head, 'cond');
    if (vt.k === 'ref') {
      if (item.addr) { if (!same(vt.to, el) || (el.cst && !vt.to.cst)) this.fail(`Gli elementi sono di tipo ${typeName(el)}`, s.at); item.addr(); }
      else { const c = this.slot(8), tv = { name: s.name, type: T.char, off: c }; item.load(); this.emit('STL', CHAR, c); this.genVar(tv, true); }
      this.emit('STL', PTR, v.off);
    } else if (isScalar(vt)) {
      if (!(isNum(vt) && isNum(el)) && !same(unconst(vt), unconst(el))) this.fail(`Gli elementi sono di tipo ${typeName(el)}, non ${typeName(vt)}`, s.at);
      item.load(); if (isNum(vt)) this.conv(el, vt); this.emit('STL', vt.code, v.off);
    } else {
      if (!same(vt, el)) this.fail(`Gli elementi sono di tipo ${typeName(el)}, non ${typeName(vt)}`, s.at);
      this.emit('LEA', v.off); item.load(); this.emit('COPYT', this.tix(vt));
    }
    v.from = this.pc; v.to = Infinity; this.declare(s.name, v, s.at); this.fn.vars.push(v); this.scope.vars.push(v);
    const L = this.loop(s.body);
    L.conts.forEach(j => this.patch(j)); this.scopeAfter(L); item.next(); this.emit('JMP', top);
    this.patch(x); L.breaks.forEach(j => this.patch(j)); this.scopeAfter(L); this.close();
  }

  // ---------- funzioni ----------
  params(d) {
    return d.params.map(p => {
      let t = this.type(p.type), was = null;
      if (t.k === 'arr') { was = t; t = ptr(t.of); }
      if (t.k === 'void') this.fail('Un parametro non può essere void', p);
      if (p.def) this.need(p.def, t);
      return { name: p.name, type: t, was, def: p.def, at: p.at, line: p.line };
    });
  }
  func(d, isDef) {
    const params = this.params(d), ret = this.type(d.ret);
    if (ret.k === 'arr') this.fail('Una funzione non può restituire un array', d);
    if (this.scope.map.has(d.name)) this.fail(`"${d.name}" è già il nome di una variabile`, d.at);
    const list = this.byName.get(d.name) || []; this.byName.set(d.name, list);
    let f = list.find(x => x.params.length === params.length && x.params.every((p, i) => same(p.type, params[i].type)));
    if (f) {
      if (!same(f.ret, ret)) this.fail(`"${d.name}" era stata dichiarata con un tipo diverso`, d.at, `Prima era: ${this.sig(f)}`);
      if (isDef && f.addr !== undefined) this.fail(`La funzione "${d.name}" è definita due volte`, d.at);
      if (isDef) params.forEach((p, i) => { p.def ||= f.params[i].def; });
      f.params = params;
    } else {
      f = { name: d.name, params, ret, id: this.funcs.length, line: d.line };
      this.funcs.push(f); list.push(f);
    }
    if (!isDef) return;
    Object.assign(f, { top: 0, frame: 0, own: 0, vars: [], loops: [], indexers: [], line: d.line });
    if (d.name === 'main' && ret.code !== INT) this.fail('main deve restituire un int', d.at, 'Scrivi int main().');
    const skip = this.jump('JMP'); f.addr = this.pc; this.fn = f;
    this.open(); f.bodyScope = null;
    for (const p of f.params) {
      p.off = this.slot(p.type.size, p.type.align);
      if (!p.name) continue;
      p.from = f.addr; p.to = Infinity; p.param = true; this.declare(p.name, p, p.at); f.vars.push(p);
    }
    this.open(); f.bodyScope = this.scope; d.body.body.forEach(s => this.stmt(s));
    if (ret.k === 'void' || d.name === 'main') {
      this.stepAt(d.body.close, 'close'); this.line = d.body.close.line;
      if (d.name === 'main') { this.push(0); this.emit('RET', 1); } else this.emit('RET', 0);
    } else { this.line = d.body.close.line; this.emit('NORET'); }
    this.close(); this.close(); f.end = this.pc;
    f.frame = alignTo(f.frame, 16) + 16; this.fn = null; this.patch(skip);
  }

  compile() {
    const init = { name: null, params: [], top: 0, frame: 0, own: 0, vars: [], loops: [], indexers: [] };
    for (const d of this.ast.decls) {
      this.line = d.line;
      if (d.n === 'func' || d.n === 'proto') this.func(d, d.n === 'func');
      else {
        this.fn = init;
        if (d.n === 'decl') d.vars.forEach(v => this.global(v));
        else if (d.n === 'struct') this.struct(d); else if (d.n === 'enum') this.enumDecl(d); else if (d.n === 'typedef') this.structs.set(d.name, this.type(d.type));
        this.fn = null;
      }
    }
    const main = this.byName.get('main')?.[0];
    if (!main || main.addr === undefined) {
      const near = [...this.byName.keys()].find(k => distance(k.toLowerCase(), 'main') <= 2);
      this.fail('Manca la funzione main', this.funcs[0] ? { line: this.funcs[0].line, start: 0, end: 1 } : null, near ? `Hai scritto "${near}": forse volevi main?` : 'Ogni programma parte da int main() { ... }');
    }
    if (main.params.length) this.fail('main con parametri non è supportato', { line: main.line });
    for (const f of this.funcs) if (f.addr === undefined && f.used) this.fail(`La funzione "${f.name}" è dichiarata ma non definita`, f.used, 'C\'è il prototipo, ma manca il corpo tra graffe.');
    this.emit('CALL', main.id); this.emit('POP'); this.emit('HALT');
    return {
      code: this.code, lines: this.lines, consts: this.consts, types: this.types, steps: this.steps, funcs: this.funcs, entry: 0,
      globals: this.globals, data: this.data, globalSize: this.gtop - GLOBALS, initFrame: init.frame, structs: this.structs, argStarts: this.argStarts, warnings: this.warnings,
    };
  }
}
const ZERO = n => ({ n: 'num', v: 0n, f: false, suf: '', dec: true, line: n.line, start: n.start, end: n.end });
const LAST = (n, o) => {
  const at = { line: n.line, start: n.start, end: n.end };
  return { n: 'bin', op: '-', ...at, a: { n: 'call', ...at, f: { n: 'member', ...at, at, o, name: 'size' }, args: [] }, b: { ...ZERO(n), v: 1n } };
};

export function compile(source) { return new Compiler(parse(lex(source))).compile(); }
