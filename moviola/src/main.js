import { compile } from './compiler.js';
import { CppError, lex, toBytes } from './lexer.js';
import { VM, addrOf } from './vm.js';
import { Inspector } from './debug.js';
import { Film } from './film.js';
import { render, arrows, consoleHtml, esc } from './stage.js';
import { EXAMPLES } from './examples.js';

const $ = id => document.getElementById(id), src = $('source'), film = new Film($('film'));
const S = { vm: null, ins: null, pos: 0, playing: false, input: '', eof: false, ex: null, run: 0, why: [], error: null, saved: {} };
const fmt = n => n.toLocaleString('it-IT', { useGrouping: 'always' });
const store = { get() { try { return JSON.parse(localStorage.getItem('moviola') || '{}'); } catch { return {}; } }, set(v) { try { localStorage.setItem('moviola', JSON.stringify(v)); } catch { /* memoria non disponibile */ } } };

// ---------- editor ----------
function paint() {
  let out = '', p = 0; const s = src.value;
  for (const t of lex(s, { tolerant: true }).tokens) {
    if (t.t === 'eof') break; out += esc(s.slice(p, t.start));
    const w = esc(s.slice(t.start, t.end)); out += ['kw', 'str', 'chr', 'num', 'com', 'pre'].includes(t.t) ? `<span class="${t.t}">${w}</span>` : w; p = t.end;
  }
  $('paint').innerHTML = out + esc(s.slice(p)) + '\n';
}
function mark() {
  const s = src.value, e = S.error, step = !e && here(); let out = esc(s) + '\n';
  const wrap = (a, b, tag) => esc(s.slice(0, a)) + `<${tag}>${esc(s.slice(a, b))}</${tag}>` + esc(s.slice(b)) + '\n';
  if (e) out = wrap(e.start, Math.max(e.end, e.start + 1), 'u'); else if (step) out = wrap(step.start, step.end, 'mark');
  $('marks').innerHTML = out;
  const n = s.split('\n').length, counts = S.vm && !e ? S.counts : new Map(), now = step?.line, rows = [];
  for (let i = 1; i <= n; i++) rows.push(`<div${i === e?.line ? ' class="bad"' : i === now ? ' class="now"' : ''}>${counts.get(i) > 1 ? `<i>×${short(counts.get(i))}</i>` : ''}${i}</div>`);
  $('gutter').innerHTML = rows.join('');
}
const short = n => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : n);
const here = () => (S.vm && S.pos < S.vm.stepCount ? S.vm.prog.steps[S.vm.steps.info.a[S.pos]] : S.vm?.error ? S.vm.error.info : null);
function reveal(line) {
  const b = $('scroller'), y = (line - 1) * 21; if (y < b.scrollTop + 21 || y > b.scrollTop + b.clientHeight - 63) b.scrollTop = Math.max(0, y - b.clientHeight / 2);
}
src.addEventListener('input', () => { paint(); S.error = null; $('marks').textContent = ''; clearTimeout(S.timer); S.timer = setTimeout(() => build({ keep: true }), 450); });
src.addEventListener('keydown', e => {
  const { selectionStart: a, selectionEnd: b, value: v } = src, put = t => { e.preventDefault(); if (!document.execCommand('insertText', false, t)) { src.setRangeText(t, a, b, 'end'); src.dispatchEvent(new Event('input')); } };
  if (e.key === 'Escape') { S.freeTab = true; return; }
  if (e.key === 'Tab' && !S.freeTab && !e.shiftKey) put('    ');
  else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); build({}); }
  else if (e.key === 'Enter') { const l = v.slice(v.lastIndexOf('\n', a - 1) + 1, a), ind = /^\s*/.exec(l)[0]; put('\n' + ind + (/\{\s*$/.test(l) ? '    ' : '')); }
  else if (e.key === '}' && /^\s{4,}$/.test(v.slice(v.lastIndexOf('\n', a - 1) + 1, a))) { src.setSelectionRange(a - 4, b); put('}'); }
  S.freeTab = false;
});

// ---------- registrazione ----------
async function build({ at, focus, keep }) {
  const id = ++S.run, was = S.vm && S.pos >= S.vm.stepCount ? 1 : S.vm ? S.pos / S.vm.stepCount : 1, wasFocus = film.focus?.name;
  pause(); S.error = null; S.why = [];
  store.set({ code: src.value, ex: S.ex });
  let prog;
  try { prog = compile(src.value); } catch (e) {
    if (!(e instanceof CppError)) { console.error(e); e.message = 'Questo programma ha mandato in crisi il compilatore di Moviola'; e.line = 1; e.start = 0; e.end = 1; }
    S.error = e; S.vm = null; film.vm = null; film.dirty = true; film.draw(); mark(); notes(); ui();
    $('memory').innerHTML = '<p class="empty">Correggi l\'errore qui accanto e la pellicola riparte da sola.</p>'; $('arrows').innerHTML = ''; $('console').textContent = ''; return;
  }
  S.vm = new VM(prog, { input: toBytes(S.input) }); S.vm.eof = S.eof; S.ins = new Inspector(S.vm);
  await record(id); if (id !== S.run) return;
  loaded(); if (S.vm.status === 'input') at = 1; S.pos = Math.round((at ?? (keep ? was : 1)) * S.vm.stepCount);
  place(); const name = focus ?? (keep ? wasFocus : null);
  film.setFocus(name ? findFocus(name) : null); go(S.pos);
}
async function record(id) {
  const vm = S.vm; let t = performance.now();
  while (vm.record(4e5) === 'running') {
    if (performance.now() - t > 40) { $('where').textContent = `Registro… ${fmt(vm.stepCount)} passi`; await new Promise(r => setTimeout(r)); t = performance.now(); if (id !== S.run) return; }
  }
}
function loaded() { S.counts = S.ins.lineCounts(); film.load(S.vm, S.ins); notes(); }
async function resume(text, eof) {
  const f = film.focus?.name, from = S.vm.stepCount; if (text !== null) { S.input += text + '\n'; S.vm.feed(toBytes(text + '\n')); }
  if (eof) S.eof = S.vm.eof = true;
  await record(S.run); loaded(); go(Math.min(from, S.vm.stepCount)); if (f) film.setFocus(findFocus(f));
  go(S.vm.stepCount); if (S.vm.status === 'input') $('answer').focus();
}

// ---------- spostarsi ----------
let raf = 0;
function go(k, quiet) {
  if (!S.vm) return;
  S.pos = Math.max(0, Math.min(S.vm.stepCount, Math.round(k))); if (!quiet) S.follow = true;
  if (!raf) raf = requestAnimationFrame(() => { raf = 0; show(); });
}
// Alla fine del programma le variabili non esistono più: mostriamo l'ultimo
// istante in cui main era ancora in vita.
function place() { const { vm } = S; vm.seekStep(S.pos); if (S.pos >= vm.stepCount && vm.status === 'done' && !vm.frames.length) vm.seekTick(vm.maxTick - 2); }
function show() {
  const { vm, ins } = S; if (!vm) return;
  place(); film.pos = S.pos; if (S.playing || S.follow) film.follow(); S.follow = false; film.draw();
  const w = vm.writes, ch = []; let lo = 0, hi = w.step.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (w.step.a[m] < S.pos - 1) lo = m + 1; else hi = m; }
  for (let i = lo; i < w.step.length && w.step.a[i] === S.pos - 1 && ch.length < 500; i++) ch.push({ addr: w.addr.a[i], size: w.size.a[i] });
  const top = $('stage').scrollTop; $('memory').innerHTML = render(ins.state(), ch, ins); $('stage').scrollTop = top; arrows($('stage'), $('arrows'));
  mark(); const h = here(); if (h && document.activeElement !== src) reveal(h.line);
  const end = S.pos >= vm.stepCount; $('console').innerHTML = consoleHtml(vm, end);
  $('ask').hidden = vm.status !== 'input'; $('forget').hidden = !S.input;
  if (!S.playing) { const o = $('console').querySelector('s'); if (!o) $('out').scrollTop = 1e9; }
  ui();
}
function ui() {
  const { vm } = S, n = vm?.stepCount ?? 0, c = $('film'); $('where').textContent = vm ? `Passo ${fmt(S.pos)} di ${fmt(n)}` : 'Il programma non parte';
  c.setAttribute('aria-valuemax', n); c.setAttribute('aria-valuenow', S.pos); const h = here(); c.setAttribute('aria-valuetext', h ? `Passo ${S.pos}, riga ${h.line}` : `Passo ${S.pos}`);
  for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.m === film.mode);
  const pb = document.querySelector('.play'); pb.innerHTML = icon(S.playing ? 'pause' : 'play'); pb.setAttribute('aria-label', S.playing ? 'Pausa' : 'Riproduci');
}
// Scavalca = stesso livello o più in alto; esci = il chiamante.
function jump(dir, lim) {
  const D = S.vm.steps.depth.a, d = D[Math.min(S.pos, S.vm.stepCount - 1)]; let k = S.pos + dir;
  while (k > 0 && k < S.vm.stepCount && D[k] > d - lim) k += dir; go(k);
}
let last = 0, acc = 0;
const speed = () => 2 * 2 ** (+$('speed').value * 0.9);
function tick(t) {
  if (!S.playing) return; acc += Math.min(200, t - last) / 1000 * speed(); last = t; const n = Math.floor(acc);
  if (n) { acc -= n; go(S.pos + n); if (S.pos >= S.vm.stepCount) pause(); } requestAnimationFrame(tick);
}
function play() { if (!S.vm) return; if (S.pos >= S.vm.stepCount) S.pos = 0; S.playing = true; last = performance.now(); acc = 1; requestAnimationFrame(tick); ui(); }
function pause() { S.playing = false; ui(); }

const P = { start: 'M4 4h3v16H4zM20 4v16L8 12z', back: 'M16 4v16L5 12z', play: 'M6 3l14 9-14 9z', pause: 'M5 4h5v16H5zM14 4h5v16h-5z', fwd: 'M8 4v16l11-8z', over: 'M3 13a9 8 0 0 1 16-4l2-2v8h-8l3-3a6 5 0 0 0-10 1zM10 16h4v4h-4z', out: 'M11 3l6 7h-4v6H9v-6H5zM4 18h14v3H4z', end: 'M17 4h3v16h-3zM4 4l12 8-12 8z' };
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;
const B = [['start', "Vai all'inizio (Home)", () => go(0)], ['back', 'Un passo indietro (←)', () => go(S.pos - 1)], ['play', 'Riproduci (spazio)', () => (S.playing ? pause() : play())], ['fwd', 'Un passo avanti (→)', () => go(S.pos + 1)],
  ['over', 'Scavalca la chiamata (Maiusc →)', () => jump(1, 0)], ['out', 'Esci dalla funzione (↑)', () => jump(1, 1)], ['end', 'Vai alla fine (Fine)', () => go(1e12)]];
$('transport').innerHTML = B.map(([k, t]) => `<button class="${k}" data-k="${k}" aria-label="${t}" title="${t}">${icon(k)}</button>`).join('');
$('transport').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !S.vm) return; if (b.dataset.k !== 'play') pause(); B.find(x => x[0] === b.dataset.k)[2](); });
addEventListener('keydown', e => {
  if (/^(TEXTAREA|SELECT|INPUT)$/.test(e.target.tagName) || !S.vm || e.ctrlKey || e.metaKey || e.altKey) return;
  const act = { ArrowRight: () => (e.shiftKey ? jump(1, 0) : go(S.pos + 1)), ArrowLeft: () => (e.shiftKey ? jump(-1, 0) : go(S.pos - 1)), ArrowUp: () => jump(1, 1), Home: () => go(0), End: () => go(1e12) }[e.key];
  if (act) { e.preventDefault(); pause(); act(); } else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (S.playing) pause(); else play(); }
});

// ---------- pellicola ----------
const cv = $('film'); let drag = null;
cv.addEventListener('pointerdown', e => { if (!S.vm) return; cv.setPointerCapture(e.pointerId); pause(); drag = { x: e.offsetX, call: film.callAt(e.offsetX, e.offsetY) }; go(film.step(e.offsetX), true); });
cv.addEventListener('pointermove', e => {
  if (!S.vm) return; if (drag) { if (Math.abs(e.offsetX - drag.x) > 4) drag.call = -1; go(film.step(e.offsetX), true); }
  const tip = $('tip'), k = Math.min(S.vm.stepCount - 1, Math.floor(film.step(e.offsetX))); let t = '';
  if (k < 0) return;
  if (film.mode === 'calls') { const c = film.callAt(e.offsetX, e.offsetY); if (c >= 0) { const r = S.ins.retText(c); t = S.ins.callText(c) + (r ? ` = ${r}` : ''); } }
  else if (film.mode === 'val' && film.focus) { const f = film.focus, i = Math.floor((e.offsetY - film.top) / film.rows.rh), tr = f.tracks[i], h = tr?.findLast(x => x.step < k); if (h) t = `${f.leaves[i].name} = ${S.ins.text(h.code, h.val)}`; }
  else { const l = S.vm.prog.steps[S.vm.steps.info.a[k]].line; t = `${l}: ${src.value.split('\n')[l - 1].trim()}`; }
  tip.hidden = !t; tip.textContent = t; const half = tip.offsetWidth / 2 + 6; tip.style.left = Math.max(half, Math.min(cv.clientWidth - half, e.offsetX)) + 'px';
});
for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { if (drag?.call >= 0 && film.mode === 'calls') go(S.vm.calls.start.a[drag.call], true); drag = null; });
cv.addEventListener('pointerleave', () => { $('tip').hidden = true; });
cv.addEventListener('wheel', e => { if (!S.vm) return; e.preventDefault(); if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { const w = film.b - film.a, d = e.deltaX / film.w * w; film.view(film.a + d, film.a + d + w); film.draw(); } else film.zoom(Math.exp(e.deltaY * 0.002), film.step(e.offsetX)); }, { passive: false });
$('zin').onclick = () => S.vm && film.zoom(0.5); $('zout').onclick = () => S.vm && film.zoom(2); $('zall').onclick = () => { if (S.vm) { film.view(0, film.n); film.draw(); } };
$('modes').addEventListener('click', e => { const m = e.target.dataset.m; if (m) mode(m); });
function mode(m) { film.mode = m; film.dirty = true; film.draw(); ui(); }

// Le foglie scalari di un oggetto, ognuna una traccia della pellicola.
function leaves(t, a, name, out = []) {
  if (out.length > 400) return out;
  if (t.code !== undefined) out.push({ addr: a, code: t.code, name });
  else if (t.k === 'arr') for (let i = 0; i < t.n; i++) leaves(t.of, a + i * t.of.size, `${name}[${i}]`, out);
  else if (t.k === 'struct') for (const f of t.fields) leaves(f.type, a + f.off, `${name}.${f.name}`, out);
  return out;
}
function focusOn(t, a, name) {
  const { vm } = S; let from = null;
  const viaPtr = p => { const o = vm.allocs[Math.floor(p / 4294967296)]; return o && o.size > t.to.size ? o : null; };
  if (t.k === 'ref') { const p = vm.F64[a >> 3]; return focusOn(t.to, addrOf(p), name); }
  if (t.k === 'ptr' && vm.init[a]) { const o = viaPtr(vm.F64[a >> 3]); if (o) { t = { k: 'arr', of: t.to, n: o.size / t.to.size, size: o.size }; a = o.base; } }
  else if (t.k === 'vec') { const n = vm.vSize(a); if (!n) return null; a = addrOf(vm.vData(a)); t = { k: 'arr', of: t.of, n, size: n * t.of.size }; }
  const l = leaves(t, a, name); if (!l.length) return null;
  const [f, to] = S.ins.lifetime(a); from ??= f; return { name, addr: a, size: t.size, leaves: l, from, to, global: a < vm.stackBase };
}
function findFocus(name) {
  const { vm, ins } = S;
  for (let i = vm.frames.length - 1; i >= 0; i--) { const f = vm.frames[i], v = ins.scopeVars(f, ins.pcOf(i)).findLast(x => x.name === name); if (v) return focusOn(v.type, f.fp + v.off, name); }
  const g = vm.prog.globals.find(x => x.name === name); return g ? focusOn(g.type, g.addr, name) : null;
}

// ---------- perché ----------
$('stage').addEventListener('click', e => {
  const b = e.target.closest('button[data-a]'); if (!b || !S.vm) return; pause();
  const a = +b.dataset.a, n = S.ins.nameOf(a) ?? '', root = /^[A-Za-z_]\w*/.exec(n)?.[0];
  const f = (root && !n.startsWith('blocco') && findFocus(root)) || S.ins.lifetime(a) && { name: n, addr: a, size: +b.dataset.s, leaves: [{ addr: a, code: codeAt(a), name: n }], from: 0, to: S.ins.lifetime(a)[1] };
  film.setFocus(f?.leaves[0]?.code !== undefined ? f : null); if (film.mode !== 'val') mode('val'); else film.draw();
  const w = S.ins.lastWrite(a, S.vm.tick);
  S.why = w >= 0 ? [node({ write: w })] : []; S.whyNone = w < 0 ? n : null; why(); tab('why');
});
const codeAt = a => { const w = S.ins.lastWrite(a, S.vm.tick); return w < 0 ? undefined : S.vm.writes.code.a[w] === 255 ? undefined : S.vm.writes.code.a[w]; };
const node = ev => ({ ...S.ins.explain(ev), open: -1 });
const lineText = l => src.value.split('\n')[l - 1]?.trim() ?? '';
function why() {
  const el = $('why');
  if (S.whyNone !== null && S.whyNone !== undefined && !S.why.length) { el.innerHTML = `<p><code>${esc(S.whyNone)}</code> non ha ancora ricevuto nessun valore: ${S.whyNone && S.vm.prog.globals.some(g => S.whyNone.startsWith(g.name)) ? 'le variabili globali partono da zero.' : 'per ora contiene spazzatura.'}</p>`; return; }
  if (!S.why.length) { el.innerHTML = '<p>Tocca un valore qui sopra. Ti mostro quale riga lo ha scritto e quali altri valori ha usato, e da lì puoi risalire fino all\'origine.</p>'; return; }
  el.innerHTML = '<ol>' + S.why.map((w, i) => {
    const t = w.ret !== undefined ? `${w.name} restituisce ${w.text}` : w.code === 12 && w.text.startsWith('→') ? `${w.name ?? 'Il valore'} punta a ${w.text.slice(2)}` : `${w.name ?? 'Il valore'} vale ${w.text}`;
    const s = w.sources.map((x, j) => `<button data-i="${i}" data-j="${j}"${x.ret === undefined && x.write < 0 ? ' disabled' : ''} class="${w.open === j ? 'on' : ''}">${esc(x.name)} ${x.text.startsWith('→') ? '' : '= '}${esc(x.text)}</button>`).join('');
    return `<li><code><b>${esc(t)}</b></code><button class="line" data-go="${i}">riga ${w.line}: <code>${esc(lineText(w.line))}</code></button><div class="from">${w.input ? 'Lo hai scritto tu.' : s ? `Ha usato ${s}` : w.code === 12 ? 'È un indirizzo: indica dove si trova un\'altra variabile.' : 'È un valore scritto nel codice.'}</div></li>`;
  }).join('') + '</ol>';
}
$('why').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.go) { go(S.why[b.dataset.go].step); return; }
  const i = +b.dataset.i, j = +b.dataset.j, x = S.why[i].sources[j]; S.why.length = i + 1; S.why[i].open = j; S.why.push(node(x)); why(); $('why').scrollTop = 1e9;
});
function tab(k) { for (const t of ['out', 'why']) { $(t).hidden = t !== k; $('tab-' + t).setAttribute('aria-selected', t === k); } }
$('tab-out').onclick = () => tab('out'); $('tab-why').onclick = () => { why(); tab('why'); };

// ---------- messaggi ----------
function notes() {
  const { vm } = S, l = [];
  if (S.error) l.push({ c: 'err', line: S.error.line, msg: S.error.message, hint: S.error.hint });
  if (vm?.error) l.push({ c: 'err', line: vm.prog.lines[vm.error.pc], msg: vm.error.message, hint: vm.error.hint, step: vm.stepCount });
  if (vm?.status === 'limit') { const [hot] = [...S.counts].sort((a, b) => b[1] - a[1]); l.push({ c: 'err', line: hot?.[0], msg: `Ho fermato la registrazione dopo ${fmt(vm.stepCount)} passi`, hint: `Sembra un ciclo infinito: la riga ${hot?.[0]} è stata eseguita ${fmt(hot?.[1] ?? 0)} volte.`, step: vm.stepCount }); }
  for (const d of vm?.diags ?? []) l.push({ line: d.line, msg: d.msg, hint: d.hint, step: d.step });
  for (const w of vm?.prog.warnings ?? []) l.push(w);
  $('notes').innerHTML = l.map(n => `<button class="${n.c ?? ''}" data-l="${n.line}" data-s="${n.step ?? ''}"><b>Riga ${n.line}. ${esc(n.msg)}</b>${n.hint ? `<span>${esc(n.hint)}</span>` : ''}</button>`).join('');
}
$('notes').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; reveal(+b.dataset.l); if (b.dataset.s) { pause(); go(+b.dataset.s); } });
$('ask').addEventListener('submit', e => { e.preventDefault(); const a = $('answer'), v = a.value; a.value = ''; resume(v); });
$('eof').onclick = () => resume(null, true);
$('forget').onclick = () => { S.input = ''; S.eof = false; build({}); };

// ---------- avvio ----------
$('example').innerHTML = EXAMPLES.map(e => `<option value="${e.id}">${esc(e.title)}</option>`).join('') + '<option value="mio">Il mio programma</option>';
const BLANK = '#include <iostream>\nusing namespace std;\n\nint main() {\n    int v[5] = {3, 1, 4, 1, 5};\n    \n    return 0;\n}\n';
function open(id, code) {
  const e = EXAMPLES.find(x => x.id === id); if (S.ex === 'mio') S.saved.mio = src.value; S.ex = id; $('example').value = id;
  src.value = code ?? e?.code ?? S.saved.mio ?? BLANK; S.input = e?.input ?? ''; S.eof = false; paint(); $('scroller').scrollTop = 0; tab('out');
  film.mode = e?.film ?? 'lines'; build({ at: e?.at ?? 1, focus: e?.focus });
}
$('example').onchange = e => open(e.target.value);
src.addEventListener('input', () => { if (S.ex !== 'mio') { S.ex = 'mio'; $('example').value = 'mio'; } });
new ResizeObserver(() => S.vm && arrows($('stage'), $('arrows'))).observe($('stage'));
document.fonts?.ready.then(() => { film.dirty = true; film.draw(); });
function boot(d) { const s = d?.code !== undefined ? d : store.get(); if (s.code !== undefined && s.ex === 'mio') open('mio', s.code); else open(EXAMPLES.some(e => e.id === s.ex) ? s.ex : 'bubble'); }
const hot = globalThis.claude?.hot; hot?.snapshot?.(() => ({ code: src.value, ex: S.ex }));
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
