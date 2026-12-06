---
name: epds
description: Evidence-First Product Delivery System. Use when the user asks to set up EPDS, assess a project’s current state, decide what to do next, evaluate an idea before implementation, design a minimum experiment, audit agent instructions, improve AGENTS.md or CLAUDE.md, prepare a release decision, or analyze an external repository/tool for reusable patterns. EPDS inspects evidence and trusted public sources, asks only owner decisions, then routes work through direction, problem, hypothesis, experiment, spec, build, verify, release, observe, and retro. Also use when asked to build, make or create an app, game, tool or feature from a request, even a vague one-liner or with no human available, to carry it to a finished product that was run and checked.
argument-hint: "[setup|status|audit|upgrade|reference <URL>|discover|decide|experiment|spec|build|verify|release|observe|retro]"
---

# EPDS

Evidence-First Product Delivery System: finish the product yourself, with evidence (`docs/EPDS.md` §0-§3).

## Level
Pick `low`, `medium` (default) or `high` from the request wording or one line in `epds/level` (env `EPDS_LEVEL` wins). Evidence records (run table, `checks.json`, Stop gate): `high`. Caps: `docs/policies/choose-checks-by-risk-and-oracle.md`.

## Run to completion (the loop)
Every build request runs this loop to its last step for your level.

1. **Take stock.** Read what exists; note state and next direction, one line. Challenge the request first: name each hole in the owner's instruction or reasoning (contradicts evidence, missing condition, underestimated cost or risk, better alternative, hard to undo) with its evidence, at the top of your first question or report, so the owner completes the idea. Only holes that change the outcome; never invent one. On reversible work name it and go on; stop only for owner decisions (direction, irreversible, external effect, large cost). Confirm terms first, mid-project with a mapping ([policy](docs/policies/project-terms.md)).
2. **Questions never block.** Ask when a channel exists (chat or a named question file). With no channel ("no human available") or no reply, never end the turn on a question: list open questions and chosen defaults under `Assumptions` and continue; record the intake `UNCONFIRMED`, build only what the router allows without approval, and show it first when a human is back.
3. **Sharpen before building.** Pick the one thing the request is about; fill gaps with the commonest reading (assumption). Each item asks: does it work, and would an ordinary person find it obvious, see each action's result, and find every value and message right? A value a person gives the app is shown back on return. Write the intake. **Small** (below `high`; one screen or a one-line request; `Size: small` in the intake): the only files are `QUESTIONS.md` and the product, no intent.md, LIFECYCLE.md, BRIEF.md, doc ids, Position, screen design or audit; use `node <this skill dir>/bin/intake-check.mjs --template small` (larger: `--template`). Never read bin/, templates/ or docs/ to decode a failure: the message is the fix. With a reachable human make ONE question call: one Bash command that writes `QUESTIONS.md` (intake block under `## 1. Intake block` plus the questions) then runs `node <this skill dir>/bin/intake-check.mjs`, no separate `intent.md`; no human: write `intent.md`. Ask approval of intake and decomposition in that question; it must exit 0 before build. Answers to your questions are not corrections (apply, build); re-ask (one line) only if an answer changes scope or reveals a new important unknown, else only on a correction. Interview, split, design cycle (larger work): [policy](docs/policies/intake-confirmation.md).
   - `low`: write its whole life (first visit and empty state -> each event -> end -> what happens after the end -> a mistake and the way back) as 3 to 7 observable checks, one line each.
   - `medium` (not small): write it as a table with columns state | what the user sees and can do | works check | usability & detail check | how executed (command + exit code); one row per state; last column may stay empty.
     If the request is vague (one or two sentences) or carries domain rules (money, dates or times, bookings, health, law, units): not small, and only when no human approved the intake (an approved intake is the review), write BRIEF.md per `<this skill dir>/templates/plan-audit.md` (one audit from a different session or model, never the author session; findings per `epds/audit-mode`, `EPDS_AUDIT` wins), then build from it. Buttons, links and inputs are at least 44 px high and wide; body text contrast is at least 4.5:1. If a11y is skipped, note it and go on.
   - `high`: as `medium`, and every row's last column is an executed command with its exit code. One transition = one executable check. Run `node <this skill dir>/bin/check.mjs LIFECYCLE.md` until it exits 0; do not add test-only hooks to the product.
4. **Build** the smallest complete version at the requested path, from a WBS written first at every layer, run in dependency order ([policy](docs/policies/wbs-first-planning.md)). After approval use ONE Bash call at `low`/`medium`: `cat > index.html <<'EOF' ... EOF` `&& node <this skill dir>/bin/check-all.mjs`; at `medium` (not small) write LIFECYCLE.md and set the intake Status in it first. At `low`/`medium` check-all is the check: no own scripts, screenshots or docs/ reads.
5. **Execute it** (`high` only). Run the real artifact, perform every row's checks with exit codes, then use it like a person; grepping or an unviewed screenshot is no check. For a web deliverable write the files and run `node <this skill dir>/bin/check.mjs index.html checks.json` in the SAME Bash command. `checks.json` format: [docs/COMMANDS.md](docs/COMMANDS.md).
6. **Fix and re-run** (`high` only) each failing check, up to 5 rounds. If one check fails twice for the same reason, change the premise instead of patching again.
7. **Done means** `low`: the deliverable exists at the requested path and the check list is in the report. `medium`: plus the filled table (small: the check-all output). `high`: every lifecycle row was executed and passed; if any check still fails, say which one and why; never write "complete".

## Fast path (TRIVIAL)

Classify the request: `TRIVIAL` (one file, one feature, or a one-line request for a single small app) / `FEATURE` / `EXPLORATORY` / `STRATEGIC` / `SENSITIVE` / `RELEASE` / `GROWTH`.
If it is TRIVIAL and checkable without judging by eye, use only this path (a visual change checkable only by eye takes the normal path: `docs/policies/visual-quality-layers.md`): a one-line intake (purpose + done check), the LIFECYCLE.md rows (one check per transition), at most 2 fix rounds, and the short report `[Acceptance] N of M checks executed and passed (exit codes; steps and observation for a manual check)` + `[Plain language] one line, no jargon`.
For work that already has acceptance criteria or tests (including delegated subtasks), write LIFECYCLE.md with at most 5 rows, link each row's last cell to that existing check command and its exit code, and do not build a new checker.

## Details (read only when needed)

- Command routing, evidence-first protocol, work router, safety rules, full Final report format (its [Verification] block ends with one `Security:` line: runtime hook result, else an existing scanner/linter diff run with its exit code, else `none available`): [docs/PROTOCOL.md](docs/PROTOCOL.md)
- Commands: [docs/COMMANDS.md](docs/COMMANDS.md)
