#!/usr/bin/env node
// bin/intake-check.mjs [intent.md] — blocks building on an unfilled or blocked intake (templates/intake.md sections 0, A, B (form + infrastructure rows), C, E, F, Status).
// Scope: catches honest mistakes and omissions, not deliberate forgery.
// Exit 0 = every check passes; exit 1 = failures listed one per line; exit 2 = usage/read error. Node stdlib only.
import fs from 'node:fs';
import { epdsLevel } from './level.mjs';

// --template small: short small-task skeleton. --template: print the minimal intake skeleton (0 sources, A why rows + metric row, B form/infrastructure, C stage row, E, F, TRIVIAL line); no template file read needed.
if (process.argv[2] === '--template' && process.argv[3] === 'small') {
  // Small task (one screen, one-line request): QUESTIONS.md only, no intent.md / LIFECYCLE.md. `Size: small` is the one marker check-all reads.
  console.log(`# Questions: <title>
Status: draft
Size: small

## 1. Intake block
Purpose: <one line> | Done check: <command or observable result>

## 2. Questions
1. <owner decision> (recommended: <default>)
2. Approve this intake? (y/n)`);
  process.exit(0);
}
if (process.argv[2] === '--template') {
  console.log(`# Intake: <title>
Status: draft
Doc: <INT-000> r1 · prev: - · next: <id or ->
(TRIVIAL: replace everything below the Status line with one line: Purpose: <one line> | Done check: <command or observable result>)

## 1. Intake block
### 0. Sources
| # | raw input (interview line, comment, text, image path + one-line description) |
|---|---|
| S1 | <raw input> |

### A. Why chain
| field | value |
|---|---|
| need | <why now> |
| start | <current state> |
| purpose | <final purpose> |
| goal | <what is true at the end> |
| success/kill | <SUCCESS: date, result / KILL: condition> |
| preserve | <what must not change, or N/A: reason> |

| metric | current | target | deadline | how measured | done check |
|---|---|---|---|---|---|
| <metric> | <value> | <value> | <date> | <method> | <command> |

### B. Decision axes
| group | axis | value | class | source | state |
|---|---|---|---|---|---|
| form | form | <web page, app, CLI, game or no screen> | required | <owner or assumption: evidence> | <decided, open or blocked> |
| infra | infrastructure | <network-first, local-first, offline, data on device, server or synced> | <required or optional> | <owner or assumption: evidence> | <decided, open or blocked> |

### C. Stages
| stage | goal | done check | resources | end state | condition to go on |
|---|---|---|---|---|---|
| 1 | <usable alone> | <check> | <time, money> | <end state> | <condition> |

### E. Intent conditions
| kind (priority / method / boundary / standard) | condition | source (S<n> quote or assumption) | handling (covered / adds / replaces / unavailable -> fallback / conflict) |
|---|---|---|---|
| <kind> | <condition> | <S1 quote or assumption: evidence> | <covered, adds, replaces, unavailable or conflict> |

### F. Screen design
| question | answer | recommended because |
|---|---|---|
| make | <make or skip> | <reason> |
| progress | <stepwise or all at once> | <reason> |
| format | <md + html, html only or md only> | <reason; asked in the first question; no human = md + html> |`);
  process.exit(0);
}

// No path argument: intent.md, else intake.md, else the intake block (or TRIVIAL line) inside QUESTIONS.md.
const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n?/g, '\n');
let file = process.argv[2];
let text, raw = '';
try {
  if (file) text = read(file);
  else if (['intent.md', 'intake.md'].some((f) => fs.existsSync(file = f))) text = read(file);
  else if (fs.existsSync('QUESTIONS.md')) {
    const q = raw = read(file = 'QUESTIONS.md');
    const blk = q.match(/^##\s+1\.\s*Intake block[^\n]*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/m);
    const one = q.match(/^Purpose:[ \t]*.*\|[ \t]*Done check:.*$/m);
    const stLine = (q.match(/^Status:.*$/m) || [''])[0];
    if (blk) text = `${stLine}\n${blk[1]}`; else if (one) text = `${stLine}\n${one[0]}`;
  }
} catch (e) { console.error(`cannot read ${file}: ${e.message}`); process.exit(2); }
if (text === undefined) { console.error('intake-check: no intake found: write QUESTIONS.md (small: run intake-check.mjs --template small; larger: --template, saved as intent.md)'); process.exit(1); }

const small = epdsLevel() !== 'high' && /^Size:[ \t]*small\b/mi.test(raw || text); // small: an answered QUESTIONS round is the approval, no approver/date cell (below high)
const bad = [];
const empty = (v) => !v || /^<.*>$/.test(v.trim()) || /^(-|tbd|todo)$/i.test(v.trim()) || /^n\/a:?$/i.test(v.trim());
// A cell may be N/A only with a reason after the colon (`N/A: reason`); empty() already rejects a bare N/A.
const naNoReason = (v) => { const t = v.trim(); if (!/^n\/a\b/i.test(t)) return false; const m = /^n\/a:\s*(\S.*)$/i.exec(t); return !m || empty(m[1]); };

// Tables under a "### <letter>." heading: array of tables, each = array of rows (cells[]), header and separator rows dropped.
function tables(letter, optional = false) {
  const m = text.match(new RegExp(`^###\\s+${letter}\\.[^\\n]*\\n([\\s\\S]*?)(?=^#{1,3}\\s|(?![\\s\\S]))`, 'm'));
  if (!m) { if (!optional) bad.push(`section ${letter} missing: add a \`### ${letter}. ...\` table (copy it from \`intake-check.mjs --template\`)`); return []; }
  const out = []; let cur = null;
  for (const line of m[1].split('\n')) {
    if (!line.trim().startsWith('|')) { cur = null; continue; }
    if (!cur) { cur = []; out.push(cur); }
    const cells = line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|')); // `\|` stays inside a cell
    if (cells.every((c) => /^:?-{3,}:?$/.test(c))) continue;
    cur.push(cells);
  }
  return out.map((t) => t.slice(1)); // drop header
}

// TRIVIAL one-line intake (templates/intake.md section 0): no section A, so only purpose and done check are checked.
// TRIVIAL only when the whole input, minus blank, title and Status lines, is that one line.
const st = (text.match(/^Status:[ \t]*(.*)$/m) || [])[1] || '';
const approved = /approved/i.test(st);
const noApprover = approved && !small && !/\bby\s+[^<>]*\S[^<>]*\s+on\s+\d{4}-\d{2}-\d{2}\b/i.test(st);
const rest = text.split('\n').filter((l) => l.trim() && !/^#\s/.test(l) && !/^(Status|Size):/.test(l));
const triv = rest.length === 1 && rest[0].match(/^Purpose:[ \t]*(.*?)[ \t]*\|[ \t]*Done check:[ \t]*(.*)$/);
if (triv) {
  if (empty(triv[1])) bad.push('trivial: purpose is empty: write `Purpose: <one line> | Done check: <command>`');
  if (empty(triv[2])) bad.push('trivial: done check is empty: write `Purpose: <one line> | Done check: <command>`');
  if (noApprover) bad.push('status: approved without approver and date: change the Status line to `Status: approved by <owner> on <YYYY-MM-DD>`');
  if (bad.length) { console.error(`intake-check: ${bad.length} failure(s)\n- ${bad.join('\n- ')}`); process.exit(1); }
  console.log('intake-check: ok (TRIVIAL one-line intake)'); process.exit(0);
}

// A: chain
const [chain = [], measures = []] = tables('A');
const blockedCells = []; // `blocked` written in an A or C cell counts as a blocked row
const FIELDS = ['need', 'start', 'purpose', 'goal', 'success/kill', 'preserve'];
for (const f of FIELDS) {
  const r = chain.find((c) => c[0].toLowerCase() === f);
  if (!r) bad.push(`chain: row "${f}" missing: add a \`| ${f} | <value> |\` row to section A`);
  else if (empty(r[1])) bad.push(`chain: "${f}" is empty`);
  else if (naNoReason(r[1])) bad.push(`chain: "${f}" is N/A without a reason`);
}
chain.forEach((r) => { if (/^blocked$/i.test(r[1])) blockedCells.push(r[0]); });
measures.forEach((r, i) => { if (r.some((c) => /^blocked$/i.test(c))) blockedCells.push(`measure ${i + 1}`); });
if (!measures.length) bad.push('chain: no measure rows: add a metric row under the section A metric header');
measures.forEach((r, i) => {
  ['metric', 'current', 'target', 'deadline', 'how measured'].forEach((n, k) => { if (empty(r[k])) bad.push(`measure ${i + 1}: "${n}" is empty`); });
  if (empty(r[5]) || /^n\/a\b/i.test(r[5].trim())) bad.push(`measure ${i + 1}: no done check`); // N/A is not a check
});

// B: axes are optional; a missing section or missing rows pass, rows that are present keep every check below.
const [axes = []] = tables('B', true);
const AXES = ['target', 'organization', 'end-state', 'form', 'infrastructure', 'ai-model', 'promotion', 'feedback', 'operation', 'resources', 'start'];
const seen = new Set();
const states = [];
const endState = ((axes.find((r) => r[1].toLowerCase() === 'end-state') || [])[2] || '').toLowerCase().replace(/[-_\s]+/g, ' ');
// Spec-required axes ignore the typed class column; conditional ones follow the end state (also inside folded rows).
const ALWAYS = ['target', 'end-state', 'form', 'operation', 'resources', 'start'];
const needs = { infrastructure: /\bservice\b/.test(endState), feedback: !/\bprivate\b/.test(endState) && /\bservice\b|open source|release|public/.test(endState) };
for (const a of ALWAYS) needs[a] = true;
for (const r of axes) {
  const [, axis, value, cls, source, state] = r;
  axis.toLowerCase().split('+').forEach((a) => seen.add(a.trim()));
  const c = (cls || '').toLowerCase();
  const req = axis.toLowerCase().split('+').some((a) => needs[a.trim()]);
  if (req && (c === 'n/a' || empty(value) || /^n\/a\b/i.test(value))) bad.push(`axis ${axis}: required axis needs a real value, not N/A or empty`);
  if (c !== 'n/a' && naNoReason(value || '')) bad.push(`axis ${axis}: N/A without a reason`);
  if (!['required', 'optional', 'n/a'].includes(c)) bad.push(`axis ${axis}: class must be required | optional | N/A`);
  if (c === 'n/a' ? !/^n\/a/i.test(value || '') || naNoReason(value || '') : (c === 'required' && empty(value))) bad.push(`axis ${axis}: ${c === 'n/a' ? 'N/A without a reason' : 'required value is empty'}`);
  if (empty(source)) bad.push(`axis ${axis}: source is empty`);
  const s = (state || '').toLowerCase();
  if (!['decided', 'open', 'blocked'].includes(s)) bad.push(`axis ${axis}: state must be decided | open | blocked`);
  else states.push([axis, s, req ? 'required' : c]);
}
for (const a of ['form', 'infrastructure']) if (!seen.has(a)) bad.push(`axis ${a}: row missing (section B needs a form and an infrastructure row)`);
const own = new Set(axes.map((r) => r[1].toLowerCase()).filter((a) => !a.includes('+')));
for (const a of AXES) if (seen.has(a) && needs[a] && !own.has(a)) bad.push(`axis ${a}: required axis needs its own row, not folded (a+b)`);

// C: stages
const [stages = []] = tables('C');
if (!stages.length) bad.push('stages: no rows: add a stage row to section C');
const STAGE = ['stage', 'goal', 'done check', 'resources', 'end state', 'condition to go on'];
stages.forEach((r, i) => { STAGE.forEach((n, k) => { if (k !== 2 && empty(r[k])) bad.push(`stage ${i + 1}: "${n}" is empty`); }); if (empty(r[2])) bad.push(`stage ${i + 1}: no done check`); if (r.some((c) => /^blocked$/i.test(c))) blockedCells.push(`stage ${i + 1}`); });

// 0 sources, E intent conditions, F screen design (full intake only).
const [src = []] = tables('0');
if (!src.length) bad.push('sources: section 0 has no rows: add `| S1 | <raw input> |`');
src.forEach((r, i) => { if (empty(r[0]) || empty(r[1])) bad.push(`source ${i + 1}: id or raw input is empty`); });
const [conds = []] = tables('E');
if (!conds.length) bad.push('intent conditions: section E has no rows: add one condition row');
conds.forEach((r, i) => {
  ['kind', 'condition', 'source', 'handling'].forEach((n, k) => { if (empty(r[k])) bad.push(`intent condition ${i + 1}: "${n}" is empty`); });
  if (!empty(r[2]) && !/^(S\d+\b|assumption)/i.test(r[2].trim())) bad.push(`intent condition ${i + 1}: source must be S<n>... or start with assumption`);
  if (!empty(r[3]) && !/^(covered|adds|replaces|unavailable -> fallback|conflict)(:\s*\S.*)?$/i.test(r[3].trim())) bad.push(`intent condition ${i + 1}: handling must be covered | adds | replaces | unavailable -> fallback | conflict`);
});
const [screen = []] = tables('F');
const fAns = (q) => ((screen.find((r) => r[0].toLowerCase() === q) || [])[1] || '').trim().toLowerCase();
if (!['make', 'skip'].includes(fAns('make'))) bad.push('screen design: row "make" must be make | skip');
if (!['stepwise', 'all at once'].includes(fAns('progress'))) bad.push('screen design: row "progress" must be stepwise | all at once');
if (screen.some((r) => r[0].toLowerCase() === 'format') && !['md + html', 'html only', 'md only'].includes(fAns('format'))) bad.push('screen design: row "format" must be md + html | html only | md only'); // a missing row stays allowed (old intakes)

// Status: approval needs approver and date; approved + a blocked row is refused.
if (!st.trim() || /^<.*>$/.test(st.trim())) bad.push('status missing: add a `Status: draft` line under the title');
if (noApprover) bad.push('status: approved without approver and date: change the Status line to `Status: approved by <owner> on <YYYY-MM-DD>`');
const blocked = [...states.filter(([, s]) => s === 'blocked'), ...blockedCells.map((a) => [a])];
if (approved) for (const [a, s, c] of states) if (c === 'required' && s !== 'decided') bad.push(`axis ${a}: required axis is ${s} under an approved status`);
if (approved && blocked.length) bad.push(`blocked rows remain under an approved status: ${blocked.map(([a]) => a).join(', ')}`);

if (bad.length) { console.error(`intake-check: ${bad.length} failure(s)\n- ${bad.join('\n- ')}`); process.exit(1); }
if (blocked.length) console.log(`intake-check: ok; do not build units behind blocked rows: ${blocked.map(([a]) => a).join(', ')}`);
else console.log('intake-check: ok');
