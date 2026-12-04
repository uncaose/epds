#!/usr/bin/env node
// bin/doc-id.mjs new <KIND> <file> [--title "..."] [--prev ID] [--ledger path] | check [--ledger path]
// Issues the next document id (KIND-NNN) into the ledger DOCS.md and traces ids. Node stdlib only. Exit 0 ok / 1 check failure / 2 usage.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ID = /^[A-Z]{3}-[0-9]{3}$/;
const DOC = /Doc:\s*([^\s·<]+)\s+r(\d+)\s*·\s*prev:\s*([^\s·<]+)\s*·\s*next:\s*([^\s·<]+)/;
const KNOWN = ['intent.md', 'intent.html', 'LIFECYCLE.md', 'lifecycle.html', 'GUIDE.md', 'INSTALL.md', 'USE.md', 'OPERATE.md', 'RECOVER.md', 'REMOVE.md'];
const rowsOf = (txt) => txt.split('\n').filter((l) => l.trim().startsWith('|') && !/^\|[\s:|-]+\|$/.test(l.trim())).map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
export function parseLedger(txt) {
  const rows = rowsOf(txt);
  const legend = rows.filter((r) => r.length === 2 && ID.test(`${r[0]}-000`)).map((r) => r[0]);
  const hi = rows.findIndex((r) => r[0] === 'id' && r[1] === 'rev');
  const docs = hi < 0 ? [] : rows.slice(hi + 1).filter((r) => r.length >= 9 && r[0] !== 'id').map((r) => ({ id: r[0], rev: r[1], title: r[2], files: r[3].split(',').map((f) => f.trim()).filter(Boolean), stage: r[4], prev: r[5], next: r[6], status: r[7] }));
  return { legend, docs };
}
// Returns failure lines (empty = ok). Reused by bin/check-all.mjs.
export function checkLedger(ledger) {
  const bad = [];
  const dir = path.dirname(ledger);
  const { legend, docs } = parseLedger(fs.readFileSync(ledger, 'utf8'));
  const ids = new Set(docs.map((d) => d.id));
  const byId = new Map();
  const fileOwner = new Map();
  for (const d of docs) {
    if (!ID.test(d.id)) { bad.push(`${path.basename(ledger)}: id "${d.id}" is not AAA-000`); continue; }
    if (!legend.includes(d.id.slice(0, 3))) bad.push(`${path.basename(ledger)}: ${d.id} kind ${d.id.slice(0, 3)} is not in the legend`);
    if (byId.has(d.id)) bad.push(`${path.basename(ledger)}: ${d.id} appears on two rows`);
    byId.set(d.id, d);
    for (const p of [d.prev, d.next]) if (p !== '-' && !ids.has(p)) bad.push(`${path.basename(ledger)}: ${d.id} links to ${p}, which is not in the ledger`);
    for (const f of d.files) {
      if (fileOwner.has(f)) bad.push(`${f}: listed under two ids (${fileOwner.get(f)}, ${d.id})`);
      fileOwner.set(f, d.id);
      if (!fs.existsSync(path.join(dir, f))) bad.push(`${f}: listed for ${d.id} but the file does not exist`);
    }
    const bases = new Set(d.files.map((f) => f.replace(/\.[^.]+$/, '').toLowerCase()));
    if (bases.size > 1) bad.push(`${d.id}: files ${d.files.join(', ')} are not an md/html pair (different names)`);
  }
  const files = new Set([...fileOwner.keys(), ...KNOWN.filter((f) => fs.existsSync(path.join(dir, f)))]);
  const seen = new Map(); // id -> file found with it
  for (const f of files) {
    const p = path.join(dir, f);
    if (!fs.existsSync(p)) continue;
    const m = DOC.exec(fs.readFileSync(p, 'utf8'));
    if (!m) { bad.push(`${f}: no "Doc: <id> r<n> · prev: <id> · next: <id>" line`); continue; }
    const [, id, rev, prev, next] = m;
    if (!ID.test(id)) { bad.push(`${f}: Doc id "${id}" is not AAA-000`); continue; }
    if (!legend.includes(id.slice(0, 3))) bad.push(`${f}: ${id} kind ${id.slice(0, 3)} is not in the legend`);
    const d = byId.get(id);
    if (!d) { bad.push(`${f}: ${id} is not in the ledger`); continue; }
    if (fileOwner.has(f) && fileOwner.get(f) !== id) bad.push(`${f}: header ${id} but the ledger lists it under ${fileOwner.get(f)}`);
    if (d.rev !== `r${rev}` && d.rev !== rev) bad.push(`${f}: header rev r${rev} differs from ledger rev ${d.rev}`);
    for (const p2 of [prev, next]) if (p2 !== '-' && !ids.has(p2)) bad.push(`${f}: links to ${p2}, which is not in the ledger`);
    const base = f.replace(/\.[^.]+$/, '').toLowerCase();
    if (seen.has(id) && seen.get(id).base !== base) bad.push(`${id}: used by two different files (${seen.get(id).f}, ${f})`);
    seen.set(id, { f, base });
  }
  return bad;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const opt = (n) => { const i = a.indexOf(n); return i < 0 ? undefined : a.splice(i, 2)[1]; };
  const ledger = opt('--ledger') || 'DOCS.md';
  const title = opt('--title') || '';
  const prev = opt('--prev') || '-';
  const usage = () => { console.error('usage: doc-id.mjs new <KIND> <file> [--title "..."] [--prev ID] [--ledger path] | check [--ledger path]'); process.exit(2); };
  if (!fs.existsSync(ledger)) { console.error(`ledger not found: ${ledger}`); process.exit(2); }
  if (a[0] === 'check') {
    const bad = checkLedger(ledger);
    bad.forEach((b) => console.error(`FAIL ${b}`));
    console.log(bad.length ? `doc-id: ${bad.length} failure(s)` : 'doc-id: ok');
    process.exit(bad.length ? 1 : 0);
  }
  if (a[0] !== 'new' || a.length !== 3) usage();
  const [, kind, file] = a;
  const txt = fs.readFileSync(ledger, 'utf8');
  const { legend, docs } = parseLedger(txt);
  if (!legend.includes(kind)) { console.error(`kind ${kind} is not in the legend (${legend.join(' ')})`); process.exit(1); }
  if (prev !== '-' && !docs.some((d) => d.id === prev)) { console.error(`--prev ${prev} is not in the ledger`); process.exit(1); }
  const n = Math.max(0, ...docs.filter((d) => d.id.startsWith(`${kind}-`)).map((d) => Number(d.id.slice(4)))) + 1;
  if (n > 999) { console.error(`kind ${kind} is out of numbers (above 999)`); process.exit(1); }
  const id = `${kind}-${String(n).padStart(3, '0')}`;
  fs.writeFileSync(ledger, `${txt.replace(/\n*$/, '\n')}| ${id} | 1 | ${title} | ${file} | - | ${prev} | - | draft | ${new Date().toISOString().slice(0, 10)} |\n`);
  console.log(id);
}
