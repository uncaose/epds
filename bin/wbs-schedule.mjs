#!/usr/bin/env node
// bin/wbs-schedule.mjs [intent.md|intake.md|matrix.csv] [--lanes N] [--repo dir] [--functions file] — schedule estimate from the § 2 WBS table, or traceability checks on a requirement matrix (docs/policies/wbs-first-planning.md).
// Exit 0 = ok; 1 = dependency cycle, unknown id, missing column or a coverage failure (see below); 2 = usage/read error or an old column name (the message names the canonical one). Node stdlib only.
import fs from 'node:fs';
import nodePath from 'node:path';
import { spawnSync } from 'node:child_process';
import { tables, isSmall } from './md.mjs';

const args = process.argv.slice(2);
let lanes = 1; let file; let repo; let fnFile;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--lanes') lanes = Number(args[++i]); else if (args[i] === '--repo') repo = args[++i]; else if (args[i] === '--functions') fnFile = args[++i]; else file = args[i];
}
if (!Number.isInteger(lanes) || lanes < 1) { console.error('usage: wbs-schedule.mjs [file] [--lanes N>=1] [--repo dir] [--functions file]'); process.exit(2); }
// A stage/worker_branch/functions/req cell counts only when it holds a real value: placeholders, `(proposed)` and `unadopted` are empty.
const real = (v) => { const t = (v ?? '').trim(); return !!t && !/^(no plan|none|-|tbd|n\/a|\?)$/i.test(t) && !/\(proposed\)$/i.test(t) && !/unadopted/i.test(t); };
// The one list-cell splitter: comma, semicolon and whitespace.
const SEP = /[,;\s]+/;
const ids = (v) => (real(v) ? v : '').split(SEP).filter((d) => d && d !== '-');
const lw = (t) => t[0].map((c) => c.toLowerCase());
// Old column name -> canonical name. Used only to print "column X is now Y" when the canonical column is missing; the old name is never read.
const REN = { slice_id: 'id', req: 'id', feature: 'id', requirement: 'id', blocks: 'functions', plan: 'stage', plan_stage: 'stage', owner: 'worker_branch', lane: 'worker_branch', wp: 'work_package', evidence: 'receipt', block: 'function', placement: 'allocation' };
const OLDID = ['id', 'functions'].flatMap((n) => Object.keys(REN).filter((k) => REN[k] === n)); // old names that mark a matrix-like table
const renameErrs = [];
const renames = (h, only) => Object.entries(REN).filter(([o, n]) => (!only || only.includes(o)) && h.includes(o) && !h.includes(n)).map(([o, n]) => `column \`${o}\` is now \`${n}\``);
const flushRenames = () => { if (renameErrs.length) { console.error([...new Set(renameErrs)].map((m) => `wbs-schedule: ${m}`).join('\n')); process.exit(2); } };
// Tiny CSV reader (quoted fields, doubled quotes, commas and newlines inside quotes) -> one markdown table so the same reader applies.
function csvToTable(t) {
  const out = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"' && t[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n') { row.push(f); f = ''; out.push(row); row = []; } else f += c;
  }
  if (f || row.length) { row.push(f); out.push(row); }
  const line = (r) => `| ${r.map((x) => x.replace(/\|/g, '\\|').replace(/\n/g, ' ')).join(' | ')} |`;
  return out.filter((r) => r.some((x) => x.trim())).map((r, i) => (i === 1 ? `${line(out[0].map(() => '---'))}\n` : '') + line(r)).join('\n');
}
let text;
try {
  file ||= ['intent.md', 'intake.md'].find((f) => fs.existsSync(f));
  if (!file) throw new Error('no intent.md or intake.md');
  text = fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n');
  if (/\.csv$/i.test(file)) text = csvToTable(text);
} catch (e) { console.error(`cannot read ${file ?? ''}: ${e.message}`); process.exit(2); }

// Function list: a `--functions` file or an in-file table with `function` + `used_by`. Columns: function, name, module (the one home), used_by (required); status, stage, worker_branch (optional).
// Returns the ids (null when there is no list), the rows and the rule failures: one home per function; status `copies` needs a merge stage or worker_branch.
function loadFunctions() {
  let t = text;
  if (fnFile) { try { t = fs.readFileSync(fnFile, 'utf8').replace(/\r\n?/g, '\n'); if (/\.csv$/i.test(fnFile)) t = csvToTable(t); } catch (e) { console.error(`cannot read ${fnFile}: ${e.message}`); process.exit(2); } }
  const [h0, ...rows] = tables(t).find((x) => { const c = lw(x); return (c.includes('function') || c.includes('block')) && (fnFile || c.includes('used_by')); }) ?? [];
  const h = (h0 ?? []).map((c) => c.toLowerCase()); const errs = [];
  if (!h.length) return { h, rows, errs, ids: null };
  renameErrs.push(...renames(h, ['block']));
  if (h.includes('function')) {
    const miss = ['name', 'module', 'used_by'].filter((c) => !h.includes(c));
    if (miss.length) errs.push(`function list is missing the ${miss.map((c) => `\`${c}\``).join(' and ')} column (add it: name = short function name, module = its one home, used_by = requirement ids)`);
    const [fi, mi, si, sg, wb] = ['function', 'module', 'status', 'stage', 'worker_branch'].map((c) => h.indexOf(c));
    for (const r of rows) {
      if (!r[fi]) continue;
      const copies = /^copies/i.test((r[si] ?? '').trim()); const mods = ids(r[mi]);
      if (copies && !(real(r[sg]) || real(r[wb]))) errs.push(`function ${r[fi]} has status copies with no stage or worker_branch (fill the merge stage or worker_branch cell)`);
      else if (mods.length > 1 && !copies) errs.push(`function ${r[fi]} has ${mods.length} homes: pick one module, the others import it; or set status \`copies\` with a merge stage or worker_branch`);
    }
  }
  const fi = h.indexOf('function');
  return { h, rows, errs, ids: fi >= 0 ? new Set(rows.map((r) => r[fi]).filter(Boolean)) : null };
}

// First table whose header has `id` and `depends on`.
const [[h0, ...rows] = []] = tables(text).filter((t) => { const h = lw(t); return h.includes('id') && h.includes('depends on'); });
const head = h0?.map((c) => c.toLowerCase());
const matrixish = () => tables(text).filter((t) => { const h = lw(t); return !h.includes('depends on') && h.some((c) => OLDID.includes(c)); });
if (!head) {
  // Traceability mode: requirement matrix (`id` + `functions`) without `depends on` -> coverage checks only (no schedule, no cycle check).
  const fl = loadFunctions();
  const [[th = [], ...tr] = []] = tables(text).filter((t) => { const h = lw(t); return h.includes('id') && h.includes('functions'); });
  const thl = th.map((c) => c.toLowerCase());
  if (!th.length) { matrixish().forEach((t) => renameErrs.push(...renames(lw(t)))); flushRenames(); console.error('wbs-schedule: no WBS table (columns id, depends on) and no traceability table (columns id, functions) found'); process.exit(2); }
  renameErrs.push(...renames(thl)); flushRenames();
  const [i, f, nm, st, sg, wb, rcp] = ['id', 'functions', 'name', 'status', 'stage', 'worker_branch', 'receipt'].map((c) => thl.indexOf(c));
  const miss = [['name', nm], ['status', st]].filter(([, x]) => x < 0).map(([c]) => `\`${c}\``);
  if (miss.length) { console.error(`wbs-schedule: matrix is missing the ${miss.join(' and ')} column (add it: name = short requirement name, status = done, retired, missing, or anything else for unfinished)`); process.exit(1); }
  console.log('mode: traceability (coverage only; no depends on column, schedule skipped)');
  if (sg < 0) console.log('note: no stage column; unfinished rows are accepted only with a worker_branch');
  if (sg < 0 && wb < 0) console.log('note: no worker_branch column either; every unfinished row will fail');
  const errs = [...fl.errs];
  // Done receipt: a `done` row needs a `<sha>:<path>` pointer in `receipt`; it must resolve in the repo.
  const dir = repo ?? nodePath.dirname(nodePath.resolve(file));
  const inRepo = spawnSync('git', ['-C', dir, 'rev-parse', '--git-dir'], { encoding: 'utf8' }).status === 0;
  let noted = false;
  for (const r of tr) {
    if (!r[i] || !/^done$/i.test((r[st] ?? '').trim())) continue;
    const ms = [...(r[rcp] ?? '').matchAll(/\b([0-9a-f]{7,40}):(\S+)/g)];
    if (!ms.length) errs.push(`requirement ${r[i]} is done without a receipt (fill the receipt cell as <sha>:<path>)`);
    for (const m of ms) {
      const [sha, rel] = [m[1], m[2].replace(/[),.;]+$/, '')];
      if (rel.startsWith('/') || /^[a-z]:/i.test(rel)) errs.push(`requirement ${r[i]}: receipt ${sha}:${rel} has an absolute path (use a repo-relative path)`);
      else if (rel.split(/[\\/]/).includes('..')) errs.push(`requirement ${r[i]}: receipt ${sha}:${rel} has a .. segment (use a repo-relative path)`);
      else if (!inRepo) { if (!noted) console.log(`note: no git repo at ${dir}; receipts not checked (pass --repo <dir>)`); noted = true; }
      else if (spawnSync('git', ['-C', dir, 'cat-file', '-e', `${sha}:${rel}`]).status !== 0) errs.push(`requirement ${r[i]}: receipt ${sha}:${rel} does not resolve (fix the sha or path, or commit the evidence)`);
    }
  }
  for (const r of tr) {
    if (fl.ids && r[i] && !/^(done|retired)$/i.test((r[st] ?? '').trim())) for (const t of ids(r[f])) if (!fl.ids.has(t)) errs.push(`requirement ${r[i]}: functions token "${t}" is not a function id in the function list (use listed ids only)`);
  }
  for (const r of tr) {
    if (!r[i]) continue;
    const gap = /^(missing|gap)\b/i.test(r[st] ?? '');
    if (!gap && !/^retired$/i.test((r[st] ?? '').trim()) && !ids(r[f]).length) errs.push(`requirement ${r[i]} has no function (fill the functions cell)`);
    // Any status other than done/retired (including blank or unknown) is unfinished and needs a real stage or worker_branch.
    const unfinished = !/^(done|retired)$/i.test((r[st] ?? '').trim());
    if (unfinished && !(real(r[sg]) || real(r[wb]))) errs.push(`requirement ${r[i]} is ${gap ? 'a gap' : `unfinished (${(r[st] ?? '').trim() || 'no status'})`} with no stage or worker_branch (fill the stage or worker_branch cell)`);
  }
  if (errs.length) { console.error(`wbs-schedule: ${errs.join('; ')}`); process.exit(1); }
  console.log(`coverage: ${tr.filter((r) => r[i]).length} requirements, ok`);
  process.exit(0);
}
const col = (n) => head.findIndex((h) => h === n || h.startsWith(`${n} `) || h.startsWith(`${n}(`));
const [cId, cPar, cKind, cDep, cEst, cAct, cReq, cAxis] = ['id', 'parent', 'kind', 'depends on', 'estimate', 'actual', 'req', 'axis'].map(col);
const cAx = cAxis >= 0 ? cAxis : head.indexOf('allocation'); // `allocation` is the matrix level name; in the WBS it works as the axis column
const num = (v) => (/^\d+(\.\d+)?$/.test((v ?? '').trim()) ? Number(v) : null);
const est = (v) => { const m = /^(\d+(?:\.\d+)?)\s*(?:\/\s*(\d+(?:\.\d+)?))?$/.exec((v ?? '').trim()); return m ? [Number(m[1]), Number(m[2] ?? m[1])] : null; };

const parents = new Set(rows.map((r) => r[cPar]).filter(Boolean));
const all = new Set(rows.map((r) => r[cId]));
const leaves = rows.filter((r) => !parents.has(r[cId]));
const byId = new Map(leaves.map((r) => [r[cId], r]));
const bad = [];
for (const r of leaves) for (const d of (r[cDep] ?? '').split(SEP).filter((d) => d && d !== '-')) if (!all.has(d)) bad.push(`${r[cId]}: unknown dependency ${d}`);
if (bad.length) { console.error(`wbs-schedule: ${bad.join('; ')}`); process.exit(1); }

const isWait = (r) => (r[cKind] ?? '').toLowerCase() === 'wait';
const work = leaves.filter((r) => !isWait(r));
const waits = leaves.filter(isWait);
const missing = work.filter((r) => !est(r[cEst])).length;
// Longest path per dependency chain; wait rows and parent-only ids carry 0 time here (waits are added after).
const memo = {}; const state = {}; let cyc = null;
function path(id, k) { // k 0 = P50, 1 = P90; returns [sum, ids]
  const key = `${id}:${k}`; if (memo[key]) return memo[key];
  if (state[id] === 1) { cyc = id; return [0, []]; }
  state[id] = 1;
  const r = byId.get(id); let best = [0, []];
  for (const d of (r?.[cDep] ?? '').split(SEP).filter((d) => byId.has(d))) { const p = path(d, k); if (p[0] > best[0] || !best[1].length) best = p; }
  const own = r && !isWait(r) ? (est(r[cEst]) ?? [0, 0])[k] : 0;
  state[id] = 2;
  return (memo[key] = [best[0] + own, [...best[1], ...(r && !isWait(r) ? [id] : [])]]);
}
const cp = [0, 1].map((k) => work.map((r) => path(r[cId], k)).reduce((a, b) => (b[0] > a[0] ? b : a), [0, []]));
if (cyc) { console.error(`wbs-schedule: dependency cycle at ${cyc}`); process.exit(1); }
// Coverage (only when the WBS has a `req` column or the requirement list has `functions`; skipped for `Size: small`): requirement list <-> leaves.
// Requirement list = first table with `id` + (`name` | `functions`) and no `depends on`; canonical columns id, name, status (required), functions, stage, worker_branch (optional).
// A function list (`function` + `used_by`) also links leaves to requirements.
const small = isSmall(text);
if (!small) matrixish().forEach((t) => renameErrs.push(...renames(lw(t))));
if (cAx < 0) renameErrs.push(...renames(head, Object.keys(REN).filter((k) => REN[k] === 'allocation')));
flushRenames();
const [[rh = [], ...rr] = []] = tables(text).filter((t) => { const h = lw(t); return h.includes('id') && (h.includes('name') || h.includes('requirement') || h.includes('functions')) && !h.includes('depends on'); });
const rc = (n) => rh.findIndex((c) => c.toLowerCase() === n);
if ((cReq >= 0 || rc('functions') >= 0) && !small) {
  const errs = [];
  const miss = ['name', 'status'].filter((c) => rc(c) < 0);
  if (miss.length) { console.error(`wbs-schedule: requirement list is missing the ${miss.map((c) => `\`${c}\``).join(' and ')} column (add it: name = short requirement name, status = done, retired, missing, or anything else for unfinished)`); process.exit(1); }
  const reqs = rr.map((r) => r[rc('id')]).filter(Boolean);
  const links = new Map(); // leaf id -> requirement ids, from the requirement list `functions` and the function list `used_by`
  const link = (l, q) => links.set(l, [...(links.get(l) ?? []), q]);
  for (const r of rr) if (rc('functions') >= 0) for (const l of ids(r[rc('functions')])) link(l, r[rc('id')]);
  const fl = loadFunctions(); flushRenames(); errs.push(...fl.errs);
  const [fi, ui] = [fl.h.indexOf('function'), fl.h.indexOf('used_by')];
  for (const r of fl.rows) for (const q of ids(r[ui])) link(r[fi], q);
  const known = new Set([...work.map((r) => r[cId]), ...fl.rows.map((r) => r[fi])]);
  for (const l of links.keys()) if (!known.has(l)) errs.push(`function ${l} is not a WBS leaf or function-list row (add the row or fix the id)`);
  const byRow = new Map(rows.map((r) => [r[cId], r]));
  const anc = (r, f) => { for (let x = r, n = 0; x && n < 50; x = byRow.get(x[cPar]), n++) if (f(x)) return x; return null; };
  const covered = new Set();
  for (const r of work) {
    const rq = [...(cReq >= 0 ? ids(r[cReq]) : []), ...(links.get(r[cId]) ?? [])]; rq.forEach((q) => covered.add(q));
    if (!rq.length) errs.push(`function ${r[cId]} has no req (add the requirement id it serves, or drop the function)`);
    for (const q of rq) if (reqs.length && !reqs.includes(q)) errs.push(`function ${r[cId]}: unknown requirement ${q} (add it to the requirement list)`);
  }
  for (const [l, qs] of links) if (!byId.has(l)) qs.forEach((q) => covered.add(q));
  for (const q of reqs) if (!covered.has(q)) errs.push(`requirement ${q} has no function (add a function with req ${q})`);
  for (const r of rr) if (/^(missing|gap)\b/i.test(r[rc('status')] ?? '') && !(real(r[rc('stage')]) || real(r[rc('worker_branch')]))) errs.push(`requirement ${r[rc('id')]} is a gap with no stage or worker_branch (fill the stage or worker_branch cell)`);
  const axisOf = (r) => (anc(r, (x) => x[cAx]) ?? [])[cAx]?.toLowerCase();
  if (cAx >= 0) for (const r of work) if (axisOf(r) === 'shared') for (const d of ids(r[cDep])) if (byId.has(d) && axisOf(byId.get(d)) === 'domain') errs.push(`shared unit ${r[cId]} depends on domain unit ${d} (shared must not use a domain; move the dependency or the unit)`);
  if (errs.length) { console.error(`wbs-schedule: ${errs.join('; ')}`); process.exit(1); }
  console.log(`coverage: ${reqs.length} requirements, ${work.length} functions, ok`);
}
const sum = (rs, k) => rs.reduce((s, r) => s + (est(r[cEst]) ?? [0, 0])[k], 0);
const fin = [0, 1].map((k) => Math.max(cp[k][0], sum(work, k) / lanes) + sum(waits, k));
console.log(`critical path: ${cp[0][1].join(' -> ') || '(none)'}`);
console.log(`finish P50: ${+fin[0].toFixed(1)} min | P90: ${+fin[1].toFixed(1)} min (lanes ${lanes}, waits ${sum(waits, 0)}/${sum(waits, 1)})`);
console.log(`missing estimate: ${missing}`);
const done = work.filter((r) => num(r[cAct]) !== null);
if (done.length) console.log(`done with actual: ${done.length} | actual ${done.reduce((s, r) => s + num(r[cAct]), 0)} vs estimate P50 ${sum(done, 0)} min`);
