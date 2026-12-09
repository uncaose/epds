#!/usr/bin/env node
// bin/check-all.mjs [--template] — one call for the build step: intake check, LIFECYCLE rows (medium), a11y (skipped when deps are missing), check.mjs (high).
// One line per check, then `EPDS check: N passed, M failed, K skipped`. Exit 0 only when nothing failed. Node stdlib only; runs the sibling bins, no logic copied.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { epdsLevel } from './level.mjs';
import { checkLedger } from './doc-id.mjs';
import { hasLine } from './unified.mjs';
import { fAnswer, filled, isPlaceholder, isSmall, lifecycleRows } from './md.mjs';

const bin = path.dirname(fileURLToPath(import.meta.url));
const run = (script, args) => spawnSync(process.execPath, [path.join(bin, script), ...args], { encoding: 'utf8' });
if (process.argv[2] === '--template') { const r = run("intake-check.mjs", ["--template"]); process.stdout.write(r.stdout); process.exit(r.status ?? 1); }
const sh = (r) => ((r.stdout + r.stderr).trim().split('\n').filter(Boolean).pop() || '').slice(0, 140);
const lv = epdsLevel();
const rows = [];
const add = (name, st, note = '') => { rows.push(st); console.log(`${st.toUpperCase()} ${name}${note ? `: ${note}` : ''}`); };

// Small task (intake carries `Size: small`): intake lives in QUESTIONS.md; lifecycle, screen design, guide, html reports, doc ids and position are skipped.
const intakeFile = ['intent.md', 'intake.md', 'QUESTIONS.md'].find((f) => fs.existsSync(f));
const small = lv !== 'high' && !!intakeFile && isSmall(fs.readFileSync(intakeFile, 'utf8'));
const ir = run('intake-check.mjs', []);
// Below `high`, a missing intake file or a missing approver/date is a WARN (repeated ceremony failures), never a blocker.
const irOut = (ir.stdout + ir.stderr).trim();
const irBullets = irOut.split('\n').filter((l) => l.startsWith('- '));
const irSoft = lv !== 'high' && ir.status === 1 && (/no intake found/.test(irOut) || (irBullets.length > 0 && irBullets.every((l) => l.startsWith('- status: approved without approver and date'))));
add('intake', ir.status === 0 ? 'pass' : irSoft ? 'warn' : 'fail', ir.status === 0 ? '' : irSoft ? (irBullets[0] || irOut).replace(/^- /, '').slice(0, 140) : sh(ir));

if (small) add('lifecycle', 'skip', 'small task');
else if (lv === 'low') add('lifecycle', 'skip', 'level low');
else if (!fs.existsSync('LIFECYCLE.md')) add('lifecycle', 'fail', 'LIFECYCLE.md missing: write it with a `| state | ... |` table, one row per state (templates/LIFECYCLE.md)');
else if (lv === 'high') { const r = run('check.mjs', ['LIFECYCLE.md']); add('lifecycle', r.status === 0 ? 'pass' : 'fail', sh(r)); }
else {
  const n = lifecycleRows(fs.readFileSync('LIFECYCLE.md', 'utf8')).filter((c) => c[0] && !c.some(isPlaceholder)).length; // a row with a blank state or any <placeholder> cell is unedited template
  add('lifecycle', n ? 'pass' : 'fail', `${n} rows`);
}

// Screen design: intent F `make` decides whether LIFECYCLE sections 2 and 3 are filled or exactly a SKIPPED line.
const intent = ['intent.md', 'intake.md'].find((f) => fs.existsSync(f));
if (!small && intent && fs.existsSync('LIFECYCLE.md')) {
  const make = fAnswer(fs.readFileSync(intent, 'utf8'), 'make');
  if (make === 'make' || make === 'skip') {
    const lc = fs.readFileSync('LIFECYCLE.md', 'utf8').split(/^## Example.*$/m)[0];
    const sec = (n) => filled(lc, `## ${n}.`) ?? '';
    const skipped = (t) => /^SKIPPED \(no screen: [^<>()]*\S[^<>()]*\)$/.test(t);
    const bad = [2, 3].filter((n) => (make.toLowerCase() === 'make' ? !sec(n) || /^SKIPPED/.test(sec(n)) : !skipped(sec(n))));
    const soft = lv !== 'high' && make.toLowerCase() === 'skip'; // SKIPPED-line format is a WARN below high
    add('screen design', bad.length ? (soft ? 'warn' : 'fail') : 'pass', bad.length ? `F make=${make.toLowerCase()}: LIFECYCLE section ${bad.join(' and ')} ${make.toLowerCase() === 'make' ? 'is empty or SKIPPED: fill it with the screen layout / design tokens' : 'is not a SKIPPED (no screen: <form>) line: replace it with `SKIPPED (no screen: <form>)`'}` : `F make=${make.toLowerCase()}`);
  }
}

// Default deliverable GUIDE.md: five sections (filled or SKIPPED), Overview, a diagram.
if (!small && fs.existsSync('GUIDE.md')) {
  const g = fs.readFileSync('GUIDE.md', 'utf8');
  const bad = [];
  ['1. Install', '2. Use', '3. Operate', '4. Recover', '5. Remove'].forEach((h) => { const b = filled(g, `## ${h}`); if (b === null) bad.push(`missing "## ${h}"`); else if (!b) bad.push(`"## ${h}" is empty (fill it or write SKIPPED (<reason>))`); });
  const ov = filled(g, '## Overview'); if (ov === null) bad.push('missing "## Overview"'); else if (!ov) bad.push('"## Overview" is empty');
  const blocks = [...g.matchAll(/^```([^\n]*)\n([\s\S]*?)^```/gm)]; // each fenced block: info string + body
  if (!blocks.some((b) => /^mermaid\b/.test(b[1]) || b[2].includes('->'))) bad.push('no diagram (fenced mermaid block, or fenced text with ->)');
  add('guide', bad.length ? 'fail' : 'pass', bad.join('; '));
}

// Pre-WBS html reports: only when intent F has a `format` row of `md + html` or `html only`.
{
  const fmt = !small && intent && fAnswer(fs.readFileSync(intent, 'utf8'), 'format');
  if (fmt === 'md + html' || fmt === 'html only') {
    const bad = [];
    for (const h of ['intent.html', ...(fs.existsSync('LIFECYCLE.md') ? ['lifecycle.html'] : [])]) {
      if (!fs.existsSync(h)) { bad.push(`${h}: file missing`); continue; }
      const t = fs.readFileSync(h, 'utf8');
      const miss = [];
      if (!/<h[1-6][^>]*>\s*Overview\b/i.test(t)) miss.push('Overview heading');
      if ((t.match(/<svg/g) || []).length < 2) miss.push('2 inline <svg');
      if (!t.includes('(Now)')) miss.push('(Now)');
      if (!/class\s*=\s*["'][^"']*\blifecycle\b/.test(t)) miss.push('class "lifecycle" element');
      if (/(?:src|href)\s*=\s*["']?\s*(?:https?:)?\/\//i.test(t) || /@import\s+(?:url\(\s*)?["']?\s*(?:https?:)?\/\//i.test(t)) miss.push('no external src/href/@import (found one)');
      if (miss.length) bad.push(`${h}: ${miss.join(', ')}`);
    }
    add('html reports', bad.length ? 'fail' : 'pass', bad.join('; ') || `format ${fmt}`);
  }
}

// Document ids and Position line: only when DOCS.md exists (old projects unchanged).
if (!small && fs.existsSync('DOCS.md')) {
  const noPos = ['intent.md', 'LIFECYCLE.md', 'GUIDE.md'].filter((f) => fs.existsSync(f) && !hasLine(fs.readFileSync(f, 'utf8').split(/\r?\n/), 'Position:'));
  add('position', noPos.length ? 'fail' : 'pass', noPos.length ? `no "Position:" line in ${noPos.join(', ')}: add a line \`Position: <where this sits> (Now)\`` : '');
  const bad = checkLedger('DOCS.md'); add('doc ids', bad.length ? 'fail' : 'pass', bad.slice(0, 3).join('; ') + (bad.length > 3 ? ` (+${bad.length - 3} more)` : '')); }

if (lv === 'low') add('a11y', 'skip', 'level low');
else if (!fs.existsSync('index.html')) add('a11y', 'skip', 'no index.html');
else {
  const r = run('a11y-check.mjs', ['index.html']);
  if (r.status === 2) add('a11y', 'skip', 'skipped, dependencies missing');
  else add('a11y', r.status === 0 ? 'pass' : 'fail', sh(r));
}

if (lv !== 'high') add('check.mjs', 'skip', `level ${lv}`);
else if (!fs.existsSync('index.html')) add('check.mjs', 'skip', 'no index.html');
else if (!fs.existsSync('checks.json')) add('check.mjs', 'fail', 'index.html has no checks.json: write the acceptance checks (docs/CHECK.md)');
else { const r = run('check.mjs', ['index.html', 'checks.json']); add('check.mjs', r.status === 0 ? 'pass' : 'fail', sh(r)); }

const c = (s) => rows.filter((x) => x === s).length;
console.log(`EPDS check: ${c('pass')} passed, ${c('fail')} failed, ${c('skip')} skipped${c('warn') ? `, ${c('warn')} warned` : ''}`);
process.exit(c('fail') ? 1 : 0);
