# CHAPTER TWO

# LITERATURE REVIEW

> Draft note: the general literature in this chapter is described by concept only. Each "[citation to be added]" marks a statement for which a published reference must be found and read before submission. No reference has been invented. Statements about Nigerian practice cite the public documents that were actually read; the full list is in docs/research/institutional-workflow-review.md.

## 2.1 Introduction

This chapter reviews work related to the project under ten headings: result management systems, traditional processing, web-based systems, authentication, role-based access control, performance analytics, related Nigerian practice, limitations of existing approaches, the research gap, and the contribution of this project.

## 2.2 Result Management Systems

A result management system is an information system that records the marks awarded to students, derives grades and summary measures from them, and reports them to authorised users. It is usually one part of a wider student information system that also covers admission, registration and fees [citation to be added].

The core functions described for such systems are the same across the literature: keeping records of students and courses, capturing scores, computing grades and averages, producing result sheets and transcripts, and controlling access [citation to be added]. Systems differ in how far they go beyond storage and computation, in particular whether they model the approval of a result before release and whether they keep a history of changes.

## 2.3 Traditional Result Processing

In the traditional method, lecturers record scores on paper score sheets or in spreadsheet files, compute totals and grades, and pass the sheets to an examination officer or departmental office, where GPA and CGPA are computed and broadsheets are prepared for consideration by a board of examiners [citation to be added].

The weaknesses commonly reported for this method are errors in computation and transcription, delay in the release of results, several inconsistent copies of the same record, the risk of loss or damage, and weak control over alteration [citation to be added]. Spreadsheets reduce arithmetic errors but do not by themselves solve the problems of access control, of several copies, or of tracing a change.

## 2.4 Web-Based Result Systems

Web-based systems place the record in one database reached through a browser. A common architecture in student projects and small institutional systems is a server-side scripting language with a relational database, for example PHP with MySQL, in which the server renders pages and performs every read and write [citation to be added]. One public project of this kind was examined during this study (https://github.com/Stanloski/BSC-imp). It has no licence and was reviewed for ideas only; no code was taken from it.

A more recent pattern is the single-page application, in which a JavaScript client renders the interface and communicates with hosted back-end services for identity and data [citation to be added]. Managed platforms of this kind provide authentication, a document database and declarative security rules that the platform evaluates on every request from a client. This reduces the amount of server code, but it moves part of the access control into the rules, which must then be written and tested with the same care as application code [citation to be added].

## 2.5 Authentication

Authentication establishes who a user is. Password-based authentication remains the most common method in web systems. Accepted practice includes storing only salted hashes of passwords, limiting repeated attempts, sending credentials only over encrypted connections, and giving each user a separate account rather than a shared one [citation to be added].

Token-based authentication is widely used with single-page applications. After sign-in the client holds a short-lived signed token and presents it with each request, and the server verifies the signature before acting [citation to be added]. A known weakness arises when authorisation data such as a role is embedded in the token: a change to the role or a suspension does not take effect until the token expires, unless the server also consults a current record [citation to be added]. This point informed the design in Chapter Three.

Account provisioning is a related concern. In an institutional system, open self-registration is inappropriate because the set of valid users is already known. Accounts are created by an administrator from the institutional record, and the owner sets a password through a verified channel [citation to be added].

## 2.6 Role-Based Access Control

Role-based access control (RBAC) assigns permissions to roles and roles to users, so that a user's permissions follow from the role held rather than from individual grants. The model is well established in the access control literature and has been standardised [citation to be added]. Three ideas from that literature are relevant here.

The first is least privilege: a role should carry only the permissions needed for its duties [citation to be added]. The second is separation of duties: a sensitive operation should require more than one role, so that no single user can both create and approve a record [citation to be added]. In result processing this corresponds to separating the entry of scores from their review and from their release. The third is that pure RBAC is often not enough, because access also depends on a relationship between the user and the record. A lecturer may enter scores, but only for courses assigned to that lecturer, and a student may read results, but only their own. This is variously described as scoped, ownership-based or attribute-based access control [citation to be added].

The literature on web application security also stresses that access control must be enforced on the server. Hiding a button in the interface does not prevent a request from being sent directly, and failures of this kind are a commonly reported class of web vulnerability [citation to be added].

## 2.7 Performance Analytics

Learning analytics is the collection, analysis and reporting of data about learners for the purpose of understanding and improving learning [citation to be added]. Work in this field ranges from descriptive analytics, which summarise what has happened, to predictive analytics, which estimate outcomes such as the risk of failure [citation to be added].

For result data, descriptive measures are the most common: mean, highest and lowest score, pass rate, grade distribution for a course, and GPA trend for a student [citation to be added]. These measures are usually presented on dashboards with charts. Authors caution that such measures depend on the quality of the underlying data and on consistent treatment of special cases, for example an absent student, who should not be counted as scoring zero [citation to be added]. This project is limited to descriptive analytics.

## 2.8 Related Nigerian Practice

Public documents from Nigerian universities were read to establish how results are processed. The findings are summarised here and set out in full in the research note.

Assessment weighting varies. The Department of Electrical and Electronics Engineering of the University of Ilorin and the University of Nigeria, Nsukka (UNN) use 30 marks for continuous assessment and 70 for the examination (https://eee.engineering.unilorin.edu.ng/about/curriculum-program/; https://socialscs.unn.edu.ng/?p=436). The OAU regulations use 40 and 60 (https://eportal.oauife.edu.ng/downloads/ExaminationREgulations.pdf).

A five-point scale is common: A for 70 and above (5 points), B for 60 to 69 (4), C for 50 to 59 (3), D for 45 to 49 (2), E for 40 to 44 (1) and F for 0 to 39 (0) (University of Ilorin EEE). GPA is the sum of units multiplied by grade points divided by the sum of units, and CGPA is taken over all units to date (OAU regulations). The OAU degree classes are First Class 4.50 to 5.00, Second Class Upper 3.50 to 4.49, Second Class Lower 2.40 to 3.49, Third Class 1.50 to 2.39 and Pass 1.00 to 1.49.

The pass mark is not uniform. Some institutions pass at 40 and others at 45, and UNN treats grade E as a marginal failure (https://socialscs.unn.edu.ng/?p=436; https://dailytrust.com/universities-new-grading-regime/).

The approval chain has several levels. In the OAU portal the Head of Department allocates courses, a lecturer loads scores only for allocated courses and registered students, and the Head of Department approves (https://eportal.oauife.edu.ng/portal.pdf). OAU results pass through departmental and faculty boards of examiners, and final results require Senate approval. At the University of Ibadan the Examinations Unit processes results for Senate approval (https://registry.ui.edu.ng/examination). Lagos State University has a central result processing unit (https://community.lidc.lasu.edu.ng/). For corrections, UNN uses a change-of-grade card.

Four sources could not be read: the erps.nwu.edu.ng site returned an HTTP 500 error, the Kwara State Polytechnic results portal shows only a login page, the Ahmadu Bello University examinations office page refused the connection, and the text of the NUC Core Curriculum and Minimum Academic Standards could not be obtained. No statement in this report relies on them.

The practice of the proposed host organisation, Multazam Academy, is not yet known: [To be confirmed with the host organisation].

## 2.9 Limitations of Existing Approaches

From the review, the following limitations are noted. Items 1 to 4 are general observations about small result systems and student projects of the kind described in Section 2.4, and each needs supporting references [citation to be added].

1. Access control is often enforced only in the interface or by a single role check at sign-in, without a check on each request and without scoping to the user's own courses or records.
2. Grading rules are often fixed in the program code, although Section 2.8 shows that weighting, pass mark and grade bands differ between institutions.
3. Many systems store a result as soon as it is entered and show it to students at once, without a review step or a separate release step.
4. A correction commonly overwrites the stored value, leaving no record of the earlier value or of who approved the change.
5. Institutional portals that do implement allocation and approval, such as the one described in the OAU guide, are not available for study or reuse, so their internal controls cannot be examined.
6. Published project reports seldom include automated tests of the access rules themselves [citation to be added].

## 2.10 Research Gap

The gap identified is the absence, in the small-scale systems reviewed, of one design that combines all of the following: access control enforced on every request in more than one layer and scoped to assignment and ownership; an explicit approval workflow that separates entry, review and release; grading policy held as data, with the policy in force recorded against each batch of results; correction of released results through a request and decision that preserves the earlier values; and automated tests that demonstrate each of these properties. This statement of the gap is provisional until the references marked above have been added.

## 2.11 Contribution of This Project

The project contributes a working system with the following properties, each described in Chapter Three and tested in Chapter Five:

1. Four roles with a single permission table, checked by the server before every action and reflected in the database security rules, which deny all writes from clients.
2. The role and account status are read from a current record on each request, so a suspension or role change takes effect at once.
3. A result workflow defined as a state table (draft, submitted, under review, returned, approved, published) in which the lecturer submits, the examination officer reviews and the administrator publishes.
4. Configurable assessment weighting, grade bands, pass mark and repeat policy, with a snapshot of the policy stored on each course offering.
5. Totals, grades, GPA and CGPA computed only on the server from shared functions.
6. Corrections through request and decision, with immutable revision records, and an audit log of every action.
7. Descriptive analytics for each role.
8. An automated test suite covering the calculation logic, the workflow, the security rules and the full result lifecycle.

## 2.12 Summary

The chapter reviewed result management systems, the traditional and web-based approaches, authentication, role-based access control and performance analytics, and summarised public evidence on Nigerian practice. It noted the limitations of existing small-scale approaches, stated the gap, and listed the contribution of the project. The next chapter presents the methodology and design.
