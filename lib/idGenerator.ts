/**
 * Deterministic, Format-Preserving Hierarchical ID Generator Service
 * Generates audit-compliant, structured municipal codes: e.g. 'WARD-YYYY-MM-XXXX'
 * Encodes ward jurisdiction, date hierarchy, and sequence across relational database entities.
 */

// Normalized 24 BMC Administrative Wards mapping
export const WARD_CODE_MAP: Record<string, { code: string; fullName: string; zone: number }> = {
  'A': { code: 'A', fullName: 'Ward A (Colaba/Fort)', zone: 1 },
  'B': { code: 'B', fullName: 'Ward B (Sandhurst Road)', zone: 1 },
  'C': { code: 'C', fullName: 'Ward C (Marine Lines)', zone: 1 },
  'D': { code: 'D', fullName: 'Ward D (Grant Road/Malabar Hill)', zone: 1 },
  'E': { code: 'E', fullName: 'Ward E (Byculla)', zone: 1 },
  'F-NORTH': { code: 'FN', fullName: 'Ward F-North (Matunga)', zone: 2 },
  'FN': { code: 'FN', fullName: 'Ward F-North (Matunga)', zone: 2 },
  'F-SOUTH': { code: 'FS', fullName: 'Ward F-South (Parel)', zone: 2 },
  'FS': { code: 'FS', fullName: 'Ward F-South (Parel)', zone: 2 },
  'G-NORTH': { code: 'GN', fullName: 'Ward G-North (Dadar)', zone: 2 },
  'GN': { code: 'GN', fullName: 'Ward G-North (Dadar)', zone: 2 },
  'G-SOUTH': { code: 'GS', fullName: 'Ward G-South (Worli)', zone: 2 },
  'GS': { code: 'GS', fullName: 'Ward G-South (Worli)', zone: 2 },
  'H-EAST': { code: 'HE', fullName: 'Ward H-East (Santacruz East)', zone: 3 },
  'HE': { code: 'HE', fullName: 'Ward H-East (Santacruz East)', zone: 3 },
  'H-WEST': { code: 'HW', fullName: 'Ward H-West (Bandra West)', zone: 3 },
  'HW': { code: 'HW', fullName: 'Ward H-West (Bandra West)', zone: 3 },
  'K-EAST': { code: 'KE', fullName: 'Ward K-East (Andheri East)', zone: 3 },
  'KE': { code: 'KE', fullName: 'Ward K-East (Andheri East)', zone: 3 },
  'K-WEST': { code: 'KW', fullName: 'Ward K-West (Andheri West)', zone: 4 },
  'KW': { code: 'KW', fullName: 'Ward K-West (Andheri West)', zone: 4 },
  'L': { code: 'L', fullName: 'Ward L (Kurla)', zone: 5 },
  'M-EAST': { code: 'ME', fullName: 'Ward M-East (Govandi/Chembur)', zone: 5 },
  'ME': { code: 'ME', fullName: 'Ward M-East (Govandi/Chembur)', zone: 5 },
  'M-WEST': { code: 'MW', fullName: 'Ward M-West (Chembur West)', zone: 5 },
  'MW': { code: 'MW', fullName: 'Ward M-West (Chembur West)', zone: 5 },
  'N': { code: 'N', fullName: 'Ward N (Ghatkopar)', zone: 6 },
  'P-NORTH': { code: 'PN', fullName: 'Ward P-North (Malad)', zone: 4 },
  'PN': { code: 'PN', fullName: 'Ward P-North (Malad)', zone: 4 },
  'P-SOUTH': { code: 'PS', fullName: 'Ward P-South (Goregaon)', zone: 4 },
  'PS': { code: 'PS', fullName: 'Ward P-South (Goregaon)', zone: 4 },
  'R-CENTRAL': { code: 'RC', fullName: 'Ward R-Central (Borivali)', zone: 7 },
  'RC': { code: 'RC', fullName: 'Ward R-Central (Borivali)', zone: 7 },
  'R-NORTH': { code: 'RN', fullName: 'Ward R-North (Dahisar)', zone: 7 },
  'RN': { code: 'RN', fullName: 'Ward R-North (Dahisar)', zone: 7 },
  'R-SOUTH': { code: 'RS', fullName: 'Ward R-South (Kandivali)', zone: 7 },
  'RS': { code: 'RS', fullName: 'Ward R-South (Kandivali)', zone: 7 },
  'S': { code: 'S', fullName: 'Ward S (Bhandup)', zone: 6 },
  'T': { code: 'T', fullName: 'Ward T (Mulund)', zone: 6 },
};

export type EntityType = 'GRIEVANCE' | 'TRACKING' | 'WORK_ORDER' | 'AUDIT_LOG' | 'USER';

export interface IdGeneratorOptions {
  ward?: string;
  date?: Date | string | number;
  sequence: number;
  entityType?: EntityType;
  prefix?: string;
}

export interface ParsedHierarchicalId {
  raw: string;
  prefix?: string;
  wardCode: string;
  year: number;
  month: number;
  sequence: number;
  isValid: boolean;
}

/**
 * Extracts a normalized 1-3 letter ward code from arbitrary ward strings
 * (e.g. "Ward K-West (Andheri West)" -> "KW", "Ward 12 (F-North)" -> "FN")
 */
export function extractWardCode(wardString?: string | null): string {
  if (!wardString || typeof wardString !== 'string') {
    return 'HQ';
  }

  const clean = wardString.toUpperCase().trim();

  // 1. Direct match in dictionary
  if (WARD_CODE_MAP[clean]) {
    return WARD_CODE_MAP[clean].code;
  }

  // 2. Regex matches for common formats e.g. "Ward K-West", "Ward H-East", "K-West", "Ward A"
  const multiCharMatch = clean.match(/\b([FGHIKMPR])\s*[-–_]?\s*(NORTH|SOUTH|EAST|WEST|CENTRAL)\b/i);
  if (multiCharMatch) {
    const letter = multiCharMatch[1].toUpperCase();
    const dir = multiCharMatch[2].toUpperCase()[0];
    const combined = `${letter}${dir}`;
    if (WARD_CODE_MAP[combined]) {
      return WARD_CODE_MAP[combined].code;
    }
  }

  // Single letter ward matches e.g. "Ward A", "Ward D", "Ward L", "Ward S", "Ward T"
  const singleCharMatch = clean.match(/\bWARD\s+([A-Z])\b/i) || clean.match(/\b([A-Z])\s+WARD\b/i);
  if (singleCharMatch) {
    const code = singleCharMatch[1].toUpperCase();
    if (WARD_CODE_MAP[code]) {
      return WARD_CODE_MAP[code].code;
    }
  }

  // Look for any 24-ward key substring
  for (const [key, val] of Object.entries(WARD_CODE_MAP)) {
    if (clean.includes(key)) {
      return val.code;
    }
  }

  return 'KW'; // Default calibrated to primary Mumbai Ward K-West
}

/**
 * Generates hierarchical, audit-compliant municipal grievance/tracking codes:
 * Format: 'WARD-YYYY-MM-XXXX' (e.g. 'KW-2026-10-0042')
 */
export function generateHierarchicalCode(options: IdGeneratorOptions): string {
  const wardCode = extractWardCode(options.ward);
  const dateObj = options.date ? new Date(options.date) : new Date();
  const validDate = isNaN(dateObj.getTime()) ? new Date() : dateObj;

  const year = validDate.getFullYear();
  const month = String(validDate.getMonth() + 1).padStart(2, '0');
  
  // Format-preserving padded sequence (minimum 4 digits)
  const seqPadded = String(Math.max(1, Math.floor(options.sequence || 1))).padStart(4, '0');

  if (options.prefix) {
    return `${options.prefix}-${wardCode}-${year}-${month}-${seqPadded}`;
  }

  return `${wardCode}-${year}-${month}-${seqPadded}`;
}

/**
 * Generates format-preserving Grievance Tracking Code (e.g. 'KW-2026-10-0042')
 */
export function generateGrievanceTrackingId(ward: string, sequence: number, date?: Date | string): string {
  return generateHierarchicalCode({
    ward,
    sequence,
    date,
  });
}

/**
 * Generates format-preserving Relational Database Entity Primary Key
 * e.g. 'GRV-KW-2026-10-0042'
 */
export function generateGrievanceEntityId(ward: string, sequence: number, date?: Date | string): string {
  return generateHierarchicalCode({
    prefix: 'GRV',
    ward,
    sequence,
    date,
  });
}

/**
 * Generates Work Order ID for assigned field teams
 * e.g. 'WO-KW-2026-10-0042'
 */
export function generateWorkOrderId(ward: string, sequence: number, date?: Date | string): string {
  return generateHierarchicalCode({
    prefix: 'WO',
    ward,
    sequence,
    date,
  });
}

/**
 * Generates Security Audit Log ID
 * e.g. 'AUD-2026-10-0042'
 */
export function generateAuditLogId(sequence: number, date?: Date | string): string {
  const dateObj = date ? new Date(date) : new Date();
  const validDate = isNaN(dateObj.getTime()) ? new Date() : dateObj;
  const year = validDate.getFullYear();
  const month = String(validDate.getMonth() + 1).padStart(2, '0');
  const seqPadded = String(Math.max(1, Math.floor(sequence || 1))).padStart(4, '0');
  return `AUD-${year}-${month}-${seqPadded}`;
}

/**
 * Parses and verifies an audit-compliant hierarchical code
 * Matches patterns like 'KW-2026-10-0042' or 'GRV-KW-2026-10-0042'
 */
export function parseHierarchicalId(code: string): ParsedHierarchicalId {
  if (!code || typeof code !== 'string') {
    return {
      raw: '',
      wardCode: '',
      year: 0,
      month: 0,
      sequence: 0,
      isValid: false
    };
  }

  const clean = code.trim().toUpperCase();

  // Pattern: (OPTIONAL_PREFIX-)?([A-Z]{1,3})-(\d{4})-(\d{2})-(\d+)
  const match = clean.match(/^(?:([A-Z]{2,4})-)?([A-Z]{1,3})-(\d{4})-(\d{2})-(\d+)$/);

  if (!match) {
    return {
      raw: clean,
      wardCode: '',
      year: 0,
      month: 0,
      sequence: 0,
      isValid: false
    };
  }

  return {
    raw: clean,
    prefix: match[1] || undefined,
    wardCode: match[2],
    year: parseInt(match[3], 10),
    month: parseInt(match[4], 10),
    sequence: parseInt(match[5], 10),
    isValid: true
  };
}

/**
 * Quick format validator
 */
export function isValidHierarchicalCode(code: string): boolean {
  return parseHierarchicalId(code).isValid;
}
