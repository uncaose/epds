# Document ledger

Position: [direction -> ... (Now) -> ...]
Doc: IDX-001 r1 · prev: - · next: -

Rules: `docs/policies/default-deliverables.md` (Document ids). Issue ids with `node <skill dir>/bin/doc-id.mjs new <KIND> <file>`; `node <skill dir>/bin/doc-id.mjs check` traces them. Superseded documents stay, with status superseded and next = the replacing id. An md/html pair shares one id (list both files in the file cell, comma separated).

## Legend

| code | kind |
|---|---|
| INT | intent |
| LIF | LIFECYCLE |
| CNF | design confirmation |
| WBS | decomposition and schedule |
| SPC | spec |
| TST | test report |
| GUI | user guide |
| INS | install |
| USE | use |
| OPR | operate |
| RCV | recover |
| RMV | remove |
| STD | standard-format document |
| REL | release |
| RET | retro |
| RPT | other report |
| IDX | the ledger itself |

## Ledger

| id | rev | title | file | stage | prev | next | status | date |
|---|---|---|---|---|---|---|---|---|
| IDX-001 | 1 | Document ledger | DOCS.md | any | - | - | confirmed | [YYYY-MM-DD] |
