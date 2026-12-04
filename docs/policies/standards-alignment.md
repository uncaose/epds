# Deliverables are aligned with international standards, never claimed conformant

EPDS deliverables are aligned with, not conformant to, the standards below; never write "conforms to", "compliant" or "certified", and never copy standard text or templates (paywalled, copyrighted) — cite number, edition, title and an own-words summary only.

**Why**: A reader (a client, an auditor, another team) can map each EPDS deliverable to the document they already know from a standard. No standard text was read in full and no certification exists, so a conformance claim in a public repository would be false.

**How**: Use this table to name the standard side of a deliverable.

| EPDS deliverable | standard (latest edition as of the check date) | name in the standard |
|---|---|---|
| intent.md Sources / Why / Done | ISO/IEC/IEEE 29148:2018 | stakeholder requirements specification, acceptance criteria |
| intent.md Intent conditions (standard kind) | ISO/IEC 25010:2023 | product quality characteristics |
| intent.md form and environment rows | ISO 9241-11:2018, ISO/IEC/IEEE 29148:2018 | context of use, operational concept |
| LIFECYCLE Outline | ISO/IEC/IEEE 42010:2022 | architecture description (views) |
| LIFECYCLE Wireframe / Screen design + design confirmation | ISO 9241-210:2019 | human-centred design: produce design solutions, evaluate against requirements |
| WBS | ISO 21511:2018 | work breakdown structure |
| schedule | ISO 21502:2020 | project planning and control |
| test levels + test-condition ids | ISO/IEC/IEEE 29119-1:2022, 29119-3:2021 | test levels, test conditions, traceability, test completion report |
| real-user test | ISO 9241-11:2018, ISO 25062:2025 | effectiveness, efficiency, satisfaction; usability evaluation report (Common Industry Format) |
| GUIDE.md (install, use, operate, recover, remove) | IEC/IEEE 82079-1:2019, ISO/IEC/IEEE 26514:2022 | information for use / information for users |
| whole flow | ISO/IEC/IEEE 12207:2026, ISO/IEC/IEEE 15289:2019 | software life cycle processes; life-cycle information items |

**Edition**: the baseline is the latest published edition of each standard (drafts such as CD or DIS do not count). The editions above were the latest on 2026-12-04; 29148, 15289, 21502 and 21511 are under revision. Before quoting a standard, check its catalogue page and write the edition used and the check date in the deliverable. Pin an older or specific edition only when an Intent condition requires it (for example a contract or regulator names one), with its source.

**Not adopted**:
- The full 29119-3 document set: too heavy; EPDS uses tables and exit codes.
- A test coverage items layer: one test-condition id is enough at this scale.
- Conformance claims: no standard text was read and there is no certification.

Referenced from: `docs/PROTOCOL.md` § Scope and safety rules — see `docs/policies/README.md` for why these are separate files.
