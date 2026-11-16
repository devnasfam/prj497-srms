# Test report

Marksheet, the Student Result Management System (PRJ 497).

Date of the recorded run: 16 November 2026.

The counts in the table below were observed on that date, **before** the student self-registration tests were added. Tests for self-registration now exist in all three suites (they are listed in section 4), but no count or result for them is recorded here: those are marked "[to be inserted]". Run the commands again and fill in the new totals before submitting this report.

## Summary of results observed

| Check | Command | Result |
|---|---|---|
| Unit tests | `npm run test:unit` | 185 passed, 2 files |
| Firestore rules tests (emulator) | `npm run test:rules` | 26 passed |
| Integration tests (emulator) | `npm run test:integration` | 5 passed |
| Type check | `npm run typecheck` (`tsc -b`) | clean |
| Lint | `npm run lint` (oxlint) | clean |
| Production build | `npm run build` | succeeds |
| Live API, no token | unauthenticated `POST` to `https://prj497-srms.vercel.app/api` | refused with `unauthenticated` |
| Browser smoke script | `node tests/e2e/smoke.mjs` | [to be inserted] |
| Self-registration tests (unit, rules, integration) | the three test commands above | [to be inserted] |
| Self-registration browser script | `node tests/e2e/signup-flow.mjs` | [to be inserted] |
| Totals for each suite with the self-registration tests included | | [to be inserted] |

## How to run

Needs Node 22 or later, and Java 17 or later for the Firebase emulators.

```bash
npm install
npm run typecheck
npm run lint
npm run test:unit          # no emulator needed
npm run test:rules         # starts the Auth and Firestore emulators, runs tests/rules, stops them
npm run test:integration   # same, runs tests/integration
npm test                   # the three suites above, one after another
npm run build
```

Run `test:rules` and `test:integration` one at a time: each starts its own emulators on the same ports. Both use the emulator project `demo-prj497`, never the live project.

The smoke script signs in to a running copy of the app:

```bash
BASE_URL=https://prj497-srms.vercel.app DEMO_PASSWORD=<set privately> node tests/e2e/smoke.mjs
```

## 1. Unit tests (`tests/unit`, 185 tests in the recorded run)

Pure functions from `shared/`. No database, no network. A parameterised test counts once per row.

### `grading-analytics.test.ts`

| Group | Tests |
|---|---|
| grade bands under the demonstration scheme | "a total of N is grade G (P points)" for the 12 band edges 0, 39, 40, 44, 45, 49, 50, 59, 60, 69, 70, 100; "a changed scheme (pass mark 45, no E band) grades the same totals differently" |
| assessment policies | "30/70 and 40/60 cap each component at its own maximum"; "a policy must add up to 100" |
| validateScore | "refuses" NaN, Infinity, the string '20', null, negative zero, -1, 12.5 and 31; "accepts zero and the exact maximum" |
| computeResult | "never treats a missing mark as zero"; "a result marked absent / incomplete / exempt / withdrawn is complete and carries no grade"; "a remark with scores is an error" |
| validateGradingScheme | "accepts the demonstration scheme"; "catches an overlap, a gap, a bad start, a bad end, duplicate letters and an empty scheme" |
| round2 | "rounds half up" for 2.345, 3.675, 1.005, 3.375, 2.344; "rounds a GPA of 87/40 (2.175) half up to 2.18" |
| summarizeScores | "matches the hand-computed figures"; "mergeStats equals summarizeScores over the concatenated rows" |
| gpaTotals | "counts an F, and ignores zero-unit and remarked rows"; "reports no GPA when it is disabled, but still the average score" |
| academicRecord | "gives exact GPA and CGPA per semester when every attempt counts"; "drops the failed first attempt of a repeated course under best_attempt"; "puts unsorted input into semester order with the same figures" |

### `workflow-actions.test.ts`

| Group | Tests |
|---|---|
| result workflow | "covers all 120 combinations" and one test for each combination of 6 statuses, 5 actions and 4 roles; "the TRANSITIONS table has exactly the allowed rows"; "scores are editable only in draft and returned; registrations only in draft" |
| permissions | "a student has only profile.update"; "review and publication are separated" |
| action schemas | "accepts a valid draft and refuses a smuggled total or grade"; "refuses a mark of" 12.5, -1, 101, '20'; "students.create refuses a role"; "users.create refuses the student role and unknown roles"; "returning a batch needs a comment, a correction needs a reason"; "lowercases and trims an email"; "refuses the identifier" 'a/b', '../users', 'a.b', 'a b', '' |
| ids | "normalizes to one deterministic id" |

## 2. Firestore rules tests (`tests/rules`, 26 tests in the recorded run, emulator)

The real `firestore.rules` file loaded into the Firestore emulator, exercised as each kind of account.

| Group | Tests |
|---|---|
| students | "read their own published result, by id and by the documented query"; "cannot read their own unpublished result"; "cannot query results without both filters"; "cannot read another student's result, record, summary, registration or account"; "read their own record, summaries, registrations, account and the reference data"; "cannot read offerings, corrections, revisions, audit logs or policy history" |
| lecturers | "read their own offerings and results, published or not, with the array-contains query"; "cannot run an unfiltered query"; "cannot read another lecturer's offering"; "cannot read student records, registrations, summaries, revisions, other accounts or policy history"; "read only their own audit entries" |
| exam officer and administrator | "the officer reads every result, offering, student, correction and revision"; "the officer reads own and results-scope audit entries, and no other account or policy history"; "the administrator reads everything" |
| accounts that are not active | "nobody signed in reads anything, settings included"; "a suspended lecturer loses the reads the assignment would give"; "a suspended student loses their own published result"; "a signed-in user with no users document is denied everything" |
| writes are denied to everyone | "a student cannot promote themselves, create an account document or change a grade"; "a lecturer cannot update a result or flip published"; "an officer cannot publish a batch"; "admin1 / officer1 / lectA / stu1 cannot create, update or delete in any collection" (4 tests); "nothing was changed by any of the attempts" |

## 3. Integration tests (`tests/integration/api.test.ts`, 5 tests in the recorded run, emulator)

The real server pipeline and handlers against the Auth and Firestore emulators. One suite, "result lifecycle", run in order:

1. "administrator sets up the institution, people, courses and offerings"
2. "refuses callers without the right identity, role or assignment, and changes nothing"
3. "moves a batch from draft to published, through a return and a resubmission"
4. "computes CGPA across semesters and applies an approved correction exactly"
5. "refuses a suspended account at once, on its still-valid token, and protects the administrator"

## 4. Student self-registration tests (added after the recorded run)

Counts and results: **[to be inserted]**. The test names below are read from the test files.

| Suite | Group | Tests |
|---|---|---|
| Unit (`workflow-actions.test.ts`) | student self-registration contract | "signup.submit is the only action without a permission, and only an administrator decides"; "signup.submit takes a name and a registration number, trimmed, and nothing else"; "signups.decide accepts an approval with a placement and a rejection without one"; "settings.update takes an https logo, none, or null" |
| Rules | self-registration requests | "an account with no users document reads its own request, and one that does not exist yet"; "cannot read another account's request, signed in or not"; "cannot list requests, even filtered to itself"; "cannot write its request or approve itself"; "the administrator gets and lists requests, with the page query"; "nothing in signups was changed by the attempts" |
| Integration | student self-registration | "refuses a caller whose email is not verified, and writes nothing"; "a verified caller submits a pending request, with the email taken from the token"; "flags a registration number that is already in use, and answers exactly as it does for a free one"; "only an administrator decides, and the applicant cannot approve itself"; "a rejection needs a comment, and the applicant may correct and resubmit"; "an approval needs a real placement"; "approval creates the student record and the account together, and the new student can act as one"; "refuses to approve a request whose registration number already has a record"; "an account that already has a users document cannot submit a request"; "an account with no record can call nothing but signup.submit" |

There is also a browser script, `tests/e2e/signup-flow.mjs`. It runs against a locally running app and the emulators: sign up, verify the email through the Auth emulator, submit, wait as pending, administrator approves, student dashboard opens. Its result: **[to be inserted]**.

## 5. Static checks and build

- `tsc -b` reports no errors across the browser, server and shared code.
- `oxlint` reports no problems.
- `npm run build` (type check, Vite build, then the API bundle from `scripts/build-api.mjs`) completes.

## 6. Check against the live deployment

An unauthenticated `POST` to the live `/api` endpoint is refused with the error code `unauthenticated`. This confirms the deployed function rejects a request without a token. No other check was run against the live system in this report.

## What was NOT tested

These are stated plainly so that no reader assumes more than was done.

- **No end-to-end browser suite.** `@playwright/test` is installed and `npm run test:e2e` exists, but the only browser checks are two scripts: `tests/e2e/signup-flow.mjs` (described in section 4) and `tests/e2e/smoke.mjs`. The smoke script signs in as each of the four demo roles, opens each listed page, reports console and page errors, checks that a signed-out visit to `/admin` goes to sign-in and that each role is kept out of another role's area, and saves screenshots. Results of both scripts: **[to be inserted]**. Neither drives the result workflow (entry, review, publication) through the interface.
- **Self-registration results are not recorded.** The tests exist; their counts and outcomes are still to be inserted. Sign-up was not exercised against the live deployment in this report, and delivery of the verification email by Firebase was not tested.
- **No load or performance measurements.** Response times, behaviour with many users at once and behaviour with the largest class size (400) were not measured.
- **No formal accessibility audit.** No automated tool run and no screen reader testing is recorded.
- **No usability study.** No lecturers, officers, administrators or students were observed using the system.
- **Three server actions have no automated test:** `students.update`, `users.setRole` and `offerings.assignLecturers`. Their input schemas are type-checked, but no test runs their handlers.
- **React pages and components have no unit tests.** The interface is covered only by the two browser scripts above.
- **Concurrency** was not tested with separate simultaneous clients. The design relies on Firestore transactions; that reliance is by reasoning and not by a dedicated test.
- **The live deployment** was checked only for the one unauthenticated request above. The rules and integration suites run against the emulators, not the production project.
