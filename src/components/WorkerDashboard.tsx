import { saveGrievanceToBackend } from '../lib/dataSync';
import React, { useState, useMemo, useRef } from 'react';
import { Grievance, UserSession, MediaAttachment, ManagedUser } from '../types';
import { MediaUploader } from './MediaUploader';
import { maskEmail, maskPhone } from '../utils/masking';
import { WorkerDetailsModal } from './WorkerDetailsModal';
import { PrintReportButton, printGrievanceWorkOrder } from './PrintReportButton';
import { exportGrievancesToPDF } from '../utils/exportUtils';
import { useLanguage, useMemoizedGrievances } from '../context/LanguageContext';
import { GrievanceLanguageView } from './GrievanceLanguageView';
import { SpeakButton } from './SpeakButton';
import { 
  CheckCircle2, 
  Clock, 
  Upload, 
  Star, 
  Trophy, 
  Award, 
  MapPin, 
  Building2, 
  Send, 
  Camera, 
  FileText,
  AlertCircle,
  Eye,
  ShieldCheck,
  Mail,
  Phone,
  Flame,
  Filter,
  Layers,
  AlertTriangle,
  Image as ImageIcon,
  CheckSquare,
  Square,
  Check,
  RotateCcw,
  ListChecks,
  Printer,
  Crosshair,
  Mic,
  MicOff,
  ExternalLink,
  Navigation,
  Sun,
  SunMedium,
  Contrast
} from 'lucide-react';

interface WorkerDashboardProps {
  userSession: UserSession;
  grievances: Grievance[];
  onUpdateGrievances?: () => void;
}

export const WorkerDashboard: React.FC<WorkerDashboardProps> = ({
  userSession,
  grievances,
  onUpdateGrievances
}) => {
  const { language, t } = useLanguage();
  const memoizedGrievances = useMemoizedGrievances(grievances, language);
  const [activeTab, setActiveTab] = useState<'ASSIGNED_TASKS' | 'SCORECARD'>('ASSIGNED_TASKS');
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  
  // High-Contrast Sunlight Mode State for Field Visibility
  const [sunlightMode, setSunlightMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('worker_sunlight_mode') === 'true';
    } catch {
      return false;
    }
  });

  const toggleSunlightMode = () => {
    setSunlightMode(prev => {
      const next = !prev;
      try {
        localStorage.setItem('worker_sunlight_mode', String(next));
      } catch {}
      return next;
    });
  };
  
  // Execution Modal State
  const [selectedTask, setSelectedTask] = useState<Grievance | null>(null);
  const [resolutionStatus, setResolutionStatus] = useState<'IN_PROGRESS' | 'RESOLVED'>('RESOLVED');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const voiceRecRef = useRef<any>(null);

  const toggleVoiceNotes = () => {
    if (isVoiceListening) {
      if (voiceRecRef.current) {
        try { voiceRecRef.current.stop(); } catch {}
      }
      setIsVoiceListening(false);
      return;
    }
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return;
    try {
      const rec = new SpeechRec();
      voiceRecRef.current = rec;
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = language === 'mr' ? 'mr-IN' : language === 'hi' || language === 'bho' ? 'hi-IN' : 'en-IN';
      rec.onresult = (e: any) => {
        let txt = '';
        for (let i = e.resultIndex; i < e.results.length; ++i) {
          if (e.results[i].isFinal) txt += e.results[i][0].transcript;
        }
        if (txt) {
          setResolutionNotes(prev => (prev ? `${prev} ${txt}` : txt));
        }
      };
      rec.onend = () => setIsVoiceListening(false);
      rec.onerror = () => setIsVoiceListening(false);
      rec.start();
      setIsVoiceListening(true);
    } catch {
      setIsVoiceListening(false);
    }
  };
  const [proofAttachments, setProofAttachments] = useState<MediaAttachment[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const [quickFilter, setQuickFilter] = useState<'ALL' | 'DUE_SOON' | 'HIGH_PRIORITY' | 'REQUIRES_PHOTO' | 'PENDING' | 'COMPLETED'>('ALL');

  // Bulk Action State
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [bulkSuccessMsg, setBulkSuccessMsg] = useState<string | null>(null);

  const toggleTaskSelection = (taskId: string) => {
    setSelectedTaskIds(prev => 
      prev.includes(taskId) ? prev.filter(id => id !== taskId) : [...prev, taskId]
    );
  };

  const handleToggleSelectAll = () => {
    if (selectedTaskIds.length === filteredTasks.length && filteredTasks.length > 0) {
      setSelectedTaskIds([]);
    } else {
      setSelectedTaskIds(filteredTasks.map(t => t.id));
    }
  };

  const handleBulkStatusUpdate = async (targetStatus: 'PENDING' | 'IN_PROGRESS' | 'RESOLVED') => {
    if (selectedTaskIds.length === 0) return;

    try {
      const count = selectedTaskIds.length;
      const promises = selectedTaskIds.map(async id => {
        const target = grievances.find(g => g.id === id);
        if (target) {
          const updated = {
            ...target,
            status: targetStatus,
            resolvedAt: targetStatus === 'RESOLVED' ? (target.resolvedAt || new Date().toISOString()) : undefined,
            updatedAt: new Date().toISOString(),
            assignedWorkerId: target.assignedWorkerId || userSession.id,
            assignedWorkerName: target.assignedWorkerName || userSession.name,
            resolutionNotes: target.resolutionNotes || (targetStatus === 'RESOLVED' ? 'Bulk status update applied by field worker.' : target.resolutionNotes)
          };
          await saveGrievanceToBackend(updated as any);
        }
      });
      await Promise.all(promises);
      
      if (onUpdateGrievances) onUpdateGrievances();

      const statusLabel = targetStatus === 'IN_PROGRESS' ? 'In-Progress' : targetStatus === 'RESOLVED' ? 'Resolved' : 'Pending';
      setBulkSuccessMsg(`Successfully updated ${count} task${count > 1 ? 's' : ''} to "${statusLabel}"!`);
      setSelectedTaskIds([]);
      setTimeout(() => {
        setBulkSuccessMsg(null);
      }, 3500);
    } catch (err) {
      console.error('Failed bulk status update:', err);
    }
  };

  // Filter tasks assigned to this specific worker or worker's department & ward
  const assignedTasks = useMemo(() => {
    return memoizedGrievances.filter(g => 
      g.assignedWorkerId === userSession.id ||
      g.assignedWorkerName === userSession.name ||
      (g.assignedDepartment?.toLowerCase().includes(userSession.department?.toLowerCase() || '') &&
       g.wardJurisdiction?.toLowerCase().includes(userSession.wardJurisdiction?.toLowerCase() || ''))
    );
  }, [memoizedGrievances, userSession]);

  const completedCount = assignedTasks.filter(g => g.status === 'RESOLVED').length;
  const pendingCount = assignedTasks.filter(g => g.status !== 'RESOLVED').length;

  const dueSoonCount = useMemo(() => {
    return assignedTasks.filter(t => 
      (t.sla?.remainingHours ?? 999) <= 24 || 
      t.sla?.isBreached || 
      t.sla?.riskLevel === 'HIGH' || 
      t.sla?.riskLevel === 'CRITICAL'
    ).length;
  }, [assignedTasks]);

  const highPriorityCount = useMemo(() => {
    return assignedTasks.filter(t => 
      t.urgency === 'HIGH' || 
      t.urgency === 'CRITICAL' || 
      t.priority === 'HIGH' || 
      t.priority === 'CRITICAL' || 
      t.isEmergency === true
    ).length;
  }, [assignedTasks]);

  const requiresPhotoCount = useMemo(() => {
    return assignedTasks.filter(t => 
      (t.attachments && t.attachments.length > 0) || 
      !t.resolutionAttachments || 
      t.resolutionAttachments.length === 0
    ).length;
  }, [assignedTasks]);

  const filteredTasks = useMemo(() => {
    return assignedTasks.filter(task => {
      if (quickFilter === 'DUE_SOON') {
        const remaining = task.sla?.remainingHours ?? 999;
        const risk = task.sla?.riskLevel;
        const breached = task.sla?.isBreached;
        return remaining <= 24 || breached || risk === 'HIGH' || risk === 'CRITICAL';
      }
      if (quickFilter === 'HIGH_PRIORITY') {
        const urg = task.urgency || task.priority;
        return urg === 'HIGH' || urg === 'CRITICAL' || task.isEmergency === true;
      }
      if (quickFilter === 'REQUIRES_PHOTO') {
        const hasCitizenPhoto = task.attachments && task.attachments.length > 0;
        const needsProof = !task.resolutionAttachments || task.resolutionAttachments.length === 0;
        return hasCitizenPhoto || needsProof;
      }
      if (quickFilter === 'PENDING') {
        return task.status !== 'RESOLVED';
      }
      if (quickFilter === 'COMPLETED') {
        return task.status === 'RESOLVED';
      }
      return true; // ALL
    });
  }, [assignedTasks, quickFilter]);

  // Submit Task Resolution & Upload Proofs
  const handleTaskResolutionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask) return;

    setIsSubmitting(true);

    try {
      const target = grievances.find(g => g.id === selectedTask.id);
      if (target) {
        const updated = {
          ...target,
          status: resolutionStatus,
          resolutionNotes: resolutionNotes || 'Field worker verified and completed task resolution.',
          resolutionAttachments: [...(target.resolutionAttachments || []), ...proofAttachments],
          resolvedAt: resolutionStatus === 'RESOLVED' ? new Date().toISOString() : undefined,
          updatedAt: new Date().toISOString(),
          assignedWorkerId: userSession.id,
          assignedWorkerName: userSession.name
        };
        await saveGrievanceToBackend(updated as any);
        
        if (onUpdateGrievances) onUpdateGrievances();
        
        setSubmitSuccess('Completion proof and task update saved successfully!');
        setTimeout(() => {
          setSelectedTask(null);
          setProofAttachments([]);
          setResolutionNotes('');
          setSubmitSuccess(null);
          setIsSubmitting(false);
        }, 1200);
      } else {
        setIsSubmitting(false);
      }
    } catch (err) {
      console.error('Failed to save resolution proof', err);
      setIsSubmitting(false);
    }
  };

  return (
    <div className={sunlightMode ? "space-y-6 p-4 sm:p-6 bg-black text-yellow-300 rounded-xl border-4 border-yellow-400 shadow-lg transition-all" : "space-y-8 transition-all"}>
      {/* Worker Header — Editorial Minimalism (preserves High-Contrast Sunlight Mode) */}
      <header className={sunlightMode 
        ? "bg-black rounded-xl p-6 sm:p-8 text-white shadow-lg border-4 border-yellow-400 space-y-6"
        : "space-y-6"
      }>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className={sunlightMode
                ? "inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-yellow-400 text-black text-xs font-mono font-black uppercase tracking-wider border-2 border-black"
                : "text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c]"
              }>
                {t("Field Worker Execution Portal", language)}
              </span>

              <SpeakButton
                size="md"
                label="Read worker dashboard summary aloud"
                text={`${t("Welcome", language)}, ${userSession.name}. ${t(userSession.department || 'Solid Waste Management', language)}, ${userSession.wardJurisdiction || 'Ward K-West'}. ${pendingCount} pending tasks and ${completedCount} tasks completed.`}
              />

              {sunlightMode && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-yellow-400/20 border-2 border-yellow-400 text-yellow-300 text-xs font-black uppercase">
                  <Sun className="w-3.5 h-3.5 text-yellow-400" /> {t("High-Contrast Sunlight Active", language)}
                </span>
              )}
            </div>

            <h1 className={sunlightMode ? 'text-2xl sm:text-3xl text-yellow-300 font-black tracking-tight' : 'font-editorial text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-foreground leading-tight'}>
              {t("Welcome", language)}, {userSession.name}
            </h1>
            <p className={`text-xs sm:text-sm max-w-xl ${sunlightMode ? 'text-white font-bold' : 'text-muted-foreground'}`}>
              {t(userSession.department || 'Solid Waste Management', language)} · {userSession.wardJurisdiction || 'Ward K-West'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* High-Contrast Sunlight Mode Toggle Button */}
            <button
              type="button"
              onClick={toggleSunlightMode}
              className={`px-4 py-2.5 rounded-full font-medium text-xs sm:text-sm flex items-center gap-2.5 transition-all cursor-pointer border active:scale-95 ${
                sunlightMode
                  ? 'bg-yellow-400 text-black border-white ring-4 ring-yellow-400/50 font-black'
                  : 'bg-surface hover:bg-surface-hover text-foreground border-surface-border'
              }`}
              title="Toggle High-Contrast Sunlight Mode with bold typography and oversized touch targets for direct sunlight readability"
            >
              <Sun className={`w-4 h-4 ${sunlightMode ? 'text-black fill-black' : 'text-[#7d6340] dark:text-[#d4b98c]'}`} />
              <span>{sunlightMode ? t("High Contrast Active", language) : t("Sunlight Mode", language)}</span>
            </button>

            <div className={sunlightMode
              ? "bg-black px-5 py-3 rounded-2xl border-4 border-yellow-400 text-center text-white"
              : "text-left md:text-right"
            }>
              <span className={`block text-[11px] font-mono uppercase tracking-[0.16em] ${sunlightMode ? 'text-yellow-300' : 'text-muted-foreground'}`}>{t("Rating", language)}</span>
              <span className={`text-xl flex items-center justify-center md:justify-end gap-1.5 tabular-nums ${sunlightMode ? 'font-bold text-yellow-300' : 'font-editorial text-2xl text-foreground'}`}>
                <Star className="w-4 h-4 fill-[#b48a4e] text-[#b48a4e]" />
                4.9 / 5.0
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className={`flex flex-wrap gap-6 ${sunlightMode ? 'pt-5 border-t-2 border-yellow-400/50' : 'border-b border-surface-border -mb-px'}`}>
          <button
            onClick={() => setActiveTab('ASSIGNED_TASKS')}
            className={`min-h-[44px] pb-3 text-sm font-medium transition-colors flex items-center gap-2 cursor-pointer ${
              sunlightMode
                ? (activeTab === 'ASSIGNED_TASKS'
                    ? 'px-4 py-2 rounded-xl bg-yellow-400 text-black shadow-lg font-black border-2 border-white'
                    : 'px-4 py-2 rounded-xl bg-slate-900 text-yellow-300 border-2 border-yellow-500/50 hover:bg-slate-800')
                : (activeTab === 'ASSIGNED_TASKS'
                    ? 'border-b-2 border-foreground text-foreground'
                    : 'border-b-2 border-transparent text-muted-foreground hover:text-foreground')
            }`}
          >
            <CheckCircle2 className={`w-4 h-4 ${sunlightMode ? (activeTab === 'ASSIGNED_TASKS' ? 'text-black' : 'text-yellow-400') : ''}`} />
            <span>{t("Tasks", language)} <span className="font-mono text-xs opacity-75">({assignedTasks.length})</span></span>
          </button>
          <button
            onClick={() => setActiveTab('SCORECARD')}
            className={`min-h-[44px] pb-3 text-sm font-medium transition-colors flex items-center gap-2 cursor-pointer ${
              sunlightMode
                ? (activeTab === 'SCORECARD'
                    ? 'px-4 py-2 rounded-xl bg-yellow-400 text-black shadow-lg font-black border-2 border-white'
                    : 'px-4 py-2 rounded-xl bg-slate-900 text-yellow-300 border-2 border-yellow-500/50 hover:bg-slate-800')
                : (activeTab === 'SCORECARD'
                    ? 'border-b-2 border-foreground text-foreground'
                    : 'border-b-2 border-transparent text-muted-foreground hover:text-foreground')
            }`}
          >
            <Trophy className={`w-4 h-4 ${sunlightMode ? (activeTab === 'SCORECARD' ? 'text-black' : 'text-yellow-400') : ''}`} />
            <span>{t("Scorecard", language)}</span>
          </button>
        </div>
      </header>

      {/* ASSIGNED TASKS TAB */}
      {activeTab === 'ASSIGNED_TASKS' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className={sunlightMode
              ? "bg-black border-4 border-yellow-400 rounded-xl p-5 flex items-center justify-between shadow-lg"
              : "bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 flex items-center justify-between"
            }>
              <div>
                <span className={`text-xs font-black uppercase ${sunlightMode ? 'text-yellow-300' : 'text-amber-600 dark:text-amber-400'}`}>{t("Pending / In Progress", language)}</span>
                <div className={`text-3xl font-black ${sunlightMode ? 'text-white' : 'text-foreground'}`}>{pendingCount} {t("Tasks", language)}</div>
              </div>
              <div className={sunlightMode
                ? "w-14 h-14 rounded-2xl bg-yellow-400 text-black border-2 border-black flex items-center justify-center font-black"
                : "w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center"
              }>
                <Clock className={sunlightMode ? "w-7 h-7 text-black" : "w-5 h-5"} />
              </div>
            </div>

            <div className={sunlightMode
              ? "bg-black border-4 border-emerald-400 rounded-xl p-5 flex items-center justify-between shadow-lg"
              : "bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 flex items-center justify-between"
            }>
              <div>
                <span className={`text-xs font-black uppercase ${sunlightMode ? 'text-emerald-300' : 'text-emerald-600 dark:text-emerald-400'}`}>{t("Tasks Completed", language)}</span>
                <div className={`text-3xl font-black ${sunlightMode ? 'text-emerald-300' : 'text-emerald-600 dark:text-emerald-400'}`}>{completedCount} {t("Tasks", language)}</div>
              </div>
              <div className={sunlightMode
                ? "w-14 h-14 rounded-2xl bg-emerald-400 text-black border-2 border-black flex items-center justify-center font-black"
                : "w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center"
              }>
                <CheckCircle2 className={sunlightMode ? "w-7 h-7 text-black" : "w-5 h-5"} />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className={`text-lg sm:text-xl font-black ${sunlightMode ? 'text-yellow-300' : 'text-foreground'}`}>
                  {t("Field Tasks Assigned to You", language)}
                </h3>
                <p className={`text-xs ${sunlightMode ? 'text-white font-bold' : 'text-muted-foreground'}`}>
                  {t("Filter tasks by SLA urgency, priority, or photo status", language)}
                </p>
              </div>
              <div className={`text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto ${sunlightMode ? 'text-yellow-300' : 'text-muted-foreground'}`}>
                <Filter className="w-3.5 h-3.5 text-amber-500" />
                <span>{t("Showing", language)} <strong>{filteredTasks.length}</strong> {t("of", language)} {assignedTasks.length} {t("tasks", language)}</span>
              </div>
            </div>

            {/* Pill-shaped Quick-Filter Buttons (Oversized touch targets in Sunlight Mode) */}
            <div className="overflow-x-auto no-scrollbar">
              <div className={`flex items-center gap-2.5 p-2.5 rounded-2xl shadow-xs min-w-max ${
                sunlightMode ? 'bg-black border-2 border-yellow-400' : 'bg-surface border border-surface-border'
              }`}>
                <button
                  type="button"
                  onClick={() => setQuickFilter('ALL')}
                  className={`min-h-[48px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-black transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                    quickFilter === 'ALL'
                      ? (sunlightMode ? 'bg-yellow-400 text-black border-2 border-white ring-4 ring-yellow-400/40 font-black' : 'bg-slate-900 text-white dark:bg-surface-hover dark:text-foreground shadow-sm ring-2 ring-slate-400')
                      : (sunlightMode ? 'bg-slate-900 text-yellow-300 border border-yellow-500/60 hover:bg-slate-800' : 'bg-surface-hover text-slate-700 dark:text-slate-200 border border-surface-border hover:bg-surface hover:text-foreground')
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  <span>{t("All Tasks", language)}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-black ${
                    quickFilter === 'ALL'
                      ? (sunlightMode ? 'bg-black text-yellow-300' : 'bg-surface/20 dark:bg-slate-900/20')
                      : (sunlightMode ? 'bg-yellow-400/20 text-yellow-300' : 'bg-surface-border text-slate-700 dark:text-slate-200')
                  }`}>
                    {assignedTasks.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setQuickFilter('DUE_SOON')}
                  className={`min-h-[48px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-black transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                    quickFilter === 'DUE_SOON'
                      ? (sunlightMode ? 'bg-yellow-400 text-black border-2 border-white ring-4 ring-yellow-400/40 font-black' : 'bg-amber-500 text-slate-950 shadow-sm ring-2 ring-amber-400 font-black')
                      : (sunlightMode ? 'bg-slate-900 text-yellow-300 border border-yellow-500/60 hover:bg-slate-800' : 'bg-surface-hover text-slate-700 dark:text-slate-200 border border-surface-border hover:bg-amber-500/10 hover:text-amber-700')
                  }`}
                >
                  <AlertTriangle className={`w-4 h-4 ${sunlightMode && quickFilter === 'DUE_SOON' ? 'text-black' : 'text-amber-500'}`} />
                  <span>{t("Due Soon", language)}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-black ${
                    quickFilter === 'DUE_SOON'
                      ? (sunlightMode ? 'bg-black text-yellow-300' : 'bg-foreground/20 text-foreground font-bold')
                      : (sunlightMode ? 'bg-yellow-400/20 text-yellow-300' : 'bg-amber-500/20 text-amber-800 dark:text-amber-300')
                  }`}>
                    {dueSoonCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setQuickFilter('HIGH_PRIORITY')}
                  className={`min-h-[48px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-black transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                    quickFilter === 'HIGH_PRIORITY'
                      ? (sunlightMode ? 'bg-rose-500 text-white border-2 border-white ring-4 ring-rose-500/40 font-black' : 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-400')
                      : (sunlightMode ? 'bg-slate-900 text-rose-300 border border-rose-500/60 hover:bg-slate-800' : 'bg-surface-hover text-slate-700 dark:text-slate-200 border border-surface-border hover:bg-rose-500/10 hover:text-rose-700')
                  }`}
                >
                  <Flame className={`w-4 h-4 ${sunlightMode && quickFilter === 'HIGH_PRIORITY' ? 'text-white' : 'text-rose-500'}`} />
                  <span>{t("High Priority", language)}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-black ${
                    quickFilter === 'HIGH_PRIORITY'
                      ? 'bg-black text-white'
                      : (sunlightMode ? 'bg-rose-500/20 text-rose-300' : 'bg-rose-500/20 text-rose-800 dark:text-rose-300')
                  }`}>
                    {highPriorityCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setQuickFilter('REQUIRES_PHOTO')}
                  className={`min-h-[48px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-black transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                    quickFilter === 'REQUIRES_PHOTO'
                      ? (sunlightMode ? 'bg-brand-500 text-white border-2 border-white ring-4 ring-brand-500/40 font-black' : 'bg-brand-600 text-white shadow-sm ring-2 ring-brand-400')
                      : (sunlightMode ? 'bg-slate-900 text-brand-300 border border-brand-500/60 hover:bg-slate-800' : 'bg-surface-hover text-slate-700 dark:text-slate-200 border border-surface-border hover:bg-brand-500/10 hover:text-brand-700')
                  }`}
                >
                  <ImageIcon className={`w-4 h-4 ${sunlightMode && quickFilter === 'REQUIRES_PHOTO' ? 'text-white' : 'text-brand-400'}`} />
                  <span>{t("Requires Photo", language)}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-black ${
                    quickFilter === 'REQUIRES_PHOTO'
                      ? 'bg-black text-white'
                      : (sunlightMode ? 'bg-brand-500/20 text-brand-300' : 'bg-brand-500/20 text-brand-800 dark:text-brand-300')
                  }`}>
                    {requiresPhotoCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setQuickFilter('PENDING')}
                  className={`min-h-[48px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-black transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                    quickFilter === 'PENDING'
                      ? (sunlightMode ? 'bg-brand-500 text-white border-2 border-white ring-4 ring-brand-500/40 font-black' : 'bg-brand-600 text-white shadow-sm ring-2 ring-brand-400')
                      : (sunlightMode ? 'bg-slate-900 text-brand-300 border border-brand-500/60 hover:bg-slate-800' : 'bg-surface-hover text-slate-700 dark:text-slate-200 border border-surface-border hover:bg-brand-500/10 hover:text-brand-700')
                  }`}
                >
                  <Clock className={`w-4 h-4 ${sunlightMode && quickFilter === 'PENDING' ? 'text-white' : 'text-brand-400'}`} />
                  <span>{t("Pending", language)}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-black ${
                    quickFilter === 'PENDING'
                      ? 'bg-black text-white'
                      : (sunlightMode ? 'bg-brand-500/20 text-brand-300' : 'bg-brand-500/20 text-brand-800 dark:text-brand-300')
                  }`}>
                    {pendingCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setQuickFilter('COMPLETED')}
                  className={`min-h-[48px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-black transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                    quickFilter === 'COMPLETED'
                      ? (sunlightMode ? 'bg-emerald-400 text-black border-2 border-white ring-4 ring-emerald-400/40 font-black' : 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-400')
                      : (sunlightMode ? 'bg-slate-900 text-emerald-300 border border-emerald-500/60 hover:bg-slate-800' : 'bg-surface-hover text-slate-700 dark:text-slate-200 border border-surface-border hover:bg-emerald-500/10 hover:text-emerald-700')
                  }`}
                >
                  <CheckCircle2 className={`w-4 h-4 ${sunlightMode && quickFilter === 'COMPLETED' ? 'text-black' : 'text-emerald-400'}`} />
                  <span>{t("Completed", language)}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-black ${
                    quickFilter === 'COMPLETED'
                      ? 'bg-black text-emerald-300'
                      : (sunlightMode ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300')
                  }`}>
                    {completedCount}
                  </span>
                </button>
              </div>
            </div>

            {/* Bulk Selection Bar & Controls (High-contrast oversized touch targets) */}
            {filteredTasks.length > 0 && (
              <div className={`flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl ${
                sunlightMode ? 'bg-black border-4 border-yellow-400 text-white' : 'bg-surface border border-surface-border'
              }`}>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleSelectAll}
                    className={`min-h-[48px] px-4 py-2 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-2 transition-all cursor-pointer ${
                      sunlightMode
                        ? 'bg-slate-900 border-2 border-yellow-400 text-yellow-300 hover:bg-slate-800'
                        : 'bg-surface-hover hover:bg-surface-border border border-surface-border text-foreground'
                    }`}
                  >
                    {selectedTaskIds.length === filteredTasks.length && filteredTasks.length > 0 ? (
                      <CheckSquare className="w-5 h-5 text-yellow-400" />
                    ) : (
                      <Square className="w-5 h-5 opacity-70" />
                    )}
                    <span>
                      {selectedTaskIds.length === filteredTasks.length && filteredTasks.length > 0
                        ? t("Deselect All", language)
                        : `${t("Select All", language)} (${filteredTasks.length})`}
                    </span>
                  </button>

                  {selectedTaskIds.length > 0 && (
                    <span className={`px-3 py-1.5 rounded-full font-black text-xs flex items-center gap-1.5 border-2 ${
                      sunlightMode
                        ? 'bg-yellow-400 text-black border-white'
                        : 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/30'
                    }`}>
                      <ListChecks className="w-4 h-4 text-black" />
                      {selectedTaskIds.length} {t("Selected", language)}
                    </span>
                  )}
                </div>

                {/* Bulk Actions Dropdown / Buttons */}
                {selectedTaskIds.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-xs font-black uppercase tracking-wider hidden md:inline ${sunlightMode ? 'text-yellow-300' : 'text-foreground/50'}`}>
                      {t("Bulk Actions", language)}:
                    </span>
                    
                    <button
                      type="button"
                      onClick={() => handleBulkStatusUpdate('IN_PROGRESS')}
                      className={`min-h-[48px] px-4 py-2 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-2 shadow-md transition-all cursor-pointer ${
                        sunlightMode
                          ? 'bg-brand-500 hover:bg-brand-400 text-white border-2 border-white'
                          : 'bg-brand-600 hover:bg-brand-700 text-white'
                      }`}
                    >
                      <Clock className="w-4 h-4" />
                      <span>{t("In Progress", language)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleBulkStatusUpdate('RESOLVED')}
                      className={`min-h-[48px] px-4 py-2 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-2 shadow-md transition-all cursor-pointer ${
                        sunlightMode
                          ? 'bg-emerald-400 hover:bg-emerald-300 text-black border-2 border-white'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{t("Mark Resolved", language)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleBulkStatusUpdate('PENDING')}
                      className={`min-h-[48px] px-4 py-2 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-2 shadow-md transition-all cursor-pointer ${
                        sunlightMode
                          ? 'bg-yellow-400 hover:bg-yellow-300 text-black border-2 border-white'
                          : 'bg-amber-600 hover:bg-amber-700 text-white'
                      }`}
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{t("Pending", language)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const selectedGrievances = grievances.filter(g => selectedTaskIds.includes(g.id));
                        if (selectedGrievances.length === 1) {
                          printGrievanceWorkOrder(selectedGrievances[0], userSession);
                        } else {
                          exportGrievancesToPDF(
                            selectedGrievances,
                            `Worker Assigned Queue - ${userSession.name}`,
                            `${selectedGrievances.length} Work Orders Export`
                          );
                        }
                      }}
                      className={`min-h-[48px] px-4 py-2 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-2 shadow-md transition-all cursor-pointer ${
                        sunlightMode
                          ? 'bg-white hover:bg-slate-200 text-black border-2 border-black'
                          : 'bg-brand-600 hover:bg-brand-700 text-white'
                      }`}
                      title="Print selected work orders as PDF"
                    >
                      <Printer className="w-4 h-4" />
                      <span>{t("Print Work Order", language)} ({selectedTaskIds.length})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedTaskIds([])}
                      className={`min-h-[48px] px-3.5 py-2 rounded-2xl font-bold text-xs transition-all cursor-pointer ${
                        sunlightMode
                          ? 'bg-slate-900 text-white border-2 border-slate-700 hover:bg-slate-800'
                          : 'bg-surface-hover hover:bg-surface-border text-foreground/70'
                      }`}
                    >
                      {t("Clear", language)}
                    </button>
                  </div>
                ) : (
                  <span className={`text-xs font-bold italic hidden sm:inline ${sunlightMode ? 'text-yellow-300' : 'text-foreground/50'}`}>
                    {t("Select tasks using checkboxes to apply 1-tap bulk field status updates", language)}
                  </span>
                )}
              </div>
            )}

            {/* Bulk Success Message Toast */}
            {bulkSuccessMsg && (
              <div className={`p-4 rounded-2xl text-xs font-black flex items-center justify-between shadow-md border-2 ${
                sunlightMode
                  ? 'bg-yellow-400 text-black border-white'
                  : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
              }`}>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>{bulkSuccessMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setBulkSuccessMsg(null)}
                  className="hover:opacity-80 font-black text-xs cursor-pointer underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {assignedTasks.length === 0 ? (
              <div className={`text-center py-12 rounded-xl p-8 ${
                sunlightMode ? 'bg-black border-4 border-yellow-400 text-white' : 'bg-surface border border-surface-border'
              }`}>
                <CheckCircle2 className="w-14 h-14 text-emerald-400 mx-auto mb-3" />
                <h4 className="font-black text-xl">{t("No Pending Tasks Assigned!", language)}</h4>
                <p className="text-sm font-bold opacity-80 max-w-sm mx-auto mt-1">
                  {t("You have completed all active field tasks in your queue for", language)} {userSession.wardJurisdiction || 'Ward K-West'}.
                </p>
              </div>
            ) : filteredTasks.length === 0 ? (
              <div className={`text-center py-12 rounded-xl p-8 ${
                sunlightMode ? 'bg-black border-4 border-yellow-400 text-white' : 'bg-surface border border-surface-border'
              }`}>
                <Filter className="w-12 h-12 text-yellow-400 mx-auto mb-3" />
                <h4 className="font-black text-lg">{t("No Tasks Match Filter", language)} "{quickFilter.replace('_', ' ')}"</h4>
                <p className="text-xs font-bold opacity-80 max-w-sm mx-auto mt-1 mb-4">
                  {t("There are no field duties matching this criteria in your current queue.", language)}
                </p>
                <button
                  type="button"
                  onClick={() => setQuickFilter('ALL')}
                  className={`min-h-[50px] px-6 py-3 rounded-2xl font-black text-sm transition-all cursor-pointer ${
                    sunlightMode
                      ? 'bg-yellow-400 text-black border-2 border-white hover:bg-yellow-300'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {t("Clear Quick Filters", language)} ({assignedTasks.length} {t("Total Tasks", language)})
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredTasks.map(task => {
                  const isSelected = selectedTaskIds.includes(task.id);
                  return (
                    <div 
                      key={task.id} 
                      className={`rounded-xl p-5 sm:p-6 shadow-md space-y-4 flex flex-col justify-between transition-all ${
                        sunlightMode
                          ? `bg-black text-white border-4 ${
                              isSelected
                                ? 'border-yellow-300 ring-4 ring-yellow-400/80 bg-yellow-400/10'
                                : 'border-yellow-400 hover:border-white'
                            }`
                          : `bg-surface border ${
                              isSelected 
                                ? 'border-amber-500 ring-2 ring-amber-400/50 bg-amber-500/5' 
                                : 'border-surface-border hover:border-amber-400/50'
                            }`
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleTaskSelection(task.id);
                              }}
                              className={`p-2 rounded-xl border-2 transition-all cursor-pointer flex items-center justify-center ${
                                isSelected
                                  ? (sunlightMode ? 'bg-yellow-400 border-white text-black' : 'bg-amber-500 border-amber-600 text-foreground shadow-xs')
                                  : (sunlightMode ? 'bg-slate-900 border-yellow-400/60 text-yellow-300 hover:border-yellow-400' : 'bg-surface-hover border-surface-border text-foreground/50 hover:text-amber-500 hover:border-amber-400')
                              }`}
                              title={isSelected ? 'Deselect task' : 'Select task for bulk action'}
                            >
                              {isSelected ? (
                                <CheckSquare className={`w-5 h-5 ${sunlightMode ? 'text-black' : 'text-foreground'}`} />
                              ) : (
                                <Square className="w-5 h-5" />
                              )}
                            </button>
                            <span className={`px-3 py-1.5 rounded-full font-mono font-black text-xs border-2 ${
                              sunlightMode
                                ? 'bg-slate-900 text-yellow-300 border-yellow-400'
                                : 'bg-brand-50 border-brand-200 text-brand-700 dark:text-brand-400'
                            }`}>
                              {task.id}
                            </span>
                            <PrintReportButton
                              grievance={task}
                              userSession={userSession}
                              variant="icon"
                              className={sunlightMode ? "scale-105 border-2 border-yellow-400/60 rounded-xl" : "scale-90"}
                            />
                          </div>

                          <span className={`px-3 py-1 rounded-full font-black text-xs border-2 ${
                            sunlightMode
                              ? (task.status === 'RESOLVED' ? 'bg-emerald-400 text-black border-white' :
                                 task.status === 'IN_PROGRESS' ? 'bg-brand-400 text-black border-white' :
                                 'bg-yellow-400 text-black border-white')
                              : (task.status === 'RESOLVED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                 task.status === 'IN_PROGRESS' ? 'bg-brand-50 text-brand-700 dark:text-brand-400 border-brand-200' :
                                 'bg-amber-50 text-amber-700 border-amber-200')
                          }`}>
                            {t(task.status.replace(/_/g, ' '), language)}
                          </span>
                        </div>

                      <h4 className={`text-lg sm:text-xl font-black ${sunlightMode ? 'text-yellow-300' : 'text-foreground'}`}>
                        {t(task.category, language)}
                      </h4>
                      <div className={`mt-1.5 ${sunlightMode ? 'text-white font-bold' : 'text-foreground/80'}`}>
                        <GrievanceLanguageView 
                          grievance={task} 
                          activeLang={language} 
                          truncateLength={180}
                        />
                      </div>

                      {/* Pill Badges on Task Card */}
                      <div className="flex flex-wrap gap-2 mt-3">
                        {(task.urgency === 'HIGH' || task.urgency === 'CRITICAL' || task.priority === 'HIGH' || task.priority === 'CRITICAL' || task.isEmergency) && (
                          <span className={`px-2.5 py-1 rounded-full text-xs font-black flex items-center gap-1 border-2 ${
                            sunlightMode
                              ? 'bg-rose-500 text-white border-white'
                              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30 text-[10px]'
                          }`}>
                            <Flame className="w-3.5 h-3.5" />
                            {task.isEmergency ? t("EMERGENCY", language) : `${t(task.urgency || task.priority, language)} ${t("PRIORITY", language)}`}
                          </span>
                        )}
                        {((task.sla?.remainingHours ?? 999) <= 24 || task.sla?.isBreached) && (
                          <span className={`px-2.5 py-1 rounded-full text-xs font-black flex items-center gap-1 border-2 ${
                            sunlightMode
                              ? 'bg-yellow-400 text-black border-white'
                              : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30 text-[10px]'
                          }`}>
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {task.sla?.isBreached ? t("SLA Breached", language) : `${t("Due Soon", language)} (${task.sla?.remainingHours ?? 12}h ${t("left", language)})`}
                          </span>
                        )}
                        {task.attachments && task.attachments.length > 0 && (
                          <span className={`px-2.5 py-1 rounded-full text-xs font-black flex items-center gap-1 border-2 ${
                            sunlightMode
                              ? 'bg-brand-400 text-black border-white'
                              : 'bg-brand-500/15 text-brand-700 dark:text-brand-300 border-brand-500/30 text-[10px]'
                          }`}>
                            <ImageIcon className="w-3.5 h-3.5" />
                            {task.attachments.length} {t("Citizen Photo", language)}{task.attachments.length > 1 ? 's' : ''}
                          </span>
                        )}
                        {task.location?.coordinates && (
                          <span className={`px-2.5 py-1 rounded-full text-xs font-black flex items-center gap-1 border-2 ${
                            sunlightMode
                              ? 'bg-emerald-400 text-black border-white'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[10px]'
                          }`}>
                            <Crosshair className="w-3.5 h-3.5" />
                            {t("GPS Verified Site", language)}
                          </span>
                        )}
                      </div>

                      <div className={`mt-3.5 p-3.5 rounded-2xl space-y-2 text-xs sm:text-sm ${
                        sunlightMode
                          ? 'bg-slate-950 border-2 border-yellow-400/80 text-white'
                          : 'bg-surface-hover border border-surface-border'
                      }`}>
                        <div className="flex items-center justify-between font-black">
                          <span className={sunlightMode ? "text-yellow-300" : "text-foreground/80"}>{t("Ward", language)} / {t("Zone", language)}:</span>
                          <span className={`font-mono ${sunlightMode ? 'text-white font-black' : 'text-brand-600 dark:text-brand-400'}`}>
                            {task.location?.ward || task.location?.pincode}
                          </span>
                        </div>
                        <div className="flex items-center justify-between font-black">
                          <span className={sunlightMode ? "text-yellow-300" : "text-foreground/80"}>{t("Department", language)}:</span>
                          <span className={sunlightMode ? 'text-white' : ''}>{t(task.assignedDepartment, language)}</span>
                        </div>
                        {task.location?.coordinates && (
                          <div className={`flex items-center justify-between pt-2 border-t ${
                            sunlightMode ? 'border-yellow-400/40' : 'border-surface-border'
                          }`}>
                            <span className={`text-xs font-mono flex items-center gap-1 ${
                              sunlightMode ? 'text-yellow-300 font-bold' : 'text-muted-foreground'
                            }`}>
                              <Navigation className="w-3.5 h-3.5 text-yellow-400" />
                              <span>{task.location.coordinates[0]}, {task.location.coordinates[1]}</span>
                            </span>
                            <a
                              href={`https://www.google.com/maps?q=${task.location.coordinates[0]},${task.location.coordinates[1]}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl font-black text-xs flex items-center gap-1.5 transition-all shadow-md ${
                                sunlightMode
                                  ? 'bg-brand-400 hover:bg-brand-300 text-black border-2 border-white'
                                  : 'bg-brand-500 hover:bg-brand-600 text-white'
                              }`}
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>{t("Open in Maps", language)}</span>
                            </a>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Oversized Field Worker Action Buttons (High-contrast touch targets) */}
                    <div className={`pt-4 border-t flex flex-col sm:flex-row items-stretch gap-2.5 ${
                      sunlightMode ? 'border-yellow-400/50' : 'border-surface-border'
                    }`}>
                      <button
                        onClick={() => setSelectedTask(task)}
                        className={`flex-1 min-h-[58px] sm:min-h-[52px] py-3.5 px-4 rounded-2xl font-black text-sm sm:text-base shadow-xl transition-all flex items-center justify-center gap-2.5 cursor-pointer active:scale-98 ${
                          sunlightMode
                            ? 'bg-yellow-400 hover:bg-yellow-300 text-black border-2 border-white ring-4 ring-yellow-400/40'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white ring-2 ring-emerald-400/20'
                        }`}
                      >
                        <Camera className="w-5 h-5 shrink-0" />
                        <span>{task.status === 'RESOLVED' ? `📸 ${t("Update Completion Proof", language)}` : `📸 ${t("Upload Field Proof", language)}`}</span>
                      </button>

                      <PrintReportButton
                        grievance={task}
                        userSession={userSession}
                        variant={sunlightMode ? "button" : "secondary"}
                        label={t("Print Work Order", language)}
                        className={sunlightMode
                          ? "min-h-[58px] sm:min-h-[52px] py-3.5 px-4 shrink-0 rounded-2xl font-black text-xs sm:text-sm bg-white hover:bg-slate-200 text-black border-2 border-black"
                          : "min-h-[50px] sm:min-h-[44px] py-3 px-3.5 shrink-0 rounded-2xl font-bold text-xs"
                        }
                      />
                    </div>
                  </div>
                );
              })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SCORECARD TAB */}
      {activeTab === 'SCORECARD' && (
        <div className="space-y-6">
          {/* Main Worker Scorecard Card */}
          <div className={sunlightMode
            ? "bg-black border-4 border-yellow-400 rounded-xl p-6 sm:p-8 shadow-lg space-y-6 text-white"
            : "bg-surface border border-surface-border rounded-xl p-6 sm:p-8 shadow-sm space-y-6"
          }>
            <div className={`flex flex-col sm:flex-row items-center justify-between gap-4 pb-6 border-b ${
              sunlightMode ? 'border-yellow-400/50' : 'border-surface-border'
            }`}>
              <div>
                <span className={`px-3 py-1 rounded-full text-xs font-bold font-mono border ${
                  sunlightMode
                    ? 'bg-yellow-400 text-black border-white font-black'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}>
                  Verified Worker ID: {userSession.id}
                </span>
                <h3 className={`text-2xl sm:text-3xl font-black mt-2 ${sunlightMode ? 'text-yellow-300' : 'text-foreground'}`}>
                  {userSession.name}
                </h3>
                <p className={`text-xs font-bold ${sunlightMode ? 'text-white' : 'text-foreground/60'}`}>
                  Department Worker • {userSession.department || 'Solid Waste Management'}
                </p>
                <div className="flex flex-wrap gap-3 text-xs font-mono font-medium mt-2">
                  <span>Email: <strong className={sunlightMode ? "text-yellow-300 font-bold" : "text-foreground"}>{maskEmail(userSession.email || userSession.phoneOrEmail)}</strong></span>
                  <span>•</span>
                  <span>Mobile: <strong className={sunlightMode ? "text-yellow-300 font-bold" : "text-foreground"}>{maskPhone(userSession.mobile || '+91 9820012345')}</strong></span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => setShowDetailsModal(true)}
                  className={`min-h-[48px] px-5 py-2.5 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg transition-all cursor-pointer ${
                    sunlightMode
                      ? 'bg-yellow-400 hover:bg-yellow-300 text-black border-2 border-white'
                      : 'bg-amber-500 hover:bg-amber-600 text-foreground'
                  }`}
                >
                  <Eye className="w-4 h-4" />
                  View Full Worker Details
                </button>

                <div className={`p-4 rounded-2xl text-center min-w-[120px] border-2 ${
                  sunlightMode
                    ? 'bg-slate-950 border-yellow-400 text-yellow-300'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}>
                  <span className="block text-[10px] font-black uppercase tracking-wider">Citizen Rating</span>
                  <span className="text-2xl font-black flex items-center justify-center gap-1 mt-0.5">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    4.9 / 5
                  </span>
                </div>

                <div className={`p-4 rounded-2xl text-center min-w-[120px] border-2 ${
                  sunlightMode
                    ? 'bg-slate-950 border-brand-400 text-brand-300'
                    : 'bg-brand-50 border-brand-200 text-brand-900'
                }`}>
                  <span className="block text-[10px] font-black uppercase tracking-wider">Department Rank</span>
                  <span className="text-2xl font-black mt-0.5">#1 Top Rank</span>
                </div>
              </div>
            </div>

            {/* Badges and Rewards Section */}
            <div>
              <h4 className={`font-black text-base sm:text-lg mb-3 flex items-center gap-2 ${
                sunlightMode ? 'text-yellow-300' : 'text-foreground'
              }`}>
                <Award className="w-5 h-5 text-amber-500" />
                Earned Monthly Recognition & Gifts
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className={`p-4 rounded-2xl space-y-1 border-2 ${
                  sunlightMode
                    ? 'bg-slate-950 border-yellow-400 text-white'
                    : 'bg-amber-500/10 border-amber-500/30'
                }`}>
                  <span className="text-3xl">🥇</span>
                  <h5 className={`font-black text-base ${sunlightMode ? 'text-yellow-300' : 'text-amber-900'}`}>Gold Performer Medal</h5>
                  <p className={`text-xs font-bold ${sunlightMode ? 'text-white' : 'text-amber-800/80'}`}>Awarded for 100% SLA compliance in Ward K-West</p>
                </div>

                <div className={`p-4 rounded-2xl space-y-1 border-2 ${
                  sunlightMode
                    ? 'bg-slate-950 border-emerald-400 text-white'
                    : 'bg-emerald-500/10 border-emerald-500/30'
                }`}>
                  <span className="text-3xl">🎁</span>
                  <h5 className={`font-black text-base ${sunlightMode ? 'text-emerald-300' : 'text-emerald-900'}`}>Rs. 5,000 Cash Voucher</h5>
                  <p className={`text-xs font-bold ${sunlightMode ? 'text-white' : 'text-emerald-800/80'}`}>BMC Monthly Top Worker Reward</p>
                </div>

                <div className={`p-4 rounded-2xl space-y-1 border-2 ${
                  sunlightMode
                    ? 'bg-slate-950 border-brand-400 text-white'
                    : 'bg-brand-500/10 border-brand-500/30'
                }`}>
                  <span className="text-3xl">🌟</span>
                  <h5 className={`font-black text-base ${sunlightMode ? 'text-brand-300' : 'text-brand-900'}`}>Citizen Favorite</h5>
                  <p className={`text-xs font-bold ${sunlightMode ? 'text-white' : 'text-brand-800/80'}`}>5-Star average ratings from citizen reviews</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RESOLUTION PROOF MODAL (Oversized touch inputs & high-contrast in Sunlight Mode) */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={sunlightMode
            ? "bg-black border-4 border-yellow-400 text-white rounded-xl max-w-lg w-full p-6 sm:p-8 shadow-lg space-y-5 max-h-[90vh] overflow-y-auto"
            : "bg-surface border border-surface-border rounded-xl max-w-lg w-full p-6 shadow-lg space-y-4 max-h-[90vh] overflow-y-auto"
          }>
            <div className="flex items-center justify-between">
              <h3 className={`text-lg sm:text-xl font-black flex items-center gap-2 ${
                sunlightMode ? 'text-yellow-300' : 'text-foreground'
              }`}>
                <Camera className={`w-6 h-6 ${sunlightMode ? 'text-yellow-400' : 'text-emerald-600'}`} />
                Upload Completion Proof
              </h3>
              <div className="flex items-center gap-2">
                <PrintReportButton
                  grievance={selectedTask}
                  userSession={userSession}
                  variant={sunlightMode ? "button" : "compact"}
                  label="Print PDF"
                />
                <button 
                  onClick={() => setSelectedTask(null)}
                  className={`font-black text-lg p-2 rounded-xl transition-all cursor-pointer ${
                    sunlightMode
                      ? 'bg-slate-900 text-white hover:bg-slate-800 border-2 border-yellow-400'
                      : 'text-foreground/60 hover:text-foreground hover:bg-surface-hover'
                  }`}
                >
                  ✕
                </button>
              </div>
            </div>

            <p className={`text-xs font-black ${sunlightMode ? 'text-white' : 'text-foreground/60'}`}>
              Ticket: <span className={sunlightMode ? 'text-yellow-300' : ''}>{selectedTask.category}</span> ({selectedTask.id})
            </p>

            {/* Multilingual Complaint Description in Worker's Language */}
            <div className={`p-3.5 rounded-2xl border ${
              sunlightMode 
                ? 'bg-slate-900 border-yellow-400/50 text-white' 
                : 'bg-surface-hover/70 border-surface-border text-foreground'
            }`}>
              <GrievanceLanguageView 
                grievance={selectedTask} 
                activeLang={language} 
              />
            </div>

            {submitSuccess && (
              <div className={`p-4 text-xs font-black rounded-2xl flex items-center gap-2.5 border-2 ${
                sunlightMode
                  ? 'bg-yellow-400 text-black border-white'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}>
                <CheckCircle2 className="w-5 h-5 text-black" />
                {submitSuccess}
              </div>
            )}

            <form onSubmit={handleTaskResolutionSubmit} className="space-y-4">
              <div>
                <label className={`block text-xs font-black uppercase mb-1.5 ${
                  sunlightMode ? 'text-yellow-300' : 'text-foreground/70'
                }`}>
                  Update Task Status
                </label>
                <select
                  value={resolutionStatus}
                  onChange={(e) => setResolutionStatus(e.target.value as any)}
                  className={`w-full min-h-[52px] p-3.5 rounded-2xl text-sm font-black outline-none transition-all ${
                    sunlightMode
                      ? 'bg-slate-950 border-2 border-yellow-400 text-yellow-300 focus:ring-4 focus:ring-yellow-400/50'
                      : 'bg-surface-hover border border-surface-border text-foreground focus:border-emerald-500'
                  }`}
                >
                  <option value="RESOLVED">RESOLVED (Task Completed & Inspected)</option>
                  <option value="IN_PROGRESS">IN_PROGRESS (Field Crew On Site)</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className={`block text-xs font-black uppercase ${
                    sunlightMode ? 'text-yellow-300' : 'text-foreground/70'
                  }`}>
                    Work Resolution Notes
                  </label>
                  <button
                    type="button"
                    onClick={toggleVoiceNotes}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-xs ${
                      isVoiceListening
                        ? 'bg-rose-500 text-white'
                        : sunlightMode
                        ? 'bg-slate-900 border border-yellow-400 text-yellow-300'
                        : 'bg-surface-hover hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-surface-border'
                    }`}
                  >
                    {isVoiceListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-emerald-500" />}
                    <span>{isVoiceListening ? 'Stop Mic' : '🎤 Dictate Notes'}</span>
                  </button>
                </div>
                <textarea
                  rows={3}
                  required
                  placeholder="Describe repair actions taken on site (or tap Dictate Notes to speak)..."
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  className={`w-full min-h-[90px] p-3.5 rounded-2xl text-sm font-bold outline-none transition-all ${
                    sunlightMode
                      ? 'bg-slate-950 border-2 border-yellow-400 text-white placeholder-slate-500 focus:ring-4 focus:ring-yellow-400/50'
                      : 'bg-surface-hover border border-surface-border text-foreground focus:border-emerald-500 font-medium'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-xs font-black uppercase mb-1.5 ${
                  sunlightMode ? 'text-yellow-300' : 'text-foreground/70'
                }`}>
                  Upload Photo / Video Proof (Camera / File)
                </label>
                <MediaUploader
                  attachments={proofAttachments}
                  onChange={setProofAttachments}
                  maxFiles={3}
                />
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedTask(null)}
                  className={`w-1/2 min-h-[58px] py-3.5 rounded-2xl font-black text-xs sm:text-sm transition-all cursor-pointer ${
                    sunlightMode
                      ? 'bg-slate-900 border-2 border-slate-700 text-white hover:bg-slate-800'
                      : 'border border-surface-border hover:bg-surface-hover'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`w-1/2 min-h-[58px] py-3.5 rounded-2xl font-black text-xs sm:text-sm shadow-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer active:scale-98 ${
                    sunlightMode
                      ? 'bg-yellow-400 hover:bg-yellow-300 text-black border-2 border-white ring-4 ring-yellow-400/50'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                >
                  {isSubmitting ? (
                    <>
                      <RotateCcw className="w-5 h-5 animate-spin" />
                      <span>Saving Proof...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-5 h-5" />
                      <span>Complete Task</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Worker Details Modal */}
      <WorkerDetailsModal
        worker={{
          id: userSession.id,
          username: userSession.username || userSession.id,
          fullName: userSession.name,
          email: userSession.email || userSession.phoneOrEmail || '',
          phone: userSession.mobile || '+91 9820012345',
          role: 'WORKER',
          department: userSession.department || 'Solid Waste Management',
          wardJurisdiction: userSession.wardJurisdiction || 'Ward K-West (Andheri West)',
          createdByRole: 'ADMIN',
          createdByUsername: 'system',
          isBlocked: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          workerScore: 95,
          averageRating: 4.9,
          completedTasksCount: 38,
          rewardBadges: ['🥇 Gold Performer', '🏆 Star Worker', '⚡ SLA Champion', '🌟 Citizen Favorite']
        }}
        isOpen={showDetailsModal}
        onClose={() => setShowDetailsModal(false)}
      />
    </div>
  );
};
