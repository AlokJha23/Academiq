import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  Bell,
  Search,
  LogOut,
  User,
  Menu,
  X,
  Shield,
  BookOpen,
  Building2,
  ArrowRightLeft,
  ShieldCheck,
  Compass,
  MessageSquarePlus,
  HelpCircle,
} from 'lucide-react';
import { CompactNetworkBadge } from './NetworkStatusIndicator';
import { isSuperAdminUser } from '../../utils/rbac';
import { usePreferences } from '../../context/PreferencesContext';
import { PWAInstallButton } from './PWAInstallButton';
import { useAnimatedPresence } from './AnimatedModal';
import { emitToast } from './ToastContext';

interface NavbarProps {
  onOpenNotifications?: () => void;
  onOpenSearch: () => void;
  onOpenSchoolProfile?: () => void;
  onOpenAdminConsole?: () => void;
  onOpenFeedback?: () => void;
  onOpenLegalHelp?: (tab?: 'privacy' | 'terms' | 'help') => void;
  onReplayTour?: () => void;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  activeView?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  onOpenNotifications,
  onOpenSearch,
  onOpenSchoolProfile,
  onOpenAdminConsole,
  onOpenFeedback,
  onOpenLegalHelp,
  onReplayTour,
  isSidebarOpen,
  onToggleSidebar,
  activeView,
}) => {
  const { user, teacher, student, role, isDemo, logout, unreadNotifsCount, refreshAuth } = useAuth();
  const { language, toggleLanguage, t } = usePreferences();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const userMenuAnim = useAnimatedPresence(showUserMenu, 180);
  const [isSwitchingWorkspace, setIsSwitchingWorkspace] = useState(false);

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

  const displayName = isParent
    ? user?.name || student?.parent_name || 'Parent / Guardian'
    : teacher?.name || student?.name || user?.name || 'User';

  const isAcademyMode = teacher?.active_workspace_mode === 'academy';
  const isSuperAdmin = isSuperAdminUser(user, teacher, student);

  const handleQuickWorkspaceToggle = async () => {
    try {
      setIsSwitchingWorkspace(true);
      const nextMode = isAcademyMode ? 'personal' : 'academy';
      await api.teacher.switchWorkspace(nextMode);
      await refreshAuth();
      emitToast({
        variant: 'success',
        title: 'Workspace Switched',
        message: nextMode === 'academy' ? 'Switched to Academy Shared workspace.' : 'Switched to Personal workspace.',
      });
    } catch (err) {
      console.error('Failed to toggle workspace:', err);
      emitToast({
        variant: 'error',
        message: 'Could not switch workspace right now.',
      });
    } finally {
      setIsSwitchingWorkspace(false);
    }
  };

  const roleLabel = isTeacher ? 'Teacher / Educator' : isParent ? 'Parent / Guardian' : 'Enrolled Student';
  const schoolName = isTeacher
    ? teacher?.academy_name || teacher?.institution || 'Academiq Campus'
    : student?.academy_name || 'Academiq Campus';
  const schoolLogo = (isTeacher ? teacher?.academy_logo : student?.academy_logo) || '/logo.png';

  return (
    <>
      <header className="sticky top-0 z-30 glass-nav border-b pt-[env(safe-area-inset-top)] select-none">
        <div className="h-14 md:h-16 px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-2">
          {/* Left: Mobile hamburger & School Branding */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 md:flex-initial overflow-hidden">
            <button
              id="toggle-sidebar-btn"
              type="button"
              onClick={onToggleSidebar}
              className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-700 hover:text-slate-900 hover:bg-white/60 active:scale-95 transition-all cursor-pointer shrink-0"
              aria-label="Toggle navigation menu"
            >
              {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <button
              id="navbar-school-profile-btn"
              type="button"
              onClick={onOpenSchoolProfile}
              title="Open School / Tuition Profile"
              className="flex items-center gap-2 min-w-0 flex-1 md:flex-initial overflow-hidden text-left hover:opacity-90 transition-opacity cursor-pointer"
            >
              <img
                id="navbar-school-logo"
                src={schoolLogo}
                alt={`${schoolName} Logo`}
                referrerPolicy="no-referrer"
                className="no-glass w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 rounded-xl object-contain p-0.5 shadow-sm shrink-0 bg-white/90 backdrop-blur-sm ring-1 ring-white/80"
              />
              <div className="min-w-0 flex-1 md:flex-initial md:max-w-[175px] lg:max-w-[250px] xl:max-w-[340px] overflow-hidden">
                <span
                  id="navbar-school-name"
                  className="font-bold text-slate-900 text-sm sm:text-base leading-tight block truncate"
                  title={schoolName}
                >
                  {schoolName}
                </span>
                <span className="block text-[10px] sm:text-[11px] font-medium text-slate-600 truncate">
                  {isTeacher
                    ? teacher?.academy_code
                      ? `School Code: ${teacher.academy_code}`
                      : 'Faculty Portal'
                    : isParent
                    ? student?.name
                      ? `Parent Portal • Ward: ${student.name}`
                      : 'Parent / Guardian Portal'
                    : student?.class_name
                    ? `${student.class_name} • ${student.academy_code ? `Code: ${student.academy_code}` : 'Student Portal'}`
                    : 'Student Learning Portal'}
                </span>
              </div>
            </button>
          </div>

          {/* Middle: Expandable Search Trigger (Tablet & Desktop, hidden for read-only Parent role) */}
          <div className="flex-1 min-w-[110px] max-w-sm hover:max-w-md focus-within:max-w-md mx-2 lg:mx-4 hidden md:block transition-[max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
            {!isParent ? (
              <button
                id="global-search-trigger-btn"
                type="button"
                onClick={onOpenSearch}
                className="w-full glass-search-expand flex items-center justify-between px-3.5 py-1.5 rounded-xl glass-input border text-slate-600 text-xs hover:bg-white/80 hover:border-white hover:shadow-md transition-all cursor-pointer"
              >
                <span className="flex items-center gap-2 truncate min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="truncate">{t('nav.searchPlaceholder')}</span>
                </span>
                <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-[10px] font-mono glass-pill rounded text-slate-700 shrink-0 ml-2">
                  ⌘K
                </kbd>
              </button>
            ) : (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full glass-pill text-xs font-semibold text-emerald-800">
                <User className="w-3.5 h-3.5" />
                <span>Parent / Guardian Read-Only Portal</span>
              </div>
            )}
          </div>

          {/* Right: Desktop/Tablet Inline Tools + Always-Visible Primary Actions */}
          <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2 shrink-0">
            {/* Tablet & Desktop Utility Strip (hidden on small mobile phones so nothing overlaps or clips) */}
            <div className="hidden md:flex items-center gap-1.5 lg:gap-2 shrink-0">
              {isSuperAdmin && onOpenAdminConsole && (
                <button
                  id="navbar-admin-console-btn"
                  type="button"
                  onClick={onOpenAdminConsole}
                  className={`inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                    activeView === 'platform-admin'
                      ? 'glass-jewel-emerald text-white'
                      : 'glass-pill text-emerald-800 border-emerald-300/60 hover:bg-white/80'
                  }`}
                  title="Open Owner Admin Control Center"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden xl:inline">Admin Console</span>
                  <span className="xl:hidden">Admin</span>
                </button>
              )}

              {isTeacher && (
                <button
                  id="navbar-workspace-toggle-btn"
                  type="button"
                  disabled={isSwitchingWorkspace}
                  onClick={handleQuickWorkspaceToggle}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full glass-pill text-xs font-semibold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                    isAcademyMode
                      ? 'text-indigo-800 border-indigo-200/70 hover:bg-white/80'
                      : 'text-emerald-800 border-emerald-200/70 hover:bg-white/80'
                  }`}
                  title="Click to toggle between Personal and Academy Shared workspace"
                >
                  {isAcademyMode ? (
                    <Building2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  ) : (
                    <User className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  )}
                  <span className="hidden xl:inline">
                    {isAcademyMode ? 'Academy Shared' : 'Personal Mode'}
                  </span>
                  <span className="xl:hidden">
                    {isAcademyMode ? 'Academy' : 'Personal'}
                  </span>
                  <ArrowRightLeft className="w-3 h-3 text-slate-500 shrink-0" />
                </button>
              )}

              <CompactNetworkBadge />

              <PWAInstallButton variant="compact" />

              <button
                id="navbar-language-toggle-btn"
                type="button"
                onClick={toggleLanguage}
                title={language === 'hi' ? 'Switch to English' : 'हिन्दी में बदलें'}
                aria-label="Toggle language between English and Hindi"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl glass-pill hover:bg-white/80 text-slate-900 text-[11px] font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <span>{language === 'hi' ? 'हिं' : 'EN'}</span>
              </button>
            </div>

            {/* Sticky Top Offline Badge on Mobile when offline (always stays visible at top while scrolling, zero blocking popup) */}
            <div className="md:hidden shrink-0">
              <CompactNetworkBadge stickyOfflineOnly />
            </div>

            {/* Mobile search icon */}
            <button
              id="mobile-navbar-search-btn"
              type="button"
              onClick={onOpenSearch}
              className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-700 hover:bg-white/60 cursor-pointer shrink-0"
              aria-label="Search"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Notification Bell */}
            <div className="relative shrink-0">
              <button
                id="notifications-bell-btn"
                type="button"
                onClick={onOpenNotifications}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-700 hover:text-slate-900 hover:bg-white/60 active:scale-95 transition-all relative cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifsCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full ring-2 ring-white animate-pulse" />
                )}
              </button>
            </div>

            {/* User Info & Dropdown */}
            <div className="relative shrink-0">
              <button
                id="user-profile-menu-btn"
                type="button"
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 p-1 rounded-xl hover:bg-white/60 transition-colors text-left cursor-pointer min-h-[40px]"
              >
                {user?.profile_photo ? (
                  <img
                    src={user.profile_photo}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover ring-2 ring-white/80 shrink-0"
                  />
                ) : (
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-xs shrink-0 ${
                      isTeacher ? 'bg-indigo-600' : 'bg-emerald-600'
                    }`}
                  >
                    {displayName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="hidden lg:block min-w-0">
                  <span className="block text-xs font-semibold text-slate-900 leading-tight truncate max-w-[130px]">
                    {displayName}{isDemo ? ' (Demo)' : ''}
                  </span>
                  <span className="block text-[11px] text-slate-600 leading-tight truncate max-w-[140px]">
                    {isTeacher
                      ? teacher?.subject || 'All Subjects'
                      : isParent
                      ? 'Parent / Guardian'
                      : `${student?.class_name || 'Class'} (${student?.student_id || ''})`}
                  </span>
                </div>
              </button>

              {userMenuAnim.mounted && (
                <>
                  <div
                    id="user-menu-backdrop"
                    data-anim-stage={userMenuAnim.stage}
                    onClick={() => setShowUserMenu(false)}
                    className={`fixed inset-0 z-40 ${
                      userMenuAnim.stage === 'enter' ? 'anim-backdrop-enter' : 'anim-backdrop-exit'
                    }`}
                  />
                  <div
                    id="user-profile-dropdown"
                    data-anim-stage={userMenuAnim.stage}
                    className={`absolute right-0 mt-2 w-60 max-w-[calc(100vw-1.5rem)] glass-modal rounded-2xl py-1.5 text-xs text-slate-700 z-50 ${
                      userMenuAnim.stage === 'enter'
                        ? 'anim-drawer-topright-enter'
                        : 'anim-drawer-topright-exit'
                    }`}
                  >
                    <div className="px-3 py-2 border-b border-slate-200/60">
                      <p className="font-semibold text-slate-900 truncate">{displayName}</p>
                      <p className="text-slate-500 text-[11px] truncate">{user?.email}</p>
                      <div className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-white/70 border border-white/80 text-slate-700">
                        {isTeacher ? (
                          <Shield className="w-3 h-3 text-indigo-600" />
                        ) : (
                          <BookOpen className="w-3 h-3 text-emerald-600" />
                        )}
                        <span>{roleLabel}</span>
                      </div>
                    </div>

                    <div className="py-1">
                      {isSuperAdmin && onOpenAdminConsole && (
                        <button
                          id="navbar-dropdown-admin-btn"
                          type="button"
                          onClick={() => {
                            setShowUserMenu(false);
                            onOpenAdminConsole();
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-emerald-50 text-emerald-700 font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                          <span>{t('menu.admin')}</span>
                        </button>
                      )}
                      {onReplayTour && (
                        <button
                          id="navbar-dropdown-tour-btn"
                          type="button"
                          onClick={() => {
                            setShowUserMenu(false);
                            onReplayTour();
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-indigo-50 text-slate-700 font-medium flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <Compass className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span>{t('nav.quickTour')}</span>
                        </button>
                      )}
                      {onOpenFeedback && (
                        <button
                          id="navbar-dropdown-feedback-btn"
                          type="button"
                          onClick={() => {
                            setShowUserMenu(false);
                            onOpenFeedback();
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-emerald-50 text-slate-700 font-medium flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <MessageSquarePlus className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{t('nav.sendFeedback')}</span>
                        </button>
                      )}
                      {onOpenLegalHelp && (
                        <button
                          id="navbar-dropdown-help-btn"
                          type="button"
                          onClick={() => {
                            setShowUserMenu(false);
                            onOpenLegalHelp('help');
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-amber-50 text-slate-700 font-medium flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <HelpCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>{t('nav.privacyTermsHelp')}</span>
                        </button>
                      )}
                      <div className="my-1 border-t border-slate-200/60" />
                      <button
                        id="navbar-logout-btn"
                        type="button"
                        onClick={() => {
                          setShowUserMenu(false);
                          logout();
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-red-50 text-red-600 font-medium flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('nav.signOut')}</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Quick Controls Bar (Android & iPhone): every tool clearly shown with zero overlap or clipping */}
      <div
        id="mobile-quick-controls-bar"
        className="md:hidden w-full glass-nav border-b px-3 py-2 flex flex-wrap items-center justify-between gap-1.5 select-none"
      >
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {isSuperAdmin && onOpenAdminConsole && (
            <button
              id="mobile-admin-console-btn"
              type="button"
              onClick={onOpenAdminConsole}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                activeView === 'platform-admin'
                  ? 'glass-jewel-emerald text-white'
                  : 'glass-pill text-emerald-800 border-emerald-300/60 hover:bg-white/80'
              }`}
              title="Open Owner Admin Control Center"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Admin</span>
            </button>
          )}

          {isTeacher && (
            <button
              id="mobile-workspace-toggle-btn"
              type="button"
              disabled={isSwitchingWorkspace}
              onClick={handleQuickWorkspaceToggle}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full glass-pill text-[11px] font-semibold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                isAcademyMode
                  ? 'text-indigo-800 border-indigo-200/70'
                  : 'text-emerald-800 border-emerald-200/70'
              }`}
              title="Switch between Personal and Academy Shared workspace"
            >
              {isAcademyMode ? (
                <Building2 className="w-3 h-3 text-indigo-600 shrink-0" />
              ) : (
                <User className="w-3 h-3 text-emerald-600 shrink-0" />
              )}
              <span>{isAcademyMode ? 'Academy' : 'Personal'}</span>
              <ArrowRightLeft className="w-2.5 h-2.5 text-slate-500 shrink-0" />
            </button>
          )}

          <CompactNetworkBadge showLabelOnMobile />
        </div>

        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          <button
            id="mobile-quick-sheet-btn"
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('academiq:open-quick-sheet'))}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full glass-pill hover:bg-white/85 text-indigo-800 text-[11px] font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span>Quick</span>
          </button>

          <PWAInstallButton variant="chip" />

          <button
            id="mobile-language-toggle-btn"
            type="button"
            onClick={toggleLanguage}
            title={language === 'hi' ? 'Switch to English' : 'हिन्दी में बदलें'}
            aria-label="Toggle language between English and Hindi"
            className="inline-flex items-center justify-center px-2.5 py-1 rounded-full glass-pill hover:bg-white/85 text-slate-900 text-[11px] font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            {language === 'hi' ? 'हिं' : 'EN'}
          </button>
        </div>
      </div>
    </>
  );
};
