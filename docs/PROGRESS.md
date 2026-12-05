# Progress

Status: `done` = verified working. `written` = code exists, not yet verified.

| Phase | Status |
| --- | --- |
| 0 Architecture | done |
| 1 Foundation and authentication | written, awaiting verification |
| 2 Design system and layout | not started |
| 3 Subjects and topics | not started |
| 4 Exam defaults | not started |
| 5 Exam entry | not started |
| 6 History and reports | not started |
| 7 Dashboards and analytics | not started |
| 8 Visualizations | not started |
| 9 Weakness analysis | not started |
| 10 Goals | not started |
| 11 Backup and restore | not started |
| 12 Final QA | not started |

## Phase 1 checklist
| Item | Status |
| --- | --- |
| Auth state, route decisions, redirect safety, error messages | done (unit tests) |
| Environment reading and rules builder | done (unit tests) |
| Firebase initialisation, login, logout, persistence | written |
| Protected routes, loading and unauthorized screens | written |
| Firestore rules and emulator tests | written |
| Install, type check, build | not run |

## Notes
- Unit tests use Node's built-in test runner (via tsx) instead of Vitest.
- No local Firestore cache yet; it arrives with the first stored data (Phase 3), cleared on logout.
- Track IDs `bcs` and `cse` are listed in the rules; adding a track means updating the rules.
