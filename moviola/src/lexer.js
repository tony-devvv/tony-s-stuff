// Dal testo ai token. Gestisce anche la fetta di preprocessore che serve
// davvero: #include e #define di costanti.

export class CppError extends Error {
  constructor(message, at, hint) {
    super(message);
    this.line = at?.line ?? 1;
    this.start = at?.start ?? 0;
    this.end = at?.end ?? this.start + 1;
    this.hint = hint;
  }
}

export const KEYWORDS = new Set(('auto bool break case char const constexpr continue default delete do double else enum ' +
  'false float for if int long new nullptr return short signed sizeof static static_cast struct switch true typedef ' +
  'unsigned using void while namespace class template public private protected virtual this try catch throw goto ' +
  'operator friend inline').split(' '));

const HEADERS = new Set(('iostream iomanip string vector cmath cstdlib ctime algorithm cstring climits cfloat limits ' +
  'cctype utility math.h stdlib.h time.h string.h stdio.h cstdio bits/stdc++.h numeric array').split(' '));

const OPS = ['<<=', '>>=', '...', '::', '->', '++', '--', '<<', '>>', '<=', '>=', '==', '!=', '&&', '||',
  '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', ...'+-*/%=<>!&|^~?:;,.(){}[]'];
const ESC = { n: 10, t: 9, r: 13, 0: 0, '\\': 92, "'": 39, '"': 34, a: 7, b: 8, f: 12, v: 11 };

// Dentro la VM una stringa è una sequenza di byte UTF-8, come in C++:
// per questo "è".size() vale 2 anche qui.
export const toBytes = s => {
  let r = '';
  for (const b of new TextEncoder().encode(s)) r += String.fromCharCode(b);
  return r;
};
export const fromBytes = s => new TextDecoder().decode(Uint8Array.from(s, c => c.charCodeAt(0)));

export function lex(src, { tolerant = false } = {}) {
  const out = [], includes = new Set(), macros = new Map();
  let i = 0, line = 1;
  const at = (start, end) => ({ line, start, end });
  const fail = (m, s, e, h) => { throw new CppError(m, at(s, e), h); };

  const push = (t, v, start, extra) => {
    const tok = { t, v, line, start, end: i, ...extra };
    if (t === 'id' && macros.has(v)) for (const m of macros.get(v)) out.push({ ...m, line, start, end: i });
    else out.push(tok);
  };

  const escape = q => {
    // i punta dopo il backslash
    const c = src[i];
    if (c === 'x') {
      const m = /^x([0-9a-fA-F]{1,2})/.exec(src.slice(i, i + 3));
      if (!m) fail('Sequenza \\x non valida', i - 1, i + 1);
      i += m[0].length; return parseInt(m[1], 16);
    }
    if (!(c in ESC)) fail(`Sequenza di escape sconosciuta: \\${c}`, i - 1, i + 1);
    i++; return ESC[c];
  };

  while (i < src.length) {
    const c = src[i], s = i;
    if (c === '\n') { line++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r' || c === '\u00a0') { i++; continue; }
    if (c === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i++;
      if (tolerant) out.push({ t: 'com', start: s, end: i });
      continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      const e = src.indexOf('*/', i + 2);
      if (e < 0 && !tolerant) fail('Commento /* mai chiuso', s, s + 2, 'Aggiungi */ alla fine del commento.');
      i = e < 0 ? src.length : e + 2;
      if (tolerant) out.push({ t: 'com', start: s, end: i });
      for (let j = s; j < i; j++) if (src[j] === '\n') line++;
      continue;
    }
    if (c === '#') {
      while (i < src.length && src[i] !== '\n') i++;
      if (tolerant) { out.push({ t: 'pre', start: s, end: i }); continue; }
      const text = src.slice(s, i).replace(/\/\/.*/, '').trim();
      let m;
      if ((m = /^#\s*include\s*[<"]([^>"]+)[>"]$/.exec(text))) {
        if (!HEADERS.has(m[1])) fail(`Non conosco la libreria <${m[1]}>`, s, i, 'Controlla come è scritta: le più comuni sono <iostream>, <string>, <cmath>.');
        includes.add(m[1]);
      } else if (/^#\s*include/.test(text)) {
        fail('#include scritto male', s, i, 'La forma giusta è #include <iostream>');
      } else if ((m = /^#\s*define\s+([A-Za-z_]\w*)(\(?)(.*)$/.exec(text))) {
        if (m[2]) fail('Le macro con parametri non sono supportate', s, i, 'Scrivi una funzione al suo posto.');
        macros.set(m[1], lex(m[3]).tokens.slice(0, -1));
      } else if (!/^#\s*(pragma|ifndef|endif|ifdef)/.test(text)) fail('Direttiva del preprocessore non supportata', s, i);
      continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      while (i < src.length && /\w/.test(src[i])) i++;
      const w = src.slice(s, i);
      push(KEYWORDS.has(w) ? 'kw' : 'id', w, s);
      continue;
    }
    if (/\d/.test(c) || (c === '.' && /\d/.test(src[i + 1] || ''))) {
      const m = /^(0[xX][\da-fA-F']+|0[bB][01']+|(\d[\d']*)?\.?\d*([eE][+-]?\d+)?)([a-zA-Z_]\w*)?/.exec(src.slice(i, i + 80));
      i += m[0].length;
      const body = m[1].replace(/'/g, ''), suf = (m[4] || '').toLowerCase();
      const isF = !/^0[xXbB]/.test(body) && /[.eE]/.test(body);
      if (!(isF ? /^(f|l)?$/ : /^(u|l|ul|lu|ll|ull|llu)?$/).test(suf) && !tolerant) {
        fail(`"${m[0]}" non è un numero né un nome valido`, s, i, 'Il nome di una variabile non può iniziare con una cifra.');
      }
      if (isF) push('num', parseFloat(body), s, { f: true, suf });
      else {
        let v = 0n;
        try { v = BigInt(/^0[0-7]+$/.test(body) ? '0o' + body.slice(1) : body); } catch { if (!tolerant) fail('Numero scritto male', s, i); }
        push('num', v, s, { f: false, suf, dec: !/^0./.test(body) });
      }
      continue;
    }
    if (c === '"' || c === "'") {
      i++;
      let v = '';
      while (i < src.length && src[i] !== c && src[i] !== '\n') {
        if (src[i] === '\\') { i++; if (tolerant) i++; else v += String.fromCharCode(escape(c)); }
        else { const cp = String.fromCodePoint(src.codePointAt(i)); v += tolerant ? '' : toBytes(cp); i += cp.length; }
      }
      if (src[i] !== c) {
        if (!tolerant) fail(c === '"' ? 'Virgolette mai chiuse' : 'Apice mai chiuso', s, i, `Manca ${c} alla fine.`);
      } else i++;
      if (c === '"') push('str', v, s);
      else {
        if (!tolerant && v.length !== 1) {
          fail(v.length ? 'Tra apici singoli ci sta un solo carattere' : 'Carattere vuoto', s, i,
            v.length ? 'Per un testo usa le virgolette doppie: "ciao".' : undefined);
        }
        push('chr', tolerant ? 0 : v.charCodeAt(0) << 24 >> 24, s);
      }
      continue;
    }
    const op = OPS.find(o => src.startsWith(o, i));
    if (!op) {
      if (tolerant) { i++; continue; }
      fail(`Carattere inatteso: ${c}`, s, s + 1, /[“”‘’]/.test(c) ? 'Sono virgolette tipografiche, copiate da un documento: riscrivile a mano.' : undefined);
    }
    i += op.length;
    push('op', op, s);
  }
  out.push({ t: 'eof', v: 'fine del file', line, start: src.length, end: src.length });
  return { tokens: out, includes };
}
