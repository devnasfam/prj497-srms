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
- There is no public sign-up that creates a record or chooses a role.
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
