import React from 'react';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  shimmer?: boolean;
}

export const Skeleton = React.forwardRef<HTMLDivElement, SkeletonProps>(
  ({ className = '', shimmer = true, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={`rounded-xl ${shimmer ? 'animate-shimmer' : 'animate-pulse bg-slate-200 dark:bg-slate-800'} ${className}`}
        {...props}
      />
    );
  }
);
Skeleton.displayName = 'StitchSkeleton';

/**
 * Specialized Skeleton Loaders for Dashboard Widget Components
 */
export const WidgetSkeletonRadar: React.FC = () => (
  <div className="space-y-3 p-1">
    <div className="flex items-center justify-between pb-2">
      <Skeleton className="w-36 h-4" />
      <Skeleton className="w-20 h-4" />
    </div>
    <div className="space-y-2.5">
      {[1, 2, 3].map((i) => (
        <div key={i} className="p-3 rounded-2xl border border-surface-border bg-surface/50 flex items-center justify-between gap-3">
          <div className="space-y-1.5 flex-1">
            <div className="flex gap-2">
              <Skeleton className="w-20 h-3" />
              <Skeleton className="w-16 h-3" />
            </div>
            <Skeleton className="w-48 h-3" />
          </div>
          <div className="space-y-1 text-right">
            <Skeleton className="w-16 h-3 ml-auto" />
            <Skeleton className="w-12 h-2.5 ml-auto" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const WidgetSkeletonMetrics: React.FC = () => (
  <div className="space-y-3 p-1">
    <div className="grid grid-cols-2 gap-2.5">
      <div className="p-3 rounded-2xl border border-surface-border bg-surface/50 space-y-2">
        <Skeleton className="w-20 h-3" />
        <Skeleton className="w-14 h-7" />
        <Skeleton className="w-24 h-2.5" />
      </div>
      <div className="p-3 rounded-2xl border border-surface-border bg-surface/50 space-y-2">
        <Skeleton className="w-24 h-3" />
        <Skeleton className="w-14 h-7" />
        <Skeleton className="w-20 h-2.5" />
      </div>
    </div>
    <div className="p-3 rounded-2xl border border-surface-border bg-surface/50 flex items-center justify-between">
      <Skeleton className="w-32 h-3" />
      <Skeleton className="w-16 h-3" />
    </div>
  </div>
);

export const WidgetSkeletonBars: React.FC = () => (
  <div className="space-y-3 p-1">
    {[1, 2, 3, 4].map((i) => (
      <div key={i} className="space-y-1.5">
        <div className="flex justify-between items-center">
          <Skeleton className="w-28 h-3" />
          <Skeleton className="w-12 h-3" />
        </div>
        <Skeleton className="w-full h-2 rounded-full" />
      </div>
    ))}
  </div>
);

export const WidgetSkeletonChart: React.FC = () => (
  <div className="space-y-4 p-1">
    <div className="flex justify-between items-center">
      <Skeleton className="w-36 h-4" />
      <Skeleton className="w-20 h-4" />
    </div>
    <div className="h-28 flex items-end justify-between gap-1.5 pt-4">
      {[40, 65, 30, 85, 50, 95, 70, 60, 80, 45, 90, 75].map((h, idx) => (
        <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
          <Skeleton className="w-full rounded-t-md" style={{ height: `${h}%` }} />
          <Skeleton className="w-4 h-2" />
        </div>
      ))}
    </div>
  </div>
);
