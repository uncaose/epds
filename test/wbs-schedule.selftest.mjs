#!/usr/bin/env node
// test/wbs-schedule.selftest.mjs — bin/wbs-schedule.mjs: schedule (chain, lanes, cycle, wait row) and the single requirements matrix (checks 1-6: coverage, one home, placeholders, shape, old names, WBS mode).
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
for (const [n, msg] of [['noleaf', 'requirement REQ-002 has no function'], ['noreq', 'function 1.2 has no req'], ['gap', 'gap with no stage or worker_branch'], ['shared', 'shared unit 1.1 depends on domain unit 1.2']]) {
  r = run(`cov-${n}`);
  ok(`coverage ${n} -> exit 1 with fix`, r.status === 1 && r.stderr.includes(msg));
}
for (const n of ['cov-alias', 'cov-aliasgap']) {
  r = run(n);
  ok(`old names in WBS-mode list (${n}) -> exit 2 with every rename`, r.status === 2 && ['slice_id` is now `requirement', 'blocks` is now `function', 'plan_stage` is now `stage', 'lane` is now `worker_branch'].every((m) => r.stderr.includes(`column \`${m}\``)));
}
r = run('cov-cycle');
ok('coverage cycle -> exit 1', r.status === 1 && r.stderr.includes('cycle'));
ok('no req column: coverage skipped, chain unchanged', !has(run('chain'), 'coverage'));

// ---- Traceability mode: one canonical matrix, temp git repo for receipts.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wbs-rcpt-'));
const git = (...a) => spawnSync('git', ['-C', tmp, ...a], { encoding: 'utf8' });
git('init', '-q'); fs.writeFileSync(path.join(tmp, 'ev.txt'), 'x\n'); git('add', 'ev.txt');
git('-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '-m', 'ev');
const sha = git('rev-parse', 'HEAD').stdout.trim();
const H = 'requirement,name,domain,layer,allocation,module,function,status,stage,worker_branch,receipt';
let k = 0;
const bin = path.join(root, 'bin', 'wbs-schedule.mjs');
const wbs = (f, ...a) => spawnSync('node', [bin, f, ...a], { encoding: 'utf8' });
const mx = (rows, header = H, ...a) => { const f = path.join(tmp, `m${k++}.csv`); fs.writeFileSync(f, `${header}\n${rows.join('\n')}${rows.length ? '\n' : ''}`); return wbs(f, ...a); };
const row = (o = {}) => { const d = { requirement: 'REQ-001', name: 'a', domain: 'expense', layer: 'logic', allocation: 'core', module: 'm1', function: 'fn1', status: 'doing', stage: '', worker_branch: 'lane-a', receipt: '' }; return H.split(',').map((c) => (o[c] ?? d[c])).join(','); };
const fails = (r, ...msgs) => r.status === 1 && msgs.every((m) => r.stderr.includes(m));
const done = (o = {}) => row({ status: 'done', worker_branch: '', receipt: `${sha}:ev.txt`, ...o });
const retired = (o = {}) => row({ status: 'retired', worker_branch: '', receipt: `${sha}:ev.txt`, ...o });

// Check 1: every requirement reaches a real function, or is an unfinished/gap row with stage or worker_branch, or is retired.
r = mx([done(), row({ requirement: 'REQ-002', status: 'missing', function: '', module: '', stage: 's2', worker_branch: '' }), retired({ requirement: 'REQ-003', function: '', module: '' }), row({ requirement: 'REQ-004', function: 'fn2', worker_branch: '', stage: 's1' })], H, '--repo', tmp);
ok('check 1 pass: done+receipt, gap with stage, retired without function, unfinished with stage', r.status === 0 && has(r, 'mode: traceability') && has(r, 'coverage: 4 requirements, 2 functions, 4 rows, ok'));
r = mx([row({ function: '' })]);
ok('check 1: unfinished row with no function -> exit 1 with fix', fails(r, 'requirement REQ-001 has no function'));
r = mx([row({ status: 'missing', function: '', module: '', worker_branch: '' })]);
ok('check 1: gap with no stage or worker_branch -> exit 1', fails(r, 'REQ-001 is a gap with no stage or worker_branch'));
r = mx([row({ worker_branch: '' })]);
ok('check 1: unfinished (doing) with no stage or worker_branch -> exit 1', fails(r, 'unfinished (doing) with no stage or worker_branch'));
r = mx([retired({ requirement: 'REQ-001', status: 'Retired ', function: '', module: '' }), row({ requirement: 'REQ-002', status: ' DONE ', worker_branch: '', receipt: `${sha}:ev.txt` }), row({ requirement: 'REQ-003', status: '', worker_branch: '' }), row({ requirement: 'REQ-004', status: 'weird', worker_branch: '' })], H, '--repo', tmp);
ok('check 1: done/retired pass in any case; blank and unknown status need a plan', fails(r, 'REQ-003', 'REQ-004') && !r.stderr.includes('REQ-001 ') && !r.stderr.includes('REQ-002 '));
r = mx([row({ function: 'fn1 fn2' })]);
ok('check 1: two function ids in one row -> exit 1 (one function per row)', fails(r, 'one function id per row'));
r = mx([done({ receipt: '' })], H, '--repo', tmp);
ok('check 1: done row without receipt -> exit 1', fails(r, 'REQ-001 is done without a receipt'));
r = mx([done({ function: '' })], H, '--repo', tmp);
ok('check 1: done row with no function -> exit 1', fails(r, 'REQ-001 has no function'));
// receipts
r = mx([retired({ receipt: '' })], H, '--repo', tmp);
ok('retired row without receipt -> exit 1', fails(r, 'REQ-001 function fn1 is retired without a receipt', 'committed decision that retired it'));
r = mx([retired({ receipt: `${sha}:nope.txt` })], H, '--repo', tmp);
ok('retired row with unresolvable receipt -> exit 1', fails(r, 'does not resolve'));
r = mx([retired()], H, '--repo', tmp);
ok('retired row with valid receipt -> pass', r.status === 0);
r = mx([done({ receipt: `${sha}:nope.txt` })], H, '--repo', tmp);
ok('receipt with missing path -> exit 1', fails(r, 'does not resolve'));
r = mx([done({ receipt: `${sha}:.` })], H, '--repo', tmp);
ok('receipt to the tree <sha>:. -> exit 1 (must be a blob)', fails(r, 'does not resolve to a file'));
r = mx([done({ receipt: `${sha}:/etc/passwd` })], H, '--repo', tmp);
ok('receipt with absolute path -> exit 1', fails(r, 'absolute'));
r = mx([done({ receipt: `${sha}:../ev.txt` })], H, '--repo', tmp);
ok('receipt with .. segment -> exit 1', fails(r, '..'));
const noGit = fs.mkdtempSync(path.join(os.tmpdir(), 'wbs-nogit-'));
fs.writeFileSync(path.join(noGit, 't.csv'), `${H}\n${done()}\n`);
r = wbs(path.join(noGit, 't.csv'));
ok('receipt outside a git repo -> exit 1 (cannot resolve; pass --repo)', fails(r, 'no git repo', '--repo'));
r = wbs(path.join(noGit, 't.csv'), '--repo', tmp);
ok('--repo points at the repo -> receipt resolves, pass', r.status === 0);
r = mx([done({ receipt: 'abcdef1:ev.txt' })], H, '--repo', tmp);
ok('fake sha -> exit 1', fails(r, 'does not resolve'));

// Check 2: one home per function.
r = mx([row(), row({ requirement: 'REQ-002' })]);
ok('check 2 pass: one function, two requirements, one module', r.status === 0 && has(r, '2 requirements, 1 functions, 2 rows'));
r = mx([row(), row({ requirement: 'REQ-002', module: 'm2' })]);
ok('check 2: function in 2 modules -> exit 1 with fix', fails(r, 'function fn1 has 2 homes (m1, m2)', 'import it elsewhere'));
const HM = `${H},merge_into`;
const mrow = (o = {}) => `${row(o)},${o.merge_into ?? ''}`;
r = mx([mrow({ module: 'm1', merge_into: 'm1', stage: 'merge-1' }), mrow({ requirement: 'REQ-002', module: 'm2', merge_into: 'm1', worker_branch: 'lane-b' })], HM);
ok('check 2: 2 modules, same merge_into (one of them), stage or worker_branch on every row -> pass', r.status === 0);
r = mx([mrow({ status: 'todo', module: 'm1', merge_into: 'M1', stage: 's1' }), mrow({ requirement: 'REQ-002', status: 'doing', module: 'm2', merge_into: 'm1', stage: 's1' })], HM);
ok('check 2: merge_into compares case-insensitively; rows keep their own status', r.status === 0);
r = mx([mrow({ module: 'm1', merge_into: 'm1', stage: 's1' }), mrow({ requirement: 'REQ-002', module: 'm2', stage: 's1' })], HM);
ok('check 2: one row without merge_into -> exit 1', fails(r, 'has 2 homes', 'merge_into'));
r = mx([mrow({ module: 'm1', merge_into: 'm1', stage: 's1' }), mrow({ requirement: 'REQ-002', module: 'm2', merge_into: 'm2', stage: 's1' })], HM);
ok('check 2: different merge_into values -> exit 1', fails(r, 'has 2 homes'));
r = mx([mrow({ module: 'm1', merge_into: 'm3', stage: 's1' }), mrow({ requirement: 'REQ-002', module: 'm2', merge_into: 'm3', stage: 's1' })], HM);
ok('check 2: merge_into not one of the modules -> exit 1', fails(r, 'has 2 homes'));
r = mx([mrow({ module: 'm1', merge_into: 'm1', stage: 's1' }), mrow({ requirement: 'REQ-002', module: 'm2', merge_into: 'm1', worker_branch: 'no plan' })], HM);
ok('check 2: merge_into without a real stage or worker_branch on a row -> exit 1', fails(r, 'has 2 homes', 'unfinished'));
r = mx([row({ status: 'copies', stage: 'merge-1' }), row({ requirement: 'REQ-002', module: 'm2', status: 'copies', stage: 'merge-1' })]);
ok('check 2: status copies is no longer special -> exit 1', fails(r, 'has 2 homes'));
// One position per function.
r = mx([row(), row({ requirement: 'REQ-002' })]);
ok('position pass: same function, same position on two rows', r.status === 0);
r = mx([row(), row({ requirement: 'REQ-002', domain: 'EXPENSE', layer: 'Logic' })]);
ok('position: compare is case-insensitive', r.status === 0);
for (const [c, v] of [['domain', 'billing'], ['layer', 'data'], ['allocation', 'app']]) {
  r = mx([row(), row({ requirement: 'REQ-002', [c]: v })]);
  ok(`position: function with two ${c} values -> exit 1 naming the column and values`, fails(r, `function fn1 has two ${c} values`, `"${v}"`, 'one function has one position', 'its own function row'));
}
r = mx([row(), row({ requirement: 'REQ-002', module: 'm2' })]);
ok('position: module difference without merge_into reports homes', fails(r, 'has 2 homes'));
r = mx([row(), row({ requirement: 'REQ-002', domain: 'billing', function: 'fn2', module: 'm2' })]);
ok('position: another domain via its own function row -> pass', r.status === 0);
r = mx([row(), retired({ requirement: 'REQ-002', domain: 'billing' })], H, '--repo', tmp);
ok('position: retired rows are not compared', r.status === 0);
r = mx([row({ module: '' })]);
ok('check 2: empty module on a row with a function -> exit 1', fails(r, 'function fn1 (requirement REQ-001) has no module'));
for (const bad of ['a,b', 'a;b', 'a b', 'src:a', 'src/a']) {
  r = mx([row({ module: `"${bad}"` })]);
  ok(`check 2: module "${bad}" is not a name -> exit 1 with fix`, fails(r, 'not a module name: put locations in another column'));
}
r = mx([row(), retired({ requirement: 'REQ-002', module: 'm9' })], H, '--repo', tmp);
ok('check 2: retired rows do not count as a second home', r.status === 0);
// Level names in value cells.
for (const c of ['domain', 'layer', 'allocation', 'module']) {
  r = mx([row({ [c]: 'Layer' })]);
  ok(`level name as a ${c} value (exact, any case) -> exit 1`, fails(r, 'is a level name'));
}
r = mx([row({ allocation: 'optional-module' })]);
ok('qualified value optional-module is fine', r.status === 0);
r = mx([row({ domain: '"expense, report"' })]);
ok('two domain values in one cell -> exit 1', fails(r, 'more than one value'));

// Check 3: placeholders are empty.
for (const ph of ['<stage>', '-', '—', '–', 'TBD', 'n/a', '?', 'x (proposed)', 'unadopted', 'no plan', 'none']) {
  r = mx([row({ worker_branch: '', stage: ph })]);
  ok(`check 3: stage "${ph}" counts as empty -> unfinished row fails`, fails(r, 'no stage or worker_branch'));
}
r = mx([row({ function: '—' })]);
ok('check 3: dash function cell counts as empty -> no function', fails(r, 'has no function'));
r = mx([row({ module: '<module>' })]);
ok('check 3: <placeholder> module counts as empty -> no module', fails(r, 'has no module'));

// Check 4: shape.
r = mx([]);
ok('check 4: header-only table -> exit 1 "no rows"', fails(r, 'matrix has no rows'));
r = mx([row({ requirement: '' })]);
ok('check 4: blank requirement -> exit 1', fails(r, 'row 1 has no requirement id'));
r = mx([row({ requirement: 'S1' })]);
ok('check 4: requirement S1 -> exit 1 with the REQ-nnn fix', fails(r, 'requirement "S1" is not REQ-nnn', 'REQ-001'));
r = mx([row({ requirement: 'REQ-12' })]);
ok('check 4: REQ-12 (2 digits) -> exit 1', fails(r, 'not REQ-nnn'));
r = mx([row({ requirement: 'req-001' }), row({ requirement: 'REQ-1234' })]);
ok('check 4: req-001 (any case) and REQ-1234 pass', r.status === 0);
r = mx([row(), row({ name: 'b', function: 'fn2' })]);
ok('check 4: one requirement with two names -> exit 1', fails(r, 'requirement REQ-001 has two names'));
r = mx([row({ name: '' })]);
ok('check 4: empty name -> exit 1', fails(r, 'has no name'));
r = mx([row()], 'requirement,name,function,status,stage,worker_branch');
ok('check 4: missing level columns -> exit 1 naming them', fails(r, 'missing the `domain` and `layer` and `allocation` and `module` column'));
r = mx([row({ requirement: 'req-001', function: 'fn1' }), row({ requirement: 'REQ-002', name: 'a' })], `${H},pieces,kind,note`);
ok('extra columns pass', r.status === 0 && r.stderr === '');
r = mx([`REQ-001,a,expense,logic,core,m1,fn1,doing,,lane-a,,"view, store",screen,"rows -> sum"`], `${H},pieces,kind,note`);
ok('extra columns pass silently: stdout is the mode and coverage lines only', r.status === 0 && r.stderr === '' && r.stdout.trim().split('\n').length === 2);

// Check 5: old names -> one rename map, exit 2.
r = mx(['S1,Show totals,B01,WP1,,lane-a,doing'], 'slice_id,name,blocks,wp,plan_stage,lane,status');
ok('check 5: old OS-style header prints every rename line, exit 2', r.status === 2 && ['slice_id` is now `requirement', 'blocks` is now `function', 'wp` is now `work_package', 'plan_stage` is now `stage', 'lane` is now `worker_branch'].every((m) => r.stderr.includes(`column \`${m}\``)) && r.stderr.trim().split('\n').length === 5);
r = mx(['x'], 'id,feature,functions,plan,evidence,placement,status');
ok('check 5: id/feature/functions/plan/evidence/placement all renamed', r.status === 2 && ['id` is now `requirement', 'feature` is now `requirement', 'functions` is now `function', 'plan` is now `stage', 'evidence` is now `receipt', 'placement` is now `allocation'].every((m) => r.stderr.includes(`column \`${m}\``)));
r = mx([row()], `${H},owner,priority`);
ok('check 5: owner is an attribute column, not an old name -> pass', r.status === 0 && r.stderr === '');
r = mx([row()], `${H},wp`);
ok('check 5: canonical matrix plus old name wp -> rename, exit 2', r.status === 2 && r.stderr.includes('`wp` is now `work_package`'));
for (const flag of ['--functions', '--blocks']) {
  r = mx([row()], H, flag, 'x.csv');
  ok(`check 5: ${flag} -> usage error naming the merged matrix, exit 2`, r.status === 2 && r.stderr.includes('the function list is merged into the matrix (one row per function)'));
}

// Check 6: WBS mode.
const WBSF = (n) => path.join(root, 'test', 'fixtures', `wbs-${n}.md`);
const mod = (f, a, b) => { const p = path.join(tmp, `w${k++}.md`); fs.writeFileSync(p, fs.readFileSync(f, 'utf8').replace(a, b)); return wbs(p); };
r = wbs(WBSF('cov-pass'));
ok('check 6: allocation column; shared with no domain dependency passes', r.status === 0);
r = mod(WBSF('cov-pass'), '| REQ-001,REQ-002 |', '| REQ-001,REQ-009 |');
ok('check 6: leaf req not in the matrix -> exit 1', fails(r, 'unknown requirement REQ-009'));
r = mod(WBSF('cov-pass'), '| allocation |', '| axis |');
ok('check 6: old WBS column axis -> exit 2 "now allocation"', r.status === 2 && r.stderr.includes('`axis` is now `allocation`'));
r = mod(WBSF('cov-pass'), '| allocation |', '| placement |');
ok('check 6: old WBS column placement -> exit 2 "now allocation"', r.status === 2 && r.stderr.includes('`placement` is now `allocation`'));
r = mod(WBSF('cov-pass'), 'REQ-002 | b', 'S2 | b');
ok('check 6: matrix id not REQ-nnn in WBS mode -> exit 1', fails(r, 'requirement "S2" is not REQ-nnn'));
r = mod(WBSF('cov-shared'), '| core | expense |', '| shared | |');
ok('check 6: shared depending on another shared unit is fine', r.status === 0);
r = mod(WBSF('cov-shared'), '| core | expense |', '| app | |');
ok('check 6: shared depending on a non-shared unit with no domain is fine', r.status === 0);
r = mod(WBSF('cov-shared'), '| shared |  | 1.2', '| core | expense | 1.2');
ok('check 6: non-shared unit may depend on a domain unit', r.status === 0);
// Combined intake: 2a matrix + 2b WBS in one file. 2a rows run the trace checks, then the schedule runs; 2b alone runs the schedule.
const MX = (rows) => `| ${H.split(',').join(' | ')} |\n|${H.split(',').map(() => '---').join('|')}|\n${rows.map((x) => `| ${x.split(',').join(' | ')} |`).join('\n')}\n`;
const WB = '\n| id | parent | unit | kind | req | depends on | estimate (P50/P90 min) |\n|---|---|---|---|---|---|---|\n| 1 |  | root | root |  | - |  |\n| 1.1 | 1 | a | code | REQ-001 | - | 10/20 |\n';
const intake = (body, size = 'Size: large\n') => { const f = path.join(tmp, `i${k++}.md`); fs.writeFileSync(f, `# Intake: t\n${size}\n${body}`); return wbs(f); };
r = intake(MX([row()]) + WB);
ok('combined 2a+2b, Size: large: trace checks run (mode line), then the schedule', r.status === 0 && has(r, 'mode: traceability (matrix row checks first, then the schedule)') && has(r, 'critical path: 1.1') && has(r, 'coverage: 1 requirements, 1 functions'));
r = intake(MX([row(), row({ requirement: 'REQ-002', module: 'm2' })]) + WB);
ok('combined: a matrix failure (function in 2 homes) -> exit 1 before the schedule', fails(r, 'function fn1 has 2 homes') && !has(r, 'critical path'));
r = intake(MX([row({ function: '' })]) + WB);
ok('combined: unfinished matrix row with no function -> exit 1', fails(r, 'requirement REQ-001 has no function'));
r = intake(MX([row({ function: '' })]) + WB, 'Size: small\n');
ok('combined, Size: small: matrix checks skipped, schedule runs', r.status === 0 && !has(r, 'mode: traceability') && has(r, 'critical path'));
r = intake(WB);
ok('2b alone runs the schedule (no matrix checks)', r.status === 0 && has(r, 'critical path: 1.1') && !has(r, 'mode: traceability'));
r = intake(MX([row()]));
ok('2a alone, Size: large: traceability mode, schedule skipped', r.status === 0 && has(r, 'mode: traceability') && has(r, 'schedule skipped'));
// The intake template 2a header = the policy's canonical column list; the CSV example in the policy passes.
const tpl = fs.readFileSync(path.join(root, 'templates', 'intake.md'), 'utf8');
const pol = fs.readFileSync(path.join(root, 'docs', 'policies', 'wbs-first-planning.md'), 'utf8');
const tHead = tpl.split('\n').find((l) => /^\| requirement \|/.test(l)).split('|').slice(1, -1).map((c) => c.trim());
ok('intake 2a header carries the canonical columns', ['requirement', 'name', 'domain', 'layer', 'allocation', 'module', 'function', 'status', 'work_package', 'stage', 'worker_branch', 'done_check', 'receipt'].every((c, n) => tHead[n] === c));
const ex = /`(requirement,name,domain,layer,allocation,module,function,status,stage,worker_branch)`/.exec(pol);
ok('policy start-point example lists the full required column set', !!ex);
r = mx([row()], ex?.[1] ?? 'x');
ok('policy example columns: CSV does not exit 2 (passes)', r.status === 0);

// Nits: one-home is case-insensitive, receipt ./ prefix, per-column level-name examples, old-name extra column, one matrix per file.
r = mx([row({ function: 'F1' }), row({ requirement: 'REQ-002', function: 'f1', module: 'm2' })]);
ok('function ids compare case-insensitively: F1 in m1 and f1 in m2 -> 2 homes', fails(r, 'has 2 homes (m1, m2)'));
r = mx([row({ function: 'F1' }), row({ requirement: 'REQ-002', function: 'f1' })]);
ok('F1 and f1 in one module -> one function', r.status === 0 && has(r, '1 functions'));
r = mx([done({ receipt: `${sha}:./ev.txt` })], H, '--repo', tmp);
ok('receipt path with a leading ./ resolves', r.status === 0);
for (const [c, eg] of [['domain', 'expense'], ['layer', 'logic'], ['allocation', 'core'], ['module', 'ledger']]) {
  r = mx([row({ [c]: 'function' })]);
  ok(`level-name message for ${c} gives its own example (${eg})`, fails(r, `use a real ${c} name such as ${eg}`));
}
r = mx([row()], 'requirement,name,domain,layer,allocation,module,function,status,worker_branch,plan');
ok('extra column named like an old name (plan, no stage) -> exit 2 rename', r.status === 2 && r.stderr.includes('`plan` is now `stage`'));
fs.writeFileSync(path.join(tmp, 'two.md'), `${MX([row()])}\n${MX([row({ requirement: 'REQ-002' })])}`);
r = wbs(path.join(tmp, 'two.md'));
ok('two matrix tables in one file -> exit 1 "one matrix per file"', fails(r, 'one matrix per file'));
fs.writeFileSync(path.join(tmp, 'two2.md'), `# Intake: t\nSize: large\n\n${MX([row()])}\n${MX([row({ requirement: 'REQ-002' })])}${WB}`);
ok('two matrix tables + WBS -> exit 1 "one matrix per file"', fails(wbs(path.join(tmp, 'two2.md')), 'one matrix per file'));

fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(noGit, { recursive: true, force: true });
process.exit(fail ? 1 : 0);
