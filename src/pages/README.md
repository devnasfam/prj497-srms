# Pages

Every route is already wired. To build a page, **overwrite its file** below (keep the default export). Do not edit `App.tsx` or the `routes.tsx` files.
Each role folder is one lazy chunk (`routes.tsx`). Pages render inside `DashboardLayout`, behind `RequireRole`, so `useProfile()` and `useInstitution()` are always available.
Start every page with `<PageHeader>`; return a fragment so the page-load stagger applies to its top-level blocks.

| Route | File | Status |
|---|---|---|
| `/admin` | `src/pages/admin/Overview.tsx` | placeholder |
| `/admin/students` | `src/pages/admin/Students.tsx` | placeholder |
| `/admin/students/:id` | `src/pages/admin/StudentDetail.tsx` | placeholder |
| `/admin/staff` | `src/pages/admin/Staff.tsx` | placeholder |
| `/admin/academic` | `src/pages/admin/Academic.tsx` | placeholder |
| `/admin/offerings` | `src/pages/admin/Offerings.tsx` | placeholder |
| `/admin/offerings/:id` | `src/pages/admin/OfferingDetail.tsx` | placeholder |
| `/admin/results` | `src/pages/admin/Results.tsx` | placeholder |
| `/admin/analytics` | `src/pages/admin/Analytics.tsx` | placeholder |
| `/admin/reports` | `src/pages/admin/Reports.tsx` | placeholder |
| `/admin/settings` | `src/pages/admin/Settings.tsx` | placeholder |
| `/admin/audit` | `src/pages/admin/Audit.tsx` | placeholder |
| `/lecturer` | `src/pages/lecturer/Overview.tsx` | placeholder |
| `/lecturer/courses` | `src/pages/lecturer/Courses.tsx` | placeholder |
| `/lecturer/courses/:offeringId` | `src/pages/lecturer/CourseResults.tsx` | placeholder |
| `/lecturer/submissions` | `src/pages/lecturer/Submissions.tsx` | placeholder |
| `/lecturer/corrections` | `src/pages/lecturer/Corrections.tsx` | placeholder |
| `/lecturer/analytics` | `src/pages/lecturer/Analytics.tsx` | placeholder |
| `/officer` | `src/pages/officer/Overview.tsx` | placeholder |
| `/officer/reviews` | `src/pages/officer/Reviews.tsx` | placeholder |
| `/officer/reviews/:offeringId` | `src/pages/officer/ReviewDetail.tsx` | placeholder |
| `/officer/corrections` | `src/pages/officer/Corrections.tsx` | placeholder |
| `/officer/analytics` | `src/pages/officer/Analytics.tsx` | placeholder |
| `/officer/reports` | `src/pages/officer/Reports.tsx` | placeholder |
| `/student` | `src/pages/student/Overview.tsx` | placeholder |
| `/student/courses` | `src/pages/student/Courses.tsx` | placeholder |
| `/student/results` | `src/pages/student/Results.tsx` | placeholder |
| `/student/results/:semesterId` | `src/pages/student/ResultSheet.tsx` | placeholder |
| `/student/performance` | `src/pages/student/Performance.tsx` | placeholder |
| `/student/history` | `src/pages/student/History.tsx` | placeholder |
| `/account` (all roles) | `src/pages/shared/Account.tsx` | built |
| `/` | `src/pages/public/Landing.tsx` | built |
| `/sign-in`, `/activate`, `/forgot-password`, `/auth/action` | `src/pages/auth/` | built |
| `/unauthorized`, `/suspended`, `/session-expired`, `*` | `src/pages/auth/StatusPages.tsx`, `NotFound.tsx` | built |

## What a page uses

- Components: `@/ui` (see `src/ui/README.md`).
- Reads: `getDocById`, `listDocs`, `countDocs`, `useAsync` from `@/lib/data`. Shape each query so the Firestore rules can prove it (see the architecture doc).
- Writes: `useAction(name)` from `@/lib/data` (`run` toasts on failure; `call` throws, for `ConfirmDialog`).
- Who is signed in: `useProfile()` from `@/auth/context`. Settings and current semester: `useInstitution()` from `@/shell/institution`.
- Formatting: `@/lib/format`. Put the `num` class on every score, count and GPA.
- Colours come only from the tokens in `src/index.css` (`bg-paper`, `text-ink`, `border-line`, `text-ink-muted`, `bg-primary`, `text-success` ...). The default Tailwind palette (`slate-500` etc.) is switched off and will not compile to anything.
