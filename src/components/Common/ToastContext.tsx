import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

export interface ToastOptions {
  title?: string;
  message: string;
  variant?: ToastVariant;
  durationMs?: number;
}

interface ActiveToast extends ToastOptions {
  id: string;
  variant: ToastVariant;
  durationMs: number;
  exiting?: boolean;
}

interface ToastContextValue {
  showToast: (options: ToastOptions | string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const TOAST_EVENT = 'academiq:toast';

export function emitToast(options: ToastOptions | string): void {
  if (typeof window === 'undefined') return;
  const detail: ToastOptions = typeof options === 'string' ? { message: options } : options;
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail }));
}

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ActiveToast[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, exiting: true } : t)));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 220);
  }, []);

  const showToast = useCallback(
    (input: ToastOptions | string) => {
      const opts: ToastOptions = typeof input === 'string' ? { message: input } : input;
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const durationMs = opts.durationMs ?? 3800;
      const item: ActiveToast = {
        id,
        title: opts.title,
        message: opts.message,
        variant: opts.variant || 'info',
        durationMs,
        exiting: false,
      };
      setToasts((prev) => [...prev.slice(-3), item]);
      window.setTimeout(() => dismissToast(id), durationMs);
    },
    [dismissToast]
  );

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<ToastOptions>).detail;
      if (detail?.message) {
        showToast(detail);
      }
    };
    window.addEventListener(TOAST_EVENT, handler);
    return () => window.removeEventListener(TOAST_EVENT, handler);
  }, [showToast]);

  const getStyle = (variant: ToastVariant) => {
    switch (variant) {
      case 'success':
        return {
          icon: <CheckCircle2 className="w-4.5 h-4.5 text-emerald-700 shrink-0" />,
          badge: 'bg-emerald-500/15 border-emerald-400/40',
          bar: 'bg-emerald-600',
        };
      case 'error':
        return {
          icon: <AlertCircle className="w-4.5 h-4.5 text-rose-700 shrink-0" />,
          badge: 'bg-rose-500/15 border-rose-400/40',
          bar: 'bg-rose-600',
        };
      case 'warning':
        return {
          icon: <AlertTriangle className="w-4.5 h-4.5 text-amber-700 shrink-0" />,
          badge: 'bg-amber-500/15 border-amber-400/40',
          bar: 'bg-amber-600',
        };
      default:
        return {
          icon: <Info className="w-4.5 h-4.5 text-indigo-700 shrink-0" />,
          badge: 'bg-indigo-500/15 border-indigo-400/40',
          bar: 'bg-indigo-600',
        };
    }
  };

  const viewport = (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="academiq-glass-shell fixed top-[max(4.5rem,env(safe-area-inset-top))] right-3 sm:right-5 z-[95] flex flex-col gap-2.5 w-[calc(100vw-1.5rem)] sm:w-88 max-w-sm pointer-events-none print:hidden"
    >
      {toasts.map((toast) => {
        const style = getStyle(toast.variant);
        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto glass-modal rounded-2xl overflow-hidden shadow-xl ${
              toast.exiting ? 'anim-toast-exit' : 'anim-toast-enter'
            }`}
          >
            <div className="p-3.5 flex items-start gap-3">
              <div className={`p-1.5 rounded-xl border ${style.badge} shrink-0 mt-0.5`}>
                {style.icon}
              </div>
              <div className="flex-1 min-w-0">
                {toast.title && (
                  <p className="text-xs font-extrabold text-slate-900 leading-snug">{toast.title}</p>
                )}
                <p className="text-xs text-slate-700 leading-snug">{toast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white/60 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="h-0.5 w-full bg-white/45 overflow-hidden">
              <div
                style={{ '--toast-duration': `${toast.durationMs}ms` } as React.CSSProperties}
                className={`h-full w-full ${style.bar} toast-timer-bar`}
              />
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {typeof document !== 'undefined' ? createPortal(viewport, document.body) : viewport}
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: emitToast,
    };
  }
  return ctx;
}
