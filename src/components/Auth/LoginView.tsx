import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  BookOpen,
  UserCheck,
  Users,
  Lock,
  Unlock,
  Building,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
  BookCheck,
  ClipboardList,
  Award,
  CalendarCheck,
  Eye,
  EyeOff,
  Upload,
  Trash2,
  Image as ImageIcon,
  ChevronDown,
  HeartHandshake,
  Play,
} from 'lucide-react';
import { readImageFileAsDataUrl } from '../../utils/imageUpload';
import {
  isValidEmail,
  isValidHttpUrl,
  isValidPhone,
  isValidYear,
  sanitizeHref,
} from '../../utils/urlValidation';
import { openCookiePreferencesModal } from '../Common/CookieConsentBanner';
import { usePreferences } from '../../context/PreferencesContext';
import { PWAInstallButton } from '../Common/PWAInstallButton';
import { LegalHelpModal, LegalHelpTab } from '../Common/LegalHelpModal';
import { CompactNetworkBadge } from '../Common/NetworkStatusIndicator';

type TabMode = 'teacher_login' | 'student_login' | 'parent_login' | 'teacher_signup' | 'student_signup';

interface LoginViewProps {
  initialRole?: 'TEACHER' | 'STUDENT' | 'PARENT';
  onOpenPrivacyPolicy?: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ initialRole, onOpenPrivacyPolicy }) => {
  const {
    loginTeacher,
    signupTeacher,
    loginStudent,
    loginParent,
    loginDemo,
    authError,
    clearAuthError,
  } = useAuth();
  const { language, toggleLanguage, t } = usePreferences();
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalHelpTab>('privacy');

  const openLegal = (nextTab: LegalHelpTab) => {
    if (nextTab === 'privacy' && onOpenPrivacyPolicy) {
      onOpenPrivacyPolicy();
      return;
    }
    setLegalTab(nextTab);
    setLegalModalOpen(true);
  };

  const [tab, setTab] = useState<TabMode>(
    initialRole === 'STUDENT'
      ? 'student_login'
      : initialRole === 'PARENT'
      ? 'parent_login'
      : 'teacher_login'
  );
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const displayError = error || authError || '';
  const clearAllErrors = () => {
    setError('');
    clearAuthError();
  };
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState<'TEACHER' | 'STUDENT' | 'PARENT' | null>(null);

  // Faculty Security Passcode Gate state
  const [facultyPasscode, setFacultyPasscode] = useState('');
  const [isPasscodeUnlocked, setIsPasscodeUnlocked] = useState(false);
  const [passcodeVerifying, setPasscodeVerifying] = useState(false);
  const [passcodeError, setPasscodeError] = useState('');
  const [verifiedAcademyName, setVerifiedAcademyName] = useState<string | null>(null);
  const [verifiedAcademyLogo, setVerifiedAcademyLogo] = useState<string | null>(null);
  const [showPasscode, setShowPasscode] = useState(false);

  const handleVerifyPasscode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!facultyPasscode.trim()) {
      setPasscodeError('Please enter the Faculty Authorization Passcode.');
      return;
    }
    setPasscodeError('');
    setPasscodeVerifying(true);
    try {
      const res = await api.verifyTeacherPasscode(facultyPasscode.trim());
      if (res.valid) {
        setIsPasscodeUnlocked(true);
        if (res.academy_name) {
          setVerifiedAcademyName(res.academy_name);
          setTeacherInstitution(res.academy_name);
        }
        if (res.academy_logo) {
          setVerifiedAcademyLogo(res.academy_logo);
        }
      } else {
        setPasscodeError(res.error || 'Invalid passcode. Access denied.');
      }
    } catch (err: any) {
      setPasscodeError(err.message || 'Passcode verification failed. Please try again.');
    } finally {
      setPasscodeVerifying(false);
    }
  };

  // Teacher signup fields
  const [teacherName, setTeacherName] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherPhone, setTeacherPhone] = useState('');
  const [teacherPassword, setTeacherPassword] = useState('');
  const [teacherConfirmPassword, setTeacherConfirmPassword] = useState('');
  const [teacherSubject, setTeacherSubject] = useState('');
  const [teacherInstitution, setTeacherInstitution] = useState('');
  const [academyLogo, setAcademyLogo] = useState('');
  const [logoUploading, setLogoUploading] = useState(false);
  const [schoolRegType, setSchoolRegType] = useState<'new_school' | 'join_school'>('new_school');
  const [schoolCodeInput, setSchoolCodeInput] = useState('');
  const [schoolBoard, setSchoolBoard] = useState('CBSE');
  const [instituteType, setInstituteType] = useState('School');
  const [principalName, setPrincipalName] = useState('');
  const [vicePrincipalName, setVicePrincipalName] = useState('');
  const [schoolTagline, setSchoolTagline] = useState('');
  const [schoolTimings, setSchoolTimings] = useState('');
  const [schoolContactPhone, setSchoolContactPhone] = useState('');
  const [schoolContactEmail, setSchoolContactEmail] = useState('');
  const [schoolWebsite, setSchoolWebsite] = useState('');
  const [affiliationNumber, setAffiliationNumber] = useState('');
  const [establishedYear, setEstablishedYear] = useState('');
  const [campusAddress, setCampusAddress] = useState('');
  const [cityState, setCityState] = useState('');
  const [aboutSchool, setAboutSchool] = useState('');
  const [showExtraSchoolDetails, setShowExtraSchoolDetails] = useState(false);
  const [signupStep, setSignupStep] = useState<1 | 2>(1);

  const validateSignupStep1 = (): boolean => {
    clearAllErrors();
    if (!isPasscodeUnlocked || !facultyPasscode.trim()) {
      setError('Security Verification Required: Please enter and verify the Faculty Authorization Passcode.');
      return false;
    }
    if (schoolRegType === 'new_school' && teacherInstitution.trim().length < 2) {
      setError('Please enter a valid School / Institution Name (at least 2 characters).');
      return false;
    }
    if (schoolRegType === 'join_school' && !schoolCodeInput.trim()) {
      setError('Please enter the School Join Code provided by your Principal.');
      return false;
    }
    if (teacherName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return false;
    }
    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(teacherId.trim())) {
      setError('Teacher ID must be 3–40 characters using only letters, numbers, dots, underscores, or hyphens.');
      return false;
    }
    if (!isValidEmail(teacherEmail)) {
      setError('Please enter a valid email address.');
      return false;
    }
    if (teacherPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return false;
    }
    if (teacherPassword !== teacherConfirmPassword) {
      setError('Passwords do not match.');
      return false;
    }
    return true;
  };

  const handleSchoolLogoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    clearAllErrors();
    setLogoUploading(true);
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 512);
      setAcademyLogo(dataUrl);
    } catch (err: any) {
      setError(err.message || 'Failed to load school logo image.');
    } finally {
      setLogoUploading(false);
      e.target.value = '';
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAllErrors();

    const cleanId = identifier.trim();
    if (!cleanId) {
      setError(
        tab === 'teacher_login'
          ? 'Please enter your Teacher ID or registered email address.'
          : tab === 'parent_login'
          ? 'Please enter Student ID, parent phone number, or email.'
          : 'Please enter your Student ID or registered email address.'
      );
      return;
    }
    if (cleanId.includes('@') && !isValidEmail(cleanId)) {
      setError('Please enter a valid email address format (e.g. name@school.edu).');
      return;
    }
    if (!password) {
      setError('Please enter your account password.');
      return;
    }

    setLoading(true);
    try {
      if (tab === 'teacher_login') {
        await loginTeacher(cleanId, password);
      } else if (tab === 'student_login') {
        await loginStudent(cleanId, password);
      } else if (tab === 'parent_login') {
        await loginParent(cleanId, password);
      }
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoRole: 'TEACHER' | 'STUDENT' | 'PARENT') => {
    clearAllErrors();
    setDemoLoading(demoRole);
    try {
      await loginDemo(demoRole);
    } catch (err: any) {
      setError(err.message || 'Failed to launch live demo workspace.');
    } finally {
      setDemoLoading(null);
    }
  };

  const handleTeacherSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAllErrors();

    if (!isPasscodeUnlocked || !facultyPasscode.trim()) {
      setError('Security Verification Required: Please enter and verify the Faculty Authorization Passcode.');
      return;
    }

    if (schoolRegType === 'new_school' && teacherInstitution.trim().length < 2) {
      setError('Please enter a valid School / Institution Name (at least 2 characters).');
      return;
    }

    if (schoolRegType === 'join_school' && !schoolCodeInput.trim()) {
      setError('Please enter the School Join Code provided by your Principal.');
      return;
    }

    if (teacherName.trim().length < 2) {
      setError('Please enter your full Faculty / Principal name (at least 2 characters).');
      return;
    }

    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(teacherId.trim())) {
      setError('Teacher ID must be 3–40 characters using only letters, numbers, dots, underscores, or hyphens.');
      return;
    }

    if (!isValidEmail(teacherEmail)) {
      setError('Please enter a valid institutional email address.');
      return;
    }

    if (teacherPhone.trim() && !isValidPhone(teacherPhone)) {
      setError('Please enter a valid phone number (7–15 digits).');
      return;
    }

    if (schoolContactPhone.trim() && !isValidPhone(schoolContactPhone)) {
      setError('Please enter a valid official school contact phone number.');
      return;
    }

    if (schoolContactEmail.trim() && !isValidEmail(schoolContactEmail)) {
      setError('Please enter a valid official school email address.');
      return;
    }

    if (schoolWebsite.trim() && !isValidHttpUrl(schoolWebsite)) {
      setError('Please enter a valid school website URL (e.g. https://yourschool.edu).');
      return;
    }

    if (establishedYear.trim() && !isValidYear(establishedYear)) {
      setError('Established Year must be a 4-digit year (e.g. 2005).');
      return;
    }

    if (teacherPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (teacherPassword !== teacherConfirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    const sanitizedWebsite = schoolWebsite.trim() ? sanitizeHref(schoolWebsite) || '' : '';

    setLoading(true);
    try {
      await signupTeacher({
        name: teacherName.trim(),
        teacher_id: teacherId.trim(),
        email: teacherEmail.trim(),
        phone: teacherPhone.trim(),
        password: teacherPassword,
        confirm_password: teacherConfirmPassword,
        subject: teacherSubject.trim() || 'General Academics',
        institution: teacherInstitution.trim() || verifiedAcademyName || 'Academic Institute',
        academy_logo: schoolRegType === 'new_school' ? academyLogo : verifiedAcademyLogo || '',
        registration_type: schoolRegType,
        school_code: schoolCodeInput.trim(),
        board: schoolBoard,
        institute_type: instituteType,
        principal_name: principalName.trim(),
        vice_principal_name: vicePrincipalName.trim(),
        tagline: schoolTagline.trim(),
        timings: schoolTimings.trim(),
        contact_phone: schoolContactPhone.trim() || teacherPhone.trim(),
        contact_email: schoolContactEmail.trim() || teacherEmail.trim(),
        website: sanitizedWebsite,
        affiliation_number: affiliationNumber.trim(),
        established_year: establishedYear.trim(),
        address: campusAddress.trim(),
        city_state: cityState.trim(),
        about: aboutSchool.trim(),
        faculty_passcode: facultyPasscode.trim(),
      });
    } catch (err: any) {
      setError(err.message || 'Signup failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="academiq-glass-shell min-h-screen glass-ambient-crystal relative overflow-x-clip text-slate-900 flex flex-col justify-between selection:bg-indigo-500 selection:text-white">
      {/* Background Chromatic Refractive Orbs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="glass-orb absolute -top-36 -left-32 w-[480px] h-[480px] rounded-full bg-rose-400/38 blur-3xl" />
        <div className="glass-orb-delayed absolute top-1/5 -right-32 w-[460px] h-[460px] rounded-full bg-sky-300/42 blur-3xl" />
        <div className="glass-orb absolute -bottom-36 left-1/3 w-[460px] h-[460px] rounded-full bg-emerald-300/36 blur-3xl" />
        <div className="glass-orb-delayed bottom-1/4 left-12 w-[340px] h-[340px] rounded-full bg-amber-300/30 blur-3xl" />
      </div>

      {/* Header */}
      <header className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:py-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <img
            src="/logo.png"
            alt="Academiq Logo"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-xl object-cover shadow-lg shadow-indigo-500/20 bg-white/90 ring-1 ring-white p-0.5"
          />
          <div>
            <span className="text-xl font-extrabold tracking-tight text-slate-900">Academiq</span>
            <span className="block text-xs font-semibold text-slate-600">Education Suite</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap justify-end">
          <CompactNetworkBadge stickyOfflineOnly />
          <PWAInstallButton variant="dark" />

          <button
            type="button"
            onClick={toggleLanguage}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl glass-pill text-xs font-bold text-slate-900 hover:bg-white/85 transition-colors cursor-pointer"
            title={language === 'hi' ? 'Switch to English' : 'हिन्दी में बदलें'}
          >
            <span>{language === 'hi' ? 'हिं → EN' : 'EN → हिं'}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 grid lg:grid-cols-12 gap-8 items-center page-transition-enter">
        {/* Left Column: Lightweight Intro (pushed below form on mobile) */}
        <div className="order-2 lg:order-1 lg:col-span-5 space-y-5">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 leading-tight">
            Your entire school,{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-700 via-rose-600 to-emerald-700">
              simple &amp; fast.
            </span>
          </h1>

          <p className="text-slate-700 text-sm sm:text-base leading-relaxed max-w-md">
            {language === 'hi'
              ? 'उपस्थिति, नोट्स, टेस्ट, रिजल्ट और पैरेंट अपडेट — सब एक ही आसान जगह पर।'
              : 'Attendance, study notes, tests, report cards, and parent updates in one clean place.'}
          </p>

          <ul className="space-y-2.5 text-sm text-slate-800 pt-1">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {language === 'hi'
                  ? '1 क्लिक में उपस्थिति, नोट्स और होमवर्क'
                  : 'Quick attendance, notes & homework sharing'}
              </span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>
                {language === 'hi'
                  ? 'ऑनलाइन टेस्ट, रिजल्ट कार्ड और सीट मैप'
                  : 'Online tests, PDF report cards & seat map'}
              </span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {language === 'hi'
                  ? 'कम इंटरनेट या ऑफ़लाइन में भी काम करता है'
                  : 'Works offline in English & Hindi'}
              </span>
            </li>
          </ul>
        </div>

        {/* Right Column: Login Card (shown first on mobile) */}
        <div className="order-1 lg:order-2 lg:col-span-7">
          <div className="glass-modal text-slate-900 rounded-3xl overflow-hidden anim-modal-enter">
            {/* Role / Auth Navigation Tabs */}
            <div className="bg-white/30 backdrop-blur-md p-1.5 border-b border-white/70 text-xs font-semibold text-center space-y-1">
              <div className="grid grid-cols-3 gap-1">
                <button
                  id="tab-teacher-login"
                  type="button"
                  onClick={() => {
                    setTab('teacher_login');
                    clearAllErrors();
                  }}
                  className={`py-2.5 px-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    tab === 'teacher_login'
                      ? 'glass-jewel-indigo text-white font-bold'
                      : 'text-slate-700 hover:text-slate-950 hover:bg-white/55'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Teacher Login</span>
                </button>

                <button
                  id="tab-student-login"
                  type="button"
                  onClick={() => {
                    setTab('student_login');
                    clearAllErrors();
                  }}
                  className={`py-2.5 px-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    tab === 'student_login'
                      ? 'glass-jewel-emerald text-white font-bold'
                      : 'text-slate-700 hover:text-slate-950 hover:bg-white/55'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Student Login</span>
                </button>

                <button
                  id="tab-parent-login"
                  type="button"
                  onClick={() => {
                    setTab('parent_login');
                    clearAllErrors();
                  }}
                  className={`py-2.5 px-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    tab === 'parent_login'
                      ? 'glass-jewel-emerald text-white font-bold'
                      : 'text-slate-700 hover:text-slate-950 hover:bg-white/55'
                  }`}
                >
                  <HeartHandshake className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Parent Portal</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1">
                <button
                  id="tab-teacher-signup"
                  type="button"
                  onClick={() => {
                    setTab('teacher_signup');
                    clearAllErrors();
                  }}
                  className={`py-2 px-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    tab === 'teacher_signup'
                      ? 'glass-jewel-indigo text-white font-bold'
                      : 'text-slate-700 hover:text-slate-950 hover:bg-white/55'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>Teacher Sign Up</span>
                  {!isPasscodeUnlocked ? (
                    <span title="Protected by Faculty Security Passcode">
                      <Lock className={`w-3 h-3 shrink-0 ${tab === 'teacher_signup' ? 'text-amber-200' : 'text-amber-600'}`} />
                    </span>
                  ) : (
                    <span title="Faculty Passcode Verified">
                      <CheckCircle2 className={`w-3 h-3 shrink-0 ${tab === 'teacher_signup' ? 'text-emerald-200' : 'text-emerald-600'}`} />
                    </span>
                  )}
                </button>

                <button
                  id="tab-student-signup"
                  type="button"
                  onClick={() => {
                    setTab('student_signup');
                    clearAllErrors();
                  }}
                  className={`py-2 px-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    tab === 'student_signup'
                      ? 'glass-jewel-emerald text-white font-bold'
                      : 'text-slate-700 hover:text-slate-950 hover:bg-white/55'
                  }`}
                >
                  <BookCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>Student Access</span>
                </button>
              </div>
            </div>

            <div key={`${tab}-${isPasscodeUnlocked ? 'u' : 'l'}`} className="p-4 sm:p-8 tab-transition-enter">
              {displayError && (
                <div id="auth-error-banner" className="mb-5 p-3 rounded-xl bg-red-50/85 backdrop-blur-sm border border-red-200 text-red-700 text-sm flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
                  <span>{displayError}</span>
                </div>
              )}

              {/* 1. TEACHER LOGIN FORM */}
              {tab === 'teacher_login' && (
                <div className="space-y-4">
                  <div className="mb-2">
                    <h2 className="text-xl font-bold text-slate-900">Teacher Portal Sign In</h2>
                    <p className="text-slate-500 text-xs mt-0.5">
                      Sign in with your Teacher ID or registered institutional email address.
                    </p>
                  </div>

                  <form id="teacher-login-form" noValidate onSubmit={handleLogin} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                        Teacher ID or Email Address
                      </label>
                      <div className="relative">
                        <input
                          id="teacher-login-id"
                          type="text"
                          required
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder="Enter Teacher ID or email"
                          className="w-full pl-3 pr-10 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                        />
                        <UserCheck className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                        Password
                      </label>
                      <div className="relative">
                        <input
                          id="teacher-login-password"
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter password"
                          className="w-full pl-3 pr-10 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                        />
                        <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                      </div>
                    </div>

                    <button
                      id="teacher-login-submit"
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold text-sm shadow-md transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {loading ? 'Authenticating...' : 'Sign In as Teacher'}
                    </button>
                  </form>
                </div>
              )}

              {/* 2. STUDENT LOGIN FORM */}
              {tab === 'student_login' && (
                <form id="student-login-form" noValidate onSubmit={handleLogin} className="space-y-4">
                  <div className="mb-2">
                    <h2 className="text-xl font-bold text-slate-900">Student Portal Sign In</h2>
                    <p className="text-slate-500 text-xs mt-0.5">
                      Log in with the Student ID and password provided by your teacher.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Student ID or Registered Email
                    </label>
                    <div className="relative">
                      <input
                        id="student-login-id"
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="e.g. DPS-AAR482 or email"
                        className="w-full pl-3 pr-10 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                      />
                      <BookOpen className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="student-login-password"
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className="w-full pl-3 pr-10 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                      />
                      <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                    </div>
                  </div>

                  <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-100 text-xs text-emerald-800">
                    💡 <strong>First time signing in?</strong> Enter the temporary password issued by your teacher. You will be prompted to set your personal permanent password.
                  </div>

                  <button
                    id="student-login-submit"
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-sm shadow-md transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {loading ? 'Authenticating...' : 'Sign In as Student'}
                  </button>
                </form>
              )}

              {/* 2B. PARENT PORTAL LOGIN FORM */}
              {tab === 'parent_login' && (
                <form id="parent-login-form" noValidate onSubmit={handleLogin} className="space-y-4">
                  <div className="mb-2">
                    <h2 className="text-xl font-bold text-slate-900">Parent Portal</h2>
                    <p className="text-slate-500 text-xs mt-0.5">
                      Sign in with your child&apos;s Student ID, your phone number, or email and password.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Student ID, Parent Phone, or Email
                    </label>
                    <div className="relative">
                      <input
                        id="parent-login-id"
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="e.g. DPS-AAR482 or 9876543210"
                        className="w-full pl-3 pr-10 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                      />
                      <HeartHandshake className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Ward Portal Password
                    </label>
                    <div className="relative">
                      <input
                        id="parent-login-password"
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className="w-full pl-3 pr-10 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                      />
                      <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                    </div>
                  </div>

                  <div className="p-3 bg-emerald-50/80 rounded-lg border border-emerald-200/70 text-xs text-emerald-900">
                    <strong>Family View:</strong> If multiple siblings share the same guardian phone or email, you can switch between them with one tap after signing in.
                  </div>

                  <button
                    id="parent-login-submit"
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 glass-jewel-emerald text-white rounded-xl font-semibold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {loading ? 'Authenticating...' : 'Sign In as Parent / Guardian'}
                  </button>
                </form>
              )}

              {/* 3. TEACHER SIGN UP (PASSCODE PROTECTED GATE) */}
              {tab === 'teacher_signup' && !isPasscodeUnlocked && (
                <div id="faculty-passcode-gate" className="space-y-4 py-2">
                  <div className="p-5 sm:p-6 rounded-2xl bg-indigo-50/65 backdrop-blur-md border border-white/80 shadow-sm">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/25 mx-auto mb-3.5">
                      <KeyRound className="w-6 h-6" />
                    </div>

                    <div className="text-center max-w-md mx-auto">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-semibold text-[11px] mb-2 border border-indigo-200">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Faculty Security Verification</span>
                      </span>
                      <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                        Institution Passcode Required
                      </h2>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        To prevent unauthorized student access, teacher registration is strictly restricted. Please enter the authorized faculty security passcode to proceed.
                      </p>
                    </div>

                    {/* Passcode Verification Form */}
                    <form noValidate onSubmit={handleVerifyPasscode} className="mt-5 space-y-3">
                      {passcodeError && (
                        <div id="passcode-error-message" className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{passcodeError}</span>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1 text-left">
                          Enter Faculty Security Passcode
                        </label>
                        <div className="relative">
                          <input
                            id="faculty-security-passcode-input"
                            type={showPasscode ? 'text' : 'password'}
                            value={facultyPasscode}
                            onChange={(e) => {
                              setFacultyPasscode(e.target.value);
                              if (passcodeError) setPasscodeError('');
                            }}
                            placeholder="Enter authorization passcode"
                            required
                            className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPasscode(!showPasscode)}
                            className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                          >
                            {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <button
                        id="btn-verify-faculty-passcode"
                        type="submit"
                        disabled={passcodeVerifying}
                        className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {passcodeVerifying ? (
                          <>
                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            <span>Verifying Passcode...</span>
                          </>
                        ) : (
                          <>
                            <Unlock className="w-4 h-4" />
                            <span>Verify Passcode & Unlock Teacher Sign Up</span>
                          </>
                        )}
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* 3. TEACHER SIGN UP FORM (UNLOCKED) */}
              {tab === 'teacher_signup' && isPasscodeUnlocked && (
                <div className="space-y-4">
                  {/* Verified Ribbon */}
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-800">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div>
                        <span className="font-bold">Faculty Access Authorized</span>
                        <span className="text-emerald-700 text-[11px] ml-1.5">
                          (Verified Educator{verifiedAcademyName && ` • ${verifiedAcademyName}`})
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPasscodeUnlocked(false);
                        setFacultyPasscode('');
                        setSignupStep(1);
                      }}
                      className="text-[10px] font-semibold text-emerald-700 hover:text-emerald-900 underline cursor-pointer"
                    >
                      Re-lock
                    </button>
                  </div>

                  {/* Step Indicator */}
                  <div className="flex items-center justify-between gap-2 pb-1">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">
                        {signupStep === 1 ? 'Create Educator Account' : 'Optional School Details'}
                      </h2>
                      <p className="text-slate-500 text-xs mt-0.5">
                        {signupStep === 1
                          ? 'Step 1 of 2 · Just the essentials to get started.'
                          : 'Step 2 of 2 · You can also update these later in School Profile.'}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-indigo-700 shrink-0">
                      {signupStep} / 2
                    </span>
                  </div>

                  <form id="teacher-signup-form" noValidate onSubmit={handleTeacherSignup} className="space-y-3.5">
                    {signupStep === 1 ? (
                      <>
                        {/* School Registration Type Selector */}
                        <div className="p-1 bg-slate-100 rounded-xl border border-slate-200 grid grid-cols-2 text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() => setSchoolRegType('new_school')}
                            className={`py-2 px-2.5 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                              schoolRegType === 'new_school'
                                ? 'bg-white text-indigo-700 shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            <Building className="w-3.5 h-3.5" />
                            <span>New School</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSchoolRegType('join_school')}
                            className={`py-2 px-2.5 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                              schoolRegType === 'join_school'
                                ? 'bg-white text-indigo-700 shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            <Users className="w-3.5 h-3.5" />
                            <span>Join School</span>
                          </button>
                        </div>

                        {schoolRegType === 'new_school' ? (
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              School / Coaching Name *
                            </label>
                            <input
                              id="teacher-signup-institution"
                              type="text"
                              required
                              value={teacherInstitution}
                              onChange={(e) => setTeacherInstitution(e.target.value)}
                              placeholder="e.g. Saraswati Public School"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-indigo-500 text-sm"
                            />
                          </div>
                        ) : (
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              School Join Code *
                            </label>
                            <input
                              id="teacher-signup-school-code"
                              type="text"
                              required
                              value={schoolCodeInput}
                              onChange={(e) => setSchoolCodeInput(e.target.value.toUpperCase())}
                              placeholder="e.g. SCH-4921"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-indigo-500 text-sm font-mono uppercase"
                            />
                          </div>
                        )}

                        <div className="grid sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name *</label>
                            <input
                              id="teacher-signup-name"
                              type="text"
                              required
                              value={teacherName}
                              onChange={(e) => setTeacherName(e.target.value)}
                              placeholder="e.g. Rahul Sharma"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 text-sm"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">Teacher ID *</label>
                            <input
                              id="teacher-signup-id"
                              type="text"
                              required
                              value={teacherId}
                              onChange={(e) => setTeacherId(e.target.value)}
                              placeholder="e.g. teacher002"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 text-sm"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Email Address *</label>
                          <input
                            id="teacher-signup-email"
                            type="email"
                            required
                            value={teacherEmail}
                            onChange={(e) => setTeacherEmail(e.target.value)}
                            placeholder="teacher@school.edu"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 text-sm"
                          />
                        </div>

                        <div className="grid sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">Password *</label>
                            <input
                              id="teacher-signup-password"
                              type="password"
                              required
                              value={teacherPassword}
                              onChange={(e) => setTeacherPassword(e.target.value)}
                              placeholder="Min 6 characters"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 text-sm"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">Confirm Password *</label>
                            <input
                              id="teacher-signup-confirm-password"
                              type="password"
                              required
                              value={teacherConfirmPassword}
                              onChange={(e) => setTeacherConfirmPassword(e.target.value)}
                              placeholder="Re-enter password"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 text-sm"
                            />
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <button
                            id="teacher-signup-submit"
                            type="submit"
                            disabled={loading}
                            className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold text-sm shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {loading ? 'Creating...' : 'Create Account'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (validateSignupStep1()) {
                                setSignupStep(2);
                              }
                            }}
                            className="py-2.5 px-4 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-lg font-semibold text-xs transition-colors whitespace-nowrap cursor-pointer"
                          >
                            + Add School Details
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        {schoolRegType === 'new_school' && (
                          <div className="p-3 bg-indigo-50/70 rounded-xl border border-indigo-100 space-y-2.5">
                            <div className="grid sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">Board</label>
                                <select
                                  value={schoolBoard}
                                  onChange={(e) => setSchoolBoard(e.target.value)}
                                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-indigo-500 text-xs"
                                >
                                  <option value="CBSE">CBSE Board</option>
                                  <option value="ICSE">ICSE / ISC</option>
                                  <option value="State Board">State Board</option>
                                  <option value="IB">IB World</option>
                                  <option value="Cambridge">Cambridge IGCSE</option>
                                  <option value="Coaching Institute">Coaching Institute</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">Institute Type</label>
                                <select
                                  id="teacher-signup-institute-type"
                                  value={instituteType}
                                  onChange={(e) => setInstituteType(e.target.value)}
                                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-indigo-500 text-xs"
                                >
                                  <option value="School">School</option>
                                  <option value="Tuition / Coaching Center">Tuition / Coaching Center</option>
                                  <option value="Junior College">Junior College</option>
                                  <option value="Academy">Academy</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">Principal Name</label>
                                <input
                                  id="teacher-signup-principal-name"
                                  type="text"
                                  value={principalName}
                                  onChange={(e) => setPrincipalName(e.target.value)}
                                  placeholder="Optional"
                                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-indigo-500 text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">Vice Principal</label>
                                <input
                                  id="teacher-signup-vice-principal-name"
                                  type="text"
                                  value={vicePrincipalName}
                                  onChange={(e) => setVicePrincipalName(e.target.value)}
                                  placeholder="Optional"
                                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-indigo-500 text-xs"
                                />
                              </div>
                            </div>

                            {/* School Logo Upload */}
                            <div className="p-2.5 bg-white rounded-lg border border-indigo-200/80 flex items-center gap-3">
                              {academyLogo ? (
                                <img
                                  src={academyLogo}
                                  alt="School Logo Preview"
                                  referrerPolicy="no-referrer"
                                  className="w-11 h-11 rounded-xl object-contain bg-slate-50 border border-slate-200 p-0.5 shrink-0"
                                />
                              ) : (
                                <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-dashed border-indigo-300 flex items-center justify-center text-indigo-500 shrink-0">
                                  <ImageIcon className="w-5 h-5" />
                                </div>
                              )}
                              <div className="flex-1 min-w-0">
                                <div className="text-xs font-semibold text-slate-800">School Logo (Optional)</div>
                                <div className="flex flex-wrap items-center gap-2 mt-1">
                                  <label className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1">
                                    <Upload className="w-3 h-3" />
                                    <span>{logoUploading ? 'Uploading...' : academyLogo ? 'Change' : 'Upload Logo'}</span>
                                    <input
                                      id="teacher-signup-school-logo"
                                      type="file"
                                      accept="image/*"
                                      onChange={handleSchoolLogoSelect}
                                      className="hidden"
                                    />
                                  </label>
                                  {academyLogo && (
                                    <button
                                      type="button"
                                      onClick={() => setAcademyLogo('')}
                                      className="px-2 py-1 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>Remove</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="border-t border-indigo-200/60 pt-2">
                              <button
                                type="button"
                                onClick={() => setShowExtraSchoolDetails((v) => !v)}
                                className="w-full flex items-center justify-between text-xs font-semibold text-indigo-700 hover:text-indigo-900 py-1 cursor-pointer"
                              >
                                <span>More Details (Address, Timings, Website)</span>
                                <ChevronDown
                                  className={`w-4 h-4 transition-transform duration-300 ${
                                    showExtraSchoolDetails ? 'rotate-180' : ''
                                  }`}
                                />
                              </button>
                              <div className="glass-accordion" data-expanded={showExtraSchoolDetails}>
                                <div className="glass-accordion-inner">
                                  <div className="mt-2 grid sm:grid-cols-2 gap-2.5 pt-2 border-t border-indigo-100">
                                    <input
                                      type="text"
                                      value={schoolTagline}
                                      onChange={(e) => setSchoolTagline(e.target.value)}
                                      placeholder="Tagline / Motto"
                                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={schoolTimings}
                                      onChange={(e) => setSchoolTimings(e.target.value)}
                                      placeholder="Timings (e.g. 8 AM – 2 PM)"
                                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                                    />
                                    <input
                                      type="tel"
                                      value={schoolContactPhone}
                                      onChange={(e) => setSchoolContactPhone(e.target.value)}
                                      placeholder="Official Phone"
                                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                                    />
                                    <input
                                      type="email"
                                      value={schoolContactEmail}
                                      onChange={(e) => setSchoolContactEmail(e.target.value)}
                                      placeholder="Official Email"
                                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={affiliationNumber}
                                      onChange={(e) => setAffiliationNumber(e.target.value)}
                                      placeholder="Affiliation No."
                                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={establishedYear}
                                      onChange={(e) => setEstablishedYear(e.target.value)}
                                      placeholder="Established Year (e.g. 2005)"
                                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={schoolWebsite}
                                      onChange={(e) => setSchoolWebsite(e.target.value)}
                                      placeholder="Website URL"
                                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={cityState}
                                      onChange={(e) => setCityState(e.target.value)}
                                      placeholder="City & State"
                                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={campusAddress}
                                      onChange={(e) => setCampusAddress(e.target.value)}
                                      placeholder="Campus Address"
                                      className="sm:col-span-2 w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                                    />
                                    <textarea
                                      rows={2}
                                      value={aboutSchool}
                                      onChange={(e) => setAboutSchool(e.target.value)}
                                      placeholder="Brief about institution..."
                                      className="sm:col-span-2 w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="grid sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">Phone Number</label>
                            <input
                              id="teacher-signup-phone"
                              type="tel"
                              value={teacherPhone}
                              onChange={(e) => setTeacherPhone(e.target.value)}
                              placeholder="Optional"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">Primary Subject</label>
                            <input
                              id="teacher-signup-subject"
                              type="text"
                              value={teacherSubject}
                              onChange={(e) => setTeacherSubject(e.target.value)}
                              placeholder="e.g. All Subjects"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 text-sm"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setSignupStep(1)}
                            className="py-2.5 px-4 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-lg font-semibold text-xs transition-colors cursor-pointer"
                          >
                            ← Back
                          </button>
                          <button
                            id="teacher-signup-submit"
                            type="submit"
                            disabled={loading}
                            className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold text-sm shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {loading ? 'Creating...' : 'Complete Registration'}
                          </button>
                        </div>
                      </>
                    )}
                  </form>
                </div>
              )}

              {/* 4. STUDENT SIGN UP RESTRICTION POLICY */}
              {tab === 'student_signup' && (
                <div id="student-signup-policy" className="space-y-4 text-center py-4">
                  <div className="w-14 h-14 bg-amber-100 rounded-full flex items-center justify-center mx-auto text-amber-700">
                    <ShieldCheck className="w-8 h-8" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Get Your Student Login</h2>
                    <p className="text-slate-600 text-xs mt-2 max-w-md mx-auto leading-relaxed">
                      Teachers create student accounts directly. Ask your teacher for your <strong>Student ID</strong> and password.
                    </p>
                  </div>

                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-left text-slate-700 space-y-2">
                    <p className="font-semibold text-slate-900">How to start:</p>
                    <div className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold flex items-center justify-center shrink-0">1</span>
                      <span>Ask your teacher to add your name to the class.</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold flex items-center justify-center shrink-0">2</span>
                      <span>Get your unique Student ID (like <code>DPS-AAR482</code>) and first-time password.</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold flex items-center justify-center shrink-0">3</span>
                      <span>Go to <strong>Student Login</strong> to see notes, homework, tests, and marks.</span>
                    </div>
                  </div>

                  <button
                    id="switch-to-student-login-btn"
                    type="button"
                    onClick={() => setTab('student_login')}
                    className="py-2.5 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Go to Student Login
                  </button>
                </div>
              )}

              {/* Compact One-Line Live Demo Buttons */}
              <div className="mt-5 pt-4 border-t border-white/70 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 shrink-0">
                  <Play className="w-3 h-3 text-indigo-600 fill-indigo-600" />
                  Try Demo:
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    id="btn-demo-teacher"
                    type="button"
                    disabled={demoLoading !== null}
                    onClick={() => handleDemoLogin('TEACHER')}
                    className="px-3 py-1.5 rounded-full bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[11px] font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    {demoLoading === 'TEACHER' ? 'Opening...' : 'Teacher'}
                  </button>
                  <button
                    id="btn-demo-student"
                    type="button"
                    disabled={demoLoading !== null}
                    onClick={() => handleDemoLogin('STUDENT')}
                    className="px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    {demoLoading === 'STUDENT' ? 'Opening...' : 'Student'}
                  </button>
                  <button
                    id="btn-demo-parent"
                    type="button"
                    disabled={demoLoading !== null}
                    onClick={() => handleDemoLogin('PARENT')}
                    className="px-3 py-1.5 rounded-full bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-[11px] font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    {demoLoading === 'PARENT' ? 'Opening...' : 'Parent'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-7xl mx-auto px-6 py-6 text-center text-xs text-slate-600 space-y-2 border-t border-white/70">
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="text-slate-800">
            Build by <strong className="text-indigo-700 font-bold">"Alok"</strong>
          </span>
          <span className="text-slate-400 hidden sm:inline">•</span>
          <span className="text-slate-700">
            "For More Details" -{' '}
            <a
              href="mailto:alokkumar02012@gmail.com"
              className="text-emerald-700 hover:text-emerald-800 font-mono underline underline-offset-2 transition-colors font-semibold"
            >
              "alokkumar02012@gmail.com"
            </a>
          </span>
        </div>
        <p className="text-[11px] text-slate-600 flex flex-wrap items-center justify-center gap-2">
          <span>Academiq Education Platform</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => openLegal('privacy')}
            className="text-indigo-700 hover:text-indigo-900 font-medium underline underline-offset-2 cursor-pointer"
          >
            {t('footer.privacy')}
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => openLegal('terms')}
            className="text-indigo-700 hover:text-indigo-900 font-medium underline underline-offset-2 cursor-pointer"
          >
            {t('footer.terms')}
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => openLegal('help')}
            className="text-indigo-700 hover:text-indigo-900 font-medium underline underline-offset-2 cursor-pointer"
          >
            {t('footer.helpFaq')}
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => openCookiePreferencesModal()}
            className="text-emerald-700 hover:text-emerald-900 font-semibold underline underline-offset-2 cursor-pointer"
          >
            Storage &amp; Cookie Settings
          </button>
        </p>
      </footer>

      <LegalHelpModal
        open={legalModalOpen}
        initialTab={legalTab}
        onClose={() => setLegalModalOpen(false)}
      />
    </div>
  );
};

