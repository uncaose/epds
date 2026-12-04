# Each project defines its own terms, and the user confirms them

Each project defines its own project terms in standard project and engineering language, and the user explicitly confirms them before work goes on. This applies when EPDS is adopted at a project's start and when it is adopted in a project already under way; mid-project, the term clean-up comes before any other EPDS step.

**Why**: Internal jargon makes documents hard to read for anyone outside the team that coined it, and a dictionary of past terms keeps the old words alive. One project's term choices are not another project's, so terms are chosen per project and the person who owns the project confirms them.

**How**:

1. **Propose.** At a project's start, propose the project's terms (term, one-line meaning). Mid-project, find the terms the project already uses and propose a mapping table: old term → proposed term, one row per term, with where it appears.
2. **Confirm.** Put the proposal in the first question to the user (the same question call as the intake approval, so it costs no extra round) and ask the user to confirm, change or drop each row. Do not apply terms the user has not confirmed. With no human available, record the terms `UNCONFIRMED`, keep the project's existing words, and show the proposal first when a human is back.
3. **Apply.** After confirmation, define the confirmed terms (current terms only) in the project's own documentation and apply the confirmed mapping to the project's documents, so the result is the same however many times it is applied. Report the files changed.
4. Leave code identifiers, CLI flags, file names, command names and verbatim quotes unchanged; write the defined term in prose next to them.
5. The mapping table is a working tool for the change. The documents keep no table of old terms and no dictionary of past terms.

EPDS itself uses standard terms in its core documents (for example workstream lead, work package, worker branch, Go/No-go sign-off, code review).

Referenced from: `docs/PROTOCOL.md` § Scope and safety rules — see `docs/policies/README.md` for why these are separate files.
