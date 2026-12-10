# Default deliverable = one user guide with five parts; every document opens with an overview and a diagram

The default document for people is `GUIDE.md` with five sections: `## 1. Install`, `## 2. Use`, `## 3. Operate`, `## 4. Recover`, `## 5. Remove`. Standard-format documents are made only when an Intent condition of kind `standard` asks for them with a source. Every deliverable document opens with `Position:`, `## Overview` and a diagram.

**Default set.**

| section | holds | skip rule |
|---|---|---|
| 1. Install | what you need, install steps, one command that proves it worked | none (nothing to install = one line "nothing to install") |
| 2. Use | first run, the main tasks from Done, common mistakes and how to undo them | none |
| 3. Operate | keep it running, watch it, update it, back it up | no server or always-on part = exactly `SKIPPED (no running service: <form>)` |
| 4. Recover | symptom -> cause -> action table, restore from backup, roll back | none (at least one row: "reinstall") |
| 5. Remove | removal order, where data and settings stay, keep or delete choice | none |

A section that does not apply is exactly `SKIPPED (<reason>)`. A section longer than about one page moves to its own file (`INSTALL.md`, `USE.md`, ...) and `GUIDE.md` links it. The five sections follow the information-for-use life-cycle phases of IEC/IEEE 82079-1 and ISO/IEC/IEEE 26514 for software (latest published edition; see `standards-alignment.md`).

**Requirements matrix (non-small work).** For work that is not `Size: small`, the owner-facing document also carries the requirements traceability matrix (columns `requirement`, `name`, `domain`, `layer`, `allocation`, `module`, `function`, `status`; see `wbs-first-planning.md`): the functions and modules used by 2+ requirements (reuse first), each with a plain-language explanation of what it does and which requirements use it, and one diagram showing the functions and the requirements that reach them.

**Standard-format documents** (requirements specification, ISO/IEC/IEEE 29148; test documentation, 29119-3; user information, 26514) are made only when an Intent condition of kind `standard` asks for them with a source (contract, audit, regulator, client). Otherwise none.

**Common opening.** Every deliverable document (`GUIDE.md`, split files, standard-format documents, html reports) opens with the `Position:` line (`docs/PROTOCOL.md`), then `## Overview` (2-4 lines: for whom, what, what is true when done), then a diagram of the order 1..n showing where this document sits in the lifecycle, marked `(Now)`. `bin/check-all.mjs` checks `GUIDE.md` for the five headings (filled or `SKIPPED`), the Overview and a diagram.

**Pre-WBS html report.** Documents made before the WBS (`intent.md`, `LIFECYCLE.md` Outline, Wireframe, Screen design and Test conditions, design confirmations) can also be delivered as a standalone, easy-to-read html file. The format is asked in the first interview question and stored in `intent.md` section F row `format`: `md + html` (default; also the answer when no human is available), `html only`, or `md only`. The html has the same base name in lower case (`intent.md` -> `intent.html`, `LIFECYCLE.md` -> `lifecycle.html`); with `html only` the html is the canonical file. Fill `templates/report.html` by hand (no converter): inline CSS and inline SVG only, readable on a phone, plain short sentences with each term explained once. Slots: title; header (stage, gate A or B, confirmation round); Overview; diagram A (whole EPDS process with this step marked `(Now)`); diagram B (this step's order 1..n); a `lifecycle` bar (install -> use -> operate -> recover -> remove); body; links to the previous and next documents. `bin/check-all.mjs` checks the html parts and the no-external-URL rule when `format` is set.

**Document ids.** Every project document EPDS makes (md and html, including the ledger itself) gets an id `AAA-000` (kind letters from the legend in `templates/DOCS.md`, per-kind sequence from 001, never reused). The revision is a separate `r<n>` field, not part of the id; an md/html pair shares one id. Right under `Position:` every document carries `Doc: INT-001 r1 · prev: <id or -> · next: <id or ->`; html shows the same line and has `<meta name="doc-id" content="INT-001">`. The ledger is `DOCS.md` (`id | rev | title | file | stage | prev | next | status | date`; status is draft, confirmed or superseded; a superseded document stays, with next = the replacing id). Issue an id with `node <skill dir>/bin/doc-id.mjs new <KIND> <file> [--title "..."] [--prev ID]`; `doc-id.mjs check` and `bin/check-all.mjs` (when `DOCS.md` exists) fail on missing, duplicate or dangling ids, a wrong kind and a rev mismatch. A project without `DOCS.md` is not checked.

**Why**: People who receive a product need to install, use, run, repair and remove it, so those five are the default; heavier standard documents cost effort and are justified only by a named requirement. A diagram first lets a reader see the order before the detail.

Referenced from: `docs/PROTOCOL.md` § Scope and safety rules; see `docs/policies/README.md` for why these are separate files.
