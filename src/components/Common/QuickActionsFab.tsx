import React, { useEffect, useState } from 'react';
import {
  Plus,
  X,
  Search,
  ArrowUp,
  Sparkles,
  FileSpreadsheet,
  CalendarClock,
  CalendarCheck,
  MessageSquarePlus,
  BookOpen,
  Landmark,
} from 'lucide-react';
import { AnimatedOverlay } from './AnimatedModal';
import { useAuth } from '../../context/AuthContext';

interface QuickActionsFabProps {
  onNavigate: (view: string) => void;
  onOpenSearch: () => void;
  onOpenFeedback: () => void;
  sheetOpen: boolean;
  onCloseSheet: () => void;
  onOpenSheet: () => void;
}

export const QuickActionsFab: React.FC<QuickActionsFabProps> = ({
  onNavigate,
  onOpenSearch,
  onOpenFeedback,
  sheetOpen,
  onCloseSheet,
  onOpenSheet,
}) => {
  const { role, user, hasFeature } = useAuth();
  const [fabOpen, setFabOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const upperRole = (role || user?.role || '').toUpperCase();
  const isTeacher = upperRole === 'TEACHER';
  const isParent = upperRole === 'PARENT';

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 220);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const quickActions = isTeacher
    ? [
        {
          id: 'qa-search',
          label: 'Quick Search',
          sub: 'Jump to students, notes or tests',
          icon: Search,
          onClick: onOpenSearch,
        },
        {
          id: 'qa-attendance',
          label: 'Mark Attendance',
          sub: 'Daily classroom roll call',
          icon: CalendarCheck,
          onClick: () => onNavigate('attendance'),
        },
        ...(hasFeature('parent_weekly_report')
          ? [
              {
                id: 'qa-parent-report',
                label: 'WhatsApp Parent Update',
                sub: 'Weekly report & instant guardian alert',
                icon: FileSpreadsheet,
                onClick: () => onNavigate('parent-report'),
              },
            ]
          : []),
        ...(hasFeature('leave_ptm')
          ? [
              {
                id: 'qa-leave-ptm',
                label: 'Leave & PTM Desk',
                sub: 'Approve leave or schedule PTM',
                icon: CalendarClock,
                onClick: () => onNavigate('leave-ptm'),
              },
            ]
          : []),
        {
          id: 'qa-feedback',
          label: 'Send Feedback',
          sub: 'Share ideas with campus admin',
          icon: MessageSquarePlus,
          onClick: onOpenFeedback,
        },
      ]
    : isParent
    ? [
        {
          id: 'qa-parent-overview',
          label: 'Child Weekly Report',
          sub: 'Marks, attendance & PDF report',
          icon: FileSpreadsheet,
          onClick: () => onNavigate('parent-report'),
        },
        {
          id: 'qa-parent-leave',
          label: 'Submit Leave Note',
          sub: 'Send absence note & view PTM',
          icon: CalendarClock,
          onClick: () => onNavigate('leave-ptm'),
        },
        {
          id: 'qa-school-profile',
          label: 'School Information',
          sub: 'Timings, faculty contacts & board',
          icon: Landmark,
          onClick: () => onNavigate('school-profile'),
        },
        {
          id: 'qa-feedback',
          label: 'Send Feedback',
          sub: 'Contact campus team',
          icon: MessageSquarePlus,
          onClick: onOpenFeedback,
        },
      ]
    : [
        {
          id: 'qa-search',
          label: 'Search Library',
          sub: 'Find notes, homework & quizzes',
          icon: Search,
          onClick: onOpenSearch,
        },
        {
          id: 'qa-notes',
          label: 'Study Notes',
          sub: 'Open downloaded materials',
          icon: BookOpen,
          onClick: () => onNavigate('notes'),
        },
        ...(hasFeature('leave_ptm')
          ? [
              {
                id: 'qa-leave-ptm',
                label: 'Leave & PTM',
                sub: 'Request leave or check PTM',
                icon: CalendarClock,
                onClick: () => onNavigate('leave-ptm'),
              },
            ]
          : []),
        {
          id: 'qa-feedback',
          label: 'Send Feedback',
          sub: 'Share suggestions',
          icon: MessageSquarePlus,
          onClick: onOpenFeedback,
        },
      ];

  return (
    <>
      {/* Desktop Speed-Dial Floating Action Button (bottom-left to complement Support FAB at bottom-right) */}
      <div className="hidden lg:flex fixed bottom-5 left-5 z-35 flex-col items-start gap-2.5 print:hidden">
        {fabOpen && (
          <div className="flex flex-col items-start gap-2 mb-1">
            {quickActions.map((act, idx) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.id}
                  type="button"
                  style={{ '--stagger-i': quickActions.length - 1 - idx } as React.CSSProperties}
                  onClick={() => {
                    setFabOpen(false);
                    act.onClick();
                  }}
                  className="anim-fab-item glass-modal rounded-2xl px-3.5 py-2 flex items-center gap-2.5 text-xs font-bold text-slate-900 hover:bg-white/90 shadow-lg cursor-pointer"
                >
                  <span className="w-7 h-7 rounded-xl glass-jewel-indigo text-white flex items-center justify-center shrink-0">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="whitespace-nowrap">{act.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            id="desktop-quick-fab-btn"
            type="button"
            onClick={() => setFabOpen((v) => !v)}
            aria-expanded={fabOpen}
            aria-label={fabOpen ? 'Close quick actions menu' : 'Open quick actions menu'}
            title="Quick Actions"
            className="w-12 h-12 rounded-full glass-jewel-indigo text-white flex items-center justify-center shadow-xl hover:scale-105 cursor-pointer"
          >
            <Plus
              className={`w-5 h-5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                fabOpen ? 'rotate-45' : 'rotate-0'
              }`}
            />
          </button>

          {showScrollTop && (
            <button
              id="desktop-scroll-top-fab"
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="Scroll back to top"
              title="Back to Top"
              className="anim-fab-item w-10 h-10 rounded-full glass-pill text-slate-800 hover:bg-white/90 flex items-center justify-center shadow-md cursor-pointer"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Responsive Quick Actions Bottom Sheet (Slide-up drawer with drag handle) */}
      <AnimatedOverlay
        open={sheetOpen}
        onClose={onCloseSheet}
        variant="bottom-sheet"
        backdropClassName="bg-slate-950/45 backdrop-blur-md"
        panelClassName="w-full sm:max-w-md"
        ariaLabel="Quick actions bottom sheet"
      >
        <div
          id="quick-actions-bottom-sheet"
          className="glass-modal rounded-t-3xl sm:rounded-3xl overflow-hidden pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          {/* Drag Handle Pill */}
          <div className="pt-2.5 pb-1 flex justify-center sm:hidden">
            <div className="w-10 h-1 rounded-full bg-slate-400/60" />
          </div>

          <div className="px-5 py-3 border-b border-white/70 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl glass-jewel-indigo text-white flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Quick Actions</h3>
                <p className="text-[11px] text-slate-600">Instant jump to frequent tools</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseSheet}
              aria-label="Close quick sheet"
              className="p-1.5 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-white/65 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-2 max-h-[65vh] overflow-y-auto">
            {quickActions.map((act, idx) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.id}
                  type="button"
                  style={{ '--stagger-i': idx } as React.CSSProperties}
                  onClick={() => {
                    onCloseSheet();
                    act.onClick();
                  }}
                  className="stagger-item list-row-interactive w-full p-3 rounded-2xl glass-card hover:bg-white/75 flex items-center gap-3 text-left cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-xl glass-pill text-indigo-700 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{act.label}</p>
                    <p className="text-[11px] text-slate-600 truncate">{act.sub}</p>
                  </div>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                onCloseSheet();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="w-full p-2.5 rounded-2xl glass-pill text-xs font-semibold text-slate-700 hover:bg-white/80 flex items-center justify-center gap-1.5 cursor-pointer mt-1"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>Scroll to Top</span>
            </button>
          </div>
        </div>
      </AnimatedOverlay>

      {/* Also allow triggering sheet from custom DOM event */}
      <SheetEventListener onOpenSheet={onOpenSheet} />
    </>
  );
};

const SheetEventListener: React.FC<{ onOpenSheet: () => void }> = ({ onOpenSheet }) => {
  useEffect(() => {
    const handler = () => onOpenSheet();
    window.addEventListener('academiq:open-quick-sheet', handler);
    return () => window.removeEventListener('academiq:open-quick-sheet', handler);
  }, [onOpenSheet]);
  return null;
};
