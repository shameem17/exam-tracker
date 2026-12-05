# Progress

Status: `done` = verified working. `written` = code exists, not yet verified.

| Phase | Status |
| --- | --- |
| 0 Architecture | done |
| 1 Foundation and authentication | written, awaiting owner confirmation |
| 2 Design system and layout | written, awaiting verification |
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
| Dependencies installed (package-lock.json committed) | done |
| Type check, build, live security check | awaiting owner confirmation |

## Phase 2 checklist
| Item | Status |
| --- | --- |
| Navigation, breadcrumbs and theme logic | done (unit tests) |
| Sidebar, header, mobile drawer, themes | written; layout previewed with stand-in router, icons and auth |
| Type check, build, run with real libraries | not run |

Toasts and confirmation dialogs arrive with the first feature that needs them (Phase 3).

## Notes
- Unit tests use Node's built-in test runner (via tsx) instead of Vitest.
- No local Firestore cache yet; it arrives with the first stored data (Phase 3), cleared on logout.
- Track IDs `bcs` and `cse` are listed in the rules; adding a track means updating the rules.
