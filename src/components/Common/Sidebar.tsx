import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { isSuperAdminUser } from '../../utils/rbac';
import { getPathForView } from '../../utils/appRoutes';
import {
  LayoutDashboard,
  LayoutGrid,
  Users,
  Layers,
  CalendarCheck,
  BookOpen,
  FileCheck2,
  HelpCircle,
  Award,
  Megaphone,
  FileText,
  User,
  Settings,
  ShieldCheck,
  MessageSquare,
  MessagesSquare,
  Camera,
  Building2,
  Landmark,
  CalendarClock,
  FileSpreadsheet,
  Trophy,
  Timer,
  GraduationCap,
  X,
  Compass,
  MessageSquarePlus,
  Shield,
  ChevronDown,
} from 'lucide-react';
import { usePreferences } from '../../context/PreferencesContext';
import { useAnimatedPresence } from './AnimatedModal';

interface SidebarProps {
  currentView?: string;
  activeView?: string;
  onNavigate?: (view: string) => void;
  onSelectView?: (view: string) => void;
  onOpenFeedback?: () => void;
  onOpenLegalHelp?: (tab?: 'privacy' | 'terms' | 'help') => void;
  onReplayTour?: () => void;
  isOpen: boolean;
  onClose: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
  defaultOpen?: boolean;
}

const SIDEBAR_GROUPS_STORAGE_KEY = 'academiq_sidebar_groups_v1';

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  activeView,
  onNavigate,
  onSelectView,
  onOpenFeedback,
  onOpenLegalHelp,
  onReplayTour,
  isOpen,
  onClose,
}) => {
  const { user, teacher, student, role, hasFeature } = useAuth();
  const { t, language } = usePreferences();
  const isHi = language === 'hi';
  const current = currentView || activeView || 'dashboard';
  const backdropAnim = useAnimatedPresence(isOpen, 200);

  const handleSelect = (viewId: string) => {
    if (onNavigate) onNavigate(viewId);
    if (onSelectView) onSelectView(viewId);
    onClose();
  };

  const isTeacher =
    role === 'TEACHER' ||
    user?.role === 'TEACHER' ||
    role?.toLowerCase() === 'teacher' ||
    user?.role?.toLowerCase() === 'teacher';

  const isParent =
    role === 'PARENT' ||
    user?.role === 'PARENT' ||
    role?.toLowerCase() === 'parent' ||
    user?.role?.toLowerCase() === 'parent';

  const canUseLeavePtm = hasFeature('leave_ptm');
  const canUseParentReport = hasFeature('parent_weekly_report');

  const navGroups: NavGroup[] = useMemo(() => {
    if (isTeacher) {
      return [
        {
          id: 'teacher-daily',
          label: isHi ? 'रोज़ के काम' : 'Daily Work',
          defaultOpen: true,
          items: [
            { id: 'dashboard', label: t('menu.overview'), icon: LayoutDashboard },
            { id: 'attendance', label: t('menu.attendance'), icon: CalendarCheck },
            { id: 'students', label: t('menu.students'), icon: Users },
            { id: 'classes', label: t('menu.classes'), icon: Layers },
            { id: 'seat-map', label: t('menu.seatMap'), icon: LayoutGrid },
          ],
        },
        {
          id: 'teacher-teaching',
          label: isHi ? 'पढ़ाई और टेस्ट' : 'Teaching',
          defaultOpen: true,
          items: [
            { id: 'notes', label: t('menu.materials'), icon: BookOpen },
            { id: 'assignments', label: t('menu.assignments'), icon: FileCheck2 },
            { id: 'tests', label: t('menu.tests'), icon: HelpCircle },
            { id: 'marks', label: t('menu.marks'), icon: Award },
            { id: 'doubts', label: t('menu.doubts'), icon: MessageSquare },
          ],
        },
        {
          id: 'teacher-life',
          label: isHi ? 'स्कूल गतिविधियाँ' : 'School Life',
          defaultOpen: false,
          items: [
            { id: 'announcements', label: t('menu.announcements'), icon: Megaphone },
            { id: 'community', label: t('menu.community'), icon: MessagesSquare },
            { id: 'gallery', label: t('menu.gallery'), icon: Camera },
            { id: 'leaderboard', label: t('menu.leaderboard'), icon: Trophy },
            ...(canUseLeavePtm
              ? [{ id: 'leave-ptm', label: t('menu.leavePtm'), icon: CalendarClock }]
              : []),
          ],
        },
        {
          id: 'teacher-more',
          label: isHi ? 'रिपोर्ट व सेटिंग्स' : 'More & Settings',
          defaultOpen: false,
          items: [
            { id: 'reports', label: t('menu.reports'), icon: FileText },
            ...(canUseParentReport
              ? [{ id: 'parent-report', label: t('menu.parentReports'), icon: FileSpreadsheet }]
              : []),
            { id: 'promotion', label: t('menu.promotion'), icon: GraduationCap },
            { id: 'school-profile', label: t('menu.schoolProfile'), icon: Landmark },
            { id: 'staff', label: t('menu.academy'), icon: Building2 },
            { id: 'profile', label: t('menu.profile'), icon: Settings },
          ],
        },
      ];
    }

    if (isParent) {
      return [
        {
          id: 'parent-main',
          label: isHi ? 'अभिभावक पोर्टल' : 'Parent Portal',
          defaultOpen: true,
          items: [
            { id: 'dashboard', label: isHi ? 'बच्चे की प्रगति' : 'Child Progress', icon: LayoutDashboard },
            { id: 'parent-report', label: isHi ? 'साप्ताहिक रिपोर्ट' : 'Weekly Report & PDF', icon: FileSpreadsheet },
            { id: 'leave-ptm', label: isHi ? 'छुट्टी व PTM' : 'Leave & PTM', icon: CalendarClock },
            { id: 'school-profile', label: t('menu.schoolProfile'), icon: Landmark },
          ],
        },
      ];
    }

    return [
      {
        id: 'student-learning',
        label: isHi ? 'मेरी पढ़ाई' : 'My Learning',
        defaultOpen: true,
        items: [
          { id: 'dashboard', label: t('menu.overview'), icon: LayoutDashboard },
          { id: 'study-planner', label: t('menu.studyPlanner'), icon: Timer },
          { id: 'notes', label: t('menu.materials'), icon: BookOpen },
          { id: 'assignments', label: t('menu.assignments'), icon: FileCheck2 },
          { id: 'tests', label: t('menu.tests'), icon: HelpCircle },
          { id: 'doubts', label: t('menu.doubts'), icon: MessageSquare },
        ],
      },
      {
        id: 'student-progress',
        label: isHi ? 'प्रगति और क्लास' : 'Progress & Class',
        defaultOpen: true,
        items: [
          { id: 'attendance', label: t('menu.attendance'), icon: CalendarCheck },
          { id: 'marks', label: t('menu.marks'), icon: Award },
          { id: 'announcements', label: t('menu.announcements'), icon: Megaphone },
          { id: 'community', label: t('menu.community'), icon: MessagesSquare },
          { id: 'gallery', label: t('menu.gallery'), icon: Camera },
          { id: 'leaderboard', label: t('menu.leaderboard'), icon: Trophy },
          { id: 'classmates', label: t('menu.classmates'), icon: Users },
        ],
      },
      {
        id: 'student-more',
        label: isHi ? 'अन्य व प्रोफाइल' : 'More & Profile',
        defaultOpen: false,
        items: [
          ...(canUseLeavePtm
            ? [{ id: 'leave-ptm', label: t('menu.leavePtm'), icon: CalendarClock }]
            : []),
          ...(canUseParentReport
            ? [{ id: 'parent-report', label: t('menu.parentReports'), icon: FileSpreadsheet }]
            : []),
          { id: 'school-profile', label: t('menu.schoolProfile'), icon: Landmark },
          { id: 'profile', label: t('menu.profile'), icon: User },
        ],
      },
    ];
  }, [isTeacher, isParent, isHi, t, canUseLeavePtm, canUseParentReport]);

  // Persist user's group open/close preferences
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(SIDEBAR_GROUPS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });

  // Always auto-open the group containing the currently active page
  useEffect(() => {
    const activeGroup = navGroups.find((g) => g.items.some((item) => item.id === current));
    if (!activeGroup) return;
    setOpenGroups((prev) => {
      if (prev[activeGroup.id] === true) return prev;
      return { ...prev, [activeGroup.id]: true };
    });
  }, [current, navGroups]);

  const isGroupOpen = (group: NavGroup) => {
    if (isParent) return true;
    if (group.items.some((item) => item.id === current)) return true;
    if (typeof openGroups[group.id] === 'boolean') return openGroups[group.id];
    return Boolean(group.defaultOpen);
  };

  const toggleGroup = (group: NavGroup) => {
    const currentlyOpen = isGroupOpen(group);
    setOpenGroups((prev) => {
      const next = { ...prev, [group.id]: !currentlyOpen };
      try {
        localStorage.setItem(SIDEBAR_GROUPS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const isSuperAdmin = isSuperAdminUser(user, teacher, student);

  const renderNavButton = (item: NavItem, idx: number) => {
    const Icon = item.icon;
    const isActive = current === item.id;
    const isAdminItem = item.id === 'platform-admin';
    const itemHref = isAdminItem ? null : getPathForView(item.id);
    const sharedClassName = `w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors group cursor-pointer ${
      isActive
        ? isAdminItem
          ? 'glass-jewel-emerald text-white font-semibold'
          : isTeacher
          ? 'glass-jewel-indigo text-white font-semibold'
          : 'glass-jewel-emerald text-white font-semibold'
        : isAdminItem
        ? 'bg-emerald-500/12 text-emerald-900 border border-emerald-300/60 hover:bg-emerald-500/20'
        : 'text-slate-700 hover:text-slate-950 hover:bg-white/60 active:bg-white/80'
    }`;
    const iconEl = (
      <Icon
        className={`w-4 h-4 shrink-0 ${
          isActive
            ? 'text-white'
            : isAdminItem
            ? 'text-emerald-700'
            : 'text-slate-500 group-hover:text-slate-900'
        }`}
      />
    );

    if (itemHref) {
      return (
        <a
          key={item.id}
          id={`sidebar-nav-${item.id}`}
          href={itemHref}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            handleSelect(item.id);
          }}
          className={sharedClassName}
        >
          {iconEl}
          <span className="truncate">{item.label}</span>
        </a>
      );
    }

    return (
      <button
        key={item.id}
        id={`sidebar-nav-${item.id}`}
        type="button"
        style={{ '--stagger-i': Math.min(idx, 10) } as React.CSSProperties}
        onClick={() => handleSelect(item.id)}
        className={sharedClassName}
      >
        {iconEl}
        <span className="truncate">{item.label}</span>
      </button>
    );
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {backdropAnim.mounted && (
        <div
          id="sidebar-backdrop"
          data-anim-stage={backdropAnim.stage}
          onClick={onClose}
          className={`fixed inset-0 bg-slate-900/25 backdrop-blur-md z-40 lg:hidden ${
            backdropAnim.stage === 'enter' ? 'anim-backdrop-enter' : 'anim-backdrop-exit'
          }`}
        />
      )}

      {/* Sidebar container: Floating Crystal Liquid Glass on Desktop, Full Frosted Drawer on Mobile */}
      <aside
        id="app-sidebar"
        className={`fixed lg:sticky top-0 lg:top-20 bottom-0 lg:bottom-auto lg:h-[calc(100vh-5.75rem)] lg:my-3 lg:ml-3 left-0 z-50 lg:z-20 w-72 lg:w-64 glass-sidebar text-slate-800 border-r lg:border lg:rounded-3xl overflow-hidden flex flex-col justify-between transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] shrink-0 print:hidden ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Top: School Logo & Name + Mobile Close Button */}
        <div className="p-4 border-b border-white/65 bg-white/30 flex items-center justify-between">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <img
              src={(isTeacher ? teacher?.academy_logo : student?.academy_logo) || '/logo.png'}
              alt={
                isTeacher
                  ? teacher?.academy_name || teacher?.institution || 'School Logo'
                  : student?.academy_name || 'School Logo'
              }
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl object-contain bg-white/85 p-0.5 shrink-0 ring-1 ring-white shadow-xs"
            />
            <div className="overflow-hidden">
              <span className="block text-xs font-extrabold text-slate-900 truncate">
                {isTeacher
                  ? teacher?.academy_name || teacher?.institution || 'Academiq Campus'
                  : student?.academy_name || 'Academiq Campus'}
              </span>
              <span className="block text-[11px] font-medium text-slate-600 truncate">
                {isTeacher
                  ? `Teacher: ${teacher?.teacher_id || 'teacher001'}`
                  : isParent
                  ? `Parent: ${student?.parent_name || user?.name || 'Guardian'}`
                  : `${student?.class_name || 'Student'} · ID: ${student?.student_id || 'STU-001'}`}
              </span>
            </div>
          </div>

          <button
            id="close-sidebar-mobile-btn"
            type="button"
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-white/60 transition-colors"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Middle: Grouped Collapsible Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-3 scrollbar-thin">
          {isSuperAdmin && (
            <div>
              {renderNavButton(
                { id: 'platform-admin', label: t('menu.admin'), icon: ShieldCheck },
                0
              )}
            </div>
          )}

          {navGroups.map((group, groupIdx) => {
            const expanded = isGroupOpen(group);
            return (
              <div
                key={group.id}
                className={groupIdx > 0 ? 'pt-2 border-t border-white/55' : ''}
              >
                {!isParent ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group)}
                    aria-expanded={expanded}
                    className="w-full flex items-center justify-between px-2.5 pb-1.5 text-[11px] font-bold tracking-wide text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                  >
                    <span className="truncate">{group.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${
                        expanded ? 'rotate-0' : '-rotate-90'
                      }`}
                    />
                  </button>
                ) : (
                  <div className="px-2.5 pb-1.5 text-[11px] font-bold tracking-wide text-slate-600">
                    {group.label}
                  </div>
                )}

                {expanded && (
                  <div className="space-y-0.5">
                    {group.items.map((item, idx) => renderNavButton(item, idx))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Quick Help, Tour & Feedback Strip */}
        {(onOpenFeedback || onOpenLegalHelp || onReplayTour) && (
          <div className="px-3 py-2.5 border-t border-white/65 bg-white/25 flex flex-wrap gap-1.5">
            {onReplayTour && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReplayTour();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-pill hover:bg-white/75 text-[10px] font-semibold text-slate-800 cursor-pointer"
              >
                <Compass className="w-3 h-3 text-amber-600" />
                <span>{isHi ? 'टूर' : 'Tour'}</span>
              </button>
            )}
            {onOpenFeedback && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFeedback();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-pill hover:bg-white/75 text-[10px] font-semibold text-slate-800 cursor-pointer"
              >
                <MessageSquarePlus className="w-3 h-3 text-emerald-600" />
                <span>{isHi ? 'फीडबैक' : 'Feedback'}</span>
              </button>
            )}
            {onOpenLegalHelp && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLegalHelp('privacy');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-pill hover:bg-white/75 text-[10px] font-semibold text-slate-800 cursor-pointer"
              >
                <Shield className="w-3 h-3 text-indigo-700" />
                <span>{isHi ? 'प्राइवेसी/सहायता' : 'Legal & FAQ'}</span>
              </button>
            )}
          </div>
        )}

        {/* Bottom: Credits & Contact requested by user */}
        <div className="p-3.5 border-t border-white/65 bg-white/30 text-[11px] text-slate-700 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-slate-800 font-semibold">Build by <strong className="text-indigo-700">"Alok"</strong></span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-800 border border-emerald-400/40 font-mono font-bold">Offline-Ready</span>
          </div>
          <div className="text-[10px] text-slate-600 truncate">
            "For More Details" - <a href="mailto:alokkumar02012@gmail.com" className="text-emerald-700 font-semibold hover:underline">alokkumar02012@gmail.com</a>
          </div>
        </div>
      </aside>
    </>
  );
};
