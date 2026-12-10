#!/usr/bin/env node
// bin/wbs-schedule.mjs [intent.md|intake.md] [--lanes N] — schedule estimate from the § 2 WBS table (docs/policies/wbs-first-planning.md § Schedule).
// Exit 0 = ok; 1 = dependency cycle, unknown id in `depends on`, or a coverage failure (see below); 2 = usage/read error. Node stdlib only.
import fs from 'node:fs';
import nodePath from 'node:path';
import { spawnSync } from 'node:child_process';
import { tables, isSmall } from './md.mjs';

const args = process.argv.slice(2);
let lanes = 1; let file; let repo; let blocksFile;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--lanes') lanes = Number(args[++i]); else if (args[i] === '--repo') repo = args[++i]; else if (args[i] === '--blocks') blocksFile = args[++i]; else file = args[i];
}
if (!Number.isInteger(lanes) || lanes < 1) { console.error('usage: wbs-schedule.mjs [file] [--lanes N>=1] [--repo dir] [--blocks file]'); process.exit(2); }
// A plan/owner/blocks/req cell counts only when it holds a real value: placeholders, `(proposed)` and `unadopted` are empty.
const real = (v) => { const t = (v ?? '').trim(); return !!t && !/^(no plan|none|-|tbd|n\/a|\?)$/i.test(t) && !/\(proposed\)$/i.test(t) && !/unadopted/i.test(t); };
// The one list-cell splitter: comma, semicolon and whitespace.
const SEP = /[,;\s]+/;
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

// First table whose header has `id` and `depends on`.
const [[h0, ...rows] = []] = tables(text).filter((t) => { const h = t[0].map((c) => c.toLowerCase()); return h.includes('id') && h.includes('depends on'); });
const head = h0?.map((c) => c.toLowerCase());
if (!head) {
  // Traceability mode: requirement list with `blocks` but no `depends on` -> coverage checks only (no schedule, no cycle check).
  const lw = (t) => t[0].map((c) => c.toLowerCase());
  const [[th = [], ...tr] = []] = tables(text).filter((t) => { const h = lw(t); return ['id', 'slice_id', 'req', 'feature', 'requirement'].some((n) => h.includes(n)) && ['blocks', 'functions'].some((n) => h.includes(n)); });
  if (!th.length) { console.error('wbs-schedule: no WBS table (columns id, depends on) and no traceability table (requirement, req or slice_id; functions or blocks) found'); process.exit(2); }
  const tc = (...n) => th.findIndex((c) => n.includes(c.toLowerCase()));
  const [i, b, pl, ow, st] = [[tc('id'), tc('slice_id'), tc('req'), tc('feature'), tc('requirement')].find((x) => x >= 0) ?? -1, tc('blocks', 'functions'), tc('plan', 'plan_stage'), tc('owner', 'lane'), tc('status')];
  console.log('mode: traceability (coverage only; no depends on column, schedule skipped)');
  if (pl < 0) console.log('note: no plan column (plan, plan_stage); gap rows are accepted only with an owner (owner, lane)');
  if (pl < 0 && ow < 0) console.log('note: no owner column either; every gap row will fail');
  const errs = [];
  // Block list: a `--blocks` file or an in-file table with `block` + `used_by`; without one, blocks cells are not checked.
  let blockIds = null;
  try {
    const bt = blocksFile ? fs.readFileSync(blocksFile, 'utf8').replace(/\r\n?/g, '\n') : null;
    const [[bh = [], ...br] = []] = tables(bt ? (/\.csv$/i.test(blocksFile) ? csvToTable(bt) : bt) : text).filter((t) => lw(t).includes('block') && (blocksFile || lw(t).includes('used_by')));
    const bi = bh.findIndex((c) => c.toLowerCase() === 'block');
    if (bi >= 0) blockIds = new Set(br.map((r) => r[bi]).filter(Boolean));
  } catch (e) { console.error(`cannot read ${blocksFile}: ${e.message}`); process.exit(2); }
  // Done receipt: a `<sha>:<path>` pointer in a finished row's evidence/done_check cell must resolve in the repo (opt-in by format).
  const ev = [tc('evidence'), tc('done_check')].filter((x) => x >= 0);
  const dir = repo ?? nodePath.dirname(nodePath.resolve(file));
  const inRepo = spawnSync('git', ['-C', dir, 'rev-parse', '--git-dir'], { encoding: 'utf8' }).status === 0;
  let noted = false;
  for (const r of tr) {
    if (!r[i] || !/^done$/i.test((r[st] ?? '').trim())) continue;
    for (const m of ev.flatMap((x) => [...(r[x] ?? '').matchAll(/\b([0-9a-f]{7,40}):(\S+)/g)])) {
      const [sha, rel] = [m[1], m[2].replace(/[),.;]+$/, '')];
      if (rel.startsWith('/') || /^[a-z]:/i.test(rel)) errs.push(`requirement ${r[i]}: receipt ${sha}:${rel} has an absolute path (use a repo-relative path)`);
      else if (rel.split(/[\\/]/).includes('..')) errs.push(`requirement ${r[i]}: receipt ${sha}:${rel} has a .. segment (use a repo-relative path)`);
      else if (!inRepo) { if (!noted) console.log(`note: no git repo at ${dir}; receipts not checked (pass --repo <dir>)`); noted = true; }
      else if (spawnSync('git', ['-C', dir, 'cat-file', '-e', `${sha}:${rel}`]).status !== 0) errs.push(`requirement ${r[i]}: receipt ${sha}:${rel} does not resolve (fix the sha or path, or commit the evidence)`);
    }
  }
  for (const r of tr) {
    if (blockIds && r[i] && !/^(done|retired)$/i.test((r[st] ?? '').trim()) && real(r[b])) for (const t of r[b].split(SEP).filter(Boolean)) if (!blockIds.has(t)) errs.push(`requirement ${r[i]}: blocks token "${t}" is not a block id in the block list (use listed ids only)`);
  }
  for (const r of tr) {
    if (!r[i]) continue;
    const gap = /^(missing|gap)\b/i.test(r[st] ?? '');
    if (!gap && !/^retired$/i.test((r[st] ?? '').trim()) && !(real(r[b]) ? r[b] : '').split(SEP).some((x) => x && x !== '-')) errs.push(`requirement ${r[i]} has no function (fill the blocks or functions cell)`);
    // Any status other than done/retired (including blank or unknown) is unfinished and needs a real plan or owner.
    const unfinished = !/^(done|retired)$/i.test((r[st] ?? '').trim());
    if (unfinished && !((pl >= 0 && real(r[pl])) || (ow >= 0 && real(r[ow])))) errs.push(`requirement ${r[i]} is ${gap ? 'a gap' : `unfinished (${(r[st] ?? '').trim() || 'no status'})`} with no plan or owner (fill the plan or owner cell)`);
  }
  if (errs.length) { console.error(`wbs-schedule: ${errs.join('; ')}`); process.exit(1); }
  console.log(`coverage: ${tr.filter((r) => r[i]).length} requirements, ok`);
  process.exit(0);
}
const col = (n) => head.findIndex((h) => h === n || h.startsWith(`${n} `) || h.startsWith(`${n}(`));
const [cId, cPar, cKind, cDep, cEst, cAct, cReq, cAxis] = ['id', 'parent', 'kind', 'depends on', 'estimate', 'actual', 'req', 'axis'].map(col);
const cAx = cAxis >= 0 ? cAxis : head.findIndex((h) => h === 'allocation' || h === 'placement'); // `allocation` and `placement` are accepted aliases of `axis`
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
// Coverage (only when the WBS has a `req` column or the requirement list has `blocks`; skipped for `Size: small`): requirement list <-> leaves.
// Requirement list = first table with (`id`|`slice_id`) + (`requirement`|`blocks`) and no `depends on`; optional `status`, `plan`|`plan_stage`, `owner`|`lane`.
// A block list (`block` + `used_by`) also links leaves to requirements.
const ids = (v) => (real(v) ? v : '').split(SEP).filter((d) => d && d !== '-');
const low = (t) => t[0].map((c) => c.toLowerCase());
const [[rh = [], ...rr] = []] = tables(text).filter((t) => { const h = low(t); return (h.includes('id') || h.includes('slice_id')) && (h.includes('requirement') || h.includes('blocks')) && !h.includes('depends on'); });
const rc = (...n) => rh.findIndex((c) => n.includes(c.toLowerCase()));
if ((cReq >= 0 || rc('blocks') >= 0) && !isSmall(text)) {
  const errs = [];
  const reqs = rr.map((r) => r[rc('id', 'slice_id', 'req', 'feature')]).filter(Boolean);
  const links = new Map(); // leaf id -> requirement ids, from the requirement list `blocks` and the block list `used_by`
  const link = (l, q) => links.set(l, [...(links.get(l) ?? []), q]);
  for (const r of rr) if (rc('blocks') >= 0) for (const l of ids(r[rc('blocks')])) link(l, r[rc('id', 'slice_id', 'req', 'feature')]);
  const [[bh = [], ...br] = []] = tables(text).filter((t) => low(t).includes('block') && low(t).includes('used_by'));
  for (const r of br) for (const q of ids(r[bh.findIndex((c) => c.toLowerCase() === 'used_by')])) link(r[bh.findIndex((c) => c.toLowerCase() === 'block')], q);
  const known = new Set([...work.map((r) => r[cId]), ...br.map((r) => r[bh.findIndex((c) => c.toLowerCase() === 'block')])]);
  for (const l of links.keys()) if (!known.has(l)) errs.push(`block ${l} is not a function or block-list row (add the row or fix the id)`);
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
  for (const r of rr) if (/^(missing|gap)\b/i.test(r[rc('status')] ?? '') && !(real(r[rc('plan', 'plan_stage')]) || real(r[rc('owner', 'lane')]))) errs.push(`requirement ${r[rc('id', 'slice_id', 'req', 'feature')]} is a gap with no plan or owner (fill the plan or owner cell)`);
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
