import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { NotificationItem } from '../../types';
import { Bell, Check, X, BookOpen, FileCheck2, HelpCircle, Megaphone, Award, MessageSquare, KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { isSuperAdminUser } from '../../utils/rbac';
import { useAnimatedPresence, ListSkeleton } from './AnimatedModal';
import { emitToast } from './ToastContext';

interface NotificationDrawerProps {
  isOpen?: boolean;
  onClose: () => void;
  onNavigate?: (view: string, detailId?: string) => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen = true,
  onClose,
  onNavigate,
}) => {
  const { user, teacher, student } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      const data = await api.getNotifications();
      setNotifications(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const { mounted, stage } = useAnimatedPresence(isOpen, 190);

  useEffect(() => {
    if (isOpen) {
      loadNotifications();
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  if (!mounted) return null;
  const isEntering = stage === 'enter';

  const handleMarkAsRead = async (id: string, item?: NotificationItem) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
      window.dispatchEvent(new Event('academiq:notifications-updated'));
      if (item && onNavigate) {
        if (item.type === 'material') onNavigate('notes', item.reference_id);
        else if (item.type === 'assignment') onNavigate('assignments', item.reference_id);
        else if (item.type === 'test') onNavigate('tests', item.reference_id);
        else if (item.type === 'marks') onNavigate('marks');
        else if (item.type === 'announcement') onNavigate('announcements', item.reference_id);
        else if (item.type === 'doubt') onNavigate('doubts', item.reference_id);
        else if (item.type === 'security' && isSuperAdminUser(user, teacher, student)) {
          onNavigate('platform-admin', 'security');
        }
        onClose();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      window.dispatchEvent(new Event('academiq:notifications-updated'));
      emitToast({
        title: 'All Caught Up',
        message: 'All notifications have been marked as read.',
        variant: 'success',
      });
    } catch (err) {
      console.error(err);
      emitToast({
        title: 'Update Failed',
        message: 'Could not mark notifications as read.',
        variant: 'error',
      });
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'material':
        return <BookOpen className="w-4 h-4 text-blue-500" />;
      case 'assignment':
        return <FileCheck2 className="w-4 h-4 text-amber-500" />;
      case 'test':
        return <HelpCircle className="w-4 h-4 text-purple-500" />;
      case 'marks':
        return <Award className="w-4 h-4 text-emerald-500" />;
      case 'announcement':
        return <Megaphone className="w-4 h-4 text-rose-500" />;
      case 'doubt':
        return <MessageSquare className="w-4 h-4 text-indigo-600" />;
      case 'security':
        return <KeyRound className="w-4 h-4 text-emerald-600" />;
      default:
        return <Bell className="w-4 h-4 text-indigo-500" />;
    }
  };

  return (
    <>
      {/* Backdrop for easy closing on touch/click outside */}
      <div
        id="notifications-backdrop"
        data-anim-stage={stage}
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-slate-900/25 backdrop-blur-md ${
          isEntering ? 'anim-backdrop-enter' : 'anim-backdrop-exit'
        }`}
      />

      {/* Notification Modal Card */}
      <div
        id="notifications-dropdown-menu"
        data-anim-stage={stage}
        role="dialog"
        aria-modal="true"
        aria-label="Notifications"
        className={`fixed top-16 right-4 sm:right-6 w-[calc(100vw-2rem)] sm:w-96 max-w-md glass-modal rounded-3xl z-50 overflow-hidden ${
          isEntering ? 'anim-drawer-topright-enter' : 'anim-drawer-topright-exit'
        }`}
      >
        <div className="p-3.5 bg-white/35 border-b border-white/70 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-indigo-500/15 text-indigo-700">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold text-slate-900">Notifications</span>
              <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-full glass-pill text-indigo-800 font-bold tabular-nums">
                {notifications.filter((n) => !n.is_read).length} new
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {notifications.some((n) => !n.is_read) && (
              <button
                id="mark-all-read-btn"
                type="button"
                onClick={handleMarkAllRead}
                className="text-[11px] text-indigo-700 hover:text-indigo-900 font-semibold cursor-pointer"
              >
                Mark all as read
              </button>
            )}
            <button
              id="close-notifications-btn"
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white/60 transition-colors cursor-pointer"
              aria-label="Close notifications"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-white/55">
          {loading ? (
            <ListSkeleton rows={4} />
          ) : notifications.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-600 content-reveal">
              <Bell className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-50 soft-float" />
              <span>No notifications right now.</span>
            </div>
          ) : (
            <div className="divide-y divide-white/55 content-reveal">
              {notifications.map((item, idx) => (
                <div
                  key={item.id}
                  style={{ '--stagger-i': Math.min(idx, 8) } as React.CSSProperties}
                  onClick={() => handleMarkAsRead(item.id, item)}
                  className={`p-3 text-xs transition-colors flex items-start gap-3 cursor-pointer stagger-item list-row-interactive ${
                    item.is_read ? 'hover:bg-white/45' : 'bg-indigo-500/12 hover:bg-indigo-500/18 font-medium'
                  }`}
                >
                  <div className="mt-0.5 p-1.5 rounded-lg glass-pill shrink-0">
                    {getIcon(item.type)}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-slate-900">{item.title}</h4>
                      <span className="text-[10px] text-slate-400">
                        {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-slate-600 text-[11px] mt-0.5 leading-snug">{item.message}</p>
                  </div>
                  {!item.is_read && (
                    <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0 mt-1.5" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
