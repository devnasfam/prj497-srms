# Roles and permissions

Marksheet, the Student Result Management System (PRJ 497).

Four roles: administrator (`admin`), lecturer (`lecturer`), examination officer (`exam_officer`), student (`student`). Each account has exactly one role, stored in `users/{uid}.role`. A person who has signed up but has not yet been approved has no `users` document and so has no role at all (see "Student self-registration" below).

## Permission matrix (`shared/permissions.ts`)

This table decides what each role may **change**. The server reads it before every action.

| Permission | Admin | Lecturer | Exam officer | Student |
|---|:-:|:-:|:-:|:-:|
| `users.manage` | yes | | | |
| `students.manage` | yes | | | |
| `signups.decide` | yes | | | |
| `academic.manage` | yes | | | |
| `offerings.manage` | yes | | | |
| `registrations.manage` | yes | | | |
| `settings.manage` | yes | | | |
| `results.enter` | | yes (own offerings) | | |
| `results.submit` | | yes (own offerings) | | |
| `results.review` | | | yes | |
| `results.publish` | yes | | | |
| `corrections.request` | | yes (own offerings) | | |
| `corrections.decide` | | | yes | |
| `analytics.institution` | yes | | yes | |
| `audit.viewAll` | yes | | | |
| `profile.update` | yes | yes | yes | yes |

Points to notice:

- Entry (lecturer), review (examination officer) and publication (administrator) belong to three different roles. No role holds two of them.
- A student holds only `profile.update`, which changes their own phone number and nothing else.
- "Own offerings" is a second check on top of the permission: the lecturer's uid must be in the offering's `lecturerUids` (`assertAssigned` in `server/batch.ts`).

### Server actions and the permission each needs (`shared/actions.ts`)

| Permission | Actions |
|---|---|
| `users.manage` | `users.create`, `users.setStatus`, `users.setRole`, `users.setupLink` |
| `students.manage` | `students.create`, `students.update`, `students.import` |
| `signups.decide` | `signups.decide` |
| none (`permission: null`) | `signup.submit`: not open to any role. Only a signed-in account with a verified email and no `users` document may call it |
| `academic.manage` | `departments.save`, `programmes.save`, `sessions.save`, `semesters.save`, `semesters.setCurrent`, `courses.save` |
| `offerings.manage` | `offerings.create`, `offerings.assignLecturers` |
| `registrations.manage` | `registrations.add`, `registrations.remove` |
| `settings.manage` | `settings.update` |
| `results.enter` | `results.saveDraft` |
| `results.submit` | `results.submit` |
| `results.review` | `results.startReview`, `results.approve`, `results.return` |
| `results.publish` | `results.publish` |
| `corrections.request` | `corrections.request` |
| `corrections.decide` | `corrections.decide` |
| `profile.update` | `profile.update` |

`analytics.institution` and `audit.viewAll` guard no server action. They describe what the interface shows; the data behind them is protected by the read rules below.

## Read table (`firestore.rules`)

Every row requires an active account (`users/{uid}.status == 'active'`).

| Collection | Admin | Exam officer | Lecturer | Student |
|---|---|---|---|---|
| `settings`, `departments`, `programmes`, `sessions`, `semesters`, `courses` | read | read | read | read |
| `users` | all (get and list) | own, by id | own, by id | own, by id |
| `students` | all | all | none | own (`userUid == uid`) |
| `signups` | all (get and list) | none | none | none |
| `offerings` | all | all | where `uid in lecturerUids` | none |
| `registrations` | all | all | none | own (`studentUid == uid`) |
| `results` | all | all | where `uid in lecturerUids` | own **and** `published == true` |
| `results/{id}/revisions` | all | all | none | none |
| `corrections` | all | all | where `uid in lecturerUids` | none |
| `summaries` | all | all | none | own (`studentUid == uid`) |
| `auditLogs` | all | own entries, or `scope == 'results'` | own entries | none |
| `policyHistory` | all | none | none | none |
| anything else | none | none | none | none |

One rule does not depend on role or status: the owner of `signups/{uid}` may `get` that one document (never list), whether or not they have a `users` document. This is the only thing a self-registered account can read before approval.

A list query must carry the filters that prove the rule. A lecturer's query on `results` needs `where('lecturerUids', 'array-contains', uid)`. A student's needs both `where('studentUid', '==', uid)` and `where('published', '==', true)`. A query without them is refused as a whole, even if every document it would return is allowed.

## How enforcement works: two layers

### Layer 1: Firestore rules decide every read

The browser reads Firestore directly. The rules run inside Firestore, so they cannot be skipped by changing the browser code. Every write rule is `allow write: if false`: no browser can write anything, whatever its role.

### Layer 2: the server pipeline decides every write

Every change is `POST /api { action, input }` with a Firebase ID token in the `Authorization: Bearer` header. `server/app.ts` runs these steps in order and stops at the first failure:

| Step | Check | Failure |
|---|---|---|
| 1 | Method is POST | `invalid_input` (400) |
| 2 | The ID token is present and verifies | `unauthenticated` (401) |
| 3 | `users/{uid}` exists | `forbidden` (403) |
| 4 | `users/{uid}.status` is `active` | `account_inactive` (403) |
| 3a, 4a | For `signup.submit` only, steps 3 and 4 are replaced: there must be **no** `users/{uid}` (`conflict`, "This account is already set up.") and the token must carry a verified email (`forbidden`, "Verify your email first.") | |
| 5 | The action name is known | `invalid_input` (400) |
| 6 | The caller's role holds the action's permission | `forbidden` (403) |
| 7 | The input passes the action's strict zod schema (unknown fields are refused) | `invalid_input` (400) |
| 8 | The handler's own checks: assignment to the offering, workflow state, existence, duplicates | `forbidden` (403), `conflict` (409), `not_found` (404) |
| 9 | The handler writes, in a Firestore transaction where state matters | |
| 10 | An audit log entry is written | |

The server uses the Admin SDK, which is not subject to the rules. That is why the rules can deny all writes.

The interface also hides controls a role cannot use and guards routes (`RequireRole` in `src/auth/guards.tsx` sends a wrong role to `/unauthorized` and an account with no record to `/onboarding`). That is for convenience only. It is not a security layer: the rules and the server decide.

## Why role and status are read from `users/{uid}` on every request

Firebase can carry a role inside the ID token as a custom claim. This system does not do that. A token is valid for up to an hour after it is issued, so a role or a suspension stored in the token would stay in force until the token expires.

Instead, both layers look up the current `users/{uid}` document each time:

- the rules call `get(/databases/.../users/$(request.auth.uid))` in the `me()` function;
- the server calls `load('users', uid)` at the start of `execute`.

Only the server can write `users/{uid}`, so a user cannot change their own role. A role change or a suspension applies to the very next read and the very next action. An account that has a Firebase login but no `users` document is denied everything, except reading its own `signups/{uid}` request and calling `signup.submit`.

The cost is one extra document read per request. For a system of this size that is acceptable.

## Student self-registration

A student who is not on the record can ask to be added. Signing up never grants a role; an administrator decides.

1. `/get-started` leads to `/sign-up`, which creates a Firebase account (email and password) and nothing in Firestore.
2. `/onboarding` asks the person to verify their email, then to send their full name and registration number (`signup.submit`). The server writes `signups/{uid}` with status `pending`. The email stored is the one on the verified token, not one typed into the form. The schema accepts a name and a registration number only, so a role or another email cannot be sent in.
3. The reply is always the same empty result. Whether the registration number already belongs to a student record or to another pending request is stored as `regNoInUse`, which only an administrator can read. An applicant cannot use the form to find out which numbers exist.
4. The administrator decides at `/admin/signups` ("Registration requests") with `signups.decide`:
   - **Reject** needs a comment of at least 5 characters, which the applicant sees. The applicant may correct the details and send again; the request returns to `pending`.
   - **Approve** needs a department, programme and level, which the server checks. In one transaction it creates `students/{id}` and `users/{uid}` (role `student`, status `active`) and marks the request `approved`. If a student record with that registration number already exists, approval is refused with `conflict`: that student must activate with the email on record instead. Knowing a registration number is therefore not enough to take over a record.
5. A request that is not `pending` cannot be decided again, and an approved account cannot submit another request.

Before approval the account can read one document (its own request) and call one action (`signup.submit`). The applicant cannot approve itself: `signups.decide` needs a `users` record with the administrator role. Both actions are written to the audit log under the `accounts` scope.

## What happens on suspension

An administrator runs `users.setStatus` with `suspended` or `deactivated` (and a reason). The server:

1. refuses if the administrator is acting on their own account, or if it would leave no active administrator;
2. sets `users/{uid}.status` in a transaction;
3. disables the Firebase Auth user and revokes its refresh tokens, so the session cannot be renewed;
4. writes the audit entry with the old status, the new status and the reason.

From that moment:

- every Firestore read by that account is denied, because every rule needs `status == 'active'`. The one exception is a `get` of their own `users` document, which lets the app show the `/suspended` page;
- every API call returns `account_inactive`, even with an ID token that has not yet expired. The integration test "refuses a suspended account at once, on its still-valid token" proves this;
- a suspended lecturer loses the reads their assignment gave, and a suspended student loses their own published results (both covered by the rules tests).

Setting the status back to `active` re-enables the Auth user.

Changing a role (`users.setRole`) works the same way without the Auth step: staff roles only, never one's own account, a student account cannot be given a staff role, and the last active administrator cannot be demoted.
