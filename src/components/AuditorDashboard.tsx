import React, { useState } from 'react';
import { Grievance, UserSession } from '../types';
import { SLAAndAnalytics } from './SLAAndAnalytics';
import { AuthenticationAuditLog } from './AuthenticationAuditLog';
import { ShieldCheck, Eye } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { SpeakButton } from './SpeakButton';

interface AuditorDashboardProps {
  userSession: UserSession;
  grievances: Grievance[];
}

export const AuditorDashboard: React.FC<AuditorDashboardProps> = ({
  userSession,
  grievances
}) => {
  const { language, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'SLA_ANALYTICS' | 'AUDIT_LOGS'>('SLA_ANALYTICS');

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <header className="space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c]">
              {t("Auditor Oversight", language)} · Read-Only Compliance
            </span>
            <SpeakButton
              size="md"
              label="Read auditor oversight summary aloud"
              text={`${t("Audit & SLA Oversight", language)}. Monitoring ${grievances.length} municipal records across all 24 Mumbai wards.`}
            />
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-foreground leading-tight">
            {t("Audit & SLA Oversight", language)}
          </h1>
        </div>

        {/* Hairline Editorial Tabs */}
        <div className="flex flex-wrap gap-6 border-b border-surface-border -mb-px">
          <button
            onClick={() => setActiveTab('SLA_ANALYTICS')}
            className={`pb-3 text-sm font-medium transition-colors flex items-center gap-2 border-b-2 cursor-pointer ${
              activeTab === 'SLA_ANALYTICS'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{t("SLA Analytics", language)}</span>
          </button>
          <button
            onClick={() => setActiveTab('AUDIT_LOGS')}
            className={`pb-3 text-sm font-medium transition-colors flex items-center gap-2 border-b-2 cursor-pointer ${
              activeTab === 'AUDIT_LOGS'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{t("Audit Logs", language)}</span>
          </button>
        </div>
      </header>

      {activeTab === 'SLA_ANALYTICS' && (
        <SLAAndAnalytics grievances={grievances} userSession={userSession} />
      )}

      {activeTab === 'AUDIT_LOGS' && (
        <AuthenticationAuditLog />
      )}
    </div>
  );
};
