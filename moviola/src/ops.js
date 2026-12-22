// Istruzioni della macchina virtuale. Il numero accanto è quanti operandi
// seguono l'opcode nel codice.
const defs = {
  HALT: 0, STEP: 1, PUSH: 1, PUSHI: 1, LEA: 1, LEAG: 1, LEAO: 3, LEAGO: 2, LDL: 2, STL: 2, LOAD: 1, STORE: 1, STOREK: 1,
  DUP: 0, POP: 0, XCH: 0, ROT3: 0, ADDK: 1, IDX: 2, PADD: 2, PDIFF: 1, CHKP: 1,
  ADDI: 0, SUBI: 0, MULI: 0, LTI: 0, LEI: 0, GTI: 0, GEI: 0, EQI: 0, NEI: 0,
  BIN: 2, NEG: 1, BNOT: 1, NOT: 0, CONV: 2, JMP: 1, JZ: 1, JNZ: 1, JZK: 1, JNZK: 1, INC: 3, INCL: 2,
  CALL: 1, RET: 1, NORET: 0, SCOPE: 1, UNINIT: 2, ZERO: 1, DEFINIT: 1, COPYT: 1, NEW: 2, DEL: 1,
  OUT: 1, OUTP: 0, MANIP: 1, READ: 1, READS: 1, GETLINE: 0, INOK: 0, INCLR: 0, IGNORE: 0, EXIT: 0,
  MATH: 1, MINMAX: 2, SGET: 0, SSET: 0, SOP: 2, C2S: 0, CSTR: 1, TOSTR: 1, CTYPE: 1,
  VSIZE: 0, VIDX: 1, VPUSH: 1, VPOP: 1, VCLEAR: 0, VRESIZE: 2, VPTR: 2, VERASE: 1, VINSERT: 1,
  SORT: 2, REVERSE: 1, FILL: 1, RAND: 0, SRAND: 0, TIME: 0,
};
export const OP = {}, ARITY = [], NAMES = [];
Object.entries(defs).forEach(([name, n], i) => { OP[name] = i; ARITY[i] = n; NAMES[i] = name; });

export const MATH = ['sqrt', 'floor', 'ceil', 'round', 'fabs', 'sin', 'cos', 'tan', 'log', 'log10', 'log2', 'exp', 'atan', 'asin', 'acos', 'cbrt', 'trunc'];
export const MATH2 = ['pow', 'fmod', 'atan2', 'hypot'];
export const CTYPE = ['toupper', 'tolower', 'isdigit', 'isalpha', 'isspace', 'isupper', 'islower', 'isalnum', 'ispunct'];
export const SOP = ['size', 'empty', 'substr', 'find', 'push_back', 'pop_back', 'append', 'clear', 'erase', 'insert', 'stoi', 'stod', 'rfind'];
