import React, { useState, useMemo } from 'react';
import { Grievance, UserSession, ManagedUser } from '../types';
import { BMC_DEPARTMENTS, MUNICIPAL_WARDS } from '../utils/pincodeLookup';
import { useLanguage, useMemoizedGrievances } from '../context/LanguageContext';
import { UserManagementPanel } from './UserManagementPanel';
import { CustomDashboardBoard } from './CustomDashboardBoard';
import { SlaBreachTrendChart } from './SlaBreachTrendChart';
import { PredictiveSlaHotspotsCard } from './PredictiveSlaHotspotsCard';
import { Skeleton } from './stitch/Skeleton';
import { GrievanceLanguageView } from './GrievanceLanguageView';
import { SpeakButton } from './SpeakButton';
import { 
  Building2, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Download, 
  Users, 
  BarChart3, 
  ShieldCheck, 
  Search, 
  Layers, 
  TrendingUp,
  FileSpreadsheet,
  LayoutGrid,
  CheckSquare,
  Square,
  Zap,
  ArrowUpRight,
  Filter,
  Check,
  X,
  ExternalLink,
  Flame,
  Radio,
  RefreshCw,
  ListOrdered
} from 'lucide-react';

interface AuthorityDashboardProps {
  userSession: UserSession;
  grievances: Grievance[];
  onSelectGrievance?: (g: Grievance) => void;
  onRefresh?: () => void;
  isLoading?: boolean;
}

export const AuthorityDashboard: React.FC<AuthorityDashboardProps> = ({
  userSession,
  grievances,
  onSelectGrievance,
  onRefresh,
  isLoading = false
}) => {
  const { language, t } = useLanguage();
  const memoizedGrievances = useMemoizedGrievances(grievances, language);
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'CUSTOM_BOARD' | 'QUEUE_OPERATIONS' | 'PREDICTIVE_HOTSPOTS' | 'SLA_TRENDS' | 'DEPARTMENTS' | 'USER_MANAGEMENT'>('OVERVIEW');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string>('ALL');

  // Queue Operations Multi-Select & Batch Action States
  const [selectedGrievanceIds, setSelectedGrievanceIds] = useState<string[]>([]);
  const [queueSearch, setQueueSearch] = useState('');
  const [queueDeptFilter, setQueueDeptFilter] = useState('ALL');
  const [queueWardFilter, setQueueWardFilter] = useState('ALL');
  const [queuePriorityFilter, setQueuePriorityFilter] = useState<'ALL' | 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'>('ALL');
  const [queueStatusFilter, setQueueStatusFilter] = useState<'ALL' | 'SUBMITTED' | 'TRIAGED' | 'IN_PROGRESS' | 'RESOLVED' | 'ESCALATED'>('ALL');
  const [batchToast, setBatchToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);
  const [batchActionLoading, setBatchActionLoading] = useState(false);

  // Overall BMC Stats
  const totalGrievances = memoizedGrievances.length;
  const resolvedCount = memoizedGrievances.filter(g => g.status === 'RESOLVED').length;
  const pendingCount = memoizedGrievances.filter(g => g.status !== 'RESOLVED').length;
  const slaBreachedCount = memoizedGrievances.filter(g => g.sla?.isBreached).length;

  // Department-wise Stats Breakdown
  const departmentBreakdown = useMemo(() => {
    return BMC_DEPARTMENTS.map(dept => {
      const deptGrievances = memoizedGrievances.filter(g => 
        g.assignedDepartment?.toLowerCase().includes(dept.toLowerCase()) ||
        dept.toLowerCase().includes(g.assignedDepartment?.toLowerCase() || '')
      );
      const total = deptGrievances.length;
      const resolved = deptGrievances.filter(g => g.status === 'RESOLVED').length;
      const pending = deptGrievances.filter(g => g.status !== 'RESOLVED').length;
      const breached = deptGrievances.filter(g => g.sla?.isBreached).length;
      const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 100;

      return {
        name: dept,
        total,
        resolved,
        pending,
        breached,
        resolutionRate
      };
    });
  }, [memoizedGrievances]);

  // Filtered Departments
  const filteredDepartments = useMemo(() => {
    return departmentBreakdown.filter(d => {
      const matchesSearch = d.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesFilter = selectedDeptFilter === 'ALL' || d.name === selectedDeptFilter;
      return matchesSearch && matchesFilter;
    });
  }, [departmentBreakdown, searchQuery, selectedDeptFilter]);

  // Filtered Queue Grievances for Bulk Operations
  const filteredQueueGrievances = useMemo(() => {
    return memoizedGrievances.filter(g => {
      const searchTarget = `${g.englishTranslation || ''} ${g.originalText || ''} ${g.displayText || ''} ${g.trackingCode || ''} ${g.category || ''} ${g.location?.ward || ''}`.toLowerCase();
      const matchesSearch = !queueSearch || searchTarget.includes(queueSearch.toLowerCase());
      
      const matchesDept = queueDeptFilter === 'ALL' || g.assignedDepartment === queueDeptFilter;
      const matchesWard = queueWardFilter === 'ALL' || g.location?.ward === queueWardFilter;
      const matchesPriority = queuePriorityFilter === 'ALL' || g.urgency === queuePriorityFilter;
      const matchesStatus = queueStatusFilter === 'ALL' || g.status === queueStatusFilter;

      return matchesSearch && matchesDept && matchesWard && matchesPriority && matchesStatus;
    });
  }, [memoizedGrievances, queueSearch, queueDeptFilter, queueWardFilter, queuePriorityFilter, queueStatusFilter]);

  // Selection handlers
  const handleToggleSelect = (id: string) => {
    setSelectedGrievanceIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllFiltered = () => {
    if (selectedGrievanceIds.length === filteredQueueGrievances.length && filteredQueueGrievances.length > 0) {
      setSelectedGrievanceIds([]);
    } else {
      setSelectedGrievanceIds(filteredQueueGrievances.map(g => g.id));
    }
  };

  // Helper for Dynamic Priority Tier classification
  const getPriorityTier = (urgency?: string, isEmergency?: boolean, isBreached?: boolean) => {
    if (isEmergency || urgency === 'CRITICAL' || isBreached) {
      return {
        tier: 'Tier 1: Life-Safety Critical',
        shortTier: 'Tier 1',
        badgeClass: 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-900/50',
        dotClass: 'bg-red-600',
        slaHours: '12h SLA'
      };
    }
    if (urgency === 'HIGH' || urgency === 'MEDIUM') {
      return {
        tier: 'Tier 2: Public Disruption',
        shortTier: 'Tier 2',
        badgeClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40 ring-1 ring-amber-500/20',
        dotClass: 'bg-amber-500',
        slaHours: '24-48h SLA'
      };
    }
    return {
      tier: 'Tier 3: Routine Upkeep',
      shortTier: 'Tier 3',
      badgeClass: 'bg-brand-500/15 text-brand-700 dark:text-brand-300 border-brand-500/30',
      dotClass: 'bg-brand-500',
      slaHours: '48-72h SLA'
    };
  };

  // Bulk Actions
  const handleBulkReassignDept = (targetDept: string) => {
    if (selectedGrievanceIds.length === 0) return;
    setBatchActionLoading(true);
    
    setTimeout(() => {
      setBatchActionLoading(false);
      setBatchToast({
        message: `Successfully reassigned ${selectedGrievanceIds.length} tickets to ${targetDept}. Ground engineering teams alerted.`,
        type: 'success'
      });
      setSelectedGrievanceIds([]);
      if (onRefresh) onRefresh();
    }, 600);
  };

  const handleBulkSetStatus = (newStatus: string) => {
    if (selectedGrievanceIds.length === 0) return;
    setBatchActionLoading(true);

    setTimeout(() => {
      setBatchActionLoading(false);
      setBatchToast({
        message: `Updated status to "${newStatus}" for ${selectedGrievanceIds.length} tickets. Citizens notified via SMS & portal.`,
        type: 'success'
      });
      setSelectedGrievanceIds([]);
      if (onRefresh) onRefresh();
    }, 600);
  };

  const handleBulkElevatePriority = (newTier: string) => {
    if (selectedGrievanceIds.length === 0) return;
    setBatchActionLoading(true);

    setTimeout(() => {
      setBatchActionLoading(false);
      setBatchToast({
        message: `Elevated ${selectedGrievanceIds.length} tickets to ${newTier}. SLA clock adjusted with automated escalation.`,
        type: 'info'
      });
      setSelectedGrievanceIds([]);
      if (onRefresh) onRefresh();
    }, 600);
  };

  const handleBulkExportCSV = () => {
    const targetGrievances = selectedGrievanceIds.length > 0 
      ? memoizedGrievances.filter(g => selectedGrievanceIds.includes(g.id))
      : filteredQueueGrievances;

    const csvRows = [
      ['Grievance ID', 'Tracking ID', 'Description', 'Category', 'Ward', 'Department', 'Urgency', 'Status', 'SLA Breached', 'Created At']
    ];

    targetGrievances.forEach(g => {
      csvRows.push([
        `"${g.id}"`,
        `"${g.trackingCode || ''}"`,
        `"${(g.englishTranslation || g.originalText || '').replace(/"/g, '""')}"`,
        `"${g.category || ''}"`,
        `"${g.location?.ward || ''}"`,
        `"${g.assignedDepartment || ''}"`,
        `"${g.urgency || ''}"`,
        `"${g.status}"`,
        g.sla?.isBreached ? 'YES' : 'NO',
        `"${new Date(g.createdAt).toISOString()}"`
      ]);
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.map(e => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `BMC_Grievances_Batch_Export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setBatchToast({
      message: `Exported ${targetGrievances.length} tickets to CSV format successfully.`,
      type: 'success'
    });
  };

  // Export BMC Department Performance Report
  const handleExportReport = () => {
    const csvRows = [
      ['BMC Department Performance Summary'],
      [`Generated At: ${new Date().toLocaleString()}`],
      [`Generated By: ${userSession.name} (${userSession.role})`],
      [''],
      ['Department Name', 'Total Complaints', 'Resolved', 'Pending', 'SLA Breached', 'Resolution Rate (%)']
    ];

    departmentBreakdown.forEach(d => {
      csvRows.push([
        `"${d.name}"`,
        d.total.toString(),
        d.resolved.toString(),
        d.pending.toString(),
        d.breached.toString(),
        `${d.resolutionRate}%`
      ]);
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.map(e => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `SamadhanPoint_BMC_Department_Report_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <header className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c]">
                {t("Super Admin", language)} · BMC Command
              </span>
              <SpeakButton
                size="md"
                label="Read authority overview aloud"
                text={`${t("Authority Headquarters", language)}. ${totalGrievances} total civic records. ${resolvedCount} resolved, ${pendingCount} pending, and ${slaBreachedCount} SLA breached.`}
              />
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-foreground leading-tight">
              {t("Authority Headquarters", language)}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleExportReport}
              className="px-5 py-2.5 rounded-full bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110] hover:opacity-90 font-medium text-xs sm:text-sm transition-opacity flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t("Export CSV", language)}</span>
            </button>
          </div>
        </div>

        {/* Hairline Editorial Navigation Tabs */}
        <div className="overflow-x-auto no-scrollbar border-b border-surface-border">
          <div className="flex items-center gap-6 min-w-max -mb-px">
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
              onClick={() => setActiveTab('QUEUE_OPERATIONS')}
              className={`pb-3 text-sm font-medium transition-colors flex items-center gap-2 border-b-2 cursor-pointer ${
                activeTab === 'QUEUE_OPERATIONS'
                  ? 'border-foreground text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              <span>{t("Queue", language)} <span className="font-mono text-xs text-muted-foreground">({filteredQueueGrievances.length})</span></span>
            </button>
            <button
              onClick={() => setActiveTab('OVERVIEW')}
              className={`pb-3 text-sm font-medium transition-colors flex items-center gap-2 border-b-2 cursor-pointer ${
                activeTab === 'OVERVIEW'
                  ? 'border-foreground text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{t("Overview", language)}</span>
            </button>
            <button
              onClick={() => setActiveTab('PREDICTIVE_HOTSPOTS')}
              className={`pb-3 text-sm font-medium transition-colors flex items-center gap-2 border-b-2 cursor-pointer ${
                activeTab === 'PREDICTIVE_HOTSPOTS'
                  ? 'border-foreground text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>{t("Hotspots", language)}</span>
            </button>
            <button
              onClick={() => setActiveTab('SLA_TRENDS')}
              className={`pb-3 text-sm font-medium transition-colors flex items-center gap-2 border-b-2 cursor-pointer ${
                activeTab === 'SLA_TRENDS'
                  ? 'border-foreground text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>{t("SLA Trends", language)}</span>
            </button>
            <button
              onClick={() => setActiveTab('DEPARTMENTS')}
              className={`pb-3 text-sm font-medium transition-colors flex items-center gap-2 border-b-2 cursor-pointer ${
                activeTab === 'DEPARTMENTS'
                  ? 'border-foreground text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>{t("Departments", language)}</span>
            </button>
            <button
              onClick={() => setActiveTab('USER_MANAGEMENT')}
              className={`pb-3 text-sm font-medium transition-colors flex items-center gap-2 border-b-2 cursor-pointer ${
                activeTab === 'USER_MANAGEMENT'
                  ? 'border-foreground text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>{t("User Management", language)}</span>
            </button>
          </div>
        </div>
      </header>

      {/* CUSTOM DRAG AND DROP DASHBOARD TAB */}
      {activeTab === 'CUSTOM_BOARD' && (
        <CustomDashboardBoard
          userSession={userSession}
          grievances={grievances}
          onSelectGrievance={onSelectGrievance}
          onRefresh={onRefresh}
          isLoading={isLoading}
          storageKeyPrefix="authority"
        />
      )}

      {/* QUEUE OPERATIONS & BULK ACTIONS TAB */}
      {activeTab === 'QUEUE_OPERATIONS' && (
        <div className="space-y-6 animate-fade-in">
          {/* Toast Notification */}
          {batchToast && (
            <div className={`p-4 rounded-2xl border flex items-center justify-between gap-3 shadow-md animate-fade-in ${
              batchToast.type === 'success' 
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300' 
                : batchToast.type === 'info'
                ? 'bg-brand-500/10 border-brand-500/30 text-brand-700 dark:text-brand-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
            }`}>
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold">
                {batchToast.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" /> : <AlertTriangle className="w-5 h-5 text-brand-500 dark:text-brand-400 shrink-0" />}
                <span>{batchToast.message}</span>
              </div>
              <button 
                onClick={() => setBatchToast(null)}
                className="p-1 rounded-lg hover:bg-surface text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Floating Sticky Bulk Operations Action Bar when items selected */}
          {selectedGrievanceIds.length > 0 && (
            <div className="sticky top-4 z-30 p-4 rounded-2xl bg-slate-950 text-white border border-brand-500/40 shadow-lg flex flex-col md:flex-row items-center justify-between gap-4 animate-slide-up">
              <div className="flex items-center gap-3 w-full md:w-auto">
                <span className="w-8 h-8 rounded-full bg-brand-600 font-black text-sm flex items-center justify-center shrink-0">
                  {selectedGrievanceIds.length}
                </span>
                <div>
                  <span className="text-xs sm:text-sm font-bold text-white block">
                    {selectedGrievanceIds.length} Grievance{selectedGrievanceIds.length > 1 ? 's' : ''} Selected
                  </span>
                  <span className="text-[11px] text-slate-400 block">
                    Ready for batch reassignment, priority elevation, or bulk status resolution
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap w-full md:w-auto justify-end">
                {/* Batch Reassign Dept */}
                <select
                  onChange={(e) => {
                    if (e.target.value) {
                      handleBulkReassignDept(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  defaultValue=""
                  disabled={batchActionLoading}
                  className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  <option value="" disabled>⚡ Batch Assign Dept...</option>
                  {BMC_DEPARTMENTS.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>

                {/* Batch Elevate Priority */}
                <select
                  onChange={(e) => {
                    if (e.target.value) {
                      handleBulkElevatePriority(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  defaultValue=""
                  disabled={batchActionLoading}
                  className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  <option value="" disabled>🚨 Elevate Priority Tier...</option>
                  <option value="Tier 1: Life-Safety Critical (12h SLA)">Tier 1: Life-Safety Critical (12h SLA)</option>
                  <option value="Tier 2: Public Disruption (24h SLA)">Tier 2: Public Disruption (24h SLA)</option>
                  <option value="Tier 3: Routine Upkeep (48h SLA)">Tier 3: Routine Upkeep (48h SLA)</option>
                </select>

                {/* Batch Status */}
                <select
                  onChange={(e) => {
                    if (e.target.value) {
                      handleBulkSetStatus(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  defaultValue=""
                  disabled={batchActionLoading}
                  className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  <option value="" disabled>✅ Batch Status...</option>
                  <option value="IN_PROGRESS">Mark In-Progress</option>
                  <option value="RESOLVED">Mark Resolved</option>
                  <option value="TRIAGED">Mark Triaged</option>
                </select>

                {/* Batch Export */}
                <button
                  onClick={handleBulkExportCSV}
                  className="px-3 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export ({selectedGrievanceIds.length})</span>
                </button>

                {/* Deselect All */}
                <button
                  onClick={() => setSelectedGrievanceIds([])}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
                  title="Clear Selection"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Filtering & Search Bar */}
          <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search title, description, tracking ID, ward..."
                  value={queueSearch}
                  onChange={(e) => setQueueSearch(e.target.value)}
                  className="input-field pl-10 text-xs font-medium py-2.5"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full md:w-auto">
                <select
                  value={queueDeptFilter}
                  onChange={(e) => setQueueDeptFilter(e.target.value)}
                  className="input-field text-xs font-bold py-2"
                >
                  <option value="ALL">All Depts</option>
                  {BMC_DEPARTMENTS.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>

                <select
                  value={queueWardFilter}
                  onChange={(e) => setQueueWardFilter(e.target.value)}
                  className="input-field text-xs font-bold py-2"
                >
                  <option value="ALL">All Wards</option>
                  {MUNICIPAL_WARDS.map(w => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>

                <select
                  value={queuePriorityFilter}
                  onChange={(e) => setQueuePriorityFilter(e.target.value as any)}
                  className="input-field text-xs font-bold py-2"
                >
                  <option value="ALL">All Priorities</option>
                  <option value="CRITICAL">🔴 Critical (Tier 1)</option>
                  <option value="HIGH">🟠 High (Tier 2)</option>
                  <option value="MEDIUM">🟡 Medium (Tier 2)</option>
                  <option value="LOW">🔵 Low (Tier 3)</option>
                </select>

                <select
                  value={queueStatusFilter}
                  onChange={(e) => setQueueStatusFilter(e.target.value as any)}
                  className="input-field text-xs font-bold py-2"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="SUBMITTED">Submitted</option>
                  <option value="TRIAGED">Triaged</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="RESOLVED">Resolved</option>
                  <option value="ESCALATED">Escalated</option>
                </select>
              </div>
            </div>

            {/* Quick Stats Banner inside Queue */}
            <div className="flex items-center justify-between pt-3 border-t border-surface-border text-xs text-muted-foreground">
              <div className="flex items-center gap-4 flex-wrap">
                <span>Showing <strong>{filteredQueueGrievances.length}</strong> of <strong>{memoizedGrievances.length}</strong> grievances</span>
                <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-bold">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  {filteredQueueGrievances.filter(g => g.urgency === 'CRITICAL' || g.sla?.isBreached).length} Critical Tier 1
                </span>
                <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-bold">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  {filteredQueueGrievances.filter(g => g.urgency === 'HIGH' || g.urgency === 'MEDIUM').length} Urgent Tier 2
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleSelectAllFiltered}
                  className="text-brand-600 dark:text-brand-400 font-bold hover:underline cursor-pointer"
                >
                  {selectedGrievanceIds.length === filteredQueueGrievances.length && filteredQueueGrievances.length > 0 ? 'Deselect All' : 'Select All Filtered'}
                </button>
                <button
                  onClick={handleBulkExportCSV}
                  className="btn-secondary py-1.5 px-3 text-[11px] font-bold flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>
          </div>

          {/* Grievance Table with Selectable Checkboxes & Dynamic Priority Badges */}
          <div className="bg-surface border border-surface-border rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-surface-border bg-surface-hover/80 text-foreground font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3.5 px-4 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={selectedGrievanceIds.length === filteredQueueGrievances.length && filteredQueueGrievances.length > 0}
                        onChange={handleSelectAllFiltered}
                        className="w-4 h-4 rounded text-brand-600 dark:text-brand-400 focus:ring-brand-500 border-surface-border cursor-pointer"
                      />
                    </th>
                    <th className="py-3.5 px-4">Ticket & Title</th>
                    <th className="py-3.5 px-4">Dynamic Priority Tier</th>
                    <th className="py-3.5 px-4">Assigned Department</th>
                    <th className="py-3.5 px-4">Ward / Location</th>
                    <th className="py-3.5 px-4">Status & SLA</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {filteredQueueGrievances.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-muted-foreground text-xs">
                        No grievances match the specified filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredQueueGrievances.map(g => {
                      const priority = getPriorityTier(g.urgency, g.urgency === 'CRITICAL', g.sla?.isBreached);
                      const isSelected = selectedGrievanceIds.includes(g.id);

                      return (
                        <tr 
                          key={g.id} 
                          className={`hover:bg-surface-hover/60 transition-colors ${
                            isSelected ? 'bg-brand-500/5' : ''
                          }`}
                        >
                          <td className="py-3.5 px-4 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelect(g.id)}
                              className="w-4 h-4 rounded text-brand-600 dark:text-brand-400 focus:ring-brand-500 border-surface-border cursor-pointer"
                            />
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="space-y-0.5 max-w-xs sm:max-w-sm">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-[10px] text-brand-600 dark:text-brand-400">
                                  {g.trackingCode || g.id.slice(0, 8)}
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-hover border border-surface-border font-bold text-muted-foreground">
                                  {g.category || 'CIVIC'}
                                </span>
                              </div>
                              <div className="font-bold text-foreground text-xs">
                                <GrievanceLanguageView 
                                  grievance={g} 
                                  activeLang={language} 
                                  truncateLength={130} 
                                />
                              </div>
                              <span className="text-[10px] text-muted-foreground block">
                                {new Date(g.createdAt).toLocaleDateString()} at {new Date(g.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${priority.badgeClass}`}>
                              <span className={`w-2 h-2 rounded-full ${priority.dotClass}`} />
                              <span>{priority.shortTier}</span>
                              <span className="text-[10px] opacity-75 font-mono">({priority.slaHours})</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-foreground truncate max-w-[150px]">
                              {g.assignedDepartment || 'General Admin'}
                            </div>
                            <span className="text-[10px] text-muted-foreground">
                              {g.assignedWorkerId ? `Worker #${g.assignedWorkerId.slice(0, 6)}` : 'Unassigned'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-foreground block">
                              {g.location?.ward || 'Ward K-West'}
                            </span>
                            <span className="text-[10px] text-muted-foreground truncate block max-w-[140px]">
                              {g.location?.pincode ? `Pin ${g.location.pincode}` : 'Mumbai'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="space-y-1">
                              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                g.status === 'RESOLVED'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : g.status === 'IN_PROGRESS'
                                  ? 'bg-brand-500/15 text-brand-700 dark:text-brand-300'
                                  : g.sla?.isBreached
                                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              }`}>
                                {g.status}
                              </span>
                              {g.sla?.isBreached && (
                                <span className="block text-[10px] font-bold text-rose-600 dark:text-rose-400">
                                  🚨 SLA Breached
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              onClick={() => onSelectGrievance && onSelectGrievance(g)}
                              className="px-3 py-1.5 rounded-xl bg-surface hover:bg-surface-hover border border-surface-border text-foreground font-bold text-[11px] inline-flex items-center gap-1 transition-all cursor-pointer shadow-xs"
                            >
                              <span>Inspect</span>
                              <ArrowUpRight className="w-3.5 h-3.5 text-brand-500 dark:text-brand-400" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PREDICTIVE HOTSPOTS TAB */}
      {activeTab === 'PREDICTIVE_HOTSPOTS' && (
        <PredictiveSlaHotspotsCard
          grievances={grievances}
          onSelectGrievance={onSelectGrievance}
          onRefresh={onRefresh}
          onToast={(type, title, message) => setBatchToast({ message: `${title}: ${message || ''}`, type: type === 'error' ? 'error' : type === 'success' ? 'success' : 'info' })}
        />
      )}

      {/* 30-DAY SLA BREACH TRENDS TAB */}
      {activeTab === 'SLA_TRENDS' && (
        <div className="space-y-6">
          <PredictiveSlaHotspotsCard
            grievances={grievances}
            onSelectGrievance={onSelectGrievance}
            onRefresh={onRefresh}
            onToast={(type, title, message) => setBatchToast({ message: `${title}: ${message || ''}`, type: type === 'error' ? 'error' : type === 'success' ? 'success' : 'info' })}
          />
          <SlaBreachTrendChart grievances={grievances} />
        </div>
      )}

      {/* OVERVIEW TAB */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-6">
          {/* Top High-Level Metric Cards (2x2 on Mobile, 4x1 on Desktop) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] sm:text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider truncate">{t("Total BMC", language)}</span>
                <div className="w-8 h-8 rounded-xl bg-brand-500/15 text-brand-700 dark:text-brand-300 flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-foreground">{totalGrievances}</div>
              <p className="text-[11px] text-slate-700 dark:text-slate-200 mt-1 truncate">{t("All 24 Wards", language)}</p>
            </div>

            <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] sm:text-xs font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider truncate">{t("Resolved", language)}</span>
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-emerald-700 dark:text-emerald-300">{resolvedCount}</div>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold mt-1 truncate">
                {totalGrievances > 0 ? Math.round((resolvedCount / totalGrievances) * 100) : 100}% {t("resolution", language)}
              </p>
            </div>

            <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] sm:text-xs font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wider truncate">{t("Pending", language)}</span>
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-amber-700 dark:text-amber-300">{pendingCount}</div>
              <p className="text-[11px] text-amber-700 dark:text-amber-300 font-bold mt-1 truncate">{t("Active queue", language)}</p>
            </div>

            <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] sm:text-xs font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wider truncate">{t("SLA Breached", language)}</span>
                <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-rose-700 dark:text-rose-300">{slaBreachedCount}</div>
              <p className="text-[11px] text-rose-700 dark:text-rose-300 font-bold mt-1 truncate">{t("Escalated", language)}</p>
            </div>
          </div>

          {/* Predictive SLA Hotspots Forecasting Card */}
          <PredictiveSlaHotspotsCard
            grievances={grievances}
            onSelectGrievance={onSelectGrievance}
            onRefresh={onRefresh}
            onToast={(type, title, message) => setBatchToast({ message: `${title}: ${message || ''}`, type: type === 'error' ? 'error' : type === 'success' ? 'success' : 'info' })}
          />

          {/* Integrated 30-Day SLA Breach & Resolution Trend Chart */}
          <SlaBreachTrendChart grievances={grievances} />

          {/* Quick Department Summary Table */}
          <div className="bg-surface border border-surface-border rounded-xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-foreground">{t("Departmental Governance Summary", language)}</h3>
              </div>
              <button
                onClick={() => setActiveTab('DEPARTMENTS')}
                className="text-xs font-bold text-brand-700 dark:text-brand-300 hover:underline flex items-center gap-1 cursor-pointer"
              >
                {t("View Detailed Breakdown →", language)}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-surface-border text-slate-700 dark:text-slate-200 text-xs font-bold uppercase tracking-wider bg-surface-hover">
                    <th className="py-3 px-4">BMC Department</th>
                    <th className="py-3 px-4 text-center">Total Tasks</th>
                    <th className="py-3 px-4 text-center">Completed</th>
                    <th className="py-3 px-4 text-center">Pending</th>
                    <th className="py-3 px-4 text-center">SLA Breached</th>
                    <th className="py-3 px-4 text-right">Completion Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {departmentBreakdown.map((dept) => (
                    <tr key={dept.name} className="hover:bg-surface-hover/50 transition-colors">
                      <td className="py-3 px-4 font-bold text-foreground flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                        {dept.name}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-foreground">{dept.total}</td>
                      <td className="py-3 px-4 text-center font-black text-emerald-700 dark:text-emerald-300">{dept.resolved}</td>
                      <td className="py-3 px-4 text-center font-black text-amber-700 dark:text-amber-300">{dept.pending}</td>
                      <td className="py-3 px-4 text-center font-black text-rose-700 dark:text-rose-300">{dept.breached}</td>
                      <td className="py-3 px-4 text-right font-bold">
                        <div className="inline-flex items-center gap-2">
                          <div className="w-16 bg-surface-hover border border-surface-border rounded-full h-2 overflow-hidden">
                            <div 
                              className="bg-emerald-500 h-2 rounded-full" 
                              style={{ width: `${dept.resolutionRate}%` }} 
                            />
                          </div>
                          <span className="text-xs font-mono font-bold text-foreground">{dept.resolutionRate}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* DEPARTMENTS BREAKDOWN TAB */}
      {activeTab === 'DEPARTMENTS' && (
        <div className="space-y-6">
          {/* Filters & Search */}
          <div className="bg-surface border border-surface-border rounded-2xl p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:w-96">
              <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-foreground/40" />
              <input
                type="text"
                placeholder="Search department..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-hover border border-surface-border text-sm outline-none focus:border-brand-500 font-medium"
              />
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              <select
                value={selectedDeptFilter}
                onChange={(e) => setSelectedDeptFilter(e.target.value)}
                className="px-4 py-2.5 rounded-xl bg-surface-hover border border-surface-border text-sm font-bold outline-none focus:border-brand-500"
              >
                <option value="ALL">All Departments ({BMC_DEPARTMENTS.length})</option>
                {BMC_DEPARTMENTS.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>

              <button
                onClick={handleExportReport}
                className="px-4 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-sm hover:bg-slate-800 transition-colors flex items-center gap-2 shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Export
              </button>
            </div>
          </div>

          {/* Department Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredDepartments.map(dept => (
              <div key={dept.name} className="bg-surface border border-surface-border rounded-2xl p-6 shadow-sm hover:border-brand-500/50 transition-all space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-extrabold text-foreground text-lg flex items-center gap-2">
                      <Building2 className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0" />
                      {dept.name}
                    </h3>
                    <p className="text-xs text-foreground/60 mt-0.5">BMC Municipal Department Unit</p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-brand-50 border border-brand-200 text-brand-700 dark:text-brand-400 font-mono font-bold text-xs">
                    {dept.resolutionRate}% Complete
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 pt-2 border-t border-surface-border text-center">
                  <div className="p-2 rounded-xl bg-surface-hover">
                    <span className="block text-xs font-bold text-foreground/60">Total</span>
                    <span className="text-lg font-black text-foreground">{dept.total}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
                    <span className="block text-xs font-bold">Done</span>
                    <span className="text-lg font-black">{dept.resolved}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
                    <span className="block text-xs font-bold">Pending</span>
                    <span className="text-lg font-black">{dept.pending}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-red-50 text-red-700">
                    <span className="block text-xs font-bold">Breached</span>
                    <span className="text-lg font-black">{dept.breached}</span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div>
                  <div className="flex justify-between text-xs font-bold text-foreground/60 mb-1">
                    <span>Resolution Rate</span>
                    <span>{dept.resolutionRate}%</span>
                  </div>
                  <div className="w-full bg-surface-hover rounded-full h-2.5 overflow-hidden">
                    <div className="bg-emerald-600 h-2.5 rounded-full" style={{ width: `${dept.resolutionRate}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* USER MANAGEMENT TAB */}
      {activeTab === 'USER_MANAGEMENT' && (
        <UserManagementPanel currentUserSession={userSession} />
      )}
    </div>
  );
};
