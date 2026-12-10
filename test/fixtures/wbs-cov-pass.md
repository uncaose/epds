| requirement | name | status | stage | worker_branch |
|---|---|---|---|---|
| REQ-001 | a | ok | | |
| REQ-002 | b | ok | | |

| id | parent | kind | allocation | domain | depends on | estimate (P50/P90 min) | req |
|---|---|---|---|---|---|---|---|
| 1 |  | root |  |  | - |  |  |
| 1.1 | 1 | code | shared |  | - | 10/20 | REQ-001,REQ-002 |
| 1.2 | 1 | code | core | expense | 1.1 | 10/20 | REQ-002 |
