import React, { useEffect, useState } from 'react';
import {
  Check,
  Download,
  Gauge,
  Globe,
  Image as ImageIcon,
  Keyboard,
  Play,
  RotateCcw,
  Subtitles,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  AppLanguage,
  AspectRatioMode,
  FpsTelemetry,
  HardwareProfileMode,
  HardwareSpecs,
  PerformanceTier,
  PlaybackSpeed,
  PlayerSettings,
  SettingsTab,
  ShortcutAction,
  SubtitleFontFamily,
  VisualEffectsMode,
  WindowSizeMode,
} from '../types/media';
import { DEFAULT_SHORTCUTS } from '../data/catalog';
import { formatTierLabel, remapShortcut } from '../services/hardwareService';
import { ACCENT_THEMES, getAccentTheme } from '../services/themeService';
import { downloadWindowsBlueprintZip } from '../services/blueprintZipExporter';
import { POSTER_STYLES } from '../artwork/posterScoring';
import { formatFileSize } from '../library/mediaMetadata';
import { useI18n } from '../i18n/I18nContext';
import { TranslationKey } from '../i18n/translations';

interface SettingsWorkspaceProps {
  settings: PlayerSettings;
  hardwareSpecs: HardwareSpecs;
  fpsTelemetry: FpsTelemetry;
  effectiveTier: PerformanceTier;
  initialTab?: SettingsTab;
  posterCacheStats?: { count: number; totalBytes: number };
  onClearPosterCache?: () => void;
  onUpdateSettings: (patch: Partial<PlayerSettings>) => void;
  onResetAllSettings: () => void;
}

const TABS: Array<{
  id: SettingsTab;
  labelKey: TranslationKey;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'general', labelKey: 'settings.tab.general', icon: Globe },
  { id: 'performance', labelKey: 'settings.tab.performance', icon: Gauge },
  { id: 'playback', labelKey: 'settings.tab.playback', icon: Play },
  { id: 'subtitles', labelKey: 'settings.tab.subtitles', icon: Subtitles },
  { id: 'audio', labelKey: 'settings.tab.audio', icon: Volume2 },
  { id: 'artwork', labelKey: 'settings.tab.artwork', icon: ImageIcon },
  { id: 'shortcuts', labelKey: 'settings.tab.shortcuts', icon: Keyboard },
];

const SHORTCUT_LABELS: Record<ShortcutAction, { en: string; fa: string }> = {
  playPause: { en: 'Play / Pause', fa: 'پخش / مکث' },
  seekBackward: { en: 'Seek Back (-5s)', fa: 'عقب بردن (۵ ثانیه)' },
  seekForward: { en: 'Seek Forward (+5s)', fa: 'جلو بردن (۵ ثانیه)' },
  volumeUp: { en: 'Volume Up', fa: 'افزایش صدا' },
  volumeDown: { en: 'Volume Down', fa: 'کاهش صدا' },
  toggleFullscreen: { en: 'Fullscreen / Cinema', fa: 'تمام‌صفحه / سینما' },
  toggleMute: { en: 'Mute / Unmute', fa: 'قطع / وصل صدا' },
  toggleSubtitleMenu: { en: 'Subtitle Menu', fa: 'منوی زیرنویس' },
  toggleAudioMenu: { en: 'Audio Menu', fa: 'منوی صدا' },
  speedDown: { en: 'Slower Speed', fa: 'کاهش سرعت پخش' },
  speedUp: { en: 'Faster Speed', fa: 'افزایش سرعت پخش' },
  nextTrack: { en: 'Next Item', fa: 'مورد بعدی' },
  prevTrack: { en: 'Previous Item', fa: 'مورد قبلی' },
  toggleQueue: { en: 'Up Next Queue', fa: 'صف پخش' },
  toggleSidebar: { en: 'Toggle Sidebar', fa: 'جمع/باز کردن منو' },
  openSearch: { en: 'Open Search', fa: 'جستجو' },
  openSettings: { en: 'Open Settings', fa: 'تنظیمات' },
  windowModeSquare: { en: 'Compact Square Mode', fa: 'پنجره مربعی کوچک' },
  windowModeStandard: { en: 'Standard Window', fa: 'پنجره استاندارد' },
  windowModeFullscreen: { en: 'Borderless Fullscreen', fa: 'تمام‌صفحه بدون حاشیه' },
};

const SUBTITLE_COLORS: Array<{ value: PlayerSettings['subtitleColor']; label: string }> = [
  { value: '#F5F5FA', label: 'White' },
  { value: '#FACC15', label: 'Gold' },
  { value: '#67E8F9', label: 'Cyan' },
  { value: '#FDE68A', label: 'Ivory' },
];

const SUBTITLE_FONTS: SubtitleFontFamily[] = [
  'Vazirmatn',
  'Tahoma',
  'Inter',
  'Plus Jakarta Sans',
  'Segoe UI',
  'Cinema Serif',
  'JetBrains Mono',
];

const PLAYBACK_SPEED_OPTIONS: PlaybackSpeed[] = [0.5, 0.75, 1, 1.25, 1.5, 2];
const ASPECT_OPTIONS: AspectRatioMode[] = ['Auto', '16:9', '21:9', 'Fill', '4:3'];

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
}> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={() => onChange(!checked)}
    className={`nova-focus-accent relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
      checked
        ? 'nova-active-pill-glow bg-[var(--accent-primary)] border-[rgba(var(--accent-secondary-rgb),0.7)]'
        : 'bg-white/[0.08] border-white/[0.12]'
    }`}
  >
    <span
      className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
        checked ? 'translate-x-5 rtl:-translate-x-5' : 'translate-x-1 rtl:-translate-x-1'
      }`}
    />
  </button>
);

const SettingRow: React.FC<{
  title: string;
  description?: string;
  children: React.ReactNode;
}> = ({ title, description, children }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 first:pt-1 last:pb-1">
    <div className="min-w-0">
      <div className="text-[13.5px] font-medium text-[#F5F5FA]">{title}</div>
      {description && <p className="text-xs text-[#8E8EA4] mt-0.5 leading-relaxed">{description}</p>}
    </div>
    <div className="shrink-0 flex items-center gap-2">{children}</div>
  </div>
);

export const SettingsWorkspace: React.FC<SettingsWorkspaceProps> = ({
  settings,
  hardwareSpecs,
  fpsTelemetry,
  effectiveTier,
  initialTab = 'general',
  posterCacheStats = { count: 0, totalBytes: 0 },
  onClearPosterCache,
  onUpdateSettings,
  onResetAllSettings,
}) => {
  const { t, lang } = useI18n();
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [listeningAction, setListeningAction] = useState<ShortcutAction | null>(null);
  const [shortcutFeedback, setShortcutFeedback] = useState<string | null>(null);
  const [isPackagingZip, setIsPackagingZip] = useState(false);
  const [zipStatus, setZipStatus] = useState<string | null>(null);

  // Strict visibility rule: ONLY show ZIP export in Web Preview, completely omit in compiled Tauri desktop app
  const isTauriApp = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!listeningAction) return;

    const handleCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape') {
        setListeningAction(null);
        return;
      }

      const result = remapShortcut(settings.shortcuts, listeningAction, e.key);
      onUpdateSettings({ shortcuts: result.next });
      if (result.replacedAction) {
        const swappedLabel =
          lang === 'fa'
            ? SHORTCUT_LABELS[result.replacedAction].fa
            : SHORTCUT_LABELS[result.replacedAction].en;
        setShortcutFeedback(`Swapped binding with “${swappedLabel}”.`);
      } else {
        setShortcutFeedback(null);
      }
      setListeningAction(null);
    };

    window.addEventListener('keydown', handleCapture, true);
    return () => window.removeEventListener('keydown', handleCapture, true);
  }, [listeningAction, settings.shortcuts, onUpdateSettings, lang]);

  const handleDownloadInstallerZip = async () => {
    if (isPackagingZip || isTauriApp) return;
    setIsPackagingZip(true);
    setZipStatus(null);
    try {
      const { fileName, byteSize } = await downloadWindowsBlueprintZip();
      const kb = Math.max(1, Math.round(byteSize / 1024));
      setZipStatus(`${fileName} (${kb} KB)`);
    } catch {
      setZipStatus('Export failed. Please try again.');
    } finally {
      setIsPackagingZip(false);
    }
  };

  const selectClass =
    'nova-input-accent px-3 py-1.5 rounded-xl bg-[#0B0B14] border border-white/[0.11] text-xs font-medium text-[#F5F5FA] min-w-[156px]';

  const activeAccentTheme = getAccentTheme(settings.accentTheme);

  return (
    <div
      data-testid="settings-workspace"
      className="px-6 sm:px-8 pt-20 pb-28 max-w-[920px] mx-auto space-y-6"
    >
      {/* Minimal Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span
              aria-hidden="true"
              className="nova-accent-bar w-[3px] h-5 rounded-full"
            />
            <h1 className="text-2xl font-bold tracking-tight text-[#F5F5FA]">
              {t('settings.title')}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#8E8EA4]">{t('settings.subtitle')}</p>
        </div>

        <button
          type="button"
          onClick={onResetAllSettings}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-xs font-medium text-[#B4B4C6] hover:text-white transition-colors self-start sm:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t('settings.resetDefaults')}</span>
        </button>
      </div>

      {/* Sleek Horizontal Segmented Tab Bar */}
      <div
        role="tablist"
        aria-label={t('settings.title')}
        className="flex items-center gap-1 overflow-x-auto scrollbar-none p-1 rounded-2xl bg-[#0C0C16]/90 border border-white/[0.08]"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`settings-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-all ${
                active
                  ? 'nova-active-nav-pill text-white'
                  : 'text-[#9999AB] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t(tab.labelKey)}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: GENERAL */}
      {activeTab === 'general' && (
        <section className="nova-glass-card rounded-2xl border border-white/[0.08] p-5 sm:p-6">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent-soft)] mb-3">
            {t('settings.general.appearanceTitle')}
          </h2>
          <div className="divide-y divide-white/[0.06]">
            {/* Interface Language (English / Persian) */}
            <SettingRow
              title={t('settings.general.language')}
              description={t('settings.general.languageDesc')}
            >
              <div
                role="group"
                aria-label={t('settings.general.language')}
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B0B14] border border-white/[0.1]"
              >
                {(
                  [
                    { id: 'en', label: 'English' },
                    { id: 'fa', label: 'فارسی' },
                  ] as Array<{ id: AppLanguage; label: string }>
                ).map((opt) => {
                  const active = settings.language === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`lang-btn-${opt.id}`}
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ language: opt.id })}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        active
                          ? 'nova-active-nav-pill text-white'
                          : 'text-[#9999AB] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </SettingRow>

            {/* Cinematic Accent Color Theme Picker */}
            <SettingRow
              title={t('settings.general.accentTheme')}
              description={t('settings.general.accentThemeDesc')}
            >
              <div className="flex flex-col sm:items-end gap-2">
                <div
                  data-testid="accent-theme-picker"
                  role="radiogroup"
                  aria-label={t('settings.general.accentTheme')}
                  className="flex flex-wrap items-center gap-2.5"
                >
                  {ACCENT_THEMES.map((theme) => {
                    const active = activeAccentTheme.id === theme.id;
                    const themeName = t(theme.nameKey);
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        aria-label={themeName}
                        title={themeName}
                        data-testid={`accent-swatch-${theme.id}`}
                        onClick={() => onUpdateSettings({ accentTheme: theme.id })}
                        className={`nova-focus-accent relative w-7 h-7 rounded-full flex items-center justify-center transition-transform duration-150 ${
                          active ? 'scale-110' : 'opacity-85 hover:opacity-100 hover:scale-105'
                        }`}
                        style={{
                          background: `linear-gradient(135deg, ${theme.secondary} 0%, ${theme.primary} 100%)`,
                          boxShadow: active
                            ? `0 0 16px rgba(${theme.secondaryRgb}, 0.85), 0 0 0 2px #050509, 0 0 0 3.5px #ffffff`
                            : `0 0 10px rgba(${theme.primaryRgb}, 0.35)`,
                        }}
                      >
                        {active && (
                          <Check className="w-3.5 h-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]" />
                        )}
                      </button>
                    );
                  })}
                </div>
                <span
                  data-testid="accent-theme-active-name"
                  className="text-[11px] font-medium text-[var(--accent-soft)]"
                >
                  {t(activeAccentTheme.nameKey)}
                </span>
              </div>
            </SettingRow>

            {/* Canvas Depth */}
            <SettingRow title={t('settings.general.theme')}>
              <select
                value={settings.theme}
                aria-label={t('settings.general.theme')}
                onChange={(e) =>
                  onUpdateSettings({ theme: e.target.value as PlayerSettings['theme'] })
                }
                className={selectClass}
              >
                <option value="Nova Obsidian">Nova Obsidian</option>
                <option value="Midnight Violet">Midnight Violet</option>
                <option value="OLED True Black">OLED True Black</option>
              </select>
            </SettingRow>

            {/* Startup View */}
            <SettingRow title={t('settings.general.startupView')}>
              <select
                value={settings.startupView}
                aria-label={t('settings.general.startupView')}
                onChange={(e) =>
                  onUpdateSettings({
                    startupView: e.target.value as PlayerSettings['startupView'],
                  })
                }
                className={selectClass}
              >
                <option value="home">{t('nav.home')}</option>
                <option value="library">{t('nav.mediaLibrary')}</option>
                <option value="watch-later">{t('nav.watchLater')}</option>
                <option value="playlists">{t('nav.playlists')}</option>
              </select>
            </SettingRow>

            {/* Window Size Mode */}
            <SettingRow
              title={t('settings.general.windowMode')}
              description={t('settings.general.windowModeDesc')}
            >
              <select
                value={settings.windowSizeMode}
                aria-label={t('settings.general.windowMode')}
                onChange={(e) =>
                  onUpdateSettings({ windowSizeMode: e.target.value as WindowSizeMode })
                }
                className={selectClass}
              >
                <option value="compact-square">{t('window.compactSquare')}</option>
                <option value="standard">{t('window.standard')}</option>
                <option value="borderless-fullscreen">{t('window.borderless')}</option>
              </select>
            </SettingRow>
          </div>
        </section>
      )}

      {/* TAB 2: PERFORMANCE */}
      {activeTab === 'performance' && (
        <section className="nova-glass-card rounded-2xl border border-white/[0.08] p-5 sm:p-6">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent-soft)] mb-3">
            {t('settings.perf.title')}
          </h2>
          <div className="divide-y divide-white/[0.06]">
            <SettingRow
              title={t('settings.perf.profile')}
              description={t('settings.perf.profileDesc')}
            >
              <select
                value={settings.hardwareProfile}
                aria-label={t('settings.perf.profile')}
                onChange={(e) =>
                  onUpdateSettings({ hardwareProfile: e.target.value as HardwareProfileMode })
                }
                className={selectClass}
              >
                <option value="ADAPTIVE">Adaptive (Auto)</option>
                <option value="LOW_END">Low-End</option>
                <option value="BALANCED">Balanced</option>
                <option value="HIGH_PERFORMANCE">High Performance</option>
              </select>
            </SettingRow>

            <SettingRow
              title={t('settings.perf.visualEffects')}
              description={t('settings.perf.visualEffectsDesc')}
            >
              <select
                value={settings.visualEffects}
                aria-label={t('settings.perf.visualEffects')}
                onChange={(e) =>
                  onUpdateSettings({ visualEffects: e.target.value as VisualEffectsMode })
                }
                className={selectClass}
              >
                <option value="ADAPTIVE">Adaptive</option>
                <option value="MINIMAL">Minimal</option>
                <option value="BALANCED">Balanced</option>
                <option value="MAXIMUM">Maximum</option>
              </select>
            </SettingRow>

            <SettingRow title={t('settings.perf.hwDecoding')}>
              <select
                value={settings.hardwareDecoding}
                aria-label={t('settings.perf.hwDecoding')}
                onChange={(e) =>
                  onUpdateSettings({
                    hardwareDecoding: e.target.value as PlayerSettings['hardwareDecoding'],
                  })
                }
                className={selectClass}
              >
                <option value="Auto (DXVA2 / D3D11)">Auto (DXVA2 / D3D11)</option>
                <option value="D3D11VA">D3D11VA</option>
                <option value="NVDEC">NVDEC</option>
                <option value="Software CPU">Software CPU</option>
              </select>
            </SettingRow>

            <SettingRow
              title={t('settings.perf.ambientGlow')}
              description={t('settings.perf.ambientGlowDesc')}
            >
              <ToggleSwitch
                checked={settings.ambientAuroraGlow}
                onChange={(next) => onUpdateSettings({ ambientAuroraGlow: next })}
                ariaLabel={t('settings.perf.ambientGlow')}
              />
            </SettingRow>

            <SettingRow title={t('settings.perf.cacheLimit')}>
              <select
                value={settings.cacheLimitMb}
                aria-label={t('settings.perf.cacheLimit')}
                onChange={(e) =>
                  onUpdateSettings({
                    cacheLimitMb: Number(e.target.value) as PlayerSettings['cacheLimitMb'],
                  })
                }
                className={selectClass}
              >
                <option value={128}>128 MB</option>
                <option value={256}>256 MB</option>
                <option value={512}>512 MB</option>
                <option value={1024}>1 GB</option>
              </select>
            </SettingRow>

            <SettingRow title={t('settings.perf.concurrency')}>
              <select
                value={settings.backgroundConcurrency}
                aria-label={t('settings.perf.concurrency')}
                onChange={(e) =>
                  onUpdateSettings({
                    backgroundConcurrency: Number(e.target.value) as 1 | 2 | 4,
                  })
                }
                className={selectClass}
              >
                <option value={1}>1 worker</option>
                <option value={2}>2 workers</option>
                <option value={4}>4 workers</option>
              </select>
            </SettingRow>

            {/* Minimal single-line system summary */}
            <div className="pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#8E8EA4]">
              <span>{t('settings.perf.detectedSystem')}</span>
              <span className="font-mono text-[#C8C8D8]" dir="ltr">
                {hardwareSpecs.cpuCores}C · {hardwareSpecs.ramGb}GB ·{' '}
                {formatTierLabel(effectiveTier)} · {fpsTelemetry.fps} FPS
              </span>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: PLAYBACK */}
      {activeTab === 'playback' && (
        <section className="nova-glass-card rounded-2xl border border-white/[0.08] p-5 sm:p-6">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent-soft)] mb-3">
            {t('settings.playback.title')}
          </h2>
          <div className="divide-y divide-white/[0.06]">
            <SettingRow title={t('settings.playback.defaultSpeed')}>
              <select
                value={settings.defaultSpeed}
                aria-label={t('settings.playback.defaultSpeed')}
                onChange={(e) =>
                  onUpdateSettings({ defaultSpeed: Number(e.target.value) as PlaybackSpeed })
                }
                className={selectClass}
              >
                {PLAYBACK_SPEED_OPTIONS.map((spd) => (
                  <option key={spd} value={spd}>
                    {spd}×
                  </option>
                ))}
              </select>
            </SettingRow>

            <SettingRow title={t('settings.playback.aspectRatio')}>
              <select
                value={settings.aspectRatio}
                aria-label={t('settings.playback.aspectRatio')}
                onChange={(e) =>
                  onUpdateSettings({ aspectRatio: e.target.value as AspectRatioMode })
                }
                className={selectClass}
              >
                {ASPECT_OPTIONS.map((ar) => (
                  <option key={ar} value={ar}>
                    {ar}
                  </option>
                ))}
              </select>
            </SettingRow>

            <SettingRow
              title={t('settings.playback.resume')}
              description={t('settings.playback.resumeDesc')}
            >
              <ToggleSwitch
                checked={settings.resumePlayback}
                onChange={(next) => onUpdateSettings({ resumePlayback: next })}
                ariaLabel={t('settings.playback.resume')}
              />
            </SettingRow>

            <SettingRow
              title={t('settings.playback.autoPlayNext')}
              description={t('settings.playback.autoPlayNextDesc')}
            >
              <ToggleSwitch
                checked={settings.autoPlayNext}
                onChange={(next) => onUpdateSettings({ autoPlayNext: next })}
                ariaLabel={t('settings.playback.autoPlayNext')}
              />
            </SettingRow>

            <SettingRow
              title={t('settings.playback.hdrPassthrough')}
              description={t('settings.playback.hdrPassthroughDesc')}
            >
              <ToggleSwitch
                checked={settings.hdrPassthrough}
                onChange={(next) => onUpdateSettings({ hdrPassthrough: next })}
                ariaLabel={t('settings.playback.hdrPassthrough')}
              />
            </SettingRow>
          </div>
        </section>
      )}

      {/* TAB 4: SUBTITLES & PERSIAN RTL */}
      {activeTab === 'subtitles' && (
        <section className="nova-glass-card rounded-2xl border border-white/[0.08] p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent-soft)] mb-3">
              {t('settings.subtitles.title')}
            </h2>
            <div className="divide-y divide-white/[0.06]">
              <SettingRow title={t('settings.subtitles.defaultLang')}>
                <select
                  value={settings.subtitleLanguage}
                  aria-label={t('settings.subtitles.defaultLang')}
                  onChange={(e) =>
                    onUpdateSettings({
                      subtitleLanguage: e.target.value as PlayerSettings['subtitleLanguage'],
                    })
                  }
                  className={selectClass}
                >
                  <option value="Persian">Persian (فارسی)</option>
                  <option value="English (CC)">English (CC)</option>
                  <option value="Arabic">Arabic (العربية)</option>
                  <option value="Spanish">Spanish</option>
                  <option value="Japanese">Japanese</option>
                  <option value="Off">Off</option>
                </select>
              </SettingRow>

              <SettingRow title={t('settings.subtitles.font')}>
                <select
                  value={settings.subtitleFont}
                  aria-label={t('settings.subtitles.font')}
                  onChange={(e) =>
                    onUpdateSettings({ subtitleFont: e.target.value as SubtitleFontFamily })
                  }
                  className={selectClass}
                >
                  {SUBTITLE_FONTS.map((font) => (
                    <option key={font} value={font}>
                      {font}
                    </option>
                  ))}
                </select>
              </SettingRow>

              <SettingRow title={t('settings.subtitles.size')}>
                <select
                  value={settings.subtitleSize}
                  aria-label={t('settings.subtitles.size')}
                  onChange={(e) =>
                    onUpdateSettings({
                      subtitleSize: e.target.value as PlayerSettings['subtitleSize'],
                    })
                  }
                  className={selectClass}
                >
                  <option value="Small">Small</option>
                  <option value="Medium">Medium</option>
                  <option value="Large">Large</option>
                  <option value="Extra Large">Extra Large</option>
                </select>
              </SettingRow>

              <SettingRow title={t('settings.subtitles.color')}>
                <div className="flex items-center gap-2">
                  {SUBTITLE_COLORS.map((swatch) => {
                    const active = settings.subtitleColor === swatch.value;
                    return (
                      <button
                        key={swatch.value}
                        type="button"
                        aria-label={swatch.label}
                        onClick={() => onUpdateSettings({ subtitleColor: swatch.value })}
                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-transform ${
                          active ? 'border-[var(--accent-secondary)] scale-110' : 'border-white/20'
                        }`}
                        style={{ backgroundColor: swatch.value }}
                      >
                        {active && <Check className="w-3 h-3 text-black" />}
                      </button>
                    );
                  })}
                </div>
              </SettingRow>

              <SettingRow title={t('settings.subtitles.outline')}>
                <select
                  value={settings.subtitleOutline}
                  aria-label={t('settings.subtitles.outline')}
                  onChange={(e) =>
                    onUpdateSettings({
                      subtitleOutline: e.target.value as PlayerSettings['subtitleOutline'],
                    })
                  }
                  className={selectClass}
                >
                  <option value="Drop Shadow">Drop Shadow</option>
                  <option value="Crisp Stroke">Crisp Stroke</option>
                  <option value="Opaque Box">Opaque Box</option>
                  <option value="None">None</option>
                </select>
              </SettingRow>

              <SettingRow title={t('settings.subtitles.position')}>
                <select
                  value={settings.subtitlePosition}
                  aria-label={t('settings.subtitles.position')}
                  onChange={(e) =>
                    onUpdateSettings({
                      subtitlePosition: e.target.value as PlayerSettings['subtitlePosition'],
                    })
                  }
                  className={selectClass}
                >
                  <option value="Bottom">Bottom</option>
                  <option value="Lower Third">Lower Third</option>
                  <option value="Top">Top</option>
                </select>
              </SettingRow>

              <SettingRow title={t('settings.subtitles.delay')}>
                <div className="inline-flex items-center gap-1.5" dir="ltr">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        subtitleDelayMs: Math.max(-5000, settings.subtitleDelayMs - 100),
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#0B0B14] border border-white/[0.1] text-xs font-mono text-[#D8D8E8] hover:text-white"
                  >
                    -100ms
                  </button>
                  <span className="w-16 text-center font-mono text-xs text-white">
                    {settings.subtitleDelayMs > 0
                      ? `+${settings.subtitleDelayMs}`
                      : settings.subtitleDelayMs}
                    ms
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        subtitleDelayMs: Math.min(5000, settings.subtitleDelayMs + 100),
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#0B0B14] border border-white/[0.1] text-xs font-mono text-[#D8D8E8] hover:text-white"
                  >
                    +100ms
                  </button>
                </div>
              </SettingRow>

              <SettingRow
                title={t('settings.subtitles.rtl')}
                description={t('settings.subtitles.rtlDesc')}
              >
                <ToggleSwitch
                  checked={settings.rtlOptimization}
                  onChange={(next) => onUpdateSettings({ rtlOptimization: next })}
                  ariaLabel={t('settings.subtitles.rtl')}
                />
              </SettingRow>
            </div>
          </div>

          {/* Minimal Live Persian Subtitle Preview */}
          <div className="rounded-xl bg-[#07070E] border border-white/[0.07] px-4 py-4 text-center">
            <p
              dir={settings.rtlOptimization ? 'rtl' : 'ltr'}
              style={{
                color: settings.subtitleColor,
                fontFamily: `"${settings.subtitleFont}", "Vazirmatn", "Tahoma", sans-serif`,
              }}
              className="text-sm sm:text-base font-medium leading-relaxed"
            >
              آینده اینجا نیست که انتظارش را بکشیم؛ اینجاست که تماشایش کنیم.
            </p>
          </div>
        </section>
      )}

      {/* TAB 5: AUDIO */}
      {activeTab === 'audio' && (
        <section className="nova-glass-card rounded-2xl border border-white/[0.08] p-5 sm:p-6">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent-soft)] mb-3">
            {t('settings.audio.title')}
          </h2>
          <div className="divide-y divide-white/[0.06]">
            <SettingRow title={t('settings.audio.boost')}>
              <select
                value={settings.volumeBoost}
                aria-label={t('settings.audio.boost')}
                onChange={(e) =>
                  onUpdateSettings({
                    volumeBoost: Number(e.target.value),
                  })
                }
                className={selectClass}
              >
                <option value={100}>100% (Standard)</option>
                <option value={125}>125%</option>
                <option value={150}>150%</option>
                <option value={200}>200% (Boost)</option>
              </select>
            </SettingRow>

            <SettingRow title={t('settings.audio.delay')}>
              <div className="inline-flex items-center gap-1.5" dir="ltr">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ audioDelayMs: Math.max(-500, settings.audioDelayMs - 50) })
                  }
                  className="px-2.5 py-1 rounded-lg bg-[#0B0B14] border border-white/[0.1] text-xs font-mono text-[#D8D8E8] hover:text-white"
                >
                  -50ms
                </button>
                <span className="w-16 text-center font-mono text-xs text-white">
                  {settings.audioDelayMs > 0 ? `+${settings.audioDelayMs}` : settings.audioDelayMs}
                  ms
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ audioDelayMs: Math.min(500, settings.audioDelayMs + 50) })
                  }
                  className="px-2.5 py-1 rounded-lg bg-[#0B0B14] border border-white/[0.1] text-xs font-mono text-[#D8D8E8] hover:text-white"
                >
                  +50ms
                </button>
              </div>
            </SettingRow>

            <SettingRow
              title={t('settings.audio.atmos')}
              description={t('settings.audio.atmosDesc')}
            >
              <ToggleSwitch
                checked={settings.dolbyAtmosOutput}
                onChange={(next) => onUpdateSettings({ dolbyAtmosOutput: next })}
                ariaLabel={t('settings.audio.atmos')}
              />
            </SettingRow>
          </div>
        </section>
      )}

      {/* TAB 6: ARTWORK / POSTER ENGINE */}
      {activeTab === 'artwork' && (
        <section className="nova-glass-card rounded-2xl border border-white/[0.08] p-5 sm:p-6">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent-soft)] mb-3">
            {t('settings.artwork.title')}
          </h2>
          <div className="divide-y divide-white/[0.06]">
            <SettingRow
              title={t('settings.artwork.autoGen')}
              description={t('settings.artwork.autoGenDesc')}
            >
              <ToggleSwitch
                checked={settings.autoPosterGeneration}
                onChange={(next) => onUpdateSettings({ autoPosterGeneration: next })}
                ariaLabel={t('settings.artwork.autoGen')}
              />
            </SettingRow>

            <SettingRow title={t('settings.artwork.defaultStyle')}>
              <select
                value={settings.defaultPosterStyle}
                aria-label={t('settings.artwork.defaultStyle')}
                onChange={(e) =>
                  onUpdateSettings({
                    defaultPosterStyle: e.target.value as PlayerSettings['defaultPosterStyle'],
                  })
                }
                className={selectClass}
              >
                {POSTER_STYLES.map((style) => (
                  <option key={style.id} value={style.id}>
                    {style.name}
                  </option>
                ))}
              </select>
            </SettingRow>

            <SettingRow title={t('settings.artwork.quality')}>
              <select
                value={settings.frameExtractionQuality}
                aria-label={t('settings.artwork.quality')}
                onChange={(e) =>
                  onUpdateSettings({
                    frameExtractionQuality: e.target
                      .value as PlayerSettings['frameExtractionQuality'],
                  })
                }
                className={selectClass}
              >
                <option value="Fast Preview">Fast Preview</option>
                <option value="Balanced HD">Balanced HD</option>
                <option value="Reference 4K">Reference 4K</option>
              </select>
            </SettingRow>

            <SettingRow
              title={t('settings.artwork.cache')}
              description={`${posterCacheStats.count} cached · ${formatFileSize(posterCacheStats.totalBytes)}`}
            >
              <button
                type="button"
                disabled={posterCacheStats.count === 0}
                onClick={() => onClearPosterCache?.()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-rose-500/20 border border-white/[0.1] text-xs font-medium text-[#D8D8E8] hover:text-rose-200 transition-colors disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('settings.artwork.clearCache')}</span>
              </button>
            </SettingRow>
          </div>
        </section>
      )}

      {/* TAB 7: KEYBOARD SHORTCUTS */}
      {activeTab === 'shortcuts' && (
        <section className="nova-glass-card rounded-2xl border border-white/[0.08] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent-soft)]">
                {t('settings.shortcuts.title')}
              </h2>
              <p className="text-xs text-[#8E8EA4] mt-0.5">{t('settings.shortcuts.hint')}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                onUpdateSettings({ shortcuts: { ...DEFAULT_SHORTCUTS } });
                setShortcutFeedback(null);
              }}
              className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-xs font-medium text-[#D8D8E8] transition-colors"
            >
              {t('settings.shortcuts.resetKeys')}
            </button>
          </div>

          {shortcutFeedback && (
            <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200">
              {shortcutFeedback}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(Object.keys(SHORTCUT_LABELS) as ShortcutAction[]).map((action) => {
              const label =
                lang === 'fa' ? SHORTCUT_LABELS[action].fa : SHORTCUT_LABELS[action].en;
              const isListening = listeningAction === action;
              return (
                <div
                  key={action}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#0B0B14]/85 border border-white/[0.07]"
                >
                  <span className="text-xs font-medium text-[#E4E4F0] truncate">{label}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setShortcutFeedback(null);
                      setListeningAction(isListening ? null : action);
                    }}
                    dir="ltr"
                    className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold border transition-colors shrink-0 ${
                      isListening
                        ? 'bg-[var(--accent-primary)] border-[var(--accent-soft)] text-white'
                        : 'bg-white/[0.06] border-white/[0.12] text-[#D8D8E8] hover:border-[var(--accent-secondary)]'
                    }`}
                  >
                    {isListening ? t('settings.shortcuts.pressKey') : settings.shortcuts[action]}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* DEVELOPER / EXPORT CARD — STRICTLY WEB PREVIEW ONLY (Hidden in Tauri Windows App) */}
      {!isTauriApp && (
        <section
          data-testid="settings-developer-export-card"
          className="rounded-2xl bg-[#0C0C16]/80 border border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent-soft)]">
                {t('settings.export.title')}
              </h2>
              <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.1] text-[10px] font-medium text-[#B4B4C6]">
                {t('settings.export.badge')}
              </span>
            </div>
            <p className="text-xs text-[#8E8EA4] leading-relaxed max-w-xl">
              {t('settings.export.desc')}
            </p>
            {zipStatus && (
              <p className="text-[11px] font-mono text-emerald-300 pt-0.5" dir="ltr">
                ✓ {zipStatus}
              </p>
            )}
          </div>

          <button
            type="button"
            data-testid="download-blueprint-zip-btn"
            disabled={isPackagingZip}
            onClick={() => void handleDownloadInstallerZip()}
            className="nova-accent-gradient-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-all disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            <span>
              {isPackagingZip ? t('settings.export.building') : t('settings.export.button')}
            </span>
          </button>
        </section>
      )}
    </div>
  );
};
