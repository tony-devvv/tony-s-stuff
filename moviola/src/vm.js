// La macchina virtuale.
//
// L'idea che regge tutto: la VM è deterministica (input, rand() e time() sono
// fissati), quindi non serve salvare ogni istante. Bastano dei fotogrammi chiave
// ogni tanto: per andare a un istante qualunque si ripristina il fotogramma
// precedente e si ri-esegue il breve tratto che manca.
//
// "tick" conta le istruzioni eseguite. Finché tick < maxTick stiamo rivivendo il
// passato e i registri (passi, scritture, chiamate, uscita) non vanno riscritti.
import { OP, ARITY, MATH, MATH2, CTYPE, SOP } from './ops.js';
import { BOOL, CHAR, UCHAR, SHORT, USHORT, INT, UINT, I64, U64, FLOAT, DOUBLE, STR, PTR } from './types.js';
import { fixed, scientific, general } from './format.js';

export const GLOBALS = 4096;           // sotto c'è la "pagina zero": mai indirizzabile
const STACK_SIZE = 1 << 20;            // 1 MB, come su Windows
const MAX_MEM = 1 << 27;
const HI = 4294967296;                 // un puntatore è allocazione * 2^32 + indirizzo
export const RAW = 255;                // scrittura di un blocco, non di uno scalare
export const addrOf = p => p % HI;
const allocOf = p => Math.floor(p / HI);

export class VMError extends Error {
  constructor(msg, hint) { super(msg); this.hint = hint; }
}

class Log {
  constructor(A, n = 4096) { this.A = A; this.a = new A(n); this.length = 0; }
  push(v) {
    if (this.length === this.a.length) { const b = new this.A(this.length * 2); b.set(this.a); this.a = b; }
    this.a[this.length++] = v;
  }
}

const FMT = { prec: 6, mode: '', w: 0, fill: ' ', left: false, alpha: false, base: 10, point: false };
const align = (n, a) => Math.ceil(n / a) * a;

export class VM {
  constructor(prog, { input = '', maxSteps = 3e6, maxTicks = 8e7, now = Date.now() } = {}) {
    this.prog = prog;
    this.code = Int32Array.from(prog.code);
    this.maxSteps = maxSteps; this.maxTicks = maxTicks;
    this.now = BigInt(Math.floor(now / 1000));
    this.stackBase = align(GLOBALS + prog.globalSize, 16);
    this.stackEnd = this.stackBase + STACK_SIZE;
    this.heapBase = align(this.stackEnd, 4096);
    this.resize(align(this.heapBase + (1 << 18), 1 << 16));

    this.strs = ['']; this.strIds = new Map([['', 0]]);
    this.input = input; this.eof = false;
    this.out = ''; this.echo = [];
    this.diags = []; this.diagKeys = new Set();
    this.steps = { tick: new Log(Uint32Array), info: new Log(Uint16Array), depth: new Log(Uint16Array), call: new Log(Uint32Array) };
    this.writes = {
      tick: new Log(Uint32Array), step: new Log(Uint32Array), addr: new Log(Uint32Array), size: new Log(Uint32Array),
      code: new Log(Uint8Array), val: new Log(Float64Array), pc: new Log(Uint32Array), depth: new Log(Uint16Array),
    };
    this.calls = { fn: new Log(Uint16Array), start: new Log(Uint32Array), end: new Log(Uint32Array), depth: new Log(Uint16Array), parent: new Log(Int32Array), args: [], ret: [] };
    // { base, size, kind, name, line, died, arr }. "died" è il primo tick in cui il blocco
    // non esiste più: così rivivere la stessa delete non sembra una doppia delete.
    this.allocs = [null];
    this.maxTick = 0; this.status = 'running'; this.error = null; this.trace = null;

    this.pc = prog.entry; this.fp = this.stackBase; this.sp = align(this.stackBase + prog.initFrame, 16); this.hp = this.heapBase;
    this.tick = 0; this.step = 0; this.st = []; this.frames = []; this.salloc = [];
    this.nalloc = 1; this.ncalls = 0; this.inPos = 0; this.inFail = false; this.outLen = 0;
    this.fmt = FMT; this.seed = 1;
    for (const g of prog.globals) this.allocs[this.nalloc++] = { base: g.addr, size: g.type.size, kind: 'global', name: g.name, died: Infinity };
    for (const d of prog.data) {
      for (let i = 0; i < d.bytes.length; i++) this.I8[d.addr + i] = d.bytes[i];
      this.init.fill(1, d.addr, d.addr + d.bytes.length);
    }
    for (const g of prog.globals) if (!g.literal) this.init.fill(1, g.addr, g.addr + g.type.size); // le globali partono da zero
    this.snaps = []; this.snapEvery = 8192; this.snapBytes = 0;
    this.snapshot();
  }

  resize(n) {
    const old = this.U8, oi = this.init, b = new ArrayBuffer(n);
    this.U8 = new Uint8Array(b); this.I8 = new Int8Array(b); this.I16 = new Int16Array(b); this.U16 = new Uint16Array(b);
    this.I32 = new Int32Array(b); this.U32 = new Uint32Array(b); this.B64 = new BigInt64Array(b); this.BU64 = new BigUint64Array(b);
    this.F32 = new Float32Array(b); this.F64 = new Float64Array(b);
    this.init = new Uint8Array(n);
    if (old) { this.U8.set(old); this.init.set(oi); }
  }

  // ---------- fotogrammi chiave ----------
  snapshot() {
    const lo = [this.U8.slice(GLOBALS, this.sp), this.init.slice(GLOBALS, this.sp)];
    const hi = [this.U8.slice(this.heapBase, this.hp), this.init.slice(this.heapBase, this.hp)];
    const s = {
      lo, hi, bytes: 2 * (lo[0].length + hi[0].length) + 256, st: this.st.slice(), frames: this.frames.slice(), salloc: this.salloc.slice(),
    };
    for (const k of SCALARS) s[k] = this[k];
    this.snaps.push(s); this.snapBytes += s.bytes;
    if (this.snaps.length > 600 || this.snapBytes > 9e7) {
      this.snaps = this.snaps.filter((_, i) => i % 2 === 0);
      this.snapBytes = this.snaps.reduce((a, x) => a + x.bytes, 0);
      this.snapEvery *= 2;
    }
  }
  restore(s) {
    this.U8.set(s.lo[0], GLOBALS); this.init.set(s.lo[1], GLOBALS);
    this.U8.set(s.hi[0], this.heapBase); this.init.set(s.hi[1], this.heapBase);
    // La memoria nuova deve risultare vergine come la prima volta.
    this.U8.fill(0, s.hp, Math.max(s.hp, this.hp)); this.init.fill(0, s.hp, Math.max(s.hp, this.hp));
    this.st = s.st.slice(); this.frames = s.frames.slice(); this.salloc = s.salloc.slice();
    for (const k of SCALARS) this[k] = s[k];
  }
  seekTick(t) {
    t = Math.min(t, this.maxTick);
    let lo = 0, hi = this.snaps.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.snaps[m].tick <= t) lo = m; else hi = m - 1; }
    const s = this.snaps[lo];
    if (t < this.tick || s.tick > this.tick) this.restore(s);
    this.exec(t);
  }
  get stepCount() { return this.steps.tick.length; }
  // Passo k = la situazione un attimo prima di eseguire l'istruzione k.
  seekStep(k) { this.seekTick(k >= this.stepCount ? this.maxTick : this.steps.tick.a[k]); }

  // Porta avanti la registrazione di al massimo n istruzioni.
  record(n = 2e6) {
    if (this.status !== 'running' && this.status !== 'input') return this.status;
    if (this.tick < this.maxTick) this.seekTick(this.maxTick);
    this.status = 'running';
    try { this.exec(Math.min(this.tick + n, this.maxTicks)); } catch (e) {
      if (!(e instanceof VMError)) throw e;
      this.status = 'error'; this.error = { message: e.message, hint: e.hint, info: this.lastInfo(), pc: this.pc };
    }
    this.maxTick = this.tick;
    if (this.status === 'running' && this.tick >= this.maxTicks) this.status = 'limit';
    if (this.status !== 'running' && this.status !== 'input') {
      const end = this.stepCount;
      for (const f of this.frames) this.calls.end.a[f.call] = end;
      if (this.status === 'done') this.leaks();
    }
    return this.status;
  }
  lastInfo() { return this.stepCount ? this.prog.steps[this.steps.info.a[this.stepCount - 1]] : null; }
  feed(text) { this.input += text; }
  leaks() {
    const l = this.allocs.filter(a => a && a.kind === 'heap' && a.died === Infinity);
    if (l.length) {
      const bytes = l.reduce((s, a) => s + a.size, 0);
      this.diags.push({ kind: 'leak', line: l[0].line, step: this.stepCount, msg: `Memoria mai liberata: ${bytes} byte in ${l.length} ${l.length === 1 ? 'blocco' : 'blocchi'}`, hint: 'A ogni new deve corrispondere un delete.' });
    }
  }

  // ---------- registri ----------
  diag(kind, msg, hint) {
    if (this.tick < this.maxTick) return;
    const line = this.prog.lines[this.pc], key = kind + line + msg;
    if (this.diagKeys.has(key)) return;
    this.diagKeys.add(key);
    this.diags.push({ kind, line, step: this.stepCount - 1, msg, hint });
  }
  rec(addr, size, code, val) {
    if (this.tick < this.maxTick) return;
    const w = this.writes;
    if (w.tick.length >= 6e6) return;
    w.tick.push(this.tick); w.step.push(Math.max(0, this.stepCount - 1)); w.addr.push(addr); w.size.push(size);
    w.code.push(code); w.val.push(val); w.pc.push(this.pc); w.depth.push(this.frames.length);
  }

  // ---------- memoria ----------
  intern(s) {
    let i = this.strIds.get(s);
    if (i === undefined) { i = this.strs.length; this.strs.push(s); this.strIds.set(s, i); }
    return i;
  }
  peek(code, a) {
    switch (code) {
      case INT: return this.I32[a >> 2];
      case BOOL: return this.U8[a] ? 1 : 0;
      case CHAR: return this.I8[a];
      case UCHAR: return this.U8[a];
      case SHORT: return this.I16[a >> 1];
      case USHORT: return this.U16[a >> 1];
      case UINT: return this.U32[a >> 2];
      case I64: return this.B64[a >> 3];
      case U64: return this.BU64[a >> 3];
      case FLOAT: return this.F32[a >> 2];
      case DOUBLE: case PTR: return this.F64[a >> 3];
      case STR: return this.strs[this.U32[a >> 2]];
    }
  }
  load(code, p) {
    const a = p >= HI ? p % HI : p;
    if (!this.init[a] && code !== STR) this.uninit(a);
    const v = this.peek(code, a);
    if (this.trace) this.trace.push({ addr: a, code, val: v, depth: this.frames.length, name: this.trace.name?.(a), pc: this.pc });
    return v;
  }
  uninit(a) {
    const n = this.describe ? this.describe(a) : null;
    this.diag('uninit', n ? `Leggi ${n} prima di averle dato un valore` : 'Leggi una variabile mai inizializzata',
      'In C++ contiene un numero a caso, quello che c\'era in memoria. Dalle un valore iniziale.');
  }
  store(code, p, v) {
    const a = p >= HI ? p % HI : p;
    let size = 4, val = v;
    switch (code) {
      case INT: case UINT: this.I32[a >> 2] = v; break;
      case BOOL: case CHAR: case UCHAR: this.U8[a] = v; size = 1; break;
      case SHORT: case USHORT: this.I16[a >> 1] = v; size = 2; break;
      case I64: case U64: this.B64[a >> 3] = v; size = 8; val = Number(v); break;
      case FLOAT: this.F32[a >> 2] = v; break;
      case DOUBLE: case PTR: this.F64[a >> 3] = v; size = 8; break;
      case STR: val = this.U32[a >> 2] = this.intern(v); size = 32; break;
    }
    if (size === 4) { const i = this.init; i[a] = i[a + 1] = i[a + 2] = i[a + 3] = 1; } else this.init.fill(1, a, a + size);
    this.rec(a, size, code, val);
  }
  alloc(base, size, kind, name, arr) {
    const id = this.nalloc++;
    if (id > 2e6) throw new VMError('Troppi blocchi di memoria per questa registrazione');
    if (!this.allocs[id]) this.allocs[id] = { base, size, kind, name, arr, line: this.prog.lines[this.pc], died: Infinity };
    return id;
  }
  heapAlloc(size, kind, arr) {
    const base = this.hp; this.hp = align(base + Math.max(size, 1) + 8, 16);
    if (this.hp > this.U8.length) {
      if (this.hp > MAX_MEM) throw new VMError('Memoria esaurita', 'Il programma chiede più di 128 MB.');
      this.resize(Math.min(MAX_MEM, align(Math.max(this.hp, this.U8.length * 2), 65536)));
    }
    return this.alloc(base, size, kind, null, arr) * HI + base;
  }
  check(p, size, what = 'puntatore') {
    const id = allocOf(p), a = p % HI;
    if (!id) {
      if (a === 0) throw new VMError('Usi un puntatore nullo (nullptr)', 'Non punta a niente: prima di usarlo controlla che sia diverso da nullptr.');
      throw new VMError(`Usi un ${what} che non punta a niente di valido`, 'Assegnagli l\'indirizzo di una variabile prima di usarlo.');
    }
    const o = this.allocs[id];
    if (!o) throw new VMError('Usi un puntatore mai inizializzato', 'Contiene un indirizzo a caso.');
    if (o.died <= this.tick) {
      throw o.kind === 'heap' ? new VMError('Usi memoria già liberata con delete', `Il blocco era stato creato alla riga ${o.line}. Dopo il delete non va più toccato.`)
        : o.kind === 'vector' ? new VMError('Il puntatore si riferisce a un vector che nel frattempo si è spostato', 'push_back può riallocare gli elementi: rileggi l\'indirizzo dopo.')
          : new VMError(`Usi l'indirizzo di ${o.name ? `"${o.name}"` : 'una variabile'}, che non esiste più`, 'Le variabili locali spariscono quando finisce il loro blocco.');
    }
    if (a < o.base || a + size > o.base + o.size) {
      const i = Math.floor((a - o.base) / size), n = Math.floor(o.size / size);
      throw new VMError(n > 1 || o.arr ? `Indice ${i} fuori dall'array: gli elementi vanno da 0 a ${n - 1}` : 'Il puntatore è uscito dalla variabile a cui puntava',
        i === n ? `L'array ha ${n} elementi, quindi l'ultimo è il numero ${n - 1}. Spesso c'è un <= dove serve <.` : 'In C++ nessuno ti ferma: rovineresti altre variabili senza saperlo.');
    }
    return a;
  }

  // ---------- copie di oggetti ----------
  copy(t, src, dst) {
    if (t.k === 'vec') return this.vecCopy(t, src, dst);
    if (t.deep) {
      if (t.k === 'struct') { for (const f of t.fields) this.copy(f.type, src + f.off, dst + f.off); return; }
      if (t.k === 'arr') { for (let i = 0; i < t.n; i++) this.copy(t.of, src + i * t.of.size, dst + i * t.of.size); return; }
    }
    if (this.trace) this.trace.push({ addr: src, code: RAW, val: 0, depth: this.frames.length, name: this.trace.name?.(src), pc: this.pc });
    this.U8.copyWithin(dst, src, src + t.size); this.init.copyWithin(dst, src, src + t.size);
    if (t.code !== undefined) { const v = t.code === STR ? this.U32[dst >> 2] : Number(this.peek(t.code, dst)); this.rec(dst, t.size, t.code, v); }
    else if (t.k === 'struct') this.recFields(t, dst);
    else this.rec(dst, t.size, RAW, 0);
  }
  recFields(t, a) {
    for (const f of t.fields) {
      if (f.type.k === 'struct') this.recFields(f.type, a + f.off);
      else if (f.type.code !== undefined) this.rec(a + f.off, f.type.size, f.type.code, f.type.code === STR ? this.U32[(a + f.off) >> 2] : Number(this.peek(f.type.code, a + f.off)));
      else this.rec(a + f.off, f.type.size, RAW, 0);
    }
  }
  // vector = { puntatore ai dati, dimensione, capacità }
  vData(v) { return this.F64[v >> 3]; }
  vSize(v) { return this.U32[(v + 8) >> 2]; }
  vSet(v, data, size, cap) {
    this.F64[v >> 3] = data; this.U32[(v + 8) >> 2] = size; this.U32[(v + 12) >> 2] = cap; this.init.fill(1, v, v + 24);
  }
  vGrow(t, v, need) {
    const cap = this.U32[(v + 12) >> 2];
    if (need <= cap) return;
    const es = t.of.size, n = this.vSize(v), old = this.vData(v), nc = Math.max(need, cap * 2);
    const np = this.heapAlloc(nc * es, 'vector', true), b = np % HI, o = old % HI;
    this.U8.copyWithin(b, o, o + n * es); this.init.copyWithin(b, o, o + n * es);
    if (old) this.allocs[allocOf(old)].died = this.tick + 1;
    for (let i = 0; i < n; i++) this.recElem(t.of, b + i * es);
    this.vSet(v, np, n, nc);
  }
  recElem(t, a) {
    if (t.code !== undefined) this.rec(a, t.size, t.code, t.code === STR ? this.U32[a >> 2] : Number(this.peek(t.code, a)));
    else if (t.k === 'struct') this.recFields(t, a);
  }
  vecCopy(t, src, dst) {
    if (src === dst) return;
    const n = this.vSize(src), es = t.of.size;
    const p = n ? this.heapAlloc(n * es, 'vector', true) : 0, s = this.vData(src) % HI;
    this.vSet(dst, p, n, n);
    for (let i = 0; i < n; i++) this.copy(t.of, s + i * es, p % HI + i * es);
    this.rec(dst, 24, RAW, 0);
  }
  put(t, a, v) { if (t.code !== undefined) this.store(t.code, a, v); else this.copy(t, v % HI, a); }
  defInit(t, a) {
    if (t.code === STR) { this.U32[a >> 2] = 0; this.init.fill(1, a, a + 32); }
    else if (t.k === 'vec') this.vSet(a, 0, 0, 0);
    else if (t.k === 'arr') { if (t.deep || t.defs) for (let i = 0; i < t.n; i++) this.defInit(t.of, a + i * t.of.size); }
    else if (t.k === 'struct') for (const f of t.fields) { if (f.def !== undefined) this.store(f.type.code, a + f.off, f.def); else this.defInit(f.type, a + f.off); }
  }

  // ---------- aritmetica ----------
  bin(op, code, a, b) {
    switch (op) { // confronti: uguali per tutti i tipi
      case 5: return +(code === PTR ? a % HI === b % HI : a === b);
      case 6: return +(code === PTR ? a % HI !== b % HI : a !== b);
      case 7: return +(code === PTR ? a % HI < b % HI : a < b);
      case 8: return +(code === PTR ? a % HI > b % HI : a > b);
      case 9: return +(code === PTR ? a % HI <= b % HI : a <= b);
      case 10: return +(code === PTR ? a % HI >= b % HI : a >= b);
    }
    if (code === STR) return a + b;
    if (code >= FLOAT) {
      const r = op === 0 ? a + b : op === 1 ? a - b : op === 2 ? a * b : a / b;
      return code === FLOAT ? Math.fround(r) : r;
    }
    const big = code === I64 || code === U64;
    if ((op === 3 || op === 4) && b == 0) {
      throw new VMError(op === 3 ? 'Divisione per zero' : 'Resto di una divisione per zero', 'Tra interi il programma va in crash: controlla il divisore prima di dividere.');
    }
    if (op >= 14) {
      const n = Number(b), bits = big ? 64 : 32;
      if (n < 0 || n >= bits) this.diag('ub', `Spostamento di ${n} bit su un numero a ${bits} bit`, 'Il risultato non è definito.');
      const m = n & (bits - 1);
      if (big) { const r = op === 14 ? a << BigInt(m) : a >> BigInt(m); return code === I64 ? BigInt.asIntN(64, r) : BigInt.asUintN(64, r); }
      return op === 14 ? (code === UINT ? (a << m) >>> 0 : a << m) : code === UINT ? a >>> m : a >> m;
    }
    if (big) {
      let r;
      switch (op) {
        case 0: r = a + b; break; case 1: r = a - b; break; case 2: r = a * b; break; case 3: r = a / b; break; case 4: r = a % b; break;
        case 11: r = a & b; break; case 12: r = a | b; break; case 13: r = a ^ b; break;
      }
      if (code === U64) return BigInt.asUintN(64, r);
      const w = BigInt.asIntN(64, r);
      if (w !== r) this.overflow('long long', r, w);
      return w;
    }
    let r;
    switch (op) {
      case 0: r = a + b; break; case 1: r = a - b; break;
      case 2: r = a * b; if (r > 9e15 || r < -9e15) { if (code === UINT) return Math.imul(a, b) >>> 0; const w = Math.imul(a, b); this.overflow('int', BigInt(a) * BigInt(b), w); return w; } break;
      case 3: r = Math.trunc(a / b); break; case 4: r = a % b; break;
      case 11: r = a & b; break; case 12: r = a | b; break; case 13: r = a ^ b; break;
    }
    if (code === UINT) return r >>> 0;
    if (r !== (r | 0)) this.overflow('int', r, r | 0);
    return r | 0;
  }
  overflow(type, exact, got) {
    this.diag('overflow', `Il risultato ${exact} non ci sta in un ${type} e diventa ${got}`, type === 'int' ? 'Un int arriva a 2 147 483 647. Usa long long.' : 'Serve un tipo più grande, o un double.');
  }
  conv(v, from, to) {
    if (to === STR) return String.fromCharCode(v & 255);
    if (to === BOOL) return v ? 1 : 0;
    if (from === PTR) return to === I64 || to === U64 ? BigInt(v % HI) : v;
    if (to === DOUBLE) return Number(v);
    if (to === FLOAT) return Math.fround(Number(v));
    if (to === I64 || to === U64) {
      if (typeof v !== 'bigint') {
        if (from >= FLOAT) { if (!Number.isFinite(v)) return -(1n << 63n); v = Math.trunc(v); }
        v = BigInt(v);
      }
      return to === I64 ? BigInt.asIntN(64, v) : BigInt.asUintN(64, v);
    }
    if (typeof v === 'bigint') v = to === UINT ? Number(BigInt.asUintN(32, v)) : Number(BigInt.asIntN(32, v));
    else if (from >= FLOAT) {
      v = Math.trunc(v);
      if (!(v >= -2147483648 && v <= (to === UINT ? 4294967295 : 2147483647))) {
        this.diag('overflow', `Il valore ${v} non ci sta in un intero`, 'Un int arriva a circa 2 miliardi.');
        if (to !== UINT) v = -2147483648;
      }
    }
    switch (to) {
      case INT: return v | 0;
      case UINT: return v >>> 0;
      case CHAR: return v << 24 >> 24;
      case UCHAR: return v & 255;
      case SHORT: return v << 16 >> 16;
      case USHORT: return v & 65535;
    }
    return v;
  }

  // ---------- ingresso e uscita ----------
  print(s) { if (this.tick >= this.maxTick) this.out += s; this.outLen += s.length; }
  emit(s, numeric) {
    const f = this.fmt;
    if (f.w > s.length) {
      const pad = f.fill.repeat(f.w - s.length);
      s = f.left ? s + pad : pad + s;
    }
    if (f.w) this.fmt = { ...f, w: 0 };
    this.print(s);
  }
  show(code, v) {
    const f = this.fmt;
    if (code === STR) return v;
    if (code === CHAR || code === UCHAR) return String.fromCharCode(v & 255);
    if (code === BOOL) return f.alpha ? (v ? 'true' : 'false') : String(v);
    if (code === PTR) return v % HI ? '0x' + (v % HI).toString(16) : '0';
    if (code === FLOAT || code === DOUBLE) {
      if (f.mode === 'f') return fixed(v, f.prec);
      if (f.mode === 'e') return scientific(v, f.prec);
      return general(v, f.prec);
    }
    if (f.base !== 10) return (code === I64 ? BigInt.asUintN(64, v) : code === INT || code === SHORT ? v >>> 0 : v).toString(f.base);
    return String(v);
  }
  manip(k) {
    const f = this.fmt;
    switch (k) {
      case 0: this.print('\n'); return;
      case 1: return;
      case 2: this.fmt = { ...f, w: Math.max(0, this.st.pop()) }; return;
      case 3: this.fmt = { ...f, prec: Math.max(0, this.st.pop()) }; return;
      case 4: this.fmt = { ...f, fill: String.fromCharCode(this.st.pop() & 255) }; return;
      case 5: this.fmt = { ...f, mode: 'f' }; return;
      case 6: this.fmt = { ...f, mode: 'e' }; return;
      case 7: this.fmt = { ...f, left: true }; return;
      case 8: this.fmt = { ...f, left: false }; return;
      case 9: this.fmt = { ...f, alpha: true }; return;
      case 10: this.fmt = { ...f, alpha: false }; return;
      case 11: this.fmt = { ...f, base: 16 }; return;
      case 12: this.fmt = { ...f, base: 8 }; return;
      case 13: this.fmt = { ...f, base: 10 }; return;
      case 14: this.fmt = { ...f, mode: '' }; return;
    }
  }
  // Restituisce false se bisogna aspettare che l'utente scriva altro.
  read(code, dst, cap) {
    if (this.inFail) return true;
    let i = this.inPos; const s = this.input;
    while (i < s.length && ' \n\t\r'.includes(s[i])) i++;
    if (i >= s.length) {
      if (!this.eof) return false;
      this.inPos = i; this.inFail = true; return true;
    }
    const rest = s.slice(i, i + 4096);
    let m, v;
    if (code === CHAR || code === UCHAR) { m = rest[0]; v = m.charCodeAt(0) << 24 >> 24; if (code === UCHAR) v &= 255; }
    else if (code === STR || code === RAW) { m = /^\S+/.exec(rest)[0]; v = m; }
    else if (code === FLOAT || code === DOUBLE) { m = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(rest)?.[0]; if (m) v = code === FLOAT ? Math.fround(+m) : +m; }
    else {
      m = /^[+-]?\d+/.exec(rest)?.[0];
      if (m) {
        const b = BigInt(m), [lo, hi] = RANGE[code];
        v = b < lo ? lo : b > hi ? hi : b;
        if (v !== b) this.inFail = true;
        if (code !== I64 && code !== U64) v = Number(v);
      }
    }
    if (!m) {
      // Come in C++11: la variabile diventa 0 e cin smette di funzionare.
      this.inPos = i; this.inFail = true; this.store(code, dst, code === I64 || code === U64 ? 0n : 0);
      this.diag('input', `cin aspettava un numero ma ha trovato "${rest.split(/\s/)[0]}"`, 'Da qui in poi cin è bloccato e non legge più nulla.');
      return true;
    }
    this.inPos = i + m.length;
    this.echoIn(m);
    if (code === RAW) {
      if (m.length + 1 > cap) throw new VMError(`Il testo "${m}" non ci sta in un array di ${cap} char`, 'Serve anche un posto per il terminatore \\0. Con string il problema non esiste.');
      for (let k = 0; k <= m.length; k++) this.store(CHAR, dst + k, k < m.length ? m.charCodeAt(k) << 24 >> 24 : 0);
    } else this.store(code, dst, v);
    return true;
  }
  echoIn(text) { if (this.tick >= this.maxTick) this.echo.push({ at: this.outLen, text, tick: this.tick }); }
  getline(dst) {
    if (this.inFail) return true;
    const j = this.input.indexOf('\n', this.inPos);
    if (j < 0 && !this.eof) return false;
    if (j < 0 && this.inPos >= this.input.length) { this.inFail = true; return true; }
    const l = this.input.slice(this.inPos, j < 0 ? undefined : j);
    this.inPos = j < 0 ? this.input.length : j + 1;
    this.echoIn(l); this.store(STR, dst, l);
    return true;
  }
  cstr(p) {
    let a = this.check(p, 1), s = '';
    const o = this.allocs[allocOf(p)], end = o.base + o.size;
    for (; a < end; a++) { const c = this.load(CHAR, a); if (!c) return s; s += String.fromCharCode(c & 255); }
    throw new VMError('Questa stringa non ha il terminatore \\0', 'Un array di char usato come testo deve finire con \'\\0\'.');
  }
  putCstr(p, s) {
    const o = this.allocs[allocOf(p)], a = this.check(p, 1);
    if (a + s.length + 1 > o.base + o.size) throw new VMError(`Il testo non ci sta: servono ${s.length + 1} char`, 'Ricorda il posto per il terminatore \\0.');
    for (let i = 0; i <= s.length; i++) this.store(CHAR, a + i, i < s.length ? s.charCodeAt(i) << 24 >> 24 : 0);
  }
  strOp(k, n) {
    const st = this.st, a = st.splice(st.length - n, n);
    switch (SOP[k]) {
      case 'size': st.push(BigInt(a[0].length)); return;
      case 'empty': st.push(a[0] ? 0 : 1); return;
      case 'substr': {
        const p = Number(a[1]), len = n > 2 ? Number(a[2]) : Infinity;
        if (p > a[0].length) throw new VMError(`substr parte dalla posizione ${p}, ma il testo è lungo ${a[0].length}`);
        st.push(a[0].substr(p, Math.min(len, a[0].length))); return;
      }
      case 'find': case 'rfind': {
        const r = SOP[k] === 'find' ? (Number(a[2] ?? 0n) > a[0].length ? -1 : a[0].indexOf(a[1], Number(a[2] ?? 0n))) : a[0].lastIndexOf(a[1]);
        st.push(r < 0 ? 0xffffffffffffffffn : BigInt(r)); return;
      }
      case 'stoi': case 'stod': {
        const m = (SOP[k] === 'stoi' ? /^\s*[+-]?\d+/ : /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/).exec(a[0]);
        if (!m) throw new VMError(`${SOP[k]}: "${a[0]}" non è un numero`);
        if (SOP[k] === 'stoi' && +m[0] !== (+m[0] | 0)) throw new VMError(`stoi: ${m[0].trim()} non ci sta in un int`);
        st.push(+m[0]); return;
      }
    }
    // Qui a[0] è l'indirizzo della stringa da modificare.
    const s = this.load(STR, a[0]); let r = s;
    switch (SOP[k]) {
      case 'push_back': r = s + String.fromCharCode(a[1] & 255); break;
      case 'pop_back': if (!s) throw new VMError('pop_back su una stringa vuota'); r = s.slice(0, -1); break;
      case 'append': r = s + a[1]; break;
      case 'clear': r = ''; break;
      case 'erase': case 'insert': {
        const p = Number(a[1]);
        if (p > s.length) throw new VMError(`Posizione ${p} fuori dal testo, che è lungo ${s.length}`);
        r = SOP[k] === 'insert' ? s.slice(0, p) + a[2] + s.slice(p) : s.slice(0, p) + (n > 2 ? s.slice(p + Math.min(Number(a[2]), s.length)) : '');
      }
    }
    this.store(STR, a[0], r);
  }

  // ---------- il ciclo principale ----------
  exec(until) {
    const code = this.code, consts = this.prog.consts;
    let st = this.st;
    while (this.tick < until) {
      const pc = this.pc, op = code[pc];
      let next = pc + 1 + ARITY[op];
      const x = code[pc + 1], y = code[pc + 2];
      switch (op) {
        case OP.STEP: {
          if (this.tick >= this.maxTick) {
            const s = this.steps;
            if (s.tick.length >= this.maxSteps) { this.status = 'limit'; this.maxTick = this.tick; return; }
            if (this.tick - this.snaps.at(-1).tick >= this.snapEvery) this.snapshot();
            s.tick.push(this.tick); s.info.push(x); s.depth.push(this.frames.length); s.call.push(this.frames.at(-1)?.call ?? 0);
          }
          break;
        }
        case OP.PUSH: st.push(consts[x]); break;
        case OP.PUSHI: st.push(x); break;
        case OP.LEA: st.push(this.fp + x); break;
        case OP.LEAG: st.push(x); break;
        case OP.LEAO: {
          const a = this.fp + x; let id = 0;
          for (let i = this.salloc.length - 1; i >= 0; i--) if (this.allocs[this.salloc[i]].base === a) { id = this.salloc[i]; break; }
          if (!id) { id = this.alloc(a, y, 'stack', consts[code[pc + 3]], false); this.salloc.push(id); }
          st.push(id * HI + a); break;
        }
        case OP.LEAGO: st.push(x * HI + y); break;
        case OP.LDL: st.push(this.load(x, this.fp + y)); break;
        case OP.STL: this.store(x, this.fp + y, st.pop()); break;
        case OP.LOAD: st.push(this.load(x, st.pop())); break;
        case OP.STORE: { const v = st.pop(); this.store(x, st.pop(), v); break; }
        case OP.STOREK: { const v = st.pop(); this.store(x, st.pop(), v); st.push(v); break; }
        case OP.DUP: st.push(st[st.length - 1]); break;
        case OP.POP: st.pop(); break;
        case OP.XCH: { const b = st.pop(), a = st.pop(); st.push(b, a); break; }
        case OP.ROT3: { const c = st.pop(), b = st.pop(), a = st.pop(); st.push(b, c, a); break; }
        case OP.ADDK: st[st.length - 1] += x; break;
        case OP.IDX: {
          const i = Number(st.pop());
          if (i < 0 || i >= x) {
            throw new VMError(`Indice ${i} fuori dall'array: gli elementi vanno da 0 a ${x - 1}`,
              i === x ? `L'array ha ${x} elementi, quindi l'ultimo è il numero ${x - 1}. Spesso c'è un <= dove serve <.`
                : 'In C++ nessuno ti ferma: rovineresti altre variabili senza saperlo.');
          }
          st[st.length - 1] += i * y; break;
        }
        case OP.PADD: { const i = Number(st.pop()) * x * y; st[st.length - 1] += i; break; }
        case OP.PDIFF: { const b = st.pop(), a = st.pop(); st.push(BigInt(Math.trunc((a % HI - b % HI) / x))); break; }
        case OP.CHKP: this.check(st[st.length - 1], x); break;
        case OP.ADDI: { const b = st.pop(), r = st[st.length - 1] + b; if (r !== (r | 0)) this.overflow('int', r, r | 0); st[st.length - 1] = r | 0; break; }
        case OP.SUBI: { const b = st.pop(), r = st[st.length - 1] - b; if (r !== (r | 0)) this.overflow('int', r, r | 0); st[st.length - 1] = r | 0; break; }
        case OP.MULI: { const b = st.pop(); st[st.length - 1] = this.bin(2, INT, st[st.length - 1], b); break; }
        case OP.LTI: { const b = st.pop(); st[st.length - 1] = st[st.length - 1] < b ? 1 : 0; break; }
        case OP.LEI: { const b = st.pop(); st[st.length - 1] = st[st.length - 1] <= b ? 1 : 0; break; }
        case OP.GTI: { const b = st.pop(); st[st.length - 1] = st[st.length - 1] > b ? 1 : 0; break; }
        case OP.GEI: { const b = st.pop(); st[st.length - 1] = st[st.length - 1] >= b ? 1 : 0; break; }
        case OP.EQI: { const b = st.pop(); st[st.length - 1] = st[st.length - 1] === b ? 1 : 0; break; }
        case OP.NEI: { const b = st.pop(); st[st.length - 1] = st[st.length - 1] !== b ? 1 : 0; break; }
        case OP.BIN: { const b = st.pop(); st[st.length - 1] = this.bin(x, y, st[st.length - 1], b); break; }
        case OP.NEG: {
          const v = st.pop();
          st.push(x >= FLOAT ? -v : x === I64 || x === U64 ? this.bin(1, x, 0n, v) : this.bin(1, x, 0, v)); break;
        }
        case OP.BNOT: { const v = st.pop(); st.push(x === UINT ? ~v >>> 0 : x === U64 ? BigInt.asUintN(64, ~v) : ~v); break; }
        case OP.NOT: st.push(st.pop() ? 0 : 1); break;
        case OP.CONV: st.push(this.conv(st.pop(), x, y)); break;
        case OP.JMP: next = x; break;
        case OP.JZ: if (!st.pop()) next = x; break;
        case OP.JNZ: if (st.pop()) next = x; break;
        case OP.JZK: if (!st[st.length - 1]) next = x; else st.pop(); break;
        case OP.JNZK: if (st[st.length - 1]) next = x; else st.pop(); break;
        case OP.INC: { // y = quanto, z = 0 niente, 1 valore nuovo, 2 valore vecchio
          const z = code[pc + 3], a = st.pop(), v = this.load(x, a);
          let r;
          if (x === PTR) r = v + y;
          else if (x === I64 || x === U64) r = this.bin(0, x, v, x === U64 ? BigInt.asUintN(64, BigInt(y)) : BigInt(y));
          else if (x >= FLOAT) r = this.bin(0, x, v, y);
          else if (x === UINT) r = (v + y) >>> 0;
          else r = this.conv(this.bin(0, INT, v, y), INT, x);
          this.store(x, a, r);
          if (z) st.push(z === 1 ? r : v);
          break;
        }
        case OP.INCL: {
          const a = this.fp + x, v = this.load(INT, a), r = v + y;
          if (r !== (r | 0)) this.overflow('int', r, r | 0);
          this.store(INT, a, r | 0); break;
        }
        case OP.CALL: {
          const f = this.prog.funcs[x], n = f.params.length, fp = this.sp;
          if (fp + f.frame > this.stackEnd) {
            if (f.frame > STACK_SIZE / 8) throw new VMError(`Le variabili di "${f.name}" occupano ${f.frame} byte: troppi per lo stack`, 'Sposta gli array grandi fuori dalle funzioni, oppure usa un vector.');
            throw new VMError(`Stack pieno: ${this.frames.length} chiamate aperte una dentro l'altra`, `Probabilmente "${f.name}" richiama se stessa senza mai fermarsi: controlla il caso base.`);
          }
          this.init.fill(0, fp, fp + f.frame);
          this.U8.fill(0xcc, fp, fp + f.frame); // spazzatura, ma sempre la stessa: il replay deve coincidere
          this.sp = fp + f.frame;
          const args = st.splice(st.length - n, n);
          for (let i = 0; i < n; i++) this.put(f.params[i].type, fp + f.params[i].off, args[i]);
          const call = this.ncalls++;
          if (this.tick >= this.maxTick) {
            const c = this.calls;
            c.fn.push(x); c.start.push(this.stepCount); c.end.push(0xffffffff); c.depth.push(this.frames.length);
            c.parent.push(this.frames.at(-1)?.call ?? -1);
            if (call < 3e5) c.args[call] = args;
          }
          this.frames.push({ fn: x, fp, ret: next, call });
          this.fp = fp; next = f.addr; break;
        }
        case OP.RET: {
          const f = this.frames.pop(), up = this.frames.at(-1);
          while (this.salloc.length && this.allocs[this.salloc.at(-1)].base >= f.fp) this.allocs[this.salloc.pop()].died = this.tick + 1;
          if (this.tick >= this.maxTick) { this.calls.end.a[f.call] = this.stepCount; if (x && f.call < 3e5) this.calls.ret[f.call] = st.at(-1); }
          if (this.trace && x) this.trace.push({ ret: f.call, val: st.at(-1), depth: this.frames.length, pc: f.ret - 2 });
          this.sp = f.fp; this.fp = up ? up.fp : this.stackBase; next = f.ret; break;
        }
        case OP.NORET: {
          const f = this.prog.funcs[this.frames.at(-1).fn];
          throw new VMError(`La funzione "${f.name}" è finita senza return`, 'Promette di restituire un valore: ogni strada possibile deve arrivare a un return.');
        }
        case OP.SCOPE:
          while (this.salloc.length && this.allocs[this.salloc.at(-1)].base >= this.fp + x) this.allocs[this.salloc.pop()].died = this.tick + 1;
          break;
        case OP.UNINIT: this.init.fill(0, this.fp + x, this.fp + x + y); break;
        case OP.ZERO: { const a = st.pop() % HI; this.U8.fill(0, a, a + x); this.init.fill(1, a, a + x); this.rec(a, x, RAW, 0); break; }
        case OP.DEFINIT: this.defInit(this.prog.types[x], st.pop() % HI); break;
        case OP.COPYT: { const s = st.pop() % HI, d = st.pop() % HI; this.copy(this.prog.types[x], s, d); break; }
        case OP.NEW: {
          const n = Number(st.pop()), t = this.prog.types[x];
          if (n < 0) throw new VMError(`new con dimensione negativa (${n})`);
          if (n * t.size > MAX_MEM) throw new VMError('Memoria esaurita', `Stai chiedendo ${n} elementi.`);
          const p = this.heapAlloc(n * t.size, 'heap', y === 1);
          this.U8.fill(0xcd, p % HI, p % HI + n * t.size);
          if (t.deep || t.defs) for (let i = 0; i < n; i++) this.defInit(t, p % HI + i * t.size);
          st.push(p); break;
        }
        case OP.DEL: {
          const p = st.pop(); if (p === 0) break;
          const id = allocOf(p), o = this.allocs[id];
          if (!o || o.kind !== 'heap') throw new VMError('delete su memoria che non viene da new', 'Si libera solo quello che si è creato con new.');
          if (o.died <= this.tick) throw new VMError('Stesso blocco liberato due volte', `Era stato creato alla riga ${o.line}.`);
          if (o.base !== p % HI) throw new VMError('delete deve ricevere l\'inizio del blocco', 'Il puntatore si è spostato rispetto a quello restituito da new.');
          o.died = this.tick + 1; break;
        }
        case OP.OUT: this.emit(this.show(x, st.pop())); break;
        case OP.OUTP: this.emit(this.cstr(st.pop())); break;
        case OP.MANIP: this.manip(x); break;
        case OP.READ: case OP.READS: case OP.GETLINE: {
          const d = st[st.length - 1] % HI;
          const ok = op === OP.GETLINE ? this.getline(d) : op === OP.READS ? this.read(RAW, d, x) : this.read(x, d);
          if (!ok) { this.status = 'input'; this.maxTick = this.tick; return; }
          st.pop(); break;
        }
        case OP.INCLR: this.inFail = false; break;
        case OP.INOK: st.push(this.inFail ? 0 : 1); break;
        case OP.IGNORE: {
          const j = this.input.indexOf('\n', this.inPos), n = Number(st.pop());
          if (this.inPos >= this.input.length && !this.eof) { st.push(n); this.status = 'input'; this.maxTick = this.tick; return; }
          this.inPos = Math.min(this.inPos + n, j < 0 ? this.input.length : j + 1); break;
        }
        case OP.EXIT: st.pop(); this.finish(); return;
        case OP.HALT: this.finish(); return;
        case OP.MATH: {
          if (x < 100) st.push(mathFn(MATH[x], st.pop()));
          else { const b = st.pop(), a = st.pop(); st.push(mathFn2(MATH2[x - 100], a, b)); }
          break;
        }
        case OP.MINMAX: { const b = st.pop(), a = st.pop(); st.push(x ? (a < b ? b : a) : b < a ? b : a); break; }
        case OP.SGET: {
          const i = Number(st.pop()), s = st.pop();
          if (i < 0 || i >= s.length) { if (i === s.length) { st.push(0); break; } throw new VMError(`Carattere ${i} fuori dal testo, che ne ha ${s.length}`, 'Si conta da 0 a size() - 1.'); }
          st.push(s.charCodeAt(i) << 24 >> 24); break;
        }
        case OP.SSET: {
          const v = st.pop(), i = Number(st.pop()), a = st.pop(), s = this.load(STR, a);
          if (i < 0 || i >= s.length) throw new VMError(`Carattere ${i} fuori dal testo, che ne ha ${s.length}`, 'Per allungare una stringa usa += o push_back.');
          this.store(STR, a, s.slice(0, i) + String.fromCharCode(v & 255) + s.slice(i + 1)); break;
        }
        case OP.SOP: this.strOp(x, y); break;
        case OP.C2S: st.push(this.cstr(st.pop())); break;
        case OP.CSTR: {
          if (x === 0) st.push(BigInt(this.cstr(st.pop()).length));
          else {
            const b = this.cstr(st.pop()), d = st.pop();
            if (x === 1) { this.putCstr(d, b); st.push(d); }
            else if (x === 2) { this.putCstr(d, this.cstr(d) + b); st.push(d); }
            else { const a = this.cstr(d); st.push(a < b ? -1 : a > b ? 1 : 0); }
          }
          break;
        }
        case OP.TOSTR: { const v = st.pop(); st.push(x >= FLOAT ? fixed(v, 6) : String(v)); break; }
        case OP.CTYPE: st.push(ctype(CTYPE[x], st.pop())); break;
        case OP.VSIZE: st.push(BigInt(this.vSize(st.pop() % HI))); break;
        case OP.VIDX: {
          const i = Number(st.pop()), v = st.pop() % HI, n = this.vSize(v);
          if (i < 0 || i >= n) throw new VMError(n ? `Indice ${i} fuori dal vector: gli elementi vanno da 0 a ${n - 1}` : 'Il vector è vuoto: non ha nessun elemento', n ? undefined : 'Aggiungi elementi con push_back, oppure dai una dimensione iniziale.');
          st.push(this.vData(v) + i * x); break;
        }
        case OP.VPUSH: {
          const t = this.prog.types[x], val = st.pop(), v = st.pop() % HI, n = this.vSize(v);
          this.vGrow(t, v, n + 1); this.U32[(v + 8) >> 2] = n + 1;
          this.put(t.of, this.vData(v) % HI + n * t.of.size, val); this.rec(v, 24, RAW, 0); break;
        }
        case OP.VPOP: {
          const v = st.pop() % HI, n = this.vSize(v);
          if (!n) throw new VMError('pop_back su un vector vuoto');
          this.U32[(v + 8) >> 2] = n - 1; this.rec(v, 24, RAW, 0); break;
        }
        case OP.VCLEAR: { const v = st.pop() % HI; this.U32[(v + 8) >> 2] = 0; this.rec(v, 24, RAW, 0); break; }
        case OP.VRESIZE: {
          const t = this.prog.types[x], val = y ? st.pop() : null, n = Number(st.pop()), v = st.pop() % HI, o = this.vSize(v), es = t.of.size;
          if (n < 0 || n * es > MAX_MEM) throw new VMError(`Dimensione non valida per un vector: ${n}`);
          this.vGrow(t, v, n);
          const b = this.vData(v) % HI; this.U32[(v + 8) >> 2] = n;
          for (let i = o; i < n; i++) {
            const a = b + i * es;
            if (y) this.put(t.of, a, val); else { this.U8.fill(0, a, a + es); this.init.fill(1, a, a + es); if (t.of.defs) this.defInit(t.of, a); this.recElem(t.of, a); }
          }
          this.rec(v, 24, RAW, 0); break;
        }
        case OP.VPTR: { const v = st.pop() % HI; st.push(this.vData(v) + (x ? this.vSize(v) * y : 0)); break; }
        case OP.VERASE: case OP.VINSERT: {
          const t = this.prog.types[x], es = t.of.size, val = op === OP.VINSERT ? st.pop() : 0, p = st.pop(), v = st.pop() % HI;
          let n = this.vSize(v), i = (p % HI - this.vData(v) % HI) / es; if (!n) i = 0;
          if (i < 0 || i > n || (op === OP.VERASE && i === n)) throw new VMError('Posizione fuori dal vector');
          if (op === OP.VINSERT) this.vGrow(t, v, n + 1);
          const b = this.vData(v) % HI, from = op === OP.VINSERT ? i : i + 1, to = op === OP.VINSERT ? i + 1 : i;
          this.U8.copyWithin(b + to * es, b + from * es, b + n * es); this.init.copyWithin(b + to * es, b + from * es, b + n * es);
          n += op === OP.VINSERT ? 1 : -1; this.U32[(v + 8) >> 2] = n;
          if (op === OP.VINSERT) this.put(t.of, b + i * es, val);
          for (let k = i; k < n; k++) this.recElem(t.of, b + k * es);
          this.rec(v, 24, RAW, 0); st.push(this.vData(v) + i * es); break;
        }
        case OP.SORT: case OP.REVERSE: {
          const t = this.prog.types[x], e = st.pop(), b = st.pop(), n = (e % HI - b % HI) / t.size;
          if (n <= 0) break;
          const a = this.check(b, n * t.size), vs = [];
          for (let i = 0; i < n; i++) vs.push(this.load(t.code, a + i * t.size));
          if (op === OP.REVERSE) vs.reverse(); else vs.sort((p, q) => (p < q ? -1 : p > q ? 1 : 0) * (y ? -1 : 1));
          for (let i = 0; i < n; i++) if (this.peek(t.code, a + i * t.size) !== vs[i]) this.store(t.code, a + i * t.size, vs[i]);
          break;
        }
        case OP.FILL: {
          const t = this.prog.types[x], v = st.pop(), e = st.pop(), b = st.pop(), n = (e % HI - b % HI) / t.size;
          if (n > 0) { const a = this.check(b, n * t.size); for (let i = 0; i < n; i++) this.put(t, a + i * t.size, v); }
          break;
        }
        case OP.RAND: this.seed = (Math.imul(this.seed, 1103515245) + 12345) & 0x7fffffff; st.push((this.seed >>> 8) & 32767); break;
        case OP.SRAND: this.seed = Number(st.pop()) | 0; break;
        case OP.TIME: st.push(this.now); break;
        default: throw new Error('opcode sconosciuto ' + op);
      }
      this.pc = next; this.tick++;
    }
  }
  finish() { if (this.tick >= this.maxTick) { this.status = 'done'; this.maxTick = this.tick; } }
}

const SCALARS = ['pc', 'fp', 'sp', 'hp', 'tick', 'nalloc', 'ncalls', 'inPos', 'inFail', 'outLen', 'fmt', 'seed'];
const RANGE = {
  [BOOL]: [0n, 1n], [SHORT]: [-32768n, 32767n], [USHORT]: [0n, 65535n], [INT]: [-(1n << 31n), (1n << 31n) - 1n], [UINT]: [0n, (1n << 32n) - 1n],
  [I64]: [-(1n << 63n), (1n << 63n) - 1n], [U64]: [0n, (1n << 64n) - 1n],
};
function mathFn(f, v) {
  if (f === 'fabs') return Math.abs(v);
  if (f === 'round') return Math.sign(v) * Math.floor(Math.abs(v) + 0.5);
  return Math[f](v);
}
const mathFn2 = (f, a, b) => (f === 'fmod' ? a % b : Math[f](a, b));
function ctype(f, c) {
  const up = c >= 65 && c <= 90, lo = c >= 97 && c <= 122, d = c >= 48 && c <= 57;
  switch (f) {
    case 'toupper': return lo ? c - 32 : c;
    case 'tolower': return up ? c + 32 : c;
    case 'isdigit': return +d;
    case 'isalpha': return +(up || lo);
    case 'isspace': return +(c === 32 || (c >= 9 && c <= 13));
    case 'isupper': return +up;
    case 'islower': return +lo;
    case 'isalnum': return +(up || lo || d);
    case 'ispunct': return +(c > 32 && c < 127 && !(up || lo || d));
  }
}
