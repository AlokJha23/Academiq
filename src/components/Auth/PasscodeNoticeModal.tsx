import React, { useState } from 'react';
import {
  X,
  KeyRound,
  Mail,
  Copy,
  Check,
  ShieldAlert,
  Play,
  GraduationCap,
  Users,
  HeartHandshake,
  ArrowRight,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import { AnimatedOverlay } from '../Common/AnimatedModal';

const CONTACT_EMAIL = 'alokkumar02012@gmail.com';
const EMAIL_SUBJECT = 'Request for Official Institution Passcode — Academiq Access';
const EMAIL_BODY = `Hello Academiq Team,

I would like to request an official Institution Passcode to activate access for our institution on Academiq.

Here are our verification details:
• Institution / School Name: [Enter Name]
• Institution Type: [School / College / Coaching Institute]
• Applicant Name & Designation: [Enter Your Name & Role]
• City & State: [Enter Location]
• Official Contact Number: [Enter Phone Number]

Please review our request and share the Institution Passcode at your earliest convenience.

Thank you for your time and support.

Best regards,
[Your Name]`;

const MAILTO_HREF = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
  EMAIL_SUBJECT
)}&body=${encodeURIComponent(EMAIL_BODY)}`;

const GMAIL_WEB_HREF = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
  CONTACT_EMAIL
)}&su=${encodeURIComponent(EMAIL_SUBJECT)}&body=${encodeURIComponent(EMAIL_BODY)}`;

interface PasscodeNoticeModalProps {
  open: boolean;
  onClose: () => void;
  onLaunchDemo: (role: 'TEACHER' | 'STUDENT' | 'PARENT') => Promise<void>;
}

export const PasscodeNoticeModal: React.FC<PasscodeNoticeModalProps> = ({
  open,
  onClose,
  onLaunchDemo,
}) => {
  const [copied, setCopied] = useState(false);
  const [demoLoading, setDemoLoading] = useState<'TEACHER' | 'STUDENT' | 'PARENT' | null>(null);
  const [demoError, setDemoError] = useState('');

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback for restricted clipboard environments
      const input = document.createElement('input');
      input.value = CONTACT_EMAIL;
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      } finally {
        document.body.removeChild(input);
      }
    }
  };

  const handleDemo = async (role: 'TEACHER' | 'STUDENT' | 'PARENT') => {
    setDemoError('');
    setDemoLoading(role);
    try {
      await onLaunchDemo(role);
      onClose();
    } catch (err: any) {
      setDemoError(err?.message || 'Unable to launch demo right now. Please try again.');
    } finally {
      setDemoLoading(null);
    }
  };

  return (
    <AnimatedOverlay
      open={open}
      onClose={onClose}
      variant="modal"
      zIndexClass="z-[90]"
      backdropClassName="bg-slate-950/70 backdrop-blur-md"
      closeOnBackdropClick={false}
      ariaLabel="Important Notice: Institution Passcode Required"
      panelClassName="w-full max-w-lg my-auto"
    >
      <div className="relative overflow-hidden rounded-3xl bg-white shadow-2xl shadow-slate-950/40 ring-1 ring-amber-400/60">
        {/* Top Unmissable Alert Ribbon */}
        <div className="relative flex items-center justify-between gap-3 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-5 py-2.5 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-80" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white" />
            </span>
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] truncate">
              Important Notice • Please Read First
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notice"
            title="Close"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/20 text-white transition hover:bg-white/35 active:scale-95 focus:outline-none focus:ring-2 focus:ring-white/80 cursor-pointer"
          >
            <X className="h-4 w-4 stroke-[2.5]" />
          </button>
        </div>

        {/* Main Content */}
        <div className="p-5 sm:p-6 space-y-5">
          {/* Headline */}
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/30 ring-4 ring-indigo-50">
              <KeyRound className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 border border-amber-200">
                Access Verification Required
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 leading-tight">
                Institution Passcode Required
              </h2>
            </div>
          </div>

          {/* Core Notice Text */}
          <p className="text-sm leading-relaxed text-slate-600">
            To register your school or coaching institute and unlock full access to{' '}
            <strong className="font-semibold text-slate-900">Academiq</strong>, you must enter a
            verified <strong className="font-semibold text-slate-900">Institution Passcode</strong>.
            This protects every workspace so only authorized educators can onboard students and
            manage records.
          </p>

          {/* Official Contact Email Box */}
          <div className="rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50/90 via-white to-amber-50/60 p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-indigo-700">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span>Request Your Official Passcode</span>
              </div>
              <span className="rounded-full bg-indigo-100/90 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                Auto-Filled Draft
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl bg-white/90 px-3 py-2.5 border border-indigo-100">
              <a
                href={MAILTO_HREF}
                title="Click to open your mail app with a pre-written passcode request email"
                className="font-mono text-sm sm:text-base font-bold text-indigo-700 hover:text-indigo-900 underline decoration-indigo-300 underline-offset-4 break-all transition-colors"
              >
                {CONTACT_EMAIL}
              </a>

              <button
                type="button"
                onClick={handleCopyEmail}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold border transition active:scale-95 cursor-pointer shrink-0 ${
                  copied
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
                }`}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href={MAILTO_HREF}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-indigo-500/25 transition hover:bg-indigo-700 active:scale-95"
              >
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span>Open Mail App (Auto-Write)</span>
              </a>
              <a
                href={GMAIL_WEB_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-slate-800 border border-slate-300 shadow-sm transition hover:bg-slate-50 hover:border-indigo-300 hover:text-indigo-700 active:scale-95"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span>Open in Gmail Web</span>
              </a>
            </div>

            <p className="text-[11px] text-slate-600 leading-snug">
              Tap the email above to launch Gmail or your default mail app with a ready-to-send
              English passcode request pre-written—just add your details and choose whether to send.
            </p>
          </div>

          {/* Instant Demo Exploration */}
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-600 text-white">
                  <Play className="h-3 w-3 fill-current" />
                </span>
                <span className="text-xs font-bold text-emerald-950">
                  Just want to try the demo?
                </span>
              </div>
              <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 border border-emerald-200">
                No Passcode Needed
              </span>
            </div>

            <p className="text-xs text-emerald-900/80 leading-relaxed">
              Explore live features instantly using a sample workspace before requesting access:
            </p>

            {demoError && (
              <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                {demoError}
              </p>
            )}

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={demoLoading !== null}
                onClick={() => handleDemo('TEACHER')}
                className="flex flex-col items-center justify-center gap-1 rounded-xl bg-white px-2 py-2.5 text-[11px] font-bold text-indigo-700 border border-indigo-200 shadow-sm transition hover:bg-indigo-600 hover:text-white hover:border-indigo-600 active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                {demoLoading === 'TEACHER' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Users className="h-4 w-4" />
                )}
                <span>Teacher</span>
              </button>

              <button
                type="button"
                disabled={demoLoading !== null}
                onClick={() => handleDemo('STUDENT')}
                className="flex flex-col items-center justify-center gap-1 rounded-xl bg-white px-2 py-2.5 text-[11px] font-bold text-emerald-700 border border-emerald-200 shadow-sm transition hover:bg-emerald-600 hover:text-white hover:border-emerald-600 active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                {demoLoading === 'STUDENT' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <GraduationCap className="h-4 w-4" />
                )}
                <span>Student</span>
              </button>

              <button
                type="button"
                disabled={demoLoading !== null}
                onClick={() => handleDemo('PARENT')}
                className="flex flex-col items-center justify-center gap-1 rounded-xl bg-white px-2 py-2.5 text-[11px] font-bold text-rose-700 border border-rose-200 shadow-sm transition hover:bg-rose-600 hover:text-white hover:border-rose-600 active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                {demoLoading === 'PARENT' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <HeartHandshake className="h-4 w-4" />
                )}
                <span>Parent</span>
              </button>
            </div>
          </div>

          {/* Footer Action */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-2.5 pt-1 border-t border-slate-100">
            <p className="text-[11px] text-slate-500 text-center sm:text-left">
              Already have a passcode? Close this notice to continue.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800 active:scale-95 cursor-pointer shrink-0"
            >
              <span>Close &amp; Continue</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </AnimatedOverlay>
  );
};
