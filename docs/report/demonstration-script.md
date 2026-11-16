# Demonstration script (8 to 10 minutes)

Product name: **Marksheet** (the Student Result Management System, PRJ 497).

Live URL: https://prj497-srms.vercel.app

## Accounts

| Role | Email |
|---|---|
| Administrator | admin@demo.srms.example |
| Lecturer | lecturer@demo.srms.example |
| Examination officer | officer@demo.srms.example |
| Student | student@demo.srms.example |

All four share one password, set privately when the data was seeded. It is not written in any document. Have it ready before you start. The names of these accounts end in "(Demo Administrator)", "(Demo Lecturer)", "(Demo Exam Officer)" and "(Demo Student)".

All data is synthetic. Say so at the start.

## What the seed contains (`scripts/seed.ts`)

3 departments (CSC, MTH, PHY), 12 courses, 40 students, 4 lecturers, 2 sessions. The current period is 2025/2026 Second Semester. All 12 offerings of earlier semesters are published.

Offerings in the **current semester**:

| Course | State | Lecturer | Use it to show |
|---|---|---|---|
| CSC 102 Programming Fundamentals | draft, scores entered for about half the class | lecturer@ | entering scores, saving, submitting |
| MTH 102 Elementary Mathematics II | returned, with the officer's comment | lecturer@ | what a returned batch looks like |
| MTH 202 Real Analysis | submitted | another lecturer | officer: Start review |
| PHY 102 General Physics II | under review | another lecturer | officer: verification panel, approve or return |
| PHY 202 Modern Physics | approved | another lecturer | administrator: Publish |
| CSC 202 Database Systems | published, with one pending correction request | lecturer@ | student view; officer's Corrections page |

The seed creates no self-registration requests. The Registration requests page is empty unless you prepare a request yourself (see "Before you start").

Also seeded: one approved correction, with its revision, on CSC 102 of 2024/2025 Second Semester.

The demo student is a 200-level Computer Science student with published results in four semesters: CSC 101, CSC 102, CSC 201 and CSC 202. The student is **not** in this year's CSC 102 class, so publishing a seeded batch will not change what student@ sees. The main path below creates a small new offering that includes the demo student, so the audience sees one result travel the whole way.

## Before you start

- Rehearse the whole path once. Button names below are taken from the code; confirm the screens match.
- Open four browser windows that do not share a session (for example four profiles or private windows) and sign in to each role beforehand. This saves about a minute of typing.
- The new offering in step 2 can be created only once per course and semester. If PHY 101 was used in a rehearsal on the live site, use another first-semester course that is not yet offered this semester (MTH 101, CSC 101, CSC 201, MTH 201 or PHY 201). Re-running the seed rewrites the seeded documents but does not remove documents created during a demonstration.
- Keep a terminal open for step 7.
- For the self-registration part of step 2, prepare one pending request before the session, because verifying an email live is slow and can fail on a venue network. Use an email address you control that is not already an account. Open `/get-started`, choose to sign up, create the login, open the verification link from the email, then on `/onboarding` send a full name and a registration number that is **not** already on record (the seeded numbers look like `DA/CSC/24/001`; use something like `DA/CSC/25/901`). Leave it at "pending" and keep that browser window open. If you cannot prepare this, show the pages and describe the steps instead.

## Script

### 1. Landing page (0:00 to 0:30)

Open the live URL. Say: "This is a student result management system with four roles. Scores are entered by lecturers, checked by an examination officer, published by an administrator, and read by students. All records here are synthetic." Point to **Get started**, which leads to account activation and to student sign-up. Click through to **Sign in**.

### 2. Administrator sets up (0:30 to 3:00)

Sign in as admin@. You land on `/admin`.

1. **Students** (`/admin/students`): show the list. Say that creating a student also creates their login.
2. **Registration requests** (`/admin/signups`), about 30 seconds: say "A student who is not on the record can sign up, verify their email and send a name and registration number. That gives them no access. It only places a request here." Open the prepared request, click **Approve**, choose the department, programme and level, and confirm with **Approve and create record**. Say: "Only now do a student record and an account exist. If that registration number already had a record, the server would refuse." Point to **Reject**, which needs a comment the student will see. If the applicant's window is open, show it move from the onboarding page to the student dashboard.
3. **Academic structure** (`/admin/academic`): show departments, sessions, semesters and courses briefly.
4. **Course offerings** (`/admin/offerings`): show the list with a status on each offering.
5. Click **Create offering**. Course: PHY 101 General Physics I. Semester: 2025/2026 Second Semester. Lecturer: the Demo Lecturer. Create it. Say: "The offering takes a copy of the current grading policy. Later policy changes will not regrade it."
6. Open the new offering. Point to the **Lecturers** card and the **Change lecturers** button (this is where a lecturer is assigned or changed).
7. Click **Register students**. Filter to Computer Science, tick the Demo Student and two or three others, and register them. Say: "Each registration creates an empty result row. Registration closes once the lecturer submits."

### 3. Lecturer enters and submits (3:00 to 4:30)

Switch to lecturer@. Go to **My courses** (`/lecturer/courses`). Point out that only this lecturer's courses are listed. Open PHY 101.

1. Enter CA and exam for each student, for example 24 and 50, 18 and 44, 12 and 30, 22 and 45. Show the total and grade appear at once (74 A, 62 B, 42 E, 67 B). Say: "This is a preview. The stored grade is computed again on the server."
2. Type 35 in a CA cell to show the validation (the maximum is 30), then correct it.
3. Click **Save draft**. Say the batch is still editable.
4. Click **Submit results** and confirm. Show that the scores are now locked. Say: "From here the lecturer cannot change anything unless the officer returns the batch. Submission is refused if any student has no score and no remark."
5. Only if you are ahead of time: open MTH 102 to show a returned batch with the officer's comment.

Fallback if step 2 was skipped: open CSC 102, enter the remaining rows, save and submit.

### 4. Examination officer reviews (4:30 to 6:00)

Switch to officer@. Go to **Reviews** (`/officer/reviews`). Open PHY 101.

1. Click **Start review**. The status becomes Under review.
2. Show the **Verification** panel: it checks every stored total and grade against the scores and the policy, and shows the class figures and grade distribution. Expect "All calculations verified".
3. Point to **Return to lecturer** and say: "If something looks wrong, the officer returns the batch with a comment, which is required. The lecturer corrects and submits again as a new version." Do not click it.
4. Click **Approve**.
5. Optional, 15 seconds: open **Corrections** (`/officer/corrections`) and show the pending request on CSC 202: the original and proposed scores and the reason. Say that approving it keeps the old values as a revision.

Fallback: PHY 102 is already under review; MTH 202 is waiting for Start review.

### 5. Administrator publishes (6:00 to 6:45)

Switch to admin@. Go to **Publication** (`/admin/results`). Find PHY 101 with status Approved and click **Publish**. Say: "Approval and publication are held by different roles. Publishing makes every result in the class visible at once and rebuilds each student's GPA and CGPA."

Fallback: publish PHY 202, which is seeded as approved.

### 6. Student sees the result (6:45 to 8:15)

Switch to student@ and refresh.

1. **Results** (`/student/results`): choose the current semester. PHY 101 now appears beside CSC 202. Show Semester GPA, CGPA, Average score, Units attempted and Units passed.
2. **Performance** (`/student/performance`): show the GPA and CGPA trend across semesters and the other charts. Say: "These read summary documents the server rebuilt at publication. The browser does not calculate them."
3. Open the result sheet for the semester and click **Print** (or **Download PDF**, then "Save as PDF"). Show the print preview and cancel.

### 7. A role restriction (8:15 to 9:00)

Still as student@:

1. Type `/admin` after the site address. The page "You do not have access to this page" appears.
2. Say: "Hiding the page is not the security. The server and the database rules are." In the terminal run:

```bash
curl -s -X POST https://prj497-srms.vercel.app/api \
  -H 'Content-Type: application/json' \
  -d '{"action":"results.publish","input":{"offeringId":"phy-101_2025-2026_2"}}'
```

The reply is an error with the code `unauthenticated`. Say: "Without a valid sign-in the API refuses. With a student's sign-in the server checks the role from the database and refuses with a forbidden error, and the database itself rejects every direct write from any browser. These cases are covered by the automated tests."

### 8. Audit log (9:00 to 9:45)

Switch to admin@. Open **Audit log** (`/admin/audit`). The newest entries are the steps just performed: offering created, students registered, draft saved, results submitted, review started, approved, published. Each shows who did it, their role and the time. Open one entry to show Before and After. Use the area filter to show only results.

Close: "Every change in the system went through one server endpoint, was checked against the user's current role, and was recorded here."

## If something goes wrong

| Problem | What to do |
|---|---|
| "already offered in that semester" when creating the offering | Pick another course that is not offered this semester, or use the seeded fallbacks in steps 3 to 5 |
| A page is slow on first load | Keep talking through the point; refresh once |
| The student does not see the new result | Check the batch was published in step 5, then refresh the student window |
| The Registration requests page is empty | No request was prepared. Describe the flow from the page and move on |
| Sign-in fails | Check the password that was set at seed time; do not read it aloud or show it on screen |
| No network | Use the screenshots in `docs/screenshots/` and explain the flow from `docs/architecture/result-processing-workflow.md` |
