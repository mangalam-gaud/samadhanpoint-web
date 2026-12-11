import React, { useState } from 'react';
import { FileText, Download, CheckCircle2, Clock, User, Filter, Calendar } from 'lucide-react';
import { Grievance, UserSession, UserRole } from '../types';
import { exportGrievancesToCSV } from '../utils/exportUtils';
import { SpeakButton } from './SpeakButton';

interface WorkReportsViewProps {
  grievances: Grievance[];
  userSession?: UserSession | null;
}

export const WorkReportsView: React.FC<WorkReportsViewProps> = ({ grievances, userSession }) => {
  const [filterDepartment, setFilterDepartment] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');

  let filtered = grievances.filter(g => {
    if (filterDepartment !== 'ALL' && g.category !== filterDepartment) return false;
    if (filterStatus !== 'ALL' && g.status !== filterStatus) return false;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-8">
      <header className="pb-6 border-b border-surface-border flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c]">
              Field Operations Ledger
            </span>
            <SpeakButton
              size="md"
              label="Read work performance summary aloud"
              text={`Work Performance Reports. ${filtered.length} total logged tasks. ${filtered.filter(g => g.status === 'RESOLVED').length} resolved, ${filtered.filter(g => g.status === 'IN_PROGRESS').length} in progress. Average turnaround 24 hours.`}
            />
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-normal text-foreground tracking-tight leading-tight">
            Work Performance Reports
          </h1>
        </div>
        <button
          onClick={() => exportGrievancesToCSV(filtered, 'work_performance_report')}
          className="flex items-center justify-center gap-2 px-5 py-2.5 bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110] hover:opacity-90 text-xs sm:text-sm font-medium rounded-full transition-opacity cursor-pointer shrink-0"
          title="Download Report as CSV"
        >
          <Download className="w-4 h-4" />
          Download Report
        </button>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pb-6 border-b border-surface-border">
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-muted-foreground">Total Logged Work</span>
          <span className="font-editorial text-3xl sm:text-4xl font-normal text-foreground tabular-nums">{filtered.length}</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-400">Resolved / Closed</span>
          <span className="font-editorial text-3xl sm:text-4xl font-normal text-emerald-700 dark:text-emerald-400 tabular-nums">
            {filtered.filter(g => g.status === 'RESOLVED').length}
          </span>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#7d6340] dark:text-[#d4b98c]">In Progress</span>
          <span className="font-editorial text-3xl sm:text-4xl font-normal text-foreground tabular-nums">
            {filtered.filter(g => g.status === 'IN_PROGRESS').length}
          </span>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-muted-foreground">Average Turnaround</span>
          <span className="font-editorial text-3xl sm:text-4xl font-normal text-[#7d6340] dark:text-[#d4b98c] tabular-nums">
            24h
          </span>
        </div>
      </div>

      <div className="bg-surface border border-surface-border rounded-2xl overflow-hidden shadow-xl">
        <div className="p-4 border-b border-surface-border flex flex-wrap gap-4 items-center justify-between">
          <h3 className="font-bold text-foreground flex items-center gap-2">
            <Filter className="w-4 h-4 text-foreground/70" />
            Detailed Work Log
          </h3>
          <div className="flex items-center gap-3">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="bg-surface border border-surface-border text-foreground/80 text-sm rounded-lg px-3 py-1.5 focus:border-yellow-500 outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="RESOLVED">Resolved</option>
              <option value="RESOLVED">Closed</option>
              <option value="IN_PROGRESS">In Progress</option>
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface/50 border-b border-surface-border text-xs text-foreground/70 font-semibold tracking-wider">
                <th className="p-4">ID</th>
                <th className="p-4">Created Date</th>
                <th className="p-4">Department</th>
                <th className="p-4">Officer Assigned</th>
                <th className="p-4">Status</th>
                <th className="p-4">Resolution Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50 text-sm">
              {filtered.map(g => (
                <tr key={g.id} className="hover:bg-surface-hover/20 transition-colors">
                  <td className="p-4 font-mono text-foreground/80">{g.trackingCode}</td>
                  <td className="p-4 text-foreground/70">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(g.createdAt).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="p-4 text-foreground/90">
                    <span className="px-2.5 py-1 rounded-md bg-surface-hover text-xs font-medium">
                      {g.category.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="p-4">
                    {g.resolutionNotes ? (
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-yellow-50 flex items-center justify-center text-yellow-600">
                          <User className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-foreground/90 font-medium text-xs">Assigned</span>
                      </div>
                    ) : (
                      <span className="text-foreground/60 italic text-xs">Unassigned</span>
                    )}
                  </td>
                  <td className="p-4">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                      g.status === 'RESOLVED'
                        ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                        : g.status === 'IN_PROGRESS'
                        ? 'bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-200'
                        : 'bg-surface-hover text-foreground/80'
                    }`}>
                      {g.status === 'RESOLVED' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      {g.status}
                    </span>
                  </td>
                  <td className="p-4 text-foreground/70 text-xs truncate max-w-[200px]" title={g.resolutionNotes || '-'}>
                    {g.resolutionNotes || '-'}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-foreground/60">
                    No work records found for the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
