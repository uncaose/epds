#!/usr/bin/env node
// test/instr-audit.selftest.mjs — bin/instr-audit.mjs on a fixture dir: finds each instruction file kind, skips others, totals, --json, usage exit 2.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const bin = path.join(root, 'bin', 'instr-audit.mjs');
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'epds-ia-'));
const w = (rel, t) => { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), t); };
let fail = 0;
const ok = (l, c) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${l}`); if (!c) fail += 1; };

w('AGENTS.md', 'a\nb\n'); w('CLAUDE.md', 'hello\n'); w('GEMINI.md', 'g\n');
w('.claude/rules/r.md', 'rule\n'); w('.cursor/rules/c.mdc', 'cur\n'); w('.github/copilot-instructions.md', 'cp\n');
w('pkg/AGENTS.md', 'nested\n'); w('node_modules/x/AGENTS.md', 'ignored\n'); w('_archive/CLAUDE.md', 'old\n'); w('test/fixtures/x/CLAUDE.md', 'fx\n'); w('README.md', 'not an instruction file\n');
const r = spawnSync('node', [bin, d], { encoding: 'utf8' });
const names = ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md', '.claude/rules/r.md', '.cursor/rules/c.mdc', '.github/copilot-instructions.md', 'pkg/AGENTS.md'];
ok('exit 0 and every instruction file listed', r.status === 0 && names.every((n) => r.stdout.includes(`${n} |`)));
ok('node_modules, README.md, _archive and fixtures are not listed', !/node_modules|README|_archive|fixtures/.test(r.stdout));
ok('AGENTS.md row counts 2 lines and 4 bytes', /^AGENTS\.md \| 2 \| 4$/m.test(r.stdout));
ok('total line sums bytes (4+6+2+5+4+3+7=31)', /^total \| \d+ \| 31 \(7 files\)$/m.test(r.stdout));
const j = JSON.parse(spawnSync('node', [bin, d, '--json'], { encoding: 'utf8' }).stdout);
ok('--json carries files and total', j.files.length === 7 && j.total.bytes === 31);
ok('empty dir -> exit 0, total 0', (() => { const e = spawnSync('node', [bin, fs.mkdtempSync(path.join(os.tmpdir(), 'epds-ia-e-'))], { encoding: 'utf8' }); return e.status === 0 && /^total \| 0 \| 0/m.test(e.stdout); })());
ok('unknown flag -> exit 2', spawnSync('node', [bin, d, '--bogus'], { encoding: 'utf8' }).status === 2);
ok('missing dir -> exit 2', spawnSync('node', [bin, path.join(d, 'nope')], { encoding: 'utf8' }).status === 2);
if (fail) process.exit(1);
console.log('PASS instr-audit.selftest');
