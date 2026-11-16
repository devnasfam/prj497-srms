# Student Result Management System (PRJ 497)

Design and implementation of a student result management system with secure
role-based access and performance analytics.

React + Vite + TypeScript + Tailwind CSS in the browser, Firebase
Authentication and Cloud Firestore for identity and data, one Vercel Function
for every write.

All records in the demonstration environment are synthetic. The grading
policies shown (30/70 assessment, five-point scale, pass mark 40) are sample
defaults, not the regulations of any institution.

## Roles

| Role | Does |
|---|---|
| Administrator | Students, staff, departments, programmes, courses, sessions, offerings, registrations, grading policy, publication, audit log |
| Lecturer | Enters CA and exam scores for assigned courses, saves drafts, submits, corrects returned batches |
| Examination Officer | Reviews submitted batches, approves or returns them with a comment, decides corrections |
| Student | Sees own published results, GPA, CGPA, history, printable result sheet |

Workflow: draft, submitted, under review, approved (or returned), published.

## How it is put together

The browser reads Firestore directly, filtered by `firestore.rules`, and never
writes to it. Every change is `POST /api { action, input }` with a Firebase ID
token; the server checks the caller's current role and status, validates the
input, runs the change and writes an audit entry. Grades, GPA and CGPA are
computed only on the server. See `docs/architecture/system-architecture.md`.

```
shared/    schema, grading, GPA, workflow, permissions, action contract
server/    the action handler (Firebase Admin SDK)
src/       React app: ui/, shell/, auth/, lib/, pages/<role>/
scripts/   seed.ts, bootstrap-admin.ts, build-api.mjs
tests/     unit/, rules/, integration/
```

## Run locally

Needs Node 22+ and Java 17+ (for the Firebase emulators).

```bash
npm install
npm run emulators                       # terminal 1: Auth :9099, Firestore :8080
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
  DEMO_PASSWORD='choose-one' npm run seed            # terminal 2: demo data
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
  npm run dev:api                       # terminal 2: API on :8787
npm run dev                             # terminal 3: app on :5173
```

Demo accounts created by the seed, all with the password you chose:
`admin@demo.srms.example`, `lecturer@demo.srms.example`,
`officer@demo.srms.example`, `student@demo.srms.example`.

## Checks

```bash
npm run typecheck
npm run lint
npm run test:unit          # grading, GPA, workflow, schemas
npm run test:rules         # Firestore security rules, on the emulator
npm run test:integration   # the full result lifecycle through the API, on the emulator
npm run build
```

## Production

Environment variable names are listed in `.env.example`. The service-account
credential is set only as a Vercel environment variable
(`FIREBASE_SERVICE_ACCOUNT`, base64) and is never in the repository.

```bash
npx firebase deploy --only firestore:rules,firestore:indexes,auth --project <project-id>
FIREBASE_SERVICE_ACCOUNT=<base64> npm run bootstrap:admin -- you@example.com "Your Name"
npx vercel deploy --prod
```
