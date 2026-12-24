import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import { getDB, saveDB } from '../db';
import { validateAuthenticatedToken } from '../auth';
import { cleanString, createRateLimiter } from '../security';
import {
  generateSmartChatbotReply,
  SmartChatContext,
  SmartChatHistoryTurn,
} from '../../src/utils/smartChatbotEngine.ts';
import {
  generateAIChatbotReply,
  GeminiAssistantError,
  hasConfiguredGeminiKey,
} from '../geminiClient';

export const chatbotRouter = Router();

const chatMessageLimiter = createRateLimiter({
  name: 'chatbot_msg',
  windowMs: 60 * 1000,
  max: 30,
  message: 'Too many messages sent. Please wait a moment and try again.',
});

const chatContactLimiter = createRateLimiter({
  name: 'chatbot_contact',
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many contact submissions. Please wait a few minutes.',
});

interface OptionalUserContext extends SmartChatContext {
  userId?: string;
  email?: string;
}

async function resolveOptionalContext(req: Request): Promise<OptionalUserContext> {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7).trim() : null;
  if (!token) return {};

  const check = validateAuthenticatedToken(token);
  if (!check.ok) return {};

  const db = getDB();
  const dbUser = db.users.find((u) => u.id === check.payload.userId);
  if (!dbUser) return {};

  const decodedUserId = dbUser.id;
  const decodedRole = dbUser.role;
  const decodedName = dbUser.name;
  const decodedEmail = dbUser.email;

  const teacher = db.teachers.find(
    (t) => t.user_id === decodedUserId || (decodedEmail && t.email?.toLowerCase() === decodedEmail.toLowerCase())
  );
  if (teacher) {
    const academyId = teacher.academy_id || teacher.id;
    const academyTeachers = db.teachers.filter((t) => (t.academy_id || t.id) === academyId);
    const academyTeacherIds = new Set(academyTeachers.map((t) => t.id));
    academyTeacherIds.add(academyId);

    const studentCount = db.students.filter((s) => academyTeacherIds.has(s.teacher_id)).length;
    const classCount = db.classes.filter((c) => academyTeacherIds.has(c.teacher_id)).length;
    const testCount = db.tests.filter((t) => academyTeacherIds.has(t.teacher_id)).length;
    const materialCount = db.materials.filter((m) => academyTeacherIds.has(m.teacher_id)).length;

    return {
      userId: decodedUserId,
      role: 'TEACHER',
      name: teacher.name || decodedName,
      email: teacher.email || decodedEmail,
      academyName: teacher.academy_name || teacher.institution,
      academyCode: teacher.academy_code,
      principalName: teacher.school_profile?.principal_name,
      vicePrincipalName: teacher.school_profile?.vice_principal_name,
      liveStats: {
        studentCount,
        classCount,
        teacherCount: academyTeachers.length,
        testCount,
        materialCount,
      },
    };
  }

  const student = db.students.find((s) => s.user_id === decodedUserId);
  if (student) {
    const ownerTeacher = db.teachers.find(
      (t) => t.id === student.teacher_id || t.academy_id === student.teacher_id
    );
    const stuAttendance = db.attendance.filter((a) => a.student_id === student.id);
    const presentCount = stuAttendance.filter(
      (a) => a.status === 'present' || a.status === 'late'
    ).length;
    const attendanceRate =
      stuAttendance.length > 0 ? Math.round((presentCount / stuAttendance.length) * 100) : 0;

    const stuMarks = db.marks.filter((m) => m.student_id === student.id);
    const totalGot = stuMarks.reduce((sum, m) => sum + (Number(m.marks_obtained) || 0), 0);
    const totalMax = stuMarks.reduce((sum, m) => sum + (Number(m.max_marks) || 0), 0);
    const avgMarksPercent = totalMax > 0 ? Math.round((totalGot / totalMax) * 100) : 0;

    return {
      userId: decodedUserId,
      role: 'STUDENT',
      name: student.name || decodedName,
      email: student.email || decodedEmail,
      academyName: student.academy_name || ownerTeacher?.academy_name || ownerTeacher?.institution,
      academyCode: student.academy_code || ownerTeacher?.academy_code,
      principalName: ownerTeacher?.school_profile?.principal_name,
      vicePrincipalName: ownerTeacher?.school_profile?.vice_principal_name,
      className: [student.class_name, student.section].filter(Boolean).join(' - '),
      liveStats: {
        attendanceRate,
        avgMarksPercent,
      },
    };
  }

  return {
    userId: decodedUserId,
    role: decodedRole,
    name: decodedName,
    email: decodedEmail,
  };
}

function upsertChatSession(params: {
  sessionId?: unknown;
  ctx: OptionalUserContext;
  visitorName?: unknown;
  visitorEmail?: unknown;
  visitorPhone?: unknown;
  visitorStatus?: unknown;
  infoSubmitted?: boolean;
}) {
  const db = getDB();
  if (!Array.isArray(db.chat_sessions)) {
    db.chat_sessions = [];
  }

  const now = new Date().toISOString();
  const candidateId =
    typeof params.sessionId === 'string' && /^[a-zA-Z0-9_-]{8,100}$/.test(params.sessionId.trim())
      ? params.sessionId.trim()
      : '';

  let session = candidateId ? db.chat_sessions.find((s) => s.id === candidateId) : undefined;

  // Prevent IDOR: never allow a visitor or different user to hijack an existing user-bound chat session
  if (session && session.user_id && session.user_id !== params.ctx.userId) {
    session = undefined;
  }

  const cleanVisitorName = cleanString(params.visitorName, 120);
  const cleanVisitorEmail = cleanString(params.visitorEmail, 160);
  const cleanVisitorPhone = cleanString(params.visitorPhone, 40);
  const cleanVisitorStatus = cleanString(params.visitorStatus, 60);

  const resolvedName = cleanVisitorName || params.ctx.name || session?.visitor_name || 'Guest Visitor';
  const resolvedEmail = cleanVisitorEmail || params.ctx.email || session?.visitor_email || '';
  const resolvedPhone = cleanVisitorPhone || session?.visitor_phone || '';
  const resolvedStatus = cleanVisitorStatus || session?.visitor_status || params.ctx.role || 'Visitor';

  if (!session) {
    const safeNewId =
      candidateId && !db.chat_sessions.some((s) => s.id === candidateId)
        ? candidateId
        : `csess_${crypto.randomUUID()}`;
    session = {
      id: safeNewId,
      visitor_name: resolvedName,
      visitor_email: resolvedEmail,
      visitor_phone: resolvedPhone,
      visitor_status: resolvedStatus,
      user_id: params.ctx.userId || '',
      user_role: params.ctx.role || 'GUEST',
      academy_id: '',
      academy_name: params.ctx.academyName || 'Academiq',
      opened_at: now,
      last_activity_at: now,
      info_submitted: Boolean(params.infoSubmitted),
      reviewed: false,
      messages: [],
    };
    db.chat_sessions.unshift(session);
  } else {
    session.visitor_name = resolvedName;
    if (resolvedEmail) session.visitor_email = resolvedEmail;
    if (resolvedPhone) session.visitor_phone = resolvedPhone;
    if (resolvedStatus) session.visitor_status = resolvedStatus;
    if (params.ctx.userId) session.user_id = params.ctx.userId;
    if (params.ctx.role) session.user_role = params.ctx.role;
    if (params.ctx.academyName) session.academy_name = params.ctx.academyName;
    if (params.infoSubmitted) session.info_submitted = true;
    session.last_activity_at = now;
  }

  if (db.chat_sessions.length > 500) {
    db.chat_sessions = db.chat_sessions.slice(0, 500);
  }

  return session;
}

chatbotRouter.get('/status', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.json({
    ok: true,
    published: true,
    mode: hasConfiguredGeminiKey() ? 'ai' : 'manual',
  });
});

chatbotRouter.post('/open', chatMessageLimiter, async (req: Request, res: Response) => {
  try {
    const { sessionId, visitorName, visitorEmail, visitorPhone, visitorStatus } = req.body || {};
    const ctx = await resolveOptionalContext(req);
    const session = upsertChatSession({
      sessionId,
      ctx,
      visitorName,
      visitorEmail,
      visitorPhone,
      visitorStatus,
    });
    saveDB();
    res.json({ ok: true, sessionId: session.id });
  } catch {
    res.status(200).json({ ok: false });
  }
});

chatbotRouter.post('/contact', chatContactLimiter, async (req: Request, res: Response) => {
  try {
    const { sessionId, name, email, phone, status } = req.body || {};
    const cleanName = cleanString(name, 120);
    const cleanEmail = cleanString(email, 160);
    const cleanPhone = cleanString(phone, 40);
    const cleanStatus = cleanString(status, 60);

    if (!cleanName) {
      res.status(400).json({ error: 'Name is required to submit your contact details.' });
      return;
    }

    const ctx = await resolveOptionalContext(req);
    const db = getDB();
    if (!Array.isArray(db.chat_contacts)) {
      db.chat_contacts = [];
    }

    const contactEntry = {
      id: `chatc_${crypto.randomUUID()}`,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      status: cleanStatus || ctx.role || 'Visitor',
      role: ctx.role || 'GUEST',
      academy_id: '',
      academy_name: ctx.academyName || 'Academiq',
      user_id: ctx.userId || '',
      created_at: new Date().toISOString(),
    };

    db.chat_contacts.unshift(contactEntry);
    if (db.chat_contacts.length > 500) {
      db.chat_contacts = db.chat_contacts.slice(0, 500);
    }

    upsertChatSession({
      sessionId,
      ctx,
      visitorName: cleanName,
      visitorEmail: cleanEmail,
      visitorPhone: cleanPhone,
      visitorStatus: cleanStatus,
      infoSubmitted: true,
    });

    saveDB();
    res.status(201).json({ success: true, contact: contactEntry });
  } catch {
    res.status(500).json({ error: 'Could not save contact details. Please try again.' });
  }
});

chatbotRouter.post('/message', chatMessageLimiter, async (req: Request, res: Response) => {
  try {
    const {
      sessionId,
      message,
      history,
      visitorName,
      visitorEmail,
      visitorPhone,
      visitorStatus,
      forceManual,
    } = req.body || {};
    const cleanMessage = cleanString(message, 4000);

    if (!cleanMessage) {
      res.status(400).json({ error: 'Please enter a message.' });
      return;
    }

    const ctx = await resolveOptionalContext(req);
    const session = upsertChatSession({
      sessionId,
      ctx,
      visitorName,
      visitorEmail,
      visitorPhone,
      visitorStatus,
      infoSubmitted: Boolean(visitorName || visitorEmail || visitorPhone),
    });

    const userMsgTimestamp = new Date().toISOString();
    session.messages.push({
      id: `cmsg_${crypto.randomUUID()}`,
      role: 'user',
      text: cleanMessage,
      timestamp: userMsgTimestamp,
    });
    session.last_activity_at = userMsgTimestamp;

    const normalizedHistory: SmartChatHistoryTurn[] = Array.isArray(history)
      ? history
          .slice(-6)
          .filter((turn) => turn && typeof turn.text === 'string' && turn.text.trim())
          .map((turn) => ({
            role: turn.role === 'assistant' || turn.role === 'model' ? 'assistant' : 'user',
            text: cleanString(turn.text, 1200),
          }))
      : [];

    const enrichedContext: SmartChatContext = {
      ...ctx,
      name: ctx.name || cleanString(visitorName, 120) || undefined,
      visitorStatus: cleanString(visitorStatus, 60) || undefined,
    };

    let replyText = '';
    let mode: 'ai' | 'manual' = 'manual';

    const canUseAI = !forceManual && hasConfiguredGeminiKey();
    if (canUseAI) {
      try {
        replyText = await generateAIChatbotReply({
          message: cleanMessage,
          history: normalizedHistory,
          context: enrichedContext,
        });
        mode = 'ai';
      } catch (aiErr: any) {
        const isRecoverableTimeout =
          aiErr instanceof GeminiAssistantError &&
          (aiErr.isOfflineNetwork || aiErr.status === 503 || aiErr.status === 504);
        if (isRecoverableTimeout) {
          replyText = generateSmartChatbotReply({
            message: cleanMessage,
            history: normalizedHistory,
            context: enrichedContext,
          });
          mode = 'manual';
        } else {
          const status = aiErr instanceof GeminiAssistantError ? aiErr.status : 502;
          setImmediate(() => saveDB());
          res.status(status).json({
            error: 'Assistant could not respond right now. Please try again.',
            canFallbackManual: true,
          });
          return;
        }
      }
    } else {
      replyText = generateSmartChatbotReply({
        message: cleanMessage,
        history: normalizedHistory,
        context: enrichedContext,
      });
      mode = 'manual';
    }

    const replyTimestamp = new Date().toISOString();
    session.messages.push({
      id: `cmsg_${crypto.randomUUID()}`,
      role: 'assistant',
      text: replyText,
      timestamp: replyTimestamp,
    });
    session.last_activity_at = replyTimestamp;

    res.json({
      reply: replyText,
      timestamp: replyTimestamp,
      mode,
    });
    // Persist asynchronously after responding so 3MB JSON writes never delay the chat reply
    setImmediate(() => saveDB());
  } catch {
    res.status(500).json({
      error: 'Unable to process message right now. Please try again.',
    });
  }
});
