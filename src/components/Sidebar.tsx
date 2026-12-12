import React from 'react';
import {
  ChevronRight,
  Clock,
  Film,
  Heart,
  Home,
  Layers,
  ListVideo,
  Music,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Tv,
} from 'lucide-react';
import { NavSection, UserProfile } from '../types/media';
import {
  getAvatarPreset,
  getProfileInitials,
} from '../services/profileService';
import { useI18n } from '../i18n/I18nContext';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  profile: UserProfile;
  onOpenProfile: () => void;
  ambientGlow: boolean;
  myListCount: number;
  favoritesCount: number;
  isCompactSquare?: boolean;
}

interface NavItemConfig {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  collapsed,
  onToggleCollapse,
  profile,
  onOpenProfile,
  ambientGlow,
  myListCount,
  favoritesCount,
  isCompactSquare = false,
}) => {
  const { t, isRtl, formatWatchTime } = useI18n();
  const effectiveCollapsed = collapsed || isCompactSquare;

  const primaryNav: NavItemConfig[] = [
    { id: 'home', label: t('nav.home'), icon: Home },
    { id: 'movies', label: t('nav.movies'), icon: Film },
    { id: 'series', label: t('nav.series'), icon: Tv },
    { id: 'music-videos', label: t('nav.musicVideos'), icon: Music },
    { id: 'favorites', label: t('nav.favorites'), icon: Heart, badgeCount: favoritesCount },
    { id: 'watch-later', label: t('nav.watchLater'), icon: Clock, badgeCount: myListCount },
    { id: 'playlists', label: t('nav.playlists'), icon: ListVideo },
  ];

  const secondaryNav: NavItemConfig[] = [
    { id: 'library', label: t('nav.mediaLibrary'), icon: Layers },
    { id: 'settings', label: t('nav.settings'), icon: Settings },
  ];

  const displayName =
    profile.displayName && profile.displayName !== 'Guest'
      ? profile.displayName
      : t('profile.guest');
  const avatarPreset = getAvatarPreset(profile.avatarPresetId);
  const initials = getProfileInitials(profile.displayName || 'Guest');
  const watchTimeLabel = formatWatchTime(profile.totalWatchSeconds);

  return (
    <aside
      aria-label="Primary sidebar navigation"
      className={`relative shrink-0 h-full flex flex-col justify-between bg-[var(--nova-sidebar,#080812)] border-e border-white/[0.07] overflow-hidden transition-[width] duration-200 ease-out z-20 ${
        effectiveCollapsed ? 'w-[72px]' : 'w-[230px]'
      }`}
    >
      {/* Subtle accent-tinted flowing ambient aurora / wave light leaks */}
      {ambientGlow && (
        <div
          aria-hidden="true"
          className="nova-aurora-layer pointer-events-none absolute inset-0 overflow-hidden"
        >
          <svg
            viewBox="0 0 240 900"
            preserveAspectRatio="none"
            className="w-full h-full opacity-85"
          >
            <defs>
              <radialGradient id="sb-orb-top" cx="15%" cy="18%" r="55%">
                <stop offset="0%" style={{ stopColor: 'var(--accent-primary)', stopOpacity: 0.24 }} />
                <stop offset="100%" stopColor="#080812" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="sb-ribbon-1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" style={{ stopColor: 'var(--accent-secondary)', stopOpacity: 0.34 }} />
                <stop offset="50%" style={{ stopColor: 'var(--accent-primary)', stopOpacity: 0.2 }} />
                <stop offset="100%" style={{ stopColor: 'var(--accent-deep)', stopOpacity: 0 }} />
              </linearGradient>
              <linearGradient id="sb-ribbon-2" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" style={{ stopColor: 'var(--accent-secondary)', stopOpacity: 0.26 }} />
                <stop offset="60%" style={{ stopColor: 'var(--accent-deep)', stopOpacity: 0.14 }} />
                <stop offset="100%" stopColor="#080812" stopOpacity="0" />
              </linearGradient>
              <filter id="sb-blur">
                <feGaussianBlur stdDeviation="14" />
              </filter>
            </defs>
            <rect width="240" height="900" fill="url(#sb-orb-top)" />
            <path
              d="M240 240 C175 340, 215 470, 125 585 C65 660, 15 735, -10 830 L240 900 Z"
              fill="url(#sb-ribbon-1)"
              filter="url(#sb-blur)"
            />
            <path
              d="M240 420 C190 500, 165 620, 72 720 C20 778, -20 825, -20 900 L240 900 Z"
              fill="url(#sb-ribbon-2)"
            />
            <path
              d="M238 270 C190 365, 200 500, 108 625 C46 708, 4 765, 0 840"
              fill="none"
              style={{ stroke: 'var(--accent-secondary)' }}
              strokeOpacity="0.22"
              strokeWidth="1.5"
            />
          </svg>
        </div>
      )}

      {/* Top Brand Header + Navigation */}
      <div className="relative z-10 flex flex-col flex-1 min-h-0 pt-5 pb-2">
        <div
          className={`flex items-center ${
            effectiveCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          } mb-5`}
        >
          <button
            type="button"
            onClick={() => onSelectSection('home')}
            className="nova-focus-accent flex items-center gap-2.5 text-left group rounded-lg"
            aria-label="NovaPlayer Home"
          >
            {/* Official glowing layered Play-triangle SVG logo */}
            <div className="relative w-9 h-9 shrink-0 flex items-center justify-center">
              <div
                aria-hidden="true"
                className="nova-aurora-layer absolute inset-0 rounded-full blur-md transition-opacity group-hover:opacity-100"
                style={{ backgroundColor: 'rgba(var(--accent-rgb), 0.44)' }}
              />
              <svg
                viewBox="0 0 40 40"
                className="relative w-9 h-9"
                style={{
                  filter: 'drop-shadow(0 0 10px rgba(var(--accent-secondary-rgb), 0.78))',
                }}
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="nova-play-outer" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" style={{ stopColor: 'var(--accent-secondary)' }} />
                    <stop offset="55%" style={{ stopColor: 'var(--accent-primary)' }} />
                    <stop offset="100%" style={{ stopColor: 'var(--accent-deep)' }} />
                  </linearGradient>
                  <linearGradient id="nova-play-inner" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" style={{ stopColor: 'var(--accent-tint)' }} />
                    <stop offset="100%" style={{ stopColor: 'var(--accent-secondary)' }} />
                  </linearGradient>
                </defs>
                <path
                  d="M9 9.5 C9 7.1 11.7 5.7 13.7 7.0 L33.5 18.8 C35.4 20.0 35.4 22.8 33.5 24.0 L13.7 35.8 C11.7 37.0 9 35.6 9 33.2 Z"
                  fill="url(#nova-play-outer)"
                  opacity="0.6"
                  transform="translate(-2, 0)"
                />
                <path
                  d="M11 8.5 C11 6.3 13.4 4.9 15.3 6.1 L34.2 17.6 C36.0 18.7 36.0 21.3 34.2 22.4 L15.3 33.9 C13.4 35.1 11 33.7 11 31.5 Z"
                  fill="url(#nova-play-outer)"
                />
                <path
                  d="M16.5 13.6 L28.4 20.0 L16.5 26.4 Z"
                  fill="url(#nova-play-inner)"
                  opacity="0.95"
                />
              </svg>
            </div>
            {!effectiveCollapsed && (
              <div className="leading-tight min-w-0 text-start">
                <div className="text-[16px] font-bold tracking-tight text-[#F5F5FA] whitespace-nowrap">
                  NovaPlayer
                </div>
                <div className="text-[11px] font-medium text-[#9999AB] whitespace-nowrap">
                  {t('brand.tagline')}
                </div>
              </div>
            )}
          </button>

          {!effectiveCollapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={t('nav.collapseSidebar')}
              title={t('nav.collapseSidebar')}
              className="nova-focus-accent p-1.5 rounded-lg text-[#9999AB] hover:text-white hover:bg-white/[0.06] transition-colors"
            >
              <PanelLeftClose className={`w-4 h-4 ${isRtl ? 'scale-x-[-1]' : ''}`} />
            </button>
          )}
        </div>

        {effectiveCollapsed && !isCompactSquare && (
          <div className="flex justify-center mb-3">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={t('nav.expandSidebar')}
              title={t('nav.expandSidebar')}
              className="nova-focus-accent p-1.5 rounded-lg text-[#9999AB] hover:text-white hover:bg-white/[0.08] transition-colors"
            >
              <PanelLeftOpen className={`w-4 h-4 ${isRtl ? 'scale-x-[-1]' : ''}`} />
            </button>
          </div>
        )}

        {/* Scrollable Nav Area */}
        <nav className="flex-1 overflow-y-auto nova-scroll px-2.5 space-y-0.5">
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                title={effectiveCollapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`nova-focus-accent w-full flex items-center ${
                  effectiveCollapsed ? 'justify-center px-0 py-2' : 'gap-3 px-3 py-[7px]'
                } rounded-xl text-[13.5px] font-medium transition-all duration-150 ${
                  isActive
                    ? 'nova-active-sidebar-pill text-white'
                    : 'text-[#B4B4C6] hover:text-white hover:bg-white/[0.05] border border-transparent'
                }`}
              >
                <span
                  className={`flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'w-7 h-7 rounded-lg text-white'
                      : 'w-7 h-7 text-[#A3A3B8]'
                  }`}
                  style={
                    isActive
                      ? {
                          backgroundColor: 'rgba(var(--accent-secondary-rgb), 0.72)',
                          boxShadow: 'var(--nova-accent-glow)',
                        }
                      : undefined
                  }
                >
                  <Icon className="w-[17px] h-[17px]" />
                </span>
                {!effectiveCollapsed && (
                  <span className="flex-1 text-start truncate whitespace-nowrap">{item.label}</span>
                )}
                {!effectiveCollapsed && typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span className="text-[10.5px] font-mono tabular-nums px-1.5 py-0.5 rounded-md bg-white/[0.08] text-[#D8D8E8]">
                    {item.badgeCount}
                  </span>
                )}
              </button>
            );
          })}

          {/* Subtle Divider Spacing */}
          <div className="my-3 mx-2 border-t border-white/[0.07]" />

          {secondaryNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                title={effectiveCollapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`nova-focus-accent w-full flex items-center ${
                  effectiveCollapsed ? 'justify-center px-0 py-2' : 'gap-3 px-3 py-[7px]'
                } rounded-xl text-[13.5px] font-medium transition-all duration-150 ${
                  isActive
                    ? 'nova-active-sidebar-pill text-white'
                    : 'text-[#B4B4C6] hover:text-white hover:bg-white/[0.05] border border-transparent'
                }`}
              >
                <span
                  className={`flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'w-7 h-7 rounded-lg text-white'
                      : 'w-7 h-7 text-[#A3A3B8]'
                  }`}
                  style={
                    isActive
                      ? {
                          backgroundColor: 'rgba(var(--accent-secondary-rgb), 0.72)',
                          boxShadow: 'var(--nova-accent-glow)',
                        }
                      : undefined
                  }
                >
                  <Icon className="w-[17px] h-[17px]" />
                </span>
                {!effectiveCollapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Minimal Glassmorphic User Profile Card */}
      <div className={`relative z-10 px-2.5 ${isCompactSquare ? 'pb-[86px]' : 'pb-[102px]'} pt-2`}>
        <button
          type="button"
          data-testid="sidebar-profile-card"
          onClick={onOpenProfile}
          aria-label={`${t('profile.editTitle')} — ${displayName}`}
          title={
            effectiveCollapsed
              ? `${displayName} · ${watchTimeLabel}`
              : t('profile.editTitle')
          }
          className={`nova-glass-card nova-focus-accent w-full group flex items-center ${
            effectiveCollapsed ? 'justify-center p-2' : 'justify-between px-2.5 py-2.5'
          } rounded-2xl hover:bg-white/[0.06] border border-[rgba(var(--accent-secondary-rgb),0.26)] hover:border-[rgba(var(--accent-secondary-rgb),0.58)] transition-all duration-200 shadow-[0_6px_24px_rgba(0,0,0,0.45)]`}
        >
          <span className="flex items-center gap-2 min-w-0 flex-1">
            <span
              className="relative w-9 h-9 rounded-full overflow-hidden shrink-0"
              style={{
                boxShadow:
                  '0 0 0 2px rgba(var(--accent-secondary-rgb), 0.7), 0 0 14px rgba(var(--accent-rgb), 0.42)',
              }}
            >
              {profile.avatarDataUrl ? (
                <img
                  src={profile.avatarDataUrl}
                  alt={`${displayName} avatar`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span
                  className="w-full h-full flex items-center justify-center text-[12px] font-bold tracking-wide"
                  style={{
                    background: avatarPreset.gradient,
                    color: avatarPreset.textColor,
                  }}
                >
                  {initials}
                </span>
              )}
            </span>
            {!effectiveCollapsed && (
              <span className="text-start min-w-0 leading-tight">
                <span
                  data-testid="sidebar-profile-name"
                  className="block text-[13px] font-semibold text-[#F5F5FA] truncate"
                >
                  {displayName}
                </span>
                <span
                  data-testid="sidebar-profile-watch-time"
                  className={`block text-[#9999AB] tabular-nums truncate mt-0.5 ${
                    isRtl ? 'text-[9.5px]' : 'text-[10.5px] font-mono'
                  }`}
                >
                  {watchTimeLabel}
                </span>
              </span>
            )}
          </span>
          {!effectiveCollapsed && (
            <ChevronRight
              className={`w-4 h-4 text-[#9999AB] group-hover:text-white transition-all shrink-0 ${
                isRtl ? 'rotate-180 group-hover:-translate-x-0.5' : 'group-hover:translate-x-0.5'
              }`}
            />
          )}
        </button>
      </div>
    </aside>
  );
};
