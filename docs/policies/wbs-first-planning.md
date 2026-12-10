# Plan with a WBS first, at every layer

Before working, every layer (lead, workstream lead, worker) first plans with a WBS that takes the intake decomposition down to the smallest unit, one that a single worker can finish in one pass and whose required checks can prove once the units it depends on are done (otherwise split it); then run ready work packages concurrently when their dependencies are done, ownership does not overlap, and they can execute independently within budget; keep tightly coupled judgement in one loop and use code or tools for deterministic work, with a small number of concurrent worker branches bounded by measured capacity (cores, memory, disk) checked before each launch, and let a ready work package wait only for a named reason (a real dependency, overlapping ownership, a named shared decision still open, a commit to a shared working tree that must be serial, a usage or device budget) recorded as its wait reason; never start a unit before every unit it depends on is done, keep each unit's status current, re-plan the affected branch when a unit is blocked or a correction changes scope, and report every row of the WBS with its status and check evidence; TRIVIAL work uses a one-line WBS.

**The WBS is the decomposition, not a second table.** It is the decomposition table in `templates/intake.md` § 2, extended with the columns `id` (hierarchical: 1, 1.2, 1.2.3), `parent`, `depends on` (ids), `size` (S/M/L or an estimate), `estimate (P50/P90 min)` (right after `size`), `tier` (cheapest model tier that can pass the check; `docs/policies/usage-economy.md`), `wait reason` (empty for a unit that is running or done; otherwise one of the named reasons above) and `status` (`todo` / `doing` / `blocked` / `done` / `unverified`), `req` (comma-separated requirement ids a unit serves, for example `REQ-1`; a parent's reqs are the union of its children's) and `actual (min)` (right after `status`, filled when done). The `unit`, `layer` and verify-condition cells keep their meaning; the verify condition starts with the check id (`docs/policies/choose-checks-by-risk-and-oracle.md` § Traceability).

**Decomposition output = requirements traceability matrix (RTM).** The decomposition table is an RTM, built with reference to ISO/IEC/IEEE 29148:2018 section 3.1.24 (RTM), the NASA Systems Engineering Handbook SP-2016-6105 Rev 2 section 4.3 Logical Decomposition (functions decomposed and allocated to lower levels), the SEI "Documenting Software Architectures: Views and Beyond" 2nd edition allocation viewtype, and the OMG SysML allocate relationship. The work split stays a PMBOK work breakdown structure on a separate axis (work package -> stage -> worker branch). Decomposition order: requirement(feature) -> domain -> layer -> allocation -> module -> function; build order is the reverse, test first. Figure: `docs/figures/rtm-decomposition.svg`.

| EPDS term | standard term | source | verification level |
|---|---|---|---|
| requirement | requirement (3.1.19) | ISO/IEC/IEEE 29148 (`iso-29148`) | preview-verified (verified 2026-12-10 by a separate reviewer session; paywalled) |
| domain | decomposition criterion | NASA SE Handbook 4.3 (`nasa-seh`): decompose by function, time, behavior, data flow, states, modes, architecture | verified |
| layer | layered style | SEI Views and Beyond 2.4 (`sei-views-and-beyond`) | verified (publisher sample, verified 2026-12-10 by a separate reviewer session) |
| allocation | allocate / allocated to | NASA 4.3 (`nasa-seh`), SEI allocation views (`sei-views-and-beyond`), SysML 15.1 (`sysml-allocate`) | verified (NASA by this check; SEI sample and SysML copy verified 2026-12-10 by a separate reviewer session) |
| module | module = implementation unit (the size-2 module of the unit-terms table: built, versioned and imported as one, such as a Rust crate, Java module, Go module or workspace package; it may span layers); UML Package as a related term | SEI Views and Beyond ch.1 "implementation unit" (`sei-views-and-beyond`): verified (publisher sample, verified 2026-12-10 by a separate reviewer session); UML 2.5.1 12.2.3.1 Package, a namespace for its members (`uml-package`): verified 2026-12-10 by a separate reviewer session | verified for SEI and UML |
| function | function | NASA SE Handbook 4.3 (`nasa-seh`): decompose and allocate the functions to lower levels | verified |
| whole table | RTM | ISO/IEC/IEEE 29148 3.1.24 (`iso-29148`) | preview-verified (verified 2026-12-10 by a separate reviewer session; paywalled) |
| side axis | work package -> stage -> worker branch | PMBOK WBS for work package (`pmbok-wbs`); stage and worker branch have no standard term | excerpt (PMI Lexicon, verified 2026-12-10 by a separate reviewer session; paywalled) |

Term map: the top row is a requirement (older docs say feature); the module level is the size-2 module of the unit-terms table below (older docs called this level package; a module that 2+ projects import may be published as its own package, a release choice and not a level; a domain x layer x allocation cell classifies functions and is not a unit); the bottom unit is a function (older docs say leaf or block). The checker accepts only the canonical column names in the table below; an old name prints "column `X` is now `Y`" and exits 2. `allocation` says where a unit sits, for example core, shared, app, server, tool, docs, optional-module. Do not use a value equal to a level name (requirement, domain, layer, allocation, module, function) in another column; qualified values such as optional-module are fine. `shared` is an allocation value (knows no domain, used in 2+ places), not a level.

Language mapping (Java, Rust, TypeScript, JavaScript, Go): `docs/references/rtm-language-guide.md`.

Reviewer sources (not opened by this agent, located by search; this agent verified only NASA section 4.3 itself): ISO/IEC/IEEE 29148 official SIST preview PDF `https://cdn.standards.iteh.ai/sist-preview/72089/62bb2ea1ef8b4f33a80d984f826267c1/ISO-IEC-IEEE-29148-2018.pdf`; SysML 1.5 copy `https://sysml.org/.res/docs/specs/OMGSysML-v1.5-17-05-01.pdf` (normative `https://www.omg.org/spec/SysML/1.5`); SEI Views and Beyond publisher sample PDF (exact URL not recorded).

**Start point and regeneration.** Start from a requirement list with ids (screens, plan documents, owner decisions), one row each with `id | requirement | status | plan | owner`; the WBS is built downward from it. When a decision changes, regenerate the WBS from that requirement node downward and leave untouched branches alone. Existing code is registered as leaves or nodes of the WBS (status `done` or `unverified`), never discarded.

**Coverage check.** When the WBS has a `req` column and the intake is not `Size: small`, `bin/wbs-schedule.mjs` fails (exit 1, with the fix) on: a requirement with no function, a function with no `req`, a requirement marked `MISSING` or `gap` with no `stage` or `worker_branch`, a dependency cycle, and a shared unit that depends on a domain unit (needs an `axis` or `allocation` column). Small and TRIVIAL work are unchanged. A `.csv` file is accepted as input; a table with the columns `id` and `functions` but no `depends on` runs in traceability mode (coverage checks only, no schedule) and prints the mode. In that mode every row whose status is not `done` or `retired` (blank and unknown count as unfinished) needs a real `stage` or `worker_branch`; placeholders such as `no plan`, `TBD`, `-`, and values ending in `(proposed)` count as empty.

**Canonical columns.** Extra columns are allowed and ignored silently. The matrix is the requirement table (traceability mode, or the requirement list next to a WBS); the function list is `--functions <file>` or an in-file table with `function` and `used_by`.

| File | Column | Required | Meaning | Rule checked |
|---|---|---|---|---|
| matrix | `id` | yes | requirement id | unique row key; `functions` and function-list `used_by` point at it |
| matrix | `name` | yes | short requirement name | column must exist (exit 1 otherwise) |
| matrix | `domain`, `layer`, `allocation`, `module` | no | level columns | not checked |
| matrix | `functions` | yes | function ids serving the requirement (comma, semicolon or space separated) | a non-finished row needs one; with a function list every token must be a listed `function` id |
| matrix | `status` | yes | `done` or `retired` = finished, `missing` = gap, anything else = unfinished | column must exist; decides which rules apply |
| matrix | `work_package`, `stage`, `worker_branch` | no | side axis | an unfinished row needs a real `stage` or `worker_branch` |
| matrix | `done_check` | no | the check that proves done | not checked |
| matrix | `receipt` | on `done` rows | `<sha>:<path>` | must resolve with `git cat-file -e` in `--repo <dir>` (default: the table file's repo); absolute paths and `..` segments fail; with no git repo the check is skipped with a note |
| function list | `function` | yes | function id | ids that matrix tokens must match |
| function list | `name` | yes | short function name | column must exist |
| function list | `module` | yes | the home module: exactly one value | 2+ values fail unless status starts with `copies` and a real `stage` or `worker_branch` is set |
| function list | `used_by` | yes | requirement ids, many allowed | links functions to requirements |
| function list | `status` | no | `copies` = copies exist and must be merged | `copies` needs a real `stage` or `worker_branch` (the merge plan) |
| function list | `stage`, `worker_branch` | no | merge stage or branch | only read with status `copies` |

One home per function: a function lives in exactly one module and every other module references it (include or import); a copy is allowed only when marked `copies` with a merge plan.

**Smallest-unit rule.** A unit is small enough when one worker can finish it in one pass and its required checks (chosen per `docs/policies/choose-checks-by-risk-and-oracle.md`) can prove it once the units it depends on are done. If either is false, split it into child rows (`1.2` -> `1.2.1`, `1.2.2`) until both are true. A check that needs several units together (an end-to-end or state-flow check) gets its own integration row that depends on those units. Only work packages are executed; a parent's status is derived from its children, first match wins: `blocked` if any child is `blocked`; `todo` if every child is `todo`; `doing` if any child is `doing` or `todo`; `unverified` if any child is `unverified`; otherwise (all children `done`) `done`.

**Unit terms (how to cut and how big).** Every unit has a position on three cut axes and one size level.

| term | kind | definition | test | WBS role | standard name (source id) |
|---|---|---|---|---|---|
| domain | cut axis (vertical) | one concept the user names, with its rules | does the user use this name (expense, category)? | first-level branch | bounded context (`bounded-context`) |
| layer | cut axis (horizontal) | role: screen / logic / data / external connection | does it draw, compute, store, or talk to the outside? | second-level branch | hexagonal architecture, ports and adapters (`hexagonal`) |
| shared | cut axis (use) | knows no domain and is used in 2+ places | can it be described without a domain concept, with 2+ users? | branch 0, built first | shared kernel (`shared-kernel`); examples: authn (`authn`), authz with rbac (`authz`, `rbac`, `iam-groups`), design tokens plus a component library (`design-tokens`) |
| function | size 1 | one transformation, y = f(x) | does "takes x, returns y" say all of it? | work package (function) | function (no standard name needed) |
| module | size 2 | an implementation unit built, versioned and imported as one (crate, JPMS module, Go module, workspace package); it may span layers; each function has exactly one home module; Java package, Rust `mod`, Go package and file sit inside it and are not levels; only exported functions are visible; a module that 2+ projects import may be published as its own package (a release choice, not a level) | is it built, versioned and imported as one? | leaf or its parent | module (no standard name needed) |
| component | size 3 | one user touchpoint for one flow step (screen part, one CLI command); composes modules across layers | does the user see or run it? | integration row | atomic design molecule or organism (`atomic-design`) |
| service | size 4 | a separately run and deployed process that owns its data | must it run or deploy on its own? | root (usually one) | service: separately deployed service |
| whole product | root | modules of one deployable | is it one deployment? | root | modular monolith (`modular-monolith`; community term, no official definition) |

The three cut axes and the size levels are separate: a unit has one position on each axis and one size. Source ids refer to `epds/trusted-sources.json`.

Order when writing the WBS: services (root) -> branch 0 shared + one branch per domain -> one child per layer in each domain (each domain x layer x allocation cell classifies functions; the functions are then grouped into implementation-unit modules, each function in exactly one) -> functions as work packages -> one integration row per flow step of the design (the component; its `depends on` lists the modules it composes) -> a module is published as its own package only on re-planning once reuse in 2+ projects is proven. Dependencies point screen -> logic -> data -> external; anything may use shared, shared never uses a domain, domains call each other only through logic contracts. Each unit states its contract (input, output, errors) and receives its dependencies from outside instead of importing another domain; components and larger units have a lifecycle (create -> run -> end) and use injected units at each step. Work without clear domains (a refactor, a game loop) may use layers as the first level; record why.

**Each layer plans at its own scope, before it works** (layers: `docs/ROLES.md` § Delegation layers):

1. The lead writes the top WBS from the approved intake; it is the decomposition the owner approves (`docs/policies/intake-confirmation.md`).
2. Each workstream lead expands its own branch into child rows before dispatching any of them.
3. Each worker confirms its work package, or splits it into child rows, before changing anything.

**Rows added below the approved decomposition.** A workstream lead's or worker's split that stays inside the approved unit's scope and done criteria needs no re-approval: its child rows are parts of that approved unit, not new units; record them in the WBS. A split that adds scope, adds a new deliverable, or changes an owner decision goes back through `docs/policies/intake-confirmation.md` before the touched units continue.

**Proportionate.** TRIVIAL work uses a one-line WBS (`1 | <unit> | <check id> | <status>`, the same line as the one-line intake's done check). Work with no delegation has no workstream lead rows; work done by one agent has lead and worker rows only where the split helps.

**Execution boundary.** A WBS work package is a planning and verification unit, not automatically a separate agent or context. When delegating, record the reason for separation in the existing unit description, together with the input references, allowed change scope, expected output and check id; reuse information already present in the WBS or linked spec. Do not add workstream lead rows or a separate handoff document solely to satisfy this paragraph.

**Scheduling.**

- A unit whose dependencies are not all `done` stays `todo`; it is never started early.
- Run independent units in parallel only within the budget you actually have: usage limits, device and disk limits, and one writer per file. Two units that write the same file are not independent.
- Update `status` when a unit starts (`doing`), stops on a dependency or a failure (`blocked`, with one line why), and finishes (`done` only with its check evidence; a finished unit whose check did not run is `unverified`).
- When a unit is blocked or a correction changes scope, re-plan the affected branch: update its rows, dependencies and order, then continue. Re-confirm through the intake whenever `docs/policies/intake-confirmation.md` § Re-confirmation requires it (recorded in § 3 of `templates/intake.md`) before the touched units continue.

**Schedule.** A function (work package) estimate comes from size reference times (S/M/L) taken as the median of the project's own past `actual` values per size; with no history use a stated default marked `assumption`. Integration rows get their own estimate. Human waits (gate A intent confirmation, gate B design confirmation, release approval) are WBS rows of kind `wait` with an estimate, and are 0 when no human is in the loop. `node <skill dir>/bin/wbs-schedule.mjs [file] [--lanes N]` computes the finish estimate (P50 and P90) and fails on an unknown dependency, a cycle or no table. Re-run after each branch finishes and report estimate vs actual.

**Report.** The final report lists every row of the WBS with its status (a parent's status derived from its children as above) and, for each work package, its check evidence (command and exit code, or the steps of a manual check). A unit that is not `done` is never reported as done. A worker's handoff is its own work package rows in the lean-handoff form (`docs/policies/lean-handoff.md`).

**Why**: Work started before it is broken down gets sized by guesswork, delegated in pieces nobody can check, and run in an order that breaks on a missing prerequisite. Splitting to units one pass can finish and one check can prove makes every piece verifiable, and dependency order plus a live status shows what can run now, what waits, and what is truly finished. Keeping the WBS inside the intake decomposition means one table is approved, delegated and reported, instead of two that drift apart. Re-planning only the affected branch keeps a block or correction from silently invalidating work already done. (Source: the project owner's directive that every layer writes a WBS to the smallest unit before working, with scheduling management on top; work breakdown structures as general project-management practice; restated in EPDS's own words.)

Referenced from: `docs/PROTOCOL.md` § Scope and safety rules — see `docs/policies/README.md` for why these are separate files.
