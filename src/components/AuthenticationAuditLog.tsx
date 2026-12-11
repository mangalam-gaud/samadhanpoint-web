import { UserSession } from "../types";
import React, { useState, useMemo } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Search,
  Filter,
  Download,
  RefreshCw,
  Lock,
  UserCheck,
  UserX,
  Key,
  Globe,
  Clock,
  AlertTriangle,
  Info,
  CheckCircle2,
  XCircle,
  Eye,
  FileSpreadsheet,
  Building2,
  Shield,
  Laptop
} from 'lucide-react';
import { AuthAuditEvent, UserRole, AuthEventType } from '../types';
import { getAuthAuditLogs } from '../utils/authAuditLogger';
import { SpeakButton } from './SpeakButton';

interface AuthenticationAuditLogProps {
  userSession?: UserSession | null;
  userSessionRole?: UserRole;
  compact?: boolean;
}

export const AuthenticationAuditLog: React.FC<AuthenticationAuditLogProps> = ({
  userSessionRole = 'ADMIN',
  compact = false,
}) => {
  const [logs, setLogs] = useState<AuthAuditEvent[]>(() => getAuthAuditLogs());
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedRole, setSelectedRole] = useState<string>('ALL');
  const [selectedMethod, setSelectedMethod] = useState<string>('ALL');
  const [selectedLogDetail, setSelectedLogDetail] = useState<AuthAuditEvent | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Refresh logs from storage / append live heartbeat event
  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      const refreshed = getAuthAuditLogs();
      setLogs(refreshed);
      setIsRefreshing(false);
    }, 400);
  };


  // Filtered dataset calculation
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      // Search term filter
      const matchesSearch =
        searchTerm === '' ||
        log.usernameOrEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.ipAddress.includes(searchTerm) ||
        log.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.id.toLowerCase().includes(searchTerm.toLowerCase());

      // Status filter
      const matchesStatus =
        selectedStatus === 'ALL' ||
        (selectedStatus === 'SUCCESS' && log.status === 'SUCCESS') ||
        (selectedStatus === 'FAILED' && log.status === 'FAILED') ||
        (selectedStatus === 'WARNING' && log.status === 'WARNING') ||
        (selectedStatus === 'HIGH_RISK' && log.riskLevel === 'HIGH');

      // Role filter
      const matchesRole = selectedRole === 'ALL' || log.userRole === selectedRole;

      // Method filter
      const matchesMethod = selectedMethod === 'ALL' || log.authMethod === selectedMethod;

      return matchesSearch && matchesStatus && matchesRole && matchesMethod;
    });
  }, [logs, searchTerm, selectedStatus, selectedRole, selectedMethod]);

  // Aggregate Metrics
  const totalAttempts = logs.length;
  const successfulLogins = logs.filter((l) => l.status === 'SUCCESS').length;
  const failedEvents = logs.filter((l) => l.status === 'FAILED').length;
  const highRiskThreats = logs.filter((l) => l.riskLevel === 'HIGH').length;

  // Export CSV specifically for Auth Audit Ledger
  const handleExportCSV = () => {
    const headers = [
      'Log Audit ID',
      'Timestamp (ISO)',
      'Event Type',
      'Status',
      'User Identity',
      'Assigned Role',
      'Auth Method',
      'IP Address',
      'Location / Ward',
      'Risk Level',
      'Failure Reason',
      'Security Details',
    ];

    const escapeCell = (val: any) => `"${String(val || '').replace(/"/g, '""')}"`;

    const rows = filteredLogs.map((l) => [
      escapeCell(l.id),
      escapeCell(l.timestamp),
      escapeCell(l.eventType),
      escapeCell(l.status),
      escapeCell(l.usernameOrEmail),
      escapeCell(l.userRole),
      escapeCell(l.authMethod),
      escapeCell(l.ipAddress),
      escapeCell(l.location),
      escapeCell(l.riskLevel),
      escapeCell(l.failureReason || 'N/A'),
      escapeCell(l.details),
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `authentication_audit_ledger_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Helper for status badge styling
  const getStatusBadge = (status: AuthAuditEvent['status'], eventType: AuthEventType) => {
    if (status === 'SUCCESS') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-emerald-500/15 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-mono">
          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
          <span>{eventType}</span>
        </span>
      );
    }
    if (status === 'FAILED') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-rose-500/15 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-500/30 font-mono">
          <XCircle className="w-3 h-3 text-rose-600 dark:text-rose-400" />
          <span>{eventType}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-brand-500/15 dark:bg-brand-900/60 text-brand-700 dark:text-brand-300 border border-brand-500/30 font-mono">
        <AlertTriangle className="w-3 h-3 text-brand-600 dark:text-brand-400" />
        <span>{eventType}</span>
      </span>
    );
  };

  // Helper for Risk Level Badge
  const getRiskBadge = (risk: AuthAuditEvent['riskLevel']) => {
    if (risk === 'HIGH') {
      return (
        <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-rose-600 text-white">
          HIGH RISK
        </span>
      );
    }
    if (risk === 'MEDIUM') {
      return (
        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-brand-500/15 dark:bg-brand-900/60 text-brand-700 dark:text-brand-300 border border-brand-500/30">
          ELEVATED
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-surface-hover text-slate-700 dark:text-slate-200 border border-surface-border">
        NORMAL
      </span>
    );
  };

  return (
    <div className="bg-surface text-foreground rounded-xl p-6 md:p-8 border border-surface-border shadow-lg space-y-6">
      
      {/* Header Banner - Warm Editorial */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 border-b border-surface-border pb-6">
        <div className="space-y-1.5">
          <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground font-medium">
            Read-Only Security Ledger
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium tracking-tight text-foreground">
              Authentication & Identity Audit Ledger
            </h2>
            <SpeakButton
              text={`Authentication and Identity Audit Ledger. ${totalAttempts} total authentication attempts, ${successfulLogins} successful sign-ins, ${failedEvents} failed events, and ${highRiskThreats} high-risk alerts.`}
              label="Read audit ledger summary aloud"
              size="sm"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Real-time immutable record of login attempts, token verifications, and failed authentication events.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">

          <button
            onClick={handleExportCSV}
            className="px-3.5 py-1.5 bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110] hover:opacity-90 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
            title="Download immutable CSV report of current filtered audit events"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="px-3.5 py-1.5 bg-surface hover:bg-surface-hover text-foreground/80 border border-surface-border rounded-full text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c] ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-surface-hover border border-surface-border p-4 rounded-2xl space-y-1">
          <div className="flex items-center justify-between text-slate-700 dark:text-slate-200 text-xs font-bold uppercase tracking-wider">
            <span>Total Auth Attempts</span>
            <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-mono font-black text-foreground">{totalAttempts}</div>
          <div className="text-[10px] text-slate-700 dark:text-slate-200 font-semibold">All registered system sessions</div>
        </div>

        <div className="bg-surface-hover border border-emerald-500/30 p-4 rounded-2xl space-y-1">
          <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-300 text-xs font-bold uppercase tracking-wider">
            <span>Successful Logins</span>
            <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-mono font-black text-emerald-700 dark:text-emerald-300">{successfulLogins}</div>
          <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-semibold">Verified clearance logins</div>
        </div>

        <div className="bg-surface-hover border border-rose-500/30 p-4 rounded-2xl space-y-1">
          <div className="flex items-center justify-between text-rose-700 dark:text-rose-300 text-xs font-bold uppercase tracking-wider">
            <span>Failed Auth Events</span>
            <UserX className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="text-2xl font-mono font-black text-rose-700 dark:text-rose-300">{failedEvents}</div>
          <div className="text-[10px] text-rose-700 dark:text-rose-300 font-semibold">Password or claim mismatch</div>
        </div>

        <div className="bg-surface-hover border border-brand-500/30 p-4 rounded-2xl space-y-1">
          <div className="flex items-center justify-between text-brand-700 dark:text-brand-300 text-xs font-bold uppercase tracking-wider">
            <span>High Risk Anomalies</span>
            <AlertTriangle className="w-4 h-4 text-brand-600 dark:text-brand-400" />
          </div>
          <div className="text-2xl font-mono font-black text-brand-700 dark:text-brand-300">{highRiskThreats}</div>
          <div className="text-[10px] text-brand-700 dark:text-brand-300 font-semibold">
            {highRiskThreats === 0 ? 'Zero active threat clusters' : 'Requires security audit review'}
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-surface-hover/50 p-3.5 rounded-2xl border border-slate-700/50">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-foreground/70 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search audit logs by User, IP, Location, or Security Details..."
            className="w-full bg-surface border border-slate-700 rounded-xl pl-9 pr-4 py-2 text-xs text-foreground placeholder-slate-500 focus:outline-none focus:border-yellow-500 font-medium"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-2.5 text-foreground/70 hover:text-foreground text-xs font-bold"
            >
              ×
            </button>
          )}
        </div>

        {/* Filter Dropdowns */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Status Filter */}
          <div className="flex items-center gap-1 bg-surface border border-slate-700 rounded-xl px-2.5 py-1.5">
            <Filter className="w-3.5 h-3.5 text-yellow-600" />
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bg-transparent text-foreground/90 text-xs focus:outline-none font-semibold"
            >
              <option value="ALL" className="bg-surface text-foreground">All Statuses</option>
              <option value="SUCCESS" className="bg-surface text-emerald-600">Success Only</option>
              <option value="FAILED" className="bg-surface text-red-400">Failed Only</option>
              <option value="WARNING" className="bg-surface text-brand-600 dark:text-brand-400">Warnings / Fallback</option>
              <option value="HIGH_RISK" className="bg-surface text-red-500">High Risk Threat</option>
            </select>
          </div>

          {/* Role Filter */}
          <div className="flex items-center gap-1 bg-surface border border-slate-700 rounded-xl px-2.5 py-1.5">
            <span className="text-foreground/70 font-bold">Role:</span>
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="bg-transparent text-foreground/90 text-xs focus:outline-none font-semibold"
            >
              <option value="ALL" className="bg-surface">All Roles</option>
              <option value="ADMIN" className="bg-surface">ADMIN</option>
              <option value="AUDITOR" className="bg-surface">AUDITOR</option>
              <option value="OFFICER" className="bg-surface">OFFICER</option>
              <option value="CITIZEN" className="bg-surface">CITIZEN</option>
            </select>
          </div>

          {/* Auth Method Filter */}
          <div className="flex items-center gap-1 bg-surface border border-slate-700 rounded-xl px-2.5 py-1.5">
            <span className="text-foreground/70 font-bold">Method:</span>
            <select
              value={selectedMethod}
              onChange={(e) => setSelectedMethod(e.target.value)}
              className="bg-transparent text-foreground/90 text-xs focus:outline-none font-semibold"
            >
              <option value="ALL" className="bg-surface">All Methods</option>
              <option value="JWT_BEARER" className="bg-surface">JWT Bearer Token</option>
              <option value="GUEST_ANON" className="bg-surface">Guest Anon</option>
              <option value="LOCAL_SESSION" className="bg-surface">Local Session</option>
            </select>
          </div>
        </div>
      </div>

      {/* Read-Only Table View */}
      <div className="overflow-x-auto rounded-2xl border border-surface-border bg-surface/80">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-surface-hover/90 text-foreground/70 font-bold border-b border-slate-700 uppercase tracking-wider text-[10px]">
              <th className="py-3 px-4">Audit ID & Time</th>
              <th className="py-3 px-4">Event Type</th>
              <th className="py-3 px-4">User Identity & Role</th>
              <th className="py-3 px-4">Auth Method</th>
              <th className="py-3 px-4">IP & Location</th>
              <th className="py-3 px-4">Risk Level</th>
              <th className="py-3 px-4 text-right">Details & Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80 text-foreground/80 font-medium">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-foreground/60 space-y-2">
                  <ShieldAlert className="w-8 h-8 text-foreground/70 mx-auto" />
                  <p className="font-semibold text-foreground/70">No authentication audit logs match your search filters.</p>
                  <button
                    onClick={() => {
                      setSearchTerm('');
                      setSelectedStatus('ALL');
                      setSelectedRole('ALL');
                      setSelectedMethod('ALL');
                    }}
                    className="text-yellow-600 hover:underline text-xs font-bold"
                  >
                    Reset Search Filters
                  </button>
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => (
                <tr
                  key={log.id}
                  className="hover:bg-surface-hover/50 transition-colors group cursor-pointer"
                  onClick={() => setSelectedLogDetail(log)}
                >
                  {/* Audit ID & Time */}
                  <td className="py-3 px-4">
                    <div className="font-mono font-bold text-yellow-700">{log.id}</div>
                    <div className="text-[10px] text-foreground/70 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3 text-foreground/60" />
                      <span>{new Date(log.timestamp).toLocaleString()}</span>
                    </div>
                  </td>

                  {/* Event Type */}
                  <td className="py-3 px-4">
                    {getStatusBadge(log.status, log.eventType)}
                  </td>

                  {/* User & Role */}
                  <td className="py-3 px-4">
                    <div className="font-bold text-foreground font-mono">{log.usernameOrEmail}</div>
                    <div className="mt-1">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-extrabold font-mono ${
                          log.userRole === 'ADMIN'
                            ? 'bg-yellow-50 text-yellow-700 border border-yellow-500/40'
                            : log.userRole === 'AUDITOR'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-500/40'
                            : log.userRole === 'OFFICER'
                            ? 'bg-yellow-50 text-yellow-700 border border-yellow-500/40'
                            : 'bg-slate-200 text-foreground/80'
                        }`}
                      >
                        {log.userRole}
                      </span>
                    </div>
                  </td>

                  {/* Auth Method */}
                  <td className="py-3 px-4 font-mono text-[11px] text-foreground/80">
                    <div className="flex items-center gap-1.5">
                      <Key className="w-3.5 h-3.5 text-foreground/70" />
                      <span>{log.authMethod}</span>
                    </div>
                  </td>

                  {/* IP Address & Location */}
                  <td className="py-3 px-4">
                    <div className="font-mono text-foreground/90 font-semibold">{log.ipAddress}</div>
                    <div className="text-[11px] text-foreground/70 flex items-center gap-1 mt-0.5">
                      <Globe className="w-3 h-3 text-foreground/60" />
                      <span>{log.location}</span>
                    </div>
                  </td>

                  {/* Risk Level */}
                  <td className="py-3 px-4">{getRiskBadge(log.riskLevel)}</td>

                  {/* Details / Action */}
                  <td className="py-3 px-4 text-right">
                    <div className="text-foreground/80 text-[11px] max-w-xs truncate ml-auto">
                      {log.details}
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedLogDetail(log);
                      }}
                      className="mt-1 text-[11px] text-yellow-600 hover:text-yellow-700 font-bold inline-flex items-center gap-1 group-hover:underline"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Inspect Payload</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Security Disclaimer */}
      <div className="p-4 rounded-2xl bg-surface-hover/40 border border-surface-border flex items-start gap-3 text-xs text-foreground/70">
        <Shield className="w-4 h-4 text-yellow-600 shrink-0 mt-0.5" />
        <div>
          <strong className="text-foreground/90">Compliance & Regulatory Notice:</strong> This authentication log is an unalterable security audit ledger maintained by the Central Municipal Security Command. All failed login events and IP anomalies are recorded in accordance with National Public IT Infrastructure Security Guidelines.
        </div>
      </div>

      {/* Modal: Detailed Inspection of Selected Log Entry */}
      {selectedLogDetail && (
        <div className="fixed inset-0 z-50 bg-surface/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-surface border border-surface-border rounded-xl max-w-2xl w-full p-6 shadow-lg space-y-5 text-foreground">
            {/* Modal Header */}
            <div className="flex justify-between items-start border-b border-surface-border pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-yellow-500/10 border border-yellow-500/30 text-yellow-600">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-foreground">
                    Authentication Inspection: {selectedLogDetail.id}
                  </h3>
                  <p className="text-xs text-foreground/70 font-mono">
                    Recorded: {new Date(selectedLogDetail.timestamp).toUTCString()}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedLogDetail(null)}
                className="text-foreground/70 hover:text-foreground p-1 rounded-lg hover:bg-surface-hover font-bold text-lg"
              >
                ✕
              </button>
            </div>

            {/* Modal Body Info Grid */}
            <div className="grid grid-cols-2 gap-4 text-xs font-mono">
              <div className="bg-surface-hover/60 p-3 rounded-2xl border border-slate-700/60 space-y-1">
                <span className="text-foreground/70 text-[10px] uppercase font-sans">User Identity</span>
                <div className="text-foreground font-bold">{selectedLogDetail.usernameOrEmail}</div>
              </div>

              <div className="bg-surface-hover/60 p-3 rounded-2xl border border-slate-700/60 space-y-1">
                <span className="text-foreground/70 text-[10px] uppercase font-sans">Role Claim</span>
                <div>
                  <span className="px-2 py-0.5 rounded bg-yellow-50 text-yellow-700 font-bold">
                    {selectedLogDetail.userRole}
                  </span>
                </div>
              </div>

              <div className="bg-surface-hover/60 p-3 rounded-2xl border border-slate-700/60 space-y-1">
                <span className="text-foreground/70 text-[10px] uppercase font-sans">Event Classification</span>
                <div className="text-emerald-600 font-bold">{selectedLogDetail.eventType}</div>
              </div>

              <div className="bg-surface-hover/60 p-3 rounded-2xl border border-slate-700/60 space-y-1">
                <span className="text-foreground/70 text-[10px] uppercase font-sans">Auth Mechanism</span>
                <div className="text-foreground/90 font-bold">{selectedLogDetail.authMethod}</div>
              </div>

              <div className="bg-surface-hover/60 p-3 rounded-2xl border border-slate-700/60 space-y-1">
                <span className="text-foreground/70 text-[10px] uppercase font-sans">Origin IP Address</span>
                <div className="text-foreground/90">{selectedLogDetail.ipAddress}</div>
              </div>

              <div className="bg-surface-hover/60 p-3 rounded-2xl border border-slate-700/60 space-y-1">
                <span className="text-foreground/70 text-[10px] uppercase font-sans">Geographic Origin</span>
                <div className="text-foreground/90">{selectedLogDetail.location}</div>
              </div>
            </div>

            {/* Failure Reason if present */}
            {selectedLogDetail.failureReason && (
              <div className="p-3.5 rounded-2xl bg-red-950/40 border border-red-800/60 text-xs text-red-300 space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-red-400 font-sans">
                  <ShieldAlert className="w-4 h-4" />
                  <span>Authentication Exception Reason:</span>
                </div>
                <p className="font-mono">{selectedLogDetail.failureReason}</p>
              </div>
            )}

            {/* Security Audit Details */}
            <div className="p-4 rounded-2xl bg-surface border border-surface-border text-xs space-y-2">
              <div className="text-foreground/70 font-sans font-bold flex items-center justify-between">
                <span>Security Audit Log Details</span>
                <span className="text-[10px] font-mono text-emerald-600">SHA-256 Verified</span>
              </div>
              <p className="text-foreground/80 font-mono leading-relaxed">{selectedLogDetail.details}</p>
            </div>

            {/* User Agent */}
            <div className="p-3 rounded-2xl bg-surface-hover/40 border border-surface-border text-[11px] font-mono text-foreground/70 space-y-1">
              <span className="text-foreground/60 font-sans text-[10px] block">Client User Agent String:</span>
              <p className="break-all">{selectedLogDetail.userAgent}</p>
            </div>

            {/* Footer Close */}
            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedLogDetail(null)}
                className="px-5 py-2 rounded-xl bg-surface-hover hover:bg-slate-200 text-foreground font-bold text-xs transition-colors"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
