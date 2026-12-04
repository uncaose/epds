# Evidence before completion claims

Do not claim completion without evidence. Mark unsupported statements as `Unverified`.

**Why**: A claim of "done" without a file:line, test run, or exit code is unverifiable and, per EPDS's own evidence-first protocol, indistinguishable from a guess.

**A check must be able to fail** (`docs/policies/every-check-seen-to-fail.md`): for each acceptance check, show one negative control. Also list the defaults, thresholds and requirement readings the agent chose on its own, because those are what a reviewer most needs to challenge (Addy Osmani, "critical thinking when agents do the work", 2026-11).

For non-trivial repeated work (bulk edits, migrations, recurring checks), build or reuse a small rerunnable script or test, not a one-time hand-check nobody else can repeat. (Source: `docs/absorb-pstack.md`.)

Referenced from: `SKILL.md` § Scope and safety rules — see `docs/policies/README.md` for why these are separate files.
