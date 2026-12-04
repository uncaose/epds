#!/usr/bin/env node
// bin/report-check.mjs <report.md> — the three report rules docs/PROTOCOL.md used to state in prose.
// Fails when: no `Position:` line with `(Now)`; a command evidence row (backticked node/npm/git/... command)
// has no `exit N`; a `Fact:` line has no `path:line` locator (or `turn`/`log` id for external sources).
// Exit 0 ok / 1 failure / 2 usage. Node stdlib only.
import fs from 'node:fs';

const file = process.argv[2];
if (!file || file.startsWith('--') || process.argv.length > 3) { console.error('usage: report-check.mjs <report.md>'); process.exit(2); }
let text;
try { text = fs.readFileSync(file, 'utf8'); } catch (e) { console.error(`report-check: cannot read ${file}: ${e.message}`); process.exit(2); }

const errs = [];
let fence = false;
const lines = text.split(/\r?\n/).filter((l) => { if (/^\s*```/.test(l)) { fence = !fence; return false; } return !fence; }); // prose and table rows only
if (!lines.some((l) => /^\s*Position:/.test(l) && l.includes('(Now)'))) errs.push('no `Position:` line containing `(Now)`');
const CMD = /`(?:node|npm|npx|git|bash|sh|python3?|make|cargo|go|pytest|curl|deno|bun)\s[^`]*`/;
lines.forEach((l, i) => {
  if (CMD.test(l) && !/\bexit(?: code)?\s*[=:]?\s*\d+/i.test(l)) errs.push(`line ${i + 1}: command without \`exit N\``);
  if (/^\s*(?:[-*]\s*)?(?:\*\*)?Fact:/i.test(l) && !/[\w./-]+\.\w+:\d+|\b(?:turn|log)\s+\S+/i.test(l)) errs.push(`line ${i + 1}: Fact without a file:line locator`);
});
errs.forEach((e) => console.log(`FAIL ${e}`));
console.log(errs.length ? `report-check: ${errs.length} failure(s)` : 'report-check: ok');
process.exit(errs.length ? 1 : 0);
