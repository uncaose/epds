#!/usr/bin/env node
// test/check-all.selftest.mjs — check-all: pass case, fail case (missing intake), a11y skipped, one-line summary format.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const run = (cwd, env = {}) => spawnSync('node', [path.join(root, 'bin', 'check-all.mjs')], { cwd, encoding: 'utf8', env: { ...process.env, EPDS_LEVEL: 'medium', EPDS_A11Y_MODULES: '/nonexistent', ...env } });
let fail = 0;
const ok = (l, c) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${l}`); if (!c) fail += 1; };
const mk = () => fs.mkdtempSync(path.join(os.tmpdir(), 'epds-ca-'));
const H = '| state | sees | works | detail | how executed |\n|---|---|---|---|---|\n';

const d1 = mk();
fs.writeFileSync(path.join(d1, 'intake.md'), '# Intake: t\nStatus: draft\nPurpose: a tiny app | Done check: node t.js\n');
fs.writeFileSync(path.join(d1, 'LIFECYCLE.md'), `# L\n\n${H}| first visit | empty | add | clear | |\n`);
fs.writeFileSync(path.join(d1, 'index.html'), '<html></html>');
const r1 = run(d1);
const l1 = r1.stdout.trim().split('\n');
ok('pass case exit 0 (a11y skipped)', r1.status === 0 && /^SKIP a11y/m.test(r1.stdout) && /^PASS intake/m.test(r1.stdout) && /^PASS lifecycle: 1 rows/m.test(r1.stdout));
ok('summary is the last line and one line per check', /^EPDS check: 2 passed, 0 failed, 2 skipped$/.test(l1[l1.length - 1]) && l1.length === 5);

const d2 = mk();
const r2 = run(d2);
ok('missing intake + missing LIFECYCLE.md -> exit 1 (lifecycle still fails), intake only WARN', r2.status === 1 && /^WARN intake/m.test(r2.stdout) && /^FAIL lifecycle/m.test(r2.stdout));

const d3 = mk();
fs.writeFileSync(path.join(d3, 'intake.md'), '# Intake: t\nStatus: draft\nPurpose: a tiny app | Done check: node t.js\n');
const r3 = run(d3, { EPDS_LEVEL: 'low' });
ok('low level skips lifecycle and a11y', r3.status === 0 && /^SKIP lifecycle/m.test(r3.stdout) && /^SKIP a11y/m.test(r3.stdout));
ok('medium without LIFECYCLE.md fails', run(d3).status === 1);

// Screen design (intent F make): fixture intake-ok.md has make=make; swap to skip with a replace.
const okIntent = fs.readFileSync(path.join(root, 'test', 'fixtures', 'intake-ok.md'), 'utf8');
const lc = (two, three) => `# LIFECYCLE\n\n## 1. Outline\n\n${H}| first visit | empty | add | clear | |\n\n## 2. Wireframe\n\n${two}\n\n## 3. Screen design\n\n${three}\n\n## Design confirmations\n\n| round | answer | date |\n|---|---|---|\n| 1 | fits | 2026-01-02 |\n`;
const SK = 'SKIPPED (no screen: CLI)';
const mkd = (intent, life) => { const d = mk(); fs.writeFileSync(path.join(d, 'intent.md'), intent); fs.writeFileSync(path.join(d, 'LIFECYCLE.md'), life); return d; };
const rs = run(mkd(okIntent.replace('| make | make |', '| make | skip |'), lc(SK, SK)));
ok('make=skip with SKIPPED sections 2 and 3 -> exit 0, screen design PASS', rs.status === 0 && /^PASS screen design: F make=skip/m.test(rs.stdout));
const rm = run(mkd(okIntent, lc(SK, SK)));
ok('make=make with SKIPPED sections -> exit 1 naming sections', rm.status === 1 && /^FAIL screen design: .*section 2 and 3 is empty or SKIPPED/m.test(rm.stdout));
ok('make=make with filled sections 2 and 3 -> exit 0', run(mkd(okIntent, lc('login screen: header, list', 'tokens: 16px body, blue accent'))).status === 0);
const badSkip = () => mkd(okIntent.replace('| make | make |', '| make | skip |'), lc(SK, 'a design'));
ok('make=skip with a filled section 3 -> medium exit 0 with WARN, high exit 1 FAIL', (() => { const m = run(badSkip()), h = run(badSkip(), { EPDS_LEVEL: 'high' }); return m.status === 0 && /^WARN screen design: F make=skip/m.test(m.stdout) && h.status === 1 && /^FAIL screen design/m.test(h.stdout); })());

// Soft causes below high: missing intake file, approver/date missing -> WARN, exit unaffected; high keeps FAIL.
const softCase = (label, mkdir, re, failRe = /^FAIL intake/m) => { for (const lvl of ['low', 'medium']) { const r = run(mkdir(), { EPDS_LEVEL: lvl }); ok(`${label}: ${lvl} -> exit 0 + WARN`, r.status === 0 && re.test(r.stdout)); } const h = run(mkdir(), { EPDS_LEVEL: 'high' }); ok(`${label}: high -> exit 1 FAIL`, h.status === 1 && failRe.test(h.stdout)); };
const lifeOnly = () => { const d = mk(); fs.writeFileSync(path.join(d, 'LIFECYCLE.md'), `# L\n\n${H}| first visit | empty | add | clear | |\n`); return d; };
softCase('missing intake', lifeOnly, /^WARN intake: .*no intake found/m);
softCase('approved without approver/date', () => mkd(okIntent.replace('Status: intake approved by owner on 2026-01-02', 'Status: approved'), lc('w', 't')), /^WARN intake: .*approved without approver and date/m);
softCase('screen design SKIPPED format', badSkip, /^WARN screen design/m, /^FAIL screen design/m);

// GUIDE.md (default deliverable) and pre-WBS html reports (intent F format).
const sec = (n, b = 'text') => `## ${n}\n\n${b}\n\n`;
const guide = (o = {}) => `# G\n\nPosition: x (Now)\n\n## Overview\n\nfor all\n\n${o.noDiagram ? '' : '```mermaid\nflowchart LR\n  A --> B\n```\n\n'}${sec('1. Install')}${sec('2. Use')}${sec('3. Operate', 'SKIPPED (no running service: CLI)')}${sec('4. Recover')}${o.noRemove ? '' : sec('5. Remove')}`;
const mkg = (g) => { const d = mkd(okIntent, lc('w', 't')); fs.writeFileSync(path.join(d, 'GUIDE.md'), g); return d; };
ok('GUIDE.md complete -> exit 0, guide PASS', (() => { const r = run(mkg(guide())); return r.status === 0 && /^PASS guide/m.test(r.stdout); })());
ok('GUIDE.md missing Remove -> exit 1 naming it', (() => { const r = run(mkg(guide({ noRemove: true }))); return r.status === 1 && /^FAIL guide: missing "## 5\. Remove"/m.test(r.stdout); })());
ok('GUIDE.md without diagram -> exit 1', (() => { const r = run(mkg(guide({ noDiagram: true }))); return r.status === 1 && /no diagram/.test(r.stdout); })());
ok('GUIDE.md with an empty section -> exit 1', run(mkg(guide().replace('## 2. Use\n\ntext', '## 2. Use\n\n'))).status === 1);
const withFmt = (v) => okIntent.replace('| progress | all at once | small product |', `| progress | all at once | small product |\n| format | ${v} | owner |`);
const tplHtml = fs.readFileSync(path.join(root, 'templates', 'report.html'), 'utf8');
const mkh = (fmt, html, life = lc('w', 't')) => { const d = mkd(withFmt(fmt), life); if (html !== null) { fs.writeFileSync(path.join(d, 'intent.html'), html); fs.writeFileSync(path.join(d, 'lifecycle.html'), html); } return d; };
ok('format md + html with the filled template -> exit 0, html PASS', (() => { const r = run(mkh('md + html', tplHtml)); return r.status === 0 && /^PASS html reports/m.test(r.stdout); })());
ok('format md + html without html files -> exit 1 naming them', (() => { const r = run(mkh('md + html', null)); return r.status === 1 && /intent\.html: file missing/.test(r.stdout); })());
ok('html with external script src -> exit 1', (() => { const r = run(mkh('html only', tplHtml.replace('</head>', '<script src="https://cdn.example/x.js"></script></head>'))); return r.status === 1 && /external/.test(r.stdout); })());
ok('html with one svg -> exit 1 naming the file', (() => { const r = run(mkh('md + html', tplHtml.replace(/<svg[\s\S]*?<\/svg>/, ''))); return r.status === 1 && /intent\.html: 2 inline <svg/.test(r.stdout); })());
ok('format md only -> html not required', run(mkh('md only', null)).status === 0);
ok('no format row -> html not required', run(mkd(okIntent, lc('w', 't'))).status === 0 && !/html reports/.test(run(mkd(okIntent, lc('w', 't'))).stdout));
ok('templates/report.html has no external reference and 2+ svg', !/(src|href)="(https?:)?\/\//.test(tplHtml) && (tplHtml.match(/<svg/g) || []).length >= 2);

// Position line (only when DOCS.md exists): intent.md / LIFECYCLE.md / GUIDE.md must carry one.
const dp = mk();
fs.writeFileSync(path.join(dp, 'intake.md'), '# Intake: t\nStatus: draft\nPurpose: a tiny app | Done check: node t.js\n');
fs.writeFileSync(path.join(dp, 'DOCS.md'), '# Docs\n');
fs.writeFileSync(path.join(dp, 'GUIDE.md'), '# G\n\nbody\n');
ok('no Position line in GUIDE.md with DOCS.md -> FAIL position naming the file', (() => { const r = run(dp, { EPDS_LEVEL: 'low' }); return /^FAIL position: no "Position:" line in GUIDE\.md/m.test(r.stdout); })());
fs.writeFileSync(path.join(dp, 'GUIDE.md'), '# G\n\nPosition: x (Now)\n');
ok('Position line present -> PASS position', /^PASS position/m.test(run(dp, { EPDS_LEVEL: 'low' }).stdout));
fs.rmSync(path.join(dp, 'DOCS.md'));
fs.writeFileSync(path.join(dp, 'GUIDE.md'), '# G\n');
ok('no DOCS.md -> no position check (old projects unchanged)', !/position/.test(run(dp, { EPDS_LEVEL: 'low' }).stdout));

// Small task (H1420): intake in QUESTIONS.md only (from `--template small`) + index.html -> exit 0 first call, no intent/LIFECYCLE; large stays strict.
const tplSmall = spawnSync('node', [path.join(root, 'bin', 'intake-check.mjs'), '--template', 'small'], { encoding: 'utf8' }).stdout;
const fillSmall = tplSmall.replace('<title>', 't').replace('Status: draft', 'Status: approved').replace(/<one line>/, 'tiny app').replace(/<command or observable result>/, 'page loads');
const ds = mk(); fs.writeFileSync(path.join(ds, 'QUESTIONS.md'), fillSmall); fs.writeFileSync(path.join(ds, 'index.html'), '<html></html>');
const rsm = run(ds);
ok('small: QUESTIONS.md + index.html only -> exit 0, lifecycle skipped, no screen/guide/html checks', rsm.status === 0 && /^PASS intake/m.test(rsm.stdout) && /^SKIP lifecycle: small task/m.test(rsm.stdout) && !/screen design|guide|html reports|position|doc ids/.test(rsm.stdout));
ok('small: unfilled --template small -> exit 1 (checks stay real)', run((() => { const d = mk(); fs.writeFileSync(path.join(d, 'QUESTIONS.md'), tplSmall); return d; })()).status === 1);
ok('small marker absent: same QUESTIONS.md without Size -> lifecycle still required (exit 1, names the fix)', (() => { const d = mk(); fs.writeFileSync(path.join(d, 'QUESTIONS.md'), fillSmall.replace('Size: small\n', '')); const r = run(d); return r.status === 1 && /^FAIL lifecycle: LIFECYCLE\.md missing: write it/m.test(r.stdout); })());
ok('small marker at high is ignored: FAIL intake (no approver) and lifecycle not skipped; medium keeps skip', (() => { const h = run(ds, { EPDS_LEVEL: 'high' }), m = run(ds); return h.status === 1 && /^FAIL intake/m.test(h.stdout) && /^FAIL lifecycle/m.test(h.stdout) && !/^SKIP lifecycle/m.test(h.stdout) && m.status === 0 && /^SKIP lifecycle: small task/m.test(m.stdout); })());
ok('large: missing intake message names the fix', /^WARN intake: .*no intake found: write QUESTIONS\.md/m.test(r2.stdout));
ok('large: DOCS.md position/doc-id checks still run when not small', (() => { const d = mk(); fs.writeFileSync(path.join(d, 'intake.md'), '# Intake: t\nStatus: draft\nPurpose: a | Done check: b\n'); fs.writeFileSync(path.join(d, 'DOCS.md'), '# Docs\n'); fs.writeFileSync(path.join(d, 'GUIDE.md'), '# G\n'); return /^FAIL position/m.test(run(d, { EPDS_LEVEL: 'low' }).stdout); })());

const t = spawnSync('node', [path.join(root, 'bin', 'check-all.mjs'), '--template'], { encoding: 'utf8' });
ok('--template prints the skeleton', t.status === 0 && /^# Intake:/.test(t.stdout));
if (fail) process.exit(1);
console.log('PASS check-all.selftest');
