import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  X,
  FileText,
  Clock,
  Mic,
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  PhoneCall,
  WifiOff,
  Construction,
  Droplets,
  Trash2,
  Lightbulb,
  Waves,
  Bug,
  Trees,
  ShieldAlert
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { SpeakButton } from './SpeakButton';

interface UserManualModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateAction?: (action: string) => void;
}

export const UserManualModal: React.FC<UserManualModalProps> = ({
  isOpen,
  onClose,
}) => {
  useLanguage();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'LODGE' | 'TRACK' | 'VOICE' | 'PWA' | 'SLA'>('OVERVIEW');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const MANUAL_SECTIONS = [
    { id: 'OVERVIEW', label: 'Quick Start', icon: BookOpen },
    { id: 'LODGE', label: 'File Grievance', icon: FileText },
    { id: 'TRACK', label: 'Live Tracking', icon: Clock },
    { id: 'VOICE', label: 'Voice & Audio', icon: Mic },
    { id: 'PWA', label: 'App & Offline', icon: Smartphone },
    { id: 'SLA', label: 'Service Timelines', icon: ShieldCheck },
  ] as const;

  const SLA_ROWS = [
    { issue: 'Drinking Water Leak / Burst', dept: 'Hydraulics', sla: '12 - 24 Hours', urgency: 'CRITICAL', tone: 'text-rose-700 dark:text-rose-400' },
    { issue: 'Monsoon Flood / Drainage', dept: 'Stormwater Drains', sla: '12 Hours', urgency: 'HIGH', tone: 'text-rose-700 dark:text-rose-400' },
    { issue: 'Road Pothole (Cold-Mix)', dept: 'Roads & Traffic', sla: '24 - 48 Hours', urgency: 'MEDIUM', tone: 'text-amber-700 dark:text-amber-400' },
    { issue: 'Garbage Dumpster Clearance', dept: 'Solid Waste Management', sla: '12 - 24 Hours', urgency: 'MEDIUM', tone: 'text-amber-700 dark:text-amber-400' },
    { issue: 'Defective Streetlights', dept: 'Electrical Dept', sla: '24 - 48 Hours', urgency: 'NORMAL', tone: 'text-muted-foreground' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/55 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-4xl bg-surface border border-surface-border rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden text-foreground">
        
        {/* Editorial Modal Header */}
        <div className="px-6 sm:px-8 pt-6 pb-5 border-b border-surface-border flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c]">
                Official Guide · Operations Handbook
              </span>
              <SpeakButton
                size="md"
                label="Read user manual header aloud"
                text="SamadhanPoint User Manual. Official Guide and Operations Handbook. Learn how to lodge civic grievances, track live timelines, dictate in four languages, and install the offline app."
              />
            </div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-normal text-foreground tracking-tight">
              SamadhanPoint User Manual
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
            title="Close Manual"
            aria-label="Close Manual"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hairline Editorial Tabs */}
        <div className="px-6 sm:px-8 border-b border-surface-border flex items-center gap-6 overflow-x-auto no-scrollbar shrink-0">
          {MANUAL_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const isActive = activeTab === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveTab(sec.id)}
                className={`shrink-0 inline-flex items-center gap-2 py-3.5 text-xs sm:text-sm font-medium border-b-2 transition-colors cursor-pointer -mb-px ${
                  isActive
                    ? 'border-foreground text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 px-6 sm:px-8 py-6 overflow-y-auto space-y-8">
          
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'OVERVIEW' && (
            <div className="space-y-8 animate-fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                {[
                  { num: '01', title: 'Lodge Complaint', desc: 'Type or speak civic issues. Add photos and auto-detect your municipal ward via GPS or pincode.' },
                  { num: '02', title: 'Live Tracking', desc: 'Receive your 10-digit MUM code. Track inspector notes and statutory SLA countdowns in real time.' },
                  { num: '03', title: 'Verified Closure', desc: 'Engineers submit Before and After photographic proof. Rate resolution satisfaction directly.' },
                ].map((step) => (
                  <div key={step.num} className="pt-4 border-t border-surface-border space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono tracking-[0.2em] text-[#7d6340] dark:text-[#d4b98c]">
                        {step.num}
                      </span>
                      <SpeakButton label={`Read step ${step.num}`} text={`Step ${step.num}. ${step.title}. ${step.desc}`} />
                    </div>
                    <h4 className="font-editorial text-xl font-normal text-foreground">{step.title}</h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">{step.desc}</p>
                  </div>
                ))}
              </div>

              {/* Roles Breakdown */}
              <div className="pt-6 border-t border-surface-border space-y-4">
                <div className="flex items-center gap-3">
                  <h3 className="text-[11px] font-mono uppercase tracking-[0.2em] text-muted-foreground">
                    Access Portals & User Roles
                  </h3>
                  <SpeakButton
                    label="Read access portals aloud"
                    text="Access portals and user roles. Citizen Desk: lodge grievances, track live tickets, rate resolutions, voice complaints. Field Engineers: assigned task queue, GPS route directions, upload proof photos. Authority HQ: ward heatmaps, statutory SLA monitors, team dispatch and citywide analytics."
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-2xl bg-surface-hover/50 border border-surface-border space-y-1.5">
                    <span className="text-xs font-semibold text-[#7d6340] dark:text-[#d4b98c]">Citizen Desk</span>
                    <p className="text-xs text-muted-foreground leading-relaxed">Lodge grievances, track live tickets, rate resolutions, voice complaints.</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-surface-hover/50 border border-surface-border space-y-1.5">
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Field Engineers</span>
                    <p className="text-xs text-muted-foreground leading-relaxed">Assigned task queue, GPS route directions, upload Before/After proof photos.</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-surface-hover/50 border border-surface-border space-y-1.5">
                    <span className="text-xs font-semibold text-foreground">Authority HQ</span>
                    <p className="text-xs text-muted-foreground leading-relaxed">Ward heatmaps, statutory SLA monitors, team dispatch & citywide analytics.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: HOW TO LODGE */}
          {activeTab === 'LODGE' && (
            <div className="space-y-6 animate-fade-in">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <h4 className="font-editorial text-2xl font-normal text-foreground">
                    3-Step Grievance Lodging Process
                  </h4>
                  <SpeakButton
                    label="Read 3-step lodging process"
                    text="Three-step grievance lodging process. Step 1, Select Location: pick your BMC municipal ward or tap Detect My GPS Location. Step 2, Describe Issue: type your problem or tap the microphone icon to speak in Marathi, Hindi, Bhojpuri, or English. Step 3, Upload Site Photo: attach clear photos for priority dispatch."
                  />
                </div>
                <div className="divide-y divide-surface-border border-t border-b border-surface-border text-xs sm:text-sm text-muted-foreground">
                  <div className="py-3.5 flex items-start gap-3">
                    <span className="font-mono text-[11px] text-[#7d6340] dark:text-[#d4b98c] pt-0.5">01</span>
                    <div>
                      <strong className="text-foreground font-medium">Select Location:</strong> Pick your BMC municipal ward (e.g. Ward K-West) or tap "Detect My GPS Location" for one-tap geo-pinning.
                    </div>
                  </div>
                  <div className="py-3.5 flex items-start gap-3">
                    <span className="font-mono text-[11px] text-[#7d6340] dark:text-[#d4b98c] pt-0.5">02</span>
                    <div>
                      <strong className="text-foreground font-medium">Describe Issue:</strong> Type your problem or tap the microphone icon to speak naturally in Marathi, Hindi, Bhojpuri, or English.
                    </div>
                  </div>
                  <div className="py-3.5 flex items-start gap-3">
                    <span className="font-mono text-[11px] text-[#7d6340] dark:text-[#d4b98c] pt-0.5">03</span>
                    <div>
                      <strong className="text-foreground font-medium">Upload Site Photo:</strong> Attach clear photos of the pothole, water leak, or overflowing bin to ensure priority field dispatch.
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-muted-foreground block">
                  Grievance Categories Handled
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  {[
                    { icon: Construction, label: 'Roads & Potholes' },
                    { icon: Droplets, label: 'Water Supply' },
                    { icon: Trash2, label: 'Solid Waste & Bins' },
                    { icon: Lightbulb, label: 'Streetlights' },
                    { icon: Waves, label: 'Drainage & Floods' },
                    { icon: Bug, label: 'Mosquito Fogging' },
                    { icon: Trees, label: 'Tree Trimming' },
                    { icon: ShieldAlert, label: 'Emergency Hazards' },
                  ].map((cat) => {
                    const CatIcon = cat.icon;
                    return (
                      <div key={cat.label} className="p-3 rounded-xl bg-surface-hover/50 border border-surface-border flex items-center gap-2 font-medium text-foreground">
                        <CatIcon className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c] shrink-0" />
                        <span>{cat.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: LIVE TRACKING */}
          {activeTab === 'TRACK' && (
            <div className="space-y-5 animate-fade-in">
              <div className="flex items-center gap-3">
                <h4 className="font-editorial text-2xl font-normal text-foreground">
                  Tracking Code Format & SLA Countdown
                </h4>
                <SpeakButton
                  label="Read live tracking guide"
                  text="Tracking Code Format and SLA Countdown. Every submitted grievance receives a unique 10-digit code formatted as M U M 2026 followed by four digits. Status moves from Pending Review, to In Progress when field engineering teams are dispatched, to Resolved and Closed with photographic proof."
                />
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Every submitted grievance receives a unique 10-digit code formatted as{' '}
                <code className="px-2 py-0.5 rounded bg-surface-hover font-mono font-semibold text-foreground border border-surface-border">
                  MUM-2026-XXXX
                </code>.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="p-4 rounded-2xl bg-surface-hover/50 border border-surface-border space-y-1.5">
                  <span className="text-xs font-mono uppercase tracking-wider text-amber-700 dark:text-amber-400 font-semibold">Pending Review</span>
                  <p className="text-xs text-muted-foreground leading-relaxed">Ticket auto-categorized and assigned to jurisdictional ward.</p>
                </div>
                <div className="p-4 rounded-2xl bg-surface-hover/50 border border-surface-border space-y-1.5">
                  <span className="text-xs font-mono uppercase tracking-wider text-[#7d6340] dark:text-[#d4b98c] font-semibold">In Progress</span>
                  <p className="text-xs text-muted-foreground leading-relaxed">Field engineering team dispatched to the location with work order.</p>
                </div>
                <div className="p-4 rounded-2xl bg-surface-hover/50 border border-surface-border space-y-1.5">
                  <span className="text-xs font-mono uppercase tracking-wider text-emerald-700 dark:text-emerald-400 font-semibold">Resolved & Closed</span>
                  <p className="text-xs text-muted-foreground leading-relaxed">Work completed on-site with Before/After photo proof uploaded.</p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: VOICE & AUDIO */}
          {activeTab === 'VOICE' && (
            <div className="space-y-5 animate-fade-in">
              <div className="flex items-center gap-3">
                <h4 className="font-editorial text-2xl font-normal text-foreground">
                  Voice Dictation & Read-Aloud Audio
                </h4>
                <SpeakButton
                  label="Read voice and audio guide"
                  text="Voice Dictation and Read-Aloud Audio. Citizens can speak complaints in English, Hindi, Marathi, or Bhojpuri using the one-tap microphone button, and listen to any section or full page using the Read Page bar or speaker icons."
                />
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Citizens can dictate complaints in their mother tongue and listen to any point across the website with built-in Text-to-Speech.
              </p>
              <div className="divide-y divide-surface-border border-t border-b border-surface-border text-xs sm:text-sm">
                <div className="py-3 flex items-center gap-2.5 text-foreground">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span><strong>1-Tap Mic Button:</strong> Available in the Citizen Desk complaint form and Assistant chat.</span>
                </div>
                <div className="py-3 flex items-center gap-2.5 text-foreground">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span><strong>Point-Level Read Aloud:</strong> Click the quiet speaker icon beside any heading, card, or SLA row to hear it read aloud.</span>
                </div>
                <div className="py-3 flex items-center gap-2.5 text-foreground">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span><strong>Full-Page Audio & Tap-to-Speak:</strong> Use the floating Listen bar at the bottom or press Alt+L anytime.</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: PWA & OFFLINE */}
          {activeTab === 'PWA' && (
            <div className="space-y-5 animate-fade-in">
              <div className="flex items-center gap-3">
                <h4 className="font-editorial text-2xl font-normal text-foreground">
                  Add SamadhanPoint to Your Device
                </h4>
                <SpeakButton
                  label="Read app installation instructions"
                  text="Add SamadhanPoint to your device. On Android Chrome, tap Install App in the top header or browser menu. On iOS Safari, tap Share and Add to Home Screen. On Desktop, click the install icon in the address bar. Complaints filed offline are saved locally and uploaded automatically once reconnected."
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-surface-hover/50 border border-surface-border space-y-1.5">
                  <span className="font-semibold text-foreground">Android (Chrome)</span>
                  <p className="text-muted-foreground leading-relaxed">Tap "Install App" in the header or browser menu → "Add to Home screen".</p>
                </div>
                <div className="p-4 rounded-2xl bg-surface-hover/50 border border-surface-border space-y-1.5">
                  <span className="font-semibold text-foreground">iOS (Safari)</span>
                  <p className="text-muted-foreground leading-relaxed">Tap the Share button at bottom → "Add to Home Screen".</p>
                </div>
                <div className="p-4 rounded-2xl bg-surface-hover/50 border border-surface-border space-y-1.5">
                  <span className="font-semibold text-foreground">Desktop (PC / Mac)</span>
                  <p className="text-muted-foreground leading-relaxed">Click the install icon in your browser address bar to install standalone.</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-800 dark:text-emerald-300">
                <WifiOff className="w-4 h-4 shrink-0" />
                <span><strong>Offline Filing:</strong> Complaints filed without network are saved locally and synced automatically when reconnected.</span>
              </div>
            </div>
          )}

          {/* TAB 6: SLA MATRIX */}
          {activeTab === 'SLA' && (
            <div className="space-y-4 animate-fade-in">
              <div className="flex items-center gap-3">
                <h4 className="font-editorial text-2xl font-normal text-foreground">
                  Statutory Service Timelines
                </h4>
                <SpeakButton
                  label="Read all statutory service timelines"
                  text={SLA_ROWS.map(r => `${r.issue}, ${r.dept}, deadline ${r.sla}, urgency ${r.urgency}`).join('. ')}
                />
              </div>
              <div className="rounded-2xl border border-surface-border overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-surface-hover/60 text-muted-foreground font-mono uppercase text-[10px] tracking-[0.14em] border-b border-surface-border">
                    <tr>
                      <th className="p-3.5 font-medium">Civic Issue</th>
                      <th className="p-3.5 font-medium">Department</th>
                      <th className="p-3.5 font-medium">Statutory SLA</th>
                      <th className="p-3.5 font-medium">Urgency</th>
                      <th className="p-3.5 text-right font-medium">Listen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border text-muted-foreground">
                    {SLA_ROWS.map((row) => (
                      <tr key={row.issue} className="hover:bg-surface-hover/40">
                        <td className="p-3.5 font-medium text-foreground">{row.issue}</td>
                        <td className="p-3.5">{row.dept}</td>
                        <td className="p-3.5 font-mono font-semibold text-[#7d6340] dark:text-[#d4b98c] tabular-nums">{row.sla}</td>
                        <td className={`p-3.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${row.tone}`}>{row.urgency}</td>
                        <td className="p-3.5 text-right">
                          <SpeakButton
                            label={`Read ${row.issue}`}
                            text={`${row.issue}, ${row.dept}. Statutory deadline ${row.sla}. Urgency ${row.urgency}.`}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 sm:px-8 py-4 bg-surface-hover/50 border-t border-surface-border flex items-center justify-between gap-3 shrink-0 text-xs">
          <div className="flex items-center gap-2 text-muted-foreground">
            <PhoneCall className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c]" />
            <span>24/7 BMC Control: <strong className="text-foreground font-mono">1916</strong></span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110] hover:opacity-90 font-medium transition-opacity cursor-pointer"
          >
            Close Manual
          </button>
        </div>

      </div>
    </div>
  );
};

