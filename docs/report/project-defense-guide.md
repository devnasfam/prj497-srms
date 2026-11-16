# Project defence guide

The product is named **Marksheet**. It is the Student Result Management System built for PRJ 497.

Short answers to speak from. Every answer describes what the code does. Where something was not done, the answer says so.

## 1. The problem

Results pass through several hands: a lecturer records scores, someone checks them, someone releases them, and students read them. When this is done on paper or in loose spreadsheets, four things go wrong: totals and grades are worked out by hand and contain errors; anyone holding the file can change a score with no trace; students wait for results or see them before they are checked; and nobody can quickly answer "how did this class perform?".

## 2. Why this system

It gives each of the four people one job and enforces the order of those jobs. Scores are typed once, the server computes every total, grade, GPA and CGPA, a second person must approve before a third person publishes, students see only their own published results, and every change is written to an audit log.

## 3. Why React

The interface is many forms and tables whose content depends on the signed-in role. React lets each page be built from small reusable components (tables, modals, the score table, charts). With Vite and TypeScript, the browser, the server and the tests all import the same `shared/` code, so the grade preview a lecturer sees uses the same function the server uses to store the grade. Each role's pages are loaded as a separate chunk, so a student's browser does not download the administrator's pages.

## 4. Why Firebase Authentication

Storing passwords safely is hard to do correctly. Firebase Authentication handles password storage, sign-in, password reset emails and signed ID tokens. The system only has to verify the token on the server. Accounts come into being in two ways. An administrator creates staff and student accounts, and the owner sets a password from a one-time link or the "Activate account" page. A student who is not yet on the record can also sign up, but that only creates a login: it gives no role and no access until an administrator approves the request (see 6a).

Authentication answers only "who is this?". What the person may do is decided by this system's own `users/{uid}` record, not by Firebase.

## 5. Why Firestore

- Security rules run inside the database, so read access is enforced even if someone bypasses the interface.
- Transactions let a whole class of results change state together.
- It is managed: no database server to install or patch.
- The emulator allows the rules and the server to be tested locally without touching live data.

Honest trade-off: Firestore is not relational. It has no joins and no foreign keys. The design copies some fields (for example the course code and `lecturerUids` onto each result) and the server keeps those copies consistent.

## 6. How role-based access works

Two layers.

1. **Reads: Firestore rules.** The browser reads the database directly, and the rules decide what each role can read. A student can read a result only if it is their own and it is published.
2. **Writes: the server.** The rules deny every write from every browser. All changes go to one endpoint, `POST /api`. The server verifies the token, loads the caller's current role and status from `users/{uid}`, checks the permission table, validates the input, checks scope (for example that the lecturer is assigned to that course) and only then writes.

Role and status are looked up on every request and are not stored in the token, so a suspension or role change takes effect on the next request. Hidden buttons and route guards in the interface are a convenience, not the security.

## 6a. How student self-registration works

1. The student opens Get started, then Sign up, and creates a login with an email and password. Nothing is written to the database yet.
2. On the onboarding page the student verifies the email, then sends a full name and registration number. The server stores a registration request with the status pending. It takes the email from the verified sign-in token, not from the form.
3. The administrator opens Registration requests and either rejects with a comment, which the student sees and can correct, or approves by choosing the department, programme and level.
4. Approval creates the student record and the account record together in one transaction. The student's browser then moves from the onboarding page to the student dashboard.

Until approval the account has no role. It can read one document, its own request, and call one server action, the one that submits the request.

## 7. How a result moves through the workflow

draft, submitted, under review, approved, published. From under review the officer may instead return it, and the lecturer then corrects and submits again.

- The **lecturer** enters CA and exam scores, saves drafts and submits. Submission is refused unless every student has a complete valid score or a remark such as absent.
- The **examination officer** starts the review, then approves or returns with a comment.
- The **administrator** publishes. Only then can students see the results.

One table in `shared/workflow.ts` lists the allowed moves. The server refuses anything else.

## 8. How totals, grades, GPA and CGPA are calculated

Demonstration policy: CA out of 30, exam out of 70, pass mark 40. Marks are whole numbers.

| Total | Grade | Point |
|---|---|---|
| 70 to 100 | A | 5 |
| 60 to 69 | B | 4 |
| 50 to 59 | C | 3 |
| 45 to 49 | D | 2 |
| 40 to 44 | E | 1 |
| 0 to 39 | F | 0 |

- Total = CA + exam.
- Quality points = grade point x course units.
- GPA = total quality points / total units attempted in the semester, rounded to two decimals.
- CGPA = the same division over all semesters so far.
- A failed course still counts: its units are attempted and it earns 0 quality points.
- Absent, incomplete, exempt and withdrawn results, and zero-unit courses, do not enter the calculation. A missing mark is never treated as zero.

### Worked example (one semester, four sample courses)

| Course | Units | CA (30) | Exam (70) | Total | Grade | Point | Quality points |
|---|---|---|---|---|---|---|---|
| Course 1 | 3 | 24 | 50 | 74 | A | 5 | 5 x 3 = 15 |
| Course 2 | 2 | 18 | 44 | 62 | B | 4 | 4 x 2 = 8 |
| Course 3 | 3 | 15 | 33 | 48 | D | 2 | 2 x 3 = 6 |
| Course 4 | 2 | 10 | 25 | 35 | F | 0 | 0 x 2 = 0 |
| **Sum** | **10** | | | | | | **29** |

- GPA = 29 / 10 = **2.90**
- Units passed = 3 + 2 + 3 = 8 (Course 4 is below the pass mark of 40).
- Average score = (74 + 62 + 48 + 35) / 4 = 219 / 4 = 54.75

CGPA: suppose the previous semester was 10 units with 36 quality points (GPA 3.60). Cumulative units = 10 + 10 = 20. Cumulative quality points = 36 + 29 = 65. CGPA = 65 / 20 = **3.25**.

These are sample figures. The 30/70 split and the five-point scale are demonstration defaults, not any institution's regulations. An administrator can change them in Settings.

## 9. Why approval is separate from entry and publication

So that no single person can both create a result and release it. The person who typed the scores is not the person who checks them, and the person who checks is not the person who releases. In the permission table, entry belongs to the lecturer, review to the examination officer and publication to the administrator, and no role holds two of the three. A unit test, "review and publication are separated", checks this.

## 10. How analytics are produced

Nothing is recalculated in the browser from raw scores.

- **Per class:** when a lecturer submits, the server computes the statistics for that offering (number scored, average, highest, lowest, pass rate, grade distribution) and stores them on the offering document. They are refreshed if a correction is approved. Institution and department figures are made by adding these stored statistics together.
- **Per student:** when a batch is published, the server rebuilds a summary document for each student and semester from all of that student's published results: units, quality points, GPA, average score and CGPA. The student's charts read these summaries.

## 11. How the database is secured

- Every write from a browser is denied by the rules. Only the server writes.
- Every read needs an active account and is limited by role and ownership.
- A student's query must itself ask for "mine and published" or it is refused.
- Unknown paths are denied by default.
- The server refuses unknown fields in a request, so a total or a grade cannot be sent in.
- The server's credential is held only as an environment variable on the host. It is not in the repository or the browser.
- Signing up creates a login only. A role is given only by an administrator's approval, and nobody can choose their own role.
- A sign-up request cannot be used to take over an existing student record or to find out which registration numbers exist.

## 12. What was tested

- 185 unit tests: grading, GPA, CGPA, rounding, every combination of status, action and role in the workflow, and the input schemas.
- 26 security rules tests on the Firestore emulator: what each role can and cannot read, and that no role can write.
- 5 integration tests on the emulator: setup, refusals, the full lifecycle including a return and resubmission, CGPA across semesters with an approved correction, and suspension.
- Type check, lint and production build all pass. The live API refuses a request with no token.

- Self-registration has tests in all three suites and a browser script. Their counts and results: [to be inserted].

The counts above were recorded before the self-registration tests were added.

Not tested: see section 14 and `docs/testing/test-report.md`.

## 13. Likely examiner questions

**What stops a lecturer editing after submission?**
The server. `results.saveDraft` runs only when the batch is draft or returned. Once submitted, the save is refused with a conflict error. The lecturer also cannot write to the database directly, because the rules deny all writes. The scores open again only if the officer returns the batch.

**What if two people act at once?**
Each workflow step runs in a Firestore transaction that reads the batch again before writing. If two officers approve at the same moment, one succeeds; the other then finds the batch is no longer under review and gets a conflict error. Publishing twice is harmless: the second publish changes no result and only rebuilds the summaries. Duplicate records cannot be created because ids are derived from the natural key (registration number, course code). This was reasoned from the design; it was not tested with separate simultaneous clients.

**Can an administrator change a grade?**
Not directly. The administrator does not hold the permissions to enter scores, request a correction or decide one, and the server would refuse those actions. Changing the grading policy does not regrade existing batches, because each offering keeps the policy it was created with. Honest limit: the administrator controls accounts and lecturer assignments, so a dishonest administrator could create or assign a lecturer account and act through it. That would still need the officer's approval for any change, and every step is recorded in the audit log under the acting account.

**Can a student see results before publication, or another student's results?**
No. The rule requires the result to belong to the student and to be published. Both cases are covered by rules tests.

**Anyone can sign up. Does that not let a stranger in?**
Signing up gives a login and nothing else. With no account record, the database rules refuse every read except the person's own request, and the server refuses every action except submitting that request. The email must be verified first. Access begins only when an administrator approves.

**Could someone sign up with another student's registration number and see that student's results?**
No. If a student record with that number already exists, the server refuses the approval with a conflict error, even if the administrator clicks approve. That student has to activate the existing account using the email already on record. The administrator is also shown a warning that the number is in use. The person signing up is not told: the reply to a request is always the same, so the form cannot be used to test which numbers exist. Honest limit: for a number that is not yet on record, the system cannot know whether the applicant really is that student. The administrator must check this against the institution's own list before approving.

**Can an applicant approve their own request or give themselves a role?**
No. The request form accepts a name and a registration number only; any other field is refused. Deciding a request needs the administrator role, and the applicant has no role at all. The browser cannot write to the database directly.

**What happens if a published result is wrong?**
The lecturer requests a correction with a reason. The officer approves or rejects it. On approval the old values are copied to a revision document, the new grade is computed by the server, the class statistics are refreshed and the student's GPA and CGPA are rebuilt. The old values are kept.

**What happens when a staff member leaves?**
The administrator suspends or deactivates the account. Reads and actions are refused from the next request, the Firebase login is disabled and its refresh tokens are revoked. The last active administrator cannot be removed.

**Where is the grade computed? Could the browser fake it?**
Only on the server, in `computeResult`. The browser runs the same function to show a preview, but its numbers are never stored. A request containing a total or grade is refused.

**Why not store the role in the login token?**
A token stays valid for a while after it is issued. Reading the role from the database on each request makes a suspension immediate.

**What does the audit log record?**
Who (uid, name, role), which action, the target, a summary, before and after values where relevant, the reason, a request id and the time. Only the server writes it. Honest limit: the entry is written just after the change, not in the same transaction, so a failure between the two could in principle leave a change without its entry.

**Is the data real?**
No. All demonstration records are synthetic, generated by `scripts/seed.ts`.

## 14. Limitations

- Assessment has two components only (CA and exam), in whole marks.
- One role per account.
- Self-registration relies on the administrator to confirm that an applicant is who they claim to be. The system verifies the email address, not the person's identity.
- A request that is never decided stays pending; requests do not expire.
- A class is limited to 400 students so a batch fits in one transaction.
- Registrations cannot change after the first submission.
- The audit entry and the summary rebuild happen after the main transaction, not inside it.
- No automated browser tests beyond a smoke script; no load, performance, accessibility or usability testing; three server actions (`students.update`, `users.setRole`, `offerings.assignLecturers`) have no automated test.
- The grading policies are demonstration values, not verified against a real institution's regulations.
- The system depends on Firebase and the hosting provider being available, and needs an internet connection.

## 15. Future work

- A full browser test suite and tests for the three untested actions.
- Checking a sign-up against an official admission list automatically, and telling the student by email when a request is decided.
- Load testing with full-size classes, an accessibility audit and a usability study with real staff and students.
- More assessment components (for example separate tests and practicals).
- Email or in-app notices when a batch is returned or published.
- A recorded history of grading policy changes (a `policyHistory` collection is reserved in the rules but nothing writes to it yet).
- Transcripts and carry-over handling agreed with a real institution's regulations.
