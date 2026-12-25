import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import { getDB, saveDB } from '../db';
import {
  generateToken,
  hashPassword,
  verifyPassword,
  authenticateToken,
  AuthenticatedRequest,
  isSuperAdminEmail,
  getAcademyEnabledFeatures,
  recordUserLoginActivity,
  issueRefreshToken,
  setRefreshCookie,
  clearRefreshCookie,
  getRefreshTokenFromRequest,
  rotateRefreshToken,
  revokeRefreshTokenByRaw,
  revokeUserRefreshTokens,
  TokenPayload,
} from '../auth';
import { normalizeLoginCode } from '../credentialGenerator';
import {
  checkLoginLockout,
  clearFailedLogins,
  cleanString,
  createRateLimiter,
  isValidEmail,
  isValidPasswordInput,
  recordAuditEvent,
  recordFailedLogin,
  stripStudentSecrets,
  stripUserSecrets,
  timingSafeEqualStr,
  verifyCsrfOrigin,
} from '../security';
import {
  User,
  TeacherProfile,
  StudentProfile,
  SchoolProfileDetails,
  StudentVisibleSchoolField,
  StudentPasswordUpdateLog,
} from '../../src/types';
import { ensureDemoWorkspace } from '../demoSeeder';

export const authRouter = Router();

// Dedicated auth rate limiters (brute-force protection)
const loginRateLimiter = createRateLimiter({
  name: 'auth_login',
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: 'Too many login attempts. Please wait 15 minutes before trying again.',
});

const passcodeRateLimiter = createRateLimiter({
  name: 'auth_passcode',
  windowMs: 15 * 60 * 1000,
  max: 12,
  message: 'Too many passcode verification attempts. Please try again later.',
});

const signupRateLimiter = createRateLimiter({
  name: 'auth_signup',
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many registration attempts from this network. Please wait and try again.',
});

const refreshRateLimiter = createRateLimiter({
  name: 'auth_refresh',
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: 'Too many token refresh requests. Please sign in again.',
});

const passwordChangeRateLimiter = createRateLimiter({
  name: 'auth_password_change',
  windowMs: 15 * 60 * 1000,
  max: 12,
  message: 'Too many password change attempts. Please try again later.',
});

const demoLoginRateLimiter = createRateLimiter({
  name: 'auth_demo',
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many demo sign-in requests. Please wait a moment.',
});

/**
 * Verifies the Faculty Authorization Passcode strictly from server-side config:
 * 1) TEACHER_SIGNUP_PASSCODE env var (constant-time SHA-256 comparison)
 * 2) Stored bcrypt hash in db.system_secrets.faculty_passcode_hash (set on first bootstrap)
 * 3) If neither is set AND no teachers exist yet, returns { valid: true, isFirstRunBootstrap: true }
 *    so a brand-new instance is not locked out (fail-closed once any teacher exists).
 */
export function validateFacultyPasscode(passcode?: unknown): {
  valid: boolean;
  academy?: any;
  isFirstRunBootstrap?: boolean;
  notConfigured?: boolean;
} {
  if (typeof passcode !== 'string') return { valid: false };
  const trimmed = passcode.trim();
  if (trimmed.length < 4 || trimmed.length > 72) return { valid: false };

  const envPasscode = (process.env.TEACHER_SIGNUP_PASSCODE || '').trim();
  if (envPasscode) {
    const expectedDigest = crypto.createHash('sha256').update(envPasscode).digest('hex');
    const candidateDigest = crypto.createHash('sha256').update(trimmed).digest('hex');
    return { valid: timingSafeEqualStr(expectedDigest, candidateDigest) };
  }

  const db = getDB();
  const storedHash = db.system_secrets?.faculty_passcode_hash;
  if (storedHash) {
    return { valid: verifyPassword(trimmed, storedHash) };
  }

  // First-run bootstrap only when zero teachers exist yet
  if (db.teachers.length === 0) {
    return { valid: true, isFirstRunBootstrap: true };
  }

  return { valid: false, notConfigured: true };
}

function issueAuthSession(req: Request, res: Response, payload: TokenPayload): string {
  const token = generateToken(payload);
  const { rawToken } = issueRefreshToken(payload);
  setRefreshCookie(res, rawToken, req);
  return token;
}

function resolveCanonicalAcademyBranding(db: ReturnType<typeof getDB>, refTeacher?: TeacherProfile | null) {
  if (!refTeacher) return null;
  const academyId = refTeacher.academy_id || refTeacher.id;
  const peers = db.teachers.filter((t) => (t.academy_id || t.id) === academyId);
  const owner =
    peers.find((t) => t.id === academyId) ||
    peers.find((t) => t.role_in_academy === 'HEAD_TEACHER') ||
    refTeacher;

  const academyName =
    owner.academy_name ||
    owner.institution ||
    refTeacher.academy_name ||
    refTeacher.institution ||
    'Academiq Academy';
  const academyCode = owner.academy_code || refTeacher.academy_code || 'ACAD-0000';
  const academyLogo =
    owner.academy_logo ||
    peers.find((t) => !!t.academy_logo)?.academy_logo ||
    refTeacher.academy_logo ||
    '';

  const ownerSchoolProfile = owner.school_profile || peers.find((t) => !!t.school_profile)?.school_profile;

  const schoolProfile: SchoolProfileDetails = {
    academy_id: academyId,
    academy_name: academyName,
    academy_code: academyCode,
    academy_logo: academyLogo,
    institute_type: ownerSchoolProfile?.institute_type || 'School',
    board: ownerSchoolProfile?.board || '',
    principal_name: ownerSchoolProfile?.principal_name || '',
    vice_principal_name: ownerSchoolProfile?.vice_principal_name || '',
    tagline: ownerSchoolProfile?.tagline || '',
    affiliation_number: ownerSchoolProfile?.affiliation_number || '',
    established_year: ownerSchoolProfile?.established_year || '',
    timings: ownerSchoolProfile?.timings || '',
    contact_phone: ownerSchoolProfile?.contact_phone || owner.phone || '',
    contact_email: ownerSchoolProfile?.contact_email || owner.email || '',
    website: ownerSchoolProfile?.website || '',
    address: ownerSchoolProfile?.address || '',
    city_state: ownerSchoolProfile?.city_state || '',
    about: ownerSchoolProfile?.about || '',
    student_visible_fields: Array.isArray(ownerSchoolProfile?.student_visible_fields)
      ? (ownerSchoolProfile.student_visible_fields as StudentVisibleSchoolField[])
      : (['board', 'timings'] as StudentVisibleSchoolField[]),
    updated_at: ownerSchoolProfile?.updated_at,
  };

  return {
    academyId,
    academyName,
    academyCode,
    academyLogo,
    schoolProfile,
  };
}

function hydrateTeacherWithBranding(db: ReturnType<typeof getDB>, teacher: TeacherProfile): TeacherProfile {
  const branding = resolveCanonicalAcademyBranding(db, teacher);
  if (!branding) return teacher;
  return {
    ...teacher,
    institution: branding.academyName,
    academy_id: branding.academyId,
    academy_name: branding.academyName,
    academy_code: branding.academyCode,
    academy_logo: branding.academyLogo,
    school_profile: branding.schoolProfile,
  };
}

// Verify Teacher/Faculty Passcode before allowing registration
authRouter.post('/verify-teacher-passcode', passcodeRateLimiter, (req, res) => {
  const passcode = req.body?.passcode;
  if (typeof passcode !== 'string' || !passcode.trim()) {
    res.status(400).json({ valid: false, error: 'Faculty authorization passcode is required.' });
    return;
  }

  const result = validateFacultyPasscode(passcode);
  if (!result.valid) {
    recordAuditEvent({
      req,
      event: 'AUTH_PASSCODE_FAILED',
      severity: 'warn',
      outcome: 'failure',
      details: { reason: result.notConfigured ? 'not_configured' : 'mismatch' },
    });
    res.status(result.notConfigured ? 503 : 403).json({
      valid: false,
      error: result.notConfigured
        ? 'Faculty signup passcode is not configured on the server. Set TEACHER_SIGNUP_PASSCODE in environment secrets.'
        : 'Invalid Faculty Authorization Passcode. Please contact your institution administrator.',
    });
    return;
  }

  const db = getDB();
  const branding = resolveCanonicalAcademyBranding(db, result.academy);

  res.json({
    valid: true,
    message: 'Faculty authorization passcode verified successfully.',
    academy_name: branding?.academyName || result.academy?.academy_name || result.academy?.institution || null,
    academy_code: branding?.academyCode || result.academy?.academy_code || null,
    academy_logo: branding?.academyLogo || result.academy?.academy_logo || null,
  });
});

// Teacher Login
authRouter.post('/teacher/login', loginRateLimiter, (req, res) => {
  const rawId = req.body?.identifier;
  const password = req.body?.password;

  if (typeof rawId !== 'string' || !rawId.trim() || typeof password !== 'string' || !password) {
    res.status(400).json({ error: 'Please enter Teacher ID / Email and password.' });
    return;
  }

  const identifier = cleanString(rawId, 160);
  if (password.length > 72) {
    res.status(401).json({ error: 'Invalid credentials.' });
    return;
  }

  const lock = checkLoginLockout(req, `teacher:${identifier}`);
  if (lock.locked) {
    res.setHeader('Retry-After', String(lock.retryAfterSec));
    res.status(429).json({
      error: `Account temporarily locked due to repeated failed attempts. Try again in ${Math.ceil(lock.retryAfterSec / 60)} minute(s).`,
    });
    return;
  }

  const db = getDB();
  const lowerId = identifier.toLowerCase();
  const normId = normalizeLoginCode(identifier);

  const teacher = db.teachers.find(
    (t) =>
      normalizeLoginCode(t.teacher_id) === normId ||
      t.email.toLowerCase() === lowerId
  );
  const user = teacher ? db.users.find((u) => u.id === teacher.user_id) : undefined;
  const validRole = user && user.role?.toUpperCase() === 'TEACHER';

  if (!teacher || !user || !validRole || !verifyPassword(password, user.password_hash)) {
    const fail = recordFailedLogin(req, `teacher:${identifier}`);
    recordAuditEvent({
      req,
      event: fail.locked ? 'AUTH_LOCKOUT' : 'AUTH_LOGIN_FAILED',
      severity: fail.locked ? 'critical' : 'warn',
      actorRole: 'TEACHER',
      outcome: 'failure',
      details: { portal: 'teacher', locked: fail.locked, attempts: fail.count },
    });
    res.status(fail.locked ? 429 : 401).json({
      error: fail.locked
        ? 'Too many failed attempts. Please wait a few minutes before trying again.'
        : 'Invalid credentials.',
    });
    return;
  }

  if (!user.is_active) {
    res.status(403).json({ error: 'This teacher account is deactivated. Please contact support.' });
    return;
  }

  const teacherAcademyId = teacher.academy_id || teacher.id;
  if (
    !isSuperAdminEmail(user.email) &&
    Array.isArray(db.suspended_academies) &&
    db.suspended_academies.includes(teacherAcademyId)
  ) {
    res.status(403).json({
      error: 'This institution account has been deactivated. Please contact platform administration.',
    });
    return;
  }

  clearFailedLogins(req, `teacher:${identifier}`);

  const hydratedTeacher = hydrateTeacherWithBranding(db, teacher);
  const enabledFeatures = getAcademyEnabledFeatures(hydratedTeacher.academy_id || hydratedTeacher.id);
  const loginEntry = recordUserLoginActivity(req, user, {
    loginId: hydratedTeacher.teacher_id,
    academyId: hydratedTeacher.academy_id || hydratedTeacher.id,
    academyName: hydratedTeacher.academy_name || hydratedTeacher.institution,
    authMethod: 'password',
  });

  const payload: TokenPayload = {
    userId: user.id,
    role: user.role,
    teacherId: teacher.id,
    email: user.email,
    name: user.name,
    sessionVersion: user.session_version || 1,
    sessionId: loginEntry.id,
  };
  const token = issueAuthSession(req, res, payload);
  saveDB();

  recordAuditEvent({
    req,
    event: 'AUTH_LOGIN_SUCCESS',
    actorUserId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    outcome: 'success',
    details: { portal: 'teacher', session_id: loginEntry.id },
  });

  res.json({
    token,
    user: stripUserSecrets(user),
    teacher: hydratedTeacher,
    must_change_password: !!user.must_change_password,
    enabled_features: enabledFeatures,
    session_id: loginEntry.id,
    last_login_at: loginEntry.logged_in_at,
    message: 'Teacher authenticated successfully',
  });
});

// Teacher Sign Up (Guarded by Faculty Passcode with Multi-School Tenant Isolation)
authRouter.post('/teacher/signup', signupRateLimiter, (req, res) => {
  const {
    name,
    teacher_id,
    email,
    phone,
    password,
    confirm_password,
    subject,
    institution,
    academy_logo,
    school_logo,
    logo,
    institute_type,
    principal_name,
    vice_principal_name,
    tagline,
    affiliation_number,
    established_year,
    timings,
    contact_phone,
    contact_email,
    website,
    address,
    city_state,
    about,
    student_visible_fields,
    registration_type,
    school_code,
    board,
    classes_taught,
    bio,
    faculty_passcode,
  } = req.body || {};

  const passcodeCheck = validateFacultyPasscode(faculty_passcode);
  if (!passcodeCheck.valid) {
    recordAuditEvent({
      req,
      event: 'AUTH_PASSCODE_FAILED',
      severity: 'warn',
      outcome: 'blocked',
      details: { flow: 'teacher_signup' },
    });
    res.status(passcodeCheck.notConfigured ? 503 : 403).json({
      error: passcodeCheck.notConfigured
        ? 'Faculty signup passcode is not configured on the server. Set TEACHER_SIGNUP_PASSCODE in environment secrets.'
        : 'Access Denied: Valid Faculty Security Passcode is required to register a Teacher account.',
    });
    return;
  }

  const cleanName = cleanString(name, 120);
  const cleanTeacherId = cleanString(teacher_id, 40);
  const cleanEmail = cleanString(email, 160).toLowerCase();
  const cleanSubject = cleanString(subject, 80);
  const cleanInstitution = cleanString(institution, 160);

  if (!cleanName || !cleanTeacherId || !cleanEmail || !password || !cleanSubject || !cleanInstitution) {
    res.status(400).json({ error: 'All required teacher signup fields must be filled.' });
    return;
  }

  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Faculty / Principal name must be at least 2 characters.' });
    return;
  }

  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(cleanTeacherId)) {
    res.status(400).json({ error: 'Teacher ID must be 3–40 characters (letters, numbers, ., _, or -).' });
    return;
  }

  if (!isValidEmail(cleanEmail)) {
    res.status(400).json({ error: 'Please enter a valid institutional email address.' });
    return;
  }

  if (!isValidPasswordInput(password, { min: 6, max: 72 })) {
    res.status(400).json({ error: 'Password must be between 6 and 72 characters long.' });
    return;
  }

  if (confirm_password !== undefined && password !== confirm_password) {
    res.status(400).json({ error: 'Passwords do not match.' });
    return;
  }

  const db = getDB();

  const existingTeacherId = db.teachers.find(
    (t) => t.teacher_id.toLowerCase() === cleanTeacherId.toLowerCase()
  );
  if (existingTeacherId) {
    res.status(400).json({ error: 'That Teacher ID is already registered. Please choose another.' });
    return;
  }

  const existingEmail = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (existingEmail) {
    res.status(400).json({ error: 'That email address is already registered. Please login.' });
    return;
  }

  // Persist first-run bootstrap passcode as bcrypt hash (never plaintext)
  if (passcodeCheck.isFirstRunBootstrap && typeof faculty_passcode === 'string') {
    db.system_secrets = {
      ...(db.system_secrets || {}),
      faculty_passcode_hash: hashPassword(faculty_passcode.trim()),
    };
  }

  const userId = `user-teacher-${crypto.randomUUID()}`;
  const teacherDocId = `teacher-prof-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const effectiveSubject = cleanSubject || 'All Subjects';
  const effectiveInstitution = cleanInstitution || 'Academiq Academy';

  let targetAcademyId = teacherDocId;
  let targetAcademyName = effectiveInstitution;
  let targetAcademyCode = '';
  let targetAcademyLogo = cleanString(academy_logo || school_logo || logo, 2_000_000);
  let targetRole: 'HEAD_TEACHER' | 'CO_TEACHER' | 'FACULTY' = 'HEAD_TEACHER';
  let isOwner = true;

  const targetCode = cleanString(school_code || (passcodeCheck.academy ? passcodeCheck.academy.academy_code : ''), 24).toUpperCase();
  const matchedSchool = targetCode
    ? db.teachers.find((t) => t.academy_code && t.academy_code.trim().toUpperCase() === targetCode)
    : null;

  if (registration_type === 'join_school' || matchedSchool) {
    if (!matchedSchool) {
      res.status(404).json({ error: 'School code not found. Please verify with your principal.' });
      return;
    }
    const schoolBranding = resolveCanonicalAcademyBranding(db, matchedSchool);
    targetAcademyId = schoolBranding?.academyId || matchedSchool.academy_id || matchedSchool.id;
    targetAcademyName = schoolBranding?.academyName || matchedSchool.academy_name || matchedSchool.institution || effectiveInstitution;
    targetAcademyCode = schoolBranding?.academyCode || matchedSchool.academy_code || targetCode;
    targetAcademyLogo = schoolBranding?.academyLogo || matchedSchool.academy_logo || targetAcademyLogo;
    targetRole = 'FACULTY';
    isOwner = false;
  } else {
    const cleanPrefix = effectiveInstitution.replace(/[^a-zA-Z]/g, '').slice(0, 4).toUpperCase();
    const prefix = cleanPrefix.length >= 3 ? cleanPrefix : 'SCH';
    const rand = crypto.randomInt(1000, 10000);
    targetAcademyCode = `${prefix}-${rand}`;
    targetAcademyId = teacherDocId;
    targetAcademyName = effectiveInstitution;
    targetRole = 'HEAD_TEACHER';
    isOwner = true;
  }

  const newUser: User = {
    id: userId,
    role: 'TEACHER',
    name: cleanName,
    email: cleanEmail,
    phone: cleanString(phone, 32),
    password_hash: hashPassword(password),
    profile_photo: '',
    must_change_password: false,
    is_active: true,
    session_version: 1,
    created_at: now,
    updated_at: now,
  };

  const defaultClassesTaught = Array.from({ length: 12 }, (_, i) => `Class ${i + 1} - Section A`);

  const newTeacher: TeacherProfile = {
    id: teacherDocId,
    user_id: userId,
    teacher_id: cleanTeacherId,
    name: cleanName,
    email: cleanEmail,
    phone: cleanString(phone, 32),
    subject: effectiveSubject,
    institution: targetAcademyName,
    academy_id: targetAcademyId,
    academy_name: targetAcademyName,
    academy_code: targetAcademyCode,
    academy_logo: targetAcademyLogo,
    school_profile: isOwner
      ? {
          academy_id: targetAcademyId,
          academy_name: targetAcademyName,
          academy_code: targetAcademyCode,
          academy_logo: targetAcademyLogo,
          institute_type: cleanString(institute_type || 'School', 60) || 'School',
          board: cleanString(board, 60),
          principal_name: cleanString(principal_name, 120),
          vice_principal_name: cleanString(vice_principal_name, 120),
          tagline: cleanString(tagline, 180),
          affiliation_number: cleanString(affiliation_number, 60),
          established_year: cleanString(established_year, 12),
          timings: cleanString(timings, 80),
          contact_phone: cleanString(contact_phone || phone, 32),
          contact_email: cleanString(contact_email || cleanEmail, 160),
          website: cleanString(website, 200),
          address: cleanString(address, 260),
          city_state: cleanString(city_state, 120),
          about: cleanString(about, 1000),
          student_visible_fields: Array.isArray(student_visible_fields)
            ? (student_visible_fields.slice(0, 3) as StudentVisibleSchoolField[])
            : (['board', 'timings'] as StudentVisibleSchoolField[]),
          updated_at: now,
        }
      : resolveCanonicalAcademyBranding(db, matchedSchool)?.schoolProfile,
    role_in_academy: targetRole,
    active_workspace_mode: 'academy',
    is_owner: isOwner,
    classes_taught: Array.isArray(classes_taught) && classes_taught.length > 0 ? classes_taught.slice(0, 40) : defaultClassesTaught,
    bio: cleanString(bio, 400) || `Educator at ${targetAcademyName}`,
    profile_photo: '',
  };

  db.users.push(newUser);
  db.teachers.push(newTeacher);

  if (isOwner) {
    const starterClasses = Array.from({ length: 12 }, (_, i) => {
      const classNum = i + 1;
      return {
        id: `cls-${teacherDocId}-${classNum}`,
        teacher_id: teacherDocId,
        name: `Class ${classNum}`,
        section: 'Section A',
        subject: effectiveSubject,
        batch: 'Regular Batch',
        academic_year: '2026-2027',
        description: `Classroom for Class ${classNum} Section A at ${targetAcademyName}`,
        student_count: 0,
      };
    });
    db.classes.push(...starterClasses);
  }

  const loginEntry = recordUserLoginActivity(req, newUser, {
    loginId: newTeacher.teacher_id,
    academyId: newTeacher.academy_id || newTeacher.id,
    academyName: newTeacher.academy_name || newTeacher.institution,
    authMethod: 'signup',
  });

  const payload: TokenPayload = {
    userId: newUser.id,
    role: newUser.role,
    teacherId: newTeacher.id,
    email: newUser.email,
    name: newUser.name,
    sessionVersion: newUser.session_version || 1,
    sessionId: loginEntry.id,
  };
  const token = issueAuthSession(req, res, payload);
  saveDB();

  recordAuditEvent({
    req,
    event: 'AUTH_SIGNUP',
    actorUserId: newUser.id,
    actorEmail: newUser.email,
    actorRole: 'TEACHER',
    targetId: newTeacher.academy_id,
    outcome: 'success',
    details: { is_owner: isOwner, session_id: loginEntry.id },
  });

  res.status(201).json({
    token,
    user: stripUserSecrets(newUser),
    teacher: newTeacher,
    must_change_password: false,
    enabled_features: getAcademyEnabledFeatures(newTeacher.academy_id || newTeacher.id),
    session_id: loginEntry.id,
    last_login_at: loginEntry.logged_in_at,
    message: 'Teacher account created successfully.',
  });
});

// Student Login
authRouter.post('/student/login', loginRateLimiter, (req, res) => {
  const rawId = req.body?.identifier;
  const password = req.body?.password;

  if (typeof rawId !== 'string' || !rawId.trim() || typeof password !== 'string' || !password) {
    res.status(400).json({ error: 'Please enter Student ID / Email and password.' });
    return;
  }

  const identifier = cleanString(rawId, 160);
  if (password.length > 72) {
    res.status(401).json({ error: 'Invalid credentials.' });
    return;
  }

  const lock = checkLoginLockout(req, `student:${identifier}`);
  if (lock.locked) {
    res.setHeader('Retry-After', String(lock.retryAfterSec));
    res.status(429).json({
      error: `Account temporarily locked due to repeated failed attempts. Try again in ${Math.ceil(lock.retryAfterSec / 60)} minute(s).`,
    });
    return;
  }

  const db = getDB();
  const lowerId = identifier.toLowerCase();
  const normId = normalizeLoginCode(identifier);

  const student = db.students.find(
    (s) =>
      normalizeLoginCode(s.student_id) === normId ||
      s.email.toLowerCase() === lowerId
  );
  const user = student ? db.users.find((u) => u.id === student.user_id) : undefined;
  const validRole = user && user.role?.toUpperCase() === 'STUDENT';

  if (!student || !user || !validRole || !verifyPassword(password, user.password_hash)) {
    const fail = recordFailedLogin(req, `student:${identifier}`);
    recordAuditEvent({
      req,
      event: fail.locked ? 'AUTH_LOCKOUT' : 'AUTH_LOGIN_FAILED',
      severity: fail.locked ? 'critical' : 'warn',
      actorRole: 'STUDENT',
      outcome: 'failure',
      details: { portal: 'student', locked: fail.locked, attempts: fail.count },
    });
    res.status(fail.locked ? 429 : 401).json({
      error: fail.locked
        ? 'Too many failed attempts. Please wait a few minutes before trying again.'
        : 'Invalid credentials.',
    });
    return;
  }

  if (!student.is_active || !user.is_active) {
    res.status(403).json({
      error: 'Your student account is currently deactivated by your teacher. Please contact your instructor.',
    });
    return;
  }

  const studentOwnerTeacher = db.teachers.find(
    (t) => t.id === student.teacher_id || t.academy_id === student.teacher_id
  );
  const studentAcademyId = studentOwnerTeacher?.academy_id || student.teacher_id;
  if (
    Array.isArray(db.suspended_academies) &&
    db.suspended_academies.includes(studentAcademyId)
  ) {
    res.status(403).json({
      error: 'Your institution account is currently deactivated. Please contact your school administrator.',
    });
    return;
  }

  clearFailedLogins(req, `student:${identifier}`);

  const schoolBranding = resolveCanonicalAcademyBranding(db, studentOwnerTeacher);
  const resolvedSchoolName =
    schoolBranding?.academyName ||
    student.academy_name ||
    studentOwnerTeacher?.academy_name ||
    studentOwnerTeacher?.institution ||
    'Academiq Campus';

  const loginEntry = recordUserLoginActivity(req, user, {
    loginId: student.student_id,
    academyId: studentAcademyId,
    academyName: resolvedSchoolName,
    authMethod: 'password',
  });

  const payload: TokenPayload = {
    userId: user.id,
    role: user.role,
    studentId: student.student_id,
    studentDocId: student.id,
    email: user.email,
    name: user.name,
    sessionVersion: user.session_version || 1,
    sessionId: loginEntry.id,
  };
  const token = issueAuthSession(req, res, payload);
  saveDB();

  recordAuditEvent({
    req,
    event: 'AUTH_LOGIN_SUCCESS',
    actorUserId: user.id,
    actorEmail: user.email,
    actorRole: 'STUDENT',
    outcome: 'success',
    details: { portal: 'student', session_id: loginEntry.id },
  });

  const safeStudent = stripStudentSecrets(student);
  res.json({
    token,
    user: stripUserSecrets(user),
    student: {
      ...safeStudent,
      phone: student.phone || user.phone || '',
      profile_photo: student.profile_photo || user.profile_photo || '',
      academy_name: resolvedSchoolName,
      academy_code: schoolBranding?.academyCode || student.academy_code || studentOwnerTeacher?.academy_code || 'SCH-0000',
      academy_logo: schoolBranding?.academyLogo || student.academy_logo || studentOwnerTeacher?.academy_logo || '',
    },
    must_change_password: !!user.must_change_password,
    enabled_features: getAcademyEnabledFeatures(studentAcademyId),
    session_id: loginEntry.id,
    last_login_at: loginEntry.logged_in_at,
    message: 'Student authenticated successfully',
  });
});

// Student self-registration guard
authRouter.post('/student/signup', (_req, res) => {
  res.status(403).json({
    error: 'Direct student self-registration is restricted. Student accounts must be generated and authorized by your Teacher.',
  });
});

function normalizeDigits(val?: string): string {
  return String(val || '').replace(/\D+/g, '');
}

// Parent / Guardian Login
authRouter.post('/parent/login', loginRateLimiter, (req, res) => {
  const rawId = req.body?.identifier;
  const password = req.body?.password;

  if (typeof rawId !== 'string' || !rawId.trim() || typeof password !== 'string' || !password) {
    res.status(400).json({ error: 'Please enter Student ID / Parent Phone / Email and password.' });
    return;
  }

  const cleanId = cleanString(rawId, 160);
  if (password.length > 72) {
    res.status(401).json({ error: 'Invalid credentials.' });
    return;
  }

  const lock = checkLoginLockout(req, `parent:${cleanId}`);
  if (lock.locked) {
    res.setHeader('Retry-After', String(lock.retryAfterSec));
    res.status(429).json({
      error: `Account temporarily locked due to repeated failed attempts. Try again in ${Math.ceil(lock.retryAfterSec / 60)} minute(s).`,
    });
    return;
  }

  const db = getDB();
  const lowerId = cleanId.toLowerCase();
  const normId = normalizeLoginCode(cleanId);
  const cleanDigits = normalizeDigits(cleanId);

  const matchingStudents = db.students.filter((s) => {
    if (s.is_active === false) return false;
    if (normalizeLoginCode(s.student_id) === normId) return true;
    if (s.email && s.email.toLowerCase() === lowerId) return true;
    if (s.parent_email && s.parent_email.toLowerCase() === lowerId) return true;
    if (cleanDigits.length >= 7) {
      const pDigits = normalizeDigits(s.parent_phone);
      if (pDigits && (pDigits === cleanDigits || pDigits.endsWith(cleanDigits) || cleanDigits.endsWith(pDigits))) {
        return true;
      }
    }
    return false;
  });

  let verifiedPrimary: typeof matchingStudents[number] | null = null;
  let verifiedUser: User | null = null;
  for (const stu of matchingStudents) {
    const u = db.users.find((x) => x.id === stu.user_id);
    if (u && u.is_active && verifyPassword(password, u.password_hash || '')) {
      verifiedPrimary = stu;
      verifiedUser = u;
      break;
    }
  }

  if (!verifiedPrimary || !verifiedUser) {
    const fail = recordFailedLogin(req, `parent:${cleanId}`);
    recordAuditEvent({
      req,
      event: fail.locked ? 'AUTH_LOCKOUT' : 'AUTH_LOGIN_FAILED',
      severity: fail.locked ? 'critical' : 'warn',
      actorRole: 'PARENT',
      outcome: 'failure',
      details: { portal: 'parent', locked: fail.locked, attempts: fail.count },
    });
    res.status(fail.locked ? 429 : 401).json({
      error: fail.locked
        ? 'Too many failed attempts. Please wait a few minutes before trying again.'
        : 'Invalid credentials.',
    });
    return;
  }

  const directTeacher = db.teachers.find(
    (t) => t.id === verifiedPrimary.teacher_id || t.academy_id === verifiedPrimary.teacher_id
  );
  const studentAcademyId = directTeacher?.academy_id || verifiedPrimary.teacher_id;
  if (Array.isArray(db.suspended_academies) && db.suspended_academies.includes(studentAcademyId)) {
    res.status(403).json({
      error: 'Your institution account is currently deactivated. Please contact school administration.',
    });
    return;
  }

  clearFailedLogins(req, `parent:${cleanId}`);

  const primaryDigits = normalizeDigits(verifiedPrimary.parent_phone);
  const primaryParentEmail = (verifiedPrimary.parent_email || '').trim().toLowerCase();
  const linkedSiblings = db.students.filter((s) => {
    if (s.is_active === false) return false;
    if (s.id === verifiedPrimary.id) return true;
    const owner = db.teachers.find((t) => t.id === s.teacher_id || t.academy_id === s.teacher_id);
    const sAcademy = owner?.academy_id || s.teacher_id;
    if (sAcademy !== studentAcademyId) return false;
    if (primaryParentEmail && (s.parent_email || '').trim().toLowerCase() === primaryParentEmail) return true;
    const sDigits = normalizeDigits(s.parent_phone);
    if (primaryDigits.length >= 7 && sDigits.length >= 7 && (sDigits === primaryDigits || sDigits.endsWith(primaryDigits) || primaryDigits.endsWith(sDigits))) {
      return true;
    }
    return false;
  });

  const schoolBranding = resolveCanonicalAcademyBranding(db, directTeacher);
  const resolvedSchoolName =
    schoolBranding?.academyName ||
    verifiedPrimary.academy_name ||
    directTeacher?.academy_name ||
    directTeacher?.institution ||
    'Academiq Campus';

  const parentDisplayName = verifiedPrimary.parent_name || `Parent of ${verifiedPrimary.name}`;
  const parentDisplayEmail = verifiedPrimary.parent_email || verifiedPrimary.email || verifiedUser.email;

  const loginEntry = recordUserLoginActivity(req, verifiedUser, {
    loginId: `PARENT:${verifiedPrimary.student_id}`,
    academyId: studentAcademyId,
    academyName: resolvedSchoolName,
    authMethod: 'password',
  });

  const payload: TokenPayload = {
    userId: verifiedUser.id,
    role: 'PARENT',
    studentId: verifiedPrimary.student_id,
    studentDocId: verifiedPrimary.id,
    parentStudentDocIds: linkedSiblings.map((s) => s.id),
    email: parentDisplayEmail,
    name: parentDisplayName,
    sessionVersion: verifiedUser.session_version || 1,
    sessionId: loginEntry.id,
  };
  const token = issueAuthSession(req, res, payload);
  saveDB();

  recordAuditEvent({
    req,
    event: 'AUTH_LOGIN_SUCCESS',
    actorUserId: verifiedUser.id,
    actorEmail: parentDisplayEmail,
    actorRole: 'PARENT',
    outcome: 'success',
    details: { portal: 'parent', session_id: loginEntry.id },
  });

  const sanitizeChild = (s: typeof verifiedPrimary) => ({
    ...stripStudentSecrets(s),
    academy_name: resolvedSchoolName,
    academy_code: schoolBranding?.academyCode || s.academy_code || directTeacher?.academy_code || 'SCH-0000',
    academy_logo: schoolBranding?.academyLogo || s.academy_logo || directTeacher?.academy_logo || '',
  });

  res.json({
    token,
    user: {
      ...stripUserSecrets(verifiedUser),
      role: 'PARENT',
      name: parentDisplayName,
      email: parentDisplayEmail,
    },
    student: sanitizeChild(verifiedPrimary),
    parent_children: linkedSiblings.map(sanitizeChild),
    must_change_password: false,
    enabled_features: getAcademyEnabledFeatures(studentAcademyId),
    session_id: loginEntry.id,
    last_login_at: loginEntry.logged_in_at,
    message: 'Parent portal authenticated successfully',
  });
});

// One-Click Interactive Demo Login (strictly isolated to demo campus)
authRouter.post('/demo-login', demoLoginRateLimiter, (req, res) => {
  const rawRole = typeof req.body?.role === 'string' ? req.body.role.trim().toUpperCase() : 'TEACHER';
  if (rawRole !== 'TEACHER' && rawRole !== 'STUDENT' && rawRole !== 'PARENT') {
    res.status(400).json({ error: 'Invalid demo role requested.' });
    return;
  }

  const { teacherUser, teacher, primaryStudentUser, primaryStudent, siblingStudent } = ensureDemoWorkspace();
  const db = getDB();
  const hydratedTeacher = hydrateTeacherWithBranding(db, teacher);
  const academyId = hydratedTeacher.academy_id || hydratedTeacher.id;
  const schoolName = hydratedTeacher.academy_name || 'Academiq Sunrise Model School';

  if (rawRole === 'TEACHER') {
    const loginEntry = recordUserLoginActivity(req, teacherUser, {
      loginId: hydratedTeacher.teacher_id,
      academyId,
      academyName: schoolName,
      authMethod: 'password',
    });

    const token = issueAuthSession(req, res, {
      userId: teacherUser.id,
      role: 'TEACHER',
      teacherId: teacher.id,
      isDemo: true,
      email: teacherUser.email,
      name: teacherUser.name,
      sessionVersion: teacherUser.session_version || 1,
      sessionId: loginEntry.id,
    });
    saveDB();

    recordAuditEvent({
      req,
      event: 'AUTH_LOGIN_SUCCESS',
      actorUserId: teacherUser.id,
      actorEmail: teacherUser.email,
      actorRole: 'TEACHER',
      outcome: 'success',
      details: { portal: 'demo_teacher', session_id: loginEntry.id },
    });

    res.json({
      token,
      user: stripUserSecrets(teacherUser),
      teacher: hydratedTeacher,
      is_demo: true,
      must_change_password: false,
      enabled_features: getAcademyEnabledFeatures(academyId),
      session_id: loginEntry.id,
      last_login_at: loginEntry.logged_in_at,
      message: 'Signed in to interactive Teacher Demo',
    });
    return;
  }

  if (rawRole === 'PARENT') {
    const loginEntry = recordUserLoginActivity(req, primaryStudentUser, {
      loginId: `DEMO-PARENT:${primaryStudent.student_id}`,
      academyId,
      academyName: schoolName,
      authMethod: 'password',
    });

    const linked = [primaryStudent, siblingStudent].filter(Boolean);
    const token = issueAuthSession(req, res, {
      userId: primaryStudentUser.id,
      role: 'PARENT',
      studentId: primaryStudent.student_id,
      studentDocId: primaryStudent.id,
      parentStudentDocIds: linked.map((c) => c.id),
      isDemo: true,
      email: primaryStudent.parent_email || primaryStudent.email,
      name: primaryStudent.parent_name || 'Rajesh Verma (Demo Parent)',
      sessionVersion: primaryStudentUser.session_version || 1,
      sessionId: loginEntry.id,
    });
    saveDB();

    const sanitizeChild = (s: any) => ({
      ...stripStudentSecrets(s),
      academy_name: schoolName,
      academy_code: hydratedTeacher.academy_code,
      academy_logo: hydratedTeacher.academy_logo || '',
    });

    recordAuditEvent({
      req,
      event: 'AUTH_LOGIN_SUCCESS',
      actorUserId: primaryStudentUser.id,
      actorEmail: primaryStudent.parent_email || primaryStudent.email,
      actorRole: 'PARENT',
      outcome: 'success',
      details: { portal: 'demo_parent', session_id: loginEntry.id },
    });

    res.json({
      token,
      user: {
        ...stripUserSecrets(primaryStudentUser),
        role: 'PARENT',
        name: primaryStudent.parent_name || 'Rajesh Verma',
        email: primaryStudent.parent_email || primaryStudent.email,
      },
      student: sanitizeChild(primaryStudent),
      parent_children: linked.map(sanitizeChild),
      is_demo: true,
      must_change_password: false,
      enabled_features: getAcademyEnabledFeatures(academyId),
      session_id: loginEntry.id,
      last_login_at: loginEntry.logged_in_at,
      message: 'Signed in to interactive Parent Demo',
    });
    return;
  }

  // STUDENT demo
  const loginEntry = recordUserLoginActivity(req, primaryStudentUser, {
    loginId: primaryStudent.student_id,
    academyId,
    academyName: schoolName,
    authMethod: 'password',
  });

  const token = issueAuthSession(req, res, {
    userId: primaryStudentUser.id,
    role: 'STUDENT',
    studentId: primaryStudent.student_id,
    studentDocId: primaryStudent.id,
    isDemo: true,
    email: primaryStudentUser.email,
    name: primaryStudentUser.name,
    sessionVersion: primaryStudentUser.session_version || 1,
    sessionId: loginEntry.id,
  });
  saveDB();

  recordAuditEvent({
    req,
    event: 'AUTH_LOGIN_SUCCESS',
    actorUserId: primaryStudentUser.id,
    actorEmail: primaryStudentUser.email,
    actorRole: 'STUDENT',
    outcome: 'success',
    details: { portal: 'demo_student', session_id: loginEntry.id },
  });

  res.json({
    token,
    user: stripUserSecrets(primaryStudentUser),
    student: {
      ...stripStudentSecrets(primaryStudent),
      academy_name: schoolName,
      academy_code: hydratedTeacher.academy_code,
      academy_logo: hydratedTeacher.academy_logo || '',
    },
    is_demo: true,
    must_change_password: false,
    enabled_features: getAcademyEnabledFeatures(academyId),
    session_id: loginEntry.id,
    last_login_at: loginEntry.logged_in_at,
    message: 'Signed in to interactive Student Demo',
  });
});

// Rotating Refresh Token Endpoint (short-lived access token + single-use refresh cookie)
authRouter.post('/refresh', refreshRateLimiter, (req, res) => {
  if (!verifyCsrfOrigin(req)) {
    recordAuditEvent({
      req,
      event: 'CSRF_BLOCKED',
      severity: 'warn',
      outcome: 'blocked',
      details: { route: '/api/auth/refresh' },
    });
    res.status(403).json({ error: 'Cross-site request blocked.' });
    return;
  }

  const rawRefresh = getRefreshTokenFromRequest(req);
  if (!rawRefresh) {
    res.status(401).json({ error: 'No refresh session found.' });
    return;
  }

  const rotated = rotateRefreshToken(req, rawRefresh);
  if (rotated.ok === false) {
    const failed = rotated as { ok: false; error: string; reused?: boolean };
    clearRefreshCookie(res, req);
    res.status(401).json({ error: failed.error });
    return;
  }

  setRefreshCookie(res, rotated.newRefreshToken, req);
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    token: rotated.accessToken,
    session_id: rotated.payload.sessionId,
  });
});

// Logout current device (revokes refresh token family and clears cookie)
authRouter.post('/logout', (req, res) => {
  if (!verifyCsrfOrigin(req)) {
    res.status(403).json({ error: 'Cross-site request blocked.' });
    return;
  }
  const rawRefresh = getRefreshTokenFromRequest(req);
  if (rawRefresh) {
    revokeRefreshTokenByRaw(rawRefresh);
    saveDB();
  }
  clearRefreshCookie(res, req);
  recordAuditEvent({
    req,
    event: 'AUTH_LOGOUT',
    outcome: 'success',
  });
  res.json({ success: true, message: 'Signed out successfully.' });
});

// Change Password (revokes old sessions, NEVER stores plaintext passwords)
authRouter.post('/change-password', passwordChangeRateLimiter, authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  const { current_password, new_password, confirm_password } = req.body || {};

  if (!isValidPasswordInput(new_password, { min: 6, max: 72 })) {
    res.status(400).json({ error: 'New password must be between 6 and 72 characters long.' });
    return;
  }

  if (confirm_password !== undefined && new_password !== confirm_password) {
    res.status(400).json({ error: 'New passwords do not match.' });
    return;
  }

  const db = getDB();
  const user = db.users.find((u) => u.id === req.user?.userId);

  if (!user) {
    res.status(404).json({ error: 'User record not found.' });
    return;
  }

  if (!user.must_change_password) {
    if (typeof current_password !== 'string' || !verifyPassword(current_password, user.password_hash)) {
      recordAuditEvent({
        req,
        event: 'AUTH_PASSWORD_CHANGE_FAILED',
        severity: 'warn',
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        outcome: 'failure',
      });
      res.status(400).json({ error: 'Current password does not match.' });
      return;
    }
  } else if (current_password && !verifyPassword(String(current_password), user.password_hash)) {
    res.status(400).json({ error: 'Current password does not match.' });
    return;
  }

  const wasForced = !!user.must_change_password;
  const now = new Date().toISOString();

  user.password_hash = hashPassword(new_password);
  user.must_change_password = false;
  user.session_version = (user.session_version || 1) + 1;
  user.updated_at = now;

  // Revoke all previously issued refresh tokens on password change
  revokeUserRefreshTokens(user.id);
  (db.login_activities || []).forEach((entry) => {
    if (entry.user_id === user.id && !entry.revoked) {
      entry.revoked = true;
      entry.revoked_at = now;
    }
  });

  // Record metadata-only audit entry for student password updates (NEVER store or send plaintext password!)
  if (user.role?.toUpperCase() === 'STUDENT') {
    const student = db.students.find((s) => s.user_id === user.id);
    if (student) {
      delete (student as any).student_updated_password;
      student.password_updated_at = now;

      const directTeacher = db.teachers.find(
        (t) => t.id === student.teacher_id || t.academy_id === student.teacher_id
      );
      const schoolBranding = resolveCanonicalAcademyBranding(db, directTeacher);
      const resolvedAcademyId = directTeacher?.academy_id || directTeacher?.id || student.teacher_id;
      const resolvedSchoolName =
        schoolBranding?.academyName ||
        student.academy_name ||
        directTeacher?.academy_name ||
        directTeacher?.institution ||
        'Academiq Campus';

      if (!Array.isArray(db.password_updates)) {
        db.password_updates = [];
      }
      const logEntry: StudentPasswordUpdateLog = {
        id: `pwupd-${crypto.randomUUID()}`,
        user_id: user.id,
        student_doc_id: student.id,
        student_id: student.student_id,
        student_name: student.name,
        roll_number: student.roll_number,
        class_name: student.class_name,
        section: student.section,
        academy_id: resolvedAcademyId,
        academy_name: resolvedSchoolName,
        updated_password: '••••••••',
        change_source: wasForced ? 'first_login' : 'profile_settings',
        seen_by_admin: false,
        updated_at: now,
      };
      db.password_updates.unshift(logEntry);
      if (db.password_updates.length > 500) {
        db.password_updates = db.password_updates.slice(0, 500);
      }

      if (!Array.isArray(db.notifications)) {
        db.notifications = [];
      }
      const adminUsers = db.users.filter((u) => isSuperAdminEmail(u.email));
      const notifTargets =
        adminUsers.length > 0 ? adminUsers.map((adm) => adm.id) : ['super-admin'];

      notifTargets.forEach((targetUserId) => {
        db.notifications.unshift({
          id: `notif-pwd-${crypto.randomUUID()}`,
          user_id: targetUserId,
          title: `Student Password Updated: ${student.name}`,
          message: `${student.name} (${student.student_id} • ${student.class_name} - Sec ${student.section}, ${resolvedSchoolName}) updated their password (hidden for security).`,
          type: 'security',
          reference_id: logEntry.id,
          is_read: false,
          created_at: now,
        });
      });

      if (db.notifications.length > 2000) {
        db.notifications = db.notifications.slice(0, 2000);
      }
    }
  }

  // Regenerate session ID & rotate token so the active user remains signed in cleanly
  const newLoginEntry = recordUserLoginActivity(req, user, {
    loginId: req.user?.studentId || req.user?.teacherId || user.email,
    authMethod: 'password',
  });
  const nextToken = issueAuthSession(req, res, {
    ...req.user!,
    sessionVersion: user.session_version,
    sessionId: newLoginEntry.id,
  });

  saveDB();

  recordAuditEvent({
    req,
    event: 'AUTH_PASSWORD_CHANGED',
    actorUserId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    outcome: 'success',
    details: { forced: wasForced },
  });

  res.json({
    success: true,
    token: nextToken,
    message: 'Password successfully updated.',
  });
});

// Get Current Authenticated Profile
authRouter.get('/me', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  const db = getDB();
  const user = db.users.find((u) => u.id === req.user?.userId);

  if (!user) {
    res.status(401).json({ error: 'User session not found. Please login or sign up.' });
    return;
  }

  const safeUser = stripUserSecrets(user);

  let teacher: TeacherProfile | undefined;
  let student: StudentProfile | undefined;
  let parentChildren: StudentProfile[] | undefined;
  const tokenRole = (req.user?.role || user.role || '').toUpperCase();

  if (tokenRole === 'TEACHER' || tokenRole === 'ADMIN') {
    const rawTeacher = db.teachers.find((t) => t.user_id === user.id || t.id === req.user?.teacherId);
    if (rawTeacher) {
      teacher = hydrateTeacherWithBranding(db, rawTeacher);
    }
  } else if (tokenRole === 'PARENT') {
    const allowedIds = Array.isArray(req.user?.parentStudentDocIds) && req.user.parentStudentDocIds.length > 0
      ? req.user.parentStudentDocIds
      : req.user?.studentDocId
      ? [req.user.studentDocId]
      : [];
    const matchedChildren = db.students.filter((s) => allowedIds.includes(s.id) && s.is_active !== false);
    const formatChild = (rawStudent: StudentProfile): StudentProfile => {
      const directTeacher = db.teachers.find(
        (t) => t.id === rawStudent.teacher_id || t.academy_id === rawStudent.teacher_id
      );
      const schoolBranding = resolveCanonicalAcademyBranding(db, directTeacher);
      return {
        ...stripStudentSecrets(rawStudent),
        phone: rawStudent.phone || '',
        profile_photo: rawStudent.profile_photo || '',
        academy_name:
          schoolBranding?.academyName ||
          rawStudent.academy_name ||
          directTeacher?.academy_name ||
          directTeacher?.institution ||
          'Academiq Campus',
        academy_code:
          schoolBranding?.academyCode ||
          rawStudent.academy_code ||
          directTeacher?.academy_code ||
          'SCH-0000',
        academy_logo:
          schoolBranding?.academyLogo ||
          rawStudent.academy_logo ||
          directTeacher?.academy_logo ||
          '',
      };
    };
    parentChildren = matchedChildren.map(formatChild);
    student = parentChildren[0];
  } else if (tokenRole === 'STUDENT') {
    const rawStudent = db.students.find((s) => s.user_id === user.id);
    if (rawStudent) {
      const directTeacher = db.teachers.find(
        (t) => t.id === rawStudent.teacher_id || t.academy_id === rawStudent.teacher_id
      );
      const schoolBranding = resolveCanonicalAcademyBranding(db, directTeacher);
      student = {
        ...stripStudentSecrets(rawStudent),
        phone: rawStudent.phone || user.phone || '',
        profile_photo: rawStudent.profile_photo || user.profile_photo || '',
        academy_name:
          schoolBranding?.academyName ||
          rawStudent.academy_name ||
          directTeacher?.academy_name ||
          directTeacher?.institution ||
          'Academiq Campus',
        academy_code:
          schoolBranding?.academyCode ||
          rawStudent.academy_code ||
          directTeacher?.academy_code ||
          'SCH-0000',
        academy_logo:
          schoolBranding?.academyLogo ||
          rawStudent.academy_logo ||
          directTeacher?.academy_logo ||
          '',
      };
    }
  }

  const isAdmin = isSuperAdminEmail(user.email);
  const unreadNotifications = db.notifications.filter(
    (n) => (n.user_id === user.id || (isAdmin && n.user_id === 'super-admin')) && !n.is_read
  ).length;

  let resolvedAcademyId: string | undefined;
  if (teacher) {
    resolvedAcademyId = teacher.academy_id || teacher.id;
  } else if (student) {
    const ownerTeacher = db.teachers.find(
      (t) => t.id === student?.teacher_id || t.academy_id === student?.teacher_id
    );
    resolvedAcademyId = ownerTeacher?.academy_id || student.teacher_id;
  }

  const effectiveSafeUser =
    tokenRole === 'PARENT'
      ? {
          ...safeUser,
          role: 'PARENT' as const,
          name: req.user?.name || student?.parent_name || safeUser.name,
          email: req.user?.email || student?.parent_email || safeUser.email,
        }
      : safeUser;

  res.setHeader('Cache-Control', 'no-store');
  res.json({
    user: effectiveSafeUser,
    teacher,
    student,
    parent_children: parentChildren,
    is_demo: !!req.user?.isDemo,
    must_change_password: tokenRole === 'PARENT' ? false : !!user.must_change_password,
    unreadNotifications,
    enabled_features: getAcademyEnabledFeatures(resolvedAcademyId),
  });
});

// Get Own Account Security & Login Device History
authRouter.get('/security-activity', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  const db = getDB();
  const user = db.users.find((u) => u.id === req.user?.userId);
  if (!user) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }

  const history = (db.login_activities || [])
    .filter((entry) => entry.user_id === user.id)
    .sort((a, b) => new Date(b.logged_in_at).getTime() - new Date(a.logged_in_at).getTime())
    .slice(0, 30);

  res.json({
    user_id: user.id,
    last_login_at: user.last_login_at || history[0]?.logged_in_at || null,
    current_session_id: req.user?.sessionId || history[0]?.id || null,
    session_version: user.session_version || 1,
    history,
  });
});

// Sign Out From All Devices (Bumps session_version + revokes all refresh tokens)
authRouter.post('/logout-all', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  const db = getDB();
  const user = db.users.find((u) => u.id === req.user?.userId);
  if (!user) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }

  const now = new Date().toISOString();
  user.session_version = (user.session_version || 1) + 1;
  user.updated_at = now;

  revokeUserRefreshTokens(user.id);
  (db.login_activities || []).forEach((entry) => {
    if (entry.user_id === user.id && !entry.revoked) {
      entry.revoked = true;
      entry.revoked_at = now;
    }
  });

  clearRefreshCookie(res, req);
  saveDB();

  recordAuditEvent({
    req,
    event: 'AUTH_LOGOUT_ALL',
    actorUserId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    outcome: 'success',
  });

  res.json({
    success: true,
    session_version: user.session_version,
    message: 'All active sessions and devices have been signed out securely.',
  });
});
