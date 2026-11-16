# CHAPTER FIVE

# TESTING, FINDINGS, CONCLUSION AND RECOMMENDATIONS

> Draft note: the figures in this chapter are the results of the automated checks in the project repository. Browser end-to-end results and the usability evaluation have not yet been recorded and are marked "[results to be inserted]". No user feedback, usability score or host approval is reported, because none has been obtained. All test data is synthetic.

## 5.1 Introduction

This chapter states the objectives of testing, reports what was tested and the results obtained, and then presents the findings, limitations, conclusion and recommendations of the project.

## 5.2 Test Objectives

The objectives of testing were to establish that:

1. totals, grades, GPA and CGPA are computed correctly, including at the boundaries of the grade bands;
2. each role can read only what the permission design allows, and no client can write to the database;
3. each action is refused for a caller without the right identity, role, account status or assignment;
4. a result batch can move only along the transitions defined in the workflow;
5. a correction to a published result is applied exactly and the summaries are updated;
6. the application compiles without type errors, passes the lint check and builds for production.

## 5.3 Test Environment and Summary of Results

Unit tests run in Node.js with Vitest. Security rules tests and API integration tests run against the Firebase Local Emulator Suite (Authentication and Firestore emulators, project `demo-prj497`), so they do not touch the deployed database.

| Check | Command | Environment | Result |
|---|---|---|---|
| Unit tests | `npm run test:unit` | Node.js, Vitest | 185 passed |
| Firestore security rules tests | `npm run test:rules` | Firebase emulator | 26 passed |
| API integration tests | `npm run test:integration` | Firebase emulator | 5 passed |
| TypeScript check | `npm run typecheck` | Node.js | Clean |
| Lint | `npm run lint` | oxlint | Clean |
| Production build | `npm run build` | Vite and esbuild | Succeeds |
| Browser end-to-end check | `tests/e2e/smoke.mjs` (Playwright) | Browser | [results to be inserted] |
| Usability evaluation | Not yet carried out | Users | [results to be inserted] |

The unit tests are in two files, `tests/unit/grading-analytics.test.ts` and `tests/unit/workflow-actions.test.ts`. The counts for individual areas in the sections below are not broken down further than the totals above.

## 5.4 Functional Testing

Functional behaviour was tested through the API integration tests, which call the same action pipeline that the deployed function uses.

| Test | What it covers | Result |
|---|---|---|
| Set-up | The administrator sets up the institution, people, courses and offerings | Passed |
| Refusals | Callers without the right identity, role or assignment are refused, and nothing is changed | Passed |
| Lifecycle | A batch moves from draft to published, through a return and a resubmission | Passed |
| Computation and correction | CGPA is computed across semesters and an approved correction is applied exactly | Passed |
| Account status | A suspended account is refused at once on a token that is still valid, and the administrator account is protected | Passed |

Total: 5 passed.

Functional testing of each page in a browser: [results to be inserted].

## 5.5 Authentication Testing

| Aspect | How tested | Result |
|---|---|---|
| A request without a valid identity is refused | API integration test (refusals) | Passed |
| A suspended account is refused on a still-valid token | API integration test (account status) | Passed |
| A signed-out client reads nothing, including settings | Rules test | Passed |
| A signed-in user with no `users` document is denied everything | Rules test | Passed |
| An email address is trimmed and lowercased; account creation refuses the student role and unknown roles for staff, and refuses a role on a student record | Unit tests of the action schemas | Passed |
| Sign-in, activation, password reset and redirect of a signed-out visitor from a protected page, in a browser | Playwright script and manual check | [results to be inserted] |

## 5.6 Authorization Testing

Read access was tested with 26 tests of the Firestore security rules on the emulator.

| Group | What was tested |
|---|---|
| Students | Reads own published result by identifier and by the documented query. Cannot read own unpublished result. Cannot query results without both filters. Cannot read another student's result, record, summary, registration or account. Reads own record, summaries, registrations, account and reference data. Cannot read offerings, corrections, revisions, audit logs or policy history |
| Lecturers | Reads own offerings and results, published or not, with the required query. Cannot run an unfiltered query. Cannot read another lecturer's offering. Cannot read student records, registrations, summaries, revisions, other accounts or policy history. Reads only own audit entries |
| Examination officer and administrator | The officer reads every result, offering, student, correction and revision; reads own and results-scope audit entries; cannot read other accounts or policy history. The administrator reads everything |
| Accounts that are not active | A suspended lecturer loses the reads the assignment would give. A suspended student loses own published result. A user with no record is denied |
| Writes | A student cannot change own role, create an account document or change a grade. A lecturer cannot update a result or set the published flag. An officer cannot publish a batch. A final test confirms that nothing was changed by any attempt |

Result: 26 passed.

Write access was tested in the unit tests of the permission matrix (a student holds only `profile.update`; review and publication belong to different roles) and in the API integration test of refusals.

## 5.7 Calculation Testing

Calculation logic was tested with unit tests in `tests/unit/grading-analytics.test.ts`.

| Area | What was tested |
|---|---|
| Grade bands | Totals at the boundaries of each band under the demonstration scheme. A changed scheme (pass mark 45, no E band) grades the same totals differently |
| Assessment policy | 30/70 and 40/60 each limit a component to its own maximum. A policy must total 100 |
| Score validation | Non-numbers, negative values, fractions and values above the maximum are refused. Zero and the exact maximum are accepted |
| Result computation | A missing mark is never treated as zero. A remark together with scores is an error |
| Scheme validation | The demonstration scheme is accepted. An overlap, a gap, a wrong start, a wrong end, duplicate letters and an empty scheme are each detected |
| Rounding | Half-up rounding to two decimal places, including 87/40 (2.175) giving 2.18 |
| GPA | An F counts in the units. Zero-unit and remarked rows are ignored. With GPA disabled, no GPA is reported but the average score is |
| CGPA | Exact GPA and CGPA per semester when all attempts count. A failed first attempt is dropped under the best-attempt policy. Unsorted input gives the same figures |

These tests form part of the 185 unit tests, all of which passed. CGPA across semesters and the effect of an approved correction were also checked end to end in the API integration tests.

## 5.8 Approval Workflow Testing

| Aspect | How tested | Result |
|---|---|---|
| Every combination of batch status, action and role (120 combinations) is allowed or refused as the transition table states | Unit test | Passed |
| The transition table contains exactly the allowed rows | Unit test | Passed |
| Scores are editable only in draft and returned; registrations only in draft | Unit test | Passed |
| Returning a batch requires a comment; a correction requires a reason | Unit test of the action schemas | Passed |
| A draft that includes a total or grade supplied by the client is refused | Unit test of the action schemas | Passed |
| Draft, submit, review, return, resubmit, approve and publish in sequence | API integration test (lifecycle) | Passed |
| An approved correction replaces the values exactly | API integration test | Passed |
| A lecturer, an officer or a student cannot publish or alter a result by writing to the database | Rules tests | Passed |

## 5.9 Analytics Testing

| Aspect | How tested | Result |
|---|---|---|
| Course statistics (count, scored, remarked, missing, average, highest, lowest, passed, failed, pass rate, grade distribution) match figures computed by hand | Unit test | Passed |
| Merging the statistics of several courses equals the statistics of the combined rows | Unit test | Passed |
| Semester and cumulative figures (units, quality points, GPA, CGPA) | Unit tests and API integration test | Passed |
| Charts and analytics pages display the stored figures correctly in a browser | Manual check and Playwright script | [results to be inserted] |

## 5.10 Usability Evaluation

A usability evaluation with representative users (administrator, lecturer, examination officer and student) has not yet been carried out. It requires access to users at the proposed host organisation: [To be confirmed with the host organisation].

Planned method: [to be decided with the supervisor].

Number and category of participants: [results to be inserted].

Tasks given to participants: [results to be inserted].

Findings: [results to be inserted].

## 5.11 Deployment Verification

The system is deployed on Vercel at https://prj497-srms.vercel.app, with a Firebase project dedicated to it. All data in the deployment is synthetic.

| Check | Result |
|---|---|
| Production build completes | Succeeds |
| Security rules and indexes deployed to the dedicated Firebase project | [results to be inserted] |
| Service credential present only as a Vercel environment variable | By design; confirmation on the deployed project [results to be inserted] |
| A signed-out visit to a protected page is redirected to sign-in | [results to be inserted] |
| Each demonstration role signs in and opens each of its pages without a console or page error (Playwright script) | [results to be inserted] |
| Full lifecycle carried out by hand on the deployed system | [results to be inserted] |

## 5.12 Findings

From the tests that have been run, the following can be stated.

1. The calculation of totals, grades, GPA and CGPA agrees with the expected values in all 185 unit tests, including band boundaries, rounding and repeated courses.
2. The security rules allow each role only the reads in the design and deny every client write, in all 26 rules tests.
3. The server refuses callers without the right identity, role, status or assignment, and the complete result lifecycle, including a return, a resubmission and a correction, runs correctly in all 5 integration tests.
4. A suspension takes effect on a token that is still valid, because the role and status are read from the database on each request.
5. The code passes the type check and the lint check, and the production build succeeds.

Findings on usability, on behaviour in the browser and on the deployed system are not yet available: [results to be inserted].

## 5.13 Limitations

1. A course offering is limited to 400 registered students, so that a whole batch can change state in one database transaction.
2. There is no bulk import from a CSV file. Students are registered and scores are entered through forms. Results can be exported as CSV.
3. There is no offline mode. An internet connection is required.
4. The grading policies (30/70, five-point scale, pass mark of 40) are demonstration defaults. The policies of the proposed host have not been obtained: [To be confirmed with the host organisation].
5. There is no email delivery service other than the password email built into Firebase Authentication. Users are not notified by email when a batch is submitted, returned or published.
6. The system serves a single institution.
7. The approval chain has one review step. Boards of examiners and Senate approval are not modelled, and the Head of Department is not a separate role.
8. Class of degree, carry-over rules and official transcripts are not implemented.
9. There is no automatic backup on the free Firebase plan used for the deployment (Section 4.3.7).
10. The system has been tested with synthetic data only. It has not been evaluated with users, and no load or performance measurement has been made.
11. Approval from the proposed host organisation, interviews and observation have not yet been obtained, so the requirements rest on published documents of other institutions.

## 5.14 Conclusion

The project set out to design and implement a web-based student result management system with secure role-based access and performance analytics. A system was built with four roles, a result workflow that separates entry, review and publication, configurable grading, server-side computation of grades, GPA and CGPA, controlled correction of published results with revision records, an audit log, and analytics for each role. Access control is enforced in two places: the server authorises every write, and the database rules authorise every read and deny all client writes.

The automated tests support the correctness of the calculation logic, the access rules and the result lifecycle: 185 unit tests, 26 security rules tests and 5 API integration tests passed, the type and lint checks are clean, and the production build succeeds. The objectives concerned with design, implementation and automated testing have therefore been met. The evaluation of the system with users, and confirmation of the requirements with the proposed host organisation, remain to be done, and the conclusions of the project are limited accordingly.

## 5.15 Recommendations

1. Obtain approval from the proposed host organisation, study its existing process, and replace the demonstration policies with its verified policies before any real record is entered.
2. Carry out the usability evaluation and the browser tests, and record the results in this chapter.
3. Before use with real data, move to a Firebase plan that supports scheduled backups, and test the restore procedure.
4. Add import of students and scores from CSV files, with a report of rows that fail.
5. Add email notification of workflow events through an email delivery service.
6. Extend the workflow where the host requires it, for example a Head of Department role or a second level of approval.
7. Process larger classes in several transactions with a resumable state, to remove the limit of 400 students.
8. Add class of degree, transcripts and rules for carry-over, according to the host's regulations.
9. Consider multi-factor authentication for the administrator and examination officer roles.
10. As further work, add predictive analytics, for example early identification of students at risk, once enough real data exists.
