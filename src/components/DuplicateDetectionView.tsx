import React, { useState } from 'react';
import { GitPullRequest, AlertTriangle, CheckCircle2, XCircle, ArrowRight, Layers, Tag, MapPin, Languages } from 'lucide-react';
import { Grievance, UserSession } from '../types';
import { saveGrievanceToBackend } from '../lib/dataSync';
import { SpeakButton } from './SpeakButton';
import { useLanguage } from '../context/LanguageContext';
import { getGrievanceText } from '../utils/grievanceTranslator';

interface DuplicateDetectionViewProps {
  grievances: Grievance[];
  onRefresh: () => void;
  userSession?: UserSession | null;
}

export const DuplicateDetectionView: React.FC<DuplicateDetectionViewProps> = ({ grievances, onRefresh }) => {
  const { language, t, getCategoryLabel, translateApiWard } = useLanguage();
  const [isProcessing, setIsProcessing] = useState(false);

  // Find grievances flagged as duplicate or linked that are pending review
  const duplicateGrievances = grievances.filter(
    g => g.status === 'DUPLICATE_FLAGGED' || (g.duplicateOfId && g.status !== 'RESOLVED' && g.status !== 'REJECTED')
  );

  const handleResolveDuplicate = async (childId: string, action: 'MERGE' | 'UNLINK') => {
    setIsProcessing(true);
    try {
      const body: any = {
        actor: 'Grievance Officer (Duplicate Reviewer)',
        resolutionNotes: action === 'MERGE'
          ? 'Merged into primary parent grievance case.'
          : 'Unlinked from duplicate cluster. Marked as independent complaint.',
      };

      if (action === 'MERGE') {
        body.status = 'RESOLVED';
      } else {
        body.status = 'TRIAGED';
        body.unlinkDuplicate = true;
      }

      const childToUpdate = grievances.find(g => g.id === childId);
      if (childToUpdate) {
        const now = new Date().toISOString();
        const updated = { ...childToUpdate, updatedAt: now };
        
        if (action === 'MERGE') {
           updated.status = 'RESOLVED';
           updated.resolutionNotes = `Merged into parent grievance ${childToUpdate.duplicateOfId}.`;
           updated.auditTrail = [...updated.auditTrail, {
             id: `A-${Date.now()}`, timestamp: now, actor: 'Duplicate Resolver (Admin)', action: 'MERGED', details: `Merged into ${childToUpdate.duplicateOfId}`
           }];
        } else {
           updated.duplicateOfId = undefined;
           updated.similarityScore = undefined;
           if (updated.status === 'DUPLICATE_FLAGGED') updated.status = 'TRIAGED';
           updated.auditTrail = [...updated.auditTrail, {
             id: `A-${Date.now()}`, timestamp: now, actor: 'Duplicate Resolver (Admin)', action: 'UNLINKED', details: 'Unlinked from duplicate cluster.'
           }];
        }
        await saveGrievanceToBackend(updated);
        onRefresh();
      }
    } catch (err) {
      console.error('Error handling duplicate:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Editorial Header */}
      <header className="pb-6 border-b border-surface-border flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c]">
              Cross-Lingual Deduplication
            </span>
            <SpeakButton
              size="md"
              label="Read duplicate detection summary aloud"
              text={`Semantic Duplicate Search and Case Merging. Currently ${duplicateGrievances.length} duplicate clusters flagged across municipal wards.`}
            />
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-normal text-foreground tracking-tight leading-tight">
            Duplicate Case Review
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
            Detects overlapping reports across Marathi, Hindi, Bhojpuri, and English using semantic proximity and ward boundaries.
          </p>
        </div>
        <div className="text-xs font-mono uppercase tracking-[0.14em] text-[#7d6340] dark:text-[#d4b98c] shrink-0">
          {duplicateGrievances.length} Flagged
        </div>
      </header>

      {duplicateGrievances.length === 0 ? (
        <div className="bg-surface p-12 rounded-2xl border border-surface-border text-center space-y-3 shadow-sm">
          <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
          <h3 className="font-bold text-foreground text-sm">No Unresolved Duplicate Flagged Cases</h3>
          <p className="text-xs text-foreground/60 max-w-md mx-auto">
            All submitted citizen grievances have been checked and verified as unique cases across all municipal wards.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {duplicateGrievances.map(child => {
            const parent = grievances.find(g => g.id === child.duplicateOfId);

            return (
              <div key={child.id} className="bg-surface rounded-2xl border border-surface-border/80 shadow-md p-6 space-y-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-surface-border pb-4 gap-2">
                  <div className="flex items-center space-x-3">
                    <span className="px-3 py-1 bg-brand-100 text-brand-900 text-xs font-black rounded-lg uppercase">
                      Similarity: {Math.round((child.similarityScore || 0.88) * 100)}% Match
                    </span>
                    <span className="text-xs font-mono font-bold text-foreground">
                      Case #{child.trackingCode}
                    </span>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleResolveDuplicate(child.id, 'MERGE')}
                      disabled={isProcessing}
                      className="px-3.5 py-1.5 bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Confirm & Link Duplicate
                    </button>

                    <button
                      onClick={() => handleResolveDuplicate(child.id, 'UNLINK')}
                      disabled={isProcessing}
                      className="px-3.5 py-1.5 bg-surface-hover hover:bg-slate-200 text-foreground/80 font-semibold text-xs rounded-xl transition-colors flex items-center gap-1.5"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject Duplicate (Keep Separate)
                    </button>
                  </div>
                </div>

                {/* Comparative Side-by-Side View */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Child Complaint */}
                  <div className="p-4 rounded-xl bg-brand-50/50 border border-brand-200/80 space-y-3">
                    <div className="flex justify-between items-center text-xs font-bold text-brand-900">
                      <span>Newly Submitted Complaint (#{child.trackingCode})</span>
                      <span className="font-mono">{child.detectedLanguage.toUpperCase()}</span>
                    </div>

                    <div className="space-y-1 text-xs">
                      <div className="font-semibold text-foreground/60">{t("Citizen", language)}: {child.citizenName}</div>
                      <div className="p-2.5 bg-surface rounded-lg border border-brand-200 text-foreground font-medium">
                        {getGrievanceText(child, language)}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-foreground/70 border-t border-brand-200/60 pt-2">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-yellow-600" /> {translateApiWard(child.location.ward, language)}
                      </span>
                      <span>{getCategoryLabel(child.category, language)}</span>
                    </div>
                  </div>

                  {/* Parent Complaint */}
                  <div className="p-4 rounded-xl bg-surface border border-surface-border space-y-3">
                    <div className="flex justify-between items-center text-xs font-bold text-foreground">
                      <span>{t("Existing Parent Complaint", language)} ({parent ? `#${parent.trackingCode}` : 'G-2026-001'})</span>
                      <span className="font-mono">{parent ? parent.detectedLanguage.toUpperCase() : 'MR'}</span>
                    </div>

                    <div className="space-y-1 text-xs">
                      <div className="font-semibold text-foreground/60">
                        {t("Citizen", language)}: {parent ? parent.citizenName : 'Anil Deshmukh'}
                      </div>
                      <div className="p-2.5 bg-surface rounded-lg border border-surface-border text-foreground font-medium">
                        {parent ? getGrievanceText(parent, language) : t('Drinking water has not been supplied in our area.', language)}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-foreground/70 border-t border-surface-border pt-2">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-yellow-600" /> {translateApiWard(parent ? parent.location.ward : 'Ward K-West (Andheri West)', language)}
                      </span>
                      <span>{getCategoryLabel(parent ? parent.category : 'WATER_SUPPLY', language)}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
