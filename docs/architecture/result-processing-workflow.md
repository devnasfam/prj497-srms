# Result processing workflow

Code: `shared/workflow.ts` (the state machine), `server/handlers/results.ts`, `server/handlers/corrections.ts`, `server/summaries.ts`, `server/batch.ts`.

A **batch** is all the results of one course offering. The `offerings/{id}` document holds the batch status. Every `results` row of that offering carries a copy of the same status.

## State machine

```mermaid
stateDiagram-v2
    [*] --> draft: offering created
    draft --> submitted: submit (assigned lecturer)
    submitted --> under_review: start_review (exam officer)
    under_review --> approved: approve (exam officer)
    under_review --> returned: return, comment required (exam officer)
    returned --> submitted: submit again, version + 1 (assigned lecturer)
    approved --> published: publish (administrator)
    published --> [*]
```

The whole machine is one table, `TRANSITIONS`:

| Action | From | To | Role |
|---|---|---|---|
| `submit` | `draft`, `returned` | `submitted` | lecturer |
| `start_review` | `submitted` | `under_review` | exam officer |
| `approve` | `under_review` | `approved` | exam officer |
| `return` | `under_review` | `returned` | exam officer |
| `publish` | `approved` | `published` | admin |

`checkTransition(status, action, role)` refuses anything that is not a row in this table. There is no transition out of `published` and no way to skip a stage. The interface reads the same table to decide which buttons to show.

## How a step runs on the server

Every step goes through the common pipeline first (token, current role and status from `users/{uid}`, permission, input schema; see `role-permissions.md`). Then `move()` in `server/handlers/results.ts` runs **one Firestore transaction** that:

1. reads the offering and all its result rows again (`loadBatch`);
2. for a lecturer action, checks the caller's uid is in `lecturerUids`;
3. asks `checkTransition`; a refusal is returned as `conflict` (409);
4. writes the offering and every row together with the new status (`writeBatch`).

Because the offering and its rows are written in one transaction, they cannot disagree. A class is capped at 400 students (`MAX_CLASS_SIZE`) so the whole batch fits in one transaction. After the transaction, the pipeline writes an audit log entry.

## Actions

| Action | Who | What the server does |
|---|---|---|
| `results.saveDraft` | assigned lecturer; batch is `draft` or `returned` | Refuses rows for students who are not registered, a student listed twice, and any invalid mark. For each row sent, computes total, grade, grade point and pass flag from the offering's policy snapshot and stores them with `enteredBy`. A row may be incomplete at this stage. |
| `results.submit` | assigned lecturer; batch is `draft` or `returned` | Refuses an empty class. Recomputes every row from the offering's snapshots. Refuses, with a list by registration number, if any row has an error or has no score and no remark. Then: `version + 1`, stores `stats`, `submittedAt`, `submittedBy`, clears `reviewStartedAt`, status `submitted`. |
| `results.startReview` | exam officer; batch is `submitted` | Stores `reviewStartedAt`; status `under_review`. |
| `results.approve` | exam officer; batch is `under_review` | Stores reviewer, time, optional comment and `approvedAt`; status `approved`. |
| `results.return` | exam officer; batch is `under_review` | Comment of at least 5 characters is required. Stores reviewer, time and comment; status `returned`. The lecturer can edit again. |
| `results.publish` | administrator; batch is `approved` | Sets `published = true` and `publishedAt` on every row and `published` status on the batch, in one transaction. Then rebuilds the summaries of every student in the batch. |

Marks are whole numbers from 0 to the component maximum. The input schema is strict: a request that includes a `total` or a `grade` is refused, so a computed value can never be supplied by a client. A row has either two scores or a remark code (absent, incomplete, exempt, withdrawn), never both. A missing mark is never treated as zero.

## Submission locking

`canEditScores(status)` is true only for `draft` and `returned`. `results.saveDraft` checks it inside its transaction, so once a batch is `submitted` no score can be changed by anyone through the API: the lecturer's save is refused with `conflict` ("Scores cannot be edited while the batch is submitted"). The lecturer gets the batch back only if the examination officer returns it.

Registrations lock earlier and for good: `canChangeRegistrations(status)` is true only for `draft`. After the first submission, students can no longer be added to or removed from the class, even while the batch is `returned`.

Each offering keeps the assessment policy and grading scheme it was created with. Changing the institution's settings later does not regrade any existing batch.

## Publication

Before publication a student cannot read a result at all: the rules allow a student to read a result only when it is theirs **and** `published == true`. Publication flips that flag on every row of the batch at once, so a class is never half published.

`results.publish` is idempotent. Publishing a batch that is already published changes no result; it only rebuilds the summaries. This matters because summaries are rebuilt after the publish transaction has committed. If that second step were interrupted, running publish again would complete it.

## Correcting a published result

A published result is never edited in place by a lecturer. The procedure is:

1. **Request** (`corrections.request`, assigned lecturer). The server checks the result is published and has no other pending correction, computes the proposed total and grade from the offering's snapshots, refuses a proposal that is invalid or identical to the published values, and stores a `corrections` document with the original values, the proposed values and a reason of at least 10 characters. Status `pending`. Nothing the student sees has changed yet.
2. **Decision** (`corrections.decide`, exam officer). Only a `pending` request can be decided.
   - **Reject:** the request is marked `rejected` with the reviewer, time and comment. The result is untouched.
   - **Approve**, in one transaction:
     - copy the current values to `results/{id}/revisions/{version}` (created once; the write fails if that revision already exists);
     - recompute the new values from the stored proposal's scores and the offering's snapshots (the proposal's stored total is not trusted) and write them to the result with `version + 1`;
     - recompute the offering's `stats` with the corrected row;
     - mark the request `approved`.
   - After the transaction, rebuild that student's summaries.
3. Both steps write an audit entry with the before and after values.

The result keeps `published = true` throughout, so the student sees the corrected values as soon as the decision is approved. The earlier values stay in `revisions`, readable by the administrator and the examination officer only.

## How summaries (GPA and CGPA) are rebuilt

`rebuildSummaries(studentId)` in `server/summaries.ts` runs one transaction per student:

1. read the settings (for `gpaEnabled` and `repeatPolicy`);
2. read **all** of that student's results where `published == true`;
3. compute the whole academic record with `academicRecord` in `shared/analytics.ts`;
4. write one `summaries/{studentId}_{semesterId}` document per semester.

Summaries are always recomputed from the published results, never adjusted by adding or subtracting. Running the rebuild twice gives the same documents.

The arithmetic:

- A result counts towards GPA when it has no remark code, has a grade point and its course has more than zero units. A failed course counts: its units are attempted and it earns zero quality points. Absent, incomplete, exempt and withdrawn results do not count.
- Quality points for a course = grade point x units.
- **GPA** for a semester = total quality points / total units attempted in that semester, rounded half up to two decimals (`round2`).
- **CGPA** at a semester = the same division over every counted result from the first semester up to and including that one. Under `all_attempts` (the demonstration default) every attempt counts. Under `best_attempt` a repeated course contributes only its attempt with the highest grade point.
- GPA and CGPA are `null` when `gpaEnabled` is false or no units count. The average score is still stored.

The rebuild runs in two places only: after `results.publish` (every student in the batch, eight at a time) and after an approved correction (that one student).

Class statistics are separate: `stats` on the offering (count, average, highest, lowest, pass rate, grade distribution) is computed at submission by `summarizeScores` and refreshed after an approved correction.
