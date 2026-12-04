#!/usr/bin/env node
// test/report-check.selftest.mjs — bin/report-check.mjs: pass case, one negative control per rule, usage exit 2.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'epds-rc-'));
let fail = 0;
const ok = (l, c) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${l}`); if (!c) fail += 1; };
const run = (body) => { const f = path.join(dir, 'r.md'); fs.writeFileSync(f, body); return spawnSync('node', [path.join(root, 'bin', 'report-check.mjs'), f], { encoding: 'utf8' }); };
const good = 'Position: spec -> build (Now) -> verify\n\n| check | evidence |\n|---|---|\n| tests | `npm test` exit 0 |\n\n- Fact: the gate reads bin/check-all.mjs:12\n';

ok('good report -> exit 0', run(good).status === 0);
ok('no Position line -> exit 1', (() => { const r = run(good.replace(/^Position:.*\n/, '')); return r.status === 1 && /Position/.test(r.stdout); })());
ok('Position without (Now) -> exit 1', run(good.replace(' (Now)', '')).status === 1);
ok('command row without exit N -> exit 1', (() => { const r = run(good.replace('exit 0', 'passed')); return r.status === 1 && /without `exit N`/.test(r.stdout); })());
ok('Fact without file:line -> exit 1', (() => { const r = run(good.replace(':12', '')); return r.status === 1 && /Fact without/.test(r.stdout); })());
ok('Fact citing a turn id is accepted', run(good.replace('bin/check-all.mjs:12', 'turn 4')).status === 0);
ok('command inside a fenced block is not a row', run(good + '\n```\nnpm test\n```\n').status === 0);
ok('no argument -> exit 2', spawnSync('node', [path.join(root, 'bin', 'report-check.mjs')], { encoding: 'utf8' }).status === 2);
ok('missing file -> exit 2', spawnSync('node', [path.join(root, 'bin', 'report-check.mjs'), path.join(dir, 'none.md')], { encoding: 'utf8' }).status === 2);
if (fail) process.exit(1);
console.log('PASS report-check.selftest');
