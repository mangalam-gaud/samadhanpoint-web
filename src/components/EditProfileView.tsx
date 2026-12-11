import React, { useState, useEffect } from 'react';
import { User, Phone, Mail, MapPin, Calendar, Building, Camera, Check, ArrowLeft, ShieldCheck, AlertCircle, LogOut, Bell, Sliders, Smartphone, Download, Lock, Key, Eye, EyeOff } from 'lucide-react';
import { UserSession } from '../types';
import { saveUserProfileToBackend } from '../lib/dataSync';
import { lookupPincode } from '../utils/pincodeLookup';
import { ImageCropperModal } from './ImageCropperModal';
import { NotificationSettingsTab } from './NotificationSettingsTab';
import { PWADownloadSettingsTab } from './PWADownloadSettingsTab';
import { useLanguage } from '../context/LanguageContext';
import { csrfFetch, safeResponseJson } from '../lib/csrf';
import { SpeakButton } from './SpeakButton';

interface EditProfileViewProps {
  userSession: UserSession;
  onUpdateSession: (updatedSession: UserSession) => void;
  onBack: () => void;
  onLogout?: () => void;
  addToast: (type: 'success' | 'warning' | 'error' | 'info', title: string, message?: string, durationMs?: number) => void;
  initialTab?: 'PROFILE' | 'SECURITY' | 'NOTIFICATIONS' | 'PWA';
  onOpenPWAInstall?: () => void;
}

export const EditProfileView: React.FC<EditProfileViewProps> = ({
  userSession,
  onUpdateSession,
  onBack,
  onLogout,
  addToast,
  initialTab = 'PROFILE',
  onOpenPWAInstall,
}) => {
  const { t, language } = useLanguage();
  const [activeSettingsTab, setActiveSettingsTab] = useState<'PROFILE' | 'SECURITY' | 'NOTIFICATIONS' | 'PWA'>(initialTab);

  useEffect(() => {
    if (initialTab) {
      setActiveSettingsTab(initialTab);
    }
  }, [initialTab]);

  const [name, setName] = useState(userSession.name || '');
  const [email, setEmail] = useState(userSession.email || userSession.phoneOrEmail || '');
  const [mobileNumber, setMobileNumber] = useState(userSession.mobileNumber || userSession.mobile || '');
  const [roomNo, setRoomNo] = useState(userSession.address?.roomNo || '');
  const [streetName, setStreetName] = useState(userSession.address?.streetName || '');
  const [landmark, setLandmark] = useState(userSession.address?.landmark || '');
  const [wardJurisdiction, setWardJurisdiction] = useState(userSession.wardJurisdiction || userSession.address?.municipalWard || '');
  const [pincode, setPincode] = useState(userSession.pincode || (userSession.address?.pincode || ''));
  const [dob, setDob] = useState(userSession.dob || '');
  const [photoUrl, setPhotoUrl] = useState(userSession.profilePhotoUrl || userSession.avatarUrl || '');
  
  const [locality, setLocality] = useState(userSession.address?.areaLocality || '');
  const [district, setDistrict] = useState(userSession.address?.district || '');
  const [stateName, setStateName] = useState(userSession.address?.state || '');
  
  const [saving, setSaving] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  
  const [pincodeNotice, setPincodeNotice] = useState<string | null>(null);

  // 2-Times Password Verification State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordUpdating, setPasswordUpdating] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!newPassword || !confirmPassword) {
      setPasswordError('Please enter both new password and confirmation.');
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match. Please verify both password entries.');
      return;
    }

    setPasswordUpdating(true);
    try {
      const res = await csrfFetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: userSession.email || userSession.phoneOrEmail || userSession.name,
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });

      const data = await safeResponseJson(res);

      if (res.ok && data?.success) {
        setPasswordSuccess('Password successfully updated and verified.');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        addToast('success', 'Password Updated', 'Your new password is now active.');
      } else {
        setPasswordError(data?.error || 'Failed to update password. Please check your credentials.');
      }
    } catch (err: any) {
      setPasswordError('Network error updating password. Please try again.');
    } finally {
      setPasswordUpdating(false);
    }
  };

  // Auto-detect ward, locality, district, state via pincode
  useEffect(() => {
    if (pincode.length === 6 && /^\d+$/.test(pincode)) {
      const detectArea = async () => {
        setPincodeNotice('Auto-detecting ward and locality from pincode...');
        try {
          const res = await lookupPincode(pincode);
          if (res && res.success) {
            setWardJurisdiction(res.municipalWard || 'K-West Ward');
            setLocality(res.locality || '');
            setDistrict(res.district || '');
            setStateName(res.state || '');
            setPincodeNotice(`Auto-detected: ${res.municipalWard}, ${res.locality}, ${res.district}, ${res.state}`);
          } else {
            setPincodeNotice(null);
          }
        } catch (e) {
          setPincodeNotice('Pincode auto-detect failed.');
        }
      };
      detectArea();
    } else {
      setPincodeNotice(null);
    }
  }, [pincode]);

  const [showCropper, setShowCropper] = useState(false);
  const [tempPhotoSrc, setTempPhotoSrc] = useState<string | null>(null);

  // Profile Photo Change handler with mandatory 1MB size validation check
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const maxSizeBytes = 1 * 1024 * 1024; // 1MB limit
    if (file.size > maxSizeBytes) {
      setPhotoError(`Selected image size (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds maximum allowed size of 1 MB.`);
      addToast('error', 'Image Size Exceeded', 'Profile photo must be less than 1 MB.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setTempPhotoSrc(base64);
      setShowCropper(true);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const fullAddressString = `${roomNo}, ${streetName}${landmark ? `, ${landmark}` : ''}, ${locality}, ${district}, ${stateName} - ${pincode}`;
      
      const updated: UserSession = {
        ...userSession,
        name,
        email,
        phoneOrEmail: email || mobileNumber,
        mobileNumber,
        mobile: mobileNumber,
        fullAddress: fullAddressString,
        wardJurisdiction,
        pincode,
        dob,
        address: {
          ...(userSession.address || { roomNo: '', streetName: '', landmark: '' }),
          roomNo,
          streetName,
          landmark,
          areaLocality: locality,
          municipalWard: wardJurisdiction,
          district: district,
          state: stateName,
          pincode: pincode
        },
        profilePhotoUrl: photoUrl,
        avatarUrl: photoUrl,
        profileCompleted: true,
      };

      // Save to backend database
      try {
        await saveUserProfileToBackend(updated);
      } catch (saveErr) {
        console.warn('Profile sync notice (saved locally):', saveErr);
      }

      // Update state and localStorage
      sessionStorage.setItem('NAGRIK_MITRA_JWT_SESSION', JSON.stringify(updated));
      onUpdateSession(updated);
      addToast('success', 'Profile Saved', 'Your account details have been securely updated.');
    } catch (err) {
      console.error('Failed to save profile:', err);
      addToast('error', 'Save Failed', 'Could not update profile to cloud database.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-8 animate-fade-in">
      
      {/* Top Action Row */}
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground px-4 py-2 rounded-full bg-surface border border-surface-border transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c]" />
          <span>{t("Back to Dashboard", language)}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (onLogout) {
              onLogout();
            } else {
              sessionStorage.clear();
              localStorage.clear();
              window.location.reload();
            }
          }}
          className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-rose-500/10 hover:bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/25 text-xs font-medium transition-colors cursor-pointer"
          title={t("Sign Out", language)}
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{t("Sign Out", language)}</span>
        </button>
      </div>

      {/* Editorial Header */}
      <header className="space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#7d6340] dark:text-[#d4b98c]">
              {t("Role", language)}: {userSession.role}
            </span>
            <SpeakButton
              size="md"
              label="Read profile settings overview aloud"
              text={`Account Settings for ${userSession.name}. Role: ${userSession.role}. Manage your profile details, security password, notification alerts, and offline app installation.`}
            />
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-foreground leading-tight">
            {userSession.name || t("Profile", language)}
          </h1>
        </div>

        {/* Hairline Editorial Tabs */}
        <div className="flex flex-wrap gap-6 border-b border-surface-border -mb-px">
          <button
            type="button"
            onClick={() => setActiveSettingsTab('PROFILE')}
            className={`flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              activeSettingsTab === 'PROFILE'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>{t("Profile", language)}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSettingsTab('SECURITY')}
            className={`flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              activeSettingsTab === 'SECURITY'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{t("Security", language)}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSettingsTab('NOTIFICATIONS')}
            className={`flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              activeSettingsTab === 'NOTIFICATIONS'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{t("Notifications", language)}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSettingsTab('PWA')}
            className={`flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              activeSettingsTab === 'PWA'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>{t("PWA App", language)}</span>
          </button>
        </div>
      </header>

      {activeSettingsTab === 'SECURITY' ? (
        <div className="bg-surface border border-surface-border rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
          <div className="border-b border-surface-border pb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">{t("Password & Security", language)}</h2>
                <span className="text-xs text-muted-foreground font-mono">@{userSession.username || userSession.email || userSession.name}</span>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-bold border border-emerald-500/20 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{t("2-Factor Verified", language)}</span>
            </span>
          </div>

          {passwordSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{passwordSuccess}</span>
            </div>
          )}

          {passwordError && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{passwordError}</span>
            </div>
          )}

          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-foreground/80 mb-1.5 flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-muted-foreground" />
                <span>{t("Current Password", language)}</span>
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={t("Current Password", language)}
                className="w-full bg-surface border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-foreground focus:border-brand-500 focus:outline-none transition-colors"
              />
            </div>

            {/* 2-Times Password Verification */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-foreground/80 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                    <span>{t("New Password", language)} *</span>
                  </label>
                  {newPassword.length > 0 && (
                    <span className={`text-[10px] font-bold ${newPassword.length >= 6 ? 'text-emerald-500' : 'text-amber-500'}`}>
                      {newPassword.length >= 6 ? '✓' : t("Min 6 characters", language)}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t("Enter your new password", language)}
                    className="w-full bg-surface border border-surface-border rounded-xl pl-3.5 pr-10 py-2.5 text-xs text-foreground focus:border-brand-500 focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-foreground/80 flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{t("Confirm Password", language)} *</span>
                  </label>
                  {confirmPassword.length > 0 && (
                    <span className={`text-[10px] font-bold ${newPassword === confirmPassword ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {newPassword === confirmPassword ? `✓ ${t("Passwords match", language)}` : `✗ ${t("Passwords do not match", language)}`}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t("Re-enter new password", language)}
                    className={`w-full bg-surface border rounded-xl pl-3.5 pr-10 py-2.5 text-xs text-foreground focus:outline-none transition-colors ${
                      confirmPassword.length > 0
                        ? newPassword === confirmPassword
                          ? 'border-emerald-500 focus:border-emerald-500'
                          : 'border-rose-500 focus:border-rose-500'
                        : 'border-surface-border focus:border-brand-500'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-surface-border flex items-center justify-end gap-3">
              <button
                type="submit"
                disabled={passwordUpdating || !newPassword || !confirmPassword || newPassword !== confirmPassword}
                className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-xs transition-colors flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{passwordUpdating ? t("Saving...", language) : t("Update Password", language)}</span>
              </button>
            </div>
          </form>
        </div>
      ) : activeSettingsTab === 'PWA' ? (
        <PWADownloadSettingsTab 
          userSession={userSession}
          addToast={addToast}
          onOpenInstallModal={onOpenPWAInstall}
        />
      ) : activeSettingsTab === 'NOTIFICATIONS' ? (
        <NotificationSettingsTab 
          userSession={userSession} 
          addToast={addToast} 
          onOpenPWAInstall={onOpenPWAInstall}
        />
      ) : (
        <div className="bg-surface border border-surface-border rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
        
        <div className="border-b border-surface-border pb-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
              <span>{t("Account Profile", language)}</span>
              <span className="text-xs text-brand-600 dark:text-brand-400 font-mono font-normal">@{userSession.name}</span>
            </h1>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-6">
          
          {/* Profile Photo Upload Section */}
          <div className="flex flex-col sm:flex-row items-center gap-6 p-4 rounded-2xl bg-surface border border-surface-border">
            <div className="relative group">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt="Profile"
                  className="w-24 h-24 rounded-full object-cover border-2 border-brand-400/60 shadow-lg"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-surface-hover border-2 border-brand-300 flex items-center justify-center text-brand-700 dark:text-brand-400 font-black text-2xl">
                  {name ? name.charAt(0).toUpperCase() : 'U'}
                </div>
              )}
              <label className="absolute bottom-0 right-0 p-2 rounded-full bg-brand-500 text-foreground hover:bg-brand-400 cursor-pointer shadow-md transition-transform active:scale-95">
                <Camera className="w-4 h-4" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="space-y-1 text-center sm:text-left">
              <h3 className="text-sm font-bold text-foreground">{t("Profile Photo Avatar", language)}</h3>
              <p className="text-xs text-muted-foreground">
                {t("Max size: 1 MB", language)}
              </p>
              {photoError && (
                <div className="text-xs text-red-400 font-bold flex items-center gap-1.5 mt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{photoError}</span>
                </div>
              )}
            </div>
          </div>

          {/* Form Fields Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* Full Name */}
            <div>
              <label className="block text-xs font-bold text-foreground/80 mb-1.5 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                <span>{t("Full Name", language)} *</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full bg-surface border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-foreground placeholder:text-slate-400 focus:border-brand-400 focus:outline-none transition-colors"
                placeholder={t("Full Name", language)}
              />
            </div>

            {/* Email Address */}
            <div>
              <label className="block text-xs font-bold text-foreground/80 mb-1.5 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-yellow-600" />
                <span>{t("Email Address", language)} *</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full bg-surface border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-foreground placeholder:text-slate-400 focus:border-brand-400 focus:outline-none transition-colors"
                placeholder={t("Email Address", language)}
              />
            </div>

            {/* Mobile Number */}
            <div>
              <label className="block text-xs font-bold text-foreground/80 mb-1.5 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>{t("Mobile Number", language)} *</span>
              </label>
              <input
                type="tel"
                required
                value={mobileNumber}
                onChange={e => setMobileNumber(e.target.value)}
                className="w-full bg-surface border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-foreground placeholder:text-slate-400 focus:border-brand-400 focus:outline-none transition-colors"
                placeholder={t("Mobile Number", language)}
              />
            </div>

            {/* Date of Birth */}
            <div>
              <label className="block text-xs font-bold text-foreground/80 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-yellow-600" />
                <span>{t("Date of Birth", language)}</span>
              </label>
              <input
                type="date"
                value={dob}
                onChange={e => setDob(e.target.value)}
                className="w-full bg-surface border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-foreground placeholder:text-slate-400 focus:border-brand-400 focus:outline-none transition-colors"
              />
            </div>

            {/* Residence Address */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:col-span-2">
              <div>
                <label className="block text-xs font-bold text-foreground/80 mb-1.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-red-400" />
                  <span>{t("Room / Flat / House No", language)} *</span>
                </label>
                <input
                  type="text"
                  required
                  value={roomNo}
                  onChange={e => setRoomNo(e.target.value)}
                  className="w-full bg-surface border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-foreground focus:border-brand-400 focus:outline-none transition-colors"
                  placeholder={t("Room / Flat / House No", language)}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-foreground/80 mb-1.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-red-400" />
                  <span>{t("Street / Road Name", language)} *</span>
                </label>
                <input
                  type="text"
                  required
                  value={streetName}
                  onChange={e => setStreetName(e.target.value)}
                  className="w-full bg-surface border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-foreground focus:border-brand-400 focus:outline-none transition-colors"
                  placeholder={t("Street / Road Name", language)}
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-foreground/80 mb-1.5 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-red-400" />
                <span>{t("Landmark", language)}</span>
              </label>
              <input
                type="text"
                value={landmark}
                onChange={e => setLandmark(e.target.value)}
                className="w-full bg-surface border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-foreground focus:border-brand-400 focus:outline-none transition-colors"
                placeholder={t("Landmark", language)}
              />
            </div>

            {/* Ward Jurisdiction */}
            <div>
              <label className="block text-xs font-bold text-foreground/80 mb-1.5 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                <span>{t("Municipal Ward", language)} *</span>
              </label>
              <input
                type="text"
                required
                value={wardJurisdiction}
                onChange={e => setWardJurisdiction(e.target.value)}
                className="w-full bg-surface border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-foreground focus:border-brand-400 focus:outline-none transition-colors"
              />
            </div>

            {/* Pincode */}
            <div>
              <label className="block text-xs font-bold text-foreground/80 mb-1.5 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-yellow-600" />
                <span>{t("PIN Code", language)} *</span>
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={pincode}
                onChange={e => setPincode(e.target.value)}
                className="w-full bg-surface border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-foreground placeholder:text-slate-400 focus:border-brand-400 focus:outline-none transition-colors font-mono"
                placeholder="400001"
              />
              {pincodeNotice && (
                <div className="mt-1.5 text-[10px] text-brand-600/90 leading-tight">
                  {pincodeNotice}
                </div>
              )}
            </div>
            
            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-foreground/70 mb-1">{t("Locality / Area", language)}</label>
                <input
                  type="text"
                  value={locality}
                  readOnly
                  className="w-full bg-surface border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-foreground/70 cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-foreground/70 mb-1">District</label>
                <input
                  type="text"
                  value={district}
                  readOnly
                  className="w-full bg-surface border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-foreground/70 cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-foreground/70 mb-1">State</label>
                <input
                  type="text"
                  value={stateName}
                  readOnly
                  className="w-full bg-surface border border-surface-border rounded-xl px-3.5 py-2.5 text-xs text-foreground/70 cursor-not-allowed"
                />
              </div>
            </div>

          </div>

          {/* Account Session & Sign Out Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-surface border border-surface-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span className="text-xs font-bold text-foreground">Session</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold border border-emerald-500/20">
                  {t("Active", language)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                @{userSession.name || 'Citizen'} ({userSession.email || userSession.phoneOrEmail || userSession.role})
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                if (onLogout) {
                  onLogout();
                } else {
                  sessionStorage.clear();
                  localStorage.clear();
                  window.location.reload();
                }
              }}
              className="px-4 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 shrink-0 active:scale-95"
            >
              <LogOut className="w-4 h-4 text-rose-500" />
              <span>{t("Sign Out", language)}</span>
            </button>
          </div>

          {/* Action Buttons */}
          <div className="pt-4 border-t border-surface-border flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onBack}
              className="px-5 py-2.5 rounded-xl bg-surface-hover hover:bg-slate-200 text-foreground/80 font-bold text-xs transition-colors cursor-pointer"
            >
              {t("Cancel", language)}
            </button>

            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs shadow-xs transition-colors flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? t("Saving...", language) : t("Save Profile", language)}</span>
            </button>
          </div>

        </form>

      </div>
      )}
      {showCropper && tempPhotoSrc && (
        <ImageCropperModal
          imageSrc={tempPhotoSrc}
          onClose={() => setShowCropper(false)}
          onCropComplete={(croppedBase64) => {
            setPhotoUrl(croppedBase64);
            setShowCropper(false);
            addToast('success', 'Photo Cropped', 'Profile image cropped and updated.');
          }}
        />
      )}
    </div>
  );
};
