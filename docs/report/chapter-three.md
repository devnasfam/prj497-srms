# CHAPTER THREE

# METHODOLOGY AND SYSTEM DESIGN

> Draft note: the proposed host organisation is Multazam Academy. Approval, interviews and observation have not yet been obtained. The description of the existing system is therefore general and is marked "[To be confirmed with the host organisation]" where host input is needed. The design described is the one implemented in the project repository.

## 3.1 Introduction

This chapter states the development methodology, compares the existing and proposed systems, lists the requirements, and presents the design: user roles, permission matrix, architecture, database, calculation logic and security model. Diagrams are given in Mermaid notation.

## 3.2 Methodology

### 3.2.1 Software development model

An iterative and incremental model was used. The system was built in increments, each of which was designed, coded and tested before the next was started:

1. the shared domain code: document shapes, grading, GPA, the workflow state table, the permission matrix and the action contract;
2. the database security rules and their tests;
3. the server action handler and the integration test of the result lifecycle;
4. the application shell, authentication pages and route guards;
5. the pages for each role (administrator, lecturer, examination officer, student);
6. deployment.

This model was chosen because the rules for grading and approval were expected to change once the host is consulted. Keeping the policy as data and building in small tested increments limits the cost of such a change.

### 3.2.2 Requirements gathering

Requirements were derived from a desk review of public regulations and portal guides of Nigerian universities (docs/research/institutional-workflow-review.md) and from the review of one public result project for ideas. Interviews with staff of the proposed host and observation of its process are planned but have not been carried out: [To be confirmed with the host organisation].

### 3.2.3 Tools

TypeScript was used for the browser application, the server and the tests. Testing used Vitest, the Firebase Local Emulator Suite and the Firebase rules unit testing library. Versions are listed in Chapter Four.

## 3.3 The Existing System

The existing method at the proposed host has not been studied: [To be confirmed with the host organisation]. The general manual process described in Chapter Two is assumed for the purpose of comparison: scores are recorded on paper or in spreadsheets, totals and grades are computed by the lecturer, an officer compiles and checks them, and results are released on paper.

## 3.4 The Proposed System

| Aspect | Existing (general manual process, assumed) | Proposed system |
|---|---|---|
| Storage | Paper and separate files | One Cloud Firestore database |
| Computation | By hand or per spreadsheet | On the server, from one set of functions |
| Access | Physical custody or shared files | Individual accounts, four roles, scoped access |
| Review | Informal | Workflow states with a separate reviewer and publisher |
| Corrections | Overwrite | Request, decision and revision record |
| Trace | None or partial | Audit log written by the server |
| Student access | Notice board or office | Own published results online |
| Summaries | Extra manual work | Computed statistics and charts |

## 3.5 Requirements

### 3.5.1 Functional requirements

| ID | Requirement |
|---|---|
| FR1 | A user signs in with email and password. A new account is activated by setting a password through a one-time link or the password email. |
| FR2 | The administrator creates staff accounts, sets their role, and suspends, deactivates or reactivates an account with a reason. |
| FR3 | The administrator registers and updates student records. |
| FR4 | The administrator maintains departments, programmes, courses, sessions and semesters, and sets the current semester. |
| FR5 | The administrator creates a course offering for a semester, assigns one to five lecturers and registers students for it. |
| FR6 | The administrator maintains the institution settings: assessment weighting, grade bands, pass mark, GPA on or off, and repeat policy. |
| FR7 | An assigned lecturer enters CA and examination scores or a remark code, saves a draft and submits the batch. |
| FR8 | The examination officer starts a review, then approves the batch or returns it with a comment. |
| FR9 | The administrator publishes an approved batch. |
| FR10 | The system computes total, grade, grade point and pass status for each result, and GPA and CGPA for each student. |
| FR11 | A lecturer requests a correction to a published result with a reason; the examination officer approves or rejects it. |
| FR12 | A student views own registered courses, published results, GPA, CGPA, history and a printable result sheet. |
| FR13 | Each role sees analytics appropriate to it. |
| FR14 | Reports can be printed and tables exported as CSV. |
| FR15 | Every action is recorded in an audit log. |

### 3.5.2 Non-functional requirements

| ID | Requirement | How it is met |
|---|---|---|
| NFR1 Security | No client may write to the database | Firestore rules deny every write; all writes pass through the server |
| NFR2 Security | A suspension or role change takes effect at once | Role and status are read from `users/{uid}` on every request |
| NFR3 Integrity | A batch changes state as a whole | The offering and all its result rows are updated in one transaction |
| NFR4 Integrity | No duplicate student, course, offering or result | Deterministic document identifiers |
| NFR5 Accuracy | Marks are whole numbers within the policy maximum; a missing mark is never treated as zero | Validation in `shared/grading.ts` |
| NFR6 Auditability | Each change records actor, role, action, target, before and after values and time | `auditLogs` written by the server |
| NFR7 Maintainability | One definition of schema, grading, workflow and permissions | The `shared/` folder is imported by browser, server and tests |
| NFR8 Portability | Runs in a current web browser without installation | Single-page web application |
| NFR9 Usability | To be evaluated with users | [results to be inserted] |
| NFR10 Performance | To be measured on the deployed system | [results to be inserted] |

## 3.6 User Roles

| Role | Responsibilities |
|---|---|
| Administrator | Students, staff, departments, programmes, courses, sessions, offerings, registrations, grading policy, publication, audit log |
| Lecturer | Enters CA and examination scores for assigned courses, saves drafts, submits, corrects returned batches, requests corrections |
| Examination Officer | Reviews submitted batches, approves or returns them with a comment, decides corrections |
| Student | Sees own published results, GPA, CGPA, history and a printable result sheet |

Staff accounts are created by the administrator. A student account is created when the administrator registers the student. There is no public sign-up. The first administrator is created by a command-line script run by the holder of the service credential.

## 3.7 Permission Matrix

### 3.7.1 Actions (from `shared/permissions.ts`)

| Permission | Administrator | Lecturer | Examination Officer | Student |
|---|---|---|---|---|
| users.manage | Yes | No | No | No |
| students.manage | Yes | No | No | No |
| academic.manage | Yes | No | No | No |
| offerings.manage | Yes | No | No | No |
| registrations.manage | Yes | No | No | No |
| settings.manage | Yes | No | No | No |
| results.enter | No | Yes (assigned offerings only) | No | No |
| results.submit | No | Yes (assigned offerings only) | No | No |
| results.review | No | No | Yes | No |
| results.publish | Yes | No | No | No |
| corrections.request | No | Yes (assigned offerings only) | No | No |
| corrections.decide | No | No | Yes | No |
| analytics.institution | Yes | No | Yes | No |
| audit.viewAll | Yes | No | No | No |
| profile.update | Yes | Yes | Yes | Yes |

The administrator cannot enter or review scores, and the examination officer cannot publish. This separates entry, review and release.

### 3.7.2 Read access (from `firestore.rules`)

Every read requires an active account.

| Collection | Administrator | Examination Officer | Lecturer | Student |
|---|---|---|---|---|
| settings, departments, programmes, sessions, semesters, courses | Read | Read | Read | Read |
| users | All | Own | Own | Own |
| students | All | All | None | Own record |
| offerings | All | All | Assigned only | None |
| registrations | All | All | None | Own |
| results | All | All | Assigned only | Own and published only |
| results revisions | All | All | None | None |
| corrections | All | All | Assigned only | None |
| summaries | All | All | None | Own |
| auditLogs | All | Own entries, or scope "results" | Own entries | None |
| policyHistory | All | None | None | None |

No role has write access through the rules.

## 3.8 Use Case Diagram

```mermaid
flowchart LR
  Admin([Administrator])
  Lect([Lecturer])
  Off([Examination Officer])
  Stu([Student])

  subgraph SRMS[Student Result Management System]
    UC1(Sign in and manage own account)
    UC2(Manage staff accounts)
    UC3(Manage students)
    UC4(Manage academic structure)
    UC5(Create offerings and register students)
    UC6(Configure grading policy)
    UC7(Enter and save scores)
    UC8(Submit result batch)
    UC9(Review: approve or return)
    UC10(Publish approved batch)
    UC11(Request correction)
    UC12(Decide correction)
    UC13(View own results, GPA and CGPA)
    UC14(Print result sheet)
    UC15(View analytics and reports)
    UC16(View audit log)
  end

  Admin --- UC1
  Admin --- UC2
  Admin --- UC3
  Admin --- UC4
  Admin --- UC5
  Admin --- UC6
  Admin --- UC10
  Admin --- UC15
  Admin --- UC16
  Lect --- UC1
  Lect --- UC7
  Lect --- UC8
  Lect --- UC11
  Lect --- UC15
  Off --- UC1
  Off --- UC9
  Off --- UC12
  Off --- UC15
  Stu --- UC1
  Stu --- UC13
  Stu --- UC14
```

Figure 3.1: Use case diagram

## 3.9 System Architecture

The governing rule of the architecture is that the browser reads Cloud Firestore directly and never writes to it. Reads are filtered by the security rules. Every change is sent as `POST /api` with a body `{ action, input }` and the user's Firebase ID token. One server function handles all actions in a fixed order:

1. verify the ID token;
2. load `users/{uid}` to obtain the current role and status;
3. refuse a suspended or deactivated account;
4. check the permission of the action against the role;
5. validate the input against the schema of the action (unknown fields are refused);
6. check scope, for example that the lecturer is assigned to the offering;
7. run the change, in a transaction where state matters;
8. write the audit log entry;
9. return a success or an error response.

```mermaid
flowchart TB
  subgraph Client[Web browser]
    UI[React single-page application]
  end
  subgraph Vercel[Vercel]
    Static[Static hosting of the built application]
    Fn[Vercel Function: POST /api]
  end
  subgraph Firebase[Firebase project]
    Auth[Firebase Authentication]
    Rules[Firestore security rules]
    DB[(Cloud Firestore)]
  end

  UI -- load application over HTTPS --> Static
  UI -- sign in, obtain ID token --> Auth
  UI -- read queries --> Rules
  Rules -- permitted reads only --> DB
  UI -- "action, input and ID token" --> Fn
  Fn -- verify token --> Auth
  Fn -- "Admin SDK: read, transaction, audit entry" --> DB
```

Figure 3.2: System architecture

The source code is organised as: `shared/` (schema, grading, analytics, workflow, permissions and the action contract), `server/` (the action handler using the Firebase Admin SDK), `src/` (the React application), `scripts/` (seed data, first administrator, build of the function) and `tests/`.

## 3.10 Data Flow

```mermaid
flowchart LR
  A[Administrator] -- offering, lecturers, registrations --> P1((1. Set up offering))
  P1 --> D1[(offerings)]
  P1 --> D2[(registrations)]
  P1 -- empty result rows --> D3[(results)]

  L[Lecturer] -- CA, exam, remark --> P2((2. Save draft and submit))
  D1 -- policy snapshot --> P2
  P2 -- computed total and grade, statistics --> D3
  P2 -- status submitted --> D1

  O[Examination Officer] -- approve, or return with comment --> P3((3. Review))
  D3 --> P3
  P3 -- status approved or returned --> D1

  A -- publish --> P4((4. Publish))
  P4 -- published flag --> D3
  P4 -- GPA and CGPA --> D4[(summaries)]

  D3 -- own published results --> S[Student]
  D4 -- own summaries --> S

  P1 --> D5[(auditLogs)]
  P2 --> D5
  P3 --> D5
  P4 --> D5
```

Figure 3.3: Data flow diagram of result processing

## 3.11 Result-Processing Workflow

The workflow is defined by one transition table in `shared/workflow.ts`. The offering document is the batch, and each result row mirrors the batch status. Scores can be edited only in the draft and returned states. Registrations can be changed only in the draft state.

| Action | From | To | Role |
|---|---|---|---|
| submit | draft, returned | submitted | Lecturer (assigned) |
| start_review | submitted | under_review | Examination Officer |
| approve | under_review | approved | Examination Officer |
| return | under_review | returned | Examination Officer (comment required) |
| publish | approved | published | Administrator |

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> submitted: submit (lecturer)
  submitted --> under_review: start_review (examination officer)
  under_review --> approved: approve (examination officer)
  under_review --> returned: return with comment (examination officer)
  returned --> submitted: submit (lecturer, new version)
  approved --> published: publish (administrator)
  published --> [*]
```

Figure 3.4: State diagram of a result batch

On submission the server refuses the batch if any row is incomplete or invalid, recomputes every row from the policy snapshot of the offering, increases the version number and stores the statistics. Publication sets the published flag on the batch and on every result together and then rebuilds the summaries of each student. Publishing an already published batch only rebuilds the summaries.

A correction to a published result does not reopen the batch. The lecturer submits the proposed scores with a reason. If the examination officer approves, the server copies the old values to `results/{id}/revisions/{version}`, writes the newly computed values, increases the version, refreshes the statistics of the offering and rebuilds the summaries of that student.

## 3.12 Database Design

Cloud Firestore is a document database. Data is held in the following collections (from `shared/models.ts`). All timestamps are stored as epoch milliseconds.

| Collection | Document identifier | Key fields |
|---|---|---|
| settings | Fixed: `institution` | name, abbreviation, isDemo, structure (tertiary or school), currentSessionId, currentSemesterId, assessmentPolicy, gradingScheme, repeatPolicy |
| policyHistory | Assigned by the server | Earlier versions of the policy (administrator only) |
| users | Firebase Authentication uid | fullName, email, role, status, studentId, staffNo, departmentId, phone |
| students | Normalised registration number | regNo, fullName, email, userUid, departmentId, programmeId, level, admissionSessionId, status |
| departments | Normalised code | name, code |
| programmes | Normalised code | name, code, departmentId, type, levels |
| sessions | Normalised name, for example `2025-2026` | name, startDate, endDate, status, order |
| semesters | `{sessionId}_{number}` | sessionId, number, name, dates, status, order |
| courses | Normalised course code | code, title, departmentId, programmeId, level, units, classification, active |
| offerings | `{courseId}_{semesterId}` | course snapshot (code, title, units), semester, lecturerUids, assessmentPolicy and gradingScheme snapshots, enrollmentCount, status, version, stats, submission, review and publication fields |
| registrations | `{offeringId}_{studentId}` | offeringId, studentId, studentUid, course and semester snapshot, status |
| results | `{offeringId}_{studentId}` | studentUid, lecturerUids, ca, exam, remark, total, grade, point, passed, status, published, version, policyVersion, schemeVersion |
| results/{id}/revisions | Version number | Previous ca, exam, remark, total, grade, point; correctionId, replacedAt, replacedBy |
| corrections | Generated | resultId, original and proposed scores, reason, requestedBy, status, reviewedBy, reviewComment |
| summaries | `{studentId}_{semesterId}` | courses, unitsAttempted, unitsPassed, qualityPoints, gpa, averageScore, cumulative units and quality points, cgpa |
| auditLogs | Generated | actorUid, actorName, actorRole, action, scope, targetType, targetId, summary, before, after, reason, requestId, at |

Identifier strategy. Identifiers are deterministic wherever a natural key exists. A value is trimmed, lowercased and its non-alphanumeric characters replaced with hyphens. Composite identifiers join the parts with an underscore. Because the identifier is derived from the key, a second student with the same registration number, a second offering of the same course in the same semester, or a second result for the same student in the same offering cannot be created.

Denormalisation. Fields needed by the security rules are copied onto the document so that a rule can decide without a second lookup: `lecturerUids` on results and corrections, and `studentUid` on registrations, results and summaries. Course and semester names are copied onto offerings as snapshots so that later edits to a course do not change a past result.

```mermaid
erDiagram
  DEPARTMENT ||--o{ PROGRAMME : has
  DEPARTMENT ||--o{ COURSE : owns
  PROGRAMME ||--o{ STUDENT : enrols
  USER ||--o| STUDENT : "is account of"
  SESSION ||--|{ SEMESTER : contains
  COURSE ||--o{ OFFERING : "is offered as"
  SEMESTER ||--o{ OFFERING : schedules
  USER }o--o{ OFFERING : "lectures (lecturerUids)"
  OFFERING ||--o{ REGISTRATION : has
  STUDENT ||--o{ REGISTRATION : makes
  REGISTRATION ||--|| RESULT : "has one"
  OFFERING ||--o{ RESULT : "batch of"
  RESULT ||--o{ REVISION : keeps
  RESULT ||--o{ CORRECTION : "subject of"
  STUDENT ||--o{ SUMMARY : has
  SEMESTER ||--o{ SUMMARY : "for"
  USER ||--o{ AUDIT_LOG : performs

  USER {
    string uid PK
    string email
    string role
    string status
  }
  STUDENT {
    string id PK "normalised regNo"
    string userUid FK
    string programmeId FK
    int level
  }
  COURSE {
    string id PK "normalised code"
    int units
    string departmentId FK
  }
  OFFERING {
    string id PK "courseId_semesterId"
    string status
    int version
    json assessmentPolicy
    json gradingScheme
  }
  RESULT {
    string id PK "offeringId_studentId"
    int ca
    int exam
    string remark
    int total
    string grade
    boolean published
    int version
  }
  SUMMARY {
    string id PK "studentId_semesterId"
    float gpa
    float cgpa
  }
```

Figure 3.5: Entity relationship diagram

## 3.13 Calculation Logic

All calculations are pure functions in `shared/grading.ts` and `shared/analytics.ts`. The server uses them to compute the stored values. The browser uses the same functions only to preview, and a total or grade sent by a client is refused by the input schema.

Assessment policy. A policy has a maximum CA mark and a maximum examination mark, which must be whole numbers and add up to 100. The demonstration default is 30 and 70.

Score validation. A mark must be a whole number from zero to the maximum of its component.

Total and grade. For a result with both marks present and valid:

    total = CA + exam
    grade = the band whose range contains the total
    passed = total >= pass mark

A grading scheme is valid only if its bands cover every whole mark from 0 to 100 exactly once, with no gap or overlap. The demonstration scheme is A 70 to 100 (5), B 60 to 69 (4), C 50 to 59 (3), D 45 to 49 (2), E 40 to 44 (1), F 0 to 39 (0), with a pass mark of 40. These are sample defaults, not the regulations of any institution.

Remarks. A result may carry a remark instead of scores: absent (ABS), incomplete (INC), exempt (EXM) or withdrawn (W). A result with a remark has no total or grade, and a result cannot carry both a remark and scores. A missing mark is never treated as zero.

GPA and CGPA.

    GPA  = sum(units x grade point) / sum(units)     for the semester
    CGPA = sum(units x grade point) / sum(units)     for all semesters to date

A failed course (grade F) counts in the units attempted. Courses with zero units and results carrying a remark are left out. For a repeated course the repeat policy decides whether all attempts count or only the best attempt. Values are rounded half up to two decimal places. If GPA is disabled in the settings (for an institution that reports percentages only), the average score is reported instead.

Course statistics. For each offering the server computes the count of rows, the numbers scored, remarked and missing, the average, highest and lowest totals, the numbers passed and failed, the pass rate and the grade distribution.

## 3.14 Security Model

1. Authentication. Firebase Authentication with email and password. The browser obtains an ID token after sign-in and sends it with each action.
2. Authorisation record. Role and status are stored in `users/{uid}`, which only the server writes. Both the server and the security rules read this document on every request. Authorisation does not depend on a claim inside the token, so a suspension or role change takes effect on a token that is still valid.
3. Two enforcement points. Writes are authorised by the server (permission, then scope). Reads are authorised by the Firestore rules (role, then ownership or assignment). The interface hides controls a role cannot use, but this is a convenience and not the control.
4. Deny by default. The rules begin with a rule that denies all access, and every collection has `allow write: if false`.
5. Query constraints. A list query must be shaped so that the rules can prove it. A lecturer's query on results must filter on `lecturerUids`, and a student's must filter on own `studentUid` and `published == true`.
6. Input validation. Each action has a strict schema. Unknown fields, including a submitted total, grade or role, are refused.
7. Atomic state changes. A batch transition updates the offering and all its results in one transaction, which is why a class is limited to 400 students.
8. Audit. The server writes an audit entry for each action with the actor, role, action, target, before and after values, reason and a request identifier.
9. Account provisioning. No public sign-up. A new account has no password until its owner sets one through a one-time link or the password email. Knowing a registration number alone gives no access.
10. Credentials. The service account credential exists only as a server environment variable on Vercel and is not in the repository.
11. Transport. All communication is over HTTPS.

## 3.15 Summary

The chapter described the iterative and incremental method used, the requirements, the four roles and their permissions, the architecture in which the browser reads through security rules and writes only through one server function, the database design, the calculation logic and the security model. Chapter Four presents the external interfaces and dependencies of the system as built.
