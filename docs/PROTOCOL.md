# EPDS protocol detail (moved out of SKILL.md, v3)

Commands, evidence-first protocol, work router, policy index, and Final report format. SKILL.md links here.

## Trigger and routing

Commands: `docs/COMMANDS.md`. If the user does not name a command, infer one from intent; do not require the user to memorize commands.

## Evidence-first protocol

Before asking questions or recommending a direction, investigate in this order where available:

1. Project artifacts: `README.md`, `PRODUCT.md`, `PROJECT-STATE.md`, `METRICS.md`, `AGENTS.md`, `CLAUDE.md`, build manifests, specs, decisions, docs, templates, tests, evals, tools, CI, issues, TODOs, recent commits, deployment notes, analytics, logs, feedback.
2. Conversation context and user-provided artifacts.
3. Current code, test results, CI, deployment state, metrics, support issues, user research, retrospectives.

   Report a gate that returns UNMEASURED as `environment`, `censored` or `corrupted` (definitions: `docs/COMMANDS.md` `/epds-status`; ranked in `bin/status.mjs`); a bare "UNMEASURED" is incomplete.

   Failure collection (`BLOCKED_BY_DEP`, `TAINTED_BY_DEP`) and documentation-only changes (`DOC_UPDATE`): [policy](docs/policies/verify-resolved-artifact.md).

4. Trusted public sources only when internal evidence lacks a material fact. Prefer official docs, official policies, original repositories, standards, release notes. When a row accepts a value from the user, confirm the full set of valid values for that field from a public source first. Trusted public sources list = `epds/trusted-sources.json` (if present, search and cite it first; if absent, fall back to the general rule above).
5. Separate facts, interpretation, assumptions, and owner decisions.

   End-reason distribution of a simulation, replay or drop-log: `docs/EPDS.md` (End-reason distribution).
6. Ask only owner-only decisions: priority, budget, time limit, risk tolerance, private constraints, available users, tradeoffs.
7. Ask no more than five questions. Each question must change the next action or decision.

Never use weaker evidence (community anecdotes, general model inference) to overrule stronger project evidence without explicitly explaining the conflict.

## Delivery state model

Assess two tracks independently: `Product/business: DIRECTION → PROBLEM → HYPOTHESIS → EXPERIMENT → OBSERVE → RETRO` and `Technical/delivery: SPEC → BUILD → VERIFY → RELEASE`. The next action is determined by the weakest relevant gate, not code volume or document volume.

## Work router

Classify every request before implementation as `TRIVIAL`, `FEATURE`, `EXPLORATORY`, `STRATEGIC`, `SENSITIVE`, `RELEASE` or `GROWTH`; approval gates and required artifacts per class: `templates/WORK-ROUTER.md`.

An `EXPLORATORY` "how does X work" request gets a file/call-path walkthrough, not narrative prose alone; a "teach me this" request adds the evidence-sourced rationale, in one Final report.

## Scope and safety rules

One line per rule: its title and link; the rule sentence is line 3 of each file. Read `docs/policies/` for the full rule text, its rationale, and cross-references.

- Approval before implementation: [docs/policies/approval-before-implementation.md](docs/policies/approval-before-implementation.md)
- Intake shown and approved before building; rule precedence: [docs/policies/intake-confirmation.md](docs/policies/intake-confirmation.md)
- Plan with a WBS first, at every layer: [docs/policies/wbs-first-planning.md](docs/policies/wbs-first-planning.md)
- Each project defines its own terms: [docs/policies/project-terms.md](docs/policies/project-terms.md)
- Scope discipline: [docs/policies/scope-discipline.md](docs/policies/scope-discipline.md)
- Smallest reversible change: [docs/policies/smallest-reversible-change.md](docs/policies/smallest-reversible-change.md)
- Untrusted external input: [docs/policies/untrusted-external-input.md](docs/policies/untrusted-external-input.md)
- Secrets and PII: [docs/policies/secrets-and-pii.md](docs/policies/secrets-and-pii.md)
- Irreversible actions need confirmation: [docs/policies/irreversible-actions-confirmation.md](docs/policies/irreversible-actions-confirmation.md)
- Evidence before completion claims: [docs/policies/evidence-before-completion-claims.md](docs/policies/evidence-before-completion-claims.md)
- Tests are not weakened to pass: [docs/policies/tests-not-weakened.md](docs/policies/tests-not-weakened.md)
- Write the failing test first: [docs/policies/test-first.md](docs/policies/test-first.md)
- Six test levels: [docs/policies/test-levels.md](docs/policies/test-levels.md)
- Default deliverables and document ids: [docs/policies/default-deliverables.md](docs/policies/default-deliverables.md)
- Standards alignment: [docs/policies/standards-alignment.md](docs/policies/standards-alignment.md)
- Fix root causes, not symptoms: [docs/policies/root-cause-not-symptom.md](docs/policies/root-cause-not-symptom.md)
- Attack the premise after repeated failure: [docs/policies/premise-review-after-repeated-failure.md](docs/policies/premise-review-after-repeated-failure.md)
- Make repeated mistakes impossible: [docs/policies/make-repeated-mistakes-impossible.md](docs/policies/make-repeated-mistakes-impossible.md)
- Formal verification where tests cannot reach: [docs/policies/formal-verification-for-untestable-promises.md](docs/policies/formal-verification-for-untestable-promises.md)
- Every check is seen to fail once: [docs/policies/every-check-seen-to-fail.md](docs/policies/every-check-seen-to-fail.md)
- Model multi-step flows; baseline the UI before changing it: [docs/policies/state-flow-and-visual-baselines.md](docs/policies/state-flow-and-visual-baselines.md)
- Check visual quality in layers: [docs/policies/visual-quality-layers.md](docs/policies/visual-quality-layers.md)
- Choose the check by the oracle you have: [docs/policies/choose-checks-by-risk-and-oracle.md](docs/policies/choose-checks-by-risk-and-oracle.md)
- Vet a measurement before acting on it: [docs/policies/vet-measurements.md](docs/policies/vet-measurements.md)
- Evaluate blind, change one thing at a time, quarantine flaky checks: [docs/policies/honest-evaluation.md](docs/policies/honest-evaluation.md)
- Re-verify stored knowledge: [docs/policies/reverify-stored-knowledge.md](docs/policies/reverify-stored-knowledge.md)
- Test behavior, not implementation: [docs/policies/test-behavior-not-implementation.md](docs/policies/test-behavior-not-implementation.md)
- Verify the artifact that actually runs: [docs/policies/verify-resolved-artifact.md](docs/policies/verify-resolved-artifact.md)
- Lean handoff and report: [docs/policies/lean-handoff.md](docs/policies/lean-handoff.md)
- Code references the specification: [docs/policies/code-references-spec.md](docs/policies/code-references-spec.md)
- Security review before release: [docs/policies/security-review-before-release.md](docs/policies/security-review-before-release.md)
- Spend usage in proportion to the work: [docs/policies/usage-economy.md](docs/policies/usage-economy.md)
- Keep instruction files short, plain, and audited: [docs/policies/instruction-file-hygiene.md](docs/policies/instruction-file-hygiene.md)
- Contain what the agent executes: [docs/policies/contain-execution.md](docs/policies/contain-execution.md)

## Final report

At the end of any EPDS task, report every block, ending with `[Plain language]`:

```text
[Classification and goal]
[Evidence used] Facts / Interpretation / Assumptions / External research
[Work completed] Changed / Not changed
[Verification] Tests/tools run / Results / Unverified items
  Security: <runtime security hook result | scanner diff command + exit code | none available>
[Acceptance] N of M acceptance checks executed and passed (list each check with its exit code; for a manual check, the steps taken and what was observed); Assumptions made in place of unanswered questions, and defaults, thresholds or requirement readings the agent chose without asking
[Risks and next step] Remaining risks / Recommended next action / PROJECT-STATE update needed
[Plain language] One line, no jargon: what happened and what it means for the reader
```

Every report, plan, spec, brief and guide opens with one `Position:` line with a `(Now)` marker; `bin/report-check.mjs <report.md>` also enforces `exit N` on every executed command row and a `file:line` (or turn/log id) locator on every Fact under `[Evidence used]`, and `epds template-check <file> --require-line 'Position:' --since <date>` grandfathers older documents. Use the EPDS stages by default; a planning or persona document sits at problem or hypothesis; a process document uses its own steps. A usage, operations or recovery guide also carries a structure map and a 1..n step progress bar marking the current step; public documents carry no detailed code-structure diagrams.

By default, a report handed to another agent is only the `[Acceptance]` table plus the one-line `[Plain language]`; the other blocks appear only for what changed.

The report header records the executing model's alias and its reasoning effort (`reasoning_effort`, when the runtime exposes one) as a self-report, never optional; `epds/models.json` (`epds models detect --write`, `epds models set <role> <id> --effort <value>`) is supplementary corroboration only: it shows which tools or keys were reachable and which effort was configured, not what actually executed, and never replaces the self-report.

Per-command behavior (`setup`, `status`, `audit`, `upgrade`, `reference`, `discover`, `decide`, `experiment`, `spec`, `build`, `verify`, `release`, `observe`, `retro`) is defined in `docs/COMMANDS.md` and the `adapters/claude-code/commands/` slash-command files.
