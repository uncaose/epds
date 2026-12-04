#!/usr/bin/env node
// test/doc-id.selftest.mjs — bin/doc-id.mjs: issue ids, trace checks (each seen to fail), check-all wiring. `node test/doc-id.selftest.mjs` -> exit 0.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const tpl = fs.readFileSync(path.join(root, 'templates', 'DOCS.md'), 'utf8');
const bin = path.join(root, 'bin', 'doc-id.mjs');
let fail = 0;
const ok = (l, c) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${l}`); if (!c) fail += 1; };
const mk = () => fs.mkdtempSync(path.join(os.tmpdir(), 'epds-did-'));
const run = (d, ...a) => spawnSync('node', [bin, ...a, '--ledger', path.join(d, 'DOCS.md')], { encoding: 'utf8' });
const ca = (d) => spawnSync('node', [path.join(root, 'bin', 'check-all.mjs')], { cwd: d, encoding: 'utf8', env: { ...process.env, EPDS_LEVEL: 'low' } });
const row = (id, rev, file, prev = '-', next = '-') => `| ${id} | ${rev} | t | ${file} | any | ${prev} | ${next} | draft | 2026-12-04 |\n`;
// project dir with a ledger plus extra ledger rows and document files
const proj = (rows = '', files = {}) => { const d = mk(); fs.writeFileSync(path.join(d, 'DOCS.md'), tpl + rows); for (const [n, t] of Object.entries(files)) fs.writeFileSync(path.join(d, n), t); return d; };

const d0 = proj();
const a = run(d0, 'new', 'INT', 'intent.md');
const b = run(d0, 'new', 'INT', 'intent2.md', '--title', 'second');
ok('new issues INT-001 then INT-002, exit 0', a.status === 0 && a.stdout.trim() === 'INT-001' && b.status === 0 && b.stdout.trim() === 'INT-002' && /\| INT-002 \| 1 \| second \|/.test(fs.readFileSync(path.join(d0, 'DOCS.md'), 'utf8')));
ok('unknown kind -> exit 1', run(d0, 'new', 'ZZZ', 'x.md').status === 1);
ok('bad usage -> exit 2', run(d0, 'nope').status === 2);
ok('template ledger alone -> check exit 0', (() => { const d = proj(); return run(d, 'check').status === 0; })());

const P = 'Position: x (Now)\n';
const good = (id, rev = 1, prev = '-', next = '-') => `# T\n\n${P}Doc: ${id} r${rev} · prev: ${prev} · next: ${next}\n`;
const chk = (rows, files) => { const d = proj(rows, files); return run(d, 'check'); };
ok('valid ledger with file -> pass', chk(row('INT-001', 1, 'intent.md'), { 'intent.md': good('INT-001') }).status === 0);
ok('id IN-01 -> fail', (() => { const r = chk(row('IN-01', 1, 'intent.md'), { 'intent.md': good('IN-01') }); return r.status === 1 && /not AAA-000/.test(r.stderr); })());
ok('duplicate id -> fail', (() => { const r = chk(row('INT-001', 1, 'a.md') + row('INT-001', 1, 'b.md'), { 'a.md': good('INT-001'), 'b.md': good('INT-001') }); return r.status === 1 && /two rows/.test(r.stderr); })());
ok('missing file -> fail', (() => { const r = chk(row('INT-001', 1, 'intent.md'), {}); return r.status === 1 && /does not exist/.test(r.stderr); })());
ok('dangling prev -> fail', (() => { const r = chk(row('INT-001', 1, 'intent.md', 'LIF-009'), { 'intent.md': good('INT-001') }); return r.status === 1 && /LIF-009/.test(r.stderr); })());
ok('rev mismatch -> fail', (() => { const r = chk(row('INT-001', 1, 'intent.md'), { 'intent.md': good('INT-001', 2) }); return r.status === 1 && /rev r2 differs/.test(r.stderr); })());
ok('md/html pair with the same id -> pass', chk(row('INT-001', 1, 'intent.md, intent.html'), { 'intent.md': good('INT-001'), 'intent.html': `<meta name="doc-id" content="INT-001">\n<p>${good('INT-001')}</p>` }).status === 0);
ok('document without a Doc line -> fail', (() => { const r = chk(row('INT-001', 1, 'intent.md'), { 'intent.md': '# T\n' }); return r.status === 1 && /no "Doc:/.test(r.stderr); })());
ok('document id not in the ledger -> fail', (() => { const r = chk('', { 'intent.md': good('INT-005') }); return r.status === 1 && /not in the ledger/.test(r.stderr); })());
ok('kind outside the legend -> fail', (() => { const r = chk(row('QQQ-001', 1, 'intent.md'), { 'intent.md': good('QQQ-001') }); return r.status === 1 && /legend/.test(r.stderr); })());
ok('same id on two different files -> fail', (() => { const r = chk(row('INT-001', 1, 'intent.md'), { 'intent.md': good('INT-001'), 'GUIDE.md': good('INT-001') }); return r.status === 1 && /two different files/.test(r.stderr); })());
ok('check-all fails on a broken ledger, names doc ids', (() => { const d = proj(row('INT-001', 1, 'intent.md'), {}); const r = ca(d); return r.status === 1 && /^FAIL doc ids/m.test(r.stdout); })());
ok('check-all passes on a valid ledger', (() => { const d = proj(row('INT-001', 1, 'intent.md'), { 'intent.md': good('INT-001') }); return /^PASS doc ids/m.test(ca(d).stdout); })());
ok('no DOCS.md -> check-all unchanged (no doc ids line)', (() => { const d = mk(); const r = ca(d); return !/doc ids/.test(r.stdout); })());
if (fail) { console.error(`FAIL: ${fail} case(s)`); process.exit(1); }
console.log('PASS doc-id.selftest');
