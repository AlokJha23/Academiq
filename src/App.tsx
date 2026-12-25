import React, { useState, useEffect, Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PreferencesProvider, usePreferences } from './context/PreferencesContext';
import { LoginView } from './components/Auth/LoginView';
import { ForcePasswordChangeModal } from './components/Auth/ForcePasswordChangeModal';
import { PasscodeNoticeModal } from './components/Auth/PasscodeNoticeModal';
import { Navbar } from './components/Common/Navbar';
import { Sidebar } from './components/Common/Sidebar';
import { MobileBottomNav } from './components/Common/MobileBottomNav';
import { NotificationDrawer } from './components/Common/NotificationDrawer';
import { GlobalSearchModal } from './components/Common/GlobalSearchModal';
import { NetworkStatusIndicator } from './components/Common/NetworkStatusIndicator';
import { SupportChatWidget } from './components/Common/SupportChatWidget';
import { CookieConsentBanner } from './components/Common/CookieConsentBanner';
import { NotFoundPage } from './components/Common/NotFoundPage';
import { LegalHelpModal, LegalHelpTab } from './components/Common/LegalHelpModal';
import { FeedbackModal } from './components/Common/FeedbackModal';
import { OnboardingTourModal } from './components/Common/OnboardingTourModal';
import { PrivacyPolicyPage } from './components/Common/PrivacyPolicyPage';
import { WorkspaceSkeleton } from './components/Common/AnimatedModal';
import { ToastProvider, emitToast } from './components/Common/ToastContext';
import { QuickActionsFab } from './components/Common/QuickActionsFab';
import { isViewAllowedForRole, isSuperAdminUser } from './utils/rbac';
import {
  getRouteSeoMetadata,
  isKnownSeoRoute,
  normalizeSeoPath,
  resolvePublicOrigin,
} from './seo/metadata';

// Primary dashboards stay eager for instant first paint; secondary views load on-demand
import { TeacherDashboard } from './components/Teacher/TeacherDashboard';
import { StudentDashboard } from './components/Student/StudentDashboard';

const PlatformAdminConsole = lazy(() =>
  import('./components/Admin/PlatformAdminConsole').then((m) => ({ default: m.PlatformAdminConsole }))
);
const StudentCommunityHub = lazy(() =>
  import('./components/Common/StudentCommunityHub').then((m) => ({ default: m.StudentCommunityHub }))
);
const ClassGallery = lazy(() =>
  import('./components/Common/ClassGallery').then((m) => ({ default: m.ClassGallery }))
);
const StreaksBadgesHub = lazy(() =>
  import('./components/Common/StreaksBadgesHub').then((m) => ({ default: m.StreaksBadgesHub }))
);
const ClassMembersDirectory = lazy(() =>
  import('./components/Student/ClassMembersDirectory').then((m) => ({ default: m.ClassMembersDirectory }))
);
const AcademicPromotionConsole = lazy(() =>
  import('./components/Common/AcademicPromotionConsole').then((m) => ({ default: m.AcademicPromotionConsole }))
);
const StudyPlannerHub = lazy(() =>
  import('./components/Student/StudyPlannerHub').then((m) => ({ default: m.StudyPlannerHub }))
);
const SchoolProfileSection = lazy(() =>
  import('./components/Common/SchoolProfileSection').then((m) => ({ default: m.SchoolProfileSection }))
);
const LeaveAndPtmPanel = lazy(() =>
  import('./components/Common/LeaveAndPtmPanel').then((m) => ({ default: m.LeaveAndPtmPanel }))
);
const ParentReportHub = lazy(() =>
  import('./components/Common/ParentReportHub').then((m) => ({ default: m.ParentReportHub }))
);
const ParentDashboard = lazy(() =>
  import('./components/Parent/ParentDashboard').then((m) => ({ default: m.ParentDashboard }))
);

// Lazy-loaded Teacher Views
const StudentManagement = lazy(() =>
  import('./components/Teacher/StudentManagement').then((m) => ({ default: m.StudentManagement }))
);
const ClassManagement = lazy(() =>
  import('./components/Teacher/ClassManagement').then((m) => ({ default: m.ClassManagement }))
);
const SeatMapManager = lazy(() =>
  import('./components/Teacher/SeatMap/SeatMapManager').then((m) => ({ default: m.SeatMapManager }))
);
const AttendanceTracker = lazy(() =>
  import('./components/Teacher/AttendanceTracker').then((m) => ({ default: m.AttendanceTracker }))
);
const NotesManager = lazy(() =>
  import('./components/Teacher/NotesManager').then((m) => ({ default: m.NotesManager }))
);
const TeacherDoubts = lazy(() =>
  import('./components/Teacher/TeacherDoubts').then((m) => ({ default: m.TeacherDoubts }))
);
const AssignmentManager = lazy(() =>
  import('./components/Teacher/AssignmentManager').then((m) => ({ default: m.AssignmentManager }))
);
const TestManager = lazy(() =>
  import('./components/Teacher/TestManager').then((m) => ({ default: m.TestManager }))
);
const MarksManager = lazy(() =>
  import('./components/Teacher/MarksManager').then((m) => ({ default: m.MarksManager }))
);
const AnnouncementManager = lazy(() =>
  import('./components/Teacher/AnnouncementManager').then((m) => ({ default: m.AnnouncementManager }))
);
const ReportsManager = lazy(() =>
  import('./components/Teacher/ReportsManager').then((m) => ({ default: m.ReportsManager }))
);
const TeacherProfileSettings = lazy(() =>
  import('./components/Teacher/TeacherProfileSettings').then((m) => ({ default: m.TeacherProfileSettings }))
);
const FacultyCollaboration = lazy(() =>
  import('./components/Teacher/FacultyCollaboration').then((m) => ({ default: m.FacultyCollaboration }))
);

// Lazy-loaded Student Views
const StudentNotesLibrary = lazy(() =>
  import('./components/Student/StudentNotesLibrary').then((m) => ({ default: m.StudentNotesLibrary }))
);
const StudentDoubts = lazy(() =>
  import('./components/Student/StudentDoubts').then((m) => ({ default: m.StudentDoubts }))
);
const StudentAssignments = lazy(() =>
  import('./components/Student/StudentAssignments').then((m) => ({ default: m.StudentAssignments }))
);
const StudentTests = lazy(() =>
  import('./components/Student/StudentTests').then((m) => ({ default: m.StudentTests }))
);
const StudentAttendance = lazy(() =>
  import('./components/Student/StudentAttendance').then((m) => ({ default: m.StudentAttendance }))
);
const StudentMarks = lazy(() =>
  import('./components/Student/StudentMarks').then((m) => ({ default: m.StudentMarks }))
);
const StudentAnnouncements = lazy(() =>
  import('./components/Student/StudentAnnouncements').then((m) => ({ default: m.StudentAnnouncements }))
);
const StudentProfile = lazy(() =>
  import('./components/Student/StudentProfile').then((m) => ({ default: m.StudentProfile }))
);

const ViewLoadingFallback: React.FC = () => (
  <WorkspaceSkeleton label="Loading workspace module..." />
);

function isKnownAppPath(pathname: string): boolean {
  return isKnownSeoRoute(pathname);
}

const VIEW_TO_SEO_PATH: Record<string, string> = {
  dashboard: '/',
  tests: '/tests',
  notes: '/notes',
  community: '/community',
  gallery: '/gallery',
};

const AppContent: React.FC = () => {
  const { user, teacher, student, role, isLoading, mustChangePassword, isDemo, loginDemo, logout, setMustChangePassword, hasFeature } = useAuth();
  const { t, language, toggleLanguage } = usePreferences();
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const initialRouteMeta = getRouteSeoMetadata(
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [currentView, setCurrentView] = useState<string>(initialRouteMeta.defaultView || 'dashboard');
  const [initialDetailId, setInitialDetailId] = useState<string | undefined>(undefined);

  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [legalHelpModal, setLegalHelpModal] = useState<{ open: boolean; tab: LegalHelpTab }>({
    open: false,
    tab: 'privacy',
  });
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [navProgressKey, setNavProgressKey] = useState(0);
  const [passcodeNoticeDismissed, setPasscodeNoticeDismissed] = useState(false);

  // Smooth Splash Screen entrance & optical zoom-blur dissolve handoff
  const [splashMinElapsed, setSplashMinElapsed] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
  const [splashOverlayVisible, setSplashOverlayVisible] = useState(true);
  const [splashExiting, setSplashExiting] = useState(false);

  useEffect(() => {
    if (splashMinElapsed) return;
    const tMin = window.setTimeout(() => setSplashMinElapsed(true), 520);
    return () => window.clearTimeout(tMin);
  }, [splashMinElapsed]);

  useEffect(() => {
    if (!isLoading && splashMinElapsed && splashOverlayVisible && !splashExiting) {
      setSplashExiting(true);
    }
  }, [isLoading, splashMinElapsed, splashOverlayVisible, splashExiting]);

  useEffect(() => {
    if (!splashExiting || !splashOverlayVisible) return;
    const tOut = window.setTimeout(() => {
      setSplashOverlayVisible(false);
    }, 340);
    return () => window.clearTimeout(tOut);
  }, [splashExiting, splashOverlayVisible]);

  const isNotFound = !isKnownAppPath(pathname);
  const isPrivacyPolicyRoute = normalizeSeoPath(pathname) === '/privacy-policy';
  const [returnPathFromPrivacy, setReturnPathFromPrivacy] = useState<string>('/');

  const openPrivacyPolicyPage = () => {
    const currentNormalized = normalizeSeoPath(pathname);
    if (currentNormalized !== '/privacy-policy') {
      setReturnPathFromPrivacy(pathname || '/');
    }
    if (window.location.pathname !== '/privacy-policy') {
      window.history.pushState({}, '', '/privacy-policy');
    }
    setPathname('/privacy-policy');
    setIsSidebarOpen(false);
    setLegalHelpModal((prev) => ({ ...prev, open: false }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackFromPrivacyPolicy = () => {
    const target =
      normalizeSeoPath(returnPathFromPrivacy) === '/privacy-policy'
        ? '/'
        : returnPathFromPrivacy || '/';
    window.history.pushState({}, '', target);
    setPathname(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openLegalHelp = (tab: LegalHelpTab = 'privacy') => {
    if (tab === 'privacy') {
      openPrivacyPolicyPage();
      return;
    }
    setLegalHelpModal({ open: true, tab });
  };

  // Auto-open 4-step Onboarding Quick Tour once for first-time authenticated users
  useEffect(() => {
    if (!user || isLoading || mustChangePassword || isNotFound) return;
    const tourKey = `academiq_tour_done_${user.id}`;
    try {
      if (!localStorage.getItem(tourKey)) {
        setTourOpen(true);
      }
    } catch {
      // ignore
    }
  }, [user, isLoading, mustChangePassword, isNotFound]);

  const handleCloseTour = () => {
    setTourOpen(false);
    if (user?.id) {
      try {
        localStorage.setItem(`academiq_tour_done_${user.id}`, '1');
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleReturnHomeFrom404 = () => {
    window.history.pushState({}, '', '/');
    setPathname('/');
  };

  const isFeatureAllowedForView = (view: string) => {
    if (view === 'leave-ptm') return hasFeature('leave_ptm');
    if (view === 'parent-report') return hasFeature('parent_weekly_report');
    return true;
  };

  const handleNavigate = (view: string, detailId?: string) => {
    const effectiveRole = role || user?.role;
    if (
      !isViewAllowedForRole(effectiveRole, view, user?.email, teacher?.email, student?.email) ||
      !isFeatureAllowedForView(view)
    ) {
      console.warn(`[RBAC] Access denied: Role "${effectiveRole}" cannot access view "${view}". Falling back to dashboard.`);
      setCurrentView('dashboard');
      setInitialDetailId(undefined);
      return;
    }
    setCurrentView(view);
    setInitialDetailId(detailId);
    setNavProgressKey((k) => k + 1);

    if (typeof window !== 'undefined' && !isNotFound) {
      const targetPath = VIEW_TO_SEO_PATH[view] || '/';
      if (normalizeSeoPath(window.location.pathname) !== targetPath) {
        window.history.replaceState({}, '', targetPath);
        setPathname(targetPath);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Keep view in sync with role & feature allocation changes
  useEffect(() => {
    if (user) {
      const effectiveRole = role || user.role;
      if (
        !isViewAllowedForRole(effectiveRole, currentView, user.email, teacher?.email, student?.email) ||
        !isFeatureAllowedForView(currentView)
      ) {
        setCurrentView('dashboard');
      }
    }
  }, [user, teacher, student, role, currentView, hasFeature]);

  // Dynamically sync browser title, SEO meta descriptions, canonical URL & OpenGraph/Twitter tags
  useEffect(() => {
    const routeMeta = getRouteSeoMetadata(pathname);
    const schoolName = teacher?.academy_name || teacher?.institution || student?.academy_name;
    const computedTitle =
      isNotFound || !schoolName
        ? routeMeta.title
        : `${schoolName} – ${routeMeta.eyebrow || 'Academiq Learning Suite'}`;

    document.title = computedTitle;

    if (typeof window !== 'undefined') {
      const setMetaTag = (attr: 'name' | 'property', key: string, content: string) => {
        let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
        if (!el) {
          el = document.createElement('meta');
          el.setAttribute(attr, key);
          document.head.appendChild(el);
        }
        el.content = content;
      };

      const origin = resolvePublicOrigin(window.location.origin);
      const canonicalPath = routeMeta.isNotFound ? pathname : routeMeta.path;
      const canonicalUrl = `${origin}${canonicalPath}`;
      const absSocialImg = `${origin}${routeMeta.imagePath}`;

      let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!canonicalLink) {
        canonicalLink = document.createElement('link');
        canonicalLink.rel = 'canonical';
        document.head.appendChild(canonicalLink);
      }
      canonicalLink.href = canonicalUrl;

      setMetaTag('name', 'description', routeMeta.description);
      setMetaTag('name', 'robots', routeMeta.robots || 'index, follow');
      setMetaTag('property', 'og:title', computedTitle);
      setMetaTag('property', 'og:description', routeMeta.ogDescription);
      setMetaTag('property', 'og:url', canonicalUrl);
      setMetaTag('property', 'og:image', absSocialImg);
      setMetaTag('property', 'og:image:secure_url', absSocialImg);
      setMetaTag('property', 'og:image:alt', routeMeta.imageAlt);
      setMetaTag('name', 'twitter:title', computedTitle);
      setMetaTag('name', 'twitter:description', routeMeta.ogDescription);
      setMetaTag('name', 'twitter:image', absSocialImg);
      setMetaTag('name', 'twitter:image:alt', routeMeta.imageAlt);
    }
  }, [isNotFound, pathname, teacher?.academy_name, teacher?.institution, student?.academy_name]);

  if (isPrivacyPolicyRoute) {
    return (
      <>
        <PrivacyPolicyPage onBack={handleBackFromPrivacyPolicy} />
        <CookieConsentBanner />
      </>
    );
  }

  if (isNotFound) {
    return (
      <>
        <NotFoundPage requestedPath={pathname} onGoHome={handleReturnHomeFrom404} />
        <CookieConsentBanner />
      </>
    );
  }

  const splashOverlay = splashOverlayVisible ? (
    <div
      aria-hidden={!isLoading && splashExiting}
      className={`fixed inset-0 z-[100] glass-ambient-crystal overflow-hidden flex flex-col items-center justify-between p-6 text-slate-900 selection:bg-indigo-500 selection:text-white ${
        splashExiting ? 'splash-overlay-exit' : ''
      }`}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="glass-orb absolute -top-28 -left-24 w-96 h-96 rounded-full bg-rose-400/40 blur-3xl" />
        <div className="glass-orb-delayed absolute top-1/4 -right-28 w-96 h-96 rounded-full bg-sky-300/40 blur-3xl" />
        <div className="glass-orb absolute -bottom-24 left-1/3 w-96 h-96 rounded-full bg-emerald-300/38 blur-3xl" />
        <div className="glass-orb-delayed bottom-12 -left-16 w-72 h-72 rounded-full bg-amber-300/32 blur-3xl" />
      </div>

      <div className="w-full" />

      <div className="relative z-10 glass-modal rounded-3xl px-8 py-9 flex flex-col items-center text-center max-w-md w-full mx-auto space-y-5 splash-card-enter">
        <div className="relative soft-float">
          <div className="splash-halo absolute -inset-3 rounded-3xl bg-gradient-to-br from-indigo-500/35 via-rose-400/30 to-emerald-400/35 blur-md pointer-events-none" />
          <img
            src="/logo.png"
            alt="Academiq Logo"
            referrerPolicy="no-referrer"
            className="relative w-20 h-20 rounded-2xl object-cover shadow-xl shadow-indigo-500/25 ring-2 ring-white bg-white/90 p-0.5"
          />
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Academiq
          </h1>
          <p className="text-xs font-medium text-slate-600">
            Academic &amp; Online Mock Test Excellence Suite
          </p>
        </div>

        <div className="w-full max-w-xs py-1">
          <div className="h-1.5 w-full glass-pill rounded-full overflow-hidden relative">
            <div className="h-full w-1/2 bg-gradient-to-r from-indigo-600 via-amber-500 to-emerald-600 rounded-full loading-bar-sweep" />
          </div>
        </div>

        <div className="pt-4 border-t border-white/70 w-full space-y-2">
          <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full glass-pill text-xs font-medium text-slate-800">
            <span>Build by <strong className="text-indigo-700 font-bold">"Alok"</strong></span>
          </div>
          <div className="text-xs text-slate-600 flex flex-col sm:flex-row items-center justify-center gap-1.5">
            <span>"For More Details" -</span>
            <a
              href="mailto:alokkumar02012@gmail.com"
              className="text-emerald-700 hover:text-emerald-800 font-mono font-semibold underline underline-offset-2 transition-colors"
            >
              "alokkumar02012@gmail.com"
            </a>
          </div>
        </div>
      </div>

      <div className="relative z-10 text-[11px] text-slate-600 font-semibold pb-2">
        Academiq Workspace · Offline Capable Architecture
      </div>
    </div>
  ) : null;

  if (isLoading) {
    return splashOverlay;
  }

  if (!user) {
    return (
      <>
        {splashOverlay}
        <LoginView
          initialRole={getRouteSeoMetadata(pathname).defaultRole}
          onOpenPrivacyPolicy={openPrivacyPolicyPage}
        />
        <PasscodeNoticeModal
          open={!splashOverlayVisible && !passcodeNoticeDismissed}
          onClose={() => setPasscodeNoticeDismissed(true)}
          onLaunchDemo={async (demoRole) => {
            await loginDemo(demoRole);
          }}
        />
        <SupportChatWidget />
        <CookieConsentBanner />
      </>
    );
  }

  const isTeacher =
    role === 'TEACHER' ||
    user.role === 'TEACHER' ||
    role?.toLowerCase() === 'teacher' ||
    user.role?.toLowerCase() === 'teacher';

  const isParent =
    role === 'PARENT' ||
    user.role === 'PARENT' ||
    role?.toLowerCase() === 'parent' ||
    user.role?.toLowerCase() === 'parent';

  const isStudent =
    role === 'STUDENT' ||
    user.role === 'STUDENT' ||
    role?.toLowerCase() === 'student' ||
    user.role?.toLowerCase() === 'student';

  return (
    <div className="academiq-glass-shell min-h-screen relative flex flex-col antialiased text-slate-900 overflow-x-clip selection:bg-indigo-500 selection:text-white">
      {splashOverlay}

      {/* Top Route Transition Shimmer Bar */}
      {navProgressKey > 0 && (
        <div
          key={`nav-prog-${navProgressKey}`}
          className="fixed top-0 left-0 right-0 h-0.5 z-[60] pointer-events-none overflow-hidden print:hidden"
        >
          <div className="h-full w-full bg-gradient-to-r from-indigo-600 via-rose-500 to-emerald-500 nav-progress-sweep" />
        </div>
      )}

      {/* Atmospheric Fixed Liquid Glass Backdrop & Chromatic Refractive Orbs */}
      <div className="fixed inset-0 -z-10 glass-ambient-canvas pointer-events-none overflow-hidden">
        <div className="glass-orb absolute -top-32 -left-24 w-[480px] h-[480px] rounded-full bg-rose-400/35 blur-3xl" />
        <div className="glass-orb-delayed absolute top-1/5 -right-28 w-[460px] h-[460px] rounded-full bg-sky-300/38 blur-3xl" />
        <div className="glass-orb absolute -bottom-32 left-1/3 w-[480px] h-[480px] rounded-full bg-emerald-300/34 blur-3xl" />
        <div className="glass-orb-delayed bottom-1/4 left-12 w-[360px] h-[360px] rounded-full bg-amber-300/28 blur-3xl" />
      </div>

      {/* Optional Forced Password Change Modal (kept mounted for smooth exit) */}
      <ForcePasswordChangeModal
        open={mustChangePassword}
        onClose={() => setMustChangePassword(false)}
      />

      {/* Top Global Navbar */}
      <Navbar
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenSchoolProfile={() => handleNavigate('school-profile')}
        onOpenAdminConsole={() => handleNavigate('platform-admin')}
        onOpenFeedback={() => setFeedbackModalOpen(true)}
        onOpenLegalHelp={(tab) => openLegalHelp(tab || 'help')}
        onReplayTour={() => setTourOpen(true)}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        isSidebarOpen={isSidebarOpen}
        activeView={currentView}
      />

      <div className="flex-1 flex overflow-hidden">
        {/* Desktop & Mobile Slide-over Sidebar */}
        <Sidebar
          currentView={currentView}
          activeView={currentView}
          onNavigate={handleNavigate}
          onSelectView={handleNavigate}
          onOpenFeedback={() => setFeedbackModalOpen(true)}
          onOpenLegalHelp={(tab) => openLegalHelp(tab || 'privacy')}
          onReplayTour={() => setTourOpen(true)}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-3.5 sm:p-6 lg:p-8 pb-28 lg:pb-8 max-w-7xl mx-auto w-full min-w-0">
          {isDemo && (
            <div className="mb-4 glass-card rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 border border-indigo-200/70 print:hidden">
              <div className="flex items-center gap-2 text-xs text-slate-800">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full glass-jewel-indigo text-white text-[10px] font-bold">
                  LIVE DEMO
                </span>
                <span className="font-semibold">
                  Exploring Sunrise Demo Academy as{' '}
                  <strong className="text-indigo-700">
                    {isTeacher ? 'Teacher' : isParent ? 'Parent / Guardian' : 'Student'}
                  </strong>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['TEACHER', 'STUDENT', 'PARENT'] as const).map((demoRole) => {
                  const active =
                    (demoRole === 'TEACHER' && isTeacher) ||
                    (demoRole === 'STUDENT' && isStudent) ||
                    (demoRole === 'PARENT' && isParent);
                  return (
                    <button
                      key={demoRole}
                      type="button"
                      disabled={active}
                      onClick={async () => {
                        await loginDemo(demoRole);
                        emitToast({
                          variant: 'info',
                          title: 'Live Demo Switched',
                          message: `Now previewing as ${demoRole === 'TEACHER' ? 'Teacher' : demoRole === 'PARENT' ? 'Parent / Guardian' : 'Student'}.`,
                        });
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                        active
                          ? 'glass-jewel-emerald text-white cursor-default'
                          : 'glass-pill text-slate-800 hover:bg-white/85'
                      }`}
                    >
                      {demoRole === 'TEACHER' ? 'Teacher View' : demoRole === 'STUDENT' ? 'Student View' : 'Parent View'}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => logout()}
                  className="px-2.5 py-1 rounded-lg glass-pill text-[11px] font-bold text-rose-700 hover:bg-rose-50/80 cursor-pointer"
                >
                  Exit Demo
                </button>
              </div>
            </div>
          )}

          <Suspense fallback={<ViewLoadingFallback />}>
            <div
              key={`${isTeacher ? 'teacher' : isParent ? 'parent' : isStudent ? 'student' : 'user'}-${currentView}-${initialDetailId || ''}`}
              className="page-transition-enter"
            >
            {isTeacher && (
              <>
                {currentView === 'dashboard' && <TeacherDashboard onNavigate={handleNavigate} />}
                {currentView === 'students' && (
                  <StudentManagement initialDetailStudentId={initialDetailId} />
                )}
                {currentView === 'classes' && <ClassManagement onNavigate={handleNavigate} />}
                {currentView === 'seat-map' && <SeatMapManager />}
                {currentView === 'promotion' && <AcademicPromotionConsole mode="teacher" />}
                {currentView === 'attendance' && <AttendanceTracker />}
                {currentView === 'notes' && (
                  <NotesManager initialDetailMaterialId={initialDetailId} />
                )}
                {currentView === 'doubts' && (
                  <TeacherDoubts initialDetailDoubtId={initialDetailId} />
                )}
                {currentView === 'community' && <StudentCommunityHub mode="teacher" />}
                {currentView === 'gallery' && (
                  <ClassGallery
                    role="TEACHER"
                    currentUserId={user.id}
                    currentTeacherId={teacher?.id}
                  />
                )}
                {currentView === 'leaderboard' && <StreaksBadgesHub mode="teacher" />}
                {currentView === 'assignments' && (
                  <AssignmentManager initialDetailAssignmentId={initialDetailId} />
                )}
                {currentView === 'tests' && <TestManager />}
                {currentView === 'marks' && <MarksManager />}
                {currentView === 'announcements' && (
                  <AnnouncementManager initialDetailAnnouncementId={initialDetailId} />
                )}
                {currentView === 'leave-ptm' && hasFeature('leave_ptm') && (
                  <LeaveAndPtmPanel mode="teacher" />
                )}
                {currentView === 'parent-report' && hasFeature('parent_weekly_report') && (
                  <ParentReportHub mode="teacher" />
                )}
                {currentView === 'reports' && <ReportsManager />}
                {currentView === 'school-profile' && <SchoolProfileSection mode="teacher" />}
                {currentView === 'staff' && <FacultyCollaboration />}
                {currentView === 'profile' && (
                  <TeacherProfileSettings
                    onOpenLegalHelp={(tab) => openLegalHelp(tab || 'help')}
                    onOpenFeedback={() => setFeedbackModalOpen(true)}
                    onReplayTour={() => setTourOpen(true)}
                  />
                )}
                {currentView === 'platform-admin' && isSuperAdminUser(user, teacher, student) && (
                  <PlatformAdminConsole initialSection={initialDetailId} />
                )}
              </>
            )}

            {isStudent && (
              <>
                {currentView === 'dashboard' && <StudentDashboard onNavigate={handleNavigate} />}
                {currentView === 'study-planner' && <StudyPlannerHub />}
                {currentView === 'notes' && (
                  <StudentNotesLibrary initialDetailMaterialId={initialDetailId} />
                )}
                {currentView === 'doubts' && (
                  <StudentDoubts initialDetailDoubtId={initialDetailId} />
                )}
                {currentView === 'community' && <StudentCommunityHub mode="student" />}
                {currentView === 'gallery' && (
                  <ClassGallery role="STUDENT" currentUserId={user.id} />
                )}
                {currentView === 'leaderboard' && <StreaksBadgesHub mode="student" />}
                {currentView === 'classmates' && <ClassMembersDirectory />}
                {currentView === 'assignments' && (
                  <StudentAssignments initialDetailAssignmentId={initialDetailId} />
                )}
                {currentView === 'tests' && (
                  <StudentTests initialDetailTestId={initialDetailId} />
                )}
                {currentView === 'attendance' && <StudentAttendance />}
                {currentView === 'marks' && <StudentMarks />}
                {currentView === 'announcements' && (
                  <StudentAnnouncements initialDetailAnnouncementId={initialDetailId} />
                )}
                {currentView === 'leave-ptm' && hasFeature('leave_ptm') && (
                  <LeaveAndPtmPanel mode="student" />
                )}
                {currentView === 'parent-report' && hasFeature('parent_weekly_report') && (
                  <ParentReportHub mode="student" />
                )}
                {currentView === 'school-profile' && <SchoolProfileSection mode="student" />}
                {currentView === 'profile' && (
                  <StudentProfile
                    onOpenLegalHelp={(tab) => openLegalHelp(tab || 'help')}
                    onOpenFeedback={() => setFeedbackModalOpen(true)}
                    onReplayTour={() => setTourOpen(true)}
                  />
                )}
                {currentView === 'platform-admin' && isSuperAdminUser(user, teacher, student) && (
                  <PlatformAdminConsole />
                )}
              </>
            )}

            {isParent && (
              <>
                {(currentView === 'dashboard' || currentView === 'parent-report') && (
                  <ParentDashboard initialSection="overview" />
                )}
                {currentView === 'leave-ptm' && <ParentDashboard initialSection="leave-ptm" />}
                {currentView === 'school-profile' && <SchoolProfileSection mode="student" />}
              </>
            )}
            </div>
          </Suspense>

          {/* Compact Legal, Feedback, Tour & Quick Preferences Footer */}
          <footer className="mt-10 pt-4 border-t border-white/75 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 print:hidden">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openLegalHelp('privacy')}
                className="hover:text-indigo-700 underline underline-offset-2 cursor-pointer"
              >
                {t('footer.privacy')}
              </button>
              <button
                type="button"
                onClick={() => openLegalHelp('terms')}
                className="hover:text-indigo-700 underline underline-offset-2 cursor-pointer"
              >
                {t('footer.terms')}
              </button>
              <button
                type="button"
                onClick={() => openLegalHelp('help')}
                className="hover:text-indigo-700 underline underline-offset-2 cursor-pointer"
              >
                {t('footer.helpFaq')}
              </button>
              <button
                type="button"
                onClick={() => setFeedbackModalOpen(true)}
                className="hover:text-emerald-700 font-semibold underline underline-offset-2 cursor-pointer"
              >
                {t('footer.feedback')}
              </button>
              <button
                type="button"
                onClick={() => setTourOpen(true)}
                className="hover:text-indigo-700 underline underline-offset-2 cursor-pointer"
              >
                {t('footer.tour')}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleLanguage}
                className="px-2.5 py-1 rounded-lg glass-pill text-slate-800 hover:border-indigo-300 font-semibold cursor-pointer"
              >
                {language === 'hi' ? 'EN / हिं' : 'EN / हिं'}
              </button>
            </div>
          </footer>
        </main>
      </div>

      {/* Mobile Bottom Bar for touch-friendly navigation */}
      <MobileBottomNav
        currentView={currentView}
        activeView={currentView}
        onNavigate={handleNavigate}
        onSelectView={handleNavigate}
        onOpenSidebar={() => setIsSidebarOpen(true)}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
      />

      {/* Global Search Dialog Modal */}
      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onNavigate={handleNavigate}
      />

      {/* Notification Drawer Modal */}
      <NotificationDrawer
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        onNavigate={handleNavigate}
      />
      <NetworkStatusIndicator />
      <QuickActionsFab
        onNavigate={handleNavigate}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenFeedback={() => setFeedbackModalOpen(true)}
        sheetOpen={quickSheetOpen}
        onOpenSheet={() => setQuickSheetOpen(true)}
        onCloseSheet={() => setQuickSheetOpen(false)}
      />
      <SupportChatWidget hasBottomNav />
      <CookieConsentBanner hasBottomNav />

      <LegalHelpModal
        open={legalHelpModal.open}
        initialTab={legalHelpModal.tab}
        onClose={() => setLegalHelpModal((prev) => ({ ...prev, open: false }))}
        onStartTour={() => setTourOpen(true)}
        onOpenFeedback={() => setFeedbackModalOpen(true)}
      />

      <FeedbackModal
        open={feedbackModalOpen}
        currentView={currentView}
        onClose={() => setFeedbackModalOpen(false)}
      />

      <OnboardingTourModal
        open={tourOpen}
        role={
          isSuperAdminUser(user, teacher, student)
            ? 'ADMIN'
            : isTeacher
            ? 'TEACHER'
            : 'STUDENT'
        }
        onClose={handleCloseTour}
      />
    </div>
  );
};

export default function App() {
  return (
    <PreferencesProvider>
      <ToastProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ToastProvider>
    </PreferencesProvider>
  );
}

