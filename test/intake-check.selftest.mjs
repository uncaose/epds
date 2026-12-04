#!/usr/bin/env node
// test/intake-check.selftest.mjs — bin/intake-check.mjs passes one full sample and fails every negative control (every-check-seen-to-fail).
// `node test/intake-check.selftest.mjs` -> exit 0.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const bin = path.join(root, 'bin', 'intake-check.mjs');
const sample = fs.readFileSync(path.join(root, 'test', 'fixtures', 'intake-ok.md'), 'utf8');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'intake-'));
let fail = 0;
const run = (txt) => { const f = path.join(tmp, 'intake.md'); fs.writeFileSync(f, txt); return spawnSync('node', [bin, f], { encoding: 'utf8' }); };
const ok = (label, cond) => { console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${label}`); if (!cond) fail += 1; };
const mut = (from, to) => { if (!sample.includes(from)) throw new Error(`sample lacks: ${from}`); return sample.replace(from, to); };

ok('full sample exits 0', run(sample).status === 0);
const ac = fs.readFileSync(path.join(root, 'test', 'fixtures', 'intake-ac.md'), 'utf8');
const rAc = run(ac);
ok('no section B fails naming form and infrastructure', !/### B/.test(ac) && rAc.status === 1 && /axis form: row missing/.test(rAc.stderr) && /axis infrastructure: row missing/.test(rAc.stderr));
ok('B heading with no rows fails naming form', (() => { const r = run(ac.replace('### C.', '### B. Decision axes\n\n### C.')); return r.status === 1 && /axis form: row missing/.test(r.stderr); })());
ok('blocked row with non-approved status exits 0 and is reported', (() => { const r = run(mut('intake approved by owner on 2026-01-02', 'draft').replace('| required | owner | decided |\n| form', '| required | owner | blocked |\n| form')); return r.status === 0 && /blocked/.test(r.stdout); })());

const negatives = [
  ['chain: empty need', mut('| need | Users lose notes today; without this they keep losing them |', '| need | <why> |'), 'chain: "need" is empty'],
  ['chain: preserve N/A without reason', mut('N/A: new project', 'N/A'), 'preserve'],
  ['measure: empty deadline', mut('| 10 of 10 | 2026-02-01 |', '| 10 of 10 |  |'), '"deadline" is empty'],
  ['measure: no done check', mut('| `node check.mjs index.html checks.json` exits 0 |\n\n### B', '|  |\n\n### B'), 'no done check'],
  ['no measure rows', sample.replace(/\| notes kept after reload[^\n]*\n/, ''), 'no measure rows'],
  ['axis: class missing', mut('| required | owner | decided |\n| organization', '|  | owner | decided |\n| organization'), 'class must be'],
  ['axis: N/A without reason', mut('N/A: personal project', 'N/A'), 'N/A without a reason'],
  ['axis: required value empty', mut('| one day, no money |', '|  |'), 'required value is empty'],
  ['stages: no rows', sample.replace(/\| 1 \| notes persist[^\n]*\n/, ''), 'stages: no rows'],
  ['stage: no done check', mut('| notes persist | `node check.mjs index.html checks.json` exits 0 |', '| notes persist |  |'), 'stage 1: no done check'],
  ['blocked row under approved status', mut('| required | owner | decided |\n| form', '| required | owner | blocked |\n| form'), 'blocked rows remain'],
  ['approved without approver and date', mut('intake approved by owner on 2026-01-02', 'approved'), 'approved without approver'],
  ['empty Status line', sample.replace(/^Status:.*$/m, 'Status:'), 'status missing'],
  ['service end state with infrastructure folded as N/A', sample.replace(/GitHub only/g, 'service'), 'infrastructure'],
  ['public release with feedback folded as N/A', sample.replace(/GitHub only/g, 'open source release'), 'feedback'],
  ['TRIVIAL one-line with empty done check', 'Purpose: Keep notes | Done check: ', 'trivial: done check is empty'],
  ['TRIVIAL one-line with empty purpose', 'Purpose:  | Done check: reload shows the note', 'trivial: purpose is empty'],
  ['escaped pipe keeps the cell; empty done check still caught', mut('reload and count | `node check.mjs index.html checks.json` exits 0 |', 'reload \\| count |  |'), 'no done check'],
  ['blocked written in an A cell', mut('| reload and count |', '| blocked |'), 'blocked rows remain'],
  ['blocked written in a C cell', mut('| 1 day, 0 |', '| blocked |'), 'blocked rows remain'],
  ['required axis open under approved status', mut('| one person, desktop browser, under 100 notes | required | owner | decided |', '| one person, desktop browser, under 100 notes | required | owner | open |'), 'required axis is open'],
  ['optional axis with bare N/A', mut('N/A: personal project | N/A |', 'N/A | optional |'), 'N/A without a reason'],
  ['full template with A heading replaced by a TRIVIAL line', fs.readFileSync(path.join(root, 'templates', 'intake.md'), 'utf8').replace(/^### A\..*/m, 'Purpose: Keep notes | Done check: Reload shows the saved note'), 'section A missing'],
  ['resources optional and open', sample.replace('one day, no money | required | owner | decided', ' | optional | owner | open'), 'resources'],
  ['folded N/A row with service end state and class required', sample.replace(/GitHub only/g, 'service').replace('| N/A | assumption: end-state |', '| required | assumption: end-state |'), 'infrastructure'],
  ['approver placeholder <owner>', mut('by owner on', 'by <owner> on'), 'approver'],
  ['feedback folded N/A with public open source end state', sample.replace(/GitHub only/g, 'open source'), 'feedback'],
  ['required resources folded into another row', sample.replace(/\| resources \| resources[^\n]*\n/, '').replace('| target | target |', '| target | target+resources |'), 'resources'],
  ['TRIVIAL one-line claiming approval without approver and date', 'Status: intake approved\nPurpose: Keep notes | Done check: Reload shows the saved note', 'approved without approver'],
  ['N/A with placeholder reason', mut('N/A: personal project', 'N/A: <reason>'), 'N/A without a reason'],
  ['stage with blank goal', mut('| 1 | notes persist |', '| 1 |  |'), 'stage 1: "goal" is empty'],
  ['measure done check N/A with reason', sample.replace(/(\| notes kept after reload[^\n]*reload and count \| ).*/, '$1N/A: no check available |'), 'no done check'],
  ['end state open-source (hyphen) still needs feedback', sample.replace(/GitHub only/g, 'open-source'), 'feedback'],
  ['A + C only with a missing stage row', ac.replace(/\| 1 \| notes persist[^\n]*\n/, ''), 'stages: no rows'],
  ['A + C only, present B row with bare N/A', ac.replace('### C.', '### B. Decision axes\n\n| group | axis | value | class | source | state |\n|---|---|---|---|---|---|\n| x | organization | N/A | N/A | assumption: none | decided |\n\n### C.'), 'N/A without a reason'],
  ['missing section E', sample.replace(/\n### E\.[\s\S]*?(?=\n### F\.)/, ''), 'section E missing'],
  ['E handling word not one of the five', mut('| S1 "I keep losing my notes" | covered |', '| S1 "I keep losing my notes" | maybe |'), 'handling must be'],
  ['E source neither S<n> nor assumption', mut('| S1 "I keep losing my notes" | covered |', '| the owner said so | covered |'), 'source must be S<n>'],
  ['missing form row', mut('| form | form | static web page | required | assumption: one-line request | decided |\n', ''), 'axis form: row missing'],
  ['missing infrastructure row', mut('| infra | infrastructure+ai-model+promotion+feedback | N/A: not a service, no AI, not public | N/A | assumption: end-state | decided |\n', ''), 'axis infrastructure: row missing'],
  ['section 0 without rows', mut('| S1 | "I keep losing my notes" |\n', ''), 'section 0 has no rows'],
  ['F make not make or skip', mut('| make | make |', '| make | maybe |'), 'row "make"'],
  ['F progress not stepwise or all at once', mut('| progress | all at once |', '| progress | later |'), 'row "progress"'],
  ['empty template', fs.readFileSync(path.join(root, 'templates', 'intake.md'), 'utf8'), 'failure(s)']
];
for (const [label, txt, needle] of negatives) {
  const r = run(txt);
  ok(`negative: ${label} -> non-zero and names it`, r.status === 1 && r.stderr.includes(needle));
}
const fmtRow = (v) => mut('| progress | all at once | small product |', `| progress | all at once | small product |\n| format | ${v} | owner asked |`);
ok('format html only -> exit 0, md + html and md only too', ['html only', 'md + html', 'md only'].every((v) => run(fmtRow(v)).status === 0));
ok('format pdf -> exit 1 naming the row', (() => { const r = run(fmtRow('pdf')); return r.status === 1 && r.stderr.includes('row "format"'); })());
ok('valid full intent.md exits 0 and wins over intake.md in no-arg mode', (() => { const d = fs.mkdtempSync(path.join(tmp, 'cwd-')); fs.writeFileSync(path.join(d, 'intent.md'), sample); fs.writeFileSync(path.join(d, 'intake.md'), 'Status: draft\n# broken\n'); return spawnSync('node', [bin], { cwd: d, encoding: 'utf8' }).status === 0; })());
ok('stepwise and skip are accepted; unavailable -> fallback handling is accepted', run(mut('| make | make |', '| make | skip |').replace('| progress | all at once |', '| progress | stepwise |').replace('| covered |', '| unavailable -> fallback: use X |')).status === 0);
ok('TRIVIAL one-line intake exits 0', (() => { const r = run('Purpose: Keep notes | Done check: Reload shows the saved note\n'); return r.status === 0; })());
ok('escaped pipe inside a cell exits 0', run(mut('reload and count', 'reload \\| count')).status === 0);
ok('real name with spaces approves', run(mut('by owner on', 'by Alex Kim on')).status === 0);
ok('private service needs infrastructure but not feedback', (() => { const r = run(sample.replace(/GitHub only/g, 'private service').replace(/^\| infra \|[^\n]*\n/m, '| infra | infrastructure | cloud X, 10 USD cap | required | owner | decided |\n| AI | ai-model+promotion+feedback | N/A: private, no AI | N/A | assumption: private | decided |\n')); return r.status === 0; })());
ok('CRLF copy of full sample exits 0', run(sample.replace(/\n/g, '\r\n')).status === 0);
ok('CRLF TRIVIAL one-line exits 0', run('Purpose: Keep notes | Done check: Reload shows the saved note\r\n').status === 0);
ok('unreadable file exits 2', spawnSync('node', [bin, path.join(tmp, 'none.md')]).status === 2);

// No-argument mode: intake.md, else a block in QUESTIONS.md, else non-zero.
const runIn = (files) => { const d = fs.mkdtempSync(path.join(tmp, 'cwd-')); for (const [n, t] of Object.entries(files)) fs.writeFileSync(path.join(d, n), t); return spawnSync('node', [bin], { cwd: d, encoding: 'utf8' }); };
const qBlock = (t) => `# Questions\n\nWhat color?\n\n${t.replace(/^# .*\n/, '')}\n## 2. Other\n\nnotes\n`;
ok('no-arg: intake.md exits 0', runIn({ 'intake.md': sample }).status === 0);
ok('no-arg: block in QUESTIONS.md exits 0', runIn({ 'QUESTIONS.md': qBlock(sample) }).status === 0);
ok('no-arg: broken block in QUESTIONS.md exits 1', (() => { const r = runIn({ 'QUESTIONS.md': qBlock(mut('| need | Users lose notes today; without this they keep losing them |', '| need | <why> |')) }); return r.status === 1 && r.stderr.includes('"need" is empty'); })());
ok('no-arg: TRIVIAL line in QUESTIONS.md exits 0', runIn({ 'QUESTIONS.md': '# Questions\n\nPurpose: Keep notes | Done check: Reload shows the saved note\n' }).status === 0);
ok('no-arg: neither file exits 1 with message', (() => { const r = runIn({}); return r.status === 1 && r.stderr.includes('no intake found'); })());
ok('no-arg: QUESTIONS.md without an intake block exits 1', runIn({ 'QUESTIONS.md': '# Questions\n\nWhat color?\n' }).status === 1);

// --template prints a skeleton that fails while unfilled and passes once every <...> cell is filled (in QUESTIONS.md form, no-arg).
const tpl = spawnSync('node', [bin, '--template'], { encoding: 'utf8' });
ok('--template exits 0 and prints sections A and C', tpl.status === 0 && /### A\./.test(tpl.stdout) && /### C\./.test(tpl.stdout) && /## 1\. Intake block/.test(tpl.stdout));
ok('--template unfilled exits 1', runIn({ 'QUESTIONS.md': tpl.stdout }).status === 1);
const fill = { '<make or skip>': 'make', '<stepwise or all at once>': 'stepwise', '<md + html, html only or md only>': 'md + html', '<S1 quote or assumption: evidence>': 'S1 "x"', '<covered, adds, replaces, unavailable or conflict>': 'covered', '<required or optional>': 'optional', '<class>': 'required', '<decided, open or blocked>': 'decided', '<owner or assumption: evidence>': 'assumption: x' };
const filled = tpl.stdout.replace(/<[^<>\n]*>/g, (m) => fill[m] || 'x').replace(/^\(TRIVIAL[^\n]*\n/m, '');
ok('--template filled exits 0', runIn({ 'QUESTIONS.md': filled }).status === 0);
ok('--template filled without section E exits 1 naming E', (() => { const r = runIn({ 'QUESTIONS.md': filled.replace(/### E\.[\s\S]*?(?=### F\.)/, '') }); return r.status === 1 && r.stderr.includes('section E missing'); })());

// a11y-check with no resolvable playwright-core: exit 2 and exactly one stderr line.
const a11y = spawnSync('node', [path.join(root, 'bin', 'a11y-check.mjs'), path.join(root, 'test', 'fixtures', 'intake-ok.md')], { cwd: tmp, encoding: 'utf8', env: { ...process.env, EPDS_A11Y_MODULES: tmp } });
ok('a11y-check missing dependency: exit 2, one-line message', a11y.status === 2 && a11y.stderr.trim().split('\n').length === 1 && /missing playwright-core/.test(a11y.stderr));
fs.rmSync(tmp, { recursive: true, force: true });
if (fail) { console.error(`FAIL: ${fail} case(s)`); process.exit(1); }
console.log('PASS intake-check.selftest');
