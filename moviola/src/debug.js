// Traduce la memoria grezza della VM in cose comprensibili: variabili, frame,
// oggetti nell'heap, frecce. E risponde alla domanda "perché vale così?".
import { addrOf, RAW } from './vm.js';
import { OP, ARITY } from './ops.js';
import { typeName, CHAR, UCHAR, BOOL, STR, PTR, FLOAT, DOUBLE } from './types.js';
import { general } from './format.js';
import { fromBytes } from './lexer.js';

const esc = c => ({ 0: '\\0', 10: '\\n', 9: '\\t', 13: '\\r' }[c] ?? (c >= 32 && c < 127 ? String.fromCharCode(c) : '\\x' + (c & 255).toString(16)));
export const hex = a => '0x' + a.toString(16);

export class Inspector {
  constructor(vm) {
    this.vm = vm; this.prog = vm.prog;
    vm.describe = a => { const n = this.nameOf(a); return n && `"${n}"`; };
  }

  text(code, v) {
    switch (code) {
      case CHAR: case UCHAR: return `'${esc(v)}'`;
      case BOOL: return v ? 'true' : 'false';
      case STR: return `"${fromBytes(typeof v === 'number' ? this.vm.strs[v] : v)}"`;
      case PTR: return addrOf(v) ? hex(addrOf(v)) : 'nullptr';
      case FLOAT: case DOUBLE: return general(v, code === FLOAT ? 6 : 10);
      default: return String(v);
    }
  }

  // Come text, ma di un puntatore dice a cosa punta.
  say(code, v) {
    if (code !== PTR || !addrOf(v)) return this.text(code, v);
    return '→ ' + (this.nameOf(addrOf(v)) ?? hex(addrOf(v)));
  }

  // Valore strutturato di un oggetto in memoria.
  read(t, a, depth = 0) {
    const vm = this.vm, o = { t, addr: a, size: t.size, type: typeName(t) };
    if (t.k === 'ref') { const p = vm.F64[a >> 3]; return { ...o, k: 'ref', target: addrOf(p) }; }
    if (t.code !== undefined) {
      o.k = 'val'; o.code = t.code;
      if (!vm.init[a]) { o.none = true; o.text = '?'; return o; }
      o.v = vm.peek(t.code, a); o.text = this.text(t.code, o.v);
      if (t.k === 'ptr') { o.k = 'ptr'; o.target = addrOf(o.v); o.dead = !this.alive(o.v); }
      return o;
    }
    if (t.k === 'arr' || t.k === 'vec') {
      const n = t.k === 'arr' ? t.n : vm.vSize(a), base = t.k === 'arr' ? a : addrOf(vm.vData(a));
      const cap = depth ? 40 : 256;
      o.k = 'arr'; o.vec = t.k === 'vec'; o.n = n; o.base = base; o.of = t.of;
      o.items = []; for (let i = 0; i < Math.min(n, cap); i++) o.items.push(this.read(t.of, base + i * t.of.size, depth + 1));
      o.more = n - o.items.length; return o;
    }
    if (t.k === 'struct') { o.k = 'struct'; o.fields = t.fields.map(f => ({ name: f.name, v: this.read(f.type, a + f.off, depth + 1) })); return o; }
    return { ...o, k: 'val', text: '' };
  }
  alive(p) {
    const id = Math.floor(p / 4294967296), o = this.vm.allocs[id];
    return !addrOf(p) || (!!o && o.died > this.vm.tick);
  }

  scopeVars(f, pc) { return this.prog.funcs[f.fn].vars.filter(v => pc >= v.from && pc < v.to); }
  pcOf(i) { const fr = this.vm.frames; return i === fr.length - 1 ? this.vm.pc : fr[i + 1].ret - 1; }

  state() {
    const vm = this.vm, frames = [];
    vm.frames.forEach((f, i) => {
      const fn = this.prog.funcs[f.fn], pc = this.pcOf(i);
      const seen = new Set(), vars = this.scopeVars(f, pc).reverse()
        .filter(v => !seen.has(v.name) && seen.add(v.name)) // una variabile interna nasconde l'omonima
        .reverse().map(v => ({ name: v.name, param: v.param, v: this.read(v.type, f.fp + v.off) }));
      frames.push({ name: fn.name, call: f.call, line: this.prog.lines[pc], vars });
    });
    const globals = this.prog.globals.filter(g => !g.literal && !(g.type.cst && g.type.code !== undefined)).map(g => ({ name: g.name, v: this.read(g.type, g.addr) }));
    const heap = [];
    for (let id = 1; id < vm.nalloc && heap.length < 60; id++) {
      const a = vm.allocs[id];
      if (a.kind !== 'heap' || a.died <= vm.tick) continue;
      const t = this.heapType(id);
      heap.push({ id, line: a.line, v: t ? this.read(a.arr ? { k: 'arr', of: t, n: a.size / t.size, size: a.size } : t, a.base) : null });
    }
    return { frames, globals, heap, marks: this.marks() };
  }
  // Il tipo di un blocco heap si ricava dall'istruzione NEW che lo ha creato.
  heapType(id) {
    const a = this.vm.allocs[id];
    if (a.t === undefined) {
      a.t = null;
      const { code, types } = this.prog;
      for (let i = 0; i < code.length; i += 1 + ARITY[code[i]]) if (code[i] === OP.NEW && this.prog.lines[i] === a.line && a.size % types[code[i + 1]].size === 0) { a.t = types[code[i + 1]]; break; }
    }
    return a.t;
  }
  // Quali variabili intere stanno facendo da indice, e su quale cella.
  marks() {
    const vm = this.vm, out = new Map(), f = vm.frames.at(-1);
    if (!f) return out;
    const vis = new Set(this.scopeVars(f, vm.pc)), done = new Set();
    for (const { arr, idx } of this.prog.funcs[f.fn].indexers) {
      const key = arr.name + '/' + idx.name;
      if (done.has(key) || !vis.has(idx) || (arr.off !== undefined && !vis.has(arr))) continue;
      done.add(key);
      let ia = idx.addr ?? f.fp + idx.off, it = idx.type;
      if (it.k === 'ref') { ia = addrOf(vm.F64[ia >> 3]); it = it.to; }
      if (!vm.init[ia]) continue;
      const i = Number(vm.peek(it.code, ia));
      let a = arr.addr ?? f.fp + arr.off, t = arr.type;
      if (t.k === 'ref') { a = addrOf(vm.F64[a >> 3]); t = t.to; }
      let base, el, n = Infinity;
      if (t.k === 'arr') { base = a; el = t.of; n = t.n; } else if (t.k === 'vec') { base = addrOf(vm.vData(a)); el = t.of; n = vm.vSize(a); }
      else if (t.k === 'ptr' && vm.init[a]) {
        const p = vm.F64[a >> 3], o = vm.allocs[Math.floor(p / 4294967296)]; if (!o) continue;
        base = addrOf(p); el = t.to; n = (o.base + o.size - base) / el.size;
      } else continue;
      if (i < 0 || i >= n) continue;
      const c = base + i * el.size; if (!out.has(c)) out.set(c, []);
      if (!out.get(c).includes(idx.name)) out.get(c).push(idx.name);
    }
    return out;
  }

  // "v[3]", "p.nome", "nodo (riga 12).next" per un indirizzo qualsiasi.
  nameOf(a) {
    const vm = this.vm;
    for (let i = vm.frames.length - 1; i >= 0; i--) {
      const f = vm.frames[i];
      if (a < f.fp) continue;
      for (const v of this.scopeVars(f, this.pcOf(i)).reverse()) {
        const b = f.fp + v.off;
        if (a >= b && a < b + v.type.size) return v.name + this.path(v.type, a - b);
        if (v.type.k === 'vec') { const p = this.inVec(v, b, a); if (p) return p; }
        if (v.type.k === 'ref' && v.type.to.k === 'vec') { const p = this.inVec({ name: v.name, type: v.type.to }, addrOf(vm.F64[b >> 3]), a); if (p) return p; }
      }
      break;
    }
    for (const g of this.prog.globals) {
      if (g.literal) continue;
      if (a >= g.addr && a < g.addr + g.type.size) return g.name + this.path(g.type, a - g.addr);
      if (g.type.k === 'vec') { const p = this.inVec(g, g.addr, a); if (p) return p; }
    }
    // Variabili dei chiamanti raggiunte tramite puntatori o riferimenti
    for (let i = vm.frames.length - 2; i >= 0; i--) {
      const f = vm.frames[i];
      for (const v of this.scopeVars(f, this.pcOf(i))) {
        const b = f.fp + v.off;
        if (a >= b && a < b + v.type.size) return v.name + this.path(v.type, a - b);
        if (v.type.k === 'vec') { const p = this.inVec(v, b, a); if (p) return p; }
      }
    }
    if (a >= vm.heapBase) {
      for (let id = vm.nalloc - 1; id > 0; id--) {
        const o = vm.allocs[id];
        if (o.kind !== 'heap' || a < o.base || a >= o.base + o.size) continue;
        const t = this.heapType(id); return t ? `blocco riga ${o.line}` + this.path(o.arr ? { k: 'arr', of: t } : t, a - o.base) : null;
      }
    }
    return null;
  }
  inVec(v, at, a) {
    const n = this.vm.vSize(at), b = addrOf(this.vm.vData(at)), es = v.type.of.size;
    if (!n || a < b || a >= b + n * es) return null;
    return `${v.name}[${Math.floor((a - b) / es)}]` + this.path(v.type.of, (a - b) % es);
  }
  path(t, off) {
    if (t.k === 'arr') { const i = Math.floor(off / t.of.size); return `[${i}]` + this.path(t.of, off % t.of.size); }
    if (t.k === 'struct') { const f = t.fields.findLast(x => x.off <= off); return '.' + f.name + this.path(f.type, off - f.off); }
    return '';
  }

  // ---------- storia e cause ----------
  // Ultima scrittura che tocca l'indirizzo prima dell'istante dato.
  lastWrite(addr, tick) {
    const w = this.vm.writes, A = w.addr.a, S = w.size.a, T = w.tick.a;
    let lo = 0, hi = w.tick.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (T[m] < tick) lo = m + 1; else hi = m; }
    for (let i = lo - 1; i >= 0; i--) if (addr >= A[i] && addr < A[i] + S[i]) return i;
    return -1;
  }
  // Storia di un indirizzo: [{ step, val }]. from evita di pescare scritture di
  // vecchie variabili che stavano nello stesso posto.
  history(addr, size, from = 0) {
    const w = this.vm.writes, out = [];
    for (let i = 0; i < w.tick.length; i++) {
      const a = w.addr.a[i];
      if (w.step.a[i] >= from && w.code.a[i] !== RAW && a >= addr && a < addr + size) out.push({ i, step: w.step.a[i], addr: a, val: w.val.a[i], code: w.code.a[i] });
    }
    return out;
  }
  // Passi in cui è nato e morto il frame che contiene l'indirizzo (adesso).
  lifetime(addr) {
    const vm = this.vm; let r = [0, vm.stepCount];
    for (const f of vm.frames) if (addr >= f.fp && addr < vm.stackEnd) r = [vm.calls.start.a[f.call], Math.min(vm.calls.end.a[f.call], vm.stepCount)];
    if (addr >= vm.heapBase) for (let id = 1; id < vm.nalloc; id++) {
      const o = vm.allocs[id]; if (addr >= o.base && addr < o.base + o.size && o.died !== Infinity) r[1] = this.stepAtTick(o.died);
    }
    return r;
  }
  stepAtTick(t) {
    const T = this.vm.steps.tick; let lo = 0, hi = T.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (T.a[m] <= t) lo = m + 1; else hi = m; }
    return lo - 1;
  }

  // Slicing dinamico all'indietro. Non costa nulla durante l'esecuzione: per
  // spiegare un valore si rivive soltanto l'istruzione che lo ha prodotto,
  // annotando ogni lettura.
  explain(ev) { return ev.ret !== undefined ? this.explainRet(ev.ret) : this.explainWrite(ev.write); }
  explainWrite(i) {
    const vm = this.vm, w = vm.writes, tick = w.tick.a[i], depth = w.depth.a[i], back = vm.tick;
    const step = this.stmtStart(w.step.a[i], depth);
    let reads = this.replay(vm.steps.tick.a[step], tick + 1, depth);
    const name = this.nameOf(w.addr.a[i]), pc = w.pc.a[i], op = this.prog.code[pc];
    if (op === OP.CALL) { // un parametro: contano solo le letture del suo argomento
      const f = vm.frames.at(-1), ps = this.prog.funcs[f.fn].params, off = w.addr.a[i] - f.fp, starts = this.prog.argStarts.get(pc);
      const k = ps.findIndex(p => off >= p.off && off < p.off + p.type.size);
      if (k >= 0) reads = this.direct(reads, starts[k], starts[k + 1] ?? pc);
    } else reads = this.direct(reads);
    const text = this.say(w.code.a[i], w.val.a[i]);
    vm.seekTick(back);
    return {
      write: i, step, line: this.prog.lines[w.pc.a[i]], name, code: w.code.a[i], text,
      input: op === OP.READ || op === OP.GETLINE || op === OP.READS, sources: this.sources(reads, w.addr.a[i], op),
    };
  }
  explainRet(c) {
    const vm = this.vm, end = vm.calls.end.a[c], back = vm.tick, depth = vm.calls.depth.a[c] + 1;
    const step = this.stmtStart(end - 1, depth), until = vm.steps.tick.a[end] ?? vm.maxTick;
    vm.trace = null; vm.seekTick(vm.steps.tick.a[step]); vm.trace = this.tracer();
    while (vm.tick < until && vm.frames.length >= depth) vm.exec(vm.tick + 1);
    const all = vm.trace; vm.trace = null; vm.seekTick(back);
    const reads = this.direct(all.filter(r => r.ret !== c && r.depth === depth));
    return { ret: c, step, line: this.prog.steps[vm.steps.info.a[step]].line, name: this.callText(c), text: this.retText(c), sources: this.sources(reads) };
  }
  // Tiene le letture tra lo e hi, tranne quelle servite solo a preparare gli
  // argomenti di una chiamata: quelle arrivano al valore attraverso la chiamata.
  direct(reads, lo = 0, hi = Infinity) {
    const calls = [...this.prog.argStarts].filter(([pc, s]) => s.length && pc >= lo && pc < hi);
    return reads.filter(r => r.pc >= lo && r.pc < hi && !calls.some(([pc, s]) => r.pc >= s[0] && r.pc < pc));
  }
  stmtStart(s, depth) { const D = this.vm.steps.depth.a; while (s > 0 && D[s] !== depth) s--; return s; }
  tracer() { const t = []; t.name = a => { const tr = this.vm.trace; this.vm.trace = null; const n = this.nameOf(a); this.vm.trace = tr; return n; }; return t; }
  replay(from, to, depth) {
    const vm = this.vm; vm.seekTick(from); vm.trace = this.tracer();
    vm.exec(Math.min(to, vm.maxTick)); const t = vm.trace; vm.trace = null;
    return t.map(r => ({ ...r, at: r.ret === undefined ? from : 0 })).filter(r => r.depth === depth);
  }
  sources(reads, self) {
    const vm = this.vm, out = [], seen = new Set();
    for (const r of reads) {
      const key = r.ret !== undefined ? 'r' + r.ret : 'a' + r.addr;
      if (seen.has(key)) continue; seen.add(key);
      if (r.ret !== undefined) out.push({ ret: r.ret, name: this.callText(r.ret), text: this.retText(r.ret) });
      else {
        const wi = this.lastWrite(r.addr, r.at !== undefined && r.at ? r.at : vm.maxTick);
        const text = r.code === RAW ? '{…}' : this.say(r.code, r.val);
        out.push({ write: wi, name: r.name ?? hex(r.addr), text, code: r.code, self: r.addr === self });
      }
    }
    return out;
  }
  callText(c) {
    const f = this.prog.funcs[this.vm.calls.fn.a[c]], a = this.vm.calls.args[c];
    if (!a) return f.name + '(…)';
    return `${f.name}(${a.map((v, i) => { const t = f.params[i].type; return t.k === 'ref' ? '&' + f.params[i].name : t.k === 'ptr' && t.to.code !== CHAR ? f.params[i].name : t.code !== undefined ? this.text(t.code, v) : '{…}'; }).join(', ')})`;
  }
  retText(c) {
    const f = this.prog.funcs[this.vm.calls.fn.a[c]], v = this.vm.calls.ret[c];
    return v === undefined ? '' : f.ret.code !== undefined && f.ret.k !== 'ref' ? this.text(f.ret.code, v) : '{…}';
  }

  // Quante volte è stata eseguita ogni riga, fino al passo k.
  lineCounts(k = this.vm.stepCount) {
    const m = new Map(), I = this.vm.steps.info.a, st = this.prog.steps;
    for (let i = 0; i < k; i++) { const l = st[I[i]].line; m.set(l, (m.get(l) || 0) + 1); }
    return m;
  }
}
