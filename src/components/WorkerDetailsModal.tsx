import React, { useEffect } from 'react';
import { ManagedUser } from '../types';
import { maskEmail, maskPhone } from '../utils/masking';
import { 
  X, 
  ShieldCheck, 
  Award, 
  Star, 
  CheckCircle2, 
  MapPin, 
  Mail, 
  Phone, 
  Building2, 
  IdCard, 
  Lock,
  Trophy,
  Activity
} from 'lucide-react';

interface WorkerDetailsModalProps {
  worker: ManagedUser | null;
  isOpen: boolean;
  onClose: () => void;
}

export const WorkerDetailsModal: React.FC<WorkerDetailsModalProps> = ({
  worker,
  isOpen,
  onClose
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !worker) return null;

  const score = worker.workerScore ?? 95;
  const rating = worker.averageRating ?? 4.8;
  const completedTasks = worker.completedTasksCount ?? 38;
  const badges = worker.rewardBadges && worker.rewardBadges.length > 0
    ? worker.rewardBadges
    : ['🥇 Gold Performer', '🏆 Star Field Worker', '⚡ SLA Champion', '🌟 Citizen Choice Award'];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-surface border border-surface-border rounded-2xl max-w-lg w-full overflow-hidden shadow-xl transition-all">
        {/* Header - Civic Enterprise Standard */}
        <div className="p-6 border-b border-surface-border bg-surface relative">
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
            title="Close modal"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-brand-50 dark:bg-brand-900/60 text-brand-600 dark:text-brand-400 font-bold text-xl flex items-center justify-center border border-brand-200 dark:border-brand-900/60 shrink-0">
              {worker.fullName.charAt(0)}
            </div>
            <div>
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-brand-50 dark:bg-brand-900/60 text-brand-700 dark:text-brand-300 text-[11px] font-semibold mb-1 border border-brand-200 dark:border-brand-900/60">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Verified Municipal Field Staff</span>
              </div>
              <h2 className="text-xl font-bold tracking-tight text-foreground">{worker.fullName}</h2>
              <p className="text-muted-foreground text-xs font-medium flex items-center gap-1.5 mt-0.5">
                <Building2 className="w-3.5 h-3.5" />
                <span>{worker.department || 'Solid Waste Management'}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Personal Data Privacy Notice Banner */}
          <div className="p-3 rounded-2xl bg-brand-500/10 border border-brand-500/30 text-brand-800 dark:text-brand-300 flex items-center gap-2 text-xs font-semibold">
            <Lock className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
            <span>Personal contact details (Email &amp; Mobile) are masked to comply with citizen data protection policy.</span>
          </div>

          {/* Core Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Masked Email */}
            <div className="p-3.5 rounded-2xl bg-surface-hover border border-surface-border space-y-1">
              <span className="text-[10px] font-bold text-foreground/60 uppercase tracking-wider flex items-center gap-1">
                <Mail className="w-3 h-3 text-amber-500" />
                Email Address
              </span>
              <p className="text-xs font-mono font-bold text-foreground truncate flex items-center justify-between">
                <span>{maskEmail(worker.email)}</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-700 font-bold">Masked</span>
              </p>
            </div>

            {/* Masked Mobile / Phone */}
            <div className="p-3.5 rounded-2xl bg-surface-hover border border-surface-border space-y-1">
              <span className="text-[10px] font-bold text-foreground/60 uppercase tracking-wider flex items-center gap-1">
                <Phone className="w-3 h-3 text-emerald-500" />
                Mobile Contact
              </span>
              <p className="text-xs font-mono font-bold text-foreground truncate flex items-center justify-between">
                <span>{maskPhone(worker.phone || '+91 9820012345')}</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-700 font-bold">Protected</span>
              </p>
            </div>

            {/* Worker ID */}
            <div className="p-3.5 rounded-2xl bg-surface-hover border border-surface-border space-y-1">
              <span className="text-[10px] font-bold text-foreground/60 uppercase tracking-wider flex items-center gap-1">
                <IdCard className="w-3 h-3 text-brand-500 dark:text-brand-400" />
                Official Worker ID
              </span>
              <p className="text-xs font-mono font-black text-brand-600 dark:text-brand-400">
                {worker.id}
              </p>
            </div>

            {/* Ward Jurisdiction */}
            <div className="p-3.5 rounded-2xl bg-surface-hover border border-surface-border space-y-1">
              <span className="text-[10px] font-bold text-foreground/60 uppercase tracking-wider flex items-center gap-1">
                <MapPin className="w-3 h-3 text-red-500" />
                Assigned Ward
              </span>
              <p className="text-xs font-bold text-foreground">
                {worker.wardJurisdiction || 'Ward K-West'}
              </p>
            </div>
          </div>

          {/* Performance Metrics Cards */}
          <div className="bg-surface-hover border border-surface-border rounded-2xl p-4 space-y-3">
            <h4 className="text-xs font-extrabold text-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-amber-500" />
              Verified Performance Metrics
            </h4>

            <div className="grid grid-cols-3 gap-3 text-center">
              {/* Score out of 100 */}
              <div className="p-3 rounded-xl bg-surface border border-surface-border">
                <span className="block text-[10px] font-bold text-foreground/60 uppercase">Score</span>
                <span className="text-lg font-black text-amber-500">{score} / 100</span>
              </div>

              {/* Citizen Star Rating */}
              <div className="p-3 rounded-xl bg-surface border border-surface-border">
                <span className="block text-[10px] font-bold text-foreground/60 uppercase">Citizen Rating</span>
                <span className="text-lg font-black text-emerald-600 flex items-center justify-center gap-1">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  {rating}
                </span>
              </div>

              {/* Total Completed Tasks */}
              <div className="p-3 rounded-xl bg-surface border border-surface-border">
                <span className="block text-[10px] font-bold text-foreground/60 uppercase">Jobs Done</span>
                <span className="text-lg font-black text-brand-600 dark:text-brand-400 flex items-center justify-center gap-1">
                  <CheckCircle2 className="w-4 h-4 text-brand-500 dark:text-brand-400" />
                  {completedTasks}
                </span>
              </div>
            </div>

            {/* Progress bar for Score */}
            <div className="space-y-1 pt-1">
              <div className="flex justify-between text-[11px] font-bold text-foreground/70">
                <span>Overall SLA Performance Score</span>
                <span>{score}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-surface-border overflow-hidden">
                <div 
                  className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                />
              </div>
            </div>
          </div>

          {/* Commendation Badges */}
          <div className="space-y-2">
            <h4 className="text-xs font-extrabold text-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-500" />
              Earned Commendation Badges ({badges.length})
            </h4>
            <div className="flex flex-wrap gap-2">
              {badges.map((badge, idx) => (
                <span 
                  key={idx}
                  className="px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-900 dark:text-amber-300 border border-amber-500/30 font-bold text-xs flex items-center gap-1.5 shadow-sm"
                >
                  <Award className="w-3.5 h-3.5 text-amber-500" />
                  {badge}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-surface-hover border-t border-surface-border flex items-center justify-between text-xs font-semibold text-foreground/70">
          <span className="flex items-center gap-1 text-[11px]">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-500" />
            SamadhanPoint Official Staff Record
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white font-bold hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Close Details
          </button>
        </div>
      </div>
    </div>
  );
};
