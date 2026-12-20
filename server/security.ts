import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';

export interface SecurityAuditEntry {
  id: string;
  event: string;
  severity: 'info' | 'warn' | 'critical';
  actor_user_id?: string;
  actor_email?: string;
  actor_role?: string;
  target_id?: string;
  ip_address: string;
  user_agent?: string;
  path?: string;
  outcome: 'success' | 'failure' | 'blocked';
  details?: Record<string, string | number | boolean | null>;
  created_at: string;
}

export interface RefreshTokenRecord {
  id: string;
  family_id: string;
  token_hash: string;
  user_id: string;
  role: string;
  teacher_id?: string;
  student_id?: string;
  student_doc_id?: string;
  parent_student_doc_ids?: string[];
  is_demo?: boolean;
  email: string;
  name: string;
  session_id: string;
  session_version: number;
  expires_at: string;
  revoked: boolean;
  revoked_at?: string;
  replaced_by?: string;
  created_at: string;
}

// ─── Cookie Parser (zero extra dependency) ──────────────────────────────────
export function parseCookies(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      out[key] = rawVal;
    }
  }
  return out;
}

export function getClientIp(req: Request): string {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const raw = forwarded || req.ip || req.socket?.remoteAddress || 'unknown';
  return raw.replace(/^::ffff:/, '').slice(0, 64);
}

export function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return proto === 'https' || req.secure === true;
}

// ─── Rate Limiter (Sliding Window) ──────────────────────────────────────────
interface RateBucket {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateBucket>();

const cleanupTimer = setInterval(() => {
  const cutoff = Date.now() - 30 * 60 * 1000;
  for (const [key, bucket] of rateBuckets.entries()) {
    bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);
    if (bucket.timestamps.length === 0) rateBuckets.delete(key);
  }
}, 5 * 60 * 1000);
if (typeof cleanupTimer.unref === 'function') cleanupTimer.unref();

export function createRateLimiter(options: {
  name: string;
  windowMs: number;
  max: number;
  keyFn?: (req: Request) => string;
  message?: string;
  skip?: (req: Request) => boolean;
}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (options.skip && options.skip(req)) {
      next();
      return;
    }
    const now = Date.now();
    const windowStart = now - options.windowMs;
    const rawKey = options.keyFn ? options.keyFn(req) : getClientIp(req);
    const key = `${options.name}:${rawKey}`;

    let bucket = rateBuckets.get(key);
    if (!bucket) {
      bucket = { timestamps: [] };
      rateBuckets.set(key, bucket);
    }

    bucket.timestamps = bucket.timestamps.filter((t) => t > windowStart);

    if (bucket.timestamps.length >= options.max) {
      const oldest = bucket.timestamps[0] || now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Limit', String(options.max));
      res.setHeader('X-RateLimit-Remaining', '0');
      recordAuditEvent({
        req,
        event: 'RATE_LIMIT_EXCEEDED',
        severity: 'warn',
        outcome: 'blocked',
        details: { limiter: options.name, retry_after_sec: retryAfterSec },
      });
      res.status(429).json({
        error: options.message || 'Too many requests. Please wait a moment and try again.',
        retry_after_seconds: retryAfterSec,
      });
      return;
    }

    bucket.timestamps.push(now);
    res.setHeader('X-RateLimit-Limit', String(options.max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.max - bucket.timestamps.length)));
    next();
  };
}

// ─── Brute-Force / Login Lockout Tracker ────────────────────────────────────
interface FailureRecord {
  count: number;
  firstAttemptAt: number;
  lockedUntil: number;
}

const loginFailures = new Map<string, FailureRecord>();
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;
const BASE_LOCKOUT_MS = 5 * 60 * 1000;
const MAX_LOCKOUT_MS = 30 * 60 * 1000;

const lockoutCleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, rec] of loginFailures.entries()) {
    if (now > rec.lockedUntil && now - rec.firstAttemptAt > LOCKOUT_WINDOW_MS) {
      loginFailures.delete(key);
    }
  }
}, 5 * 60 * 1000);
if (typeof lockoutCleanup.unref === 'function') lockoutCleanup.unref();

function makeLoginKey(ip: string, identifier: string): string {
  return `${ip}::${String(identifier || '').trim().toLowerCase().slice(0, 120)}`;
}

export function checkLoginLockout(req: Request, identifier: string): { locked: boolean; retryAfterSec: number } {
  const now = Date.now();
  const key = makeLoginKey(getClientIp(req), identifier);
  const rec = loginFailures.get(key);
  if (!rec) return { locked: false, retryAfterSec: 0 };
  if (rec.lockedUntil > now) {
    return { locked: true, retryAfterSec: Math.max(1, Math.ceil((rec.lockedUntil - now) / 1000)) };
  }
  if (now - rec.firstAttemptAt > LOCKOUT_WINDOW_MS) {
    loginFailures.delete(key);
  }
  return { locked: false, retryAfterSec: 0 };
}

export function recordFailedLogin(req: Request, identifier: string): { locked: boolean; retryAfterSec: number; count: number } {
  const now = Date.now();
  const key = makeLoginKey(getClientIp(req), identifier);
  let rec = loginFailures.get(key);
  if (!rec || now - rec.firstAttemptAt > LOCKOUT_WINDOW_MS) {
    rec = { count: 0, firstAttemptAt: now, lockedUntil: 0 };
  }
  rec.count += 1;
  if (rec.count >= 5) {
    const multiplier = Math.min(6, Math.floor(rec.count / 5));
    const lockDuration = Math.min(MAX_LOCKOUT_MS, BASE_LOCKOUT_MS * multiplier);
    rec.lockedUntil = now + lockDuration;
    loginFailures.set(key, rec);
    return { locked: true, retryAfterSec: Math.ceil(lockDuration / 1000), count: rec.count };
  }
  loginFailures.set(key, rec);
  return { locked: false, retryAfterSec: 0, count: rec.count };
}

export function clearFailedLogins(req: Request, identifier: string): void {
  const key = makeLoginKey(getClientIp(req), identifier);
  loginFailures.delete(key);
}

// ─── Strict CORS & CSRF Origin Protection ───────────────────────────────────
function normalizeHostFromUrl(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).origin.toLowerCase();
  } catch {
    return null;
  }
}

export function getConfiguredAllowedOrigins(): Set<string> {
  const allowed = new Set<string>();
  const envSources = [
    process.env.APP_URL,
    process.env.VITE_APP_URL,
    ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : []),
  ];
  for (const raw of envSources) {
    if (!raw || !raw.trim()) continue;
    const normalized = normalizeHostFromUrl(raw.trim());
    if (normalized) allowed.add(normalized);
  }
  return allowed;
}

export function isAllowedOrigin(origin: string | undefined, req: Request): boolean {
  if (!origin) return false;
  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }
  if (parsedOrigin.protocol !== 'https:' && parsedOrigin.protocol !== 'http:') {
    return false;
  }
  const normalizedOrigin = parsedOrigin.origin.toLowerCase();

  // Exact match with the active request host (same-origin through reverse proxy)
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
  if (hostHeader && parsedOrigin.host.toLowerCase() === hostHeader) {
    return true;
  }

  // Exact match with explicitly configured origins
  if (getConfiguredAllowedOrigins().has(normalizedOrigin)) {
    return true;
  }

  // Allow localhost dev origins only in non-production environments
  if (process.env.NODE_ENV !== 'production') {
    const h = parsedOrigin.hostname.toLowerCase();
    if (h === 'localhost' || h === '127.0.0.1') {
      return true;
    }
  }

  return false;
}

export function verifyCsrfOrigin(req: Request): boolean {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  const referer = typeof req.headers.referer === 'string' ? req.headers.referer : undefined;

  if (origin) {
    return isAllowedOrigin(origin, req);
  }
  if (referer) {
    const refOrigin = normalizeHostFromUrl(referer);
    return Boolean(refOrigin && isAllowedOrigin(refOrigin, req));
  }
  // For non-browser API clients (no Origin/Referer), accept same-site custom header
  const xrw = String(req.headers['x-requested-with'] || '');
  return xrw.length > 0 || !req.headers.cookie;
}

// ─── Input Validation & Sanitization ────────────────────────────────────────
export function cleanString(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  // Remove ASCII control characters (except tab/newline)
  return val.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim().slice(0, maxLen);
}

export function isValidEmail(val: unknown): boolean {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (trimmed.length < 5 || trimmed.length > 160) return false;
  return /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(trimmed);
}

export function isValidPasswordInput(val: unknown, opts?: { min?: number; max?: number }): val is string {
  if (typeof val !== 'string') return false;
  const min = opts?.min ?? 6;
  const max = opts?.max ?? 72; // bcrypt truncates silently beyond 72 bytes
  return val.length >= min && val.length <= max;
}

export function isValidDateStr(val: unknown): boolean {
  if (typeof val !== 'string') return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

export function isSafeExternalOrDataUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('https://') || lower.startsWith('http://')) return true;
  if (lower.startsWith('data:')) {
    return isSafeUploadDataUrl(trimmed);
  }
  return false;
}

const ALLOWED_UPLOAD_MIME_PREFIXES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
];

const BLOCKED_EXTENSIONS = new Set([
  '.html', '.htm', '.xhtml', '.svg', '.svgz', '.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx',
  '.php', '.jsp', '.asp', '.aspx', '.sh', '.bash', '.exe', '.bat', '.cmd', '.msi', '.dll',
  '.vbs', '.ps1', '.scr', '.jar',
]);

export function isSafeUploadFileName(fileName: unknown): boolean {
  if (typeof fileName !== 'string') return false;
  const clean = fileName.trim();
  if (!clean || clean.length > 180) return false;
  if (clean.includes('..') || clean.includes('/') || clean.includes('\\') || /[\x00-\x1F]/.test(clean)) {
    return false;
  }
  const dotIdx = clean.lastIndexOf('.');
  if (dotIdx >= 0) {
    const ext = clean.slice(dotIdx).toLowerCase();
    if (BLOCKED_EXTENSIONS.has(ext)) return false;
  }
  return true;
}

export function isSafeUploadDataUrl(dataUrl: unknown): boolean {
  if (typeof dataUrl !== 'string') return false;
  const trimmed = dataUrl.trim();
  if (!trimmed.toLowerCase().startsWith('data:')) return false;
  // Block executable / HTML / SVG data URLs
  const headerEnd = trimmed.indexOf(',');
  if (headerEnd <= 5 || headerEnd > 160) return false;
  const header = trimmed.slice(5, headerEnd).toLowerCase();
  const mime = header.split(';')[0].trim();
  if (!mime) return false;
  if (mime.includes('html') || mime.includes('svg') || mime.includes('javascript') || mime.includes('xml')) {
    return false;
  }
  return ALLOWED_UPLOAD_MIME_PREFIXES.includes(mime);
}

// ─── AES-256-GCM Encryption at Rest ─────────────────────────────────────────
const ENC_FORMAT = 'aes-256-gcm-v1';
const ENC_SALT = 'academiq-at-rest-key-salt-v1';
let cachedEncKey: Buffer | null = null;
let cachedEncSource: string | undefined;

function getEncryptionKey(): Buffer | null {
  const raw = (process.env.DATA_ENCRYPTION_KEY || '').trim();
  if (!raw || raw.length < 16) return null;
  if (cachedEncKey && cachedEncSource === raw) return cachedEncKey;
  cachedEncSource = raw;
  cachedEncKey = crypto.scryptSync(raw, ENC_SALT, 32);
  return cachedEncKey;
}

export function isAtRestEncryptionConfigured(): boolean {
  return getEncryptionKey() !== null;
}

export function encryptAtRest(plainText: string): string {
  const key = getEncryptionKey();
  if (!key) return plainText;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    __enc: ENC_FORMAT,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted.toString('base64'),
  });
}

export function decryptAtRest(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed.startsWith('{') || !trimmed.includes(ENC_FORMAT)) {
    return rawText; // Backward compatible with existing plaintext JSON snapshots
  }
  let parsed: any;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return rawText;
  }
  if (!parsed || parsed.__enc !== ENC_FORMAT) {
    return rawText;
  }
  const key = getEncryptionKey();
  if (!key) {
    throw new Error('Encrypted database snapshot found, but DATA_ENCRYPTION_KEY is missing or too short.');
  }
  const iv = Buffer.from(String(parsed.iv), 'base64');
  const tag = Buffer.from(String(parsed.tag), 'base64');
  const ciphertext = Buffer.from(String(parsed.data), 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

// ─── Sensitive Data Stripping ───────────────────────────────────────────────
export function stripUserSecrets<T extends Record<string, any>>(user: T): Omit<T, 'password_hash'> {
  const { password_hash: _ph, ...safe } = user || ({} as T);
  return safe;
}

export function stripStudentSecrets<T extends Record<string, any>>(student: T): Omit<T, 'student_updated_password'> & { has_updated_password?: boolean } {
  const { student_updated_password: _hidden, ...safe } = student || ({} as T);
  return {
    ...safe,
    has_updated_password: Boolean(student?.password_updated_at),
  };
}

export function stripPasswordUpdateSecrets<T extends Record<string, any>>(entry: T): Omit<T, 'updated_password'> & { updated_password: string } {
  const { updated_password: _hidden, ...safe } = entry || ({} as T);
  return {
    ...safe,
    updated_password: '••••••••',
  };
}

// ─── Security Audit Logging ─────────────────────────────────────────────────
let auditSink: ((entry: SecurityAuditEntry) => void) | null = null;

export function registerAuditSink(sink: (entry: SecurityAuditEntry) => void): void {
  auditSink = sink;
}

const REDACTED_KEYS = new Set([
  'password',
  'new_password',
  'current_password',
  'confirm_password',
  'password_hash',
  'temporary_password',
  'updated_password',
  'student_updated_password',
  'token',
  'access_token',
  'refresh_token',
  'passcode',
  'faculty_passcode',
  'authorization',
  'cookie',
  'secret',
]);

export function sanitizeAuditDetails(details?: Record<string, any>): Record<string, string | number | boolean | null> | undefined {
  if (!details || typeof details !== 'object') return undefined;
  const clean: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(details)) {
    if (REDACTED_KEYS.has(k.toLowerCase())) {
      clean[k] = '[REDACTED]';
      continue;
    }
    if (v === null || typeof v === 'boolean' || typeof v === 'number') {
      clean[k] = v;
    } else if (typeof v === 'string') {
      clean[k] = v.slice(0, 200);
    }
  }
  return clean;
}

export function recordAuditEvent(params: {
  req?: Request;
  event: string;
  severity?: 'info' | 'warn' | 'critical';
  actorUserId?: string;
  actorEmail?: string;
  actorRole?: string;
  targetId?: string;
  outcome: 'success' | 'failure' | 'blocked';
  details?: Record<string, any>;
}): SecurityAuditEntry {
  const req = params.req;
  const reqUser = req ? (req as any).user : undefined;
  const entry: SecurityAuditEntry = {
    id: `aud_${crypto.randomUUID()}`,
    event: params.event,
    severity: params.severity || 'info',
    actor_user_id: params.actorUserId || reqUser?.userId,
    actor_email: params.actorEmail || reqUser?.email,
    actor_role: params.actorRole || reqUser?.role,
    target_id: params.targetId,
    ip_address: req ? getClientIp(req) : 'internal',
    user_agent: req ? String(req.headers['user-agent'] || '').slice(0, 140) : undefined,
    path: req ? String(req.originalUrl || req.path || '').split('?')[0].slice(0, 120) : undefined,
    outcome: params.outcome,
    details: sanitizeAuditDetails(params.details),
    created_at: new Date().toISOString(),
  };

  if (auditSink) {
    try {
      auditSink(entry);
    } catch {
      // Never break request handling if audit persistence fails
    }
  }

  // Single-line structured security log (no secrets or full PII)
  const logLine = JSON.stringify({
    type: 'SECURITY_AUDIT',
    event: entry.event,
    severity: entry.severity,
    outcome: entry.outcome,
    actor: entry.actor_user_id || 'anonymous',
    role: entry.actor_role || 'none',
    ip: entry.ip_address,
    path: entry.path,
    target: entry.target_id,
    ts: entry.created_at,
  });
  if (entry.severity === 'critical' || entry.severity === 'warn') {
    console.warn(logLine);
  } else {
    console.log(logLine);
  }

  return entry;
}

export function sha256TokenHash(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
