import { Pool } from 'pg';
import { decryptAtRest, encryptAtRest, isAtRestEncryptionConfigured } from './security';

const SNAPSHOT_ID = '__academiq_cloud_snapshot_v1__';
const SYSTEM_USER_UID = '__academiq_system__';

/**
 * Least-Privilege PostgreSQL Role Guidance (run as DB admin once in Cloud SQL):
 *   CREATE ROLE academiq_app LOGIN PASSWORD '<strong-random-password>';
 *   GRANT CONNECT ON DATABASE <db_name> TO academiq_app;
 *   GRANT USAGE ON SCHEMA public TO academiq_app;
 *   GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
 *     users, teachers, students, classes, notifications
 *   TO academiq_app;
 *   REVOKE CREATE ON SCHEMA public FROM academiq_app;
 * This server only performs parameterized DML queries and never executes DDL/DCL.
 */

let sqlPool: Pool | null = null;
let cloudSqlVerified = false;

export function hasCloudSqlEnv(): boolean {
  return Boolean(
    process.env.SQL_HOST &&
      process.env.SQL_USER &&
      process.env.SQL_PASSWORD &&
      process.env.SQL_DB_NAME
  );
}

export function isCloudSqlConnected(): boolean {
  return cloudSqlVerified;
}

function getPool(): Pool | null {
  if (!hasCloudSqlEnv()) return null;
  if (!sqlPool) {
    sqlPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 6,
      connectionTimeoutMillis: 8000,
      idleTimeoutMillis: 30000,
      ssl: process.env.SQL_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
    });
    sqlPool.on('error', () => {
      console.warn('[Cloud SQL] Pool connection warning.');
    });
  }
  return sqlPool;
}

export async function loadSnapshotFromCloudSQL(): Promise<{
  data: any | null;
  updatedAt?: string;
}> {
  const pool = getPool();
  if (!pool) return { data: null };

  try {
    const res = await pool.query(
      `SELECT message, created_at FROM notifications WHERE id = $1 LIMIT 1`,
      [SNAPSHOT_ID]
    );
    cloudSqlVerified = true;
    if (!res.rows.length || !res.rows[0]?.message) {
      return { data: null };
    }
    const rawText = decryptAtRest(String(res.rows[0].message));
    const parsed = JSON.parse(rawText);
    return {
      data: parsed,
      updatedAt: res.rows[0].created_at ? new Date(res.rows[0].created_at).toISOString() : undefined,
    };
  } catch {
    console.warn('[Cloud SQL] Snapshot read warning.');
    return { data: null };
  }
}

async function mirrorCoreTables(pool: Pool, snapshot: any): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Mirror users cleanly using parameterized upserts (no password hashes mirrored here)
    const users = Array.isArray(snapshot?.users) ? snapshot.users : [];
    for (const u of users) {
      if (!u?.id || !u?.email) continue;
      await client.query(
        `INSERT INTO users (uid, role, name, email, phone, profile_photo, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (uid) DO UPDATE SET
           role = EXCLUDED.role,
           name = EXCLUDED.name,
           email = EXCLUDED.email,
           phone = EXCLUDED.phone,
           profile_photo = EXCLUDED.profile_photo,
           is_active = EXCLUDED.is_active,
           updated_at = NOW()`,
        [
          String(u.id),
          String(u.role || 'TEACHER'),
          String(u.name || 'User'),
          String(u.email),
          u.phone ? String(u.phone) : null,
          u.profile_photo ? String(u.profile_photo) : null,
          u.is_active !== false,
        ]
      );
    }

    // Mirror teachers cleanly
    const teachers = Array.isArray(snapshot?.teachers) ? snapshot.teachers : [];
    for (const t of teachers) {
      if (!t?.id || !t?.user_id || !t?.email) continue;
      await client.query(
        `INSERT INTO teachers (id, user_uid, teacher_id, name, email, phone, subject, institution, bio, profile_photo, classes_taught)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (user_uid) DO UPDATE SET
           teacher_id = EXCLUDED.teacher_id,
           name = EXCLUDED.name,
           email = EXCLUDED.email,
           phone = EXCLUDED.phone,
           subject = EXCLUDED.subject,
           institution = EXCLUDED.institution,
           bio = EXCLUDED.bio,
           profile_photo = EXCLUDED.profile_photo,
           classes_taught = EXCLUDED.classes_taught`,
        [
          String(t.id),
          String(t.user_id),
          String(t.teacher_id || t.id),
          String(t.name || 'Faculty'),
          String(t.email),
          t.phone ? String(t.phone) : null,
          t.subject ? String(t.subject) : null,
          t.academy_name || t.institution || null,
          t.bio ? String(t.bio) : null,
          t.profile_photo ? String(t.profile_photo) : null,
          JSON.stringify(Array.isArray(t.classes_taught) ? t.classes_taught : []),
        ]
      );
    }

    // Mirror students cleanly
    const students = Array.isArray(snapshot?.students) ? snapshot.students : [];
    for (const s of students) {
      if (!s?.id || !s?.teacher_id || !s?.student_id || !s?.name) continue;
      await client.query(
        `INSERT INTO students (
           id, user_uid, teacher_uid, student_id, name, email, phone, grade, section,
           roll_number, guardian_name, guardian_phone, guardian_email, is_active
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         ON CONFLICT (id) DO UPDATE SET
           user_uid = EXCLUDED.user_uid,
           teacher_uid = EXCLUDED.teacher_uid,
           student_id = EXCLUDED.student_id,
           name = EXCLUDED.name,
           email = EXCLUDED.email,
           phone = EXCLUDED.phone,
           grade = EXCLUDED.grade,
           section = EXCLUDED.section,
           roll_number = EXCLUDED.roll_number,
           guardian_name = EXCLUDED.guardian_name,
           guardian_phone = EXCLUDED.guardian_phone,
           guardian_email = EXCLUDED.guardian_email,
           is_active = EXCLUDED.is_active`,
        [
          String(s.id),
          s.user_id ? String(s.user_id) : null,
          String(s.teacher_id),
          String(s.student_id),
          String(s.name),
          s.email ? String(s.email) : null,
          s.phone ? String(s.phone) : null,
          s.class_name ? String(s.class_name) : null,
          s.section ? String(s.section) : null,
          s.roll_number ? String(s.roll_number) : null,
          s.parent_name ? String(s.parent_name) : null,
          s.parent_phone ? String(s.parent_phone) : null,
          s.parent_email ? String(s.parent_email) : null,
          s.is_active !== false,
        ]
      );
    }

    // Mirror classes cleanly
    const classes = Array.isArray(snapshot?.classes) ? snapshot.classes : [];
    for (const c of classes) {
      if (!c?.id || !c?.teacher_id || !c?.name) continue;
      await client.query(
        `INSERT INTO classes (id, teacher_uid, name, section, subject, batch, academic_year, description)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO UPDATE SET
           teacher_uid = EXCLUDED.teacher_uid,
           name = EXCLUDED.name,
           section = EXCLUDED.section,
           subject = EXCLUDED.subject,
           batch = EXCLUDED.batch,
           academic_year = EXCLUDED.academic_year,
           description = EXCLUDED.description`,
        [
          String(c.id),
          String(c.teacher_id),
          String(c.name),
          c.section ? String(c.section) : null,
          c.subject ? String(c.subject) : null,
          c.batch ? String(c.batch) : null,
          c.academic_year ? String(c.academic_year) : null,
          c.description ? String(c.description) : null,
        ]
      );
    }

    await client.query('COMMIT');
  } catch {
    await client.query('ROLLBACK').catch(() => {});
    console.warn('[Cloud SQL] Core relational mirror warning.');
  } finally {
    client.release();
  }
}

export async function saveSnapshotToCloudSQL(snapshot: any): Promise<boolean> {
  const pool = getPool();
  if (!pool) return false;

  try {
    const rawSerialized = JSON.stringify(snapshot);
    const serialized = isAtRestEncryptionConfigured()
      ? encryptAtRest(rawSerialized)
      : rawSerialized;
    await pool.query(
      `INSERT INTO notifications (id, user_uid, title, message, type, is_read, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (id) DO UPDATE SET
         message = EXCLUDED.message,
         created_at = NOW()`,
      [SNAPSHOT_ID, SYSTEM_USER_UID, 'Academiq Cloud SQL Snapshot', serialized, 'system_snapshot', true]
    );
    cloudSqlVerified = true;
    await mirrorCoreTables(pool, snapshot);
    return true;
  } catch {
    console.warn('[Cloud SQL] Snapshot save warning.');
    return false;
  }
}

// Coalesced background write queue so rapid saveDB() calls never overlap or drop updates
let syncInFlight = false;
let pendingPayload: (() => any) | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

async function drainSyncQueue(): Promise<void> {
  if (syncInFlight || !pendingPayload) return;
  syncInFlight = true;
  try {
    while (pendingPayload) {
      const getter = pendingPayload;
      pendingPayload = null;
      const snapshot = getter();
      await saveSnapshotToCloudSQL(snapshot);
    }
  } finally {
    syncInFlight = false;
  }
}

export function scheduleCloudSqlSync(getSnapshot: () => any): void {
  if (!hasCloudSqlEnv()) return;
  pendingPayload = getSnapshot;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    void drainSyncQueue();
  }, 150);
}
