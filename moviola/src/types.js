// Sistema dei tipi. I tipi primitivi hanno un "code" numerico che la VM usa
// per sapere come leggere e scrivere i byte.

export const BOOL = 0, CHAR = 1, UCHAR = 2, SHORT = 3, USHORT = 4, INT = 5, UINT = 6,
  I64 = 7, U64 = 8, FLOAT = 9, DOUBLE = 10, STR = 11, PTR = 12;

const prim = (name, code, size) => ({ k: 'prim', name, code, size, align: Math.min(size, 8) });

export const T = {
  bool: prim('bool', BOOL, 1),
  char: prim('char', CHAR, 1),
  schar: prim('signed char', CHAR, 1),
  uchar: prim('unsigned char', UCHAR, 1),
  short: prim('short', SHORT, 2),
  ushort: prim('unsigned short', USHORT, 2),
  int: prim('int', INT, 4),
  uint: prim('unsigned int', UINT, 4),
  long: prim('long', I64, 8),
  ulong: prim('unsigned long', U64, 8),
  llong: prim('long long', I64, 8),
  ullong: prim('unsigned long long', U64, 8),
  float: prim('float', FLOAT, 4),
  double: prim('double', DOUBLE, 8),
  string: prim('string', STR, 32),
  void: { k: 'void', name: 'void', size: 0, align: 1 },
  ostream: { k: 'ostream', name: 'ostream', size: 0 },
  istream: { k: 'istream', name: 'istream', size: 0 },
  manip: { k: 'manip', name: 'manipolatore', size: 0 },
  list: { k: 'list', name: 'lista { }', size: 0 },
};

export const ptr = to => ({ k: 'ptr', to, size: 8, align: 8, code: PTR });
export const ref = to => ({ k: 'ref', to, size: 8, align: 8, code: PTR });
export const arr = (of, n) => ({ k: 'arr', of, n, size: of.size * n, align: of.align });
export const vec = of => ({ k: 'vec', of, size: 24, align: 8 });
T.null = { ...ptr(T.void), isNull: true };

export const constOf = t => (t.cst ? t : { ...t, cst: true });
export const unconst = t => (t.cst ? { ...t, cst: false } : t);

export const isInt = t => t.k === 'prim' && t.code <= U64;
export const isFloat = t => t.k === 'prim' && (t.code === FLOAT || t.code === DOUBLE);
export const isNum = t => t.k === 'prim' && t.code <= DOUBLE;
export const isStr = t => t.k === 'prim' && t.code === STR;
export const isPtr = t => t.k === 'ptr';
export const isScalar = t => t.k === 'prim' || t.k === 'ptr';
export const isAgg = t => t.k === 'struct' || t.k === 'vec';
export const isCharArr = t => t.k === 'arr' && t.of.code === CHAR;

export function typeName(t) {
  switch (t.k) {
    case 'ptr': return t.isNull ? 'nullptr_t' : typeName(t.to) + '*';
    case 'ref': return typeName(t.to) + '&';
    case 'arr': {
      let dims = '', e = t;
      while (e.k === 'arr') { dims += `[${e.n}]`; e = e.of; }
      return typeName(e) + dims;
    }
    case 'vec': return `vector<${typeName(t.of)}>`;
    default: return (t.cst ? 'const ' : '') + t.name;
  }
}

export function same(a, b) {
  if (a.k !== b.k) return false;
  switch (a.k) {
    case 'prim': return a.name === b.name;
    case 'ptr': case 'ref': return same(a.to, b.to);
    case 'arr': return a.n === b.n && same(a.of, b.of);
    case 'vec': return same(a.of, b.of);
    case 'struct': return a.name === b.name;
    default: return true;
  }
}

// Promozione intera e "usual arithmetic conversions" dello standard.
export const promote = t => (t.code < INT ? T.int : unconst(t));
export function common(a, b) {
  if (a.code === DOUBLE || b.code === DOUBLE) return T.double;
  if (a.code === FLOAT || b.code === FLOAT) return T.float;
  a = promote(a); b = promote(b);
  if (a.code === b.code) return a.name === 'long long' ? a : b;
  return a.code > b.code ? a : b;
}
