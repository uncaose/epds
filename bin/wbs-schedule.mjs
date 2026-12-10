#!/usr/bin/env node
// bin/wbs-schedule.mjs [intent.md|intake.md|matrix.csv] [--lanes N] [--repo dir] — schedule estimate from the § 2 WBS table, or traceability checks on the requirements matrix (docs/policies/wbs-first-planning.md).
// Exit 0 = ok; 1 = dependency cycle, unknown id, missing column or a matrix failure (see below); 2 = usage/read error or an old column name (the message names the canonical one). Node stdlib only.
import fs from 'node:fs';
import nodePath from 'node:path';
import { spawnSync } from 'node:child_process';
import { tables, isSmall, isPlaceholder } from './md.mjs';

const args = process.argv.slice(2);
let lanes = 1; let file; let repo;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--lanes') lanes = Number(args[++i]); else if (args[i] === '--repo') repo = args[++i];
  else if (args[i] === '--functions' || args[i] === '--blocks') { console.error('wbs-schedule: the function list is merged into the matrix (one row per function)'); process.exit(2); } else file = args[i];
}
if (!Number.isInteger(lanes) || lanes < 1) { console.error('usage: wbs-schedule.mjs [file] [--lanes N>=1] [--repo dir]'); process.exit(2); }
// A cell counts only when it holds a real value: `<placeholder>`, dash-only, `TBD`, `n/a`, `?`, `none`, `no plan`, `(proposed)` and `unadopted` are empty.
const real = (v) => { const t = (v ?? '').trim(); return !!t && !isPlaceholder(t) && !/^[-\u2013\u2014]+$/.test(t) && !/^(no plan|none|tbd|n\/a|\?)$/i.test(t) && !/\(proposed\)$/i.test(t) && !/unadopted/i.test(t); };
const val = (v) => (real(v) ? v.trim() : '');
// The one list-cell splitter: comma, semicolon and whitespace.
const SEP = /[,;\s]+/;
const ids = (v) => val(v).split(SEP).filter(Boolean);
const lw = (t) => t[0].map((c) => c.toLowerCase());
// Old column name -> canonical name. Used only to print "column X is now Y" when the canonical column is missing; the old name is never read.
const REN = { slice_id: 'requirement', id: 'requirement', req: 'requirement', feature: 'requirement', blocks: 'function', functions: 'function', block: 'function', wp: 'work_package', plan: 'stage', plan_stage: 'stage', lane: 'worker_branch', evidence: 'receipt', placement: 'allocation', axis: 'allocation' };
const OLDID = Object.keys(REN).filter((k) => ['requirement', 'function'].includes(REN[k])); // old names that mark a matrix-like table
const renameErrs = [];
const renames = (h, only) => Object.entries(REN).filter(([o, n]) => (!only || only.includes(o)) && h.includes(o) && !h.includes(n)).map(([o, n]) => `column \`${o}\` is now \`${n}\``);
const flushRenames = () => { if (renameErrs.length) { console.error([...new Set(renameErrs)].map((m) => `wbs-schedule: ${m}`).join('\n')); process.exit(2); } };
const failWith = (errs) => { console.error(errs.map((m) => `wbs-schedule: ${m}`).join('\n')); process.exit(1); };
const REQ = /^REQ-\d{3,}$/i;
const reqFmt = (q) => `requirement "${q}" is not REQ-nnn (use an id like REQ-001: 3 or more digits)`;
const EG = { domain: 'expense', layer: 'logic', allocation: 'core', module: 'ledger' };
const LEVELS = ['requirement', 'domain', 'layer', 'allocation', 'module', 'function'];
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

// First table whose header has `id` and `depends on` = the WBS.
const [[h0, ...rows] = []] = tables(text).filter((t) => { const h = lw(t); return h.includes('id') && h.includes('depends on'); });
const head = h0?.map((c) => c.toLowerCase());
const matrixish = () => tables(text).filter((t) => { const h = lw(t); return !h.includes('depends on') && h.some((c) => OLDID.includes(c) || c === 'requirement' || c === 'function'); });
const small = isSmall(text);
// Matrix = a table with `requirement` and `function` and no `depends on`; one per file.
const mxs = tables(text).filter((t) => { const h = lw(t); return h.includes('requirement') && h.includes('function') && !h.includes('depends on'); });
// Traceability checks on the matrix (row checks only: no schedule, no cycle check). Runs alone (no WBS table) or before the schedule (matrix + WBS table, not `Size: small`).
function trace() {
  const [th = [], ...tr] = mxs[0] ?? [];
  const h = th.map((c) => c.toLowerCase());
  renameErrs.push(...renames(h)); flushRenames();
  if (mxs.length > 1) failWith([`${mxs.length} matrix tables in one file: one matrix per file (merge the rows into one table)`]);
  const ix = Object.fromEntries(['requirement', 'name', 'domain', 'layer', 'allocation', 'module', 'function', 'status', 'stage', 'worker_branch', 'receipt', 'merge_into'].map((c) => [c, h.indexOf(c)]));
  const miss = ['name', 'domain', 'layer', 'allocation', 'module', 'status'].filter((c) => ix[c] < 0).map((c) => `\`${c}\``);
  if (miss.length) failWith([`matrix is missing the ${miss.join(' and ')} column (add it: name = short requirement name, domain/layer/allocation/module = one value each, status = done, retired, missing, or anything else for unfinished)`]);
  console.log(`mode: traceability (matrix row checks ${head ? 'first, then the schedule' : 'only; no depends on column, schedule skipped'})`);
  if (ix.stage < 0) console.log('note: no stage column; unfinished rows are accepted only with a worker_branch');
  if (ix.stage < 0 && ix.worker_branch < 0) console.log('note: no worker_branch column either; every unfinished row will fail');
  const errs = [];
  // Placeholder cells are empty; every later check reads these cleaned rows.
  const data = tr.map((r, n) => ({ n: n + 1, g: (c) => (ix[c] < 0 ? '' : val(r[ix[c]])) }));
  if (!data.length) errs.push('matrix has no rows (add one row per requirement x function path)');
  const dir = repo ?? nodePath.dirname(nodePath.resolve(file));
  const inRepo = spawnSync('git', ['-C', dir, 'rev-parse', '--git-dir'], { encoding: 'utf8' }).status === 0;
  const names = new Map(); const homes = new Map(); const pos = new Map(); let noted = false;
  for (const r of data) {
    const q = r.g('requirement'); const st = r.g('status').toLowerCase(); const fn = r.g('function');
    if (!q) { errs.push(`row ${r.n} has no requirement id (fill the requirement cell with REQ-nnn)`); continue; }
    if (!REQ.test(q)) errs.push(reqFmt(q));
    const nm = r.g('name'); const key = q.toUpperCase();
    if (!nm) errs.push(`requirement ${q} (row ${r.n}) has no name (fill the name cell)`);
    else if (names.has(key) && names.get(key) !== nm) errs.push(`requirement ${q} has two names ("${names.get(key)}" and "${nm}"): one id keeps one name`);
    else names.set(key, nm);
    for (const c of ['domain', 'layer', 'allocation', 'module']) {
      const v = r.g(c);
      if (LEVELS.includes(v.toLowerCase())) errs.push(`requirement ${q}: ${c} value "${v}" is a level name (use a real ${c} name such as ${EG[c]})`);
      if (c !== 'module' && /[,;]/.test(v)) errs.push(`requirement ${q}: ${c} "${v}" holds more than one value (one value per cell; add one row per value)`);
    }
    if (st === 'done' || st === 'retired') {
      // Receipt: `<sha>:<path>` pointing at a file (blob) in the repo. Done: the evidence. Retired: the committed decision that retired the row.
      const ms = [...r.g('receipt').matchAll(/\b([0-9a-f]{7,40}):(\S+)/gi)];
      if (!ms.length) errs.push(st === 'done' ? `requirement ${q} is done without a receipt (fill the receipt cell as <sha>:<path>)` : `requirement ${q}${fn ? ` function ${fn}` : ''} is retired without a receipt (point receipt at the committed decision that retired it)`);
      for (const m of ms) {
        const [sha, rel] = [m[1], m[2].replace(/[),.;]+$/, '').replace(/^(\.\/)+/, '')];
        if (rel.startsWith('/') || /^[a-z]:/i.test(rel)) errs.push(`requirement ${q}: receipt ${sha}:${rel} has an absolute path (use a repo-relative path)`);
        else if (rel.split(/[\\/]/).includes('..')) errs.push(`requirement ${q}: receipt ${sha}:${rel} has a .. segment (use a repo-relative path)`);
        else if (!inRepo) { if (!noted) errs.push(`no git repo at ${dir}: receipts cannot be resolved (pass --repo <dir>)`); noted = true; }
        else if (spawnSync('git', ['-C', dir, 'cat-file', '-t', `${sha}:${rel}`], { encoding: 'utf8' }).stdout.trim() !== 'blob') errs.push(`requirement ${q}: receipt ${sha}:${rel} does not resolve to a file (fix the sha or path, or commit the evidence)`);
      }
    }
    if (st === 'retired') continue;
    const fns = ids(fn); const gap = /^(missing|gap)\b/.test(st); const done = st === 'done';
    if (fns.length > 1) errs.push(`requirement ${q}: function cell holds ${fns.length} ids (one function id per row; add one row per function)`);
    if (!fns.length && !gap) errs.push(`requirement ${q} has no function (fill the function cell, or mark the row missing with a stage or worker_branch)`);
    // Any status other than done/retired (including blank or unknown) is unfinished and needs a real stage or worker_branch.
    if (!done && !(r.g('stage') || r.g('worker_branch'))) errs.push(`requirement ${q} is ${gap ? 'a gap' : `unfinished (${r.g('status') || 'no status'})`} with no stage or worker_branch (fill the stage or worker_branch cell)`);
    if (fns.length) {
      const mod = r.g('module');
      if (!mod) errs.push(`function ${fns[0]} (requirement ${q}) has no module (fill the module cell: its one home)`);
      else if (/[,;\s:/]/.test(mod)) errs.push(`requirement ${q}: module "${mod}" is not a module name: put locations in another column`);
      else homes.set(fns[0].toLowerCase(), [...(homes.get(fns[0].toLowerCase()) ?? []), { mod, mi: r.g('merge_into').toLowerCase(), plan: !!(r.g('stage') || r.g('worker_branch')) }]);
    }
    if (fns.length) {
      // One position per function: same domain, layer, allocation, module on every row (module may differ on merge_into rows).
      const k = fns[0].toLowerCase(); const mi = r.g('merge_into'); const p = pos.get(k);
      if (!p) pos.set(k, { q, mi, v: Object.fromEntries(['domain', 'layer', 'allocation', 'module'].map((c) => [c, r.g(c)])) });
      else for (const c of ['domain', 'layer', 'allocation', 'module']) {
        if (c === 'module' && (mi || p.mi)) continue;
        if (r.g(c).toLowerCase() !== p.v[c].toLowerCase() && !p.bad?.has(c)) { (p.bad ??= new Set()).add(c); errs.push(`function ${fns[0]} has two ${c} values ("${p.v[c]}" in requirement ${p.q}, "${r.g(c)}" in requirement ${q}): one function has one position; if the requirement also touches another domain, that part needs its own function row (a gap row with a stage if not built yet)`); }
      }
    }
  }
  for (const [f, hs] of homes) {
    const mods = [...new Set(hs.map((x) => x.mod))];
    if (mods.length > 1) {
      const mi = new Set(hs.map((x) => x.mi));
      const ok = mi.size === 1 && mi.has(hs[0].mi) && hs[0].mi && mods.some((m) => m.toLowerCase() === hs[0].mi) && hs.every((x) => x.plan);
      if (!ok) errs.push(`function ${f} has ${mods.length} homes (${mods.join(', ')}): pick one module and import it elsewhere; or fill the merge_into cell of every row with the chosen home (one of those modules) and give every row a stage or worker_branch`);
    }
  }
  if (errs.length) failWith(errs);
  console.log(`coverage: ${names.size} requirements, ${homes.size} functions, ${data.length} rows, ok`);
}
if (!head) {
  if (!mxs.length) { matrixish().forEach((t) => renameErrs.push(...renames(lw(t)))); flushRenames(); console.error('wbs-schedule: no WBS table (columns id, depends on) and no matrix (columns requirement, function) found'); process.exit(2); }
  trace(); process.exit(0);
}
if (mxs.length && !small) trace();
const col = (n) => head.findIndex((h) => h === n || h.startsWith(`${n} `) || h.startsWith(`${n}(`));
const [cId, cPar, cKind, cDep, cEst, cAct, cReq, cAx, cDom] = ['id', 'parent', 'kind', 'depends on', 'estimate', 'actual', 'req', 'allocation', 'domain'].map(col);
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
// Coverage (only when the WBS has a `req` column; skipped for `Size: small`): matrix <-> leaves.
// Matrix = first table with `requirement` and no `depends on`; columns requirement, name, status (required), stage, worker_branch.
if (!small) matrixish().forEach((t) => renameErrs.push(...renames(lw(t))));
if (cAx < 0) renameErrs.push(...renames(head, ['axis', 'placement']));
flushRenames();
const [[rh = [], ...rr] = []] = tables(text).filter((t) => { const h = lw(t); return h.includes('requirement') && !h.includes('depends on'); });
const rc = (n) => rh.findIndex((c) => c.toLowerCase() === n);
if (cReq >= 0 && rh.length && !small) {
  const errs = [];
  const miss = ['name', 'status'].filter((c) => rc(c) < 0);
  if (miss.length) failWith([`requirement matrix is missing the ${miss.map((c) => `\`${c}\``).join(' and ')} column (add it: name = short requirement name, status = done, retired, missing, or anything else for unfinished)`]);
  const reqs = [...new Set(rr.map((r) => val(r[rc('requirement')]).toUpperCase()).filter(Boolean))];
  for (const q of reqs) if (!REQ.test(q)) errs.push(reqFmt(q));
  const byRow = new Map(rows.map((r) => [r[cId], r]));
  const anc = (r, f) => { for (let x = r, n = 0; x && n < 50; x = byRow.get(x[cPar]), n++) if (f(x)) return x; return null; };
  const covered = new Set();
  for (const r of work) {
    const rq = ids(r[cReq]).map((q) => q.toUpperCase()); rq.forEach((q) => covered.add(q));
    if (!rq.length) errs.push(`function ${r[cId]} has no req (add the requirement id it serves, or drop the function)`);
    for (const q of rq) if (reqs.length && !reqs.includes(q)) errs.push(`function ${r[cId]}: unknown requirement ${q} (add it to the matrix)`);
  }
  for (const q of reqs) if (!covered.has(q)) errs.push(`requirement ${q} has no function (add a function with req ${q})`);
  for (const r of rr) if (/^(missing|gap)\b/i.test(r[rc('status')] ?? '') && !(real(r[rc('stage')]) || real(r[rc('worker_branch')]))) errs.push(`requirement ${r[rc('requirement')]} is a gap with no stage or worker_branch (fill the stage or worker_branch cell)`);
  // Shared must not use a domain: a `shared` allocation unit depending on a unit that has a domain and is not shared (values inherit from ancestors).
  const inh = (r, c) => (anc(r, (x) => val(x[c])) ?? [])[c]?.trim().toLowerCase();
  if (cAx >= 0 && cDom >= 0) for (const r of work) if (inh(r, cAx) === 'shared') for (const d of ids(r[cDep])) if (byId.has(d) && inh(byId.get(d), cDom) && inh(byId.get(d), cAx) !== 'shared') errs.push(`shared unit ${r[cId]} depends on domain unit ${d} (shared must not use a domain; move the dependency or the unit)`);
  if (errs.length) failWith(errs);
  console.log(`coverage: ${reqs.length} requirements, ${work.length} functions, ok`);
}
const sum = (rs, k) => rs.reduce((s, r) => s + (est(r[cEst]) ?? [0, 0])[k], 0);
const fin = [0, 1].map((k) => Math.max(cp[k][0], sum(work, k) / lanes) + sum(waits, k));
console.log(`critical path: ${cp[0][1].join(' -> ') || '(none)'}`);
console.log(`finish P50: ${+fin[0].toFixed(1)} min | P90: ${+fin[1].toFixed(1)} min (lanes ${lanes}, waits ${sum(waits, 0)}/${sum(waits, 1)})`);
console.log(`missing estimate: ${missing}`);
const done = work.filter((r) => num(r[cAct]) !== null);
if (done.length) console.log(`done with actual: ${done.length} | actual ${done.reduce((s, r) => s + num(r[cAct]), 0)} vs estimate P50 ${sum(done, 0)} min`);
