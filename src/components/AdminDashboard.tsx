import React, { useState } from 'react';
import { 
  Building2, 
  ShieldAlert, 
  Users, 
  Clock, 
  FileText, 
  CheckCircle2, 
  AlertTriangle, 
  BarChart3, 
  ShieldCheck,
  LayoutGrid,
  ArrowUpRight,
  FileSpreadsheet,
  Activity
} from 'lucide-react';
import { Grievance, UserSession, UserRole } from '../types';
import { CustomDashboardBoard } from './CustomDashboardBoard';
import { SecurityAuditTrailSection } from './SecurityAuditTrailSection';
import { SecurityTimeSeriesChart } from './SecurityTimeSeriesChart';
import { SpeakButton } from './SpeakButton';

interface AdminDashboardProps {
  grievances: Grievance[];
  onRefresh: () => void;
  userSession?: UserSession | null;
  onNavigate?: (tab: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ grievances, onRefresh, userSession, onNavigate }) => {
  const [viewMode, setViewMode] = useState<'CUSTOM_BOARD' | 'CLASSIC' | 'SECURITY_AUDIT'>('CUSTOM_BOARD');

  const totalCases = grievances.length;
  const inProgressCases = grievances.filter(g => g.status === 'TRIAGED' || g.status === 'ESCALATED').length;
  const resolvedCases = grievances.filter(g => g.status === 'RESOLVED').length;
  const breachedCases = grievances.filter(g => g.status === 'ESCALATED' || g.sla?.isBreached).length;
  const duplicateCases = grievances.filter(g => g.status === 'DUPLICATE_FLAGGED').length;

  return (
    <div className="space-y-8 max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
      {/* Editorial Header */}
      <header className="pb-6 border-b border-surface-border flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c]">
              Municipal Administration
            </span>
            <SpeakButton
              size="md"
              label="Read admin summary aloud"
              text={`Admin Command Center. ${totalCases} total cases. ${inProgressCases} in progress, ${resolvedCases} resolved, ${breachedCases} SLA breached, and ${duplicateCases} duplicates flagged.`}
            />
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-normal text-foreground tracking-tight leading-tight">
            Admin Command Center
          </h1>
        </div>

        <nav className="flex flex-wrap items-center gap-6 border-b border-surface-border lg:border-b-0 -mb-px lg:mb-0">
          <button
            type="button"
            onClick={() => setViewMode('CUSTOM_BOARD')}
            className={`pb-2.5 text-sm font-medium transition-colors flex items-center gap-2 border-b-2 cursor-pointer ${
              viewMode === 'CUSTOM_BOARD'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Interactive Board</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('CLASSIC')}
            className={`pb-2.5 text-sm font-medium transition-colors flex items-center gap-2 border-b-2 cursor-pointer ${
              viewMode === 'CLASSIC'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Classic KPIs</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('SECURITY_AUDIT')}
            className={`pb-2.5 text-sm font-medium transition-colors flex items-center gap-2 border-b-2 cursor-pointer ${
              viewMode === 'SECURITY_AUDIT'
                ? 'border-rose-600 text-rose-700 dark:text-rose-400'
                : 'border-transparent text-rose-600/80 dark:text-rose-400/80 hover:text-rose-700 dark:hover:text-rose-300'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Security Audit Trail</span>
          </button>
        </nav>
      </header>

      {viewMode === 'SECURITY_AUDIT' && (
        <SecurityAuditTrailSection />
      )}

      {viewMode === 'CUSTOM_BOARD' && userSession && (
        <CustomDashboardBoard
          userSession={userSession}
          grievances={grievances}
          onRefresh={onRefresh}
          storageKeyPrefix="admin_command"
        />
      )}

      {viewMode === 'CLASSIC' && (
        <>
          {/* KPI Cards Grid - Editorial Hairline Ledger */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6 py-4 border-b border-surface-border">
            <div>
              <div className="flex items-center justify-between text-muted-foreground mb-2">
                <span className="text-[11px] font-mono uppercase tracking-[0.16em]">Total Cases</span>
                <FileText className="w-3.5 h-3.5" />
              </div>
              <div className="font-editorial text-3xl sm:text-4xl font-normal text-foreground tabular-nums">{totalCases}</div>
            </div>
            <div>
              <div className="flex items-center justify-between text-[#7d6340] dark:text-[#d4b98c] mb-2">
                <span className="text-[11px] font-mono uppercase tracking-[0.16em]">In Progress</span>
                <Clock className="w-3.5 h-3.5" />
              </div>
              <div className="font-editorial text-3xl sm:text-4xl font-normal text-foreground tabular-nums">{inProgressCases}</div>
            </div>
            <div>
              <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 mb-2">
                <span className="text-[11px] font-mono uppercase tracking-[0.16em]">Resolved</span>
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
              <div className="font-editorial text-3xl sm:text-4xl font-normal text-emerald-700 dark:text-emerald-400 tabular-nums">{resolvedCases}</div>
            </div>
            <div>
              <div className="flex items-center justify-between text-rose-700 dark:text-rose-400 mb-2">
                <span className="text-[11px] font-mono uppercase tracking-[0.16em]">SLA Breached</span>
                <AlertTriangle className="w-3.5 h-3.5" />
              </div>
              <div className="font-editorial text-3xl sm:text-4xl font-normal text-rose-700 dark:text-rose-400 tabular-nums">{breachedCases}</div>
            </div>
            <div>
              <div className="flex items-center justify-between text-amber-700 dark:text-amber-400 mb-2">
                <span className="text-[11px] font-mono uppercase tracking-[0.16em]">Duplicates</span>
                <BarChart3 className="w-3.5 h-3.5" />
              </div>
              <div className="font-editorial text-3xl sm:text-4xl font-normal text-amber-700 dark:text-amber-400 tabular-nums">{duplicateCases}</div>
            </div>
          </div>

          {/* DEDICATED SECTION: 30-DAY THREAT INTELLIGENCE & SQL INJECTION ATTACK PATTERNS */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h3 className="font-editorial text-2xl font-normal text-foreground">
                  30-Day Security Threat Defense
                </h3>
                <SpeakButton
                  label="Read security telemetry section"
                  text="30-Day Security Threat Defense. Monitors blocked malicious payloads and audit events across municipal portals."
                />
              </div>
              <button
                type="button"
                onClick={() => setViewMode('SECURITY_AUDIT')}
                className="px-3.5 py-1.5 rounded-full bg-surface hover:bg-surface-hover border border-surface-border text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>View Full Audit Table</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c]" />
              </button>
            </div>

            <SecurityTimeSeriesChart />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => onNavigate?.('SLA_ANALYTICS')}
              className="p-4 rounded-2xl bg-surface border border-surface-border hover:border-brand-500/40 text-center transition-all cursor-pointer group shadow-xs"
            >
              <BarChart3 className="w-6 h-6 text-brand-500 dark:text-brand-400 mx-auto mb-2 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-bold text-foreground block">Analytics</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.('WORK_REPORTS')}
              className="p-4 rounded-2xl bg-surface border border-surface-border hover:border-emerald-500/40 text-center transition-all cursor-pointer group shadow-xs"
            >
              <FileSpreadsheet className="w-6 h-6 text-emerald-500 mx-auto mb-2 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-bold text-foreground block">Work Reports</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.('USER_MANAGEMENT')}
              className="p-4 rounded-2xl bg-surface border border-surface-border hover:border-brand-500/40 text-center transition-all cursor-pointer group shadow-xs"
            >
              <Users className="w-6 h-6 text-brand-500 dark:text-brand-400 mx-auto mb-2 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-bold text-foreground block">User Accounts</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.('TELEMETRY_C4')}
              className="p-4 rounded-2xl bg-surface border border-surface-border hover:border-amber-500/40 text-center transition-all cursor-pointer group shadow-xs"
            >
              <Activity className="w-6 h-6 text-amber-500 mx-auto mb-2 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-bold text-foreground block">System Telemetry</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
