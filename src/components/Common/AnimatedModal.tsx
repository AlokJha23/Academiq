import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type AnimationStage = 'enter' | 'exit';

/**
 * Delays unmounting until the exit CSS animation completes so every dialog,
 * drawer, dropdown, and sheet animates out smoothly before leaving the DOM.
 */
export function useAnimatedPresence(
  open: boolean,
  exitDurationMs = 200
): { mounted: boolean; stage: AnimationStage } {
  const [mounted, setMounted] = useState(open);
  const [stage, setStage] = useState<AnimationStage>(open ? 'enter' : 'exit');

  useEffect(() => {
    if (open) {
      setMounted((prev) => (prev ? prev : true));
      setStage((prev) => (prev === 'enter' ? prev : 'enter'));
      return;
    }

    if (!mounted) return;
    setStage((prev) => (prev === 'exit' ? prev : 'exit'));
    const timer = window.setTimeout(() => {
      setMounted(false);
    }, exitDurationMs);
    return () => window.clearTimeout(timer);
  }, [open, exitDurationMs, mounted]);

  return { mounted, stage };
}

/**
 * Preserves the last truthy value during exit animation so modal children
 * displaying item fields (e.g. selectedStudent) render cleanly while fading out.
 * Uses a ref instead of state+effect so inline object literals never trigger
 * infinite re-render loops.
 */
export function useAnimatedPresenceValue<T>(
  value: T | null | undefined,
  exitDurationMs = 200
): { mounted: boolean; stage: AnimationStage; value: T | null } {
  const cachedRef = useRef<T | null>(value ?? null);
  const isOpen = Boolean(value);
  const { mounted, stage } = useAnimatedPresence(isOpen, exitDurationMs);

  if (value) {
    cachedRef.current = value;
  } else if (!mounted) {
    cachedRef.current = null;
  }

  return { mounted, stage, value: value || cachedRef.current };
}

interface AnimatedOverlayProps {
  open: boolean;
  onClose?: () => void;
  variant?: 'modal' | 'drawer-top-right' | 'bottom-sheet' | 'lightbox';
  backdropClassName?: string;
  panelClassName?: string;
  zIndexClass?: string;
  alignTop?: boolean;
  allowOverflowY?: boolean;
  closeOnBackdropClick?: boolean;
  ariaLabel?: string;
  children: React.ReactNode;
}

export const AnimatedOverlay: React.FC<AnimatedOverlayProps> = ({
  open,
  onClose,
  variant = 'modal',
  backdropClassName = 'bg-slate-950/60 backdrop-blur-md',
  panelClassName = '',
  zIndexClass = 'z-50',
  alignTop = false,
  allowOverflowY = true,
  closeOnBackdropClick = true,
  ariaLabel,
  children,
}) => {
  const { mounted, stage } = useAnimatedPresence(open, 200);

  useEffect(() => {
    if (!open || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!mounted) return null;

  const isBottomSheet = variant === 'bottom-sheet';

  const isEntering = stage === 'enter';
  const backdropAnim = isEntering ? 'anim-backdrop-enter' : 'anim-backdrop-exit';
  const panelAnim = (() => {
    if (variant === 'drawer-top-right') {
      return isEntering ? 'anim-drawer-topright-enter' : 'anim-drawer-topright-exit';
    }
    if (isBottomSheet) {
      return isEntering ? 'anim-sheet-enter' : 'anim-sheet-exit';
    }
    return isEntering ? 'anim-modal-enter' : 'anim-modal-exit';
  })();

  const overlayContent = (
    <div
      data-anim-stage={stage}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={(e) => {
        if (closeOnBackdropClick && onClose && e.target === e.currentTarget) {
          onClose();
        }
      }}
      className={`academiq-glass-shell fixed inset-0 ${zIndexClass} flex ${
        isBottomSheet
          ? 'items-end sm:items-center p-0 sm:p-4'
          : alignTop
          ? 'items-start pt-16 sm:pt-20 p-3 sm:p-4'
          : 'items-center p-3 sm:p-4'
      } justify-center ${allowOverflowY ? 'overflow-y-auto' : ''} ${backdropClassName} ${backdropAnim}`}
    >
      <div
        data-anim-panel-stage={stage}
        className={`${panelAnim} ${
          isBottomSheet ? 'w-full sm:w-auto max-h-[88vh] rounded-t-3xl sm:rounded-3xl' : ''
        } ${panelClassName}`}
      >
        {children}
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(overlayContent, document.body);
  }
  return overlayContent;
};

/**
 * Reusable Dashboard & Workspace Skeleton Shimmer matching card + grid geometry
 */
export const WorkspaceSkeleton: React.FC<{ label?: string }> = ({ label }) => (
  <div className="space-y-5 page-transition-enter" aria-busy="true" aria-label={label || 'Loading workspace'}>
    {/* Hero Skeleton */}
    <div className="glass-card rounded-3xl p-6 sm:p-7 space-y-4">
      <div className="flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl skeleton-shimmer shrink-0" />
        <div className="flex-1 space-y-2.5 max-w-lg">
          <div className="h-3.5 w-36 rounded-full skeleton-shimmer" />
          <div className="h-6 w-3/4 rounded-xl skeleton-shimmer" />
          <div className="h-3 w-1/2 rounded-lg skeleton-shimmer" />
        </div>
      </div>
    </div>

    {/* Stat Cards Grid Skeleton */}
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          style={{ '--stagger-i': i } as React.CSSProperties}
          className="glass-card rounded-2xl p-4 sm:p-5 space-y-3 stagger-item"
        >
          <div className="flex items-center justify-between">
            <div className="h-3 w-20 rounded-md skeleton-shimmer" />
            <div className="w-7 h-7 rounded-lg skeleton-shimmer" />
          </div>
          <div className="h-7 w-16 rounded-lg skeleton-shimmer" />
          <div className="h-2.5 w-28 rounded-md skeleton-shimmer" />
        </div>
      ))}
    </div>

    {/* Split Panels Skeleton */}
    <div className="grid lg:grid-cols-12 gap-5">
      <div className="lg:col-span-7 glass-card rounded-2xl p-5 space-y-3.5">
        <div className="flex items-center justify-between pb-2">
          <div className="h-4 w-44 rounded-lg skeleton-shimmer" />
          <div className="h-3 w-16 rounded-md skeleton-shimmer" />
        </div>
        {[0, 1, 2].map((row) => (
          <div key={row} className="p-3.5 rounded-xl border border-white/50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1">
              <div className="w-9 h-9 rounded-xl skeleton-shimmer shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="h-3.5 w-2/3 rounded-md skeleton-shimmer" />
                <div className="h-2.5 w-1/3 rounded-md skeleton-shimmer" />
              </div>
            </div>
            <div className="h-7 w-16 rounded-lg skeleton-shimmer shrink-0" />
          </div>
        ))}
      </div>

      <div className="lg:col-span-5 glass-card rounded-2xl p-5 space-y-3.5">
        <div className="h-4 w-36 rounded-lg skeleton-shimmer" />
        {[0, 1, 2].map((card) => (
          <div key={card} className="p-3.5 rounded-xl border border-white/50 space-y-2">
            <div className="h-3.5 w-1/2 rounded-md skeleton-shimmer" />
            <div className="h-2.5 w-full rounded-md skeleton-shimmer" />
            <div className="h-2.5 w-4/5 rounded-md skeleton-shimmer" />
          </div>
        ))}
      </div>
    </div>

    {label && (
      <p className="text-center text-[11px] font-medium text-slate-500">
        {label}
      </p>
    )}
  </div>
);

/**
 * Compact Skeleton Rows for Drawers, Search Modal & List Views
 */
export const ListSkeleton: React.FC<{ rows?: number; compact?: boolean }> = ({
  rows = 4,
  compact = false,
}) => (
  <div className="space-y-2.5 p-3" aria-busy="true">
    {Array.from({ length: rows }).map((_, i) => (
      <div
        key={i}
        style={{ '--stagger-i': i } as React.CSSProperties}
        className={`flex items-start gap-3 rounded-xl stagger-item ${
          compact ? 'p-2' : 'p-3 border border-slate-200/60'
        }`}
      >
        <div className="w-8 h-8 rounded-lg skeleton-shimmer shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-3/4 rounded-md skeleton-shimmer" />
          <div className="h-2.5 w-1/2 rounded-md skeleton-shimmer" />
        </div>
      </div>
    ))}
  </div>
);
