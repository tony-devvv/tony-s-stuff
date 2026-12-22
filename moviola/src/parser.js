// Parser a discesa ricorsiva: dai token all'albero sintattico.
// I tipi restano "espressioni di tipo" ({ tk, ... }): li risolve il compilatore.
import { CppError } from './lexer.js';

const TYPE_KW = new Set('auto bool char const constexpr double float int long short signed static struct unsigned void enum inline'.split(' '));
const LIB_TYPES = new Set(['string', 'vector', 'size_t', 'int64_t', 'uint64_t', 'int32_t', 'uint32_t', 'uint8_t', 'int8_t', 'int16_t', 'uint16_t']);
const BIN = { '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '<': 7, '>': 7, '<=': 7, '>=': 7, '<<': 8, '>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10 };
const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);
const NOT_YET = {
  class: 'Le classi non sono supportate', template: 'I template non sono supportati', try: 'Le eccezioni non sono supportate',
  throw: 'Le eccezioni non sono supportate', goto: 'goto non è supportato', operator: "L'overload degli operatori non è supportato",
  namespace: 'I namespace personali non sono supportati', this: 'I metodi non sono supportati', virtual: 'I metodi non sono supportati',
};

export function parse({ tokens, includes }) {
  let p = 0, usingStd = false;
  const userTypes = new Set();
  const cur = () => tokens[p];
  const peek = (n = 1) => tokens[Math.min(p + n, tokens.length - 1)];
  const is = v => cur().v === v && (cur().t === 'op' || cur().t === 'kw');
  const next = () => tokens[p++];
  const accept = v => (is(v) ? next() : null);
  const fail = (m, at = cur(), h) => { throw new CppError(m, at, h); };
  const show = t => (t.t === 'eof' ? 'la fine del file' : t.t === 'str' ? 'un testo tra virgolette' : `"${t.v}"`);
  const node = (n, from, props) => ({ n, line: from.line, start: from.start, end: tokens[p - 1].end, ...props });

  function expect(v, ctx) {
    if (is(v)) return next();
    const prev = tokens[Math.max(0, p - 1)];
    // Un ";" dimenticato va segnalato dove manca, non sulla riga dopo.
    const at = { line: prev.line, start: Math.max(prev.start, prev.end - 1), end: prev.end };
    if (v === ';') fail(`Manca un punto e virgola dopo "${prev.v}"`, at);
    if (v === '}') fail('Manca una graffa chiusa }', cur().t === 'eof' ? at : cur(), 'Ogni { deve avere la sua }.');
    fail(`Mi aspettavo "${v}"${ctx ? ' ' + ctx : ''}, ma ho trovato ${show(cur())}`);
  }
  function ident(what) {
    if (cur().t === 'id') return next();
    if (cur().t === 'kw') fail(`"${cur().v}" è una parola riservata: non puoi usarla come ${what}`);
    fail(`Mi aspettavo ${what}, ma ho trovato ${show(cur())}`);
  }

  // ---------- tipi ----------
  function isTypeAt(q) {
    let t = tokens[q];
    if (t.t === 'id' && t.v === 'std' && tokens[q + 1]?.v === '::') { t = tokens[q + 2]; }
    if (t.t === 'kw') return TYPE_KW.has(t.v);
    if (t.t !== 'id') return false;
    if (t.v === 'string' && tokens[tokens.indexOf(t) + 1]?.v === '::') return false;
    return LIB_TYPES.has(t.v) || userTypes.has(t.v);
  }
  function baseType() {
    const from = cur();
    let cst = false, name = null, sign = null, long = 0, short = false, sawStd = false, res = null;
    for (;;) {
      const t = cur();
      if (t.t === 'kw') {
        if (t.v === 'const' || t.v === 'constexpr') { cst = true; next(); continue; }
        if (t.v === 'static' || t.v === 'inline') { next(); continue; }
        if (res) break;
        if (t.v === 'signed' || t.v === 'unsigned') { sign = t.v; next(); continue; }
        if (t.v === 'long') { long++; next(); continue; }
        if (t.v === 'short') { short = true; next(); continue; }
        if (['int', 'char', 'bool', 'float', 'double', 'void', 'auto'].includes(t.v)) {
          if (name) fail(`Due tipi di fila: "${name}" e "${t.v}"`);
          name = t.v; next(); continue;
        }
        if (t.v === 'struct') { next(); const id = ident('nome della struct'); res = { tk: 'name', name: id.v, at: id }; continue; }
        break;
      }
      if (name || sign || long || short || res) break;
      if (t.t === 'id' && t.v === 'std' && peek().v === '::') { next(); next(); sawStd = true; continue; }
      if (t.t === 'id' && (LIB_TYPES.has(t.v) || userTypes.has(t.v))) {
        next();
        if (LIB_TYPES.has(t.v) && !sawStd && !usingStd && !userTypes.has(t.v) && (t.v === 'string' || t.v === 'vector')) {
          fail(`"${t.v}" vive nel namespace std`, t, `Scrivi "using namespace std;" in cima, oppure std::${t.v}.`);
        }
        if (t.v === 'vector' && !userTypes.has('vector')) {
          expect('<', 'dopo vector');
          const of = typeId();
          // vector<vector<int>>: il lexer vede ">>", qui va spezzato
          if (is('>>')) { const g = cur(); tokens.splice(p, 1, { ...g, v: '>', end: g.start + 1 }, { ...g, v: '>', start: g.start + 1 }); }
          expect('>', 'per chiudere vector<...>');
          res = { tk: 'vec', of };
        } else res = { tk: 'name', name: t.v, at: t };
        continue;
      }
      break;
    }
    if (!res) {
      if (!name && !sign && !long && !short) {
        const t = cur();
        fail(`Mi aspettavo un tipo, ma ho trovato ${show(t)}`, t);
      }
      const u = sign === 'unsigned';
      let n = name || 'int';
      if (n === 'char') n = u ? 'uchar' : sign ? 'schar' : 'char';
      else if (short) n = u ? 'ushort' : 'short';
      else if (n === 'int') n = long >= 2 ? (u ? 'ullong' : 'llong') : long ? (u ? 'ulong' : 'long') : u ? 'uint' : 'int';
      res = { tk: 'prim', name: n };
      if (n === 'auto') res = { tk: 'auto' };
    }
    return { ...res, cst, line: from.line, start: from.start, end: tokens[p - 1].end };
  }
  function pointers(t) {
    for (;;) {
      if (accept('*')) { t = { tk: 'ptr', of: t }; if (accept('const')) t.cst = true; }
      else if (is('&&')) fail('I riferimenti && non sono supportati');
      else if (accept('&')) t = { tk: 'ref', of: t };
      else return t;
    }
  }
  const typeId = () => pointers(baseType());
  function dims(t, allowEmpty) {
    const ds = [];
    while (is('[')) {
      const at = next();
      if (is(']')) { if (ds.length || !allowEmpty) fail('Qui serve la dimensione dell\'array', at); ds.push({ d: null, at }); }
      else ds.push({ d: assignment(), at });
      expect(']', "per chiudere la dimensione dell'array");
    }
    for (let i = ds.length - 1; i >= 0; i--) t = { tk: 'arr', of: t, dim: ds[i].d, at: ds[i].at };
    return t;
  }

  // ---------- dichiarazioni ----------
  function initList() {
    const from = expect('{'), items = [];
    while (!is('}')) { items.push(is('{') ? initList() : assignment()); if (!accept(',')) break; }
    expect('}', 'per chiudere la lista di valori');
    return node('list', from, { items });
  }
  function declarators(base, first) {
    const vars = [];
    do {
      const from = first && !vars.length ? first.from : cur();
      let t = pointers(base);
      if (is('(')) fail('I puntatori a funzione o ad array non sono supportati');
      const id = ident('nome della variabile');
      t = dims(t, true);
      let init = null, form = null;
      if (accept('=')) { init = is('{') ? initList() : assignment(); form = init.n === 'list' ? 'list' : 'copy'; }
      else if (is('{')) { init = initList(); form = 'list'; }
      else if (accept('(')) {
        const args = [assignment()];
        while (accept(',')) args.push(assignment());
        expect(')'); init = node('args', id, { items: args }); form = 'ctor';
      }
      vars.push(node('var', from, { name: id.v, type: t, init, form, at: id }));
    } while (accept(','));
    return vars;
  }
  function structDef() {
    const from = next(), id = ident('nome della struct');
    userTypes.add(id.v);
    expect('{');
    const fields = [];
    while (!is('}')) {
      if (cur().t === 'eof') expect('}');
      if (is('public')) { next(); expect(':'); continue; }
      const base = baseType();
      if (peek().v === '(' || is('(')) fail('Le funzioni dentro le struct non sono supportate', cur(), 'Scrivi una funzione normale che riceve la struct come parametro.');
      for (const v of declarators(base)) fields.push(v);
      expect(';');
    }
    expect('}');
    const def = node('struct', from, { name: id.v, fields, at: id });
    if (!is(';') && !is('*') && cur().t !== 'id') fail(`Manca un punto e virgola dopo la } della struct ${id.v}`, tokens[p - 1]);
    const vars = is(';') ? [] : declarators({ tk: 'name', name: id.v, at: id });
    if (!is(';')) fail(`Manca un punto e virgola dopo la } della struct ${id.v}`, tokens[p - 1]);
    next();
    return vars.length ? [def, node('decl', from, { vars })] : [def];
  }
  function enumDef() {
    const from = next(); accept('class');
    const id = cur().t === 'id' ? next() : null;
    if (id) userTypes.add(id.v);
    expect('{');
    const items = [];
    while (!is('}')) { const n = ident('nome'); items.push({ name: n.v, at: n, val: accept('=') ? ternary() : null }); if (!accept(',')) break; }
    expect('}'); expect(';');
    return node('enum', from, { name: id?.v, items });
  }
  function typedefs() {
    const from = next();
    if (from.v === 'typedef') {
      const t = pointers(baseType()), id = ident('nome del tipo');
      userTypes.add(id.v); const type = dims(t); expect(';');
      return node('typedef', from, { name: id.v, type });
    }
    if (accept('namespace')) {
      const id = ident('nome del namespace');
      if (id.v !== 'std') fail(`Non esiste il namespace "${id.v}"`, id, 'Volevi scrivere "using namespace std;"?');
      expect(';'); usingStd = true; return null;
    }
    if (cur().v === 'std') { next(); expect('::'); next(); expect(';'); usingStd = true; return null; }
    const id = ident('nome del tipo'); expect('='); userTypes.add(id.v); const type = typeId(); expect(';');
    return node('typedef', from, { name: id.v, type });
  }

  function topLevel() {
    const t = cur();
    if (accept(';')) return [];
    if (t.t === 'kw' && NOT_YET[t.v]) fail(NOT_YET[t.v] + ' (per ora)', t);
    if (is('using') || is('typedef')) { const d = typedefs(); return d ? [d] : []; }
    if (is('struct') && peek(2).v === '{') return structDef();
    if (is('enum')) return [enumDef()];
    if (!isTypeAt(p)) {
      if (t.t === 'id' && peek().v === '(') fail(`Manca il tipo restituito dalla funzione "${t.v}"`, t, t.v === 'main' ? 'Scrivi int main().' : 'Se non restituisce niente usa void.');
      if (is('}')) fail('Questa } è di troppo', t, 'Controlla di non aver chiuso una graffa due volte.');
      if (t.t === 'id' && peek().t === 'id') fail(`Non conosco il tipo "${t.v}"`, t);
      fail(`Fuori dalle funzioni ci possono stare solo dichiarazioni: ${show(t)} qui non va`, t);
    }
    const from = cur(), base = baseType(), save = p, rt = pointers(base);
    if (cur().t === 'id' && peek().v === '(' && (peek(2).v === ')' || isTypeAt(p + 2))) {
      const id = next(); next();
      const params = [];
      if (is('void') && peek().v === ')') next();
      while (!is(')')) {
        const pf = cur();
        let pt = pointers(baseType());
        const pn = cur().t === 'id' ? next() : null;
        pt = dims(pt, true);
        params.push(node('param', pf, { name: pn?.v, type: pt, at: pn || pf, def: accept('=') ? assignment() : null }));
        if (!accept(',')) break;
      }
      expect(')', 'dopo i parametri');
      const head = { name: id.v, ret: rt, params, at: id };
      if (accept(';')) return [node('proto', from, head)];
      if (!is('{')) fail(`Mi aspettavo la { che apre la funzione ${id.v}`, tokens[p - 1]);
      const body = block();
      return [node('func', from, { ...head, body })];
    }
    p = save;
    const vars = declarators(base, { from }); expect(';');
    return [node('decl', from, { vars })];
  }

  // ---------- istruzioni ----------
  function block() {
    const from = expect('{'), body = [];
    while (!is('}')) { if (cur().t === 'eof') expect('}'); const s = statement(); if (s) body.push(...[s].flat()); }
    const close = next();
    return node('block', from, { body, close });
  }
  function simpleDecl() {
    const from = cur(), vars = declarators(baseType(), { from });
    return node('decl', from, { vars });
  }
  function statement() {
    const t = cur();
    if (is('{')) return block();
    if (accept(';')) return node('empty', t, {});
    if (t.t === 'kw') {
      if (NOT_YET[t.v]) fail(NOT_YET[t.v] + ' (per ora)', t);
      switch (t.v) {
        case 'if': {
          next(); expect('(', 'dopo if'); const c = expr(); expect(')', 'per chiudere la condizione');
          const emptyAt = is(';') ? cur() : null;
          const a = statement(), b = accept('else') ? statement() : null;
          return node('if', t, { c, a, b, emptyAt });
        }
        case 'else': fail('Questo else non ha un if a cui appartenere', t, 'Spesso è colpa di un ; subito dopo la condizione, o di graffe mancanti.');
        case 'while': {
          next(); expect('(', 'dopo while'); const c = expr(); expect(')', 'per chiudere la condizione');
          const emptyAt = is(';') ? cur() : null;
          return node('while', t, { c, emptyAt, body: statement() });
        }
        case 'do': {
          next(); const body = statement();
          if (!accept('while')) fail('Dopo il blocco del do ci vuole while (condizione);');
          expect('('); const c = expr(); expect(')'); expect(';');
          return node('do', t, { body, c });
        }
        case 'for': return forStmt();
        case 'switch': {
          next(); expect('('); const v = expr(); expect(')'); expect('{');
          const cases = [];
          while (!is('}')) {
            if (cur().t === 'eof') expect('}');
            const ct = cur();
            if (accept('case')) { const e = ternary(); expect(':', 'dopo il valore del case'); cases.push(node('case', ct, { e, body: [] })); }
            else if (accept('default')) { expect(':', 'dopo default'); cases.push(node('case', ct, { e: null, body: [] })); }
            else {
              if (!cases.length) fail('Dentro lo switch la prima cosa deve essere un case', ct);
              const s = statement(); if (s) cases.at(-1).body.push(...[s].flat());
            }
          }
          next();
          return node('switch', t, { v, cases });
        }
        case 'break': case 'continue': next(); expect(';'); return node(t.v, t, {});
        case 'return': { next(); const e = is(';') ? null : is('{') ? initList() : expr(); expect(';'); return node('return', t, { e }); }
        case 'struct': if (peek(2).v === '{') return structDef(); break;
        case 'enum': return enumDef();
        case 'using': case 'typedef': return typedefs();
      }
    }
    if (isTypeAt(p) && !(['(', '{'].includes(peek().v))) { const d = simpleDecl(); expect(';'); return d; }
    if (t.t === 'id' && peek().t === 'id' && t.v !== 'std') fail(`Non conosco il tipo "${t.v}"`, t, 'Una dichiarazione inizia con un tipo: int, double, char, string...');
    const e = expr(); expect(';');
    return node('expr', t, { e });
  }
  function forStmt() {
    const t = next(); expect('(', 'dopo for');
    let init = null;
    if (!is(';')) {
      if (isTypeAt(p)) {
        const save = p, base = baseType(), ty = pointers(base);
        if (cur().t === 'id' && peek().v === ':') {
          const id = next(); next();
          const range = is('{') ? fail('Metti i valori in un array prima di scorrerli') : expr(); expect(')');
          return node('range', t, { name: id.v, at: id, type: ty, range, body: statement() });
        }
        p = save; init = simpleDecl();
      } else { const f = cur(); init = node('expr', f, { e: expr() }); init.end = tokens[p - 1].end; }
    }
    if (is(',')) fail('Nel for le tre parti si separano con il punto e virgola, non con la virgola');
    expect(';'); const c = is(';') ? null : expr();
    expect(';'); const inc = is(')') ? null : expr();
    expect(')', 'per chiudere il for');
    const emptyAt = is(';') ? cur() : null;
    return node('for', t, { init, c, inc, emptyAt, body: statement() });
  }

  // ---------- espressioni ----------
  function expr() {
    const from = cur(); let e = assignment();
    while (accept(',')) e = node('comma', from, { a: e, b: assignment() });
    return e;
  }
  function assignment() {
    const from = cur(), l = ternary();
    if (cur().t === 'op' && ASSIGN.has(cur().v)) {
      const op = next(), r = is('{') ? initList() : assignment();
      return node('assign', from, { op: op.v, l, r });
    }
    return l;
  }
  function ternary() {
    const from = cur(), c = binary(1);
    if (!accept('?')) return c;
    const a = assignment(); expect(':', "nell'operatore ? :");
    return node('cond', from, { c, a, b: assignment() });
  }
  function binary(min) {
    const from = cur(); let l = unary();
    for (;;) {
      const op = cur(), pr = op.t === 'op' ? BIN[op.v] : 0;
      if (!pr || pr < min) return l;
      next();
      const r = binary(pr + 1);
      l = node('bin', from, { op: op.v, a: l, b: r, at: op });
    }
  }
  function unary() {
    const t = cur();
    if (t.t === 'op') {
      if (['-', '+', '!', '~', '*', '&'].includes(t.v)) { next(); const e = unary(); return node('un', t, { op: t.v, e }); }
      if (t.v === '++' || t.v === '--') { next(); const e = unary(); return node('inc', t, { d: t.v === '++' ? 1 : -1, pre: true, e }); }
      if (t.v === '(' && isTypeAt(p + 1)) {
        next(); const ty = typeId(); expect(')', 'dopo il tipo della conversione');
        const e = unary(); return node('cast', t, { type: ty, e });
      }
    }
    if (t.t === 'kw') {
      if (t.v === 'sizeof') {
        next();
        if (is('(') && isTypeAt(p + 1)) { next(); const ty = dims(typeId()); expect(')'); return node('sizeof', t, { type: ty }); }
        const e = unary(); return node('sizeof', t, { e });
      }
      if (t.v === 'new') {
        next(); let ty = baseType();
        while (accept('*')) ty = { tk: 'ptr', of: ty };
        let count = null, init = null;
        if (accept('[')) { count = expr(); expect(']'); if (is('[')) fail('new con più dimensioni non è supportato', cur(), 'Alloca un array di puntatori, una riga alla volta.'); }
        if (is('{')) init = initList();
        else if (accept('(')) { const items = []; while (!is(')')) { items.push(assignment()); if (!accept(',')) break; } expect(')'); init = node('args', t, { items }); }
        return node('new', t, { type: ty, count, init });
      }
      if (t.v === 'delete') { next(); const a = !!accept('['); if (a) expect(']'); const e = unary(); return node('delete', t, { arr: a, e }); }
    }
    return postfix();
  }
  function postfix() {
    const from = cur(); let e = primary();
    for (;;) {
      if (accept('[')) { const i = expr(); expect(']', "per chiudere l'indice"); e = node('index', from, { a: e, i }); }
      else if (accept('(')) {
        const args = [];
        while (!is(')')) { args.push(is('{') ? initList() : assignment()); if (!accept(',')) break; }
        expect(')', 'per chiudere la chiamata');
        e = node('call', from, { f: e, args });
      } else if (is('.') || is('->')) {
        const op = next(), id = ident('nome del campo');
        e = node('member', from, { o: e, name: id.v, arrow: op.v === '->', at: id });
      } else if (is('++') || is('--')) { const op = next(); e = node('inc', from, { d: op.v === '++' ? 1 : -1, pre: false, e }); }
      else return e;
    }
  }
  function primary() {
    const t = cur();
    switch (t.t) {
      case 'num': next(); return node('num', t, { v: t.v, f: t.f, suf: t.suf, dec: t.dec });
      case 'chr': next(); return node('chr', t, { v: t.v });
      case 'str': { let v = ''; while (cur().t === 'str') v += next().v; return node('str', t, { v }); }
      case 'kw':
        if (t.v === 'true' || t.v === 'false') { next(); return node('bool', t, { v: t.v === 'true' ? 1 : 0 }); }
        if (t.v === 'nullptr') { next(); return node('null', t, {}); }
        if (t.v === 'static_cast') { next(); expect('<'); const ty = typeId(); expect('>'); expect('('); const e = expr(); expect(')'); return node('cast', t, { type: ty, e }); }
        if (NOT_YET[t.v]) fail(NOT_YET[t.v] + ' (per ora)', t);
        break;
      case 'id': break;
      case 'op':
        if (accept('(')) { const e = expr(); expect(')', 'per chiudere la parentesi'); return { ...e, paren: true, start: t.start, end: tokens[p - 1].end }; }
        if (t.v === '[') fail('Le lambda non sono supportate (per ora)', t);
    }
    // Conversioni funzionali: int(x), double(x), string("..."), Punto{1, 2}
    if (isTypeAt(p) && t.v !== 'const') {
      const ty = baseType();
      if (is('{')) return node('tmp', t, { type: ty, init: initList() });
      if (!accept('(')) fail(`Qui "${t.v}" non ci può stare: serve un valore`, t, 'Un tipo si scrive solo quando dichiari la variabile, non quando la usi.');
      const items = []; while (!is(')')) { items.push(assignment()); if (!accept(',')) break; } expect(')');
      if (items.length === 1) return node('cast', t, { type: ty, e: items[0] });
      return node('tmp', t, { type: ty, init: node('args', t, { items }) });
    }
    if (t.t === 'id') {
      next();
      if (t.v === 'std' && accept('::')) { const id = ident('nome'); return node('id', id, { name: id.v, std: true }); }
      if (t.v === 'string' && accept('::')) { const id = ident('nome'); if (id.v !== 'npos') fail('Non riconosco string::' + id.v, id); return node('npos', t, {}); }
      if (is('::')) fail(`Non conosco "${t.v}::"`, t);
      return node('id', t, { name: t.v });
    }
    if (is(')') || is(';') || is(']') || is('}')) fail(`Qui manca un valore, prima di "${t.v}"`, t);
    fail(`Non mi aspettavo ${show(t)} qui`, t);
  }

  const decls = [];
  while (cur().t !== 'eof') decls.push(...topLevel());
  return { decls, includes, usingStd };
}
