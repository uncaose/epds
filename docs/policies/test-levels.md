# Six test levels, each tied to a design artifact

Every test names its unit, the reference artifact it is compared against, its judge and its time, and one test-condition id traces from design to real users; a level that does not apply is dropped with a one-line reason, never silently.

| Level | Unit tested | Reference (compared against) | Judge | When |
|---|---|---|---|---|
| 1 unit | functions, modules | example table x -> y, module contract | machine | when the unit is written, seen to fail first |
| 2 screen | components with a screen | Wireframe layout + Screen design colour, type, spacing | machine screenshot compare and measurement + independent scorer | component done |
| 3 app | the running artifact / service | form and environment axes from intent B (device, OS, offline, ...) | machine on a real device or simulator | after assembly |
| 4 E2E | whole flow, integration rows | Outline state transitions and LIFECYCLE rows | machine, exit code | after a flow is assembled |
| 5 acceptance | product | every Done line + one confirmation line for the Intent conditions | machine for Done, one human line for Intent conditions | completion |
| 6 real-user | product | Why + Intent conditions (the standard) | real users | before release with a few users, or observation after release |

**Tracing rule**: define test-condition ids (`T<n>`) once at design time (`templates/LIFECYCLE.md` § Test conditions, from the Outline rows), and have every level reuse the same id (`T3.u`, `T3.s`, ...). Acceptance lists which `T` ids each Done line covers.

```
T3 "an expense saved survives restart"
  -> 1 unit: saveExpense() example table              T3.u
  -> 2 screen: list screen after save = Screen design item 3   T3.s
  -> 4 E2E: LIFECYCLE row "after the end"             T3
  -> 5 acceptance: Done line D2 (covers T3) -> [Acceptance]
  -> 6 real-user: "does the record make you feel safe?" (Intent condition)
```

**Real-user procedure**: give 3-5 tasks taken from the Done lines to real users and record effectiveness (task success), where they got stuck, efficiency (time taken) and satisfaction (one question after each task or session, e.g. a 1-5 rating plus the one quote), following ISO 9241-11:2018. Use 3-5 users before release, or post-release metrics. Stuck points become intent re-open candidates (refine the delta, then confirm); numbers go to the observe step. With no users available, report `Unverified: real-user test (no users)`; never skip silently.

**Proportion**: the mode (low/medium/high) changes only the depth of levels 1, 4 and 5. Levels 2 and 3 apply whenever there is a screen or a form, regardless of mode. Level 6 applies only to released products. Choosing and dropping checks still follows `choose-checks-by-risk-and-oracle.md`; a dropped level gets a one-line reason.

**Related** (not repeated here): `docs/verification-methods.md`, `docs/policies/choose-checks-by-risk-and-oracle.md`, `docs/policies/state-flow-and-visual-baselines.md`, `docs/policies/visual-quality-layers.md`, `docs/policies/verify-resolved-artifact.md`, `docs/policies/test-first.md`.

Referenced from: `docs/PROTOCOL.md` — see `docs/policies/README.md` for why these are separate files.
