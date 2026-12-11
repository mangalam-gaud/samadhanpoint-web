import { Request, Response, NextFunction } from 'express';
import { UserRole, UserSession, Grievance, ManagedUser } from '../src/types';

/**
 * Granular Permission Levels for Nagrik Mitra Civic Governance Platform
 */
export type Permission =
  // Grievance Lifecycle Permissions
  | 'grievance:create'
  | 'grievance:read:all'
  | 'grievance:read:department'
  | 'grievance:read:ward'
  | 'grievance:read:assigned'
  | 'grievance:read:own'
  | 'grievance:read:public'
  | 'grievance:update:status'
  | 'grievance:assign:worker'
  | 'grievance:assign:officer'
  | 'grievance:delete'
  | 'grievance:appeal'
  | 'grievance:rate'
  | 'grievance:triage'
  | 'grievance:unlink_duplicate'
  | 'grievance:export'
  | 'grievance:view_audit'
  | 'grievance:view_internal_notes'
  // SLA & Operational Alarms (Strictly Internal Municipal Staff)
  | 'sla:view_alerts'
  | 'sla:take_action'
  | 'sla:view_radar'
  // Worker Proof & Field Execution
  | 'worker:upload_proof'
  // Citizen Communication Feed
  | 'notification:citizen_feed'
  // Staff & User Management Permissions
  | 'user:create:all'
  | 'user:create:zonal'
  | 'user:read:all'
  | 'user:update:all'
  | 'user:update:zonal'
  | 'user:delete'
  | 'user:block'
  | 'user:unblock'
  | 'user:reset_password'
  | 'user:view_audit_logs'
  // Analytics, Telemetry & Compliance Permissions
  | 'analytics:view:global'
  | 'analytics:view:department'
  | 'analytics:view:ward'
  | 'telemetry:view'
  | 'system:configure'
  | 'system:view_logs'
  | 'audit:export';

/**
 * Role-to-Permissions Mapping Matrix
 */
export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  ADMIN: [
    'grievance:create',
    'grievance:read:all',
    'grievance:read:department',
    'grievance:read:ward',
    'grievance:read:assigned',
    'grievance:read:own',
    'grievance:read:public',
    'grievance:update:status',
    'grievance:assign:worker',
    'grievance:assign:officer',
    'grievance:delete',
    'grievance:appeal',
    'grievance:rate',
    'grievance:triage',
    'grievance:unlink_duplicate',
    'grievance:export',
    'grievance:view_audit',
    'grievance:view_internal_notes',
    'sla:view_alerts',
    'sla:take_action',
    'sla:view_radar',
    'worker:upload_proof',
    'user:create:all',
    'user:create:zonal',
    'user:read:all',
    'user:update:all',
    'user:update:zonal',
    'user:delete',
    'user:block',
    'user:unblock',
    'user:reset_password',
    'user:view_audit_logs',
    'analytics:view:global',
    'analytics:view:department',
    'analytics:view:ward',
    'telemetry:view',
    'system:configure',
    'system:view_logs',
    'audit:export',
  ],

  AUTHORITY: [
    'grievance:read:all',
    'grievance:read:department',
    'grievance:read:ward',
    'grievance:read:public',
    'grievance:export',
    'grievance:view_audit',
    'grievance:view_internal_notes',
    'sla:view_alerts',
    'sla:take_action',
    'sla:view_radar',
    'user:read:all',
    'user:view_audit_logs',
    'analytics:view:global',
    'analytics:view:department',
    'analytics:view:ward',
    'audit:export',
  ],

  ZONAL_ADMIN: [
    'grievance:read:all',
    'grievance:read:ward',
    'grievance:read:department',
    'grievance:read:public',
    'grievance:assign:worker',
    'grievance:assign:officer',
    'grievance:update:status',
    'grievance:export',
    'grievance:view_audit',
    'grievance:view_internal_notes',
    'sla:view_alerts',
    'sla:take_action',
    'sla:view_radar',
    'user:create:zonal',
    'user:read:all',
    'user:update:zonal',
    'user:block',
    'user:unblock',
    'user:reset_password',
    'analytics:view:global',
    'analytics:view:ward',
    'analytics:view:department',
  ],

  AUDITOR: [
    'grievance:read:all',
    'grievance:read:public',
    'grievance:view_audit',
    'grievance:view_internal_notes',
    'grievance:export',
    'sla:view_alerts',
    'sla:view_radar',
    'user:view_audit_logs',
    'analytics:view:global',
    'telemetry:view',
    'audit:export',
  ],

  DEPARTMENT_HEAD: [
    'grievance:read:department',
    'grievance:read:public',
    'grievance:update:status',
    'grievance:assign:worker',
    'grievance:assign:officer',
    'grievance:triage',
    'grievance:unlink_duplicate',
    'grievance:export',
    'grievance:view_audit',
    'grievance:view_internal_notes',
    'sla:view_alerts',
    'sla:take_action',
    'sla:view_radar',
    'analytics:view:department',
  ],

  WARD_HEAD: [
    'grievance:read:ward',
    'grievance:read:public',
    'grievance:update:status',
    'grievance:assign:worker',
    'grievance:assign:officer',
    'grievance:unlink_duplicate',
    'grievance:export',
    'grievance:view_audit',
    'grievance:view_internal_notes',
    'sla:view_alerts',
    'sla:take_action',
    'sla:view_radar',
    'analytics:view:ward',
  ],

  OFFICER: [
    'grievance:read:ward',
    'grievance:read:assigned',
    'grievance:read:public',
    'grievance:update:status',
    'grievance:assign:worker',
    'grievance:triage',
    'grievance:unlink_duplicate',
    'grievance:view_audit',
    'grievance:view_internal_notes',
    'sla:view_alerts',
    'sla:take_action',
    'sla:view_radar',
    'worker:upload_proof',
  ],

  WORKER: [
    'grievance:read:assigned',
    'grievance:read:public',
    'grievance:update:status',
    'sla:view_alerts',
    'worker:upload_proof',
  ],

  CITIZEN: [
    'grievance:create',
    'grievance:read:own',
    'grievance:read:public',
    'grievance:appeal',
    'grievance:rate',
    'notification:citizen_feed',
  ],
};

/**
 * Checks if a user role is an authorized internal municipal staff member
 * (Strictly excludes CITIZEN to prevent operational leakage)
 */
export function isMunicipalStaffRole(role: UserRole | string | undefined | null): boolean {
  if (!role) return false;
  return ['ADMIN', 'AUTHORITY', 'DEPARTMENT_HEAD', 'WARD_HEAD', 'ZONAL_ADMIN', 'OFFICER', 'WORKER', 'AUDITOR'].includes(role);
}

/**
 * Validates whether the role can view internal municipal SLA breach alerts and alarms
 */
export function canViewSlaBreachAlerts(role: UserRole | string | undefined | null): boolean {
  return hasPermission(role, 'sla:view_alerts');
}

/**
 * Validates whether the role can receive internal municipal operational notices
 */
export function canReceiveInternalOperationalNotice(role: UserRole | string | undefined | null): boolean {
  return isMunicipalStaffRole(role);
}

/**
 * Checks if a user role is permitted to access a given UI module / navigation tab
 */
export function canAccessTab(role: UserRole | string | undefined | null, tab: string): boolean {
  const normalizedRole: UserRole = (role as UserRole) || 'CITIZEN';

  // Citizen Desk strictly for Citizens (Municipal staff must never route to Citizen Desk)
  if (tab === 'CITIZEN') {
    return normalizedRole === 'CITIZEN';
  }

  // Common Views accessible to all
  if (['PORTAL_GATEWAY', 'PROFILE', 'HELP', 'TERMS', 'PUBLIC_FEED', 'NOTIFICATIONS', 'SETTINGS', 'PWA', 'PWA_DOWNLOAD', 'DOWNLOAD'].includes(tab)) {
    return true;
  }

  // Admin Command Center
  if (tab === 'ADMIN') {
    return ['ADMIN'].includes(normalizedRole);
  }

  // Authority Headquarters
  if (tab === 'AUTHORITY') {
    return ['AUTHORITY', 'ADMIN'].includes(normalizedRole);
  }

  // Zonal Commissioner Dashboard
  if (tab === 'ZONAL_ADMIN') {
    return ['ZONAL_ADMIN', 'ADMIN', 'AUTHORITY'].includes(normalizedRole);
  }

  // Department Head View
  if (tab === 'DEPARTMENT_HEAD') {
    return ['DEPARTMENT_HEAD', 'ADMIN', 'AUTHORITY'].includes(normalizedRole);
  }

  // Ward Head View
  if (tab === 'WARD_HEAD') {
    return ['WARD_HEAD', 'ZONAL_ADMIN', 'ADMIN', 'AUTHORITY'].includes(normalizedRole);
  }

  // Officer Triage & Dispatch Queue
  if (tab === 'OFFICER') {
    return ['OFFICER', 'WARD_HEAD', 'ADMIN', 'AUTHORITY'].includes(normalizedRole);
  }

  // Worker View
  if (tab === 'WORKER') {
    return ['WORKER', 'OFFICER', 'ADMIN', 'AUTHORITY'].includes(normalizedRole);
  }

  // Auditor View
  if (tab === 'AUDITOR') {
    return ['AUDITOR', 'ADMIN', 'AUTHORITY'].includes(normalizedRole);
  }

  // Internal SLA Analytics
  if (tab === 'ANALYTICS') {
    return hasPermission(normalizedRole, 'analytics:view:ward') || 
           hasPermission(normalizedRole, 'analytics:view:department') || 
           hasPermission(normalizedRole, 'analytics:view:global') ||
           ['ADMIN', 'AUTHORITY', 'ZONAL_ADMIN', 'DEPARTMENT_HEAD', 'AUDITOR'].includes(normalizedRole);
  }

  // User Management
  if (['USER_MANAGEMENT', 'MANAGE_WARDS', 'MANAGE_AUTHORITIES', 'MANAGE_DEPARTMENTS', 'MANAGE_AUDITORS'].includes(tab)) {
    return ['ADMIN', 'AUTHORITY', 'ZONAL_ADMIN'].includes(normalizedRole);
  }

  // Ward Hierarchy & Management
  if (['24_WARDS', 'WARD_MANAGEMENT'].includes(tab)) {
    return ['ADMIN', 'AUTHORITY', 'ZONAL_ADMIN', 'WARD_HEAD'].includes(normalizedRole);
  }

  // Audit Logs & Security Trail
  if (['AUTH_AUDIT', 'AUDIT_LOGS', 'SECURITY', 'SECURITY_AUDIT'].includes(tab)) {
    return ['ADMIN', 'AUTHORITY', 'AUDITOR'].includes(normalizedRole);
  }

  // Reports
  if (tab === 'REPORTS') {
    return ['ADMIN', 'AUTHORITY', 'ZONAL_ADMIN', 'DEPARTMENT_HEAD', 'AUDITOR'].includes(normalizedRole);
  }

  // Duplicates Review Desk
  if (tab === 'DUPLICATES') {
    return ['ADMIN', 'AUTHORITY', 'WARD_HEAD', 'OFFICER', 'DEPARTMENT_HEAD'].includes(normalizedRole);
  }

  // Telemetry & C4 Monitoring
  if (tab === 'TELEMETRY') {
    return ['AUDITOR', 'ADMIN', 'AUTHORITY'].includes(normalizedRole);
  }

  return false;
}

/**
 * Returns the primary dedicated landing dashboard tab for each specific role
 */
export function getDefaultTabForRole(role: UserRole | string | undefined | null): string {
  switch (role) {
    case 'ADMIN':
      return 'ADMIN';
    case 'AUTHORITY':
      return 'AUTHORITY';
    case 'ZONAL_ADMIN':
      return 'ZONAL_ADMIN';
    case 'DEPARTMENT_HEAD':
      return 'DEPARTMENT_HEAD';
    case 'WARD_HEAD':
      return 'WARD_HEAD';
    case 'OFFICER':
      return 'OFFICER';
    case 'WORKER':
      return 'WORKER';
    case 'AUDITOR':
      return 'AUDITOR';
    case 'CITIZEN':
    default:
      return 'CITIZEN';
  }
}

/**
 * Checks if a role has a specific granular permission
 */
export function hasPermission(role: UserRole | string | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  const permissions = ROLE_PERMISSIONS[role as UserRole];
  if (!permissions) return false;
  return permissions.includes(permission);
}

/**
 * Checks if a role possesses all specified permissions
 */
export function hasAllPermissions(role: UserRole | string | undefined | null, permissions: Permission[]): boolean {
  if (!role || !permissions.length) return false;
  return permissions.every(p => hasPermission(role, p));
}

/**
 * Checks if a role possesses at least one of the specified permissions
 */
export function hasAnyPermission(role: UserRole | string | undefined | null, permissions: Permission[]): boolean {
  if (!role || !permissions.length) return false;
  return permissions.some(p => hasPermission(role, p));
}

/**
 * Retrieves all permissions assigned to a role
 */
export function getPermissionsForRole(role: UserRole | string | undefined | null): readonly Permission[] {
  if (!role) return [];
  return ROLE_PERMISSIONS[role as UserRole] || [];
}

/**
 * Returns all roles that have been granted a specific permission
 */
export function getRolesWithPermission(permission: Permission): UserRole[] {
  const roles: UserRole[] = [];
  for (const [role, perms] of Object.entries(ROLE_PERMISSIONS)) {
    if (perms.includes(permission)) {
      roles.push(role as UserRole);
    }
  }
  return roles;
}

/**
 * Determines whether a user has permission to view a specific grievance record
 */
export function canAccessGrievance(user: UserSession | null, grievance: Grievance): { allowed: boolean; reason?: string } {
  if (!grievance) {
    return { allowed: false, reason: 'Grievance record does not exist.' };
  }

  // Unauthenticated guests can view basic public grievance status
  if (!user) {
    return { allowed: true };
  }

  // Full administrative & auditing roles have global access
  if (['ADMIN', 'AUTHORITY', 'AUDITOR', 'ZONAL_ADMIN'].includes(user.role)) {
    return { allowed: true };
  }

  // Citizens can view their own grievances
  if (user.role === 'CITIZEN') {
    const isOwner =
      grievance.userId === user.id ||
      grievance.contactEmail === user.email ||
      grievance.contactEmail === user.phoneOrEmail ||
      grievance.citizenName === user.name;
    return isOwner
      ? { allowed: true }
      : { allowed: false, reason: 'Access Denied: Citizens can only inspect their own filed complaints.' };
  }

  // Department Heads can view grievances within their department
  if (user.role === 'DEPARTMENT_HEAD') {
    const userDept = (user.department || '').toLowerCase().trim();
    const gDept = (grievance.assignedDepartment || '').toLowerCase().trim();
    const gCat = (grievance.category || '').toLowerCase().trim();

    if (userDept && (gDept.includes(userDept) || userDept.includes(gDept) || gCat.includes(userDept))) {
      return { allowed: true };
    }
    return { allowed: false, reason: `Access Denied: Restricted to department "${user.department}".` };
  }

  // Ward Heads and Officers can view grievances within their ward jurisdiction
  if (user.role === 'WARD_HEAD' || user.role === 'OFFICER') {
    const userWard = (user.wardJurisdiction || '').toLowerCase().trim();
    const gWard = (grievance.location?.ward || grievance.wardJurisdiction || '').toLowerCase().trim();

    if (!userWard || userWard === 'all_wards' || gWard.includes(userWard) || userWard.includes(gWard)) {
      return { allowed: true };
    }
    return { allowed: false, reason: `Access Denied: Restricted to ward "${user.wardJurisdiction}".` };
  }

  // Field Workers can view tasks assigned directly to them or within their assigned ward/department
  if (user.role === 'WORKER') {
    const isAssignedDirectly =
      grievance.assignedWorkerId === user.id ||
      grievance.assignedWorkerName === user.name;
    if (isAssignedDirectly) return { allowed: true };

    const userDept = (user.department || '').toLowerCase().trim();
    const userWard = (user.wardJurisdiction || '').toLowerCase().trim();
    const gDept = (grievance.assignedDepartment || '').toLowerCase().trim();
    const gWard = (grievance.location?.ward || grievance.wardJurisdiction || '').toLowerCase().trim();

    const matchesDept = !userDept || gDept.includes(userDept) || userDept.includes(gDept);
    const matchesWard = !userWard || userWard === 'all_wards' || gWard.includes(userWard) || userWard.includes(gWard);

    if (matchesDept && matchesWard) {
      return { allowed: true };
    }

    return { allowed: false, reason: 'Access Denied: Task is assigned to another field worker.' };
  }

  return { allowed: false, reason: 'Access Denied: Insufficient role permissions.' };
}

/**
 * Determines whether a user has permission to modify a specific grievance record
 */
export function canModifyGrievance(
  user: UserSession | null,
  grievance: Grievance,
  updates?: Partial<Grievance>
): { allowed: boolean; reason?: string } {
  if (!user) {
    return { allowed: false, reason: 'Authentication required to update grievance.' };
  }

  if (user.role === 'ADMIN') {
    return { allowed: true };
  }

  if (user.role === 'AUDITOR' || user.role === 'AUTHORITY') {
    return { allowed: false, reason: 'Auditors and Commissioners hold read-only operational oversight.' };
  }

  if (user.role === 'CITIZEN') {
    const isOwner =
      grievance.userId === user.id ||
      grievance.contactEmail === user.email ||
      grievance.contactEmail === user.phoneOrEmail;
    if (!isOwner) {
      return { allowed: false, reason: 'Forbidden: You can only update your own complaints.' };
    }

    if (updates) {
      // Citizens are only allowed to submit appeals and feedback star ratings
      const forbiddenKeys = ['assignedOfficer', 'assignedWorkerId', 'assignedWorkerName', 'reTriageCategory', 'unlinkDuplicate'];
      const hasForbiddenField = Object.keys(updates).some(k => forbiddenKeys.includes(k));
      if (hasForbiddenField || (updates.status && updates.status !== 'UNDER_APPEAL')) {
        return { allowed: false, reason: 'Citizens are restricted to filing appeals and star ratings.' };
      }
    }
    return { allowed: true };
  }

  if (user.role === 'WORKER') {
    const isAssigned =
      grievance.assignedWorkerId === user.id ||
      grievance.assignedWorkerName === user.name;
    if (!isAssigned) {
      return { allowed: false, reason: 'Workers can only update tasks assigned directly to them.' };
    }
    if (updates && updates.status && !['IN_PROGRESS', 'RESOLVED'].includes(updates.status)) {
      return { allowed: false, reason: 'Workers can only mark tasks as IN_PROGRESS or RESOLVED.' };
    }
    return { allowed: true };
  }

  if (user.role === 'WARD_HEAD' || user.role === 'DEPARTMENT_HEAD' || user.role === 'OFFICER' || user.role === 'ZONAL_ADMIN') {
    return { allowed: true };
  }

  return { allowed: false, reason: 'Insufficient permissions to modify grievance.' };
}

/**
 * Express Middleware Helper: Enforces that the incoming request satisfies one or more required permissions.
 * Designed to be used in conjunction with authGuard.ts for granular route protection.
 *
 * Example usage:
 * app.delete('/api/grievances/:id', requirePermission('grievance:delete'), handler);
 * app.post('/api/managed-users', requirePermission(['user:create:all', 'user:create:zonal']), handler);
 */
export function requirePermission(permission: Permission | Permission[]) {
  const permissionsList = Array.isArray(permission) ? permission : [permission];

  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user as UserSession | null;

    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized: Authentication required to perform this action.',
        requiredPermissions: permissionsList,
      });
    }

    const hasRequired = permissionsList.some(p => hasPermission(user.role, p));

    if (!hasRequired) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: User role "${user.role}" does not possess the required permission: ${permissionsList.join(' or ')}.`,
        requiredPermissions: permissionsList,
        userRole: user.role,
      });
    }

    next();
  };
}
