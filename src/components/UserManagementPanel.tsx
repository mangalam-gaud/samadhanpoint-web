import { RefreshCw, UserPlus, Shield, Search, Filter, Users, Building2, EyeOff, Eye, Lock, Unlock, Edit, Trash2, AlertTriangle, CheckCircle2, ShieldAlert, Key, Copy, Check, MapPin, History, Dices, Award } from 'lucide-react';
import { UserSession, ManagedUserRole, ManagedUser } from '../types';
import React, { useState, useEffect, useMemo } from 'react';
import { fetchManagedUsers, apiCreateManagedUser, apiUpdateManagedUser, apiDeleteManagedUser, apiToggleBlockManagedUser, fetchUserAuditLogs, UserAuditLogEntry } from '../utils/userManager';
import { MUNICIPAL_WARDS, BMC_DEPARTMENTS } from '../utils/pincodeLookup';

interface UserManagementPanelProps {
  userSession?: UserSession | null;
  currentUserSession?: UserSession;
  initialTab?: 'AUTHORITIES' | 'DEPARTMENTS' | 'AUDITORS' | 'WARDS' | 'ALL' | 'AUDIT';
  onUsersUpdated?: () => void;
}

const PROTECTED_ROOT_USERNAMES = new Set([
  'mangaud',
  'admin',
  'authority',
  'manglamgaud@gmail.com',
  'authority@mumbai.gov.in',
  'admin@mumbai.gov.in',
  'mangaud@mumbai.gov.in'
]);

export const UserManagementPanel: React.FC<UserManagementPanelProps> = ({
  currentUserSession,
  initialTab = 'ALL',
  onUsersUpdated,
}) => {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<UserAuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeCategoryTab, setActiveCategoryTab] = useState<'AUTHORITIES' | 'DEPARTMENTS' | 'AUDITORS' | 'WARDS' | 'ALL' | 'AUDIT'>(initialTab);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (initialTab) {
      setActiveCategoryTab(initialTab);
    }
  }, [initialTab]);

  const loadData = async () => {
    setIsLoading(true);
    const [u, logs] = await Promise.all([
      fetchManagedUsers(),
      fetchUserAuditLogs()
    ]);
    setUsers(u);
    setAuditLogs(logs);
    setIsLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Safely close modals on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsCreateModalOpen(false);
        setEditingUser(null);
        setDeletingUser(null);
        setShowGuardrailMatrix(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('ALL');
  const [selectedBlockFilter, setSelectedBlockFilter] = useState<string>('ALL');

  // Modal states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [deletingUser, setDeletingUser] = useState<ManagedUser | null>(null);
  const [showPasswordMap, setShowPasswordMap] = useState<Record<string, boolean>>({});
  const [showModalPassword, setShowModalPassword] = useState<boolean>(false);
  const [showGuardrailMatrix, setShowGuardrailMatrix] = useState<boolean>(false);
  const [isReassigningHead, setIsReassigningHead] = useState<boolean>(false);

  const isCentralAdmin = currentUserSession?.role === 'ADMIN';
  const isZonalAdmin = currentUserSession?.role === 'ZONAL_ADMIN';

  // Calculate counts for each category (Strictly separated)
  const authorityRoles: ManagedUserRole[] = ['ADMIN', 'AUTHORITY', 'ZONAL_ADMIN'];
  const departmentRoles: ManagedUserRole[] = ['DEPARTMENT_HEAD', 'OFFICER', 'WORKER'];
  const auditorRoles: ManagedUserRole[] = ['AUDITOR'];
  const wardRoles: ManagedUserRole[] = ['WARD_HEAD'];

  const authorityCount = useMemo(() => users.filter(u => authorityRoles.includes(u.role)).length, [users]);
  const departmentCount = useMemo(() => users.filter(u => departmentRoles.includes(u.role)).length, [users]);
  const auditorCount = useMemo(() => users.filter(u => auditorRoles.includes(u.role)).length, [users]);
  const wardRolesCount = useMemo(() => users.filter(u => wardRoles.includes(u.role)).length, [users]);
  const activeUsersCount = useMemo(() => users.filter(u => !u.isBlocked).length, [users]);
  const blockedUsersCount = useMemo(() => users.filter(u => u.isBlocked).length, [users]);

  // Strict Hierarchical Guardrail: 1-Account-Per-Ward & 1-Account-Per-Department Allocations
  const wardAllocation = useMemo(() => {
    return MUNICIPAL_WARDS.map((w) => {
      const head = users.find(
        (u) => u.role === 'WARD_HEAD' && !u.isBlocked && u.wardJurisdiction?.trim().toLowerCase() === w.trim().toLowerCase()
      );
      return {
        ward: w,
        isOccupied: !!head,
        head,
      };
    });
  }, [users]);

  const deptAllocation = useMemo(() => {
    return BMC_DEPARTMENTS.map((d) => {
      const head = users.find(
        (u) => u.role === 'DEPARTMENT_HEAD' && !u.isBlocked && u.department?.trim().toLowerCase() === d.trim().toLowerCase()
      );
      return {
        dept: d,
        isOccupied: !!head,
        head,
      };
    });
  }, [users]);

  const occupiedWardsCount = useMemo(() => wardAllocation.filter(w => w.isOccupied).length, [wardAllocation]);
  const occupiedDeptsCount = useMemo(() => deptAllocation.filter(d => d.isOccupied).length, [deptAllocation]);

  // Form inputs for Create / Edit
  const [formData, setFormData] = useState<{
    username: string;
    passwordPlain: string;
    confirmPassword: string;
    fullName: string;
    email: string;
    phone: string;
    role: ManagedUserRole;
    department: string;
    wardJurisdiction: string;
  }>({
    username: '',
    passwordPlain: '',
    confirmPassword: '',
    fullName: '',
    email: '',
    phone: '',
    role: currentUserSession?.role === 'ZONAL_ADMIN' ? 'OFFICER' : 'ZONAL_ADMIN',
    department: 'Municipal Operations',
    wardJurisdiction: currentUserSession?.wardJurisdiction || 'Ward K-West',
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Generate strong secure password
  const handleGeneratePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
    let pass = '';
    for (let i = 0; i < 12; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setFormData(prev => ({ ...prev, passwordPlain: pass, confirmPassword: pass }));
    setShowModalPassword(true);
  };

  // Password strength computation
  const passwordStrength = useMemo(() => {
    const p = formData.passwordPlain;
    if (!p) return { score: 0, label: 'None', color: 'bg-slate-500' };
    let score = 0;
    if (p.length >= 6) score += 1;
    if (p.length >= 10) score += 1;
    if (/[A-Z]/.test(p) && /[a-z]/.test(p)) score += 1;
    if (/[0-9]/.test(p)) score += 1;
    if (/[^A-Za-z0-9]/.test(p)) score += 1;

    if (score <= 2) return { score, label: 'Weak', color: 'bg-rose-500' };
    if (score <= 3) return { score, label: 'Medium', color: 'bg-amber-500' };
    return { score, label: 'Strong', color: 'bg-emerald-500' };
  }, [formData.passwordPlain]);

  // Refresh user list & audit logs
  const refreshList = async () => {
    setIsLoading(true);
    const [freshUsers, freshLogs] = await Promise.all([
      fetchManagedUsers(),
      fetchUserAuditLogs()
    ]);
    setUsers(freshUsers);
    setAuditLogs(freshLogs);
    setIsLoading(false);
    if (onUsersUpdated) onUsersUpdated();
  };

  // Filter users based on search, category tab, role, block status, and jurisdiction permissions
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      // Category tab filter (Strictly separated)
      if (activeCategoryTab === 'AUTHORITIES' && !authorityRoles.includes(u.role)) return false;
      if (activeCategoryTab === 'DEPARTMENTS' && !departmentRoles.includes(u.role)) return false;
      if (activeCategoryTab === 'AUDITORS' && !auditorRoles.includes(u.role)) return false;
      if (activeCategoryTab === 'WARDS' && !wardRoles.includes(u.role)) return false;

      // Jurisdiction restriction: Zonal admins can only see users in their ward or officers created by them
      if (isZonalAdmin && currentUserSession?.wardJurisdiction && currentUserSession.wardJurisdiction !== 'ALL_WARDS') {
        if (
          u.wardJurisdiction !== currentUserSession.wardJurisdiction &&
          u.createdByUsername !== currentUserSession.username
        ) {
          return false;
        }
      }

      // Search filter
      const matchesSearch =
        searchTerm === '' ||
        u.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (u.department && u.department.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (u.wardJurisdiction && u.wardJurisdiction.toLowerCase().includes(searchTerm.toLowerCase()));

      // Role filter
      const matchesRole = selectedRoleFilter === 'ALL' || u.role === selectedRoleFilter;

      // Block status filter
      const matchesBlock =
        selectedBlockFilter === 'ALL' ||
        (selectedBlockFilter === 'ACTIVE' && !u.isBlocked) ||
        (selectedBlockFilter === 'BLOCKED' && u.isBlocked);

      return matchesSearch && matchesRole && matchesBlock;
    });
  }, [users, activeCategoryTab, isZonalAdmin, currentUserSession, searchTerm, selectedRoleFilter, selectedBlockFilter]);

  // Toggle password visibility in table
  const toggleShowPassword = (userId: string) => {
    setShowPasswordMap((prev) => ({
      ...prev,
      [userId]: !prev[userId],
    }));
  };

  // Copy password to clipboard
  const handleCopyCredentials = (u: ManagedUser) => {
    const text = `Username: ${u.username}\nPassword: ${u.passwordPlain}\nRole: ${u.role}\nDepartment: ${u.department || 'Central'}\nWard: ${u.wardJurisdiction || 'All Wards'}`;
    navigator.clipboard.writeText(text);
    setCopiedId(u.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Open Create Modal with smart defaults based on active category
  const handleOpenCreateModal = () => {
    let defaultRole: ManagedUserRole = 'OFFICER';
    let defaultDept = 'Municipal Operations';
    
    if (activeCategoryTab === 'AUTHORITIES') {
      defaultRole = isCentralAdmin ? 'ZONAL_ADMIN' : 'WARD_HEAD';
      defaultDept = 'BMC Central Administration';
    } else if (activeCategoryTab === 'DEPARTMENTS') {
      defaultRole = 'DEPARTMENT_HEAD';
      defaultDept = 'Solid Waste Management';
    } else if (activeCategoryTab === 'AUDITORS') {
      defaultRole = 'AUDITOR';
      defaultDept = 'Quality Control & Audit';
    } else if (activeCategoryTab === 'WARDS') {
      defaultRole = 'WARD_HEAD';
      defaultDept = 'General Ward Administration';
    } else {
      defaultRole = isZonalAdmin ? 'OFFICER' : 'ZONAL_ADMIN';
      defaultDept = isZonalAdmin ? (currentUserSession?.department || 'Workstation Operations') : 'Municipal Operations';
    }

    setFormData({
      username: '',
      passwordPlain: '',
      confirmPassword: '',
      fullName: '',
      email: '',
      phone: '',
      role: defaultRole,
      department: defaultDept,
      wardJurisdiction: currentUserSession?.wardJurisdiction || 'Ward K-West',
    });
    setFormError(null);
    setFormSuccess(null);
    setIsCreateModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (u: ManagedUser) => {
    setEditingUser(u);
    setFormData({
      username: u.username,
      passwordPlain: u.passwordPlain,
      confirmPassword: u.passwordPlain,
      fullName: u.fullName,
      email: u.email,
      phone: u.phone,
      role: u.role,
      department: u.department || 'Municipal Operations',
      wardJurisdiction: u.wardJurisdiction || 'Ward K-West',
    });
    setFormError(null);
    setFormSuccess(null);
  };

  // Guardrail helper: Auto-pick next available unassigned Ward
  const handlePickNextAvailableWard = () => {
    const nextAvailable = wardAllocation.find(w => !w.isOccupied);
    if (nextAvailable) {
      setFormData(prev => ({ ...prev, wardJurisdiction: nextAvailable.ward }));
      setFormError(null);
    } else {
      setFormError('All 24 BMC municipal wards currently have an assigned Ward Head. You must transfer or reassign an existing head first.');
    }
  };

  // Guardrail helper: Auto-pick next available unassigned Department
  const handlePickNextAvailableDept = () => {
    const nextAvailable = deptAllocation.find(d => !d.isOccupied);
    if (nextAvailable) {
      setFormData(prev => ({ ...prev, department: nextAvailable.dept }));
      setFormError(null);
    } else {
      setFormError('All BMC municipal departments currently have an assigned Department Head. You must transfer or reassign an existing head first.');
    }
  };

  // Guardrail helper: 1-Click Transfer & Demote Current Head to Officer to free up the ward/dept
  const handleTransferAndDemoteCurrentHead = async (existingHeadId: string, currentHeadName: string, entityType: 'Ward' | 'Department') => {
    setIsReassigningHead(true);
    setFormError(null);
    try {
      await apiUpdateManagedUser(existingHeadId, {
        role: 'OFFICER',
      });
      await refreshList();
      setFormSuccess(`Successfully transitioned ${currentHeadName} to Officer. ${entityType} is now unlocked and available for appointment.`);
    } catch (err: any) {
      setFormError(`Failed to reassign current ${entityType} Head: ${err.message}`);
    } finally {
      setIsReassigningHead(false);
    }
  };

  // Current active conflicts in modal form
  const activeWardConflict = useMemo(() => {
    if (formData.role !== 'WARD_HEAD' || formData.wardJurisdiction === 'ALL_WARDS') return null;
    return users.find(
      u => u.id !== editingUser?.id &&
           u.role === 'WARD_HEAD' &&
           !u.isBlocked &&
           u.wardJurisdiction?.trim().toLowerCase() === formData.wardJurisdiction.trim().toLowerCase()
    );
  }, [formData.role, formData.wardJurisdiction, users, editingUser]);

  const activeDeptConflict = useMemo(() => {
    if (formData.role !== 'DEPARTMENT_HEAD') return null;
    return users.find(
      u => u.id !== editingUser?.id &&
           u.role === 'DEPARTMENT_HEAD' &&
           !u.isBlocked &&
           u.department?.trim().toLowerCase() === formData.department.trim().toLowerCase()
    );
  }, [formData.role, formData.department, users, editingUser]);

  // Create User Handler
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    try {
      if (!formData.username.trim() || !formData.passwordPlain.trim() || !formData.fullName.trim()) {
        throw new Error('Please fill in all mandatory fields.');
      }

      if (formData.passwordPlain !== formData.confirmPassword) {
        throw new Error('Passwords do not match. Please verify both password entries.');
      }

      // Enforce 1 Ward Head per Ward restriction
      if (formData.role === 'WARD_HEAD') {
        const existingWardHead = users.find(
          u => u.role === 'WARD_HEAD' &&
               u.wardJurisdiction?.trim().toLowerCase() === formData.wardJurisdiction.trim().toLowerCase()
        );
        if (existingWardHead) {
          throw new Error(`Restriction Violation: Ward "${formData.wardJurisdiction}" already has an assigned Ward Head (${existingWardHead.fullName} - @${existingWardHead.username}). Each municipal ward can only have 1 active Ward Head.`);
        }
      }

      // Enforce 1 Department Head per Department restriction
      if (formData.role === 'DEPARTMENT_HEAD') {
        const existingDeptHead = users.find(
          u => u.role === 'DEPARTMENT_HEAD' &&
               u.department?.trim().toLowerCase() === formData.department.trim().toLowerCase()
        );
        if (existingDeptHead) {
          throw new Error(`Restriction Violation: Department "${formData.department}" already has an assigned Department Head (${existingDeptHead.fullName} - @${existingDeptHead.username}). Each municipal department can only have 1 active Department Head.`);
        }
      }

      await apiCreateManagedUser({
        username: formData.username.trim().toLowerCase(),
        passwordPlain: formData.passwordPlain,
        fullName: formData.fullName.trim(),
        email: formData.email.trim() || `${formData.username.trim()}@mumbai.gov.in`,
        phone: formData.phone.trim(),
        role: formData.role,
        department: formData.department.trim() || 'BMC Central Administration',
        wardJurisdiction: formData.wardJurisdiction.trim() || 'Ward K-West',
        createdByRole: isCentralAdmin ? 'ADMIN' : 'ZONAL_ADMIN',
        createdByUsername: currentUserSession?.username || currentUserSession?.name || 'admin',
      });

      setFormSuccess(`Account '@${formData.username}' created successfully.`);
      await refreshList();
      setTimeout(() => {
        setIsCreateModalOpen(false);
      }, 1000);
    } catch (err: any) {
      setFormError(err.message || 'Failed to create account.');
    }
  };

  // Edit User Handler
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setFormError(null);
    setFormSuccess(null);

    try {
      if (!formData.username.trim() || !formData.passwordPlain.trim() || !formData.fullName.trim()) {
        throw new Error('Please fill in all mandatory fields.');
      }

      if (formData.confirmPassword && formData.passwordPlain !== formData.confirmPassword) {
        throw new Error('Passwords do not match. Please verify both password entries.');
      }

      // Enforce 1 Ward Head per Ward restriction during edit
      if (formData.role === 'WARD_HEAD') {
        const existingWardHead = users.find(
          u => u.id !== editingUser.id &&
               u.role === 'WARD_HEAD' &&
               u.wardJurisdiction?.trim().toLowerCase() === formData.wardJurisdiction.trim().toLowerCase()
        );
        if (existingWardHead) {
          throw new Error(`Restriction Violation: Ward "${formData.wardJurisdiction}" already has an assigned Ward Head (${existingWardHead.fullName} - @${existingWardHead.username}). Each municipal ward can only have 1 active Ward Head.`);
        }
      }

      // Enforce 1 Department Head per Department restriction during edit
      if (formData.role === 'DEPARTMENT_HEAD') {
        const existingDeptHead = users.find(
          u => u.id !== editingUser.id &&
               u.role === 'DEPARTMENT_HEAD' &&
               u.department?.trim().toLowerCase() === formData.department.trim().toLowerCase()
        );
        if (existingDeptHead) {
          throw new Error(`Restriction Violation: Department "${formData.department}" already has an assigned Department Head (${existingDeptHead.fullName} - @${existingDeptHead.username}). Each municipal department can only have 1 active Department Head.`);
        }
      }

      await apiUpdateManagedUser(editingUser.id, {
        username: formData.username.trim(),
        passwordPlain: formData.passwordPlain,
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        role: formData.role,
        department: formData.department.trim(),
        wardJurisdiction: formData.wardJurisdiction.trim(),
      });

      setFormSuccess(`Updated account '@${formData.username}'.`);
      await refreshList();
      setTimeout(() => {
        setEditingUser(null);
      }, 1000);
    } catch (err: any) {
      setFormError(err.message || 'Failed to update user account.');
    }
  };

  // Delete User Confirmation
  const handleDeleteConfirm = async () => {
    if (!deletingUser) return;
    try {
      await apiDeleteManagedUser(deletingUser.id);
      setDeletingUser(null);
      await refreshList();
    } catch (err: any) {
      alert(err.message || 'Failed to delete account.');
    }
  };

  // Toggle Temp Block
  const handleToggleBlock = async (userId: string, isBlocked: boolean = true) => {
    try {
      await apiToggleBlockManagedUser(userId, isBlocked);
      await refreshList();
    } catch (err: any) {
      alert(err.message || 'Failed to toggle account status.');
    }
  };

  // Role badge helper
  const getRoleBadge = (role: ManagedUserRole | string, username?: string) => {
    const isRoot = username && PROTECTED_ROOT_USERNAMES.has(username.toLowerCase());
    switch (role) {
      case 'ADMIN':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 inline-flex items-center gap-1">
            {isRoot && <Award className="w-3 h-3 text-amber-500" />}
            {isRoot ? 'Root Superadmin' : 'Super Admin'}
          </span>
        );
      case 'AUTHORITY':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">Authority</span>;
      case 'ZONAL_ADMIN':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">Zonal Admin</span>;
      case 'DEPARTMENT_HEAD':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">Dept Head</span>;
      case 'WARD_HEAD':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">Ward Head</span>;
      case 'OFFICER':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">Officer</span>;
      case 'WORKER':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#7d6340]/10 dark:bg-[#d4b98c]/15 text-[#7d6340] dark:text-[#d4b98c] border border-[#7d6340]/20 dark:border-[#d4b98c]/25">Field Worker</span>;
      case 'AUDITOR':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">Auditor</span>;
      case 'CITIZEN':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20">Citizen</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/10 text-slate-400">{role}</span>;
    }
  };

  return (
    <div className="bg-surface text-foreground rounded-xl p-5 sm:p-7 border border-surface-border shadow-xl space-y-6">
      
      {/* Category Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border pb-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-surface-hover/80 rounded-2xl border border-surface-border">
          <button
            type="button"
            onClick={() => { setActiveCategoryTab('AUTHORITIES'); setSelectedRoleFilter('ALL'); }}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeCategoryTab === 'AUTHORITIES'
                ? 'bg-brand-600 text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-surface'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Authorities</span>
            <span className={`px-2 py-0.2 rounded-full text-[10px] font-mono ${
              activeCategoryTab === 'AUTHORITIES' ? 'bg-white/20 text-white' : 'bg-surface-border text-foreground/70'
            }`}>
              {authorityCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveCategoryTab('DEPARTMENTS'); setSelectedRoleFilter('ALL'); }}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeCategoryTab === 'DEPARTMENTS'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-surface'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Departments</span>
            <span className={`px-2 py-0.2 rounded-full text-[10px] font-mono ${
              activeCategoryTab === 'DEPARTMENTS' ? 'bg-white/20 text-white' : 'bg-surface-border text-foreground/70'
            }`}>
              {departmentCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveCategoryTab('AUDITORS'); setSelectedRoleFilter('ALL'); }}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeCategoryTab === 'AUDITORS'
                ? 'bg-brand-600 text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-surface'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Auditors</span>
            <span className={`px-2 py-0.2 rounded-full text-[10px] font-mono ${
              activeCategoryTab === 'AUDITORS' ? 'bg-white/20 text-white' : 'bg-surface-border text-foreground/70'
            }`}>
              {auditorCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveCategoryTab('WARDS'); setSelectedRoleFilter('ALL'); }}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeCategoryTab === 'WARDS'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-surface'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Wards</span>
            <span className={`px-2 py-0.2 rounded-full text-[10px] font-mono ${
              activeCategoryTab === 'WARDS' ? 'bg-white/20 text-white' : 'bg-surface-border text-foreground/70'
            }`}>
              {wardRolesCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveCategoryTab('ALL'); setSelectedRoleFilter('ALL'); }}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeCategoryTab === 'ALL'
                ? 'bg-slate-700 text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-surface'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>All</span>
            <span className={`px-2 py-0.2 rounded-full text-[10px] font-mono ${
              activeCategoryTab === 'ALL' ? 'bg-white/20 text-white' : 'bg-surface-border text-foreground/70'
            }`}>
              {users.length}
            </span>
          </button>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refreshList}
            className="p-2.5 bg-surface border border-surface-border hover:bg-surface-hover text-muted-foreground hover:text-foreground rounded-xl transition-colors cursor-pointer"
            title="Refresh Account List"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-brand-500 dark:text-brand-400' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="px-4 py-2.5 bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-2 transition-all cursor-pointer active:scale-95"
          >
            <UserPlus className="w-4 h-4" />
            <span>
              {activeCategoryTab === 'AUTHORITIES' ? 'Add Authority' :
               activeCategoryTab === 'DEPARTMENTS' ? 'Add Department User' :
               activeCategoryTab === 'AUDITORS' ? 'Add Auditor' :
               'Add Account'}
            </span>
          </button>
        </div>
      </div>

      {/* Header Info & Stats - 5 Distinct Separated Categories */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => { setActiveCategoryTab('AUTHORITIES'); setSelectedRoleFilter('ALL'); }}
          className={`p-3.5 rounded-2xl bg-surface border transition-all text-left cursor-pointer hover:border-brand-500/50 ${
            activeCategoryTab === 'AUTHORITIES' ? 'border-brand-500 ring-2 ring-brand-500/20 bg-brand-500/5' : 'border-surface-border'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-muted-foreground font-semibold flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-brand-500 dark:text-brand-400" />
              Authorities
            </span>
            <span className="text-[10px] uppercase font-bold text-brand-500 dark:text-brand-400 bg-brand-500/10 px-1.5 py-0.5 rounded-md">HQ / Zonal</span>
          </div>
          <div className="text-2xl font-black text-brand-500 dark:text-brand-400 mt-1">{authorityCount}</div>
        </button>

        <button
          type="button"
          onClick={() => { setActiveCategoryTab('DEPARTMENTS'); setSelectedRoleFilter('ALL'); }}
          className={`p-3.5 rounded-2xl bg-surface border transition-all text-left cursor-pointer hover:border-emerald-500/50 ${
            activeCategoryTab === 'DEPARTMENTS' ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-500/5' : 'border-surface-border'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-muted-foreground font-semibold flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-emerald-500" />
              Departments
            </span>
            <span className="text-[10px] uppercase font-bold text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded-md">Heads, Eng & Workers</span>
          </div>
          <div className="text-2xl font-black text-emerald-500 mt-1">{departmentCount}</div>
        </button>

        <button
          type="button"
          onClick={() => { setActiveCategoryTab('AUDITORS'); setSelectedRoleFilter('ALL'); }}
          className={`p-3.5 rounded-2xl bg-surface border transition-all text-left cursor-pointer hover:border-brand-500/50 ${
            activeCategoryTab === 'AUDITORS' ? 'border-brand-500 ring-2 ring-brand-500/20 bg-brand-500/5' : 'border-surface-border'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-muted-foreground font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-brand-500 dark:text-brand-400" />
              Auditors
            </span>
            <span className="text-[10px] uppercase font-bold text-brand-500 dark:text-brand-400 bg-brand-500/10 px-1.5 py-0.5 rounded-md">Oversight</span>
          </div>
          <div className="text-2xl font-black text-brand-500 dark:text-brand-400 mt-1">{auditorCount}</div>
        </button>

        <button
          type="button"
          onClick={() => { setActiveCategoryTab('WARDS'); setSelectedRoleFilter('ALL'); }}
          className={`p-3.5 rounded-2xl bg-surface border transition-all text-left cursor-pointer hover:border-amber-500/50 ${
            activeCategoryTab === 'WARDS' ? 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-500/5' : 'border-surface-border'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-muted-foreground font-semibold flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-500" />
              Wards
            </span>
            <span className="text-[10px] uppercase font-bold text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded-md">24 Wards</span>
          </div>
          <div className="text-2xl font-black text-amber-500 mt-1">{wardRolesCount}</div>
        </button>

        <button
          type="button"
          onClick={() => { setActiveCategoryTab('ALL'); setSelectedRoleFilter('ALL'); }}
          className={`p-3.5 rounded-2xl bg-surface border transition-all text-left cursor-pointer hover:border-slate-500/50 col-span-2 sm:col-span-1 ${
            activeCategoryTab === 'ALL' ? 'border-slate-500 ring-2 ring-slate-500/20 bg-surface-hover' : 'border-surface-border'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-muted-foreground font-semibold flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-foreground" />
              All
            </span>
            <span className="text-[10px] uppercase font-bold text-muted-foreground bg-surface-border px-1.5 py-0.5 rounded-md">Total</span>
          </div>
          <div className="text-2xl font-black text-foreground mt-1">{users.length}</div>
        </button>
      </div>

      {/* Strict Hierarchical Guardrail: 1-Account-Per-Ward/Department Enforcement Banner */}
      <div className="p-4 rounded-xl bg-surface border border-surface-border space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 rounded-lg border border-amber-200 dark:border-amber-900/50">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-xs font-semibold text-foreground">Strict Hierarchical Guardrails</h4>
                <span className="text-[11px] font-mono text-amber-700 dark:text-amber-400">
                  · Database Enforced
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Rule: Exactly 1 Ward Head per Municipal Ward &amp; 1 Department Head per Department. Duplicates are rejected at the database level.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowGuardrailMatrix(!showGuardrailMatrix)}
            className="px-3 py-1.5 bg-surface-hover hover:bg-surface border border-surface-border text-foreground rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 self-start sm:self-auto cursor-pointer whitespace-nowrap"
          >
            <span>{showGuardrailMatrix ? 'Hide Guardrail Matrix' : 'Inspect Ward & Dept Slots'}</span>
            <span className="text-[11px] text-muted-foreground font-mono tabular-nums">({occupiedWardsCount}/24 Wards, {occupiedDeptsCount}/5 Depts)</span>
          </button>
        </div>

        {/* Expandable Guardrail Matrix */}
        {showGuardrailMatrix && (
          <div className="pt-3 border-t border-surface-border space-y-4 animate-fade-in text-xs">
            {/* 24 Wards Allocation Matrix */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-foreground flex items-center gap-1.5 text-[11px]">
                  <MapPin className="w-3.5 h-3.5 text-amber-500" />
                  24 Municipal Wards Hierarchy ({occupiedWardsCount} Assigned, {24 - occupiedWardsCount} Available)
                </span>
                <span className="text-[10px] text-muted-foreground font-semibold">1 Head Max / Ward</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                {wardAllocation.map(({ ward, isOccupied, head }) => (
                  <div
                    key={ward}
                    className={`p-2 rounded-xl border text-[11px] flex flex-col justify-between transition-all ${
                      isOccupied
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                        : 'bg-surface border-surface-border text-muted-foreground hover:border-emerald-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>{ward}</span>
                      <span className={`w-2 h-2 rounded-full ${isOccupied ? 'bg-amber-500 ring-2 ring-amber-500/20' : 'bg-emerald-500'}`} />
                    </div>
                    <div className="mt-1 truncate text-[10px]">
                      {isOccupied ? (
                        <span title={`${head?.fullName} (@${head?.username})`}>
                          👤 {head?.fullName?.split(' ')[0]}
                        </span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Open Slot</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 5 BMC Departments Allocation Matrix */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-foreground flex items-center gap-1.5 text-[11px]">
                  <Building2 className="w-3.5 h-3.5 text-emerald-500" />
                  Municipal Departments Hierarchy ({occupiedDeptsCount} Assigned, {BMC_DEPARTMENTS.length - occupiedDeptsCount} Available)
                </span>
                <span className="text-[10px] text-muted-foreground font-semibold">1 Head Max / Dept</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {deptAllocation.map(({ dept, isOccupied, head }) => (
                  <div
                    key={dept}
                    className={`p-2.5 rounded-xl border text-[11px] flex items-center justify-between gap-2 transition-all ${
                      isOccupied
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                        : 'bg-surface border-surface-border text-muted-foreground hover:border-brand-500/40'
                    }`}
                  >
                    <div className="truncate">
                      <div className="font-bold text-foreground truncate">{dept}</div>
                      <div className="text-[10px] text-muted-foreground truncate">
                        {isOccupied ? `Head: ${head?.fullName} (@${head?.username})` : '🟢 Open for appointment'}
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${
                      isOccupied ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300' : 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                    }`}>
                      {isOccupied ? 'Assigned' : 'Available'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between bg-surface-hover/40 p-2.5 rounded-2xl border border-surface-border">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search accounts by name, username, ward or department..."
            className="w-full bg-surface border border-surface-border rounded-xl pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand-500 font-medium"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 bg-surface border border-surface-border rounded-xl px-3 py-1.5">
            <Filter className="w-3.5 h-3.5 text-muted-foreground" />
            <select
              value={selectedRoleFilter}
              onChange={(e) => setSelectedRoleFilter(e.target.value)}
              className="bg-transparent text-foreground focus:outline-none font-semibold text-xs cursor-pointer"
            >
              <option value="ALL" className="bg-surface">All Roles</option>
              {activeCategoryTab === 'AUTHORITIES' && (
                <>
                  <option value="ADMIN" className="bg-surface">Super Admin</option>
                  <option value="AUTHORITY" className="bg-surface">Authority HQ</option>
                  <option value="ZONAL_ADMIN" className="bg-surface">Zonal Admin</option>
                  <option value="WARD_HEAD" className="bg-surface">Ward Head</option>
                </>
              )}
              {activeCategoryTab === 'DEPARTMENTS' && (
                <>
                  <option value="DEPARTMENT_HEAD" className="bg-surface">Department Head</option>
                  <option value="OFFICER" className="bg-surface">Officer / Engineer</option>
                  <option value="WORKER" className="bg-surface">Field Worker</option>
                </>
              )}
              {activeCategoryTab === 'AUDITORS' && (
                <option value="AUDITOR" className="bg-surface">Auditor</option>
              )}
              {activeCategoryTab === 'ALL' && (
                <>
                  <option value="ADMIN" className="bg-surface">Super Admin</option>
                  <option value="AUTHORITY" className="bg-surface">Authority HQ</option>
                  <option value="ZONAL_ADMIN" className="bg-surface">Zonal Admin</option>
                  <option value="WARD_HEAD" className="bg-surface">Ward Head</option>
                  <option value="DEPARTMENT_HEAD" className="bg-surface">Department Head</option>
                  <option value="OFFICER" className="bg-surface">Officer</option>
                  <option value="WORKER" className="bg-surface">Worker</option>
                  <option value="AUDITOR" className="bg-surface">Auditor</option>
                </>
              )}
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-surface border border-surface-border rounded-xl px-3 py-1.5">
            <select
              value={selectedBlockFilter}
              onChange={(e) => setSelectedBlockFilter(e.target.value)}
              className="bg-transparent text-foreground focus:outline-none font-semibold text-xs cursor-pointer"
            >
              <option value="ALL" className="bg-surface">All Status</option>
              <option value="ACTIVE" className="bg-surface text-emerald-500">Active</option>
              <option value="BLOCKED" className="bg-surface text-rose-500">Blocked</option>
            </select>
          </div>
        </div>
      </div>

      {/* Simplified User List Table */}
      <div className="overflow-x-auto rounded-2xl border border-surface-border bg-surface">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-surface-hover/80 text-muted-foreground font-semibold border-b border-surface-border text-[11px]">
              <th className="py-3 px-4">Account User & Name</th>
              <th className="py-3 px-4">Role & Ward</th>
              <th className="py-3 px-4">Department</th>
              <th className="py-3 px-4">Login Password</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border font-medium">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-muted-foreground">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto text-brand-500 dark:text-brand-400 mb-2" />
                  <span>Loading accounts...</span>
                </td>
              </tr>
            ) : filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-muted-foreground space-y-2">
                  <Users className="w-8 h-8 mx-auto text-muted-foreground/50" />
                  <p className="font-semibold text-sm">No accounts found</p>
                  <p className="text-xs">Try adjusting your search query or filter criteria.</p>
                </td>
              </tr>
            ) : (
              filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-surface-hover/50 transition-colors">
                  {/* Account User & Name */}
                  <td className="py-3 px-4">
                    <div className="font-bold text-foreground">{u.fullName}</div>
                    <div className="text-[11px] font-mono text-muted-foreground mt-0.5">{u.username}</div>
                    <div className="text-[10px] text-muted-foreground/80">{u.email}</div>
                  </td>

                  {/* Role & Ward */}
                  <td className="py-3 px-4">
                    <div>{getRoleBadge(u.role)}</div>
                    <div className="text-[11px] text-muted-foreground mt-1 flex items-center gap-1">
                      <Building2 className="w-3 h-3 text-muted-foreground/70" />
                      <span>{u.wardJurisdiction || 'All Wards'}</span>
                    </div>
                  </td>

                  {/* Department */}
                  <td className="py-3 px-4 text-foreground/90">
                    <div className="font-medium">{u.department || 'Municipal Operations'}</div>
                  </td>

                  {/* Password Display & Copy */}
                  <td className="py-3 px-4 font-mono">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-brand-600 dark:text-brand-400 bg-brand-500/10 px-2 py-0.5 rounded-lg border border-brand-500/20">
                        {showPasswordMap[u.id] ? u.passwordPlain : '••••••••'}
                      </span>
                      
                      <button
                        type="button"
                        onClick={() => toggleShowPassword(u.id)}
                        className="text-muted-foreground hover:text-foreground p-1 rounded-md hover:bg-surface-hover transition-colors cursor-pointer"
                        title={showPasswordMap[u.id] ? "Hide password" : "Show password"}
                      >
                        {showPasswordMap[u.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyCredentials(u)}
                        className="text-muted-foreground hover:text-brand-500 p-1 rounded-md hover:bg-surface-hover transition-colors cursor-pointer"
                        title="Copy credentials"
                      >
                        {copiedId === u.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </td>

                  {/* Status Badge */}
                  <td className="py-3 px-4">
                    {u.isBlocked ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                        Blocked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        Active
                      </span>
                    )}
                  </td>

                  {/* Action Buttons */}
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {/* Block / Unblock */}
                      <button
                        type="button"
                        onClick={() => handleToggleBlock(u.id, !u.isBlocked)}
                        className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                          u.isBlocked
                            ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                            : 'bg-surface hover:bg-surface-hover text-muted-foreground hover:text-foreground border-surface-border'
                        }`}
                        title={u.isBlocked ? 'Unblock user' : 'Block user'}
                      >
                        {u.isBlocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      </button>

                      {/* Edit */}
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(u)}
                        className="p-1.5 rounded-lg bg-surface hover:bg-surface-hover text-muted-foreground hover:text-foreground border border-surface-border transition-colors cursor-pointer"
                        title="Edit Account"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>

                      {/* Delete */}
                      <button
                        type="button"
                        onClick={() => setDeletingUser(u)}
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/30 transition-colors cursor-pointer"
                        title="Delete Account"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal: Create / Edit User */}
      {(isCreateModalOpen || editingUser) && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-surface border border-surface-border rounded-xl max-w-lg w-full p-6 shadow-lg space-y-5 text-foreground">
            <div className="flex justify-between items-center border-b border-surface-border pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-brand-500/10 text-brand-600 dark:text-brand-400 rounded-xl border border-brand-500/20">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-foreground">
                    {editingUser ? `Edit Account: ${editingUser.fullName}` : 'Create Municipal Account'}
                  </h3>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Configure login credentials and jurisdictional assignment.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsCreateModalOpen(false);
                  setEditingUser(null);
                }}
                className="text-muted-foreground hover:text-foreground p-1.5 rounded-lg hover:bg-surface-hover transition-colors font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-xl text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{formSuccess}</span>
              </div>
            )}

            <form onSubmit={editingUser ? handleEditSubmit : handleCreateSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-foreground font-semibold mb-1">Username / Login ID *</label>
                  <input
                    type="text"
                    required
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    placeholder="e.g. officer.kwest"
                    className="w-full bg-surface border border-surface-border rounded-xl px-3 py-2 font-mono text-foreground focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-foreground font-semibold">Password *</label>
                    {formData.passwordPlain.length > 0 && (
                      <span className={`text-[10px] font-bold ${formData.passwordPlain.length >= 6 ? 'text-emerald-500' : 'text-amber-500'}`}>
                        {formData.passwordPlain.length >= 6 ? '✓ Valid' : 'Min 6'}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showModalPassword ? "text" : "password"}
                      required
                      value={formData.passwordPlain}
                      onChange={(e) => setFormData({ ...formData, passwordPlain: e.target.value })}
                      placeholder="e.g. Officer@123"
                      className="w-full bg-surface border border-surface-border rounded-xl pl-3 pr-9 py-2 font-mono text-brand-600 dark:text-brand-400 focus:outline-none focus:border-brand-500 font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => setShowModalPassword(!showModalPassword)}
                      className="absolute right-2.5 top-2 text-muted-foreground hover:text-foreground p-0.5 focus:outline-none transition-colors cursor-pointer"
                      title={showModalPassword ? "Hide password" : "Show password"}
                    >
                      {showModalPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-foreground font-semibold">Confirm Password *</label>
                    {formData.confirmPassword.length > 0 && (
                      <span className={`text-[10px] font-bold ${formData.passwordPlain === formData.confirmPassword ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {formData.passwordPlain === formData.confirmPassword ? '✓ Match' : '✗ Mismatch'}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showModalPassword ? "text" : "password"}
                      required
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                      placeholder="Repeat password"
                      className={`w-full bg-surface border rounded-xl pl-3 pr-9 py-2 font-mono text-brand-600 dark:text-brand-400 focus:outline-none font-bold transition-colors ${
                        formData.confirmPassword.length > 0
                          ? formData.passwordPlain === formData.confirmPassword
                            ? 'border-emerald-500 focus:border-emerald-500'
                            : 'border-rose-500 focus:border-rose-500'
                          : 'border-surface-border focus:border-brand-500'
                      }`}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-foreground font-semibold mb-1">Full Officer / Staff Name *</label>
                <input
                  type="text"
                  required
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  placeholder="e.g. Sanjay Deshmukh (Senior Engineer)"
                  className="w-full bg-surface border border-surface-border rounded-xl px-3 py-2 text-foreground focus:outline-none focus:border-brand-500"
                />
              </div>

              {/* Guardrail Policy Notice when selecting Ward Head or Dept Head */}
              {(formData.role === 'WARD_HEAD' || formData.role === 'DEPARTMENT_HEAD') && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-300">
                    <Shield className="w-3.5 h-3.5" />
                    <span>Strict Database Guardrail Active (1-Head Rule)</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {formData.role === 'WARD_HEAD'
                      ? 'The PostgreSQL database rejects duplicate Ward Heads for the same ward. Only 1 active head per ward is allowed.'
                      : 'The PostgreSQL database rejects duplicate Department Heads for the same department. Only 1 active head per department is allowed.'}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-foreground font-semibold mb-1">Role Type</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value as ManagedUserRole })}
                    className="w-full bg-surface border border-surface-border rounded-xl px-3 py-2 text-foreground font-semibold focus:outline-none focus:border-brand-500 cursor-pointer"
                  >
                    <optgroup label="Authorities & Administration">
                      <option value="AUTHORITY">Authority HQ Command</option>
                      <option value="ZONAL_ADMIN">Zonal Admin</option>
                      <option value="WARD_HEAD">Ward Head (1 Per Ward)</option>
                    </optgroup>
                    <optgroup label="Departments & Operations">
                      <option value="DEPARTMENT_HEAD">Department Head (1 Per Dept)</option>
                      <option value="OFFICER">Officer / Engineer</option>
                      <option value="WORKER">Field Worker</option>
                    </optgroup>
                    <optgroup label="Auditors & Oversight">
                      <option value="AUDITOR">Quality Auditor</option>
                    </optgroup>
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-foreground font-semibold">Assigned Municipal Ward</label>
                    {formData.role === 'WARD_HEAD' && (
                      <span className="text-[10px] font-bold text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded">
                        1 Head Max / Ward
                      </span>
                    )}
                  </div>
                  <select
                    value={formData.wardJurisdiction}
                    onChange={(e) => setFormData({ ...formData, wardJurisdiction: e.target.value })}
                    className="w-full bg-surface border border-surface-border rounded-xl px-3 py-2 text-foreground focus:outline-none focus:border-brand-500 font-semibold cursor-pointer"
                  >
                    <option value="ALL_WARDS">All Wards (Central / Zonal Only)</option>
                    {MUNICIPAL_WARDS.map(w => {
                      const existingHead = users.find(u => u.id !== editingUser?.id && u.role === 'WARD_HEAD' && !u.isBlocked && u.wardJurisdiction?.trim().toLowerCase() === w.trim().toLowerCase());
                      return (
                        <option key={w} value={w}>
                          {w} {existingHead ? `[🚫 OCCUPIED: ${existingHead.fullName}]` : (formData.role === 'WARD_HEAD' ? '[✅ AVAILABLE]' : '')}
                        </option>
                      );
                    })}
                  </select>

                  {/* Ward Guardrail Conflict Banner & Auto-Solvers */}
                  {formData.role === 'WARD_HEAD' && (
                    <div className="mt-1.5 space-y-1.5">
                      {formData.wardJurisdiction === 'ALL_WARDS' ? (
                        <div className="text-[11px] font-semibold text-rose-500 bg-rose-500/10 border border-rose-500/20 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>Ward Head must be assigned to a specific ward (e.g. Ward K-West).</span>
                        </div>
                      ) : activeWardConflict ? (
                        <div className="p-2.5 bg-rose-500/10 border border-rose-500/25 rounded-xl space-y-2 text-[11px]">
                          <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-bold">
                            <ShieldAlert className="w-4 h-4 shrink-0" />
                            <span>Guardrail Conflict: Ward Already Assigned</span>
                          </div>
                          <p className="text-muted-foreground leading-tight">
                            <strong>{formData.wardJurisdiction}</strong> is currently led by <strong className="text-foreground">{activeWardConflict.fullName}</strong> (@{activeWardConflict.username}).
                          </p>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={handlePickNextAvailableWard}
                              className="px-2 py-1 bg-surface hover:bg-surface-hover border border-surface-border text-foreground font-semibold rounded-lg text-[10px] transition-colors cursor-pointer"
                            >
                              🎯 Pick Next Open Ward
                            </button>
                            <button
                              type="button"
                              disabled={isReassigningHead}
                              onClick={() => handleTransferAndDemoteCurrentHead(activeWardConflict.id, activeWardConflict.fullName, 'Ward')}
                              className="px-2 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-700 dark:text-amber-300 font-semibold rounded-lg text-[10px] border border-amber-500/30 transition-colors cursor-pointer"
                            >
                              ⚡ Demote Current Head to Officer
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 bg-emerald-500/10 px-2 py-1 rounded-lg border border-emerald-500/20">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Slot Available: Compliant with 1-Account-Per-Ward Rule</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-foreground font-semibold">Municipal Department</label>
                  {formData.role === 'DEPARTMENT_HEAD' && (
                    <span className="text-[10px] font-bold text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded">
                      1 Head Max / Dept
                    </span>
                  )}
                </div>
                <select
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  className="w-full bg-surface border border-surface-border rounded-xl px-3 py-2 text-foreground font-semibold focus:outline-none focus:border-brand-500 cursor-pointer"
                >
                  <option value="BMC Central Administration">BMC Central Administration</option>
                  {BMC_DEPARTMENTS.map(d => {
                    const existingDeptHead = users.find(u => u.id !== editingUser?.id && u.role === 'DEPARTMENT_HEAD' && !u.isBlocked && u.department?.trim().toLowerCase() === d.trim().toLowerCase());
                    return (
                      <option key={d} value={d}>
                        {d} {existingDeptHead ? `[🚫 OCCUPIED: ${existingDeptHead.fullName}]` : (formData.role === 'DEPARTMENT_HEAD' ? '[✅ AVAILABLE]' : '')}
                      </option>
                    );
                  })}
                </select>

                {/* Department Guardrail Conflict Banner & Auto-Solvers */}
                {formData.role === 'DEPARTMENT_HEAD' && (
                  <div className="mt-1.5 space-y-1.5">
                    {activeDeptConflict ? (
                      <div className="p-2.5 bg-rose-500/10 border border-rose-500/25 rounded-xl space-y-2 text-[11px]">
                        <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-bold">
                          <ShieldAlert className="w-4 h-4 shrink-0" />
                          <span>Guardrail Conflict: Department Already Assigned</span>
                        </div>
                        <p className="text-muted-foreground leading-tight">
                          <strong>{formData.department}</strong> is currently headed by <strong className="text-foreground">{activeDeptConflict.fullName}</strong> (@{activeDeptConflict.username}).
                        </p>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={handlePickNextAvailableDept}
                            className="px-2 py-1 bg-surface hover:bg-surface-hover border border-surface-border text-foreground font-semibold rounded-lg text-[10px] transition-colors cursor-pointer"
                          >
                            🎯 Pick Next Open Department
                          </button>
                          <button
                            type="button"
                            disabled={isReassigningHead}
                            onClick={() => handleTransferAndDemoteCurrentHead(activeDeptConflict.id, activeDeptConflict.fullName, 'Department')}
                            className="px-2 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-700 dark:text-amber-300 font-semibold rounded-lg text-[10px] border border-amber-500/30 transition-colors cursor-pointer"
                          >
                            ⚡ Demote Current Head to Officer
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 bg-emerald-500/10 px-2 py-1 rounded-lg border border-emerald-500/20">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Slot Available: Compliant with 1-Account-Per-Department Rule</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-foreground font-semibold mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="officer@mumbai.gov.in"
                    className="w-full bg-surface border border-surface-border rounded-xl px-3 py-2 text-foreground focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block text-foreground font-semibold mb-1">Phone</label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98000 00000"
                    className="w-full bg-surface border border-surface-border rounded-xl px-3 py-2 text-foreground focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-surface-border">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateModalOpen(false);
                    setEditingUser(null);
                  }}
                  className="px-4 py-2 bg-surface hover:bg-surface-hover border border-surface-border text-foreground rounded-xl font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!!activeWardConflict || !!activeDeptConflict || (formData.role === 'WARD_HEAD' && formData.wardJurisdiction === 'ALL_WARDS') || isReassigningHead}
                  className={`px-5 py-2 font-bold rounded-xl shadow-md transition-all flex items-center gap-2 ${
                    activeWardConflict || activeDeptConflict || (formData.role === 'WARD_HEAD' && formData.wardJurisdiction === 'ALL_WARDS') || isReassigningHead
                      ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30 cursor-not-allowed'
                      : 'bg-brand-600 hover:bg-brand-500 text-white cursor-pointer active:scale-95'
                  }`}
                >
                  {isReassigningHead ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Reassigning...</span>
                    </>
                  ) : activeWardConflict ? (
                    '🚫 Blocked: Ward Conflict'
                  ) : activeDeptConflict ? (
                    '🚫 Blocked: Dept Conflict'
                  ) : formData.role === 'WARD_HEAD' && formData.wardJurisdiction === 'ALL_WARDS' ? (
                    'Select a Specific Ward'
                  ) : editingUser ? (
                    'Save Changes'
                  ) : (
                    'Create Account'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-surface border border-rose-500/30 rounded-xl max-w-md w-full p-6 shadow-lg space-y-4 text-foreground">
            <div className="flex items-center gap-3 text-rose-500">
              <ShieldAlert className="w-6 h-6" />
              <h3 className="font-bold text-lg text-foreground">Delete Account?</h3>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Are you sure you want to permanently delete the account for <strong className="text-foreground font-mono">{deletingUser.username}</strong> ({deletingUser.fullName})?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingUser(null)}
                className="px-4 py-2 bg-surface hover:bg-surface-hover border border-surface-border text-foreground rounded-xl font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-bold text-xs shadow-md cursor-pointer"
              >
                Delete Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
