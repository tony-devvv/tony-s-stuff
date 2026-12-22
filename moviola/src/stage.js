// Disegna la memoria come HTML e le frecce dei puntatori come SVG.
import { DYES } from './film.js';
import { isNum, BOOL, CHAR } from './types.js';
import { fromBytes } from './lexer.js';

export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export function render(state, changed, inspector) {
  const { marks } = state, hit = v => { for (const c of changed) if (c.addr < v.addr + v.size && c.addr + c.size > v.addr) return true; return false; };
  const attrs = v => `data-a="${v.addr}" data-s="${v.size}" title="${esc(v.type)}"`;
  const leaf = (v, cls = '') => {
    const p = v.k === 'ptr' && v.target ? ` data-to="${v.target}"` : '', c = [cls, 'v', v.none && 'none', v.dead && 'dead', hit(v) && 'new'].filter(Boolean).join(' ');
    return `<button class="${c}" ${attrs(v)}${p}>${v.k === 'ptr' && v.target && !v.dead ? '●' : esc(v.text)}</button>`;
  };
  function value(v, name) {
    if (v.k === 'val' || v.k === 'ptr') return leaf(v);
    if (v.k === 'ref') return `<span class="v" data-to="${v.target}" title="${esc(v.type)}">↗ ${esc(inspector.nameOf(v.target) ?? '')}</span>`;
    if (v.k === 'struct') return `<div class="obj" data-a="${v.addr}">${v.fields.map(f => item(f.name, f.v)).join('')}</div>`;
    if (v.k === 'arr') return array(v, name);
    return '';
  }
  function array(v) {
    if (!v.n) return `<span class="v" data-a="${v.addr}">vuoto</span>`;
    const more = v.more > 0 ? `<span class="more">e altri ${v.more} elementi</span>` : '';
    if (v.items[0].k === 'arr' && v.items.every(r => r.items.every(x => x.k === 'val'))) {
      const cols = Math.max(...v.items.map(r => r.items.length));
      return `<div class="grid" data-a="${v.base}" style="grid-template-columns:repeat(${cols},minmax(32px,auto))">${v.items.map(r => r.items.map(x => leaf(x, x.code <= 8 && !x.none && Number(x.v) ? 'on' : '')).join('') + '<i></i>'.repeat(cols - r.items.length)).join('')}</div>${more}`;
    }
    if (v.items[0].k === 'struct' || v.items[0].k === 'arr') return `<div class="obj" data-a="${v.base}">${v.items.map((x, i) => item(`[${i}]`, x)).join('')}</div>${more}`;
    const nums = isNum(v.of) && v.of.code !== CHAR ? v.items.filter(x => !x.none).map(x => Number(x.v)) : [];
    const max = Math.max(0, ...nums), bars = v.of.code !== BOOL && nums.length > 0 && v.n > 2 && v.n <= 64 && max > 0 && nums.every(x => x >= 0 && Number.isFinite(x));
    const wide = v.of.k === 'prim' && v.of.name === 'string' || v.items.some(x => x.text?.length > 5) ? ' wide' : '';
    return `<div class="cells" data-a="${v.base}"${wide ? '' : ` style="width:${v.items.length * 44}px;max-width:100%"`}>${v.items.map((x, i) => {
      const m = marks.get(x.addr), t = v.of.code === BOOL && !x.none ? { ...x, text: x.v ? 'sì' : 'no' } : x;
      return `<div class="c${wide}${hit(x) ? ' new' : ''}">${bars ? `<div class="tall"><i style="height:${x.none ? 0 : Math.max(3, Number(x.v) / max * 100)}%"></i></div>` : '<i></i>'}${leaf(t)}<small>${i}${m ? `<b>${esc(m.join(' '))}</b>` : ''}</small></div>`;
    }).join('')}</div>${more}`;
  }
  const item = (name, v) => `<div class="var${v.k === 'arr' && v.n > 6 && v.items[0].k !== 'arr' ? ' wide' : ''}"><span>${esc(name)}</span>${value(v, name)}</div>`;

  const fr = state.frames.map((f, i) => ({ ...f, i })).reverse(), show = fr.length > 7 ? [...fr.slice(0, 5), null, fr.at(-1)] : fr;
  const html = show.map((f, i) => {
    if (!f) return `<p class="more">… altre ${fr.length - 6} chiamate aperte …</p>`;
    return `<section class="frame${i ? ' old' : ''}" style="--dye:${DYES[inspector.prog.funcs.findIndex(x => x.name === f.name) % DYES.length]}"><h2>${esc(f.name)}<small>${i ? `in attesa alla riga ${f.line}` : `riga ${f.line}`}</small></h2><div class="vars">${f.vars.map(v => item(v.name, v.v)).join('') || '<span class="more">Ancora nessuna variabile</span>'}</div></section>`;
  });
  const sec = (t, body, cls = '') => `<section class="frame" style="--dye:var(--ink)"><h2>${t}</h2><div class="vars ${cls}">${body}</div></section>`;
  if (state.heap.length) html.splice(Math.min(1, html.length), 0, sec('Memoria creata con new', state.heap.map(h => (h.v ? `<div class="var">${value(h.v)}</div>` : '')).join(''), 'heap'));
  if (state.globals.length) html.splice(Math.min(1, html.length), 0, sec('Variabili globali', state.globals.map(g => item(g.name, g.v)).join('')));
  return html.join('') || '<p class="empty">Qui compaiono le variabili appena il programma parte.</p>';
}

export function arrows(stage, svg) {
  const o = stage.getBoundingClientRect(), sx = stage.scrollLeft - o.left - stage.clientLeft, sy = stage.scrollTop - o.top - stage.clientTop, out = [];
  const byAddr = new Map(); for (const e of stage.querySelectorAll('[data-a]')) { const a = e.dataset.a; if (!byAddr.has(a) || !e.matches('.v')) byAddr.set(a, e); }
  for (const e of stage.querySelectorAll('[data-to]')) {
    let t = byAddr.get(e.dataset.to); if (!t || t === e) continue;
    if (t.contains(e)) continue;
    const a = e.getBoundingClientRect(), b = t.getBoundingClientRect();
    const x1 = a.right + sx - 8, y1 = a.top + a.height / 2 + sy, right = b.left > a.right, below = b.top > a.bottom;
    let x2, y2, d;
    if (right) { x2 = b.left + sx - 2; y2 = b.top + Math.min(b.height / 2, 24) + sy; const m = Math.max(24, (x2 - x1) / 2); d = `M${x1} ${y1}C${x1 + m} ${y1} ${x2 - m} ${y2} ${x2} ${y2}`; out.push(head(x2, y2, 0)); }
    else { x2 = b.left + Math.min(26, b.width / 2) + sx; y2 = (below ? b.top - 2 : b.bottom + 2) + sy; const s = below ? 1 : -1, m = Math.max(30, Math.abs(y2 - y1) / 2); d = `M${x1} ${y1}C${x1 + 40} ${y1 + s * 10} ${x2} ${y2 - s * m} ${x2} ${y2}`; out.push(head(x2, y2, below ? 90 : -90)); }
    out.push(`<path d="${d}"/><circle cx="${x1}" cy="${y1}" r="3"/>`);
  }
  svg.setAttribute('width', stage.scrollWidth - 2); svg.setAttribute('height', 1); svg.innerHTML = out.join('');
}
const head = (x, y, r) => `<polygon points="0,0 -9,-5 -9,5" transform="translate(${x} ${y}) rotate(${r})"/>`;

export function consoleHtml(vm, atEnd) {
  const cut = vm.outLen, parts = []; let p = 0;
  const show = s => { const t = fromBytes(s); return esc(t); };
  for (const e of vm.echo) { if (e.tick >= vm.tick && !(atEnd && e.tick < vm.maxTick)) break; parts.push(show(vm.out.slice(p, e.at)), `<em>${show(e.text)}</em>\n`); p = e.at; }
  parts.push(show(vm.out.slice(p, cut))); const next = vm.out.slice(cut);
  return parts.join('') + (next ? `<s>${show(next.slice(0, 4000))}</s>` : '');
}
