import { Router, Response } from 'express';
import { authenticateToken, AuthenticatedRequest, requireParent } from '../auth';
import { getDB, saveDB } from '../db';

export const parentRouter = Router();
parentRouter.use(authenticateToken, requireParent);

function isClassMatch(a?: string, b?: string): boolean {
  if (!a || !b) return false;
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function getLinkedChildren(req: AuthenticatedRequest) {
  const db = getDB();
  const allowedIds = Array.isArray(req.user?.parentStudentDocIds) && req.user.parentStudentDocIds.length > 0
    ? req.user.parentStudentDocIds
    : req.user?.studentDocId
    ? [req.user.studentDocId]
    : [];

  return db.students.filter((s) => allowedIds.includes(s.id) && s.is_active !== false);
}

// GET /api/parent/overview?studentId=...
parentRouter.get('/overview', (req: AuthenticatedRequest, res: Response) => {
  const db = getDB();
  const children = getLinkedChildren(req);
  if (!children.length) {
    res.status(404).json({ error: 'No active student records linked to this parent account.' });
    return;
  }

  const requestedId = typeof req.query.studentId === 'string' ? req.query.studentId.trim() : '';
  let activeChild = children[0];
  if (requestedId) {
    const matched = children.find((c) => c.id === requestedId || c.student_id === requestedId);
    if (!matched) {
      res.status(403).json({ error: 'Requested student does not belong to this parent account.' });
      return;
    }
    activeChild = matched;
  }

  const ownerTeacher = db.teachers.find(
    (t) => t.id === activeChild.teacher_id || t.academy_id === activeChild.teacher_id
  );
  const academyId = ownerTeacher?.academy_id || activeChild.teacher_id;
  const academyTeachers = db.teachers.filter((t) => (t.academy_id || t.id) === academyId);
  const academyTeacherIds = new Set(academyTeachers.map((t) => t.id));
  academyTeacherIds.add(academyId);

  const headTeacher =
    academyTeachers.find((t) => t.id === academyId || t.role_in_academy === 'HEAD_TEACHER') || ownerTeacher;

  const schoolProfile = headTeacher?.school_profile;
  const schoolName =
    headTeacher?.academy_name ||
    headTeacher?.institution ||
    activeChild.academy_name ||
    'Academiq Campus';

  // Attendance
  const allAtt = db.attendance
    .filter((a) => a.student_id === activeChild.id)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const presentCount = allAtt.filter((a) => a.status === 'present' || a.status === 'late').length;
  const attendancePct = allAtt.length > 0 ? Math.round((presentCount / allAtt.length) * 100) : 0;

  const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const weeklyAtt = allAtt.filter((a) => new Date(a.date).getTime() >= sevenDaysAgoMs);
  const weeklyPresent = weeklyAtt.filter((a) => a.status === 'present' || a.status === 'late').length;

  // Assignments
  const classAssignments = db.assignments
    .filter((a) => academyTeacherIds.has(a.teacher_id) && isClassMatch(a.class_name, activeChild.class_name))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const submissions = db.assignment_submissions.filter((s) => s.student_id === activeChild.id);
  const subByAssignId = new Map(submissions.map((s) => [s.assignment_id, s]));
  const assignments = classAssignments.slice(0, 12).map((a) => {
    const sub = subByAssignId.get(a.id);
    return {
      id: a.id,
      title: a.title,
      subject: a.subject,
      due_date: a.due_date,
      max_marks: a.max_marks,
      status: sub ? sub.status || 'submitted' : 'pending',
      marks_obtained: sub?.marks_obtained ?? null,
      feedback: sub?.feedback || null,
    };
  });

  // Marks
  const studentMarks = db.marks
    .filter((m) => m.student_id === activeChild.id)
    .sort((a, b) => new Date(b.exam_date || b.created_at).getTime() - new Date(a.exam_date || a.created_at).getTime());
  const avgMarksPct =
    studentMarks.length > 0
      ? Math.round(studentMarks.reduce((sum, m) => sum + (Number(m.percentage) || 0), 0) / studentMarks.length)
      : 0;

  // CBT Results
  const testResults = db.test_results
    .filter((r) => r.student_id === activeChild.id)
    .sort(
      (a, b) =>
        new Date(b.attempted_at || b.completed_at || 0).getTime() -
        new Date(a.attempted_at || a.completed_at || 0).getTime()
    );
  const cbtAvgPct =
    testResults.length > 0
      ? Math.round(testResults.reduce((sum, r) => sum + (Number(r.percentage) || 0), 0) / testResults.length)
      : 0;

  let latestRank: number | null = null;
  if (testResults[0]) {
    const testId = testResults[0].test_id;
    const classmates = db.test_results
      .filter((r) => r.test_id === testId)
      .sort((a, b) => (b.marks_obtained ?? b.score_obtained ?? 0) - (a.marks_obtained ?? a.score_obtained ?? 0));
    const idx = classmates.findIndex((r) => r.student_id === activeChild.id);
    latestRank = idx >= 0 ? idx + 1 : testResults[0].rank ?? null;
  }

  // Announcements
  const announcements = db.announcements
    .filter(
      (a) =>
        academyTeacherIds.has(a.teacher_id) &&
        (!a.target_class ||
          a.target_class.toLowerCase() === 'all classes' ||
          isClassMatch(a.target_class, activeChild.class_name))
    )
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 10);

  // PTM Schedules
  const ptmSchedules = (db.ptm_schedules || [])
    .filter(
      (p) =>
        (p.academy_id === academyId || academyTeacherIds.has(p.teacher_id)) &&
        (!p.class_name || p.class_name === 'All Classes' || isClassMatch(p.class_name, activeChild.class_name)) &&
        (!p.target_student_id || p.target_student_id === activeChild.id)
    )
    .sort((a, b) => new Date(a.meeting_date || a.date || a.created_at).getTime() - new Date(b.meeting_date || b.date || b.created_at).getTime());

  // Leave Requests
  const leaveRequests = (db.leave_requests || [])
    .filter((l) => l.student_id === activeChild.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const { student_updated_password: _hidden, ...safeActiveChild } = activeChild;

  res.json({
    children: children.map(({ student_updated_password: _p, ...c }) => ({
      ...c,
      academy_name: schoolName,
    })),
    activeChild: safeActiveChild,
    school: {
      academy_id: academyId,
      academy_name: schoolName,
      academy_logo: headTeacher?.academy_logo || activeChild.academy_logo || '',
      academy_code: headTeacher?.academy_code || activeChild.academy_code || '',
      principal_name: schoolProfile?.principal_name || headTeacher?.name || '',
      contact_phone: schoolProfile?.contact_phone || headTeacher?.phone || '',
      contact_email: schoolProfile?.contact_email || headTeacher?.email || '',
      timings: schoolProfile?.timings || '',
      address: schoolProfile?.address || '',
      branding_accent_color: schoolProfile?.branding_accent_color || '',
      principal_signature_png: schoolProfile?.principal_signature_png || '',
      official_stamp_png: schoolProfile?.official_stamp_png || '',
      watermark_text: schoolProfile?.watermark_text || '',
    },
    classTeacher: ownerTeacher
      ? {
          name: ownerTeacher.name,
          subject: ownerTeacher.subject,
          email: ownerTeacher.email,
          phone: ownerTeacher.phone,
        }
      : null,
    summary: {
      attendance_percentage: attendancePct,
      weekly_present: weeklyPresent,
      weekly_total: weeklyAtt.length,
      assignments_completed: submissions.length,
      assignments_total: classAssignments.length,
      avg_marks_percentage: avgMarksPct,
      cbt_avg_percentage: cbtAvgPct,
      latest_rank: latestRank,
    },
    attendance: allAtt.slice(0, 20),
    marks: studentMarks.slice(0, 15).map((m) => ({
      id: m.id,
      subject: m.subject,
      exam_name: m.exam_name,
      obtained: m.obtained_marks ?? m.marks_obtained ?? 0,
      max: m.max_marks,
      percentage: m.percentage,
      grade: m.grade,
      exam_date: m.exam_date,
      remarks: m.remarks,
    })),
    tests: testResults.slice(0, 10).map((r) => ({
      id: r.id,
      test_id: r.test_id,
      title: r.test_title || 'CBT Test',
      score: r.marks_obtained ?? r.score_obtained ?? 0,
      max: r.max_marks ?? r.total_marks ?? 100,
      percentage: r.percentage,
      rank: r.rank,
      completed_at: r.attempted_at || r.completed_at,
    })),
    assignments,
    announcements,
    ptm_schedules: ptmSchedules,
    leave_requests: leaveRequests,
  });
});

// POST /api/parent/leave-request
parentRouter.post('/leave-request', (req: AuthenticatedRequest, res: Response) => {
  const { student_doc_id, leave_type, from_date, to_date, reason } = req.body || {};
  const children = getLinkedChildren(req);
  const cleanStudentDocId = typeof student_doc_id === 'string' ? student_doc_id.trim() : '';
  const targetChild = cleanStudentDocId
    ? children.find((c) => c.id === cleanStudentDocId || c.student_id === cleanStudentDocId)
    : children[0];

  if (!targetChild) {
    res.status(403).json({ error: 'Student does not belong to this parent account.' });
    return;
  }

  const cleanFrom = String(from_date || '').trim();
  const cleanTo = String(to_date || cleanFrom).trim();
  const cleanReason = String(reason || '').replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 600);
  const allowedLeaveTypes = new Set(['sick', 'family', 'personal', 'emergency', 'other']);
  const safeLeaveType = allowedLeaveTypes.has(String(leave_type || '').trim().toLowerCase())
    ? String(leave_type).trim().toLowerCase()
    : 'family';

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(cleanFrom) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(cleanTo) ||
    cleanReason.length < 4
  ) {
    res.status(400).json({ error: 'Please select valid leave dates (YYYY-MM-DD) and enter a short reason.' });
    return;
  }

  const db = getDB();
  if (!Array.isArray(db.leave_requests)) db.leave_requests = [];

  const ownerTeacher = db.teachers.find(
    (t) => t.id === targetChild.teacher_id || t.academy_id === targetChild.teacher_id
  );
  const academyId = ownerTeacher?.academy_id || targetChild.teacher_id;

  const entry = {
    id: `leave-p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    academy_id: academyId,
    student_id: targetChild.id,
    student_code: targetChild.student_id,
    student_name: targetChild.name,
    class_name: targetChild.class_name,
    section: targetChild.section,
    roll_number: targetChild.roll_number,
    leave_type: safeLeaveType as any,
    from_date: cleanFrom,
    to_date: cleanTo,
    reason: `[Parent Submitted] ${cleanReason}`,
    status: 'pending' as const,
    created_at: new Date().toISOString(),
  };

  db.leave_requests.unshift(entry);
  saveDB();

  res.status(201).json(entry);
});
