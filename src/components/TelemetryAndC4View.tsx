import React, { useState, useEffect } from 'react';
import { Terminal, Code2, Server, Cpu, Database, RefreshCw, CheckCircle2 } from 'lucide-react';
import { UserSession } from '../types';

interface TelemetryAndC4ViewProps {
  userSession?: UserSession | null;
}

interface HealthSnapshot {
  status: string;
  version: string;
  uptimeSeconds: number;
  totalRequests: number;
  avgLatencyMs: number;
  memoryUsageMb: number;
}

export const TelemetryAndC4View: React.FC<TelemetryAndC4ViewProps> = () => {
  const [activeTab, setActiveTab] = useState<'C4' | 'OPENAPI' | 'STATUS'>('C4');
  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [dbMode, setDbMode] = useState<string>('Checking...');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadHealth = async () => {
    setIsRefreshing(true);
    try {
      const [hRes, dbRes] = await Promise.all([
        fetch('/api/health'),
        fetch('/api/health/db'),
      ]);
      if (hRes.ok) {
        setHealth(await hRes.json());
      }
      if (dbRes.ok) {
        const dbData = await dbRes.json();
        setDbMode(dbData?.mode || dbData?.status || 'Connected');
      }
    } catch {
      setDbMode('Unavailable');
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'STATUS' && !health) {
      loadHealth();
    }
  }, [activeTab]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Header */}
      <div className="bg-surface text-foreground rounded-2xl p-6 md:p-8 border border-surface-border shadow-xs space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-600 flex items-center justify-center text-white font-bold text-sm tracking-wider font-mono shadow-xs shrink-0">
            SP
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-brand-600 dark:text-brand-400">
            <Terminal className="w-3.5 h-3.5" />
            <span>Platform Architecture & Service Contracts</span>
          </div>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          System Architecture (C4), OpenAPI Contracts & Live Status
        </h1>
        <p className="text-xs text-muted-foreground leading-relaxed max-w-3xl">
          Overview of SamadhanPoint&apos;s modular civic architecture, REST API contracts, and live runtime health metrics.
        </p>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex space-x-2 border-b border-surface-border text-xs font-bold">
        <button
          onClick={() => setActiveTab('C4')}
          className={`pb-3 px-3 transition-colors border-b-2 cursor-pointer ${
            activeTab === 'C4' ? 'border-yellow-600 text-yellow-600' : 'border-transparent text-foreground/60 hover:text-foreground/90'
          }`}
        >
          C4 Component Architecture
        </button>

        <button
          onClick={() => setActiveTab('OPENAPI')}
          className={`pb-3 px-3 transition-colors border-b-2 cursor-pointer ${
            activeTab === 'OPENAPI' ? 'border-yellow-600 text-yellow-600' : 'border-transparent text-foreground/60 hover:text-foreground/90'
          }`}
        >
          OpenAPI / REST Contracts
        </button>

        <button
          onClick={() => setActiveTab('STATUS')}
          className={`pb-3 px-3 transition-colors border-b-2 cursor-pointer ${
            activeTab === 'STATUS' ? 'border-yellow-600 text-yellow-600' : 'border-transparent text-foreground/60 hover:text-foreground/90'
          }`}
        >
          Live Service Status
        </button>
      </div>

      {/* Tab 1: C4 Architecture Diagram */}
      {activeTab === 'C4' && (
        <div className="bg-surface rounded-2xl p-6 border border-surface-border/80 shadow-sm space-y-6">
          <div className="border-b border-surface-border pb-3">
            <h3 className="font-bold text-foreground text-sm">C4 Container & Component Overview</h3>
            <p className="text-xs text-foreground/60 mt-0.5">
              High-level component interaction model for the SamadhanPoint 24-Ward Civic Grievance Platform.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-medium">
            <div className="p-4 rounded-xl bg-surface text-foreground border border-surface-border space-y-2">
              <div className="flex items-center gap-2 font-bold text-yellow-600">
                <Code2 className="w-4 h-4" /> 1. Multilingual PWA Client
              </div>
              <p className="text-foreground/80 text-[11px]">
                React 19 + Tailwind v4 SPA with English, Hindi, Marathi, and Bhojpuri UI, interactive Leaflet minimap, and offline queue sync.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-surface text-foreground border border-surface-border space-y-2">
              <div className="flex items-center gap-2 font-bold text-brand-400">
                <Server className="w-4 h-4" /> 2. Express API Gateway
              </div>
              <p className="text-foreground/80 text-[11px]">
                Node.js REST & WebSocket server handling JWT sessions, CSRF verification, 8-tier RBAC, rate limiting, and audit logging.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-surface text-foreground border border-surface-border space-y-2">
              <div className="flex items-center gap-2 font-bold text-yellow-600">
                <Cpu className="w-4 h-4" /> 3. Civic Guide & Triage Engine
              </div>
              <p className="text-foreground/80 text-[11px]">
                Server-side language intelligence for 50-word complaint refinement, English storage normalization, live voice guidance, and duplicate detection.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-surface text-foreground border border-surface-border space-y-2">
              <div className="flex items-center gap-2 font-bold text-emerald-600">
                <Database className="w-4 h-4" /> 4. PostgreSQL & SLA Engine
              </div>
              <p className="text-foreground/80 text-[11px]">
                Parameterized PostgreSQL persistence with automatic in-memory fallback, SLA breach tracking, and HMAC-verified audit history.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: OpenAPI Specs */}
      {activeTab === 'OPENAPI' && (
        <div className="bg-surface text-foreground/90 rounded-2xl p-6 border border-surface-border space-y-4 font-mono text-xs">
          <div className="flex justify-between items-center border-b border-surface-border pb-3 font-sans">
            <div>
              <h3 className="font-bold text-foreground text-sm">OpenAPI 3.0 REST Specification</h3>
              <p className="text-xs text-foreground/70">Core API Contracts for Complaint Intake, Refinement, Triage, and Analytics</p>
            </div>
            <span className="px-2.5 py-1 rounded bg-yellow-50 text-yellow-700 border border-yellow-500/30 text-xs font-mono">
              v1.0.0
            </span>
          </div>

          <pre className="p-4 rounded-xl bg-surface border border-surface-border/80 overflow-x-auto text-[11px] leading-relaxed text-yellow-700 dark:text-amber-300">
{`{
  "openapi": "3.0.0",
  "info": {
    "title": "SamadhanPoint Civic Grievance API",
    "version": "1.0.0"
  },
  "paths": {
    "/api/nlp/refine-complaint": {
      "post": {
        "summary": "Refine citizen description to a concise 50-word formal complaint + canonical English normalization"
      }
    },
    "/api/triage/analyze": {
      "post": {
        "summary": "Language Detection, Department Routing, Urgency Scoring & Duplicate Analysis"
      }
    },
    "/api/grievances": {
      "get": { "summary": "Filter & List Role-Scoped Grievance Cases" },
      "post": { "summary": "Submit New Citizen Grievance & Issue Tracking Code" }
    },
    "/api/grievances/{id}": {
      "put": { "summary": "Update Status, Officer Assignment, Appeal, or Resolution Proof" }
    }
  }
}`}
          </pre>
        </div>
      )}

      {/* Tab 3: Live Service Status */}
      {activeTab === 'STATUS' && (
        <div className="bg-surface text-foreground/90 rounded-2xl p-6 border border-surface-border space-y-4 text-xs">
          <div className="flex justify-between items-center border-b border-surface-border pb-3">
            <div>
              <h3 className="font-bold text-foreground text-sm">Live Runtime Health</h3>
              <p className="text-xs text-foreground/60">Fetched directly from /api/health and /api/health/db</p>
            </div>
            <button
              type="button"
              onClick={loadHealth}
              disabled={isRefreshing}
              className="px-3 py-1.5 rounded-lg border border-surface-border hover:bg-surface-hover text-foreground font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {health ? (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="p-3.5 rounded-xl border border-surface-border bg-surface">
                <div className="text-[10px] uppercase text-muted-foreground font-semibold">API Status</div>
                <div className="mt-1 font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {health.status}
                </div>
              </div>
              <div className="p-3.5 rounded-xl border border-surface-border bg-surface">
                <div className="text-[10px] uppercase text-muted-foreground font-semibold">Version</div>
                <div className="mt-1 font-mono font-bold text-foreground">{health.version}</div>
              </div>
              <div className="p-3.5 rounded-xl border border-surface-border bg-surface">
                <div className="text-[10px] uppercase text-muted-foreground font-semibold">Uptime</div>
                <div className="mt-1 font-mono font-bold text-foreground">{health.uptimeSeconds}s</div>
              </div>
              <div className="p-3.5 rounded-xl border border-surface-border bg-surface">
                <div className="text-[10px] uppercase text-muted-foreground font-semibold">Avg Latency</div>
                <div className="mt-1 font-mono font-bold text-foreground">{health.avgLatencyMs} ms</div>
              </div>
              <div className="p-3.5 rounded-xl border border-surface-border bg-surface">
                <div className="text-[10px] uppercase text-muted-foreground font-semibold">Storage Mode</div>
                <div className="mt-1 font-mono font-bold text-foreground truncate">{dbMode}</div>
              </div>
            </div>
          ) : (
            <div className="p-6 text-center text-muted-foreground">Loading live service health...</div>
          )}
        </div>
      )}
    </div>
  );
};
