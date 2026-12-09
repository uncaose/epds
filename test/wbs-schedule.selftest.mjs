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
r = run('cov-pass');
ok('coverage pass: every req reaches a leaf, every leaf has a req', r.status === 0 && has(r, 'coverage: 2 requirements, 2 leaves, ok'));
for (const [n, msg] of [['noleaf', 'requirement REQ-2 has no leaf'], ['noreq', 'leaf 1.2 has no req'], ['gap', 'gap with no plan or owner'], ['shared', 'shared unit 1.1 depends on domain unit 1.2']]) {
  r = run(`cov-${n}`);
  ok(`coverage ${n} -> exit 1 with fix`, r.status === 1 && r.stderr.includes(msg));
}
r = run('cov-alias');
ok('aliases (slice_id, blocks, plan_stage, lane) accepted: S3 has a plan but no leaf', r.status === 1 && r.stderr.includes('requirement S3 has no leaf') && !r.stderr.includes('gap with no plan'));
r = run('cov-aliasgap');
ok('aliases: gap without plan_stage or lane -> exit 1', r.status === 1 && r.stderr.includes('requirement S3 is a gap with no plan or owner'));
r = run('cov-cycle');
ok('coverage cycle -> exit 1', r.status === 1 && r.stderr.includes('cycle'));
ok('no req column: coverage skipped, chain unchanged', !has(run('chain'), 'coverage'));
const csv = (n) => spawnSync('node', [path.join(root, 'bin', 'wbs-schedule.mjs'), path.join(root, 'test', 'fixtures', `wbs-trace-${n}.csv`)], { encoding: 'utf8' });
r = csv('a-pass');
ok('csv header A: quoted commas parse, traceability mode, gap with plan passes', r.status === 0 && has(r, 'mode: traceability') && has(r, 'coverage: 3 requirements, ok'));
r = csv('a-gap');
ok('csv header A: MISSING without plan or owner -> exit 1', r.status === 1 && r.stderr.includes('requirement S3 is a gap'));
r = csv('a-noleaf');
ok('csv header A: requirement without blocks -> exit 1', r.status === 1 && r.stderr.includes('requirement S3 has no leaf'));
r = csv('b');
ok('csv header B: coverage runs, missing plan column reported, not "no WBS table"', r.status === 1 && has(r, 'no plan column') && !r.stderr.includes('no WBS table') && r.stderr.includes('requirement R-2 is a gap'));
for (const [n, msg] of [['ph-gap', 'requirement S2 is a gap'], ['ph-proposed', 'requirement S2 has no leaf'], ['ph-tbd', 'requirement S2 has no leaf']]) {
  r = csv(n);
  ok(`placeholder ${n} -> exit 1`, r.status === 1 && r.stderr.includes(msg));
}
r = csv('ph-plan');
ok('placeholder plan/owner cells (proposed, ?, n/a, unadopted) count as empty', r.status === 1 && r.stderr.includes('requirement S2 is a gap') && r.stderr.includes('requirement S3 is a gap'));
r = run('cov-ph');
ok('WBS mode: "no plan" plan and "-" owner count as empty', r.status === 1 && r.stderr.includes('requirement REQ-2 is a gap'));
for (const n of ['st-partial', 'st-block']) { r = csv(n); ok(`unfinished status ${n} with no plan or owner -> exit 1`, r.status === 1 && r.stderr.includes('requirement S2 ')); }
r = csv('st-mix');
ok('done/retired (any case, padded) pass; unknown and blank status need a plan', r.status === 1 && !r.stderr.includes('S1 ') && !r.stderr.includes('S2 ') && r.stderr.includes('S3 ') && r.stderr.includes('S4 '));
r = csv('retired');
ok('retired row with empty blocks is skipped by the no-leaf check', r.status === 0 && has(r, 'coverage: 2 requirements, ok'));
process.exit(fail ? 1 : 0);
