#!/usr/bin/env node
// test/checker-p1.selftest.mjs — one scenario per checker fix (p1-1 .. p1-12). Each fails on the tree it was written against
// (set EPDS_ROOT=<older checkout> to run it there) and passes on the fixed one.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = process.env.EPDS_ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const ok = (l, c) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${l}`); if (!c) fail += 1; };
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'epds-p1-')));
let n = 0; const mk = () => fs.mkdirSync(path.join(tmp, `d${++n}`), { recursive: true }) ?? path.join(tmp, `d${n}`);
const env = (e = {}) => { const x = { ...process.env, ...e }; if (!('EPDS_LEVEL' in e)) delete x.EPDS_LEVEL; return x; };
const node = (script, args, cwd, e) => spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8', env: env(e) });
const bin = (f) => path.join(root, 'bin', f);
const out = (r) => r.stdout + r.stderr;
const H = '| state | sees | works | detail | how executed |\n|---|---|---|---|---|\n';
const rowsOk = ['first visit', 'add', 'end', 'after end'].map((s) => `| ${s} | a | b | c | node t.js, exit 0 |`).join('\n');

// p1-1: setup installs every file the installed tools import or run.
{
  const proj = mk();
  spawnSync(process.execPath, [bin('epds.mjs'), 'setup', '--project', '--yes'], { cwd: proj, encoding: 'utf8' });
  const ib = path.join(proj, '.claude', 'skills', 'epds', 'bin');
  const t = node(path.join(ib, 'intake-check.mjs'), ['--template', 'small'], proj);
  const w = mk();
  const c = fs.existsSync(path.join(ib, 'check-all.mjs')) ? node(path.join(ib, 'check-all.mjs'), [], w, { EPDS_LEVEL: 'low' }) : { stdout: '', stderr: 'check-all.mjs not installed', status: 1 };
  ok('p1-1 installed intake-check --template small runs', t.status === 0 && !/MODULE_NOT_FOUND|Cannot find module/.test(out(t)));
  ok('p1-1 installed check-all runs to its summary line', /^EPDS check: /m.test(c.stdout) && !/MODULE_NOT_FOUND|Cannot find module/.test(out(c)));
}

// p1-2: skill folder with a space: check-all and the stop gate still find their sibling scripts; a11y builds its URL with pathToFileURL.
{
  const sp = path.join(mk(), 'a b'); fs.mkdirSync(sp);
  for (const d of ['bin', 'adapters', 'templates']) fs.cpSync(path.join(root, d), path.join(sp, d), { recursive: true });
  fs.copyFileSync(path.join(root, 'package.json'), path.join(sp, 'package.json'));
  const adapter = pathToFileURL(path.join(sp, 'adapters', 'opencode', 'epds-gate.js')).href;
  const adapterEnv = env(); delete adapterEnv.EPDS_DIR;
  const loaded = node('--input-type=module', ['-e', `import { EpdsGate } from ${JSON.stringify(adapter)}; console.log(typeof EpdsGate);`], sp, adapterEnv);
  ok('p1-2 OpenCode adapter loads from a folder with a space without EPDS_DIR', loaded.status === 0 && loaded.stdout.trim() === 'function');
  const c = node(path.join(sp, 'bin', 'check-all.mjs'), [], mk(), { EPDS_LEVEL: 'low' });
  ok('p1-2 check-all from a folder with a space: summary, exit 0', c.status === 0 && /^EPDS check: /m.test(c.stdout));
  const w = mk(); fs.writeFileSync(path.join(w, 'LIFECYCLE.md'), `# L\n\n${H}${rowsOk}\n`);
  const g = spawnSync(process.execPath, [path.join(sp, 'adapters', 'claude-code', 'stop-gate.mjs')], { input: JSON.stringify({ session_id: 'sp', cwd: w }), encoding: 'utf8', env: env({ EPDS_LEVEL: 'high', EPDS_GATE_STATE: path.join(mk(), 'st') }) });
  ok('p1-2 stop gate from a folder with a space passes a filled LIFECYCLE.md', g.stdout.trim() === '{}');
  ok('p1-2 a11y-check builds the page URL with pathToFileURL', !/`file:\/\/\$\{/.test(fs.readFileSync(bin('a11y-check.mjs'), 'utf8')));
}

// p1-3: an invalid EPDS_LEVEL falls through to a valid epds/level file; both orders.
{
  const { epdsLevel } = await import(pathToFileURL(bin('level.mjs')).href);
  const d = mk(); fs.mkdirSync(path.join(d, 'epds')); fs.writeFileSync(path.join(d, 'epds', 'level'), 'high\n');
  ok('p1-3 invalid env + valid file = file', epdsLevel(d, { EPDS_LEVEL: 'hgih' }) === 'high');
  fs.writeFileSync(path.join(d, 'epds', 'level'), 'hgih\n');
  ok('p1-3 valid env + invalid file = env', epdsLevel(d, { EPDS_LEVEL: 'low' }) === 'low');
  ok('p1-3 both invalid = medium', epdsLevel(d, { EPDS_LEVEL: 'x' }) === 'medium');
}

// p1-4: check.mjs LIFECYCLE mode reads the level beside the file, treats only a whole-cell <...> as a placeholder, keeps `\|` in a cell.
{
  const d = mk(); fs.mkdirSync(path.join(d, 'epds')); fs.writeFileSync(path.join(d, 'epds', 'level'), 'high\n');
  fs.writeFileSync(path.join(d, 'LIFECYCLE.md'), `# L\n\n${H}${rowsOk}\n| mistake | a | b | c | |\n`);
  const r = node(bin('check.mjs'), [path.join(d, 'LIFECYCLE.md')], mk());
  ok('p1-4 level comes from the file folder, not the cwd (gate on, empty cell fails)', r.status === 1 && /empty cell/.test(r.stdout));
  const e = mk(); fs.writeFileSync(path.join(e, 'LIFECYCLE.md'), `# L\n\n${H}${rowsOk}\n| mistake | press <Enter> to add | a \\| b | c | node t.js, exit 0 |\n`);
  const r2 = node(bin('check.mjs'), [path.join(e, 'LIFECYCLE.md')], e, { EPDS_LEVEL: 'high' });
  ok('p1-4 text with <angle> words and an escaped pipe in a cell is a filled row', r2.status === 0 && /5\/5 lifecycle rows complete/.test(r2.stdout));
  const e2 = mk(); fs.writeFileSync(path.join(e2, 'LIFECYCLE.md'), `# L\n\n${H}${rowsOk}\n| mistake | <what the user sees> | b | c | node t.js, exit 0 |\n`);
  ok('p1-4 a whole-cell <placeholder> still fails', node(bin('check.mjs'), [path.join(e2, 'LIFECYCLE.md')], e2, { EPDS_LEVEL: 'high' }).status === 1);
}

// p1-5: medium lifecycle row count ignores template placeholder rows.
{
  const d = mk(); fs.writeFileSync(path.join(d, 'intake.md'), '# Intake: t\nStatus: draft\nPurpose: a tiny app | Done check: node t.js\n');
  fs.writeFileSync(path.join(d, 'LIFECYCLE.md'), fs.readFileSync(path.join(root, 'templates', 'LIFECYCLE.md'), 'utf8'));
  const r = node(bin('check-all.mjs'), [], d, { EPDS_LEVEL: 'medium', EPDS_A11Y_MODULES: '/nonexistent' });
  ok('p1-5 unedited LIFECYCLE template fails at medium', r.status === 1 && /^FAIL lifecycle/m.test(r.stdout));
}

// p1-6: a passing stop resets the block budget.
{
  const w = mk(); const st = path.join(mk(), 'st');
  const stop = () => JSON.parse(spawnSync(process.execPath, [path.join(root, 'adapters', 'claude-code', 'stop-gate.mjs')], { input: JSON.stringify({ session_id: 's6', cwd: w }), encoding: 'utf8', env: env({ EPDS_LEVEL: 'high', EPDS_GATE_STATE: st }) }).stdout);
  const blocks = [stop(), stop(), stop()].map((x) => x.decision);
  fs.writeFileSync(path.join(w, 'LIFECYCLE.md'), `# L\n\n${H}${rowsOk}\n`);
  const passed = stop();
  fs.rmSync(path.join(w, 'LIFECYCLE.md'));
  ok('p1-6 block x3, pass, block again', blocks.every((b) => b === 'block') && !passed.decision && stop().decision === 'block');
}

// p1-7: a symlinked bin still runs as main.
{
  const l = mk();
  for (const [f, re] of [['doc-id.mjs', /ledger not found/], ['status.mjs', /missing --target/], ['reference.mjs', /usage: epds reference/]]) {
    fs.symlinkSync(bin(f), path.join(l, f));
    const r = node(path.join(l, f), f === 'doc-id.mjs' ? ['check', '--ledger', path.join(l, 'none.md')] : [], l);
    ok(`p1-7 symlinked ${f} runs (exit 2, usage message)`, r.status === 2 && re.test(out(r)));
  }
}

// p1-8: only a leading `approved` is an approval.
{
  const base = fs.readFileSync(path.join(root, 'test', 'fixtures', 'intake-ok.md'), 'utf8').replace('| assumption: small | decided |', '| assumption: small | open |');
  for (const s of ['to be approved by owner on 2026-01-02', 'unapproved', 'not approved yet']) {
    const d = mk(); fs.writeFileSync(path.join(d, 'intent.md'), base.replace(/^Status:.*$/m, `Status: ${s}`));
    ok(`p1-8 "${s}" is not an approval (open required axis allowed)`, node(bin('intake-check.mjs'), [], d).status === 0);
  }
  const d = mk(); fs.writeFileSync(path.join(d, 'intent.md'), base);
  ok('p1-8 "intake approved by ..." with an open required axis still fails', node(bin('intake-check.mjs'), [], d).status === 1);
}

// p1-9: a11y runtime errors exit 1 (check-all FAIL); missing modules stay exit 2 (SKIP).
{
  const m = mk(); const nm = (p) => path.join(m, 'node_modules', p);
  fs.mkdirSync(nm('playwright-core'), { recursive: true }); fs.mkdirSync(nm('axe-core'), { recursive: true });
  fs.writeFileSync(nm('playwright-core/index.js'), "exports.chromium = { launch: async () => ({ newContext: async () => ({ newPage: async () => ({ goto: async () => { throw new Error('goto timeout'); } }) }), close: async () => {} }) };");
  fs.writeFileSync(nm('axe-core/axe.min.js'), '');
  const d = mk(); fs.writeFileSync(path.join(d, 'index.html'), '<html></html>');
  const r = node(bin('a11y-check.mjs'), ['index.html'], d, { EPDS_A11Y_MODULES: m });
  ok('p1-9 goto timeout exits 1', r.status === 1 && /goto timeout/.test(r.stderr));
  ok('p1-9 missing modules exits 2', node(bin('a11y-check.mjs'), ['index.html'], d, { EPDS_A11Y_MODULES: '/nonexistent' }).status === 2);
  const c = node(bin('check-all.mjs'), [], d, { EPDS_LEVEL: 'medium', EPDS_A11Y_MODULES: m });
  ok('p1-9 check-all reports FAIL a11y for a runtime error', /^FAIL a11y/m.test(c.stdout));
}

// p1-10: high level with index.html and no checks.json fails.
{
  const d = mk(); fs.writeFileSync(path.join(d, 'index.html'), '<html></html>');
  const r = node(bin('check-all.mjs'), [], d, { EPDS_LEVEL: 'high', EPDS_A11Y_MODULES: '/nonexistent' });
  ok('p1-10 index.html without checks.json = FAIL check.mjs', /^FAIL check\.mjs/m.test(r.stdout) && r.status === 1);
}

// p1-11: the section B comment matches the code and templates/intake.md (form and infrastructure rows required).
{
  const d = mk(); const t = fs.readFileSync(path.join(root, 'test', 'fixtures', 'intake-ok.md'), 'utf8');
  fs.writeFileSync(path.join(d, 'intent.md'), t.replace(/^### B\.[\s\S]*?(?=^### C\.)/m, ''));
  const r = node(bin('intake-check.mjs'), [], d);
  ok('p1-11 intake without section B fails on the missing form row', r.status === 1 && /axis form: row missing/.test(r.stderr));
  ok('p1-11 code comment no longer says a missing section passes', !/missing section or missing rows pass/.test(fs.readFileSync(bin('intake-check.mjs'), 'utf8')));
}

// p1-12: one table reader: `\|` kept, empty cells kept (no column shift), section bounds.
{
  let md; try { md = await import(pathToFileURL(bin('md.mjs')).href); } catch {}
  ok('p1-12 bin/md.mjs exists and keeps empties and `\\|`', !!md && JSON.stringify(md.rows('| a | | b \\| c |\n|---|---|---|\n')) === JSON.stringify([['a', '', 'b | c']]));
  ok('p1-12 section stops at the next heading of the same level', !!md && md.section('## A\nx\n### B\ny\n## C\nz', '## A') === 'x\n### B\ny' && md.section('## A', '## Z') === null);
  const { parseLedger } = await import(pathToFileURL(bin('doc-id.mjs')).href);
  const l = parseLedger('| KIND | x |\n|---|---|\n| INT | intake |\n\n| id | rev | title | files | stage | prev | next | status | date |\n|---|---|---|---|---|---|---|---|---|\n| INT-001 | 1 | a \\| b | intent.md | - | - | - | draft | 2026-01-01 |\n');
  ok('p1-12 doc-id ledger row with an escaped pipe keeps its columns', l.docs[0]?.title === 'a | b' && l.docs[0]?.files[0] === 'intent.md');
  const t = mk(); fs.mkdirSync(path.join(t, 'docs')); fs.writeFileSync(path.join(t, 'docs', 'lifecycle-status.md'), '| # | Stage | Status |\n|---|---|---|\n| 1 | | 🔄 |\n| 2 | Build | ❌ |\n');
  const { collectLifecycle } = await import(pathToFileURL(bin('status-collect-docs.mjs')).href);
  ok('p1-12 status lifecycle table: an empty Stage cell is not skipped', collectLifecycle(t).value.firstOpenStage === '');
}

// Critic fixes: short separators, non-file argv, flexible heading space, level fallback to cwd.
{
  const short = `# L\n\n| state | sees | works | detail | how |\n|-|-|-|-|-|\n${rowsOk}\n`;
  const d = mk(); fs.writeFileSync(path.join(d, 'LIFECYCLE.md'), short);
  const r = node(bin('check.mjs'), [path.join(d, 'LIFECYCLE.md')], d, { EPDS_LEVEL: 'high' });
  ok('p1-13 check.mjs: short separator |-|-| is a separator', r.status === 0 && /4\/4 lifecycle rows complete/.test(r.stdout));
  const m = mk(); fs.writeFileSync(path.join(m, 'intake.md'), '# Intake: t\nStatus: draft\nPurpose: a tiny app | Done check: node t.js\n'); fs.writeFileSync(path.join(m, 'LIFECYCLE.md'), short.replace('| how |', '| how executed |'));
  const c = node(bin('check-all.mjs'), [], m, { EPDS_LEVEL: 'medium', EPDS_A11Y_MODULES: '/nonexistent' });
  ok('p1-13 check-all medium: short separator is not counted as a row', /^PASS lifecycle: 4 rows/m.test(c.stdout));
  const { parseLedger } = await import(pathToFileURL(bin('doc-id.mjs')).href);
  const l = parseLedger('| KIND | x |\n|:-|-|\n| INT | intake |\n\n| id | rev | title | files | stage | prev | next | status | date |\n|:--|-|-|-|-|-|-|-|-|\n| INT-001 | 1 | t | intent.md | - | - | - | draft | 2026-01-01 |\n');
  ok('p1-13 doc-id: short separators do not become ids', l.legend.join() === 'INT' && l.docs.length === 1 && l.docs[0].id === 'INT-001');
  const e = spawnSync(process.execPath, ['-'], { input: `import ${JSON.stringify(pathToFileURL(bin('doc-id.mjs')).href)};`, encoding: 'utf8' });
  ok('p1-14 importing doc-id from stdin (node -) does not throw', e.status === 0 && !/ENOENT/.test(e.stderr));
  const { section } = await import(pathToFileURL(bin('md.mjs')).href);
  ok('p1-15 section heading matches with extra spaces or a tab', section('###  F. x\nbody', '### F.') === 'body' && section('###\tF. x\nbody', '### F.') === 'body');
  const hr = mk(); fs.mkdirSync(path.join(hr, 'epds')); fs.writeFileSync(path.join(hr, 'epds', 'level'), 'high\n'); fs.mkdirSync(path.join(hr, 'docs'));
  fs.writeFileSync(path.join(hr, 'docs', 'LIFECYCLE.md'), `# L\n\n${H}${rowsOk}\n| mistake | a | b | c | |\n`);
  ok('p1-16 check.mjs docs/LIFECYCLE.md from a high root still gates', node(bin('check.mjs'), ['docs/LIFECYCLE.md'], hr).status === 1);
}
console.log(fail ? `FAIL (${fail} failures)` : 'PASS (0 failures)');
process.exit(fail ? 1 : 0);
