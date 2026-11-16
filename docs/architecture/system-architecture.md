# System architecture

Student Result Management System (PRJ 497). React + Vite + TypeScript in the
browser, Firebase Authentication and Cloud Firestore for identity and data, one
Vercel Function for every write.

This document is the contract between the parts of the codebase. The code in
`shared/` is its executable form; where the two disagree, `shared/` wins and
this file is corrected.

## The one rule

**The browser reads Firestore directly and never writes to it.** Every change
goes through one server endpoint, which decides whether it is allowed.

```
Browser (React)
  |-- reads  -> Firestore, filtered by firestore.rules (role + ownership)
  |-- writes -> POST /api { action, input } + Firebase ID token
                   |
                   v
        server/ (one handler; Vercel Function in production)
          1. verify the ID token
          2. load users/{uid}: the CURRENT role and status
          3. refuse suspended or deactivated accounts
          4. check the action's permission (shared/permissions.ts)
          5. validate input (zod schema in shared/actions.ts)
          6. check scope (e.g. the lecturer is assigned to this offering)
          7. run the change (Firestore transaction where state matters)
          8. write the audit log entry
          9. return { ok, data } or { ok: false, error }
```

Consequences:

- `firestore.rules` has no write rule that allows anything: `allow write: if false`
  everywhere. Rules only decide who may read what.
- Role and status live in `users/{uid}`, which only the server writes. Rules
  and the server both read that document on every request, so a suspension or
  a role change takes effect immediately; nothing depends on a stale token claim.
- Totals, grades, grade points, GPA and CGPA are computed only on the server
  with `shared/grading.ts` and `shared/analytics.ts`. The browser imports the
  same functions to preview, and its numbers are never stored.

## Layout

```
shared/        Pure domain code, imported by browser, server and tests
  models.ts      Firestore document shapes, collection names, deterministic ids
  grading.ts     Policies, validation, computeResult (total + grade)
  analytics.ts   Score statistics, GPA and CGPA
  workflow.ts    Result-batch state machine
  permissions.ts Permission matrix
  actions.ts     Every server action: name, permission, input schema, output
server/        The action handler (Admin SDK). Never imported by src/
  dev.ts         Local HTTP server on :8787 (npm run dev:api)
  vercel.ts      Vercel entry; bundled to api/index.js by scripts/build-api.mjs
src/           React application
  ui/            Design system components
  shell/         Dashboard layout and per-role navigation
  auth/          AuthProvider, route guards
  lib/           firebase.ts, api.ts (callAction), read helpers
  pages/         public/, auth/, admin/, lecturer/, officer/, student/, shared/
scripts/       seed.ts, bootstrap-admin.ts, build-api.mjs
tests/         unit/, rules/, integration/, e2e/
firestore.rules, firestore.indexes.json, firebase.json, vercel.json
```

## Read access (enforced by firestore.rules)

"Active" means `users/{auth.uid}.status == 'active'`. Every rule requires it.

| Collection | Admin | Exam officer | Lecturer | Student |
|---|---|---|---|---|
| `settings`, `departments`, `programmes`, `sessions`, `semesters`, `courses` | read | read | read | read |
| `users` | all | own | own | own |
| `students` | all | all | none | own (`userUid == uid`) |
| `offerings` | all | all | where `uid in lecturerUids` | none |
| `registrations` | all | all | none | own (`studentUid == uid`) |
| `results` | all | all | where `uid in lecturerUids` | own **and** `published == true` |
| `results/{id}/revisions` | all | all | none | none |
| `corrections` | all | all | where `uid in lecturerUids` | none |
| `summaries` | all | all | none | own (`studentUid == uid`) |
| `auditLogs` | all | own, or `scope == 'results'` | own (`actorUid == uid`) | none |
| `policyHistory` | all | none | none | none |
| `signups` | all | none | none | none (see below: the owner of `signups/{uid}` may `get` it, with or without a `users` document) |

A query must be shaped so the rule can prove it: a lecturer's query on
`results` has to include `where('lecturerUids', 'array-contains', uid)`, a
student's has to include `where('studentUid', '==', uid)` and
`where('published', '==', true)`.

## Result workflow

`shared/workflow.ts` is the state machine. The offering document is the batch.

```
draft --submit--> submitted --start_review--> under_review --approve--> approved --publish--> published
                                                   |
                                                   +--return--> returned --submit--> submitted
```

| Action | Who | What the server does, in one transaction |
|---|---|---|
| `results.saveDraft` | assigned lecturer; batch `draft` or `returned` | recompute and store each row's total and grade |
| `results.submit` | assigned lecturer | refuse if any row is incomplete or invalid; recompute every row from the offering's policy snapshot; `version + 1`; store `stats`; lock |
| `results.startReview` | exam officer | `submitted -> under_review` |
| `results.approve` / `results.return` | exam officer | record the reviewer, time and comment (comment required to return) |
| `results.publish` | admin | set `published = true` on every result and the batch together; then rebuild each student's `summaries`. Idempotent |
| `corrections.request` | assigned lecturer; result published | store original and proposed scores with a reason |
| `corrections.decide` | exam officer | on approval: copy the old values to `revisions/{version}`, write the new computed values, `version + 1`, refresh the offering's `stats`, rebuild that student's `summaries` |

Each result row mirrors the batch `status`. A class is capped at
`MAX_CLASS_SIZE` so a whole batch moves in one atomic transaction.

## Accounts

- Staff are created by an administrator (`users.create`). Students get their
  Firebase account when the administrator registers them (`students.create`,
  `students.import`), from the email on the institutional record.
- A new account has no password. The owner sets one either from the one-time
  link the administrator hands over (`users.setupLink`) or from the "Activate
  account" page, which sends Firebase's password email to the address on
  record. Knowing a registration number alone gives access to nothing.
- A public sign-up creates only a Firebase account. It never creates a record or
  chooses a role: see "Student self-registration" below.
- The first administrator is created by `npm run bootstrap:admin -- <email>`,
  run by someone holding the service-account credential.

## Environments

| | Local | Production |
|---|---|---|
| Firebase project | `demo-prj497` (emulators: Auth 9099, Firestore 8080) | the dedicated PRJ 497 project |
| Browser config | `VITE_USE_EMULATORS=true` | `VITE_FIREBASE_*` |
| Server credential | emulator env vars, no key | `FIREBASE_SERVICE_ACCOUNT` (base64 JSON), server only |
| API | `npm run dev:api` on :8787, proxied from Vite at `/api` | `api/index.js` on Vercel |

Demonstration policies (30/70 assessment, five-point scale, pass mark 40) are
defaults marked `isDemo`. They are not the host institution's regulations.

## Student self-registration

A student who is not yet on the institution's record can ask to be added. The
account that results is the same as one an administrator registers; the only
difference is who typed the details, and an administrator still decides.

```
/get-started -> /sign-up          Firebase account (email + password), nothing in Firestore
             -> /onboarding  1.   verify the email (Firebase's hosted action page, continue url /onboarding)
                             2.   signup.submit { fullName, regNo }   -> signups/{uid} = pending
                             3.   wait: pending | rejected (comment, resubmit) | approved
/admin/signups                    signups.decide: approve (department, programme, level) or reject (comment)
```

- **No role, no record, until approved.** A self-registered account has no
  `users/{uid}` document, so the rules deny it everything except
  `get signups/{its own uid}`, and the server refuses every action except
  `signup.submit`. The route guards send such an account to `/onboarding`.
- **`signup.submit` has `permission: null`.** That is the one exception to step
  2 of the pipeline: instead of a role, the server requires an ID token with
  `email_verified === true` and NO `users` document ("Verify your email first."
  / "This account is already set up."). The email stored is the token's, never
  the form's. It may be sent again while the request is pending or rejected
  (it returns to pending) and is refused once approved.
- **Nothing leaks.** The response is always `{}`. Whether the registration
  number matches a student record or another pending request is recorded as
  `regNoInUse` on the signup, which only an administrator can read.
- **`signups.decide` (admin).** Reject needs a comment of five characters or
  more, shown to the applicant. Approve checks the placement, then in ONE
  transaction creates `students/{id}` (`userUid` = the applicant's uid) and
  `users/{uid}` (role `student`, active) with `server/build.ts studentAccount`
  (the same constructor `students.create` uses) and marks the signup approved.
  If a student record with that registration number already exists the
  approval is refused with `conflict`: that student must activate with the
  email on record instead, so a stranger can never take over a record by
  knowing its number.
- The browser's `users/{uid}` listener sees the new document and the guard
  moves the student from `/onboarding` to `/student` without a reload.
- Both actions are audited under the `accounts` scope. Index: `signups`
  (`status`, `createdAt` desc). Tests: `tests/unit` (schemas), `tests/rules`
  ("self-registration requests"), `tests/integration` ("student
  self-registration"), and `node tests/e2e/signup-flow.mjs` against the running app.

## Staff registration and the master administrator

**Staff self-registration.** Lecturers and examination officers register the same way students do: `/sign-up` asks "I am registering as" (Student, Lecturer, Examination officer), the account verifies its email, and `signup.submit` stores `signups/{uid}` with `requestedRole` and either `regNo` (students) or `staffNo` (staff; `regNo` is then `''`). Until an administrator decides, the account has no `users` document and can do nothing else. Administrator is never a choice: `SIGNUP_ROLES` does not contain it, in the form or in the schema.

`signups.decide` grants `input.role ?? signup.requestedRole ?? 'student'`, so the administrator can grant a different role than the one requested.

| Granted role | Needs | Creates (one transaction) |
|---|---|---|
| Student | department, programme, level; a registration number on the request | `students/{id}` and `users/{uid}` |
| Lecturer, Examination Officer | a staff number on the request, not already in use; department optional | `users/{uid}` only (`studentId: null`) |

A request without the number its granted role needs is refused with `invalid_input`. The audit summary names the granted role. `regNoInUse` is computed for student requests only.

**Master administrator.** Exactly one `users` document has `owner: true`. It is an ordinary field: Firestore rules do not read it, the server does (`server/handlers/accounts.ts`, re-read inside the transaction so a transfer takes effect at once).

- Only the owner may create an administrator (`users.create`), change a role to or from administrator (`users.setRole`), or suspend, deactivate or reactivate an administrator (`users.setStatus`). Anyone else gets `forbidden`.
- Nobody, the owner included, can suspend, deactivate or change the role of the owner. The master role must be transferred first.
- `users.transferOwnership` (owner only; the target is another active administrator) clears the flag on the caller and sets it on the target in one transaction, and is audited. The former owner stays an administrator.
- Ordinary administrators keep everything else: students, lecturers, examination officers, registration requests, academic structure, publication.

The owner is set by `scripts/bootstrap-admin.ts` (the account it creates is the owner; it refuses when one exists unless `--force`, which moves the role), by `scripts/seed.ts` (the demo `admin@`), or on an existing deployment with `npx tsx scripts/set-owner.ts <email>` (an existing active administrator; clears any other owner). A deployment with no owner has no one who can manage administrators until that script is run.
