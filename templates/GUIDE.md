# [Product] guide

Position: [direction -> ... -> release (Now) -> observe -> retro]
Doc: [GUI-000] r1 · prev: [id or -] · next: [id or -]

Rules: `docs/policies/default-deliverables.md`. A section that does not apply is exactly `SKIPPED (<reason>)`. A section over about one page moves to its own file (`INSTALL.md`, ...) and is linked here. Delete this paragraph when done.

## Overview

[2-4 lines: for whom, what, what is true when done.]

```mermaid
flowchart LR
  I[1 Install] --> U[2 Use] --> O[3 Operate] --> R[4 Recover] --> X[5 Remove]
```

This guide is at: [section, (Now)].

## 1. Install

<what you need, install steps, one command that proves it worked; "nothing to install" if none>

## 2. Use

<first run, the main tasks from Done, common mistakes and how to undo them>

## 3. Operate

<keep it running, watch it, update it, back it up; or SKIPPED (no running service: <form>)>

## 4. Recover

<symptom -> cause -> action table, restore from backup, roll back; at least "reinstall">

## 5. Remove

<removal order, where data and settings stay, keep or delete choice>
