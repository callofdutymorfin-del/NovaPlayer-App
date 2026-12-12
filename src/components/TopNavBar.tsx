import React from 'react';
import {
  AppWindow,
  ArrowLeft,
  Folder,
  Home,
  Maximize2,
  Minus,
  Search,
  Settings,
  Square,
  X,
} from 'lucide-react';
import { NavSection, WindowSizeMode } from '../types/media';
import { useI18n } from '../i18n/I18nContext';
import { TranslationKey } from '../i18n/translations';

interface TopNavBarProps {
  activeSection: NavSection;
  canGoBack: boolean;
  onGoBack: () => void;
  onSelectSection: (section: NavSection) => void;
  windowSizeMode: WindowSizeMode;
  onSelectWindowSizeMode: (mode: WindowSizeMode) => void;
  onMinimizeWindow: () => void;
  onCloseWindow: () => void;
}

const TOP_TABS: Array<{
  id: NavSection;
  labelKey: TranslationKey;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', labelKey: 'nav.home', icon: Home },
  { id: 'library', labelKey: 'nav.library', icon: Folder },
  { id: 'search', labelKey: 'nav.search', icon: Search },
  { id: 'settings', labelKey: 'nav.settings', icon: Settings },
];

const WINDOW_MODES: Array<{
  id: WindowSizeMode;
  labelKey: TranslationKey;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'compact-square',
    labelKey: 'window.compactSquare',
    shortcut: '1',
    icon: Square,
  },
  {
    id: 'standard',
    labelKey: 'window.standard',
    shortcut: '2',
    icon: AppWindow,
  },
  {
    id: 'borderless-fullscreen',
    labelKey: 'window.borderless',
    shortcut: '3',
    icon: Maximize2,
  },
];

export const TopNavBar: React.FC<TopNavBarProps> = ({
  activeSection,
  canGoBack,
  onGoBack,
  onSelectSection,
  windowSizeMode,
  onSelectWindowSizeMode,
  onMinimizeWindow,
  onCloseWindow,
}) => {
  const { t, isRtl } = useI18n();
  const isCompactSquare = windowSizeMode === 'compact-square';

  // Highlight Library when user is inside category collections
  const effectiveTopTab: NavSection =
    activeSection === 'home' ||
    activeSection === 'library' ||
    activeSection === 'search' ||
    activeSection === 'settings'
      ? activeSection
      : 'library';

  const showBackButton = activeSection !== 'home';
  void canGoBack;

  return (
    <header
      className={`pointer-events-none absolute top-0 left-0 right-0 z-30 flex items-center bg-gradient-to-b from-[#050509]/92 via-[#050509]/55 to-transparent pb-4 ${
        isCompactSquare ? 'justify-between px-3 pt-2.5 gap-2' : 'justify-center px-6 pt-3.5'
      }`}
    >
      {/* Minimal Back Button on every secondary page (mirrored automatically in RTL) */}
      {showBackButton && (
        <button
          type="button"
          data-testid="top-nav-back-btn"
          onClick={onGoBack}
          aria-label={t('nav.back')}
          title={t('nav.back')}
          className={`nova-glass-pill nova-focus-accent pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] text-[#D8D8E8] hover:text-white hover:border-[rgba(var(--accent-secondary-rgb),0.5)] transition-all duration-150 ${
            isCompactSquare
              ? 'p-2 shrink-0'
              : 'absolute start-5 top-3.5 px-3.5 py-1.5 text-[12.5px] font-medium'
          }`}
        >
          <ArrowLeft
            className={`w-3.5 h-3.5 shrink-0 transition-transform ${isRtl ? 'rotate-180' : ''}`}
          />
          {!isCompactSquare && <span>{t('nav.back')}</span>}
        </button>
      )}

      {/* Centered floating dark glassmorphic pill */}
      <nav
        aria-label="Top navigation"
        className="nova-glass-pill pointer-events-auto flex items-center gap-1 p-1 rounded-full border border-white/[0.1]"
      >
        {TOP_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = effectiveTopTab === tab.id;
          const label = t(tab.labelKey);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectSection(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              title={label}
              className={`nova-focus-accent flex items-center gap-1.5 ${
                isCompactSquare ? 'px-2.5 py-1.5' : 'px-4 py-1.5'
              } rounded-full text-[13px] font-medium whitespace-nowrap shrink-0 transition-all duration-150 ${
                isActive
                  ? 'nova-active-nav-pill text-white'
                  : 'text-[#C5C5D6] hover:text-white hover:bg-white/[0.07]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              {!isCompactSquare && <span>{label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Top-end Window Size Mode Switcher + Windows 11 minimal controls */}
      <div
        aria-label="Window controls"
        className={`pointer-events-auto ${
          isCompactSquare ? 'flex' : 'absolute end-4 top-3.5 hidden sm:flex'
        } items-center gap-1.5`}
      >
        <div
          data-testid="window-mode-controls"
          role="group"
          aria-label="Window size modes"
          className="nova-glass-pill flex items-center gap-0.5 p-1 rounded-full border border-white/[0.1]"
        >
          {WINDOW_MODES.map((mode) => {
            const Icon = mode.icon;
            const active = windowSizeMode === mode.id;
            const label = t(mode.labelKey);
            return (
              <button
                key={mode.id}
                type="button"
                data-testid={`window-mode-${mode.id}`}
                onClick={() => onSelectWindowSizeMode(mode.id)}
                aria-label={`${label} (Shortcut ${mode.shortcut})`}
                aria-pressed={active}
                title={`${label} (${mode.shortcut})`}
                className={`nova-focus-accent w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                  active
                    ? 'nova-active-nav-pill text-white'
                    : 'text-[#B8B8CA] hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 stroke-[1.8]" />
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onMinimizeWindow}
            aria-label={t('window.minimize')}
            title={t('window.minimize')}
            className="nova-focus-accent w-8 h-8 rounded-md flex items-center justify-center text-[#C4C4D4] hover:text-white hover:bg-white/[0.1] transition-colors"
          >
            <Minus className="w-3.5 h-3.5 stroke-[1.75]" />
          </button>
          <button
            type="button"
            onClick={onCloseWindow}
            aria-label={t('window.close')}
            title={t('window.close')}
            className="w-8 h-8 rounded-md flex items-center justify-center text-[#C4C4D4] hover:text-white hover:bg-red-600/85 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
          >
            <X className="w-3.5 h-3.5 stroke-[1.75]" />
          </button>
        </div>
      </div>
    </header>
  );
};
