import { LanguageCode, Grievance, CategoryType, GrievanceStatus, UrgencyLevel, AuditEntry } from '../types';

/**
 * ============================================================================
 * CENTRALIZED API CONTENT TRANSLATION ENGINE (SamadhanPoint v1.0)
 * ============================================================================
 * Automatically intercepts and translates content strings returned from the
 * backend API in real-time based on the current user's locale setting.
 * Bridges the gap between database content and localized UI presentation.
 */

// Storage keys for locale persistence
const STORAGE_KEY = 'NAGRIK_MITRA_LANG';
const BACKUP_STORAGE_KEY = 'SAMADHAN_LANG';

// In-memory cache for dynamic text translations
const translationCache = new Map<string, string>();
const inFlightRequests = new Map<string, Promise<string>>();

// WeakMap memoization layer for zero-allocation high-frequency cache hits
let grievanceWeakMap = new WeakMap<object, Map<LanguageCode, Grievance>>();
let payloadWeakMap = new WeakMap<object, Map<LanguageCode, any>>();

// ============================================================================
// CIVIC LEXICON & DOMAIN DICTIONARIES FOR INSTANT ZERO-LATENCY TRANSLATION
// ============================================================================

export const CIVIC_CATEGORIES: Record<string, Record<LanguageCode, string>> = {
  WATER_SUPPLY: {
    en: 'Water Supply & Pipelines',
    hi: 'जल आपूर्ति एवं पाइपलाइन',
    mr: 'पाणीपुरवठा व जलवाहिन्या',
    bho: 'पानी सप्लाई आ पाइपलाइन',
  },
  ROADS_POTHOLES: {
    en: 'Roads & Potholes',
    hi: 'सड़कें एवं गड्ढे',
    mr: 'रस्ते व खड्डे',
    bho: 'सड़क आ गड्ढा',
  },
  WASTE_MANAGEMENT: {
    en: 'Solid Waste & Garbage',
    hi: 'ठोस कचरा एवं सफाई',
    mr: 'घनकचरा व स्वच्छता',
    bho: 'कचरा आ सफाई',
  },
  ELECTRICITY_STREETLIGHTS: {
    en: 'Streetlights & Electrical',
    hi: 'स्ट्रीट लाइट एवं बिजली',
    mr: 'पथदिवे व विद्युत पुरवठा',
    bho: 'स्ट्रीट लाइट आ बिजली',
  },
  PUBLIC_HEALTH: {
    en: 'Public Health & Sanitation',
    hi: 'सार्वजनिक स्वास्थ्य एवं मलेरिया नियंत्रण',
    mr: 'सार्वजनिक आरोग्य व स्वच्छता',
    bho: 'सार्वजनिक स्वास्थ्य आ सफाई',
  },
  URBAN_SANITATION: {
    en: 'Drainage & Storm Drains',
    hi: 'नाली एवं सीवरेज निकासी',
    mr: 'गटारे व सांडपाणी व्यवस्थापन',
    bho: 'नाला आ सीवर सफाई',
  },
  PUBLIC_TRANSPORT: {
    en: 'Public Transport & Traffic',
    hi: 'सार्वजनिक परिवहन एवं यातायात',
    mr: 'सार्वजनिक वाहतूक व वाहतूक व्यवस्था',
    bho: 'सार्वजनिक परिवहन आ यातायात',
  },
  OTHER: {
    en: 'General Civic Administration',
    hi: 'सामान्य नागरिक सेवा',
    mr: 'सामान्य नागरी प्रशासन',
    bho: 'सामान्य नागरिक सेवा',
  },
};

export const CIVIC_STATUSES: Record<string, Record<LanguageCode, string>> = {
  SUBMITTED: {
    en: 'Submitted',
    hi: 'दर्ज की गई',
    mr: 'नोंदवली',
    bho: 'दर्ज कइल',
  },
  TRIAGED: {
    en: 'Assigned',
    hi: 'आवंटित',
    mr: 'नेमले',
    bho: 'सौंपल गइल',
  },
  IN_PROGRESS: {
    en: 'In Progress',
    hi: 'प्रगति पर',
    mr: 'काम सुरू',
    bho: 'काम चालू बा',
  },
  RESOLVED: {
    en: 'Resolved',
    hi: 'समाधान पूर्ण',
    mr: 'पूर्ण झाले',
    bho: 'समाधान भइल',
  },
  ESCALATED: {
    en: 'Escalated',
    hi: 'उच्चाधिकारी को प्रेषित',
    mr: 'वरिष्ठांकडे वर्ग',
    bho: 'वरिष्ठ अधिकारी लगे',
  },
  DUPLICATE_FLAGGED: {
    en: 'In Review',
    hi: 'समीक्षाधीन',
    mr: 'तपासणी सुरू',
    bho: 'जांच में बा',
  },
  REJECTED: {
    en: 'Closed',
    hi: 'बंद',
    mr: 'बंद',
    bho: 'बंद',
  },
  UNDER_APPEAL: {
    en: 'Under Review',
    hi: 'पुनर्विचार में',
    mr: 'पुनरावलोकन सुरू',
    bho: 'फिर से जांच में',
  },
};

export const CIVIC_URGENCIES: Record<string, Record<LanguageCode, string>> = {
  LOW: {
    en: 'Low Priority',
    hi: 'सामान्य प्राथमिकता',
    mr: 'कमी प्राधान्य',
    bho: 'कम प्राथमिकता',
  },
  MEDIUM: {
    en: 'Medium Priority',
    hi: 'मध्यम प्राथमिकता',
    mr: 'मध्यम प्राधान्य',
    bho: 'मध्यम प्राथमिकता',
  },
  HIGH: {
    en: 'High Priority',
    hi: 'उच्च प्राथमिकता',
    mr: 'उच्च प्राधान्य',
    bho: 'उच्च प्राथमिकता',
  },
  CRITICAL: {
    en: 'Critical / Emergency',
    hi: 'अति-गंभीर / आपातकालीन',
    mr: 'अति-तातडीचे / आणीबाणी',
    bho: 'अति-गंभीर / इमरजेंसी',
  },
};

export const CIVIC_DEPARTMENTS: Record<string, Record<LanguageCode, string>> = {
  'Roads & Traffic': {
    en: 'Roads & Traffic',
    hi: 'सड़क एवं यातायात',
    mr: 'रस्ते व वाहतूक',
    bho: 'सड़क आ यातायात',
  },
  'Department of Roads & Traffic Infrastructure': {
    en: 'Roads & Traffic',
    hi: 'सड़क एवं यातायात',
    mr: 'रस्ते व वाहतूक',
    bho: 'सड़क आ यातायात',
  },
  'Roads & Potholes Engineering': {
    en: 'Roads & Traffic',
    hi: 'सड़क एवं यातायात',
    mr: 'रस्ते व वाहतूक',
    bho: 'सड़क आ यातायात',
  },
  'Hydraulics & Water': {
    en: 'Water Supply',
    hi: 'जल आपूर्ति',
    mr: 'पाणीपुरवठा',
    bho: 'पानी सप्लाई',
  },
  'Department of Hydraulic Engineering & Water Supply': {
    en: 'Water Supply',
    hi: 'जल आपूर्ति',
    mr: 'पाणीपुरवठा',
    bho: 'पानी सप्लाई',
  },
  'Water Supply & Sewerage (Hydraulic)': {
    en: 'Water Supply',
    hi: 'जल आपूर्ति',
    mr: 'पाणीपुरवठा',
    bho: 'पानी सप्लाई',
  },
  'Water Supply': {
    en: 'Water Supply',
    hi: 'जल आपूर्ति',
    mr: 'पाणीपुरवठा',
    bho: 'पानी सप्लाई',
  },
  'Solid Waste Management': {
    en: 'Waste Management',
    hi: 'कचरा प्रबंधन',
    mr: 'घनकचरा व्यवस्थापन',
    bho: 'कचरा सफाई',
  },
  'Department of Solid Waste Management': {
    en: 'Waste Management',
    hi: 'कचरा प्रबंधन',
    mr: 'घनकचरा व्यवस्थापन',
    bho: 'कचरा सफाई',
  },
  'Solid Waste Management (SWM)': {
    en: 'Waste Management',
    hi: 'कचरा प्रबंधन',
    mr: 'घनकचरा व्यवस्थापन',
    bho: 'कचरा सफाई',
  },
  'Waste Management': {
    en: 'Waste Management',
    hi: 'कचरा प्रबंधन',
    mr: 'घनकचरा व्यवस्थापन',
    bho: 'कचरा सफाई',
  },
  'Electricity': {
    en: 'Street Lighting',
    hi: 'स्ट्रीट लाइट एवं बिजली',
    mr: 'पथदिवे व विद्युत',
    bho: 'स्ट्रीट लाइट आ बिजली',
  },
  'Department of Electrical & Public Lighting': {
    en: 'Street Lighting',
    hi: 'स्ट्रीट लाइट एवं बिजली',
    mr: 'पथदिवे व विद्युत',
    bho: 'स्ट्रीट लाइट आ बिजली',
  },
  'Street Lighting & Electrical': {
    en: 'Street Lighting',
    hi: 'स्ट्रीट लाइट एवं बिजली',
    mr: 'पथदिवे व विद्युत',
    bho: 'स्ट्रीट लाइट आ बिजली',
  },
  'Street Lighting': {
    en: 'Street Lighting',
    hi: 'स्ट्रीट लाइट एवं बिजली',
    mr: 'पथदिवे व विद्युत',
    bho: 'स्ट्रीट लाइट आ बिजली',
  },
  'Public Health & Sanitation': {
    en: 'Public Health',
    hi: 'सार्वजनिक स्वास्थ्य',
    mr: 'सार्वजनिक आरोग्य',
    bho: 'सार्वजनिक स्वास्थ्य',
  },
  'Storm Water Drains (SWD)': {
    en: 'Drainage',
    hi: 'जल निकासी',
    mr: 'पर्जन्य जलवाहिन्या',
    bho: 'नाला निकासी',
  },
  'Public Transport & Traffic Infrastructure': {
    en: 'Public Transport',
    hi: 'सार्वजनिक परिवहन',
    mr: 'सार्वजनिक वाहतूक',
    bho: 'सार्वजनिक परिवहन',
  },
  'General Municipal Administration': {
    en: 'Municipal Services',
    hi: 'नगर सेवा',
    mr: 'नागरी सेवा',
    bho: 'नगर सेवा',
  },
  'Disaster Management & Monsoon Emergency Cell': {
    en: 'Emergency Response',
    hi: 'आपातकालीन सेवा',
    mr: 'आणीबाणी सेवा',
    bho: 'आपातकालीन सेवा',
  },
  'Building & Factory Department': {
    en: 'Buildings & Permits',
    hi: 'भवन विभाग',
    mr: 'इमारत विभाग',
    bho: 'भवन विभाग',
  },
  'Gardens & Trees Authority': {
    en: 'Parks & Trees',
    hi: 'उद्यान एवं वृक्ष',
    mr: 'उद्याने व वृक्ष',
    bho: 'पार्क आ पेड़',
  },
};

export const MUNICIPAL_WARD_DICTIONARY: Record<string, Record<LanguageCode, string>> = {
  'Ward A (Colaba, Fort, Churchgate)': {
    en: 'Ward A (Colaba, Fort, Churchgate)',
    hi: 'वार्ड ए (कुलाबा, फोर्ट, चर्चगेट)',
    mr: 'प्रभाग ए (कुलाबा, फोर्ट, चर्चगेट)',
    bho: 'वार्ड ए (कुलाबा, फोर्ट, चर्चगेट)',
  },
  'Ward B (Dongri, Mohammad Ali Road)': {
    en: 'Ward B (Dongri, Mohammad Ali Road)',
    hi: 'वार्ड बी (डोंगरी, मोहम्मद अली रोड)',
    mr: 'प्रभाग बी (डोंगरी, मोहम्मद अली रोड)',
    bho: 'वार्ड बी (डोंगरी, मोहम्मद अली रोड)',
  },
  'Ward C (Kalbadevi, Bhuleshwar, Charni Road)': {
    en: 'Ward C (Kalbadevi, Bhuleshwar, Charni Road)',
    hi: 'वार्ड सी (कालबादेवी, भुलेश्वर, चर्नी रोड)',
    mr: 'प्रभाग सी (काळबादेवी, भुलेश्वर, चर्नी रोड)',
    bho: 'वार्ड सी (कालबादेवी, भुलेश्वर, चर्नी रोड)',
  },
  'Ward D (Grant Road, Malabar Hill, Tardeo)': {
    en: 'Ward D (Grant Road, Malabar Hill, Tardeo)',
    hi: 'वार्ड डी (ग्रांट रोड, मालाबार हिल, ताड़देव)',
    mr: 'प्रभाग डी (ग्रँट रोड, मलबार हिल, ताडदेव)',
    bho: 'वार्ड डी (ग्रांट रोड, मालाबार हिल, ताड़देव)',
  },
  'Ward E (Byculla, Mazgaon, Mumbai Central)': {
    en: 'Ward E (Byculla, Mazgaon, Mumbai Central)',
    hi: 'वार्ड ई (भायखला, मझगांव, मुंबई सेंट्रल)',
    mr: 'प्रभाग ई (भायखळा, माझगाव, मुंबई सेंट्रल)',
    bho: 'वार्ड ई (भायखला, मझगांव, मुंबई सेंट्रल)',
  },
  'Ward F-South (Parel, Lalbaug, Sewri)': {
    en: 'Ward F-South (Parel, Lalbaug, Sewri)',
    hi: 'वार्ड एफ-दक्षिण (परेल, लालबाग, शिवड़ी)',
    mr: 'प्रभाग एफ-दक्षिण (परळ, लालबाग, शिवडी)',
    bho: 'वार्ड एफ-दक्षिण (परेल, लालबाग, शिवड़ी)',
  },
  'Ward F-North (Matunga, Sion, Wadala)': {
    en: 'Ward F-North (Matunga, Sion, Wadala)',
    hi: 'वार्ड एफ-उत्तर (माटुंगा, सायन, वडाला)',
    mr: 'प्रभाग एफ-उत्तर (माटुंगा, शीव, वडाळा)',
    bho: 'वार्ड एफ-उत्तर (माटुंगा, सायन, वडाला)',
  },
  'Ward G-South (Worli, Prabhadevi, Lower Parel)': {
    en: 'Ward G-South (Worli, Prabhadevi, Lower Parel)',
    hi: 'वार्ड जी-दक्षिण (वर्ली, प्रभादेवी, लोअर परेल)',
    mr: 'प्रभाग जी-दक्षिण (वरळी, प्रभादेवी, लोअर परळ)',
    bho: 'वार्ड जी-दक्षिण (वर्ली, प्रभादेवी, लोअर परेल)',
  },
  'Ward G-North (Dadar, Dharavi, Mahim)': {
    en: 'Ward G-North (Dadar, Dharavi, Mahim)',
    hi: 'वार्ड जी-उत्तर (दादर, धारावी, माहिम)',
    mr: 'प्रभाग जी-उत्तर (दादर, धारावी, माहिम)',
    bho: 'वार्ड जी-उत्तर (दादर, धारावी, माहिम)',
  },
  'Ward H-East (Bandra East, BKC, Santacruz East)': {
    en: 'Ward H-East (Bandra East, BKC, Santacruz East)',
    hi: 'वार्ड एच-पूर्व (बांद्रा पूर्व, बीकेसी, सांताक्रूज पूर्व)',
    mr: 'प्रभाग एच-पूर्व (वांद्रे पूर्व, बीकेसी, सांताक्रूझ पूर्व)',
    bho: 'वार्ड एच-पूर्व (बांद्रा पूर्व, बीकेसी, सांताक्रूज पूर्व)',
  },
  'Ward H-West (Bandra West, Khar, Santacruz West)': {
    en: 'Ward H-West (Bandra West, Khar, Santacruz West)',
    hi: 'वार्ड एच-पश्चिम (बांद्रा पश्चिम, खार, सांताक्रूज पश्चिम)',
    mr: 'प्रभाग एच-पश्चिम (वांद्रे पश्चिम, खार, सांताक्रूझ पश्चिम)',
    bho: 'वार्ड एच-पश्चिम (बांद्रा पश्चिम, खार, सांताक्रूज पश्चिम)',
  },
  'Ward K-East (Andheri East, Vile Parle East, Jogeshwari East)': {
    en: 'Ward K-East (Andheri East, Vile Parle East, Jogeshwari East)',
    hi: 'वार्ड के-पूर्व (अंधेरी पूर्व, विले पार्ले पूर्व, जोगेश्वरी पूर्व)',
    mr: 'प्रभाग के-पूर्व (अंधेरी पूर्व, विलेपार्ले पूर्व, जोगेश्वरी पूर्व)',
    bho: 'वार्ड के-पूर्व (अंधेरी पूर्व, विले पार्ले पूर्व, जोगेश्वरी पूर्व)',
  },
  'Ward K-West (Andheri West, Vile Parle West, Juhu, Versova)': {
    en: 'Ward K-West (Andheri West, Vile Parle West, Juhu, Versova)',
    hi: 'वार्ड के-पश्चिम (अंधेरी पश्चिम, विले पार्ले पश्चिम, जुहू, वर्सोवा)',
    mr: 'प्रभाग के-पश्चिम (अंधेरी पश्चिम, विलेपार्ले पश्चिम, जुहू, वर्सोवा)',
    bho: 'वार्ड के-पश्चिम (अंधेरी पश्चिम, विले पार्ले पश्चिम, जुहू, वर्सोवा)',
  },
  'Ward K-West': {
    en: 'Ward K-West (Andheri West)',
    hi: 'वार्ड के-पश्चिम (अंधेरी पश्चिम)',
    mr: 'प्रभाग के-पश्चिम (अंधेरी पश्चिम)',
    bho: 'वार्ड के-पश्चिम (अंधेरी पश्चिम)',
  },
  'Ward K-West (Andheri West)': {
    en: 'Ward K-West (Andheri West)',
    hi: 'वार्ड के-पश्चिम (अंधेरी पश्चिम)',
    mr: 'प्रभाग के-पश्चिम (अंधेरी पश्चिम)',
    bho: 'वार्ड के-पश्चिम (अंधेरी पश्चिम)',
  },
  'Ward K-East': {
    en: 'Ward K-East (Andheri East)',
    hi: 'वार्ड के-पूर्व (अंधेरी पूर्व)',
    mr: 'प्रभाग के-पूर्व (अंधेरी पूर्व)',
    bho: 'वार्ड के-पूर्व (अंधेरी पूर्व)',
  },
  'Ward L (Kurla, Chandivali, Sakinaka)': {
    en: 'Ward L (Kurla, Chandivali, Sakinaka)',
    hi: 'वार्ड एल (कुर्ला, चांदीवली, साकीनाका)',
    mr: 'प्रभाग एल (कुर्ला, चांदिवली, साकीनाका)',
    bho: 'वार्ड एल (कुर्ला, चांदीवली, साकीनाका)',
  },
  'Ward M-East (Govandi, Mankhurd, Shivaji Nagar)': {
    en: 'Ward M-East (Govandi, Mankhurd, Shivaji Nagar)',
    hi: 'वार्ड एम-पूर्व (गोवंडी, मानखुर्द, शिवाजी नगर)',
    mr: 'प्रभाग एम-पूर्व (गोवंडी, मानखुर्द, शिवाजी नगर)',
    bho: 'वार्ड एम-पूर्व (गोवंडी, मानखुर्द, शिवाजी नगर)',
  },
  'Ward M-West (Chembur, Tilak Nagar)': {
    en: 'Ward M-West (Chembur, Tilak Nagar)',
    hi: 'वार्ड एम-पश्चिम (चेंबूर, तिलक नगर)',
    mr: 'प्रभाग एम-पश्चिम (चेंबूर, टिळक नगर)',
    bho: 'वार्ड एम-पश्चिम (चेंबूर, तिलक नगर)',
  },
  'Ward N (Ghatkopar, Vidyavihar)': {
    en: 'Ward N (Ghatkopar, Vidyavihar)',
    hi: 'वार्ड एन (घाटकोपर, विद्याविहार)',
    mr: 'प्रभाग एन (घाटकोपर, विद्याविहार)',
    bho: 'वार्ड एन (घाटकोपर, विद्याविहार)',
  },
  'Ward P-South (Goregaon West & East)': {
    en: 'Ward P-South (Goregaon West & East)',
    hi: 'वार्ड पी-दक्षिण (गोरेगांव पश्चिम एवं पूर्व)',
    mr: 'प्रभाग पी-दक्षिण (गोरेगाव पश्चिम व पूर्व)',
    bho: 'वार्ड पी-दक्षिण (गोरेगांव पश्चिम आ पूर्व)',
  },
  'Ward P-North (Malad West & East, Dindoshi)': {
    en: 'Ward P-North (Malad West & East, Dindoshi)',
    hi: 'वार्ड पी-उत्तर (मलाड पश्चिम एवं पूर्व, दिंडोशी)',
    mr: 'प्रभाग पी-उत्तर (मालाड पश्चिम व पूर्व, दिंडोशी)',
    bho: 'वार्ड पी-उत्तर (मलाड पश्चिम आ पूर्व, दिंडोशी)',
  },
  'Ward R-South (Kandivali West & East, Charkop)': {
    en: 'Ward R-South (Kandivali West & East, Charkop)',
    hi: 'वार्ड आर-दक्षिण (कांदिवली पश्चिम एवं पूर्व, चारकोप)',
    mr: 'प्रभाग आर-दक्षिण (कांदिवली पश्चिम व पूर्व, चारकोप)',
    bho: 'वार्ड आर-दक्षिण (कांदिवली पश्चिम आ पूर्व, चारकोप)',
  },
  'Ward R-Central (Borivali West & East, IC Colony)': {
    en: 'Ward R-Central (Borivali West & East, IC Colony)',
    hi: 'वार्ड आर-मध्य (बोरीवली पश्चिम एवं पूर्व, आईसी कॉलोनी)',
    mr: 'प्रभाग आर-मध्य (बोरिवली पश्चिम व पूर्व, आयसी कॉलनी)',
    bho: 'वार्ड आर-मध्य (बोरीवली पश्चिम आ पूर्व, आईसी कॉलोनी)',
  },
  'Ward R-North (Dahisar West & East)': {
    en: 'Ward R-North (Dahisar West & East)',
    hi: 'वार्ड आर-उत्तर (दहिसर पश्चिम एवं पूर्व)',
    mr: 'प्रभाग आर-उत्तर (दहिसर पश्चिम व पूर्व)',
    bho: 'वार्ड आर-उत्तर (दहिसर पश्चिम आ पूर्व)',
  },
  'Ward S (Bhandup, Kanjurmarg, Powai)': {
    en: 'Ward S (Bhandup, Kanjurmarg, Powai)',
    hi: 'वार्ड एस (भांडुप, कांजुरमार्ग, पवई)',
    mr: 'प्रभाग एस (भांडुप, कांजूरमार्ग, पवई)',
    bho: 'वार्ड एस (भांडुप, कांजुरमार्ग, पवई)',
  },
  'Ward T (Mulund West & East)': {
    en: 'Ward T (Mulund West & East)',
    hi: 'वार्ड टी (मुलुंड पश्चिम एवं पूर्व)',
    mr: 'प्रभाग टी (मुलुंड पश्चिम व पूर्व)',
    bho: 'वार्ड टी (मुलुंड पश्चिम आ पूर्व)',
  },
};

export const COMMON_API_MESSAGES: Record<string, Record<LanguageCode, string>> = {
  'Grievance submitted successfully': {
    en: 'Grievance submitted successfully',
    hi: 'शिकायत सफलतापूर्वक दर्ज की गई',
    mr: 'तक्रार यशस्वीरित्या नोंदवली गेली',
    bho: 'शिकायत सफलतापूर्बक दर्ज हो गइल',
  },
  'Grievance updated successfully': {
    en: 'Grievance updated successfully',
    hi: 'शिकायत सफलतापूर्वक अद्यतित की गई',
    mr: 'तक्रार यशस्वीरित्या अद्ययावत केली',
    bho: 'शिकायत अपडेट हो गइल',
  },
  'Record found.': {
    en: 'Record found.',
    hi: 'रिकॉर्ड मिल गया।',
    mr: 'नोंद सापडली.',
    bho: 'रिकॉर्ड मिल गइल।',
  },
  'Record not found.': {
    en: 'Record not found.',
    hi: 'कोई रिकॉर्ड नहीं मिला।',
    mr: 'कोणतीही नोंद सापडली नाही.',
    bho: 'कवनो रिकॉर्ड ना मिलल।',
  },
  'Database query failed': {
    en: 'Database query failed',
    hi: 'डेटाबेस क्वेरी विफल रही',
    mr: 'डेटाबेस क्वेरी अयशस्वी झाली',
    bho: 'डेटाबेस में समस्या आइल',
  },
  'Too many requests. Please slow down and try again later.': {
    en: 'Too many requests. Please slow down and try again later.',
    hi: 'अत्यधिक अनुरोध। कृपया कुछ समय बाद पुनः प्रयास करें।',
    mr: 'खूप जास्त विनंत्या. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.',
    bho: 'बहुत जादे रिक्वेस्ट। कुछ देरी बाद फिर से कोशिश करीं।',
  },
  'Unauthorized access': {
    en: 'Unauthorized access',
    hi: 'अनधिकृत पहुंच',
    mr: 'अनधिकृत प्रवेश',
    bho: 'बिना अनुमति के प्रवेश',
  },
  'All offline grievances synchronized successfully': {
    en: 'All offline grievances synchronized successfully',
    hi: 'सभी ऑफ़लाइन शिकायतें सफलतापूर्वक सिंक हो गईं',
    mr: 'सर्व ऑफलाइन तक्रारी यशस्वीरित्या समक्रमित झाल्या',
    bho: 'सभ ऑफ़लाइन शिकायत सिंक हो गइल',
  },
  'Deep pothole on SV road near Andheri Station causing severe traffic and vehicle damage.': {
    en: 'Deep pothole on SV road near Andheri Station causing severe traffic and vehicle damage.',
    hi: 'अंधेरी स्टेशन के पास एसवी रोड पर गहरा गड्ढा, जिससे भारी ट्रैफिक और वाहनों को नुकसान हो रहा है।',
    mr: 'अंधेरी स्थानकाजवळ एसव्ही रोडवर मोठा खड्डा, ज्यामुळे तीव्र वाहतूक कोंडी आणि वाहनांचे नुकसान होत आहे.',
    bho: 'अंधेरी स्टेशन लगे एसवी रोड पर बड़हन गड्ढा बा, जेकरा से भारी जाम आ गाड़ी के नोकसान हो रहल बा।',
  },
  'Streetlight not working near Lokhandwala Garden entrance for 4 days.': {
    en: 'Streetlight not working near Lokhandwala Garden entrance for 4 days.',
    hi: 'लोखंडवाला गार्डन प्रवेश द्वार के पास स्ट्रीट लाइट 4 दिनों से बंद है।',
    mr: 'लोखंडवाला गार्डन प्रवेशद्वाराजवळ पथदिवा ४ दिवसांपासून बंद आहे.',
    bho: 'लोखंडवाला गार्डन गेट लगे स्ट्रीट लाइट ४ दिन से बंद बा।',
  },
  'Major water pipeline leakage at Link Road corner wasting thousands of liters.': {
    en: 'Major water pipeline leakage at Link Road corner wasting thousands of liters.',
    hi: 'लिंक रोड के कोने पर मुख्य पानी की पाइपलाइन में रिसाव, हजारों लीटर पानी बर्बाद हो रहा है।',
    mr: 'लिंक रोडच्या कोपऱ्यावरील मुख्य जलवाहिनी फुटून हजारो लिटर पाणी वाया जात आहे.',
    bho: 'लिंक रोड कोना पर बड़का पानी के पाइपलाइन फूट गइल बा, हजारन लीटर पानी बर्बाद हो रहल बा।',
  },
  'Garbage bin overflowing near Versova Metro station.': {
    en: 'Garbage bin overflowing near Versova Metro station.',
    hi: 'वर्सोवा मेट्रो स्टेशन के पास कचरे का डिब्बा भर कर बाहर फैल रहा है।',
    mr: 'वर्सोव्हा मेट्रो स्थानकाजवळ कचराकुंडी भरून वाहू लागली आहे.',
    bho: 'वर्सोवा मेट्रो इस्टेशन लगे कचरा के डिब्बा भर के छलक रहल बा।',
  },
  'Water contamination and foul odor in municipal pipeline supply near SV Road junction, Ward K-West.': {
    en: 'Water contamination and foul odor in municipal pipeline supply near SV Road junction, Ward K-West.',
    hi: 'एसवी रोड जंक्शन के पास नगर निगम पाइपलाइन जलापूर्ति में गंदा पानी और दुर्गंध आ रही है, वार्ड के-वेस्ट।',
    mr: 'एसव्ही रोड जंक्शनजवळ महापालिकेच्या पाणीपुरवठ्यात दूषित पाणी आणि दुर्गंधी येत आहे, प्रभाग के-पश्चिम.',
    bho: 'एसवी रोड लगे म्युनिसिपल पानी के पाइपलाइन में गंदा पानी आ बदबू आ रहल बा, वार्ड के-वेस्ट।',
  },
  'Pothole on main road causing accidents': {
    en: 'Pothole on main road causing accidents',
    hi: 'मुख्य सड़क पर गड्ढे के कारण दुर्घटनाएं हो रही हैं',
    mr: 'मुख्य रस्त्यावरील खड्ड्यांमुळे अपघात होत आहेत',
    bho: 'मेन रोड पर गड्ढा से एक्सीडेंट हो रहल बा',
  },
  'Street lights are not working at night': {
    en: 'Street lights are not working at night',
    hi: 'रात में स्ट्रीट लाइटें नहीं जल रही हैं',
    mr: 'रात्री पथदिवे बंद आहेत',
    bho: 'रात में स्ट्रीट लाइट बंद रहत बा',
  },
  'Garbage not picked up for past 3 days': {
    en: 'Garbage not picked up for past 3 days',
    hi: 'पिछले 3 दिनों से कचरा नहीं उठाया गया है',
    mr: 'गेल्या ३ दिवसांपासून कचरा उचलला नाही',
    bho: 'पिछला ३ दिन से कचरा नइखे उठावल गइल',
  },
  'Drainage overflow and waterlogging in lane': {
    en: 'Drainage overflow and waterlogging in lane',
    hi: 'गली में नाली का पानी बह रहा है और जलभराव हो गया है',
    mr: 'गल्लीत गटाराचे पाणी साचून तुंबले आहे',
    bho: 'गली में नाली के पानी बह रहल बा आ जलजमाव हो गइल बा',
  },
  'No drinking water supply since morning': {
    en: 'No drinking water supply since morning',
    hi: 'सुबह से पीने के पानी की आपूर्ति नहीं हो रही है',
    mr: 'सकाळपासून पिण्याच्या पाण्याचा पुरवठा नाही',
    bho: 'सबेरे से पिए वाला पानी नइखे आवत',
  },
};

export const AUDIT_ACTIONS: Record<string, Record<LanguageCode, string>> = {
  SUBMITTED: {
    en: 'Complaint Submitted',
    hi: 'शिकायत दर्ज की गई',
    mr: 'तक्रार नोंदवली',
    bho: 'शिकायत दर्ज भइल',
  },
  TRIAGED: {
    en: 'Reviewed & Assigned',
    hi: 'समीक्षा एवं आवंटन पूर्ण',
    mr: 'तपासणी व नेमणूक पूर्ण',
    bho: 'जांच आ आवंटन पूरा भइल',
  },
  ASSIGNED: {
    en: 'Assigned to Field Officer',
    hi: 'फील्ड अधिकारी को सौंपा गया',
    mr: 'क्षेत्रीय अधिकाऱ्याकडे सोपवले',
    bho: 'फील्ड अधिकारी लगे भेजल गइल',
  },
  STATUS_CHANGE: {
    en: 'Status Updated',
    hi: 'स्थिति अद्यतित हुई',
    mr: 'स्थिती बदलली',
    bho: 'स्थिति बदलल गइल',
  },
  IN_PROGRESS: {
    en: 'Field Work Initiated',
    hi: 'मौके पर कार्य प्रारंभ',
    mr: 'प्रत्यक्ष काम सुरू झाले',
    bho: 'काम चालू कइल गइल',
  },
  RESOLVED: {
    en: 'Resolved on Site',
    hi: 'स्थल पर समाधान संपन्न',
    mr: 'घटनास्थळी निवारण पूर्ण',
    bho: 'जगह पर समाधान हो गइल',
  },
  ESCALATED: {
    en: 'Escalated to Zonal Head',
    hi: 'जोनल प्रमुख को भेजा गया',
    mr: 'विभागीय प्रमुखांकडे वर्ग',
    bho: 'बड़का अधिकारी लगे भेजल',
  },
  VERIFIED: {
    en: 'Citizen Resolution Verified',
    hi: 'नागरिक द्वारा समाधान सत्यापित',
    mr: 'नागरिकाने निवारण पडताळले',
    bho: 'नागरिक समाधान के जांच कइलन',
  },
};

// ============================================================================
// CENTRALIZED API TRANSLATOR CLASS
// ============================================================================

class ApiContentTranslator {
  private currentLocale: LanguageCode = 'en';
  private listeners: Set<(locale: LanguageCode) => void> = new Set();

  constructor() {
    this.initLocale();
  }

  private initLocale() {
    if (typeof window !== 'undefined') {
      try {
        const saved = (localStorage.getItem(STORAGE_KEY) || localStorage.getItem(BACKUP_STORAGE_KEY)) as LanguageCode;
        if (saved && ['en', 'hi', 'mr', 'bho'].includes(saved)) {
          this.currentLocale = saved;
        }
      } catch {
        this.currentLocale = 'en';
      }
    }
  }

  /**
   * Returns the current active user locale
   */
  public getCurrentLocale(): LanguageCode {
    return this.currentLocale;
  }

  /**
   * Sets the user locale in real-time and notifies all subscribers
   */
  public setLocale(locale: LanguageCode): void {
    if (!['en', 'hi', 'mr', 'bho'].includes(locale)) return;
    if (this.currentLocale === locale) return;

    this.currentLocale = locale;

    // Notify registered listeners
    this.listeners.forEach((listener) => {
      try {
        listener(locale);
      } catch (err) {
        console.error('[ApiContentTranslator] Listener error:', err);
      }
    });

    // Dispatch global custom event for non-React or cross-module listeners
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('samadhan-locale-changed', {
          detail: { locale },
        })
      );
    }
  }

  /**
   * Subscribe to real-time locale changes
   */
  public onLocaleChange(callback: (locale: LanguageCode) => void): () => void {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  /**
   * Fast synchronous category translation
   */
  public translateCategory(category: string, lang: LanguageCode = this.currentLocale): string {
    if (!category) return '';
    const cleanKey = category.trim().toUpperCase().replace(/[\s-]/g, '_');
    return CIVIC_CATEGORIES[cleanKey]?.[lang] || CIVIC_CATEGORIES[category]?.[lang] || category.replace(/_/g, ' ');
  }

  /**
   * Fast synchronous status translation
   */
  public translateStatus(status: string, lang: LanguageCode = this.currentLocale): string {
    if (!status) return '';
    const cleanKey = status.trim().toUpperCase().replace(/[\s-]/g, '_');
    return CIVIC_STATUSES[cleanKey]?.[lang] || CIVIC_STATUSES[status]?.[lang] || status.replace(/_/g, ' ');
  }

  /**
   * Fast synchronous urgency translation
   */
  public translateUrgency(urgency: string, lang: LanguageCode = this.currentLocale): string {
    if (!urgency) return '';
    const cleanKey = urgency.trim().toUpperCase();
    return CIVIC_URGENCIES[cleanKey]?.[lang] || CIVIC_URGENCIES[urgency]?.[lang] || urgency;
  }

  /**
   * Fast synchronous department translation
   */
  public translateDepartment(department: string, lang: LanguageCode = this.currentLocale): string {
    if (!department) return '';
    const clean = department.trim();
    if (CIVIC_DEPARTMENTS[clean]?.[lang]) {
      return CIVIC_DEPARTMENTS[clean][lang];
    }
    // Partial substring match
    for (const [key, map] of Object.entries(CIVIC_DEPARTMENTS)) {
      if (clean.toLowerCase().includes(key.toLowerCase()) || key.toLowerCase().includes(clean.toLowerCase())) {
        return map[lang];
      }
    }
    return department;
  }

  /**
   * Fast synchronous ward translation with strict single-script consistency.
   * Normalizes both "Ward K-West (Andheri West)" and "K-West Ward (Andheri West)" formats
   * so English never leaks Devanagari and Indic scripts never leak English "Ward".
   */
  public translateWard(ward: string, lang: LanguageCode = this.currentLocale): string {
    if (!ward) return '';

    const raw = ward.trim();

    // Canonical lookup table by Mumbai ward code so any spelling/order normalizes cleanly
    const CANONICAL_WARDS: Record<string, Record<LanguageCode, string>> = {
      'A': { en: 'Colaba & Fort (A)', hi: 'कुलाबा एवं फोर्ट (ए)', mr: 'कुलाबा व फोर्ट (ए)', bho: 'कुलाबा आ फोर्ट (ए)' },
      'B': { en: 'Dongri (B)', hi: 'डोंगरी (बी)', mr: 'डोंगरी (बी)', bho: 'डोंगरी (बी)' },
      'C': { en: 'Kalbadevi (C)', hi: 'कालबादेवी (सी)', mr: 'काळबादेवी (सी)', bho: 'कालबादेवी (सी)' },
      'D': { en: 'Malabar Hill & Grant Rd (D)', hi: 'मालाबार हिल एवं ग्रांट रोड (डी)', mr: 'मलबार हिल व ग्रँट रोड (डी)', bho: 'मालाबार हिल आ ग्रांट रोड (डी)' },
      'E': { en: 'Byculla (E)', hi: 'भायखला (ई)', mr: 'भायखळा (ई)', bho: 'भायखला (ई)' },
      'F-SOUTH': { en: 'Parel & Lalbaug (F-South)', hi: 'परेल एवं लालबाग (एफ-दक्षिण)', mr: 'परळ व लालबाग (एफ-दक्षिण)', bho: 'परेल आ लालबाग (एफ-दक्षिण)' },
      'F-NORTH': { en: 'Matunga & Sion (F-North)', hi: 'माटुंगा एवं सायन (एफ-उत्तर)', mr: 'माटुंगा व शीव (एफ-उत्तर)', bho: 'माटुंगा आ सायन (एफ-उत्तर)' },
      'G-SOUTH': { en: 'Worli & Lower Parel (G-South)', hi: 'वर्ली एवं लोअर परेल (जी-दक्षिण)', mr: 'वरळी व लोअर परळ (जी-दक्षिण)', bho: 'वर्ली आ लोअर परेल (जी-दक्षिण)' },
      'G-NORTH': { en: 'Dadar & Mahim (G-North)', hi: 'दादर एवं माहिम (जी-उत्तर)', mr: 'दादर व माहिम (जी-उत्तर)', bho: 'दादर आ माहिम (जी-उत्तर)' },
      'H-EAST': { en: 'Bandra East (H-East)', hi: 'बांद्रा पूर्व (एच-पूर्व)', mr: 'वांद्रे पूर्व (एच-पूर्व)', bho: 'बांद्रा पूर्व (एच-पूर्व)' },
      'H-WEST': { en: 'Bandra West (H-West)', hi: 'बांद्रा पश्चिम (एच-पश्चिम)', mr: 'वांद्रे पश्चिम (एच-पश्चिम)', bho: 'बांद्रा पश्चिम (एच-पश्चिम)' },
      'K-EAST': { en: 'Andheri East (K-East)', hi: 'अंधेरी पूर्व (के-पूर्व)', mr: 'अंधेरी पूर्व (के-पूर्व)', bho: 'अंधेरी पूर्व (के-पूर्व)' },
      'K-WEST': { en: 'Andheri West (K-West)', hi: 'अंधेरी पश्चिम (के-पश्चिम)', mr: 'अंधेरी पश्चिम (के-पश्चिम)', bho: 'अंधेरी पश्चिम (के-पश्चिम)' },
      'L': { en: 'Kurla (L)', hi: 'कुर्ला (एल)', mr: 'कुर्ला (एल)', bho: 'कुर्ला (एल)' },
      'M-EAST': { en: 'Govandi & Mankhurd (M-East)', hi: 'गोवंडी एवं मानखुर्द (एम-पूर्व)', mr: 'गोवंडी व मानखुर्द (एम-पूर्व)', bho: 'गोवंडी आ मानखुर्द (एम-पूर्व)' },
      'M-WEST': { en: 'Chembur (M-West)', hi: 'चेंबूर (एम-पश्चिम)', mr: 'चेंबूर (एम-पश्चिम)', bho: 'चेंबूर (एम-पश्चिम)' },
      'N': { en: 'Ghatkopar (N)', hi: 'घाटकोपर (एन)', mr: 'घाटकोपर (एन)', bho: 'घाटकोपर (एन)' },
      'P-SOUTH': { en: 'Goregaon (P-South)', hi: 'गोरेगांव (पी-दक्षिण)', mr: 'गोरेगाव (पी-दक्षिण)', bho: 'गोरेगांव (पी-दक्षिण)' },
      'P-NORTH': { en: 'Malad (P-North)', hi: 'मलाड (पी-उत्तर)', mr: 'मालाड (पी-उत्तर)', bho: 'मलाड (पी-उत्तर)' },
      'R-SOUTH': { en: 'Kandivali (R-South)', hi: 'कांदिवली (आर-दक्षिण)', mr: 'कांदिवली (आर-दक्षिण)', bho: 'कांदिवली (आर-दक्षिण)' },
      'R-CENTRAL': { en: 'Borivali (R-Central)', hi: 'बोरीवली (आर-मध्य)', mr: 'बोरिवली (आर-मध्य)', bho: 'बोरीवली (आर-मध्य)' },
      'R-NORTH': { en: 'Dahisar (R-North)', hi: 'दहिसर (आर-उत्तर)', mr: 'दहिसर (आर-उत्तर)', bho: 'दहिसर (आर-उत्तर)' },
      'S': { en: 'Bhandup & Powai (S)', hi: 'भांडुप एवं पवई (एस)', mr: 'भांडुप व पवई (एस)', bho: 'भांडुप आ पवई (एस)' },
      'T': { en: 'Mulund (T)', hi: 'मुलुंड (टी)', mr: 'मुलुंड (टी)', bho: 'मुलुंड (टी)' },
    };

    // Detect canonical ward key from either English or Devanagari input
    const normalizedForDetect = raw
      .replace(/के/g, 'K').replace(/एच/g, 'H').replace(/जी/g, 'G').replace(/एफ/g, 'F')
      .replace(/एम/g, 'M').replace(/पी/g, 'P').replace(/आर/g, 'R').replace(/एस/g, 'S')
      .replace(/पश्चिम/g, 'West').replace(/पूर्व/g, 'East').replace(/उत्तर/g, 'North')
      .replace(/दक्षिण/g, 'South').replace(/मध्य/g, 'Central');

    const compoundMatch = normalizedForDetect.match(/\b([FGHKMPR])\s*-\s*(EAST|WEST|NORTH|SOUTH|CENTRAL)\b/i);
    if (compoundMatch) {
      const code = `${compoundMatch[1].toUpperCase()}-${compoundMatch[2].toUpperCase()}`;
      if (CANONICAL_WARDS[code]?.[lang]) {
        return CANONICAL_WARDS[code][lang];
      }
    }

    const singleMatch = normalizedForDetect.match(/(?:^|\b(?:Ward|प्रभाग|वार्ड)\s+)([ABCDE L N S T])\b|\b([ABCDELNST])\s+Ward\b/i);
    if (singleMatch) {
      const letter = (singleMatch[1] || singleMatch[2] || '').trim().toUpperCase();
      if (CANONICAL_WARDS[letter]?.[lang]) {
        return CANONICAL_WARDS[letter][lang];
      }
    }

    // Direct dictionary match
    if (MUNICIPAL_WARD_DICTIONARY[raw]?.[lang]) {
      return MUNICIPAL_WARD_DICTIONARY[raw][lang];
    }

    if (lang === 'en') {
      // Never leak Devanagari in English mode
      return normalizedForDetect
        .replace(/अंधेरी/g, 'Andheri')
        .replace(/बांद्रा|वांद्रे/g, 'Bandra')
        .replace(/दादर/g, 'Dadar')
        .replace(/भांडुप/g, 'Bhandup')
        .replace(/वार्ड|प्रभाग/g, 'Ward');
    }

    // Safe full-string Indic fallback (replaces "Ward" anywhere, not just start/end)
    return raw
      .replace(/\bWard\b/gi, lang === 'mr' ? 'प्रभाग' : 'वार्ड')
      .replace(/West/gi, 'पश्चिम')
      .replace(/East/gi, 'पूर्व')
      .replace(/North/gi, 'उत्तर')
      .replace(/South/gi, 'दक्षिण')
      .replace(/Central/gi, 'मध्य')
      .replace(/Andheri/gi, 'अंधेरी')
      .replace(/Bandra/gi, lang === 'mr' ? 'वांद्रे' : 'बांद्रा')
      .replace(/Kurla/gi, 'कुर्ला')
      .replace(/Dadar/gi, 'दादर')
      .replace(/Borivali/gi, lang === 'mr' ? 'बोरिवली' : 'बोरीवली')
      .replace(/Goregaon/gi, 'गोरेगाव')
      .replace(/Malad/gi, 'मालाड')
      .replace(/Chembur/gi, 'चेंबूर')
      .replace(/Ghatkopar/gi, 'घाटकोपर')
      .replace(/Powai/gi, 'पवई')
      .replace(/Mulund/gi, 'मुलुंड')
      .replace(/Colaba/gi, 'कुलाबा')
      .replace(/Byculla/gi, lang === 'mr' ? 'भायखळा' : 'भायखला')
      .replace(/Worli/gi, 'वरळी')
      .replace(/Dharavi/gi, 'धारावी')
      .replace(/Sion/gi, lang === 'mr' ? 'शीव' : 'सायन')
      .replace(/Juhu/gi, 'जुहू')
      .replace(/Versova/gi, 'वर्सोवा')
      .replace(/Santacruz/gi, 'सांताक्रूझ')
      .replace(/Kandivali/gi, 'कांदिवली')
      .replace(/Dahisar/gi, 'दहिसर')
      .replace(/Bhandup/gi, 'भांडुप');
  }

  /**
   * Fast synchronous audit action translation
   */
  public translateAuditAction(action: string, lang: LanguageCode = this.currentLocale): string {
    if (!action) return '';
    const cleanKey = action.trim().toUpperCase();
    return AUDIT_ACTIONS[cleanKey]?.[lang] || action;
  }

  /**
   * Fast synchronous API message translation
   */
  public translateMessage(msg: string, lang: LanguageCode = this.currentLocale): string {
    if (!msg) return '';
    const clean = msg.trim();
    if (COMMON_API_MESSAGES[clean]?.[lang]) {
      return COMMON_API_MESSAGES[clean][lang];
    }
    return msg;
  }

  /**
   * Asynchronously fetch real-time translation for dynamic citizen text
   * using backend AI translation route with cache and flight deduplication.
   */
  public async translateTextAsync(
    text: string,
    targetLang: LanguageCode = this.currentLocale,
    sourceLang?: LanguageCode
  ): Promise<string> {
    if (!text || !text.trim()) return '';
    if (sourceLang && sourceLang === targetLang) return text;
    if (targetLang === 'en' && (!sourceLang || /^[\x00-\x7F]+$/.test(text))) return text;

    const cacheKey = `${text.trim().slice(0, 120)}_${targetLang}`;
    if (translationCache.has(cacheKey)) {
      return translationCache.get(cacheKey)!;
    }

    // Back off failed lookups for 5 minutes so retries never flood /api/translate
    const failedUntil = (this as any)._failedCache?.get(cacheKey) as number | undefined;
    if (failedUntil && Date.now() < failedUntil) {
      return text;
    }

    // Check flight deduplication
    if (inFlightRequests.has(cacheKey)) {
      return inFlightRequests.get(cacheKey)!;
    }

    const promise = (async () => {
      try {
        const endpoint = typeof window !== 'undefined' ? '/api/translate' : `http://localhost:${process.env.PORT || 3000}/api/translate`;
        const response = await fetch(endpoint, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Locale': targetLang,
          },
          body: JSON.stringify({
            text,
            targetLang,
            sourceLang,
          }),
        });

        if (response.ok) {
          const json = await response.json();
          if (json?.success && json.translatedText) {
            translationCache.set(cacheKey, json.translatedText);
            this.invalidateMemoization();

            // Notify subscribers that a dynamic translation has arrived
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('samadhan-content-translated', {
                  detail: { text, targetLang, translatedText: json.translatedText },
                })
              );
            }

            return json.translatedText;
          }
        }
        if (!(this as any)._failedCache) (this as any)._failedCache = new Map<string, number>();
        (this as any)._failedCache.set(cacheKey, Date.now() + 5 * 60 * 1000);
      } catch (err) {
        if (!(this as any)._failedCache) (this as any)._failedCache = new Map<string, number>();
        (this as any)._failedCache.set(cacheKey, Date.now() + 5 * 60 * 1000);
      } finally {
        inFlightRequests.delete(cacheKey);
      }
      return text;
    })();

    inFlightRequests.set(cacheKey, promise);
    return promise;
  }

  /**
   * Resets internal WeakMap memoization caches (e.g. after fresh dynamic translations)
   */
  public invalidateMemoization(): void {
    grievanceWeakMap = new WeakMap<object, Map<LanguageCode, Grievance>>();
    payloadWeakMap = new WeakMap<object, Map<LanguageCode, any>>();
  }

  /**
   * Fast memoized grievance array translator for high-frequency list views.
   * If array and target language have not changed, returns the exact cached array reference.
   * Reuses memoized individual grievance objects from WeakMap cache.
   */
  public translateGrievanceList(grievances: Grievance[], targetLang: LanguageCode = this.currentLocale): Grievance[] {
    if (!Array.isArray(grievances)) return grievances;

    // Check array-level WeakMap memoization
    const cachedMap = payloadWeakMap.get(grievances);
    if (cachedMap && cachedMap.has(targetLang)) {
      return cachedMap.get(targetLang);
    }

    const translatedList = grievances.map((item) => this.translateGrievance(item, targetLang));

    if (!cachedMap) {
      const newMap = new Map<LanguageCode, any>();
      newMap.set(targetLang, translatedList);
      payloadWeakMap.set(grievances, newMap);
      payloadWeakMap.set(translatedList, newMap);
    } else {
      cachedMap.set(targetLang, translatedList);
      payloadWeakMap.set(translatedList, cachedMap);
    }

    return translatedList;
  }

  /**
   * Translates a single Grievance object with rich localized presentation fields
   */
  public translateGrievance(grievance: Grievance, targetLang: LanguageCode = this.currentLocale): Grievance {
    if (!grievance || typeof grievance !== 'object') return grievance;

    // Fast WeakMap lookup
    const langMap = grievanceWeakMap.get(grievance);
    if (langMap && langMap.has(targetLang)) {
      return langMap.get(targetLang)!;
    }

    // 1. Determine optimal localized complaint text (canonical English -> viewer's preferred language)
    let localizedText = grievance.originalText || '';

    if (grievance.translations?.[targetLang]?.text) {
      // Pre-calculated translation is available
      localizedText = grievance.translations[targetLang]!.text;
    } else if (targetLang === grievance.detectedLanguage && grievance.originalText) {
      // Target matches submission language
      localizedText = grievance.originalText;
    } else if (targetLang === 'en' && grievance.englishTranslation) {
      // Target is English and canonical English translation is available
      localizedText = grievance.englishTranslation;
    } else if ((grievance as any).displayLang === targetLang && grievance.displayText) {
      // Server already projected displayText for this target language
      localizedText = grievance.displayText;
    } else {
      // Check civic dictionary for instant zero-latency translation
      const canonicalSource = grievance.englishTranslation || grievance.originalText || '';
      const dictMatch = this.translateMessage(canonicalSource, targetLang);
      if (dictMatch && dictMatch !== canonicalSource) {
        localizedText = dictMatch;
      } else {
        // Check cache using the exact same canonical source key
        const cacheKey = `${canonicalSource.trim().slice(0, 120)}_${targetLang}`;
        if (translationCache.has(cacheKey)) {
          localizedText = translationCache.get(cacheKey)!;
        } else if (canonicalSource) {
          // Trigger background translation from canonical English (or original) for next render cycle
          this.translateTextAsync(
            canonicalSource,
            targetLang,
            grievance.englishTranslation ? 'en' : grievance.detectedLanguage
          );
          localizedText = canonicalSource;
        }
      }
    }

    // 2. Determine localized resolution notes if present
    let localizedResolutionNotes = grievance.resolutionNotes;
    if (grievance.resolutionNotes) {
      if (grievance.translations?.[targetLang]?.resolutionNotes) {
        localizedResolutionNotes = grievance.translations[targetLang]!.resolutionNotes;
      } else {
        const cacheKey = `${grievance.resolutionNotes.trim().slice(0, 120)}_${targetLang}`;
        if (translationCache.has(cacheKey)) {
          localizedResolutionNotes = translationCache.get(cacheKey);
        }
      }
    }

    // 3. Localize audit trail entries
    let localizedAuditTrail: AuditEntry[] | undefined = grievance.auditTrail;
    if (Array.isArray(grievance.auditTrail)) {
      localizedAuditTrail = grievance.auditTrail.map((entry) => ({
        ...entry,
        action: this.translateAuditAction(entry.action, targetLang),
      }));
    }

    // 4. Return grievance enriched with display fields
    const translated: Grievance = {
      ...grievance,
      displayText: localizedText,
      displayLang: targetLang as any,
      displayCategory: this.translateCategory(grievance.category, targetLang),
      displayStatus: this.translateStatus(grievance.status, targetLang),
      displayDepartment: this.translateDepartment(grievance.assignedDepartment, targetLang),
      displayUrgency: this.translateUrgency(grievance.urgency, targetLang),
      displayWard: this.translateWard(grievance.location?.ward || grievance.wardJurisdiction || '', targetLang),
      displayResolutionNotes: localizedResolutionNotes,
      auditTrail: localizedAuditTrail,
    };

    // Cache translated version in WeakMap
    if (!langMap) {
      const newMap = new Map<LanguageCode, Grievance>();
      newMap.set(targetLang, translated);
      grievanceWeakMap.set(grievance, newMap);
      grievanceWeakMap.set(translated, newMap);
    } else {
      langMap.set(targetLang, translated);
      grievanceWeakMap.set(translated, langMap);
    }

    return translated;
  }

  /**
   * Deep recursive traversal engine that automatically detects and translates
   * content strings in arbitrary API payloads (objects, arrays, strings).
   */
  public translatePayload<T = any>(payload: T, targetLang: LanguageCode = this.currentLocale): T {
    if (payload === null || payload === undefined) {
      return payload;
    }

    // Primitives
    if (typeof payload !== 'object') {
      if (typeof payload === 'string') {
        return this.translateMessage(payload, targetLang) as unknown as T;
      }
      return payload;
    }

    // Check payload-level WeakMap memoization
    const cachedMap = payloadWeakMap.get(payload as unknown as object);
    if (cachedMap && cachedMap.has(targetLang)) {
      return cachedMap.get(targetLang);
    }

    let result: any;

    // Arrays
    if (Array.isArray(payload)) {
      result = payload.map((item) => this.translatePayload(item, targetLang));
    } else {
      const obj = payload as Record<string, any>;

      // Detect Grievance entity by key signature
      if (obj.trackingCode && (obj.originalText !== undefined || obj.category !== undefined || obj.status !== undefined)) {
        result = this.translateGrievance(obj as Grievance, targetLang);
      } else {
        // General JSON object with standard API response properties
        const translatedObj: Record<string, any> = {};

        for (const key of Object.keys(obj)) {
          const val = obj[key];

          // Do not translate technical identifiers, timestamps, hashes, or security tokens
          if (
            ['id', '_id', 'token', 'csrfToken', 'passwordHash', 'passwordPlain', 'createdAt', 'updatedAt', 'timestamp', 'trackingCode', 'email', 'contactEmail', 'pincode', 'coordinates', 'dataUrl', 'url'].includes(key)
          ) {
            translatedObj[key] = val;
            continue;
          }

          // Specific known civic field transformations
          if (key === 'category' && typeof val === 'string') {
            translatedObj[key] = val;
            translatedObj['displayCategory'] = this.translateCategory(val, targetLang);
          } else if (key === 'status' && typeof val === 'string') {
            translatedObj[key] = val;
            translatedObj['displayStatus'] = this.translateStatus(val, targetLang);
          } else if ((key === 'assignedDepartment' || key === 'department') && typeof val === 'string') {
            translatedObj[key] = val;
            translatedObj['displayDepartment'] = this.translateDepartment(val, targetLang);
          } else if (key === 'urgency' && typeof val === 'string') {
            translatedObj[key] = val;
            translatedObj['displayUrgency'] = this.translateUrgency(val, targetLang);
          } else if (key === 'ward' && typeof val === 'string') {
            translatedObj[key] = val;
            translatedObj['displayWard'] = this.translateWard(val, targetLang);
          } else if ((key === 'message' || key === 'error') && typeof val === 'string') {
            translatedObj[key] = this.translateMessage(val, targetLang);
          } else if (typeof val === 'object' && val !== null) {
            translatedObj[key] = this.translatePayload(val, targetLang);
          } else {
            translatedObj[key] = val;
          }
        }
        result = translatedObj;
      }
    }

    if (result && typeof result === 'object') {
      if (!cachedMap) {
        const newMap = new Map<LanguageCode, any>();
        newMap.set(targetLang, result);
        payloadWeakMap.set(payload as unknown as object, newMap);
        payloadWeakMap.set(result, newMap);
      } else {
        cachedMap.set(targetLang, result);
        payloadWeakMap.set(result, cachedMap);
      }
    }

    return result as T;
  }
}

// Global Singleton Instance
export const apiContentTranslator = new ApiContentTranslator();
