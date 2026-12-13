import React from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';

// Floating bottom offline popup removed per user request:
// network status (Offline / Online) is shown cleanly in the top header without blocking page taps.
export const NetworkStatusIndicator: React.FC = () => {
  return null;
};

export const CompactNetworkBadge: React.FC<{
  showLabelOnMobile?: boolean;
  stickyOfflineOnly?: boolean;
}> = ({ showLabelOnMobile = false, stickyOfflineOnly = false }) => {
  const { isOnline } = useNetworkStatus();

  if (stickyOfflineOnly && isOnline) {
    return null;
  }

  return (
    <div
      id={
        stickyOfflineOnly
          ? 'sticky-offline-top-badge'
          : showLabelOnMobile
          ? 'mobile-network-status-badge'
          : 'navbar-network-status-badge'
      }
      title={isOnline ? 'Network: Online and connected' : 'Network: Offline (cached mode)'}
      className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold border backdrop-blur-md transition-colors select-none shrink-0 whitespace-nowrap no-glass ${
        isOnline
          ? 'bg-emerald-500/12 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-200 border-emerald-300/60 dark:border-emerald-500/40'
          : 'bg-amber-100/95 dark:bg-amber-950/85 text-amber-900 dark:text-amber-200 border-amber-400/80 dark:border-amber-500/50'
      }`}
    >
      {isOnline ? (
        <>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block shrink-0" />
          <Wifi className="w-3 h-3 text-emerald-600 dark:text-emerald-300 hidden sm:inline shrink-0" />
          <span className={`${showLabelOnMobile ? 'inline' : 'hidden xl:inline'} text-[10px]`}>
            Online
          </span>
        </>
      ) : (
        <>
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block shrink-0" />
          <WifiOff className="w-3 h-3 text-amber-700 dark:text-amber-300 shrink-0" />
          <span className="text-[10px] font-bold">Offline</span>
        </>
      )}
    </div>
  );
};
