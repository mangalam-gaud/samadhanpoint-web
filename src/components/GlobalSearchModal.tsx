import React, { useState, useEffect, useRef } from 'react';
import { Search, Command, X, ArrowRight, FileText, User, Shield, MapPin, Tag, Clock, AlertTriangle } from 'lucide-react';
import { Grievance, UserSession } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { getGrievanceText } from '../utils/grievanceTranslator';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  grievances: Grievance[];
  userSession: UserSession | null;
  onSelectGrievance?: (grievance: Grievance) => void;
  onNavigateTab?: (tab: 'CITIZEN' | 'OFFICER' | 'ADMIN' | 'DUPLICATES' | 'ANALYTICS' | 'TELEMETRY') => void;
  initialQuery?: string;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  grievances,
  userSession,
  onSelectGrievance,
  onNavigateTab,
  initialQuery = '',
}) => {
  const { language, getCategoryLabel, getStatusLabel, translateApiWard } = useLanguage();
  const [query, setQuery] = useState(initialQuery);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery(initialQuery);
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
    }
  }, [isOpen, initialQuery]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const trimmed = query.trim().toLowerCase();

  // Search Results Filtering with Strict Access Control
  let matchingGrievances: Grievance[] = [];

  if (userSession) {
    // Authenticated users: allow searching grievance records
    matchingGrievances = trimmed
      ? grievances.filter(
          g =>
            g.trackingCode.toLowerCase().includes(trimmed) ||
            g.citizenName.toLowerCase().includes(trimmed) ||
            g.originalText.toLowerCase().includes(trimmed) ||
            g.englishTranslation.toLowerCase().includes(trimmed) ||
            g.location.ward.toLowerCase().includes(trimmed) ||
            g.category.toLowerCase().includes(trimmed) ||
            g.assignedDepartment.toLowerCase().includes(trimmed)
        ).slice(0, 5)
      : grievances.slice(0, 4);
  } else if (trimmed) {
    // Unauthenticated visitors: strictly require matching exact tracking code format (e.g. MUM-2026-XXXX)
    matchingGrievances = grievances.filter(
      g => g.trackingCode.toLowerCase() === trimmed
    ).slice(0, 1);
  }

  const quickNavigationActions = userSession
    ? [
        { label: 'Citizen Portal', tab: 'CITIZEN', role: ['CITIZEN'] },
        { label: 'Triage & Dispatch Desk', tab: 'OFFICER', role: ['OFFICER'] },
        { label: 'Admin Command Center', tab: 'ADMIN', role: ['ADMIN'] },
        { label: 'Authority Command HQ', tab: 'AUTHORITY', role: ['AUTHORITY'] },
        { label: 'Zonal Command Desk', tab: 'ZONAL_ADMIN', role: ['ZONAL_ADMIN'] },
        { label: 'Department Leaderboard', tab: 'DEPARTMENT_HEAD', role: ['DEPARTMENT_HEAD'] },
        { label: 'Ward Workstation', tab: 'WARD_HEAD', role: ['WARD_HEAD'] },
        { label: 'Assigned Work Orders', tab: 'WORKER', role: ['WORKER'] },
        { label: 'Duplicate Review Desk', tab: 'DUPLICATES', role: ['OFFICER', 'WARD_HEAD'] },
        { label: 'SLA Radar & Analytics', tab: 'ANALYTICS', role: ['ADMIN', 'AUTHORITY', 'DEPARTMENT_HEAD'] },
        { label: 'SLA Audit & Compliance', tab: 'AUDITOR', role: ['AUDITOR'] },
        { label: 'System Telemetry (C4)', tab: 'TELEMETRY', role: ['AUDITOR', 'ADMIN'] },
      ].filter(action => action.role.includes(userSession.role))
    : [
        { label: 'Citizen Portal', tab: 'CITIZEN' },
        { label: 'Help & FAQ', tab: 'HELP' },
      ];

  return (
    <div
      className="fixed inset-0 z-50 bg-surface/80 backdrop-blur-md flex items-start justify-center pt-16 md:pt-24 px-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-surface text-foreground rounded-xl border border-slate-700 shadow-lg overflow-hidden space-y-0"
        onClick={e => e.stopPropagation()}
      >
        {/* Search Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-surface-border bg-surface/50">
          <Search className="w-5 h-5 text-yellow-600 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Global Search grievances, tracking code (e.g. MUM-2026), ward, officer, or category..."
            className="w-full bg-transparent text-sm text-foreground placeholder:text-foreground/60 focus:outline-none"
          />
          <div className="flex items-center gap-2">
            <kbd className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono font-bold bg-surface-hover border border-slate-700 rounded text-foreground/70">
              ESC
            </kbd>
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-foreground/70 hover:text-foreground hover:bg-surface-hover transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Results Body */}
        <div className="p-4 max-h-[60vh] overflow-y-auto space-y-5 divide-y divide-slate-800/60">
          {/* Quick Navigation Section */}
          <div className="space-y-2 pt-1">
            <div className="text-[11px] font-bold tracking-wider text-yellow-600 uppercase flex items-center gap-1.5 px-2">
              <Command className="w-3.5 h-3.5" />
              <span>Quick Actions</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {quickNavigationActions.map((act, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    if (onNavigateTab) onNavigateTab(act.tab as any);
                    onClose();
                  }}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-surface-hover/40 hover:bg-yellow-600/20 border border-surface-border hover:border-yellow-500/40 text-xs font-semibold text-foreground/90 transition-all text-left"
                >
                  <span>{act.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-yellow-600 shrink-0" />
                </button>
              ))}
            </div>
          </div>

          {/* Grievances Matches */}
          <div className="space-y-2 pt-4">
            <div className="text-[11px] font-bold tracking-wider text-foreground/70 uppercase flex items-center gap-1.5 px-2">
              <FileText className="w-3.5 h-3.5" />
              <span>Matching Grievance Records ({matchingGrievances.length})</span>
            </div>

            {matchingGrievances.length === 0 ? (
              <div className="p-6 text-center text-xs text-foreground/70 bg-surface/60 rounded-2xl border border-surface-border space-y-2">
                {!userSession ? (
                  <>
                    <div className="font-bold text-brand-700 dark:text-brand-400 text-sm flex items-center justify-center gap-1.5">
                      <Shield className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                      <span>Privacy Shield Protected</span>
                    </div>
                    <p className="text-foreground/70 max-w-sm mx-auto">
                      Log in to access full grievance database. Citizens can enter their exact 12-character Tracking Code (e.g. <span className="font-mono text-yellow-700">MUM-2026-X892</span>) to check status.
                    </p>
                  </>
                ) : (
                  <div>No matching grievances found for &quot;{query}&quot;.</div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {matchingGrievances.map(g => (
                  <div
                    key={g.id}
                    onClick={() => {
                      if (onSelectGrievance) onSelectGrievance(g);
                      onClose();
                    }}
                    className="p-3 bg-surface-hover/50 hover:bg-surface-hover rounded-2xl border border-surface-border hover:border-yellow-500/50 cursor-pointer transition-all space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 font-mono font-bold text-yellow-700">
                        <span>{g.trackingCode}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface border border-slate-700 text-foreground/80 font-sans">
                          {getCategoryLabel(g.category, language)}
                        </span>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                        g.status === 'RESOLVED' ? 'bg-emerald-50 text-emerald-700 border border-emerald-500/30' :
                        g.status === 'DUPLICATE_FLAGGED' ? 'bg-brand-50 text-brand-700 dark:text-brand-400 border border-brand-500/30' :
                        'bg-yellow-50 text-yellow-700 border border-yellow-500/30'
                      }`}>
                        {getStatusLabel(g.status, language)}
                      </span>
                    </div>

                    <p className="text-xs text-foreground/80 line-clamp-1">
                      {getGrievanceText(g, language)}
                    </p>

                    <div className="flex items-center justify-between text-[11px] text-foreground/70">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-foreground/60" />
                        {translateApiWard(g.location.ward, language)}
                      </span>
                      <span className="flex items-center gap-1">
                        <User className="w-3 h-3 text-foreground/60" />
                        {g.citizenName}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-surface/80 border-t border-surface-border flex items-center justify-between text-[11px] text-foreground/60">
          <span>Tip: Press <kbd className="font-mono text-foreground/80">Cmd + K</kbd> or <kbd className="font-mono text-foreground/80">Alt + S</kbd> anytime to open</span>
          <span className="font-mono text-[10px] text-teal-600">SamadhanPoint Command Palette</span>
        </div>
      </div>
    </div>
  );
};
