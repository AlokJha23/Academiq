import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Laptop,
  Smartphone,
  Tablet,
  Clock,
  LogOut,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Languages,
  Compass,
  MessageSquarePlus,
  HelpCircle,
  AlertTriangle,
} from 'lucide-react';
import { LoginActivityEntry } from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../context/PreferencesContext';
import { PWAInstallButton } from './PWAInstallButton';
import { ListSkeleton } from './AnimatedModal';

interface SecurityActivityPanelProps {
  onOpenLegalHelp?: (tab: 'privacy' | 'terms' | 'help') => void;
  onOpenFeedback?: () => void;
  onReplayTour?: () => void;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString([], {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function renderDeviceIcon(type?: string) {
  if (type === 'Mobile') return <Smartphone className="w-4 h-4 text-emerald-600" />;
  if (type === 'Tablet') return <Tablet className="w-4 h-4 text-amber-600" />;
  return <Laptop className="w-4 h-4 text-indigo-600" />;
}

export const SecurityActivityPanel: React.FC<SecurityActivityPanelProps> = ({
  onOpenLegalHelp,
  onOpenFeedback,
  onReplayTour,
}) => {
  const { logoutAllDevices } = useAuth();
  const { language, toggleLanguage, t } = usePreferences();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastLoginAt, setLastLoginAt] = useState<string | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sessionVersion, setSessionVersion] = useState<number>(1);
  const [history, setHistory] = useState<LoginActivityEntry[]>([]);
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
  const [signingOutAll, setSigningOutAll] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadActivity = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      setErrorMsg(null);
      const res = await api.getSecurityActivity();
      setLastLoginAt(res.last_login_at);
      setCurrentSessionId(res.current_session_id);
      setSessionVersion(res.session_version || 1);
      setHistory(res.history || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load security activity.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadActivity(false);
  }, []);

  const handleLogoutAllConfirm = async () => {
    setSigningOutAll(true);
    try {
      await logoutAllDevices();
    } finally {
      setSigningOutAll(false);
      setConfirmLogoutAll(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* App Experience, Language & PWA Card */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">{t('pref.title')}</h3>
            <p className="text-xs text-slate-600 mt-0.5">{t('pref.subtitle')}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {/* English / Hindi Language Toggle */}
          <button
            type="button"
            onClick={toggleLanguage}
            className="flex items-center justify-between gap-3 p-3.5 rounded-2xl glass-card glass-card-hover text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-700 flex items-center justify-center">
                <Languages className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">
                  {t('nav.languageLabel')}: {language === 'hi' ? 'हिन्दी (Hindi)' : 'English'}
                </p>
                <p className="text-[11px] text-slate-600">
                  {language === 'hi'
                    ? 'अंग्रेजी में बदलने के लिए क्लिक करें'
                    : 'Switch dashboard between English & हिन्दी'}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-xl glass-jewel-emerald text-white text-[11px] font-bold">
              {language === 'hi' ? 'हिं → EN' : 'EN → हिं'}
            </span>
          </button>
        </div>

        {/* One-Click Install App Card */}
        <PWAInstallButton variant="card" />

        {/* Quick Support Actions */}
        <div className="flex flex-wrap gap-2 pt-1">
          {onReplayTour && (
            <button
              type="button"
              onClick={onReplayTour}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-pill hover:bg-white/85 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-indigo-600" />
              <span>{t('nav.quickTour')}</span>
            </button>
          )}
          {onOpenFeedback && (
            <button
              type="button"
              onClick={onOpenFeedback}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-pill hover:bg-white/85 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5 text-emerald-600" />
              <span>{t('nav.sendFeedback')}</span>
            </button>
          )}
          {onOpenLegalHelp && (
            <button
              type="button"
              onClick={() => onOpenLegalHelp('help')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-pill hover:bg-white/85 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-600" />
              <span>{t('nav.privacyTermsHelp')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Account Security & Device History Card */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-400/35 text-indigo-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">{t('sec.title')}</h3>
              <p className="text-xs text-slate-600 mt-0.5">{t('sec.subtitle')}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadActivity(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill hover:bg-white/85 text-slate-800 text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{language === 'hi' ? 'रिफ्रेश' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmLogoutAll(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-700 text-white border border-white/40 text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t('sec.logoutAll')}</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-2xl glass-card">
            <p className="text-[11px] font-medium text-slate-600 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-indigo-600" />
              <span>{t('sec.lastLogin')}</span>
            </p>
            <p className="text-xs font-bold text-slate-900 mt-1 tabular-nums">
              {formatDateTime(lastLoginAt)}
            </p>
          </div>

          <div className="p-3 rounded-2xl glass-card">
            <p className="text-[11px] font-medium text-slate-600">
              {language === 'hi' ? 'कुल दर्ज लॉगिन' : 'Recorded Logins'}
            </p>
            <p className="text-xs font-bold text-slate-900 mt-1 tabular-nums">
              {history.length}
            </p>
          </div>

          <div className="p-3 rounded-2xl glass-card">
            <p className="text-[11px] font-medium text-slate-600">
              {language === 'hi' ? 'सेशन सुरक्षा वर्ज़न' : 'Security Session Version'}
            </p>
            <p className="text-xs font-bold text-emerald-700 mt-1 tabular-nums">
              v{sessionVersion} ({t('sec.active')})
            </p>
          </div>
        </div>

        {confirmLogoutAll && (
          <div className="p-4 rounded-2xl bg-rose-500/12 border border-rose-300/60 backdrop-blur-md space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-rose-800">{t('sec.logoutAllConfirmTitle')}</p>
                <p className="text-[11px] text-rose-700 mt-0.5 leading-relaxed">
                  {t('sec.logoutAllConfirmDesc')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => setConfirmLogoutAll(false)}
                disabled={signingOutAll}
                className="px-3 py-1.5 rounded-xl glass-pill text-slate-800 text-xs font-semibold cursor-pointer"
              >
                {t('sec.cancel')}
              </button>
              <button
                type="button"
                onClick={() => void handleLogoutAllConfirm()}
                disabled={signingOutAll}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {signingOutAll ? '...' : t('sec.confirmSignOutAll')}
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-300/60 text-rose-800 text-xs">
            {errorMsg}
          </div>
        )}

        {/* Recent Device Activity List */}
        {loading ? (
          <ListSkeleton rows={3} compact />
        ) : history.length === 0 ? (
          <div className="p-5 rounded-2xl glass-card text-center text-xs text-slate-600">
            {t('sec.noHistory')}
          </div>
        ) : (
          <div className="divide-y divide-white/60 glass-card rounded-2xl overflow-hidden">
            {history.map((entry, idx) => {
              const isCurrent =
                entry.id === currentSessionId ||
                (idx === 0 && !entry.revoked && entry.session_version === sessionVersion);
              const isActive = !entry.revoked && entry.session_version === sessionVersion;

              return (
                <div
                  key={entry.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-white/40 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg glass-pill flex items-center justify-center shrink-0 mt-0.5">
                      {renderDeviceIcon(entry.device_type)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {entry.device_label}
                        </span>
                        {isCurrent && isActive && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-300/50 text-indigo-800 text-[10px] font-bold">
                            {t('sec.currentSession')}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            isActive
                              ? 'bg-emerald-500/15 text-emerald-800 border border-emerald-400/40'
                              : 'bg-white/50 text-slate-600 border border-white/70'
                          }`}
                        >
                          {isActive ? (
                            <CheckCircle2 className="w-2.5 h-2.5" />
                          ) : (
                            <XCircle className="w-2.5 h-2.5" />
                          )}
                          <span>{isActive ? t('sec.active') : t('sec.signedOut')}</span>
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        IP: <span className="font-mono">{entry.ip_address || 'Local'}</span> ·{' '}
                        {entry.auth_method === 'signup' ? 'Signup' : 'Sign In'} ·{' '}
                        <span className="tabular-nums">{formatDateTime(entry.logged_in_at)}</span>
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
