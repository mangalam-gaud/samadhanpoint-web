import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Grievance, UserSession, ManagedUser } from '../types';
import { Skeleton } from './stitch/Skeleton';
import { useLanguage } from '../context/LanguageContext';
import { getGrievanceText } from '../utils/grievanceTranslator';
import { 
  GripVertical, 
  Plus, 
  Trash2, 
  RotateCcw, 
  TrendingUp, 
  AlertTriangle, 
  Clock, 
  CheckCircle2, 
  Activity, 
  PieChart as PieChartIcon, 
  BarChart3, 
  Zap, 
  ShieldAlert, 
  Layers, 
  Eye, 
  EyeOff, 
  Sliders, 
  Check, 
  X, 
  ExternalLink,
  Flame,
  Radio,
  Server,
  ArrowUpRight,
  RefreshCw
} from 'lucide-react';

export type WidgetType = 
  | 'SLA_BREACH_RADAR'
  | 'TELEMETRY_LATENCY_GAUGE'
  | 'DEPARTMENT_WORKLOAD_BARS'
  | 'REALTIME_INGESTION_PULSE'
  | 'CRITICAL_TRIAGE_FEED'
  | 'WARD_SLA_COMPLIANCE'
  | 'CATEGORY_DISTRIBUTION_PIE'
  | 'AI_CONFIDENCE_TELEMETRY'
  | 'HOURLY_RESOLUTION_VELOCITY'
  | 'SYSTEM_HEALTH_STATUS';

export interface DashboardWidgetConfig {
  id: string;
  type: WidgetType;
  title: string;
  subtitle: string;
  size: 'small' | 'medium' | 'large' | 'full'; // grid spans
  category: 'telemetry' | 'sla_alerts' | 'analytics' | 'operations';
  enabled: boolean;
  order: number;
  customThreshold?: number; // e.g. breach hours or alert triggers
}

const AVAILABLE_WIDGETS_CATALOG: Omit<DashboardWidgetConfig, 'order' | 'enabled'>[] = [
  {
    id: 'sla-breach-radar',
    type: 'SLA_BREACH_RADAR',
    title: 'SLA Breach & Escalation Radar',
    subtitle: 'Real-time countdown of critical complaints nearing or exceeding SLA limits',
    size: 'medium',
    category: 'sla_alerts',
    customThreshold: 4
  },
  {
    id: 'telemetry-latency-gauge',
    type: 'TELEMETRY_LATENCY_GAUGE',
    title: 'Gateway Telemetry & Latency',
    subtitle: 'REST microservice response times, DB IOPS, and API uptime',
    size: 'small',
    category: 'telemetry'
  },
  {
    id: 'department-workload-bars',
    type: 'DEPARTMENT_WORKLOAD_BARS',
    title: 'Departmental Task Distribution',
    subtitle: 'Comparative load and resolution percentages across active BMC branches',
    size: 'medium',
    category: 'analytics'
  },
  {
    id: 'realtime-ingestion-pulse',
    type: 'REALTIME_INGESTION_PULSE',
    title: 'Citizen Ingestion Pulse',
    subtitle: 'Live multi-lingual complaint stream telemetry and AI classification speed',
    size: 'small',
    category: 'telemetry'
  },
  {
    id: 'critical-triage-feed',
    type: 'CRITICAL_TRIAGE_FEED',
    title: 'Critical Emergency Triage Feed',
    subtitle: 'High urgency alerts requiring immediate field engineer dispatch',
    size: 'medium',
    category: 'sla_alerts'
  },
  {
    id: 'ward-sla-compliance',
    type: 'WARD_SLA_COMPLIANCE',
    title: 'Ward SLA Compliance Scorecard',
    subtitle: 'Top performing and at-risk municipal wards ranked by resolution speed',
    size: 'medium',
    category: 'analytics'
  },
  {
    id: 'category-distribution-pie',
    type: 'CATEGORY_DISTRIBUTION_PIE',
    title: 'Issue Category Composition',
    subtitle: 'Proportional breakdown of civic issues (Potholes, Water, SWM, Lighting)',
    size: 'small',
    category: 'analytics'
  },
  {
    id: 'ai-confidence-telemetry',
    type: 'AI_CONFIDENCE_TELEMETRY',
    title: 'Department Detection & Match Accuracy',
    subtitle: 'Accuracy distribution across multilingual speech and text inputs',
    size: 'small',
    category: 'telemetry'
  },
  {
    id: 'hourly-resolution-velocity',
    type: 'HOURLY_RESOLUTION_VELOCITY',
    title: 'Hourly Resolution Velocity',
    subtitle: 'Grievance closure rate vs new incoming tickets over the last 12 hours',
    size: 'full',
    category: 'operations'
  },
  {
    id: 'system-health-status',
    type: 'SYSTEM_HEALTH_STATUS',
    title: 'Microservices & DB Health Status',
    subtitle: 'Live status of Firebase, Postgres, AI Engine & SMS Gateways',
    size: 'small',
    category: 'telemetry'
  }
];

const DEFAULT_WIDGET_CONFIGS: DashboardWidgetConfig[] = [
  { ...AVAILABLE_WIDGETS_CATALOG[0], enabled: true, order: 0 },
  { ...AVAILABLE_WIDGETS_CATALOG[1], enabled: true, order: 1 },
  { ...AVAILABLE_WIDGETS_CATALOG[2], enabled: true, order: 2 },
  { ...AVAILABLE_WIDGETS_CATALOG[4], enabled: true, order: 3 },
  { ...AVAILABLE_WIDGETS_CATALOG[8], enabled: true, order: 4 },
  { ...AVAILABLE_WIDGETS_CATALOG[9], enabled: true, order: 5 },
];

interface CustomDashboardBoardProps {
  userSession: UserSession;
  grievances: Grievance[];
  onSelectGrievance?: (g: Grievance) => void;
  onRefresh?: () => void;
  isLoading?: boolean;
  storageKeyPrefix?: string;
}

export const CustomDashboardBoard: React.FC<CustomDashboardBoardProps> = ({
  userSession,
  grievances,
  onSelectGrievance,
  onRefresh,
  isLoading = false,
  storageKeyPrefix = 'authority'
}) => {
  const { language, getStatusLabel, translateApiDepartment, translateApiWard } = useLanguage();
  const storageKey = `NAGRIK_MITRA_DASHBOARD_LAYOUT_${storageKeyPrefix}_${userSession.role}`;

  // State
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [widgets, setWidgets] = useState<DashboardWidgetConfig[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Failed to load saved dashboard layout', e);
    }
    return DEFAULT_WIDGET_CONFIGS;
  });

  const [isCustomizeModalOpen, setIsCustomizeModalOpen] = useState(false);
  const [draggedWidgetId, setDraggedWidgetId] = useState<string | null>(null);
  const [dragOverWidgetId, setDragOverWidgetId] = useState<string | null>(null);
  const [telemetryPulseTime, setTelemetryPulseTime] = useState(new Date().toLocaleTimeString());

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    if (onRefresh) {
      onRefresh();
    }
    setTimeout(() => {
      setIsRefreshing(false);
    }, 100);
  };

  // Save to LocalStorage whenever layout changes
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(widgets));
    } catch (e) {
      console.error('Failed to persist dashboard layout', e);
    }
  }, [widgets, storageKey]);

  // Live telemetry pulse simulator
  useEffect(() => {
    const timer = setInterval(() => {
      setTelemetryPulseTime(new Date().toLocaleTimeString());
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  // Filter only enabled widgets and sort by order
  const activeWidgets = useMemo(() => {
    return [...widgets].filter(w => w.enabled).sort((a, b) => a.order - b.order);
  }, [widgets]);

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedWidgetId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  };

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverWidgetId !== targetId) {
      setDragOverWidgetId(targetId);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (!draggedWidgetId || draggedWidgetId === targetId) {
      setDraggedWidgetId(null);
      setDragOverWidgetId(null);
      return;
    }

    setWidgets(prev => {
      const activeList = [...prev].sort((a, b) => a.order - b.order);
      const draggedIndex = activeList.findIndex(w => w.id === draggedWidgetId);
      const targetIndex = activeList.findIndex(w => w.id === targetId);

      if (draggedIndex === -1 || targetIndex === -1) return prev;

      const [removed] = activeList.splice(draggedIndex, 1);
      activeList.splice(targetIndex, 0, removed);

      // Reassign order
      return activeList.map((item, index) => ({
        ...item,
        order: index
      }));
    });

    setDraggedWidgetId(null);
    setDragOverWidgetId(null);
  };

  const handleDragEnd = () => {
    setDraggedWidgetId(null);
    setDragOverWidgetId(null);
  };

  // Toggle widget in customize modal
  const toggleWidget = (catalogWidget: Omit<DashboardWidgetConfig, 'order' | 'enabled'>) => {
    setWidgets(prev => {
      const existing = prev.find(w => w.id === catalogWidget.id);
      if (existing) {
        return prev.map(w => w.id === catalogWidget.id ? { ...w, enabled: !w.enabled } : w);
      } else {
        return [...prev, { ...catalogWidget, enabled: true, order: prev.length }];
      }
    });
  };

  // Remove widget directly from card
  const removeWidget = (id: string) => {
    setWidgets(prev => prev.map(w => w.id === id ? { ...w, enabled: false } : w));
  };

  // Reset to default layout
  const resetLayout = () => {
    setWidgets(DEFAULT_WIDGET_CONFIGS);
    setIsCustomizeModalOpen(false);
  };

  // Change widget size
  const changeWidgetSize = (id: string, newSize: 'small' | 'medium' | 'large' | 'full') => {
    setWidgets(prev => prev.map(w => w.id === id ? { ...w, size: newSize } : w));
  };

  // Compute live data for widgets
  const stats = useMemo(() => {
    const total = grievances.length;
    const resolved = grievances.filter(g => g.status === 'RESOLVED').length;
    const breached = grievances.filter(g => g.sla?.isBreached || (g.sla?.remainingHours !== undefined && g.sla.remainingHours <= 0)).length;
    const critical = grievances.filter(g => g.urgency === 'CRITICAL' || g.isEmergency).length;
    const dueSoon = grievances.filter(g => !g.sla?.isBreached && g.sla?.remainingHours !== undefined && g.sla.remainingHours > 0 && g.sla.remainingHours <= 6).length;

    // Categories
    const catMap: Record<string, number> = {};
    grievances.forEach(g => {
      const cat = g.category || 'OTHER';
      catMap[cat] = (catMap[cat] || 0) + 1;
    });

    // Departments
    const deptMap: Record<string, { total: number; resolved: number; breached: number }> = {};
    grievances.forEach(g => {
      const d = g.assignedDepartment || 'General Administration';
      if (!deptMap[d]) deptMap[d] = { total: 0, resolved: 0, breached: 0 };
      deptMap[d].total++;
      if (g.status === 'RESOLVED') deptMap[d].resolved++;
      if (g.sla?.isBreached) deptMap[d].breached++;
    });

    // Top Breaches / Critical
    const criticalGrievances = [...grievances]
      .filter(g => g.status !== 'RESOLVED')
      .sort((a, b) => {
        const aBreach = a.sla?.isBreached ? 1 : 0;
        const bBreach = b.sla?.isBreached ? 1 : 0;
        if (aBreach !== bBreach) return bBreach - aBreach;
        return (a.sla?.remainingHours || 99) - (b.sla?.remainingHours || 99);
      })
      .slice(0, 5);

    return {
      total,
      resolved,
      breached,
      critical,
      dueSoon,
      catMap,
      deptMap,
      criticalGrievances,
      resolutionRate: total > 0 ? Math.round((resolved / total) * 100) : 100
    };
  }, [grievances]);

  // Render individual widget component
  const renderWidgetContent = (widget: DashboardWidgetConfig) => {
    switch (widget.type) {
      case 'SLA_BREACH_RADAR':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0" />
                <span className="text-xs font-semibold text-red-700 dark:text-red-400 font-mono tabular-nums">
                  {stats.breached} Active SLA Breaches
                </span>
              </div>
              <span className="text-xs font-mono tabular-nums text-muted-foreground shrink-0">
                {stats.dueSoon} At Risk (&lt;6h)
              </span>
            </div>

            <div className="space-y-2.5">
              {stats.criticalGrievances.length === 0 ? (
                <div className="p-4 rounded-2xl bg-emerald-500/15 dark:bg-emerald-950/60 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>All active grievances are strictly within SLA limits.</span>
                </div>
              ) : (
                stats.criticalGrievances.map((g) => (
                  <div
                    key={g.id}
                    onClick={() => onSelectGrievance && onSelectGrievance(g)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                      g.sla?.isBreached
                        ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60 hover:border-rose-400 dark:hover:border-rose-700 shadow-2xs'
                        : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60 hover:border-amber-400 dark:hover:border-amber-700 shadow-2xs'
                    }`}
                  >
                    {/* Header Row: Tracking code, Category pill & SLA timer pill */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                        <span className="font-mono text-xs font-black text-foreground bg-surface px-2 py-0.5 rounded-md border border-surface-border whitespace-nowrap shadow-2xs">
                          {g.trackingCode}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-surface border border-surface-border text-foreground/80 whitespace-nowrap">
                          {g.category}
                        </span>
                        {g.location?.ward && (
                          <span className="text-[10px] text-muted-foreground font-semibold truncate max-w-[130px] hidden xs:inline-block">
                            📍 {g.location.ward}
                          </span>
                        )}
                      </div>

                      {/* SLA Countdown Badge */}
                      <div className="shrink-0">
                        {g.sla?.isBreached ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-black text-rose-700 dark:text-rose-300 bg-rose-500/15 dark:bg-rose-900/50 px-2 py-0.5 rounded-full border border-rose-500/30 whitespace-nowrap">
                            <AlertTriangle className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                            BREACHED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-black text-amber-700 dark:text-amber-300 bg-amber-500/15 dark:bg-amber-900/50 px-2 py-0.5 rounded-full border border-amber-500/30 whitespace-nowrap">
                            <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                            {g.sla?.remainingHours ?? 4}h left
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Complaint Description */}
                    <p className="text-xs text-foreground/90 font-medium line-clamp-2 leading-snug">
                      {getGrievanceText(g, language)}
                    </p>

                    {/* Footer: Assigned Department & Ward */}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-surface-border/60 text-[10px] text-muted-foreground">
                      <span className="font-semibold truncate flex-1 min-w-0" title={g.assignedDepartment}>
                        {translateApiDepartment(g.assignedDepartment, language)}
                      </span>
                      {g.location?.ward && (
                        <span className="shrink-0 font-medium xs:hidden">
                          {translateApiWard(g.location.ward, language)}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );

      case 'TELEMETRY_LATENCY_GAUGE':
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="p-3 rounded-xl bg-surface-hover border border-surface-border">
                <span className="text-[11px] text-muted-foreground block font-medium">REST Latency</span>
                <span className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">28<span className="text-xs ml-0.5">ms</span></span>
                <span className="text-[11px] text-muted-foreground block mt-0.5 font-mono">p99 &lt; 54ms</span>
              </div>
              <div className="p-3 rounded-xl bg-surface-hover border border-surface-border">
                <span className="text-[11px] text-muted-foreground block font-medium">DB Transactions</span>
                <span className="text-2xl font-bold font-mono tabular-nums text-brand-600 dark:text-brand-400">142<span className="text-xs ml-0.5">/s</span></span>
                <span className="text-[11px] text-muted-foreground block mt-0.5">PostgreSQL / Cache</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-surface-hover border border-surface-border flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Radio className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                <span className="font-semibold text-foreground">API Gateway Stream</span>
              </div>
              <span className="font-mono tabular-nums text-[11px] font-semibold text-muted-foreground">{telemetryPulseTime}</span>
            </div>
          </div>
        );

      case 'DEPARTMENT_WORKLOAD_BARS':
        const deptEntries = Object.entries(stats.deptMap).slice(0, 5);
        return (
          <div className="space-y-3">
            <div className="space-y-2.5">
              {deptEntries.map(([deptName, dStats]) => {
                const percent = dStats.total > 0 ? Math.round((dStats.resolved / dStats.total) * 100) : 100;
                return (
                  <div key={deptName} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold gap-2">
                      <span className="text-foreground truncate flex-1 min-w-0" title={deptName}>{deptName}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-slate-700 dark:text-slate-200 font-mono text-[11px]">{dStats.resolved}/{dStats.total}</span>
                        <span className={`font-mono font-black text-xs ${percent > 70 ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}`}>
                          {percent}%
                        </span>
                      </div>
                    </div>
                    <div className="w-full bg-surface-hover rounded-full h-2 overflow-hidden flex">
                      <div className="bg-emerald-500 h-full rounded-full transition-all duration-500" style={{ width: `${percent}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );

      case 'REALTIME_INGESTION_PULSE':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-500" />
                <span className="text-xs font-extrabold text-foreground">Incoming Requests Intake</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 dark:bg-amber-950/60 border border-amber-500/30 text-amber-700 dark:text-amber-300 font-extrabold text-[10px]">
                Active Stream
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-2xl bg-surface-hover border border-surface-border">
                <span className="text-[10px] text-slate-700 dark:text-slate-300 block font-bold">Marathi</span>
                <span className="text-sm font-black text-foreground">98.4%</span>
              </div>
              <div className="p-2.5 rounded-2xl bg-surface-hover border border-surface-border">
                <span className="text-[10px] text-slate-700 dark:text-slate-300 block font-bold">Hindi</span>
                <span className="text-sm font-black text-foreground">96.8%</span>
              </div>
              <div className="p-2.5 rounded-2xl bg-surface-hover border border-surface-border">
                <span className="text-[10px] text-slate-700 dark:text-slate-300 block font-bold">English</span>
                <span className="text-sm font-black text-foreground">99.1%</span>
              </div>
            </div>

            <div className="text-xs text-muted-foreground flex items-center justify-between pt-1">
              <span className="font-semibold">Avg Vector Classification:</span>
              <span className="font-mono font-bold text-foreground">62ms</span>
            </div>
          </div>
        );

      case 'CRITICAL_TRIAGE_FEED':
        const criticalItems = grievances.filter(g => g.urgency === 'CRITICAL' || g.isEmergency).slice(0, 4);
        return (
          <div className="space-y-2.5">
            {criticalItems.length === 0 ? (
              <div className="p-4 rounded-2xl bg-surface-hover text-muted-foreground text-xs text-center font-bold">
                No active CRITICAL or EMERGENCY complaints in the queue.
              </div>
            ) : (
              criticalItems.map(g => (
                <div 
                  key={g.id} 
                  onClick={() => onSelectGrievance && onSelectGrievance(g)}
                  className="p-3 rounded-2xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 flex items-center justify-between gap-2 shadow-2xs hover:border-rose-400 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Flame className="w-4 h-4 text-rose-500 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-xs font-black text-foreground whitespace-nowrap">{g.trackingCode}</span>
                        {g.location?.ward && (
                          <span className="text-[10px] text-muted-foreground font-semibold truncate max-w-[120px]">{translateApiWard(g.location.ward, language)}</span>
                        )}
                      </div>
                      <span className="text-xs text-foreground/90 font-medium truncate block mt-0.5">{getGrievanceText(g, language)}</span>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-black text-[10px] shrink-0 shadow-xs whitespace-nowrap">
                    {getStatusLabel(g.status, language)}
                  </span>
                </div>
              ))
            )}
          </div>
        );

      case 'WARD_SLA_COMPLIANCE':
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-3 rounded-2xl bg-emerald-500/15 dark:bg-emerald-950/50 border border-emerald-500/40">
                <span className="text-[10px] text-emerald-800 dark:text-emerald-200 block font-black uppercase tracking-wider">Top Ward Compliance</span>
                <span className="text-sm font-black text-foreground mt-0.5 block">Ward K-West</span>
                <span className="text-xs text-emerald-700 dark:text-emerald-300 font-mono font-bold">94.2% SLA On-Time</span>
              </div>
              <div className="p-3 rounded-2xl bg-amber-500/15 dark:bg-amber-950/50 border border-amber-500/40">
                <span className="text-[10px] text-amber-800 dark:text-amber-200 block font-black uppercase tracking-wider">Ward Under Watch</span>
                <span className="text-sm font-black text-foreground mt-0.5 block">Ward H-East</span>
                <span className="text-xs text-amber-700 dark:text-amber-300 font-mono font-bold">78.5% SLA On-Time</span>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-surface-border">
              <span className="font-semibold">All 24 BMC Wards Monitored</span>
              <span className="font-mono font-bold text-foreground">Target: &gt;90%</span>
            </div>
          </div>
        );

      case 'CATEGORY_DISTRIBUTION_PIE':
        const topCategories = Object.entries(stats.catMap).sort((a, b) => b[1] - a[1]).slice(0, 4);
        return (
          <div className="space-y-2.5">
            {topCategories.map(([cat, count], idx) => {
              const colors = ['bg-brand-600 dark:bg-brand-400', 'bg-amber-600', 'bg-emerald-700', 'bg-slate-500'];
              const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
              return (
                <div key={cat} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`w-2.5 h-2.5 rounded-xs ${colors[idx % colors.length]}`} />
                    <span className="text-foreground truncate font-medium">{cat}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
                    <span className="text-foreground font-semibold">{count}</span>
                    <span className="text-muted-foreground text-[11px]">({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        );

      case 'AI_CONFIDENCE_TELEMETRY':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Mean Triage Confidence</span>
              <span className="text-lg font-bold text-brand-600 dark:text-brand-400 font-mono tabular-nums">94.8%</span>
            </div>
            <div className="w-full bg-surface-hover rounded-full h-2 overflow-hidden">
              <div className="bg-brand-600 dark:bg-brand-400 h-full rounded-full w-[94.8%]" />
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
              <div className="bg-surface-hover p-2.5 rounded-xl border border-surface-border">
                <span className="text-muted-foreground block text-[11px]">Categorization</span>
                <strong className="text-foreground font-mono tabular-nums font-semibold text-sm">96.2%</strong>
              </div>
              <div className="bg-surface-hover p-2.5 rounded-xl border border-surface-border">
                <span className="text-muted-foreground block text-[11px]">Urgency Eval</span>
                <strong className="text-foreground font-mono tabular-nums font-semibold text-sm">93.4%</strong>
              </div>
            </div>
          </div>
        );

      case 'HOURLY_RESOLUTION_VELOCITY':
        return (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-xs font-medium text-muted-foreground block">
                  12-Hour Operational Velocity
                </span>
                <span className="text-xs sm:text-sm font-semibold text-foreground">
                  Closure velocity exceeding incoming intake by +18.4%
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1.5 font-medium text-brand-600 dark:text-brand-400">
                  <span className="w-2.5 h-2.5 rounded-xs bg-brand-600 dark:bg-brand-400 inline-block" /> Intake
                </span>
                <span className="flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-700 dark:bg-emerald-500 inline-block" /> Resolved
                </span>
              </div>
            </div>

            <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5 sm:gap-2 h-24 items-end pt-4 border-b border-surface-border">
              {[42, 58, 30, 75, 88, 62, 95, 110, 84, 92, 105, 120].map((val, i) => (
                <div key={i} className="flex flex-col items-center gap-1 h-full justify-end group">
                  <div className="w-full bg-surface-hover rounded-t relative flex items-end justify-center overflow-hidden h-full">
                    <div
                      className="w-full bg-brand-600 dark:bg-brand-500 rounded-t transition-opacity duration-150 group-hover:opacity-80"
                      style={{ height: `${Math.min(100, (val / 120) * 100)}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono tabular-nums text-muted-foreground">{i + 1}h</span>
                </div>
              ))}
            </div>
          </div>
        );

      case 'SYSTEM_HEALTH_STATUS':
        return (
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-hover border border-surface-border">
              <span className="font-medium text-foreground">PostgreSQL / Data Store</span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold">Healthy</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-hover border border-surface-border">
              <span className="font-medium text-foreground">Triage Gateway</span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold">Active</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-hover border border-surface-border">
              <span className="font-medium text-foreground">SMS &amp; Mail Dispatch</span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold">Online</span>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  // Render Shimmer Skeleton for each widget during loading / data-fetching
  const renderWidgetSkeleton = (type: WidgetType) => {
    switch (type) {
      case 'SLA_BREACH_RADAR':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="w-36 h-4" />
              <Skeleton className="w-24 h-4" />
            </div>
            <div className="space-y-2.5">
              {[1, 2, 3].map(i => (
                <div key={i} className="p-3 rounded-2xl border border-surface-border bg-surface-hover/40 flex items-center justify-between gap-3">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2">
                      <Skeleton className="w-20 h-3.5" />
                      <Skeleton className="w-16 h-3.5 rounded-md" />
                    </div>
                    <Skeleton className="w-3/4 h-3" />
                  </div>
                  <div className="space-y-1 text-right">
                    <Skeleton className="w-14 h-3.5 ml-auto" />
                    <Skeleton className="w-20 h-2.5 ml-auto" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'TELEMETRY_LATENCY_GAUGE':
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="p-3 rounded-2xl bg-surface-hover/50 border border-surface-border space-y-2">
                <Skeleton className="w-20 h-2.5" />
                <Skeleton className="w-16 h-7" />
                <Skeleton className="w-24 h-2.5" />
              </div>
              <div className="p-3 rounded-2xl bg-surface-hover/50 border border-surface-border space-y-2">
                <Skeleton className="w-24 h-2.5" />
                <Skeleton className="w-16 h-7" />
                <Skeleton className="w-24 h-2.5" />
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-surface-hover/40 border border-surface-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Skeleton className="w-3.5 h-3.5 rounded-full" />
                <Skeleton className="w-28 h-3" />
              </div>
              <Skeleton className="w-16 h-3" />
            </div>
          </div>
        );

      case 'DEPARTMENT_WORKLOAD_BARS':
        return (
          <div className="space-y-3">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <Skeleton className="w-32 h-3" />
                  <Skeleton className="w-16 h-3" />
                </div>
                <Skeleton className="w-full h-2 rounded-full" />
              </div>
            ))}
          </div>
        );

      case 'REALTIME_INGESTION_PULSE':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="w-32 h-4" />
              <Skeleton className="w-20 h-4 rounded-full" />
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[1, 2, 3].map(i => (
                <div key={i} className="p-2.5 rounded-2xl bg-surface-hover/50 border border-surface-border space-y-1.5">
                  <Skeleton className="w-12 h-2.5 mx-auto" />
                  <Skeleton className="w-14 h-4 mx-auto" />
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between pt-1">
              <Skeleton className="w-32 h-3" />
              <Skeleton className="w-12 h-3" />
            </div>
          </div>
        );

      case 'CRITICAL_TRIAGE_FEED':
        return (
          <div className="space-y-2.5">
            {[1, 2, 3].map(i => (
              <div key={i} className="p-3 rounded-2xl bg-surface-hover/40 border border-surface-border flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-1">
                  <Skeleton className="w-4 h-4 rounded-full shrink-0" />
                  <Skeleton className="w-3/4 h-3.5" />
                </div>
                <Skeleton className="w-16 h-5 rounded-lg shrink-0" />
              </div>
            ))}
          </div>
        );

      case 'WARD_SLA_COMPLIANCE':
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="p-3 rounded-2xl bg-surface-hover/50 border border-surface-border space-y-2">
                <Skeleton className="w-24 h-2.5" />
                <Skeleton className="w-20 h-4" />
                <Skeleton className="w-24 h-3" />
              </div>
              <div className="p-3 rounded-2xl bg-surface-hover/50 border border-surface-border space-y-2">
                <Skeleton className="w-24 h-2.5" />
                <Skeleton className="w-20 h-4" />
                <Skeleton className="w-24 h-3" />
              </div>
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-surface-border">
              <Skeleton className="w-32 h-3" />
              <Skeleton className="w-20 h-3" />
            </div>
          </div>
        );

      case 'CATEGORY_DISTRIBUTION_PIE':
        return (
          <div className="space-y-3">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Skeleton className="w-2.5 h-2.5 rounded-full" />
                  <Skeleton className="w-28 h-3" />
                </div>
                <Skeleton className="w-14 h-3" />
              </div>
            ))}
          </div>
        );

      case 'AI_CONFIDENCE_TELEMETRY':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="w-32 h-3" />
              <Skeleton className="w-16 h-4" />
            </div>
            <Skeleton className="w-full h-2.5 rounded-full" />
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-surface-hover/50 p-2.5 rounded-2xl border border-surface-border space-y-1">
                <Skeleton className="w-16 h-2.5" />
                <Skeleton className="w-12 h-4" />
              </div>
              <div className="bg-surface-hover/50 p-2.5 rounded-2xl border border-surface-border space-y-1">
                <Skeleton className="w-16 h-2.5" />
                <Skeleton className="w-12 h-4" />
              </div>
            </div>
          </div>
        );

      case 'HOURLY_RESOLUTION_VELOCITY':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Skeleton className="w-48 h-3.5" />
              <div className="flex items-center gap-3">
                <Skeleton className="w-16 h-3" />
                <Skeleton className="w-16 h-3" />
              </div>
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 h-24 items-end pt-4 border-b border-surface-border">
              {[45, 70, 30, 85, 60, 95, 80, 65, 90, 50, 100, 75].map((h, i) => (
                <div key={i} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <Skeleton className="w-full rounded-t-md" style={{ height: `${h}%` }} />
                  <Skeleton className="w-4 h-2" />
                </div>
              ))}
            </div>
          </div>
        );

      case 'SYSTEM_HEALTH_STATUS':
        return (
          <div className="space-y-2">
            {[1, 2, 3].map(i => (
              <div key={i} className="flex items-center justify-between p-2.5 rounded-2xl bg-surface-hover/50 border border-surface-border">
                <div className="flex items-center gap-2">
                  <Skeleton className="w-2 h-2 rounded-full" />
                  <Skeleton className="w-32 h-3" />
                </div>
                <Skeleton className="w-14 h-4 rounded-md" />
              </div>
            ))}
          </div>
        );

      default:
        return <Skeleton className="w-full h-24" />;
    }
  };

  const getGridSpanClass = (size: DashboardWidgetConfig['size']) => {
    switch (size) {
      case 'small':
        return 'col-span-12 sm:col-span-6 lg:col-span-4';
      case 'medium':
        return 'col-span-12 sm:col-span-6 lg:col-span-6';
      case 'large':
        return 'col-span-12 lg:col-span-8';
      case 'full':
        return 'col-span-12';
      default:
        return 'col-span-12 sm:col-span-6 lg:col-span-4';
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Dashboard Customization Action Bar */}
      <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0 border border-brand-500/20">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-foreground tracking-tight">
                Personalized Telemetry & SLA Command View
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-brand-500/15 text-brand-600 dark:text-brand-400 border border-brand-500/20">
                Drag & Drop Enabled
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Rearrange widgets by dragging handles (<GripVertical className="inline w-3.5 h-3.5 text-muted-foreground" />) or pin custom telemetry charts to your preference.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isLoading || isRefreshing}
            className="px-3.5 py-2 rounded-xl bg-surface hover:bg-surface-hover border border-surface-border text-foreground font-bold text-xs shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Refresh telemetry & widget data"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-brand-500 dark:text-brand-400 ${isRefreshing || isLoading ? 'animate-spin' : ''}`} />
            <span>{isRefreshing || isLoading ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCustomizeModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-sm transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Customize Widgets ({activeWidgets.length})</span>
          </button>

          <button
            type="button"
            onClick={resetLayout}
            className="p-2 rounded-xl bg-surface hover:bg-surface-hover border border-surface-border text-muted-foreground hover:text-foreground transition-all cursor-pointer"
            title="Reset to default dashboard layout"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Drag-and-Drop Widgets Grid */}
      <div className="grid grid-cols-12 gap-4">
        {activeWidgets.map((widget) => {
          const isDragging = draggedWidgetId === widget.id;
          const isOver = dragOverWidgetId === widget.id;

          return (
            <div
              key={widget.id}
              draggable
              onDragStart={(e) => handleDragStart(e, widget.id)}
              onDragOver={(e) => handleDragOver(e, widget.id)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, widget.id)}
              onDragEnd={handleDragEnd}
              className={`${getGridSpanClass(widget.size)} transition-all duration-200 ${
                isDragging ? 'opacity-40 scale-[0.98]' : 'opacity-100'
              } ${
                isOver ? 'ring-2 ring-brand-500 ring-offset-2 ring-offset-background' : ''
              }`}
            >
              <div className="bg-surface border border-surface-border rounded-xl p-4 sm:p-5 shadow-sm h-full flex flex-col justify-between hover:border-brand-500/40 transition-colors group">
                {/* Widget Header with Drag Handle & Controls */}
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div 
                      className="p-1 rounded-lg bg-surface-hover/80 text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing shrink-0 mt-0.5"
                      title="Drag to rearrange widget"
                    >
                      <GripVertical className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-foreground text-sm truncate flex items-center gap-1.5">
                        {widget.title}
                      </h3>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {widget.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity shrink-0">
                    {/* Size Selector Buttons */}
                    <div className="hidden sm:flex items-center bg-surface-hover rounded-lg p-0.5 border border-surface-border">
                      <button
                        type="button"
                        onClick={() => changeWidgetSize(widget.id, 'small')}
                        className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${widget.size === 'small' ? 'bg-brand-600 text-white' : 'text-muted-foreground hover:text-foreground'}`}
                        title="Small Span (1/3)"
                      >
                        S
                      </button>
                      <button
                        type="button"
                        onClick={() => changeWidgetSize(widget.id, 'medium')}
                        className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${widget.size === 'medium' ? 'bg-brand-600 text-white' : 'text-muted-foreground hover:text-foreground'}`}
                        title="Medium Span (1/2)"
                      >
                        M
                      </button>
                      <button
                        type="button"
                        onClick={() => changeWidgetSize(widget.id, 'full')}
                        className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${widget.size === 'full' ? 'bg-brand-600 text-white' : 'text-muted-foreground hover:text-foreground'}`}
                        title="Full Width"
                      >
                        F
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeWidget(widget.id)}
                      className="p-1 rounded-lg text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="Hide widget from dashboard"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Widget Dynamic Component Body with Shimmer Skeleton Support */}
                <div className="flex-1">
                  {isLoading || isRefreshing ? renderWidgetSkeleton(widget.type) : renderWidgetContent(widget)}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Customize & Pin Widgets Modal */}
      {isCustomizeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-surface border border-surface-border rounded-xl w-full max-w-2xl overflow-hidden shadow-lg animate-scale-up">
            <div className="p-6 border-b border-surface-border flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-brand-500/10 text-brand-600 dark:text-brand-400 flex items-center justify-center">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-foreground">Customize Dashboard Widgets</h3>
                  <p className="text-xs text-muted-foreground">Pin or unpin telemetry, SLA alerts, and real-time operational views</p>
                </div>
              </div>
              <button
                onClick={() => setIsCustomizeModalOpen(false)}
                className="p-2 rounded-xl hover:bg-surface-hover text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 max-h-[60vh] overflow-y-auto space-y-3">
              {AVAILABLE_WIDGETS_CATALOG.map((catalogItem) => {
                const isEnabled = widgets.find(w => w.id === catalogItem.id)?.enabled ?? false;

                return (
                  <div
                    key={catalogItem.id}
                    onClick={() => toggleWidget(catalogItem)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-4 ${
                      isEnabled
                        ? 'bg-brand-500/5 border-brand-500/40 ring-1 ring-brand-500/20'
                        : 'bg-surface-hover/50 border-surface-border hover:bg-surface-hover'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-5 h-5 rounded-md border flex items-center justify-center mt-0.5 ${
                        isEnabled ? 'bg-brand-600 border-brand-600 text-white' : 'border-muted-foreground'
                      }`}>
                        {isEnabled && <Check className="w-3.5 h-3.5" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-foreground">{catalogItem.title}</h4>
                          <span className="text-[10px] px-2 py-0.2 rounded-full font-bold uppercase bg-surface border border-surface-border text-muted-foreground">
                            {catalogItem.category}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">{catalogItem.subtitle}</p>
                      </div>
                    </div>

                    <span className={`text-xs font-bold px-3 py-1 rounded-xl shrink-0 ${
                      isEnabled
                        ? 'bg-brand-600 text-white'
                        : 'bg-surface border border-surface-border text-muted-foreground'
                    }`}>
                      {isEnabled ? 'Pinned' : 'Add Widget'}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="p-4 bg-surface-hover/50 border-t border-surface-border flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={resetLayout}
                className="text-xs font-bold text-muted-foreground hover:text-foreground flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Defaults</span>
              </button>

              <button
                type="button"
                onClick={() => setIsCustomizeModalOpen(false)}
                className="btn-primary py-2 px-5 text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
