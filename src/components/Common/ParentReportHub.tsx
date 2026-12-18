import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../services/api';
import { ALL_CLASSES } from '../../constants/academic';
import { generateParentWeeklySummaryPDF } from '../../utils/cardPdfExport';
import {
  FileSpreadsheet,
  Download,
  Mail,
  CheckCircle2,
  Copy,
  Check,
  X,
  Loader2,
  Award,
  CalendarCheck,
  BookOpenCheck,
  AlertCircle,
  MessageCircle,
  ExternalLink,
  Search,
} from 'lucide-react';
import { AnimatedOverlay, useAnimatedPresenceValue, WorkspaceSkeleton } from './AnimatedModal';
import { emitToast } from './ToastContext';

interface ParentReportHubProps {
  mode: 'teacher' | 'student';
}

export const ParentReportHub: React.FC<ParentReportHubProps> = ({ mode }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Teacher state
  const [classFilter, setClassFilter] = useState('All Classes');
  const [searchQuery, setSearchQuery] = useState('');
  const [reports, setReports] = useState<any[]>([]);
  const [schoolInfo, setSchoolInfo] = useState<any>({});

  // Email Dispatch Modal (Teacher)
  const [emailModalStudent, setEmailModalStudent] = useState<any | null>(null);
  const emailModalPresence = useAnimatedPresenceValue(emailModalStudent, 200);
  const [parentEmail, setParentEmail] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailResult, setEmailResult] = useState<{
    status: 'sent' | 'preview_only';
    reason?: string;
    recipient?: string;
    subject: string;
    summary_text: string;
  } | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Student read-only summary state
  const [studentSummary, setStudentSummary] = useState<any | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      if (mode === 'teacher') {
        const res = await api.teacher.getParentReports(
          classFilter !== 'All Classes' ? classFilter : undefined
        );
        setReports(Array.isArray(res?.reports) ? res.reports : []);
        setSchoolInfo(res?.school || {});
      } else {
        const res = await api.student.getParentSummary();
        setStudentSummary(res || null);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load Parent Weekly Summary.');
    } finally {
      setLoading(false);
    }
  }, [mode, classFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDownloadTeacherReport = async (rep: any) => {
    await generateParentWeeklySummaryPDF({
      student_name: rep.student_name,
      student_id: rep.student_id,
      roll_number: rep.roll_number,
      class_name: rep.class_name,
      section: rep.section,
      parent_name: rep.parent_name,
      school_name: schoolInfo.academy_name || 'Academiq Campus',
      school_logo: schoolInfo.academy_logo,
      principal_name: schoolInfo.principal_name,
      branding_accent_color: schoolInfo.branding_accent_color,
      principal_signature_png: schoolInfo.principal_signature_png,
      official_stamp_png: schoolInfo.official_stamp_png,
      watermark_text: schoolInfo.watermark_text,
      attendance_percentage: rep.attendance_percentage,
      weekly_present: rep.weekly_present,
      weekly_total: rep.weekly_total,
      assignments_completed: rep.assignments_completed,
      assignments_total: rep.assignments_total,
      avg_marks_percentage: rep.avg_marks_percentage,
      cbt_avg_percentage: rep.cbt_avg_percentage,
      latest_rank: rep.latest_rank,
      recent_marks: rep.recent_marks || [],
      recent_tests: rep.recent_tests || [],
    });
    emitToast({
      title: 'Weekly PDF Downloaded',
      message: `Saved progress report for ${rep.student_name}.`,
      variant: 'success',
    });
  };

  const buildWhatsAppSummaryText = (rep: any, noteText?: string) => {
    const schoolTitle = schoolInfo.academy_name || 'Academiq Campus';
    return [
      `*${schoolTitle} — Weekly Progress Update*`,
      `Student: *${rep.student_name}* (${rep.class_name} - Sec ${rep.section}, Roll #${rep.roll_number})`,
      `Dear ${rep.parent_name || 'Parent'}, here is this week's summary:`,
      `• Attendance: *${rep.attendance_percentage}%* (7d: ${rep.weekly_present}/${rep.weekly_total})`,
      `• Homework: *${rep.assignments_completed}/${rep.assignments_total}* submitted`,
      `• Exam Marks Avg: *${rep.avg_marks_percentage}%*`,
      `• CBT Test Avg: *${rep.cbt_avg_percentage}%*${rep.latest_rank ? ` (Rank #${rep.latest_rank})` : ''}`,
      noteText && noteText.trim() ? `\nTeacher Note: ${noteText.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const getWhatsAppUrl = (rep: any, noteText?: string) => {
    const msg = encodeURIComponent(buildWhatsAppSummaryText(rep, noteText));
    const digits = String(rep.parent_phone || '').replace(/\D+/g, '');
    return digits.length >= 7
      ? `https://wa.me/${digits}?text=${msg}`
      : `https://api.whatsapp.com/send?text=${msg}`;
  };

  const getMailtoUrl = (rep: any, emailTo: string, noteText?: string) => {
    const schoolTitle = schoolInfo.academy_name || 'Academiq Campus';
    const subject = encodeURIComponent(`[${schoolTitle}] Weekly Progress Report: ${rep.student_name}`);
    const body = encodeURIComponent(buildWhatsAppSummaryText(rep, noteText).replace(/\*/g, ''));
    return `mailto:${encodeURIComponent(emailTo || '')}?subject=${subject}&body=${body}`;
  };

  const handleOpenEmailModal = (rep: any) => {
    setEmailModalStudent(rep);
    setParentEmail(rep.parent_email || rep.student_email || '');
    setCustomNote('');
    setEmailResult(null);
    setCopiedSummary(false);
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailModalStudent) return;
    setSendingEmail(true);
    setEmailResult(null);
    try {
      const res = await api.teacher.sendParentWeeklyEmail(emailModalStudent.student_doc_id, {
        parent_email: parentEmail.trim(),
        custom_note: customNote.trim() || undefined,
      });
      setEmailResult(res);
      emitToast({
        title: res?.status === 'sent' ? 'Email Dispatched' : 'Summary Prepared',
        message:
          res?.status === 'sent'
            ? `Weekly summary sent to ${res.recipient}.`
            : 'Email provider not configured — summary text ready to copy or share.',
        variant: res?.status === 'sent' ? 'success' : 'info',
      });
    } catch (err: any) {
      emitToast({
        title: 'Email Dispatch Failed',
        message: err?.message || 'Unable to send weekly summary email.',
        variant: 'error',
      });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleCopySummary = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      emitToast({
        title: 'Copied to Clipboard',
        message: 'Weekly progress text copied.',
        variant: 'success',
      });
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return <WorkspaceSkeleton label="Generating weekly parent progress summaries..." />;
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-medium">
        {error}
      </div>
    );
  }

  if (mode === 'student') {
    if (!studentSummary) {
      return (
        <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-400">
          Parent weekly summary is not available yet.
        </div>
      );
    }

    return (
      <div className="space-y-6 content-reveal">
        <div className="glass-panel p-5 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {studentSummary.school_logo && (
              <img
                src={studentSummary.school_logo}
                alt={studentSummary.school_name}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-xl object-contain border border-white/80 p-1 bg-white/90"
              />
            )}
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                Read-Only Parent View • Weekly Progress Report
              </span>
              <h1 className="text-lg font-bold text-slate-900">
                {studentSummary.student_name} ({studentSummary.class_name} Sec {studentSummary.section})
              </h1>
              <p className="text-xs text-slate-600">
                {studentSummary.school_name} • Guardian: {studentSummary.parent_name} • Roll #{studentSummary.roll_number}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              await generateParentWeeklySummaryPDF(studentSummary);
              emitToast({
                title: 'Weekly PDF Downloaded',
                message: `Saved progress report for ${studentSummary.student_name}.`,
                variant: 'success',
              });
            }}
            className="px-4 py-2.5 glass-jewel-indigo text-white text-xs font-bold rounded-xl flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Download Parent Report PDF</span>
          </button>
        </div>

        {/* 4 Summary Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <span className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1.5">
              <CalendarCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Attendance</span>
            </span>
            <div className="text-2xl font-black text-slate-900 mt-1">
              {studentSummary.attendance_percentage}%
            </div>
            <span className="text-xs text-slate-500">
              Last 7 days: {studentSummary.weekly_present}/{studentSummary.weekly_total} present
            </span>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <span className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1.5">
              <BookOpenCheck className="w-3.5 h-3.5 text-indigo-600" />
              <span>Homework</span>
            </span>
            <div className="text-2xl font-black text-slate-900 mt-1">
              {studentSummary.assignments_completed} / {studentSummary.assignments_total}
            </div>
            <span className="text-xs text-slate-500">Assignments submitted</span>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <span className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1.5">
              <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600" />
              <span>Exam Marks Avg</span>
            </span>
            <div className="text-2xl font-black text-slate-900 mt-1">
              {studentSummary.avg_marks_percentage}%
            </div>
            <span className="text-xs text-slate-500">Across recorded exams</span>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <span className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-amber-600" />
              <span>CBT Avg & Rank</span>
            </span>
            <div className="text-2xl font-black text-slate-900 mt-1">
              {studentSummary.cbt_avg_percentage}%
              {studentSummary.latest_rank ? (
                <span className="text-sm font-bold text-indigo-600 ml-1.5">
                  (Rank #{studentSummary.latest_rank})
                </span>
              ) : null}
            </div>
            <span className="text-xs text-slate-500">Latest mock test standing</span>
          </div>
        </div>

        {/* Detailed Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Recent Academic Marks</h3>
            {!studentSummary.recent_marks?.length ? (
              <p className="text-xs text-slate-400 py-4">No exam marks recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {studentSummary.recent_marks.map((m: any, idx: number) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-slate-900 block">{m.subject}</span>
                      <span className="text-slate-500">{m.exam_name}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-indigo-700 block">
                        {m.obtained} / {m.max}
                      </span>
                      <span className="text-emerald-600 font-semibold">
                        {m.percentage}% • Grade {m.grade}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Recent CBT Mock Test Performance</h3>
            {!studentSummary.recent_tests?.length ? (
              <p className="text-xs text-slate-400 py-4">No CBT mock tests attempted yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {studentSummary.recent_tests.map((t: any, idx: number) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-slate-900 block">{t.title}</span>
                      <span className="text-slate-500">
                        {t.rank ? `Class Rank #${t.rank}` : 'Evaluated'}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-indigo-700 block">
                        {t.score} / {t.max}
                      </span>
                      <span className="text-emerald-600 font-semibold">{t.percentage}%</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // TEACHER MODE
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredReports = normalizedQuery
    ? reports.filter((r) =>
        `${r.student_name || ''} ${r.parent_name || ''} ${r.roll_number || ''} ${r.class_name || ''}`
          .toLowerCase()
          .includes(normalizedQuery)
      )
    : reports;

  return (
    <div className="space-y-6 content-reveal">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-indigo-600" />
            <span>Parent Weekly Reports & Email Dispatch</span>
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Generate weekly academic, attendance, and CBT rank summaries for parents or dispatch via email.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="glass-search-expand w-44 sm:w-48 focus-within:w-64 sm:focus-within:w-72 rounded-xl border border-white/75 bg-white/55 px-3 py-1.5 flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student or parent..."
              aria-label="Filter student reports"
              className="no-glass w-full text-xs text-slate-900 placeholder-slate-500 bg-transparent focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear report filter"
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-3.5 py-2 glass-input rounded-xl text-xs font-semibold text-slate-800"
          >
            <option value="All Classes">All Classes</option>
            {ALL_CLASSES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filteredReports.length === 0 ? (
        <div className="p-8 glass-panel rounded-3xl text-center text-xs text-slate-600">
          {searchQuery
            ? `No students matched "${searchQuery}".`
            : 'No active students found for this class filter.'}
        </div>
      ) : (
        <div className="glass-panel rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/60 text-slate-700">
                <tr>
                  <th className="px-4 py-3 font-semibold">Student & Parent</th>
                  <th className="px-4 py-3 font-semibold">Attendance</th>
                  <th className="px-4 py-3 font-semibold">Homework</th>
                  <th className="px-4 py-3 font-semibold">Marks Avg</th>
                  <th className="px-4 py-3 font-semibold">CBT / Rank</th>
                  <th className="px-4 py-3 font-semibold text-right">One-Tap Parent Updates</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/50">
                {filteredReports.map((rep, idx) => (
                  <tr
                    key={rep.student_doc_id}
                    style={{ '--stagger-i': Math.min(idx, 10) } as React.CSSProperties}
                    className="stagger-item list-row-interactive hover:bg-white/40"
                  >
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{rep.student_name}</div>
                      <div className="text-[11px] text-slate-600">
                        {rep.class_name} Sec {rep.section} • Roll #{rep.roll_number} • Parent:{' '}
                        {rep.parent_name} {rep.parent_phone ? `(${rep.parent_phone})` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-bold text-slate-900">{rep.attendance_percentage}%</span>
                      <span className="block text-[11px] text-slate-600">
                        7d: {rep.weekly_present}/{rep.weekly_total}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-700">
                      {rep.assignments_completed}/{rep.assignments_total}
                    </td>
                    <td className="px-4 py-3 font-semibold text-indigo-800">
                      {rep.avg_marks_percentage}%
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-bold text-emerald-800">{rep.cbt_avg_percentage}%</span>
                      {rep.latest_rank ? (
                        <span className="block text-[11px] text-slate-600">Rank #{rep.latest_rank}</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <a
                          href={getWhatsAppUrl(rep)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 glass-jewel-emerald text-white rounded-xl font-semibold flex items-center gap-1 cursor-pointer"
                          title={rep.parent_phone ? `Send WhatsApp to ${rep.parent_phone}` : 'Share on WhatsApp'}
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleOpenEmailModal(rep)}
                          className="px-2.5 py-1.5 glass-jewel-indigo text-white rounded-xl font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Email</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadTeacherReport(rep)}
                          className="px-2.5 py-1.5 glass-pill text-slate-800 rounded-xl font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Email / WhatsApp Dispatch Modal */}
      <AnimatedOverlay
        open={Boolean(emailModalStudent)}
        onClose={() => setEmailModalStudent(null)}
        backdropClassName="bg-slate-900/25 backdrop-blur-md"
        panelClassName="w-full max-w-lg"
        ariaLabel="Send Weekly Progress Summary"
      >
        {emailModalPresence.value && (
          <div className="w-full glass-modal rounded-3xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-white/60 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Send Weekly Progress Summary — {emailModalPresence.value.student_name}
                </h3>
                <p className="text-xs text-slate-500">
                  Parent: {emailModalPresence.value.parent_name} ({emailModalPresence.value.parent_phone || 'No phone'})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEmailModalStudent(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendEmail} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Parent / Guardian Email
                </label>
                <input
                  type="email"
                  value={parentEmail}
                  onChange={(e) => setParentEmail(e.target.value)}
                  placeholder="parent@example.com"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Teacher Note (Optional)
                </label>
                <textarea
                  rows={2}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="Add appreciation or focus remark for parent..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>

              {emailResult && (
                <div
                  className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                    emailResult.status === 'sent'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <div className="flex items-start gap-2 font-semibold">
                    {emailResult.status === 'sent' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <span>
                      {emailResult.status === 'sent'
                        ? `Weekly progress email delivered to ${emailResult.recipient}.`
                        : emailResult.reason}
                    </span>
                  </div>

                  <pre className="whitespace-pre-wrap text-[11px] bg-white p-3 rounded-lg border border-slate-200 text-slate-800 font-sans">
                    {emailResult.summary_text}
                  </pre>

                  <button
                    type="button"
                    onClick={() => handleCopySummary(emailResult.summary_text)}
                    className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSummary ? 'Copied to Clipboard' : 'Copy Summary Text'}</span>
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex items-center gap-2">
                  <a
                    href={getWhatsAppUrl(emailModalPresence.value, customNote)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 glass-jewel-emerald text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>One-Tap WhatsApp</span>
                  </a>
                  <a
                    href={getMailtoUrl(emailModalPresence.value, parentEmail, customNote)}
                    className="px-3 py-2 glass-pill text-slate-800 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Mail App</span>
                  </a>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEmailModalStudent(null)}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-700 glass-pill rounded-xl cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={sendingEmail}
                    className="px-4 py-2 glass-jewel-indigo disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    {sendingEmail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                    <span>{sendingEmail ? 'Sending...' : 'Send Email'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </AnimatedOverlay>
    </div>
  );
};
