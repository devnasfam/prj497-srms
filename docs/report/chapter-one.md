# CHAPTER ONE

# INTRODUCTION

> Draft note: the proposed host organisation for this project is Multazam Academy. Approval from the host, interviews, observation and the host's policies have not yet been obtained. Statements that depend on the host are marked "[To be confirmed with the host organisation]". General claims that need a published source are marked "[citation to be added]".

## 1.1 Background of the Study

Every educational institution records the marks its students obtain, converts those marks to grades, and reports the outcome to students and to the bodies that approve results. The record is used for progression, graduation and transcripts, so its accuracy and the control of who may change it are central concerns.

In Nigerian tertiary institutions a course result is normally made up of a continuous assessment (CA) mark and an examination mark that together total 100. Published regulations show that the weighting differs between institutions: the Department of Electrical and Electronics Engineering of the University of Ilorin and the University of Nigeria, Nsukka use 30 marks for CA and 70 for the examination (University of Ilorin, https://eee.engineering.unilorin.edu.ng/about/curriculum-program/; University of Nigeria, https://socialscs.unn.edu.ng/?p=436), while Obafemi Awolowo University (OAU) uses 40 and 60 (OAU Examination Regulations, https://eportal.oauife.edu.ng/downloads/ExaminationREgulations.pdf). The total is converted to a letter grade and a grade point, commonly on a five-point scale, and the grade point average (GPA) is the sum of course units multiplied by grade points, divided by the sum of units. The cumulative grade point average (CGPA) applies the same formula to all units taken to date (OAU Examination Regulations).

A result also passes through several hands before a student sees it. In the OAU portal the Head of Department allocates courses, the lecturer loads scores only for allocated courses and registered students, and the Head of Department approves (https://eportal.oauife.edu.ng/portal.pdf). Results are then considered by boards of examiners, and final results require Senate approval. The University of Ibadan describes an Examinations Unit that processes results for Senate approval (https://registry.ui.edu.ng/examination).

Where this process is carried out on paper or in separate spreadsheet files, the computation is repeated by hand, several copies of the same record exist, and it is difficult to show who changed a mark and when [citation to be added]. A web-based system can hold one copy of the record, compute grades by one rule, restrict each user to the actions of their role, and keep a log of every change.

This project designs and implements such a system. It has four roles (administrator, lecturer, examination officer and student), an approval workflow, server-side computation of grades, GPA and CGPA, and analytics on performance. The proposed host organisation is Multazam Academy. The current method of result processing at the host has not yet been studied: [To be confirmed with the host organisation].

## 1.2 Statement of the Problem

The problems this project addresses are those generally associated with manual and spreadsheet-based result processing [citation to be added]. They have not yet been verified at the proposed host, and the list below will be revised after the host has been consulted [To be confirmed with the host organisation].

1. Totals, grades, GPA and CGPA computed by hand or in separate files are open to arithmetic and transcription errors.
2. Where a file or a shared login can be opened by several people, there is no reliable control over who may enter, change or release a result.
3. A result may reach students before it has been checked by a second person, or a checked result may be altered afterwards without a record.
4. Corrections to released results are difficult to trace when the old value is overwritten.
5. Students depend on notice boards or office visits to see results and cannot easily see their history.
6. Summaries such as pass rate, grade distribution and GPA trend require further manual work, so they are seldom produced.

## 1.3 Aim and Objectives

The aim of the project is to design and implement a web-based student result management system with secure role-based access and performance analytics.

The objectives are to:

1. review how results are processed in Nigerian tertiary institutions from published regulations, and derive the requirements of the system;
2. design a data model for students, staff, academic structure, course offerings, registrations and results;
3. implement authentication and role-based access control for four roles, enforced on the server and in the database security rules;
4. implement a result workflow with the states draft, submitted, under review, returned, approved and published, in which review and publication are held by different roles;
5. implement configurable computation of totals, grades, GPA and CGPA that is carried out only on the server;
6. implement a controlled procedure for correcting published results that preserves the previous values, and an audit log of every change;
7. provide performance analytics for students, lecturers, the examination officer and the administrator;
8. test the system and report the results.

## 1.4 Significance of the Study

The system is expected to be useful in the following ways. These are expected benefits of the design. They have not been measured with users.

- For the institution: one record of results, computed by one rule, with a log of who did what.
- For lecturers: score entry with validation against the maximum marks, a preview of the grade, and a clear state for each batch.
- For the examination officer: a list of submitted batches with statistics and checks to support review.
- For students: access to their own published results, GPA, CGPA and history, and a printable result sheet.
- For other students and developers: a documented example of enforcing access control in two places (an application server and database rules) with automated tests of both.

## 1.5 Scope of the Study

The project covers:

- management of students, staff accounts, departments, programmes, courses, sessions and semesters by the administrator;
- course offerings per semester, assignment of lecturers and registration of students for offerings;
- entry of CA and examination scores, with remark codes for absent, incomplete, exempt and withdrawn;
- the approval workflow and publication;
- correction of published results with revision history;
- configurable assessment weighting, grade bands, pass mark and treatment of repeated courses;
- GPA and CGPA per student, statistics per course, and analytics pages for each role;
- printable result sheets and reports, and export of tables as CSV files;
- an audit log.

The system serves one institution. It is deployed for demonstration on Vercel at https://prj497-srms.vercel.app with a dedicated Firebase project. All data in the deployment is synthetic.

The project does not cover fee payment, admission, course registration by students themselves, timetabling, class of degree, transcripts in an official format, or integration with any existing portal.

## 1.6 Limitations of the Study

1. Approval from the proposed host organisation has not yet been obtained. No interviews or observations have been carried out, so the requirements are derived from published regulations of other institutions and from general practice.
2. The grading policies in the system (30/70 weighting, five-point scale, pass mark of 40) are sample defaults and are not the regulations of the host or of any institution.
3. The approval chain is simplified to one review step and one publication step. Boards of examiners and Senate are not modelled.
4. The system has been tested with synthetic data only. Evaluation with real users has not yet been carried out [results to be inserted].
5. Some sources could not be read during the desk review (see docs/research/institutional-workflow-review.md), including the text of the NUC Core Curriculum and Minimum Academic Standards.
6. A course offering is limited to 400 registered students, the system requires an internet connection, and scores cannot be imported from a file.

## 1.7 Organisation of the Report

Chapter One introduces the study: its background, problem, aim, objectives, significance, scope and limitations. Chapter Two reviews literature on result management systems, authentication, role-based access control and performance analytics, and identifies the gap the project addresses. Chapter Three presents the methodology, the requirements and the design of the system, including the permission matrix, the database design and the diagrams. Chapter Four presents the external interface requirements and dependencies of the system and describes the implementation. Chapter Five presents testing, findings, limitations, conclusion and recommendations.
