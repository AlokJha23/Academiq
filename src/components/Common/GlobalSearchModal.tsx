import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../services/api';
import { Search, X, Users, BookOpen, FileCheck2, Megaphone, ArrowRight, HelpCircle, MessageSquare } from 'lucide-react';
import { AnimatedOverlay, ListSkeleton } from './AnimatedModal';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (view: string, detailId?: string) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      const timer = setTimeout(() => {
        setQuery('');
        setResults([]);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.search(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setResults(res.results || []);
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.error(err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 40);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleSelect = (item: any) => {
    if (item.type === 'student') {
      onNavigate('students', item.id);
    } else if (item.type === 'material') {
      onNavigate('notes', item.id);
    } else if (item.type === 'assignment') {
      onNavigate('assignments', item.id);
    } else if (item.type === 'test') {
      onNavigate('tests', item.id);
    } else if (item.type === 'announcement') {
      onNavigate('announcements', item.id);
    } else if (item.type === 'doubt') {
      onNavigate('doubts', item.id);
    }
    onClose();
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'student':
        return <Users className="w-4 h-4 text-indigo-500" />;
      case 'material':
        return <BookOpen className="w-4 h-4 text-blue-500" />;
      case 'assignment':
        return <FileCheck2 className="w-4 h-4 text-amber-500" />;
      case 'test':
        return <HelpCircle className="w-4 h-4 text-purple-500" />;
      case 'announcement':
        return <Megaphone className="w-4 h-4 text-rose-500" />;
      case 'doubt':
        return <MessageSquare className="w-4 h-4 text-indigo-600" />;
      default:
        return <Search className="w-4 h-4 text-slate-400" />;
    }
  };

  return (
    <AnimatedOverlay
      open={isOpen}
      onClose={onClose}
      alignTop
      backdropClassName="bg-slate-950/45 backdrop-blur-md"
      panelClassName="w-full max-w-xl"
      ariaLabel="Global search"
    >
      <div
        id="global-search-modal-card"
        className="w-full glass-modal rounded-3xl overflow-hidden"
      >
        <div className="p-4 border-b border-slate-200/60 dark:border-white/10 flex items-center gap-3 bg-white/40 dark:bg-slate-900/75">
          <Search className="w-5 h-5 text-slate-500 dark:text-slate-300 shrink-0" />
          <input
            ref={inputRef}
            id="global-search-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search students, study notes, homework, announcements..."
            className="no-glass w-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 bg-transparent focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="no-glass text-xs px-2 py-1 bg-white/75 dark:bg-slate-800 border border-white/80 dark:border-white/15 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-white dark:hover:bg-slate-700 cursor-pointer shrink-0"
          >
            ESC
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {loading ? (
            <ListSkeleton rows={3} compact />
          ) : query && results.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No matching records found for "{query}"
            </div>
          ) : results.length > 0 ? (
            <div className="space-y-1">
              {results.map((item, idx) => (
                <button
                  key={`${item.type}-${item.id}`}
                  type="button"
                  style={{ '--stagger-i': Math.min(idx, 8) } as React.CSSProperties}
                  onClick={() => handleSelect(item)}
                  className="w-full p-2.5 rounded-xl hover:bg-white/70 dark:hover:bg-white/10 text-left flex items-center justify-between transition-colors group cursor-pointer stagger-item"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-white/75 dark:bg-slate-800 group-hover:bg-white border border-white/80 dark:border-white/10">
                      {getIcon(item.type)}
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900 group-hover:text-indigo-600">
                        {item.title}
                      </h4>
                      <p className="text-[11px] text-slate-500">{item.subtitle}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all" />
                </button>
              ))}
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-slate-400">
              Type keywords to search across students, notes, and tasks.
            </div>
          )}
        </div>
      </div>
    </AnimatedOverlay>
  );
};
