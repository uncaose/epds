# Security review before release

Run a security review (vulnerabilities and personal data) before release, in the release or verify step, and record its result as release evidence.

When the host is Claude Code, the official `security-guidance` plugin's findings can be the recorded security review evidence; its per-turn diff review sends every diff to a large model, so turn it off (`ENABLE_STOP_REVIEW=0`) when several agents share one worktree.

**Why**: Functional checks do not look for exploitable flaws or leaked personal data; one review at the last gate catches what feature tests are not written to see, and a recorded result lets the release decision cite it.

Referenced from: `docs/PROTOCOL.md` § Scope and safety rules — see `docs/policies/README.md` for why these are separate files.
