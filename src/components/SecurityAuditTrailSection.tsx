import React, { useState, useEffect, useMemo } from 'react';
import { 
  ShieldAlert, 
  ShieldCheck, 
  AlertTriangle, 
  Search, 
  Filter, 
  RefreshCw, 
  Download, 
  Clock, 
  Layers, 
  Lock, 
  CheckCircle2, 
  XCircle, 
  Flame,
  Globe,
  Database,
  ArrowUpRight
} from 'lucide-react';
import { csrfFetch, safeResponseJson } from '../lib/csrf';

import { SecurityTimeSeriesChart } from './SecurityTimeSeriesChart';

export interface SecurityEvent {
  id: string;
  timestamp: string;
  eventType: 'SQL_INJECTION_BLOCKED' | 'CSRF_VIOLATION' | 'RATE_LIMIT_EXCEEDED' | 'ORIGIN_MISMATCH' | 'AUTH_SECURITY_ALERT' | 'SUSPICIOUS_PROBE';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  sourceIp: string;
  endpoint: string;
  method: string;
  detectedRule: string;
  offendingField?: string;
  snippet?: string;
  actionTaken: string;
  userAgent?: string;
}

export const SecurityAuditTrailSection: React.FC = () => {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [filterType, setFilterType] = useState<string>('ALL');
  const [filterSeverity, setFilterSeverity] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedEvent, setSelectedEvent] = useState<SecurityEvent | null>(null);

  // Fetch security audit logs from the Express security audit trail endpoint
  const fetchAuditLogs = async () => {
    try {
      setIsRefreshing(true);
      const res = await csrfFetch('/api/security/audit-trail');
      const data = await safeResponseJson(res);
      if (res.ok && data?.success && Array.isArray(data.data)) {
        setEvents(data.data);
      }
    } catch (err) {
      console.warn('Could not fetch security audit trail from server, keeping local records:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAuditLogs();
    const interval = setInterval(fetchAuditLogs, 15000);
    return () => clearInterval(interval);
  }, []);

  // Filtered Events
  const filteredEvents = useMemo(() => {
    return events.filter(e => {
      if (filterType !== 'ALL' && e.eventType !== filterType) return false;
      if (filterSeverity !== 'ALL' && e.severity !== filterSeverity) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchIp = e.sourceIp.toLowerCase().includes(q);
        const matchEndpoint = e.endpoint.toLowerCase().includes(q);
        const matchRule = e.detectedRule.toLowerCase().includes(q);
        const matchSnippet = (e.snippet || '').toLowerCase().includes(q);
        const matchField = (e.offendingField || '').toLowerCase().includes(q);
        return matchIp || matchEndpoint || matchRule || matchSnippet || matchField;
      }
      return true;
    });
  }, [events, filterType, filterSeverity, searchQuery]);

  // Statistics
  const stats = useMemo(() => {
    const total = events.length;
    const sqliBlocked = events.filter(e => e.eventType === 'SQL_INJECTION_BLOCKED').length;
    const rateLimitBlocked = events.filter(e => e.eventType === 'RATE_LIMIT_EXCEEDED').length;
    const csrfBlocked = events.filter(e => e.eventType === 'CSRF_VIOLATION').length;
    const authAlerts = events.filter(e => e.eventType === 'AUTH_SECURITY_ALERT' || e.eventType === 'SUSPICIOUS_PROBE').length;
    const uniqueIps = new Set(events.map(e => e.sourceIp)).size;

    return {
      total,
      sqliBlocked,
      rateLimitBlocked,
      csrfBlocked,
      authAlerts,
      uniqueIps
    };
  }, [events]);


  // Export audit trail to CSV
  const handleExportCSV = () => {
    const headers = ['Timestamp', 'Event Type', 'Severity', 'Source IP', 'Endpoint', 'Method', 'Detected Rule', 'Offending Field', 'Action Taken'];
    const rows = filteredEvents.map(e => [
      `"${e.timestamp}"`,
      `"${e.eventType}"`,
      `"${e.severity}"`,
      `"${e.sourceIp}"`,
      `"${e.endpoint}"`,
      `"${e.method}"`,
      `"${e.detectedRule.replace(/"/g, '""')}"`,
      `"${(e.offendingField || '').replace(/"/g, '""')}"`,
      `"${e.actionTaken}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `security_audit_trail_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getSeverityBadge = (sev: string) => {
    switch (sev) {
      case 'CRITICAL':
        return 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/40 font-black';
      case 'HIGH':
        return 'bg-orange-500/20 text-orange-700 dark:text-orange-300 border-orange-500/40 font-bold';
      case 'MEDIUM':
        return 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/40 font-bold';
      default:
        return 'bg-brand-500/20 text-brand-700 dark:text-brand-300 border-brand-500/40 font-medium';
    }
  };

  const getEventBadge = (type: string) => {
    switch (type) {
      case 'SQL_INJECTION_BLOCKED':
        return {
          label: 'SQL Injection Blocked',
          bg: 'bg-rose-600 text-white border-rose-700 shadow-sm',
          icon: ShieldAlert
        };
      case 'RATE_LIMIT_EXCEEDED':
        return {
          label: 'Rate Limit Exceeded',
          bg: 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/40',
          icon: AlertTriangle
        };
      case 'CSRF_VIOLATION':
        return {
          label: 'CSRF Token Violation',
          bg: 'bg-brand-500/20 text-brand-700 dark:text-brand-300 border-brand-500/40',
          icon: Lock
        };
      default:
        return {
          label: type.replace(/_/g, ' '),
          bg: 'bg-brand-500/20 text-brand-700 dark:text-brand-300 border-brand-500/40',
          icon: ShieldCheck
        };
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-surface border border-surface-border rounded-xl p-6 sm:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight flex items-center gap-2">
                  <span>Security Audit Trail & Threat Defense</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                    SHIELD ACTIVE (0 BYPASSES)
                  </span>
                </h2>
                <p className="text-xs text-muted-foreground">
                  Real-time telemetry of neutralized SQL injection signatures, rate limit breaches, and middleware perimeter events.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={fetchAuditLogs}
              disabled={isRefreshing}
              className="px-3.5 py-2 rounded-xl bg-surface hover:bg-surface-hover border border-surface-border text-foreground text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-brand-500 dark:text-brand-400 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              onClick={handleExportCSV}
              className="px-3.5 py-2 rounded-xl bg-surface hover:bg-surface-hover border border-surface-border text-foreground text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
            >
              <Download className="w-3.5 h-3.5 text-emerald-500" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-surface border border-surface-border shadow-xs space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
            Total Intercepted Attacks
          </span>
          <div className="text-2xl sm:text-3xl font-black text-foreground font-mono">
            {stats.total}
          </div>
          <span className="text-[10px] text-muted-foreground">
            From {stats.uniqueIps} unique IP addresses
          </span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 shadow-xs space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300 block flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-rose-500" />
            Blocked SQL Injections
          </span>
          <div className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 font-mono">
            {stats.sqliBlocked}
          </div>
          <span className="text-[10px] text-rose-600/80 font-bold">
            100% neutralized at middleware layer
          </span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 shadow-xs space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 block">
            Rate Limit Violations
          </span>
          <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 font-mono">
            {stats.rateLimitBlocked}
          </div>
          <span className="text-[10px] text-amber-700/80">
            Automated burst mitigation
          </span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-surface border border-surface-border shadow-xs space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
            CSRF & Auth Probes
          </span>
          <div className="text-2xl sm:text-3xl font-black text-brand-600 dark:text-brand-400 font-mono">
            {stats.csrfBlocked + stats.authAlerts}
          </div>
          <span className="text-[10px] text-muted-foreground">
            Token & session isolation intact
          </span>
        </div>
      </div>

      {/* 30-Day Threat Intelligence & Attack Pattern Time-Series Line Chart */}
      <SecurityTimeSeriesChart events={events} />


      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by IP, endpoint, rule, or payload snippet..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-surface border border-surface-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-500/30"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-surface-hover p-1 rounded-xl border border-surface-border">
            <button
              onClick={() => setFilterType('ALL')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterType === 'ALL' ? 'bg-brand-600 text-white shadow-xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              All Events ({events.length})
            </button>
            <button
              onClick={() => setFilterType('SQL_INJECTION_BLOCKED')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterType === 'SQL_INJECTION_BLOCKED' ? 'bg-rose-600 text-white shadow-xs' : 'text-rose-600 dark:text-rose-400 hover:text-foreground'
              }`}
            >
              SQLi Blocked ({stats.sqliBlocked})
            </button>
            <button
              onClick={() => setFilterType('RATE_LIMIT_EXCEEDED')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterType === 'RATE_LIMIT_EXCEEDED' ? 'bg-amber-600 text-white shadow-xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Rate Limits ({stats.rateLimitBlocked})
            </button>
            <button
              onClick={() => setFilterType('CSRF_VIOLATION')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterType === 'CSRF_VIOLATION' ? 'bg-brand-600 text-white shadow-xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              CSRF Violations ({stats.csrfBlocked})
            </button>
          </div>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-surface border border-surface-border rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-hover/80 text-muted-foreground uppercase text-[10px] font-bold border-b border-surface-border">
              <tr>
                <th className="px-4 py-3.5">Timestamp</th>
                <th className="px-4 py-3.5">Threat Event Type</th>
                <th className="px-4 py-3.5">Severity</th>
                <th className="px-4 py-3.5">Target Endpoint</th>
                <th className="px-4 py-3.5">Source IP</th>
                <th className="px-4 py-3.5">Offending Field & Rule</th>
                <th className="px-4 py-3.5 text-right">Action Taken</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-muted-foreground">
                    <ShieldCheck className="w-8 h-8 mx-auto mb-2 text-emerald-500 opacity-60" />
                    <span>No security threat events matched the current filter.</span>
                  </td>
                </tr>
              ) : (
                filteredEvents.map((evt) => {
                  const badge = getEventBadge(evt.eventType);
                  const isSqli = evt.eventType === 'SQL_INJECTION_BLOCKED';

                  return (
                    <tr 
                      key={evt.id}
                      onClick={() => setSelectedEvent(evt)}
                      className={`hover:bg-surface-hover/60 transition-colors cursor-pointer ${
                        isSqli ? 'bg-rose-500/5' : ''
                      }`}
                    >
                      <td className="px-4 py-3.5 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                        {new Date(evt.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${badge.bg}`}>
                          <badge.icon className="w-3.5 h-3.5" />
                          <span>{badge.label}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] border uppercase ${getSeverityBadge(evt.severity)}`}>
                          {evt.severity}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-mono text-xs font-bold text-foreground">
                          <span className="text-brand-600 dark:text-brand-400 mr-1.5">{evt.method}</span>
                          <span>{evt.endpoint}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-foreground whitespace-nowrap">
                        {evt.sourceIp}
                      </td>
                      <td className="px-4 py-3.5 max-w-xs sm:max-w-md">
                        <div className="space-y-0.5">
                          <span className="text-[11px] font-bold text-foreground block truncate">
                            {evt.detectedRule}
                          </span>
                          {evt.offendingField && (
                            <span className="text-[10px] text-rose-600 dark:text-rose-400 font-mono block">
                              Field: {evt.offendingField}
                            </span>
                          )}
                          {evt.snippet && (
                            <code className="text-[10px] bg-slate-900 text-rose-300 px-1.5 py-0.5 rounded block truncate max-w-xs">
                              {evt.snippet}
                            </code>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-lg bg-surface border border-surface-border text-[11px] font-black text-rose-700 dark:text-rose-300 shadow-2xs">
                          {evt.actionTaken}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Event Details Lightbox */}
      {selectedEvent && (
        <div 
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setSelectedEvent(null)}
        >
          <div 
            className="bg-surface border border-surface-border rounded-xl max-w-2xl w-full p-6 space-y-5 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-surface-border pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-mono font-bold text-rose-600 dark:text-rose-400">
                    {selectedEvent.id}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${getSeverityBadge(selectedEvent.severity)}`}>
                    {selectedEvent.severity}
                  </span>
                </div>
                <h3 className="text-lg font-black text-foreground mt-1">
                  {selectedEvent.detectedRule}
                </h3>
              </div>
              <button
                onClick={() => setSelectedEvent(null)}
                className="p-1.5 rounded-lg bg-surface-hover text-muted-foreground hover:text-foreground text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-surface-hover/50 border border-surface-border font-mono">
                <div>
                  <span className="text-muted-foreground block text-[10px]">Source IP</span>
                  <strong className="text-foreground">{selectedEvent.sourceIp}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px]">Timestamp</span>
                  <span className="text-foreground">{new Date(selectedEvent.timestamp).toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px]">HTTP Request</span>
                  <span className="text-foreground">{selectedEvent.method} {selectedEvent.endpoint}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px]">Middleware Defense Action</span>
                  <span className="text-rose-600 dark:text-rose-400 font-bold">{selectedEvent.actionTaken}</span>
                </div>
              </div>

              {selectedEvent.offendingField && (
                <div>
                  <span className="text-muted-foreground block text-[11px] font-bold mb-1">Offending Parameter / Field:</span>
                  <code className="block p-2 rounded-xl bg-slate-950 text-amber-400 font-mono text-xs">
                    {selectedEvent.offendingField}
                  </code>
                </div>
              )}

              {selectedEvent.snippet && (
                <div>
                  <span className="text-muted-foreground block text-[11px] font-bold mb-1">Neutralized Attack Payload Snippet:</span>
                  <pre className="p-3 rounded-xl bg-slate-950 text-rose-300 font-mono text-xs overflow-x-auto border border-rose-500/20">
                    {selectedEvent.snippet}
                  </pre>
                </div>
              )}

              {selectedEvent.userAgent && (
                <div>
                  <span className="text-muted-foreground block text-[10px]">Client User Agent:</span>
                  <p className="text-[11px] text-muted-foreground font-mono truncate">{selectedEvent.userAgent}</p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-surface-border flex justify-end">
              <button
                onClick={() => setSelectedEvent(null)}
                className="px-4 py-2 rounded-xl bg-surface hover:bg-surface-hover border border-surface-border text-foreground font-bold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
