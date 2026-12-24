import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { LoginActivityEntry, Role, User } from '../src/types';
import { getDB, saveDB } from './db.ts';
import { SchoolFeatureKey, normalizeFeatureKeys } from '../src/utils/featureFlags.ts';
import {
  isHttpsRequest,
  parseCookies,
  recordAuditEvent,
  RefreshTokenRecord,
  sha256TokenHash,
} from './security.ts';

// Keep JWT signing key strictly in process environment (fallback to ephemeral random 32-byte key in dev/preview)
const rawEnvJwtSecret = (process.env.JWT_SECRET || '').trim();
if (process.env.NODE_ENV === 'production' && rawEnvJwtSecret.length < 32) {
  console.warn(
    '[Security] JWT_SECRET is missing or shorter than 32 characters in production. Using a generated ephemeral key; sessions will reset on restart.'
  );
}
const JWT_SECRET =
  rawEnvJwtSecret.length >= 32
    ? rawEnvJwtSecret
    : crypto.randomBytes(32).toString('hex');

const JWT_ISSUER = 'academiq-education-suite';
const JWT_AUDIENCE = 'academiq-app';
const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const REFRESH_COOKIE_NAME = 'academiq_rt';

const BCRYPT_ROUNDS = 12;

export interface TokenPayload {
  userId: string;
  role: Role;
  teacherId?: string;
  studentId?: string;
  studentDocId?: string;
  parentStudentDocIds?: string[];
  isDemo?: boolean;
  email: string;
  name: string;
  sessionVersion?: number;
  sessionId?: string;
  jti?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
}

export function generateToken(payload: TokenPayload): string {
  const cleanPayload: TokenPayload = {
    userId: payload.userId,
    role: payload.role,
    teacherId: payload.teacherId,
    studentId: payload.studentId,
    studentDocId: payload.studentDocId,
    parentStudentDocIds: payload.parentStudentDocIds,
    isDemo: payload.isDemo,
    email: payload.email,
    name: payload.name,
    sessionVersion: payload.sessionVersion ?? 1,
    sessionId: payload.sessionId || `sess-${crypto.randomUUID()}`,
    jti: crypto.randomUUID(),
  };
  return jwt.sign(cleanPayload, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: ACCESS_TOKEN_TTL,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

export function verifyAccessToken(token: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }) as TokenPayload;
    if (!decoded || typeof decoded.userId !== 'string' || !decoded.userId) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function hashPassword(plainText: string): string {
  const salt = bcrypt.genSaltSync(BCRYPT_ROUNDS);
  return bcrypt.hashSync(plainText, salt);
}

export function verifyPassword(plainText: string, hash: string): boolean {
  if (typeof plainText !== 'string' || typeof hash !== 'string' || !hash) return false;
  if (plainText.length > 72) return false;
  try {
    return bcrypt.compareSync(plainText, hash);
  } catch {
    return false;
  }
}

export function generateSecureTempPassword(length = 10): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$%';
  const all = upper + lower + digits + symbols;
  const pick = (pool: string) => pool[crypto.randomInt(0, pool.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < Math.max(8, length)) {
    chars.push(pick(all));
  }
  // Fisher-Yates shuffle using CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

// ─── Refresh Token Rotation & Revocation Store ──────────────────────────────
export function issueRefreshToken(
  payload: TokenPayload,
  options?: { familyId?: string }
): { rawToken: string; record: RefreshTokenRecord } {
  const db = getDB();
  if (!Array.isArray(db.refresh_tokens)) {
    db.refresh_tokens = [];
  }

  const rawToken = crypto.randomBytes(48).toString('base64url');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_MS);

  const record: RefreshTokenRecord = {
    id: `rt_${crypto.randomUUID()}`,
    family_id: options?.familyId || `fam_${crypto.randomUUID()}`,
    token_hash: sha256TokenHash(rawToken),
    user_id: payload.userId,
    role: payload.role,
    teacher_id: payload.teacherId,
    student_id: payload.studentId,
    student_doc_id: payload.studentDocId,
    parent_student_doc_ids: payload.parentStudentDocIds,
    is_demo: payload.isDemo,
    email: payload.email,
    name: payload.name,
    session_id: payload.sessionId || `sess-${crypto.randomUUID()}`,
    session_version: payload.sessionVersion ?? 1,
    expires_at: expiresAt.toISOString(),
    revoked: false,
    created_at: now.toISOString(),
  };

  db.refresh_tokens.unshift(record);

  // Prune expired or excessive refresh tokens (keep latest 3000 records)
  const cutoffMs = now.getTime() - 24 * 60 * 60 * 1000;
  if (db.refresh_tokens.length > 3000) {
    db.refresh_tokens = db.refresh_tokens
      .filter((r) => new Date(r.expires_at).getTime() > cutoffMs)
      .slice(0, 3000);
  }

  return { rawToken, record };
}

export function setRefreshCookie(res: Response, rawToken: string, req: Request): void {
  const secure = isHttpsRequest(req);
  const maxAgeSec = Math.floor(REFRESH_TOKEN_TTL_MS / 1000);
  const parts = [
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/api/auth',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
  ];
  if (secure) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearRefreshCookie(res: Response, req: Request): void {
  const secure = isHttpsRequest(req);
  const parts = [
    `${REFRESH_COOKIE_NAME}=`,
    'Path=/api/auth',
    'Max-Age=0',
    'HttpOnly',
  ];
  if (secure) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function getRefreshTokenFromRequest(req: Request): string | null {
  const cookies = parseCookies(req.headers.cookie);
  const fromCookie = cookies[REFRESH_COOKIE_NAME];
  if (fromCookie && fromCookie.length >= 20 && fromCookie.length <= 256) {
    return fromCookie;
  }
  return null;
}

export function revokeUserRefreshTokens(userId: string): void {
  const db = getDB();
  if (!Array.isArray(db.refresh_tokens)) return;
  const now = new Date().toISOString();
  for (const rt of db.refresh_tokens) {
    if (rt.user_id === userId && !rt.revoked) {
      rt.revoked = true;
      rt.revoked_at = now;
    }
  }
}

export function revokeRefreshFamily(familyId: string): void {
  const db = getDB();
  if (!Array.isArray(db.refresh_tokens)) return;
  const now = new Date().toISOString();
  for (const rt of db.refresh_tokens) {
    if (rt.family_id === familyId && !rt.revoked) {
      rt.revoked = true;
      rt.revoked_at = now;
    }
  }
}

export function revokeRefreshTokenByRaw(rawToken: string | null): void {
  if (!rawToken) return;
  const db = getDB();
  if (!Array.isArray(db.refresh_tokens)) return;
  const tokenHash = sha256TokenHash(rawToken);
  const found = db.refresh_tokens.find((r) => r.token_hash === tokenHash);
  if (found) {
    revokeRefreshFamily(found.family_id);
  }
}

export function rotateRefreshToken(
  req: Request,
  rawToken: string
):
  | { ok: true; accessToken: string; newRefreshToken: string; payload: TokenPayload }
  | { ok: false; error: string; reused?: boolean } {
  const db = getDB();
  if (!Array.isArray(db.refresh_tokens)) {
    return { ok: false, error: 'Invalid refresh session.' };
  }

  const tokenHash = sha256TokenHash(rawToken);
  const existing = db.refresh_tokens.find((r) => r.token_hash === tokenHash);
  if (!existing) {
    return { ok: false, error: 'Invalid or expired refresh session.' };
  }

  // Reuse detection: replaying an already-rotated/revoked refresh token revokes the entire family!
  if (existing.revoked) {
    revokeRefreshFamily(existing.family_id);
    saveDB();
    recordAuditEvent({
      req,
      event: 'AUTH_REFRESH_REUSE_DETECTED',
      severity: 'critical',
      actorUserId: existing.user_id,
      actorEmail: existing.email,
      actorRole: existing.role,
      outcome: 'blocked',
      details: { family_id: existing.family_id, token_id: existing.id },
    });
    return { ok: false, error: 'Refresh session revoked for security. Please sign in again.', reused: true };
  }

  if (new Date(existing.expires_at).getTime() <= Date.now()) {
    existing.revoked = true;
    existing.revoked_at = new Date().toISOString();
    saveDB();
    return { ok: false, error: 'Session expired. Please sign in again.' };
  }

  const dbUser = db.users.find((u) => u.id === existing.user_id);
  if (!dbUser) {
    revokeRefreshFamily(existing.family_id);
    saveDB();
    return { ok: false, error: 'Account no longer exists.' };
  }

  const activeSessionVersion = dbUser.session_version || 1;
  if (existing.session_version !== activeSessionVersion) {
    revokeRefreshFamily(existing.family_id);
    saveDB();
    return { ok: false, error: 'This session was signed out from another device. Please sign in again.' };
  }

  const isAdminOwner = isSuperAdminEmail(dbUser.email);
  if (!isAdminOwner && !dbUser.is_active) {
    revokeRefreshFamily(existing.family_id);
    saveDB();
    return { ok: false, error: 'Your account has been deactivated.' };
  }

  // Rotate: mark old token revoked, issue fresh token in the same family
  const newPayload: TokenPayload = {
    userId: dbUser.id,
    role: existing.role as Role,
    teacherId: existing.teacher_id,
    studentId: existing.student_id,
    studentDocId: existing.student_doc_id,
    parentStudentDocIds: existing.parent_student_doc_ids,
    isDemo: existing.is_demo,
    email: existing.email,
    name: existing.name,
    sessionVersion: activeSessionVersion,
    sessionId: existing.session_id,
  };

  const { rawToken: newRaw, record: newRec } = issueRefreshToken(newPayload, {
    familyId: existing.family_id,
  });
  existing.revoked = true;
  existing.revoked_at = new Date().toISOString();
  existing.replaced_by = newRec.id;

  const accessToken = generateToken(newPayload);
  saveDB();

  recordAuditEvent({
    req,
    event: 'AUTH_REFRESH_ROTATED',
    severity: 'info',
    actorUserId: dbUser.id,
    actorEmail: dbUser.email,
    actorRole: existing.role,
    outcome: 'success',
    details: { family_id: existing.family_id },
  });

  return { ok: true, accessToken, newRefreshToken: newRaw, payload: newPayload };
}

export function validateAuthenticatedToken(token: string):
  | { ok: true; payload: TokenPayload }
  | { ok: false; status: number; error: string } {
  const decoded = verifyAccessToken(token);
  if (!decoded) {
    return { ok: false, status: 401, error: 'Invalid or expired token.' };
  }

  const db = getDB();
  const dbUser = db.users.find((u) => u.id === decoded.userId);
  if (!dbUser) {
    return { ok: false, status: 401, error: 'Account no longer exists. Please sign up or log in again.' };
  }

  const activeSessionVersion = dbUser.session_version || 1;
  const tokenSessionVersion = decoded.sessionVersion ?? 1;
  if (tokenSessionVersion !== activeSessionVersion) {
    return {
      ok: false,
      status: 401,
      error: 'This session was signed out from another device. Please sign in again.',
    };
  }

  const isAdminOwner = isSuperAdminEmail(decoded.email);
  if (!isAdminOwner) {
    if (!dbUser.is_active) {
      return {
        ok: false,
        status: 403,
        error: 'Your account has been deactivated. Please contact administration.',
      };
    }
    if (decoded.role?.toUpperCase() === 'TEACHER') {
      const teacherRec = db.teachers.find(
        (t) => t.id === decoded.teacherId || t.user_id === decoded.userId
      );
      const academyId = teacherRec?.academy_id || teacherRec?.id;
      if (academyId && Array.isArray(db.suspended_academies) && db.suspended_academies.includes(academyId)) {
        return { ok: false, status: 403, error: 'This institution account is currently deactivated.' };
      }
    } else if (decoded.role?.toUpperCase() === 'STUDENT' || decoded.role?.toUpperCase() === 'PARENT') {
      const stuRec = db.students.find(
        (s) => s.id === decoded.studentDocId || s.user_id === decoded.userId
      );
      if (stuRec && !stuRec.is_active) {
        return { ok: false, status: 403, error: 'This student account is currently deactivated.' };
      }
      if (stuRec) {
        const ownerTeacher = db.teachers.find(
          (t) => t.id === stuRec.teacher_id || t.academy_id === stuRec.teacher_id
        );
        const academyId = ownerTeacher?.academy_id || stuRec.teacher_id;
        if (academyId && Array.isArray(db.suspended_academies) && db.suspended_academies.includes(academyId)) {
          return { ok: false, status: 403, error: 'Your institution is currently deactivated.' };
        }
      }
    }
  }

  return { ok: true, payload: decoded };
}

export async function authenticateToken(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7).trim() : null;

  if (!token) {
    res.status(401).json({ error: 'Authentication required. No token provided.' });
    return;
  }

  const check = validateAuthenticatedToken(token);
  if (check.ok === false) {
    const failed = check as { ok: false; status: number; error: string };
    res.status(failed.status).json({ error: failed.error });
    return;
  }

  req.user = check.payload;
  next();
}

const DEFAULT_SUPER_ADMIN_EMAILS = ['alokkumar02012@gmail.com', 'rina09864@gmail.com'];

function resolveSuperAdminEmails(): string[] {
  const raw = `${process.env.SUPER_ADMIN_EMAILS || ''},${process.env.SUPER_ADMIN_EMAIL || ''}`;
  const parsed = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_SUPER_ADMIN_EMAILS, ...parsed]));
}

export const SUPER_ADMIN_EMAILS = resolveSuperAdminEmails();
export const SUPER_ADMIN_EMAIL =
  (process.env.SUPER_ADMIN_EMAIL || DEFAULT_SUPER_ADMIN_EMAILS[0]).trim().toLowerCase();

export function isSuperAdminEmail(email?: string | null): boolean {
  if (typeof email !== 'string') return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return resolveSuperAdminEmails().includes(normalized);
}

export function requireSuperAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.isDemo) {
    recordAuditEvent({
      req,
      event: 'ACCESS_DENIED',
      severity: 'warn',
      outcome: 'blocked',
      details: { required_role: 'SUPER_ADMIN', reason: 'demo_account' },
    });
    res.status(403).json({ error: 'Demo accounts cannot access the Admin Control Center.' });
    return;
  }
  const db = getDB();
  const dbUser = db.users.find((u) => u.id === req.user?.userId);
  const authorized = isSuperAdminEmail(req.user.email) || isSuperAdminEmail(dbUser?.email);
  if (!authorized) {
    recordAuditEvent({
      req,
      event: 'ACCESS_DENIED',
      severity: 'warn',
      outcome: 'blocked',
      details: { required_role: 'SUPER_ADMIN', actor_email: req.user.email || 'unknown' },
    });
    res.status(403).json({
      error: 'Access denied. Please sign in with the authorized owner account to open the Admin Control Center.',
    });
    return;
  }
  next();
}

export function requireTeacher(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const role = req.user.role?.toUpperCase();
  if (role !== 'TEACHER' && role !== 'ADMIN') {
    recordAuditEvent({
      req,
      event: 'ACCESS_DENIED',
      severity: 'warn',
      outcome: 'blocked',
      details: { required_role: 'TEACHER' },
    });
    res.status(403).json({
      error: 'Access denied. This action requires Teacher administrative privileges.',
    });
    return;
  }

  next();
}

export function requireStudent(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const role = req.user.role?.toUpperCase();
  if (role !== 'STUDENT') {
    recordAuditEvent({
      req,
      event: 'ACCESS_DENIED',
      severity: 'warn',
      outcome: 'blocked',
      details: { required_role: 'STUDENT' },
    });
    res.status(403).json({
      error: 'Access denied. This section is strictly for enrolled student accounts.',
    });
    return;
  }

  next();
}

export function requireParent(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const role = req.user.role?.toUpperCase();
  if (role !== 'PARENT') {
    recordAuditEvent({
      req,
      event: 'ACCESS_DENIED',
      severity: 'warn',
      outcome: 'blocked',
      details: { required_role: 'PARENT' },
    });
    res.status(403).json({
      error: 'Access denied. This portal is strictly for authenticated Parent / Guardian accounts.',
    });
    return;
  }

  next();
}

export function getAcademyEnabledFeatures(academyId?: string | null): SchoolFeatureKey[] {
  if (!academyId) return [];
  const db = getDB();
  const map = db.academy_features || {};
  return normalizeFeatureKeys(map[academyId]);
}

export function academyHasFeature(academyId: string | undefined | null, feature: SchoolFeatureKey): boolean {
  if (!academyId) return false;
  return getAcademyEnabledFeatures(academyId).includes(feature);
}

export function resolveRequestAcademyId(req: AuthenticatedRequest): string | null {
  if (!req.user) return null;
  const db = getDB();
  const role = (req.user.role || '').toUpperCase();
  if (role === 'TEACHER' || role === 'ADMIN') {
    const teacher = db.teachers.find(
      (t) => t.user_id === req.user?.userId || (req.user?.teacherId && t.id === req.user.teacherId)
    );
    return teacher ? teacher.academy_id || teacher.id : null;
  }
  const student = db.students.find(
    (s) =>
      s.user_id === req.user?.userId ||
      (req.user?.studentId && s.student_id === req.user.studentId) ||
      (req.user?.studentDocId && s.id === req.user.studentDocId)
  );
  if (!student) return null;
  const ownerTeacher = db.teachers.find(
    (t) => t.id === student.teacher_id || t.academy_id === student.teacher_id
  );
  return ownerTeacher?.academy_id || student.teacher_id || null;
}

export function parseUserAgentSummary(req: Request): {
  device_label: string;
  browser: string;
  os: string;
  device_type: 'Mobile' | 'Tablet' | 'Desktop';
  ip_address: string;
} {
  const ua = String(req.headers['user-agent'] || '');
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const rawIp = forwarded || req.ip || req.socket?.remoteAddress || 'Local Network';
  const ip_address = rawIp.replace(/^::ffff:/, '');

  let os = 'Unknown OS';
  if (/android/i.test(ua)) os = 'Android';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/mac os x|macintosh/i.test(ua)) os = 'macOS';
  else if (/cros/i.test(ua)) os = 'ChromeOS';
  else if (/linux/i.test(ua)) os = 'Linux';
  else if (/node|curl|postman|playwright/i.test(ua)) os = 'Automated Client';

  let browser = 'Web Browser';
  if (/edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/opr\//i.test(ua) || /opera/i.test(ua)) browser = 'Opera';
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua)) browser = 'Safari';
  else if (/node|fetch/i.test(ua)) browser = 'API Client';

  const device_type: 'Mobile' | 'Tablet' | 'Desktop' = /ipad|tablet/i.test(ua)
    ? 'Tablet'
    : /mobile|iphone|android/i.test(ua)
    ? 'Mobile'
    : 'Desktop';

  const device_label = `${os} • ${browser} (${device_type})`;
  return { device_label, browser, os, device_type, ip_address };
}

export function recordUserLoginActivity(
  req: Request,
  user: User,
  params: {
    loginId?: string;
    academyId?: string;
    academyName?: string;
    authMethod?: 'password' | 'signup';
  }
): LoginActivityEntry {
  const db = getDB();
  if (!Array.isArray(db.login_activities)) {
    db.login_activities = [];
  }
  const now = new Date().toISOString();
  const uaInfo = parseUserAgentSummary(req);
  user.session_version = user.session_version || 1;
  user.last_login_at = now;

  const upperRole = (user.role || '').toUpperCase();
  const resolvedRole: 'TEACHER' | 'STUDENT' | 'ADMIN' = isSuperAdminEmail(user.email)
    ? 'ADMIN'
    : upperRole === 'TEACHER'
    ? 'TEACHER'
    : 'STUDENT';

  // Cryptographically random session ID regenerated on every login
  const entry: LoginActivityEntry = {
    id: `sess-${crypto.randomUUID()}`,
    user_id: user.id,
    role: resolvedRole,
    user_name: user.name,
    user_email: user.email,
    login_id: params.loginId,
    academy_id: params.academyId,
    academy_name: params.academyName,
    device_label: uaInfo.device_label,
    browser: uaInfo.browser,
    os: uaInfo.os,
    device_type: uaInfo.device_type,
    ip_address: uaInfo.ip_address,
    auth_method: params.authMethod || 'password',
    session_version: user.session_version,
    revoked: false,
    logged_in_at: now,
  };

  db.login_activities.unshift(entry);
  if (db.login_activities.length > 2500) {
    db.login_activities = db.login_activities.slice(0, 2500);
  }
  return entry;
}

export function requireAcademyFeature(feature: SchoolFeatureKey) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const academyId = resolveRequestAcademyId(req);
    if (!academyId || !academyHasFeature(academyId, feature)) {
      res.status(403).json({
        error: 'This module is not enabled for your school. Please contact platform administration.',
      });
      return;
    }
    next();
  };
}
