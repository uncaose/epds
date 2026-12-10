| id | name | status | stage | worker_branch |
|---|---|---|---|---|
| REQ-1 | a | ok | | |
| REQ-2 | b | MISSING | no plan | - |

| id | parent | kind | axis | depends on | estimate (P50/P90 min) | req |
|---|---|---|---|---|---|---|
| 1 | | root | | - | | |
| 1.1 | 1 | code | shared | - | 10/20 | REQ-1 |
