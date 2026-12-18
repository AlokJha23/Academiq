import React, { useEffect, useState } from 'react';
import { ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import { useAnimatedPresence } from './AnimatedModal';
import { emitToast } from './ToastContext';

const CONSENT_STORAGE_KEY = 'academiq_cookie_consent_v1';

interface ConsentState {
  essential: true;
  preferences: boolean;
  updatedAt: string;
}

export function openCookiePreferencesModal(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('academiq:open-cookie-consent'));
  }
}

export const CookieConsentBanner: React.FC<{ hasBottomNav?: boolean }> = ({ hasBottomNav = false }) => {
  const [visible, setVisible] = useState(false);
  const bannerAnim = useAnimatedPresence(visible, 200);
  const [showCustomize, setShowCustomize] = useState(false);
  const [allowPreferences, setAllowPreferences] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!saved) {
        setVisible(true);
      } else {
        const parsed = JSON.parse(saved) as Partial<ConsentState>;
        if (typeof parsed.preferences === 'boolean') {
          setAllowPreferences(parsed.preferences);
        }
      }
    } catch {
      setVisible(true);
    }

    const handleOpen = () => {
      setShowCustomize(true);
      setVisible(true);
    };
    window.addEventListener('academiq:open-cookie-consent', handleOpen);
    return () => window.removeEventListener('academiq:open-cookie-consent', handleOpen);
  }, []);

  const saveConsent = (preferencesAccepted: boolean) => {
    const record: ConsentState = {
      essential: true,
      preferences: preferencesAccepted,
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage restrictions
    }
    setAllowPreferences(preferencesAccepted);
    setVisible(false);
    setShowCustomize(false);
    emitToast({
      title: 'Storage Preferences Saved',
      message: preferencesAccepted
        ? 'Offline cache and interface preferences enabled.'
        : 'Saved with essential offline storage only.',
      variant: 'success',
    });
  };

  if (!bannerAnim.mounted) return null;

  return (
    <aside
      data-anim-stage={bannerAnim.stage}
      role="dialog"
      aria-label="Cookie and local storage preferences"
      className={`fixed left-3 right-[5rem] sm:left-6 sm:right-auto sm:max-w-md z-40 glass-modal rounded-3xl p-3.5 sm:p-4 text-slate-900 ${
        bannerAnim.stage === 'enter' ? 'anim-drawer-bottom-enter' : 'anim-drawer-bottom-exit'
      } ${
        hasBottomNav
          ? 'bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-5'
          : 'bottom-[calc(1rem+env(safe-area-inset-bottom))]'
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-bold text-slate-900">Storage &amp; Cookie Notice</h2>
            <p className="text-[11px] text-slate-700 leading-snug mt-0.5">
              Academiq uses essential browser storage (IndexedDB &amp; session tokens) to keep your school data working offline—with zero ad trackers.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => saveConsent(false)}
          aria-label="Dismiss storage notice with essential only"
          className="p-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white/60 shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="glass-accordion" data-expanded={showCustomize}>
        <div className="glass-accordion-inner">
          <div className="mt-3 pt-2.5 border-t border-white/70 space-y-2.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-slate-900 block">Essential Offline Storage</span>
                <span className="text-slate-600">Sign-in session, classes, notes &amp; encrypted backup</span>
              </div>
              <span className="text-[10px] font-bold text-emerald-800">Always Active</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div
                onClick={() => setAllowPreferences((v) => !v)}
                className="cursor-pointer select-none"
              >
                <span className="font-semibold text-slate-900 block">Interface Preferences</span>
                <span className="text-slate-600">Remember chat sound, bookmarks &amp; view filters</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={allowPreferences}
                aria-label="Toggle interface preferences storage"
                onClick={() => setAllowPreferences((v) => !v)}
                className="glass-switch"
              >
                <span className="glass-switch-knob" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setShowCustomize((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-slate-700 hover:bg-white/60 transition-colors cursor-pointer"
        >
          <SlidersHorizontal className="w-3 h-3" />
          <span>{showCustomize ? 'Hide Options' : 'Customize'}</span>
        </button>
        <button
          id="cookie-essential-only-btn"
          type="button"
          onClick={() => saveConsent(false)}
          className="px-3 py-1.5 rounded-xl glass-pill hover:bg-white/85 text-[11px] font-semibold text-slate-800 transition-colors cursor-pointer"
        >
          Essential Only
        </button>
        <button
          id="cookie-accept-all-btn"
          type="button"
          onClick={() => saveConsent(showCustomize ? allowPreferences : true)}
          className="px-3.5 py-1.5 rounded-xl glass-jewel-indigo text-[11px] font-bold text-white transition-colors cursor-pointer"
        >
          {showCustomize ? 'Save Preferences' : 'Accept All'}
        </button>
      </div>
    </aside>
  );
};
