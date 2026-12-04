# Scope discipline

Do not expand scope with unrelated refactors, dependency replacement, redesign, or speculative features. Propose those separately.

**Why**: Bundling unrelated changes into one diff makes review and rollback harder and hides the actual requested change.

Before editing shared code (a function, config key or module others depend on), check every caller first (`docs/policies/root-cause-not-symptom.md`).

Referenced from: `SKILL.md` § Scope and safety rules — see `docs/policies/README.md` for why these are separate files.
