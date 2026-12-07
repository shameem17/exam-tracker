# Progress

Status: `done` = verified working. `written` = code exists, not yet verified.

| Phase | Status |
| --- | --- |
| 0 Architecture | done |
| 1 Foundation and authentication | released by owner |
| 2 Design system and layout | released by owner (v0.2.0) |
| 3 Subjects and topics | released by owner |
| 4 Exam defaults | released by owner |
| 5 Exam entry | released by owner |
| 6 History and reports | released by owner |
| 7 Dashboards and analytics | released by owner |
| 8 Visualizations | released by owner |
| 9 Weakness analysis | released by owner |
| 10 Goals | released by owner |
| 11 Backup and restore | written, awaiting verification |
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

## Phase 3 checklist
| Item | Status |
| --- | --- |
| Names, ordering, stored-record validation, BCS preset | done (unit tests) |
| Subjects & Topics page, dialogs, toasts | written; clicked through with an in-memory stand-in for Firestore |
| Firestore reads and writes, delete-in-use check | written, not run |
| New security rules and rules tests | written, not run |

## Phase 4 checklist
| Item | Status |
| --- | --- |
| Starting values, input parsing, warnings, keep-what-you-typed rules | done (unit tests) |
| Exam defaults in Settings | written; clicked through with an in-memory stand-in for Firestore |
| Real Firestore save/reset, new security rules | written, not run |
| Applying defaults to new exams | arrives with the exam form (Phase 5) |

Unsaved defaults warn on reload or tab close, not when switching pages inside the app.

## Phase 5 checklist
| Item | Status |
| --- | --- |
| Calculations, exam validation, form rules | done (unit tests) |
| Entry form, draft keeping, review and save | written; clicked through with stand-in database, router and icons |
| Firestore write against real rules | not run |
| Type check of the whole app, build | not run |

Editing and deleting saved exams belong to Phase 6.

## Phase 6 checklist
| Item | Status |
| --- | --- |
| Filtering, sorting, paging, report figures, edit round trip, export | done (unit tests) |
| History, report, edit, delete, JSON export screens | written; clicked through with stand-in database, router and icons |
| Edit transaction and delete against real Firestore | not run |
| Type check of the whole app, build | not run |

## Phase 7 checklist
| Item | Status |
| --- | --- |
| Scoped, weighted statistics, change detection, rankings, insights | done (unit tests) |
| Dashboard, BCS/CSE, Analytics, Subject pages with topics | written; clicked through with stand-in database, router and icons; figures cross-checked against an independent calculation |
| Real data on your machine, type check, build | not run |

Trend lines are plain SVG for now. Recharts charts and the heatmap are Phase 8; the dedicated Weakness page is Phase 9.

## Phase 8 checklist
| Item | Status |
| --- | --- |
| Data for all charts and the heatmap (daily aggregates, monthly, categories) | done (unit tests) |
| Heatmap, "view as table" fallbacks, page placement | written; clicked through with stand-in database and router |
| The seven Recharts charts themselves | written, NOT rendered by me (Recharts is not installed in my environment); check on your machine |
| Type check against Recharts types, build | not run |

Dashboard shows the trend line and answer donut; track and analytics pages show all charts and the heatmap.

## Phase 9 checklist
| Item | Status |
| --- | --- |
| Weakness rules (low, declining, skips, inconsistent, stale note) in `src/domain/analytics/weakness.ts` | done (unit tests, boundary cases) |
| Thresholds in `src/config/analytics.ts`, none in components | done |
| Weakness page, sidebar entry, link from Analytics | written; clicked through with stand-in database and router |
| Items with too little data are listed apart, never flagged | done (tested) |
| Type check of the new page, build, real Firestore | not run |

## Phase 10 checklist
| Item | Status |
| --- | --- |
| Goal model and validation (`src/domain/models/goal.ts`) | done (unit tests) |
| Progress per week or month, last 4 periods, by track, category, subject or topic (`src/domain/goals.ts`) | done (unit tests, week and month edges) |
| Goals page: add, edit, pause, delete with confirmation | written; clicked through with stand-in database and router |
| Firestore rules for `goals` (field and value validation, createdAt locked) | written, emulator test added, NOT run (needs Java and firebase-tools) |
| Type check, build, real Firestore | not run |

## Phase 11 checklist
| Item | Status |
| --- | --- |
| Full JSON backup (exams, subjects, topics, defaults, goals) | done (unit tests, round trip) |
| CSV export: exams, subject results, topic results (formula-safe, Excel-friendly) | done (unit tests) |
| Restore: whole file validated first, nothing stored if anything is invalid | done (unit tests) |
| Restore modes: add missing only (default) or replace; never deletes; createdAt kept; locked fields skipped | done (unit tests) |
| Backup status and reminder (never, current, changed since; restored exams noticed) | done (unit tests) |
| Backup page and dashboard reminder | written; clicked through with stand-in database and router |
| Firestore rules for `settings/backup` (the one settings record) | written, emulator test added, NOT run |
| Type check, build, real Firestore, a restore larger than one batch | not run |
| Offline cache cleared on logout | not needed: the app uses an in-memory cache, so nothing is stored on the device |

## Schema changes
- Phase 8: none.
- Phase 9: none.
- Phase 10: new `goals` collection with its own validation rules. Nothing existing changes, but you must run `npm run deploy:rules` or saving a goal is refused.
- Phase 11: new `settings/backup` record (date of last backup file, exam count, exam ids). The blanket rule on `settings` is replaced by validation for that one record. Run `npm run deploy:rules`. No existing data changes.
- Phase 7: none.
- Phase 6: none.
- Phase 5: first writes to `exams` (schemaVersion 1, raw inputs only; marks, accuracy and skipped are calculated on read). No migration.
- Phase 4: `examDefaults/{track}_{category}` holds five optional numbers. A saved record replaces the starting values.
- Phase 3: exams gain `subjectIds` and `topicIds` (flat lists, used to block deleting used items). No exams existed, so no migration.
- Tracks are fixed in `src/config/tracks.ts`; no `preparationTracks` documents are written.
- The offline cache (cleared on logout) moves to Phase 7, when analytics reads many exams.

## Notes
- Unit tests use Node's built-in test runner (via tsx) instead of Vitest.
- Track IDs `bcs` and `cse` are listed in the rules; adding a track means updating the rules.
