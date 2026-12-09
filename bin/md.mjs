// bin/md.mjs — the one markdown table/section reader. Cells split on unescaped `|`, trimmed, `\|` kept as `|`, empty cells kept.
const SEP = /^:?-+:?$/;
export const cells = (line) => line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
// Body of the section whose heading line starts with `heading` (spaces match any whitespace) (e.g. `### F.`), up to the next heading of the same or a higher level; null if absent.
export function section(text, heading) {
  const at = new RegExp(`^${heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')}`); // `###  F.` and a tab still match
  const lines = text.split('\n'); const i = lines.findIndex((l) => at.test(l));
  if (i < 0) return null;
  const stop = new RegExp(`^#{1,${/^#+/.exec(heading)[0].length}}\\s`);
  const j = lines.findIndex((l, k) => k > i && stop.test(l));
  return lines.slice(i + 1, j < 0 ? undefined : j).join('\n');
}
// Tables (blocks of consecutive `|` lines, separator rows dropped, header kept) of the text or of one section.
export function tables(text, heading) {
  const body = heading ? section(text, heading) ?? '' : text;
  const out = []; let cur = null;
  for (const line of body.split('\n')) {
    if (!line.trim().startsWith('|')) { cur = null; continue; }
    const c = cells(line);
    if (c.every((x) => SEP.test(x))) continue;
    if (!cur) out.push(cur = []);
    cur.push(c);
  }
  return out;
}
export const rows = (text, heading) => tables(text, heading).flat();
export const isPlaceholder = (c) => /^<[^>]*>$/.test(c);
export const isSmall = (text) => /^Size:[ \t]*small\b/mi.test(text); // `Size: small` marks a one-screen task (QUESTIONS.md only)
// Answer cell (lowercase) of row `q` in the intent's `### F.` screen-design table.
export const fAnswer = (text, q) => ((rows(text, '### F.').find((r) => r[0].toLowerCase() === q) || [])[1] || '').trim().toLowerCase();
// Section body without blank, `<placeholder>` and fence lines; null when the heading is missing.
export const filled = (text, heading) => section(text, heading)?.split('\n').filter((l) => l.trim() && !/^<.*>$/.test(l.trim()) && !/^```/.test(l.trim())).join('\n').trim() ?? null;
// LIFECYCLE.md outline rows without the header: only the Example-free `## 1. Outline` table when the file has one, else every table row.
export function lifecycleRows(text) {
  const body = text.split(/^## Example.*$/m)[0];
  return rows(section(body, '## 1. Outline') ?? body).slice(1);
}
