# Smallest reversible change

Default to the smallest reversible change that can produce learning.

**Why**: Smaller changes are cheaper to verify, cheaper to revert, and produce a decision-relevant signal faster than a big-bang change.

Smallest reversible does not mean a permanent compatibility shim: when a change migrates every caller to a new path, delete the old path in the same or the very next change.

A script built to perform a change converges to the same end state after a partial prior run, so it is safe to re-run.

The smallest change also has the fewest layers and the least hidden state: collapse a one-caller wrapper into its caller and shrink mutable scope. (Source: `docs/absorb-pstack.md`.)

Referenced from: `SKILL.md` § Scope and safety rules — see `docs/policies/README.md` for why these are separate files.
