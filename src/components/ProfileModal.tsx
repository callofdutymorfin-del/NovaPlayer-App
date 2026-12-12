import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, CheckCircle2, Clock, Trash2, Upload, User, X } from 'lucide-react';
import { UserProfile } from '../types/media';
import {
  AVATAR_PRESETS,
  compressAvatarImageFile,
  getAvatarPreset,
  getProfileInitials,
} from '../services/profileService';
import { useI18n } from '../i18n/I18nContext';

interface ProfileModalProps {
  isOpen: boolean;
  profile: UserProfile;
  libraryCount: number;
  onSaveProfile: (updated: UserProfile) => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  profile,
  libraryCount,
  onSaveProfile,
  onClose,
}) => {
  const { t, formatWatchTime } = useI18n();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | undefined>(profile.avatarDataUrl);
  const [avatarPresetId, setAvatarPresetId] = useState(profile.avatarPresetId);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isProcessingAvatar, setIsProcessingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDisplayName(profile.displayName);
      setAvatarDataUrl(profile.avatarDataUrl);
      setAvatarPresetId(profile.avatarPresetId);
      setUploadError(null);
    }
  }, [isOpen, profile]);

  const activePreset = getAvatarPreset(avatarPresetId);
  const previewInitials = getProfileInitials(displayName || 'Guest');

  const handleAvatarUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setUploadError(null);
    setIsProcessingAvatar(true);
    try {
      const compressed = await compressAvatarImageFile(file);
      setAvatarDataUrl(compressed);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to load image file.');
    } finally {
      setIsProcessingAvatar(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = displayName.trim().slice(0, 40) || 'Guest';
    onSaveProfile({
      ...profile,
      displayName: cleaned,
      avatarDataUrl,
      avatarPresetId,
      updatedAt: Date.now(),
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-modal-title"
          data-testid="profile-editor-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{
              boxShadow: '0 24px 80px rgba(0, 0, 0, 0.88), 0 0 40px rgba(var(--accent-rgb), 0.22)',
            }}
            className="relative w-full max-w-[460px] rounded-2xl bg-[#0D0D1A]/95 border border-[rgba(var(--accent-secondary-rgb),0.35)] p-6"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={t('window.close')}
              className="absolute top-4 end-4 p-1.5 rounded-lg text-[#9999AB] hover:text-white hover:bg-white/[0.08] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-9 h-9 rounded-xl bg-[rgba(var(--accent-rgb),0.2)] border border-[rgba(var(--accent-secondary-rgb),0.35)] flex items-center justify-center shrink-0">
                <User className="w-4 h-4 text-[var(--accent-soft)]" />
              </div>
              <div>
                <h2 id="profile-modal-title" className="text-[17px] font-bold text-[#F5F5FA]">
                  {t('profile.editTitle')}
                </h2>
                <p className="text-[12px] text-[#9999AB]">
                  {t('profile.editSubtitle')}
                </p>
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-5">
              {/* Avatar Preview & Upload Controls */}
              <div className="flex items-center gap-4 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07]">
                <div
                  className="relative w-16 h-16 rounded-full shrink-0 ring-2 ring-[rgba(var(--accent-secondary-rgb),0.72)] ring-offset-2 ring-offset-[#0D0D1A] overflow-hidden"
                  style={{ boxShadow: '0 0 20px rgba(var(--accent-rgb), 0.45)' }}
                >
                  {avatarDataUrl ? (
                    <img
                      src={avatarDataUrl}
                      alt={`${displayName || 'Guest'} avatar`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center text-[20px] font-bold tracking-wide select-none"
                      style={{
                        background: activePreset.gradient,
                        color: activePreset.textColor,
                      }}
                    >
                      {previewInitials}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        void handleAvatarUpload(e.target.files);
                        e.target.value = '';
                      }}
                      className="hidden"
                      aria-hidden="true"
                    />
                    <button
                      type="button"
                      disabled={isProcessingAvatar}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[rgba(var(--accent-rgb),0.25)] hover:bg-[rgba(var(--accent-rgb),0.4)] border border-[rgba(var(--accent-secondary-rgb),0.45)] text-[12px] font-medium text-[var(--accent-tint)] transition-colors disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{isProcessingAvatar ? t('profile.processing') : t('profile.uploadPhoto')}</span>
                    </button>

                    {avatarDataUrl && (
                      <button
                        type="button"
                        onClick={() => setAvatarDataUrl(undefined)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-[12px] text-[#C8C8D8] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('profile.useMonogram')}</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[#8E8EA6]">
                    {t('profile.savedLocally')}
                  </p>
                  {uploadError && (
                    <p className="text-[11px] text-rose-400" role="alert">
                      {uploadError}
                    </p>
                  )}
                </div>
              </div>

              {/* Minimal Dark/Purple Monogram Presets */}
              <div>
                <div className="text-[11.5px] font-medium text-[#B4B4C6] mb-2">
                  {t('profile.monogramThemes')}
                </div>
                <div className="grid grid-cols-6 gap-2.5">
                  {AVATAR_PRESETS.map((preset) => {
                    const selected = !avatarDataUrl && avatarPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setAvatarDataUrl(undefined);
                          setAvatarPresetId(preset.id);
                        }}
                        title={preset.label}
                        aria-label={`Select ${preset.label} monogram avatar`}
                        aria-pressed={selected}
                        className={`nova-focus-accent relative h-10 rounded-full flex items-center justify-center text-[12px] font-bold transition-all ${
                          selected
                            ? 'ring-2 ring-[var(--accent-soft)] ring-offset-2 ring-offset-[#0D0D1A] scale-105'
                            : 'opacity-80 hover:opacity-100'
                        }`}
                        style={{
                          background: preset.gradient,
                          color: preset.textColor,
                        }}
                      >
                        <span>{previewInitials}</span>
                        {selected && (
                          <span className="absolute -bottom-1 -end-1 w-4 h-4 rounded-full bg-[var(--accent-primary)] border border-[#0D0D1A] flex items-center justify-center">
                            <Check className="w-2.5 h-2.5 text-white" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Display Name Field */}
              <div>
                <label
                  htmlFor="nova-profile-display-name"
                  className="block text-[12px] font-medium text-[#C8C8D8] mb-1.5"
                >
                  {t('profile.displayName')}
                </label>
                <input
                  id="nova-profile-display-name"
                  data-testid="profile-name-input"
                  type="text"
                  maxLength={40}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={t('profile.guest')}
                  className="nova-input-accent w-full px-3.5 py-2.5 rounded-xl bg-[#070710] border border-white/[0.12] text-[13.5px] text-[#F5F5FA] placeholder-[#6E6E84] transition-colors"
                />
              </div>

              {/* Minimal Watch Stats */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07]">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#9999AB] mb-1">
                    <Clock className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
                    <span>{t('profile.totalWatchTime')}</span>
                  </div>
                  <div
                    data-testid="profile-modal-watch-time"
                    className="text-[15px] font-semibold text-[#F5F5FA] font-mono tabular-nums"
                  >
                    {formatWatchTime(profile.totalWatchSeconds)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07]">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#9999AB] mb-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
                    <span>{t('profile.completedTitles')}</span>
                  </div>
                  <div
                    data-testid="profile-modal-completed-count"
                    className="text-[15px] font-semibold text-[#F5F5FA] font-mono tabular-nums"
                  >
                    {profile.completedMediaIds.length}{' '}
                    <span className="text-[11.5px] font-normal text-[#8E8EA6]">
                      / {libraryCount} {t('profile.inLibrary')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[13px] font-medium text-[#D8D8E8] transition-colors"
                >
                  {t('profile.cancel')}
                </button>
                <button
                  type="submit"
                  data-testid="profile-save-btn"
                  className="nova-accent-gradient-btn px-5 py-2 rounded-xl text-[13px] font-semibold text-white transition-all"
                >
                  {t('profile.save')}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
