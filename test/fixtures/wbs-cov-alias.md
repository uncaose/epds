| slice_id | blocks | plan_stage | lane | status |
|---|---|---|---|---|
| S1 | 1.1 | | | ok |
| S2 | 1.2 | | | ok |
| S3 | | P2 | lane-a | MISSING |

| id | parent | kind | axis | depends on | estimate (P50/P90 min) |
|---|---|---|---|---|---|
| 1 | | root | | - | |
| 1.1 | 1 | code | shared | - | 10/20 |
| 1.2 | 1 | code | domain | 1.1 | 10/20 |
