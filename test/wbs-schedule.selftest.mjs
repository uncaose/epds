#!/usr/bin/env node
// test/wbs-schedule.selftest.mjs — bin/wbs-schedule.mjs: chain, parallel lanes, cycle, unknown id, wait row, missing estimate.
import fs from 'node:fs';
import os from 'node:os';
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
ok('coverage pass: every req reaches a leaf, every leaf has a req', r.status === 0 && has(r, 'coverage: 2 requirements, 2 functions, ok'));
for (const [n, msg] of [['noleaf', 'requirement REQ-2 has no function'], ['noreq', 'function 1.2 has no req'], ['gap', 'gap with no plan or owner'], ['shared', 'shared unit 1.1 depends on domain unit 1.2']]) {
  r = run(`cov-${n}`);
  ok(`coverage ${n} -> exit 1 with fix`, r.status === 1 && r.stderr.includes(msg));
}
r = run('cov-alias');
ok('aliases (slice_id, blocks, plan_stage, lane) accepted: S3 has a plan but no leaf', r.status === 1 && r.stderr.includes('requirement S3 has no function') && !r.stderr.includes('gap with no plan'));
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
ok('csv header A: requirement without blocks -> exit 1', r.status === 1 && r.stderr.includes('requirement S3 has no function'));
r = csv('b');
ok('csv header B: coverage runs, missing plan column reported, not "no WBS table"', r.status === 1 && has(r, 'no plan column') && !r.stderr.includes('no WBS table') && r.stderr.includes('requirement R-2 is a gap'));
for (const [n, msg] of [['ph-gap', 'requirement S2 is a gap'], ['ph-proposed', 'requirement S2 has no function'], ['ph-tbd', 'requirement S2 has no function']]) {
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
// Receipts and block ids: temp git repo, tables written per case.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wbs-rcpt-'));
const git = (...a) => spawnSync('git', ['-C', tmp, ...a], { encoding: 'utf8' });
git('init', '-q'); fs.writeFileSync(path.join(tmp, 'ev.txt'), 'x\n'); git('add', 'ev.txt');
git('-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '-m', 'ev');
const sha = git('rev-parse', 'HEAD').stdout.trim();
const tbl = (rows, name = 't.csv') => { const f = path.join(tmp, name); fs.writeFileSync(f, `slice_id,requirement,blocks,plan_stage,lane,status,done_check\n${rows.join('\n')}\n`); return f; };
const wbs = (f, ...a) => spawnSync('node', [path.join(root, 'bin', 'wbs-schedule.mjs'), f, ...a], { encoding: 'utf8' });
r = wbs(tbl([`S1,a,B01,,lane-a,done,${sha}:ev.txt`, 'S2,b,B02,,lane-a,done,C2']));
ok('receipt <sha>:<path> resolves (pass); row without pointer unchecked', r.status === 0);
r = wbs(tbl([`S1,a,B01,,lane-a,done,${sha}:nope.txt`]));
ok('receipt with missing path -> exit 1', r.status === 1 && r.stderr.includes('S1') && r.stderr.includes('does not resolve'));
r = wbs(tbl([`S1,a,B01,,lane-a,done,${sha}:/etc/passwd`]));
ok('receipt with absolute path -> exit 1', r.status === 1 && r.stderr.includes('absolute'));
r = wbs(tbl([`S1,a,B01,,lane-a,done,${sha}:../ev.txt`]));
ok('receipt with .. segment -> exit 1', r.status === 1 && r.stderr.includes('..'));
const noGit = fs.mkdtempSync(path.join(os.tmpdir(), 'wbs-nogit-')); fs.writeFileSync(path.join(noGit, 't.csv'), `slice_id,requirement,blocks,plan_stage,lane,status,done_check\nS1,a,B01,,lane-a,done,${sha}:ev.txt\n`);
r = wbs(path.join(noGit, 't.csv'), '--repo', noGit);
ok('no git repo -> note, skip, exit 0', r.status === 0 && has(r, 'note: no git repo'));
fs.writeFileSync(path.join(tmp, 'blocks.csv'), 'block,used_by\nB01,S1\nB02,S2\n');
const bl = ['--blocks', path.join(tmp, 'blocks.csv')];
r = wbs(tbl(['S1,a,"B01, B02",,lane-a,doing,C1']), ...bl);
ok('block ids all in the block list -> pass', r.status === 0);
r = wbs(tbl(['S1,a,B01;B02,,lane-a,doing,C1']), ...bl);
ok('semicolon-separated block ids both listed -> pass', r.status === 0);
r = wbs(tbl(['S1,a,B01 B09,,lane-a,doing,C1']), ...bl);
ok('unknown block id -> exit 1', r.status === 1 && r.stderr.includes('B09'));
r = wbs(tbl(['S1,a,see the nav notes,,lane-a,doing,C1']), ...bl);
ok('free-text blocks -> exit 1', r.status === 1 && r.stderr.includes('not a block id'));
r = wbs(tbl(['S1,a,anything goes,,lane-a,doing,C1']));
ok('no block list -> blocks not checked', r.status === 0);
r = wbs(tbl(['S1,a,B09,,lane-a,done,C1']), ...bl);
ok('finished row blocks not checked against the list', r.status === 0);
fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(noGit, { recursive: true, force: true });
const tmp2 = fs.mkdtempSync(path.join(os.tmpdir(), 'wbs-alloc-'));
for (const col of ['allocation', 'placement']) {
  const f = path.join(tmp2, `${col}.md`);
  fs.writeFileSync(f, `| id | requirement | status | plan | owner |\n|---|---|---|---|---|\n| REQ-1 | a | ok | | |\n| REQ-2 | b | ok | | |\n\n| id | parent | kind | ${col} | depends on | estimate (P50/P90 min) | req |\n|---|---|---|---|---|---|---|\n| 1 | | root | | - | | |\n| 1.1 | 1 | code | shared | 1.2 | 10/20 | REQ-1 |\n| 1.2 | 1 | code | domain | - | 10/20 | REQ-2 |\n`);
  r = spawnSync('node', [path.join(root, 'bin', 'wbs-schedule.mjs'), f], { encoding: 'utf8' });
  ok(`column \`${col}\` accepted as the allocation column (shared must not depend on domain)`, r.status === 1 && r.stderr.includes('shared unit 1.1'));
}
fs.writeFileSync(path.join(tmp2, 'f.csv'), 'feature,name,functions,plan_stage,lane,status\nF1,a,fn1;fn2,,lane-a,doing\nF2,b,,,lane-a,doing\n');
r = spawnSync('node', [path.join(root, 'bin', 'wbs-schedule.mjs'), path.join(tmp2, 'f.csv')], { encoding: 'utf8' });
ok('`feature` and `functions` columns accepted; message says function', r.status === 1 && r.stderr.includes('requirement F2 has no function') && !r.stderr.includes('F1'));
fs.writeFileSync(path.join(tmp2, 'r.csv'), 'requirement,domain,module,functions,plan_stage,lane,status\nR1,d,m,fn1;fn2,,lane-a,doing\nR2,d,m,,,lane-a,doing\n');
r = spawnSync('node', [path.join(root, 'bin', 'wbs-schedule.mjs'), path.join(tmp2, 'r.csv')], { encoding: 'utf8' });
ok('`requirement` id column accepted; message says requirement and function', r.status === 1 && r.stderr.includes('requirement R2 has no function') && !r.stderr.includes('R1'));
fs.rmSync(tmp2, { recursive: true, force: true });
process.exit(fail ? 1 : 0);
