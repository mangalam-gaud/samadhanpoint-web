import React, { useState, useMemo } from 'react';
import { 
  Building2, 
  MapPin, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  Users, 
  TrendingUp, 
  ArrowUpRight, 
  Flame, 
  Filter, 
  Search,
  ChevronRight,
  ShieldAlert,
  ArrowRightLeft,
  ExternalLink,
  BarChart3
} from 'lucide-react';
import { Grievance, UserSession } from '../types';
import { useLanguage, useMemoizedGrievances } from '../context/LanguageContext';
import { SlaProgressBar } from './SlaProgressBar';
import { GrievanceLanguageView } from './GrievanceLanguageView';
import { SpeakButton } from './SpeakButton';

interface ZonalAdminDashboardProps {
  userSession: UserSession;
  grievances: Grievance[];
  onRefresh?: () => void;
  onSelectGrievance?: (g: Grievance) => void;
}

export const ZonalAdminDashboard: React.FC<ZonalAdminDashboardProps> = ({
  userSession,
  grievances,
  onRefresh,
  onSelectGrievance
}) => {
  const { language, t } = useLanguage();
  const memoizedGrievances = useMemoizedGrievances(grievances, language);
  const [selectedWardFilter, setSelectedWardFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ESCALATED' | 'IN_PROGRESS' | 'RESOLVED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTicket, setSelectedTicket] = useState<Grievance | null>(null);

  // Active Zone Jurisdiction (e.g., Zone IV covering Ward K-West, Ward K-East, Ward P-South)
  const zoneName = userSession.wardJurisdiction || 'Zone-IV (Western Suburbs)';

  // Wards under this Zone
  const zonalWards = useMemo(() => {
    return [
      { id: 'Ward K-West', name: 'Ward K-West (Andheri West)', officerCount: 18, activeCases: 14, slaRate: 92 },
      { id: 'Ward K-East', name: 'Ward K-East (Andheri East)', officerCount: 15, activeCases: 19, slaRate: 86 },
      { id: 'Ward P-South', name: 'Ward P-South (Goregaon)', officerCount: 12, activeCases: 11, slaRate: 94 },
      { id: 'Ward P-North', name: 'Ward P-North (Malad)', officerCount: 16, activeCases: 22, slaRate: 81 },
    ];
  }, []);

  // Filtered Zonal Grievances
  const zonalGrievances = useMemo(() => {
    return memoizedGrievances.filter(g => {
      const matchWard = selectedWardFilter === 'ALL' || g.location.ward.includes(selectedWardFilter);
      const matchStatus = statusFilter === 'ALL' 
        ? true 
        : statusFilter === 'ESCALATED' 
        ? (g.status === 'ESCALATED' || g.sla?.isBreached)
        : g.status === statusFilter;
      const matchSearch = !searchQuery.trim() || 
        g.trackingCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.originalText.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchWard && matchStatus && matchSearch;
    });
  }, [memoizedGrievances, selectedWardFilter, statusFilter, searchQuery]);

  const escalatedCount = memoizedGrievances.filter(g => g.status === 'ESCALATED' || g.sla?.isBreached).length;
  const inProgressCount = memoizedGrievances.filter(g => g.status === 'IN_PROGRESS' || g.status === 'TRIAGED').length;
  const resolvedCount = memoizedGrievances.filter(g => g.status === 'RESOLVED').length;

  return (
    <div className="space-y-8 animate-fade-in max-w-7xl mx-auto">
      {/* Editorial Header */}
      <header className="pb-6 border-b border-surface-border flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c]">
              Zonal Command · Multi-Ward Executive Redressal
            </span>
            <SpeakButton
              size="md"
              label="Read zonal summary aloud"
              text={`${zoneName}. Zonal Command. ${inProgressCount} active cases across ${zonalWards.length} wards, ${escalatedCount} escalations, ${resolvedCount} resolved, and ${zonalWards.reduce((acc, w) => acc + w.officerCount, 0)} field officers.`}
            />
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-normal text-foreground tracking-tight leading-tight">
            {zoneName}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => onRefresh && onRefresh()}
            className="px-4 py-2 rounded-full bg-surface hover:bg-surface-hover text-foreground border border-surface-border text-xs font-medium transition-colors cursor-pointer"
          >
            Refresh Zone Data
          </button>
        </div>
      </header>

      {/* KPI Hairline Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pb-6 border-b border-surface-border">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-muted-foreground block">Zonal Active Load</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="font-editorial text-3xl sm:text-4xl font-normal text-foreground tabular-nums">{inProgressCount}</span>
            <Clock className="w-4 h-4 text-[#7d6340] dark:text-[#d4b98c]" />
          </div>
          <span className="text-xs text-muted-foreground mt-1 block">Active across {zonalWards.length} wards</span>
        </div>

        <div>
          <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-rose-700 dark:text-rose-400 block">Zonal Escalations</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="font-editorial text-3xl sm:text-4xl font-normal text-rose-700 dark:text-rose-400 tabular-nums">{escalatedCount}</span>
            <Flame className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <span className="text-xs text-muted-foreground mt-1 block">Requires commissioner directive</span>
        </div>

        <div>
          <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-400 block">Resolved</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="font-editorial text-3xl sm:text-4xl font-normal text-emerald-700 dark:text-emerald-400 tabular-nums">{resolvedCount}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <span className="text-xs text-muted-foreground mt-1 block">Verified resolutions</span>
        </div>

        <div>
          <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-muted-foreground block">Zonal Field Force</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="font-editorial text-3xl sm:text-4xl font-normal text-foreground tabular-nums">
              {zonalWards.reduce((acc, w) => acc + w.officerCount, 0)}
            </span>
            <Users className="w-4 h-4 text-[#7d6340] dark:text-[#d4b98c]" />
          </div>
          <span className="text-xs text-muted-foreground mt-1 block">Officers & field workers</span>
        </div>
      </div>

      {/* Wards Overview Grid */}
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <h2 className="font-editorial text-2xl font-normal text-foreground">
            Wards Under Jurisdiction
          </h2>
          <SpeakButton
            label="Read wards under jurisdiction"
            text={`Wards under jurisdiction: ${zonalWards.map(w => `${w.name}, ${w.slaRate} percent SLA, ${w.activeCases} active tickets`).join('. ')}.`}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {zonalWards.map(w => (
            <div 
              key={w.id} 
              onClick={() => setSelectedWardFilter(selectedWardFilter === w.id ? 'ALL' : w.id)}
              className={`p-4 rounded-xl border transition-colors cursor-pointer ${
                selectedWardFilter === w.id 
                  ? 'bg-brand-500/10 border-brand-500/40' 
                  : 'bg-surface border-surface-border hover:bg-surface-hover'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-foreground">{w.name}</span>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{w.slaRate}% SLA</span>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{w.activeCases} active tickets</span>
                <span>{w.officerCount} crew</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-surface rounded-2xl p-4 border border-surface-border shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ticket code, category, or keyword..."
            className="w-full pl-9 pr-3 py-2 bg-surface-hover border border-surface-border rounded-xl text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand-500"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(['ALL', 'ESCALATED', 'IN_PROGRESS', 'RESOLVED'] as const).map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === s
                    ? 'bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110]'
                    : 'bg-surface-hover hover:bg-surface text-muted-foreground hover:text-foreground border border-surface-border'
                }`}
              >
                {s.replace(/_/g, ' ')}
              </button>
          ))}
        </div>
      </div>

      {/* Grievance Table */}
      <div className="bg-surface rounded-2xl border border-surface-border shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-hover border-b border-surface-border text-muted-foreground uppercase text-[10px] font-bold">
              <tr>
                <th className="p-3.5">Code</th>
                <th className="p-3.5">Category & Ward</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Urgency</th>
                <th className="p-3.5">SLA Remaining</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {zonalGrievances.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-muted-foreground">
                    No tickets match the selected filters.
                  </td>
                </tr>
              ) : (
                zonalGrievances.map(g => (
                  <tr 
                    key={g.id} 
                    className="hover:bg-surface-hover/80 transition-colors cursor-pointer"
                    onClick={() => {
                      if (onSelectGrievance) onSelectGrievance(g);
                      else setSelectedTicket(g);
                    }}
                  >
                    <td className="p-3.5 font-mono font-bold text-foreground">{g.trackingCode}</td>
                    <td className="p-3.5">
                      <div className="font-semibold text-foreground">{g.category.replace(/_/g, ' ')}</div>
                      <div className="text-muted-foreground text-[11px]">{g.location.ward}</div>
                    </td>
                    <td className="p-3.5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        g.status === 'RESOLVED' 
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' 
                          : g.status === 'ESCALATED' 
                          ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' 
                          : 'bg-brand-500/10 text-brand-600 dark:text-brand-400'
                      }`}>
                        {g.status}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <span className={`text-[11px] font-semibold ${
                        g.urgency === 'CRITICAL' || g.urgency === 'HIGH' ? 'text-rose-600' : 'text-foreground'
                      }`}>
                        {g.urgency}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <span className="font-mono text-muted-foreground">{g.sla?.remainingHours ?? '--'} hrs</span>
                    </td>
                    <td className="p-3.5 text-right">
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onSelectGrievance) onSelectGrievance(g);
                          else setSelectedTicket(g);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-surface-hover hover:bg-slate-200 dark:hover:bg-slate-800 text-foreground font-semibold text-xs border border-surface-border cursor-pointer"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
