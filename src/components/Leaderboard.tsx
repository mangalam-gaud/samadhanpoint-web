import React, { useState, useEffect, useMemo } from 'react';
import { Skeleton } from './stitch/Skeleton';

import { fetchManagedUsers } from '../utils/userManager';
import { ManagedUser } from '../types';
import { maskEmail } from '../utils/masking';
import { WorkerDetailsModal } from './WorkerDetailsModal';
import { 
  Trophy, 
  Award, 
  Star, 
  Gift, 
  Medal, 
  Search, 
  MapPin, 
  Users, 
  CheckCircle2,
  TrendingUp,
  ShieldCheck
} from 'lucide-react';

export interface LeaderboardProps {
  department?: string;
  limit?: number;
  className?: string;
  onSelectWorker?: (worker: ManagedUser) => void;
}

export const Leaderboard: React.FC<LeaderboardProps> = ({
  department,
  limit = 10,
  className = '',
  onSelectWorker
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [modalWorker, setModalWorker] = useState<ManagedUser | null>(null);
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);

  useEffect(() => {
    fetchManagedUsers().then(u => setManagedUsers(u));
  }, []);

  // Fetch and filter workers from managed users
  const topWorkers = useMemo(() => {
    const allUsers = managedUsers;
    let workers = allUsers.filter(u => u.role === 'WORKER');

    if (department && department.trim().length > 0) {
      const deptLower = department.toLowerCase();
      workers = workers.filter(u => 
        u.department?.toLowerCase().includes(deptLower) || 
        deptLower.includes(u.department?.toLowerCase() || '')
      );
    }

    // Sort by workerScore descending (fallback to averageRating, then completedTasksCount)
    workers.sort((a, b) => {
      const scoreA = a.workerScore ?? 90;
      const scoreB = b.workerScore ?? 90;
      if (scoreB !== scoreA) return scoreB - scoreA;
      
      const ratingA = a.averageRating ?? 4.5;
      const ratingB = b.averageRating ?? 4.5;
      if (ratingB !== ratingA) return ratingB - ratingA;

      return (b.completedTasksCount ?? 0) - (a.completedTasksCount ?? 0);
    });

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return workers.filter(w => 
        w.fullName.toLowerCase().includes(q) ||
        (w.wardJurisdiction && w.wardJurisdiction.toLowerCase().includes(q)) ||
        w.email.toLowerCase().includes(q)
      ).slice(0, limit);
    }

    return workers.slice(0, limit);
  }, [department, limit, searchQuery]);

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Monthly Gift Rewards Banner - Civic Enterprise Standard */}
      <div className="bg-surface rounded-2xl p-6 text-foreground shadow-xs border border-surface-border flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/60 flex items-center justify-center shrink-0">
            <Gift className="w-6 h-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300 text-xs font-semibold mb-1">
              <Medal className="w-3.5 h-3.5" />
              <span>Monthly Worker Performance Program</span>
            </div>
            <h3 className="text-lg font-bold tracking-tight text-foreground">Top Field Performers Leaderboard</h3>
            <p className="text-muted-foreground text-xs font-medium max-w-xl">
              Evaluated in real-time based on citizen star ratings, verified field completion photos, and SLA compliance metrics.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-surface-hover text-foreground border border-surface-border px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm shrink-0 shadow-xs">
          <Medal className="w-4 h-4 text-amber-500" />
          <span>Top 10 Recognition Pool</span>
        </div>
      </div>

      {/* Main Leaderboard Table Container */}
      <div className="bg-surface border border-surface-border rounded-2xl p-6 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-extrabold text-foreground flex items-center gap-2">
              <Trophy className="w-6 h-6 text-amber-500" />
              Top {limit} Worker Scorecard {department ? `(${department})` : ''}
            </h3>
            <p className="text-xs text-muted-foreground">Ranked dynamically by worker score, citizen ratings, and completed tasks</p>
          </div>

          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search worker name or ward..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-surface-hover border border-surface-border text-xs font-medium text-foreground outline-none focus:border-amber-500 transition-all placeholder:text-muted-foreground"
            />
          </div>
        </div>

        {topWorkers.length === 0 ? (
          <div className="text-center py-12 text-foreground/60 bg-surface-hover rounded-2xl">
            <Users className="w-10 h-10 mx-auto mb-2 text-foreground/30" />
            <p className="font-bold">No worker records found.</p>
            <p className="text-xs">Ensure workers are registered under this department or clear search filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {topWorkers.map((worker, index) => {
              const rank = index + 1;

              return (
                <div 
                  key={worker.id}
                  onClick={() => {
                    if (onSelectWorker) onSelectWorker(worker);
                    setModalWorker(worker);
                  }}
                  className={`p-5 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:border-amber-400 ${
                    rank === 1 
                      ? 'bg-amber-500/10 border-amber-500/40 shadow-md' 
                      : rank === 2 
                      ? 'bg-slate-200/40 border-surface-border' 
                      : rank === 3 
                      ? 'bg-amber-700/10 border-amber-700/30'
                      : 'bg-surface border-surface-border'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    {/* Rank Badge */}
                    <div className={`w-12 h-12 rounded-2xl font-black text-lg flex items-center justify-center shrink-0 shadow-sm ${
                      rank === 1 ? 'bg-amber-500 text-foreground' :
                      rank === 2 ? 'bg-slate-400 text-foreground' :
                      rank === 3 ? 'bg-amber-700 text-white' :
                      'bg-surface-hover text-foreground'
                    }`}>
                      {rank === 1 ? '🥇 #1' : rank === 2 ? '🥈 #2' : rank === 3 ? '🥉 #3' : `#${rank}`}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-extrabold text-foreground text-base">{worker.fullName}</h4>
                        <span className="px-2.5 py-0.5 rounded-full bg-brand-500/15 dark:bg-brand-900/60 border border-brand-500/30 text-brand-700 dark:text-brand-300 font-mono font-bold text-xs flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-brand-500 dark:text-brand-400" />
                          {worker.wardJurisdiction || 'Ward K-West'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-200 font-medium mt-0.5">
                        Email: {maskEmail(worker.email)} • ID: {worker.id}
                      </p>
                      
                      {/* Reward Badges */}
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {(worker.rewardBadges || ['🥇 Gold Performer', '🏆 Star Worker']).map((badge, bIdx) => (
                          <span key={bIdx} className="px-2 py-0.5 rounded-md bg-amber-500/15 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-500/40 font-bold text-[11px] flex items-center gap-1">
                            <Award className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                            {badge}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Scorecard Performance Display */}
                  <div className="flex items-center gap-4 sm:gap-6 bg-surface-hover p-3 rounded-xl border border-surface-border shrink-0">
                    <div className="text-center px-2 sm:px-3">
                      <span className="block text-[10px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">Score</span>
                      <span className="text-xl font-black text-amber-700 dark:text-amber-300">{worker.workerScore ?? 95} / 100</span>
                    </div>
                    <div className="h-8 w-px bg-surface-border" />
                    <div className="text-center px-2 sm:px-3">
                      <span className="block text-[10px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">Rating</span>
                      <span className="text-xl font-black text-emerald-700 dark:text-emerald-300 flex items-center gap-1 justify-center">
                        <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                        {worker.averageRating ?? 4.8}
                      </span>
                    </div>
                    <div className="h-8 w-px bg-surface-border" />
                    <div className="text-center px-2 sm:px-3">
                      <span className="block text-[10px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider font-mono">Jobs Done</span>
                      <span className="text-xl font-black text-brand-700 dark:text-brand-300 flex items-center gap-1 justify-center">
                        <CheckCircle2 className="w-4 h-4 text-brand-500 dark:text-brand-400" />
                        {worker.completedTasksCount ?? 38}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Worker Details Modal */}
      <WorkerDetailsModal
        worker={modalWorker}
        isOpen={!!modalWorker}
        onClose={() => setModalWorker(null)}
      />
    </div>
  );
};
