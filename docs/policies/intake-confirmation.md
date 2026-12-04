# Intake shown and approved before building

Before building, fill the intake (who, what, when, where, why, how, and done criteria) from evidence, show it to the owner and get explicit approval, then get the proposed decomposition approved before building; re-show and re-confirm the changed items plus purpose and done criteria on every mid-course correction or direction change, and show TRIVIAL work as a one-line intake.

**Sequence** (same order in `templates/intake.md`): (1) the agent fills the intake from evidence and shows it as one block; the owner approves it explicitly. (2) The agent proposes the decomposition; the owner approves it (steps 1 and 2 may share one reply). (3) Build only approved units; child rows inside an approved unit's scope and done criteria belong to it (`docs/policies/wbs-first-planning.md`). Silence is not approval.

**Defaults.** Section B (decision axes) always has a `form` and an `infrastructure` row; add other rows only when that axis is open, blocked or changes the build; rows present are checked. Rows classed `required` and rows `blocked` are never defaulted: the owner decides them. `optional` rows and rows marked `assumption` keep a stated default with its evidence. `node <skill dir>/bin/intake-check.mjs intent.md` must exit 0 before building; it catches honest omissions, not forgery. Known gaps (review by eye): `N/A` in a stage or TRIVIAL done check, and an unfilled `<...>` value on a decided optional axis still pass.

**Precedence.** Safety and security rules > owner-confirmed Intent conditions (`intent.md` section E) > project rules (AGENTS.md etc.) > EPDS default steps.

**No human available.** Record the intake as `UNCONFIRMED`, never approved. Units behind a required or blocked row are not built; other units continue only where the work router allows without owner approval. Show it first when a human returns.

**Re-confirmation.** A correction or direction change re-opens the intake: re-show the changed items plus purpose and done criteria, name the touched units, and get approval again before they continue. A problem found during build is a re-opening, never a silent substitution.

**Decomposition.** Kinds (for example PRD, spec, plan, design, security, test, proof, verify conditions) and axes (for example domain, layer, module, shared, auth, infra, security, design system) are open examples; the agent picks the set for the project's size and shows it. Output is one file with sections or one file per kind or axis. Each unit gets a delegation layer (`docs/ROLES.md` § Delegation layers), a decision owner and a verify condition, reusing `templates/feature-spec.md` and `templates/LIFECYCLE.md` by link.

**TRIVIAL work** (`templates/WORK-ROUTER.md`) shows a one-line intake (purpose + done check) before acting. The owner may pre-approve the class once (record who, date, where). Everything else uses the full block.

**Flow.** The intake is written to `intent.md` (the step is still called intake). Raw sources (section 0) -> refine every line -> confirm with the owner (gate A: one question call that also carries the split and the F choices) -> split into Why / Done / Intent conditions. One line goes to one place: checkable -> Done, reason -> Why, the rest -> Intent conditions (section E). Every refined line cites a source (S<n>) or is marked assumption. New input or a correction: refine the delta, re-confirm, re-split.

**Interview.** Ask only what only the owner can give: why, done, and costly-to-reverse environment (form, network-first or local-first, data location, public channel). Offer candidate answers with a recommendation, never blank questions. Clarity tests: why = one sentence that rules out one plausible alternative, at most 2 levels deep; done = runnable or observable without asking the author again, with at least one failure example; numbers get current / target / deadline. Ask again only for items failing a test, at most 2 rounds. Cheap choices (framework, styling) default from evidence (repo, past projects, the common choice) as assumption. When asking for Intent conditions of kind `standard`, offer the ISO/IEC 25010:2023 product quality characteristics as candidates (functional suitability, performance efficiency, compatibility, interaction capability, reliability, security, maintainability, flexibility, safety); the owner picks the ones that matter and the rest are not asked. No human: the most reversible default (runs locally, no accounts, no public release), `UNCONFIRMED`.

**User methods.** A method, tool or skill the owner names becomes an Intent condition with handling `covered`, `adds`, `replaces`, `unavailable -> fallback` or `conflict`. Replacing a step never removes its Done check. Install only from a trusted source with approval. Conflicts show in the confirmation as one line. An addition recurring in 2 or more projects becomes an `/epds-upgrade` draft.

**Design cycle.** After gate A build Outline -> Wireframe -> Screen design (per F; `templates/LIFECYCLE.md`). Self-review against Why, Done, Intent conditions and test-condition coverage. Gate B asks "Does this design fit the confirmed intent and direction?" with a mapping table (which Why / Done / condition is reflected where). Answer `fits` -> WBS; `partly off (items)` -> fix only those items, gate B again; `wrong direction` -> redo from Outline. More than 3 fix rounds -> re-confirm the intent (gate A). No human: recommended F answers, all at once, gate B `UNCONFIRMED`.

**Lenses.** The gate A confirmation carries two more lines: "Blindspots: up to 3 risks the owner did not ask about" and "Strongest case against the recommendation: 1 line". The gate B confirmation carries "Strongest case against this design: 1 line". Harsh review is already the critic's job and plain words are already required; a 10x option (a much larger alternative) is offered only when the owner asks. These are slots to fill, not checker rules.

**The shown intake is the restatement** of the owner's goal in the agent's own words; a wrong reading shows before building.

**Why**: Only the owner can say why the work exists and what counts as done; the rest is from evidence. One showing costs one reply instead of many questions; a correction changes the premise of split work, so it is confirmed again.

Referenced from: `docs/PROTOCOL.md` § Scope and safety rules; see `docs/policies/README.md`.
