import React, { useState, useEffect, useMemo } from 'react';
import { Skeleton } from './stitch/Skeleton';
import { Grievance, UserSession, ManagedUser } from '../types';
import { MUNICIPAL_WARDS } from '../utils/pincodeLookup';
import { fetchManagedUsers } from '../utils/userManager';
import { maskEmail } from '../utils/masking';
import { Leaderboard } from './Leaderboard';
import { WorkerDetailsModal } from './WorkerDetailsModal';
import { CustomDashboardBoard } from './CustomDashboardBoard';
import { useLanguage } from '../context/LanguageContext';
import { SpeakButton } from './SpeakButton';
import { 
  Building2, 
  Trophy, 
  Award, 
  Star, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Users, 
  Gift, 
  MapPin, 
  Search,
  BarChart2,
  Medal,
  LayoutGrid
} from 'lucide-react';

interface DepartmentHeadDashboardProps {
  userSession: UserSession;
  grievances: Grievance[];
  onSelectGrievance?: (g: Grievance) => void;
  onRefresh?: () => void;
}

export const DepartmentHeadDashboard: React.FC<DepartmentHeadDashboardProps> = ({
  userSession,
  grievances,
  onSelectGrievance,
  onRefresh
}) => {
  const { language, t } = useLanguage();
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);
  useEffect(() => {
    fetchManagedUsers().then(users => setManagedUsers(users));
  }, []);

  const [activeTab, setActiveTab] = useState<'CUSTOM_BOARD' | 'WARD_BREAKDOWN' | 'LEADERBOARD' | 'WORKERS'>('CUSTOM_BOARD');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWardFilter, setSelectedWardFilter] = useState('ALL');
  const [selectedWorkerForModal, setSelectedWorkerForModal] = useState<ManagedUser | null>(null);

  // Active department of this Department Head (e.g. Solid Waste Management (SWM))
  const currentDept = userSession.department || 'Solid Waste Management (SWM)';

  // Filter grievances belonging only to this department
  const deptGrievances = useMemo(() => {
    return grievances.filter(g => 
      g.assignedDepartment?.toLowerCase().includes(currentDept.toLowerCase()) ||
      currentDept.toLowerCase().includes(g.assignedDepartment?.toLowerCase() || '')
    );
  }, [grievances, currentDept]);

  // All managed users/workers for this department
  const deptWorkers = useMemo(() => {
    const allUsers = managedUsers;
    return allUsers.filter(u => 
      u.role === 'WORKER' && 
      (u.department?.toLowerCase().includes(currentDept.toLowerCase()) || 
       currentDept.toLowerCase().includes(u.department?.toLowerCase() || ''))
    );
  }, [currentDept]);

  // Ward-wise breakdown for this specific department
  const wardBreakdown = useMemo(() => {
    return MUNICIPAL_WARDS.map(ward => {
      const wardGrievances = deptGrievances.filter(g => 
        g.wardJurisdiction?.toLowerCase().includes(ward.toLowerCase()) ||
        ward.toLowerCase().includes(g.wardJurisdiction?.toLowerCase() || '')
      );
      const total = wardGrievances.length;
      const resolved = wardGrievances.filter(g => g.status === 'RESOLVED').length;
      const pending = wardGrievances.filter(g => g.status !== 'RESOLVED').length;
      const breached = wardGrievances.filter(g => g.sla?.isBreached).length;
      const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 100;

      return {
        ward,
        total,
        resolved,
        pending,
        breached,
        resolutionRate
      };
    }).filter(w => selectedWardFilter === 'ALL' || w.ward === selectedWardFilter);
  }, [deptGrievances, selectedWardFilter]);

  // Top 10 Performing Workers Leaderboard according to Scorecard
  const top10Workers = useMemo(() => {
    const sorted = [...deptWorkers].sort((a, b) => (b.workerScore || 0) - (a.workerScore || 0));
    return sorted.slice(0, 10);
  }, [deptWorkers]);

  const totalDeptGrievances = deptGrievances.length;
  const resolvedDeptGrievances = deptGrievances.filter(g => g.status === 'RESOLVED').length;
  const pendingDeptGrievances = deptGrievances.filter(g => g.status !== 'RESOLVED').length;

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <header className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c]">
                {t("Department Head", language)}
              </span>
              <SpeakButton
                size="md"
                label="Read department summary aloud"
                text={`${t(currentDept, language)}. ${t("Department Head", language)}. ${totalDeptGrievances} total tasks, ${resolvedDeptGrievances} resolved, ${pendingDeptGrievances} pending. Resolution rate ${totalDeptGrievances > 0 ? Math.round((resolvedDeptGrievances / totalDeptGrievances) * 100) : 100} percent.`}
              />
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-foreground leading-tight">
              {t(currentDept, language)}
            </h1>
          </div>

          <div className="flex items-center gap-6">
            <div className="text-left md:text-right">
              <span className="block text-[11px] font-mono uppercase tracking-[0.16em] text-muted-foreground">{t("Resolution Rate", language)}</span>
              <span className="font-editorial text-3xl sm:text-4xl font-normal text-foreground tabular-nums">
                {totalDeptGrievances > 0 ? Math.round((resolvedDeptGrievances / totalDeptGrievances) * 100) : 100}%
              </span>
            </div>
          </div>
        </div>

        {/* Hairline Editorial Tabs */}
        <div className="flex flex-wrap gap-6 border-b border-surface-border -mb-px">
          <button
            onClick={() => setActiveTab('CUSTOM_BOARD')}
            className={`pb-3 text-sm font-medium transition-colors flex items-center gap-2 border-b-2 cursor-pointer ${
              activeTab === 'CUSTOM_BOARD'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>{t("Custom Board", language)}</span>
          </button>
          <button
            onClick={() => setActiveTab('LEADERBOARD')}
            className={`pb-3 text-sm font-medium transition-colors flex items-center gap-2 border-b-2 cursor-pointer ${
              activeTab === 'LEADERBOARD'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>{t("Leaderboard", language)}</span>
          </button>
          <button
            onClick={() => setActiveTab('WARD_BREAKDOWN')}
            className={`pb-3 text-sm font-medium transition-colors flex items-center gap-2 border-b-2 cursor-pointer ${
              activeTab === 'WARD_BREAKDOWN'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>{t("Wards", language)}</span>
          </button>
          <button
            onClick={() => setActiveTab('WORKERS')}
            className={`pb-3 text-sm font-medium transition-colors flex items-center gap-2 border-b-2 cursor-pointer ${
              activeTab === 'WORKERS'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{t("Staff Directory", language)}</span>
          </button>
        </div>
      </header>

      {/* CUSTOM DRAG AND DROP DASHBOARD TAB */}
      {activeTab === 'CUSTOM_BOARD' && (
        <CustomDashboardBoard
          userSession={userSession}
          grievances={deptGrievances}
          onSelectGrievance={onSelectGrievance}
          onRefresh={onRefresh}
          storageKeyPrefix={`dept_head_${currentDept.replace(/[^a-zA-Z0-9]/g, '_')}`}
        />
      )}

      {/* TOP 10 WORKERS & LEADERBOARD TAB */}
      {activeTab === 'LEADERBOARD' && (
        <Leaderboard department={currentDept} limit={10} />
      )}

      {/* WARD-WISE BREAKDOWN TAB */}
      {activeTab === 'WARD_BREAKDOWN' && (
        <div className="space-y-6">
          <div className="bg-surface border border-surface-border rounded-2xl p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
            <div>
              <h3 className="font-extrabold text-foreground text-lg">{t("Ward-Wise Department Execution", language)}</h3>
              <p className="text-xs text-foreground/60">{t("Data filtered exclusively for", language)} {t(currentDept, language)}</p>
            </div>

            <select
              value={selectedWardFilter}
              onChange={(e) => setSelectedWardFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl bg-surface-hover border border-surface-border text-sm font-bold outline-none focus:border-brand-500"
            >
              <option value="ALL">{t("All Wards", language)} ({MUNICIPAL_WARDS.length})</option>
              {MUNICIPAL_WARDS.map(w => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </div>

          {/* Ward Table */}
          <div className="bg-surface border border-surface-border rounded-xl p-6 shadow-sm overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-surface-border text-muted-foreground text-[11px] font-mono uppercase tracking-[0.14em] bg-surface-hover">
                  <th className="py-3 px-4">{t("Municipal Ward", language)}</th>
                  <th className="py-3 px-4 text-center">{t("Total Tasks", language)}</th>
                  <th className="py-3 px-4 text-center">{t("Work Done", language)}</th>
                  <th className="py-3 px-4 text-center">{t("Pending", language)}</th>
                  <th className="py-3 px-4 text-center">{t("SLA Breached", language)}</th>
                  <th className="py-3 px-4 text-right">{t("Completion Rate", language)}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {wardBreakdown.map((row) => (
                  <tr key={row.ward} className="hover:bg-surface-hover/50 transition-colors">
                    <td className="py-3 px-4 font-bold text-foreground flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                      {row.ward}
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-foreground">{row.total}</td>
                    <td className="py-3 px-4 text-center font-black text-emerald-700 dark:text-emerald-300">{row.resolved}</td>
                    <td className="py-3 px-4 text-center font-black text-amber-700 dark:text-amber-300">{row.pending}</td>
                    <td className="py-3 px-4 text-center font-black text-rose-700 dark:text-rose-300">{row.breached}</td>
                    <td className="py-3 px-4 text-right font-bold">
                      <div className="inline-flex items-center gap-2">
                        <div className="w-16 bg-surface-hover border border-surface-border rounded-full h-2 overflow-hidden">
                          <div 
                            className="bg-brand-600 h-2 rounded-full" 
                            style={{ width: `${row.resolutionRate}%` }} 
                          />
                        </div>
                        <span className="text-xs font-mono font-bold text-foreground">{row.resolutionRate}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* WORKERS DIRECTORY TAB */}
      {activeTab === 'WORKERS' && (
        <div className="bg-surface border border-surface-border rounded-xl p-6 shadow-sm space-y-4">
          <h3 className="text-lg font-bold text-foreground">{t("Registered Field Workers", language)}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {deptWorkers.map(w => (
              <div 
                key={w.id} 
                onClick={() => setSelectedWorkerForModal(w)}
                className="p-4 rounded-2xl bg-surface-hover hover:border-amber-400 border border-surface-border space-y-2 cursor-pointer transition-all hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-foreground">{w.fullName}</h4>
                  <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-300">★ {w.averageRating || 4.8}</span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-200">{t("Ward", language)}: {w.wardJurisdiction || 'Ward K-West'}</p>
                <p className="text-xs text-slate-700 dark:text-slate-200 font-mono">Email: {maskEmail(w.email)}</p>
                <div className="pt-2 border-t border-surface-border flex items-center justify-between text-xs font-bold">
                  <span className="text-brand-600 dark:text-brand-400">{t("Tasks Completed", language)}: {w.completedTasksCount || 30}</span>
                  <span className="text-amber-600">{t("Score", language)}: {w.workerScore || 90} pts</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Worker Details Modal */}
      <WorkerDetailsModal
        worker={selectedWorkerForModal}
        isOpen={!!selectedWorkerForModal}
        onClose={() => setSelectedWorkerForModal(null)}
      />
    </div>
  );
};
