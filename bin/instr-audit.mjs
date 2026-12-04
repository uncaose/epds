#!/usr/bin/env node
// bin/instr-audit.mjs [dir] [--json] — list the always-loaded agent instruction files of a repo with lines and bytes.
// Run before and after moving rules into mechanisms (docs/policies/instruction-file-hygiene.md). Exit 0; 2 on usage error.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const json = args.includes('--json');
const rest = args.filter((a) => a !== '--json');
if (rest.length > 1 || rest.some((a) => a.startsWith('--'))) { console.error('usage: instr-audit.mjs [dir] [--json]'); process.exit(2); }
const root = path.resolve(rest[0] || '.');
if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) { console.error(`instr-audit: not a directory: ${root}`); process.exit(2); }

const NAMES = new Set(['AGENTS.md', 'CLAUDE.md', 'GEMINI.md']);
const SKIP = new Set(['node_modules', '.git', '_archive', 'archive', 'fixtures', 'vendor', 'dist', 'build', '.venv', 'venv']);
const found = [];
const files = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(d, e.name)) : []);
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.isDirectory() && !SKIP.has(e.name)) walk(path.join(d, e.name));
    else if (e.isFile() && NAMES.has(e.name)) found.push(path.join(d, e.name));
  }
})(root);
found.push(...files(path.join(root, '.github')).filter((f) => path.basename(f) === 'copilot-instructions.md'));
found.push(...files(path.join(root, '.claude', 'rules')).filter((f) => f.endsWith('.md')));
found.push(...files(path.join(root, '.cursor', 'rules')));

const rows = [...new Set(found)].sort().map((f) => {
  const t = fs.readFileSync(f);
  return { path: path.relative(root, f), lines: t.toString('utf8').split('\n').length - (t.length && t[t.length - 1] === 10 ? 1 : 0), bytes: t.length };
});
const total = { lines: rows.reduce((a, r) => a + r.lines, 0), bytes: rows.reduce((a, r) => a + r.bytes, 0) };
if (json) console.log(JSON.stringify({ files: rows, total }, null, 2));
else {
  console.log('path | lines | bytes');
  rows.forEach((r) => console.log(`${r.path} | ${r.lines} | ${r.bytes}`));
  console.log(`total | ${total.lines} | ${total.bytes} (${rows.length} files)`);
}
