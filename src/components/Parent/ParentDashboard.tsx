import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../services/api';
import { generateParentWeeklySummaryPDF } from '../../utils/cardPdfExport';
import {
  Users,
  CalendarCheck,
  BookOpenCheck,
  FileSpreadsheet,
  Award,
  Download,
  Phone,
  MessageCircle,
  Mail,
  Bell,
  Clock,
  CheckCircle2,
  XCircle,
  Send,
  GraduationCap,
  ShieldCheck,
  Loader2,
  ChevronDown,
} from 'lucide-react';
import { WorkspaceSkeleton } from '../Common/AnimatedModal';
import { emitToast } from '../Common/ToastContext';

interface ParentDashboardProps {
  initialSection?: 'overview' | 'leave-ptm';
}

type ParentTab = 'overview' | 'attendance' | 'homework' | 'leave-ptm';

export const ParentDashboard: React.FC<ParentDashboardProps> = ({ initialSection = 'overview' }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedChildId, setSelectedChildId] = useState<string | undefined>(undefined);
  const [data, setData] = useState<any | null>(null);
  const [tab, setTab] = useState<ParentTab>(initialSection === 'leave-ptm' ? 'leave-ptm' : 'overview');

  // Parent Leave Form state
  const [leaveType, setLeaveType] = useState('family');
  const [fromDate, setFromDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [toDate, setToDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [leaveReason, setLeaveReason] = useState('');
  const [submittingLeave, setSubmittingLeave] = useState(false);
  const [leaveMsg, setLeaveMsg] = useState<string | null>(null);
  const [showSchoolDeskDetails, setShowSchoolDeskDetails] = useState(false);

  useEffect(() => {
    setTab(initialSection === 'leave-ptm' ? 'leave-ptm' : 'overview');
  }, [initialSection]);

  const loadOverview = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.parent.getOverview(selectedChildId);
      setData(res);
      if (!selectedChildId && res?.activeChild?.id) {
        setSelectedChildId(res.activeChild.id);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load Parent Portal.');
    } finally {
      setLoading(false);
    }
  }, [selectedChildId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleDownloadReport = async () => {
    if (!data?.activeChild || !data?.summary) return;
    const child = data.activeChild;
    const s = data.summary;
    const sch = data.school || {};
    await generateParentWeeklySummaryPDF({
      student_name: child.name,
      student_id: child.student_id,
      roll_number: child.roll_number,
      class_name: child.class_name,
      section: child.section,
      parent_name: child.parent_name || 'Guardian',
      school_name: sch.academy_name || 'Academiq Campus',
      school_logo: sch.academy_logo,
      principal_name: sch.principal_name,
      branding_accent_color: sch.branding_accent_color,
      principal_signature_png: sch.principal_signature_png,
      official_stamp_png: sch.official_stamp_png,
      watermark_text: sch.watermark_text,
      attendance_percentage: s.attendance_percentage,
      weekly_present: s.weekly_present,
      weekly_total: s.weekly_total,
      assignments_completed: s.assignments_completed,
      assignments_total: s.assignments_total,
      avg_marks_percentage: s.avg_marks_percentage,
      cbt_avg_percentage: s.cbt_avg_percentage,
      latest_rank: s.latest_rank,
      recent_marks: data.marks || [],
      recent_tests: data.tests || [],
    });
    emitToast({
      title: 'Weekly Report Ready',
      message: `Downloaded PDF summary for ${child.name}.`,
      variant: 'success',
    });
  };

  const handleLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.activeChild?.id || leaveReason.trim().length < 4) return;
    setSubmittingLeave(true);
    setLeaveMsg(null);
    try {
      await api.parent.submitLeaveRequest({
        student_doc_id: data.activeChild.id,
        leave_type: leaveType,
        from_date: fromDate,
        to_date: toDate,
        reason: leaveReason.trim(),
      });
      setLeaveReason('');
      setLeaveMsg('Leave application sent to your child’s class teacher.');
      emitToast({
        title: 'Leave Note Sent',
        message: `Application submitted for ${data.activeChild.name}.`,
        variant: 'success',
      });
      await loadOverview();
    } catch (err: any) {
      const msg = err?.message || 'Unable to submit leave request.';
      setLeaveMsg(msg);
      emitToast({
        title: 'Submission Failed',
        message: msg,
        variant: 'error',
      });
    } finally {
      setSubmittingLeave(false);
    }
  };

  if (loading && !data) {
    return <WorkspaceSkeleton label="Loading Parent Portal..." />;
  }

  if (error || !data?.activeChild) {
    return (
      <div className="glass-panel rounded-3xl p-6 text-center text-sm text-rose-700">
        {error || 'No linked student profile found for this parent login.'}
      </div>
    );
  }

  const child = data.activeChild;
  const children: any[] = Array.isArray(data.children) ? data.children : [];
  const school = data.school || {};
  const classTeacher = data.classTeacher;
  const summary = data.summary || {};

  const teacherDigits = String(classTeacher?.phone || school.contact_phone || '').replace(/\D+/g, '');
  const whatsappTeacherHref = teacherDigits
    ? `https://wa.me/${teacherDigits}?text=${encodeURIComponent(
        `Hello ${classTeacher?.name || 'Teacher'}, this is ${child.parent_name || 'Parent'} (Guardian of ${child.name}, ${child.class_name} Sec ${child.section}, Roll #${child.roll_number}).`
      )}`
    : null;

  return (
    <div className="space-y-6 content-reveal">
      {/* Parent Hero Banner */}
      <section className="glass-hero-student rounded-3xl p-5 sm:p-7 text-white relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 border border-white/30 text-[11px] font-bold uppercase tracking-wider backdrop-blur-md">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Dedicated Parent Portal • Read-Only Guarded View</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
              Welcome, {child.parent_name || 'Parent / Guardian'}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-50/95">
              Tracking <strong>{child.name}</strong> ({child.class_name} • {child.section} • Roll #{child.roll_number}) at{' '}
              <strong>{school.academy_name || 'Academiq Campus'}</strong>
            </p>

            {/* Sibling Switcher if parent has multiple children */}
            {children.length > 1 && (
              <div className="pt-2 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-emerald-100 flex items-center gap-1 mr-1">
                  <Users className="w-3.5 h-3.5" />
                  <span>Linked Children:</span>
                </span>
                {children.map((c) => {
                  const active = c.id === child.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedChildId(c.id);
                        emitToast({
                          title: 'Switched Student View',
                          message: `Now viewing ${c.name} (${c.class_name}).`,
                          variant: 'info',
                        });
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-white text-emerald-900 shadow-md'
                          : 'bg-white/20 text-white border border-white/35 hover:bg-white/30'
                      }`}
                    >
                      {c.name} ({c.class_name})
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Quick Action Card */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadReport}
              className="px-4 py-2.5 rounded-2xl bg-white text-emerald-950 hover:bg-emerald-50 font-bold text-xs flex items-center gap-2 shadow-lg cursor-pointer transition-all"
            >
              <Download className="w-4 h-4" />
              <span>Download Weekly PDF</span>
            </button>

            {whatsappTeacherHref && (
              <a
                href={whatsappTeacherHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-2xl bg-emerald-950/45 hover:bg-emerald-950/60 border border-white/35 text-white font-bold text-xs flex items-center gap-2 backdrop-blur-md transition-all"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Message Teacher</span>
              </a>
            )}
          </div>
        </div>
      </section>

      {/* 4 Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card glass-card-hover rounded-2xl p-4">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase text-slate-600">
            <CalendarCheck className="w-4 h-4 text-emerald-700" />
            <span>Attendance</span>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1.5">
            {summary.attendance_percentage ?? 0}%
          </div>
          <p className="text-xs text-slate-600 mt-0.5">
            Last 7 days: {summary.weekly_present ?? 0}/{summary.weekly_total ?? 0} present
          </p>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-4">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase text-slate-600">
            <BookOpenCheck className="w-4 h-4 text-indigo-700" />
            <span>Homework</span>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1.5">
            {summary.assignments_completed ?? 0} / {summary.assignments_total ?? 0}
          </div>
          <p className="text-xs text-slate-600 mt-0.5">Submitted assignments</p>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-4">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase text-slate-600">
            <FileSpreadsheet className="w-4 h-4 text-sky-700" />
            <span>Exam Marks Avg</span>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1.5">
            {summary.avg_marks_percentage ?? 0}%
          </div>
          <p className="text-xs text-slate-600 mt-0.5">Recorded assessments</p>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-4">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase text-slate-600">
            <Award className="w-4 h-4 text-amber-600" />
            <span>CBT Score & Rank</span>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1.5">
            {summary.cbt_avg_percentage ?? 0}%
            {summary.latest_rank ? (
              <span className="text-xs font-bold text-indigo-700 ml-1.5">
                (Rank #{summary.latest_rank})
              </span>
            ) : null}
          </div>
          <p className="text-xs text-slate-600 mt-0.5">Online test average</p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'overview', label: 'Marks & Teacher Contact', icon: GraduationCap },
          { id: 'attendance', label: 'Attendance Log', icon: CalendarCheck },
          { id: 'homework', label: 'Homework Status', icon: BookOpenCheck },
          { id: 'leave-ptm', label: 'PTM, Notices & Leave Note', icon: Bell },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as ParentTab)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                active ? 'glass-jewel-emerald text-white' : 'glass-pill text-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: MARKS & TEACHER CONTACT */}
      {tab === 'overview' && (
        <div key="tab-overview" className="grid grid-cols-1 lg:grid-cols-12 gap-5 tab-transition-enter">
          <div className="lg:col-span-7 glass-panel rounded-3xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Academic Marks & Grades</h2>
            {!data.marks?.length ? (
              <p className="text-xs text-slate-600 py-4">No exam marks published yet.</p>
            ) : (
              <div className="space-y-2.5">
                {data.marks.map((m: any, idx: number) => (
                  <div
                    key={m.id}
                    style={{ '--stagger-i': idx } as React.CSSProperties}
                    className="glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs stagger-item list-row-interactive"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{m.subject}</div>
                      <div className="text-slate-600">
                        {m.exam_name} {m.remarks ? `• ${m.remarks}` : ''}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-extrabold text-indigo-800">
                        {m.obtained} / {m.max}
                      </div>
                      <div className="font-semibold text-emerald-700">
                        {m.percentage}% • Grade {m.grade}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-5">
            {classTeacher && (
              <div className="glass-panel rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">Class Teacher & School Desk</h2>
                  <button
                    type="button"
                    onClick={() => setShowSchoolDeskDetails((v) => !v)}
                    aria-expanded={showSchoolDeskDetails}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl glass-pill text-[11px] font-semibold text-slate-800 cursor-pointer"
                  >
                    <span>{showSchoolDeskDetails ? 'Hide Campus Info' : 'Campus Info'}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-300 ${
                        showSchoolDeskDetails ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>
                <div className="glass-card rounded-2xl p-4 space-y-2 text-xs">
                  <div className="font-bold text-slate-900 text-sm">{classTeacher.name}</div>
                  <div className="text-slate-600">{classTeacher.subject || 'Faculty Coordinator'}</div>
                  <div className="flex flex-wrap gap-2 pt-2">
                    {classTeacher.phone && (
                      <a
                        href={`tel:${classTeacher.phone.replace(/[^\d+]/g, '')}`}
                        className="glass-pill px-3 py-1.5 rounded-xl font-semibold text-slate-800 inline-flex items-center gap-1.5"
                      >
                        <Phone className="w-3.5 h-3.5 text-emerald-700" />
                        <span>{classTeacher.phone}</span>
                      </a>
                    )}
                    {classTeacher.email && (
                      <a
                        href={`mailto:${classTeacher.email}`}
                        className="glass-pill px-3 py-1.5 rounded-xl font-semibold text-slate-800 inline-flex items-center gap-1.5"
                      >
                        <Mail className="w-3.5 h-3.5 text-indigo-700" />
                        <span>Email Teacher</span>
                      </a>
                    )}
                  </div>

                  <div className="glass-accordion" data-expanded={showSchoolDeskDetails}>
                    <div className="glass-accordion-inner">
                      <div className="mt-3 pt-3 border-t border-white/60 space-y-1.5 text-[11px] text-slate-700">
                        <div>
                          <span className="font-bold text-slate-900">Campus:</span>{' '}
                          {school.academy_name || 'Academiq Campus'}
                        </div>
                        {school.principal_name && (
                          <div>
                            <span className="font-bold text-slate-900">Principal:</span>{' '}
                            {school.principal_name}
                          </div>
                        )}
                        {school.school_timings && (
                          <div>
                            <span className="font-bold text-slate-900">Hours:</span>{' '}
                            {school.school_timings}
                          </div>
                        )}
                        {school.contact_phone && (
                          <div>
                            <span className="font-bold text-slate-900">Office Desk:</span>{' '}
                            {school.contact_phone}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="glass-panel rounded-3xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Latest CBT Test Scores</h2>
              {!data.tests?.length ? (
                <p className="text-xs text-slate-600 py-3">No online CBT tests completed yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.tests.slice(0, 5).map((t: any, idx: number) => (
                    <div
                      key={t.id}
                      style={{ '--stagger-i': idx } as React.CSSProperties}
                      className="glass-card rounded-2xl p-3 flex items-center justify-between text-xs stagger-item list-row-interactive"
                    >
                      <div>
                        <div className="font-bold text-slate-900">{t.title}</div>
                        <div className="text-slate-600">{t.rank ? `Class Rank #${t.rank}` : 'Evaluated'}</div>
                      </div>
                      <div className="text-right font-bold text-emerald-800">
                        {t.score}/{t.max} ({t.percentage}%)
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ATTENDANCE LOG */}
      {tab === 'attendance' && (
        <div key="tab-attendance" className="glass-panel rounded-3xl p-5 space-y-3 tab-transition-enter">
          <h2 className="text-sm font-bold text-slate-900">Recent Daily Attendance</h2>
          {!data.attendance?.length ? (
            <p className="text-xs text-slate-600 py-4">No attendance entries recorded yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.attendance.map((a: any, idx: number) => {
                const isPresent = a.status === 'present' || a.status === 'late';
                return (
                  <div
                    key={a.id}
                    style={{ '--stagger-i': idx } as React.CSSProperties}
                    className="glass-card rounded-2xl p-3.5 flex items-center justify-between gap-2 text-xs stagger-item list-row-interactive"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{a.date}</div>
                      <div className="text-slate-600 line-clamp-1">{a.remarks || 'Recorded in class'}</div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full font-bold uppercase text-[10px] inline-flex items-center gap-1 ${
                        a.status === 'present'
                          ? 'bg-emerald-500/20 text-emerald-900'
                          : a.status === 'late'
                          ? 'bg-amber-400/25 text-amber-950'
                          : 'bg-rose-500/20 text-rose-900'
                      }`}
                    >
                      {isPresent ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                      <span>{a.status}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: HOMEWORK */}
      {tab === 'homework' && (
        <div key="tab-homework" className="glass-panel rounded-3xl p-5 space-y-3 tab-transition-enter">
          <h2 className="text-sm font-bold text-slate-900">Homework & Assignment Tracker</h2>
          {!data.assignments?.length ? (
            <p className="text-xs text-slate-600 py-4">No homework assigned for this class yet.</p>
          ) : (
            <div className="space-y-2.5">
              {data.assignments.map((hw: any, idx: number) => (
                <div
                  key={hw.id}
                  style={{ '--stagger-i': idx } as React.CSSProperties}
                  className="glass-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs stagger-item list-row-interactive"
                >
                  <div>
                    <div className="font-bold text-slate-900">{hw.title}</div>
                    <div className="text-slate-600">
                      {hw.subject} • Due: {hw.due_date || 'N/A'} {hw.feedback ? `• Note: ${hw.feedback}` : ''}
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full font-bold uppercase text-[10px] shrink-0 w-fit ${
                      hw.status === 'graded' || hw.status === 'submitted'
                        ? 'bg-emerald-500/20 text-emerald-900'
                        : 'bg-amber-400/25 text-amber-950'
                    }`}
                  >
                    {hw.status === 'graded'
                      ? `Graded (${hw.marks_obtained ?? '-'}/${hw.max_marks ?? '-'})`
                      : hw.status === 'submitted'
                      ? 'Submitted'
                      : 'Pending Submission'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PTM, NOTICES & LEAVE NOTE */}
      {tab === 'leave-ptm' && (
        <div key="tab-leave-ptm" className="grid grid-cols-1 lg:grid-cols-12 gap-5 tab-transition-enter">
          <div className="lg:col-span-6 space-y-5">
            <div className="glass-panel rounded-3xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-700" />
                <span>Upcoming PTM Schedules</span>
              </h2>
              {!data.ptm_schedules?.length ? (
                <p className="text-xs text-slate-600">No upcoming PTM meetings scheduled right now.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.ptm_schedules.map((p: any, idx: number) => (
                    <div
                      key={p.id}
                      style={{ '--stagger-i': idx } as React.CSSProperties}
                      className="glass-card rounded-2xl p-3.5 text-xs space-y-1 stagger-item list-row-interactive"
                    >
                      <div className="font-bold text-slate-900">{p.title}</div>
                      <div className="text-indigo-800 font-semibold">
                        {p.meeting_date || p.date} • {p.time_slot} ({p.mode})
                      </div>
                      <div className="text-slate-600">{p.location || p.location_or_link || p.agenda}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="glass-panel rounded-3xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Bell className="w-4 h-4 text-emerald-700" />
                <span>School Notices</span>
              </h2>
              {!data.announcements?.length ? (
                <p className="text-xs text-slate-600">No announcements posted yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.announcements.map((ann: any, idx: number) => (
                    <div
                      key={ann.id}
                      style={{ '--stagger-i': idx } as React.CSSProperties}
                      className="glass-card rounded-2xl p-3.5 text-xs space-y-1 stagger-item list-row-interactive"
                    >
                      <div className="font-bold text-slate-900">{ann.title}</div>
                      <p className="text-slate-700 leading-relaxed">{ann.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Parent Leave Note Submission */}
          <div className="lg:col-span-6 glass-panel rounded-3xl p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Submit Guardian Leave Note</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Inform the class teacher if {child.name} will be absent.
              </p>
            </div>

            <form onSubmit={handleLeaveSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Type</label>
                  <select
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl glass-input text-slate-900"
                  >
                    <option value="family">Family</option>
                    <option value="sick">Medical</option>
                    <option value="academic">Academic</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">From</label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl glass-input text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">To</label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl glass-input text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Reason</label>
                <textarea
                  rows={3}
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="Enter reason for absence..."
                  required
                  className="w-full px-3 py-2 rounded-xl glass-input text-slate-900"
                />
              </div>

              {leaveMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-900 font-semibold">
                  {leaveMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={submittingLeave}
                className="px-4 py-2.5 rounded-xl glass-jewel-emerald text-white font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submittingLeave ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>Send Leave Note</span>
              </button>
            </form>

            {Array.isArray(data.leave_requests) && data.leave_requests.length > 0 && (
              <div className="pt-2 border-t border-white/60 space-y-2">
                <h3 className="text-xs font-bold text-slate-800">Submitted Leave Requests</h3>
                {data.leave_requests.map((lr: any) => (
                  <div key={lr.id} className="glass-card rounded-xl p-3 flex items-center justify-between text-xs gap-2">
                    <div>
                      <div className="font-bold text-slate-900">
                        {lr.from_date} to {lr.to_date}
                      </div>
                      <div className="text-slate-600">{lr.reason}</div>
                    </div>
                    <span className="glass-pill px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase text-slate-800 shrink-0">
                      {lr.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
