import React from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  FileCheck2,
  HelpCircle,
  CalendarCheck,
  Users,
  Award,
  Menu,
  ShieldCheck,
  MessagesSquare,
} from 'lucide-react';
import { isSuperAdminUser } from '../../utils/rbac';
import { usePreferences } from '../../context/PreferencesContext';

interface MobileBottomNavProps {
  currentView?: string;
  activeView?: string;
  onNavigate?: (view: string) => void;
  onSelectView?: (view: string) => void;
  onOpenSidebar?: () => void;
  onToggleSidebar?: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentView,
  activeView,
  onNavigate,
  onSelectView,
  onOpenSidebar,
  onToggleSidebar,
}) => {
  const { user, teacher, student, role } = useAuth();
  const { t, language } = usePreferences();
  const active = currentView || activeView || 'dashboard';
  const isSuperAdmin = isSuperAdminUser(user, teacher, student);

  const handleSelect = (viewId: string) => {
    if (onNavigate) onNavigate(viewId);
    if (onSelectView) onSelectView(viewId);
  };

  const handleOpenMenu = () => {
    if (onOpenSidebar) onOpenSidebar();
    if (onToggleSidebar) onToggleSidebar();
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

  if (isParent) {
    return (
      <nav
        id="parent-mobile-bottom-nav"
        aria-label="Parent Mobile Navigation"
        className="lg:hidden fixed bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-2.5 right-2.5 z-30 glass-dock rounded-3xl px-1.5 py-1.5 flex items-center justify-around gap-1 select-none print:hidden"
      >
        <button
          id="btn-parent-mobile-overview"
          type="button"
          onClick={() => handleSelect('dashboard')}
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl text-[10px] transition-all cursor-pointer ${
            active === 'dashboard' || active === 'parent-report'
              ? 'glass-jewel-emerald text-white font-bold'
              : 'text-slate-600 hover:text-slate-950 hover:bg-white/45 active:scale-95'
          }`}
        >
          <LayoutDashboard className="w-4.5 h-4.5 mb-0.5 shrink-0" />
          <span className="truncate max-w-full leading-tight">
            {language === 'hi' ? 'प्रगति' : 'Progress'}
          </span>
        </button>

        <button
          id="btn-parent-mobile-leave-ptm"
          type="button"
          onClick={() => handleSelect('leave-ptm')}
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl text-[10px] transition-all cursor-pointer ${
            active === 'leave-ptm'
              ? 'glass-jewel-emerald text-white font-bold'
              : 'text-slate-600 hover:text-slate-950 hover:bg-white/45 active:scale-95'
          }`}
        >
          <CalendarCheck className="w-4.5 h-4.5 mb-0.5 shrink-0" />
          <span className="truncate max-w-full leading-tight">
            {language === 'hi' ? 'छुट्टी/PTM' : 'Leave & PTM'}
          </span>
        </button>

        <button
          id="btn-parent-mobile-school"
          type="button"
          onClick={() => handleSelect('school-profile')}
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl text-[10px] transition-all cursor-pointer ${
            active === 'school-profile'
              ? 'glass-jewel-emerald text-white font-bold'
              : 'text-slate-600 hover:text-slate-950 hover:bg-white/45 active:scale-95'
          }`}
        >
          <Award className="w-4.5 h-4.5 mb-0.5 shrink-0" />
          <span className="truncate max-w-full leading-tight">
            {language === 'hi' ? 'स्कूल' : 'School'}
          </span>
        </button>

        <button
          id="btn-parent-mobile-menu"
          type="button"
          onClick={handleOpenMenu}
          className="flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl text-[10px] font-medium text-slate-700 hover:text-emerald-700 hover:bg-white/50 active:scale-95 transition-all cursor-pointer"
        >
          <Menu className="w-4.5 h-4.5 mb-0.5 text-emerald-600 shrink-0" />
          <span className="font-semibold text-slate-900 truncate max-w-full leading-tight">
            {language === 'hi' ? 'मेनू' : 'All Tools'}
          </span>
        </button>
      </nav>
    );
  }

  if (isTeacher) {
    return (
      <nav
        id="teacher-mobile-bottom-nav"
        aria-label="Teacher Mobile Navigation"
        className="lg:hidden fixed bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-2.5 right-2.5 z-30 glass-dock rounded-3xl px-1.5 py-1.5 flex items-center justify-around gap-1 select-none print:hidden"
      >
        <button
          id="btn-mobile-overview"
          type="button"
          onClick={() => handleSelect('dashboard')}
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl text-[10px] transition-all cursor-pointer ${
            active === 'dashboard'
              ? 'glass-jewel-indigo text-white font-bold'
              : 'text-slate-600 hover:text-slate-950 hover:bg-white/45 active:scale-95'
          }`}
        >
          <LayoutDashboard className="w-4.5 h-4.5 mb-0.5 shrink-0" />
          <span className="truncate max-w-full leading-tight">{t('menu.overview')}</span>
        </button>

        <button
          id="btn-mobile-students"
          type="button"
          onClick={() => handleSelect('students')}
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl text-[10px] transition-all cursor-pointer ${
            active === 'students'
              ? 'glass-jewel-indigo text-white font-bold'
              : 'text-slate-600 hover:text-slate-950 hover:bg-white/45 active:scale-95'
          }`}
        >
          <Users className="w-4.5 h-4.5 mb-0.5 shrink-0" />
          <span className="truncate max-w-full leading-tight">{t('menu.students')}</span>
        </button>

        <button
          id="btn-mobile-attendance"
          type="button"
          onClick={() => handleSelect('attendance')}
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl text-[10px] transition-all cursor-pointer ${
            active === 'attendance'
              ? 'glass-jewel-indigo text-white font-bold'
              : 'text-slate-600 hover:text-slate-950 hover:bg-white/45 active:scale-95'
          }`}
        >
          <CalendarCheck className="w-4.5 h-4.5 mb-0.5 shrink-0" />
          <span className="truncate max-w-full leading-tight">{t('menu.attendance')}</span>
        </button>

        {isSuperAdmin ? (
          <button
            id="btn-mobile-platform-admin"
            type="button"
            onClick={() => handleSelect('platform-admin')}
            className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl text-[10px] transition-all cursor-pointer ${
              active === 'platform-admin'
                ? 'glass-jewel-emerald text-white font-bold'
                : 'text-emerald-800 font-semibold hover:bg-white/55 active:scale-95'
            }`}
          >
            <ShieldCheck className={`w-4.5 h-4.5 mb-0.5 shrink-0 ${active === 'platform-admin' ? 'text-white' : 'text-emerald-700'}`} />
            <span className="truncate max-w-full leading-tight">{language === 'hi' ? 'एडमिन' : 'Admin'}</span>
          </button>
        ) : (
          <button
            id="btn-mobile-community"
            type="button"
            onClick={() => handleSelect('community')}
            className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl text-[10px] transition-all cursor-pointer ${
              active === 'community'
                ? 'glass-jewel-indigo text-white font-bold'
                : 'text-slate-600 hover:text-slate-950 hover:bg-white/45 active:scale-95'
            }`}
          >
            <MessagesSquare className="w-4.5 h-4.5 mb-0.5 shrink-0" />
            <span className="truncate max-w-full leading-tight">{language === 'hi' ? 'चैट' : 'Class Chat'}</span>
          </button>
        )}

        <button
          id="btn-mobile-all-tools"
          type="button"
          onClick={handleOpenMenu}
          className="flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl text-[10px] font-medium text-slate-700 hover:text-indigo-700 hover:bg-white/50 active:scale-95 transition-all cursor-pointer"
        >
          <Menu className="w-4.5 h-4.5 mb-0.5 text-indigo-600 shrink-0" />
          <span className="font-semibold text-slate-900 truncate max-w-full leading-tight">{language === 'hi' ? 'मेनू' : 'All Tools'}</span>
        </button>
      </nav>
    );
  }

  // Student mobile bottom nav
  return (
    <nav
      id="student-mobile-bottom-nav"
      aria-label="Student Mobile Navigation"
      className="lg:hidden fixed bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-2.5 right-2.5 z-30 glass-dock rounded-3xl px-1.5 py-1.5 flex items-center justify-around gap-1 select-none print:hidden"
    >
      <button
        id="btn-student-mobile-home"
        type="button"
        onClick={() => handleSelect('dashboard')}
        className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl text-[10px] transition-all cursor-pointer ${
          active === 'dashboard'
            ? 'glass-jewel-emerald text-white font-bold'
            : 'text-slate-600 hover:text-slate-950 hover:bg-white/45 active:scale-95'
        }`}
      >
        <LayoutDashboard className="w-4.5 h-4.5 mb-0.5 shrink-0" />
        <span className="truncate max-w-full leading-tight">{t('menu.overview')}</span>
      </button>

      <button
        id="btn-student-mobile-community"
        type="button"
        onClick={() => handleSelect('community')}
        className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl text-[10px] transition-all cursor-pointer ${
          active === 'community'
            ? 'glass-jewel-emerald text-white font-bold'
            : 'text-slate-600 hover:text-slate-950 hover:bg-white/45 active:scale-95'
        }`}
      >
        <MessagesSquare className="w-4.5 h-4.5 mb-0.5 shrink-0" />
        <span className="truncate max-w-full leading-tight">{language === 'hi' ? 'कम्युनिटी' : 'Community'}</span>
      </button>

      <button
        id="btn-student-mobile-assignments"
        type="button"
        onClick={() => handleSelect('assignments')}
        className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl text-[10px] transition-all cursor-pointer ${
          active === 'assignments'
            ? 'glass-jewel-emerald text-white font-bold'
            : 'text-slate-600 hover:text-slate-950 hover:bg-white/45 active:scale-95'
        }`}
      >
        <FileCheck2 className="w-4.5 h-4.5 mb-0.5 shrink-0" />
        <span className="truncate max-w-full leading-tight">{t('menu.assignments')}</span>
      </button>

      {isSuperAdmin ? (
        <button
          id="btn-student-mobile-platform-admin"
          type="button"
          onClick={() => handleSelect('platform-admin')}
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl text-[10px] transition-all cursor-pointer ${
            active === 'platform-admin'
              ? 'glass-jewel-emerald text-white font-bold'
              : 'text-emerald-800 font-semibold hover:bg-white/55 active:scale-95'
          }`}
        >
          <ShieldCheck className={`w-4.5 h-4.5 mb-0.5 shrink-0 ${active === 'platform-admin' ? 'text-white' : 'text-emerald-700'}`} />
          <span className="truncate max-w-full leading-tight">{language === 'hi' ? 'एडमिन' : 'Admin'}</span>
        </button>
      ) : (
        <button
          id="btn-student-mobile-tests"
          type="button"
          onClick={() => handleSelect('tests')}
          className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl text-[10px] transition-all cursor-pointer ${
            active === 'tests'
              ? 'glass-jewel-emerald text-white font-bold'
              : 'text-slate-600 hover:text-slate-950 hover:bg-white/45 active:scale-95'
          }`}
        >
          <HelpCircle className="w-4.5 h-4.5 mb-0.5 shrink-0" />
          <span className="truncate max-w-full leading-tight">{t('menu.tests')}</span>
        </button>
      )}

      <button
        id="btn-student-mobile-all-tools"
        type="button"
        onClick={handleOpenMenu}
        className="flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl text-[10px] font-medium text-slate-700 hover:text-emerald-700 hover:bg-white/50 active:scale-95 transition-all cursor-pointer"
      >
        <Menu className="w-4.5 h-4.5 mb-0.5 text-emerald-600 shrink-0" />
        <span className="font-semibold text-slate-900 truncate max-w-full leading-tight">{language === 'hi' ? 'मेनू' : 'All Tools'}</span>
      </button>
    </nav>
  );
};
