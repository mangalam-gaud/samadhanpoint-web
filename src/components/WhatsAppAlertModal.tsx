import React, { useState } from 'react';
import { 
  MessageSquare, Check, CheckCheck, Share2, ArrowRight, 
  Send, PhoneCall, Bot, ShieldCheck, Clock, MapPin, Camera, Star
} from 'lucide-react';
import { LanguageCode } from '../types';
import { ThemedModal } from './ThemedModal';

interface WhatsAppAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  trackingCode: string;
  citizenName: string;
  categoryName: string;
  slaHours: number;
  language: LanguageCode;
}

export const WhatsAppAlertModal: React.FC<WhatsAppAlertModalProps> = ({
  isOpen,
  onClose,
  trackingCode,
  citizenName,
  categoryName,
  slaHours,
  language,
}) => {
  const [activeMessageType, setActiveMessageType] = useState<'LODGED' | 'DISPATCH' | 'RESOLVED' | 'INTERACTIVE'>('LODGED');

  // Multilingual WhatsApp message templates for all 4 redressal milestones
  const getMessageContent = () => {
    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    if (activeMessageType === 'LODGED') {
      if (language === 'mr') {
        return {
          title: 'तक्रार नोंदणी संदेश (Milestone 1)',
          text: `महानगरपालिका नागरिक मित्र 🏛️ [अधिकृत सेवा]\n\nनमस्कार ${citizenName},\nतुमची तक्रार यशस्वीपणे नोंदवली गेली आहे.\n\n📌 तक्रार क्रमांक: *${trackingCode}*\n🏢 विभाग: *${categoryName}*\n⏱️ कायदेशीर निराकरण वेळ (SLA): *${slaHours} तास*\n\nतक्रारीचा मागोवा घेण्यासाठी हा कोड वापरा. आम्ही लवकरच पुढील अपडेट पाठवू.`,
          time: timeNow
        };
      }
      if (language === 'hi') {
        return {
          title: 'शिकायत पंजीकरण संदेश (Milestone 1)',
          text: `नगर निगम नागरिक मित्र 🏛️ [सत्यापित खाता]\n\nनमस्ते ${citizenName},\nआपकी नागरिक शिकायत सफलतापूर्वक दर्ज कर ली गई है।\n\n📌 ट्रैकिंग कोड: *${trackingCode}*\n🏢 विभाग: *${categoryName}*\n⏱️ वैधानिक निवारण समय (SLA): *${slaHours} घंटे*\n\nलाइव स्थिति ट्रैक करने के लिए इस कोड का उपयोग करें।`,
          time: timeNow
        };
      }
      if (language === 'bho') {
        return {
          title: 'समस्या पंजीकरण संदेश (Milestone 1)',
          text: `नगर निगम नागरिक मित्र 🏛️ [प्रमाणित सेवा]\n\nप्रणाम ${citizenName},\nरउवा के शिकायत सफलतापूर्वक दर्ज हो गइल बा।\n\n📌 ट्रैकिंग नंबर: *${trackingCode}*\n🏢 विभाग: *${categoryName}*\n⏱️ निवारण सीमा (SLA): *${slaHours} घंटा*\n\nपोर्टल पर स्थिति जांचे खातिर एह कोड के इस्तेमाल करीं।`,
          time: timeNow
        };
      }
      return {
        title: 'Ticket Lodged Alert (Milestone 1)',
        text: `BMC Nagrik Mitra Citizen Desk 🏛️ [Verified Business]\n\nNamaste ${citizenName},\nYour civic complaint has been registered & sequenced.\n\n📌 Tracking Code: *${trackingCode}*\n🏢 Department: *${categoryName}*\n⏱️ Guaranteed SLA Resolution: *${slaHours} Hours*\n\nYou will receive live field technician dispatch updates here.`,
        time: timeNow
      };
    }

    if (activeMessageType === 'DISPATCH') {
      if (language === 'mr') {
        return {
          title: 'क्षेत्रीय कर्मचारी रवाना (Milestone 2)',
          text: `महानगरपालिका फील्ड अपडेट 👷‍♂️\n\nनमस्कार ${citizenName},\nतुमच्या तक्रार *${trackingCode}* साठी क्षेत्रीय अभियंता नेमण्यात आले आहेत.\n\n👤 कर्मचारी: *रमेश शिंदे (Roads Crew 4)*\n📞 संपर्क: +91 98200 45678\n⏱️ अंदाजे आगमन वेळ (ETA): *४५ मिनिटे*\n\nअभियंता घटनास्थळी पोहोचत आहेत.`,
          time: timeNow
        };
      }
      if (language === 'hi') {
        return {
          title: 'फील्ड टीम रवाना संदेश (Milestone 2)',
          text: `नगर निगम फील्ड अपडेट 👷‍♂️\n\nनमस्ते ${citizenName},\nआपकी शिकायत *${trackingCode}* पर फील्ड इंजीनियर रवाना हो गए हैं।\n\n👤 कर्मचारी: *रमेश शिंदे (रोड्स क्रू ४)*\n📞 संपर्क: +91 98200 45678\n⏱️ अनुमानित आगमन समय (ETA): *४५ मिनट*\n\nतकनीशियन आपके बताए पते पर पहुंच रहे हैं।`,
          time: timeNow
        };
      }
      return {
        title: 'Field Worker Dispatched (Milestone 2)',
        text: `BMC Ground Operations Hub 👷‍♂️\n\nHello ${citizenName},\nField technician assigned to your ticket *${trackingCode}*.\n\n👤 Field Officer: *Ramesh Shinde (Crew 4)*\n📞 Official Mobile: +91 98200 45678\n⏱️ Estimated GPS Arrival (ETA): *45 mins*\n\nLive ground inspection is underway.`,
        time: timeNow
      };
    }

    if (activeMessageType === 'RESOLVED') {
      if (language === 'mr') {
        return {
          title: 'समस्या निवारण व पुरावा (Milestone 3)',
          text: `महानगरपालिका कार्यपूर्ती सूचना ✅\n\nप्रिय नागरिक ${citizenName},\nतक्रार *${trackingCode}* चे काम यशस्वीपणे पूर्ण झाले आहे.\n\n📸 काम पूर्ण झाल्याचे फोटो पोर्टलवर अपलोड केले आहेत.\n⭐ कृपया कामाचे समाधान रेटिंग नोंदवा: reply *RATE 5* किंवा *RATE 1*\n\nनागरिक सेवेसाठी सदैव तत्पर!`,
          time: timeNow
        };
      }
      if (language === 'hi') {
        return {
          title: 'समस्या निवारण व फोटो प्रमाण (Milestone 3)',
          text: `नगर निगम कार्य पूर्णता सूचना ✅\n\nनमस्ते ${citizenName},\nआपकी शिकायत *${trackingCode}* का काम सफलता से पूरा हो चुका है।\n\n📸 कार्य समाप्ति के फोटो पोर्टल पर उपलब्ध हैं।\n⭐ अपना फीडबैक देने के लिए लिखें: *RATE 5*\n\nस्वच्छ और सुरक्षित नगर के लिए धन्यवाद!`,
          time: timeNow
        };
      }
      return {
        title: 'Work Completed & Photo Proof (Milestone 3)',
        text: `BMC Redressal Completed ✅\n\nHello ${citizenName},\nYour grievance *${trackingCode}* has been RESOLVED on site.\n\n📸 Before & after resolution photos verified by Ward Quality Inspector.\n⭐ Rate your satisfaction: Reply *RATE 5* (Excellent) or *RATE 1* (Unsatisfied).\n\nThank you for partnering in city betterment!`,
        time: timeNow
      };
    }

    // INTERACTIVE 2-WAY BOT
    return {
      title: 'Interactive 2-Way Bot (SMS / WhatsApp)',
      text: `🤖 BMC Nagrik AI WhatsApp Bot (24x7)\n\nYou can reply with quick commands at any time:\n\n• *STATUS ${trackingCode}* -> Instant ticket progress\n• *WARD* -> Ward K-West emergency numbers\n• *PHOTO* -> View verified repair completion pictures\n• *RATE 5* -> Submit 5-star citizen satisfaction score\n• *LANG HI* -> Switch notifications to Hindi / Marathi`,
      time: timeNow
    };
  };

  const message = getMessageContent();

  return (
    <ThemedModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="lg"
      bodyClassName="p-5 sm:p-7 space-y-5"
    >
      {/* Modal Header */}
      <div className="flex items-center justify-between border-b border-surface-border pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground flex items-center gap-2">
              <span>What are WhatsApp Updates & Messages?</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 text-[10px] font-extrabold font-mono">
                OFFICIAL HELPLINE
              </span>
            </h3>
            <p className="text-xs text-muted-foreground">
              Direct automated citizen updates via verified Municipal WhatsApp Business API
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-full bg-surface-hover hover:bg-slate-200 dark:hover:bg-slate-800 flex items-center justify-center text-muted-foreground hover:text-foreground text-xs font-bold transition-colors cursor-pointer"
        >
          ✕
        </button>
      </div>

      {/* Educational Explanation Box */}
      <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs space-y-2">
        <div className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 text-xs sm:text-sm">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>How Municipal WhatsApp Alerts Work for Citizens</span>
        </div>
        <p className="text-foreground/80 leading-relaxed text-[11px] sm:text-xs">
          Instead of having to manually check websites or install heavy apps, the municipal redressal engine sends real-time WhatsApp alerts directly to your phone at each milestone of your grievance lifecycle. Messages are encrypted, verified, and completely free of charge.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px] font-semibold text-emerald-900 dark:text-emerald-200">
          <div className="p-2 rounded-xl bg-surface/80 border border-emerald-500/20">
            ✓ Instant Ticket ID
          </div>
          <div className="p-2 rounded-xl bg-surface/80 border border-emerald-500/20">
            ✓ Field Crew Live ETA
          </div>
          <div className="p-2 rounded-xl bg-surface/80 border border-emerald-500/20">
            ✓ Before/After Photos
          </div>
          <div className="p-2 rounded-xl bg-surface/80 border border-emerald-500/20">
            ✓ 2-Way Reply Bot
          </div>
        </div>
      </div>

      {/* Milestone Tabs Selector */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-surface-hover rounded-2xl border border-surface-border text-xs">
        <button
          type="button"
          onClick={() => setActiveMessageType('LODGED')}
          className={`flex-1 min-w-[120px] py-2 px-3 rounded-xl font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 text-[11px] ${
            activeMessageType === 'LODGED'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>1. Lodged Alert</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMessageType('DISPATCH')}
          className={`flex-1 min-w-[120px] py-2 px-3 rounded-xl font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 text-[11px] ${
            activeMessageType === 'DISPATCH'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <MapPin className="w-3.5 h-3.5" />
          <span>2. Crew Dispatched</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMessageType('RESOLVED')}
          className={`flex-1 min-w-[120px] py-2 px-3 rounded-xl font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 text-[11px] ${
            activeMessageType === 'RESOLVED'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>3. Photo Proof Fix</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMessageType('INTERACTIVE')}
          className={`flex-1 min-w-[120px] py-2 px-3 rounded-xl font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 text-[11px] ${
            activeMessageType === 'INTERACTIVE'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Bot className="w-3.5 h-3.5" />
          <span>4. 2-Way Bot</span>
        </button>
      </div>

      {/* Realistic WhatsApp Chat Preview Window */}
      <div className="bg-[#0b141a] border border-[#222e35] rounded-xl p-4 sm:p-5 space-y-3.5 shadow-lg">
        <div className="flex items-center justify-between border-b border-[#222e35] pb-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-emerald-600 flex items-center justify-center text-white font-black text-xs shadow-md">
              BMC
            </div>
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <span>BMC Nagrik Mitra Citizen Desk</span>
                <span className="w-3.5 h-3.5 rounded-full bg-emerald-500 text-[#0b141a] text-[9px] font-black flex items-center justify-center">✓</span>
              </div>
              <div className="text-[10px] text-emerald-400 font-medium">Official Verified Municipal Bot • +91 86574 44000</div>
            </div>
          </div>
          <span className="text-[10px] font-mono font-bold text-slate-400 bg-[#1f2c34] px-2 py-0.5 rounded-md">
            {message.title}
          </span>
        </div>

        {/* Bubble */}
        <div className="bg-[#1f2c34] text-white text-xs sm:text-[13px] p-4 rounded-2xl rounded-tl-none space-y-2.5 whitespace-pre-line leading-relaxed font-sans shadow-md border border-[#2a3942]/60">
          <div>{message.text}</div>
          <div className="flex items-center justify-end gap-1 text-[10px] text-slate-400 pt-1">
            <span>{message.time}</span>
            <CheckCheck className="w-3.5 h-3.5 text-brand-400" />
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-2">
        <a
          href={`https://api.whatsapp.com/send?text=${encodeURIComponent(message.text)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full sm:flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
        >
          <Share2 className="w-4 h-4" />
          <span>Open Live Simulator in WhatsApp</span>
        </a>
        <button
          type="button"
          onClick={onClose}
          className="w-full sm:w-auto px-6 py-3 bg-surface-hover hover:bg-slate-200 dark:hover:bg-slate-800 text-foreground font-bold rounded-xl text-xs transition-colors cursor-pointer border border-surface-border"
        >
          Close Preview
        </button>
      </div>
    </ThemedModal>
  );
};

