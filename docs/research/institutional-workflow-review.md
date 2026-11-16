# Institutional Workflow Review

PRJ 497: Design and Implementation of a Student Result Management System with Secure Role-Based Access and Performance Analytics

## Purpose and status of this note

This note summarises what could be established from public documents about how Nigerian tertiary institutions process student results, and shows how the simplified four-role workflow of the implemented system relates to that practice.

It is a desk review only. The proposed host organisation is Multazam Academy. Approval, interviews, observation of the existing process and the host's own policies have not yet been obtained. Nothing in this note describes Multazam Academy's practice. Every point that depends on the host is marked "[To be confirmed with the host organisation]".

## Sources

Sources that were read:

| Ref | Source | Used for |
|---|---|---|
| S1 | Obafemi Awolowo University (OAU), Examination Regulations: https://eportal.oauife.edu.ng/downloads/ExaminationREgulations.pdf | 40/60 weighting, GPA and CGPA formula, boards of examiners, degree classes |
| S2 | OAU e-portal guide: https://eportal.oauife.edu.ng/portal.pdf | Course allocation by the HOD, score loading by the allocated lecturer, HOD approval |
| S3 | University of Ilorin, Department of Electrical and Electronics Engineering, curriculum page: https://eee.engineering.unilorin.edu.ng/about/curriculum-program/ | 30/70 weighting, five-point scale |
| S4 | University of Nigeria, Nsukka (UNN), Faculty of Social Sciences page: https://socialscs.unn.edu.ng/?p=436 | 30/70 weighting, treatment of grade E, change-of-grade card |
| S5 | Daily Trust, "Universities' new grading regime": https://dailytrust.com/universities-new-grading-regime/ | Variation in pass mark (40 against 45) |
| S6 | University of Ibadan, Registry, Examinations Unit: https://registry.ui.edu.ng/examination | Central processing of results for Senate approval |
| S7 | Lagos State University (LASU) community page: https://community.lidc.lasu.edu.ng/ | Central result processing unit |
| S8 | Public PHP/MySQL student result project: https://github.com/Stanloski/BSC-imp | Reviewed for ideas only. The repository carries no licence, so no code was copied or adapted |

Sources that could not be read, and are therefore not relied on:

| Source | Reason |
|---|---|
| erps.nwu.edu.ng | The server returned HTTP 500 |
| Kwara State Polytechnic results portal | Only a login page is public |
| Ahmadu Bello University examinations office page | Connection refused |
| NUC Core Curriculum and Minimum Academic Standards (CCMAS) | The text could not be obtained |

Because the NUC CCMAS text was not read, no statement in the report is attributed to it. Any reference to national minimum standards in the final report needs a source [citation to be added].

## Findings by question

### 1. How are students and staff identified?

The public sources describe students by matriculation or registration number and describe staff access as tied to a staff account on the institutional portal (S2). The sources do not describe the account creation procedure in detail.

In the implemented system the student record identifier is the normalised registration number, which makes a duplicate record impossible. Each student and staff member has one Firebase Authentication account created by the administrator. There is no public sign-up.

Host format of registration numbers and staff numbers: [To be confirmed with the host organisation].

### 2. How are courses allocated to lecturers?

In the OAU portal the Head of Department (HOD) allocates courses to lecturers, and a lecturer can load scores only for the courses allocated to them and only for students registered for those courses (S2).

In the implemented system the administrator creates a course offering for a semester and assigns one to five lecturers to it. The server refuses a score entry from a lecturer who is not assigned to the offering, and the Firestore rules refuse the read.

Who allocates courses at the host: [To be confirmed with the host organisation].

### 3. How are scores entered?

Institutions divide the 100 marks between continuous assessment (CA) and the examination. The University of Ilorin EEE department, UNN and others use 30 for CA and 70 for the examination (S3, S4). OAU regulations use 40 and 60 (S1). The lecturer enters the two components and the system derives the total.

In the implemented system the weighting is a setting. The demonstration default is 30/70. Each offering stores a snapshot of the policy in force when it was created, so a later change in policy does not alter an existing batch.

### 4. What is the approval chain?

The sources describe a chain with several levels:

- OAU: the lecturer loads scores and the HOD approves them on the portal (S2). Results are then considered by the departmental board of examiners and the faculty board of examiners, and final results require Senate approval (S1).
- University of Ibadan: the Examinations Unit of the Registry processes results for Senate approval (S6).
- LASU: a central result processing unit handles results (S7).

The implemented system reduces this chain to three steps: the lecturer submits, the examination officer reviews and either approves or returns with a comment, and the administrator publishes. Review and publication are held by different roles.

### 5. How are grades, GPA and CGPA computed?

The five-point scale published by the University of Ilorin EEE department is: A 70 and above (5 points), B 60 to 69 (4), C 50 to 59 (3), D 45 to 49 (2), E 40 to 44 (1), F 0 to 39 (0) (S3).

GPA for a semester is the sum of (course units multiplied by grade point) divided by the sum of units. CGPA applies the same formula to all units taken to date (S1).

OAU degree classes (S1): First Class 4.50 to 5.00; Second Class Upper 3.50 to 4.49; Second Class Lower 2.40 to 3.49; Third Class 1.50 to 2.39; Pass 1.00 to 1.49.

The implemented system uses the five-point scale above as a demonstration default and computes GPA and CGPA with the same formula. It does not compute a class of degree.

### 6. How are corrections made after release?

UNN uses a change-of-grade card to correct a result that has already been recorded (S4). The principle is that a released result is not edited directly: a correction is a documented request that someone else approves.

The implemented system follows the same principle. A lecturer requests a correction to a published result with a reason. The examination officer approves or rejects it. On approval the old values are copied to an immutable revision record before the new values are written.

### 7. What reports are produced?

The sources refer to course result sheets considered by boards of examiners and to individual student results. The exact formats are not published in the sources read.

The implemented system produces a printable student result sheet per semester, course result sheets and reports for the administrator and examination officer, and CSV exports of result tables.

Formats required by the host (for example broadsheets or transcripts): [To be confirmed with the host organisation].

### 8. Where do institutions disagree?

| Matter | Variation found | Consequence for the design |
|---|---|---|
| CA and examination weighting | 30/70 (Unilorin EEE, UNN) against 40/60 (OAU) | Weighting is a setting, validated to total 100 |
| Pass mark | 40 in some institutions, 45 in others. UNN treats E as a marginal failure (S4, S5) | Pass mark and grade bands are settings |
| Approval chain | HOD approval and boards of examiners (OAU); central units (UI, LASU) | A simplified chain is implemented; see the mapping below |
| Repeated courses in CGPA | Not established from the sources read | A setting: all attempts or best attempt |

## Mapping of the four-role workflow to institutional practice

| Institutional actor or step (from sources) | Role or step in the system | Note |
|---|---|---|
| HOD allocates courses (S2) | Administrator creates the offering and assigns lecturers | The HOD is not a separate role |
| Lecturer loads scores for allocated courses and registered students only (S2) | Lecturer enters CA and examination scores for assigned offerings; rows exist only for registered students | Enforced on the server and in the Firestore rules |
| HOD approval; departmental and faculty boards of examiners (S1, S2) | Examination officer reviews, then approves or returns with a comment | Several levels of review are merged into one role |
| Senate approval and release (S1, S6) | Administrator publishes the approved batch | The system does not model Senate |
| Change-of-grade card (S4) | Correction request by the lecturer, decision by the examination officer, revision record kept | |
| Central result processing unit (S6, S7) | Server-side computation of totals, grades, GPA and CGPA | No role can enter a total or a grade by hand |
| Student checks result on a portal | Student sees own published results only | |

Batch states in the system: draft, submitted, under review, returned, approved, published.

## What the simplification leaves out

- There is one review level. Departmental board, faculty board and Senate are not separate steps.
- The HOD is not a role. Course allocation is done by the administrator.
- Class of degree, carry-over rules, probation and withdrawal rules are not implemented.
- The system serves one institution.

## Items to be confirmed with the host organisation

1. Whether the host is organised by semesters and credit units or by terms and percentage reports. The system has a setting for either structure. [To be confirmed with the host organisation]
2. CA and examination weighting, grade bands and pass mark. [To be confirmed with the host organisation]
3. Who enters, who reviews and who releases results. [To be confirmed with the host organisation]
4. Procedure for correcting a released result. [To be confirmed with the host organisation]
5. Report formats required. [To be confirmed with the host organisation]
6. Treatment of repeated courses. [To be confirmed with the host organisation]
7. Permission to use the host's name and to observe or interview staff. [To be confirmed with the host organisation]
