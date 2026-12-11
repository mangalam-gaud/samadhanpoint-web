import { LanguageCode } from './types';
import bhoLocale from '../locales/bho.json';
import hiLocale from '../locales/hi.json';
import mrLocale from '../locales/mr.json';
import enLocale from '../locales/en.json';

export type TranslationLocale = typeof enLocale;

export const rawLocales = {
  bho: bhoLocale,
  hi: hiLocale,
  mr: mrLocale,
  en: enLocale,
} as const;

type TranslationMap = {
  mr: string;
  hi: string;
  bho: string;
  en?: string;
};

// Flatten helper to extract leaf key-values from nested JSON objects
function flattenObject(obj: any, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};
  if (!obj || typeof obj !== 'object') return result;

  for (const key of Object.keys(obj)) {
    const val = obj[key];
    const newKey = prefix ? `${prefix}.${key}` : key;
    if (typeof val === 'string') {
      result[newKey] = val;
    } else if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
      Object.assign(result, flattenObject(val, newKey));
    }
  }
  return result;
}

const flatEn = flattenObject(enLocale);
const flatHi = flattenObject(hiLocale);
const flatMr = flattenObject(mrLocale);
const flatBho = flattenObject(bhoLocale);

// Build an english value -> translated values map from locales
const localeValueMap: Record<string, TranslationMap> = {};
for (const [keyPath, enVal] of Object.entries(flatEn)) {
  if (typeof enVal === 'string' && enVal.trim()) {
    const normalizedEn = enVal.trim();
    localeValueMap[normalizedEn] = {
      en: normalizedEn,
      hi: flatHi[keyPath] || normalizedEn,
      mr: flatMr[keyPath] || flatHi[keyPath] || normalizedEn,
      bho: flatBho[keyPath] || flatHi[keyPath] || normalizedEn,
    };
    // Also index by keyPath itself
    localeValueMap[keyPath] = {
      en: normalizedEn,
      hi: flatHi[keyPath] || normalizedEn,
      mr: flatMr[keyPath] || flatHi[keyPath] || normalizedEn,
      bho: flatBho[keyPath] || flatHi[keyPath] || normalizedEn,
    };
  }
}

// Master UI Translation Dictionary for all screens, headers, buttons, cards, statuses, and modals
export const translations: Record<string, TranslationMap> = {
  // Brand & Slogans
  "SamadhanPoint": {
    mr: "समाधान पॉईंट (SamadhanPoint)",
    hi: "समाधान पॉइंट (SamadhanPoint)",
    bho: "समाधान पॉइंट (SamadhanPoint)",
    en: "SamadhanPoint"
  },
  "SamadhanPoint Portal": {
    mr: "समाधान पॉईंट पोर्टल",
    hi: "समाधान पॉइंट पोर्टल",
    bho: "समाधान पॉइंट पोर्टल",
    en: "SamadhanPoint Portal"
  },
  "SamadhanPoint Citizen Desk": {
    mr: "समाधान पॉईंट नागरिक सेवा केंद्र",
    hi: "समाधान पॉइंट नागरिक सेवा डेस्क",
    bho: "समाधान पॉइंट नागरिक सेवा केंद्र",
    en: "SamadhanPoint Citizen Desk"
  },
  "Nagrik Mitra": {
    mr: "नागरिक मित्र (SamadhanPoint)",
    hi: "नागरिक मित्र (SamadhanPoint)",
    bho: "नागरिक मित्र (SamadhanPoint)",
    en: "SamadhanPoint"
  },
  "Turning Concerns into Solutions": {
    mr: "समस्यांचे निवारण, नागरिकांचे समाधान",
    hi: "समस्याओं का समाधान, नागरिकों का विश्वास",
    bho: "परेशानी से समाधान तक",
    en: "Turning Concerns into Solutions"
  },
  "Turning Concerns into Solutions.": {
    mr: "समस्यांचे निवारण, नागरिकांचे समाधान.",
    hi: "समस्याओं का समाधान, नागरिकों का विश्वास।",
    bho: "परेशानी से समाधान तक।",
    en: "Turning Concerns into Solutions."
  },
  "Citizen Civic Grievance & SLA Resolution System": {
    mr: "नागरी तक्रार निवारण आणि थेट एसएलए ट्रॅकिंग प्रणाली",
    hi: "नागरिक शिकायत निवारण एवं रीयल-टाइम एसएलए ट्रैकिंग प्रणाली",
    bho: "नागरिक समस्या निवारण आ रीयल-टाइम एसएलए ट्रैकिंग सिस्टम",
    en: "Citizen Civic Grievance & SLA Resolution System"
  },
  "Capture Current Location": {
    mr: "सध्याचे स्थान घ्या (GPS)",
    hi: "वर्तमान स्थान कैप्चर करें (GPS)",
    bho: "अभी के लोकेशन लीं (GPS)",
    en: "Capture Current Location"
  },
  "Capturing GPS...": {
    mr: "स्थान शोधत आहे...",
    hi: "स्थान प्राप्त किया जा रहा है...",
    bho: "लोकेशन खोजल जा रहल बा...",
    en: "Capturing GPS..."
  },
  "Direct interface to Municipal Corporation departments with real-time department matching and guaranteed resolution times.": {
    mr: "थेट महानगरपालिका विभागांशी जोडणी, तात्काळ एआय विभाग वर्गीकरण आणि वेळेवर निवारणाची हमी.",
    hi: "नगर निगम विभागों के साथ सीधा जुड़ाव, त्वरित एआई विभाग वर्गीकरण और समयबद्ध समाधान की गारंटी।",
    bho: "नगर निगम विभागन से सीधा जुड़ाव, तुरंते एआई वर्गीकरण आ तय समय पर समाधान के गारंटी।",
    en: "Direct interface to Municipal Corporation departments with real-time department matching and guaranteed resolution times."
  },

  // Civic Issue Reporting & Speech Input
  "Describe the Civic Issue": {
    mr: "नागरी समस्येचे वर्णन करा",
    hi: "नागरिक समस्या का विवरण दें",
    bho: "नागरिक समस्या के विवरण दीं",
    en: "Describe the Civic Issue"
  },
  "Voice Enabled": {
    mr: "आवाज सक्षम",
    hi: "आवाज सक्षम",
    bho: "आवाज चालू",
    en: "Voice Enabled"
  },
  "Speak to Type": {
    mr: "बोलून टाइप करा",
    hi: "बोलकर लिखें",
    bho: "बोल के लिखीं",
    en: "Speak to Type"
  },
  "Speak hands-free or type. AI will translate dialects and auto-detect department.": {
    mr: "बोला किंवा टाइप करा. AI भाषांतर करेल आणि विभाग शोधेल.",
    hi: "बोलें या टाइप करें। AI भाषा का अनुवाद करेगा और विभाग का पता लगाएगा।",
    bho: "बोलीं या टाइप करीं। AI अनुवाद करी अउर विभाग पहचानी।",
    en: "Speak hands-free or type. AI will translate dialects and auto-detect department."
  },
  "Tell us what is wrong (e.g. 'Large pothole on main road near Star Bazaar bus stop causing water logging and danger')...": {
    mr: "समस्येचे वर्णन लिहा (उदा. मुख्य रस्त्यावरील मोठा खड्डा)...",
    hi: "समस्या का विवरण लिखें (उदा. मुख्य सड़क पर बड़ा गड्ढा)...",
    bho: "का समस्या बा बताईं (उदा. मुख्य सड़क पर बड़हन गड्ढा)...",
    en: "Tell us what is wrong (e.g. 'Large pothole on main road near Star Bazaar bus stop causing water logging and danger')..."
  },
  "Tell us what is wrong...": {
    mr: "समस्येचे वर्णन लिहा...",
    hi: "समस्या का विवरण लिखें...",
    bho: "का समस्या बा लिखीं...",
    en: "Tell us what is wrong..."
  },
  "Voice Starters": {
    mr: "आवाज सुझाव",
    hi: "आवाज सुझाव",
    bho: "आवाज सुझाव",
    en: "Voice Starters"
  },
  "Hide Starters": {
    mr: "सुझाव लपवा",
    hi: "सुझाव छिपाएं",
    bho: "सुझाव छिपाईं",
    en: "Hide Starters"
  },
  "Undo Voice": {
    mr: "मागे घ्या",
    hi: "पिछला हटाएं",
    bho: "पिछला हटाईं",
    en: "Undo Voice"
  },
  "chars": {
    mr: "अक्षरे",
    hi: "अक्षर",
    bho: "अक्षर",
    en: "chars"
  },
  "min 15": {
    mr: "किमान 15",
    hi: "कम से कम 15",
    bho: "कम से कम 15",
    en: "min 15"
  },
  "Municipal AI auto-translates Marathi, Hindi & Bhojpuri speech into English for field engineers while preserving original voice.": {
    mr: "AI मराठी, हिंदी आणि भोजपुरीचे त्वरित भाषांतर करते.",
    hi: "AI मराठी, हिंदी और भोजपुरी को तुरंत अनुवादित करता है।",
    bho: "AI मराठी, हिंदी अउर भोजपुरी के तुरंत अनुवाद करेला।",
    en: "Municipal AI auto-translates Marathi, Hindi & Bhojpuri speech into English for field engineers while preserving original voice."
  },
  "Add Photo Proof (Recommended for Fast Field Fix)": {
    mr: "फोटो पुरावा जोडा",
    hi: "फोटो प्रमाण जोड़ें",
    bho: "फोटो प्रमाण जोड़ीं",
    en: "Add Photo Proof (Recommended for Fast Field Fix)"
  },
  "Add Photo Proof": {
    mr: "फोटो पुरावा जोडा",
    hi: "फोटो प्रमाण जोड़ें",
    bho: "फोटो प्रमाण जोड़ीं",
    en: "Add Photo Proof"
  },
  "Photo Proof": {
    mr: "फोटो पुरावा",
    hi: "फोटो प्रमाण",
    bho: "फोटो प्रमाण",
    en: "Photo Proof"
  },
  "Add Photo": {
    mr: "फोटो जोडा",
    hi: "फोटो जोड़ें",
    bho: "फोटो जोड़ीं",
    en: "Add Photo"
  },
  "Upload or Snap Site Photo": {
    mr: "साइटचा फोटो अपलोड किंवा कॅप्चर करा",
    hi: "साइट की फोटो अपलोड या कैप्चर करें",
    bho: "साइट के फोटो अपलोड या खींचीं",
    en: "Upload or Snap Site Photo"
  },
  "Listening in": {
    mr: "ऐकत आहे:",
    hi: "सुन रहे हैं:",
    bho: "सुनल जा रहल बा:",
    en: "Listening in"
  },
  "Stop": {
    mr: "थांबवा",
    hi: "रोकें",
    bho: "रोकीं",
    en: "Stop"
  },
  "Common Civic Grievance Starters": {
    mr: "सामान्य नागरी तक्रार वाक्य",
    hi: "सामान्य नागरिक समस्या वाक्य",
    bho: "सामान्य नागरिक शिकायत वाक्य",
    en: "Common Civic Grievance Starters"
  },
  "Tap any phrase to insert": {
    mr: "दाखल करण्यासाठी वाक्यावर टॅप करा",
    hi: "जोड़ने के लिए किसी भी वाक्य पर टैप करें",
    bho: "जोड़े खातिर कवनो वाक्य पर टैप करीं",
    en: "Tap any phrase to insert"
  },
  "Speak in": {
    mr: "बोला भाषा:",
    hi: "बोलें भाषा:",
    bho: "बोलीं भाषा:",
    en: "Speak in"
  },
  "Stop recording voice": {
    mr: "व्हॉइस रेकॉर्डिंग थांबवा",
    hi: "आवाज रिकॉर्डिंग बंद करें",
    bho: "आवाज रिकॉर्डिंग बंद करीं",
    en: "Stop recording voice"
  },
  "Speak clearly into your microphone — your spoken words will appear in the field below in real time.": {
    mr: "मायक्रोफोनमध्ये स्पष्ट बोला — तुमचे शब्द खाली दिसतील.",
    hi: "माइक्रोफ़ोन में स्पष्ट रूप से बोलें — आपके शब्द नीचे दिखाई देंगे।",
    bho: "माइक में साफ-साफ बोलीं — रउआ के शब्द नीचे लउकी।",
    en: "Speak clearly into your microphone — your spoken words will appear in the field below in real time."
  },
  "Speech dictation uses the browser-native Web Speech API. Supported on Chrome, Edge, and Safari.": {
    mr: "व्हॉइस डिक्टेशन ब्राउझर समर्थित आहे (Chrome, Edge, Safari).",
    hi: "वॉइस डिक्टेशन ब्राउज़र द्वारा समर्थित है (Chrome, Edge, Safari)।",
    bho: "वॉइस डिक्टेशन ब्राउज़र समर्थित बा (Chrome, Edge, Safari)।",
    en: "Speech dictation uses the browser-native Web Speech API. Supported on Chrome, Edge, and Safari."
  },

  // Language Names for Speech Selector
  "English": {
    mr: "इंग्रजी",
    hi: "अंग्रेज़ी",
    bho: "अंग्रेजी",
    en: "English"
  },
  "मराठी": {
    mr: "मराठी",
    hi: "मराठी",
    bho: "मराठी",
    en: "Marathi"
  },
  "हिंदी": {
    mr: "हिंदी",
    hi: "हिंदी",
    bho: "हिंदी",
    en: "Hindi"
  },
  "भोजपुरी": {
    mr: "भोजपुरी",
    hi: "भोजपुरी",
    bho: "भोजपुरी",
    en: "Bhojpuri"
  },

  // Media Uploader & Proof
  "Upload Photo Proof": {
    mr: "फोटो पुरावा अपलोड करा",
    hi: "फोटो प्रमाण अपलोड करें",
    bho: "फोटो प्रमाण अपलोड करीं",
    en: "Upload Photo Proof"
  },
  "Max 1MB": {
    mr: "कमाल 1MB",
    hi: "अधिकतम 1MB",
    bho: "अधिकतम 1MB",
    en: "Max 1MB"
  },
  "Camera": {
    mr: "कॅमेरा",
    hi: "कैमरा",
    bho: "कैमरा",
    en: "Camera"
  },
  "Upload File": {
    mr: "फाइल अपलोड",
    hi: "फ़ाइल अपलोड",
    bho: "फाइल अपलोड",
    en: "Upload File"
  },
  "Webcam": {
    mr: "वेबकॅम",
    hi: "वेबकैम",
    bho: "वेबकैम",
    en: "Webcam"
  },
  "Close Webcam": {
    mr: "वेबकॅम बंद करा",
    hi: "वेबकैम बंद करें",
    bho: "वेबकैम बंद करीं",
    en: "Close Webcam"
  },
  "Camera Active": {
    mr: "कॅमेरा सुरू आहे",
    hi: "कैमरा चालू है",
    bho: "कैमरा चालू बा",
    en: "Camera Active"
  },
  "Capture Photo": {
    mr: "फोटो काढा",
    hi: "फोटो खींचें",
    bho: "फोटो खींचीं",
    en: "Capture Photo"
  },
  "Attached Files": {
    mr: "जोडलेल्या फाइल्स",
    hi: "संलग्न फ़ाइलें",
    bho: "जोड़ल गइल फाइल",
    en: "Attached Files"
  },

  // Settings & Notification Frequency
  "Quiet Hours": {
    mr: "शांत तास",
    hi: "शांत समय",
    bho: "शांत समय",
    en: "Quiet Hours"
  },
  "Scheduled": {
    mr: "नियोजित",
    hi: "शेड्यूल किया गया",
    bho: "तय कइल गइल",
    en: "Scheduled"
  },
  "Start Time": {
    mr: "सुरुवात वेळ",
    hi: "शुरुआती समय",
    bho: "सुरुआती समय",
    en: "Start Time"
  },
  "End Time": {
    mr: "समाप्ती वेळ",
    hi: "समाप्ति समय",
    bho: "अंतिम समय",
    en: "End Time"
  },
  "Recurring Schedule": {
    mr: "नियमित वेळापत्रक",
    hi: "नियमित समय",
    bho: "नियमित समय",
    en: "Recurring Schedule"
  },
  "Every Day": {
    mr: "दररोज",
    hi: "प्रतिदिन",
    bho: "रोज-रोज",
    en: "Every Day"
  },
  "Weekdays Only": {
    mr: "फक्त कामाचे दिवस (सोम-शुक्र)",
    hi: "केवल कार्यदिवस (सोम-शुक्र)",
    bho: "खाली काम के दिन (सोम-शुक्र)",
    en: "Weekdays Only"
  },
  "Weekends Only": {
    mr: "फक्त वीकेंड (शनि-रवि)",
    hi: "केवल सप्ताहांत (शनि-रवि)",
    bho: "खाली शनिवार-रविवार",
    en: "Weekends Only"
  },
  "Notification Frequency": {
    mr: "सूचना वारंवारता",
    hi: "सूचना आवृत्ति",
    bho: "सूचना के रफ्तार",
    en: "Notification Frequency"
  },
  "Critical Alerts Only": {
    mr: "फक्त महत्त्वाच्या सूचना",
    hi: "केवल आपातकालीन सूचनाएं",
    bho: "खाली जरूरी सूचना",
    en: "Critical Alerts Only"
  },
  "Mute All": {
    mr: "सर्व म्यूट करा",
    hi: "सभी म्यूट करें",
    bho: "सब म्यूट करीं",
    en: "Mute All"
  },
  "Silent Queue": {
    mr: "शांत रांग",
    hi: "शांत कतार",
    bho: "शांत कतार",
    en: "Silent Queue"
  },
  "Floating Status Display": {
    mr: "स्क्रीन स्टेटस डिस्प्ले",
    hi: "स्क्रीन स्टेटस डिस्प्ले",
    bho: "स्क्रीन स्टेटस डिस्प्ले",
    en: "Floating Status Display"
  },
  "Hidden on Screen": {
    mr: "स्क्रीनवर लपवा",
    hi: "स्क्रीन पर छिपाएं",
    bho: "स्क्रीन पर छिपाईं",
    en: "Hidden on Screen"
  },
  "Always Floating": {
    mr: "नेहमी दाखवा",
    hi: "हमेशा दिखाएं",
    bho: "हमेशा देखाईं",
    en: "Always Floating"
  },

  // PWA & Installation
  "PWA Download & App Shell": {
    mr: "PWA ॲप डाउनलोड",
    hi: "PWA ऐप डाउनलोड",
    bho: "PWA ऐप डाउनलोड",
    en: "PWA Download & App Shell"
  },
  "Installed ✓": {
    mr: "स्थापित झाले ✓",
    hi: "स्थापित ✓",
    bho: "इंस्टॉल हो गइल ✓",
    en: "Installed ✓"
  },
  "Available for Download": {
    mr: "डाउनलोडसाठी उपलब्ध",
    hi: "डाउनलोड के लिए उपलब्ध",
    bho: "डाउनलोड खातिर उपलब्ध",
    en: "Available for Download"
  },
  "Available to Install": {
    mr: "इन्स्टॉलसाठी उपलब्ध",
    hi: "इंस्टॉल के लिए उपलब्ध",
    bho: "इंस्टॉल खातिर उपलब्ध",
    en: "Available to Install"
  },
  "Running as Standalone App": {
    mr: "ॲप म्हणून सक्रिय",
    hi: "ऐप के रूप में सक्रिय",
    bho: "ऐप के रूप में चालू",
    en: "Running as Standalone App"
  },
  "Running as Installed App": {
    mr: "इन्स्टॉल केलेले ॲप",
    hi: "स्थापित ऐप",
    bho: "इंस्टॉल ऐप",
    en: "Running as Installed App"
  },
  "Check for updates": {
    mr: "अपडेट तपासा",
    hi: "अपडेट जांचें",
    bho: "अपडेट जांचीं",
    en: "Check for updates"
  },
  "Download & Install App": {
    mr: "ॲप डाउनलोड आणि इन्स्टॉल करा",
    hi: "ऐप डाउनलोड और इंस्टॉल करें",
    bho: "ऐप डाउनलोड आ इंस्टॉल करीं",
    en: "Download & Install App"
  },
  "Install Guide (iOS)": {
    mr: "iOS इन्स्टॉल मार्गदर्शक",
    hi: "iOS इंस्टॉल निर्देश",
    bho: "iOS इंस्टॉल निर्देश",
    en: "Install Guide (iOS)"
  },
  "Detected Environment:": {
    mr: "डिव्हाइस प्रकार:",
    hi: "डिवाइस प्रकार:",
    bho: "डिवाइस प्रकार:",
    en: "Detected Environment:"
  },
  "Check App Shell Cache": {
    mr: "ॲप कॅशे तपासा",
    hi: "ऐप कैश जांचें",
    bho: "ऐप कैश जांचीं",
    en: "Check App Shell Cache"
  },
  "Device Installation Instructions": {
    mr: "डिव्हाइस इन्स्टॉलेशन सूचना",
    hi: "डिवाइस इंस्टॉलेशन निर्देश",
    bho: "डिवाइस इंस्टॉलेशन निर्देश",
    en: "Device Installation Instructions"
  },
  "Open Chrome menu (⋮)": {
    mr: "Chrome मेनू उघडा (⋮)",
    hi: "Chrome मेनू खोलें (⋮)",
    bho: "Chrome मेनू खोलीं (⋮)",
    en: "Open Chrome menu (⋮)"
  },
  "Tap 'Install app' or 'Add to Home screen'": {
    mr: "'ॲप इन्स्टॉल करा' किंवा 'होम स्क्रीनवर जोडा' वर टॅप करा",
    hi: "'ऐप इंस्टॉल करें' या 'होम स्क्रीन पर जोड़ें' टैप करें",
    bho: "'ऐप इंस्टॉल करीं' या 'होम स्क्रीन पर जोड़ीं' टैप करीं",
    en: "Tap 'Install app' or 'Add to Home screen'"
  },
  "Tap Share button in Safari": {
    mr: "Safari मध्ये शेअर बटणावर टॅप करा",
    hi: "Safari में शेयर बटन टैप करें",
    bho: "Safari में शेयर बटन टैप करीं",
    en: "Tap Share button in Safari"
  },
  "Click address bar install icon (⊕)": {
    mr: "ॲड्रेस बारमधील इन्स्टॉल आयकॉनवर क्लिक करा (⊕)",
    hi: "एड्रेस बार में इंस्टॉल आइकन पर क्लिक करें (⊕)",
    bho: "एड्रेस बार में इंस्टॉल आइकन पर क्लिक करीं (⊕)",
    en: "Click address bar install icon (⊕)"
  },
  "Click 'Install'": {
    mr: "'इन्स्टॉल' वर क्लिक करा",
    hi: "'इंस्टॉल' पर क्लिक करें",
    bho: "'इंस्टॉल' पर क्लिक करीं",
    en: "Click 'Install'"
  },
  "Installation Reminders": {
    mr: "इन्स्टॉलेशन स्मरणपत्रे",
    hi: "इंस्टॉलेशन रिमाइंडर",
    bho: "इंस्टॉलेशन रिमाइंडर",
    en: "Installation Reminders"
  },
  "Show Popup Now": {
    mr: "पॉपअप दाखवा",
    hi: "पॉपअप दिखाएं",
    bho: "पॉपअप देखाईं",
    en: "Show Popup Now"
  },
  "Enabled": {
    mr: "सक्षम",
    hi: "सक्षम",
    bho: "चालू",
    en: "Enabled"
  },
  "Disabled": {
    mr: "अक्षम",
    hi: "अक्षम",
    bho: "बंद",
    en: "Disabled"
  },
  "Account Profile": {
    mr: "खाते प्रोफाइल",
    hi: "खाता प्रोफ़ाइल",
    bho: "खाता प्रोफाइल",
    en: "Account Profile"
  },
  "Back to Dashboard": {
    mr: "डॅशबोर्डवर परत",
    hi: "डैशबोर्ड पर वापस",
    bho: "डैशबोर्ड पर वापस",
    en: "Back to Dashboard"
  },
  "Role": {
    mr: "भूमिका",
    hi: "भूमिका",
    bho: "भूमिका",
    en: "Role"
  },
  "Password & Security": {
    mr: "पासवर्ड आणि सुरक्षा",
    hi: "पासवर्ड और सुरक्षा",
    bho: "पासवर्ड आ सुरक्षा",
    en: "Password & Security"
  },
  "2-Factor Verified": {
    mr: "२-घटक सत्यापित",
    hi: "2-कारक सत्यापित",
    bho: "2-कारक सत्यापित",
    en: "2-Factor Verified"
  },
  "Two-Factor Verification": {
    mr: "दोन-घटक पडताळणी",
    hi: "दोहरा सत्यापन",
    bho: "दुगो सत्यापन",
    en: "Two-Factor Verification"
  },
  "Notifications": {
    mr: "सूचना",
    hi: "सूचनाएं",
    bho: "सूचना",
    en: "Notifications"
  },
  "PWA App": {
    mr: "PWA ॲप",
    hi: "PWA ऐप",
    bho: "PWA ऐप",
    en: "PWA App"
  },
  "Profile Photo Avatar": {
    mr: "प्रोफाइल फोटो",
    hi: "प्रोफ़ाइल फोटो",
    bho: "प्रोफाइल फोटो",
    en: "Profile Photo Avatar"
  },
  "Max size: 1 MB": {
    mr: "कमाल आकार: १ MB",
    hi: "अधिकतम आकार: 1 MB",
    bho: "अधिकतम साइज: 1 MB",
    en: "Max size: 1 MB"
  },
  "Full Name *": {
    mr: "पूर्ण नाव *",
    hi: "पूरा नाम *",
    bho: "पूरा नाम *",
    en: "Full Name *"
  },
  "Email Address *": {
    mr: "ईमेल पत्ता *",
    hi: "ईमेल पता *",
    bho: "ईमेल पता *",
    en: "Email Address *"
  },
  "Phone Number": {
    mr: "फोन नंबर",
    hi: "फ़ोन नंबर",
    bho: "फोन नंबर",
    en: "Phone Number"
  },
  "Phone Number *": {
    mr: "फोन नंबर *",
    hi: "फ़ोन नंबर *",
    bho: "फोन नंबर *",
    en: "Phone Number *"
  },
  "Mobile Number *": {
    mr: "मोबाइल नंबर *",
    hi: "मोबाइल नंबर *",
    bho: "मोबाइल नंबर *",
    en: "Mobile Number *"
  },
  "Room / Flat / House No": {
    mr: "घर / फ्लॅट क्र.",
    hi: "मकान / फ़्लैट नं.",
    bho: "मकान / फ्लैट नं.",
    en: "Room / Flat / House No"
  },
  "Street / Road Name": {
    mr: "रस्ता / मार्ग नाव",
    hi: "सड़क / मार्ग का नाम",
    bho: "सड़क / रास्ता नाम",
    en: "Street / Road Name"
  },
  "Locality / Area": {
    mr: "परिसर / क्षेत्र",
    hi: "इलाका / क्षेत्र",
    bho: "इलाका / क्षेत्र",
    en: "Locality / Area"
  },
  "Municipal Ward": {
    mr: "महानगरपालिका प्रभाग",
    hi: "नगर निगम वार्ड",
    bho: "नगर निगम वार्ड",
    en: "Municipal Ward"
  },
  "PIN Code": {
    mr: "पिन कोड",
    hi: "पिन कोड",
    bho: "पिन कोड",
    en: "PIN Code"
  },
  "Date of Birth": {
    mr: "जन्मतारीख",
    hi: "जन्म तिथि",
    bho: "जन्म तिथि",
    en: "Date of Birth"
  },
  "Save Changes": {
    mr: "बदल जतन करा",
    hi: "बदलाव सहेजें",
    bho: "बदलाव सुरक्षित करीं",
    en: "Save Changes"
  },
  "Save Profile": {
    mr: "प्रोफाइल जतन करा",
    hi: "प्रोफ़ाइल सहेजें",
    bho: "प्रोफाइल सहेजीं",
    en: "Save Profile"
  },
  "Saving...": {
    mr: "जतन करत आहे...",
    hi: "सहेज रहे हैं...",
    bho: "सहेज रहल बा...",
    en: "Saving..."
  },
  "Current Password": {
    mr: "सध्याचा पासवर्ड",
    hi: "वर्तमान पासवर्ड",
    bho: "वर्तमान पासवर्ड",
    en: "Current Password"
  },
  "New Password": {
    mr: "नवीन पासवर्ड",
    hi: "नया पासवर्ड",
    bho: "नया पासवर्ड",
    en: "New Password"
  },
  "Confirm Password": {
    mr: "पासवर्ड पुष्टी करा",
    hi: "पासवर्ड की पुष्टि करें",
    bho: "पासवर्ड पक्का करीं",
    en: "Confirm Password"
  },
  "Confirm New Password": {
    mr: "नवीन पासवर्ड पुष्टी करा",
    hi: "नए पासवर्ड की पुष्टि करें",
    bho: "नया पासवर्ड पक्का करीं",
    en: "Confirm New Password"
  },
  "Update Password": {
    mr: "पासवर्ड अपडेट करा",
    hi: "पासवर्ड अपडेट करें",
    bho: "पासवर्ड अपडेट करीं",
    en: "Update Password"
  },
  "Passwords match": {
    mr: "पासवर्ड जुळतात",
    hi: "पासवर्ड मेल खाते हैं",
    bho: "पासवर्ड मेल खात बा",
    en: "Passwords match"
  },
  "Passwords do not match": {
    mr: "पासवर्ड जुळत नाहीत",
    hi: "पासवर्ड मेल नहीं खाते",
    bho: "पासवर्ड मेल नइखे खात",
    en: "Passwords do not match"
  },
  "Enter your new password": {
    mr: "तुमचा नवीन पासवर्ड प्रविष्ट करा",
    hi: "अपना नया पासवर्ड दर्ज करें",
    bho: "अपन नया पासवर्ड डालीं",
    en: "Enter your new password"
  },
  "Re-enter new password": {
    mr: "नवीन पासवर्ड पुन्हा प्रविष्ट करा",
    hi: "नया पासवर्ड पुनः दर्ज करें",
    bho: "नया पासवर्ड दोबारा डालीं",
    en: "Re-enter new password"
  },
  "Min 6 characters": {
    mr: "किमान ६ अक्षरे",
    hi: "न्यूनतम 6 अक्षर",
    bho: "कम से कम 6 अक्षर",
    en: "Min 6 characters"
  },
  "Global Notifications": {
    mr: "सर्व सूचना",
    hi: "ग्लोबल सूचनाएं",
    bho: "सब सूचना",
    en: "Global Notifications"
  },
  "Muted": {
    mr: "शांत",
    hi: "म्यूट",
    bho: "म्यूट",
    en: "Muted"
  },
  "Incident Location": {
    mr: "घटनेचे ठिकाण",
    hi: "घटना स्थल",
    bho: "घटना के जगह",
    en: "Incident Location"
  },
  "Device GPS Location": {
    mr: "डिव्हाइस जीपीएस स्थान",
    hi: "डिवाइस जीपीएस स्थान",
    bho: "मोबाइल जीपीएस लोकेशन",
    en: "Device GPS Location"
  },
  "GPS Locked": {
    mr: "जीपीएस प्राप्त",
    hi: "जीपीएस लॉक",
    bho: "जीपीएस मिल गइल",
    en: "GPS Locked"
  },
  "1-Tap Auto Detect": {
    mr: "१-टॅप आपोआप शोधा",
    hi: "1-टैप ऑटो डिटेक्ट",
    bho: "एक टैप में पता लगाईं",
    en: "1-Tap Auto Detect"
  },
  "Ground workers will be dispatched to this pin": {
    mr: "या ठिकाणी पालिका कर्मचारी पाठवले जातील",
    hi: "इस स्थान पर नगर निगम कर्मी भेजे जाएंगे",
    bho: "एह लोकेशन पर कर्मचारी लोग के भेजल जाई",
    en: "Ground workers will be dispatched to this pin"
  },
  "Detected Department & Urgency": {
    mr: "विभागाची माहिती आणि तातडी",
    hi: "पहचाना गया विभाग एवं तात्कालिकता",
    bho: "पहचानल विभाग आ प्राथमिकता",
    en: "Detected Department & Urgency"
  },
  "Analyzing context...": {
    mr: "तपासत आहे...",
    hi: "विश्लेषण हो रहा है...",
    bho: "जाँच कइल जा रहल बा...",
    en: "Analyzing context..."
  },
  "Detected Department": {
    mr: "संबंधित विभाग",
    hi: "संबंधित विभाग",
    bho: "पहचानल विभाग",
    en: "Detected Department"
  },
  "Expected Arrival": {
    mr: "अपेक्षित वेळ",
    hi: "अपेक्षित समाधान समय",
    bho: "उम्मीद के समय",
    en: "Expected Arrival"
  },
  "Show top 4 shortcuts": {
    mr: "शीर्ष ४ शॉर्टकट दाखवा",
    hi: "शीर्ष 4 शॉर्टकट दिखाएं",
    bho: "प्रमुख 4 शॉर्टकट दिखाईं",
    en: "Show top 4 shortcuts"
  },
  "View all 12 categories": {
    mr: "सर्व १२ वर्ग पहा",
    hi: "सभी 12 श्रेणियां देखें",
    bho: "सभ 12 श्रेणी देखीं",
    en: "View all 12 categories"
  },
  "Continue to Category & Location": {
    mr: "श्रेणी आणि स्थानाकडे जा",
    hi: "श्रेणी एवं स्थान पर आगे बढ़ें",
    bho: "श्रेणी आ लोकेशन पर आगे बढ़ीं",
    en: "Continue to Category & Location"
  },
  "Continue to Review & Submit": {
    mr: "तपासणी व सबमिट करा",
    hi: "समीक्षा एवं सबमिट पर आगे बढ़ें",
    bho: "समीक्षा आ सबमिट पर आगे बढ़ीं",
    en: "Continue to Review & Submit"
  },
  "Review & Submit": {
    mr: "तपासा आणि सादर करा",
    hi: "समीक्षा एवं सबमिट करें",
    bho: "समीक्षा आ जमा करीं",
    en: "Review & Submit"
  },
  "Please describe the issue before proceeding to the next step.": {
    mr: "कृपया पुढील टप्प्यावर जाण्यापूर्वी समस्येचे वर्णन करा.",
    hi: "कृपया अगले चरण पर जाने से पहले समस्या का विवरण दें।",
    bho: "कृपया आगे बढ़े से पहिले समस्या के विवरण लिखीं।",
    en: "Please describe the issue before proceeding to the next step."
  },

  // Portal Chooser / Landing Screen
  "Unified Municipal Redressal & Ops": {
    mr: "एकात्मिक महापालिका तक्रार निवारण व कार्यप्रणाली",
    hi: "एकीकृत नगर निगम शिकायत निवारण एवं संचालन",
    bho: "एकीकृत नगर निगम समस्या निवारण आ संचालन",
    en: "Unified Municipal Redressal & Ops"
  },
  "Civic Governance,": {
    mr: "नागरी प्रशासन,",
    hi: "नागरिक शासन,",
    bho: "नागरिक शासन,",
    en: "Civic Governance,"
  },
  "Simple & Transparent.": {
    mr: "सोपे आणि पारदर्शक.",
    hi: "सरल एवं पारदर्शी।",
    bho: "सरल आ पारदर्शी।",
    en: "Simple & Transparent."
  },
  "Report civic issues in Marathi, Hindi, Bhojpuri, or English, track live statutory resolution under RTSA 2015, and manage field operations.": {
    mr: "मराठी, हिंदी, भोजपुरी किंवा इंग्रजी भाषेत तक्रार नोंदवा, सेवा हमी कायदा (RTSA 2015) अंतर्गत थेट प्रगती तपासा आणि कामे व्यवस्थापित करा.",
    hi: "मराठी, हिंदी, भोजपुरी या अंग्रेजी में शिकायत दर्ज करें, सेवा का अधिकार (RTSA 2015) के तहत लाइव समाधान ट्रैक करें और कार्य संचालन प्रबंधित करें।",
    bho: "मराठी, हिंदी, भोजपुरी भा अंग्रेजी में शिकायत दर्ज करीं, आरटीएसए 2015 के तहत लाइव समाधान देखीं आ काम संभालीं।",
    en: "Report civic issues in Marathi, Hindi, Bhojpuri, or English, track live statutory resolution under RTSA 2015, and manage field operations."
  },
  "Track Ticket ID (e.g. MUM-2026-X892)...": {
    mr: "तक्रार क्रमांक टाका (उदा. MUM-2026-X892)...",
    hi: "शिकायत क्रमांक दर्ज करें (उदा. MUM-2026-X892)...",
    bho: "टिकट नंबर डालीं (जइसे MUM-2026-X892)...",
    en: "Track Ticket ID (e.g. MUM-2026-X892)..."
  },
  "Select Portal Entry": {
    mr: "पोर्टल प्रवेश निवडा",
    hi: "पोर्टल प्रवेश चुनें",
    bho: "पोर्टल प्रवेश चुनीं",
    en: "Select Portal Entry"
  },
  "Direct Citizen Portal": {
    mr: "नागरिक थेट सेवा पोर्टल",
    hi: "नागरिक प्रत्यक्ष सेवा पोर्टल",
    bho: "नागरिक सेवा पोर्टल",
    en: "Direct Citizen Portal"
  },
  "Official Administration": {
    mr: "महानगरपालिका अधिकारी प्रशासन",
    hi: "नगर निगम अधिकारी प्रशासन",
    bho: "नगर निगम अधिकारी प्रशासन",
    en: "Official Administration"
  },
  "Staff Workstation": {
    mr: "कर्मचारी वर्कस्टेशन",
    hi: "कर्मचारी वर्कस्टेशन",
    bho: "कर्मचारी वर्कस्टेशन",
    en: "Staff Workstation"
  },
  "Citizen Desk": {
    mr: "नागरिक सेवा केंद्र",
    hi: "नागरिक सेवा डेस्क",
    bho: "नागरिक सेवा डेस्क",
    en: "Citizen Desk"
  },
  "Authority HQ": {
    mr: "मुख्यालय प्राधिकरण",
    hi: "मुख्यालय प्राधिकरण",
    bho: "मुख्यालय प्राधिकरण",
    en: "Authority HQ"
  },
  "Field Ops Hub": {
    mr: "क्षेत्रीय कर्मचारी केंद्र",
    hi: "फील्ड ऑप्स हब",
    bho: "फील्ड ऑप्स हब",
    en: "Field Ops Hub"
  },
  "Public Redressal": {
    mr: "सार्वजनिक निवारण",
    hi: "सार्वजनिक निवारण",
    bho: "सार्वजनिक निवारण",
    en: "Public Redressal"
  },
  "Command & Analytics": {
    mr: "कमान आणि विश्लेषण",
    hi: "कमान एवं विश्लेषण",
    bho: "कमान आ विश्लेषण",
    en: "Command & Analytics"
  },
  "Ground Engineering": {
    mr: "प्रत्यक्ष क्षेत्रीय दुरुस्ती",
    hi: "जमीनी इंजीनियरिंग एवं कार्य",
    bho: "जमीनी काम",
    en: "Ground Engineering"
  },
  "Lodge civic grievances with voice intake in 4 languages, track statutory SLAs, and verify site repairs.": {
    mr: "४ भाषांमध्ये आवाजाद्वारे तक्रार नोंदवा, वेळेवर एसएलए तपासा आणि प्रत्यक्ष काम पडताळा.",
    hi: "४ भाषाओं में वॉयस इनपुट के साथ शिकायत दर्ज करें, वैधानिक एसएलए ट्रैक करें और कार्य सत्यापित करें।",
    bho: "४ भाषा में बोल के शिकायत दर्ज करीं, एसएलए समय देखीं आ काम जाँचीं।",
    en: "Lodge civic grievances with voice intake in 4 languages, track statutory SLAs, and verify site repairs."
  },
  "Citywide municipal dashboard, AI triage telemetry, SLA breach alerts, and inter-departmental dispatch.": {
    mr: "शहरव्यापी महापालिका डॅशबोर्ड, एआय वर्गीकरण टेलिमेट्री, एसएलए उल्लंघन सूचना आणि विभाग समन्वय.",
    hi: "शहरव्यापी नगर निगम डैशबोर्ड, एआई वर्गीकरण टेलीमेट्री, एसएलए उल्लंघन चेतावनी और अंतर-विभागीय प्रेषण।",
    bho: "शहरव्यापी नगर निगम डैशबोर्ड, एआई वर्गीकरण, एसएलए चेतावनी आ विभागन के काम बाँटल।",
    en: "Citywide municipal dashboard, AI triage telemetry, SLA breach alerts, and inter-departmental dispatch."
  },
  "Assigned ground tickets queue, GPS location routing, before/after proof capture, and task closure.": {
    mr: "नियुक्त कामांची रांग, जीपीएस दिशादर्शन, आधी/नंतरचा पुरावा फोटो आणि काम पूर्ण करणे.",
    hi: "सौंपे गए कार्यों की कतार, जीपीएस लोकेशन, पहले/बाद का फोटो प्रमाण और कार्य समापन।",
    bho: "सौंपल गइल काम के लाइन, जीपीएस लोकेशन, पहिले/बाद के फोटो प्रमाण आ काम पूरा कइल।",
    en: "Assigned ground tickets queue, GPS location routing, before/after proof capture, and task closure."
  },
  "Enter as Citizen": {
    mr: "नागरिक म्हणून प्रवेश करा",
    hi: "नागरिक के रूप में प्रवेश करें",
    bho: "नागरिक बन के प्रवेश करीं",
    en: "Enter as Citizen"
  },
  "Enter as Authority": {
    mr: "प्राधिकरण म्हणून प्रवेश करा",
    hi: "प्राधिकरण के रूप में प्रवेश करें",
    bho: "प्राधिकरण बन के प्रवेश करीं",
    en: "Enter as Authority"
  },
  "Enter as Field": {
    mr: "कर्मचारी म्हणून प्रवेश करा",
    hi: "कर्मचारी के रूप में प्रवेश करें",
    bho: "कर्मचारी बन के प्रवेश करीं",
    en: "Enter as Field"
  },
  "Custom Credentials Sign In →": {
    mr: "वापरकर्ता नाव व पासवर्डने साइन इन करा →",
    hi: "उपयोगकर्ता नाम व पासवर्ड से साइन इन करें →",
    bho: "यूजरनेम पासवर्ड से साइन इन करीं →",
    en: "Custom Credentials Sign In →"
  },
  "Instant Demo Switcher (No Password Required):": {
    mr: "झटपट डेमो लॉगिन (पासवर्ड आवश्यक नाही):",
    hi: "त्वरित डेमो लॉगिन (पासवर्ड आवश्यक नहीं):",
    bho: "तुरंत डेमो लॉगिन (कवनो पासवर्ड ना चाहीं):",
    en: "Instant Demo Switcher (No Password Required):"
  },
  "Sign In / Portals": {
    mr: "साइन इन / पोर्टल्स",
    hi: "साइन इन / पोर्टल्स",
    bho: "साइन इन / पोर्टल्स",
    en: "Sign In / Portals"
  },
  "Lodge Grievance & Track Status": {
    mr: "तक्रार नोंदवा आणि स्थिती तपासा",
    hi: "शिकायत दर्ज करें और स्थिति जांचें",
    bho: "शिकायत दर्ज करीं आ स्थिति देखीं",
    en: "Lodge Grievance & Track Status"
  },
  "Secure Access for Officials": {
    mr: "अधिकाऱ्यांसाठी सुरक्षित प्रवेश",
    hi: "अधिकारियों के लिए सुरक्षित पहुंच",
    bho: "अधिकारी लोग खातिर सुरक्षित पहुँच",
    en: "Secure Access for Officials"
  },
  "Quick Track Complaint": {
    mr: "जलद तक्रार स्थिती ट्रॅक",
    hi: "त्वरित शिकायत स्थिति ट्रैक",
    bho: "तुरंत शिकायत स्थिति ट्रैक",
    en: "Quick Track Complaint"
  },
  "Demo One-Click Logins": {
    mr: "डेमो एक-क्लिक लॉगिन खाती",
    hi: "डेमो एक-क्लिक लॉगिन खाते",
    bho: "डेमो एक-क्लिक लॉगिन खाता",
    en: "Demo One-Click Logins"
  },
  "Instant login as any stakeholder to test full workflows": {
    mr: "सर्व कार्यप्रवाह तपासण्यासाठी कोणत्याही भूमिकेतून थेट लॉगिन करा",
    hi: "सभी वर्कफ़्लो की जांच के लिए किसी भी भूमिका में तुरंत लॉगिन करें",
    bho: "सभ काम जांचे खातिर कवनो रोल में तुरंत लॉगिन करीं",
    en: "Instant login as any stakeholder to test full workflows"
  },
  "Login to your account": {
    mr: "तुमच्या खात्यात लॉगिन करा",
    hi: "अपने खाते में लॉगिन करें",
    bho: "आपन खाता में लॉगिन करीं",
    en: "Login to your account"
  },
  "Choose Access Portal:": {
    mr: "प्रवेश पोर्टल निवडा:",
    hi: "पहुंच पोर्टल चुनें:",
    bho: "पोर्टल चुनीं:",
    en: "Choose Access Portal:"
  },
  "Username or Email": {
    mr: "वापरकर्ता नाव किंवा ईमेल",
    hi: "उपयोगकर्ता नाम या ईमेल",
    bho: "यूजरनेम भा ईमेल",
    en: "Username or Email"
  },
  "Password": {
    mr: "पासवर्ड",
    hi: "पासवर्ड",
    bho: "पासवर्ड",
    en: "Password"
  },
  "Full Name": {
    mr: "पूर्ण नाव",
    hi: "पूरा नाम",
    bho: "पूरा नाम",
    en: "Full Name"
  },
  "Mobile Number": {
    mr: "मोबाईल नंबर",
    hi: "मोबाइल नंबर",
    bho: "मोबाइल नंबर",
    en: "Mobile Number"
  },
  "Email Address": {
    mr: "ईमेल पत्ता",
    hi: "ईमेल पता",
    bho: "ईमेल पता",
    en: "Email Address"
  },
  "Select Ward": {
    mr: "प्रभाग (वॉर्ड) निवडा",
    hi: "वार्ड चुनें",
    bho: "वार्ड चुनीं",
    en: "Select Ward"
  },
  "Pincode": {
    mr: "पिनकोड",
    hi: "पिनकोड",
    bho: "पिनकोड",
    en: "Pincode"
  },
  "Room / Flat No": {
    mr: "खोली / फ्लॅट क्र.",
    hi: "कमरा / फ्लैट नं.",
    bho: "कमरा / फ्लैट नं.",
    en: "Room / Flat No"
  },
  "Street / Road": {
    mr: "रस्ता / गल्ली",
    hi: "सड़क / मार्ग",
    bho: "सड़क / रास्ता",
    en: "Street / Road"
  },
  "Landmark": {
    mr: "जवळचे ठिकाण (लँडमार्क)",
    hi: "नजदीकी स्थान (लैंडमार्क)",
    bho: "नजदीकी निशान (लैंडमार्क)",
    en: "Landmark"
  },
  "Remember Me": {
    mr: "माझे स्मरण ठेवा",
    hi: "मुझे याद रखें",
    bho: "हमके याद रखीं",
    en: "Remember Me"
  },
  "Don't have an account?": {
    mr: "खाते नाही का?",
    hi: "खाता नहीं है?",
    bho: "खाता नइखे का?",
    en: "Don't have an account?"
  },
  "Already have an account?": {
    mr: "आधीच खाते आहे का?",
    hi: "क्या आपके पास पहले से खाता है?",
    bho: "का पहिले से खाता बा?",
    en: "Already have an account?"
  },
  "Create Account": {
    mr: "नवीन खाते तयार करा",
    hi: "नया खाता बनाएं",
    bho: "नया खाता बनाईं",
    en: "Create Account"
  },
  "Log In": {
    mr: "लॉगिन करा",
    hi: "लॉग इन करें",
    bho: "लॉग इन करीं",
    en: "Log In"
  },
  "Register New Citizen Account": {
    mr: "नवीन नागरिक खाते नोंदणी करा",
    hi: "नया नागरिक खाता पंजीकृत करें",
    bho: "नया नागरिक खाता रजिस्टर करीं",
    en: "Register New Citizen Account"
  },

  // Navigation Links & Global Menu
  "File New Complaint": {
    mr: "नवीन तक्रार नोंदवा",
    hi: "नई शिकायत दर्ज करें",
    bho: "नया शिकायत दर्ज करीं",
    en: "File New Complaint"
  },
  "File Complaint": {
    mr: "तक्रार नोंदवा",
    hi: "शिकायत दर्ज करें",
    bho: "शिकायत दर्ज करीं",
    en: "File Complaint"
  },
  "My Complaints & History": {
    mr: "माझ्या तक्रारी आणि इतिहास",
    hi: "मेरी शिकायतें एवं इतिहास",
    bho: "हमार शिकायत आ इतिहास",
    en: "My Complaints & History"
  },
  "My Complaints": {
    mr: "माझ्या तक्रारी",
    hi: "मेरी शिकायतें",
    bho: "हमार शिकायत",
    en: "My Complaints"
  },
  "My Grievance List": {
    mr: "माझी तक्रार यादी",
    hi: "मेरी शिकायत सूची",
    bho: "हमार समस्या सूची",
    en: "My Grievance List"
  },
  "Public Grievance List": {
    mr: "सार्वजनिक तक्रार यादी",
    hi: "सार्वजनिक शिकायत सूची",
    bho: "सार्वजनिक समस्या सूची",
    en: "Public Grievance List"
  },
  "Track Status": {
    mr: "स्थिती तपासा",
    hi: "स्थिति जांचें",
    bho: "स्थिति देखीं",
    en: "Track Status"
  },
  "Track Progress & Arrival": {
    mr: "प्रगती आणि आगमन तपासा",
    hi: "प्रगति और आगमन जांचें",
    bho: "प्रगति आ आगमन देखीं",
    en: "Track Progress & Arrival"
  },
  "Help & FAQ": {
    mr: "मदत आणि वारंवार विचारले जाणारे प्रश्न",
    hi: "मदद और अक्सर पूछे जाने वाले प्रश्न",
    bho: "मदद आ सवाल-जवाब",
    en: "Help & FAQ"
  },
  "Role Navigation": {
    mr: "भूमिका नेव्हिगेशन",
    hi: "भूमिका नेविगेशन",
    bho: "भूमिका नेविगेशन",
    en: "Role Navigation"
  },
  "Menu Navigation": {
    mr: "मेनू नेव्हिगेशन",
    hi: "मेनू नेविगेशन",
    bho: "मेनू नेविगेशन",
    en: "Menu Navigation"
  },
  "Light Theme Mode": {
    mr: "लाईट थीम",
    hi: "लाइट थीम",
    bho: "लाइट थीम",
    en: "Light Theme Mode"
  },
  "Dark Theme Mode": {
    mr: "डार्क थीम",
    hi: "डार्क थीम",
    bho: "डार्क थीम",
    en: "Dark Theme Mode"
  },
  "My Account Profile": {
    mr: "माझे खाते",
    hi: "मेरा खाता",
    bho: "हमार खाता",
    en: "My Account Profile"
  },
  "Profile & Address": {
    mr: "प्रोफाइल आणि पत्ता",
    hi: "प्रोफाइल एवं पता",
    bho: "प्रोफाइल आ पता",
    en: "Profile & Address"
  },
  "Sign Out Session": {
    mr: "लॉग आउट करा",
    hi: "लॉग आउट करें",
    bho: "लॉग आउट करीं",
    en: "Sign Out Session"
  },
  "Sign Out": {
    mr: "लॉग आउट",
    hi: "लॉग आउट",
    bho: "लॉग आउट",
    en: "Sign Out"
  },
  "Sign In": {
    mr: "साइन इन करा",
    hi: "साइन इन करें",
    bho: "साइन इन करीं",
    en: "Sign In"
  },
  "Login": {
    mr: "लॉगिन",
    hi: "लॉगिन",
    bho: "लॉगिन",
    en: "Login"
  },
  "Register": {
    mr: "नोंदणी करा",
    hi: "पंजीकरण करें",
    bho: "रजिस्टर करीं",
    en: "Register"
  },
  "AI Assistant": {
    mr: "एआय सहाय्यक",
    hi: "एआई सहायक",
    bho: "एआई सहायक",
    en: "AI Assistant"
  },
  "AI Mitra Assistant": {
    mr: "एआय मित्र सहाय्यक",
    hi: "एआई मित्र सहायक",
    bho: "एआई मित्र सहायक",
    en: "AI Mitra Assistant"
  },
  "AI Mitra Municipal Assistant": {
    mr: "एआय मित्र महापालिका सहाय्यक",
    hi: "एआई मित्र नगर निगम सहायक",
    bho: "एआई मित्र नगर निगम सहायक",
    en: "AI Mitra Municipal Assistant"
  },
  "Language": {
    mr: "भाषा",
    hi: "भाषा",
    bho: "भाषा",
    en: "Language"
  },
  "Select Portal Language": {
    mr: "पोर्टल भाषा निवडा",
    hi: "पोर्टल भाषा चुनें",
    bho: "पोर्टल भाषा चुनीं",
    en: "Select Portal Language"
  },
  "Emergency": {
    mr: "आणीबाणी",
    hi: "आपातकाल",
    bho: "आपातकाल",
    en: "Emergency"
  },

  // Role Names & Badge Labels
  "Citizen": {
    mr: "नागरिक",
    hi: "नागरिक",
    bho: "नागरिक",
    en: "Citizen"
  },
  "Citizen Resident": {
    mr: "नागरिक / स्थानिक रहिवासी",
    hi: "नागरिक / स्थानीय निवासी",
    bho: "नागरिक / स्थानीय निवासी",
    en: "Citizen Resident"
  },
  "Admin Command": {
    mr: "प्रशासकीय कमान",
    hi: "प्रशासनिक कमान",
    bho: "प्रशासनिक कमान",
    en: "Admin Command"
  },
  "Authority HQ Command": {
    mr: "मुख्यालय प्राधिकरण कमान",
    hi: "मुख्यालय प्राधिकरण कमान",
    bho: "मुख्यालय प्राधिकरण कमान",
    en: "Authority HQ Command"
  },
  "Dept Head": {
    mr: "विभाग प्रमुख",
    hi: "विभाग प्रमुख",
    bho: "विभाग प्रमुख",
    en: "Dept Head"
  },
  "Department Head": {
    mr: "विभाग प्रमुख",
    hi: "विभाग प्रमुख",
    bho: "विभाग प्रमुख",
    en: "Department Head"
  },
  "Department Head Dashboard": {
    mr: "विभाग प्रमुख डॅशबोर्ड",
    hi: "विभाग प्रमुख डैशबोर्ड",
    bho: "विभाग प्रमुख डैशबोर्ड",
    en: "Department Head Dashboard"
  },
  "Ward Head": {
    mr: "प्रभाग प्रमुख (वॉर्ड अधिकारी)",
    hi: "वार्ड प्रमुख (वार्ड अधिकारी)",
    bho: "वार्ड प्रमुख (वार्ड अधिकारी)",
    en: "Ward Head"
  },
  "Ward Head Dashboard": {
    mr: "प्रभाग प्रमुख डॅशबोर्ड",
    hi: "वार्ड प्रमुख डैशबोर्ड",
    bho: "वार्ड प्रमुख डैशबोर्ड",
    en: "Ward Head Dashboard"
  },
  "Ward Officer": {
    mr: "प्रभाग अधिकारी",
    hi: "वार्ड अधिकारी",
    bho: "वार्ड अधिकारी",
    en: "Ward Officer"
  },
  "Field Staff": {
    mr: "क्षेत्रीय कर्मचारी",
    hi: "फील्ड कर्मचारी",
    bho: "फील्ड कर्मचारी",
    en: "Field Staff"
  },
  "Field Worker": {
    mr: "फील्ड कामगार / तंत्रज्ञ",
    hi: "फील्ड कार्यकर्ता / तकनीशियन",
    bho: "फील्ड वर्कर / तकनीशियन",
    en: "Field Worker"
  },
  "Field Engineer": {
    mr: "क्षेत्रीय अभियंता",
    hi: "फील्ड इंजीनियर",
    bho: "फील्ड इंजीनियर",
    en: "Field Engineer"
  },
  "Worker Dashboard": {
    mr: "कर्मचारी कार्य डॅशबोर्ड",
    hi: "कार्यकर्ता कार्य डैशबोर्ड",
    bho: "वर्कर काम डैशबोर्ड",
    en: "Worker Dashboard"
  },
  "SLA Auditor": {
    mr: "गुणवत्ता आणि एसएलए लेखापरीक्षक",
    hi: "गुणवत्ता एवं एसएलए लेखापरीक्षक",
    bho: "क्वालिटी आ एसएलए ऑडिटर",
    en: "SLA Auditor"
  },
  "Quality Auditor": {
    mr: "गुणवत्ता लेखापरीक्षक",
    hi: "गुणवत्ता लेखापरीक्षक",
    bho: "क्वालिटी ऑडिटर",
    en: "Quality Auditor"
  },
  "Auditor Dashboard": {
    mr: "ऑडिटर डॅशबोर्ड",
    hi: "ऑडिटर डैशबोर्ड",
    bho: "ऑडिटर डैशबोर्ड",
    en: "Auditor Dashboard"
  },
  "City Authority": {
    mr: "शहर महापालिका प्राधिकरण",
    hi: "नगर निगम प्राधिकरण",
    bho: "नगर निगम प्राधिकरण",
    en: "City Authority"
  },
  "Commissioner": {
    mr: "महानगरपालिका आयुक्त",
    hi: "नगर निगम आयुक्त",
    bho: "नगर निगम कमिश्नर",
    en: "Commissioner"
  },

  // Authority & Administration Sidebar Links
  "Manage Authorities": {
    mr: "प्राधिकरण व्यवस्थापन",
    hi: "प्राधिकरण प्रबंधन",
    bho: "प्राधिकरण प्रबंधन",
    en: "Manage Authorities"
  },
  "Manage Departments": {
    mr: "विभाग व्यवस्थापन",
    hi: "विभाग प्रबंधन",
    bho: "विभाग प्रबंधन",
    en: "Manage Departments"
  },
  "Manage Auditors": {
    mr: "ऑडिटर व्यवस्थापन",
    hi: "ऑडिटर प्रबंधन",
    bho: "ऑडिटर प्रबंधन",
    en: "Manage Auditors"
  },
  "Manage Wards": {
    mr: "प्रभाग (वॉर्ड) व्यवस्थापन",
    hi: "वार्ड प्रबंधन",
    bho: "वार्ड प्रबंधन",
    en: "Manage Wards"
  },
  "Ward Management": {
    mr: "प्रभाग (वॉर्ड) व्यवस्थापन",
    hi: "वार्ड प्रबंधन",
    bho: "वार्ड प्रबंधन",
    en: "Ward Management"
  },
  "24 Wards": {
    mr: "२४ प्रशासकीय प्रभाग",
    hi: "२४ प्रशासनिक वार्ड",
    bho: "२४ वार्ड",
    en: "24 Wards"
  },
  "User Management": {
    mr: "वापरकर्ता व्यवस्थापन",
    hi: "उपयोगकर्ता प्रबंधन",
    bho: "यूजर प्रबंधन",
    en: "User Management"
  },
  "SLA & Performance Analytics": {
    mr: "एसएलए आणि कार्यप्रदर्शन विश्लेषण",
    hi: "एसएलए एवं प्रदर्शन विश्लेषण",
    bho: "एसएलए आ प्रदर्शन विश्लेषण",
    en: "SLA & Performance Analytics"
  },
  "Work Reports & Resolution Proofs": {
    mr: "काम अहवाल आणि निवारण पुरावा",
    hi: "कार्य रिपोर्ट एवं समाधान प्रमाण",
    bho: "काम रिपोर्ट आ समाधान प्रमाण",
    en: "Work Reports & Resolution Proofs"
  },
  "Work Reports": {
    mr: "काम अहवाल",
    hi: "कार्य रिपोर्ट",
    bho: "काम रिपोर्ट",
    en: "Work Reports"
  },
  "Duplicate Detection": {
    mr: "तक्रार नक्कल शोध",
    hi: "डुप्लिकेट शिकायत पहचान",
    bho: "डुप्लिकेट शिकायत पहचान",
    en: "Duplicate Detection"
  },
  "Authentication Audit Log": {
    mr: "प्रमाणीकरण सुरक्षा ऑडिट लॉग",
    hi: "प्रमाणीकरण सुरक्षा ऑडिट लॉग",
    bho: "प्रमाणीकरण सुरक्षा ऑडिट लॉग",
    en: "Authentication Audit Log"
  },
  "Security Audit Logs": {
    mr: "सुरक्षा ऑडिट लॉग",
    hi: "सुरक्षा ऑडिट लॉग",
    bho: "सुरक्षा ऑडिट लॉग",
    en: "Security Audit Logs"
  },
  "Dept Leaderboard & Wards": {
    mr: "विभाग क्रमवारी आणि प्रभाग",
    hi: "विभाग लीडरबोर्ड एवं वार्ड",
    bho: "विभाग लीडरबोर्ड आ वार्ड",
    en: "Dept Leaderboard & Wards"
  },
  "Ward Workstation & Workers": {
    mr: "प्रभाग वर्कस्टेशन व कामगार",
    hi: "वार्ड वर्कस्टेशन एवं कार्यकर्ता",
    bho: "वार्ड वर्कस्टेशन आ वर्कर",
    en: "Ward Workstation & Workers"
  },
  "My Assigned Field Tasks": {
    mr: "माझी नियुक्त क्षेत्रीय कामे",
    hi: "मेरे सौंपे गए फील्ड कार्य",
    bho: "हमार सौंपल गइल फील्ड काम",
    en: "My Assigned Field Tasks"
  },
  "Auditor SLA & Telemetry": {
    mr: "ऑडिटर एसएलए आणि टेलिमेट्री",
    hi: "ऑडिटर एसएलए एवं टेलीमेट्री",
    bho: "ऑडिटर एसएलए आ टेलीमेट्री",
    en: "Auditor SLA & Telemetry"
  },
  "Telemetry & Architecture": {
    mr: "प्रणाली टेलिमेट्री व आर्किटेक्चर",
    hi: "सिस्टम टेलीमेट्री एवं आर्किटेक्चर",
    bho: "सिस्टम टेलीमेट्री आ आर्किटेक्चर",
    en: "Telemetry & Architecture"
  },
  "Citizen Charter & DPDP": {
    mr: "नागरिक सनद आणि गोपनीयता नियम",
    hi: "नागरिक चार्टर एवं गोपनीयता नियम",
    bho: "नागरिक चार्टर आ गोपनीयता नियम",
    en: "Citizen Charter & DPDP"
  },
  "Citizen Terms & DPDP Consent": {
    mr: "नागरिक अटी व डिजिटल गोपनीयता संमती",
    hi: "नागरिक शर्तें एवं डिजिटल गोपनीयता सहमति",
    bho: "नागरिक शर्त आ डिजिटल गोपनीयता सहमति",
    en: "Citizen Terms & DPDP Consent"
  },

  // Bottom Navigation Items
  "Overview": {
    mr: "आढावा",
    hi: "अवलोकन",
    bho: "अवलोकन",
    en: "Overview"
  },
  "SLA Radar": {
    mr: "एसएलए रडार",
    hi: "एसएलए रडार",
    bho: "एसएलए रडार",
    en: "SLA Radar"
  },
  "Staff": {
    mr: "कर्मचारी",
    hi: "स्टाफ",
    bho: "स्टाफ",
    en: "Staff"
  },
  "Security": {
    mr: "सुरक्षा",
    hi: "सुरक्षा",
    bho: "सुरक्षा",
    en: "Security"
  },
  "My Tasks": {
    mr: "माझे काम",
    hi: "मेरे कार्य",
    bho: "हमार काम",
    en: "My Tasks"
  },
  "Active Tasks": {
    mr: "सक्रिय कामे",
    hi: "सक्रिय कार्य",
    bho: "चालू काम",
    en: "Active Tasks"
  },
  "Completed Tasks": {
    mr: "पूर्ण कामे",
    hi: "पूर्ण कार्य",
    bho: "पूरा काम",
    en: "Completed Tasks"
  },
  "Completed": {
    mr: "पूर्ण",
    hi: "पूर्ण",
    bho: "पूरा भइल",
    en: "Completed"
  },
  "Dept Stats": {
    mr: "विभाग आकडेवारी",
    hi: "विभाग आंकड़े",
    bho: "विभाग आंकड़ा",
    en: "Dept Stats"
  },
  "All Wards": {
    mr: "सर्व प्रभाग",
    hi: "सभी वार्ड",
    bho: "सभ वार्ड",
    en: "All Wards"
  },
  "Ward Tasks": {
    mr: "प्रभाग कामे",
    hi: "वार्ड कार्य",
    bho: "वार्ड काम",
    en: "Ward Tasks"
  },
  "Workers": {
    mr: "कर्मचारी",
    hi: "कार्यकर्ता",
    bho: "वर्कर",
    en: "Workers"
  },
  "Audit Logs": {
    mr: "ऑडिट लॉग",
    hi: "ऑडिट लॉग",
    bho: "ऑडिट लॉग",
    en: "Audit Logs"
  },
  "Auditor View": {
    mr: "ऑडिटर दृश्य",
    hi: "ऑडिटर दृश्य",
    bho: "ऑडिटर व्यू",
    en: "Auditor View"
  },
  "Breached SLAs": {
    mr: "वेळ ओलांडलेले एसएलए",
    hi: "समय सीमा पार एसएलए",
    bho: "समय पार एसएलए",
    en: "Breached SLAs"
  },
  "Performance": {
    mr: "कार्यप्रदर्शन",
    hi: "प्रदर्शन",
    bho: "प्रदर्शन",
    en: "Performance"
  },
  "File New": {
    mr: "नवीन तक्रार",
    hi: "नई शिकायत",
    bho: "नया शिकायत",
    en: "File New"
  },
  "My List": {
    mr: "माझी यादी",
    hi: "मेरी सूची",
    bho: "हमार लिस्ट",
    en: "My List"
  },
  "Track": {
    mr: "ट्रॅक करा",
    hi: "ट्रैक करें",
    bho: "ट्रैक करीं",
    en: "Track"
  },
  "Chatbot": {
    mr: "एआय चॅट",
    hi: "एआई चैट",
    bho: "एआई चैट",
    en: "Chatbot"
  },
  "Triage": {
    mr: "तक्रार वर्गीकरण",
    hi: "शिकायत वर्गीकरण",
    bho: "शिकायत वर्गीकरण",
    en: "Triage"
  },
  "Duplicates": {
    mr: "नक्कल तक्रारी",
    hi: "डुप्लिकेट शिकायतें",
    bho: "डुप्लिकेट समस्या",
    en: "Duplicates"
  },
  "Field Proof": {
    mr: "क्षेत्रीय पुरावा",
    hi: "फील्ड प्रमाण",
    bho: "फील्ड प्रमाण",
    en: "Field Proof"
  },
  "Profile": {
    mr: "प्रोफाइल",
    hi: "प्रोफाइल",
    bho: "प्रोफाइल",
    en: "Profile"
  },
  "AI Mitra": {
    mr: "एआय मित्र",
    hi: "एआई मित्र",
    bho: "एआई मित्र",
    en: "AI Mitra"
  },
  "Report": {
    mr: "नोंदवा",
    hi: "दर्ज करें",
    bho: "दर्ज करीं",
    en: "Report"
  },
  "My Grievances": {
    mr: "माझ्या तक्रारी",
    hi: "मेरी शिकायतें",
    bho: "हमार शिकायत",
    en: "My Grievances"
  },

  // Steps in Citizen Complaint Form
  "1. Speak / Describe": {
    mr: "१. बोला किंवा लिहा",
    hi: "१. बोलें या लिखें",
    bho: "१. बोलीं भा लिखीं",
    en: "1. Speak / Describe"
  },
  "2. AI & Location": {
    mr: "२. एआय व ठिकाण",
    hi: "२. एआई एवं स्थान",
    bho: "२. एआई आ स्थान",
    en: "2. AI & Location"
  },
  "3. Review & Submit": {
    mr: "३. तपासा व पाठवा",
    hi: "३. समीक्षा एवं जमा",
    bho: "३. जाँचीं आ जमा करीं",
    en: "3. Review & Submit"
  },
  "Select Problem Category": {
    mr: "समस्येचा प्रवर्ग निवडा",
    hi: "समस्या की श्रेणी चुनें",
    bho: "समस्या के श्रेणी चुनीं",
    en: "Select Problem Category"
  },
  "Issue Description & Multilingual Voice": {
    mr: "समस्येचे वर्णन व बहुभाषिक आवाज टायपिंग",
    hi: "समस्या का विवरण एवं बहुभाषी वॉयस टाइपिंग",
    bho: "समस्या के विवरण आ बहुभाषी आवाज टाइपिंग",
    en: "Issue Description & Multilingual Voice"
  },
  "Incident Location & Ward Verification": {
    mr: "घटनेचे ठिकाण व प्रभाग पडताळणी",
    hi: "घटना स्थल एवं वार्ड सत्यापन",
    bho: "घटना स्थल आ वार्ड सत्यापन",
    en: "Incident Location & Ward Verification"
  },
  "Photo / Video Proof (Optional)": {
    mr: "फोटो / व्हिडिओ पुरावा (पर्यायी)",
    hi: "फोटो / वीडियो प्रमाण (वैकल्पिक)",
    bho: "फोटो भा वीडियो प्रमाण (वैकल्पिक)",
    en: "Photo / Video Proof (Optional)"
  },
  "Submit Secured Grievance": {
    mr: "तक्रार सुरक्षित नोंदवा",
    hi: "सुरक्षित शिकायत दर्ज करें",
    bho: "शिकायत सुरक्षित दर्ज करीं",
    en: "Submit Secured Grievance"
  },
  "Submit Complaint": {
    mr: "तक्रार दाखल करा",
    hi: "शिकायत जमा करें",
    bho: "शिकायत जमा करीं",
    en: "Submit Complaint"
  },
  "Submitting...": {
    mr: "दाखल होत आहे...",
    hi: "जमा हो रहा है...",
    bho: "जमा होत बा...",
    en: "Submitting..."
  },
  "Please wait...": {
    mr: "कृपया प्रतीक्षा करा...",
    hi: "कृपया प्रतीक्षा करें...",
    bho: "कृपया प्रतीक्षा करीं...",
    en: "Please wait..."
  },
  "Emergency (Life Threatening / Danger)": {
    mr: "आणीबाणी (जीवघेणा / गंभीर धोका)",
    hi: "आपातकाल (जीवन के लिए खतरा / गंभीर जोखिम)",
    bho: "आपातकाल (जानलेवा खतरा / गंभीर जोखिम)",
    en: "Emergency (Life Threatening / Danger)"
  },
  "Describe your problem": {
    mr: "तुमच्या समस्येचे वर्णन करा",
    hi: "अपनी समस्या का वर्णन करें",
    bho: "आपन समस्या के बारे में बताईं",
    en: "Describe your problem"
  },
  "Address / Location": {
    mr: "पत्ता / ठिकाण",
    hi: "पता / स्थान",
    bho: "पता / स्थान",
    en: "Address / Location"
  },
  "Category": {
    mr: "प्रवर्ग",
    hi: "श्रेणी",
    bho: "श्रेणी",
    en: "Category"
  },
  "Select Category": {
    mr: "प्रवर्ग निवडा",
    hi: "श्रेणी चुनें",
    bho: "श्रेणी चुनीं",
    en: "Select Category"
  },
  "Voice Typing": {
    mr: "आवाजाद्वारे बोला",
    hi: "आवाज से बोलें",
    bho: "आवाज से बोलीं",
    en: "Voice Typing"
  },
  "Listening...": {
    mr: "ऐकत आहे...",
    hi: "सुन रहे हैं...",
    bho: "सुनत बानी...",
    en: "Listening..."
  },
  "Stop Listening": {
    mr: "बोलणे थांबवा",
    hi: "बोलना बंद करें",
    bho: "बोलल बंद करीं",
    en: "Stop Listening"
  },
  "Supports Marathi, Hindi, Bhojpuri & English. AI will auto-triage.": {
    mr: "मराठी, हिंदी, भोजपुरी व इंग्रजी समर्थित. एआय आपोआप योग्य विभागात पाठवेल.",
    hi: "मराठी, हिंदी, भोजपुरी और अंग्रेजी समर्थित। एआई स्वचालित रूप से वर्गीकृत करेगा।",
    bho: "मराठी, हिंदी, भोजपुरी आ अंग्रेजी समर्थित। एआई अपने से सही विभाग में भेजी।",
    en: "Supports Marathi, Hindi, Bhojpuri & English. AI will auto-triage."
  },
  "Offline Grievance Queue": {
    mr: "ऑफलाईन तक्रार रांग",
    hi: "ऑफ़लाइन शिकायत कतार",
    bho: "ऑफ़लाइन समस्या लाइन",
    en: "Offline Grievance Queue"
  },
  "Local IndexedDB": {
    mr: "स्थानिक डेटाबेस",
    hi: "स्थानीय डेटाबेस",
    bho: "लोकल डेटाबेस",
    en: "Local IndexedDB"
  },
  "Sync Now": {
    mr: "आता सिंक करा",
    hi: "अभी सिंक करें",
    bho: "अबहीं सिंक करीं",
    en: "Sync Now"
  },
  "Sync Queue Now": {
    mr: "रांग आता सिंक करा",
    hi: "कतार अभी सिंक करें",
    bho: "लाइन अबहीं सिंक करीं",
    en: "Sync Queue Now"
  },
  "Waiting for Internet": {
    mr: "इंटरनेटची प्रतीक्षा",
    hi: "इंटरनेट की प्रतीक्षा",
    bho: "नेट के इंतजार",
    en: "Waiting for Internet"
  },
  "Grievance Stored in Local Queue": {
    mr: "तक्रार स्थानिक डेटाबेसमध्ये साठवली गेली",
    hi: "शिकायत स्थानीय मेमोरी में सुरक्षित",
    bho: "शिकायत लोकल में सुरक्षित",
    en: "Grievance Stored in Local Queue"
  },
  "Track Real-Time Status": {
    mr: "थेट स्थिती तपासा",
    hi: "लाइव स्थिति जांचें",
    bho: "लाइव स्थिति देखीं",
    en: "Track Real-Time Status"
  },
  "File Another Complaint": {
    mr: "दुसरी तक्रार नोंदवा",
    hi: "दूसरी शिकायत दर्ज करें",
    bho: "दोसर शिकायत दर्ज करीं",
    en: "File Another Complaint"
  },
  "Official Sequential Tracking ID": {
    mr: "अधिकृत ट्रॅकिंग क्रमांक",
    hi: "आधिकारिक ट्रैकिंग क्रमांक",
    bho: "सरकारी ट्रैकिंग नंबर",
    en: "Official Sequential Tracking ID"
  },
  "Tracking Reference ID:": {
    mr: "ट्रॅकिंग संदर्भ क्रमांक:",
    hi: "ट्रैकिंग संदर्भ क्रमांक:",
    bho: "ट्रैकिंग नंबर:",
    en: "Tracking Reference ID:"
  },
  "Expected Resolution:": {
    mr: "अपेक्षित निवारण वेळ:",
    hi: "अपेक्षित समाधान समय:",
    bho: "अपेक्षित समाधान समय:",
    en: "Expected Resolution:"
  },
  "Detected Dept:": {
    mr: "शोधलेला विभाग:",
    hi: "पहचाना गया विभाग:",
    bho: "विभाग:",
    en: "Detected Dept:"
  },
  "Site Match Confirmed": {
    mr: "ठिकाण पडताळणी झाली",
    hi: "स्थान सत्यापन सफल",
    bho: "स्थान सत्यापन भइल",
    en: "Site Match Confirmed"
  },

  // Categories
  "Water Supply & Pipeline": {
    mr: "पाणी पुरवठा आणि पाईपलाईन गळती",
    hi: "पानी की आपूर्ति और पाइपलाइन रिसाव",
    bho: "पानी सप्लाई आ पाइप लीकेज",
    en: "Water Supply & Pipeline"
  },
  "Water Supply & Pipelines": {
    mr: "पाणी पुरवठा आणि पाईपलाईन गळती",
    hi: "पानी की आपूर्ति और पाइपलाइन",
    bho: "पानी सप्लाई आ पाइप",
    en: "Water Supply & Pipelines"
  },
  "Water Supply & Hydraulics": {
    mr: "पाणी पुरवठा व हायड्रॉलिक्स",
    hi: "जल आपूर्ति एवं हाइड्रोलिक्स",
    bho: "जल आपूर्ति आ हाइड्रोलिक्स",
    en: "Water Supply & Hydraulics"
  },
  "Roads, Potholes & Footpaths": {
    mr: "रस्ते, खड्डे आणि पदपथ दुरुस्ती",
    hi: "सड़कें, गड्ढे और फुटपाथ मरम्मत",
    bho: "सड़क, गड्ढा आ फुटपाथ",
    en: "Roads, Potholes & Footpaths"
  },
  "Roads & Potholes": {
    mr: "रस्ते आणि खड्डे",
    hi: "सड़कें और गड्ढे",
    bho: "सड़क आ गड्ढा",
    en: "Roads & Potholes"
  },
  "Roads, Potholes & Bridges": {
    mr: "रस्ते, खड्डे आणि पूल",
    hi: "सड़कें, गड्ढे एवं पुल",
    bho: "सड़क, गड्ढा आ पुल",
    en: "Roads, Potholes & Bridges"
  },
  "Solid Waste & Garbage Clearance": {
    mr: "कचरा व्यवस्थापन व स्वच्छता",
    hi: "कचरा प्रबंधन एवं सफाई",
    bho: "कचरा प्रबंधन आ सफाई",
    en: "Solid Waste & Garbage Clearance"
  },
  "Solid Waste & Garbage": {
    mr: "कचरा व्यवस्थापन आणि कचरा",
    hi: "ठोस अपशिष्ट एवं कचरा",
    bho: "कचरा आ गंदगी",
    en: "Solid Waste & Garbage"
  },
  "Solid Waste Management (SWM)": {
    mr: "घनकचरा व्यवस्थापन (SWM)",
    hi: "ठोस अपशिष्ट प्रबंधन (SWM)",
    bho: "कचरा प्रबंधन (SWM)",
    en: "Solid Waste Management (SWM)"
  },
  "Street Lighting & Electrical": {
    mr: "वीज आणि पथदिवे बंद असणे",
    hi: "बिजली और स्ट्रीटलाइट बंद होना",
    bho: "बिजली आ स्ट्रीटलाइट बंद भइल",
    en: "Street Lighting & Electrical"
  },
  "Streetlights & Electrical": {
    mr: "पथदिवे आणि वीज",
    hi: "स्ट्रीटलाइट और बिजली",
    bho: "स्ट्रीटलाइट आ बिजली",
    en: "Streetlights & Electrical"
  },
  "Streetlights & Electrical Grid": {
    mr: "पथदिवे आणि वीज ग्रिड",
    hi: "स्ट्रीटलाइट एवं बिजली ग्रिड",
    bho: "स्ट्रीटलाइट आ बिजली ग्रिड",
    en: "Streetlights & Electrical Grid"
  },
  "Public Health & Pest Control": {
    mr: "सार्वजनिक आरोग्य व कीटकनाशक फवारणी",
    hi: "सार्वजनिक स्वास्थ्य एवं कीट नियंत्रण",
    bho: "सार्वजनिक स्वास्थ्य आ कीटनाशक छिड़काव",
    en: "Public Health & Pest Control"
  },
  "Public Health & Sanitation": {
    mr: "सार्वजनिक आरोग्य आणि स्वच्छता",
    hi: "सार्वजनिक स्वास्थ्य एवं स्वच्छता",
    bho: "सार्वजनिक स्वास्थ्य आ स्वच्छता",
    en: "Public Health & Sanitation"
  },
  "Drainage & Sewerage Operations": {
    mr: "गटारे व सांडपाणी व्यवस्थापन",
    hi: "नालियां एवं सीवरेज संचालन",
    bho: "नाली आ सीवर सफाई",
    en: "Drainage & Sewerage Operations"
  },
  "Drainage & Storm Drains": {
    mr: "गटारे व पर्जन्य जलवाहिन्या",
    hi: "नालियां एवं वर्षा जल निकासी",
    bho: "नाली आ बरसात के पानी निकासी",
    en: "Drainage & Storm Drains"
  },
  "Storm Water Drainage (SWD)": {
    mr: "पर्जन्य जलवाहिन्या (SWD)",
    hi: "वर्षा जल निकासी (SWD)",
    bho: "पानी निकासी (SWD)",
    en: "Storm Water Drainage (SWD)"
  },
  "Public Transport & Bus Stops": {
    mr: "सार्वजनिक वाहतूक आणि बस थांबे",
    hi: "सार्वजनिक परिवहन और बस स्टॉप",
    bho: "सरकारी गाड़ी आ बस स्टाप",
    en: "Public Transport & Bus Stops"
  },
  "Public Transport & Traffic": {
    mr: "सार्वजनिक वाहतूक आणि वाहतूक कोंडी",
    hi: "सार्वजनिक परिवहन एवं यातायात",
    bho: "सार्वजनिक गाड़ी आ ट्रैफिक",
    en: "Public Transport & Traffic"
  },
  "Other Municipal Issues": {
    mr: "इतर महापालिका नागरी समस्या",
    hi: "अन्य नगरपालिका नागरिक समस्याएं",
    bho: "अन्य नगरपालिका समस्या",
    en: "Other Municipal Issues"
  },
  "Other": {
    mr: "इतर",
    hi: "अन्य",
    bho: "अन्य",
    en: "Other"
  },

  // Statuses
  "Submitted": {
    mr: "नोंदवली",
    hi: "दर्ज की गई",
    bho: "दर्ज भइल",
    en: "Submitted"
  },
  "Under Review": {
    mr: "पुनरावलोकनात",
    hi: "समीक्षाधीन",
    bho: "जाँच में बा",
    en: "Under Review"
  },
  "Assigned": {
    mr: "अधिकारी नियुक्त",
    hi: "अधिकारी को सौंपा गया",
    bho: "अधिकारी के दिहल गइल",
    en: "Assigned"
  },
  "Assigned to Official": {
    mr: "अधिकाऱ्यास नियुक्त",
    hi: "अधिकारी को सौंपा गया",
    bho: "अधिकारी के सौंप दिहल गइल",
    en: "Assigned to Official"
  },
  "In Progress": {
    mr: "काम सुरू आहे",
    hi: "कार्य प्रगति पर है",
    bho: "काम चालू बा",
    en: "In Progress"
  },
  "Resolved": {
    mr: "निवारण झाले",
    hi: "समाधान हुआ",
    bho: "समाधान हो गइल",
    en: "Resolved"
  },
  "Closed": {
    mr: "बंद झाले",
    hi: "बंद हुआ",
    bho: "बंद हो गइल",
    en: "Closed"
  },
  "Escalated": {
    mr: "वरिष्ठांकडे पाठवली (Escalated)",
    hi: "वरिष्ठ को भेजी गई (Escalated)",
    bho: "उच्च अधिकारी के भेजल गइल",
    en: "Escalated"
  },
  "Rejected": {
    mr: "नाकारली",
    hi: "अस्वीकृत",
    bho: "खारिज",
    en: "Rejected"
  },
  "Duplicate Flagged": {
    mr: "पुनरावृत्ती तक्रार चिन्हांकित",
    hi: "डुप्लिकेट शिकायत चिह्नित",
    bho: "डुप्लिकेट समस्या चिह्नित",
    en: "Duplicate Flagged"
  },

  // Urgencies
  "Low": {
    mr: "कमी",
    hi: "कम",
    bho: "कम",
    en: "Low"
  },
  "Medium": {
    mr: "मध्यम",
    hi: "मध्यम",
    bho: "मध्यम",
    en: "Medium"
  },
  "High": {
    mr: "उच्च",
    hi: "उच्च",
    bho: "ज्यादा",
    en: "High"
  },
  "Critical": {
    mr: "अतितातडीची (गंभीर)",
    hi: "अति गंभीर",
    bho: "अति गंभीर",
    en: "Critical"
  },
  "Urgency": {
    mr: "तातडीची तीव्रता",
    hi: "तात्कालिकता / गंभीरता",
    bho: "गंभीरता",
    en: "Urgency"
  },

  // List & Filters
  "Search Grievances...": {
    mr: "तक्रारी शोधा...",
    hi: "शिकायतें खोजें...",
    bho: "शिकायत खोजीं...",
    en: "Search Grievances..."
  },
  "Search complaints...": {
    mr: "तक्रारी शोधा...",
    hi: "शिकायतें खोजें...",
    bho: "शिकायत खोजीं...",
    en: "Search complaints..."
  },
  "Search by code or keyword...": {
    mr: "कोड किंवा शब्दाने शोधा...",
    hi: "कोड या शब्द से खोजें...",
    bho: "कोड भा शब्द से खोजीं...",
    en: "Search by code or keyword..."
  },
  "Search": {
    mr: "शोधा",
    hi: "खोजें",
    bho: "खोजीं",
    en: "Search"
  },
  "All Categories": {
    mr: "सर्व प्रवर्ग",
    hi: "सभी श्रेणियां",
    bho: "सभ श्रेणी",
    en: "All Categories"
  },
  "All Status": {
    mr: "सर्व स्थिती",
    hi: "सभी स्थिति",
    bho: "सभ स्थिति",
    en: "All Status"
  },
  "All Urgencies": {
    mr: "सर्व तीव्रता",
    hi: "सभी तात्कालिकता",
    bho: "सभ गंभीरता",
    en: "All Urgencies"
  },
  "Sort By": {
    mr: "क्रमवारी",
    hi: "क्रमबद्ध करें",
    bho: "क्रमबद्ध करीं",
    en: "Sort By"
  },
  "Sort by:": {
    mr: "क्रमवारी:",
    hi: "क्रमबद्ध करें:",
    bho: "क्रमबद्ध करीं:",
    en: "Sort by:"
  },
  "Newest First": {
    mr: "नवीनतम आधी",
    hi: "नवीनतम पहले",
    bho: "नया पहिले",
    en: "Newest First"
  },
  "Oldest First": {
    mr: "जुने आधी",
    hi: "पुराने पहले",
    bho: "पुरान पहिले",
    en: "Oldest First"
  },
  "Date Submitted": {
    mr: "नोंदणी तारीख",
    hi: "दर्ज तिथि",
    bho: "दर्ज तारीख",
    en: "Date Submitted"
  },
  "SLA Remaining": {
    mr: "शिल्लक एसएलए वेळ",
    hi: "शेष एसएलए समय",
    bho: "बाकी एसएलए समय",
    en: "SLA Remaining"
  },
  "No grievances found": {
    mr: "कोणतीही तक्रार आढळली नाही",
    hi: "कोई शिकायत नहीं मिली",
    bho: "कौनो समस्या ना मिलल",
    en: "No grievances found"
  },
  "No Complaints Found": {
    mr: "कोणतीही तक्रार आढळली नाही",
    hi: "कोई शिकायत नहीं मिली",
    bho: "कौनो शिकायत ना मिलल",
    en: "No Complaints Found"
  },
  "Please change your search filters or file a new complaint.": {
    mr: "कृपया तुमचे शोध फिल्टर बदला किंवा नवीन तक्रार दाखल करा.",
    hi: "कृपया अपने खोज फ़िल्टर बदलें या नई शिकायत दर्ज करें।",
    bho: "कृपया आपन खोज फ़िल्टर बदलीं भा नया शिकायत दर्ज करीं।",
    en: "Please change your search filters or file a new complaint."
  },
  "Total": {
    mr: "एकूण",
    hi: "कुल",
    bho: "कुल",
    en: "Total"
  },
  "Critical/High": {
    mr: "गंभीर / उच्च",
    hi: "गंभीर / उच्च",
    bho: "गंभीर / ज्यादा",
    en: "Critical/High"
  },

  // Table Headers & Details
  "Tracking Code": {
    mr: "ट्रॅकिंग कोड",
    hi: "ट्रैकिंग कोड",
    bho: "ट्रैकिंग कोड",
    en: "Tracking Code"
  },
  "Citizen Name": {
    mr: "नागरिकाचे नाव",
    hi: "नागरिक का नाम",
    bho: "नागरिक के नाम",
    en: "Citizen Name"
  },
  "Name": {
    mr: "नाव",
    hi: "नाम",
    bho: "नाम",
    en: "Name"
  },
  "Ward": {
    mr: "प्रभाग (वॉर्ड)",
    hi: "वार्ड",
    bho: "वार्ड",
    en: "Ward"
  },
  "Location": {
    mr: "ठिकाण",
    hi: "स्थान",
    bho: "स्थान",
    en: "Location"
  },
  "Department": {
    mr: "विभाग",
    hi: "विभाग",
    bho: "विभाग",
    en: "Department"
  },
  "Status": {
    mr: "स्थिती",
    hi: "स्थिति",
    bho: "स्थिति",
    en: "Status"
  },
  "Created": {
    mr: "नोंदणी तारीख",
    hi: "दर्ज तिथि",
    bho: "दर्ज तारीख",
    en: "Created"
  },
  "Actions": {
    mr: "क्रिया",
    hi: "कार्रवाई",
    bho: "कार्रवाई",
    en: "Actions"
  },
  "Action": {
    mr: "क्रिया",
    hi: "कार्रवाई",
    bho: "कार्रवाई",
    en: "Action"
  },
  "View Details": {
    mr: "तपशील पहा",
    hi: "विवरण देखें",
    bho: "विवरण देखीं",
    en: "View Details"
  },
  "Download PDF": {
    mr: "पीडीएफ डाउनलोड करा",
    hi: "पीडीएफ डाउनलोड करें",
    bho: "पीडीएफ डाउनलोड करीं",
    en: "Download PDF"
  },
  "Print Report": {
    mr: "अहवाल प्रिंट करा",
    hi: "रिपोर्ट प्रिंट करें",
    bho: "रिपोर्ट प्रिंट करीं",
    en: "Print Report"
  },
  "Share on WhatsApp": {
    mr: "व्हॉट्सॲपवर शेअर करा",
    hi: "व्हाट्सएप पर साझा करें",
    bho: "व्हाट्सएप पर भेजीं",
    en: "Share on WhatsApp"
  },
  "Resolution Proof": {
    mr: "निवारण पुरावा फोटो",
    hi: "समाधान प्रमाण फोटो",
    bho: "समाधान प्रमाण फोटो",
    en: "Resolution Proof"
  },
  "Worker Assigned": {
    mr: "नियुक्त कामगार",
    hi: "सौंपा गया कार्यकर्ता",
    bho: "तैनात वर्कर",
    en: "Worker Assigned"
  },
  "Assigned Officer": {
    mr: "नियुक्त अधिकारी",
    hi: "नियुक्त अधिकारी",
    bho: "तैनात अधिकारी",
    en: "Assigned Officer"
  },
  "SLA Window": {
    mr: "हमी दिलेली वेळ (SLA)",
    hi: "गारंटीकृत समय (SLA)",
    bho: "तय समय सीमा (SLA)",
    en: "SLA Window"
  },
  "Resolution Timeline": {
    mr: "निवारण कालरेषा",
    hi: "समाधान समयरेखा",
    bho: "समाधान टाइमलाइन",
    en: "Resolution Timeline"
  },
  "Latest Update": {
    mr: "ताज्या घडामोडी",
    hi: "नवीनतम अपडेट",
    bho: "ताजा अपडेट",
    en: "Latest Update"
  },

  // Authority & Dashboard Metrics
  "Total Grievances": {
    mr: "एकूण तक्रारी",
    hi: "कुल शिकायतें",
    bho: "कुल शिकायत",
    en: "Total Grievances"
  },
  "Pending": {
    mr: "प्रलंबित",
    hi: "लंबित",
    bho: "बाकी",
    en: "Pending"
  },
  "Critical SLA": {
    mr: "गंभीर एसएलए धोका",
    hi: "गंभीर एसएलए जोखिम",
    bho: "गंभीर एसएलए जोखिम",
    en: "Critical SLA"
  },
  "Breached": {
    mr: "वेळ ओलांडली (Breached)",
    hi: "समय सीमा पार (Breached)",
    bho: "समय सीमा पार भइल",
    en: "Breached"
  },
  "Resolution Rate": {
    mr: "निवारण दर",
    hi: "समाधान दर",
    bho: "समाधान दर",
    en: "Resolution Rate"
  },
  "Average Resolution Time": {
    mr: "सरासरी निवारण वेळ",
    hi: "औसत समाधान समय",
    bho: "औसत समाधान समय",
    en: "Average Resolution Time"
  },
  "Assign Worker": {
    mr: "कामगार नियुक्त करा",
    hi: "कार्यकर्ता सौंपें",
    bho: "वर्कर तैनात करीं",
    en: "Assign Worker"
  },
  "Update Status": {
    mr: "स्थिती अपडेट करा",
    hi: "स्थिति अपडेट करें",
    bho: "स्थिति अपडेट करीं",
    en: "Update Status"
  },
  "Upload Resolution Proof": {
    mr: "निवारण पुरावा अपलोड करा",
    hi: "समाधान प्रमाण अपलोड करें",
    bho: "समाधान प्रमाण अपलोड करीं",
    en: "Upload Resolution Proof"
  },
  "Verify Resolution": {
    mr: "निवारण पडताळा",
    hi: "समाधान सत्यापित करें",
    bho: "समाधान जाँचीं",
    en: "Verify Resolution"
  },
  "Approve & Close": {
    mr: "मंजूर करा आणि बंद करा",
    hi: "स्वीकृत करें और बंद करें",
    bho: "मंजूर करीं आ बंद करीं",
    en: "Approve & Close"
  },
  "Reopen Grievance": {
    mr: "तक्रार पुन्हा उघडा",
    hi: "शिकायत दोबारा खोलें",
    bho: "शिकायत फेर से खोलीं",
    en: "Reopen Grievance"
  },
  "Escalate to HQ": {
    mr: "मुख्यालयाकडे वर्ग करा",
    hi: "मुख्यालय को प्रेषित करें",
    bho: "मुख्यालय के भेजीं",
    en: "Escalate to HQ"
  },
  "Export CSV": {
    mr: "सीएसव्ही एक्सपोर्ट करा",
    hi: "सीएसवी निर्यात करें",
    bho: "सीएसवी डाउनलोड करीं",
    en: "Export CSV"
  },
  "Refresh": {
    mr: "रिफ्रेश करा",
    hi: "रिफ्रेश करें",
    bho: "रिफ्रेश करीं",
    en: "Refresh"
  },
  "Live Status": {
    mr: "थेट स्थिती",
    hi: "लाइव स्थिति",
    bho: "लाइव स्थिति",
    en: "Live Status"
  },

  // Footer Navigation Sections
  "Citizen Redressal": {
    mr: "नागरिक तक्रार निवारण",
    hi: "नागरिक शिकायत निवारण",
    bho: "नागरिक समस्या निवारण",
    en: "Citizen Redressal"
  },
  "Municipal Services": {
    mr: "महापालिका सेवा",
    hi: "नगर पालिका सेवाएं",
    bho: "नगर पालिका सेवा",
    en: "Municipal Services"
  },
  "Governance": {
    mr: "प्रशासन व नियम",
    hi: "शासन एवं नियम",
    bho: "शासन आ नियम",
    en: "Governance"
  },
  "File New Grievance": {
    mr: "नवीन तक्रार नोंदवा",
    hi: "नई शिकायत दर्ज करें",
    bho: "नया शिकायत दर्ज करीं",
    en: "File New Grievance"
  },
  "Track Live SLA Status": {
    mr: "थेट एसएलए स्थिती तपासा",
    hi: "लाइव एसएलए स्थिति जांचें",
    bho: "लाइव एसएलए स्थिति देखीं",
    en: "Track Live SLA Status"
  },
  "Public Grievances Board": {
    mr: "सार्वजनिक तक्रार फलक",
    hi: "सार्वजनिक शिकायत बोर्ड",
    bho: "सार्वजनिक समस्या बोर्ड",
    en: "Public Grievances Board"
  },
  "Citizen FAQs & User Manual": {
    mr: "नागरिक प्रश्नोत्तरे व मार्गदर्शक",
    hi: "नागरिक अक्सर पूछे जाने वाले प्रश्न एवं मार्गदर्शिका",
    bho: "नागरिक सवाल-जवाब आ निर्देश",
    en: "Citizen FAQs & User Manual"
  },
  "Demo Accounts": {
    mr: "डेमो खाती",
    hi: "डेमो खाते",
    bho: "डेमो खाता",
    en: "Demo Accounts"
  },
  "RBAC Matrix": {
    mr: "प्रवेश हक्क (RBAC) मॅट्रिक्स",
    hi: "एक्सेस (RBAC) मैट्रिक्स",
    bho: "एक्सेस (RBAC) मैट्रिक्स",
    en: "RBAC Matrix"
  },
  "Hotkeys (⌘K)": {
    mr: "शॉर्टकट कीज (⌘K)",
    hi: "शॉर्टकट कीज़ (⌘K)",
    bho: "शॉर्टकट कीज (⌘K)",
    en: "Hotkeys (⌘K)"
  },
  "Terms & Charter": {
    mr: "अटी व नागरिक सनद",
    hi: "शर्तें एवं नागरिक चार्टर",
    bho: "शर्त आ नागरिक चार्टर",
    en: "Terms & Charter"
  },

  // Common Dialogs & Actions
  "Close": {
    mr: "बंद करा",
    hi: "बंद करें",
    bho: "बंद करीं",
    en: "Close"
  },
  "Cancel": {
    mr: "रद्द करा",
    hi: "रद्द करें",
    bho: "रद्द करीं",
    en: "Cancel"
  },
  "Save": {
    mr: "जतन करा",
    hi: "सहेजें",
    bho: "सेव करीं",
    en: "Save"
  },
  "Confirm": {
    mr: "नक्की करा",
    hi: "पुष्टि करें",
    bho: "पुष्टि करीं",
    en: "Confirm"
  },
  "Back": {
    mr: "मागे",
    hi: "वापस",
    bho: "पीछे",
    en: "Back"
  },
  "Next": {
    mr: "पुढे",
    hi: "आगे",
    bho: "आगे",
    en: "Next"
  },
  "Submit": {
    mr: "दाखल करा",
    hi: "जमा करें",
    bho: "जमा करीं",
    en: "Submit"
  },
  "Delete": {
    mr: "हटवा",
    hi: "हटाएं",
    bho: "हटाईं",
    en: "Delete"
  },
  "Edit": {
    mr: "संपादित करा",
    hi: "संपादित करें",
    bho: "बदलीं",
    en: "Edit"
  },
  "Update": {
    mr: "अद्यतन करा",
    hi: "अपडेट करें",
    bho: "अपडेट करीं",
    en: "Update"
  },
  "Loading...": {
    mr: "लोड होत आहे...",
    hi: "लोड हो रहा है...",
    bho: "लोड होत बा...",
    en: "Loading..."
  },
  "Success": {
    mr: "यशस्वी",
    hi: "सफल",
    bho: "सफल",
    en: "Success"
  },
  "Error": {
    mr: "त्रुटी",
    hi: "त्रुटि",
    bho: "गलती",
    en: "Error"
  },
  "Warning": {
    mr: "सूचना / इशारा",
    hi: "चेतावनी",
    bho: "चेतावनी",
    en: "Warning"
  },
  "Info": {
    mr: "माहिती",
    hi: "जानकारी",
    bho: "जानकारी",
    en: "Info"
  },

  // Modals: Search & Shortcuts
  "Global Search": {
    mr: "सर्वसमावेशक शोध",
    hi: "ग्लोबल सर्च",
    bho: "सभ कुछ खोजीं",
    en: "Global Search"
  },
  "Search anywhere (Press ⌘K)": {
    mr: "कुठेही शोधा (दाबा ⌘K)",
    hi: "कहीं भी खोजें (दबाएं ⌘K)",
    bho: "कतहू खोजीं (दाबीं ⌘K)",
    en: "Search anywhere (Press ⌘K)"
  },
  "Keyboard Shortcuts": {
    mr: "कीबोर्ड शॉर्टकट्स",
    hi: "कीबोर्ड शॉर्टकट",
    bho: "कीबोर्ड शॉर्टकट",
    en: "Keyboard Shortcuts"
  },
  "Role-Based Access Matrix": {
    mr: "भूमिका आधारित प्रवेश हक्क (RBAC)",
    hi: "भूमिका आधारित पहुंच मैट्रिक्स (RBAC)",
    bho: "भूमिका आधारित एक्सेस मैट्रिक्स (RBAC)",
    en: "Role-Based Access Matrix"
  },
  "Citizen Charter": {
    mr: "नागरिक सनद (Citizen Charter)",
    hi: "नागरिक चार्टर (Citizen Charter)",
    bho: "नागरिक अधिकार चार्टर",
    en: "Citizen Charter"
  },

  // System Notifications
  "Complaint submitted successfully!": {
    mr: "तक्रार यशस्वीपणे नोंदवली गेली आहे!",
    hi: "शिकायत सफलतापूर्वक दर्ज कर ली गई है!",
    bho: "शिकायत सफलतापूर्वक दर्ज हो गइल!",
    en: "Complaint submitted successfully!"
  },
  "Your grievance has been logged with SLA tracking.": {
    mr: "तुमची तक्रार वेळेवर निवारणासाठी अधिकृतरीत्या नोंदवली गेली आहे.",
    hi: "आपकी शिकायत समयबद्ध समाधान के लिए दर्ज कर ली गई है।",
    bho: "रउवा के शिकायत तय समय पर समाधान खातिर दर्ज हो गइल बा।",
    en: "Your grievance has been logged with SLA tracking."
  },
  "Speech recognition is not supported in this browser.": {
    mr: "या ब्राउझरमध्ये आवाज ओळख प्रणाली समर्थित नाही.",
    hi: "इस ब्राउज़र में ध्वनि पहचान समर्थित नहीं है।",
    bho: "एह ब्राउज़र में आवाज पहचान नइखे चलत।",
    en: "Speech recognition is not supported in this browser."
  },
  "Offline Mode: Changes will sync when back online.": {
    mr: "ऑफलाईन मोड: इंटरनेट सुरू झाल्यावर बदल आपोआप सिंक होतील.",
    hi: "ऑफ़लाइन मोड: इंटरनेट वापस आने पर बदलाव सिंक हो जाएंगे।",
    bho: "ऑफ़लाइन मोड: नेट अइला पर बदलाव अपने से सिंक हो जाई।",
    en: "Offline Mode: Changes will sync when back online."
  },
  "Session Expired": {
    mr: "सत्र समाप्त झाले",
    hi: "सत्र समाप्त हो गया",
    bho: "सत्र समाप्त हो गइल",
    en: "Session Expired"
  },
  "Signed Out": {
    mr: "यशस्वीरीत्या लॉग आउट केले",
    hi: "सफलतापूर्वक लॉग आउट किया",
    bho: "सफलतापूर्वक लॉग आउट हो गइल",
    en: "Signed Out"
  },
  "Profile Updated": {
    mr: "प्रोफाइल अद्यतन केले",
    hi: "प्रोफाइल अपडेट हो गई",
    bho: "प्रोफाइल अपडेट हो गइल",
    en: "Profile Updated"
  },
  "Officer Queue": {
    mr: "अधिकारी रांग",
    hi: "अधिकारी कतार",
    bho: "अधिकारी कतार",
    en: "Officer Queue"
  },
  "Manage, dispatch, and resolve assigned civic grievances.": {
    mr: "नियुक्त नागरी तक्रारींचे व्यवस्थापन, पाठवणी आणि निवारण करा.",
    hi: "आवंटित नागरिक शिकायतों का प्रबंधन, प्रेषण और समाधान करें।",
    bho: "संपल नागरिक समस्या के प्रबंधन, भेजल आ समाधान करीं।",
    en: "Manage, dispatch, and resolve assigned civic grievances."
  },
  "Time Logged": {
    mr: "नोंदणी वेळ",
    hi: "दर्ज समय",
    bho: "दर्ज समय",
    en: "Time Logged"
  },
  "Citizen Report": {
    mr: "नागरिक अहवाल",
    hi: "नागरिक रिपोर्ट",
    bho: "नागरिक रपट",
    en: "Citizen Report"
  },
  "Location Details": {
    mr: "स्थान तपशील",
    hi: "स्थान विवरण",
    bho: "स्थान विवरण",
    en: "Location Details"
  },
  "Exact coordinates available via dispatch system.": {
    mr: "डिस्पॅच प्रणालीद्वारे अचूक निर्देशांक उपलब्ध आहेत.",
    hi: "डिस्पैच सिस्टम के माध्यम से सटीक निर्देशांक उपलब्ध हैं।",
    bho: "डिस्पैच सिस्टम से सटीक निर्देशांक उपलब्ध बा।",
    en: "Exact coordinates available via dispatch system."
  },
  "Contact Info": {
    mr: "संपर्क माहिती",
    hi: "संपर्क जानकारी",
    bho: "संपर्क जानकारी",
    en: "Contact Info"
  },
  "Action Desk": {
    mr: "कृती कक्ष",
    hi: "कार्रवाई डेस्क",
    bho: "कार्रवाई डेस्क",
    en: "Action Desk"
  },
  "Mark as Resolved": {
    mr: "निवारण झाले म्हणून खूण करा",
    hi: "समाधान चिह्नित करें",
    bho: "समाधान चिह्नित करीं",
    en: "Mark as Resolved"
  },
  "Dispatch Field Worker": {
    mr: "क्षेत्रीय कर्मचारी पाठवा",
    hi: "फील्ड वर्कर को भेजें",
    bho: "फील्ड वर्कर के भेजीं",
    en: "Dispatch Field Worker"
  },
  "This grievance has been successfully resolved and closed.": {
    mr: "ही तक्रार यशस्वीपणे सोडवली आणि बंद करण्यात आली आहे.",
    hi: "यह शिकायत सफलतापूर्वक हल और बंद कर दी गई है।",
    bho: "ई समस्या सफलतापूर्वक हल आ बंद कर दिहल गइल बा।",
    en: "This grievance has been successfully resolved and closed."
  },
  "Resolved on": {
    mr: "निवारण तारीख",
    hi: "समाधान तिथि",
    bho: "समाधान तिथि",
    en: "Resolved on"
  },
  "Resolved on:": {
    mr: "निवारण तारीख:",
    hi: "समाधान तिथि:",
    bho: "समाधान तिथि:",
    en: "Resolved on:"
  },
  "Select a ticket from the queue to view details.": {
    mr: "तपशील पाहण्यासाठी रांगेतून एक तक्रार निवडा.",
    hi: "विवरण देखने के लिए कतार से एक टिकट चुनें।",
    bho: "विवरण देखे खातिर कतार से एगो टिकट चुनीं।",
    en: "Select a ticket from the queue to view details."
  },
  "Search ticket ID or keyword...": {
    mr: "तक्रार आयडी किंवा कीवर्ड शोधा...",
    hi: "शिकायत आईडी या कीवर्ड खोजें...",
    bho: "टिकट आईडी या कीवर्ड खोजीं...",
    en: "Search ticket ID or keyword..."
  },
  "No tickets found.": {
    mr: "कोणतीही तक्रार सापडली नाही.",
    hi: "कोई टिकट नहीं मिला।",
    bho: "कवनो टिकट ना मिलल।",
    en: "No tickets found."
  },
  "Central Municipal SLA & Audit Oversight": {
    mr: "केंद्रीय महानगरपालिका एसएलए आणि ऑडिट देखरेख",
    hi: "केंद्रीय नगरपालिका एसएलए और ऑडिट निरीक्षण",
    bho: "केंद्रीय नगरपालिका एसएलए आ ऑडिट निगरानी",
    en: "Central Municipal SLA & Audit Oversight"
  },
  "Auditor Compliance Portal • Read-Only View": {
    mr: "ऑडिटर अनुपालन पोर्टल • केवळ वाचनासाठी",
    hi: "ऑडिटर अनुपालन पोर्टल • केवल पढ़ने के लिए",
    bho: "ऑडिटर अनुपालन पोर्टल • खाली देखे खातिर",
    en: "Auditor Compliance Portal • Read-Only View"
  },
  "Independent audit inspection, global SLA telemetry, duplicate ticket detection verification, and system security log monitoring.": {
    mr: "स्वतंत्र ऑडिट तपासणी, जागतिक एसएलए टेलिमेट्री, डुप्लिकेट तक्रार शोध पडताळणी आणि प्रणाली सुरक्षा नोंद देखरेख.",
    hi: "स्वतंत्र ऑडिट निरीक्षण, वैश्विक एसएलए टेलीमेट्री, डुप्लिकेट टिकट पहचान सत्यापन और सिस्टम सुरक्षा लॉग निगरानी।",
    bho: "स्वतंत्र ऑडिट जांच, एसएलए टेलीमेट्री, डुप्लिकेट टिकट जांच आ सिस्टम सुरक्षा लॉग निगरानी।",
    en: "Independent audit inspection, global SLA telemetry, duplicate ticket detection verification, and system security log monitoring."
  },
  "Global SLA Analytics & Compliance": {
    mr: "जागतिक एसएलए विश्लेषण आणि अनुपालन",
    hi: "वैश्विक एसएलए एनालिटिक्स और अनुपालन",
    bho: "वैश्विक एसएलए एनालिटिक्स आ अनुपालन",
    en: "Global SLA Analytics & Compliance"
  },
  "Authentication & User Action Audit Logs": {
    mr: "प्रमाणीकरण आणि वापरकर्ता कृती ऑडिट नोंदी",
    hi: "प्रमाणीकरण और उपयोगकर्ता कार्रवाई ऑडिट लॉग",
    bho: "प्रमाणीकरण आ यूजर कार्रवाई ऑडिट लॉग",
    en: "Authentication & User Action Audit Logs"
  },
  "Complaint Resolution Feedback Form": {
    mr: "तक्रार निवारण अभिप्राय अर्ज",
    hi: "शिकायत समाधान फीडबैक फॉर्म",
    bho: "समस्या समाधान फीडबैक फॉर्म",
    en: "Complaint Resolution Feedback Form"
  },
  "Please rate your satisfaction with the municipal work resolution and officer action.": {
    mr: "कृपया महापालिका काम निवारण आणि अधिकारी कारवाईबद्दल आपल्या समाधानाचे मूल्यांकन करा.",
    hi: "कृपया नगर निगम कार्य समाधान और अधिकारी कार्रवाई से अपनी संतुष्टि को रेट करें।",
    bho: "कृपया नगर निगम काम आ अधिकारी के कार्रवाई से आपन संतुष्टि के रेटिंग दीं।",
    en: "Please rate your satisfaction with the municipal work resolution and officer action."
  },
  "Required Feedback": {
    mr: "आवश्यक अभिप्राय",
    hi: "आवश्यक फीडबैक",
    bho: "जरूरी फीडबैक",
    en: "Required Feedback"
  },
  "1. Overall Satisfaction Rating:": {
    mr: "१. एकूण समाधान मूल्यांकन:",
    hi: "1. समग्र संतुष्टि रेटिंग:",
    bho: "१. कुल संतुष्टि रेटिंग:",
    en: "1. Overall Satisfaction Rating:"
  },
  "Overall Satisfaction Rating": {
    mr: "एकूण समाधान मूल्यांकन",
    hi: "समग्र संतुष्टि रेटिंग",
    bho: "कुल संतुष्टि रेटिंग",
    en: "Overall Satisfaction Rating"
  },
  "Select Stars (1-5)": {
    mr: "तारे निवडा (१-५)",
    hi: "सितारे चुनें (1-5)",
    bho: "सितारा चुनीं (१-५)",
    en: "Select Stars (1-5)"
  },
  "Excellent": {
    mr: "उत्कृष्ट",
    hi: "उत्कृष्ट",
    bho: "उत्कृष्ट",
    en: "Excellent"
  },
  "Good Job": {
    mr: "छान काम",
    hi: "अच्छा काम",
    bho: "बढ़िया काम",
    en: "Good Job"
  },
  "Satisfactory": {
    mr: "समाधानकारक",
    hi: "संतोषजनक",
    bho: "संतोषजनक",
    en: "Satisfactory"
  },
  "Needs Improvement": {
    mr: "सुधारणेची गरज आहे",
    hi: "सुधार की आवश्यकता है",
    bho: "सुधार के जरूरत बा",
    en: "Needs Improvement"
  },
  "Poor Service": {
    mr: "असमाधानकारक सेवा",
    hi: "खराब सेवा",
    bho: "खराब सेवा",
    en: "Poor Service"
  },
  "Resolution Speed / Timeliness:": {
    mr: "निवारण गती / वेळेचे पालन:",
    hi: "समाधान गति / समयबद्धता:",
    bho: "समाधान गति / समयबद्धता:",
    en: "Resolution Speed / Timeliness:"
  },
  "Quality of Repair Work:": {
    mr: "दुरुस्ती कामाचा दर्जा:",
    hi: "मरम्मत कार्य की गुणवत्ता:",
    bho: "मरम्मत काम के गुणवत्ता:",
    en: "Quality of Repair Work:"
  },
  "2. Citizen Comments & Feedback:": {
    mr: "२. नागरिक टिप्पण्या आणि अभिप्राय:",
    hi: "2. नागरिक टिप्पणियाँ और फीडबैक:",
    bho: "२. नागरिक टिप्पणी आ फीडबैक:",
    en: "2. Citizen Comments & Feedback:"
  },
  "Share your experience regarding the repair quality, officer response, or ward cleanliness...": {
    mr: "दुरुस्तीचा दर्जा, अधिकारी प्रतिसाद किंवा प्रभाग स्वच्छतेबद्दल आपला अनुभव सामायिक करा...",
    hi: "मरम्मत की गुणवत्ता, अधिकारी की प्रतिक्रिया, या वार्ड की सफाई के बारे में अपना अनुभव साझा करें...",
    bho: "मरम्मत के गुणवत्ता, अधिकारी के जवाब, या वार्ड के सफाई बारे में आपन अनुभव बताईं...",
    en: "Share your experience regarding the repair quality, officer response, or ward cleanliness..."
  },
  "Submitting Feedback...": {
    mr: "अभिप्राय सबमिट केला जात आहे...",
    hi: "फीडबैक सबमिट किया जा रहा है...",
    bho: "फीडबैक जमा कइल जा रहल बा...",
    en: "Submitting Feedback..."
  },
  "Submit Resolution Feedback & Rating": {
    mr: "निवारण अभिप्राय आणि रेटिंग सबमिट करा",
    hi: "समाधान फीडबैक और रेटिंग सबमिट करें",
    bho: "समाधान फीडबैक आ रेटिंग जमा करीं",
    en: "Submit Resolution Feedback & Rating"
  },
  "Citizen Feedback & Rating Submitted": {
    mr: "नागरिक अभिप्राय आणि रेटिंग नोंदवले गेले",
    hi: "नागरिक फीडबैक और रेटिंग दर्ज की गई",
    bho: "नागरिक फीडबैक आ रेटिंग दर्ज भइल",
    en: "Citizen Feedback & Rating Submitted"
  },
  "Recorded": {
    mr: "नोंदवले",
    hi: "दर्ज किया गया",
    bho: "दर्ज कइल गइल",
    en: "Recorded"
  },
  "Auto-Submit Queue": {
    mr: "स्वयं-सादर रांग",
    hi: "ऑटो-सबमिट कतार",
    bho: "ऑटो-सबमिट कतार",
    en: "Auto-Submit Queue"
  },
  "Service Worker Synchronized": {
    mr: "सर्व्हिस वर्कर समन्वित",
    hi: "सर्विस वर्कर सिंक्रोनाइज़्ड",
    bho: "सर्विस वर्कर सिंक्रोनाइज़्ड",
    en: "Service Worker Synchronized"
  },
  "Stores grievances created offline and auto-dispatches on active network.": {
    mr: "ऑफलाइन तयार केलेल्या तक्रारी साठवते आणि नेटवर्क परत आल्यावर आपोआप पाठवते.",
    hi: "ऑफ़लाइन बनाई गई शिकायतों को संग्रहीत करता है और नेटवर्क आने पर स्वतः भेजता है।",
    bho: "ऑफ़लाइन बनावल गइल समस्या के रखेला आ नेटवर्क अइला पर अपने-आप भेज देला।",
    en: "Stores grievances created offline and auto-dispatches on active network."
  },
  "Offline Mode Active": {
    mr: "ऑफलाइन मोड सक्रिय",
    hi: "ऑफ़लाइन मोड सक्रिय",
    bho: "ऑफ़लाइन मोड चालू",
    en: "Offline Mode Active"
  },
  "Service Worker Detected Network!": {
    mr: "सर्व्हिस वर्करने नेटवर्क शोधले!",
    hi: "सर्विस वर्कर ने नेटवर्क पहचाना!",
    bho: "सर्विस वर्कर नेटवर्क खोज लिहलस!",
    en: "Service Worker Detected Network!"
  },
  "Auto-Submit Complete ✓": {
    mr: "स्वयं-सादर पूर्ण ✓",
    hi: "ऑटो-सबमिट पूरा हुआ ✓",
    bho: "ऑटो-सबमिट पूरा भइल ✓",
    en: "Auto-Submit Complete ✓"
  },
  "Auto-Submit Queue Ready": {
    mr: "स्वयं-सादर रांग तयार",
    hi: "ऑटो-सबमिट कतार तैयार",
    bho: "ऑटो-सबमिट कतार तैयार",
    en: "Auto-Submit Queue Ready"
  },
  "Auto-Submit Queue Active": {
    mr: "स्वयं-सादर रांग सक्रिय",
    hi: "ऑटो-सबमिट कतार सक्रिय",
    bho: "ऑटो-सबमिट कतार चालू",
    en: "Auto-Submit Queue Active"
  },
  "Inspect Auto-Submit Queue": {
    mr: "स्वयं-सादर रांगेची तपासणी करा",
    hi: "ऑटो-सबमिट कतार की जांच करें",
    bho: "ऑटो-सबमिट कतार के जांच करीं",
    en: "Inspect Auto-Submit Queue"
  },
  "Auto-Dispatch on Network Reconnect": {
    mr: "नेटवर्क परत आल्यावर स्वयं-पाठवणी",
    hi: "नेटवर्क पुनः जुड़ने पर ऑटो-डिस्पैच",
    bho: "नेटवर्क लवटला पर ऑटो-डिस्पैच",
    en: "Auto-Dispatch on Network Reconnect"
  },
  "Service Worker Bridge": {
    mr: "सर्व्हिस वर्कर ब्रिज",
    hi: "सर्विस वर्कर ब्रिज",
    bho: "सर्विस वर्कर ब्रिज",
    en: "Service Worker Bridge"
  },
  "Active & Connected": {
    mr: "सक्रिय आणि जोडलेले",
    hi: "सक्रिय और कनेक्टेड",
    bho: "सक्रिय आ कनेक्टेड",
    en: "Active & Connected"
  },
  "Disconnected / Offline": {
    mr: "डिस्कनेक्ट केलेले / ऑफलाइन",
    hi: "डिस्कनेक्टेड / ऑफ़लाइन",
    bho: "डिस्कनेक्ट / ऑफ़लाइन",
    en: "Disconnected / Offline"
  },
  "Auto-Dispatching...": {
    mr: "स्वयं-पाठवणी सुरू आहे...",
    hi: "ऑटो-डिस्पैच किया जा रहा है...",
    bho: "ऑटो-डिस्पैच कइल जा रहल बा...",
    en: "Auto-Dispatching..."
  },
  "Employee / Staff": {
    mr: "कर्मचारी / स्टाफ",
    hi: "कर्मचारी / स्टाफ",
    bho: "कर्मचारी / स्टाफ",
    en: "Employee / Staff"
  },
  "Employee ID or Username": {
    mr: "कर्मचारी आयडी किंवा वापरकर्तानाव",
    hi: "कर्मचारी आईडी या उपयोगकर्ता नाम",
    bho: "कर्मचारी आईडी या यूजरनेम",
    en: "Employee ID or Username"
  },
  "Officer Username or ID": {
    mr: "अधिकारी वापरकर्तानाव किंवा आयडी",
    hi: "अधिकारी उपयोगकर्ता नाम या आईडी",
    bho: "अधिकारी यूजरनेम या आईडी",
    en: "Officer Username or ID"
  },
  "Password / Passphrase": {
    mr: "पासवर्ड / पासफ्रेज",
    hi: "पासवर्ड / पासफ़्रेज़",
    bho: "पासवर्ड / पासफ़्रेज़",
    en: "Password / Passphrase"
  },
  "Sign In to Citizen Portal": {
    mr: "नागरिक पोर्टलवर साइन इन करा",
    hi: "नागरिक पोर्टल में साइन इन करें",
    bho: "नागरिक पोर्टल में साइन इन करीं",
    en: "Sign In to Citizen Portal"
  },
  "Sign In to Field Ops Hub": {
    mr: "फील्ड ऑप्स हबवर साइन इन करा",
    hi: "फील्ड ऑप्स हब में साइन इन करें",
    bho: "फील्ड ऑप्स हब में साइन इन करीं",
    en: "Sign In to Field Ops Hub"
  },
  "Sign In to Authority HQ": {
    mr: "प्राधिकरण मुख्यालयावर साइन इन करा",
    hi: "प्राधिकरण मुख्यालय में साइन इन करें",
    bho: "प्राधिकरण मुख्यालय में साइन इन करीं",
    en: "Sign In to Authority HQ"
  },
  "Forgot password? Contact IT Cell": {
    mr: "पासवर्ड विसरलात? आयटी कक्षाशी संपर्क साधा",
    hi: "पासवर्ड भूल गए? आईटी सेल से संपर्क करें",
    bho: "पासवर्ड भुला गइल? आईटी सेल से संपर्क करीं",
    en: "Forgot password? Contact IT Cell"
  },
  "1-Tap Instant Demo": {
    mr: "१-टॅप झटपट डेमो",
    hi: "1-टैप त्वरित डेमो",
    bho: "१-टैप तुरंत डेमो",
    en: "1-Tap Instant Demo"
  },
  "1-Tap Instant Demo →": {
    mr: "१-टॅप झटपट डेमो →",
    hi: "1-टैप त्वरित डेमो →",
    bho: "१-टैप तुरंत डेमो →",
    en: "1-Tap Instant Demo →"
  },
  "Instant citizen registration under DPDP Act 2023": {
    mr: "डीपीडीपी कायदा २०२३ अंतर्गत झटपट नागरिक नोंदणी",
    hi: "डीपीडीपी अधिनियम 2023 के तहत त्वरित नागरिक पंजीकरण",
    bho: "डीपीडीपी कानून २०२३ के तहत तुरंत नागरिक पंजीकरण",
    en: "Instant citizen registration under DPDP Act 2023"
  },
  "Mobile Number (10 digits)": {
    mr: "मोबाईल क्रमांक (१० अंक)",
    hi: "मोबाइल नंबर (10 अंक)",
    bho: "मोबाइल नंबर (१० अंक)",
    en: "Mobile Number (10 digits)"
  },
  "Pincode (Mumbai)": {
    mr: "पिनकोड (मुंबई)",
    hi: "पिनकोड (मुंबई)",
    bho: "पिनकोड (मुंबई)",
    en: "Pincode (Mumbai)"
  },
  "Auto-Ward": {
    mr: "स्वयंचलित प्रभाग",
    hi: "स्वचालित वार्ड",
    bho: "स्वचालित वार्ड",
    en: "Auto-Ward"
  },
  "I agree to the": {
    mr: "मी सहमत आहे",
    hi: "मैं सहमत हूँ",
    bho: "हम सहमत बानी",
    en: "I agree to the"
  },
  "Citizen Redressal Charter & DPDP Act 2023 Consent": {
    mr: "नागरिक निवारण सनद आणि डीपीडीपी कायदा २०२३ संमती",
    hi: "नागरिक निवारण चार्टर और डीपीडीपी अधिनियम 2023 सहमति",
    bho: "नागरिक निवारण चार्टर आ डीपीडीपी कानून २०२३ सहमति",
    en: "Citizen Redressal Charter & DPDP Act 2023 Consent"
  },
  "Create Account & Enter": {
    mr: "खाते तयार करा आणि प्रवेश करा",
    hi: "खाता बनाएं और प्रवेश करें",
    bho: "खाता बनाईं आ प्रवेश करीं",
    en: "Create Account & Enter"
  },
  "Grievance Status": {
    mr: "तक्रारीची स्थिती",
    hi: "शिकायत की स्थिति",
    bho: "शिकायत के स्थिति",
    en: "Grievance Status"
  },
  "Querying municipal audit database...": {
    mr: "महानगरपालिका ऑडिट डेटाबेस तपासत आहे...",
    hi: "नगर निगम ऑडिट डेटाबेस खोजा जा रहा है...",
    bho: "नगर निगम ऑडिट डेटाबेस खोजल जा रहल बा...",
    en: "Querying municipal audit database..."
  },
  "Statutory SLA Window:": {
    mr: "वैधानिक एसएलए कालावधी:",
    hi: "वैधानिक एसएलए समय सीमा:",
    bho: "वैधानिक एसएलए समय सीमा:",
    en: "Statutory SLA Window:"
  },
  "Statutory SLA Window": {
    mr: "वैधानिक एसएलए कालावधी",
    hi: "वैधानिक एसएलए समय सीमा",
    bho: "वैधानिक एसएलए समय सीमा",
    en: "Statutory SLA Window"
  },
  "Hours Remaining": {
    mr: "तास शिल्लक",
    hi: "घंटे शेष",
    bho: "घंटा बाकी",
    en: "Hours Remaining"
  },
  "Open Citizen Portal for Live Follow-up": {
    mr: "थेट पाठपुराव्यासाठी नागरिक पोर्टल उघडा",
    hi: "लाइव फॉलो-अप के लिए नागरिक पोर्टल खोलें",
    bho: "लाइव फॉलो-अप खातिर नागरिक पोर्टल खोलीं",
    en: "Open Citizen Portal for Live Follow-up"
  },
  "Action Needed": {
    mr: "कृती आवश्यक",
    hi: "कार्रवाई आवश्यक",
    bho: "कार्रवाई जरूरी बा",
    en: "Action Needed"
  },
  "Clear GPS": {
    mr: "जीपीएस हटवा",
    hi: "जीपीएस हटाएं",
    bho: "जीपीएस हटाईं",
    en: "Clear GPS"
  },
  "Expected Resolution": {
    mr: "अपेक्षित निवारण",
    hi: "अपेक्षित समाधान",
    bho: "उम्मीद कइल समाधान",
    en: "Expected Resolution"
  },
  "files attached": {
    mr: "फायली जोडल्या",
    hi: "फ़ाइलें संलग्न",
    bho: "फाइल जोड़ल बा",
    en: "files attached"
  },
  "GPS Pin Confirmed": {
    mr: "जीपीएस पिनची खात्री झाली",
    hi: "जीपीएस पिन की पुष्टि हुई",
    bho: "जीपीएस पिन पक्का भइल",
    en: "GPS Pin Confirmed"
  },
  "Your Name": {
    mr: "आपले नाव",
    hi: "आपका नाम",
    bho: "रउआ नाम",
    en: "Your Name"
  },
  "Mobile (For SMS & Tracking Updates)": {
    mr: "मोबाईल (एसएमएस आणि ट्रॅकिंग अपडेट्ससाठी)",
    hi: "मोबाइल (एसएमएस और ट्रैकिंग अपडेट के लिए)",
    bho: "मोबाइल (एसएमएस आ ट्रैकिंग अपडेट खातिर)",
    en: "Mobile (For SMS & Tracking Updates)"
  },
  "Rate-limit security cooldown active.": {
    mr: "दर-मर्यादा सुरक्षा कूलडाउन सक्रिय आहे.",
    hi: "रेट-लिमिट सुरक्षा कूलडाउन सक्रिय है।",
    bho: "रेट-लिमिट सुरक्षा कूलडाउन चालू बा।",
    en: "Rate-limit security cooldown active."
  },
  "remaining": {
    mr: "शिल्लक",
    hi: "शेष",
    bho: "बाकी",
    en: "remaining"
  },
  "Back to Location": {
    mr: "स्थानावर परत जा",
    hi: "स्थान पर वापस जाएं",
    bho: "स्थान पर वापस जाईं",
    en: "Back to Location"
  },
  "Submitting Request & Setting Arrival Time...": {
    mr: "विनंती सबमिट केली जात आहे...",
    hi: "अनुरोध सबमिट किया जा रहा है...",
    bho: "अनुरोध जमा कइल जा रहल बा...",
    en: "Submitting Request & Setting Arrival Time..."
  },
  "Cooldown": {
    mr: "कूलडाउन",
    hi: "कूलडाउन",
    bho: "कूलडाउन",
    en: "Cooldown"
  },
  "Confirm & Lodge Grievance": {
    mr: "खात्री करा आणि तक्रार नोंदवा",
    hi: "शिकायत की पुष्टि करें और दर्ज करें",
    bho: "पक्का करीं आ समस्या दर्ज करीं",
    en: "Confirm & Lodge Grievance"
  },
  "Save Offline & Auto-Submit on Reconnect": {
    mr: "ऑफलाइन जतन करा आणि पुन्हा जोडल्यावर स्वयं-सादर करा",
    hi: "ऑफ़लाइन सहेजें और पुनः जुड़ने पर स्वतः सबमिट करें",
    bho: "ऑफ़लाइन सुरक्षित करीं आ नेटवर्क अइला पर जमा करीं",
    en: "Save Offline & Auto-Submit on Reconnect"
  },
  "Guaranteed Resolution Timeline": {
    mr: "हमी दिलेली निवारण कालमर्यादा",
    hi: "गारंटीकृत समाधान समय सीमा",
    bho: "गारंटीयुक्त समाधान समय सीमा",
    en: "Guaranteed Resolution Timeline"
  },
  "Every grievance is assigned an automated, guaranteed resolution timeline. If unresolved within the promised window, it is escalated directly to the Ward Supervisor & Zonal Officer.": {
    mr: "प्रत्येक तक्रारीला स्वयंचलित, हमी दिलेली निवारण कालमर्यादा दिली जाते. ठरलेल्या वेळेत न सुटल्यास, ती थेट प्रभाग पर्यवेक्षक आणि विभागीय अधिकाऱ्याकडे वर्ग केली जाते.",
    hi: "प्रत्येक शिकायत को एक स्वचालित, गारंटीकृत समाधान समय सीमा दी जाती है। यदि निर्धारित समय में समाधान नहीं होता है, तो इसे सीधे वार्ड पर्यवेक्षक और जोनल अधिकारी को अग्रेषित किया जाता है।",
    bho: "हर समस्या के एगो स्वचालित, गारंटीयुक्त समय सीमा दिहल जाला। तय समय में ना सुलझला पर सीधे वार्ड सुपरवाइजर आ जोनल अधिकारी लगे भेज दिहल जाला।",
    en: "Every grievance is assigned an automated, guaranteed resolution timeline. If unresolved within the promised window, it is escalated directly to the Ward Supervisor & Zonal Officer."
  },
  "Emergency Safety": {
    mr: "आपत्कालीन सुरक्षा",
    hi: "आपातकालीन सुरक्षा",
    bho: "आपातकालीन सुरक्षा",
    en: "Emergency Safety"
  },
  "Potholes & Water": {
    mr: "खड्डे आणि पाणी",
    hi: "खड्डे और पानी",
    bho: "खड्डा आ पानी",
    en: "Potholes & Water"
  },
  "Solid Waste & Lights": {
    mr: "घनकचरा आणि दिवे",
    hi: "ठोस कचरा और लाइटें",
    bho: "कचरा आ बत्ती",
    en: "Solid Waste & Lights"
  },
  "BMC Control Room Helpline": {
    mr: "बीएमसी नियंत्रण कक्ष हेल्पलाइन",
    hi: "बीएमसी नियंत्रण कक्ष हेल्पलाइन",
    bho: "बीएमसी कंट्रोल रूम हेल्पलाइन",
    en: "BMC Control Room Helpline"
  },
  "For major disasters, building collapse, or severe monsoon waterlogging:": {
    mr: "मोठ्या आपत्ती, इमारत कोसळणे किंवा पावसाळ्यातील पाणी साचण्यासाठी:",
    hi: "प्रमुख आपदाओं, भवन ढहने, या भारी मानसूनी जलभराव के लिए:",
    bho: "बड़ आपदा, मकान गिरला, या भारी पानी भरला खातिर:",
    en: "For major disasters, building collapse, or severe monsoon waterlogging:"
  },
  "All Statuses": {
    mr: "सर्व स्थिती",
    hi: "सभी स्थितियां",
    bho: "सभ स्थिति",
    en: "All Statuses"
  },
  "Triaged": {
    mr: "तपासणी झाली",
    hi: "सत्यापित",
    bho: "जांच भइल",
    en: "Triaged"
  },
  "Track Details": {
    mr: "तपशील ट्रॅक करा",
    hi: "विवरण ट्रैक करें",
    bho: "विवरण ट्रैक करीं",
    en: "Track Details"
  },
  "Rated": {
    mr: "मूल्यांकन केले",
    hi: "रेट किया गया",
    bho: "रेटिंग दिहल गइल",
    en: "Rated"
  },
  "Rate Service": {
    mr: "सेवेचे मूल्यांकन करा",
    hi: "सेवा का मूल्यांकन करें",
    bho: "सेवा के रेटिंग दीं",
    en: "Rate Service"
  },
  "Enter Tracking Reference Number": {
    mr: "ट्रॅकिंग संदर्भ क्रमांक टाका",
    hi: "ट्रैकिंग संदर्भ संख्या दर्ज करें",
    bho: "ट्रैकिंग रिफरेंस नंबर डालीं",
    en: "Enter Tracking Reference Number"
  },
  "Track Progress": {
    mr: "प्रगती ट्रॅक करा",
    hi: "प्रगति ट्रैक करें",
    bho: "प्रगति ट्रैक करीं",
    en: "Track Progress"
  },
  "No Grievance Found": {
    mr: "कोणतीही तक्रार सापडली नाही",
    hi: "कोई शिकायत नहीं मिली",
    bho: "कवनो समस्या ना मिलल",
    en: "No Grievance Found"
  },
  "No matching record found for": {
    mr: "यासाठी कोणतीही नोंद सापडली नाही",
    hi: "इसके लिए कोई रिकॉर्ड नहीं मिला",
    bho: "एह खातिर कवनो रिकॉर्ड ना मिलल",
    en: "No matching record found for"
  },
  "Please verify your reference number.": {
    mr: "कृपया आपला संदर्भ क्रमांक तपासा.",
    hi: "कृपया अपनी संदर्भ संख्या सत्यापित करें।",
    bho: "कृपया आपन रिफरेंस नंबर जांचीं।",
    en: "Please verify your reference number."
  },
  "Assigned Ward": {
    mr: "नियुक्त प्रभाग",
    hi: "आवंटित वार्ड",
    bho: "संपल वार्ड",
    en: "Assigned Ward"
  },
  "Expected Timeline": {
    mr: "अपेक्षित कालमर्यादा",
    hi: "अपेक्षित समय सीमा",
    bho: "उम्मीद कइल समय",
    en: "Expected Timeline"
  },
  "Assigned Ground Worker": {
    mr: "नियुक्त क्षेत्रीय कर्मचारी",
    hi: "आवंटित ग्राउंड वर्कर",
    bho: "संपल ग्राउंड वर्कर",
    en: "Assigned Ground Worker"
  },
  "Designated Field Unit": {
    mr: "नियुक्त क्षेत्रीय पथक",
    hi: "नामित फील्ड यूनिट",
    bho: "नामित फील्ड यूनिट",
    en: "Designated Field Unit"
  },
  "Verified Incident Site & Location Data": {
    mr: "पडताळणी झालेले घटनास्थळ आणि स्थान माहिती",
    hi: "सत्यापित घटना स्थल और स्थान डेटा",
    bho: "सत्यापित घटना स्थल आ लोकेशन डेटा",
    en: "Verified Incident Site & Location Data"
  },
  "Citizen Verified Site Match": {
    mr: "नागरिकाने पडताळलेले स्थळ जुळणी",
    hi: "नागरिक द्वारा सत्यापित स्थल मिलान",
    bho: "नागरिक से सत्यापित स्थल मैच",
    en: "Citizen Verified Site Match"
  },
  "Ward & Locality": {
    mr: "प्रभाग आणि परिसर",
    hi: "वार्ड और इलाका",
    bho: "वार्ड आ इलाका",
    en: "Ward & Locality"
  },
  "Street Landmark / Address": {
    mr: "रस्ता / लँडमार्क / पत्ता",
    hi: "सड़क / लैंडमार्क / पता",
    bho: "सड़क / लैंडमार्क / पता",
    en: "Street Landmark / Address"
  },
  "Provided in complaint": {
    mr: "तक्रारीमध्ये दिलेले",
    hi: "शिकायत में प्रदान किया गया",
    bho: "शिकायत में दिहल गइल",
    en: "Provided in complaint"
  },
  "Manual Verified": {
    mr: "मॅन्युअल पडताळणी झाली",
    hi: "मैन्युअल रूप से सत्यापित",
    bho: "मैन्युअल रूप से सत्यापित",
    en: "Manual Verified"
  },
  "Maps": {
    mr: "नकाशा",
    hi: "नक्शा",
    bho: "नक्शा",
    en: "Maps"
  },
  "Original Grievance Details": {
    mr: "मूळ तक्रार तपशील",
    hi: "मूल शिकायत विवरण",
    bho: "मूल समस्या विवरण",
    en: "Original Grievance Details"
  },
  "Attached Citizen Evidence": {
    mr: "जोडलेले नागरिक पुरावे",
    hi: "संलग्न नागरिक साक्ष्य",
    bho: "जोड़ल नागरिक सबूत",
    en: "Attached Citizen Evidence"
  },
  "Live Redressal Ledger": {
    mr: "थेट निवारण नोंदवही",
    hi: "लाइव निवारण बहीखाता",
    bho: "लाइव निवारण बहीखाता",
    en: "Live Redressal Ledger"
  },
  "Select Language": {
    mr: "भाषा निवडा",
    hi: "भाषा चुनें",
    bho: "भाषा चुनीं",
    en: "Select Language"
  },
  "Instant Live Refresh": {
    mr: "त्वरित थेट रिफ्रेश",
    hi: "त्वरित लाइव रिफ्रेश",
    bho: "तुरंत लाइव रिफ्रेश",
    en: "Instant Live Refresh"
  },
  "Language Updated": {
    mr: "भाषा अद्ययावत केली",
    hi: "भाषा अद्यतित की गई",
    bho: "भाषा अपडेट भइल",
    en: "Language Updated"
  },
  "Switched to": {
    mr: "मध्ये बदलले",
    hi: "में परिवर्तित",
    bho: "में बदलल",
    en: "Switched to"
  },
  "Search ward or locality...": {
    mr: "प्रभाग किंवा परिसर शोधा...",
    hi: "वार्ड अथवा इलाका खोजें...",
    bho: "वार्ड भा इलाका खोजीं...",
    en: "Search ward or locality..."
  },
  "Search ward by name (e.g. K-West, Bandra, Colaba, Malad) or officer...": {
    mr: "नावाने प्रभाग (उदा. K-पश्चिम, वांद्रे, कुलाबा) किंवा अधिकारी शोधा...",
    hi: "नाम से वार्ड (उदा. K-पश्चिम, बांद्रा, कोलाबा) अथवा अधिकारी खोजें...",
    bho: "नाम से वार्ड (जइसे K-पश्चिम, बांद्रा, कोलाबा) भा अधिकारी खोजीं...",
    en: "Search ward by name (e.g. K-West, Bandra, Colaba, Malad) or officer..."
  },
  "Describe repair actions taken on site...": {
    mr: "घटनास्थळी केलेल्या दुरुस्तीच्या कामाचे वर्णन करा...",
    hi: "मौके पर की गई मरम्मत कार्रवाई का विवरण दें...",
    bho: "मौके पर कइल गइल मरम्मत कार्रवाई के विवरण दीं...",
    en: "Describe repair actions taken on site..."
  },
  "More Language Details": {
    mr: "अधिक भाषा पर्याय व तपशील",
    hi: "अधिक भाषा विकल्प एवं विवरण",
    bho: "अउरी भाषा विकल्प आ विवरण",
    en: "More Language Details"
  },
  "Quick Language Switcher": {
    mr: "जलद भाषा बदल",
    hi: "त्वरित भाषा परिवर्तक",
    bho: "तुरंत भाषा परिवर्तक",
    en: "Quick Language Switcher"
  },
  // PWA & Mobile Installation
  "Install App": {
    mr: "ॲप इन्स्टॉल करा",
    hi: "ऐप इंस्टॉल करें",
    bho: "ऐप इंस्टॉल करीं",
    en: "Install App"
  },
  "Install Application": {
    mr: "ॲप्लिकेशन इन्स्टॉल करा",
    hi: "एप्लिकेशन इंस्टॉल करें",
    bho: "एप्लिकेशन इंस्टॉल करीं",
    en: "Install Application"
  },
  "Download App": {
    mr: "ॲप डाउनलोड करा",
    hi: "ऐप डाउनलोड करें",
    bho: "ऐप डाउनलोड करीं",
    en: "Download App"
  },
  "Verified PWA": {
    mr: "प्रमाणित अधिकृत ॲप",
    hi: "सत्यापित आधिकारिक ऐप",
    bho: "प्रमाणित सरकारी ऐप",
    en: "Verified PWA"
  },
  "Official Municipal Citizen App": {
    mr: "अधिकृत महानगरपालिका नागरिक ॲप",
    hi: "आधिकारिक नगर निगम नागरिक ऐप",
    bho: "सरकारी नगर निगम नागरिक ऐप",
    en: "Official Municipal Citizen App"
  },
  "1-Tap Fast Launch without app store downloads": {
    mr: "ॲप स्टोअर शिवाय थेट १-क्लिक मध्ये फोनवर उघडा",
    hi: "बिना ऐप स्टोर डाउनलोड के सीधे 1-टैप में खोलें",
    bho: "बिना कौनों झंझट के सीधे 1-टैप में खोलीं",
    en: "1-Tap Fast Launch without app store downloads"
  },
  "Works Offline — file complaints anytime": {
    mr: "इंटरनेट नसतानाही तक्रार नोंदवता येते",
    hi: "बिना इंटरनेट के भी कभी भी शिकायत दर्ज करें",
    bho: "बिना नेट के भी जब मन तब शिकायत दर्ज करीं",
    en: "Works Offline — file complaints anytime"
  },
  "Lightweight (<3 MB) & battery friendly": {
    mr: "अतिशय हलके (<३ एमबी) आणि कमी बॅटरी वापर",
    hi: "बेहद हल्का (<3 MB) और कम बैटरी खपत",
    bho: "एकदम हल्का (<3 MB) आ कम बैटरी खर्चा",
    en: "Lightweight (<3 MB) & battery friendly"
  },
  "Install on iOS": {
    mr: "आयफोनवर इन्स्टॉल करा",
    hi: "iPhone पर इंस्टॉल करें",
    bho: "iPhone पर इंस्टॉल करीं",
    en: "Install on iOS"
  },
  "Install on iPhone / iPad": {
    mr: "आयफोन / आयपॅडवर इन्स्टॉल करा",
    hi: "iPhone / iPad पर इंस्टॉल करें",
    bho: "iPhone / iPad पर इंस्टॉल करीं",
    en: "Install on iPhone / iPad"
  },
  "Apple Safari lets you install SamadhanPoint directly to your home screen in 2 quick steps:": {
    mr: "ॲपल सफारी ब्राउझरमध्ये २ सोप्या चरणांमध्ये स्क्रीनवर जोडा:",
    hi: "एप्पल सफारी में 2 आसान चरणों में होम स्क्रीन पर जोड़ें:",
    bho: "एप्पल सफारी में 2 आसान चरण में होम स्क्रीन पर जोड़ीं:",
    en: "Apple Safari lets you install SamadhanPoint directly to your home screen in 2 quick steps:"
  },
  "Tap the Share Button": {
    mr: "शेअर (Share) बटण दाबा",
    hi: "शेयर (Share) बटन दबाएं",
    bho: "शेयर (Share) बटन दबाईं",
    en: "Tap the Share Button"
  },
  "Located at the bottom of Safari toolbar (the box with an arrow pointing up).": {
    mr: "सफारीच्या तळाशी बाण असलेले चिन्ह दाबा.",
    hi: "सफारी के नीचे तीर वाला चौकोर आइकॉन दबाएं।",
    bho: "सफारी के नीचे तीर वाला चौकोर आइकॉन दबाईं।",
    en: "Located at the bottom of Safari toolbar (the box with an arrow pointing up)."
  },
  "Select 'Add to Home Screen'": {
    mr: "'Add to Home Screen' (स्क्रीनवर जोडा) निवडा",
    hi: "'Add to Home Screen' (स्क्रीन पर जोड़ें) चुनें",
    bho: "'Add to Home Screen' (स्क्रीन पर जोड़ीं) चुनीं",
    en: "Select 'Add to Home Screen'"
  },
  "Scroll down in the share menu and tap 'Add to Home Screen' (+ icon).": {
    mr: "खाली स्क्रोल करून '+' चिन्हासह ॲड पर्याय निवडा.",
    hi: "नीचे स्क्रॉल करके '+' आइकॉन पर टैप करें।",
    bho: "नीचे जाके '+' आइकॉन पर टैप करीं।",
    en: "Scroll down in the share menu and tap 'Add to Home Screen' (+ icon)."
  },
  "Got It, Close Guide": {
    mr: "समजले, बंद करा",
    hi: "समझ गए, बंद करें",
    bho: "बुझा गइल, बंद करीं",
    en: "Got It, Close Guide"
  },
  "Not Now": {
    mr: "नंतर",
    hi: "अभी नहीं",
    bho: "अभी ना",
    en: "Not Now"
  },
  "Dismiss": {
    mr: "काढून टाका",
    hi: "हटाएं",
    bho: "हटाईं",
    en: "Dismiss"
  },
  // Complaints list & Details & Metrics
  "Critical / High": {
    mr: "तातडीच्या तक्रारी",
    hi: "गंभीर एवं जरूरी",
    bho: "बहुत जरूरी",
    en: "Critical / High"
  },
  "Citizen:": {
    mr: "नागरिक:",
    hi: "नागरिक:",
    bho: "नागरिक:",
    en: "Citizen:"
  },
  "Municipal Complaint Record": {
    mr: "महापालिका तक्रार नोंद",
    hi: "नगर निगम शिकायत रिकॉर्ड",
    bho: "नगर निगम शिकायत रिकॉर्ड",
    en: "Municipal Complaint Record"
  },
  "Citizen Description": {
    mr: "नागरिकाने दिलेले वर्णन",
    hi: "नागरिक द्वारा दी गई जानकारी",
    bho: "नागरिक के दिहल जानकारी",
    en: "Citizen Description"
  },
  "Assigned Department:": {
    mr: "नेमलेला विभाग:",
    hi: "आवंटित विभाग:",
    bho: "आवंटित विभाग:",
    en: "Assigned Department:"
  },
  "Citizen Name:": {
    mr: "नागरिकाचे नाव:",
    hi: "नागरिक का नाम:",
    bho: "नागरिक के नाम:",
    en: "Citizen Name:"
  },
  "Jurisdiction / Ward:": {
    mr: "प्रभाग / वॉर्ड:",
    hi: "वार्ड / प्रभाग:",
    bho: "वार्ड / प्रभाग:",
    en: "Jurisdiction / Ward:"
  },
  "Citizen Uploaded Complaint Proof": {
    mr: "नागरिकाने जोडलेले फोटो व पुरावे",
    hi: "नागरिक द्वारा अपलोड किए गए फोटो व सबूत",
    bho: "नागरिक के अपलोड कइल फोटो व सबूत",
    en: "Citizen Uploaded Complaint Proof"
  },
  "Officer Resolution Work & Notes": {
    mr: "अधिकाऱ्याने केलेल्या दुरुस्तीची माहिती व शेरा",
    hi: "अधिकारी द्वारा की गई कार्रवाई एवं टिप्पणी",
    bho: "अधिकारी द्वारा कइल कार्रवाई आ टिप्पणी",
    en: "Officer Resolution Work & Notes"
  },
  "Completion Proof Uploaded by Municipal Officer": {
    mr: "अधिकाऱ्याने जोडलेले दुरुस्तीनंतरचे फोटो",
    hi: "अधिकारी द्वारा अपलोड की गई काम पूरा होने की फोटो",
    bho: "अधिकारी द्वारा अपलोड कइल काम पूरा भइला के फोटो",
    en: "Completion Proof Uploaded by Municipal Officer"
  },
  "CRITICAL": {
    mr: "अति तातडीचे (Critical)",
    hi: "अति आवश्यक (Critical)",
    bho: "बहुत जरूरी (Critical)",
    en: "CRITICAL"
  },
  "HIGH": {
    mr: "तातडीचे (High)",
    hi: "उच्च प्राथमिकता (High)",
    bho: "जरूरी (High)",
    en: "HIGH"
  },
  "MEDIUM": {
    mr: "मध्यम (Normal)",
    hi: "सामान्य (Normal)",
    bho: "साधारण (Normal)",
    en: "MEDIUM"
  },
  "ROUTINE": {
    mr: "साधारण (Routine)",
    hi: "नियमित (Routine)",
    bho: "सामान्य (Routine)",
    en: "ROUTINE"
  },
  // Account & Profile
  "Account Profile Settings": {
    mr: "खाते व प्रोफाइल माहिती",
    hi: "खाता एवं प्रोफाइल सेटिंग्स",
    bho: "खाता आ प्रोफाइल सेटिंग्स",
    en: "Account Profile Settings"
  },
  "Manage personal details, registered phone, and ward jurisdiction.": {
    mr: "वैयक्तिक माहिती, नोंदणीकृत फोन आणि वॉर्ड प्रभाग व्यवस्थापित करा.",
    hi: "अपनी व्यक्तिगत जानकारी, पंजीकृत फोन और वार्ड का प्रबंधन करें।",
    bho: "आपन व्यक्तिगत जानकारी, मोबाइल नंबर आ वार्ड के प्रबंधन करीं।",
    en: "Manage personal details, registered phone, and ward jurisdiction."
  },
  "Residential Address & Municipal Ward": {
    mr: "निवासी पत्ता आणि महानगरपालिका प्रभाग",
    hi: "निवास का पता और नगर निगम वार्ड",
    bho: "घर के पता आ नगर निगम वार्ड",
    en: "Residential Address & Municipal Ward"
  },
  "Flat / Room / House No.": {
    mr: "फ्लॅट / खोली / घर क्र.",
    hi: "फ्लैट / कमरा / मकान सं.",
    bho: "घर / मकान नंबर",
    en: "Flat / Room / House No."
  },
  "Street Name / Road": {
    mr: "रस्त्याचे नाव / गल्ली",
    hi: "सड़क का नाम / गली",
    bho: "सड़क / गली के नाम",
    en: "Street Name / Road"
  },
  "Pincode (Auto-Ward Detect)": {
    mr: "पिनकोड (प्रभाग आपोआप शोधेल)",
    hi: "पिनकोड (वार्ड स्वतः पता चलेगा)",
    bho: "पिनकोड (वार्ड अपने से मिल जाई)",
    en: "Pincode (Auto-Ward Detect)"
  },
  "Area / Locality": {
    mr: "परिसर / उपनगर",
    hi: "इलाका / क्षेत्र",
    bho: "इलाका / क्षेत्र",
    en: "Area / Locality"
  },
  "District": {
    mr: "जिल्हा",
    hi: "ज़िला",
    bho: "जिला",
    en: "District"
  },
  "State": {
    mr: "राज्य",
    hi: "राज्य",
    bho: "राज्य",
    en: "State"
  },
  "Save Profile Changes": {
    mr: "माहिती जतन करा",
    hi: "बदलाव सुरक्षित करें",
    bho: "सुरक्षित करीं",
    en: "Save Profile Changes"
  },

  // Landing Page Editorial Copy (Full App-Wide Language Switching)
  "Mumbai": {
    mr: "मुंबई",
    hi: "मुंबई",
    bho: "मुंबई",
    en: "Mumbai"
  },
  "Mumbai · 24 Administrative Wards": {
    mr: "मुंबई · २४ प्रशासकीय प्रभाग",
    hi: "मुंबई · 24 प्रशासनिक वार्ड",
    bho: "मुंबई · 24 प्रशासनिक वार्ड",
    en: "Mumbai · 24 Administrative Wards"
  },
  "Mumbai, in": {
    mr: "मुंबई,",
    hi: "मुंबई,",
    bho: "मुंबई,",
    en: "Mumbai, in"
  },
  "quiet order.": {
    mr: "सुव्यवस्थित आणि शांत.",
    hi: "सुव्यवस्थित और शांत।",
    bho: "सुव्यवस्थित आ शांत।",
    en: "quiet order."
  },
  "Choose action": {
    mr: "कृती निवडा",
    hi: "विकल्प चुनें",
    bho: "विकल्प चुनीं",
    en: "Choose action"
  },
  "Describe an issue or street (e.g. leak on Hill Road)": {
    mr: "समस्या किंवा रस्ता लिहा (उदा. हिल रोडवर पाणी गळती)",
    hi: "समस्या या सड़क लिखें (जैसे हिल रोड पर पानी रिसाव)",
    bho: "समस्या भा सड़क लिखीं (जइसे हिल रोड पर पानी लीकेज)",
    en: "Describe an issue or street (e.g. leak on Hill Road)"
  },
  "Enter Ticket ID (e.g. MUM-2026-X892)": {
    mr: "तिकीट क्रमांक टाका (उदा. MUM-2026-X892)",
    hi: "टिकट आईडी दर्ज करें (जैसे MUM-2026-X892)",
    bho: "टिकट आईडी डालीं (जइसे MUM-2026-X892)",
    en: "Enter Ticket ID (e.g. MUM-2026-X892)"
  },
  "Try sample ID": {
    mr: "नमुना क्रमांक पहा",
    hi: "नमूना आईडी आज़माएँ",
    bho: "नमूना आईडी देखीं",
    en: "Try sample ID"
  },
  "12h Water · 24h Cleanliness · 48h Roads": {
    mr: "१२ तास पाणी · २४ तास स्वच्छता · ४८ तास रस्ते",
    hi: "12 घंटे पानी · 24 घंटे स्वच्छता · 48 घंटे सड़कें",
    bho: "12 घंटा पानी · 24 घंटा सफाई · 48 घंटा सड़क",
    en: "12h Water · 24h Cleanliness · 48h Roads"
  },
  "24/7 Helpline": {
    mr: "२४/७ हेल्पलाइन",
    hi: "24/7 हेल्पलाइन",
    bho: "24/7 हेल्पलाइन",
    en: "24/7 Helpline"
  },
  "Every street,": {
    mr: "प्रत्येक रस्ता,",
    hi: "हर सड़क,",
    bho: "हर सड़क,",
    en: "Every street,"
  },
  "accounted for.": {
    mr: "जबाबदारीने सांभाळलेला.",
    hi: "जिम्मेदारी से सँवारी गई।",
    bho: "जिम्मेदारी से संभारल।",
    en: "accounted for."
  },
  "Select a civic discipline to begin a pre-routed report with guaranteed ward timelines.": {
    mr: "निश्चित वेळेतील निवारणासाठी संबंधित नागरी सेवा निवडा.",
    hi: "तय समय में समाधान के लिए संबंधित नागरिक सेवा चुनें।",
    bho: "तय समय में समाधान खातिर संबंधित नागरिक सेवा चुनीं।",
    en: "Select a civic discipline to begin a pre-routed report with guaranteed ward timelines."
  },
  "Roads & Footpaths": {
    mr: "रस्ते व पदपथ",
    hi: "सड़कें और फुटपाथ",
    bho: "सड़क आ फुटपाथ",
    en: "Roads & Footpaths"
  },
  "Surface repair & safe thoroughfares": {
    mr: "रस्ता दुरुस्ती आणि सुरक्षित वाहतूक",
    hi: "सड़क मरम्मत और सुरक्षित आवागमन",
    bho: "सड़क मरम्मत आ सुरक्षित रास्ता",
    en: "Surface repair & safe thoroughfares"
  },
  "Water & Drainage": {
    mr: "पाणीपुरवठा व निचरा",
    hi: "जल आपूर्ति और जल निकासी",
    bho: "पानी सप्लाई आ नाली",
    en: "Water & Drainage"
  },
  "Rapid leak response & clean pressure": {
    mr: "त्वरित गळती दुरुस्ती आणि स्वच्छ पाणीपुरवठा",
    hi: "त्वरित रिसाव मरम्मत और स्वच्छ जल दाब",
    bho: "तुरंत लीकेज मरम्मत आ साफ पानी",
    en: "Rapid leak response & clean pressure"
  },
  "Street Cleanliness": {
    mr: "रस्त्यांची स्वच्छता",
    hi: "सड़क स्वच्छता",
    bho: "गली-सड़क सफाई",
    en: "Street Cleanliness"
  },
  "Scheduled sweep & bin clearance": {
    mr: "नियमित सफाई आणि कचराकुंडी संकलन",
    hi: "नियमित सफाई और कचरा डिब्बा निस्तारण",
    bho: "नियमित झाड़ू आ कचरा सफाई",
    en: "Scheduled sweep & bin clearance"
  },
  "Public Lighting": {
    mr: "सार्वजनिक पथदिवे",
    hi: "सार्वजनिक स्ट्रीट लाइट",
    bho: "सार्वजनिक स्ट्रीट लाइट",
    en: "Public Lighting"
  },
  "Illuminated lanes across every ward": {
    mr: "प्रत्येक प्रभागातील सुरक्षित प्रकाशव्यवस्था",
    hi: "हर वार्ड की गलियों में उजाला",
    bho: "हर वार्ड के गली में रोशनी",
    en: "Illuminated lanes across every ward"
  },
  "SLA": {
    mr: "कालावधी",
    hi: "समयसीमा",
    bho: "समयसीमा",
    en: "SLA"
  },
  "Process": {
    mr: "प्रक्रिया",
    hi: "प्रक्रिया",
    bho: "प्रक्रिया",
    en: "Process"
  },
  "Portals": {
    mr: "पोर्टल",
    hi: "पोर्टल",
    bho: "पोर्टल",
    en: "Portals"
  },
  "Guide": {
    mr: "मार्गदर्शक",
    hi: "मार्गदर्शिका",
    bho: "गाइड",
    en: "Guide"
  },
  "How It Works": {
    mr: "कार्यपद्धती",
    hi: "यह कैसे काम करता है",
    bho: "ई कइसे काम करेला",
    en: "How It Works"
  },
  "From notice to": {
    mr: "तक्रारीपासून",
    hi: "सूचना से",
    bho: "शिकायत से",
    en: "From notice to"
  },
  "verified repair.": {
    mr: "प्रमाणित दुरुस्तीपर्यंत.",
    hi: "सत्यापित मरम्मत तक।",
    bho: "पक्का मरम्मत तक।",
    en: "verified repair."
  },
  "Capture in seconds": {
    mr: "काही सेकंदांत नोंदवा",
    hi: "कुछ सेकंड में दर्ज करें",
    bho: "कुछ सेकंड में दर्ज करीं",
    en: "Capture in seconds"
  },
  "Photograph the site or speak naturally in English, Hindi, Marathi, or Bhojpuri.": {
    mr: "जागेचा फोटो काढा किंवा मराठी, हिंदी, इंग्रजी किंवा भोजपुरीमध्ये बोला.",
    hi: "साइट की फोटो लें या हिंदी, मराठी, अंग्रेजी या भोजपुरी में सहजता से बोलें।",
    bho: "जगह के फोटो लीं भा भोजपुरी, हिंदी, मराठी भा अंग्रेजी में बोलीं।",
    en: "Photograph the site or speak naturally in English, Hindi, Marathi, or Bhojpuri."
  },
  "Direct ward dispatch": {
    mr: "थेट प्रभाग पथक पाठवणी",
    hi: "सीधा वार्ड डिस्पैच",
    bho: "सीधा वार्ड टीम भेजल जाला",
    en: "Direct ward dispatch"
  },
  "Matched to the responsible engineering team with an official response window.": {
    mr: "निश्चित वेळेच्या मर्यादेसह संबंधित अभियांत्रिकी पथकाकडे थेट पाठवले जाते.",
    hi: "अधिकारिक समयसीमा के साथ संबंधित इंजीनियरिंग टीम को सीधे सौंपा जाता है।",
    bho: "तय समयसीमा के साथ संबंधित इंजीनियरिंग टीम के सीधे सौंपल जाला।",
    en: "Matched to the responsible engineering team with an official response window."
  },
  "Visual proof of work": {
    mr: "कामाचा प्रत्यक्ष पुरावा",
    hi: "कार्य का प्रत्यक्ष प्रमाण",
    bho: "काम के पक्का फोटो सबूत",
    en: "Visual proof of work"
  },
  "Inspect before-and-after completion photography before your ticket closes.": {
    mr: "तक्रार बंद होण्यापूर्वी कामाआधीचे आणि कामानंतरचे फोटो तपासा.",
    hi: "टिकट बंद होने से पहले कार्य से पहले और बाद की तस्वीरें देखें।",
    bho: "टिकट बंद होखे से पहिले काम के पहिले आ बाद के फोटो देखीं।",
    en: "Inspect before-and-after completion photography before your ticket closes."
  },
  "Access": {
    mr: "प्रवेश",
    hi: "प्रवेश",
    bho: "प्रवेश",
    en: "Access"
  },
  "Workspaces": {
    mr: "कार्यक्षेत्रे",
    hi: "कार्यक्षेत्र",
    bho: "कार्यक्षेत्र",
    en: "Workspaces"
  },
  "Residents": {
    mr: "नागरिक",
    hi: "नागरिक",
    bho: "नागरिक",
    en: "Residents"
  },
  "Field Crew": {
    mr: "क्षेत्रीय पथक",
    hi: "फील्ड टीम",
    bho: "फील्ड टीम",
    en: "Field Crew"
  },
  "Office": {
    mr: "कार्यालय",
    hi: "कार्यालय",
    bho: "दफ्तर",
    en: "Office"
  },
  "Field Crew Hub": {
    mr: "क्षेत्रीय पथक केंद्र",
    hi: "फील्ड टीम हब",
    bho: "फील्ड टीम केंद्र",
    en: "Field Crew Hub"
  },
  "Municipal Office": {
    mr: "महानगरपालिका कार्यालय",
    hi: "नगर निगम कार्यालय",
    bho: "नगर निगम दफ्तर",
    en: "Municipal Office"
  },
  "File grievances, upload site photos, and monitor repair timelines.": {
    mr: "तक्रारी नोंदवा, फोटो अपलोड करा आणि दुरुस्तीची वेळ पहा.",
    hi: "शिकायत दर्ज करें, साइट की फोटो अपलोड करें और समयसीमा देखें।",
    bho: "शिकायत दर्ज करीं, जगह के फोटो डालीं आ समयसीमा देखीं।",
    en: "File grievances, upload site photos, and monitor repair timelines."
  },
  "Review daily ward assignments and submit verified completion proof.": {
    mr: "दैनिक प्रभाग कामे पहा आणि पूर्ण कामाचे प्रमाणित फोटो अपलोड करा.",
    hi: "दैनिक वार्ड कार्य देखें और सत्यापित पूर्णता प्रमाण जमा करें।",
    bho: "रोज के वार्ड काम देखीं आ काम पूरा भइला के पक्का फोटो जमा करीं।",
    en: "Review daily ward assignments and submit verified completion proof."
  },
  "Oversee 24-ward compliance, routing, and department resolution.": {
    mr: "२४ प्रभागांमधील निवारण, विभाग वाटप आणि वेळेचे पालन पहा.",
    hi: "24 वार्डों की निगरानी, विभाग आवंटन और समाधान की समीक्षा करें।",
    bho: "24 वार्ड के निगरानी, विभाग बंटवारा आ समाधान के देखरेख करीं।",
    en: "Oversee 24-ward compliance, routing, and department resolution."
  },
  "Install on device": {
    mr: "अॅप इन्स्टॉल करा",
    hi: "डिवाइस पर इंस्टॉल करें",
    bho: "मोबाइल में इंस्टॉल करीं",
    en: "Install on device"
  },

  // 75-Word Complaint Box & 50-Word NLP Draft Composer
  "Describe the issue": {
    mr: "समस्येचे वर्णन करा",
    hi: "समस्या का विवरण लिखें",
    bho: "समस्या के बारे में लिखीं",
    en: "Describe the issue"
  },
  "Type or speak what happened and where...": {
    mr: "काय घडले आणि कुठे घडले ते लिहा किंवा बोला...",
    hi: "क्या हुआ और कहाँ हुआ, लिखें या बोलें...",
    bho: "का भइल आ कहाँ भइल, लिखीं भा बोलीं...",
    en: "Type or speak what happened and where..."
  },
  "Draft clearly": {
    mr: "स्पष्ट मसुदा तयार करा",
    hi: "स्पष्ट शिकायत बनाएँ",
    bho: "साफ शिकायत बनाईं",
    en: "Draft clearly"
  },
  "Writing...": {
    mr: "लिहित आहे...",
    hi: "लिखा जा रहा है...",
    bho: "लिखल जा रहल बा...",
    en: "Writing..."
  },
  "Undo": {
    mr: "पूर्ववत करा",
    hi: "वापस करें",
    bho: "पहिले जइसन करीं",
    en: "Undo"
  },
  "words": {
    mr: "शब्द",
    hi: "शब्द",
    bho: "शब्द",
    en: "words"
  },
  "Speak": {
    mr: "बोला",
    hi: "बोलें",
    bho: "बोलीं",
    en: "Speak"
  },
  "Draft ready": {
    mr: "मसुदा तयार आहे",
    hi: "शिकायत तैयार है",
    bho: "शिकायत तैयार बा",
    en: "Draft ready"
  },
  "Could not refine right now. You can submit your text directly.": {
    mr: "आत्ता मसुदा सुधारता आला नाही. तुम्ही थेट तक्रार पाठवू शकता.",
    hi: "अभी सुधार नहीं हो सका। आप अपना विवरण सीधे भेज सकते हैं।",
    bho: "अभी सुधार ना हो सकल। रउआ सीधे शिकायत भेज सकेनी।",
    en: "Could not refine right now. You can submit your text directly."
  },
  "Microphone access was denied. Please type directly.": {
    mr: "मायक्रोफोनची परवानगी नाकारली गेली. कृपया थेट टाइप करा.",
    hi: "माइक्रोफ़ोन की अनुमति अस्वीकार की गई। कृपया सीधे टाइप करें।",
    bho: "माइक के परमिशन ना मिलल। कृपया सीधे टाइप करीं।",
    en: "Microphone access was denied. Please type directly."
  },

  // Interactive Location Minimap
  "Search street, landmark, or pincode...": {
    mr: "रस्ता, खूण किंवा पिनकोड शोधा...",
    hi: "सड़क, लैंडमार्क या पिनकोड खोजें...",
    bho: "सड़क, लैंडमार्क भा पिनकोड खोजीं...",
    en: "Search street, landmark, or pincode..."
  },
  "Use current location": {
    mr: "सध्याचे स्थान वापरा",
    hi: "वर्तमान स्थान उपयोग करें",
    bho: "अभी के लोकेशन लीं",
    en: "Use current location"
  },
  "Locating...": {
    mr: "स्थान शोधत आहे...",
    hi: "स्थान खोजा जा रहा है...",
    bho: "लोकेशन खोजल जा रहल बा...",
    en: "Locating..."
  },
  "Finding address...": {
    mr: "पत्ता शोधत आहे...",
    hi: "पता खोजा जा रहा है...",
    bho: "पता खोजल जा रहल बा...",
    en: "Finding address..."
  },
  "Tap anywhere on the map or drag the pin to mark the spot.": {
    mr: "जागा निवडण्यासाठी नकाशावर टॅप करा किंवा पिन सरकवा.",
    hi: "स्थान चुनने के लिए मानचित्र पर टैप करें या पिन खींचें।",
    bho: "जगह चुने खातिर नक्शा पर टैप करीं भा पिन खींचीं।",
    en: "Tap anywhere on the map or drag the pin to mark the spot."
  },
  "Remove pin": {
    mr: "पिन काढा",
    hi: "पिन हटाएँ",
    bho: "पिन हटाईं",
    en: "Remove pin"
  },
  "Location added": {
    mr: "स्थान जोडले",
    hi: "स्थान जोड़ा गया",
    bho: "लोकेशन जुड़ गइल",
    en: "Location added"
  },
  "Location permission denied. Tap the map or search your street instead.": {
    mr: "स्थानाची परवानगी नाकारली. नकाशावर टॅप करा किंवा रस्ता शोधा.",
    hi: "स्थान अनुमति अस्वीकार की गई। मानचित्र पर टैप करें या सड़क खोजें।",
    bho: "लोकेशन के परमिशन ना मिलल। नक्शा पर टैप करीं भा सड़क खोजीं।",
    en: "Location permission denied. Tap the map or search your street instead."
  },
  "Could not detect your location. Tap the map to place a pin.": {
    mr: "स्थान शोधता आले नाही. पिन ठेवण्यासाठी नकाशावर टॅप करा.",
    hi: "स्थान नहीं मिल सका। पिन लगाने के लिए मानचित्र पर टैप करें।",
    bho: "लोकेशन ना मिल सकल। पिन लगावे खातिर नक्शा पर टैप करीं।",
    en: "Could not detect your location. Tap the map to place a pin."
  },

  // Global App Shell, Citizen Portal & Role Views
  "Civic Guide": {
    mr: "नागरी मार्गदर्शक",
    hi: "नागरिक मार्गदर्शक",
    bho: "नागरिक गाइड",
    en: "Civic Guide"
  },
  "Loading workspace...": {
    mr: "कार्यक्षेत्र लोड होत आहे...",
    hi: "कार्यक्षेत्र लोड हो रहा है...",
    bho: "कार्यक्षेत्र लोड हो रहल बा...",
    en: "Loading workspace..."
  },
  "Restricted Section": {
    mr: "मर्यादित विभाग",
    hi: "प्रतिबंधित अनुभाग",
    bho: "प्रतिबंधित हिस्सा",
    en: "Restricted Section"
  },
  "Your current account does not have permission to open this section. Return to your workspace to continue.": {
    mr: "तुमच्या सध्याच्या खात्याला हा विभाग उघडण्याची परवानगी नाही. पुढे जाण्यासाठी तुमच्या कार्यक्षेत्रावर परत जा.",
    hi: "आपके वर्तमान खाते को यह अनुभाग खोलने की अनुमति नहीं है। आगे बढ़ने के लिए अपने कार्यक्षेत्र पर लौटें।",
    bho: "राउर खाता के ई हिस्सा खोले के अनुमति नइखे। आगे बढ़े खातिर अपना कार्यक्षेत्र में लौटीं।",
    en: "Your current account does not have permission to open this section. Return to your workspace to continue."
  },
  "Return to My Workspace": {
    mr: "माझ्या कार्यक्षेत्रावर परत जा",
    hi: "मेरे कार्यक्षेत्र पर लौटें",
    bho: "अपना कार्यक्षेत्र में लौटीं",
    en: "Return to My Workspace"
  },
  "View Access Roles": {
    mr: "प्रवेश भूमिका पहा",
    hi: "भूमिकाएँ देखें",
    bho: "भूमिका देखीं",
    en: "View Access Roles"
  },
  "Listen": {
    mr: "ऐका",
    hi: "सुनें",
    bho: "सुनीं",
    en: "Listen"
  },
  "Describe": {
    mr: "वर्णन",
    hi: "विवरण",
    bho: "विवरण",
    en: "Describe"
  },
  "Add photo": {
    mr: "फोटो जोडा",
    hi: "फोटो जोड़ें",
    bho: "फोटो जोड़ीं",
    en: "Add photo"
  },
  "Fill details from photo": {
    mr: "फोटोवरून तपशील भरा",
    hi: "फोटो से विवरण भरें",
    bho: "फोटो से जानकारी भरीं",
    en: "Fill details from photo"
  },
  "Reading photo...": {
    mr: "फोटो तपासत आहे...",
    hi: "फोटो पढ़ा जा रहा है...",
    bho: "फोटो देखल जा रहल बा...",
    en: "Reading photo..."
  },
  "Details filled from photo": {
    mr: "फोटोवरून तपशील भरले",
    hi: "फोटो से विवरण भर दिए गए",
    bho: "फोटो से जानकारी भरा गइल",
    en: "Details filled from photo"
  },
  "Continue": {
    mr: "पुढे जा",
    hi: "आगे बढ़ें",
    bho: "आगे बढ़ीं",
    en: "Continue"
  },
  "Review": {
    mr: "तपासा",
    hi: "समीक्षा करें",
    bho: "जांचीं",
    en: "Review"
  },
  "Summary": {
    mr: "सारांश",
    hi: "सारांश",
    bho: "सारांश",
    en: "Summary"
  },
  "Fewer": {
    mr: "कमी",
    hi: "कम",
    bho: "कम",
    en: "Fewer"
  },
  "More": {
    mr: "अधिक",
    hi: "अधिक",
    bho: "अउर",
    en: "More"
  },
  "Roads": {
    mr: "रस्ते",
    hi: "सड़कें",
    bho: "सड़क",
    en: "Roads"
  },
  "Water": {
    mr: "पाणी",
    hi: "पानी",
    bho: "पानी",
    en: "Water"
  },
  "Cleanliness": {
    mr: "स्वच्छता",
    hi: "स्वच्छता",
    bho: "सफाई",
    en: "Cleanliness"
  },
  "Clean": {
    mr: "स्वच्छता",
    hi: "स्वच्छता",
    bho: "सफाई",
    en: "Clean"
  },
  "Lighting": {
    mr: "पथदिवे",
    hi: "रोशनी",
    bho: "लाइट",
    en: "Lighting"
  },
  "12h target": {
    mr: "१२ तासांचे लक्ष्य",
    hi: "12 घंटे का लक्ष्य",
    bho: "12 घंटा लक्ष्य",
    en: "12h target"
  },
  "24h target": {
    mr: "२४ तासांचे लक्ष्य",
    hi: "24 घंटे का लक्ष्य",
    bho: "24 घंटा लक्ष्य",
    en: "24h target"
  },
  "photo(s)": {
    mr: "फोटो",
    hi: "फोटो",
    bho: "फोटो",
    en: "photo(s)"
  },
  "Mobile number": {
    mr: "मोबाईल क्रमांक",
    hi: "मोबाइल नंबर",
    bho: "मोबाइल नंबर",
    en: "Mobile number"
  },
  "Save for later": {
    mr: "नंतर पाठवण्यासाठी जतन करा",
    hi: "बाद में भेजने के लिए सहेजें",
    bho: "बाद खातिर सहेजीं",
    en: "Save for later"
  },
  "Response Guarantee": {
    mr: "निवारण हमी",
    hi: "समाधान गारंटी",
    bho: "समाधान गारंटी",
    en: "Response Guarantee"
  },
  "No complaints match your current filter.": {
    mr: "सध्याच्या फिल्टरशी जुळणारी कोणतीही तक्रार नाही.",
    hi: "वर्तमान फ़िल्टर से कोई शिकायत मेल नहीं खाती।",
    bho: "ई फिल्टर से कवनो शिकायत ना मिलल।",
    en: "No complaints match your current filter."
  },
  "Rate": {
    mr: "रेटिंग द्या",
    hi: "रेट करें",
    bho: "रेटिंग दीं",
    en: "Rate"
  },
  "Area": {
    mr: "परिसर",
    hi: "क्षेत्र",
    bho: "इलाका",
    en: "Area"
  },
  "Timeline": {
    mr: "कालावधी",
    hi: "समयसीमा",
    bho: "समयसीमा",
    en: "Timeline"
  },
  "Assigned To": {
    mr: "जबाबदारी",
    hi: "सौंपा गया",
    bho: "सौंपल गइल",
    en: "Assigned To"
  },
  "Field Team": {
    mr: "क्षेत्रीय पथक",
    hi: "फील्ड टीम",
    bho: "फील्ड टीम",
    en: "Field Team"
  },
  "Open in Maps": {
    mr: "नकाशात पहा",
    hi: "मानचित्र में खोलें",
    bho: "नक्शा में खोलीं",
    en: "Open in Maps"
  },
  "Details": {
    mr: "तपशील",
    hi: "विवरण",
    bho: "विवरण",
    en: "Details"
  },
  "Photos": {
    mr: "फोटो",
    hi: "तस्वीरें",
    bho: "फोटो",
    en: "Photos"
  },
  "Updates": {
    mr: "अद्यतने",
    hi: "अपडेट",
    bho: "अपडेट",
    en: "Updates"
  },
  "e.g. MUM-2026-X892 or grievance ID...": {
    mr: "उदा. MUM-2026-X892 किंवा तक्रार क्रमांक...",
    hi: "जैसे MUM-2026-X892 या शिकायत आईडी...",
    bho: "जइसे MUM-2026-X892 भा शिकायत आईडी...",
    en: "e.g. MUM-2026-X892 or grievance ID..."
  },
  "Please wait before submitting again.": {
    mr: "कृपया पुन्हा पाठवण्यापूर्वी थोडा वेळ थांबा.",
    hi: "कृपया दोबारा भेजने से पहले थोड़ा प्रतीक्षा करें।",
    bho: "कृपया फेर भेजे से पहिले थोड़ देर रुकीं।",
    en: "Please wait before submitting again."
  },
  "Existing Parent Complaint": {
    mr: "मूळ नोंदवलेली तक्रार",
    hi: "मौजूदा मुख्य शिकायत",
    bho: "पहिले के मुख्य शिकायत",
    en: "Existing Parent Complaint"
  },
  "Drinking water has not been supplied in our area.": {
    mr: "आमच्या परिसरात पिण्याचे पाणी आलेले नाही.",
    hi: "हमारे क्षेत्र में पीने के पानी की आपूर्ति नहीं हो रही है।",
    bho: "हमरा इलाका में पिए के पानी नइखे आवत।",
    en: "Drinking water has not been supplied in our area."
  },
  "Show in": {
    mr: "या भाषेत पहा:",
    hi: "इस भाषा में देखें:",
    bho: "ई भाषा में देखीं:",
    en: "Show in"
  },
  "Original": {
    mr: "मूळ मजकूर",
    hi: "मूल विवरण",
    bho: "असली विवरण",
    en: "Original"
  },
  "Resolution": {
    mr: "निवारण",
    hi: "समाधान",
    bho: "समाधान",
    en: "Resolution"
  },
  "Roles": {
    mr: "भूमिका",
    hi: "भूमिकाएँ",
    bho: "भूमिका",
    en: "Roles"
  },
  "Charter": {
    mr: "सनद",
    hi: "अधिकार पत्र",
    bho: "चार्टर",
    en: "Charter"
  },
  "Shortcuts": {
    mr: "शॉर्टकट",
    hi: "शॉर्टकट",
    bho: "शॉर्टकट",
    en: "Shortcuts"
  },
  "Saved Offline": {
    mr: "ऑफलाइन जतन केलेले",
    hi: "ऑफ़लाइन सहेजा गया",
    bho: "ऑफलाइन सहेजल",
    en: "Saved Offline"
  },
  "Offline": {
    mr: "ऑफलाइन",
    hi: "ऑफ़लाइन",
    bho: "ऑफलाइन",
    en: "Offline"
  },
  "Online": {
    mr: "ऑनलाइन",
    hi: "ऑनलाइन",
    bho: "ऑनलाइन",
    en: "Online"
  },
  "Send now": {
    mr: "आता पाठवा",
    hi: "अभी भेजें",
    bho: "अभी भेजीं",
    en: "Send now"
  },
  "Sending": {
    mr: "पाठवत आहे",
    hi: "भेजा जा रहा है",
    bho: "भेजल जा रहल बा",
    en: "Sending"
  },
  "Send automatically when online": {
    mr: "ऑनलाइन झाल्यावर आपोआप पाठवा",
    hi: "ऑनलाइन होने पर अपने आप भेजें",
    bho: "ऑनलाइन होखते अपने आप भेजीं",
    en: "Send automatically when online"
  },
  "Saved reports submit as soon as your connection returns.": {
    mr: "इंटरनेट सुरू होताच जतन केलेल्या तक्रारी आपोआप पाठवल्या जातात.",
    hi: "कनेक्शन लौटते ही सहेजी गई शिकायतें अपने आप जमा हो जाती हैं।",
    bho: "इंटरनेट आवते सहेजल शिकायत अपने आप जमा हो जाला।",
    en: "Saved reports submit as soon as your connection returns."
  },
  "Pending reports": {
    mr: "प्रलंबित तक्रारी",
    hi: "लंबित शिकायतें",
    bho: "बाकी शिकायत",
    en: "Pending reports"
  },
  "No pending reports": {
    mr: "कोणतीही प्रलंबित तक्रार नाही",
    hi: "कोई लंबित शिकायत नहीं",
    bho: "कवनो बाकी शिकायत नइखे",
    en: "No pending reports"
  },
  "Reports saved without internet appear here until sent.": {
    mr: "इंटरनेटशिवाय जतन केलेल्या तक्रारी पाठवेपर्यंत येथे दिसतात.",
    hi: "बिना इंटरनेट सहेजी गई शिकायतें भेजे जाने तक यहाँ दिखती हैं।",
    bho: "बिना इंटरनेट सहेजल शिकायत भेजला तक इहाँ लउकेला।",
    en: "Reports saved without internet appear here until sent."
  },
  "Live Voice": {
    mr: "थेट आवाज",
    hi: "लाइव वॉइस",
    bho: "लाइव आवाज़",
    en: "Live Voice"
  },
  "Live Voice Guide": {
    mr: "थेट आवाज मार्गदर्शक",
    hi: "लाइव वॉइस गाइड",
    bho: "लाइव आवाज़ गाइड",
    en: "Live Voice Guide"
  },
  "Text Chat": {
    mr: "मजकूर संवाद",
    hi: "टेक्स्ट चैट",
    bho: "लिख के बात",
    en: "Text Chat"
  },
  "Choose Guide Voice": {
    mr: "मार्गदर्शकाचा आवाज निवडा",
    hi: "गाइड की आवाज़ चुनें",
    bho: "गाइड के आवाज़ चुनीं",
    en: "Choose Guide Voice"
  },
  "Preview voice": {
    mr: "आवाज ऐका",
    hi: "आवाज़ सुनें",
    bho: "आवाज़ सुनीं",
    en: "Preview voice"
  },
  "Warm & Calm": {
    mr: "सौम्य व शांत",
    hi: "सौम्य और शांत",
    bho: "मीठ आ शांत",
    en: "Warm & Calm"
  },
  "Clear & Crisp": {
    mr: "स्पष्ट व स्वच्छ",
    hi: "स्पष्ट और साफ़",
    bho: "साफ़ आ स्पष्ट",
    en: "Clear & Crisp"
  },
  "Friendly": {
    mr: "मैत्रीपूर्ण",
    hi: "मित्रवत",
    bho: "मिलनसार",
    en: "Friendly"
  },
  "Helpful": {
    mr: "मदतशील",
    hi: "सहायक",
    bho: "मददगार",
    en: "Helpful"
  },
  "Reassuring": {
    mr: "विश्वासार्ह",
    hi: "भरोसेमंद",
    bho: "भरोसेमंद",
    en: "Reassuring"
  },
  "Confident": {
    mr: "आत्मविश्वासपूर्ण",
    hi: "आत्मविश्वासी",
    bho: "आत्मविश्वासी",
    en: "Confident"
  },
  "Natural": {
    mr: "नैसर्गिक",
    hi: "प्राकृतिक",
    bho: "स्वाभाविक",
    en: "Natural"
  },
  "Connecting…": {
    mr: "जोडत आहे…",
    hi: "कनेक्ट हो रहा है…",
    bho: "जुड़ रहल बा…",
    en: "Connecting…"
  },
  "Connection interrupted": {
    mr: "संपर्क तुटला",
    hi: "कनेक्शन बाधित हुआ",
    bho: "कनेक्शन टूट गइल",
    en: "Connection interrupted"
  },
  "Tap the mic to speak naturally": {
    mr: "नैसर्गिकपणे बोलण्यासाठी माइक दाबा",
    hi: "स्वाभाविक रूप से बोलने के लिए माइक दबाएँ",
    bho: "बात करे खातिर माइक दबाईं",
    en: "Tap the mic to speak naturally"
  },
  "Speaking…": {
    mr: "बोलत आहे…",
    hi: "बोल रहा है…",
    bho: "बोलत बा…",
    en: "Speaking…"
  },
  "Microphone muted": {
    mr: "माइक मूक केला आहे",
    hi: "माइक्रोफ़ोन म्यूट है",
    bho: "माइक म्यूट बा",
    en: "Microphone muted"
  },
  "Listening & preparing…": {
    mr: "ऐकत आहे व तयार करत आहे…",
    hi: "सुन रहा है और तैयार कर रहा है…",
    bho: "सुनत बा आ तैयार करत बा…",
    en: "Listening & preparing…"
  },
  "Listening…": {
    mr: "ऐकत आहे…",
    hi: "सुन रहा है…",
    bho: "सुनत बा…",
    en: "Listening…"
  },
  "Speak naturally to file a complaint step by step, detect your location, or track any ticket.": {
    mr: "टप्प्याटप्प्याने तक्रार नोंदवण्यासाठी, ठिकाण शोधण्यासाठी किंवा तक्रार तपासण्यासाठी थेट बोला.",
    hi: "क्रमशः शिकायत दर्ज करने, अपना स्थान जानने या किसी भी शिकायत को ट्रैक करने के लिए सीधे बोलें।",
    bho: "आराम से बोल के शिकायत दर्ज करीं, लोकेशन पता करीं भा कवनो शिकायत ट्रैक करीं।",
    en: "Speak naturally to file a complaint step by step, detect your location, or track any ticket."
  },
  "Mute": {
    mr: "मूक करा",
    hi: "म्यूट",
    bho: "म्यूट",
    en: "Mute"
  },
  "Unmute": {
    mr: "आवाज सुरू करा",
    hi: "अनम्यूट",
    bho: "अनम्यूट",
    en: "Unmute"
  },
  "End": {
    mr: "समाप्त",
    hi: "समाप्त",
    bho: "बंद करीं",
    en: "End"
  },
  "Done": {
    mr: "पूर्ण",
    hi: "हो गया",
    bho: "हो गइल",
    en: "Done"
  },
  "Try Again": {
    mr: "पुन्हा प्रयत्न करा",
    hi: "फिर से प्रयास करें",
    bho: "फेर कोशिश करीं",
    en: "Try Again"
  },
  "Live Complaint Draft": {
    mr: "थेट तक्रार मसुदा",
    hi: "लाइव शिकायत ड्राफ्ट",
    bho: "लाइव शिकायत ड्राफ्ट",
    en: "Live Complaint Draft"
  },
  "Complaint Submitted": {
    mr: "तक्रार नोंदवली गेली",
    hi: "शिकायत दर्ज हो गई",
    bho: "शिकायत दर्ज हो गइल",
    en: "Complaint Submitted"
  },
  "Problem": {
    mr: "समस्या",
    hi: "समस्या",
    bho: "समस्या",
    en: "Problem"
  },
  "Confirm & Submit": {
    mr: "पुष्टी करा व नोंदवा",
    hi: "पुष्टि करें और जमा करें",
    bho: "पुष्टि करीं आ जमा करीं",
    en: "Confirm & Submit"
  },
  "Open in Form": {
    mr: "फॉर्ममध्ये उघडा",
    hi: "फ़ॉर्म में खोलें",
    bho: "फ़ॉर्म में खोलीं",
    en: "Open in Form"
  },
  "View Full Details": {
    mr: "संपूर्ण तपशील पहा",
    hi: "पूरा विवरण देखें",
    bho: "पूरा जानकारी देखीं",
    en: "View Full Details"
  },
  "Recent Complaints": {
    mr: "अलीकडील तक्रारी",
    hi: "हाल की शिकायतें",
    bho: "हाल के शिकायत",
    en: "Recent Complaints"
  },
  "Try saying:": {
    mr: "असे बोलून पहा:",
    hi: "यह बोलकर देखें:",
    bho: "अइसे बोल के देखीं:",
    en: "Try saying:"
  },
  "Create a complaint about a water leak": {
    mr: "पाणी गळतीबद्दल तक्रार नोंदवा",
    hi: "पानी के रिसाव की शिकायत दर्ज करें",
    bho: "पानी लीकेज के शिकायत दर्ज करीं",
    en: "Create a complaint about a water leak"
  },
  "Track my latest complaint": {
    mr: "माझी नवीनतम तक्रार तपासा",
    hi: "मेरी ताज़ा शिकायत ट्रैक करें",
    bho: "हमार ताज़ा शिकायत ट्रैक करीं",
    en: "Track my latest complaint"
  },
  "Show my complaints": {
    mr: "माझ्या तक्रारी दाखवा",
    hi: "मेरी शिकायतें दिखाएँ",
    bho: "हमार शिकायत देखाईं",
    en: "Show my complaints"
  },
  "Use my current location": {
    mr: "माझे सध्याचे ठिकाण वापरा",
    hi: "मेरा वर्तमान स्थान उपयोग करें",
    bho: "हमार अभी के लोकेशन लीं",
    en: "Use my current location"
  },
  "Speak freely, or type an address / tracking code…": {
    mr: "मोकळेपणाने बोला किंवा पत्ता / ट्रॅकिंग कोड टाइप करा…",
    hi: "खुलकर बोलें, या पता / ट्रैकिंग कोड टाइप करें…",
    bho: "आराम से बोलीं भा पता / ट्रैकिंग कोड लिखीं…",
    en: "Speak freely, or type an address / tracking code…"
  },
  "Start voice session above to speak or type…": {
    mr: "बोलण्यासाठी किंवा टाइप करण्यासाठी वरील आवाज सुरू करा…",
    hi: "बोलने या टाइप करने के लिए ऊपर वॉइस शुरू करें…",
    bho: "बोले भा लिखे खातिर ऊपर आवाज़ शुरू करीं…",
    en: "Start voice session above to speak or type…"
  },
  "Updating complaint draft…": {
    mr: "तक्रार मसुदा अद्यतनित करत आहे…",
    hi: "शिकायत ड्राफ्ट अपडेट हो रहा है…",
    bho: "शिकायत ड्राफ्ट अपडेट होत बा…",
    en: "Updating complaint draft…"
  },
  "Detecting your location…": {
    mr: "तुमचे ठिकाण शोधत आहे…",
    hi: "आपका स्थान पता लगाया जा रहा है…",
    bho: "रउवा लोकेशन खोजल जा रहल बा…",
    en: "Detecting your location…"
  },
  "Submitting your complaint…": {
    mr: "तुमची तक्रार नोंदवत आहे…",
    hi: "आपकी शिकायत दर्ज की जा रही है…",
    bho: "रउवा शिकायत दर्ज हो रहल बा…",
    en: "Submitting your complaint…"
  },
  "Opening complaint form…": {
    mr: "तक्रार फॉर्म उघडत आहे…",
    hi: "शिकायत फ़ॉर्म खुल रहा है…",
    bho: "शिकायत फ़ॉर्म खुल रहल बा…",
    en: "Opening complaint form…"
  },
  "Checking live ticket status…": {
    mr: "तक्रारीची सद्यस्थिती तपासत आहे…",
    hi: "शिकायत की ताज़ा स्थिति जाँची जा रही है…",
    bho: "शिकायत के ताज़ा स्थिति जांचल जा रहल बा…",
    en: "Checking live ticket status…"
  },
  "Loading your complaints…": {
    mr: "तुमच्या तक्रारी लोड करत आहे…",
    hi: "आपकी शिकायतें लोड हो रही हैं…",
    bho: "रउवा शिकायत लोड होत बा…",
    en: "Loading your complaints…"
  },
  "Checking ward overview…": {
    mr: "प्रभाग माहिती तपासत आहे…",
    hi: "वार्ड का विवरण जाँचा जा रहा है…",
    bho: "वार्ड के जानकारी जांचल जा रहल बा…",
    en: "Checking ward overview…"
  },
  "Opening section…": {
    mr: "विभाग उघडत आहे…",
    hi: "अनुभाग खुल रहा है…",
    bho: "सेक्शन खुल रहल बा…",
    en: "Opening section…"
  },
  "Switching language…": {
    mr: "भाषा बदलत आहे…",
    hi: "भाषा बदली जा रही है…",
    bho: "भाषा बदल रहल बा…",
    en: "Switching language…"
  },
  "Updating ticket status…": {
    mr: "तक्रारीची स्थिती अद्यतनित करत आहे…",
    hi: "शिकायत की स्थिति अपडेट हो रही है…",
    bho: "शिकायत के स्थिति अपडेट होत बा…",
    en: "Updating ticket status…"
  },
  "New conversation": {
    mr: "नवीन संवाद",
    hi: "नया संवाद",
    bho: "नया बातचीत",
    en: "New conversation"
  },
  "Minimize": {
    mr: "लहान करा",
    hi: "छोटा करें",
    bho: "छोट करीं",
    en: "Minimize"
  },
  "Copy": {
    mr: "कॉपी करा",
    hi: "कॉपी करें",
    bho: "कॉपी करीं",
    en: "Copy"
  },
  "Copied": {
    mr: "कॉपी झाले",
    hi: "कॉपी हो गया",
    bho: "कॉपी हो गइल",
    en: "Copied"
  },
  "Microphone permission is required for live voice. Please allow microphone access and try again.": {
    mr: "थेट आवाजासाठी माइकची परवानगी आवश्यक आहे. कृपया माइकला परवानगी देऊन पुन्हा प्रयत्न करा.",
    hi: "लाइव वॉइस के लिए माइक्रोफ़ोन की अनुमति आवश्यक है। कृपया अनुमति दें और फिर से प्रयास करें।",
    bho: "लाइव आवाज़ खातिर माइक के अनुमति चाहीं। कृपया अनुमति दीं आ फेर कोशिश करीं।",
    en: "Microphone permission is required for live voice. Please allow microphone access and try again."
  },
  "Please sign in again to use Live Voice Guide.": {
    mr: "थेट आवाज मार्गदर्शक वापरण्यासाठी कृपया पुन्हा साइन इन करा.",
    hi: "लाइव वॉइस गाइड उपयोग करने के लिए कृपया फिर से साइन इन करें।",
    bho: "लाइव आवाज़ गाइड चलावे खातिर कृपया फेर साइन इन करीं।",
    en: "Please sign in again to use Live Voice Guide."
  },
  "Could not connect to Live Voice Guide. Please check your connection and try again.": {
    mr: "थेट आवाज मार्गदर्शकाशी संपर्क साधता आला नाही. कृपया इंटरनेट तपासून पुन्हा प्रयत्न करा.",
    hi: "लाइव वॉइस गाइड से कनेक्ट नहीं हो सका। कृपया कनेक्शन जाँचें और फिर से प्रयास करें।",
    bho: "लाइव आवाज़ गाइड से कनेक्शन ना जुड़ पाइल। कृपया नेटवर्क जांचीं आ फेर कोशिश करीं।",
    en: "Could not connect to Live Voice Guide. Please check your connection and try again."
  },
  "Please upload a clear photo showing the civic or neighborhood issue.": {
    mr: "कृपया नागरी किंवा परिसरातील समस्या स्पष्ट दिसणारा फोटो अपलोड करा.",
    hi: "कृपया नागरिक या क्षेत्र की समस्या स्पष्ट दिखाने वाला फ़ोटो अपलोड करें।",
    bho: "कृपया इलाका के समस्या साफ़ देखावे वाला फोटो अपलोड करीं।",
    en: "Please upload a clear photo showing the civic or neighborhood issue."
  }
};

/**
 * Normalizes input text for resilient lookup
 */
function cleanKey(str: string): string {
  return str.replace(/\s+/g, ' ').trim();
}

function resolveLangValue(entry: any, lang: LanguageCode): string | null {
  if (!entry) return null;
  if (lang === 'mr') return entry.mr || entry.hi || null;
  if (lang === 'hi') return entry.hi || entry.mr || null;
  if (lang === 'bho') return entry.bho || entry.hi || entry.mr || null;
  return entry.en || null;
}

/**
 * Smart internationalization function `t`
 */
export const t = (key: string, lang: LanguageCode = 'en'): string => {
  if (!key || typeof key !== 'string') return '';
  if (lang === 'en') {
    if (translations[key]?.en) return translations[key].en;
    if (localeValueMap[key]?.en) return localeValueMap[key].en;
    return key;
  }

  const cleaned = cleanKey(key);

  // 1. Direct translations dictionary check
  const directMatch = resolveLangValue(translations[cleaned], lang);
  if (directMatch) return directMatch;

  // 2. Direct locale value map check (derived from all *.json files)
  const localeMatch = resolveLangValue(localeValueMap[cleaned], lang);
  if (localeMatch) return localeMatch;

  // 3. Trailing or leading decorators (e.g. "Full Name *", "Sign In →", "1-Tap Instant Demo →", "Choose Portal:")
  const trailingDecoratorMatch = cleaned.match(/^(.*?)\s*([\*•→▾▲▼:…]+)$/);
  if (trailingDecoratorMatch) {
    const baseText = trailingDecoratorMatch[1].trim();
    const decorator = trailingDecoratorMatch[2];
    const translatedBase = t(baseText, lang);
    if (translatedBase !== baseText) {
      return `${translatedBase} ${decorator}`.replace(/\s+([:\*])/g, '$1');
    }
  }

  const leadingDecoratorMatch = cleaned.match(/^([\*•→▾▲▼\s]+)(.*?)$/);
  if (leadingDecoratorMatch) {
    const decorator = leadingDecoratorMatch[1];
    const baseText = leadingDecoratorMatch[2].trim();
    const translatedBase = t(baseText, lang);
    if (translatedBase !== baseText) {
      return `${decorator}${translatedBase}`;
    }
  }

  // 4. Check for dynamic pattern: "Text (number)" e.g. "My Complaints (3)", "High Risk (5)"
  const countMatch = cleaned.match(/^(.*?)\s*\((\d+)\)$/);
  if (countMatch) {
    const baseText = countMatch[1].trim();
    const count = countMatch[2];
    const translatedBase = t(baseText, lang);
    return `${translatedBase} (${count})`;
  }

  // 5. Dynamic SLA and numbers: e.g. "24 Hours Remaining", "12 hours"
  const hoursRemMatch = cleaned.match(/^(\d+)\s+Hours Remaining$/i);
  if (hoursRemMatch) {
    const count = hoursRemMatch[1];
    const hrLabel = t("Hours Remaining", lang);
    return `${count} ${hrLabel}`;
  }

  const hoursMatch = cleaned.match(/^(\d+)\s+Hours$/i);
  if (hoursMatch) {
    const count = hoursMatch[1];
    const hrLabel = lang === 'mr' ? 'तास' : lang === 'hi' || lang === 'bho' ? 'घंटे' : 'Hours';
    return `${count} ${hrLabel}`;
  }

  // 6. Check for prefix colon patterns: "Grievance Status: MUM-2026-X892", "Role: CITIZEN"
  const prefixColonMatch = cleaned.match(/^([^:]+):\s*(.*)$/);
  if (prefixColonMatch) {
    const prefix = prefixColonMatch[1].trim();
    const rest = prefixColonMatch[2].trim();
    const translatedPrefix = t(prefix, lang);
    if (translatedPrefix !== prefix) {
      const translatedRest = t(rest, lang);
      return `${translatedPrefix}: ${translatedRest}`;
    }
  }

  // 7. Case-insensitive search across translations & localeValueMap
  const lowerCleaned = cleaned.toLowerCase();
  for (const [k, map] of Object.entries(translations)) {
    if (k.toLowerCase() === lowerCleaned) {
      const val = resolveLangValue(map, lang);
      if (val) return val;
    }
  }

  for (const [k, map] of Object.entries(localeValueMap)) {
    if (k.toLowerCase() === lowerCleaned) {
      const val = resolveLangValue(map, lang);
      if (val) return val;
    }
  }

  // 8. Bhojpuri / Hindi / Marathi cross-dialect fallback
  if (lang === 'bho') {
    if (translations[cleaned]?.hi) return translations[cleaned].hi;
    if (localeValueMap[cleaned]?.hi) return localeValueMap[cleaned].hi;
  }

  // Fallback to original text
  return key;
};

/**
 * Retrieve translated category label
 */
export const getCategoryLabel = (category: string, lang: LanguageCode = 'en'): string => {
  const locale = rawLocales[lang] || rawLocales.en;
  if (locale.categories && (locale.categories as Record<string, string>)[category]) {
    return (locale.categories as Record<string, string>)[category];
  }
  const cleanCat = category.replace(/_/g, ' ');
  return t(cleanCat, lang);
};

/**
 * Retrieve translated status label
 */
export const getStatusLabel = (status: string, lang: LanguageCode = 'en'): string => {
  const locale = rawLocales[lang] || rawLocales.en;
  if (locale.status && (locale.status as Record<string, string>)[status]) {
    return (locale.status as Record<string, string>)[status];
  }
  const cleanStat = status.replace(/_/g, ' ');
  return t(cleanStat, lang);
};

/**
 * Retrieve translated role badge label
 */
export const getRoleLabel = (role: string, lang: LanguageCode = 'en'): string => {
  switch (role) {
    case 'ADMIN':
    case 'AUTHORITY':
      return t('Admin Command', lang);
    case 'DEPARTMENT_HEAD':
      return t('Dept Head', lang);
    case 'WARD_HEAD':
    case 'ZONAL_ADMIN':
      return t('Ward Head', lang);
    case 'WORKER':
    case 'OFFICER':
      return t('Field Staff', lang);
    case 'AUDITOR':
      return t('SLA Auditor', lang);
    default:
      return t('Citizen', lang);
  }
};
