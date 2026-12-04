# Each project defines its own terms

Each project defines its own project terms in standard project and engineering language. When EPDS is adopted in a project already under way rather than at its start, this term clean-up comes first, before any other EPDS step. When the terms change, the project makes a mapping table from the old terms to its newly defined terms, applies it to its own documents, and keeps only the defined terms.

**Why**: Internal jargon makes documents hard to read for anyone outside the team that coined it, and a dictionary of past terms keeps the old words alive. One project's term choices are not another project's: a shared table across projects would force one project's words onto the rest.

**How**:

1. Define the project's terms (current terms only) in the project's own documentation.
2. When a term changes, build a mapping table (old term → defined term) inside that project and apply it to that project's documents, so the result is the same however many times it is applied.
3. Leave code identifiers, CLI flags, file names, command names and verbatim quotes unchanged; write the defined term in prose next to them.
4. The mapping table is a working tool for the change. The documents keep no table of old terms and no dictionary of past terms.

EPDS itself uses standard terms in its core documents (for example workstream lead, work package, worker branch, Go/No-go sign-off, code review).

Referenced from: `docs/PROTOCOL.md` § Scope and safety rules — see `docs/policies/README.md` for why these are separate files.
