/** Pure document constructors. Handlers and the seed both build documents here, so they cannot disagree. */
import { summarizeScores, academicRecord, type ScoreStats } from '../shared/analytics';
import { computeResult, DEMO_ASSESSMENT_POLICY, DEMO_GRADING_SCHEME, type AssessmentPolicy, type GradingScheme, type ScoreEntry } from '../shared/grading';
import {
  ids,
  type CourseDoc, type InstitutionSettings, type OfferingDoc, type RegistrationDoc, type ResultDoc, type ScoreSnapshot,
  type SemesterDoc, type SessionDoc, type StaffRole, type StudentDoc, type SummaryDoc, type UserDoc,
} from '../shared/models';

type StudentFields = Pick<StudentDoc, 'regNo' | 'fullName' | 'email' | 'departmentId' | 'programmeId' | 'level' | 'admissionSessionId'>;

/** A student record and the account document that goes with it. Registration by an administrator and an approved sign-up both build them here. */
export function studentAccount(fields: StudentFields, uid: string, now: number): { student: StudentDoc; user: UserDoc } {
  const id = ids.student(fields.regNo);
  return {
    student: {
      id, regNo: fields.regNo, fullName: fields.fullName, nameLower: fields.fullName.toLowerCase(), email: fields.email, userUid: uid,
      departmentId: fields.departmentId, programmeId: fields.programmeId, level: fields.level, admissionSessionId: fields.admissionSessionId,
      status: 'active', createdAt: now, updatedAt: now,
    },
    user: {
      uid, fullName: fields.fullName, email: fields.email, role: 'student', status: 'active',
      studentId: id, staffNo: null, departmentId: fields.departmentId, phone: null, createdAt: now, updatedAt: now,
    },
  };
}

type StaffFields = Pick<UserDoc, 'fullName' | 'email' | 'departmentId'> & { role: StaffRole; staffNo: string };

/** The account document of a staff member. Created by an administrator, or by an approved staff sign-up. */
export function staffUser(fields: StaffFields, uid: string, now: number): UserDoc {
  return {
    uid, fullName: fields.fullName, email: fields.email, role: fields.role, status: 'active',
    studentId: null, staffNo: fields.staffNo, departmentId: fields.departmentId, phone: null, createdAt: now, updatedAt: now,
  };
}

export const SEMESTER_NAMES = { 1: 'First Semester', 2: 'Second Semester', 3: 'Third Semester' } as const;

export function defaultSettings(now: number): InstitutionSettings {
  return {
    name: 'Demonstration Academy', abbreviation: 'DA', isDemo: true, structure: 'tertiary',
    currentSessionId: null, currentSemesterId: null,
    assessmentPolicy: DEMO_ASSESSMENT_POLICY, gradingScheme: DEMO_GRADING_SCHEME,
    repeatPolicy: 'all_attempts', updatedAt: now,
  };
}

type Period = Pick<SessionDoc, 'startDate' | 'endDate' | 'status'>;

export function sessionDoc(name: string, period: Period, now: number, createdAt = now): SessionDoc {
  return { id: ids.session(name), name, ...period, order: Number(name.slice(0, 4)), createdAt, updatedAt: now };
}

export function semesterDoc(session: SessionDoc, number: 1 | 2 | 3, period: Period, now: number, createdAt = now): SemesterDoc {
  return {
    id: ids.semester(session.id, number), sessionId: session.id, sessionName: session.name, number, name: SEMESTER_NAMES[number],
    ...period, order: session.order * 10 + number, createdAt, updatedAt: now,
  };
}

export function offeringDoc(course: CourseDoc, semester: SemesterDoc, lecturers: UserDoc[], policy: AssessmentPolicy, scheme: GradingScheme, now: number): OfferingDoc {
  return {
    id: ids.offering(course.id, semester.id),
    courseId: course.id, courseCode: course.code, courseTitle: course.title, units: course.units, departmentId: course.departmentId, level: course.level,
    sessionId: semester.sessionId, sessionName: semester.sessionName, semesterId: semester.id, semesterName: semester.name, semesterOrder: semester.order,
    lecturerUids: lecturers.map((l) => l.uid), lecturerNames: lecturers.map((l) => l.fullName),
    assessmentPolicy: policy, gradingScheme: scheme,
    enrollmentCount: 0, status: 'draft', version: 0, stats: null,
    submittedAt: null, submittedBy: null, submittedByName: null,
    reviewStartedAt: null, reviewedAt: null, reviewedBy: null, reviewedByName: null, reviewComment: null,
    approvedAt: null, publishedAt: null, publishedBy: null, publishedByName: null,
    createdAt: now, updatedAt: now,
  };
}

export function registrationDoc(offering: OfferingDoc, student: StudentDoc, now: number): RegistrationDoc {
  return {
    id: ids.result(offering.id, student.id), offeringId: offering.id, studentId: student.id, studentUid: student.userUid,
    courseCode: offering.courseCode, courseTitle: offering.courseTitle, units: offering.units,
    sessionId: offering.sessionId, sessionName: offering.sessionName, semesterId: offering.semesterId, semesterName: offering.semesterName, semesterOrder: offering.semesterOrder,
    status: 'registered', createdAt: now,
  };
}

/** The server-computed half of a result row, from the OFFERING's policy snapshots. */
export function scoreFields(entry: ScoreEntry, offering: Pick<OfferingDoc, 'assessmentPolicy' | 'gradingScheme'>) {
  const computed = computeResult(entry, offering.assessmentPolicy, offering.gradingScheme);
  const fields = {
    ca: entry.ca, exam: entry.exam, remark: entry.remark,
    total: computed.total, grade: computed.grade, point: computed.point, passed: computed.passed,
    policyVersion: offering.assessmentPolicy.version, schemeVersion: offering.gradingScheme.version,
  };
  return { computed, fields };
}

export function resultDoc(offering: OfferingDoc, student: StudentDoc, now: number): ResultDoc {
  return {
    id: ids.result(offering.id, student.id), offeringId: offering.id,
    studentId: student.id, studentUid: student.userUid, studentName: student.fullName, regNo: student.regNo,
    courseId: offering.courseId, courseCode: offering.courseCode, courseTitle: offering.courseTitle, units: offering.units, departmentId: offering.departmentId,
    sessionId: offering.sessionId, sessionName: offering.sessionName, semesterId: offering.semesterId, semesterName: offering.semesterName, semesterOrder: offering.semesterOrder,
    lecturerUids: offering.lecturerUids,
    ...scoreFields({ ca: null, exam: null, remark: 'none' }, offering).fields,
    status: offering.status, published: false, version: 1, enteredBy: null, publishedAt: null, createdAt: now, updatedAt: now,
  };
}

export const scoreSnapshot = (row: ScoreSnapshot): ScoreSnapshot => ({ ca: row.ca, exam: row.exam, remark: row.remark, total: row.total, grade: row.grade });

export const batchStats = (rows: readonly ResultDoc[], offering: Pick<OfferingDoc, 'gradingScheme'>): ScoreStats => summarizeScores(rows, offering.gradingScheme);

/** One student's summaries from their PUBLISHED results. */
export function summaryDocs(published: readonly ResultDoc[], settings: InstitutionSettings, now: number): SummaryDoc[] {
  const record = academicRecord(published, { gpaEnabled: settings.gradingScheme.gpaEnabled, repeatPolicy: settings.repeatPolicy });
  return record.map((semester) => {
    const row = published.find((r) => r.semesterId === semester.semesterId) as ResultDoc;
    return {
      id: ids.summary(row.studentId, semester.semesterId), studentId: row.studentId, studentUid: row.studentUid,
      sessionId: row.sessionId, sessionName: row.sessionName, semesterId: row.semesterId, semesterName: row.semesterName, semesterOrder: row.semesterOrder,
      courses: semester.courses, unitsAttempted: semester.unitsAttempted, unitsPassed: semester.unitsPassed, qualityPoints: semester.qualityPoints,
      gpa: semester.gpa, averageScore: semester.averageScore,
      cumulativeUnits: semester.cumulativeUnits, cumulativeUnitsPassed: semester.cumulativeUnitsPassed, cumulativeQualityPoints: semester.cumulativeQualityPoints,
      cgpa: semester.cgpa, updatedAt: now,
    };
  });
}
