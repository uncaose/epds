#!/usr/bin/env node
// bin/wbs-schedule.mjs [intent.md|intake.md] [--lanes N] — schedule estimate from the § 2 WBS table (docs/policies/wbs-first-planning.md § Schedule).
// Exit 0 = ok; 1 = dependency cycle or unknown id in `depends on`; 2 = usage/read error. Node stdlib only.
import fs from 'node:fs';

const args = process.argv.slice(2);
let lanes = 1; let file;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--lanes') lanes = Number(args[++i]); else file = args[i];
}
if (!Number.isInteger(lanes) || lanes < 1) { console.error('usage: wbs-schedule.mjs [file] [--lanes N>=1]'); process.exit(2); }
let text;
try {
  file ||= ['intent.md', 'intake.md'].find((f) => fs.existsSync(f));
  if (!file) throw new Error('no intent.md or intake.md');
  text = fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n');
} catch (e) { console.error(`cannot read ${file ?? ''}: ${e.message}`); process.exit(2); }

// First table whose header has `id` and `depends on`; same cell split as intake-check.mjs.
let head = null; const rows = [];
for (const line of text.split('\n')) {
  if (!line.trim().startsWith('|')) { if (rows.length) break; head = null; continue; }
  const cells = line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
  if (cells.every((c) => /^:?-{3,}:?$/.test(c))) continue;
  if (!head) { const h = cells.map((c) => c.toLowerCase()); if (h.includes('id') && h.includes('depends on')) head = h; continue; }
  rows.push(cells);
}
if (!head) { console.error('wbs-schedule: no WBS table (columns id, depends on) found'); process.exit(2); }
const col = (n) => head.findIndex((h) => h === n || h.startsWith(`${n} `) || h.startsWith(`${n}(`));
const [cId, cPar, cKind, cDep, cEst, cAct] = ['id', 'parent', 'kind', 'depends on', 'estimate', 'actual'].map(col);
const num = (v) => (/^\d+(\.\d+)?$/.test((v ?? '').trim()) ? Number(v) : null);
const est = (v) => { const m = /^(\d+(?:\.\d+)?)\s*(?:\/\s*(\d+(?:\.\d+)?))?$/.exec((v ?? '').trim()); return m ? [Number(m[1]), Number(m[2] ?? m[1])] : null; };

const parents = new Set(rows.map((r) => r[cPar]).filter(Boolean));
const all = new Set(rows.map((r) => r[cId]));
const leaves = rows.filter((r) => !parents.has(r[cId]));
const byId = new Map(leaves.map((r) => [r[cId], r]));
const bad = [];
for (const r of leaves) for (const d of (r[cDep] ?? '').split(/[,\s]+/).filter((d) => d && d !== '-')) if (!all.has(d)) bad.push(`${r[cId]}: unknown dependency ${d}`);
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
  for (const d of (r?.[cDep] ?? '').split(/[,\s]+/).filter((d) => byId.has(d))) { const p = path(d, k); if (p[0] > best[0] || !best[1].length) best = p; }
  const own = r && !isWait(r) ? (est(r[cEst]) ?? [0, 0])[k] : 0;
  state[id] = 2;
  return (memo[key] = [best[0] + own, [...best[1], ...(r && !isWait(r) ? [id] : [])]]);
}
const cp = [0, 1].map((k) => work.map((r) => path(r[cId], k)).reduce((a, b) => (b[0] > a[0] ? b : a), [0, []]));
if (cyc) { console.error(`wbs-schedule: dependency cycle at ${cyc}`); process.exit(1); }
const sum = (rs, k) => rs.reduce((s, r) => s + (est(r[cEst]) ?? [0, 0])[k], 0);
const fin = [0, 1].map((k) => Math.max(cp[k][0], sum(work, k) / lanes) + sum(waits, k));
console.log(`critical path: ${cp[0][1].join(' -> ') || '(none)'}`);
console.log(`finish P50: ${+fin[0].toFixed(1)} min | P90: ${+fin[1].toFixed(1)} min (lanes ${lanes}, waits ${sum(waits, 0)}/${sum(waits, 1)})`);
console.log(`missing estimate: ${missing}`);
const done = work.filter((r) => num(r[cAct]) !== null);
if (done.length) console.log(`done with actual: ${done.length} | actual ${done.reduce((s, r) => s + num(r[cAct]), 0)} vs estimate P50 ${sum(done, 0)} min`);
