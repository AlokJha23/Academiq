import fs from 'fs';
import path from 'path';
import {
  hasCloudSqlEnv,
  loadSnapshotFromCloudSQL,
  saveSnapshotToCloudSQL,
  scheduleCloudSqlSync,
} from './cloudSqlPersistence';
import {
  decryptAtRest,
  encryptAtRest,
  isAtRestEncryptionConfigured,
  RefreshTokenRecord,
  registerAuditSink,
  SecurityAuditEntry,
} from './security';
import {
  User,
  TeacherProfile,
  StudentProfile,
  ClassGroup,
  AttendanceRecord,
  StudyMaterial,
  Assignment,
  AssignmentSubmission,
  Test,
  TestQuestion,
  TestResult,
  AcademicMarkEntry,
  Announcement,
  NotificationItem,
  FacultyMemo,
  Doubt,
  QuestionBankItem,
  LeaveRequest,
  PtmSchedule,
  AdmitCardConfig,
  CommunityPost,
  GalleryPhoto,
  StudentBadgeAward,
  StudyExamTarget,
  StudyChecklistTask,
  StudyFocusSession,
  AcademicArchiveBatch,
  LoginActivityEntry,
  UserFeedbackItem,
  StudentPasswordUpdateLog,
} from '../src/types';
import { SchoolFeatureKey } from '../src/utils/featureFlags';

interface DatabaseSchema {
  users: User[];
  teachers: TeacherProfile[];
  students: StudentProfile[];
  classes: ClassGroup[];
  attendance: AttendanceRecord[];
  materials: StudyMaterial[];
  assignments: Assignment[];
  assignment_submissions: AssignmentSubmission[];
  tests: Test[];
  test_questions: TestQuestion[];
  test_results: TestResult[];
  marks: AcademicMarkEntry[];
  announcements: Announcement[];
  notifications: NotificationItem[];
  faculty_memos: FacultyMemo[];
  doubts: Doubt[];
  bookmarks: { id: string; student_id: string; material_id: string; created_at: string }[];
  chat_contacts: {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    status?: string;
    role?: string;
    academy_id?: string;
    academy_name?: string;
    user_id?: string;
    created_at: string;
  }[];
  chat_sessions: {
    id: string;
    visitor_name: string;
    visitor_email?: string;
    visitor_phone?: string;
    visitor_status?: string;
    user_id?: string;
    user_role?: string;
    academy_id?: string;
    academy_name?: string;
    opened_at: string;
    last_activity_at: string;
    info_submitted: boolean;
    reviewed?: boolean;
    messages: {
      id: string;
      role: 'user' | 'assistant';
      text: string;
      timestamp: string;
    }[];
  }[];
  suspended_academies: string[];
  academy_features: Record<string, SchoolFeatureKey[]>;
  question_bank: QuestionBankItem[];
  leave_requests: LeaveRequest[];
  ptm_schedules: PtmSchedule[];
  admit_card_configs: AdmitCardConfig[];
  community_posts: CommunityPost[];
  gallery_photos: GalleryPhoto[];
  badge_awards: StudentBadgeAward[];
  study_exams: StudyExamTarget[];
  study_tasks: StudyChecklistTask[];
  study_sessions: StudyFocusSession[];
  academic_archives: AcademicArchiveBatch[];
  login_activities: LoginActivityEntry[];
  feedback_reports: UserFeedbackItem[];
  password_updates: StudentPasswordUpdateLog[];
  refresh_tokens: RefreshTokenRecord[];
  audit_logs: SecurityAuditEntry[];
  system_secrets?: {
    faculty_passcode_hash?: string;
  };
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const DB_BACKUP_FILE = path.join(DATA_DIR, 'db.backup.json');

// In-memory cache
let db: DatabaseSchema = {
  users: [],
  teachers: [],
  students: [],
  classes: [],
  attendance: [],
  materials: [],
  assignments: [],
  assignment_submissions: [],
  tests: [],
  test_questions: [],
  test_results: [],
  marks: [],
  announcements: [],
  notifications: [],
  faculty_memos: [],
  doubts: [],
  bookmarks: [],
  chat_contacts: [],
  chat_sessions: [],
  suspended_academies: [],
  academy_features: {},
  question_bank: [],
  leave_requests: [],
  ptm_schedules: [],
  admit_card_configs: [],
  community_posts: [],
  gallery_photos: [],
  badge_awards: [],
  study_exams: [],
  study_tasks: [],
  study_sessions: [],
  academic_archives: [],
  login_activities: [],
  feedback_reports: [],
  password_updates: [],
  refresh_tokens: [],
  audit_logs: [],
};

// Purge any legacy plaintext passwords from students, password_updates, and notifications
function scrubPlaintextPasswords(schema: DatabaseSchema): boolean {
  let modified = false;
  for (const s of schema.students) {
    if (s && 'student_updated_password' in s && (s as any).student_updated_password !== undefined) {
      delete (s as any).student_updated_password;
      modified = true;
    }
  }
  for (const pu of schema.password_updates) {
    if (pu && pu.updated_password && pu.updated_password !== '••••••••') {
      pu.updated_password = '••••••••';
      modified = true;
    }
  }
  for (const n of schema.notifications) {
    if (
      n &&
      n.type === 'security' &&
      typeof n.message === 'string' &&
      n.message.includes('updated their password to:')
    ) {
      n.message = n.message.replace(/updated their password to:.*$/i, 'updated their password (hidden for security).');
      modified = true;
    }
  }
  return modified;
}

// Ensure data folder exists with restrictive permissions
function ensureDataDir() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    } else {
      try {
        fs.chmodSync(DATA_DIR, 0o700);
      } catch {
        // Ignore on filesystems that disallow chmod
      }
    }
  } catch (err) {
    console.warn('Data directory notice:', err);
  }
}

function writeLocalMirror() {
  try {
    ensureDataDir();
    scrubPlaintextPasswords(db);
    const jsonPayload = JSON.stringify(db, null, 2);
    const serialized = isAtRestEncryptionConfigured() ? encryptAtRest(jsonPayload) : jsonPayload;

    const tempFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tempFile, serialized, { encoding: 'utf-8', mode: 0o600 });
    fs.renameSync(tempFile, DB_FILE);

    const backupTemp = `${DB_BACKUP_FILE}.tmp`;
    fs.writeFileSync(backupTemp, serialized, { encoding: 'utf-8', mode: 0o600 });
    fs.renameSync(backupTemp, DB_BACKUP_FILE);
  } catch (err) {
    console.error('Failed to save database to disk:', err);
  }
}

// Debounced audit log persistence so high-frequency events don't spam disk writes
let auditFlushTimer: ReturnType<typeof setTimeout> | null = null;
registerAuditSink((entry) => {
  if (!Array.isArray(db.audit_logs)) db.audit_logs = [];
  db.audit_logs.unshift(entry);
  if (db.audit_logs.length > 3000) {
    db.audit_logs = db.audit_logs.slice(0, 3000);
  }
  if (!auditFlushTimer) {
    auditFlushTimer = setTimeout(() => {
      auditFlushTimer = null;
      writeLocalMirror();
      scheduleCloudSqlSync(() => db);
    }, 1500);
    if (typeof auditFlushTimer.unref === 'function') auditFlushTimer.unref();
  }
});

// Save database atomically to disk and queue Cloud SQL PostgreSQL sync
export function saveDB() {
  writeLocalMirror();
  scheduleCloudSqlSync(() => db);
}

function hydrateSchema(parsed: any): DatabaseSchema {
  const schema: DatabaseSchema = {
    users: Array.isArray(parsed?.users) ? parsed.users : [],
    teachers: Array.isArray(parsed?.teachers) ? parsed.teachers : [],
    students: Array.isArray(parsed?.students) ? parsed.students : [],
    classes: Array.isArray(parsed?.classes) ? parsed.classes : [],
    attendance: Array.isArray(parsed?.attendance) ? parsed.attendance : [],
    materials: Array.isArray(parsed?.materials) ? parsed.materials : [],
    assignments: Array.isArray(parsed?.assignments) ? parsed.assignments : [],
    assignment_submissions: Array.isArray(parsed?.assignment_submissions) ? parsed.assignment_submissions : [],
    tests: Array.isArray(parsed?.tests) ? parsed.tests : [],
    test_questions: Array.isArray(parsed?.test_questions) ? parsed.test_questions : [],
    test_results: Array.isArray(parsed?.test_results) ? parsed.test_results : [],
    marks: Array.isArray(parsed?.marks) ? parsed.marks : [],
    announcements: Array.isArray(parsed?.announcements) ? parsed.announcements : [],
    notifications: Array.isArray(parsed?.notifications) ? parsed.notifications : [],
    faculty_memos: Array.isArray(parsed?.faculty_memos) ? parsed.faculty_memos : [],
    doubts: Array.isArray(parsed?.doubts) ? parsed.doubts : [],
    bookmarks: Array.isArray(parsed?.bookmarks) ? parsed.bookmarks : [],
    chat_contacts: Array.isArray(parsed?.chat_contacts) ? parsed.chat_contacts : [],
    chat_sessions: Array.isArray(parsed?.chat_sessions) ? parsed.chat_sessions : [],
    suspended_academies: Array.isArray(parsed?.suspended_academies) ? parsed.suspended_academies : [],
    academy_features:
      parsed?.academy_features && typeof parsed.academy_features === 'object' ? parsed.academy_features : {},
    question_bank: Array.isArray(parsed?.question_bank) ? parsed.question_bank : [],
    leave_requests: Array.isArray(parsed?.leave_requests) ? parsed.leave_requests : [],
    ptm_schedules: Array.isArray(parsed?.ptm_schedules) ? parsed.ptm_schedules : [],
    admit_card_configs: Array.isArray(parsed?.admit_card_configs) ? parsed.admit_card_configs : [],
    community_posts: Array.isArray(parsed?.community_posts) ? parsed.community_posts : [],
    gallery_photos: Array.isArray(parsed?.gallery_photos) ? parsed.gallery_photos : [],
    badge_awards: Array.isArray(parsed?.badge_awards) ? parsed.badge_awards : [],
    study_exams: Array.isArray(parsed?.study_exams) ? parsed.study_exams : [],
    study_tasks: Array.isArray(parsed?.study_tasks) ? parsed.study_tasks : [],
    study_sessions: Array.isArray(parsed?.study_sessions) ? parsed.study_sessions : [],
    academic_archives: Array.isArray(parsed?.academic_archives) ? parsed.academic_archives : [],
    login_activities: Array.isArray(parsed?.login_activities) ? parsed.login_activities : [],
    feedback_reports: Array.isArray(parsed?.feedback_reports) ? parsed.feedback_reports : [],
    password_updates: Array.isArray(parsed?.password_updates) ? parsed.password_updates : [],
    refresh_tokens: Array.isArray(parsed?.refresh_tokens) ? parsed.refresh_tokens : [],
    audit_logs: Array.isArray(parsed?.audit_logs) ? parsed.audit_logs : [],
    system_secrets:
      parsed?.system_secrets && typeof parsed.system_secrets === 'object'
        ? { faculty_passcode_hash: parsed.system_secrets.faculty_passcode_hash }
        : undefined,
  };
  scrubPlaintextPasswords(schema);
  return schema;
}

// Initialize clean empty database
function seedInitialData() {
  db = hydrateSchema({});
  saveDB();
  console.log('Database initialized with clean schema.');
}

function scoreSchemaRichness(s: DatabaseSchema | null): number {
  if (!s) return -1;
  return (
    (s.users?.length || 0) * 10 +
    (s.teachers?.length || 0) * 10 +
    (s.students?.length || 0) * 5 +
    (s.classes?.length || 0) * 2 +
    (s.marks?.length || 0) +
    (s.attendance?.length || 0)
  );
}

let cloudSqlHydrated = false;

export function isCloudSqlActive(): boolean {
  return cloudSqlHydrated && hasCloudSqlEnv();
}

// Load DB from Cloud SQL PostgreSQL and local disk, choosing the richest non-empty snapshot
export async function initDB(): Promise<void> {
  ensureDataDir();

  if (process.env.NODE_ENV === 'production' && !isAtRestEncryptionConfigured()) {
    console.warn(
      '[Security] DATA_ENCRYPTION_KEY is not configured. Set a strong secret (>=16 chars) to enable AES-256-GCM encryption at rest for snapshots.'
    );
  }

  let localSchema: DatabaseSchema | null = null;
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const data = decryptAtRest(raw);
      localSchema = hydrateSchema(JSON.parse(data));
    } catch (err) {
      console.error('Failed to parse primary database file. Checking backup...', err);
    }
  }
  if (!localSchema && fs.existsSync(DB_BACKUP_FILE)) {
    try {
      const backupRaw = fs.readFileSync(DB_BACKUP_FILE, 'utf-8');
      const backupData = decryptAtRest(backupRaw);
      localSchema = hydrateSchema(JSON.parse(backupData));
    } catch (backupErr) {
      console.error('Backup database recovery failed:', backupErr);
    }
  }

  let cloudSchema: DatabaseSchema | null = null;
  if (hasCloudSqlEnv()) {
    const res = await loadSnapshotFromCloudSQL();
    if (res.data) {
      cloudSchema = hydrateSchema(res.data);
      cloudSqlHydrated = true;
    }
  }

  const localScore = scoreSchemaRichness(localSchema);
  const cloudScore = scoreSchemaRichness(cloudSchema);

  if (cloudSchema && cloudScore >= localScore && cloudScore > 0) {
    db = cloudSchema;
    writeLocalMirror();
    console.log('[DB] Hydrated database cleanly from Cloud SQL PostgreSQL.');
    return;
  }

  if (localSchema) {
    db = localSchema;
    writeLocalMirror();
    console.log('[DB] Database loaded from local disk.');
    if (hasCloudSqlEnv() && (!cloudSchema || localScore > cloudScore)) {
      const synced = await saveSnapshotToCloudSQL(db);
      if (synced) {
        cloudSqlHydrated = true;
        console.log('[DB] Initialized Cloud SQL PostgreSQL snapshot from local database.');
      }
    }
    return;
  }

  seedInitialData();
  if (hasCloudSqlEnv()) {
    const synced = await saveSnapshotToCloudSQL(db);
    if (synced) cloudSqlHydrated = true;
  }
}

// Export database accessors
export function getDB(): DatabaseSchema {
  return db;
}

export function replaceDB(nextRaw: any): DatabaseSchema {
  db = hydrateSchema(nextRaw);
  saveDB();
  return db;
}

export { hydrateSchema };
