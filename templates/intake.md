# Intake: [work title]

Doc: [INT-000] r1 · prev: - · next: [id or -]

Saved as `intent.md` (the step is still called intake).

Rules, sequence, no-human case: `docs/policies/intake-confirmation.md`. Sequence: section 1 approved -> section 2 approved (may be the same reply) -> build. Silence is not approval.

Status: draft
Allowed: `draft` | `shown` | `intake approved by <owner> on <YYYY-MM-DD>` | `decomposition approved by <owner> on <YYYY-MM-DD>` | `UNCONFIRMED (no human)` | `re-opened by correction on <date>`. Before build: `node <skill dir>/bin/intake-check.mjs intent.md` exits 0 (catches honest omissions, not forgery).

## 0. TRIVIAL one-line intake

`Purpose: <one line> | Done check: <command or observable result>`. Shown before acting (or with the result if the class is pre-approved: `<owner>, <date>, <where>`).

## 1. Intake block (the agent drafts every cell from evidence)

Cells left as `<...>` or empty fail the check. `N/A: <reason>` is valid; N/A without a reason is not.

### 0. Sources (required)

Raw inputs, one row each, never edited afterwards: interview lines, comments, text, image paths (an image gets a one-line text description). Later sections cite them as S<n>.

| # | raw input |
|---|---|
| S1 | <raw input> |

### A. Why chain (required; Why = these rows, Done = the metric table + the stage done checks)

| field | value |
|---|---|
| need | <why now; what if not done> |
| start | <current state, a number or artifact> |
| purpose | <final purpose> |
| goal | <what is true at the end; outcome, not method> |
| success/kill | <SUCCESS: date, result / KILL: condition> |
| preserve | <what must not change, or N/A: reason> |

| metric | current | target | deadline | how measured | done check (oracle outside the author) |
|---|---|---|---|---|---|
| <one row per metric> | <value> | <value> | <date> | <method> | <command, or two people judge the same> |

### B. Decision axes (required rows: form and infrastructure; add others only when open, blocked or they change the build)

Axes: target, organization, end-state, form, infrastructure, ai-model, promotion, feedback, operation, resources, start. Add a row for service infra, public release feedback, AI model, money or time cap, or any axis still open. Rows kept are checked. Infrastructure examples: network-first, local-first, offline, data on device / server / synced; class may be `optional` with source `assumption: <evidence>`.

| group | axis | value | class (required / optional / N/A) | source (owner / assumption: <evidence>) | state (decided / open / blocked) |
|---|---|---|---|---|---|
| <group> | form | <web page, app, CLI, game or no screen> | <class> | <source> | <state> |
| <group> | infrastructure | <network-first, local-first, offline, data on device, server or synced> | <class> | <source> | <state> |

### C. Stages (required; one stage finishes in one pass)

| stage | goal (part of the final goal) | done check | resources (time, money) | end state | condition to go on |
|---|---|---|---|---|---|
| 1 | <usable alone> | <check> | <time, money> | <end state> | <condition> |

### D. Blocking (a hit marks the row `blocked`; blocked rows are not built)

- Vague: two readings, adjective without a number, undefined term, who/where/when missing.
- Abstract: metric, current, target or deadline missing; no way to check; method instead of outcome.
- Infeasible: no end owner, not estimable, over resources, hidden assumption, no access, rules or terms. Offer: lower the goal, add resources, short spike, drop it.
- Found during build: never substitute; re-open this intake.

### E. Intent conditions (required; one row per condition that is neither Why nor a Done check)

| kind (priority / method / boundary / standard) | condition | source (S<n> quote or assumption) | handling (covered / adds / replaces / unavailable -> fallback / conflict) |
|---|---|---|---|
| <kind> | <condition> | <S1 quote or assumption: evidence> | <covered, adds, replaces, unavailable or conflict> |

### F. Screen design (required; the owner chooses, the agent recommends)

| question | answer | recommended because |
|---|---|---|
| make | <make or skip> | <reason> |
| progress | <stepwise or all at once> | <reason> |
| format | <md + html, html only or md only> | <reason; asked in the first question; no human = md + html> |

## 2. Decomposition = RTM + WBS schedule (proposed after section 1, approved before build)

Kinds: <list> · axes: <list> · output: <one file / one per kind>. Layers: `docs/ROLES.md`. Units: `templates/feature-spec.md`, `templates/LIFECYCLE.md`. Verify methods: `docs/policies/choose-checks-by-risk-and-oracle.md`. Two tables (columns and rules: `docs/policies/wbs-first-planning.md`): 2a is the requirements traceability matrix (RTM), one row per trace path requirement -> domain -> layer -> allocation -> module -> function; 2b is the WBS schedule on the side axis. Split to the smallest unit; start a unit only when its `depends on` ids are `done`. TRIVIAL: one row in 2b, no 2a.

### 2a. Requirements traceability matrix (RTM)

| requirement | name | domain | layer | allocation | module | function | status | work_package | stage | worker_branch | done_check | receipt |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| <REQ-001> | <short requirement name> | <domain> | <layer> | <allocation> | <module> | <function id> | <done/retired/missing/other = unfinished> | <optional> | <stage> | <worker branch> | <optional> | <sha:path on done and retired rows> |

### 2b. WBS schedule (side axis)

| id | parent | unit | kind | req | owner of the decision | depends on | size | estimate (P50/P90 min) | tier | wait reason | verify condition | status | actual (min) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| <1.2.3> | <1.2> | <one verifiable change> | <kind> | <REQ-001> | <owner> | <ids or -> | <S/M/L> | <P50/P90 or one number> | <cheap/mid/top> | <empty if running> | <check id> <method>: <command + exit code> | <todo/doing/blocked/done/unverified> | <minutes when done> |

## 3. Corrections

Each re-opens this intake: re-show changed items plus purpose and done criteria; re-confirm before touched units continue.

| date | changed items | units touched | re-confirmed by |
|---|---|---|---|
| <date> | <items> | <units> | <owner reply> |
