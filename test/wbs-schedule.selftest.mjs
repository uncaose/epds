#!/usr/bin/env node
// test/wbs-schedule.selftest.mjs — bin/wbs-schedule.mjs: chain, parallel lanes, cycle, unknown id, wait row, missing estimate.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
let fail = 0;
const ok = (l, c) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${l}`); if (!c) fail += 1; };
const run = (n, ...a) => spawnSync('node', [path.join(root, 'bin', 'wbs-schedule.mjs'), path.join(root, 'test', 'fixtures', `wbs-${n}.md`), ...a], { encoding: 'utf8' });
const has = (r, s) => r.stdout.includes(s);
let r = run('chain');
ok('linear chain: path 1.1 -> 1.2 -> 1.3, P50 60, P90 90', r.status === 0 && has(r, '1.1 -> 1.2 -> 1.3') && has(r, 'P50: 60 min | P90: 90 min'));
r = run('parallel', '--lanes', '2');
ok('parallel branches, lanes 2: finish = longer branch (45/70)', r.status === 0 && has(r, 'P50: 45 min | P90: 70 min') && has(r, '1.1 -> 1.2 -> 1.4'));
ok('actual vs estimate reported', has(r, 'actual 12 vs estimate P50 10'));
ok('cycle -> exit 1', run('cycle').status === 1);
ok('unknown dependency -> exit 1', run('unknown').status === 1);
r = run('wait');
ok('wait row added to finish (35/70)', r.status === 0 && has(r, 'P50: 35 min | P90: 70 min'));
r = run('missing');
ok('missing estimate counted', r.status === 0 && has(r, 'missing estimate: 1'));
ok('bad lanes -> exit 2', run('chain', '--lanes', '0').status === 2);
process.exit(fail ? 1 : 0);
