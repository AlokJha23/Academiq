import { GoogleGenAI, GenerateContentResponse, ThinkingLevel } from '@google/genai';
import { SmartChatContext, SmartChatHistoryTurn } from '../src/utils/smartChatbotEngine.ts';

let cachedAiClient: GoogleGenAI | null = null;
let cachedApiKey = '';

function getRawGeminiKey(): string {
  return String(process.env.GEMINI_API_KEY || '').trim();
}

export function hasConfiguredGeminiKey(): boolean {
  const key = getRawGeminiKey();
  if (!key) return false;
  if (key === 'MY_GEMINI_API_KEY' || key === 'YOUR_GEMINI_API_KEY') return false;
  return key.length >= 10;
}

function getGeminiClient(): GoogleGenAI {
  const key = getRawGeminiKey();
  if (!key || !hasConfiguredGeminiKey()) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  if (!cachedAiClient || cachedApiKey !== key) {
    cachedAiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedApiKey = key;
  }
  return cachedAiClient;
}

function buildSystemInstruction(ctx: SmartChatContext): string {
  const schoolName = ctx.academyName || 'Academiq';
  const roleLabel = ctx.role ? ctx.role.toUpperCase() : 'GUEST';

  const contextLines: string[] = [
    `- Active School / Institution: ${schoolName}`,
    `- Current User Role: ${roleLabel}`,
  ];
  if (ctx.name) contextLines.push(`- User Name: ${ctx.name}`);
  if (ctx.className) contextLines.push(`- Student Class/Section: ${ctx.className}`);
  if (ctx.academyCode) contextLines.push(`- School Code: ${ctx.academyCode}`);
  if (ctx.principalName) contextLines.push(`- Principal: ${ctx.principalName}`);
  if (ctx.vicePrincipalName) contextLines.push(`- Vice Principal: ${ctx.vicePrincipalName}`);
  if (ctx.visitorStatus) contextLines.push(`- Visitor Status: ${ctx.visitorStatus}`);

  if (ctx.liveStats) {
    const s = ctx.liveStats;
    if (typeof s.studentCount === 'number') contextLines.push(`- Live School Students: ${s.studentCount}`);
    if (typeof s.classCount === 'number') contextLines.push(`- Live School Classes: ${s.classCount}`);
    if (typeof s.teacherCount === 'number') contextLines.push(`- Live Faculty Count: ${s.teacherCount}`);
    if (typeof s.testCount === 'number') contextLines.push(`- Live CBT Tests: ${s.testCount}`);
    if (typeof s.materialCount === 'number') contextLines.push(`- Live Study Materials: ${s.materialCount}`);
    if (typeof s.attendanceRate === 'number') contextLines.push(`- Student Attendance Rate: ${s.attendanceRate}%`);
    if (typeof s.avgMarksPercent === 'number') contextLines.push(`- Student Average Marks: ${s.avgMarksPercent}%`);
  }

  return [
    `You are "${schoolName} Assistant", the fast, helpful built-in assistant for the Academiq learning platform.`,
    `RULES:`,
    `- Never mention AI models, providers, API keys, or internal details.`,
    `- Reply in the user's exact language (English, Hindi, or Hinglish).`,
    `- Keep answers crisp (1-3 brief sentences or 2-4 short bullets unless asked for details), formatted with **bold** and "- " bullets when helpful.`,
    `- Academiq supports Teacher Portal (classes, students/CSV, attendance, marks/PDF report cards, notes, homework, CBT tests, question bank, doubts, leave/PTM, admit cards, branding, community, gallery, badges, year promotion), Student Portal (notes, study planner/Pomodoro, homework, CBT tests, doubts, attendance/marks/archives, community, badges), and Parent Portal (progress reports, leave/PTM). Works offline with local storage & .academiq backups.`,
    `- Help with any school, subject-tutoring, or general question. Never invent private marks/attendance/passwords or reveal passcodes.`,
    `CONTEXT:`,
    ...contextLines,
  ].join('\n');
}

function isOfflineNetworkError(err: any): boolean {
  const msg = String(err?.message || err || '').toLowerCase();
  const code = String(err?.code || err?.cause?.code || '').toUpperCase();
  return (
    code === 'ENOTFOUND' ||
    code === 'EAI_AGAIN' ||
    code === 'ECONNREFUSED' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNRESET' ||
    msg.includes('fetch failed') ||
    msg.includes('networkerror') ||
    msg.includes('etimedout') ||
    msg.includes('enotfound') ||
    msg.includes('eai_again') ||
    msg.includes('socket hang up')
  );
}

function getHttpErrorStatus(err: any): number {
  if (typeof err?.status === 'number') return err.status;
  if (typeof err?.statusCode === 'number') return err.statusCode;
  const msg = String(err?.message || '').toUpperCase();
  if (msg.includes('PERMISSION_DENIED') || msg.includes('403')) return 403;
  if (msg.includes('API_KEY_INVALID') || msg.includes('INVALID_ARGUMENT') || msg.includes('400')) return 400;
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) return 429;
  if (msg.includes('NOT_FOUND') || msg.includes('404')) return 404;
  return 500;
}

export class GeminiAssistantError extends Error {
  status: number;
  isOfflineNetwork: boolean;
  constructor(message: string, status: number, isOfflineNetwork = false) {
    super(message);
    this.status = status;
    this.isOfflineNetwork = isOfflineNetwork;
    this.name = 'GeminiAssistantError';
  }
}

function buildSanitizedContents(history: SmartChatHistoryTurn[], message: string) {
  const normalized: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  for (const h of history.slice(-6)) {
    if (!h || typeof h.text !== 'string') continue;
    const text = h.text.trim().slice(0, 1200);
    if (!text) continue;
    const role: 'user' | 'model' =
      h.role === 'assistant' || h.role === 'model' ? 'model' : 'user';
    if (normalized.length === 0 && role === 'model') {
      continue;
    }
    const prev = normalized[normalized.length - 1];
    if (prev && prev.role === role) {
      prev.parts[0].text = `${prev.parts[0].text}\n${text}`.slice(0, 1800);
    } else {
      normalized.push({ role, parts: [{ text }] });
    }
  }

  const currentText = message.trim().slice(0, 2000);
  const last = normalized[normalized.length - 1];
  if (last && last.role === 'user') {
    last.parts[0].text = `${last.parts[0].text}\n${currentText}`.slice(0, 2400);
  } else {
    normalized.push({ role: 'user', parts: [{ text: currentText }] });
  }
  return normalized;
}

async function callModelWithTimeout(
  ai: GoogleGenAI,
  model: string,
  contents: any[],
  systemInstruction: string,
  timeoutMs: number
): Promise<GenerateContentResponse> {
  const config: any = {
    systemInstruction,
    maxOutputTokens: model === 'gemini-4-hydrogen' ? 768 : 384,
    temperature: 0.5,
  };
  if (model === 'gemini-4-hydrogen') {
    config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
  }
  const reqPromise = ai.models.generateContent({
    model,
    contents,
    config,
  });
  return await new Promise<GenerateContentResponse>((resolve, reject) => {
    const timer = setTimeout(() => {
      const err: any = new Error(`Model ${model} timed out after ${timeoutMs}ms`);
      err.status = 504;
      reject(err);
    }, timeoutMs);
    reqPromise.then(
      (res) => {
        clearTimeout(timer);
        resolve(res);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function generateAIChatbotReply(params: {
  message: string;
  history: SmartChatHistoryTurn[];
  context: SmartChatContext;
}): Promise<string> {
  const ai = getGeminiClient();
  const systemInstruction = buildSystemInstruction(params.context);
  const contents = buildSanitizedContents(params.history, params.message);

  // Primary: ultra-fast gemini-3.5-flash-lite (4.5s timeout) -> Failover: gemini-4-hydrogen (ThinkingLevel.LOW, 6.5s timeout)
  const attempts: Array<{ model: string; timeoutMs: number }> = [
    { model: 'gemini-3.5-flash-lite', timeoutMs: 4500 },
    { model: 'gemini-4-hydrogen', timeoutMs: 6500 },
  ];
  let lastError: any = null;

  for (let i = 0; i < attempts.length; i++) {
    const { model, timeoutMs } = attempts[i];
    const startedAt = Date.now();
    try {
      const response = await callModelWithTimeout(ai, model, contents, systemInstruction, timeoutMs);
      const text = (response.text || '').trim();
      if (!text) {
        throw new Error('Empty response received from AI assistant.');
      }
      return text;
    } catch (err: any) {
      lastError = err;
      const status = getHttpErrorStatus(err);
      console.warn(`[chatbot] model=${model} status=${status} elapsed=${Date.now() - startedAt}ms`);
      // Do not fail over if API key is explicitly invalid (400/403)
      if (status === 400 || status === 403) {
        break;
      }
      // Otherwise immediately try fallback model if available
    }
  }

  const offline = isOfflineNetworkError(lastError);
  const status = offline ? 503 : getHttpErrorStatus(lastError);
  let friendlyMessage = 'AI Assistant is temporarily unavailable right now.';
  if (status === 400 || status === 403) {
    friendlyMessage = 'AI Assistant API key is invalid or unauthorized. Please check Settings > Secrets, or switch to Manual Mode.';
  } else if (status === 429) {
    friendlyMessage = 'AI Assistant quota limit reached temporarily. Please wait a moment or use Manual Mode.';
  } else if (status === 404) {
    friendlyMessage = 'AI model configuration could not be found. Please try again or use Manual Mode.';
  }
  throw new GeminiAssistantError(friendlyMessage, status, offline);
}
