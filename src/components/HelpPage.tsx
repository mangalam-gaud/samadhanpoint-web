import React, { useState } from 'react';
import { UserSession } from '../types';
import {
  PhoneCall,
  Search,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Flame,
  Shield,
  Send,
  ArrowLeft,
} from 'lucide-react';
import { Logo } from './Logo';
import { SpeakButton } from './SpeakButton';

interface HelpPageProps {
  userSession?: UserSession | null;
  onNavigateToCitizen: (subTab?: 'NEW_COMPLAINT' | 'PUBLIC_LIST' | 'TRACK_STATUS') => void;
  onBackToLanding?: () => void;
}

export const HelpPage: React.FC<HelpPageProps> = ({ onNavigateToCitizen, onBackToLanding }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const emergencyContacts = [
    { name: 'Municipal Helpline', number: '1916', desc: '24x7 BMC Grievance Control', icon: PhoneCall },
    { name: 'Police Control Room', number: '100', desc: 'Emergency Law & Order', icon: Shield },
    { name: 'Fire & Rescue Service', number: '101', desc: 'Fire Hazards & Disasters', icon: Flame },
    { name: 'Disaster Cell (DM)', number: '108', desc: 'Flooding & Structural Collapse', icon: AlertTriangle },
  ];

  const workflowSteps = [
    {
      num: '01',
      title: 'Lodge Complaint',
      desc: 'Submit text, voice note, or photo proof in your language with automatic GPS and ward detection.',
    },
    {
      num: '02',
      title: 'Automated Triage',
      desc: 'Smart classification assigns the exact department, priority score, SLA deadline, and merges nearby duplicates.',
    },
    {
      num: '03',
      title: 'Officer Field Dispatch',
      desc: 'Assigned Ward Officer inspects the site and executes physical repairs before the statutory SLA expires.',
    },
    {
      num: '04',
      title: 'Verification & Closure',
      desc: 'Receive photographic completion proof with the option to rate the work or file an appeal within 7 days.',
    },
  ];

  const slaMatrix = [
    { category: 'Sanitation & Garbage Accumulation', sla: '12 Hours', priority: 'High', dept: 'Solid Waste Management' },
    { category: 'Water Contamination & Pipeline Burst', sla: '24 Hours', priority: 'Critical', dept: 'Hydraulic Engineer' },
    { category: 'Streetlight & Power Outage', sla: '24 Hours', priority: 'Medium', dept: 'Electrical & Lighting' },
    { category: 'Potholes & Dangerous Road Damage', sla: '48 Hours', priority: 'High', dept: 'Roads & Traffic' },
    { category: 'Drain Blockage & Sewage Overflow', sla: '24 Hours', priority: 'High', dept: 'Sewerage Operations' },
    { category: 'Illegal Encroachment / Admin Fraud', sla: '72 Hours', priority: 'Normal', dept: 'Encroachment & General Admin' },
  ];

  const faqs = [
    {
      q: 'How do I submit a grievance without registering or logging in?',
      a: 'You can submit a complaint directly from the Citizen Desk. Select your category, enter your location or auto-detect via GPS or pincode, attach photo proof or record audio in your native language, and submit. You receive a unique tracking code such as MUM-2026-88412.',
    },
    {
      q: 'How do I track the progress of my filed complaint?',
      a: 'Go to the Track Status tab in the Citizen Desk or tap Search in the top header. Enter your 10-character grievance ID to view live status updates, assigned municipal officer details, and official audit timestamps.',
    },
    {
      q: 'What is automated triage and duplicate detection?',
      a: 'Our portal classifies your complaint text or voice recording, assigns guaranteed SLA resolution deadlines, and detects nearby duplicate complaints to merge them into a unified operational cluster for faster action.',
    },
    {
      q: 'What happens if my complaint exceeds the SLA resolution timeline?',
      a: 'If an officer fails to resolve your grievance within the mandated Service Level Agreement timeframe, the system automatically escalates the ticket to the Zonal Joint Municipal Commissioner.',
    },
    {
      q: 'Can I file a complaint in Marathi, Hindi, or Bhojpuri?',
      a: 'Yes. The portal supports English, Hindi, Marathi, and Bhojpuri. You can speak or type in your language, and it translates seamlessly for municipal officers while preserving your original words.',
    },
    {
      q: 'What if I am dissatisfied with the officer resolution?',
      a: 'If a grievance is closed but the issue persists, click File Appeal on your grievance status page within 7 days to reopen and escalate the ticket to senior municipal supervisors.',
    },
  ];

  const filteredFaqs = faqs.filter(
    f => f.q.toLowerCase().includes(searchQuery.toLowerCase()) || f.a.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-background text-foreground py-8 px-4 sm:px-6 lg:px-8 space-y-14 max-w-6xl mx-auto">
      {onBackToLanding && (
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface hover:bg-surface-hover border border-surface-border text-foreground text-xs font-medium transition-colors cursor-pointer group"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c] group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Portal Home</span>
          </button>
        </div>
      )}

      {/* Editorial Hero Header */}
      <header className="pb-10 border-b border-surface-border space-y-5">
        <div className="flex items-center gap-3">
          <Logo collapsed={true} />
          <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c]">
            Citizen Guidance & Emergency Support
          </span>
          <SpeakButton
            size="md"
            label="Read help hub introduction aloud"
            text="Citizen Guidance and Emergency Support. How can we assist you today? Learn how to lodge complaints, track guaranteed SLA turnarounds, contact 24 by 7 emergency helplines, or listen to step-by-step guidance."
          />
        </div>

        <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-normal text-foreground tracking-tight leading-[1.05] max-w-3xl">
          How can we assist you today?
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
          Clear answers for lodging civic complaints, tracking guaranteed turnaround times, and reaching Mumbai emergency helplines.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            onClick={() => onNavigateToCitizen('NEW_COMPLAINT')}
            className="px-6 py-3 bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110] hover:opacity-90 font-medium rounded-full text-sm flex items-center gap-2 transition-opacity cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>File a Grievance</span>
          </button>

          <button
            onClick={() => onNavigateToCitizen('TRACK_STATUS')}
            className="px-6 py-3 bg-surface hover:bg-surface-hover border border-surface-border text-foreground font-medium rounded-full text-sm flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4 text-[#7d6340] dark:text-[#d4b98c]" />
            <span>Track Complaint Status</span>
          </button>
        </div>
      </header>

      {/* Emergency Helplines Hairline Strip */}
      <section className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c] block">
              Direct Dispatch
            </span>
            <div className="flex items-center gap-3">
              <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-foreground">
                24×7 Emergency Helplines
              </h2>
              <SpeakButton
                label="Read all emergency helplines aloud"
                text={`24 by 7 Emergency Helplines. ${emergencyContacts.map(c => `${c.name}: dial ${c.number}, for ${c.desc}`).join('. ')}.`}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-2 border-t border-surface-border">
          {emergencyContacts.map((item, idx) => {
            const IconComp = item.icon;
            return (
              <div
                key={idx}
                className="pt-5 flex flex-col justify-between gap-3 group"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-muted-foreground">
                    {item.name}
                  </span>
                  <SpeakButton
                    label={`Read ${item.name} helpline`}
                    text={`${item.name}. Dial ${item.number}. ${item.desc}.`}
                  />
                </div>
                <a
                  href={`tel:${item.number}`}
                  className="font-editorial text-4xl sm:text-5xl font-normal text-foreground hover:text-[#7d6340] dark:hover:text-[#d4b98c] transition-colors tabular-nums tracking-tight flex items-baseline gap-2.5"
                >
                  <span>{item.number}</span>
                  <IconComp className="w-4 h-4 text-[#7d6340] dark:text-[#d4b98c] opacity-75" />
                </a>
                <span className="text-xs text-muted-foreground">{item.desc}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4-Step Resolution Workflow */}
      <section className="pt-10 border-t border-surface-border space-y-8">
        <div className="space-y-1">
          <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c] block">
            How It Works
          </span>
          <div className="flex items-center gap-3">
            <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-foreground">
              Four-Step Resolution Workflow
            </h2>
            <SpeakButton
              label="Read all four workflow steps aloud"
              text={`Four-Step Resolution Workflow. ${workflowSteps.map(s => `Step ${s.num}, ${s.title}: ${s.desc}`).join(' ')}`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {workflowSteps.map((step) => (
            <div key={step.num} className="pt-5 border-t border-surface-border space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono tracking-[0.2em] text-[#7d6340] dark:text-[#d4b98c]">
                  {step.num}
                </span>
                <SpeakButton
                  label={`Read step ${step.num}: ${step.title}`}
                  text={`Step ${step.num}. ${step.title}. ${step.desc}`}
                />
              </div>
              <h3 className="font-editorial text-2xl font-normal text-foreground">
                {step.title}
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Guaranteed SLA Turnaround Matrix */}
      <section className="pt-10 border-t border-surface-border space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c] block">
              Citizen Service Guarantee Charter
            </span>
            <div className="flex items-center gap-3">
              <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-foreground">
                Guaranteed SLA Turnaround Matrix
              </h2>
              <SpeakButton
                label="Read all SLA turnaround deadlines aloud"
                text={`Guaranteed SLA Turnaround Matrix. ${slaMatrix.map(item => `${item.category}, handled by ${item.dept}, ${item.priority} priority, deadline ${item.sla}`).join('. ')}.`}
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto bg-surface border border-surface-border rounded-2xl">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-surface-hover/60 text-muted-foreground font-mono uppercase text-[10px] tracking-[0.16em] border-b border-surface-border">
              <tr>
                <th className="py-3.5 px-5 font-medium">Grievance Category</th>
                <th className="py-3.5 px-5 font-medium">Responsible Department</th>
                <th className="py-3.5 px-5 font-medium">Priority</th>
                <th className="py-3.5 px-5 font-medium">Max Deadline</th>
                <th className="py-3.5 px-4 text-right font-medium">Listen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {slaMatrix.map((item, i) => (
                <tr key={i} className="hover:bg-surface-hover/40 transition-colors">
                  <td className="py-4 px-5 font-medium text-foreground">{item.category}</td>
                  <td className="py-4 px-5 text-muted-foreground">{item.dept}</td>
                  <td className="py-4 px-5">
                    <span
                      className={`text-[11px] font-mono uppercase tracking-wider font-semibold ${
                        item.priority === 'Critical'
                          ? 'text-rose-700 dark:text-rose-400'
                          : item.priority === 'High'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-[#7d6340] dark:text-[#d4b98c]'
                      }`}
                    >
                      {item.priority}
                    </span>
                  </td>
                  <td className="py-4 px-5 font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {item.sla}
                  </td>
                  <td className="py-4 px-4 text-right">
                    <SpeakButton
                      label={`Read ${item.category} SLA`}
                      text={`${item.category}. Handled by ${item.dept}. Priority ${item.priority}. Maximum resolution deadline is ${item.sla}.`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section className="pt-10 border-t border-surface-border space-y-6 pb-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c] block">
              Questions & Answers
            </span>
            <div className="flex items-center gap-3">
              <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-foreground">
                Frequently Asked Questions
              </h2>
              <SpeakButton
                label="Read all FAQs aloud"
                text={filteredFaqs.map(f => `${f.q} ${f.a}`).join(' ')}
              />
            </div>
          </div>

          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search help topics..."
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-full bg-surface border border-surface-border text-foreground placeholder:text-muted-foreground focus:border-[#7d6340] dark:focus:border-[#d4b98c] outline-none"
            />
          </div>
        </div>

        <div className="divide-y divide-surface-border border-t border-b border-surface-border">
          {filteredFaqs.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No matching help topics found.</p>
          ) : (
            filteredFaqs.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div key={index} className="py-1">
                  <div className="flex items-center justify-between gap-4 py-4">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                      className="flex-1 text-left flex items-center justify-between gap-4 cursor-pointer group"
                    >
                      <span className="font-medium text-sm sm:text-base text-foreground group-hover:text-[#7d6340] dark:group-hover:text-[#d4b98c] transition-colors">
                        {faq.q}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-[#7d6340] dark:text-[#d4b98c] shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
                      )}
                    </button>
                    <SpeakButton
                      label={`Read FAQ: ${faq.q}`}
                      text={`${faq.q} ${faq.a}`}
                    />
                  </div>

                  {isOpen && (
                    <div className="pb-5 pr-10 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
};

