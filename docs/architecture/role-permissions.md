# Roles and permissions

Four roles: administrator (`admin`), lecturer (`lecturer`), examination officer (`exam_officer`), student (`student`). Each account has exactly one role, stored in `users/{uid}.role`.

## Permission matrix (`shared/permissions.ts`)

This table decides what each role may **change**. The server reads it before every action.

| Permission | Admin | Lecturer | Exam officer | Student |
|---|:-:|:-:|:-:|:-:|
| `users.manage` | yes | | | |
| `students.manage` | yes | | | |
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
| `offerings` | all | all | where `uid in lecturerUids` | none |
| `registrations` | all | all | none | own (`studentUid == uid`) |
| `results` | all | all | where `uid in lecturerUids` | own **and** `published == true` |
| `results/{id}/revisions` | all | all | none | none |
| `corrections` | all | all | where `uid in lecturerUids` | none |
| `summaries` | all | all | none | own (`studentUid == uid`) |
| `auditLogs` | all | own entries, or `scope == 'results'` | own entries | none |
| `policyHistory` | all | none | none | none |
| anything else | none | none | none | none |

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
| 5 | The action name is known | `invalid_input` (400) |
| 6 | The caller's role holds the action's permission | `forbidden` (403) |
| 7 | The input passes the action's strict zod schema (unknown fields are refused) | `invalid_input` (400) |
| 8 | The handler's own checks: assignment to the offering, workflow state, existence, duplicates | `forbidden` (403), `conflict` (409), `not_found` (404) |
| 9 | The handler writes, in a Firestore transaction where state matters | |
| 10 | An audit log entry is written | |

The server uses the Admin SDK, which is not subject to the rules. That is why the rules can deny all writes.

The interface also hides controls a role cannot use and guards routes (`RequireRole` in `src/auth/guards.tsx` sends a wrong role to `/unauthorized`). That is for convenience only. It is not a security layer: the rules and the server decide.

## Why role and status are read from `users/{uid}` on every request

Firebase can carry a role inside the ID token as a custom claim. This system does not do that. A token is valid for up to an hour after it is issued, so a role or a suspension stored in the token would stay in force until the token expires.

Instead, both layers look up the current `users/{uid}` document each time:

- the rules call `get(/databases/.../users/$(request.auth.uid))` in the `me()` function;
- the server calls `load('users', uid)` at the start of `execute`.

Only the server can write `users/{uid}`, so a user cannot change their own role. A role change or a suspension applies to the very next read and the very next action. An account that has a Firebase login but no `users` document is denied everything.

The cost is one extra document read per request. For a system of this size that is acceptable.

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
