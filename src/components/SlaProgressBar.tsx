import React from 'react';
import {
  Clock,
  AlertTriangle,
  CheckCircle2,
  AlertOctagon,
  Flame
} from 'lucide-react';

export interface SlaProgressBarProps {
  allowedHours: number;
  remainingHours: number;
  isBreached?: boolean;
  status?: string;
  className?: string;
  showLabels?: boolean;
  showBadges?: boolean;
  compact?: boolean;
  sunlightMode?: boolean;
  createdAt?: string;
  trackingCode?: string;
}

export const SlaProgressBar: React.FC<SlaProgressBarProps> = ({
  allowedHours,
  remainingHours,
  isBreached = false,
  status,
  className = '',
  showLabels = true,
  showBadges = true,
  compact = false,
  sunlightMode = false
}) => {
  const isResolved = status === 'RESOLVED' || status === 'CLOSED';
  const effectiveBreached = !isResolved && (isBreached || remainingHours <= 0);
  const safeAllowed = Math.max(1, allowedHours || 24);
  const safeRemaining = isResolved ? 0 : remainingHours;

  const ratio = effectiveBreached ? 0 : Math.max(0, Math.min(1, safeRemaining / safeAllowed));
  const percentRemaining = Math.round(ratio * 100);
  const elapsedHours = Math.max(0, Math.round((safeAllowed - safeRemaining) * 10) / 10);
  const overdueHours = effectiveBreached ? Math.max(0.1, Math.round(Math.abs(safeRemaining) * 10) / 10) : 0;

  let barFillClass = 'bg-emerald-700 dark:bg-emerald-500';
  let statusTextClass = 'text-emerald-700 dark:text-emerald-400';
  let badgeIcon = CheckCircle2;
  let statusText = 'Within SLA';

  if (isResolved) {
    barFillClass = 'bg-emerald-700 dark:bg-emerald-500';
    statusTextClass = 'text-emerald-700 dark:text-emerald-400';
    badgeIcon = CheckCircle2;
    statusText = 'Resolved Within SLA';
  } else if (effectiveBreached) {
    barFillClass = 'bg-red-700 dark:bg-red-500';
    statusTextClass = 'text-red-700 dark:text-red-400';
    badgeIcon = AlertOctagon;
    statusText = `SLA Breached (${overdueHours}h overdue)`;
  } else if (ratio <= 0.25) {
    barFillClass = 'bg-red-600 dark:bg-red-500';
    statusTextClass = 'text-red-700 dark:text-red-400';
    badgeIcon = Flame;
    statusText = `Critical Risk (${safeRemaining}h left)`;
  } else if (ratio <= 0.50) {
    barFillClass = 'bg-amber-600 dark:bg-amber-500';
    statusTextClass = 'text-amber-700 dark:text-amber-400';
    badgeIcon = AlertTriangle;
    statusText = `Moderate Risk (${safeRemaining}h left)`;
  } else if (ratio <= 0.75) {
    barFillClass = 'bg-brand-600 dark:bg-brand-400';
    statusTextClass = 'text-brand-600 dark:text-brand-400';
    badgeIcon = Clock;
    statusText = `In Progress (${safeRemaining}h left)`;
  }

  const BadgeIcon = badgeIcon;

  if (compact) {
    return (
      <div className={`space-y-1.5 ${className}`}>
        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums font-semibold">
          <span className="flex items-center gap-1 text-muted-foreground">
            <Clock className="w-3 h-3" />
            {isResolved ? 'Resolved' : effectiveBreached ? 'Breached' : `${safeRemaining}h / ${safeAllowed}h`}
          </span>
          <span className={`font-bold ${effectiveBreached ? 'text-red-700 dark:text-red-400' : ratio <= 0.25 ? 'text-red-600 dark:text-red-400' : 'text-foreground'}`}>
            {effectiveBreached ? `-${overdueHours}h` : `${percentRemaining}%`}
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-surface-hover overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${barFillClass}`}
            style={{ width: `${effectiveBreached ? 100 : percentRemaining}%` }}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`p-4 rounded-xl border transition-colors ${
        effectiveBreached
          ? 'bg-red-50/70 dark:bg-red-950/20 border-red-200 dark:border-red-900/50'
          : ratio <= 0.25
          ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50'
          : sunlightMode
          ? 'bg-slate-950 border-amber-400 text-white'
          : 'bg-surface border-surface-border'
      } ${className}`}
    >
      {showBadges && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-surface-hover text-foreground">
              <BadgeIcon className={`w-4 h-4 ${statusTextClass}`} />
            </div>
            <div>
              <span className="text-[11px] font-medium text-muted-foreground block">
                SLA Compliance Clock
              </span>
              <span className="text-xs font-semibold text-foreground font-mono tabular-nums">
                {safeAllowed}-Hour Statutory Target
              </span>
            </div>
          </div>

          <span className={`text-xs font-semibold flex items-center gap-1.5 font-mono tabular-nums ${statusTextClass}`}>
            <BadgeIcon className="w-3.5 h-3.5" />
            <span>{statusText}</span>
          </span>
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-mono tabular-nums">
          <span className="text-muted-foreground flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>
              {isResolved
                ? 'Case Closed'
                : effectiveBreached
                ? `Breached by ${overdueHours} hours`
                : `${safeRemaining}h remaining (${elapsedHours}h elapsed)`}
            </span>
          </span>
          <span className={`font-semibold text-xs ${statusTextClass}`}>
            {effectiveBreached ? '0% Time Left' : `${percentRemaining}% Remaining`}
          </span>
        </div>

        <div className="relative w-full h-2.5 rounded-full bg-surface-hover overflow-hidden">
          <div className="absolute top-0 bottom-0 left-1/4 w-px bg-surface-border z-10" title="25% Deadline" />
          <div className="absolute top-0 bottom-0 left-2/4 w-px bg-surface-border z-10" title="50% Deadline" />
          <div className="absolute top-0 bottom-0 left-3/4 w-px bg-surface-border z-10" title="75% Deadline" />

          <div
            className={`h-full rounded-full transition-all duration-300 ${barFillClass}`}
            style={{ width: `${effectiveBreached ? 100 : percentRemaining}%` }}
          />
        </div>

        {showLabels && (
          <div className="flex items-center justify-between text-[11px] text-muted-foreground font-mono tabular-nums pt-0.5">
            <span>0h Deadline</span>
            <span>50% Marker</span>
            <span>{safeAllowed}h Target</span>
          </div>
        )}
      </div>

      {(effectiveBreached || ratio <= 0.25) && !isResolved && (
        <div className="mt-3 p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs text-red-800 dark:text-red-300 flex items-start gap-2">
          <AlertOctagon className="w-4 h-4 shrink-0 text-red-700 dark:text-red-400 mt-0.5" />
          <div className="leading-snug">
            <strong className="block font-semibold">
              {effectiveBreached ? 'Immediate Escalation Required' : 'Critical Breach Risk (<25% Time Left)'}
            </strong>
            <span>
              {effectiveBreached
                ? 'This grievance has exceeded statutory SLA limits. Priority dispatch and supervisor sign-off are required.'
                : 'Field team should be deployed promptly to prevent an SLA violation.'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
