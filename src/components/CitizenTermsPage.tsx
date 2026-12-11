import React, { useState, useMemo } from 'react';
import {
  ShieldCheck,
  FileText,
  CheckCircle2,
  AlertCircle,
  Download,
  Printer,
  Search,
  Globe2,
  Lock,
  Eye,
  Bell,
  Scale,
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  UserCheck,
  Building2,
  FileCheck,
  CheckSquare,
  Square,
  ExternalLink,
  Info,
  QrCode,
  BadgeCheck,
  Clock,
  ThumbsUp,
  XCircle,
  HelpCircle
} from 'lucide-react';
import { Logo } from './Logo';
import { LanguageCode, SUPPORTED_LANGUAGES } from '../types';
import { SpeakButton } from './SpeakButton';

export interface TermsAgreementData {
  agreedAt: string;
  version: string;
  citizenName: string;
  identityAffirmed: boolean;
  dpdpConsent: boolean;
  goodFaithAgreed: boolean;
  notificationConsent: boolean;
  verificationHash: string;
  ipAddress?: string;
}

interface CitizenTermsPageProps {
  citizenName?: string;
  citizenEmail?: string;
  citizenMobile?: string;
  citizenWard?: string;
  citizenId?: string;
  lang?: LanguageCode;
  variant?: 'page' | 'modal';
  onAgree: (agreementData: TermsAgreementData) => void;
  onDecline?: () => void;
  onBack?: () => void;
}

type TabType = 'summary' | 'privacy' | 'terms' | 'sla';

interface TermSection {
  id: string;
  number: string;
  category: 'privacy' | 'terms' | 'sla';
  icon: React.ElementType;
  title: Record<LanguageCode, string>;
  summary: Record<LanguageCode, string>;
  legalRef: string;
  clauses: Record<LanguageCode, string[]>;
}

const TERMS_SECTIONS: TermSection[] = [
  {
    id: 'privacy-purpose',
    number: '01',
    category: 'privacy',
    icon: Lock,
    title: {
      en: '1. Purpose Limitation & Data Minimization (DPDP Act 2023)',
      hi: '1. उद्देश्य सीमा एवं न्यूनतम डेटा संग्रह (DPDP अधिनियम 2023)',
      mr: '1. माहिती वापर मर्यादा व डेटा संरक्षण (DPDP कायदा २०२३)',
      bho: '1. डेटा सुरक्षा आ खाली काम खातिर उपयोग'
    },
    summary: {
      en: 'We only collect your phone number, GPS coordinates, and photos to dispatch municipal repair crews and update you.',
      hi: 'हम केवल शिकायत समाधान, फील्ड वर्कर भेजने और अपडेट देने के लिए ही आपका नंबर और फोटो लेते हैं।',
      mr: 'आम्ही केवळ तक्रार निवारण आणि क्षेत्रीय पाहणीसाठीच आपला फोन नंबर, प्रभाग व फोटो वापरतो.',
      bho: 'खाली शिकायत की जांच आ समाधान खातिर राउर फोन नंबर आ फोटो लिहल जाला।'
    },
    legalRef: 'Digital Personal Data Protection Act 2023 (Sec 4, 6) & IT Act 2000',
    clauses: {
      en: [
        'Strict Purpose Limitation: Your contact phone number, residential ward, email, and GPS coordinates are collected solely to dispatch municipal engineers, verify civic repairs on-ground, and deliver real-time WhatsApp/SMS status alerts.',
        'Zero Commercial Monetization: SamadhanPoint NEVER sells, rents, leases, or trades your personal data to commercial advertisers, marketing brokers, or third-party data aggregators.',
        'Scoped Role-Based Access: Only the assigned Ward Officer, Department Junior Engineer, and field repair staff working on your specific ticket are granted temporary access to your contact details.',
        'Automated Public Redaction: In public transparency dashboards, open complaint maps, and civic reports, your phone number and precise house/flat address are automatically redacted to protect your privacy.'
      ],
      hi: [
        'उद्देश्य सीमा: आपका मोबाइल नंबर, पता और जीपीएस स्थान केवल नगर निगम कर्मचारियों को भेजने और शिकायत निवारण अपडेट्स के लिए उपयोग किया जाता है।',
        'शून्य व्यावसायिक बिक्री: SamadhanPoint आपका व्यक्तिगत डेटा कभी भी किसी विज्ञापन कंपनी या तीसरे पक्ष को नहीं बेचता।',
        'सीमित विभागीय पहुंच: केवल आपकी शिकायत का निवारण करने वाले संबंधित वार्ड अधिकारी और फील्ड स्टाफ को ही आवश्यक विवरण देखने की अनुमति है।',
        'सार्वजनिक गोपनीयता: सार्वजनिक डैशबोर्ड और नक्शों पर आपकी पहचान व फोन नंबर को पूरी तरह सुरक्षित और गुप्त रखा जाता है।'
      ],
      mr: [
        'उद्देश्य मर्यादा: आपला मोबाईल क्रमांक, पत्ता आणि जीपीएस स्थान केवळ तक्रार निवारण व क्षेत्रीय पाहणीसाठीच वापरले जाते.',
        'व्यावसायिक विक्रीस बंदी: SamadhanPoint नागरिकांचा वैयक्तिक डेटा कोणत्याही व्यावसायिक कंपनीला विकत किंवा भाड्याने देत नाही.',
        'मर्यादित प्रवेश: फक्त संबंधित प्रभाग अधिकारी व नियुक्त क्षेत्रीय कर्मचाऱ्यासच आवश्यक माहिती पाहण्याची परवानगी असते.',
        'सार्वजनिक अनामितीकरण: खुल्या नकाशांवर नागरिकांचा मोबाईल क्रमांक व घराचा पत्ता पूर्णपणे गुप्त ठेवला जातो.'
      ],
      bho: [
        'उद्देश्य सीमा: राउर फोन नंबर आ पता खाली शिकायत के समाधान खातिर इस्तेमाल होई।',
        'डेटा ना बेचल: राउर कवनों जानकारी बाहरी कंपनी के ना बेचला जाई।',
        'सुरक्षित पहुंच: खाली काम करे वाला अधिकारी आ वर्कर के राउर जानकारी मिले के अनुमति बा।',
        'पब्लिक प्राइवेसी: पब्लिक डैशबोर्ड पर फोन नंबर आ घर के पता छुपा के राखल जाला।'
      ]
    }
  },
  {
    id: 'privacy-rights',
    number: '02',
    category: 'privacy',
    icon: ShieldCheck,
    title: {
      en: '2. Citizen Data Rights: Right to View, Update & Erase',
      hi: '2. नागरिक डेटा अधिकार: देखने, सुधारने एवं हटाने का अधिकार',
      mr: '2. नागरिक डेटा हक्क: पाहण्याचा, अद्ययावत करण्याचा व हटवण्याचा अधिकार',
      bho: '2. नागरिक डेटा अधिकार: देखे, सुधारे आ हटावे के अधिकार'
    },
    summary: {
      en: 'Under Indian law, you have full authority to view, correct, or request deletion of your account records.',
      hi: 'भारतीय कानून के तहत, आपको अपने खाते के विवरण देखने, सुधारने और हटाने का पूरा अधिकार है।',
      mr: 'भारतीय कायद्यानुसार आपल्या खात्यातील माहिती तपासण्याचा, दुरुस्त करण्याचा व हटवण्याचा पूर्ण अधिकार नागरिकास आहे.',
      bho: 'रउआ जब चाहीं तब आपन प्रोफाइल जानकारी देख सकत बानी, सुधार सकत बानी भा डिलीट करे के अनुरोध कर सकत बानी।'
    },
    legalRef: 'DPDP Act 2023 (Sec 11, 12, 13) & RTI Act 2005',
    clauses: {
      en: [
        'Right to Information & Summary: You have the right to request a complete export of all grievances, photo audits, and personal metadata stored in your citizen profile at any time.',
        'Right to Correction & Updating: You can modify your registered residential ward, display name, language preferences, and notification channels in your profile settings.',
        'Right to Grievance Redressal with Data Protection Officer (DPO): If you suspect unauthorized access or misuse of your contact details, you may escalate directly to the Municipal Data Protection Officer (dpo@samadhanpoint.gov.in).',
        'Statutory Audit Retention: Closed complaint records and before/after verification photos are archived securely for audit and compliance with the Maharashtra Right to Public Services Act.'
      ],
      hi: [
        'जानकारी का अधिकार: आप किसी भी समय अपने प्रोफाइल में दर्ज सभी शिकायतों और फोटो का रिकॉर्ड देख सकते हैं।',
        'सुधार का अधिकार: आप अपनी प्रोफाइल सेटिंग्स में अपना नाम, वार्ड, भाषा और सूचना वरीयताओं को अपडेट कर सकते हैं।',
        'डेटा संरक्षण अधिकारी से शिकायत: डेटा के दुरुपयोग की स्थिति में आप नगर निगम के डेटा संरक्षण अधिकारी (DPO) से सीधा संपर्क कर सकते हैं।',
        'ऑडिट रिकॉर्ड: कार्य पूर्ण होने के बाद रिकॉर्ड्स को वैधानिक नियमों के अनुसार सुरक्षित रखा जाता है।'
      ],
      mr: [
        'माहितीचा हक्क: आपण आपल्या खात्यातील सर्व तक्रारींचा व छायाचित्रांचा संपूर्ण तपशील कधीही तपासू शकता.',
        'माहिती अद्ययावत करण्याचा हक्क: आपण आपले नाव, प्रभाग, भाषा आणि सूचना पर्याय बदलू शकता.',
        'तक्रार निवारण: डेटा गैरवापराची शंका असल्यास आपण मनपा डेटा संरक्षण अधिकाऱ्याकडे (DPO) दाद मागू शकता.',
        'ऑडिट अभिलेख: सर्व पूर्ण झालेली कामे प्रशासकीय तपासणीसाठी कायदेशीररीत्या सुरक्षित जतन केली जातात.'
      ],
      bho: [
        'जानकारी के अधिकार: रउआ आपन सगरी शिकायत के रिकॉर्ड कभी भी देख सकत बानी।',
        'सुधार के अधिकार: रउआ आपन नाम, वार्ड आ भाषा जब चाहीं बदल सकत बानी।',
        'अधिकारी से संपर्क: कौनों परेशानी भइला पर डेटा प्रोटेक्शन ऑफिसर से शिकायत कर सकत बानी।'
      ]
    }
  },
  {
    id: 'terms-identity',
    number: '03',
    category: 'terms',
    icon: UserCheck,
    title: {
      en: '3. Citizen Digital Identity & Verifiable Credentials',
      hi: '3. नागरिक डिजिटल पहचान एवं सत्यापन योग्य क्रेडेंशियल',
      mr: '3. नागरिक डिजिटल ओळख व पडताळणीयोग्य ओळखपत्र',
      bho: '3. नागरिक डिजिटल पहचान आ सत्यापन योग्य क्रेडेंशियल'
    },
    summary: {
      en: 'Issuance of a unique Municipal Citizen ID (CIT-ID) linked to your verified mobile number.',
      hi: 'सत्यापित मोबाइल नंबर से जुड़ी विशिष्ट नागरिक आईडी (CIT-ID) जारी की जाती है।',
      mr: 'पडताळणी केलेल्या मोबाईल क्रमांकाशी जोडलेले अधिकृत नागरिक ओळखपत्र (CIT-ID).',
      bho: 'सत्यापित मोबाइल नंबर से जुड़ल एगो आधिकारिक नागरिक आईडी जारी कईल जाला।'
    },
    legalRef: 'IT Act 2000 (Sec 43A, 66C) & MMC Act 1888',
    clauses: {
      en: [
        'Authoritative Citizen ID: Each registered resident is issued a unique Digital Citizen ID (CIT-ID) linked to their verified phone number and residential ward jurisdiction.',
        'Prohibition of Impersonation: Impersonating municipal engineers, sanitary inspectors, elected ward corporators, or other citizens is strictly prohibited and constitutes an offence under the Information Technology Act, 2000.',
        'Account Confidentiality: You are responsible for safeguarding your login sessions. Accounts exhibiting automated bot script activity will be suspended automatically.'
      ],
      hi: [
        'आधिकारिक नागरिक आईडी: प्रत्येक नागरिक को उनके सत्यापित मोबाइल नंबर और वार्ड से जुड़ी एक आधिकारिक नागरिक आईडी जारी की जाती है।',
        'फर्जी पहचान पर रोक: किसी अन्य व्यक्ति या निगम अधिकारी के नाम पर फर्जी प्रोफाइल बनाना आईटी अधिनियम 2000 के तहत दंडनीय अपराध है।',
        'खाता सुरक्षा: अपने खाते की सुरक्षा बनाए रखना आपकी जिम्मेदारी है। बॉट गतिविधि पाए जाने पर खाता तुरंत निलंबित किया जाएगा।'
      ],
      mr: [
        'अधिकृत ओळखपत्र: प्रत्येक नागरिकास त्यांच्या पडताळणी केलेल्या मोबाईल क्रमांकाशी जोडलेले एकच अधिकृत नागरिक ओळखपत्र दिले जाते.',
        'बनावट ओळखीस प्रतिबंध: खोटी ओळख सांगणे किंवा दुसऱ्याच्या नावाने खाते बनवणे माहिती तंत्रज्ञान कायदा २००० अन्वये गुन्हा आहे.',
        'खात्याची सुरक्षितता: आपल्या खात्याची गोपनीयता राखणे आवश्यक आहे. संशयास्पद खाती तात्काळ निलंबित केली जातात.'
      ],
      bho: [
        'नागरिक आईडी: हर नागरिक के मोबाइल नंबर से जुड़ल एगो आधिकारिक आईडी जारी कईल जाला।',
        'फर्जी पहचान ना बनावल: दूसरा के नाम से फर्जी खाता बनावल कानूनन अपराध बा।'
      ]
    }
  },
  {
    id: 'terms-good-faith',
    number: '04',
    category: 'terms',
    icon: Scale,
    title: {
      en: '4. Good-Faith Reporting & Zero Tolerance for Staff Abuse',
      hi: '4. सद्भावनापूर्ण रिपोर्टिंग एवं कर्मचारियों से दुर्व्यवहार पर शून्य सहनशीलता',
      mr: '4. सद्भावनेने तक्रार नोंदणी व कर्मचाऱ्यांशी सन्मानपूर्वक वर्तन',
      bho: '4. सही नीयत से शिकायत दर्ज कईल आ कर्मचारियन से सम्मान'
    },
    summary: {
      en: 'Submit genuine civic issues; abusive language or staged/AI-fabricated photos will result in account blacklisting.',
      hi: 'सच्ची शिकायतें दर्ज करें; अपमानजनक भाषा या फर्जी तस्वीरों का उपयोग करने पर खाता प्रतिबंधित किया जाएगा।',
      mr: 'वास्तविक समस्यांचीच नोंद करा; कर्मचाऱ्यांशी गैरवर्तन किंवा बनावट फोटोंचा वापर केल्यास खाते बंद होईल.',
      bho: 'सच्चा शिकायत दर्ज करीं; अपशब्द या फर्जी फोटो लगावला पर खाता ब्लॉक हो जाई।'
    },
    legalRef: 'Maharashtra Municipal Corporations Act & Civic Public Order Code',
    clauses: {
      en: [
        'Genuine Civic Reporting: All grievances (potholes, garbage accumulation, water supply leaks, broken streetlights, open manholes) must reflect actual ground conditions in public spaces.',
        'Prohibition of Fabricated Media: Submitting staged photos, AI-hallucinated imagery, or outdated photos from other cities is strictly prohibited.',
        'Zero Tolerance for Abuse: Abusive, threatening, or defamatory language directed at sanitation workers, field technicians, or junior engineers will result in immediate ticket termination and portal blacklisting.',
        'Smart Duplicate Clustering: If multiple citizens report the same issue in the same 50-meter radius, reports are intelligently clustered into a single master ticket with boosted priority.'
      ],
      hi: [
        'सच्ची शिकायतें: सभी शिकायतें (सड़क के गड्ढे, कचरा, जलापूर्ति, स्ट्रीटलाइट) वास्तविक सार्वजनिक समस्याओं से जुड़ी होनी चाहिए।',
        'फर्जी मीडिया पर रोक: भ्रामक, पुरानी या एआई-जनरेटेड तस्वीरें अपलोड करना पूरी तरह वर्जित है।',
        'कर्मचारियों का सम्मान: सफाई कर्मियों या फील्ड वर्करों से अभद्र भाषा का प्रयोग करने पर टिकट निरस्त और खाता ब्लैकलिस्ट होगा।',
        'स्मार्ट क्लस्टरिंग: एक ही स्थान की समान शिकायतों को जोड़कर एक मुख्य टिकट में प्राथमिकता दी जाती है।'
      ],
      mr: [
        'प्रत्यक्ष नागरी समस्या: सर्व तक्रारी प्रत्यक्ष सार्वजनिक अडचणींशी संबंधित असणे बंधनकारक आहे.',
        'बनावट छायाचित्रांवर बंदी: अस्तित्वात नसलेल्या समस्यांसाठी खोटे फोटो सादर करण्यास सक्त मनाई आहे.',
        'कर्मचाऱ्यांचा सन्मान: क्षेत्रीय कामगारांशी गैरवर्तन केल्यास तक्रार रद्द करून खाते कायमस्वरूपी बंद केले जाईल.',
        'एकत्रित निवारण: एकाच परिसरातील समान तक्रारी स्वयंचलित प्रणालीद्वारे एकत्र करून प्राधान्य दिले जाते.'
      ],
      bho: [
        'सच्चा शिकायत: सड़क, कचरा, पानी, लाइट के सही समस्या के रिपोर्ट करीं।',
        'फर्जी फोटो ना लगावल: झूठ-मूठ के फोटो या फर्जी लोकेशन डालल मना बा।',
        'कर्मचारी के सम्मान: सफाई कर्मचारी भा अधिकारी से दुर्व्यवहार कइला पर खाता ब्लॉक होई।'
      ]
    }
  },
  {
    id: 'sla-timelines',
    number: '05',
    category: 'sla',
    icon: Clock,
    title: {
      en: '5. Guaranteed SLA Resolution Clocks & Right to Appeal',
      hi: '5. गारंटीकृत SLA समाधान समय-सीमा एवं अपील का अधिकार',
      mr: '5. हमीयुक्त SLA निवारण कालमर्यादा व पुनर्पडताळणी हक्क',
      bho: '5. तय समय में समाधान (SLA) आ दोबारा जांच के अधिकार'
    },
    summary: {
      en: 'Mandated repair deadlines (12h garbage, 24h water, 48h potholes) with a 7-day right to appeal.',
      hi: 'निवारण समय सीमा (12 घंटे कचरा, 24 घंटे पानी, 48 घंटे गड्ढे) और 7 दिन के भीतर असंतोष पर अपील का अधिकार।',
      mr: 'कामाची निश्चित कालमर्यादा (कचरा १२ तास, पाणी २४ तास, खड्डे ४८ तास) व ७ दिवसांत अपिलाचा अधिकार.',
      bho: 'तय समय में काम (कचरा 12 घंटा, पानी 24 घंटा) आ काम पसंद ना अइला पर 7 दिन में अपील।'
    },
    legalRef: 'Maharashtra Right to Public Services Act 2015',
    clauses: {
      en: [
        'Enforceable SLA Clocks: Every lodged complaint is assigned a binding countdown timer based on municipal severity matrices (12h garbage overflow, 24h potable water burst, 48h pothole asphalt filling).',
        'Automatic Hierarchical Escalation: If an assigned field officer breaches the SLA timer, the ticket is programmatically escalated to the Assistant Municipal Commissioner.',
        'Resolution Proof Mandatory: Officers cannot close a ticket without uploading GPS-tagged "After Resolution" photographic evidence.',
        '7-Day Citizen Right to Appeal: If the repair is substandard or incomplete, you have 7 calendar days to tap "Reopen Ticket" with feedback and photo proof.'
      ],
      hi: [
        'अनिवार्य समय-सीमा (SLA): हर शिकायत को गंभीरता के आधार पर अनिवार्य समय दिया जाता है (जैसे कचरा 12 घंटे, पानी की लाइन 24 घंटे, सड़क के गड्ढे 48 घंटे)।',
        'स्वचालित उच्चाधिकार प्रेषण: समय-सीमा समाप्त होने पर शिकायत स्वतः वरिष्ठ सहायक आयुक्त को स्थानांतरित हो जाती है।',
        'समाधान फोटो अनिवार्य: बिना काम पूरा होने के फोटो सबूत के कोई भी अधिकारी टिकट बंद नहीं कर सकता।',
        '7-दिन का अपील अधिकार: कार्य संतोषजनक न होने पर 7 दिनों के भीतर आप टिकट को दोबारा खुलवा सकते हैं।'
      ],
      mr: [
        'निवारण कालमर्यादा (SLA): समस्येचे गांभीर्य लक्षात घेऊन वेळेची निश्चित मर्यादा (उदा. कचरा १२ तास, पाणी २४ तास, खड्डे ४८ तास) लागू केली जाते.',
        'स्वयंचलित वरिष्ठ पाठपुरावा: मुदतीत काम न झाल्यास तक्रार स्वयंचलितपणे वरिष्ठ सहाय्यक आयुक्तांकडे जाते.',
        'काम पूर्णतेचा फोटो अनिवार्य: प्रत्यक्ष दुरुस्तीच्या फोटो पुराव्याशिवाय तक्रार बंद करता येत नाही.',
        '७ दिवसांचा फेर-तक्रार हक्क: कामाच्या गुणवत्तेबाबत असमाधानी असल्यास ७ दिवसांच्या आत तक्रार पुन्हा उघडता येते.'
      ],
      bho: [
        'तय समय सीमा: हर समस्या के समाधान खातिर तय समय मिलेला (कचरा 12 घंटा, पानी 24 घंटा, गड्ढा 48 घंटा)।',
        'बड़ा अधिकारी के पास ट्रांसफर: समय पर काम ना भइला पर शिकायत अपने आप वरिष्ठ अधिकारी के पास चल जाई।',
        'फोटो सबूत जरूरी: काम पूरा भइला के फोटो लगवला बिना शिकायत बंद ना होई।',
        '7 दिन में दोबारा अपील: अगर काम सही से ना भइल त 7 दिन के अंदर दोबारा जांच खातिर भेज सकत बानी।'
      ]
    }
  }
];

const SLA_BENCHMARKS = [
  { category: 'Garbage & Solid Waste Clearing', timeline: '12 Hours', priority: 'High', dept: 'Solid Waste Management' },
  { category: 'Water Pipeline Burst & Contamination', timeline: '24 Hours', priority: 'Urgent', dept: 'Hydraulic Engineering' },
  { category: 'Road Potholes & Asphalt Repair', timeline: '48 Hours', priority: 'Standard', dept: 'Roads & Traffic' },
  { category: 'Sewerage Chokes & Drainage Overflows', timeline: '24 Hours', priority: 'High', dept: 'Sewerage Operations' },
  { category: 'Broken Streetlights & Electrical Hazards', timeline: '24 Hours', priority: 'Standard', dept: 'Electrical Dept' },
  { category: 'Fumigation & Mosquito Fogging', timeline: '36 Hours', priority: 'Standard', dept: 'Public Health' },
];

export const CitizenTermsPage: React.FC<CitizenTermsPageProps> = ({
  citizenName = 'Verified Citizen',
  citizenEmail = 'citizen@samadhanpoint.gov.in',
  citizenMobile = '+91 98200 12345',
  citizenWard = 'Ward K-West (Andheri West)',
  citizenId,
  lang = 'en',
  variant = 'page',
  onAgree,
  onDecline,
  onBack,
}) => {
  const [currentLang, setCurrentLang] = useState<LanguageCode>(lang);
  const [activeTab, setActiveTab] = useState<TabType>('summary');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    'privacy-purpose': true,
    'terms-good-faith': true,
  });

  // Affirmation Checkboxes State
  const [checkIdentity, setCheckIdentity] = useState(false);
  const [checkDpdp, setCheckDpdp] = useState(false);
  const [checkGoodFaith, setCheckGoodFaith] = useState(false);
  const [checkNotifications, setCheckNotifications] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const displayCitizenId = useMemo(() => {
    return citizenId || `CIT-MUM-${Math.floor(100000 + Math.random() * 900000)}`;
  }, [citizenId]);

  const verificationHash = useMemo(() => {
    const raw = `${citizenName}-${displayCitizenId}-DPDP2023-SP`;
    let hash = 0;
    for (let i = 0; i < raw.length; i++) {
      hash = (hash << 5) - hash + raw.charCodeAt(i);
      hash |= 0;
    }
    return `SP-VERIFIED-${Math.abs(hash).toString(16).toUpperCase()}`;
  }, [citizenName, displayCitizenId]);

  const allChecked = checkIdentity && checkDpdp && checkGoodFaith && checkNotifications;

  const handleSelectAllChecks = () => {
    const nextVal = !allChecked;
    setCheckIdentity(nextVal);
    setCheckDpdp(nextVal);
    setCheckGoodFaith(nextVal);
    setCheckNotifications(nextVal);
  };

  const toggleSection = (id: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleToggleAll = (expand: boolean) => {
    const next: Record<string, boolean> = {};
    TERMS_SECTIONS.forEach(s => {
      next[s.id] = expand;
    });
    setExpandedSections(next);
  };

  // Filter sections based on active tab and search query
  const filteredSections = useMemo(() => {
    let list = TERMS_SECTIONS;
    if (activeTab !== 'summary') {
      list = list.filter(s => s.category === activeTab);
    }
    if (!searchQuery.trim()) return list;

    const q = searchQuery.toLowerCase();
    return list.filter(section => {
      const title = (section.title[currentLang] || section.title.en).toLowerCase();
      const summary = (section.summary[currentLang] || section.summary.en).toLowerCase();
      const clauses = (section.clauses[currentLang] || section.clauses.en).join(' ').toLowerCase();
      const ref = section.legalRef.toLowerCase();
      return title.includes(q) || summary.includes(q) || clauses.includes(q) || ref.includes(q);
    });
  }, [activeTab, searchQuery, currentLang]);

  const handleAgreeAndSubmit = () => {
    if (!allChecked) return;
    setIsSubmitting(true);
    setTimeout(() => {
      onAgree({
        agreedAt: new Date().toISOString(),
        version: '2026.4-DPDP',
        citizenName,
        identityAffirmed: checkIdentity,
        dpdpConsent: checkDpdp,
        goodFaithAgreed: checkGoodFaith,
        notificationConsent: checkNotifications,
        verificationHash,
        ipAddress: '127.0.0.1 (Verified Device Session)',
      });
      setIsSubmitting(false);
    }, 400);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className={`min-h-screen bg-background text-foreground ${variant === 'modal' ? 'p-2 sm:p-4' : 'py-8 px-4 sm:px-6 lg:px-8'}`}>
      <div className="max-w-5xl mx-auto space-y-6">

        {/* Top Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="p-2 rounded-2xl bg-card hover:bg-muted border border-border text-foreground transition-all cursor-pointer"
                title="Go Back"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <Logo size="sm" showTagline={false} />
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#7d6340] dark:text-[#d4b98c]">
                  DPDP Act 2023 · Public Service Framework
                </span>
                <SpeakButton
                  size="md"
                  label="Read citizen privacy and governance charter summary"
                  text="Citizen Privacy and Governance Charter. Brihanmumbai Municipal Corporation, SamadhanPoint Public Service Framework. Turning concerns into solutions with total transparency, guaranteed turnaround times, photographic resolution proof, and strict DPDP Act 2023 data confidentiality."
                />
              </div>
              <h1 className="font-editorial text-2xl sm:text-3xl font-normal tracking-tight text-foreground">
                Citizen Privacy & Governance Charter
              </h1>
            </div>
          </div>

          {/* Right actions: Language Picker & Print */}
          <div className="flex items-center gap-2.5 self-end sm:self-auto">
            <div className="flex items-center gap-1.5 bg-surface px-3.5 py-2 rounded-full border border-surface-border text-xs">
              <Globe2 className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c]" />
              <select
                value={currentLang}
                onChange={e => setCurrentLang(e.target.value as LanguageCode)}
                className="bg-transparent text-xs font-medium text-foreground focus:outline-none cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map(l => (
                  <option key={l.code} value={l.code} className="bg-surface text-foreground">
                    {l.flag} {l.nativeName || l.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-full bg-surface hover:bg-surface-hover border border-surface-border text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Print Charter"
            >
              <Printer className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c]" />
              <span className="hidden sm:inline">Print / Save PDF</span>
            </button>
          </div>
        </div>

        {/* Hairline Editorial Tab Navigation */}
        <div className="flex flex-wrap items-center gap-6 border-b border-surface-border">
          <button
            type="button"
            onClick={() => setActiveTab('summary')}
            className={`pb-3 text-xs sm:text-sm font-medium flex items-center gap-2 border-b-2 transition-colors cursor-pointer -mb-px ${
              activeTab === 'summary'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>1-Minute Plain Summary</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('privacy')}
            className={`pb-3 text-xs sm:text-sm font-medium flex items-center gap-2 border-b-2 transition-colors cursor-pointer -mb-px ${
              activeTab === 'privacy'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Privacy Policy (DPDP 2023)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('terms')}
            className={`pb-3 text-xs sm:text-sm font-medium flex items-center gap-2 border-b-2 transition-colors cursor-pointer -mb-px ${
              activeTab === 'terms'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Terms of Service</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('sla')}
            className={`pb-3 text-xs sm:text-sm font-medium flex items-center gap-2 border-b-2 transition-colors cursor-pointer -mb-px ${
              activeTab === 'sla'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>SLA Timelines & Appeals</span>
          </button>
        </div>

        {/* Tab 1: 1-Minute Plain English Summary */}
        {activeTab === 'summary' && (
          <div className="space-y-6 animate-fade-in">
            {/* Editorial Commitment Statement */}
            <div className="p-6 sm:p-7 rounded-2xl bg-surface border border-surface-border space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#7d6340] dark:text-[#d4b98c]">
                  Our Clear Commitment to You
                </span>
                <SpeakButton
                  label="Read commitment statement aloud"
                  text="Turning Concerns into Solutions with Total Transparency. SamadhanPoint gives every resident guaranteed turnaround times on civic repairs, real-time photographic resolution proof, and strict DPDP Act 2023 data confidentiality."
                />
              </div>
              <h2 className="font-editorial text-2xl sm:text-3xl font-normal text-foreground">
                Turning Concerns into Solutions with Total Transparency.
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                SamadhanPoint gives every resident guaranteed turnaround times on civic repairs, real-time photographic resolution proof, and strict DPDP Act 2023 data confidentiality.
              </p>
            </div>

            {/* Side-by-Side: What We Do vs What We NEVER Do */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Positive Commitments */}
              <div className="p-5 rounded-2xl bg-surface border border-emerald-500/30 space-y-3.5 shadow-xs">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-sm">
                  <ThumbsUp className="w-4 h-4" />
                  <span>What We Promise & Do</span>
                </div>
                <div className="space-y-2.5 text-xs text-muted-foreground">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span><strong>Real-Time SLA Timers:</strong> Garbage in 12h, water pipeline bursts in 24h, road potholes in 48h.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span><strong>Mandatory Photo Proof:</strong> Field staff must upload verified completion photos before closing tickets.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span><strong>7-Day Right to Appeal:</strong> If a pothole or drain isn't fixed properly, reopen it with 1 tap.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span><strong>End-to-End Encryption:</strong> Your identity and tokens are protected with AES-256 and TLS 1.3.</span>
                  </div>
                </div>
              </div>

              {/* Strict Protections */}
              <div className="p-5 rounded-xl bg-card border border-rose-500/30 space-y-3.5 shadow-sm">
                <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-sm">
                  <XCircle className="w-4 h-4" />
                  <span>What We NEVER Do</span>
                </div>
                <div className="space-y-2.5 text-xs text-muted-foreground">
                  <div className="flex items-start gap-2.5">
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <span><strong>Zero Data Selling:</strong> We NEVER sell, share, or monetize your phone number or data to advertisers.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <span><strong>Zero Public Disclosure:</strong> Your phone number and private house address are redacted from public maps.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <span><strong>No Spam Calls:</strong> You only receive transactional alerts regarding your active civic tickets.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <span><strong>No Hidden Fees:</strong> Filing grievances and receiving field resolution is 100% free of charge.</span>
                  </div>
                </div>
              </div>
            </div>

            {/* SLA Benchmarks Quick Table */}
            <div className="p-5 rounded-xl bg-card border border-border space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Clock className="w-4 h-4 text-teal-600" />
                  <span>Guaranteed Civic SLA Benchmarks (Mumbai)</span>
                </h3>
                <span className="text-[11px] text-muted-foreground">Right to Public Services Act</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground text-[11px] font-mono uppercase">
                      <th className="py-2.5 px-3">Civic Category</th>
                      <th className="py-2.5 px-3">Guaranteed SLA</th>
                      <th className="py-2.5 px-3">Priority</th>
                      <th className="py-2.5 px-3">Responsible Dept</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {SLA_BENCHMARKS.map((b, idx) => (
                      <tr key={idx} className="hover:bg-muted/40 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-foreground">{b.category}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-teal-600 dark:text-teal-400">{b.timeline}</td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            b.priority === 'Urgent'
                              ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                              : b.priority === 'High'
                              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                              : 'bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20'
                          }`}>
                            {b.priority}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-muted-foreground">{b.dept}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Detailed Clauses View (Tabs 2, 3, 4) */}
        {activeTab !== 'summary' && (
          <div className="space-y-4 animate-in fade-in">
            {/* Search and Expand/Collapse Controls */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 bg-card rounded-2xl border border-border">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search articles, keywords, DPDP clauses..."
                  className="w-full bg-background border border-border rounded-xl pl-9 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-teal-500"
                />
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto text-xs">
                <button
                  type="button"
                  onClick={() => handleToggleAll(true)}
                  className="text-teal-600 dark:text-teal-400 font-bold hover:underline cursor-pointer"
                >
                  Expand All
                </button>
                <span className="text-muted-foreground">|</span>
                <button
                  type="button"
                  onClick={() => handleToggleAll(false)}
                  className="text-muted-foreground font-bold hover:underline cursor-pointer"
                >
                  Collapse All
                </button>
              </div>
            </div>

            {/* Accordion List */}
            <div className="space-y-3">
              {filteredSections.map(section => {
                const Icon = section.icon;
                const isExpanded = !!expandedSections[section.id];
                const sectionTitle = section.title[currentLang] || section.title.en;
                const sectionSummary = section.summary[currentLang] || section.summary.en;
                const clauses = section.clauses[currentLang] || section.clauses.en;

                return (
                  <div
                    key={section.id}
                    className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                      isExpanded
                        ? 'bg-card border-teal-500/40 shadow-sm'
                        : 'bg-card/70 border-border hover:border-border/80'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSection(section.id)}
                      className="w-full p-4 sm:p-5 flex items-start sm:items-center justify-between gap-4 text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-start sm:items-center gap-3.5">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            isExpanded
                              ? 'bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110]'
                              : 'bg-surface-hover text-muted-foreground'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-semibold text-[#7d6340] dark:text-[#d4b98c]">
                              {section.number}
                            </span>
                            <h3 className="text-xs sm:text-sm font-semibold text-foreground">{sectionTitle}</h3>
                          </div>
                          <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">{sectionSummary}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="hidden md:inline text-[10px] font-mono text-muted-foreground">
                          {section.legalRef}
                        </span>
                        <div className="p-1 rounded-lg text-muted-foreground">
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </div>
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-4 sm:px-6 pb-5 pt-1 border-t border-surface-border space-y-3.5 bg-surface-hover/30 animate-fade-in">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-muted-foreground uppercase tracking-wider pt-2">
                          <div className="flex items-center gap-2">
                            <Scale className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c]" />
                            <span>Statutory Framework: {section.legalRef}</span>
                          </div>
                          <SpeakButton
                            label={`Read ${sectionTitle}`}
                            text={`${sectionTitle}. ${sectionSummary}. ${clauses.join(' ')}`}
                          />
                        </div>

                        <div className="space-y-2.5">
                          {clauses.map((clause, idx) => (
                            <div key={idx} className="flex items-start gap-3 text-xs sm:text-[13px] text-foreground/90 leading-relaxed">
                              <span className="text-[11px] font-mono font-semibold text-[#7d6340] dark:text-[#d4b98c] shrink-0 mt-0.5">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <p className="flex-1">{clause}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Interactive Mandatory Affirmation Box */}
        <div className="rounded-2xl bg-surface border border-surface-border p-6 sm:p-7 space-y-5 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-surface-border">
            <div>
              <div className="flex items-center gap-2.5">
                <BadgeCheck className="w-5 h-5 text-[#7d6340] dark:text-[#d4b98c]" />
                <h2 className="font-editorial text-xl sm:text-2xl font-normal text-foreground">
                  Mandatory Citizen Affirmation Checklist
                </h2>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Confirm the 4 declarations below to activate your Digital Citizen ID and submit tickets.
              </p>
            </div>

            <button
              type="button"
              onClick={handleSelectAllChecks}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-hover hover:bg-surface border border-surface-border text-foreground text-xs font-medium transition-colors cursor-pointer w-fit"
            >
              {allChecked ? <CheckSquare className="w-4 h-4 text-[#7d6340] dark:text-[#d4b98c]" /> : <Square className="w-4 h-4 text-muted-foreground" />}
              <span>{allChecked ? 'Uncheck All' : 'Agree & Check All (4/4)'}</span>
            </button>
          </div>

          {/* Checkboxes List */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Checkbox 1 */}
            <label
              className={`flex items-start gap-3 p-4 rounded-2xl border transition-colors cursor-pointer ${
                checkIdentity
                  ? 'bg-[#7d6340]/8 dark:bg-[#d4b98c]/10 border-[#7d6340]/40 dark:border-[#d4b98c]/40 text-foreground'
                  : 'bg-surface-hover/40 border-surface-border text-muted-foreground hover:border-foreground/20'
              }`}
            >
              <input
                type="checkbox"
                checked={checkIdentity}
                onChange={e => setCheckIdentity(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-surface-border accent-[#7d6340] cursor-pointer"
              />
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-foreground">1. True Identity Affirmation</p>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  My registered name (<strong className="text-foreground">{citizenName}</strong>) and ward are truthful and belong to me.
                </p>
              </div>
            </label>

            {/* Checkbox 2 */}
            <label
              className={`flex items-start gap-3 p-4 rounded-2xl border transition-colors cursor-pointer ${
                checkDpdp
                  ? 'bg-[#7d6340]/8 dark:bg-[#d4b98c]/10 border-[#7d6340]/40 dark:border-[#d4b98c]/40 text-foreground'
                  : 'bg-surface-hover/40 border-surface-border text-muted-foreground hover:border-foreground/20'
              }`}
            >
              <input
                type="checkbox"
                checked={checkDpdp}
                onChange={e => setCheckDpdp(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-surface-border accent-[#7d6340] cursor-pointer"
              />
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-foreground">2. DPDP Act 2023 Consent</p>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  I consent to processing GPS coordinates & photos solely for civic grievance repair.
                </p>
              </div>
            </label>

            {/* Checkbox 3 */}
            <label
              className={`flex items-start gap-3 p-4 rounded-2xl border transition-colors cursor-pointer ${
                checkGoodFaith
                  ? 'bg-[#7d6340]/8 dark:bg-[#d4b98c]/10 border-[#7d6340]/40 dark:border-[#d4b98c]/40 text-foreground'
                  : 'bg-surface-hover/40 border-surface-border text-muted-foreground hover:border-foreground/20'
              }`}
            >
              <input
                type="checkbox"
                checked={checkGoodFaith}
                onChange={e => setCheckGoodFaith(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-surface-border accent-[#7d6340] cursor-pointer"
              />
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-foreground">3. Good-Faith & Zero Abuse</p>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  I will report genuine civic issues and treat sanitation and municipal staff with respect.
                </p>
              </div>
            </label>

            {/* Checkbox 4 */}
            <label
              className={`flex items-start gap-3 p-4 rounded-2xl border transition-colors cursor-pointer ${
                checkNotifications
                  ? 'bg-[#7d6340]/8 dark:bg-[#d4b98c]/10 border-[#7d6340]/40 dark:border-[#d4b98c]/40 text-foreground'
                  : 'bg-surface-hover/40 border-surface-border text-muted-foreground hover:border-foreground/20'
              }`}
            >
              <input
                type="checkbox"
                checked={checkNotifications}
                onChange={e => setCheckNotifications(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-surface-border accent-[#7d6340] cursor-pointer"
              />
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-foreground">4. SMS & WhatsApp Updates</p>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  I consent to receiving live repair proof photos and status alerts on my registered number.
                </p>
              </div>
            </label>
          </div>

          {/* Bottom Action CTA */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
            <div className="text-xs text-muted-foreground text-center sm:text-left">
              {!allChecked ? (
                <span className="text-amber-700 dark:text-amber-400 font-medium flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Please check all 4 declarations to continue.</span>
                </span>
              ) : (
                <span className="text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>All statutory terms acknowledged. Digital Citizen ID ready.</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              {onDecline && (
                <button
                  type="button"
                  onClick={onDecline}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-surface-hover hover:bg-surface border border-surface-border text-foreground text-xs font-medium transition-colors cursor-pointer"
                >
                  Decline
                </button>
              )}

              <button
                type="button"
                disabled={!allChecked || isSubmitting}
                onClick={handleAgreeAndSubmit}
                className={`w-full sm:w-auto px-6 py-3 rounded-full text-xs sm:text-sm font-medium flex items-center justify-center gap-2 transition-opacity cursor-pointer ${
                  allChecked && !isSubmitting
                    ? 'bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110] hover:opacity-90'
                    : 'bg-surface-hover text-muted-foreground cursor-not-allowed opacity-50'
                }`}
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                    <span>Activating ID...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>I Agree — Activate My Citizen ID</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Footer Note */}
        <div className="text-center text-[11px] text-muted-foreground space-y-1 pb-4">
          <p>Government of Maharashtra • Brihanmumbai Municipal Corporation (BMC) • SamadhanPoint</p>
          <p>Complies with Information Technology Act, 2000 & Digital Personal Data Protection Act, 2023</p>
        </div>

      </div>
    </div>
  );
};
