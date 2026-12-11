export type LanguageCode = 'en' | 'hi' | 'mr' | 'bho';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  speechCode: string;
  flag: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', speechCode: 'en-IN', flag: '🇬🇧' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिंदी', speechCode: 'hi-IN', flag: '🇮🇳' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', speechCode: 'mr-IN', flag: '🇮🇳' },
  { code: 'bho', name: 'Bhojpuri', nativeName: 'भोजपुरी', speechCode: 'bho-IN', flag: '🇮🇳' },
];

export type UserRole = 'CITIZEN' | 'AUTHORITY' | 'DEPARTMENT_HEAD' | 'WARD_HEAD' | 'WORKER' | 'AUDITOR' | 'ADMIN' | 'OFFICER' | 'ZONAL_ADMIN';

export interface MediaAttachment {
  id: string;
  type: 'IMAGE' | 'VIDEO' | 'PDF';
  url: string; // Base64 Data URL or storage link
  dataUrl?: string; // Optional alias for url
  name: string;
  sizeBytes: number;
  uploadedBy: 'CITIZEN' | 'OFFICER' | 'ADMIN' | 'ZONAL_ADMIN' | 'WORKER' | 'WARD_HEAD' | 'DEPARTMENT_HEAD' | 'AUTHORITY' | 'AUDITOR';
  uploadedAt: string;
  isLiveCapture?: boolean;
}

export type ManagedUserRole = 'AUTHORITY' | 'DEPARTMENT_HEAD' | 'WARD_HEAD' | 'WORKER' | 'AUDITOR' | 'ADMIN' | 'ZONAL_ADMIN' | 'OFFICER';

export interface ManagedUser {
  id: string;
  username: string;
  passwordHash?: string;
  passwordPlain?: string; // Stored for administrative oversight / reset display
  fullName: string;
  email: string;
  phone: string;
  role: ManagedUserRole;
  department?: string;
  wardJurisdiction?: string;
  createdByRole: string;
  createdByUsername: string;
  isBlocked: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
  // Worker Scorecard & Performance Metrics
  workerScore?: number;
  averageRating?: number;
  completedTasksCount?: number;
  rewardBadges?: string[];
}

export interface CitizenAddress {
  roomNo: string;
  streetName: string;
  landmark: string;
  areaLocality: string;
  municipalWard: string;
  district: string;
  state: string;
  pincode: string;
}

export interface UserSession {
  id: string;
  name: string;
  role: UserRole;
  phoneOrEmail: string;
  department?: string;
  wardJurisdiction?: string;
  preferredLanguage?: LanguageCode;
  avatarUrl?: string;
  profilePhotoUrl?: string;
  designation?: string;
  token?: string;
  username?: string;
  email?: string;
  mobile?: string;
  mobileNumber?: string;
  fullAddress?: string;
  address?: CitizenAddress;
  dob?: string;
  pincode?: string;
  securityQuestion?: string;
  profileCompleted?: boolean;
}

export type CategoryType = 
  | 'WATER_SUPPLY' 
  | 'ROADS_POTHOLES' 
  | 'WASTE_MANAGEMENT' 
  | 'ELECTRICITY_STREETLIGHTS' 
  | 'PUBLIC_HEALTH' 
  | 'PUBLIC_TRANSPORT' 
  | 'URBAN_SANITATION' 
  | 'OTHER';

export type GrievanceStatus = 
  | 'SUBMITTED' 
  | 'DUPLICATE_FLAGGED' 
  | 'TRIAGED' 
  | 'IN_PROGRESS' 
  | 'RESOLVED' 
  | 'REJECTED' 
  | 'ESCALATED' 
  | 'UNDER_APPEAL';

export type UrgencyLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type AuthEventType = 
  | 'LOGIN_SUCCESS' 
  | 'LOGIN_FAILED' 
  | 'LOGOUT' 
  | 'ANONYMOUS_FALLBACK' 
  | 'TOKEN_REFRESH' 
  | 'SESSION_EXPIRED' 
  | 'ACCESS_DENIED';

export interface AuthAuditEvent {
  id: string;
  timestamp: string;
  eventType: AuthEventType;
  status: 'SUCCESS' | 'FAILED' | 'WARNING';
  usernameOrEmail: string;
  userRole: UserRole;
  authMethod: 'JWT_BEARER' | 'GUEST_ANON' | 'LOCAL_SESSION' | 'OAUTH2' | 'GOOGLE_AUTH';
  ipAddress: string;
  location: string;
  userAgent: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  failureReason?: string;
  details: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  details: string;
  previousState?: string;
  newState?: string;
}

export interface SLAMetrics {
  allowedHours: number;
  remainingHours: number;
  percentRemaining: number;
  isBreached: boolean;
  predictedBreachProbability: number; // 0 to 1
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  totalHours?: number;
}

export interface GrievanceFeedback {
  rating: number; // 1 to 5 stars
  timelinessRating?: number; // 1 to 5 stars
  qualityRating?: number; // 1 to 5 stars
  comments?: string;
  submittedAt: string;
}

export interface GrievanceLocation {
  ward: string;
  city: string;
  pincode: string;
  coordinates?: [number, number];
  streetAddress?: string;
  roomNo?: string;
  landmark?: string;
  locality?: string;
  locationConfirmed?: boolean;
  locationMatchMode?: 'ON_SITE_GPS' | 'VERIFIED_SITE_ADDRESS';
  gpsAccuracyMeters?: number;
  geoTimestamp?: string;
}

export interface Grievance {
  id: string;
  trackingCode: string;
  citizenName: string;
  contactEmail: string;
  userId?: string;
  location: GrievanceLocation;
  originalText: string;
  detectedLanguage: LanguageCode;
  languageConfidence: number; // 0 to 1
  englishTranslation: string;
  translations?: Partial<Record<LanguageCode, { 
    text: string; 
    resolutionNotes?: string; 
    categoryTitle?: string;
  }>>;
  category: CategoryType;
  categoryConfidence: number; // 0 to 1
  otherCategoryDetail?: string;
  assignedDepartment: string;
  assignedOfficer?: string;
  assignedWorkerId?: string;
  assignedWorkerName?: string;
  urgency: UrgencyLevel;
  priority?: UrgencyLevel;
  status: GrievanceStatus;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  aiConfidence?: number;
  sla: SLAMetrics;
  duplicateOfId?: string;
  similarityScore?: number;
  appealReason?: string;
  resolutionNotes?: string;
  attachments?: MediaAttachment[];
  resolutionAttachments?: MediaAttachment[];
  feedback?: GrievanceFeedback;
  auditTrail?: AuditEntry[];
  wardJurisdiction?: string;
  isEmergency?: boolean;
  // Real-time API Content Translation Presentation Fields
  displayText?: string;
  displayLang?: LanguageCode;
  displayCategory?: string;
  displayStatus?: string;
  displayDepartment?: string;
  displayUrgency?: string;
  displayWard?: string;
  displayResolutionNotes?: string;
}

export interface TriageAnalysisResult {
  detectedLanguage: LanguageCode;
  languageName: string;
  languageConfidence: number;
  englishTranslation: string;
  suggestedCategory: CategoryType;
  categoryConfidence: number;
  assignedDepartment: string;
  urgency: UrgencyLevel;
  slaHours: number;
  predictedBreachProbability: number;
  keyIssuesExtracted: string[];
  potentialDuplicates: Array<{
    grievanceId: string;
    trackingCode: string;
    similarityScore: number;
    summary: string;
    category: CategoryType;
    status: GrievanceStatus;
  }>;
}

export interface EvaluationMetrics {
  totalGrievances: number;
  f1ScoreCategory: number;
  routingAccuracy: number;
  slaComplianceRate: number;
  duplicateDetectionPrecision: number;
  duplicateDetectionRecall: number;
  avgResolutionHours: number;
  subgroupMetrics: {
    marathiF1: number;
    hindiF1: number;
    englishF1: number;
    bhojpuriF1: number;
  };
}

export interface SystemTelemetry {
  apiLatencyMs: number;
  totalRequestsToday: number;
  aiTokenUsage: number;
  activeWorkers: number;
  systemUptimeSeconds: number;
  memoryUsageMb: number;
  recentLogs: Array<{
    id: string;
    timestamp: string;
    level: 'INFO' | 'WARN' | 'ERROR';
    component: string;
    message: string;
  }>;
}
