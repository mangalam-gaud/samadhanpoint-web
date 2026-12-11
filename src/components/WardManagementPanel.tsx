import React, { useState, useEffect, useMemo } from 'react';
import { 
  MapPin, 
  Building2, 
  Users, 
  UserPlus, 
  ShieldCheck, 
  Search, 
  Filter, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  TrendingUp, 
  RefreshCw, 
  Edit, 
  Plus, 
  ChevronRight,
  ExternalLink,
  Shield,
  Activity,
  ArrowUpRight
} from 'lucide-react';
import { Grievance, ManagedUser, UserSession } from '../types';
import { fetchManagedUsers, apiCreateManagedUser, apiUpdateManagedUser } from '../utils/userManager';
import { MUNICIPAL_WARDS, BMC_DEPARTMENTS } from '../utils/pincodeLookup';
import { SpeakButton } from './SpeakButton';

interface WardManagementPanelProps {
  userSession?: UserSession | null;
  grievances?: Grievance[];
  onSelectWardGrievances?: (wardName: string) => void;
  onRefresh?: () => void;
}

interface WardData {
  name: string;
  code: string;
  zone: string;
  localities: string;
  populationEst: string;
  headOfficer?: ManagedUser;
  totalOfficers: number;
  totalWorkers: number;
  activeComplaints: number;
  resolvedComplaints: number;
  slaRate: number;
}

// Zone definitions for Mumbai Municipal Corporation
const WARD_ZONES: Record<string, { zone: string; population: string }> = {
  'Ward A (Colaba, Fort, Churchgate)': { zone: 'Zone 1 (South Mumbai)', population: '1.85 Lakhs' },
  'Ward B (Dongri, Mohammad Ali Road)': { zone: 'Zone 1 (South Mumbai)', population: '1.30 Lakhs' },
  'Ward C (Kalbadevi, Bhuleshwar, Charni Road)': { zone: 'Zone 1 (South Mumbai)', population: '1.65 Lakhs' },
  'Ward D (Grant Road, Malabar Hill, Tardeo)': { zone: 'Zone 1 (South Mumbai)', population: '3.45 Lakhs' },
  'Ward E (Byculla, Mazgaon, Mumbai Central)': { zone: 'Zone 1 (South Mumbai)', population: '3.90 Lakhs' },
  'Ward F-South (Parel, Lalbaug, Sewri)': { zone: 'Zone 2 (Central Mumbai)', population: '3.60 Lakhs' },
  'Ward F-North (Matunga, Sion, Wadala)': { zone: 'Zone 2 (Central Mumbai)', population: '5.25 Lakhs' },
  'Ward G-South (Worli, Prabhadevi, Lower Parel)': { zone: 'Zone 2 (Central Mumbai)', population: '4.50 Lakhs' },
  'Ward G-North (Dadar, Dharavi, Mahim)': { zone: 'Zone 2 (Central Mumbai)', population: '6.00 Lakhs' },
  'Ward H-East (Bandra East, BKC, Santacruz East)': { zone: 'Zone 3 (Western Suburbs Central)', population: '5.60 Lakhs' },
  'Ward H-West (Bandra West, Khar, Santacruz West)': { zone: 'Zone 3 (Western Suburbs Central)', population: '3.10 Lakhs' },
  'Ward K-East (Andheri East, Vile Parle East, Jogeshwari East)': { zone: 'Zone 3 (Western Suburbs Central)', population: '8.25 Lakhs' },
  'Ward K-West (Andheri West, Vile Parle West, Juhu, Versova)': { zone: 'Zone 3 (Western Suburbs Central)', population: '7.50 Lakhs' },
  'Ward L (Kurla, Chandivali, Sakinaka)': { zone: 'Zone 5 (Eastern Suburbs)', population: '9.00 Lakhs' },
  'Ward M-East (Govandi, Mankhurd, Shivaji Nagar)': { zone: 'Zone 5 (Eastern Suburbs)', population: '8.10 Lakhs' },
  'Ward M-West (Chembur, Tilak Nagar)': { zone: 'Zone 5 (Eastern Suburbs)', population: '4.15 Lakhs' },
  'Ward N (Ghatkopar, Vidyavihar)': { zone: 'Zone 5 (Eastern Suburbs)', population: '6.20 Lakhs' },
  'Ward P-South (Goregaon West & East)': { zone: 'Zone 4 (Western Suburbs North)', population: '4.70 Lakhs' },
  'Ward P-North (Malad West & East, Dindoshi)': { zone: 'Zone 4 (Western Suburbs North)', population: '9.45 Lakhs' },
  'Ward R-South (Kandivali West & East, Charkop)': { zone: 'Zone 4 (Western Suburbs North)', population: '6.90 Lakhs' },
  'Ward R-Central (Borivali West & East, IC Colony)': { zone: 'Zone 4 (Western Suburbs North)', population: '5.60 Lakhs' },
  'Ward R-North (Dahisar West & East)': { zone: 'Zone 4 (Western Suburbs North)', population: '4.30 Lakhs' },
  'Ward S (Bhandup, Kanjurmarg, Powai)': { zone: 'Zone 6 (North East)', population: '7.40 Lakhs' },
  'Ward T (Mulund West & East)': { zone: 'Zone 6 (North East)', population: '3.40 Lakhs' },
  'Thane Municipal Corporation Zone': { zone: 'Extended Metropolitan', population: '18.5 Lakhs' },
  'Navi Mumbai Municipal Corporation Zone': { zone: 'Extended Metropolitan', population: '11.2 Lakhs' },
  'Pune Municipal Corporation Zone': { zone: 'Regional Body', population: '35.0 Lakhs' },
  'Other / Regional Municipal Body': { zone: 'Regional Jurisdiction', population: 'General' },
};

export const WardManagementPanel: React.FC<WardManagementPanelProps> = ({
  userSession,
  grievances = [],
  onSelectWardGrievances,
  onRefresh
}) => {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedZoneFilter, setSelectedZoneFilter] = useState('ALL');
  
  // Modal states
  const [assigningWard, setAssigningWard] = useState<string | null>(null);
  const [selectedOfficerId, setSelectedOfficerId] = useState<string>('');
  const [isNewOfficerModalOpen, setIsNewOfficerModalOpen] = useState(false);
  const [targetWardForNewOfficer, setTargetWardForNewOfficer] = useState<string>('');

  // Form for quick creating Ward Head
  const [newOfficerName, setNewOfficerName] = useState('');
  const [newOfficerUsername, setNewOfficerUsername] = useState('');
  const [newOfficerPassword, setNewOfficerPassword] = useState('WardHead@123');
  const [modalSuccess, setModalSuccess] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const refreshData = async () => {
    setIsLoading(true);
    const u = await fetchManagedUsers();
    setUsers(u);
    setIsLoading(false);
    if (onRefresh) onRefresh();
  };

  useEffect(() => {
    refreshData();
  }, []);

  // Compute all Wards data with officer assignment and complaint stats
  const wardsList: WardData[] = useMemo(() => {
    return MUNICIPAL_WARDS.map((wardFullStr) => {
      // Parse Code and Localities e.g. "Ward K-West (Andheri West, Vile Parle West, Juhu, Versova)"
      const match = wardFullStr.match(/^(Ward [A-Z0-9-]+|\w+ [A-Za-z]+)\s*(?:\((.*)\))?$/);
      const code = match ? match[1] : wardFullStr.split(' ')[0] || wardFullStr;
      const localities = match && match[2] ? match[2] : wardFullStr;
      const zoneInfo = WARD_ZONES[wardFullStr] || { zone: 'Mumbai Metropolitan', population: '5.0 Lakhs' };

      // Find assigned ward head
      const headOfficer = users.find(u => 
        (u.role === 'WARD_HEAD' || u.role === 'ZONAL_ADMIN') &&
        (u.wardJurisdiction === wardFullStr || u.wardJurisdiction?.includes(code))
      );

      // Officers in ward
      const totalOfficers = users.filter(u => 
        (u.role === 'OFFICER' || u.role === 'DEPARTMENT_HEAD') &&
        (u.wardJurisdiction === wardFullStr || u.wardJurisdiction?.includes(code))
      ).length;

      // Workers in ward
      const totalWorkers = users.filter(u => 
        u.role === 'WORKER' &&
        (u.wardJurisdiction === wardFullStr || u.wardJurisdiction?.includes(code))
      ).length;

      // Grievances in ward
      const wardGrievances = grievances.filter(g => 
        g.wardJurisdiction === wardFullStr || 
        (g.wardJurisdiction && g.wardJurisdiction.includes(code)) ||
        (g.location?.ward && g.location.ward.toLowerCase().includes(code.toLowerCase())) ||
        (g.location?.landmark && g.location.landmark.toLowerCase().includes(code.toLowerCase()))
      );

      const activeComplaints = wardGrievances.filter(g => g.status !== 'RESOLVED').length;
      const resolvedComplaints = wardGrievances.filter(g => g.status === 'RESOLVED').length;
      const totalComplaints = wardGrievances.length;
      const slaRate = totalComplaints > 0 ? Math.round((resolvedComplaints / totalComplaints) * 100) : 92;

      return {
        name: wardFullStr,
        code,
        zone: zoneInfo.zone,
        localities,
        populationEst: zoneInfo.population,
        headOfficer,
        totalOfficers,
        totalWorkers,
        activeComplaints,
        resolvedComplaints,
        slaRate
      };
    });
  }, [users, grievances]);

  // Unique Zones list for filter
  const zonesList = useMemo(() => {
    const zones = new Set<string>();
    Object.values(WARD_ZONES).forEach(z => zones.add(z.zone));
    return Array.from(zones);
  }, []);

  // Filtered wards
  const filteredWards = useMemo(() => {
    return wardsList.filter(w => {
      const matchesSearch = 
        searchTerm === '' ||
        w.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        w.localities.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (w.headOfficer && w.headOfficer.fullName.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesZone = selectedZoneFilter === 'ALL' || w.zone === selectedZoneFilter;

      return matchesSearch && matchesZone;
    });
  }, [wardsList, searchTerm, selectedZoneFilter]);

  // Overall Ward Stats
  const totalWardsCount = wardsList.length;
  const assignedWardsCount = wardsList.filter(w => !!w.headOfficer).length;
  const totalFieldForce = users.filter(u => u.role === 'WORKER' || u.role === 'OFFICER').length;
  const avgSla = Math.round(wardsList.reduce((acc, w) => acc + w.slaRate, 0) / (wardsList.length || 1));

  // Available Officers to assign as Ward Head
  const assignableOfficers = useMemo(() => {
    return users.filter(u => u.role === 'WARD_HEAD' || u.role === 'ZONAL_ADMIN' || u.role === 'OFFICER' || u.role === 'ADMIN');
  }, [users]);

  // Handle Assign Officer to Ward
  const handleSaveWardOfficer = async () => {
    if (!assigningWard || !selectedOfficerId) return;
    try {
      const officer = users.find(u => u.id === selectedOfficerId);
      if (!officer) return;

      await apiUpdateManagedUser(officer.id, {
        wardJurisdiction: assigningWard,
        role: officer.role === 'OFFICER' ? 'WARD_HEAD' : officer.role
      });

      setAssigningWard(null);
      setSelectedOfficerId('');
      await refreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to assign ward head');
    }
  };

  // Handle Create New Ward Head
  const handleCreateNewWardHead = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setModalSuccess(null);

    if (!newOfficerName.trim() || !newOfficerUsername.trim() || !newOfficerPassword.trim()) {
      setModalError('Please fill in all mandatory fields.');
      return;
    }

    try {
      await apiCreateManagedUser({
        username: newOfficerUsername.trim().toLowerCase(),
        passwordPlain: newOfficerPassword.trim(),
        fullName: newOfficerName.trim(),
        email: `${newOfficerUsername.trim()}@mumbai.gov.in`,
        phone: '+91 98200 11223',
        role: 'WARD_HEAD',
        department: 'Ward Administration & Public Works',
        wardJurisdiction: targetWardForNewOfficer,
        createdByRole: userSession?.role === 'ADMIN' ? 'ADMIN' : 'ZONAL_ADMIN',
        createdByUsername: userSession?.username || 'admin',
      });

      setModalSuccess(`Ward Head '${newOfficerName}' assigned successfully!`);
      await refreshData();
      setTimeout(() => {
        setIsNewOfficerModalOpen(false);
        setNewOfficerName('');
        setNewOfficerUsername('');
        setModalSuccess(null);
      }, 1000);
    } catch (err: any) {
      setModalError(err.message || 'Failed to create Ward Head.');
    }
  };

  return (
    <div className="bg-surface text-foreground rounded-xl p-5 sm:p-7 border border-surface-border shadow-xl space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 border-b border-surface-border pb-6">
        <div className="space-y-1.5">
          <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground font-medium">
            24 Wards Active
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium tracking-tight text-foreground">
              Municipal Ward Governance & Boundaries
            </h2>
            <SpeakButton
              text={`Municipal Ward Governance and Boundaries. ${totalWardsCount} total administrative wards, ${assignedWardsCount} appointed ward heads, ${totalFieldForce} assigned field staff, and ${avgSla} percent city-wide resolution SLA.`}
              label="Read ward governance summary aloud"
              size="sm"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Monitor municipal wards, appoint Ward Executive Officers, and track zonal resolution health.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={refreshData}
            className="p-2.5 bg-surface border border-surface-border hover:bg-surface-hover text-muted-foreground hover:text-foreground rounded-full transition-colors cursor-pointer"
            title="Refresh Ward Data"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#7d6340] dark:text-[#d4b98c]' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              setTargetWardForNewOfficer(MUNICIPAL_WARDS[0]);
              setIsNewOfficerModalOpen(true);
            }}
            className="px-4 py-2.5 bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110] hover:opacity-90 text-xs font-semibold rounded-full shadow-xs flex items-center gap-2 transition-all cursor-pointer active:scale-95"
          >
            <UserPlus className="w-4 h-4" />
            <span>Appoint Ward Officer</span>
          </button>
        </div>
      </div>

      {/* Ward Metric Stats — Unboxed Editorial Ledger */}
      <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-surface-border divide-y sm:divide-y-0 sm:divide-x divide-surface-border">
        <div className="py-4 px-3 first:pl-0">
          <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground font-medium">Administrative Wards</div>
          <div className="font-editorial text-2xl font-medium tabular-nums text-foreground mt-1">{totalWardsCount}</div>
        </div>
        <div className="py-4 px-3">
          <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground font-medium">Appointed Ward Heads</div>
          <div className="font-editorial text-2xl font-medium tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">{assignedWardsCount} <span className="font-sans text-xs text-muted-foreground font-normal">/ {totalWardsCount}</span></div>
        </div>
        <div className="py-4 px-3">
          <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground font-medium">Assigned Field Force</div>
          <div className="font-editorial text-2xl font-medium tabular-nums text-[#7d6340] dark:text-[#d4b98c] mt-1">{totalFieldForce} <span className="font-sans text-xs text-muted-foreground font-normal">Staff</span></div>
        </div>
        <div className="py-4 px-3">
          <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground font-medium">City-Wide SLA</div>
          <div className="font-editorial text-2xl font-medium tabular-nums text-foreground mt-1">{avgSla}%</div>
        </div>
      </div>

      {/* Search and Zone Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between bg-surface-hover/40 p-2.5 rounded-2xl border border-surface-border">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search ward by name (e.g. K-West, Bandra, Colaba, Malad) or officer..."
            className="w-full bg-surface border border-surface-border rounded-xl pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand-500 font-medium"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-surface border border-surface-border rounded-xl px-3 py-1.5 text-xs">
            <Filter className="w-3.5 h-3.5 text-muted-foreground" />
            <select
              value={selectedZoneFilter}
              onChange={(e) => setSelectedZoneFilter(e.target.value)}
              className="bg-transparent text-foreground focus:outline-none font-semibold text-xs cursor-pointer"
            >
              <option value="ALL" className="bg-surface">All Zonal Regions</option>
              {zonesList.map(z => (
                <option key={z} value={z} className="bg-surface">{z}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Wards Grid Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredWards.map((w) => (
          <div 
            key={w.name}
            className="rounded-2xl border border-surface-border bg-surface p-4 flex flex-col justify-between hover:border-brand-500/40 hover:shadow-md transition-all space-y-3.5 group"
          >
            {/* Top row: Code & Zone badge */}
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20 font-mono">
                    {w.code}
                  </span>
                  <h3 className="font-bold text-sm text-foreground mt-1.5 group-hover:text-brand-500 transition-colors">
                    {w.name}
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-hover text-muted-foreground border border-surface-border">
                  {w.zone.split(' ')[0]} {w.zone.split(' ')[1] || ''}
                </span>
              </div>

              <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                📍 {w.localities}
              </p>
            </div>

            {/* Middle row: Assigned Head Officer */}
            <div className="p-2.5 rounded-xl bg-surface-hover/70 border border-surface-border space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground font-medium flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-brand-500 dark:text-brand-400" />
                  <span>Ward Executive Head:</span>
                </span>
                {w.headOfficer ? (
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    Assigned
                  </span>
                ) : (
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    Vacant
                  </span>
                )}
              </div>

              {w.headOfficer ? (
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-foreground text-xs">{w.headOfficer.fullName}</div>
                    <div className="text-[10px] font-mono text-muted-foreground">{w.headOfficer.username}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAssigningWard(w.name);
                      setSelectedOfficerId(w.headOfficer?.id || '');
                    }}
                    className="p-1.5 text-muted-foreground hover:text-brand-500 hover:bg-surface rounded-lg transition-colors cursor-pointer"
                    title="Change Assigned Officer"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-[11px] text-muted-foreground italic">No Ward Head currently assigned</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAssigningWard(w.name);
                      setSelectedOfficerId('');
                    }}
                    className="px-2 py-1 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-[10px] font-bold transition-all cursor-pointer"
                  >
                    + Assign
                  </button>
                </div>
              )}
            </div>

            {/* Bottom row: Complaints & SLA metrics */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs pt-1 border-t border-surface-border">
              <div className="p-1.5 rounded-lg bg-surface-hover/50">
                <div className="text-[10px] text-muted-foreground">Active Issues</div>
                <div className="font-bold text-amber-500 text-xs mt-0.5">{w.activeComplaints}</div>
              </div>
              <div className="p-1.5 rounded-lg bg-surface-hover/50">
                <div className="text-[10px] text-muted-foreground">Field Staff</div>
                <div className="font-bold text-foreground text-xs mt-0.5">{w.totalOfficers + w.totalWorkers}</div>
              </div>
              <div className="p-1.5 rounded-lg bg-surface-hover/50">
                <div className="text-[10px] text-muted-foreground">SLA Rate</div>
                <div className="font-bold text-emerald-500 text-xs mt-0.5">{w.slaRate}%</div>
              </div>
            </div>

          </div>
        ))}
      </div>

      {/* Modal: Quick Assign Existing Officer */}
      {assigningWard && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-surface border border-surface-border rounded-xl max-w-md w-full p-6 shadow-lg space-y-4 text-foreground">
            <div className="flex justify-between items-center border-b border-surface-border pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-brand-500 dark:text-brand-400" />
                <h3 className="font-bold text-sm text-foreground">Appoint Ward Executive</h3>
              </div>
              <button
                type="button"
                onClick={() => setAssigningWard(null)}
                className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-surface-hover cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <p className="text-muted-foreground">
                Select an officer to appoint as the designated Executive Head for:
              </p>
              <div className="p-2.5 rounded-xl bg-brand-500/10 border border-brand-500/20 font-bold text-brand-600 dark:text-brand-400">
                {assigningWard}
              </div>

              <div className="pt-2">
                <label className="block text-foreground font-semibold mb-1">Select Officer</label>
                <select
                  value={selectedOfficerId}
                  onChange={(e) => setSelectedOfficerId(e.target.value)}
                  className="w-full bg-surface border border-surface-border rounded-xl px-3 py-2 text-foreground font-medium focus:outline-none focus:border-brand-500 cursor-pointer"
                >
                  <option value="">-- Choose from registered officers --</option>
                  {assignableOfficers.map(o => (
                    <option key={o.id} value={o.id}>
                      {o.fullName} ({o.username}) - {o.role} [{o.wardJurisdiction || 'Unassigned'}]
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-surface-border">
              <button
                type="button"
                onClick={() => {
                  const target = assigningWard;
                  setAssigningWard(null);
                  setTargetWardForNewOfficer(target);
                  setIsNewOfficerModalOpen(true);
                }}
                className="text-xs text-brand-500 dark:text-brand-400 hover:underline font-semibold cursor-pointer"
              >
                + Create New Ward Head
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAssigningWard(null)}
                  className="px-3 py-1.5 rounded-xl bg-surface hover:bg-surface-hover border border-surface-border text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!selectedOfficerId}
                  onClick={handleSaveWardOfficer}
                  className="px-4 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer transition-all"
                >
                  Save Assignment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Create Brand New Ward Head for Ward */}
      {isNewOfficerModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-surface border border-surface-border rounded-xl max-w-md w-full p-6 shadow-lg space-y-4 text-foreground">
            <div className="flex justify-between items-center border-b border-surface-border pb-3">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-brand-500 dark:text-brand-400" />
                <h3 className="font-bold text-sm text-foreground">Create & Appoint Ward Head</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNewOfficerModalOpen(false)}
                className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-surface-hover cursor-pointer"
              >
                ✕
              </button>
            </div>

            {modalError && (
              <div className="p-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 rounded-xl text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            {modalSuccess && (
              <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-xl text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{modalSuccess}</span>
              </div>
            )}

            <form onSubmit={handleCreateNewWardHead} className="space-y-3 text-xs">
              <div>
                <label className="block text-foreground font-semibold mb-1">Assigned Municipal Ward</label>
                <select
                  value={targetWardForNewOfficer}
                  onChange={(e) => setTargetWardForNewOfficer(e.target.value)}
                  className="w-full bg-surface border border-surface-border rounded-xl px-3 py-2 font-medium focus:outline-none focus:border-brand-500 cursor-pointer"
                >
                  {MUNICIPAL_WARDS.map(w => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-foreground font-semibold mb-1">Ward Officer Full Name *</label>
                <input
                  type="text"
                  required
                  value={newOfficerName}
                  onChange={(e) => setNewOfficerName(e.target.value)}
                  placeholder="e.g. Ramesh Patil (Assistant Commissioner)"
                  className="w-full bg-surface border border-surface-border rounded-xl px-3 py-2 font-medium focus:outline-none focus:border-brand-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-foreground font-semibold mb-1">Username / ID *</label>
                  <input
                    type="text"
                    required
                    value={newOfficerUsername}
                    onChange={(e) => setNewOfficerUsername(e.target.value)}
                    placeholder="e.g. wardhead.keast"
                    className="w-full bg-surface border border-surface-border rounded-xl px-3 py-2 font-mono focus:outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-foreground font-semibold mb-1">Password *</label>
                  <input
                    type="text"
                    required
                    value={newOfficerPassword}
                    onChange={(e) => setNewOfficerPassword(e.target.value)}
                    className="w-full bg-surface border border-surface-border rounded-xl px-3 py-2 font-mono text-brand-500 dark:text-brand-400 font-bold focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-surface-border">
                <button
                  type="button"
                  onClick={() => setIsNewOfficerModalOpen(false)}
                  className="px-4 py-2 bg-surface hover:bg-surface-hover border border-surface-border text-foreground rounded-xl font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-brand-600 hover:bg-brand-500 text-white font-bold rounded-xl shadow-md cursor-pointer"
                >
                  Create & Appoint
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
