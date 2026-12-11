import { saveGrievanceToBackend } from '../lib/dataSync';
import React, { useState, useEffect, useMemo } from 'react';
import { Skeleton } from './stitch/Skeleton';
import { Grievance, UserSession, ManagedUser } from '../types';
import { BMC_DEPARTMENTS } from '../utils/pincodeLookup';
import { fetchManagedUsers, apiCreateManagedUser } from '../utils/userManager';
import { maskEmail, maskPhone } from '../utils/masking';
import { WorkerDetailsModal } from './WorkerDetailsModal';
import { useLanguage, useMemoizedGrievances } from '../context/LanguageContext';
import { GrievanceLanguageView } from './GrievanceLanguageView';
import { PredictiveSlaHotspotsCard } from './PredictiveSlaHotspotsCard';
import { SpeakButton } from './SpeakButton';
import { 
  Building2, 
  MapPin, 
  Users, 
  UserPlus, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Search, 
  UserCheck, 
  ShieldCheck, 
  Send,
  Lock,
  Eye,
  EyeOff,
  Flame,
  X
} from 'lucide-react';

interface WardHeadDashboardProps {
  userSession: UserSession;
  grievances: Grievance[];
  onUpdateGrievances?: () => void;
  onSelectGrievance?: (g: Grievance) => void;
  onRefresh?: () => void;
}

export const WardHeadDashboard: React.FC<WardHeadDashboardProps> = ({
  userSession,
  grievances,
  onUpdateGrievances,
  onSelectGrievance
}) => {
  const { language, t } = useLanguage();
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);
  useEffect(() => {
    fetchManagedUsers().then(users => setManagedUsers(users));
  }, []);

  const [activeTab, setActiveTab] = useState<'COMPLAINTS' | 'WORKERS' | 'PREDICTIVE_HOTSPOTS'>('COMPLAINTS');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState('ALL');
  const [wardToast, setWardToast] = useState<{ message: string; type: 'success' | 'info' | 'error' | 'warning' } | null>(null);

  // Modal State: Create Worker
  const [showCreateWorkerModal, setShowCreateWorkerModal] = useState(false);
  const [workerName, setWorkerName] = useState('');
  const [workerEmail, setWorkerEmail] = useState('');
  const [workerPhone, setWorkerPhone] = useState('');
  const [workerPassword, setWorkerPassword] = useState('Worker@123');
  const [workerDept, setWorkerDept] = useState(BMC_DEPARTMENTS[0]);
  const [showPassword, setShowPassword] = useState(false);
  const [modalSuccess, setModalSuccess] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  // Modal State: Assign Worker to Complaint
  const [assigningGrievance, setAssigningGrievance] = useState<Grievance | null>(null);
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>('');
  const [selectedWorkerForModal, setSelectedWorkerForModal] = useState<ManagedUser | null>(null);

  // Active Ward Jurisdiction
  const currentWard = userSession.wardJurisdiction || 'Ward K-West (Andheri West, Vile Parle West, Juhu, Versova)';

  // Memoize translated grievance list to avoid redundant computations on re-render
  const memoizedGrievances = useMemoizedGrievances(grievances, language);

  // All Ward Complaints across ALL Departments
  const wardGrievances = useMemo(() => {
    const targetWard = currentWard.toLowerCase().trim();
    if (!targetWard || targetWard === 'all_wards') return memoizedGrievances;
    const wardTokens = targetWard.replace(/ward/gi, '').trim().split(/[\s(,)]+/).filter(t => t.length > 1);

    return memoizedGrievances.filter(g => {
      const gWard = `${g.location?.ward || ''} ${g.wardJurisdiction || ''}`.toLowerCase();
      if (gWard.includes(targetWard) || targetWard.includes(gWard)) return true;
      return wardTokens.some(token => gWard.includes(token));
    });
  }, [memoizedGrievances, currentWard]);

  // All Workers assigned under this Ward
  const wardWorkers = useMemo(() => {
    const allUsers = managedUsers;
    return allUsers.filter(u => 
      u.role === 'WORKER' && 
      (u.wardJurisdiction?.toLowerCase().includes(currentWard.toLowerCase()) || 
       currentWard.toLowerCase().includes(u.wardJurisdiction?.toLowerCase() || ''))
    );
  }, [currentWard]);

  // Filtered Ward Complaints
  const filteredComplaints = useMemo(() => {
    return wardGrievances.filter(g => {
      const matchesSearch = g.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            g.id.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesDept = selectedDeptFilter === 'ALL' || g.assignedDepartment === selectedDeptFilter;
      return matchesSearch && matchesDept;
    });
  }, [wardGrievances, searchQuery, selectedDeptFilter]);

  // Handle Create Worker submit
  const handleCreateWorkerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!workerName || !workerEmail) return;

    setModalError(null);
    setModalSuccess(null);

    try {
      const newUser = apiCreateManagedUser({
        username: workerEmail,
        email: workerEmail,
        passwordPlain: workerPassword,
        fullName: workerName,
        phone: workerPhone || '+91 98200 00000',
        role: 'WORKER',
        department: workerDept,
        wardJurisdiction: currentWard,
        createdByRole: 'WARD_HEAD',
        createdByUsername: userSession.phoneOrEmail || userSession.name
      });

      setModalSuccess(`Successfully created Worker ID & Password for ${workerName}!`);
      setTimeout(() => {
        setShowCreateWorkerModal(false);
        setWorkerName('');
        setWorkerEmail('');
        setModalSuccess(null);
      }, 1500);
    } catch (err: any) {
      setModalError(err.message || 'Failed to create worker credentials');
    }
  };

  // Handle Assign Worker submit
  const handleAssignWorkerSubmit = () => {
    if (!assigningGrievance || !selectedWorkerId) return;

    const workerObj = wardWorkers.find(w => w.id === selectedWorkerId);
    if (!workerObj) return;

    // Update local storage grievances
    try {
      const g = grievances.find(x => x.id === assigningGrievance.id);
      if (g) {
        const updated = {
          ...g,
          assignedWorkerId: workerObj.id,
          assignedWorkerName: workerObj.fullName,
          status: 'IN_PROGRESS' as const,
          updatedAt: new Date().toISOString()
        };
        saveGrievanceToBackend(updated as any).then(() => {
          if (onUpdateGrievances) onUpdateGrievances();
        }).catch(err => console.error('Failed to assign worker to backend', err));
      }
    } catch (err) {
      console.error('Failed to assign worker', err);
    }

    setAssigningGrievance(null);
  };

  return (
    <div className="space-y-8">
      {/* Editorial Ward Header */}
      <header className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c]">
                {t("Ward Command", language)}
              </span>
              <SpeakButton
                size="md"
                label="Read ward command summary aloud"
                text={`${currentWard}. ${t("Ward Command", language)}. ${wardGrievances.length} ward complaints and ${wardWorkers.length} assigned field workers.`}
              />
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-foreground leading-tight">
              {currentWard}
            </h1>
          </div>

          <button
            onClick={() => setShowCreateWorkerModal(true)}
            className="px-5 py-2.5 rounded-full bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110] hover:opacity-90 font-medium text-xs sm:text-sm transition-opacity flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{t("New Worker", language)}</span>
          </button>
        </div>

        {/* Hairline Editorial Tabs */}
        <div className="flex flex-wrap gap-6 border-b border-surface-border -mb-px">
          <button
            onClick={() => setActiveTab('COMPLAINTS')}
            className={`pb-3 text-sm font-medium transition-colors flex items-center gap-2 border-b-2 cursor-pointer ${
              activeTab === 'COMPLAINTS'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>{t("Complaints", language)} <span className="font-mono text-xs text-muted-foreground">({wardGrievances.length})</span></span>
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
            <span>{t("Workers", language)} <span className="font-mono text-xs text-muted-foreground">({wardWorkers.length})</span></span>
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
        </div>
      </header>

      {/* Ward Toast Notification */}
      {wardToast && (
        <div className={`p-4 rounded-2xl border flex items-center justify-between gap-3 shadow-md animate-fade-in ${
          wardToast.type === 'success' 
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300' 
            : wardToast.type === 'info'
            ? 'bg-brand-500/10 border-brand-500/30 text-brand-700 dark:text-brand-300'
            : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
        }`}>
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold">
            {wardToast.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" /> : <AlertTriangle className="w-5 h-5 text-brand-500 dark:text-brand-400 shrink-0" />}
            <span>{wardToast.message}</span>
          </div>
          <button 
            onClick={() => setWardToast(null)}
            className="p-1 rounded-lg hover:bg-surface text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* PREDICTIVE HOTSPOTS TAB */}
      {activeTab === 'PREDICTIVE_HOTSPOTS' && (
        <PredictiveSlaHotspotsCard
          wardScope={currentWard}
          grievances={wardGrievances}
          onSelectGrievance={onSelectGrievance}
          onRefresh={onUpdateGrievances}
          onToast={(type, title, msg) => setWardToast({ message: `${title}: ${msg || ''}`, type })}
        />
      )}

      {/* COMPLAINTS TAB */}
      {activeTab === 'COMPLAINTS' && (
        <div className="space-y-6">
          {/* Predictive SLA Hotspots Card in Ward Complaints View */}
          <PredictiveSlaHotspotsCard
            wardScope={currentWard}
            grievances={wardGrievances}
            onSelectGrievance={onSelectGrievance}
            onRefresh={onUpdateGrievances}
            onToast={(type, title, msg) => setWardToast({ message: `${title}: ${msg || ''}`, type })}
          />
          {/* Filters */}
          <div className="bg-surface border border-surface-border rounded-2xl p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:w-96">
              <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder={t("Search ticket or issue title...", language)}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-hover border border-surface-border text-sm outline-none focus:border-brand-500 font-medium text-foreground placeholder:text-muted-foreground"
              />
            </div>

            <select
              value={selectedDeptFilter}
              onChange={(e) => setSelectedDeptFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl bg-surface-hover border border-surface-border text-sm font-bold outline-none focus:border-brand-500 text-foreground"
            >
              <option value="ALL">{t("All Departments in Ward", language)}</option>
              {BMC_DEPARTMENTS.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {/* Complaints Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredComplaints.map(g => (
              <div key={g.id} className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-sm space-y-3 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-2.5 py-1 rounded-full bg-brand-500/15 dark:bg-brand-900/60 border border-brand-500/30 text-brand-700 dark:text-brand-300 font-mono font-bold text-xs">
                      {g.id}
                    </span>
                    <span className={`px-2.5 py-1 rounded-full font-black text-xs ${
                      g.status === 'RESOLVED' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30' :
                      g.status === 'IN_PROGRESS' ? 'bg-brand-500/15 text-brand-700 dark:text-brand-300 border border-brand-500/30' :
                      'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                    }`}>
                      {t(g.status.replace(/_/g, ' '), language)}
                    </span>
                  </div>

                  <h4 className="font-extrabold text-foreground text-base">{t(g.category, language)}</h4>
                  <div className="mt-1">
                    <GrievanceLanguageView 
                      grievance={g} 
                      activeLang={language} 
                      truncateLength={160} 
                    />
                  </div>
                  
                  <div className="mt-3 pt-2 border-t border-surface-border flex flex-wrap gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <span className="flex items-center gap-1 text-brand-600 dark:text-brand-400 font-bold">
                      <Building2 className="w-3.5 h-3.5" />
                      {t(g.assignedDepartment, language)}
                    </span>
                    <span>•</span>
                    <span className="text-slate-700 dark:text-slate-200">{t("Pincode", language)}: {g.location?.pincode}</span>
                  </div>

                  {/* Assigned Worker Info */}
                  <div className="mt-3 p-3 rounded-xl bg-surface-hover border border-surface-border flex items-center justify-between">
                    <div>
                      <span className="block text-[10px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">{t("Assigned Field Worker", language)}</span>
                      <span className="text-xs font-bold text-foreground">{g.assignedWorkerName || t("Unassigned (Pending Worker)", language)}</span>
                    </div>

                    <button
                      onClick={() => {
                        setAssigningGrievance(g);
                        setSelectedWorkerId(wardWorkers[0]?.id || '');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs transition-colors shadow-sm flex items-center gap-1 cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      {g.assignedWorkerName ? t("Reassign Worker", language) : t("Assign Worker", language)}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* WORKERS DIRECTORY TAB */}
      {activeTab === 'WORKERS' && (
        <div className="bg-surface border border-surface-border rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-foreground">{t("Ward Field Workers Directory", language)}</h3>
              <p className="text-xs text-foreground/60">{t("Workers under jurisdiction of", language)} {currentWard}</p>
            </div>
            <button
              onClick={() => setShowCreateWorkerModal(true)}
              className="px-4 py-2 rounded-xl bg-brand-600 text-white font-bold text-xs hover:bg-brand-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              {t("Add Worker", language)}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {wardWorkers.map(w => (
              <div 
                key={w.id} 
                onClick={() => setSelectedWorkerForModal(w)}
                className="p-5 rounded-2xl bg-surface-hover hover:border-amber-400 border border-surface-border space-y-3 cursor-pointer transition-all hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-foreground text-base">{w.fullName}</h4>
                  <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 font-bold text-xs">
                    ★ {w.averageRating || 4.8}
                  </span>
                </div>
                <p className="text-xs text-brand-700 dark:text-brand-400 font-bold flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5" />
                  {t(w.department, language)}
                </p>
                <div className="p-2.5 rounded-xl bg-surface border border-surface-border text-xs font-mono text-foreground/80 space-y-1">
                  <div><span className="text-slate-400">{t("Username", language)}:</span> {w.username}</div>
                  <div><span className="text-slate-400">Email:</span> {maskEmail(w.email)}</div>
                  <div><span className="text-slate-400 font-sans">{t("Click to view full details", language)}</span></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PREDICTIVE SLA HOTSPOTS TAB */}
      {activeTab === 'PREDICTIVE_HOTSPOTS' && (
        <PredictiveSlaHotspotsCard
          grievances={wardGrievances}
          wardScope={currentWard}
          onSelectGrievance={onSelectGrievance}
          onRefresh={onUpdateGrievances}
          onToast={(type, title, message) => setWardToast({ message: `${title}: ${message || ''}`, type: type === 'error' ? 'error' : type === 'success' ? 'success' : 'info' })}
        />
      )}

      {/* MODAL: CREATE WORKER */}
      {showCreateWorkerModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface border border-surface-border rounded-xl max-w-md w-full p-6 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-foreground flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-brand-600 dark:text-brand-400" />
                {t("Issue Worker Credentials", language)}
              </h3>
              <button 
                onClick={() => setShowCreateWorkerModal(false)}
                className="text-foreground/60 hover:text-foreground text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {modalSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                {modalSuccess}
              </div>
            )}

            {modalError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs font-bold rounded-xl">
                {modalError}
              </div>
            )}

            <form onSubmit={handleCreateWorkerSubmit} className="space-y-3 text-xs font-bold">
              <div>
                <label className="block text-foreground/70 mb-1">{t("Worker Full Name", language)}</label>
                <input
                  type="text"
                  required
                  placeholder={t("Worker Full Name", language)}
                  value={workerName}
                  onChange={(e) => setWorkerName(e.target.value)}
                  className="w-full p-3 rounded-xl bg-surface-hover border border-surface-border text-sm outline-none focus:border-brand-500 font-semibold"
                />
              </div>

              <div>
                <label className="block text-foreground/70 mb-1">{t("Official Email / ID", language)}</label>
                <input
                  type="email"
                  required
                  placeholder="worker.ramesh@mumbai.gov.in"
                  value={workerEmail}
                  onChange={(e) => setWorkerEmail(e.target.value)}
                  className="w-full p-3 rounded-xl bg-surface-hover border border-surface-border text-sm outline-none focus:border-brand-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-foreground/70 mb-1">{t("Assign BMC Department", language)}</label>
                <select
                  value={workerDept}
                  onChange={(e) => setWorkerDept(e.target.value)}
                  className="w-full p-3 rounded-xl bg-surface-hover border border-surface-border text-sm outline-none focus:border-brand-500 font-semibold"
                >
                  {BMC_DEPARTMENTS.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-foreground/70 mb-1">{t("Set Account Password", language)}</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={workerPassword}
                    onChange={(e) => setWorkerPassword(e.target.value)}
                    className="w-full p-3 rounded-xl bg-surface-hover border border-surface-border text-sm outline-none focus:border-brand-500 font-mono pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-foreground/60 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-md transition-all cursor-pointer"
                >
                  {t("Confirm & Create Worker", language)}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ASSIGN WORKER */}
      {assigningGrievance && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface border border-surface-border rounded-xl max-w-md w-full p-6 shadow-lg space-y-4">
            <h3 className="text-lg font-extrabold text-foreground">{t("Assign Worker to Task", language)}</h3>
            <p className="text-xs text-foreground/60">{t(assigningGrievance.category, language)} ({assigningGrievance.id})</p>

            <div>
              <label className="block text-xs font-bold text-foreground/70 mb-1.5">{t("Select Field Worker", language)}</label>
              <select
                value={selectedWorkerId}
                onChange={(e) => setSelectedWorkerId(e.target.value)}
                className="w-full p-3 rounded-xl bg-surface-hover border border-surface-border text-sm font-bold outline-none focus:border-brand-500"
              >
                {wardWorkers.length === 0 && (
                  <option value="">{t("No workers available in ward", language)}</option>
                )}
                {wardWorkers.map(w => (
                  <option key={w.id} value={w.id}>{w.fullName} ({w.department})</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setAssigningGrievance(null)}
                className="w-1/2 py-2.5 rounded-xl border border-surface-border font-bold text-xs hover:bg-surface-hover cursor-pointer"
              >
                {t("Cancel", language)}
              </button>
              <button
                onClick={handleAssignWorkerSubmit}
                disabled={wardWorkers.length === 0}
                className="w-1/2 py-2.5 rounded-xl bg-brand-600 text-white font-bold text-xs hover:bg-brand-700 transition-colors shadow-md disabled:opacity-50 cursor-pointer"
              >
                {t("Confirm Assignment", language)}
              </button>
            </div>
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
