import { safeResponseJson } from '../lib/csrf';

export interface PincodeLookupResult {
  locality: string;
  municipalWard: string;
  district: string;
  state: string;
  success: boolean;
  source: 'LOCAL_DB' | 'POSTAL_API' | 'FALLBACK';
}

export const BMC_DEPARTMENTS = [
  'Solid Waste Management (SWM)',
  'Roads & Potholes Engineering',
  'Water Supply & Sewerage (Hydraulic)',
  'Storm Water Drains (SWD)',
  'Public Health & Sanitation',
  'Pest Control & Vector Diseases',
  'Building & Factory (Encroachments)',
  'Gardens & Recreation Trees',
  'Street Lighting & Electrical',
  'Public Transport & Traffic Infrastructure',
];

export const MUNICIPAL_WARDS = [
  'Ward A (Colaba, Fort, Churchgate)',
  'Ward B (Dongri, Mohammad Ali Road)',
  'Ward C (Kalbadevi, Bhuleshwar, Charni Road)',
  'Ward D (Grant Road, Malabar Hill, Tardeo)',
  'Ward E (Byculla, Mazgaon, Mumbai Central)',
  'Ward F-South (Parel, Lalbaug, Sewri)',
  'Ward F-North (Matunga, Sion, Wadala)',
  'Ward G-South (Worli, Prabhadevi, Lower Parel)',
  'Ward G-North (Dadar, Dharavi, Mahim)',
  'Ward H-East (Bandra East, BKC, Santacruz East)',
  'Ward H-West (Bandra West, Khar, Santacruz West)',
  'Ward K-East (Andheri East, Vile Parle East, Jogeshwari East)',
  'Ward K-West (Andheri West, Vile Parle West, Juhu, Versova)',
  'Ward L (Kurla, Chandivali, Sakinaka)',
  'Ward M-East (Govandi, Mankhurd, Shivaji Nagar)',
  'Ward M-West (Chembur, Tilak Nagar)',
  'Ward N (Ghatkopar, Vidyavihar)',
  'Ward P-South (Goregaon West & East)',
  'Ward P-North (Malad West & East, Dindoshi)',
  'Ward R-South (Kandivali West & East, Charkop)',
  'Ward R-Central (Borivali West & East, IC Colony)',
  'Ward R-North (Dahisar West & East)',
  'Ward S (Bhandup, Kanjurmarg, Powai)',
  'Ward T (Mulund West & East)',
  'Thane Municipal Corporation Zone',
  'Navi Mumbai Municipal Corporation Zone',
  'Pune Municipal Corporation Zone',
  'Other / Regional Municipal Body',
];

// Offline pincode dictionary for fast offline auto-detection
const PINCODE_MAP: Record<string, { locality: string; municipalWard: string; district: string; state: string }> = {
  // Mumbai City Wards (A to G-North)
  '400001': { locality: 'Colaba / Fort / Churchgate', municipalWard: 'Ward A (Colaba, Fort, Churchgate)', district: 'Mumbai City', state: 'Maharashtra' },
  '400002': { locality: 'Kalbadevi / Charni Road', municipalWard: 'Ward C (Kalbadevi, Bhuleshwar, Charni Road)', district: 'Mumbai City', state: 'Maharashtra' },
  '400003': { locality: 'Dongri / Mandvi / Bhendi Bazaar', municipalWard: 'Ward B (Dongri, Mohammad Ali Road)', district: 'Mumbai City', state: 'Maharashtra' },
  '400004': { locality: 'Charni Road / Girgaon / Opera House', municipalWard: 'Ward C (Kalbadevi, Bhuleshwar, Charni Road)', district: 'Mumbai City', state: 'Maharashtra' },
  '400005': { locality: 'Colaba / World Trade Centre / Cuffe Parade', municipalWard: 'Ward A (Colaba, Fort, Churchgate)', district: 'Mumbai City', state: 'Maharashtra' },
  '400006': { locality: 'Malabar Hill / Walkeshwar / Hanging Gardens', municipalWard: 'Ward D (Grant Road, Malabar Hill, Tardeo)', district: 'Mumbai City', state: 'Maharashtra' },
  '400007': { locality: 'Grant Road / Tardeo / Nana Chowk', municipalWard: 'Ward D (Grant Road, Malabar Hill, Tardeo)', district: 'Mumbai City', state: 'Maharashtra' },
  '400008': { locality: 'Mumbai Central / Byculla / Nagpada', municipalWard: 'Ward E (Byculla, Mazgaon, Mumbai Central)', district: 'Mumbai City', state: 'Maharashtra' },
  '400009': { locality: 'Mohammad Ali Road / Chinchbunder', municipalWard: 'Ward B (Dongri, Mohammad Ali Road)', district: 'Mumbai City', state: 'Maharashtra' },
  '400010': { locality: 'Mazgaon / Dockyard Road / Wadi Bunder', municipalWard: 'Ward E (Byculla, Mazgaon, Mumbai Central)', district: 'Mumbai City', state: 'Maharashtra' },
  '400011': { locality: 'Jacob Circle / Mahalaxmi / Agripada', municipalWard: 'Ward E (Byculla, Mazgaon, Mumbai Central)', district: 'Mumbai City', state: 'Maharashtra' },
  '400012': { locality: 'Parel / Lalbaug / KEM Hospital', municipalWard: 'Ward F-South (Parel, Lalbaug, Sewri)', district: 'Mumbai City', state: 'Maharashtra' },
  '400013': { locality: 'Lower Parel / Delisle Road / Phoenix Mills', municipalWard: 'Ward G-South (Worli, Prabhadevi, Lower Parel)', district: 'Mumbai City', state: 'Maharashtra' },
  '400014': { locality: 'Dadar East / Naigaon / Hindu Colony', municipalWard: 'Ward F-North (Matunga, Sion, Wadala)', district: 'Mumbai City', state: 'Maharashtra' },
  '400015': { locality: 'Sewri / Reay Road / Cotton Green', municipalWard: 'Ward F-South (Parel, Lalbaug, Sewri)', district: 'Mumbai City', state: 'Maharashtra' },
  '400016': { locality: 'Mahim / Shivaji Park West / Cadel Road', municipalWard: 'Ward G-North (Dadar, Dharavi, Mahim)', district: 'Mumbai City', state: 'Maharashtra' },
  '400017': { locality: 'Dharavi / Sion West / Labor Camp', municipalWard: 'Ward G-North (Dadar, Dharavi, Mahim)', district: 'Mumbai City', state: 'Maharashtra' },
  '400018': { locality: 'Worli / Prabhadevi / Worli Sea Face', municipalWard: 'Ward G-South (Worli, Prabhadevi, Lower Parel)', district: 'Mumbai City', state: 'Maharashtra' },
  '400019': { locality: 'Matunga East / Maheshwari Udyan', municipalWard: 'Ward F-North (Matunga, Sion, Wadala)', district: 'Mumbai City', state: 'Maharashtra' },
  '400020': { locality: 'Churchgate / Marine Drive / Nariman Point', municipalWard: 'Ward A (Colaba, Fort, Churchgate)', district: 'Mumbai City', state: 'Maharashtra' },
  '400021': { locality: 'Nariman Point / Express Towers', municipalWard: 'Ward A (Colaba, Fort, Churchgate)', district: 'Mumbai City', state: 'Maharashtra' },
  '400022': { locality: 'Sion East / Chunabhatti / GTB Nagar', municipalWard: 'Ward F-North (Matunga, Sion, Wadala)', district: 'Mumbai City', state: 'Maharashtra' },
  '400025': { locality: 'Prabhadevi / Siddhivinayak Temple', municipalWard: 'Ward G-South (Worli, Prabhadevi, Lower Parel)', district: 'Mumbai City', state: 'Maharashtra' },
  '400026': { locality: 'Cumbala Hill / Breach Candy', municipalWard: 'Ward D (Grant Road, Malabar Hill, Tardeo)', district: 'Mumbai City', state: 'Maharashtra' },
  '400028': { locality: 'Dadar West / Portuguese Church', municipalWard: 'Ward G-North (Dadar, Dharavi, Mahim)', district: 'Mumbai City', state: 'Maharashtra' },
  '400031': { locality: 'Wadala West / Katrak Road / Five Gardens', municipalWard: 'Ward F-North (Matunga, Sion, Wadala)', district: 'Mumbai City', state: 'Maharashtra' },
  '400033': { locality: 'Cotton Green / Kalachowki', municipalWard: 'Ward F-South (Parel, Lalbaug, Sewri)', district: 'Mumbai City', state: 'Maharashtra' },
  '400037': { locality: 'Wadala East / Antop Hill / CGHS Complex', municipalWard: 'Ward F-North (Matunga, Sion, Wadala)', district: 'Mumbai City', state: 'Maharashtra' },

  // Suburban Wards (H to T Wards)
  '400050': { locality: 'Bandra West / Pali Hill / Turner Road', municipalWard: 'Ward H-West (Bandra West, Khar, Santacruz West)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400051': { locality: 'Bandra East / BKC / Kalanagar', municipalWard: 'Ward H-East (Bandra East, BKC, Santacruz East)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400052': { locality: 'Khar West / Linking Road / Carter Road', municipalWard: 'Ward H-West (Bandra West, Khar, Santacruz West)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400053': { locality: 'Andheri West / Lokhandwala / Versova', municipalWard: 'Ward K-West (Andheri West, Vile Parle West, Juhu, Versova)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400054': { locality: 'Santacruz West / Juhu Tara Road', municipalWard: 'Ward H-West (Bandra West, Khar, Santacruz West)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400055': { locality: 'Santacruz East / Vakola / Prabhat Colony', municipalWard: 'Ward H-East (Bandra East, BKC, Santacruz East)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400056': { locality: 'Vile Parle West / Juhu Scheme / NMIMS', municipalWard: 'Ward K-West (Andheri West, Vile Parle West, Juhu, Versova)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400057': { locality: 'Vile Parle East / Hanuman Road / Parleshwar', municipalWard: 'Ward K-East (Andheri East, Vile Parle East, Jogeshwari East)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400058': { locality: 'Andheri West / S.V. Road / Gilbert Hill', municipalWard: 'Ward K-West (Andheri West, Vile Parle West, Juhu, Versova)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400059': { locality: 'Andheri East / JB Nagar / Marol / Airport Road', municipalWard: 'Ward K-East (Andheri East, Vile Parle East, Jogeshwari East)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400060': { locality: 'Jogeshwari East / Caves Road / Majas', municipalWard: 'Ward K-East (Andheri East, Vile Parle East, Jogeshwari East)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400061': { locality: 'Madh Island / Erangal', municipalWard: 'Ward P-North (Malad West & East, Dindoshi)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400062': { locality: 'Goregaon West / SV Road / Jawahar Nagar', municipalWard: 'Ward P-South (Goregaon West & East)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400063': { locality: 'Goregaon East / Aarey Colony / Hub Town', municipalWard: 'Ward P-South (Goregaon West & East)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400064': { locality: 'Malad West / Orlem / Evershine Nagar', municipalWard: 'Ward P-North (Malad West & East, Dindoshi)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400065': { locality: 'Aarey Milk Colony / Goregaon East', municipalWard: 'Ward P-South (Goregaon West & East)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400066': { locality: 'Borivali East / Magathane / National Park', municipalWard: 'Ward R-Central (Borivali West & East, IC Colony)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400067': { locality: 'Kandivali West / Charkop / Hindustan Naka', municipalWard: 'Ward R-South (Kandivali West & East, Charkop)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400068': { locality: 'Dahisar East / CS Complex / Rawalpada', municipalWard: 'Ward R-North (Dahisar West & East)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400069': { locality: 'Andheri East / Chakala / MIDC / SEEPZ', municipalWard: 'Ward K-East (Andheri East, Vile Parle East, Jogeshwari East)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400070': { locality: 'Kurla West / Sakinaka / LBS Marg', municipalWard: 'Ward L (Kurla, Chandivali, Sakinaka)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400071': { locality: 'Chembur / Diamond Garden / Sindhi Society', municipalWard: 'Ward M-West (Chembur, Tilak Nagar)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400072': { locality: 'Chandivali / Saki Naka / Powai Lake', municipalWard: 'Ward L (Kurla, Chandivali, Sakinaka)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400074': { locality: 'Chembur East / Mahul / Trombay', municipalWard: 'Ward M-West (Chembur, Tilak Nagar)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400075': { locality: 'Pant Nagar / Ghatkopar East', municipalWard: 'Ward N (Ghatkopar, Vidyavihar)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400076': { locality: 'Powai / IIT Bombay / Hiranandani', municipalWard: 'Ward S (Bhandup, Kanjurmarg, Powai)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400077': { locality: 'Ghatkopar East / Garodia Nagar', municipalWard: 'Ward N (Ghatkopar, Vidyavihar)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400078': { locality: 'Bhandup West / LBS Marg / Dreams Mall', municipalWard: 'Ward S (Bhandup, Kanjurmarg, Powai)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400079': { locality: 'Vikhroli East / Kannamwar Nagar', municipalWard: 'Ward S (Bhandup, Kanjurmarg, Powai)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400080': { locality: 'Mulund West / Zaver Road / LBS Marg', municipalWard: 'Ward T (Mulund West & East)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400081': { locality: 'Mulund East / Navghar / MHADA', municipalWard: 'Ward T (Mulund West & East)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400082': { locality: 'Mulund West / Cypress / BR Road', municipalWard: 'Ward T (Mulund West & East)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400083': { locality: 'Vikhroli West / Surya Nagar', municipalWard: 'Ward S (Bhandup, Kanjurmarg, Powai)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400084': { locality: 'Govandi / Deonar / Abattoir Area', municipalWard: 'Ward M-East (Govandi, Mankhurd, Shivaji Nagar)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400085': { locality: 'Mankhurd / Anushakti Nagar / BARC', municipalWard: 'Ward M-East (Govandi, Mankhurd, Shivaji Nagar)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400086': { locality: 'Ghatkopar West / Asalpha / Sarvodaya Nagar', municipalWard: 'Ward N (Ghatkopar, Vidyavihar)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400087': { locality: 'Kanjurmarg East / Bhandup East', municipalWard: 'Ward S (Bhandup, Kanjurmarg, Powai)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400088': { locality: 'Govandi West / Shivaji Nagar', municipalWard: 'Ward M-East (Govandi, Mankhurd, Shivaji Nagar)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400089': { locality: 'Tilak Nagar / Chembur West', municipalWard: 'Ward M-West (Chembur, Tilak Nagar)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400092': { locality: 'Borivali West / IC Colony / Shimpoli', municipalWard: 'Ward R-Central (Borivali West & East, IC Colony)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400093': { locality: 'Chakala / MIDC Cross Road', municipalWard: 'Ward K-East (Andheri East, Vile Parle East, Jogeshwari East)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400097': { locality: 'Malad East / Dindoshi / Gokuldham', municipalWard: 'Ward P-North (Malad West & East, Dindoshi)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400098': { locality: 'Kalina / Santacruz East / Mumbai University', municipalWard: 'Ward H-East (Bandra East, BKC, Santacruz East)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400099': { locality: 'Sahar / Mumbai International Airport T2', municipalWard: 'Ward K-East (Andheri East, Vile Parle East, Jogeshwari East)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400101': { locality: 'Kandivali East / Thakur Village / Lokhandwala', municipalWard: 'Ward R-South (Kandivali West & East, Charkop)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400102': { locality: 'Jogeshwari West / Oshiwara / SV Road', municipalWard: 'Ward K-West (Andheri West, Vile Parle West, Juhu, Versova)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400103': { locality: 'Borivali West / Gorai / Babhai Naka', municipalWard: 'Ward R-Central (Borivali West & East, IC Colony)', district: 'Mumbai Suburban', state: 'Maharashtra' },
  '400104': { locality: 'Goregaon West / Bangur Nagar / Link Road', municipalWard: 'Ward P-South (Goregaon West & East)', district: 'Mumbai Suburban', state: 'Maharashtra' },

  // Extended MMR & Regionals
  '400601': { locality: 'Thane West / Station Road / Naupada', municipalWard: 'Thane Municipal Corporation Zone', district: 'Thane', state: 'Maharashtra' },
  '400602': { locality: 'Thane West / Panchpakhadi / Charai', municipalWard: 'Thane Municipal Corporation Zone', district: 'Thane', state: 'Maharashtra' },
  '400607': { locality: 'Thane West / Ghodbunder Road / Kasarvadavali', municipalWard: 'Thane Municipal Corporation Zone', district: 'Thane', state: 'Maharashtra' },
  '400703': { locality: 'Vashi / Sector 17 / APMC Market', municipalWard: 'Navi Mumbai Municipal Corporation Zone', district: 'Thane', state: 'Maharashtra' },
  '400706': { locality: 'Nerul / Sector 21 / LP Junction', municipalWard: 'Navi Mumbai Municipal Corporation Zone', district: 'Thane', state: 'Maharashtra' },
  '411001': { locality: 'Pune Camp / Station Road', municipalWard: 'Pune Municipal Corporation Zone', district: 'Pune', state: 'Maharashtra' },
  '110001': { locality: 'Connaught Place / Janpath / Central Secretariat', municipalWard: 'Other / Regional Municipal Body', district: 'New Delhi', state: 'Delhi' },
  '560001': { locality: 'MG Road / Infantry Road / Vidhana Soudha', municipalWard: 'Other / Regional Municipal Body', district: 'Bengaluru Urban', state: 'Karnataka' },
};

export async function lookupPincode(pincode: string): Promise<PincodeLookupResult> {
  const cleanPin = pincode.trim().replace(/\D/g, '');

  if (cleanPin.length !== 6) {
    return {
      locality: '',
      municipalWard: 'Ward K-West (Andheri West, Vile Parle West, Juhu, Versova)',
      district: '',
      state: '',
      success: false,
      source: 'FALLBACK',
    };
  }

  // Check fast local dictionary
  if (PINCODE_MAP[cleanPin]) {
    const entry = PINCODE_MAP[cleanPin];
    return {
      locality: entry.locality,
      municipalWard: entry.municipalWard,
      district: entry.district,
      state: entry.state,
      success: true,
      source: 'LOCAL_DB',
    };
  }

  // Attempt live Postal API lookup
  try {
    const response = await fetch(`https://api.postalpincode.in/pincode/${cleanPin}`);
    if (response.ok) {
      const data = await safeResponseJson(response);
      if (Array.isArray(data) && data[0]?.Status === 'Success' && data[0]?.PostOffice?.length > 0) {
        const po = data[0].PostOffice[0];
        const localityName = po.Name || po.Block || 'Locality Area';
        const districtName = po.District || 'District Area';
        const stateName = po.State || 'Maharashtra';

        // Infer ward based on district/pincode prefix
        let ward = 'Other / Regional Municipal Body';
        if (cleanPin.startsWith('400')) {
          if (districtName.toLowerCase().includes('suburban')) {
            ward = 'Ward K-West (Andheri West, Vile Parle West, Juhu, Versova)';
          } else {
            ward = 'Ward G-South (Worli, Prabhadevi, Lower Parel)';
          }
        } else if (cleanPin.startsWith('401') || cleanPin.startsWith('4006')) {
          ward = 'Thane Municipal Corporation Zone';
        } else if (cleanPin.startsWith('411')) {
          ward = 'Pune Municipal Corporation Zone';
        }

        return {
          locality: `${localityName} (PO)`,
          municipalWard: ward,
          district: districtName,
          state: stateName,
          success: true,
          source: 'POSTAL_API',
        };
      }
    }
  } catch (err) {
    console.warn('Pincode Postal API lookup failed, using fallback:', err);
  }

  // Default intelligent fallback based on PIN prefix
  let defaultState = 'Maharashtra';
  let defaultDistrict = 'Mumbai Suburban';
  let defaultLocality = 'Municipal Ward Area';
  let defaultWard = 'Ward K-West (Andheri West, Vile Parle West, Juhu, Versova)';

  if (cleanPin.startsWith('400')) {
    defaultDistrict = 'Mumbai Suburban';
    defaultLocality = 'Mumbai Metropolitan Area';
    defaultWard = 'Ward K-West (Andheri West, Vile Parle West, Juhu, Versova)';
  } else if (cleanPin.startsWith('110')) {
    defaultState = 'Delhi';
    defaultDistrict = 'New Delhi';
    defaultLocality = 'National Capital Region';
    defaultWard = 'Other / Regional Municipal Body';
  } else if (cleanPin.startsWith('560')) {
    defaultState = 'Karnataka';
    defaultDistrict = 'Bengaluru Urban';
    defaultLocality = 'Bengaluru Zone';
    defaultWard = 'Other / Regional Municipal Body';
  }

  return {
    locality: defaultLocality,
    municipalWard: defaultWard,
    district: defaultDistrict,
    state: defaultState,
    success: true,
    source: 'FALLBACK',
  };
}
