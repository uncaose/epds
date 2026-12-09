// bin/level.mjs — EPDS level: low | medium (default) | high. EPDS_LEVEL env, else first line of <cwd>/epds/level, else medium.
import fs from 'node:fs';
import path from 'node:path';
export const LEVELS = ['low', 'medium', 'high'];
// An invalid env value is ignored (falls through to the file), it never overrides a valid file.
const pick = (valid, fallback, envVal, file) => {
  const v = String(envVal || '').trim().toLowerCase();
  if (valid.includes(v)) return v;
  try { const f = fs.readFileSync(file, 'utf8').split('\n')[0].trim().toLowerCase(); if (valid.includes(f)) return f; } catch {}
  return fallback;
};
export function epdsLevel(cwd = process.cwd(), env = process.env) { return pick(LEVELS, 'medium', env.EPDS_LEVEL, path.join(cwd, 'epds', 'level')); }
export const AUDIT_MODES = ['auto', 'interview', 'off'];
export function auditMode(cwd = process.cwd(), env = process.env) { return pick(AUDIT_MODES, 'auto', env.EPDS_AUDIT, path.join(cwd, 'epds', 'audit-mode')); }
