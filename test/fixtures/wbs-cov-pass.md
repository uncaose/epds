| id | name | status | stage | worker_branch |
|---|---|---|---|---|
| REQ-1 | a | ok | | |
| REQ-2 | b | ok | | |

| id | parent | kind | axis | depends on | estimate (P50/P90 min) | req |
|---|---|---|---|---|---|---|
| 1 | | root | | - | | |
| 1.1 | 1 | code | shared | - | 10/20 | REQ-1,REQ-2 |
| 1.2 | 1 | code | domain | 1.1 | 10/20 | REQ-2 |
