import React, { ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { isDynamicImportError } from '../lib/lazyWithRetry';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  incidentId: string | null;
}

const ERROR_BOUNDARY_RELOAD_KEY = 'samadhanpoint_eb_chunk_reload_at';

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      incidentId: null,
    };
  }

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const incidentId = `REF-${Math.floor(100000 + Math.random() * 900000)}`;
    this.setState({ errorInfo, incidentId });

    // Auto-recover seamlessly if a stale chunk or dev-server restart interrupted a dynamic import
    if (isDynamicImportError(error) && typeof window !== 'undefined') {
      try {
        const lastReload = Number(sessionStorage.getItem(ERROR_BOUNDARY_RELOAD_KEY) || '0');
        const now = Date.now();
        if (!lastReload || now - lastReload > 15_000) {
          sessionStorage.setItem(ERROR_BOUNDARY_RELOAD_KEY, String(now));
          window.location.reload();
          return;
        }
      } catch {
        // ignore storage errors
      }
    }

    console.error(`[SamadhanPoint] Unhandled UI error (${incidentId}):`, error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetSession = () => {
    try {
      localStorage.removeItem('nagrik_mitra_user_session');
      localStorage.removeItem('mangaud_user_session');
      sessionStorage.removeItem('NAGRIK_MITRA_JWT_SESSION');
      sessionStorage.removeItem('MANGAUD_JWT_SESSION');
    } catch {
      // ignore
    }
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4 font-sans">
          <div className="max-w-md w-full bg-surface border border-surface-border rounded-2xl p-6 sm:p-8 shadow-xl space-y-5">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-lg font-bold text-foreground">
                  Something went wrong
                </h1>
                <p className="text-xs text-muted-foreground mt-0.5">
                  This page ran into a temporary loading issue.
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Reload the page to pick up right where you left off. Your saved drafts and account stay safe.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleReload}
                className="py-2.5 px-4 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Reload Page</span>
              </button>

              <button
                type="button"
                onClick={this.handleResetSession}
                className="py-2.5 px-4 bg-surface-hover hover:bg-surface text-foreground border border-surface-border rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4 text-muted-foreground" />
                <span>Back to Home</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
