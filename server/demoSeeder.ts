import { getDB, saveDB } from './db';
import { hashPassword } from './auth';
import { ALL_SCHOOL_FEATURE_KEYS } from '../src/utils/featureFlags';

export const DEMO_ACADEMY_ID = 'demo-academiq-campus';
export const DEMO_TEACHER_USER_ID = 'demo-user-teacher-01';
export const DEMO_TEACHER_ID = 'demo-teacher-01';
export const DEMO_STUDENT_USER_ID = 'demo-user-student-01';
export const DEMO_STUDENT_DOC_ID = 'demo-student-01';
export const DEMO_SIBLING_USER_ID = 'demo-user-student-02';
export const DEMO_SIBLING_DOC_ID = 'demo-student-02';

export function ensureDemoWorkspace(): {
  teacherUser: any;
  teacher: any;
  primaryStudentUser: any;
  primaryStudent: any;
  siblingStudent: any;
} {
  const db = getDB();
  const now = new Date();
  const isoNow = now.toISOString();
  let modified = false;

  const formatDateOffset = (daysAgo: number) => {
    const d = new Date(now.getTime() - daysAgo * 86400000);
    return d.toISOString().split('T')[0];
  };

  const demoPassHash = hashPassword('AcademiqDemo@2026');

  let teacherUser = db.users.find((u) => u.id === DEMO_TEACHER_USER_ID);
  if (!teacherUser) {
    teacherUser = {
      id: DEMO_TEACHER_USER_ID,
      role: 'TEACHER',
      name: 'Dr. Ananya Sharma',
      email: 'teacher@demo.academiq.edu',
      phone: '+91 98100 11223',
      password_hash: demoPassHash,
      profile_photo: '',
      must_change_password: false,
      is_active: true,
      session_version: 1,
      created_at: isoNow,
      updated_at: isoNow,
    };
    db.users.push(teacherUser);
    modified = true;
  }

  let teacher = db.teachers.find((t) => t.id === DEMO_TEACHER_ID);
  if (!teacher) {
    teacher = {
      id: DEMO_TEACHER_ID,
      user_id: DEMO_TEACHER_USER_ID,
      teacher_id: 'DEMO-TEA-01',
      name: 'Dr. Ananya Sharma',
      email: 'teacher@demo.academiq.edu',
      phone: '+91 98100 11223',
      subject: 'Mathematics & Physics',
      institution: 'Academiq Sunrise Model School (Demo)',
      classes_taught: ['Class 10', 'Class 8'],
      bio: 'Senior STEM Educator & Academic Coordinator',
      academy_id: DEMO_ACADEMY_ID,
      academy_name: 'Academiq Sunrise Model School',
      academy_code: 'DEMO-2026',
      role_in_academy: 'HEAD_TEACHER',
      active_workspace_mode: 'academy',
      is_owner: true,
      can_upload_gallery: true,
      school_profile: {
        academy_id: DEMO_ACADEMY_ID,
        academy_name: 'Academiq Sunrise Model School',
        academy_code: 'DEMO-2026',
        institute_type: 'Senior Secondary School',
        board: 'CBSE',
        principal_name: 'Dr. Ananya Sharma',
        tagline: 'Excellence Through Curiosity & Clarity',
        timings: '08:00 AM - 02:15 PM',
        contact_phone: '+91 98100 11223',
        contact_email: 'office@demo.academiq.edu',
        address: 'Sector 14 Academic Enclave, New Delhi',
        student_visible_fields: ['board', 'timings', 'contact_phone', 'address'],
        updated_at: isoNow,
      },
    };
    db.teachers.push(teacher);
    modified = true;
  }

  if (!db.academy_features) db.academy_features = {};
  if (!db.academy_features[DEMO_ACADEMY_ID] || !db.academy_features[DEMO_ACADEMY_ID].length) {
    db.academy_features[DEMO_ACADEMY_ID] = [...ALL_SCHOOL_FEATURE_KEYS];
    modified = true;
  }

  // Classes
  const demoClasses = [
    {
      id: 'demo-class-10a',
      teacher_id: DEMO_TEACHER_ID,
      name: 'Class 10',
      section: 'Section A',
      subject: 'Mathematics',
      batch: 'Board Excellence',
      academic_year: '2026-2027',
      description: 'Interactive Board Exam & Olympiad Track',
      student_count: 1,
    },
    {
      id: 'demo-class-8b',
      teacher_id: DEMO_TEACHER_ID,
      name: 'Class 8',
      section: 'Section B',
      subject: 'Science & Math',
      batch: 'Foundation',
      academic_year: '2026-2027',
      description: 'Concept Mastery & Lab Foundations',
      student_count: 1,
    },
  ];
  for (const cls of demoClasses) {
    if (!db.classes.some((c) => c.id === cls.id)) {
      db.classes.push(cls);
      modified = true;
    }
  }

  // Primary Student + Sibling (shared parent Rajesh Verma for multi-child Parent Portal demo)
  let primaryStudentUser = db.users.find((u) => u.id === DEMO_STUDENT_USER_ID);
  if (!primaryStudentUser) {
    primaryStudentUser = {
      id: DEMO_STUDENT_USER_ID,
      role: 'STUDENT',
      name: 'Aarav Verma',
      email: 'aarav.verma@demo.academiq.edu',
      phone: '+91 98765 43210',
      password_hash: demoPassHash,
      must_change_password: false,
      is_active: true,
      session_version: 1,
      created_at: isoNow,
      updated_at: isoNow,
    };
    db.users.push(primaryStudentUser);
    modified = true;
  }

  let primaryStudent = db.students.find((s) => s.id === DEMO_STUDENT_DOC_ID);
  if (!primaryStudent) {
    primaryStudent = {
      id: DEMO_STUDENT_DOC_ID,
      user_id: DEMO_STUDENT_USER_ID,
      teacher_id: DEMO_TEACHER_ID,
      student_id: 'DEMO-STU-01',
      roll_number: '12',
      name: 'Aarav Verma',
      email: 'aarav.verma@demo.academiq.edu',
      phone: '+91 98765 43210',
      class_name: 'Class 10',
      section: 'Section A',
      batch: 'Board Excellence',
      parent_name: 'Rajesh Verma',
      parent_phone: '+919876543210',
      parent_email: 'rajesh.verma@demo.academiq.edu',
      academy_name: 'Academiq Sunrise Model School',
      academy_code: 'DEMO-2026',
      is_active: true,
      created_at: isoNow,
    };
    db.students.push(primaryStudent);
    modified = true;
  }

  let siblingUser = db.users.find((u) => u.id === DEMO_SIBLING_USER_ID);
  if (!siblingUser) {
    siblingUser = {
      id: DEMO_SIBLING_USER_ID,
      role: 'STUDENT',
      name: 'Diya Verma',
      email: 'diya.verma@demo.academiq.edu',
      phone: '+91 98765 43210',
      password_hash: demoPassHash,
      must_change_password: false,
      is_active: true,
      session_version: 1,
      created_at: isoNow,
      updated_at: isoNow,
    };
    db.users.push(siblingUser);
    modified = true;
  }

  let siblingStudent = db.students.find((s) => s.id === DEMO_SIBLING_DOC_ID);
  if (!siblingStudent) {
    siblingStudent = {
      id: DEMO_SIBLING_DOC_ID,
      user_id: DEMO_SIBLING_USER_ID,
      teacher_id: DEMO_TEACHER_ID,
      student_id: 'DEMO-STU-02',
      roll_number: '04',
      name: 'Diya Verma',
      email: 'diya.verma@demo.academiq.edu',
      phone: '+91 98765 43210',
      class_name: 'Class 8',
      section: 'Section B',
      batch: 'Foundation',
      parent_name: 'Rajesh Verma',
      parent_phone: '+919876543210',
      parent_email: 'rajesh.verma@demo.academiq.edu',
      academy_name: 'Academiq Sunrise Model School',
      academy_code: 'DEMO-2026',
      is_active: true,
      created_at: isoNow,
    };
    db.students.push(siblingStudent);
    modified = true;
  }

  // Sample Attendance (last 5 school days)
  const attDays = [0, 1, 2, 3, 4];
  attDays.forEach((dIdx) => {
    const dStr = formatDateOffset(dIdx);
    const id1 = `demo-att-1-${dIdx}`;
    if (!db.attendance.some((a) => a.id === id1)) {
      db.attendance.push({
        id: id1,
        student_id: DEMO_STUDENT_DOC_ID,
        student_name: 'Aarav Verma',
        roll_number: '12',
        teacher_id: DEMO_TEACHER_ID,
        class_name: 'Class 10',
        section: 'Section A',
        date: dStr,
        status: dIdx === 2 ? 'late' : 'present',
        remarks: dIdx === 2 ? 'Arrived 5 mins late due to rain' : 'Regular class attendance',
        created_at: isoNow,
      });
      modified = true;
    }
    const id2 = `demo-att-2-${dIdx}`;
    if (!db.attendance.some((a) => a.id === id2)) {
      db.attendance.push({
        id: id2,
        student_id: DEMO_SIBLING_DOC_ID,
        student_name: 'Diya Verma',
        roll_number: '04',
        teacher_id: DEMO_TEACHER_ID,
        class_name: 'Class 8',
        section: 'Section B',
        date: dStr,
        status: dIdx === 3 ? 'absent' : 'present',
        remarks: dIdx === 3 ? 'Medical leave informed by parent' : 'Present',
        created_at: isoNow,
      });
      modified = true;
    }
  });

  // Sample Marks
  const demoMarks = [
    {
      id: 'demo-mark-1',
      student_id: DEMO_STUDENT_DOC_ID,
      student_name: 'Aarav Verma',
      roll_number: '12',
      teacher_id: DEMO_TEACHER_ID,
      class_name: 'Class 10',
      section: 'Section A',
      subject: 'Mathematics',
      exam_name: 'Mid-Term Assessment',
      obtained_marks: 94,
      marks_obtained: 94,
      max_marks: 100,
      percentage: 94,
      grade: 'A+',
      exam_date: formatDateOffset(6),
      remarks: 'Outstanding problem-solving clarity',
      created_at: isoNow,
    },
    {
      id: 'demo-mark-2',
      student_id: DEMO_STUDENT_DOC_ID,
      student_name: 'Aarav Verma',
      roll_number: '12',
      teacher_id: DEMO_TEACHER_ID,
      class_name: 'Class 10',
      section: 'Section A',
      subject: 'Physics',
      exam_name: 'Mid-Term Assessment',
      obtained_marks: 88,
      marks_obtained: 88,
      max_marks: 100,
      percentage: 88,
      grade: 'A',
      exam_date: formatDateOffset(5),
      remarks: 'Strong numerical accuracy in Optics',
      created_at: isoNow,
    },
    {
      id: 'demo-mark-3',
      student_id: DEMO_SIBLING_DOC_ID,
      student_name: 'Diya Verma',
      roll_number: '04',
      teacher_id: DEMO_TEACHER_ID,
      class_name: 'Class 8',
      section: 'Section B',
      subject: 'Science',
      exam_name: 'Unit Test II',
      obtained_marks: 46,
      marks_obtained: 46,
      max_marks: 50,
      percentage: 92,
      grade: 'A+',
      exam_date: formatDateOffset(4),
      remarks: 'Excellent science lab record',
      created_at: isoNow,
    },
  ];
  for (const m of demoMarks) {
    if (!db.marks.some((x) => x.id === m.id)) {
      db.marks.push(m as any);
      modified = true;
    }
  }

  // Sample Assignments + Submission
  if (!db.assignments.some((a) => a.id === 'demo-assign-1')) {
    db.assignments.push({
      id: 'demo-assign-1',
      teacher_id: DEMO_TEACHER_ID,
      title: 'Quadratic Equations Practice Set',
      subject: 'Mathematics',
      class_name: 'Class 10',
      section: 'Section A',
      description: 'Solve Exercise 4.3 problems 1 to 10 with step-by-step graphs.',
      due_date: formatDateOffset(-3),
      max_marks: 20,
      status: 'active',
      created_at: isoNow,
    } as any);
    modified = true;
  }
  if (!db.assignments.some((a) => a.id === 'demo-assign-2')) {
    db.assignments.push({
      id: 'demo-assign-2',
      teacher_id: DEMO_TEACHER_ID,
      title: 'Light Reflection & Refraction Worksheet',
      subject: 'Physics',
      class_name: 'Class 10',
      section: 'Section A',
      description: 'Draw ray diagrams for concave mirrors and convex lenses.',
      due_date: formatDateOffset(-5),
      max_marks: 25,
      status: 'active',
      created_at: isoNow,
    } as any);
    modified = true;
  }
  if (!db.assignment_submissions.some((s) => s.id === 'demo-sub-1')) {
    db.assignment_submissions.push({
      id: 'demo-sub-1',
      assignment_id: 'demo-assign-1',
      student_id: DEMO_STUDENT_DOC_ID,
      student_name: 'Aarav Verma',
      roll_number: '12',
      content: 'Completed all 10 problems and attached verification graphs.',
      status: 'graded',
      marks_obtained: 19,
      feedback: 'Clean derivation steps!',
      submitted_at: isoNow,
    } as any);
    modified = true;
  }

  // Sample Study Material
  if (!db.materials.some((m) => m.id === 'demo-mat-1')) {
    db.materials.push({
      id: 'demo-mat-1',
      teacher_id: DEMO_TEACHER_ID,
      title: 'Class 10 Trigonometry Formula Sheet',
      subject: 'Mathematics',
      class_name: 'Class 10',
      chapter: 'Introduction to Trigonometry',
      material_type: 'formula_sheet',
      content: 'sin²θ + cos²θ = 1 | 1 + tan²θ = sec²θ | 1 + cot²θ = cosec²θ',
      is_published: true,
      created_at: isoNow,
    } as any);
    modified = true;
  }

  // Sample Announcement & PTM Schedule
  if (!db.announcements.some((a) => a.id === 'demo-ann-1')) {
    db.announcements.push({
      id: 'demo-ann-1',
      teacher_id: DEMO_TEACHER_ID,
      teacher_name: 'Dr. Ananya Sharma',
      title: 'Annual Science & Robotics Exhibition Next Friday',
      content: 'Parents and students are invited to visit the Science Atrium between 10:00 AM and 01:00 PM.',
      target_class: 'All Classes',
      priority: 'important',
      created_at: isoNow,
    } as any);
    modified = true;
  }

  if (!db.ptm_schedules.some((p) => p.id === 'demo-ptm-1')) {
    db.ptm_schedules.push({
      id: 'demo-ptm-1',
      academy_id: DEMO_ACADEMY_ID,
      teacher_id: DEMO_TEACHER_ID,
      teacher_name: 'Dr. Ananya Sharma',
      title: 'Mid-Term Parent-Teacher Academic Review',
      class_name: 'Class 10',
      section: 'Section A',
      meeting_date: formatDateOffset(-4),
      time_slot: '10:30 AM - 12:30 PM',
      mode: 'In-Person',
      location: 'Room 204, Main Academic Block',
      agenda: 'Review mid-term marks, attendance trend, and board prep roadmap.',
      created_at: isoNow,
    } as any);
    modified = true;
  }

  if (modified) {
    saveDB();
  }

  return {
    teacherUser,
    teacher,
    primaryStudentUser,
    primaryStudent,
    siblingStudent,
  };
}
