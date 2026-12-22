import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { compile } from '../src/compiler.js';
import { VM } from '../src/vm.js';
import { Inspector } from '../src/debug.js';

export function run(src, input = '', opts = {}) {
  const vm = new VM(compile(src), { input, now: 0, ...opts });
  vm.eof = true; const ins = new Inspector(vm);
  while (vm.record() === 'running');
  return { vm, ins, out: vm.out, status: vm.status, error: vm.error, diags: vm.diags, warnings: vm.prog.warnings };
}
export const main = body => `#include <iostream>\n#include <iomanip>\n#include <string>\n#include <vector>\n#include <cmath>\n#include <algorithm>\n#include <climits>\nusing namespace std;\nint main() {\n${body}\nreturn 0;\n}\n`;
export const hasGpp = spawnSync('g++', ['--version']).status === 0;
export function gpp(src, input = '') {
  const d = mkdtempSync(join(tmpdir(), 'moviola-'));
  try {
    writeFileSync(join(d, 'a.cpp'), src);
    execFileSync('g++', ['-std=c++17', '-O0', '-w', '-fwrapv', '-o', join(d, 'a'), join(d, 'a.cpp')], { stdio: ['ignore', 'ignore', 'pipe'] });
    return execFileSync(join(d, 'a'), { input, timeout: 10000, encoding: 'latin1' });
  } finally { rmSync(d, { recursive: true, force: true }); }
}
// Impronta di tutto lo stato osservabile della VM.
export function fingerprint(vm) {
  let h = 2166136261;
  const mix = x => { h = Math.imul(h ^ x, 16777619); };
  for (const [a, b] of [[4096, vm.sp], [vm.heapBase, vm.hp]]) for (let i = a; i < b; i++) { mix(vm.U8[i]); mix(vm.init[i]); }
  return [h, vm.pc, vm.sp, vm.fp, vm.hp, vm.tick, vm.outLen, vm.inPos, vm.nalloc, vm.ncalls, vm.seed, JSON.stringify(vm.fmt), vm.st.map(String).join(), JSON.stringify(vm.frames), vm.salloc.join()].join('|');
}
