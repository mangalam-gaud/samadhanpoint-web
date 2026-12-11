import React, { useState, useMemo } from 'react';
import { Skeleton } from './stitch/Skeleton';
import { 
  Filter, 
  Search, 
  MapPin, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  UserCircle, 
  Phone, 
  ArrowUpRight,
  ShieldCheck,
  Send,
  Building2
} from 'lucide-react';
import { Grievance, UserSession } from '../types';
import { useLanguage, useMemoizedGrievances } from '../context/LanguageContext';
import { GrievanceLanguageView } from './GrievanceLanguageView';
import { SlaProgressBar } from './SlaProgressBar';
import { saveGrievanceToBackend } from '../lib/dataSync';
import { SpeakButton } from './SpeakButton';

interface OfficerDashboardProps {
  userSession: UserSession;
  grievances: Grievance[];
  onUpdateGrievances?: () => void;
  onRefresh?: () => void;
  onSelectGrievance?: (g: Grievance) => void;
}

export const OfficerDashboard: React.FC<OfficerDashboardProps> = ({ 
  userSession, 
  grievances, 
  onUpdateGrievances,
  onRefresh,
  onSelectGrievance 
}) => {
  const { language, t } = useLanguage();
  const memoizedGrievances = useMemoizedGrievances(grievances, language);
  const [selectedTicket, setSelectedTicket] = useState<Grievance | null>(() => memoizedGrievances[0] || null);
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'RESOLVED'>('PENDING');
  const [searchQuery, setSearchQuery] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const filtered = useMemo(() => {
    return memoizedGrievances.filter(g => {
      const matchFilter = filter === 'ALL' ? true : filter === 'RESOLVED' ? g.status === 'RESOLVED' : g.status !== 'RESOLVED';
      const matchSearch = !searchQuery.trim() || 
        g.trackingCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.originalText.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.location.ward.toLowerCase().includes(searchQuery.toLowerCase());
      return matchFilter && matchSearch;
    });
  }, [memoizedGrievances, filter, searchQuery]);

  const handleResolveTicket = async () => {
    if (!selectedTicket || isUpdating) return;
    setIsUpdating(true);
    try {
      const updated: Grievance = {
        ...selectedTicket,
        status: 'RESOLVED',
        resolutionNotes: 'Verified and resolved by Triage Officer desk.',
        resolvedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      await saveGrievanceToBackend(updated as any);
      setSelectedTicket(updated);
      if (onUpdateGrievances) onUpdateGrievances();
      if (onRefresh) onRefresh();
    } catch (e) {
      console.error(e);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDispatchWorker = async () => {
    if (!selectedTicket || isUpdating) return;
    setIsUpdating(true);
    try {
      const updated: Grievance = {
        ...selectedTicket,
        status: 'IN_PROGRESS',
        resolutionNotes: 'Dispatched to primary field repair squad.',
        updatedAt: new Date().toISOString()
      };
      await saveGrievanceToBackend(updated as any);
      setSelectedTicket(updated);
      if (onUpdateGrievances) onUpdateGrievances();
      if (onRefresh) onRefresh();
    } catch (e) {
      console.error(e);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto w-full space-y-8 animate-fade-in">
      {/* Editorial Header */}
      <header className="pb-6 border-b border-surface-border flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c]">
              {userSession.wardJurisdiction || 'Ward Desk'} · {userSession.department || 'Triage & Dispatch'}
            </span>
            <SpeakButton
              size="md"
              label="Read officer queue summary aloud"
              text={`${t("Officer Queue", language)} for ${userSession.name}. Showing ${filtered.length} ${filter.toLowerCase()} tickets.`}
            />
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-normal text-foreground tracking-tight leading-tight">
            {t("Officer Queue", language)}
          </h1>
        </div>

        <div className="flex items-center gap-5 border-b border-surface-border sm:border-b-0 -mb-px sm:mb-0">
          {(['PENDING', 'RESOLVED', 'ALL'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`pb-2.5 text-xs font-mono uppercase tracking-[0.14em] transition-colors border-b-2 cursor-pointer ${
                filter === f 
                  ? 'border-foreground text-foreground font-semibold' 
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </header>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-5 items-start">
        {/* Left Column: Queue List */}
        <div className="bg-surface border border-surface-border rounded-2xl flex flex-col overflow-hidden shadow-xs">
          <div className="p-3 border-b border-surface-border bg-surface-hover/50">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input 
                type="text" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ticket code, category, or ward..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface border border-surface-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>
          
          <div className="max-h-[620px] overflow-y-auto p-2 space-y-1 divide-y divide-surface-border/40">
            {filtered.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground text-xs">No tickets match criteria.</div>
            ) : (
              filtered.map(g => (
                <button
                  key={g.id}
                  onClick={() => setSelectedTicket(g)}
                  className={`w-full text-left p-3 rounded-xl transition-colors cursor-pointer border ${
                    selectedTicket?.id === g.id 
                      ? 'bg-brand-600 text-white border-brand-600 shadow-xs' 
                      : 'bg-surface border-transparent hover:bg-surface-hover text-foreground'
                  }`}
                >
                  <div className="flex justify-between items-start mb-1">
                    <span className={`text-[10px] font-bold font-mono ${selectedTicket?.id === g.id ? 'text-white/80' : 'text-muted-foreground'}`}>
                      {g.trackingCode}
                    </span>
                    <span className={`text-[10px] font-semibold uppercase ${
                      selectedTicket?.id === g.id 
                        ? 'text-white' 
                        : g.status === 'RESOLVED' 
                        ? 'text-emerald-600 dark:text-emerald-400' 
                        : 'text-brand-600 dark:text-brand-400'
                    }`}>
                      {g.status}
                    </span>
                  </div>
                  <h4 className={`text-xs font-semibold mb-1 truncate ${selectedTicket?.id === g.id ? 'text-white' : 'text-foreground'}`}>
                    {g.category.replace(/_/g, ' ')}
                  </h4>
                  <div className={`flex items-center justify-between text-[11px] ${selectedTicket?.id === g.id ? 'text-white/80' : 'text-muted-foreground'}`}>
                    <span className="truncate">{g.location.ward}</span>
                    <span className="font-mono">{g.sla?.remainingHours ?? '--'}h SLA</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right Column: Ticket Details */}
        {selectedTicket ? (
          <div className="bg-surface border border-surface-border rounded-2xl flex flex-col overflow-hidden shadow-xs">
            {/* Ticket Header */}
            <div className="p-6 border-b border-surface-border flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em]">
                  <span className="text-foreground font-semibold">{selectedTicket.trackingCode}</span>
                  <span className="text-muted-foreground">·</span>
                  <span className={selectedTicket.status === 'RESOLVED' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#7d6340] dark:text-[#d4b98c]'}>
                    {selectedTicket.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <h2 className="font-editorial text-2xl sm:text-3xl font-normal text-foreground capitalize">
                    {selectedTicket.category.replace(/_/g, ' ')}
                  </h2>
                  <SpeakButton
                    label="Read selected ticket aloud"
                    text={`Ticket ${selectedTicket.trackingCode}. ${selectedTicket.category.replace(/_/g, ' ')}. Status ${selectedTicket.status.replace(/_/g, ' ')}. Ward ${selectedTicket.location.ward}. ${selectedTicket.displayText || selectedTicket.englishTranslation || selectedTicket.originalText}`}
                  />
                </div>
              </div>
              
              <div className="text-right text-xs shrink-0">
                <span className="text-muted-foreground block text-[10px] font-mono uppercase tracking-wider">Logged</span>
                <span className="font-medium text-foreground tabular-nums">{new Date(selectedTicket.createdAt).toLocaleDateString()}</span>
              </div>
            </div>

            {/* Ticket Body */}
            <div className="p-5 space-y-5">
              {/* SLA Progress */}
              <SlaProgressBar
                allowedHours={selectedTicket.sla?.allowedHours || 24}
                remainingHours={selectedTicket.sla?.remainingHours ?? 24}
                isBreached={selectedTicket.sla?.isBreached}
                status={selectedTicket.status}
                createdAt={selectedTicket.createdAt}
                trackingCode={selectedTicket.trackingCode}
              />

              {/* Citizen Grievance Statement */}
              <div>
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Grievance Text</h3>
                <div className="p-4 bg-surface-hover rounded-xl border border-surface-border text-foreground text-xs leading-relaxed">
                  <GrievanceLanguageView 
                    grievance={selectedTicket} 
                    activeLang={language} 
                    showResolutionNotes={true}
                  />
                </div>
              </div>

              {/* Location & Citizen Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl border border-surface-border bg-surface-hover/30 flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-brand-500 dark:text-brand-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-foreground block">{selectedTicket.location.ward}</span>
                    <span className="text-[11px] text-muted-foreground">{selectedTicket.location.city} - {selectedTicket.location.pincode}</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-surface-border bg-surface-hover/30 flex items-start gap-2.5">
                  <UserCircle className="w-4 h-4 text-brand-500 dark:text-brand-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-foreground block">{selectedTicket.citizenName}</span>
                    <span className="text-[11px] text-muted-foreground">{selectedTicket.contactEmail || 'No email provided'}</span>
                  </div>
                </div>
              </div>

              {/* Action Bar */}
              <div className="pt-4 border-t border-surface-border flex items-center justify-between gap-3">
                <div className="text-xs text-muted-foreground">
                  Assigned Crew: <strong className="text-foreground">{selectedTicket.assignedWorkerName || 'Unassigned'}</strong>
                </div>

                <div className="flex items-center gap-2">
                  {selectedTicket.status !== 'RESOLVED' && (
                    <>
                      <button
                        onClick={handleDispatchWorker}
                        disabled={isUpdating}
                        className="px-3 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Dispatch Squad</span>
                      </button>
                      <button
                        onClick={handleResolveTicket}
                        disabled={isUpdating}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Resolved</span>
                      </button>
                    </>
                  )}
                  {onSelectGrievance && (
                    <button
                      onClick={() => onSelectGrievance(selectedTicket)}
                      className="px-3 py-2 rounded-xl bg-surface-hover hover:bg-slate-200 dark:hover:bg-slate-800 text-foreground border border-surface-border text-xs font-semibold cursor-pointer"
                    >
                      Full Details
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-surface border border-surface-border rounded-2xl flex items-center justify-center p-12 text-muted-foreground text-xs">
            Select a ticket from the queue.
          </div>
        )}
      </div>
    </div>
  );
};
