# Setup guide

Menu names in Firebase Console can change slightly over time.

## 1. Firebase project
You already have `study-management-ddca8`. Open https://console.firebase.google.com and select it. Stay on the Spark plan.
(For a new project: Add project, name it, Google Analytics off, then add a Web app and copy its config.)

## 2. Enable Email/Password
Authentication > Get started > Sign-in method > Email/Password > enable the first switch only > Save.

## 3. Create your admin account
Authentication > Users > Add user. Enter your email and a long unique password.

## 4. Copy your UID
In the same Users table, copy the **User UID**.

## 5. Disable public sign-up (do not skip)
Authentication > Settings > User actions:
- Untick **Enable create (sign-up)**.
- Untick **Enable delete**.
- Keep **Email enumeration protection** ticked.

Do this after step 3. If any other users are listed, delete them.

## 6. Create the database
Firestore Database > Create database > Standard edition, database ID `(default)`,
a nearby region (for example `asia-south1`, Mumbai) > **Production mode**.
The region cannot be changed later. If a database already exists, continue to step 8.

## 7. Environment variables
`.env.local` already holds your web config. Paste the UID after `VITE_ADMIN_UID=`.
If the file is missing, copy `.env.example` to `.env.local` and fill every line.
`.env.local` is ignored by Git.

## 8. Deploy the security rules
    npm install -g firebase-tools
    firebase login
    npm run deploy:rules

This replaces the rules currently in your project.

## 9. Verify
    npm test
    npm run test:rules
    npm run check:security     # all lines must say PASS
    npm run typecheck
    npm run dev

Then in the browser:
- [ ] Opening http://localhost:5173/anything while signed out lands on the sign-in page.
- [ ] A wrong password shows "Email or password is incorrect."
- [ ] Your account signs in, and Settings > "Check access" succeeds.
- [ ] Reloading keeps you signed in.
- [ ] Log out returns to sign in, and the Back button does not show the private page.
- [ ] Optional: add a second user in the console and sign in with it: "Access denied". Delete it afterwards.

## 10. Releases
Each phase is built on its own branch. After verifying it:

    git switch main
    git merge --no-ff phase-2 -m "Phase 2: design system and layout"
    git tag v0.2.0

Phase 2 checks:
- [ ] All nine sidebar items open, with matching title and breadcrumb.
- [ ] Light, Dark and System themes work and survive a reload.
- [ ] Narrow window: the menu button opens the drawer; Escape and tapping outside close it.
- [ ] Log out works from the sidebar and the drawer.
- [ ] Settings > Check access succeeds.
- [ ] An unknown address such as /nope shows "Page not found".

## Phase 3 upgrade and checks
    npm install              # adds Zod; commit the updated package-lock.json
    npm test
    npm run test:rules
    npm run deploy:rules     # required: the rules changed
    npm run check:security
    npm run typecheck
    npm run dev

- [ ] BCS is empty until you click the preset or add a subject. CSE has no preset.
- [ ] Add, rename, reorder, disable and delete a subject and a topic; reload and confirm they persist.
- [ ] A duplicate name is refused.
- [ ] Switching BCS/CSE never shows the other track's items.
- [ ] Offline (browser dev tools), a change reports that nothing was saved.

When all pass:

    git switch main
    git merge --no-ff phase-3 -m "Phase 3: subjects and topics"
    git tag v0.3.0
    git push origin main --tags

## Phase 4 upgrade and checks
No new packages.

    npm test
    npm run test:rules
    npm run deploy:rules     # required: the rules changed
    npm run typecheck
    npm run build
    npm run dev

In Settings > Exam defaults:
- [ ] BCS Full Model Test starts with 200 marks and 90 minutes; the others are blank.
- [ ] Save a value, reload, and it is still there. Clear it, save, and it stays blank.
- [ ] Negative marks accepts 0 and 0.25; letters and minus signs are refused.
- [ ] Switching BCS/CSE keeps unsaved typing.
- [ ] Reset returns the starting values after confirmation.

When all pass:

    git switch main
    git merge --no-ff phase-4 -m "Phase 4: exam defaults"
    git tag v0.4.0
    git push origin main --tags

## Phase 5 upgrade and checks
No new packages and no rule changes.

    npm install
    npm test
    npm run typecheck
    npm run build
    npm run dev

Click "Record exam" in the header. Use real exams, or delete test ones afterwards in
Firebase Console > Firestore > exams (in-app delete arrives in Phase 6).

- [ ] A Daily Exam saves; the document appears in Firestore with the numbers you typed.
- [ ] For one real paper, the obtained marks, accuracy and score % match your own calculation.
- [ ] Combined needs two or more subjects; Full Model Test loads all active subjects.
- [ ] Correct + wrong above total questions is refused.
- [ ] Visit another page halfway through and return: your typing is still there.
- [ ] Offline (browser dev tools), Save reports that nothing was saved.
- [ ] A subject used by a saved exam can no longer be deleted, only disabled.

When all pass:

    git switch main
    git merge --no-ff phase-5 -m "Phase 5: exam entry"
    git tag v0.5.0
    git push origin main --tags

## Phase 6 upgrade and checks
No new packages and no rule changes.

    npm install
    npm test
    npm run test:rules
    npm run typecheck
    npm run build
    npm run dev

- [ ] Exam History lists the exams you recorded, with the same score and accuracy as when saved.
- [ ] Search, each filter, sorting and "Back to history" behave as expected.
- [ ] Open a report and compare its figures with your own calculation.
- [ ] Edit an exam, save, and confirm in Firebase Console that `createdAt` did not change.
- [ ] Open Edit in two tabs, save in one: the other refuses to overwrite.
- [ ] Delete a test exam; Cancel keeps it, Delete removes it from Firestore.
- [ ] Export all (JSON) downloads a file containing every exam. Keep it private.
- [ ] Offline, saving an edit or deleting reports that nothing changed.

When all pass:

    git switch main
    git merge --no-ff phase-6 -m "Phase 6: history and reports"
    git tag v0.6.0
    git push origin main --tags

## Phase 7 upgrade and checks
No new packages, rule changes or stored-data changes.

    npm install
    npm test
    npm run typecheck
    npm run build
    npm run dev

- [ ] Dashboard (/) shows one track and one category at a time; switching never adds figures together.
- [ ] For one category, compare exam count, accuracy (correct ÷ attempted) and aggregate score with your own calculation.
- [ ] Average exam score (mean of each exam) differs from aggregate score when papers differ in size; both are labelled.
- [ ] BCS and CSE pages show only their own data; each category card is separate.
- [ ] Analytics > a subject: category switch works; topics appear only where you entered topic data.
- [ ] A date range is compared with the equal period before it; with few exams the page says so instead of guessing.
- [ ] Thresholds you may want to change live in src/config/analytics.ts.

When all pass:

    git switch main
    git merge --no-ff phase-7 -m "Phase 7: dashboards and analytics"
    git tag v0.7.0
    git push origin main --tags

## Phase 8 upgrade and checks
No new packages (Recharts was already a dependency), rule changes or stored-data changes.

    npm install
    npm test
    npm run typecheck
    npm run build
    npm run dev

Open Analytics with some real exams (include one with several subjects and, if you have it, topic data).

- [ ] Line chart: score and accuracy points match each exam's report; hovering shows name and date.
- [ ] Subject, stacked, donut, category, monthly and topic charts draw, in both light and dark theme.
- [ ] "View as table" under every chart shows the same numbers the chart draws.
- [ ] Category chart: a category with no exams shows no bar and "0 exams", not 0%.
- [ ] Monthly chart: a month without exams is a gap, not zero.
- [ ] Heatmap: three measures; gray days are days without data; two exams on one day show one combined value (total over total); clicking a day lists its exams.
- [ ] Phone width: charts fit; the heatmap scrolls sideways inside its card.

When all pass:

    git switch main
    git merge --no-ff phase-8 -m "Phase 8: visualizations"
    git tag v0.8.0
    git push origin main --tags

## Phase 9 upgrade and checks
No new packages, rule changes or stored-data changes.

    npm install
    npm test
    npm run typecheck
    npm run build
    npm run dev

Open **Weakness** in the sidebar with real exams recorded.

- [ ] A subject with accuracy under 60% (3+ exams, 30+ attempted questions) is listed with "Low accuracy" and the same figure you see on Analytics.
- [ ] A strong subject is not listed; the count of judged-but-unflagged subjects is shown.
- [ ] A subject with fewer than 3 exams appears only under "without enough data".
- [ ] Topics appear only where you recorded topic results.
- [ ] Switching track or category changes the list; BCS and CSE are never mixed.
- [ ] Change a limit in `src/config/analytics.ts` (`weakness`) and see the list change.

When all pass:

    git switch main
    git merge --no-ff phase-9 -m "Phase 9: weakness detection"
    git tag v0.9.0
    git push origin main --tags

## Phase 10 upgrade and checks
This phase changes the Firestore rules (the `goals` collection now has strict validation instead of a blanket admin rule). Nothing stored is changed, and there are no new packages.

    npm install
    npm test
    npm run typecheck
    npm run build
    npm run deploy:rules
    npm run check:security
    npm run test:rules        (needs Java 21+ and firebase-tools; includes the new goals test)
    npm run dev

Open **Goals & Targets**.

- [ ] Saving without a target, with 2.5 exams, with 101%, or a subject goal without a subject is refused with a message.
- [ ] Add "3 daily exams a week". Record a Daily exam today: the card shows "1 of 3", In progress. Record a Full Model Test: it does not count.
- [ ] An accuracy goal for a topic matches the accuracy you see on the subject analytics page for the same period.
- [ ] Pause hides progress; Resume brings it back. Edit changes the target. Delete asks first and leaves exams alone.
- [ ] BCS and CSE goals are listed separately.
- [ ] After `deploy:rules`, in the Firebase console Rules Playground, a write to `goals/x` with `target: 500` and `kind: accuracy` is denied.

When all pass:

    git switch main
    git merge --no-ff phase-10 -m "Phase 10: goals and targets"
    git tag v0.10.0
    git push origin main --tags

## Phase 11 upgrade and checks
This phase changes the Firestore rules again: `settings` is no longer a blanket admin collection. Only one record, `settings/backup`, can be written, with validation. Reading `settings/app` (the Settings page access check) still works. No stored data changes and there are no new packages.

    npm install
    npm test
    npm run typecheck
    npm run build
    npm run deploy:rules
    npm run check:security
    npm run test:rules        (needs Java 21+ and firebase-tools; includes the new settings test)
    npm run dev

Open **Data Backup**.

- [ ] Settings page "Check access" still says your account can read the database.
- [ ] "Download full backup" saves `exam-tracker-backup-DATE.json`; open it in a text editor and see your exams. The status line then says no exam has changed since.
- [ ] Record or edit an exam: the status counts it as changed. After 14 days with changes, a reminder shows on the Dashboard.
- [ ] CSV files open in Excel or Google Sheets with Bangla text readable. Check one exam's accuracy and score against its report.
- [ ] Restore a file you edit by hand to break it (for example set "correct" above "totalQuestions"): the page refuses it and lists the problem; nothing changes.
- [ ] Restore your own backup: everything shows as Identical and the button says "Nothing to restore".
- [ ] In a COPY of the file (or after deleting one exam in a throwaway test), restore in "Add missing only": only the missing record is added. Run it again: nothing left to restore.
- [ ] "Replace matching records" is locked until you have downloaded a backup in the same visit.
- [ ] Try restoring the exam-only export from Exam History: it is accepted.
- [ ] Try it first on a test Firebase project if you can. A restore never deletes, but "replace" overwrites.

When all pass:

    git switch main
    git merge --no-ff phase-11 -m "Phase 11: backup and restore"
    git tag v0.11.0
    git push origin main --tags
