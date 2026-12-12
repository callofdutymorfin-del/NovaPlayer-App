import React, { useRef } from 'react';
import { Film, FolderOpen, Sparkles, Tv, Upload } from 'lucide-react';
import { ImportCategoryTarget } from '../types/media';
import { useI18n } from '../i18n/I18nContext';
import { TranslationKey } from '../i18n/translations';

interface HomeEmptyStateProps {
  importTarget: ImportCategoryTarget;
  onChangeImportTarget: (target: ImportCategoryTarget) => void;
  onImportFiles: (files: FileList, target: ImportCategoryTarget) => void;
  isImporting: boolean;
  isCompactSquare?: boolean;
}

const TARGET_OPTIONS: Array<{
  id: ImportCategoryTarget;
  labelKey: TranslationKey;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'auto', labelKey: 'home.autoDetect', icon: Sparkles },
  { id: 'movie', labelKey: 'nav.movies', icon: Film },
  { id: 'series', labelKey: 'nav.series', icon: Tv },
];

export const HomeEmptyState: React.FC<HomeEmptyStateProps> = ({
  importTarget,
  onChangeImportTarget,
  onImportFiles,
  isImporting,
  isCompactSquare = false,
}) => {
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <section
      data-testid="home-empty-state"
      aria-label="Empty media library"
      className={`relative flex items-center justify-center ${
        isCompactSquare
          ? 'min-h-full px-4 pt-14 pb-6'
          : 'min-h-[calc(100vh-170px)] px-6 pt-20 pb-28'
      }`}
    >
      {/* Subtle cinematic ambient backdrop */}
      <div
        aria-hidden="true"
        className="nova-aurora-layer pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full opacity-35 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(var(--accent-rgb),0.42) 0%, rgba(var(--accent-secondary-rgb),0.16) 44%, transparent 72%)',
          }}
        />
      </div>

      {/* Hidden native pickers */}
      <input
        ref={fileInputRef}
        data-testid="home-empty-file-input"
        type="file"
        accept="video/*,audio/*,.mp4,.mkv,.avi,.mov,.webm,.flv,.wmv,.m4v,.ts,.mp3,.flac,.wav,.m4a,.ogg"
        multiple
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportFiles(e.target.files, importTarget);
          }
          e.target.value = '';
        }}
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={folderInputRef}
        data-testid="home-empty-folder-input"
        type="file"
        multiple
        {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportFiles(e.target.files, importTarget);
          }
          e.target.value = '';
        }}
        className="hidden"
        aria-hidden="true"
      />

      <div
        className={`relative z-10 w-full max-w-[640px] nova-glass-card rounded-3xl border border-[rgba(var(--accent-secondary-rgb),0.25)] text-center shadow-[0_24px_80px_rgba(0,0,0,0.7)] ${
          isCompactSquare ? 'px-5 py-6' : 'px-7 py-10 sm:px-10 sm:py-12'
        }`}
      >
        {/* Glowing layered Play-triangle SVG */}
        <div
          className={`relative mx-auto flex items-center justify-center ${
            isCompactSquare ? 'w-12 h-12 mb-3.5' : 'w-16 h-16 mb-6'
          }`}
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full blur-xl"
            style={{ backgroundColor: 'rgba(var(--accent-rgb), 0.45)' }}
          />
          <svg
            viewBox="0 0 40 40"
            className={`relative ${
              isCompactSquare ? 'w-12 h-12' : 'w-16 h-16'
            }`}
            style={{
              filter: 'drop-shadow(0 0 20px rgba(var(--accent-secondary-rgb), 0.9))',
            }}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="empty-play-outer" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" style={{ stopColor: 'var(--accent-secondary)' }} />
                <stop offset="55%" style={{ stopColor: 'var(--accent-primary)' }} />
                <stop offset="100%" style={{ stopColor: 'var(--accent-deep)' }} />
              </linearGradient>
              <linearGradient id="empty-play-inner" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" style={{ stopColor: 'var(--accent-tint)' }} />
                <stop offset="100%" style={{ stopColor: 'var(--accent-secondary)' }} />
              </linearGradient>
            </defs>
            <path
              d="M9 9.5 C9 7.1 11.7 5.7 13.7 7.0 L33.5 18.8 C35.4 20.0 35.4 22.8 33.5 24.0 L13.7 35.8 C11.7 37.0 9 35.6 9 33.2 Z"
              fill="url(#empty-play-outer)"
              opacity="0.55"
              transform="translate(-2, 0)"
            />
            <path
              d="M11 8.5 C11 6.3 13.4 4.9 15.3 6.1 L34.2 17.6 C36.0 18.7 36.0 21.3 34.2 22.4 L15.3 33.9 C13.4 35.1 11 33.7 11 31.5 Z"
              fill="url(#empty-play-outer)"
            />
            <path
              d="M16.5 13.6 L28.4 20.0 L16.5 26.4 Z"
              fill="url(#empty-play-inner)"
              opacity="0.95"
            />
          </svg>
        </div>

        <h1
          className={`font-bold tracking-tight text-[#F5F5FA] ${
            isCompactSquare ? 'text-[22px] mb-2' : 'text-[26px] sm:text-[32px] mb-2.5'
          }`}
        >
          {t('home.emptyTitle')}
        </h1>
        <p
          className={`text-[#9999AB] max-w-[470px] mx-auto leading-relaxed ${
            isCompactSquare ? 'text-[12.5px] mb-4' : 'text-[14px] mb-7'
          }`}
        >
          {t('home.emptyDesc')}
        </p>

        {/* Import Destination Selector */}
        <div
          className={`inline-flex items-center gap-1 p-1 rounded-xl bg-[#070711] border border-white/[0.08] ${
            isCompactSquare ? 'mb-4' : 'mb-6'
          }`}
        >
          <span className="px-2.5 text-[11px] font-medium text-[#8E8EA6]">{t('home.importAs')}</span>
          {TARGET_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = importTarget === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeImportTarget(opt.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-all ${
                  active
                    ? 'nova-accent-gradient-btn text-white'
                    : 'text-[#B4B4C6] hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t(opt.labelKey)}</span>
              </button>
            );
          })}
        </div>

        {/* Primary Import CTAs */}
        <div
          className={`flex flex-col sm:flex-row items-center justify-center gap-3 ${
            isCompactSquare ? 'mb-4' : 'mb-7'
          }`}
        >
          <button
            type="button"
            disabled={isImporting}
            data-testid="empty-import-files-btn"
            onClick={() => fileInputRef.current?.click()}
            className="nova-accent-gradient-btn w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl text-white text-[14px] font-semibold transition-all disabled:opacity-60"
          >
            <Upload className="w-4 h-4" />
            <span>{isImporting ? t('home.importing') : t('home.addFiles')}</span>
          </button>

          <button
            type="button"
            disabled={isImporting}
            data-testid="empty-import-folder-btn"
            onClick={() => folderInputRef.current?.click()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.12] text-[#F5F5FA] text-[14px] font-medium transition-colors disabled:opacity-60"
          >
            <FolderOpen className="w-4 h-4 text-[var(--accent-soft)]" />
            <span>{t('home.addFolder')}</span>
          </button>
        </div>

        <p className="text-[12px] text-[#7E7E96]">
          {t('home.dropHint')}
        </p>
      </div>
    </section>
  );
};
