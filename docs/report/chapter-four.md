# CHAPTER FOUR

# EXTERNAL INTERFACE REQUIREMENTS AND DEPENDENCIES

> Note on the change of technology. The original draft of this chapter named PHP, MySQL, Bootstrap and XAMPP as the implementation stack. The system was built instead with React, Vite, TypeScript and Tailwind CSS in the browser, Firebase Authentication and Cloud Firestore for identity and data, and a Vercel Function using the Firebase Admin SDK for every write. This chapter describes the stack as built. The change is subject to the supervisor's approval.
>
> The proposed host organisation is Multazam Academy. Host equipment, network and policies have not yet been obtained and are marked "[To be confirmed with the host organisation]".

## 4.1 Introduction

This chapter specifies the external interfaces of the Student Result Management System and the components it depends on. Section 4.2 covers the user, hardware, software and communication interfaces. Section 4.3 covers the dependencies: database, programming languages and frameworks, web server, browser, network, security, and backup and recovery. Section 4.4 summarises the chapter. Section 4.5 describes the implementation by listing the pages provided for each role and the screenshots to be included.

Version numbers are the version ranges declared in the project's `package.json`.

## 4.2 External Interface Requirements

### 4.2.1 User Interface

The user interface is a single-page web application displayed in a web browser. Its requirements are:

1. Public pages: a landing page, sign-in, account activation, forgotten password, and the page that completes a password link.
2. After sign-in each user is taken to the home page of their role: `/admin`, `/lecturer`, `/officer` or `/student`. A user who opens a page of another role is shown an "unauthorised" page. A signed-out user who opens a protected page is sent to sign-in. Separate pages are shown for a suspended account and an expired session.
3. Each role has a dashboard layout with its own navigation menu. Only the pages of that role are listed.
4. Data is presented in tables with search, filters and paging where lists are long. Forms validate input and show an error message beside the field concerned.
5. Score entry is a table of registered students with fields for CA, examination and remark. The total and grade are previewed as scores are typed. The stored values are those computed by the server.
6. The state of a result batch (Draft, Submitted, Under review, Returned, Approved, Published) is shown as a labelled badge. Only the actions allowed in the current state and for the current role are offered.
7. Actions that cannot easily be undone, such as publishing a batch or suspending an account, ask for confirmation.
8. Analytics are shown as summary figures and charts (grade distribution, pass rate, GPA trend).
9. Result sheets and reports have a print layout, and tables can be downloaded as CSV files.
10. Where the grading policy in force is the demonstration default, the interface labels it as a demonstration value.

Usability has not yet been evaluated with users: [results to be inserted].

### 4.2.2 Hardware Interface

The system has no direct interface to special hardware. Its hardware requirements are those of its users' devices.

| Item | Requirement |
|---|---|
| Client device | A desktop computer, laptop, tablet or smartphone able to run a current web browser |
| Display | Score entry and reports are best used on a laptop or desktop screen |
| Printer | Optional, for result sheets and reports, through the browser's print function |
| Server hardware | None owned or managed by the institution. The application, the server function and the database run on the infrastructure of Vercel and Google Firebase |
| Development machine | A computer able to run Node.js 22 or later and Java 17 or later (Java is needed for the Firebase emulators) |

Devices available to staff and students at the host: [To be confirmed with the host organisation].

### 4.2.3 Software Interface

| Interface | Component | Purpose |
|---|---|---|
| Identity | Firebase Authentication (Firebase JavaScript SDK `firebase` ^13.3.0) | Sign-in with email and password, password emails, issue of ID tokens |
| Data, read | Cloud Firestore through the Firebase JavaScript SDK | The browser reads documents directly. Each read is filtered by `firestore.rules` |
| Data, write | Firebase Admin SDK (`firebase-admin` ^14.5.1) inside the server function | Verification of ID tokens, transactions, audit entries, creation of accounts |
| Application programming interface | One endpoint, `POST /api` | Receives `{ action, input }` with the header `Authorization: Bearer <ID token>` and returns `{ ok: true, data }` or `{ ok: false, error: { code, message, details } }` |
| Hosting | Vercel | Serves the built application and runs the function |
| Operating system | Any operating system with a supported browser | No software is installed on the client |

The interface defines seven error codes: `unauthenticated` (HTTP 401), `account_inactive` (403), `forbidden` (403), `invalid_input` (400), `not_found` (404), `conflict` (409) and `internal` (500).

The system does not exchange data with any other institutional system. Integration with an existing portal at the host, if one exists: [To be confirmed with the host organisation].

### 4.2.4 Communication Interface

1. All communication between the browser and the hosting service, the server function, Firebase Authentication and Cloud Firestore uses HTTPS.
2. Requests to the server function carry a JSON body and the Firebase ID token in the Authorization header. Only the POST method is accepted.
3. Reads from Cloud Firestore are made by the Firebase SDK over its own secure connection to the Firebase service.
4. Email is used only for the password message sent by Firebase Authentication when an account is activated or a password is reset. The system has no other email or SMS service.
5. A one-time set-up link for a new account is generated by the server and handed to the account owner by the administrator.

## 4.3 System Dependencies

### 4.3.1 Database

The database is Cloud Firestore, a hosted document database, in a Firebase project dedicated to this system. Data is organised in fifteen collections: settings, policyHistory, users, students, departments, programmes, sessions, semesters, courses, offerings, registrations, results (with a revisions sub-collection), corrections, summaries and auditLogs. The design is given in Section 3.12.

The system depends on:

- the security rules file `firestore.rules`, which must be deployed with the application;
- the composite indexes defined in `firestore.indexes.json`, which must be deployed for the list queries to run;
- Firestore transactions, used to move a batch and all its result rows from one state to another together.

For development and testing, the Firebase Local Emulator Suite (`firebase-tools` ^13.35.1) provides local Authentication and Firestore services under the project name `demo-prj497`.

### 4.3.2 Programming and Framework

| Layer | Technology | Declared version |
|---|---|---|
| Language | TypeScript (browser, server, tests) | ~7.0.2 |
| User interface library | React and React DOM | ^19.3.1 |
| Build tool and development server | Vite, with `@vitejs/plugin-react` | ^8.3.6, ^6.1.2 |
| Styling | Tailwind CSS, with `@tailwindcss/vite` | ^4.3.5 |
| Routing | React Router (`react-router-dom`) | ^7.18.5 |
| Forms | React Hook Form, with `@hookform/resolvers` | ^7.92.0, ^7.0.6 |
| Validation | Zod (input schemas shared by browser and server) | ^4.6.7 |
| Charts | Recharts | ^3.10.1 |
| Icons | lucide-react | ^1.73.0 |
| Fonts | Geist and Newsreader (`@fontsource-variable`) | ^5.3.0 |
| Firebase client | `firebase` | ^13.3.0 |
| Firebase server | `firebase-admin` | ^14.5.1 |
| Server bundling | esbuild (bundles the function to `api/index.js`) | ^0.28.2 |
| Local server and scripts | tsx | ^4.23.15 |
| Unit and integration testing | Vitest | ^5.1.0 |
| Rules testing | `@firebase/rules-unit-testing` | ^6.0.0 |
| Browser testing | Playwright (`@playwright/test`) | ^1.65.1 |
| Lint | oxlint | ^1.90.0 |
| Runtime | Node.js | 22 or later |

### 4.3.3 Web Server

There is no web server managed by the institution and no Apache or XAMPP installation. The built application is a set of static files served by Vercel. The server-side logic is a single Vercel Function (`api/index.js`, maximum duration 30 seconds) that handles every write. Requests to `/api/...` are routed to the function, and every other path is rewritten to `index.html` so that routing is handled by the application in the browser.

The demonstration deployment is at https://prj497-srms.vercel.app. During development the same handler runs as a local Node.js server on port 8787, and the Vite development server on port 5173 forwards `/api` to it.

### 4.3.4 Browser

The system requires a current version of a standards-compliant browser with JavaScript enabled, such as Google Chrome, Microsoft Edge, Mozilla Firefox or Safari. The automated browser check in the project runs on Chrome through Playwright. Testing on other browsers and on mobile devices: [results to be inserted].

Browsers in use at the host: [To be confirmed with the host organisation].

### 4.3.5 Network

An internet connection is required at all times, because the application, the function and the database are hosted services. There is no offline mode. The system does not depend on a local area network or on any server within the institution. The bandwidth needed has not been measured: [results to be inserted].

Network availability at the host: [To be confirmed with the host organisation].

### 4.3.6 Security

The system depends on the following for its security:

1. Firebase Authentication for the storage of passwords and the issue and signing of ID tokens.
2. HTTPS for all traffic, provided by Vercel and Firebase.
3. The Firestore security rules, which deny all writes from clients and limit reads by role, ownership and assignment.
4. The server function, which verifies the token, reads the current role and status from `users/{uid}`, checks the permission and the scope, validates the input and writes the audit entry.
5. The service account credential, held only as an environment variable on Vercel (`FIREBASE_SERVICE_ACCOUNT`) and never stored in the repository or sent to the browser.
6. The administrator, who creates accounts. There is no public registration.

The Firebase configuration values used by the browser are public identifiers and are not secrets. Protection of the data rests on items 3 to 5.

Host policies on passwords, account ownership and data protection: [To be confirmed with the host organisation].

### 4.3.7 Backup and Recovery

The demonstration deployment uses the free plan of Firebase. On this plan Cloud Firestore does not make automatic backups, and no scheduled backup has been set up for this project. This is a limitation of the current deployment.

The recovery options that exist are:

1. Manual export. A holder of the project credential can export the database on request, either with a managed export to a Cloud Storage bucket (which requires a billing account on the project) or with a script that reads each collection through the Admin SDK and writes it to files. Neither is automated in this project, and no export script is included in the repository.
2. Revision records. A corrected result keeps its earlier values in `results/{id}/revisions`, and the audit log holds the before and after values of each change. These support the tracing and reversal of individual changes. They are not a backup of the database.
3. Rebuilding derived data. Student summaries (GPA and CGPA) are derived from published results and are rebuilt by the server on publication and correction.
4. Source code. The application, rules and indexes are in the project repository and can be redeployed. The demonstration data is synthetic and can be recreated with the seed script.

For use with real records, scheduled backups on a paid plan, a retention period and a tested restore procedure would be required. Retention requirements of the host: [To be confirmed with the host organisation].

## 4.4 Summary

The system presents a browser-based user interface, needs no special hardware, and interfaces with Firebase Authentication, Cloud Firestore and one server endpoint over HTTPS. It depends on Cloud Firestore and its rules and indexes, on TypeScript, React 19, Vite and Tailwind CSS, on Vercel for hosting and the server function, on a current browser and an internet connection. The stack differs from the PHP, MySQL, Bootstrap and XAMPP stack named in the original draft, subject to the supervisor's approval. Automatic backup is not available in the current deployment.

## 4.5 Implementation

### 4.5.1 Pages by role

Public and shared pages

| Route | Page |
|---|---|
| `/` | Landing page |
| `/sign-in` | Sign in |
| `/activate` | Activate account |
| `/forgot-password` | Forgotten password |
| `/auth/action` | Set or reset password from an emailed or one-time link |
| `/account` | Own account and password (all roles) |
| `/unauthorized`, `/suspended`, `/session-expired`, not found | Status pages |

Administrator

| Route | Page |
|---|---|
| `/admin` | Overview |
| `/admin/students`, `/admin/students/:id` | Student list and student detail |
| `/admin/staff` | Staff accounts, roles, status and set-up links |
| `/admin/academic` | Departments, programmes, courses, sessions and semesters |
| `/admin/offerings`, `/admin/offerings/:id` | Course offerings, lecturers and registrations |
| `/admin/results` | Result batches and publication |
| `/admin/analytics` | Institution analytics |
| `/admin/reports` | Reports, print and CSV export |
| `/admin/settings` | Institution settings and grading policy |
| `/admin/audit` | Audit log |

Lecturer

| Route | Page |
|---|---|
| `/lecturer` | Overview |
| `/lecturer/courses` | Assigned courses |
| `/lecturer/courses/:offeringId` | Score entry, draft, submission, class sheet |
| `/lecturer/submissions` | Submitted batches and their status |
| `/lecturer/corrections` | Correction requests |
| `/lecturer/analytics` | Course analytics |

Examination Officer

| Route | Page |
|---|---|
| `/officer` | Overview |
| `/officer/reviews`, `/officer/reviews/:offeringId` | Review queue and review of one batch |
| `/officer/corrections` | Decide correction requests |
| `/officer/analytics` | Analytics |
| `/officer/reports` | Reports |

Student

| Route | Page |
|---|---|
| `/student` | Overview |
| `/student/courses` | Registered courses |
| `/student/results` | Published results by semester |
| `/student/results/:semesterId` | Printable result sheet |
| `/student/performance` | GPA and CGPA trend |
| `/student/history` | Academic history |

### 4.5.2 Screenshots

The screenshots are taken from the system running with synthetic data. File names follow those produced by the project's browser script in `docs/screenshots/`.

- Figure 4.1: Landing page (docs/screenshots/landing.png) [insert screenshot]
- Figure 4.2: Sign-in page (docs/screenshots/sign-in.png) [insert screenshot]
- Figure 4.3: Administrator overview (docs/screenshots/admin-admin.png) [insert screenshot]
- Figure 4.4: Student management (docs/screenshots/admin-admin-students.png) [insert screenshot]
- Figure 4.5: Staff accounts (docs/screenshots/admin-admin-staff.png) [insert screenshot]
- Figure 4.6: Academic structure (docs/screenshots/admin-admin-academic.png) [insert screenshot]
- Figure 4.7: Course offerings (docs/screenshots/admin-admin-offerings.png) [insert screenshot]
- Figure 4.8: Result batches and publication (docs/screenshots/admin-admin-results.png) [insert screenshot]
- Figure 4.9: Administrator analytics (docs/screenshots/admin-admin-analytics.png) [insert screenshot]
- Figure 4.10: Administrator reports (docs/screenshots/admin-admin-reports.png) [insert screenshot]
- Figure 4.11: Settings and grading policy (docs/screenshots/admin-admin-settings.png) [insert screenshot]
- Figure 4.12: Audit log (docs/screenshots/admin-admin-audit.png) [insert screenshot]
- Figure 4.13: Account page (docs/screenshots/admin-account.png) [insert screenshot]
- Figure 4.14: Lecturer overview (docs/screenshots/lecturer-lecturer.png) [insert screenshot]
- Figure 4.15: Lecturer's assigned courses (docs/screenshots/lecturer-lecturer-courses.png) [insert screenshot]
- Figure 4.16: Score entry for a course (docs/screenshots/lecturer-course-results.png) [insert screenshot]
- Figure 4.17: Lecturer's submissions (docs/screenshots/lecturer-lecturer-submissions.png) [insert screenshot]
- Figure 4.18: Lecturer's correction requests (docs/screenshots/lecturer-lecturer-corrections.png) [insert screenshot]
- Figure 4.19: Lecturer analytics (docs/screenshots/lecturer-lecturer-analytics.png) [insert screenshot]
- Figure 4.20: Examination officer overview (docs/screenshots/officer-officer.png) [insert screenshot]
- Figure 4.21: Review queue (docs/screenshots/officer-officer-reviews.png) [insert screenshot]
- Figure 4.22: Review of one batch (docs/screenshots/officer-review-detail.png) [insert screenshot]
- Figure 4.23: Correction decisions (docs/screenshots/officer-officer-corrections.png) [insert screenshot]
- Figure 4.24: Examination officer analytics (docs/screenshots/officer-officer-analytics.png) [insert screenshot]
- Figure 4.25: Examination officer reports (docs/screenshots/officer-officer-reports.png) [insert screenshot]
- Figure 4.26: Student overview (docs/screenshots/student-student.png) [insert screenshot]
- Figure 4.27: Student's registered courses (docs/screenshots/student-student-courses.png) [insert screenshot]
- Figure 4.28: Student's results (docs/screenshots/student-student-results.png) [insert screenshot]
- Figure 4.29: Printable result sheet (docs/screenshots/student-result-sheet.png) [insert screenshot]
- Figure 4.30: Student performance (docs/screenshots/student-student-performance.png) [insert screenshot]
- Figure 4.31: Student history (docs/screenshots/student-student-history.png) [insert screenshot]

Figures 4.16, 4.22 and 4.29 are detail pages that the browser script does not capture. Their files do not yet exist and must be captured by hand.
