# Firestore schema

Marksheet, the Student Result Management System (PRJ 497). Source of truth: `shared/models.ts`. Where this file and the code disagree, the code is right.

General rules that apply to every collection:

- **Writes:** only the server (Firebase Admin SDK, `server/`). `firestore.rules` has `allow write: if false` on every path, so no browser can create, update or delete a document.
- **Reads:** the browser reads directly, filtered by `firestore.rules`. Every read rule needs the caller's `users/{uid}.status` to be `active` (two exceptions: a signed-in user can always `get` their own `users` document, so the app can tell them they are suspended; and a signed-in user can always `get` their own `signups/{uid}` request, because a self-registered account has no `users` document yet).
- **Timestamps:** epoch milliseconds stored as numbers. Dates of sessions and semesters are `YYYY-MM-DD` strings.
- **Ids:** deterministic where a natural key exists. `ids.normalize` lowercases the value, replaces every run of other characters with `-` and trims leading and trailing `-`. For example `CSC 102` becomes `csc-102` and `2025/2026` becomes `2025-2026`. A deterministic id makes a duplicate impossible: creating the same record twice hits the same document.

"Reviewer" below means administrator or examination officer.

## Collections at a glance

| Collection | Document id | Who may read |
|---|---|---|
| `settings` | fixed: `institution` | every active account |
| `departments` | normalized department code | every active account |
| `programmes` | normalized programme code | every active account |
| `sessions` | normalized name, e.g. `2025-2026` | every active account |
| `semesters` | `{sessionId}_{number}` | every active account |
| `courses` | normalized course code | every active account |
| `users` | Firebase Auth uid | admin: all (get and list). Others: own document only, by id |
| `students` | normalized registration number | reviewers: all. Student: own (`userUid == uid`). Lecturer: none |
| `signups` | the applicant's Firebase Auth uid | admin: all (get and list). The owner: own document only, by id, with or without a `users` document. Everyone else: none |
| `offerings` | `{courseId}_{semesterId}` | reviewers: all. Lecturer: where `uid in lecturerUids`. Student: none |
| `registrations` | `{offeringId}_{studentId}` | reviewers: all. Student: own (`studentUid == uid`). Lecturer: none |
| `results` | `{offeringId}_{studentId}` | reviewers: all. Lecturer: where `uid in lecturerUids`. Student: own and `published == true` |
| `results/{id}/revisions` | the replaced version number, as a string | reviewers only |
| `corrections` | auto id | reviewers: all. Lecturer: where `uid in lecturerUids`. Student: none |
| `summaries` | `{studentId}_{semesterId}` | reviewers: all. Student: own (`studentUid == uid`). Lecturer: none |
| `auditLogs` | auto id (seeded entries use `seed-0001` and so on) | admin: all. Officer: own entries or `scope == 'results'`. Lecturer: own entries. Student: none |
| `policyHistory` | not defined | admin only. Named in `COLLECTIONS` and in the rules, but no server handler or script writes to it at present |

## Fields

### settings/institution (`InstitutionSettings`)

| Field | Type | Note |
|---|---|---|
| name, abbreviation | string | |
| logoUrl | string or null, optional | an https URL of the institution's logo |
| isDemo | boolean | true while the policies are demonstration values |
| structure | `'tertiary' \| 'school'` | |
| currentSessionId, currentSemesterId | string or null | set by `semesters.setCurrent` |
| assessmentPolicy | `{ version, caMax, examMax }` (numbers) | caMax + examMax must equal 100 |
| gradingScheme | `{ version, name, passMark, gpaEnabled, bands[] }` | each band is `{ min, max, grade, point }`; bands must cover 0 to 100 exactly once |
| repeatPolicy | `'all_attempts' \| 'best_attempt'` | how a repeated course counts towards CGPA |
| updatedAt | number | |

### users/{uid} (`UserDoc`): the authorization record

| Field | Type | Note |
|---|---|---|
| uid | string | same as the Firebase Auth uid |
| fullName, email | string | |
| role | `'admin' \| 'lecturer' \| 'exam_officer' \| 'student'` | |
| status | `'active' \| 'suspended' \| 'deactivated'` | |
| studentId | string or null | `students/{id}` for a student account |
| staffNo | string or null | staff accounts |
| departmentId, phone | string or null | phone is the only field the owner can change (`profile.update`) |
| createdAt, updatedAt | number | |

### students/{id} (`StudentDoc`)

| Field | Type |
|---|---|
| id, regNo, fullName, nameLower, email | string |
| userUid | string (the student's account) |
| departmentId, programmeId | string |
| level | number |
| admissionSessionId | string or null |
| status | `'active' \| 'suspended' \| 'graduated' \| 'withdrawn'` |
| createdAt, updatedAt | number |

### signups/{uid} (`SignupDoc`): a self-registration request

One per applicant. Written by `signup.submit` (the applicant's own request) and `signups.decide` (the administrator's decision), both on the server.

| Field | Type | Note |
|---|---|---|
| uid | string | the applicant's Firebase Auth uid; also the document id |
| fullName, regNo | string | as typed by the applicant |
| email | string | the verified email from the ID token, never from the form |
| status | `'pending' \| 'approved' \| 'rejected'` | |
| regNoInUse | boolean | set by the server as a warning for the administrator: a student record or another pending request already uses this registration number |
| decidedBy, decidedByName | string or null | the administrator who decided |
| decisionComment | string or null | shown to the applicant when rejected |
| decidedAt | number or null | |
| createdAt, updatedAt | number | |

Until the request is approved the account has no `users` document and no `students` document. Approval creates both in one transaction, with `students.userUid` and the `users` id equal to the signup's uid.

### departments, programmes, sessions, semesters, courses

| Collection | Fields |
|---|---|
| `departments` | id, name, code (string); createdAt, updatedAt (number) |
| `programmes` | id, name, code, departmentId, type (string); levels (number[]); createdAt, updatedAt |
| `sessions` | id, name (e.g. `2025/2026`), startDate, endDate (string); status (`'upcoming' \| 'active' \| 'completed'`); order (number, the start year); createdAt, updatedAt |
| `semesters` | id, sessionId, sessionName, name, startDate, endDate (string); number (1, 2 or 3); status (as sessions); order (number: session order x 10 + number); createdAt, updatedAt |
| `courses` | id, code, title, departmentId (string); programmeId (string or null); level, units (number); classification (`'core' \| 'elective'`); active (boolean); createdAt, updatedAt |

### offerings/{courseId}_{semesterId} (`OfferingDoc`)

A course taught in one semester. The same document is the result batch: it carries the lecturer assignment, the policy snapshot and the workflow state.

| Field | Type | Note |
|---|---|---|
| id, courseId | string | |
| courseCode, courseTitle, departmentId | string | copied from the course when the offering is created |
| units, level | number | copied from the course |
| sessionId, sessionName, semesterId, semesterName | string | |
| semesterOrder | number | |
| lecturerUids, lecturerNames | string[] | 1 to 5 active lecturers |
| assessmentPolicy, gradingScheme | objects (as in settings) | snapshots; grades for this batch are always computed from these |
| enrollmentCount | number | capped at `MAX_CLASS_SIZE` (400) |
| status | `'draft' \| 'submitted' \| 'under_review' \| 'returned' \| 'approved' \| 'published'` | |
| version | number | 0 until first submitted; +1 on each submission |
| stats | `ScoreStats` or null | count, scored, remarked, missing, sum, average, highest, lowest, passed, failed, passRate, gradeDistribution |
| submittedAt, reviewStartedAt, reviewedAt, approvedAt, publishedAt | number or null | |
| submittedBy, submittedByName, reviewedBy, reviewedByName, reviewComment, publishedBy, publishedByName | string or null | |
| createdAt, updatedAt | number | |

### registrations/{offeringId}_{studentId} (`RegistrationDoc`)

id, offeringId, studentId, studentUid, courseCode, courseTitle, sessionId, sessionName, semesterId, semesterName (string); units, semesterOrder, createdAt (number); status (`'registered' \| 'withdrawn'`). Holds no scores, so a student can always see what they are registered for.

### results/{offeringId}_{studentId} (`ResultDoc`)

Created together with the registration, with empty scores.

| Field | Type | Note |
|---|---|---|
| id, offeringId, studentId, studentUid, studentName, regNo | string | |
| courseId, courseCode, courseTitle, departmentId | string | |
| units, semesterOrder | number | |
| sessionId, sessionName, semesterId, semesterName | string | |
| lecturerUids | string[] | copied from the offering so the rules can scope a lecturer without a lookup |
| ca, exam | number or null | whole marks |
| remark | `'none' \| 'absent' \| 'incomplete' \| 'exempt' \| 'withdrawn'` | |
| total, point | number or null | computed by the server only |
| grade | string or null | computed by the server only |
| passed | boolean or null | computed by the server only |
| status | batch status | mirrors the offering |
| published | boolean | the only flag that makes the result visible to its student |
| version | number | starts at 1; +1 on each approved correction |
| policyVersion, schemeVersion | number | versions of the snapshots used |
| enteredBy | string or null | |
| publishedAt | number or null | |
| createdAt, updatedAt | number | |

### results/{id}/revisions/{version} (`ResultRevisionDoc`)

version, ca, exam, total, point (number or null as on the result), remark, grade, correctionId (string), replacedAt (number), replacedBy (string). An unchanged copy of the result as it stood before an approved correction. Created once, never updated.

### corrections/{id} (`CorrectionDoc`)

id, resultId, offeringId, studentId, studentName, regNo, courseCode, courseTitle, reason, requestedBy, requestedByName (string); lecturerUids (string[]); original and proposed (`ScoreSnapshot`: ca, exam, remark, total, grade); requestedAt (number); status (`'pending' \| 'approved' \| 'rejected'`); reviewedBy, reviewedByName, reviewComment (string or null); reviewedAt (number or null).

### summaries/{studentId}_{semesterId} (`SummaryDoc`)

id, studentId, studentUid, sessionId, sessionName, semesterId, semesterName (string); semesterOrder, courses, unitsAttempted, unitsPassed, qualityPoints, cumulativeUnits, cumulativeUnitsPassed, cumulativeQualityPoints, updatedAt (number); gpa, averageScore, cgpa (number or null). Derived from published results only; rebuilt by the server on publication and after an approved correction.

### auditLogs/{id} (`AuditLogDoc`)

id, actorUid, actorName, action (the server action name), targetType, targetId, summary, requestId (string); actorRole (role); scope (`'accounts' \| 'academic' \| 'results' \| 'settings'`); before, after (object or null); reason (string or null); at (number).

## Relationships

```mermaid
erDiagram
    USERS ||--o| STUDENTS : "studentId / userUid"
    SIGNUPS |o--o| USERS : "same uid, on approval"
    DEPARTMENTS ||--o{ PROGRAMMES : departmentId
    DEPARTMENTS ||--o{ COURSES : departmentId
    DEPARTMENTS ||--o{ STUDENTS : departmentId
    PROGRAMMES ||--o{ STUDENTS : programmeId
    SESSIONS ||--o{ SEMESTERS : sessionId
    COURSES ||--o{ OFFERINGS : courseId
    SEMESTERS ||--o{ OFFERINGS : semesterId
    USERS }o--o{ OFFERINGS : lecturerUids
    OFFERINGS ||--o{ REGISTRATIONS : offeringId
    STUDENTS ||--o{ REGISTRATIONS : studentId
    OFFERINGS ||--o{ RESULTS : offeringId
    STUDENTS ||--o{ RESULTS : studentId
    RESULTS ||--o{ REVISIONS : "subcollection"
    RESULTS ||--o{ CORRECTIONS : resultId
    STUDENTS ||--o{ SUMMARIES : studentId
    SEMESTERS ||--o{ SUMMARIES : semesterId
    USERS ||--o{ AUDITLOGS : actorUid

    USERS { string uid PK string role string status string studentId }
    STUDENTS { string id PK string regNo string userUid number level }
    SIGNUPS { string uid PK string regNo string status boolean regNoInUse }
    COURSES { string id PK string code number units }
    SEMESTERS { string id PK string sessionId number order }
    OFFERINGS { string id PK string status number version object stats }
    REGISTRATIONS { string id PK string studentUid string status }
    RESULTS { string id PK number ca number exam number total string grade boolean published number version }
    REVISIONS { string version PK string correctionId }
    CORRECTIONS { string id PK string status object original object proposed }
    SUMMARIES { string id PK number gpa number cgpa }
    AUDITLOGS { string id PK string action string scope number at }
```

A registration and its result share one id (`{offeringId}_{studentId}`), so each registration has exactly one result. Firestore does not enforce foreign keys; the server checks that referenced documents exist before it writes (for example `need('departments', ...)` in the handlers).

Composite indexes for the queries the pages run are in `firestore.indexes.json`.
