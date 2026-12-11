import React, { useState, useEffect } from 'react';
import { 
  X, 
  MapPin, 
  Clock, 
  UserCircle, 
  Phone, 
  Mail, 
  AlertTriangle, 
  CheckCircle2, 
  ShieldAlert, 
  FileText, 
  ArrowUpRight, 
  Printer, 
  Share2, 
  Camera,
  Layers,
  ChevronRight,
  ExternalLink,
  Flame,
  Building2
} from 'lucide-react';
import { Grievance, UserSession } from '../types';
import { SlaProgressBar } from './SlaProgressBar';
import { GrievanceLanguageView } from './GrievanceLanguageView';
import { LocationMinimap } from './LocationMinimap';
import { getGrievanceText } from '../utils/grievanceTranslator';
import { printGrievanceWorkOrder } from './PrintReportButton';
import { useLanguage } from '../context/LanguageContext';
import { SpeakButton } from './SpeakButton';

export interface GrievanceDetailModalProps {
  grievance: Grievance | null;
  onClose: () => void;
  userSession?: UserSession | null;
  onStatusUpdate?: (id: string, newStatus: string, notes?: string) => void;
}

export const GrievanceDetailModal: React.FC<GrievanceDetailModalProps> = ({
  grievance,
  onClose,
  userSession,
  onStatusUpdate
}) => {
  const { language, t, getStatusLabel, getCategoryLabel, translateApiDepartment, translateApiWard } = useLanguage();
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'SLA_METRICS' | 'AUDIT_TRAIL' | 'PHOTOS'>('OVERVIEW');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && grievance) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [grievance, onClose]);

  if (!grievance) return null;

  const allowedHours = grievance.sla?.allowedHours || 24;
  const remainingHours = grievance.sla?.remainingHours ?? 24;
  const isBreached = !!grievance.sla?.isBreached || (grievance.status !== 'RESOLVED' && remainingHours <= 0);

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'RESOLVED':
        return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
      case 'IN_PROGRESS':
        return 'bg-brand-500/15 text-brand-700 dark:text-brand-300 border-brand-500/30';
      case 'ESCALATED':
        return 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/40 font-black';
      case 'DUPLICATE_FLAGGED':
        return 'bg-brand-500/15 text-brand-700 dark:text-brand-300 border-brand-500/30';
      default:
        return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in overflow-y-auto">
      <div 
        className="bg-surface border border-surface-border rounded-3xl max-w-4xl w-full shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Editorial Modal Header */}
        <div className="p-6 sm:px-8 sm:py-6 border-b border-surface-border flex items-start justify-between gap-4 bg-surface shrink-0">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.16em]">
              <span className="font-semibold text-[#7d6340] dark:text-[#d4b98c]">
                {grievance.trackingCode || grievance.id}
              </span>
              <span className="text-muted-foreground">·</span>
              <span className={
                grievance.status === 'RESOLVED'
                  ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                  : grievance.status === 'ESCALATED'
                  ? 'text-rose-700 dark:text-rose-400 font-semibold'
                  : 'text-foreground font-semibold'
              }>
                {getStatusLabel(grievance.status, language)}
              </span>
              {grievance.isEmergency && (
                <>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-rose-700 dark:text-rose-400 font-semibold inline-flex items-center gap-1">
                    <Flame className="w-3 h-3" />
                    {t("EMERGENCY", language)}
                  </span>
                </>
              )}
              <SpeakButton
                size="md"
                label={t("Listen", language)}
                text={`${grievance.trackingCode || grievance.id}. ${grievance.displayCategory || getCategoryLabel(grievance.category, language)}. ${getStatusLabel(grievance.status, language)}. ${grievance.displayWard || translateApiWard(grievance.location?.ward || 'Mumbai', language)}. ${getGrievanceText(grievance, language)}`}
              />
            </div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-normal text-foreground capitalize tracking-tight leading-snug">
              {grievance.displayCategory || getCategoryLabel(grievance.category, language)}
              {grievance.otherCategoryDetail && (
                <span className="text-base font-sans font-normal text-muted-foreground ml-2">
                  ({grievance.otherCategoryDetail})
                </span>
              )}
            </h2>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="w-3.5 h-3.5" />
              <span>{t("Registered on", language)} {new Date(grievance.createdAt).toLocaleDateString()}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => printGrievanceWorkOrder(grievance, userSession || undefined)}
              className="p-2 sm:px-4 sm:py-2 rounded-full bg-surface hover:bg-surface-hover border border-surface-border text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              title={t("Print Work Order", language)}
            >
              <Printer className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c]" />
              <span className="hidden sm:inline">{t("Print Work Order", language)}</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
              aria-label="Close details"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Hairline Navigation Sub-Tabs */}
        <div className="flex items-center gap-6 px-6 sm:px-8 border-b border-surface-border bg-surface shrink-0 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('OVERVIEW')}
            className={`py-3 text-xs sm:text-sm font-medium transition-colors border-b-2 whitespace-nowrap cursor-pointer -mb-px ${
              activeTab === 'OVERVIEW'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {t("Overview & Citizen Report", language)}
          </button>
          <button
            onClick={() => setActiveTab('SLA_METRICS')}
            className={`py-3 text-xs sm:text-sm font-medium transition-colors border-b-2 whitespace-nowrap cursor-pointer flex items-center gap-1.5 -mb-px ${
              activeTab === 'SLA_METRICS'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <span>{t("SLA & Breach Risk", language)}</span>
            {isBreached && (
              <span className="text-[10px] font-mono font-semibold text-rose-700 dark:text-rose-400">· Breached</span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('PHOTOS')}
            className={`py-3 text-xs sm:text-sm font-medium transition-colors border-b-2 whitespace-nowrap cursor-pointer flex items-center gap-1.5 -mb-px ${
              activeTab === 'PHOTOS'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{t("Proof Photos", language)} <span className="font-mono text-xs text-muted-foreground">({grievance.attachments?.length || 0})</span></span>
          </button>
          <button
            onClick={() => setActiveTab('AUDIT_TRAIL')}
            className={`py-3 text-xs sm:text-sm font-medium transition-colors border-b-2 whitespace-nowrap cursor-pointer -mb-px ${
              activeTab === 'AUDIT_TRAIL'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {t("Audit Trail", language)} <span className="font-mono text-xs text-muted-foreground">({grievance.auditTrail?.length || 0})</span>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          
          {/* Visual SLA Progress Bar Component (Always visible prominently at the top) */}
          <SlaProgressBar
            allowedHours={allowedHours}
            remainingHours={remainingHours}
            isBreached={isBreached}
            status={grievance.status}
            createdAt={grievance.createdAt}
            trackingCode={grievance.trackingCode}
          />

          {activeTab === 'OVERVIEW' && (
            <div className="space-y-6">
              {/* Citizen Description Card */}
              <div className="p-5 rounded-2xl bg-surface-hover/40 border border-surface-border space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-muted-foreground flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c]" />
                    {t("Citizen Report & Description", language)}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-muted-foreground">
                      {grievance.detectedLanguage?.toUpperCase() || 'EN'}
                    </span>
                    <SpeakButton
                      label={t("Listen", language)}
                      text={getGrievanceText(grievance, language)}
                    />
                  </div>
                </div>
                <div className="text-sm text-foreground leading-relaxed">
                  <GrievanceLanguageView 
                    grievance={grievance} 
                    activeLang={language} 
                    showResolutionNotes={true}
                  />
                </div>
              </div>

              {/* Two-Column Grid: Location & Assignment */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Location Box */}
                <div className="p-4 rounded-2xl bg-surface border border-surface-border space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <MapPin className="w-3.5 h-3.5 text-rose-500" />
                    {t("Site Location & Ward", language)}
                  </div>
                  <div className="space-y-1.5 text-xs sm:text-sm">
                    <div className="font-black text-foreground">
                      {grievance.displayWard || translateApiWard(grievance.location?.ward || 'Ward K-West (Andheri West)', language)}
                    </div>
                    {grievance.location?.streetAddress && (
                      <p className="text-muted-foreground">{grievance.location.streetAddress}</p>
                    )}
                    {grievance.location?.landmark && (
                      <p className="text-xs text-muted-foreground">{t("Landmark:", language)} {grievance.location.landmark}</p>
                    )}
                    <div className="pt-2 border-t border-surface-border flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                      <span>{t("Pincode:", language)} {grievance.location?.pincode || '400058'}</span>
                      {grievance.location?.coordinates && (
                        <span>{grievance.location.coordinates[0].toFixed(4)}, {grievance.location.coordinates[1].toFixed(4)}</span>
                      )}
                    </div>
                    {grievance.location?.coordinates && (
                      <div className="pt-2">
                        <LocationMinimap
                          coordinates={grievance.location.coordinates}
                          activeLang={language}
                          t={t}
                          readOnly
                          heightClass="h-36"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Assignment & Department Box */}
                <div className="p-4 rounded-2xl bg-surface border border-surface-border space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <Building2 className="w-3.5 h-3.5 text-brand-500 dark:text-brand-400" />
                    {t("Department & Staff Allocation", language)}
                  </div>
                  <div className="space-y-2 text-xs sm:text-sm">
                    <div>
                      <span className="text-[10px] text-muted-foreground block">{t("Assigned Department", language)}</span>
                      <strong className="text-foreground text-sm font-black">
                        {grievance.displayDepartment || translateApiDepartment(grievance.assignedDepartment, language) || t(grievance.assignedDepartment, language)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground block">{t("Primary Assignee", language)}</span>
                      <p className="text-foreground font-semibold">
                        {grievance.assignedWorkerName 
                          ? `${grievance.assignedWorkerName} (${t("Field Technician", language)})`
                          : grievance.assignedOfficer 
                          ? `${grievance.assignedOfficer} (${t("Ward Officer", language)})`
                          : t("Pending Assignment", language)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Citizen Information Card */}
              <div className="p-4 rounded-2xl bg-surface border border-surface-border">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                  <UserCircle className="w-3.5 h-3.5 text-brand-500 dark:text-brand-400" />
                  {t("Complainant Information", language)}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-muted-foreground block">{t("Citizen Name:", language)}</span>
                    <strong className="text-foreground">{grievance.citizenName || 'Aarav Sharma'}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">{t("Contact Email:", language)}</span>
                    <span className="text-foreground font-mono">{grievance.contactEmail || 'citizen@mumbai.gov.in'}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">{t("Contact Mobile:", language)}</span>
                    <span className="text-foreground font-mono">{(grievance as any).contactMobile || '+91 98200 12345'}</span>
                  </div>
                </div>
              </div>

              {/* Resolution Notes (if available) */}
              {grievance.resolutionNotes && (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    {t("Official Resolution Verification Notes", language)}
                  </div>
                  <p className="text-xs sm:text-sm text-foreground italic">
                    "{grievance.resolutionNotes}"
                  </p>
                  {grievance.resolvedAt && (
                    <span className="text-[10px] text-muted-foreground font-mono block">
                      {t("Resolved on", language)}: {new Date(grievance.resolvedAt).toLocaleString()}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'SLA_METRICS' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-surface border border-surface-border text-center">
                  <span className="text-[11px] text-muted-foreground font-bold uppercase tracking-wider block">
                    {t("Statutory SLA Window", language)}
                  </span>
                  <span className="text-2xl font-black text-foreground mt-1 block">
                    {allowedHours} {t("Hours", language)}
                  </span>
                  <span className="text-[10px] text-muted-foreground">{t("Standard municipal limit", language)}</span>
                </div>
                <div className="p-4 rounded-2xl bg-surface border border-surface-border text-center">
                  <span className="text-[11px] text-muted-foreground font-bold uppercase tracking-wider block">
                    {t("Remaining Time", language)}
                  </span>
                  <span className={`text-2xl font-bold font-mono tabular-nums mt-1 block ${isBreached ? 'text-red-700 dark:text-red-400' : 'text-foreground'}`}>
                    {isBreached ? `-${Math.abs(remainingHours)}h` : `${remainingHours}h`}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {isBreached ? t("SLA deadline exceeded", language) : t("Until deadline breach", language)}
                  </span>
                </div>
                <div className="p-4 rounded-2xl bg-surface border border-surface-border text-center">
                  <span className="text-[11px] text-muted-foreground font-bold uppercase tracking-wider block">
                    {t("Breach Probability", language)}
                  </span>
                  <span className={`text-2xl font-black mt-1 block ${
                    (grievance.sla?.predictedBreachProbability || 0) > 0.6 ? 'text-rose-600' : 'text-emerald-600'
                  }`}>
                    {Math.round((grievance.sla?.predictedBreachProbability || (isBreached ? 1 : 0.2)) * 100)}%
                  </span>
                  <span className="text-[10px] text-muted-foreground">{t("AI Predictive Risk Score", language)}</span>
                </div>
              </div>

              {/* Explanatory Policy Rules */}
              <div className="p-4 rounded-2xl bg-surface-hover/50 border border-surface-border space-y-2 text-xs">
                <h4 className="font-bold text-foreground flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-brand-500 dark:text-brand-400" />
                  {t("Brihanmumbai Municipal SLA Enforcement Rules", language)}
                </h4>
                <ul className="list-disc pl-4 space-y-1 text-muted-foreground leading-relaxed">
                  <li><strong>Emergency/Critical:</strong> 12-hour statutory deadline with mandatory supervisor notifications.</li>
                  <li><strong>High Urgency (Water Mains, Active Potholes):</strong> 24-hour statutory deadline.</li>
                  <li><strong>Standard Civic Works:</strong> 48 to 72 hours with automatic SLA tracking from citizen incident timestamp.</li>
                  <li><strong>Offline Synced Complaints:</strong> The countdown clock anchors to the exact device recording timestamp (`createdAt`), guaranteeing seamless audit accuracy.</li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'PHOTOS' && (
            <div className="space-y-4">
              {(!grievance.attachments || grievance.attachments.length === 0) ? (
                <div className="p-8 text-center bg-surface-hover/30 rounded-2xl border border-surface-border text-muted-foreground text-xs">
                  <Camera className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  No photos attached to this grievance report.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {grievance.attachments.map((att, idx) => (
                    <div 
                      key={idx}
                      onClick={() => setSelectedPhoto(att.dataUrl || att.url || '')}
                      className="group relative rounded-2xl overflow-hidden border border-surface-border bg-slate-900 cursor-pointer aspect-video"
                    >
                      <img 
                        src={att.dataUrl || att.url || ''} 
                        alt={`Attachment ${idx + 1}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300" 
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold gap-1">
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>View Full</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'AUDIT_TRAIL' && (
            <div className="space-y-3">
              {(!grievance.auditTrail || grievance.auditTrail.length === 0) ? (
                <div className="p-8 text-center bg-surface-hover/30 rounded-2xl border border-surface-border text-muted-foreground text-xs">
                  Audit trail records initialized upon first action.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {grievance.auditTrail.map((log, idx) => (
                    <div key={idx} className="p-3.5 rounded-2xl bg-surface border border-surface-border flex items-start gap-3 text-xs">
                      <div className="w-7 h-7 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0 font-bold">
                        {idx + 1}
                      </div>
                      <div className="flex-1 space-y-0.5">
                        <div className="flex items-center justify-between">
                          <strong className="text-foreground">{log.action}</strong>
                          <span className="text-[10px] font-mono text-muted-foreground">
                            {new Date(log.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-muted-foreground">{log.details}</p>
                        <span className="text-[10px] text-brand-600 dark:text-brand-400 font-medium block">
                          Actor: {log.actor}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Modal Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-surface-border bg-surface-hover/30 flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-muted-foreground hidden sm:block">
            Internal Municipal ID: <span className="font-mono text-foreground">{grievance.id.slice(0, 12)}...</span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {onStatusUpdate && grievance.status !== 'RESOLVED' && (
              <button
                onClick={() => onStatusUpdate(grievance.id, 'RESOLVED', 'Issue resolved and verified on ground.')}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{t("Mark as Resolved", language)}</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-surface hover:bg-surface-hover border border-surface-border text-foreground font-bold text-xs transition-all cursor-pointer"
            >
              {t("Close", language)}
            </button>
          </div>
        </div>

      </div>

      {/* Lightbox Photo Preview Modal */}
      {selectedPhoto && (
        <div 
          className="fixed inset-0 z-60 bg-black/90 flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setSelectedPhoto(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center">
            <button
              onClick={() => setSelectedPhoto(null)}
              className="absolute -top-10 right-0 text-white hover:text-slate-300 font-bold text-sm flex items-center gap-1 cursor-pointer"
            >
              <X className="w-5 h-5" /> Close
            </button>
            <img 
              src={selectedPhoto} 
              alt="Site Proof Preview" 
              className="max-h-[85vh] max-w-full rounded-2xl object-contain border border-white/20 shadow-lg" 
            />
          </div>
        </div>
      )}
    </div>
  );
};
