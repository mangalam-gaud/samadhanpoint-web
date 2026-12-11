export interface WardCentroid {
  ward: string;
  shortName: string;
  pincode: string;
  locality: string;
  lat: number;
  lng: number;
}

/**
 * Canonical GPS centroids for all 24 Mumbai Municipal Corporation (BMC) administrative wards.
 * Used for instant nearest-ward matching, minimap panning, and offline reverse-geocoding fallback.
 */
export const MUMBAI_WARD_CENTROIDS: WardCentroid[] = [
  { ward: 'Ward A (Colaba, Fort, Churchgate)', shortName: 'Colaba / Fort', pincode: '400001', locality: 'Colaba, Fort', lat: 18.9281, lng: 72.8321 },
  { ward: 'Ward B (Dongri, Mohammad Ali Road)', shortName: 'Dongri', pincode: '400009', locality: 'Dongri, Sandhurst Road', lat: 18.9574, lng: 72.8364 },
  { ward: 'Ward C (Kalbadevi, Bhuleshwar, Charni Road)', shortName: 'Kalbadevi', pincode: '400002', locality: 'Kalbadevi, Marine Lines', lat: 18.9499, lng: 72.8271 },
  { ward: 'Ward D (Grant Road, Malabar Hill, Tardeo)', shortName: 'Grant Road / Malabar Hill', pincode: '400007', locality: 'Grant Road, Malabar Hill', lat: 18.9633, lng: 72.8112 },
  { ward: 'Ward E (Byculla, Mazgaon, Mumbai Central)', shortName: 'Byculla / Mazgaon', pincode: '400008', locality: 'Byculla, Mumbai Central', lat: 18.9752, lng: 72.8331 },
  { ward: 'Ward F-South (Parel, Lalbaug, Sewri)', shortName: 'Parel / Lalbaug', pincode: '400012', locality: 'Parel, Lalbaug', lat: 19.0008, lng: 72.8422 },
  { ward: 'Ward F-North (Matunga, Sion, Wadala)', shortName: 'Matunga / Sion', pincode: '400019', locality: 'Matunga, Sion, Wadala', lat: 19.0292, lng: 72.8576 },
  { ward: 'Ward G-South (Worli, Prabhadevi, Lower Parel)', shortName: 'Worli / Lower Parel', pincode: '400018', locality: 'Worli, Prabhadevi', lat: 19.0061, lng: 72.8226 },
  { ward: 'Ward G-North (Dadar, Dharavi, Mahim)', shortName: 'Dadar / Mahim', pincode: '400028', locality: 'Dadar, Mahim', lat: 19.0279, lng: 72.8414 },
  { ward: 'Ward H-East (Bandra East, BKC, Santacruz East)', shortName: 'Bandra East / BKC', pincode: '400051', locality: 'Bandra East, BKC', lat: 19.0659, lng: 72.8606 },
  { ward: 'Ward H-West (Bandra West, Khar, Santacruz West)', shortName: 'Bandra West / Khar', pincode: '400050', locality: 'Bandra West, Khar', lat: 19.0607, lng: 72.8295 },
  { ward: 'Ward K-East (Andheri East, Vile Parle East, Jogeshwari East)', shortName: 'Andheri East', pincode: '400069', locality: 'Andheri East, Vile Parle East', lat: 19.1157, lng: 72.8689 },
  { ward: 'Ward K-West (Andheri West, Vile Parle West, Juhu, Versova)', shortName: 'Andheri West / Juhu', pincode: '400058', locality: 'Andheri West, Juhu', lat: 19.1243, lng: 72.8331 },
  { ward: 'Ward L (Kurla, Chandivali, Sakinaka)', shortName: 'Kurla / Sakinaka', pincode: '400070', locality: 'Kurla, Sakinaka', lat: 19.0825, lng: 72.8856 },
  { ward: 'Ward M-East (Govandi, Mankhurd, Shivaji Nagar)', shortName: 'Govandi / Mankhurd', pincode: '400088', locality: 'Govandi, Mankhurd', lat: 19.0558, lng: 72.9225 },
  { ward: 'Ward M-West (Chembur, Tilak Nagar)', shortName: 'Chembur', pincode: '400071', locality: 'Chembur, Tilak Nagar', lat: 19.0568, lng: 72.8992 },
  { ward: 'Ward N (Ghatkopar, Vidyavihar)', shortName: 'Ghatkopar', pincode: '400077', locality: 'Ghatkopar, Vidyavihar', lat: 19.0860, lng: 72.9081 },
  { ward: 'Ward P-South (Goregaon West & East)', shortName: 'Goregaon', pincode: '400062', locality: 'Goregaon', lat: 19.1646, lng: 72.8493 },
  { ward: 'Ward P-North (Malad West & East, Dindoshi)', shortName: 'Malad', pincode: '400064', locality: 'Malad', lat: 19.1864, lng: 72.8484 },
  { ward: 'Ward R-South (Kandivali West & East, Charkop)', shortName: 'Kandivali', pincode: '400067', locality: 'Kandivali', lat: 19.2056, lng: 72.8465 },
  { ward: 'Ward R-Central (Borivali West & East, IC Colony)', shortName: 'Borivali', pincode: '400092', locality: 'Borivali', lat: 19.2288, lng: 72.8541 },
  { ward: 'Ward R-North (Dahisar West & East)', shortName: 'Dahisar', pincode: '400068', locality: 'Dahisar', lat: 19.2502, lng: 72.8593 },
  { ward: 'Ward S (Bhandup, Kanjurmarg, Powai)', shortName: 'Powai / Bhandup', pincode: '400076', locality: 'Powai, Bhandup', lat: 19.1334, lng: 72.9277 },
  { ward: 'Ward T (Mulund West & East)', shortName: 'Mulund', pincode: '400080', locality: 'Mulund', lat: 19.1726, lng: 72.9565 },
];

export const MUMBAI_DEFAULT_CENTER: [number, number] = [19.076, 72.8777];

function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestMumbaiWard(lat: number, lng: number): WardCentroid {
  let best = MUMBAI_WARD_CENTROIDS[12]; // K-West default
  let minDist = Infinity;
  for (const w of MUMBAI_WARD_CENTROIDS) {
    const d = haversineDistanceKm(lat, lng, w.lat, w.lng);
    if (d < minDist) {
      minDist = d;
      best = w;
    }
  }
  return best;
}

export function findCoordinatesForWard(wardStr: string): [number, number] | null {
  if (!wardStr) return null;
  const lower = wardStr.toLowerCase();
  const exact = MUMBAI_WARD_CENTROIDS.find(
    (w) =>
      w.ward.toLowerCase() === lower ||
      lower.includes(w.shortName.toLowerCase().split(' / ')[0]) ||
      lower.includes(w.ward.split('(')[0].trim().toLowerCase())
  );
  return exact ? [exact.lat, exact.lng] : null;
}

export function searchMumbaiLocationsLocal(query: string): WardCentroid[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return MUMBAI_WARD_CENTROIDS.filter(
    (w) =>
      w.ward.toLowerCase().includes(q) ||
      w.shortName.toLowerCase().includes(q) ||
      w.locality.toLowerCase().includes(q) ||
      w.pincode.includes(q)
  ).slice(0, 6);
}
