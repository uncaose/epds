# LIFECYCLE

Doc: [LIF-000] r1 · prev: [id or -] · next: [id or -]

## 1. Outline

Structure: <lines, one per part of the product>. Simple order: first visit -> events -> end -> mistake and way back.

Pick the one thing the request is really about. Walk it through its whole life, one row per state or event: first visit (empty) -> each event -> end -> after the end (return visit, next cycle) -> a mistake and the way back. Fill every cell. Delete this paragraph and the Example section when done. Gate: `node <skill dir>/bin/check.mjs LIFECYCLE.md` (exit 1 while any cell is empty, has no exit code, or records a non-zero one). Rows are re-run, not just read: a `check.mjs [<html>] <checks>.json` command is executed again by the gate (a missing json or a failing re-run fails the row); rows it cannot re-run are counted as "N rows not re-run".

| state | what the user sees and can do | works check | common-sense usability & detail check | how executed (command + exit code) |
|---|---|---|---|---|
| first visit, empty | <what is on screen, what can be done> | <check id> <observable action -> result> | <what a normal person expects here, in one sentence> | <command -> exit code> |
| <event> | <...> | <...> | <...> | <...> |
| end | <...> | <...> | <...> | <...> |
| after the end | <...> | <...> | <...> | <...> |
| mistake / undo | <...> | <...> | <...> | <...> |

A "stays after reopening" row covers state changes too (an item completed, deleted, or skipped), not only saved data. When a request says to show each or every X, check that all of them are visible at the same time, not one selected.

The "works check" cell starts with the check id that the intake's verify condition gives the same check (`docs/policies/choose-checks-by-risk-and-oracle.md` § Traceability); the "how executed" cell stays as SKILL.md defines it for the level.

The detail-check cell answers: would an ordinary person using this state find it obvious what to do, see the result of each action, and find every value, label and message correct and tidy? Is there a way back from a dead end or a wrong entry?

## 2. Wireframe

<fill when intent F `make` = make, else exactly: SKIPPED (no screen: <form>)>

## 3. Screen design

<fill when intent F `make` = make, else exactly: SKIPPED (no screen: <form>)>

## Design confirmations

| round | answer (fits / partly off: items / wrong direction) | date |
|---|---|---|
| <1> | <answer> | <date> |

Each round also shows: Strongest case against this design: <1 line>.

## Test conditions

Define each id once here; every test level reuses it (`docs/policies/test-levels.md`).

| id | condition | from (Done / Why / Intent condition / LIFECYCLE row) | levels |
|---|---|---|---|
| T1 | a saved item is still there after restart | Done D1 | 1 unit, 4 E2E, 5 acceptance |

## Example (delete this section) - a flashcard quiz

| state | what the user sees and can do | works check | common-sense usability & detail check | how executed (command + exit code) |
|---|---|---|---|---|
| first visit, empty | no cards yet; a "front" box, a "back" box, an Add button | C1 type a front and back, press Add, the card is counted | the empty state says "Add your first card"; Enter in the back box adds; boxes clear after adding | `check.mjs c1.json` -> exit 0 |
| quiz in progress | one card front shown; a Show answer button, then Right / Wrong | C2 Show answer reveals the back; Right moves to the next card | progress reads "2 of 5"; the answer is hidden again on the next card; buttons are large enough on a 390px screen | `check.mjs c2.json` -> exit 0 |
| end of the round | a score "4 of 5 right" and a Restart button | C3 after the last card the score matches the answers given | the score is not "4/5/5"; the wrong cards are offered again with "Review wrong ones" | `check.mjs c3.json` -> exit 0 |
| after the end | reload or return the next day; the cards are still there | C4 reload, cards remain, last score is shown | the app opens on the card list, not on a half-finished round with a stale score | `check.mjs c4.json` -> exit 0 |
| mistake / undo | a Delete on each card; an empty or whitespace card is refused | C5 Delete removes the card; empty input adds nothing | a one-line message says why an empty card was refused; a deleted card can be restored by Undo | `check.mjs c5.json` -> exit 0 |
