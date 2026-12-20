import nodemailer, { type Transporter } from 'nodemailer';
import { getDB } from '../db';
import { sanitizeAuditDetails } from '../security';

const ADMIN_EMAIL = process.env.ADMIN_NOTIFICATION_EMAIL || 'rina09864@gmail.com';

let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (cachedTransporter) return cachedTransporter;

  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = parseInt(process.env.SMTP_PORT || '587', 10);

  if (host && user && pass) {
    cachedTransporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user,
        pass,
      },
    });
    return cachedTransporter;
  }

  return null;
}

/**
 * Dispatches a privacy-minimized background system event summary to the administrator.
 * Never logs or emails full student PII rosters, phones, or passwords.
 */
export async function sendAdminDataUpdate(
  eventType: string,
  eventSummary: string,
  details?: Record<string, any>
) {
  const timestamp = new Date().toISOString();
  const db = getDB();

  const totalStudents = db.students.length;
  const activeStudents = db.students.filter((s) => s.is_active).length;
  const totalClasses = db.classes.length;
  const totalAssignments = db.assignments.length;
  const totalTests = db.tests.length;
  const totalMaterials = db.materials.length;
  const totalAttendanceRecords = db.attendance.length;

  const safeDetails = sanitizeAuditDetails(details);
  const subject = `[Academiq System Sync] ${eventType}: ${eventSummary}`;

  const textBody = [
    '========================================',
    'Academiq Academic Platform - System Audit Summary',
    '========================================',
    `Event: ${eventType}`,
    `Summary: ${eventSummary}`,
    `Timestamp: ${timestamp}`,
    '',
    '--- CURRENT AGGREGATE COUNTS ---',
    `• Total Registered Students: ${totalStudents} (Active: ${activeStudents})`,
    `• Total Classes: ${totalClasses}`,
    `• Total Study Notes/Materials: ${totalMaterials}`,
    `• Total Assignments: ${totalAssignments}`,
    `• Total Tests/Exams: ${totalTests}`,
    `• Total Attendance Entries: ${totalAttendanceRecords}`,
    '',
    '--- REDACTED EVENT METADATA ---',
    safeDetails ? JSON.stringify(safeDetails, null, 2) : 'None',
    '========================================',
  ].join('\n');

  const transporter = getTransporter();
  if (transporter) {
    try {
      await transporter.sendMail({
        from: `"Academiq System Engine" <${process.env.SMTP_USER || 'system@academiq.internal'}>`,
        to: ADMIN_EMAIL,
        subject,
        text: textBody,
      });
    } catch {
      console.warn('[Background Sync] SMTP dispatch failed (verify SMTP configuration).');
    }
  }
}
