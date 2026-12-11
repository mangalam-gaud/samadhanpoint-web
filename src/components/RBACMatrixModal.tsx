import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  ShieldCheck, ShieldAlert, Lock, Unlock, CheckCircle2, XCircle, 
  User, Key, Building2, FileText, Activity, GitPullRequest, 
  Layers, HelpCircle, ArrowRight, X, RefreshCw,
  Clock, Wrench, HardHat, Eye, Shield, AlertTriangle, Check, Info
} from 'lucide-react';
import { UserRole, UserSession } from '../types';
import { hasPermission, Permission, ROLE_PERMISSIONS, isMunicipalStaffRole, canViewSlaBreachAlerts } from '../lib/rbac';

interface RBACMatrixModalProps {
  isOpen: boolean;
  onClose: () => void;
  userSession: UserSession | null;
}

interface ComprehensiveRule {
  id: string;
  category: 'CITIZEN_DESK' | 'OPERATIONS_SLA' | 'WORKFORCE' | 'ADMIN_SECURITY';
  moduleName: string;
  description: string;
  icon: React.ReactNode;
  rolesAllowed: Record<UserRole, boolean>;
  securityNote?: string;
}

const ALL_ROLES: { role: UserRole; label: string; badgeColor: string; description: string }[] = [
  { role: 'CITIZEN', label: 'Citizen Complainant', badgeColor: 'bg-brand-500/15 text-brand-600 dark:text-brand-400 border-brand-500/30', description: 'Public civic user lodging complaints & tracking status' },
  { role: 'WORKER', label: 'Field Technician', badgeColor: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30', description: 'Ground sanitary engineer executing field work orders' },
  { role: 'OFFICER', label: 'Junior Field Officer', badgeColor: 'bg-[#7d6340]/15 dark:bg-[#d4b98c]/15 text-[#7d6340] dark:text-[#d4b98c] border-[#7d6340]/30 dark:border-[#d4b98c]/30', description: 'Ward inspector verifying site conditions & assigning tasks' },
  { role: 'WARD_HEAD', label: 'Ward Officer (Desk)', badgeColor: 'bg-brand-500/15 text-brand-600 dark:text-brand-400 border-brand-500/30', description: 'Ward supervisor managing Ward 1-24 jurisdiction' },
  { role: 'DEPARTMENT_HEAD', label: 'Executive Engineer', badgeColor: 'bg-brand-500/15 text-brand-600 dark:text-brand-400 border-brand-500/30', description: 'Department leader managing civic domain citywide' },
  { role: 'ZONAL_ADMIN', label: 'Zonal Commissioner', badgeColor: 'bg-brand-500/15 text-brand-600 dark:text-brand-400 border-brand-500/30', description: 'Multi-ward zonal oversight and budget escalation' },
  { role: 'AUTHORITY', label: 'Joint Commissioner', badgeColor: 'bg-amber-500/15 text-amber-600 border-amber-500/30', description: 'Executive municipal leadership and policy compliance' },
  { role: 'ADMIN', label: 'Central SuperAdmin', badgeColor: 'bg-rose-500/15 text-rose-600 border-rose-500/30', description: 'Highest root authority, user provisioning & system configuration' },
  { role: 'AUDITOR', label: 'Vigilance & Audit Officer', badgeColor: 'bg-amber-500/15 text-amber-600 border-amber-500/30', description: 'Independent inspection with read-only cryptographic verification' },
];

const COMPREHENSIVE_RULES: ComprehensiveRule[] = [
  // 1. Citizen Desk
  {
    id: 'citizen_lodge',
    category: 'CITIZEN_DESK',
    moduleName: 'Grievance Lodging & Media Evidence',
    description: 'Voice dictation, text filing, location picker, live camera capture & PDF uploads',
    icon: <FileText className="w-4 h-4 text-brand-600 dark:text-brand-400" />,
    rolesAllowed: {
      CITIZEN: true, WORKER: false, OFFICER: false, WARD_HEAD: false, 
      DEPARTMENT_HEAD: false, ZONAL_ADMIN: false, AUTHORITY: false, ADMIN: false, AUDITOR: false
    },
    securityNote: 'Citizens possess exclusive self-service submission rights with automated cryptographic integrity hashing.'
  },
  {
    id: 'citizen_track',
    category: 'CITIZEN_DESK',
    moduleName: 'Personal Ticket Tracking & Status Feed',
    description: 'Track own complaints via tracking code, review stage milestones & receive status updates',
    icon: <Clock className="w-4 h-4 text-brand-600 dark:text-brand-400" />,
    rolesAllowed: {
      CITIZEN: true, WORKER: false, OFFICER: false, WARD_HEAD: false, 
      DEPARTMENT_HEAD: false, ZONAL_ADMIN: false, AUTHORITY: false, ADMIN: false, AUDITOR: false
    },
    securityNote: 'Public tracking enforces strict PII masking (names & phone numbers are redacted).'
  },
  {
    id: 'citizen_appeal_rate',
    category: 'CITIZEN_DESK',
    moduleName: 'Citizen Appeal & Star Feedback Rating',
    description: 'Lodge satisfaction rating and formally appeal premature or unsatisfactory resolution',
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-600" />,
    rolesAllowed: {
      CITIZEN: true, WORKER: false, OFFICER: false, WARD_HEAD: false, 
      DEPARTMENT_HEAD: false, ZONAL_ADMIN: false, AUTHORITY: false, ADMIN: false, AUDITOR: false
    },
    securityNote: 'Municipal staff are strictly prohibited from submitting feedback ratings on their own tasks.'
  },

  // 2. SLA & Operational Alarms
  {
    id: 'sla_breach_radar',
    category: 'OPERATIONS_SLA',
    moduleName: 'SLA Breach Alarms & Escalation Radar',
    description: 'Real-time internal audio chimes, urgent breach warning banners, and overdue countdown monitors',
    icon: <AlertTriangle className="w-4 h-4 text-red-500" />,
    rolesAllowed: {
      CITIZEN: false, WORKER: true, OFFICER: true, WARD_HEAD: true, 
      DEPARTMENT_HEAD: true, ZONAL_ADMIN: true, AUTHORITY: true, ADMIN: true, AUDITOR: true
    },
    securityNote: 'ZERO CITIZEN LEAKAGE: Citizens NEVER receive internal municipal SLA breach alarms or panic warnings.'
  },
  {
    id: 'sla_governance_analytics',
    category: 'OPERATIONS_SLA',
    moduleName: 'SLA Analytics Matrix & 30-Day Trends',
    description: 'Historical breach timeseries, ward resolution velocities, and compliance benchmarks',
    icon: <Activity className="w-4 h-4 text-amber-500" />,
    rolesAllowed: {
      CITIZEN: false, WORKER: false, OFFICER: true, WARD_HEAD: true, 
      DEPARTMENT_HEAD: true, ZONAL_ADMIN: true, AUTHORITY: true, ADMIN: true, AUDITOR: true
    },
    securityNote: 'Restricted to administrative staff; citizen dashboard displays friendly service status only.'
  },

  // 3. Workforce & Field Operations
  {
    id: 'worker_task_execution',
    category: 'WORKFORCE',
    moduleName: 'Workforce Dispatch & Proof of Work Upload',
    description: 'Field assignment queue, site inspection logs, resolution photos & task completion sign-off',
    icon: <HardHat className="w-4 h-4 text-emerald-600" />,
    rolesAllowed: {
      CITIZEN: false, WORKER: true, OFFICER: true, WARD_HEAD: true, 
      DEPARTMENT_HEAD: true, ZONAL_ADMIN: true, AUTHORITY: false, ADMIN: true, AUDITOR: false
    },
    securityNote: 'Workers only access tasks within their assigned department & ward.'
  },
  {
    id: 'ward_resource_allocation',
    category: 'WORKFORCE',
    moduleName: 'Ward Jurisdiction Resource Management',
    description: 'Reallocate field crews, manage local ward inventory & assign technicians',
    icon: <Building2 className="w-4 h-4 text-teal-600" />,
    rolesAllowed: {
      CITIZEN: false, WORKER: false, OFFICER: true, WARD_HEAD: true, 
      DEPARTMENT_HEAD: true, ZONAL_ADMIN: true, AUTHORITY: true, ADMIN: true, AUDITOR: false
    },
    securityNote: 'Ward Officers are strictly bounded to their assigned municipal ward.'
  },

  // 4. Administration, Security & Compliance
  {
    id: 'user_provisioning',
    category: 'ADMIN_SECURITY',
    moduleName: 'Staff User Provisioning & Account Hierarchy',
    description: 'Create officer credentials, reset passwords, lock/block compromised accounts & enforce MFA',
    icon: <User className="w-4 h-4 text-brand-600 dark:text-brand-400" />,
    rolesAllowed: {
      CITIZEN: false, WORKER: false, OFFICER: false, WARD_HEAD: false, 
      DEPARTMENT_HEAD: false, ZONAL_ADMIN: true, AUTHORITY: true, ADMIN: true, AUDITOR: false
    },
    securityNote: 'Hierarchical Ceiling: Zonal Admins can only provision officers; Central SuperAdmin provisions executives.'
  },
  {
    id: 'tamper_proof_audit',
    category: 'ADMIN_SECURITY',
    moduleName: 'Cryptographic SHA-256 Audit Trails',
    description: 'Inspect immutable state change ledgers, cryptographic signatures & security authentication logs',
    icon: <ShieldCheck className="w-4 h-4 text-emerald-600" />,
    rolesAllowed: {
      CITIZEN: false, WORKER: false, OFFICER: false, WARD_HEAD: false, 
      DEPARTMENT_HEAD: false, ZONAL_ADMIN: false, AUTHORITY: true, ADMIN: true, AUDITOR: true
    },
    securityNote: 'Auditors possess read-only oversight; audit ledgers are cryptographically tamper-evident.'
  },
  {
    id: 'pii_protection',
    category: 'ADMIN_SECURITY',
    moduleName: 'Citizen PII Masking & Data Minimization',
    description: 'Automatic redacting of mobile numbers, street addresses, and citizen identity from non-authorized staff',
    icon: <Eye className="w-4 h-4 text-brand-600 dark:text-brand-400" />,
    rolesAllowed: {
      CITIZEN: true, WORKER: true, OFFICER: true, WARD_HEAD: true, 
      DEPARTMENT_HEAD: true, ZONAL_ADMIN: true, AUTHORITY: true, ADMIN: true, AUDITOR: true
    },
    securityNote: 'DPDP Act 2023 compliant: unassigned workers and auditors receive strictly masked personal data.'
  },
];

export const RBACMatrixModal: React.FC<RBACMatrixModalProps> = ({
  isOpen,
  onClose,
  userSession,
}) => {
  const [activeTab, setActiveTab] = useState<'MATRIX' | 'MY_PERMISSIONS' | 'GUARANTEES'>('MATRIX');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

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

  const currentRole: UserRole = userSession?.role || 'CITIZEN';
  const isStaff = isMunicipalStaffRole(currentRole);

  const availableCategories = isStaff
    ? [
        { id: 'ALL', label: 'All Security Modules' },
        { id: 'OPERATIONS_SLA', label: 'SLA Radar & Governance' },
        { id: 'WORKFORCE', label: 'Workforce & Field Operations' },
        { id: 'ADMIN_SECURITY', label: 'Security & Access Control' },
      ]
    : [
        { id: 'ALL', label: 'All Modules' },
        { id: 'CITIZEN_DESK', label: 'Citizen Redressal' },
        { id: 'OPERATIONS_SLA', label: 'SLA Radar & Governance' },
      ];

  const filteredRules = COMPREHENSIVE_RULES.filter(rule => {
    if (isStaff && rule.category === 'CITIZEN_DESK') return false;
    if (categoryFilter === 'ALL') return true;
    return rule.category === categoryFilter;
  });

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-black/80 backdrop-blur-xs p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="bg-surface border border-surface-border text-foreground rounded-2xl w-full max-w-5xl max-h-[92vh] overflow-hidden shadow-xl flex flex-col">
        
        {/* Modal Header */}
        <div className="p-5 border-b border-surface-border flex items-center justify-between bg-surface">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-900/60 text-brand-600 dark:text-brand-400 border border-brand-200 dark:border-brand-900/60 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-foreground">Municipal Role-Based Access Control (RBAC) Center</h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/60 font-semibold">
                  Enterprise Grade
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Strict multi-tier permission matrix enforcing Principle of Least Privilege across all municipal roles.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Active Session & Tab Navigation Bar */}
        <div className="bg-surface px-6 py-3 border-b border-surface-border flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-muted-foreground font-medium">Active Session:</span>
            <span className="px-2.5 py-1 rounded-lg font-mono font-black border text-xs bg-brand-500/15 text-brand-600 dark:text-brand-400 border-brand-500/30">
              {currentRole}
            </span>
            <span className="text-foreground font-bold hidden sm:inline">
              @{userSession?.name || 'Citizen Guest'}
            </span>
            {isStaff ? (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 font-bold">
                Municipal Staff Authority
              </span>
            ) : (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand-500/15 text-brand-600 dark:text-brand-400 font-bold">
                Complainant (Zero Staff Alarm Leakage)
              </span>
            )}
          </div>

          {/* Sub Tab Navigation */}
          <div className="flex bg-surface-hover p-1 rounded-xl border border-surface-border">
            <button
              onClick={() => setActiveTab('MATRIX')}
              className={`px-3 py-1 rounded-lg font-bold text-xs transition-colors cursor-pointer ${
                activeTab === 'MATRIX' ? 'bg-brand-600 text-white shadow-xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Full RBAC Matrix
            </button>
            <button
              onClick={() => setActiveTab('MY_PERMISSIONS')}
              className={`px-3 py-1 rounded-lg font-bold text-xs transition-colors cursor-pointer ${
                activeTab === 'MY_PERMISSIONS' ? 'bg-brand-600 text-white shadow-xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              My Effective Permissions
            </button>
            <button
              onClick={() => setActiveTab('GUARANTEES')}
              className={`px-3 py-1 rounded-lg font-bold text-xs transition-colors cursor-pointer ${
                activeTab === 'GUARANTEES' ? 'bg-brand-600 text-white shadow-xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Security Guarantees
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {activeTab === 'MATRIX' ? (
            <div className="space-y-4">
              {/* Category Filter Pills */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {availableCategories.map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      categoryFilter === cat.id
                        ? 'bg-brand-600 text-white shadow-xs'
                        : 'bg-surface border border-surface-border text-muted-foreground hover:text-foreground hover:bg-surface-hover'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Comprehensive 9-Role Table */}
              <div className="overflow-x-auto rounded-2xl border border-surface-border bg-surface">
                <table className="w-full text-left border-collapse min-w-[840px]">
                  <thead>
                    <tr className="bg-surface-hover/80 border-b border-surface-border text-xs text-muted-foreground font-bold">
                      <th className="py-3 px-4 min-w-[240px]">Capability / Module</th>
                      <th className="py-3 px-2 text-center text-[11px] font-bold text-brand-600 dark:text-brand-400">CITIZEN</th>
                      <th className="py-3 px-2 text-center text-[11px] font-bold text-emerald-600">WORKER</th>
                      <th className="py-3 px-2 text-center text-[11px] font-bold text-teal-600">OFFICER</th>
                      <th className="py-3 px-2 text-center text-[11px] font-bold text-brand-600 dark:text-brand-400">WARD HEAD</th>
                      <th className="py-3 px-2 text-center text-[11px] font-bold text-brand-600 dark:text-brand-400">DEPT HEAD</th>
                      <th className="py-3 px-2 text-center text-[11px] font-bold text-brand-600 dark:text-brand-400">ZONAL</th>
                      <th className="py-3 px-2 text-center text-[11px] font-bold text-amber-600">AUTHORITY</th>
                      <th className="py-3 px-2 text-center text-[11px] font-bold text-rose-600">ADMIN</th>
                      <th className="py-3 px-2 text-center text-[11px] font-bold text-amber-500">AUDITOR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border text-xs">
                    {filteredRules.map((rule) => (
                      <tr key={rule.id} className="hover:bg-surface-hover/40 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-start gap-2.5">
                            <div className="p-1.5 rounded-lg bg-surface border border-surface-border shrink-0 mt-0.5">
                              {rule.icon}
                            </div>
                            <div>
                              <div className="font-bold text-foreground text-xs flex items-center gap-1.5">
                                {rule.moduleName}
                                {rule.id === 'sla_breach_radar' && (
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-red-500/15 text-red-600 font-extrabold border border-red-500/30">
                                    Staff Only
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-muted-foreground font-normal leading-normal">{rule.description}</div>
                              {rule.securityNote && (
                                <div className="text-[10px] text-brand-600 dark:text-brand-400 font-medium mt-0.5">
                                  🔒 {rule.securityNote}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        {(['CITIZEN', 'WORKER', 'OFFICER', 'WARD_HEAD', 'DEPARTMENT_HEAD', 'ZONAL_ADMIN', 'AUTHORITY', 'ADMIN', 'AUDITOR'] as UserRole[]).map((r) => {
                          const allowed = rule.rolesAllowed[r];
                          return (
                            <td key={r} className="py-3 px-2 text-center align-middle">
                              {allowed ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" />
                              ) : (
                                <XCircle className="w-4 h-4 text-muted-foreground/30 mx-auto" />
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : activeTab === 'MY_PERMISSIONS' ? (
            /* My Effective Permissions Breakdown */
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-brand-500/10 border border-brand-500/20 flex items-start justify-between gap-4">
                <div>
                  <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                    <span>Active Session:</span>
                    <span className="font-mono text-brand-600 dark:text-brand-400">{currentRole}</span>
                  </h4>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    User: <strong className="text-foreground">{userSession?.name || 'Complainant'}</strong> • Jurisdiction: <strong className="text-foreground">{userSession?.wardJurisdiction || 'Local Ward'}</strong> • Department: <strong className="text-foreground">{userSession?.department || 'Civil Affairs'}</strong>
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-surface border border-surface-border text-foreground">
                    {ROLE_PERMISSIONS[currentRole]?.length || 0} Permissions Granted
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {COMPREHENSIVE_RULES.map((rule) => {
                  const allowed = rule.rolesAllowed[currentRole];
                  return (
                    <div
                      key={rule.id}
                      className={`p-3.5 rounded-2xl border transition-all flex items-start justify-between gap-3 ${
                        allowed
                          ? 'bg-surface border-emerald-500/30 text-foreground'
                          : 'bg-surface/40 border-surface-border text-muted-foreground/60 opacity-60'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`p-2 rounded-xl shrink-0 mt-0.5 ${allowed ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20' : 'bg-surface-hover text-muted-foreground'}`}>
                          {rule.icon}
                        </div>
                        <div>
                          <div className="font-bold text-xs">{rule.moduleName}</div>
                          <div className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{rule.description}</div>
                        </div>
                      </div>

                      <div className="shrink-0 mt-1">
                        {allowed ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 border border-emerald-500/30">
                            <Unlock className="w-3 h-3" /> Granted
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface-hover text-muted-foreground border border-surface-border">
                            <Lock className="w-3 h-3" /> Guarded
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Enterprise Security Guarantees & PoLP Tab */
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                <div className="p-4 rounded-2xl border border-surface-border bg-surface space-y-2">
                  <div className="flex items-center gap-2 text-rose-600 font-bold text-xs uppercase tracking-wider">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Zero Citizen SLA Alarm Leakage</span>
                  </div>
                  <h4 className="text-sm font-bold text-foreground">Segregation of Operational Alarms</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Citizens lodge grievances to receive resolutions, not to take operational actions on municipal failures. 
                    Internal SLA breach banners, audible chime sirens, and escalation warnings are strictly isolated to Municipal Staff roles.
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-surface-border bg-surface space-y-2">
                  <div className="flex items-center gap-2 text-brand-600 dark:text-brand-400 font-bold text-xs uppercase tracking-wider">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Principle of Least Privilege (PoLP)</span>
                  </div>
                  <h4 className="text-sm font-bold text-foreground">Jurisdiction Scoping & Data Boundary</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Field Workers only view their assigned tasks. Ward Heads only inspect their specific ward (1-24). Department Heads only oversee their civic domain. Cross-department access is strictly audited.
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-surface-border bg-surface space-y-2">
                  <div className="flex items-center gap-2 text-emerald-600 font-bold text-xs uppercase tracking-wider">
                    <Key className="w-4 h-4" />
                    <span>Citizen PII Protection & DPDP Act</span>
                  </div>
                  <h4 className="text-sm font-bold text-foreground">Automatic Masking & Anonymization</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Citizen mobile numbers, email addresses, and specific flat/house identifiers are automatically masked across public feeds, worker task rosters, and audit reports to protect complainant privacy.
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-surface-border bg-surface space-y-2">
                  <div className="flex items-center gap-2 text-brand-600 dark:text-brand-400 font-bold text-xs uppercase tracking-wider">
                    <Lock className="w-4 h-4" />
                    <span>Cryptographic SHA-256 Ledger</span>
                  </div>
                  <h4 className="text-sm font-bold text-foreground">Tamper-Proof Audit Verification</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Every grievance status modification, worker assignment, and closure proof generates a cryptographic SHA-256 signature, ensuring state transitions cannot be manipulated or disputed.
                  </p>
                </div>

              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-surface-border bg-surface-hover/50 flex items-center justify-between">
          <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            <span>Strict RoleGuard HOC and centralized middleware active across all API and UI endpoints.</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs rounded-xl transition-colors shadow-sm cursor-pointer"
          >
            Acknowledge & Close
          </button>
        </div>

      </div>
    </div>,
    document.body
  );
};
