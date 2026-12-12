import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppWindow, Download, Loader2, Minimize2, Square, UploadCloud } from 'lucide-react';
import { DEFAULT_SETTINGS, DEFAULT_SHORTCUTS } from './data/catalog';
import {
  AspectRatioMode,
  FpsTelemetry,
  HardwareSpecs,
  ImportCategoryTarget,
  MediaCategory,
  MediaItem,
  NavSection,
  PerformanceTier,
  PlaybackProgressRecord,
  PlayerSettings,
  PlaylistItem,
  SettingsTab,
  SubtitleFontFamily,
  UserProfile,
  WindowSizeMode,
} from './types/media';
import {
  filterCatalogBySection,
  popNavHistory,
  pushNavHistory,
  toggleIdInList,
  wrapIndex,
} from './utils/playerLogic';
import {
  detectSystemHardware,
  FpsMonitor,
  formatTierLabel,
  normalizeShortcutKey,
  resolveEffectiveTier,
  tierToRootClass,
} from './services/hardwareService';
import {
  accumulateWatchSeconds,
  loadProfileFromStorage,
  markMediaCompletedInProfile,
  saveProfileToStorage,
} from './services/profileService';
import { storageService } from './services/storageService';
import { nativeBridge } from './services/nativeBridge';
import { downloadFullProjectZip } from './services/fullProjectZipExporter';
import { applyAccentThemeToRoot, normalizeAccentTheme } from './services/themeService';
import { importLocalMediaBatch } from './library/localMediaImporter';
import {
  computeFileFingerprint,
  detectVideoCapabilities,
  getEffectiveWatchProgress,
  parseFilenameMetadata,
} from './library/mediaMetadata';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { normalizeAppLanguage } from './i18n/translations';
import { Sidebar } from './components/Sidebar';
import { TopNavBar } from './components/TopNavBar';
import { HeroBanner } from './components/HeroBanner';
import { HomeEmptyState } from './components/HomeEmptyState';
import { MediaCarousel } from './components/MediaCarousel';
import { MiniPlayer } from './components/MiniPlayer';
import { MoreInfoModal } from './components/MoreInfoModal';
import { ProfileModal } from './components/ProfileModal';
import { CloseWindowModal, QueueDrawer } from './components/Overlays';
import {
  CollectionView,
  PlaylistsView,
  SeriesGroupedView,
} from './components/SectionViews';
import { MediaLibraryView } from './components/MediaLibraryView';
import { SearchView } from './components/SearchView';
import { SettingsWorkspace } from './components/SettingsWorkspace';
import { PosterStudioModal, SavedPosterOutput } from './components/PosterStudioModal';
import { normalizePosterStyle } from './artwork/posterScoring';
import { PlayerProvider, usePlayer } from './player/PlayerContext';
import { CinematicPlayer } from './player/CinematicPlayer';

const SETTINGS_STORAGE_KEY = 'novaplayer:settings:v2';

function normalizeLegacyAspect(raw: unknown): AspectRatioMode {
  const valid: AspectRatioMode[] = ['Auto', '16:9', '21:9', 'Fill', '4:3'];
  if (typeof raw === 'string' && valid.includes(raw as AspectRatioMode)) {
    return raw as AspectRatioMode;
  }
  if (typeof raw === 'string') {
    if (raw.startsWith('16:9')) return '16:9';
    if (raw.startsWith('21:9')) return '21:9';
    if (raw.startsWith('4:3')) return '4:3';
    if (raw.startsWith('Fill')) return 'Fill';
  }
  return DEFAULT_SETTINGS.aspectRatio;
}

function normalizeLegacyFont(raw: unknown): SubtitleFontFamily {
  const valid: SubtitleFontFamily[] = [
    'Vazirmatn',
    'Tahoma',
    'Inter',
    'Plus Jakarta Sans',
    'Segoe UI',
    'Cinema Serif',
    'JetBrains Mono',
  ];
  if (typeof raw === 'string' && valid.includes(raw as SubtitleFontFamily)) {
    return raw as SubtitleFontFamily;
  }
  if (typeof raw === 'string' && raw.startsWith('Vazirmatn')) {
    return 'Vazirmatn';
  }
  return DEFAULT_SETTINGS.subtitleFont;
}

function normalizeWindowSizeMode(raw: unknown): WindowSizeMode {
  if (raw === 'compact-square' || raw === 'standard' || raw === 'borderless-fullscreen') {
    return raw;
  }
  return 'standard';
}

function normalizeStartupView(raw: unknown): PlayerSettings['startupView'] {
  const valid: Array<PlayerSettings['startupView']> = [
    'home',
    'library',
    'watch-later',
    'playlists',
  ];
  if (typeof raw === 'string' && valid.includes(raw as PlayerSettings['startupView'])) {
    return raw as PlayerSettings['startupView'];
  }
  return 'home';
}

function readSettingsStorage(): PlayerSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PlayerSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      language: normalizeAppLanguage(parsed.language),
      startupView: normalizeStartupView(parsed.startupView),
      accentTheme: normalizeAccentTheme(parsed.accentTheme),
      aspectRatio: normalizeLegacyAspect(parsed.aspectRatio),
      subtitleFont: normalizeLegacyFont(parsed.subtitleFont),
      defaultPosterStyle: normalizePosterStyle(parsed.defaultPosterStyle),
      windowSizeMode: normalizeWindowSizeMode(parsed.windowSizeMode),
      volume:
        typeof parsed.volume === 'number'
          ? Math.max(0, Math.min(100, Math.round(parsed.volume)))
          : DEFAULT_SETTINGS.volume,
      isMuted: typeof parsed.isMuted === 'boolean' ? parsed.isMuted : DEFAULT_SETTINGS.isMuted,
      isShuffle:
        typeof parsed.isShuffle === 'boolean' ? parsed.isShuffle : DEFAULT_SETTINGS.isShuffle,
      isRepeat: typeof parsed.isRepeat === 'boolean' ? parsed.isRepeat : DEFAULT_SETTINGS.isRepeat,
      subtitleDelayMs:
        typeof parsed.subtitleDelayMs === 'number'
          ? Math.max(-5000, Math.min(5000, parsed.subtitleDelayMs))
          : 0,
      shortcuts: {
        ...DEFAULT_SHORTCUTS,
        ...(parsed.shortcuts || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

interface NovaShellProps {
  libraryItems: MediaItem[];
  progressMap: Record<string, PlaybackProgressRecord>;
  isImporting: boolean;
  importTarget: ImportCategoryTarget;
  onChangeImportTarget: (target: ImportCategoryTarget) => void;
  settings: PlayerSettings;
  userProfile: UserProfile;
  onSaveProfile: (updated: UserProfile) => void;
  hardwareSpecs: HardwareSpecs;
  fpsTelemetry: FpsTelemetry;
  effectiveTier: PerformanceTier;
  onUpdateSettings: (patch: Partial<PlayerSettings>) => void;
  onResetAllSettings: () => void;
  myListIds: string[];
  favoriteIds: string[];
  playlists: PlaylistItem[];
  onImportFiles: (
    files: FileList | File[],
    targetCategory?: ImportCategoryTarget
  ) => Promise<MediaItem[]>;
  onRegisterNativeLaunchPath: (filePath: string) => MediaItem;
  onRescanLibrary: () => void;
  onUpdateMediaItem: (id: string, patch: Partial<MediaItem>, newPosterDataUrl?: string) => void;
  onChangeMediaCategory: (item: MediaItem, nextCategory: MediaCategory) => void;
  onRemoveLibraryItem: (id: string) => void;
  onToggleMyList: (item: MediaItem) => void;
  onToggleFavorite: (item: MediaItem) => void;
  onCreatePlaylist: (name: string) => void;
  onRenamePlaylist: (id: string, newName: string) => void;
  onDeletePlaylist: (id: string) => void;
  onAddMediaToPlaylist: (playlistId: string, mediaId: string) => void;
  onRemoveMediaFromPlaylist: (playlistId: string, mediaId: string) => void;
  posterCacheStats: { count: number; totalBytes: number };
  onSaveStudioPoster: (output: SavedPosterOutput) => void;
  onResetItemPoster: (mediaId: string) => void;
  onClearPosterCache: () => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const NovaShell: React.FC<NovaShellProps> = ({
  libraryItems,
  progressMap,
  isImporting,
  importTarget,
  onChangeImportTarget,
  settings,
  userProfile,
  onSaveProfile,
  hardwareSpecs,
  fpsTelemetry,
  effectiveTier,
  onUpdateSettings,
  onResetAllSettings,
  myListIds,
  favoriteIds,
  playlists,
  onImportFiles,
  onRegisterNativeLaunchPath,
  onRescanLibrary,
  onUpdateMediaItem,
  onChangeMediaCategory,
  onRemoveLibraryItem,
  onToggleMyList,
  onToggleFavorite,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onAddMediaToPlaylist,
  onRemoveMediaFromPlaylist,
  posterCacheStats,
  onSaveStudioPoster,
  onResetItemPoster,
  onClearPosterCache,
  toastMessage,
  showToast,
}) => {
  const player = usePlayer();
  const { t } = useI18n();

  // Navigation & Layout State (with full back-navigation history stack)
  const [activeSection, setActiveSection] = useState<NavSection>(
    () => normalizeStartupView(settings.startupView)
  );
  const [navHistory, setNavHistory] = useState<NavSection[]>([]);
  const [settingsInitialTab] = useState<SettingsTab>('general');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCloseDialog, setShowCloseDialog] = useState(false);
  const [borderlessBarHovered, setBorderlessBarHovered] = useState(false);

  const navigateToSection = useCallback(
    (next: NavSection) => {
      setActiveSection((current) => {
        if (current === next) return current;
        setNavHistory((prev) => pushNavHistory(prev, current, next));
        return next;
      });
      if (next !== 'search') setSearchQuery('');
    },
    []
  );

  const handleGoBack = useCallback(() => {
    const { target, nextHistory } = popNavHistory(navHistory);
    setNavHistory(nextHistory);
    setActiveSection(target);
    if (target !== 'search') setSearchQuery('');
  }, [navHistory]);

  // Global Drag-and-Drop Overlay State
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const dragDepthRef = useRef(0);

  // Modals
  const [selectedInfoItem, setSelectedInfoItem] = useState<MediaItem | null>(null);
  const [posterStudioItem, setPosterStudioItem] = useState<MediaItem | null>(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isExportingFullZip, setIsExportingFullZip] = useState(false);

  // Strictly visible ONLY in Web Preview (!('__TAURI_INTERNALS__' in window))
  const isWebPreview = typeof window !== 'undefined' && !('__TAURI_INTERNALS__' in window);

  const handleExportFullProjectZip = useCallback(async () => {
    if (isExportingFullZip) return;
    setIsExportingFullZip(true);
    try {
      const { fileName, byteSize, fileCount } = await downloadFullProjectZip();
      const mb = (byteSize / (1024 * 1024)).toFixed(2);
      showToast(`${fileName} (${fileCount} files, ${mb} MB)`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to package full project archive');
    } finally {
      setIsExportingFullZip(false);
    }
  }, [isExportingFullZip, showToast]);

  const windowSizeMode = settings.windowSizeMode;
  const isCompactSquare = windowSizeMode === 'compact-square';
  const isBorderlessFullscreen = windowSizeMode === 'borderless-fullscreen';

  // Apply Three Window Size Modes cleanly across Browser Preview & Tauri 2
  const handleSelectWindowSizeMode = useCallback(
    (mode: WindowSizeMode) => {
      onUpdateSettings({ windowSizeMode: mode });
      void nativeBridge.windowControls.setWindowMode(mode, {
        onWebSetWindowMode: (targetMode) => {
          if (targetMode === 'borderless-fullscreen') {
            if (typeof document !== 'undefined' && document.fullscreenEnabled && !document.fullscreenElement) {
              document.documentElement.requestFullscreen?.().catch(() => {});
            }
            showToast('Borderless Fullscreen — press Esc or 2 to restore');
          } else {
            if (typeof document !== 'undefined' && document.fullscreenElement) {
              document.exitFullscreen?.().catch(() => {});
            }
            if (targetMode === 'compact-square') {
              showToast('Square / Compact Mini Mode active');
            } else {
              showToast('Full Size Standard Window active');
            }
          }
        },
      });
    },
    [onUpdateSettings, showToast]
  );

  // Listen for OS "Open with NovaPlayer" file launches (Tauri CLI args, single-instance event, Web launchQueue)
  useEffect(() => {
    const unsubscribe = nativeBridge.subscribeToIncomingOpenFiles(async (incoming) => {
      if (incoming.files && incoming.files.length > 0) {
        const imported = await onImportFiles(incoming.files, 'auto');
        if (imported.length > 0) {
          player.playMedia(imported[0], true);
        }
        return;
      }

      if (incoming.filePaths && incoming.filePaths.length > 0) {
        const registered = incoming.filePaths.map((p) => onRegisterNativeLaunchPath(p));
        if (registered.length > 0) {
          player.playMedia(registered[0], true);
        }
      }
    });
    return unsubscribe;
  }, [onImportFiles, onRegisterNativeLaunchPath, player]);

  // Enrich catalog items with real persisted playback progress for all views
  const enrichedLibrary = useMemo(
    () =>
      libraryItems.map((item) => {
        const liveProgress = getEffectiveWatchProgress(item, progressMap);
        return liveProgress !== item.watchProgress
          ? { ...item, watchProgress: liveProgress }
          : item;
      }),
    [libraryItems, progressMap]
  );

  // Dynamic Home Sections populated 100% from the user's real imported library
  const featuredItems = useMemo(() => {
    const sorted = [...enrichedLibrary].sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0));
    return sorted.slice(0, 5);
  }, [enrichedLibrary]);
  const [heroIndex, setHeroIndex] = useState(0);

  const continueWatchingItems = useMemo(
    () =>
      enrichedLibrary
        .filter((item) => {
          const rec = progressMap[item.id];
          return rec && rec.progressPct >= 2 && rec.progressPct < 95;
        })
        .sort((a, b) => (progressMap[b.id]?.updatedAt ?? 0) - (progressMap[a.id]?.updatedAt ?? 0)),
    [enrichedLibrary, progressMap]
  );

  const recentlyAddedItems = useMemo(
    () =>
      [...enrichedLibrary]
        .sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0))
        .slice(0, 8),
    [enrichedLibrary]
  );

  const moviesHomeItems = useMemo(
    () => enrichedLibrary.filter((item) => item.category === 'movie').slice(0, 8),
    [enrichedLibrary]
  );

  const seriesHomeItems = useMemo(
    () => enrichedLibrary.filter((item) => item.category === 'series').slice(0, 8),
    [enrichedLibrary]
  );

  const favoriteHomeItems = useMemo(
    () =>
      favoriteIds
        .map((id) => enrichedLibrary.find((m) => m.id === id))
        .filter((m): m is MediaItem => Boolean(m)),
    [enrichedLibrary, favoriteIds]
  );

  // Global Drag-and-Drop handlers (drop video/audio files anywhere on NovaPlayer)
  const handleDragEnter = (e: React.DragEvent) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsDraggingFiles(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingFiles(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDraggingFiles(false);
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      void onImportFiles(files, importTarget);
    }
  };

  // Global Configurable Keyboard Shortcuts (wired directly to Settings)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
          if (isBorderlessFullscreen) {
            onUpdateSettings({ windowSizeMode: 'standard' });
          }
          return;
        }
        if (player.activeCinemaMenu !== 'none') {
          player.setActiveCinemaMenu('none');
          return;
        }
        if (player.isQueueOpen) {
          player.setIsQueueOpen(false);
          return;
        }
        if (selectedInfoItem) {
          setSelectedInfoItem(null);
          return;
        }
        if (isProfileModalOpen) {
          setIsProfileModalOpen(false);
          return;
        }
        if (showCloseDialog) {
          setShowCloseDialog(false);
          return;
        }
        if (player.isCinemaOpen) {
          player.minimizeToDock();
          return;
        }
        if (isBorderlessFullscreen) {
          handleSelectWindowSizeMode('standard');
        }
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const pressed = normalizeShortcutKey(e.key);
      const map = settings.shortcuts;

      if (pressed === map.playPause) {
        e.preventDefault();
        player.togglePlay();
      } else if (pressed === map.seekBackward) {
        e.preventDefault();
        player.seekBy(-5);
      } else if (pressed === map.seekForward) {
        e.preventDefault();
        player.seekBy(5);
      } else if (pressed === map.volumeUp) {
        e.preventDefault();
        player.adjustVolume(5);
      } else if (pressed === map.volumeDown) {
        e.preventDefault();
        player.adjustVolume(-5);
      } else if (pressed === map.toggleFullscreen) {
        e.preventDefault();
        if (player.isCinemaOpen) {
          void player.toggleNativeFullscreen();
        } else if (player.currentTrack) {
          player.openCinema();
        } else {
          handleSelectWindowSizeMode(
            isBorderlessFullscreen ? 'standard' : 'borderless-fullscreen'
          );
        }
      } else if (pressed === map.toggleMute) {
        e.preventDefault();
        player.toggleMute();
      } else if (pressed === map.toggleSubtitleMenu) {
        e.preventDefault();
        if (!player.currentTrack) return;
        if (!player.isCinemaOpen) {
          player.openCinema();
          player.setActiveCinemaMenu('subtitles');
        } else {
          player.toggleCinemaMenu('subtitles');
        }
      } else if (pressed === map.toggleAudioMenu) {
        e.preventDefault();
        if (!player.currentTrack) return;
        if (!player.isCinemaOpen) {
          player.openCinema();
          player.setActiveCinemaMenu('audio');
        } else {
          player.toggleCinemaMenu('audio');
        }
      } else if (pressed === map.speedDown) {
        e.preventDefault();
        player.stepSpeed(-1);
      } else if (pressed === map.speedUp) {
        e.preventDefault();
        player.stepSpeed(1);
      } else if (pressed === map.nextTrack) {
        e.preventDefault();
        player.stepTrack(1);
      } else if (pressed === map.prevTrack) {
        e.preventDefault();
        player.stepTrack(-1);
      } else if (pressed === map.toggleQueue) {
        e.preventDefault();
        player.setActiveCinemaMenu('none');
        player.setIsQueueOpen((q) => !q);
      } else if (pressed === map.toggleSidebar) {
        e.preventDefault();
        setSidebarCollapsed((c) => !c);
      } else if (pressed === map.openSearch) {
        e.preventDefault();
        if (player.isCinemaOpen) player.minimizeToDock();
        navigateToSection('search');
      } else if (pressed === map.openSettings) {
        e.preventDefault();
        if (player.isCinemaOpen) player.minimizeToDock();
        navigateToSection('settings');
      } else if (pressed === map.windowModeSquare) {
        e.preventDefault();
        handleSelectWindowSizeMode('compact-square');
      } else if (pressed === map.windowModeStandard) {
        e.preventDefault();
        handleSelectWindowSizeMode('standard');
      } else if (pressed === map.windowModeFullscreen) {
        e.preventDefault();
        handleSelectWindowSizeMode('borderless-fullscreen');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    settings.shortcuts,
    player,
    selectedInfoItem,
    isProfileModalOpen,
    showCloseDialog,
    isBorderlessFullscreen,
    handleSelectWindowSizeMode,
    navigateToSection,
    onUpdateSettings,
  ]);

  const filteredCategoryItems = useMemo(
    () =>
      filterCatalogBySection({
        catalog: enrichedLibrary,
        section: activeSection,
        query: searchQuery,
        myListIds,
        favoriteIds,
      }),
    [enrichedLibrary, activeSection, searchQuery, myListIds, favoriteIds]
  );

  const activeHeroItem =
    featuredItems[heroIndex % Math.max(1, featuredItems.length)] ?? featuredItems[0];
  const showAmbientAurora = settings.ambientAuroraGlow && effectiveTier !== 'LOW_END';

  // Keep inspected & studio modals synced if metadata or poster is edited
  const liveSelectedInfoItem = useMemo(
    () =>
      selectedInfoItem
        ? enrichedLibrary.find((m) => m.id === selectedInfoItem.id) ?? selectedInfoItem
        : null,
    [selectedInfoItem, enrichedLibrary]
  );

  const livePosterStudioItem = useMemo(
    () =>
      posterStudioItem
        ? enrichedLibrary.find((m) => m.id === posterStudioItem.id) ?? posterStudioItem
        : null,
    [posterStudioItem, enrichedLibrary]
  );

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      data-testid="nova-viewport-root"
      data-window-mode={windowSizeMode}
      className={`relative h-screen w-screen overflow-hidden bg-[#030306] text-[#F5F5FA] select-none ${
        isCompactSquare ? 'flex items-center justify-center p-4 sm:p-6' : 'flex'
      }`}
    >
      {/* Subtle accent radial backdrop visible only around the floating Compact Square shell */}
      {isCompactSquare && showAmbientAurora && (
        <div
          aria-hidden="true"
          className="nova-aurora-layer pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(50% 50% at 50% 50%, rgba(var(--accent-rgb), 0.22) 0%, rgba(5, 5, 9, 0.96) 72%)',
          }}
        />
      )}

      {/* App Shell Frame — adapts cleanly across Compact Square, Standard Window, and Borderless Fullscreen */}
      <div
        data-testid="nova-app-shell"
        data-window-mode={windowSizeMode}
        className={`relative flex overflow-hidden bg-[var(--nova-canvas,#050509)] transition-all duration-200 ${
          isCompactSquare
            ? 'w-[min(640px,94vw)] h-[min(640px,94vh)] aspect-square rounded-3xl border border-[rgba(var(--accent-secondary-rgb),0.45)] shadow-[0_28px_90px_rgba(0,0,0,0.85),0_0_50px_rgba(var(--accent-rgb),0.22)]'
            : 'w-full h-full'
        }`}
      >
        {/* Left Collapsible Sidebar */}
        <Sidebar
          activeSection={activeSection}
          onSelectSection={navigateToSection}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          profile={userProfile}
          onOpenProfile={() => setIsProfileModalOpen(true)}
          ambientGlow={showAmbientAurora}
          myListCount={myListIds.length}
          favoritesCount={favoriteIds.length}
          isCompactSquare={isCompactSquare}
        />

        {/* Main Content Stage */}
        <div className="relative flex-1 min-w-0 h-full flex flex-col bg-[var(--nova-canvas,#050509)]">
          {/* Standard & Compact Square Top Floating Glass Pill + Back Button + 3 Window Mode Switcher */}
          {!isBorderlessFullscreen ? (
            <TopNavBar
              activeSection={activeSection}
              canGoBack={navHistory.length > 0}
              onGoBack={handleGoBack}
              onSelectSection={navigateToSection}
              windowSizeMode={windowSizeMode}
              onSelectWindowSizeMode={handleSelectWindowSizeMode}
              onMinimizeWindow={() => {
                void nativeBridge.windowControls.minimize({
                  onWebMinimize: () => {
                    handleSelectWindowSizeMode('compact-square');
                  },
                });
              }}
              onCloseWindow={() => {
                void nativeBridge.windowControls.close({
                  onWebClose: () => setShowCloseDialog(true),
                });
              }}
            />
          ) : (
            /* Borderless Fullscreen Hover-Reveal Top Strip */
            <div
              data-testid="borderless-top-reveal"
              onMouseEnter={() => setBorderlessBarHovered(true)}
              onMouseLeave={() => setBorderlessBarHovered(false)}
              className="absolute top-0 left-0 right-0 z-30 h-14 flex items-start justify-end px-4 pt-2.5"
            >
              <div
                className={`nova-glass-pill flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-[rgba(var(--accent-secondary-rgb),0.4)] transition-opacity duration-200 ${
                  borderlessBarHovered ? 'opacity-100' : 'opacity-45 hover:opacity-100'
                }`}
              >
                <span className="text-[11px] font-medium text-[var(--accent-tint)] px-1.5">
                  {t('window.borderless')}
                </span>
                <button
                  type="button"
                  data-testid="borderless-switch-square"
                  onClick={() => handleSelectWindowSizeMode('compact-square')}
                  aria-label={t('window.compactSquare')}
                  title={`${t('window.compactSquare')} (1)`}
                  className="p-1.5 rounded-full text-[#C8C8D8] hover:text-white hover:bg-white/[0.1] transition-colors"
                >
                  <Square className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  data-testid="borderless-exit-btn"
                  onClick={() => handleSelectWindowSizeMode('standard')}
                  aria-label={t('window.exitFullscreen')}
                  title={`${t('window.standard')} (2 / Esc)`}
                  className="nova-accent-gradient-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-white transition-all"
                >
                  <AppWindow className="w-3 h-3" />
                  <span>{t('window.exitFullscreen')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Web-Preview-Only One-Click Full Project ZIP Exporter floating at Home top-right near header */}
          {activeSection === 'home' && isWebPreview && (
            <div
              className={`pointer-events-none absolute z-20 ${
                isCompactSquare ? 'top-[54px] end-3' : 'top-[62px] end-4 sm:top-[68px] sm:end-5'
              }`}
            >
              <button
                type="button"
                data-testid="download-full-project-zip-btn"
                disabled={isExportingFullZip}
                onClick={() => void handleExportFullProjectZip()}
                title={t('home.exportFullZipTooltip')}
                aria-label={t('home.exportFullZip')}
                className={`nova-glass-pill nova-focus-accent pointer-events-auto inline-flex items-center gap-2 rounded-full font-semibold text-white border border-[rgba(var(--accent-secondary-rgb),0.55)] hover:border-[rgba(var(--accent-secondary-rgb),0.9)] transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-60 ${
                  isCompactSquare ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-[12.5px]'
                }`}
                style={{
                  background:
                    'linear-gradient(135deg, rgba(var(--accent-rgb), 0.34) 0%, rgba(15, 15, 28, 0.88) 100%)',
                  boxShadow: 'var(--nova-accent-glow)',
                }}
              >
                {isExportingFullZip ? (
                  <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-[var(--accent-tint)]" />
                ) : (
                  <Download className="w-3.5 h-3.5 shrink-0 text-[var(--accent-tint)]" />
                )}
                <span className="whitespace-nowrap">
                  {isExportingFullZip ? t('home.exportFullZipBuilding') : t('home.exportFullZip')}
                </span>
              </button>
            </div>
          )}

          {/* Scrollable Main Canvas */}
          <main
            className={`flex-1 overflow-y-auto nova-scroll ${
              isCompactSquare ? 'pb-[84px]' : 'pb-[96px]'
            }`}
          >
            {activeSection === 'home' &&
              (enrichedLibrary.length === 0 ? (
                <HomeEmptyState
                  importTarget={importTarget}
                  onChangeImportTarget={onChangeImportTarget}
                  onImportFiles={(files, target) => void onImportFiles(files, target)}
                  isImporting={isImporting}
                  isCompactSquare={isCompactSquare}
                />
              ) : (
                <div>
                  <HeroBanner
                    featuredItems={featuredItems}
                    activeIndex={heroIndex % Math.max(1, featuredItems.length)}
                    onSelectIndex={setHeroIndex}
                    onPrev={() => setHeroIndex((idx) => wrapIndex(idx, -1, featuredItems.length))}
                    onNext={() => setHeroIndex((idx) => wrapIndex(idx, 1, featuredItems.length))}
                    onPlay={(item) => player.playMedia(item, true)}
                    onToggleMyList={onToggleMyList}
                    onOpenMoreInfo={(item) => setSelectedInfoItem(item)}
                    isInMyList={activeHeroItem ? myListIds.includes(activeHeroItem.id) : false}
                    performanceTier={effectiveTier}
                  />

                  <div className="mt-2">
                    {continueWatchingItems.length > 0 && (
                      <MediaCarousel
                        title={t('home.continueWatching')}
                        items={continueWatchingItems}
                        variant="continue-watching"
                        onPlayItem={(item) => player.playMedia(item, true)}
                        onInspectItem={(item) => setSelectedInfoItem(item)}
                        onSeeAll={() => navigateToSection('library')}
                      />
                    )}

                    <MediaCarousel
                      title={t('home.recentlyAdded')}
                      items={recentlyAddedItems}
                      variant="trending"
                      onPlayItem={(item) => player.playMedia(item, true)}
                      onInspectItem={(item) => setSelectedInfoItem(item)}
                      onSeeAll={() => navigateToSection('library')}
                    />

                    {moviesHomeItems.length > 0 && (
                      <MediaCarousel
                        title={t('nav.movies')}
                        items={moviesHomeItems}
                        variant="trending"
                        onPlayItem={(item) => player.playMedia(item, true)}
                        onInspectItem={(item) => setSelectedInfoItem(item)}
                        onSeeAll={() => navigateToSection('movies')}
                      />
                    )}

                    {seriesHomeItems.length > 0 && (
                      <MediaCarousel
                        title={t('nav.series')}
                        items={seriesHomeItems}
                        variant="trending"
                        onPlayItem={(item) => player.playMedia(item, true)}
                        onInspectItem={(item) => setSelectedInfoItem(item)}
                        onSeeAll={() => navigateToSection('series')}
                      />
                    )}

                    {favoriteHomeItems.length > 0 && (
                      <MediaCarousel
                        title={t('home.favorites')}
                        items={favoriteHomeItems}
                        variant="trending"
                        onPlayItem={(item) => player.playMedia(item, true)}
                        onInspectItem={(item) => setSelectedInfoItem(item)}
                        onSeeAll={() => navigateToSection('favorites')}
                      />
                    )}
                  </div>
                </div>
              ))}

            {activeSection === 'series' && (
              <SeriesGroupedView
                items={filteredCategoryItems}
                progressMap={progressMap}
                myListIds={myListIds}
                favoriteIds={favoriteIds}
                isImporting={isImporting}
                onImportFiles={(files, target) => void onImportFiles(files, target)}
                onPlayItem={(item) => player.playMedia(item, true)}
                onInspectItem={(item) => setSelectedInfoItem(item)}
                onToggleMyList={onToggleMyList}
                onToggleFavorite={onToggleFavorite}
                onChangeCategory={onChangeMediaCategory}
              />
            )}

            {activeSection === 'library' && (
              <MediaLibraryView
                items={enrichedLibrary}
                progressMap={progressMap}
                myListIds={myListIds}
                favoriteIds={favoriteIds}
                isImporting={isImporting}
                importTarget={importTarget}
                onChangeImportTarget={onChangeImportTarget}
                onImportFiles={(files, target) => void onImportFiles(files, target)}
                onRescanLibrary={onRescanLibrary}
                onUpdateMediaItem={onUpdateMediaItem}
                onRemoveLibraryItem={onRemoveLibraryItem}
                onPlayItem={(item) => player.playMedia(item, true)}
                onInspectItem={(item) => setSelectedInfoItem(item)}
                onToggleMyList={onToggleMyList}
                onToggleFavorite={onToggleFavorite}
                onOpenPosterStudio={(item) => setPosterStudioItem(item)}
              />
            )}

            {activeSection === 'search' && (
              <SearchView
                items={enrichedLibrary}
                initialQuery={searchQuery}
                onQueryChange={setSearchQuery}
                progressMap={progressMap}
                myListIds={myListIds}
                favoriteIds={favoriteIds}
                onPlayItem={(item) => player.playMedia(item, true)}
                onInspectItem={(item) => setSelectedInfoItem(item)}
                onToggleMyList={onToggleMyList}
                onToggleFavorite={onToggleFavorite}
              />
            )}

            {activeSection === 'playlists' && (
              <PlaylistsView
                playlists={playlists}
                catalog={enrichedLibrary}
                onCreatePlaylist={onCreatePlaylist}
                onRenamePlaylist={onRenamePlaylist}
                onDeletePlaylist={onDeletePlaylist}
                onAddMediaToPlaylist={onAddMediaToPlaylist}
                onRemoveMediaFromPlaylist={onRemoveMediaFromPlaylist}
                onPlayItem={(item) => player.playMedia(item, true)}
                onInspectItem={(item) => setSelectedInfoItem(item)}
              />
            )}

            {activeSection === 'settings' && (
              <SettingsWorkspace
                settings={settings}
                hardwareSpecs={hardwareSpecs}
                fpsTelemetry={fpsTelemetry}
                effectiveTier={effectiveTier}
                initialTab={settingsInitialTab}
                posterCacheStats={posterCacheStats}
                onClearPosterCache={onClearPosterCache}
                onUpdateSettings={(patch) => {
                  if (patch.windowSizeMode && patch.windowSizeMode !== settings.windowSizeMode) {
                    handleSelectWindowSizeMode(patch.windowSizeMode);
                    const { windowSizeMode: _ignored, ...rest } = patch;
                    if (Object.keys(rest).length > 0) onUpdateSettings(rest);
                  } else {
                    onUpdateSettings(patch);
                  }
                }}
                onResetAllSettings={onResetAllSettings}
              />
            )}

            {(activeSection === 'movies' ||
              activeSection === 'music-videos' ||
              activeSection === 'favorites' ||
              activeSection === 'watch-later') && (
              <CollectionView
                section={activeSection}
                items={filteredCategoryItems}
                progressMap={progressMap}
                searchQuery={searchQuery}
                onSearchQueryChange={setSearchQuery}
                myListIds={myListIds}
                favoriteIds={favoriteIds}
                onPlayItem={(item) => player.playMedia(item, true)}
                onInspectItem={(item) => setSelectedInfoItem(item)}
                onToggleMyList={onToggleMyList}
                onToggleFavorite={onToggleFavorite}
                onOpenLibrary={() => navigateToSection('library')}
              />
            )}
          </main>
        </div>

        {/* Bottom Floating Glass Mini-Player (100% synced with Full Cinema Player) */}
        <MiniPlayer
          track={player.currentTrack}
          isPlaying={player.isPlaying}
          currentTime={player.currentTime}
          duration={player.duration}
          volume={player.volume}
          isMuted={player.isMuted}
          isShuffle={player.isShuffle}
          isRepeat={player.isRepeat}
          isQueueOpen={player.isQueueOpen}
          ambientGlow={showAmbientAurora}
          isCompactSquare={isCompactSquare}
          onTogglePlay={player.togglePlay}
          onPrevTrack={() => player.stepTrack(-1)}
          onNextTrack={() => player.stepTrack(1)}
          onSeek={player.seek}
          onVolumeChange={player.setVolume}
          onToggleMute={player.toggleMute}
          onToggleShuffle={player.toggleShuffle}
          onToggleRepeat={player.toggleRepeat}
          onToggleQueue={() => {
            player.setActiveCinemaMenu('none');
            player.setIsQueueOpen((q) => !q);
          }}
          onOpenFullscreen={player.openCinema}
          onOpenLibrary={() => navigateToSection('library')}
        />
      </div>

      {/* Quick Compact Square Exit Chip (visible outside the square frame) */}
      {isCompactSquare && (
        <button
          type="button"
          onClick={() => handleSelectWindowSizeMode('standard')}
          aria-label={t('window.expandFullSize')}
          className="fixed bottom-4 end-4 z-30 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#11111C]/90 hover:bg-white/[0.12] border border-[rgba(var(--accent-secondary-rgb),0.45)] text-xs font-medium text-[var(--accent-tint)] shadow-lg transition-colors"
        >
          <Minimize2 className="w-3.5 h-3.5" />
          <span>{t('window.expandFullSize')}</span>
        </button>
      )}

      {/* Unified Full Cinema Player (Persistent HTML5 Video/Audio + RTL Subtitles + Audio Menu) */}
      <CinematicPlayer settings={settings} onUpdateSettings={onUpdateSettings} />

      {/* Reorderable Queue Drawer (Accessible from both Mini Player and Full Cinema Player) */}
      <QueueDrawer
        isOpen={player.isQueueOpen}
        queue={player.queue}
        currentTrackIndex={player.currentTrackIndex}
        isPlaying={player.isPlaying}
        elevated={player.isCinemaOpen}
        onSelectTrack={player.selectQueueIndex}
        onReorderTrack={player.reorderQueueItem}
        onRemoveTrack={player.removeQueueItem}
        onImportLocalFiles={(files) => {
          void onImportFiles(files, importTarget).then((imported) => {
            if (imported.length > 0) {
              player.playMedia(imported[0], false);
            }
          });
        }}
        onClose={() => player.setIsQueueOpen(false)}
      />

      {/* User Profile Editor Modal */}
      <ProfileModal
        isOpen={isProfileModalOpen}
        profile={userProfile}
        libraryCount={enrichedLibrary.length}
        onSaveProfile={(updated) => {
          onSaveProfile(updated);
          showToast(`Profile updated for ${updated.displayName}`);
        }}
        onClose={() => setIsProfileModalOpen(false)}
      />

      {/* More Info Modal */}
      <MoreInfoModal
        item={liveSelectedInfoItem}
        isInMyList={liveSelectedInfoItem ? myListIds.includes(liveSelectedInfoItem.id) : false}
        isFavorite={liveSelectedInfoItem ? favoriteIds.includes(liveSelectedInfoItem.id) : false}
        onClose={() => setSelectedInfoItem(null)}
        onPlay={(item) => player.playMedia(item, true)}
        onToggleMyList={onToggleMyList}
        onToggleFavorite={onToggleFavorite}
        onOpenPosterStudio={(item) => setPosterStudioItem(item)}
        onChangeCategory={onChangeMediaCategory}
      />

      {/* Smart Cinematic Poster Studio Modal */}
      <PosterStudioModal
        item={livePosterStudioItem}
        defaultStyle={settings.defaultPosterStyle}
        performanceTier={effectiveTier}
        frameExtractionQuality={settings.frameExtractionQuality}
        onClose={() => setPosterStudioItem(null)}
        onSavePoster={onSaveStudioPoster}
        onResetPoster={onResetItemPoster}
      />

      {/* Window Close Dialog */}
      <CloseWindowModal
        isOpen={showCloseDialog}
        onCancel={() => setShowCloseDialog(false)}
        onResetSession={() => {
          player.setPlaying(false);
          if (player.isCinemaOpen) player.minimizeToDock();
          setActiveSection('home');
          setShowCloseDialog(false);
          showToast('Playback paused');
        }}
      />

      {/* Global Drag-and-Drop Overlay */}
      {isDraggingFiles && (
        <div
          data-testid="global-drop-overlay"
          className="fixed inset-0 z-[80] bg-[#050509]/85 backdrop-blur-xl flex items-center justify-center p-6 pointer-events-none"
        >
          <div className="max-w-md w-full rounded-3xl border-2 border-dashed border-[var(--accent-secondary)] bg-[#11111C]/90 p-10 text-center shadow-[0_0_60px_rgba(var(--accent-rgb),0.4)]">
            <div className="nova-play-btn w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <UploadCloud className="w-7 h-7 text-white" />
            </div>
            <h2 className="text-lg font-bold text-white mb-1">{t('library.dropTitle')}</h2>
            <p className="text-sm text-[#B4B4C6]">{t('library.dropDesc')}</p>
          </div>
        </div>
      )}

      {/* Subtle Floating Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed ${
            isCompactSquare ? 'bottom-4 end-4' : 'bottom-[104px] end-6'
          } z-[75] px-4 py-2.5 rounded-xl bg-[#131126]/95 border border-[rgba(var(--accent-secondary-rgb),0.45)] backdrop-blur-xl text-xs font-medium text-[#F5F5FA] shadow-[0_10px_30px_rgba(0,0,0,0.65)]`}
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default function App() {
  // Hardware Detection (instant web probe + async Tauri sysinfo/DXGI upgrade)
  const [hardwareSpecs, setHardwareSpecs] = useState<HardwareSpecs>(() => detectSystemHardware());
  const [fpsTelemetry, setFpsTelemetry] = useState<FpsTelemetry>(() => ({
    fps: 60,
    frameTimeMs: 16.7,
    activeTier: hardwareSpecs.baselineTier,
    lastAdaptedAt: 0,
    cooldownRemainingMs: 0,
    statusNote: `Baseline ${formatTierLabel(hardwareSpecs.baselineTier)} detected`,
  }));

  useEffect(() => {
    if (!nativeBridge.isTauri()) return;
    let active = true;
    nativeBridge
      .getSystemHardwareInfo()
      .then((nativeHw) => {
        if (active && nativeHw && nativeHw.baselineTier) {
          setHardwareSpecs(nativeHw);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Persistent Personal Settings & User Profile
  const [settings, setSettings] = useState<PlayerSettings>(() => readSettingsStorage());
  const [userProfile, setUserProfile] = useState<UserProfile>(() => loadProfileFromStorage());
  const [importTarget, setImportTarget] = useState<ImportCategoryTarget>('auto');

  // Unified Real Library State (strictly zero mock movies — hydrated from IndexedDB)
  const [libraryItems, setLibraryItems] = useState<MediaItem[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, PlaybackProgressRecord>>({});
  const [isImporting, setIsImporting] = useState(false);

  // Persistent Personal Lists & Playlists (hydrated from IndexedDB)
  const [myListIds, setMyListIds] = useState<string[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Hydrate persisted library, playback progress, lists, playlists, posters, and user profile from IndexedDB
  useEffect(() => {
    let active = true;
    storageService
      .hydrateSnapshot()
      .then((snap) => {
        if (!active) return;

        if (snap.mediaItems.length > 0) {
          const hydratedItems = snap.mediaItems.map((item) => {
            const cachedPosterUrl = snap.posters[item.id];
            const pMeta = snap.posterMetaMap[item.id];
            if (!cachedPosterUrl && !pMeta) return item;
            return {
              ...item,
              customPosterDataUrl: cachedPosterUrl ?? item.customPosterDataUrl,
              posterStyle: pMeta?.style ?? item.posterStyle,
              posterSourceKind: pMeta?.sourceKind ?? item.posterSourceKind,
              posterUpdatedAt: pMeta?.updatedAt ?? item.posterUpdatedAt,
              posterByteSize: pMeta?.byteSize ?? item.posterByteSize,
              posterMimeType: pMeta?.mimeType ?? item.posterMimeType,
            };
          });
          setLibraryItems(hydratedItems);
        }

        if (Object.keys(snap.progressMap).length > 0) {
          setProgressMap(snap.progressMap);
        }
        if (snap.favoriteIds) {
          setFavoriteIds(snap.favoriteIds);
        }
        if (snap.watchLaterIds) {
          setMyListIds(snap.watchLaterIds);
        }
        if (snap.playlists) {
          setPlaylists(snap.playlists);
        }
        if (snap.userProfile) {
          setUserProfile((current) =>
            snap.userProfile!.updatedAt >= current.updatedAt ? snap.userProfile! : current
          );
        }
      })
      .catch(() => {
        // Ignore IndexedDB unavailable errors cleanly
      });

    return () => {
      active = false;
    };
  }, []);

  // Start lightweight FPS monitor with 10-second hysteresis
  useEffect(() => {
    const monitor = new FpsMonitor(hardwareSpecs.baselineTier, (telemetry) => {
      setFpsTelemetry(telemetry);
    });
    monitor.start();
    return () => monitor.stop();
  }, [hardwareSpecs.baselineTier]);

  // Compute effective visual tier and apply root classes (perf-low | perf-balanced | perf-high)
  const effectiveTier = useMemo(
    () =>
      resolveEffectiveTier({
        hardwareProfile: settings.hardwareProfile,
        visualEffects: settings.visualEffects,
        runtimeAdaptiveTier: fpsTelemetry.activeTier,
      }),
    [settings.hardwareProfile, settings.visualEffects, fpsTelemetry.activeTier]
  );

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('perf-low', 'perf-balanced', 'perf-high');
    root.classList.add(tierToRootClass(effectiveTier));

    root.classList.remove('theme-midnight', 'theme-oled');
    if (settings.theme === 'Midnight Violet') root.classList.add('theme-midnight');
    if (settings.theme === 'OLED True Black') root.classList.add('theme-oled');

    applyAccentThemeToRoot(settings.accentTheme, root);
  }, [effectiveTier, settings.theme, settings.accentTheme]);

  // Persist ALL user settings in localStorage automatically
  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  // Persist User Profile automatically to both localStorage and IndexedDB
  useEffect(() => {
    saveProfileToStorage(userProfile);
    void storageService.saveUserProfile(userProfile).catch(() => {});
  }, [userProfile]);

  // Toast auto-dismiss
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const showToast = useCallback((msg: string) => setToastMessage(msg), []);

  const handleUpdateSettings = useCallback((patch: Partial<PlayerSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetAllSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    showToast('Settings restored to Adaptive defaults');
  }, [showToast]);

  const handleSaveProfile = useCallback((updated: UserProfile) => {
    setUserProfile(updated);
  }, []);

  const handleAccumulateWatchTime = useCallback((deltaSeconds: number) => {
    setUserProfile((prev) => accumulateWatchSeconds(prev, deltaSeconds));
  }, []);

  const handleMediaCompleted = useCallback((mediaId: string) => {
    setUserProfile((prev) => markMediaCompletedInProfile(prev, mediaId));
  }, []);

  // Save playback progress -> IndexedDB
  const handleSavePlaybackProgress = useCallback((record: PlaybackProgressRecord) => {
    setProgressMap((prev) => ({ ...prev, [record.mediaId]: record }));
    void storageService.savePlaybackProgress(record).catch(() => {});
  }, []);

  // Local Media Import (Files, Folder, Drag-and-Drop, or Web File Handling API) -> Metadata + Smart Poster + IndexedDB
  const handleImportFiles = useCallback(
    async (
      files: FileList | File[],
      targetCategory: ImportCategoryTarget = 'auto'
    ): Promise<MediaItem[]> => {
      setIsImporting(true);
      try {
        const result = await importLocalMediaBatch({
          files,
          existingLibrary: libraryItems,
          targetCategory,
          autoPosterGeneration: settings.autoPosterGeneration,
          defaultPosterStyle: settings.defaultPosterStyle,
          performanceTier: effectiveTier,
          frameExtractionQuality: settings.frameExtractionQuality,
        });

        if (result.imported.length === 0) {
          showToast('No supported video or audio files found');
          return [];
        }

        const newItems = result.imported.map((r) => r.item);
        setLibraryItems((prev) => [...newItems, ...prev]);

        await storageService.upsertMediaItems(newItems).catch(() => {});
        await Promise.all(
          result.imported
            .filter((r) => Boolean(r.posterBlob || r.posterDataUrl))
            .map((r) =>
              r.posterBlob
                ? storageService
                    .savePosterBlob({
                      mediaId: r.item.id,
                      blob: r.posterBlob,
                      mimeType: r.posterMimeType || 'image/webp',
                      byteSize: r.posterByteSize || r.posterBlob.size,
                      style: r.posterStyle,
                      sourceKind: 'auto-frame',
                      selectedTimestampSec: r.selectedTimestampSec,
                    })
                    .catch(() => {})
                : storageService.savePoster(r.item.id, r.posterDataUrl!).catch(() => {})
            )
        );

        const dupNote =
          result.duplicateCount > 0 ? ` (${result.duplicateCount} duplicate flagged)` : '';
        showToast(
          result.imported.length === 1
            ? `Imported “${newItems[0].title}”${dupNote}`
            : `Imported ${result.imported.length} local media files${dupNote}`
        );
        return newItems;
      } finally {
        setIsImporting(false);
      }
    },
    [
      libraryItems,
      settings.autoPosterGeneration,
      settings.defaultPosterStyle,
      settings.frameExtractionQuality,
      effectiveTier,
      showToast,
    ]
  );

  // Register a file path launched via Windows "Open with NovaPlayer" (Tauri CLI / single-instance)
  const handleRegisterNativeLaunchPath = useCallback(
    (filePath: string): MediaItem => {
      const existing = libraryItems.find(
        (m) => m.filePath === filePath || m.streamUrl === filePath
      );
      if (existing) return existing;

      const segments = filePath.split(/[\\/]/).filter(Boolean);
      const fileName = segments[segments.length - 1] || 'Video.mp4';
      const parsed = parseFilenameMetadata(fileName, '', filePath, 'auto');
      const caps = detectVideoCapabilities({
        fileName,
        isAudio: parsed.isAudio,
      });
      const now = Date.now();
      const item: MediaItem = {
        id: `launch-${now}-${Math.random().toString(36).slice(2, 7)}`,
        title: parsed.title,
        year: parsed.year,
        duration: '—',
        durationSeconds: 0,
        genres: parsed.isAudio ? ['Audio'] : parsed.category === 'series' ? ['Series'] : ['Movies'],
        category: parsed.category,
        seriesName: parsed.seriesName,
        seasonNumber: parsed.seasonNumber,
        episodeNumber: parsed.episodeNumber,
        rating: 'NR',
        imdbScore: '—',
        badges: caps.badges,
        dynamicRange: caps.dynamicRange,
        audioCapabilities: caps.audioCapabilities,
        resolutionTier: caps.tier,
        synopsis: `Opened directly with NovaPlayer (${fileName}).`,
        director: 'Opened with NovaPlayer',
        cast: [],
        codec: parsed.extension.toUpperCase(),
        audioFormat: caps.audioSummary,
        artworkVariant: parsed.isAudio ? 'music-synth' : 'blade-runner',
        streamUrl: filePath,
        filePath,
        fileName,
        isLocalImport: true,
        addedAt: now,
      };
      setLibraryItems((prev) => [item, ...prev]);
      void storageService.upsertMediaItem(item).catch(() => {});
      return item;
    },
    [libraryItems]
  );

  // Rescan Library: recompute duplicate fingerprints & sync IndexedDB
  const handleRescanLibrary = useCallback(() => {
    setLibraryItems((prev) => {
      const seenFingerprints = new Set<string>();
      let dupFound = 0;
      const rescanned = prev.map((item) => {
        if (!item.fileName || typeof item.fileSizeBytes !== 'number') {
          return item;
        }
        const fp = computeFileFingerprint(item.fileName, item.fileSizeBytes);
        const isDuplicate = seenFingerprints.has(fp);
        seenFingerprints.add(fp);
        if (isDuplicate) dupFound += 1;
        return { ...item, fingerprint: fp, isDuplicate };
      });
      void storageService.upsertMediaItems(rescanned).catch(() => {});
      showToast(
        dupFound > 0
          ? `Library rescanned: ${rescanned.length} items (${dupFound} duplicate)`
          : `Library rescanned: ${rescanned.length} items verified`
      );
      return rescanned;
    });
  }, [showToast]);

  // Edit Metadata Modal Save -> updates catalog + persists item & custom poster to IndexedDB
  const handleUpdateMediaItem = useCallback(
    (id: string, patch: Partial<MediaItem>, newPosterDataUrl?: string) => {
      setLibraryItems((prev) => {
        const next = prev.map((item) => (item.id === id ? { ...item, ...patch } : item));
        const updated = next.find((i) => i.id === id);
        if (updated) {
          void storageService.upsertMediaItem(updated).catch(() => {});
        }
        return next;
      });
      if (newPosterDataUrl) {
        void storageService.savePoster(id, newPosterDataUrl).catch(() => {});
      }
      showToast('Media metadata saved to library');
    },
    [showToast]
  );

  // Quick Movie <-> Series category switch
  const handleChangeMediaCategory = useCallback(
    (item: MediaItem, nextCategory: MediaCategory) => {
      const patch: Partial<MediaItem> =
        nextCategory === 'series'
          ? {
              category: 'series',
              seriesName: item.seriesName || item.title,
              seasonNumber: item.seasonNumber ?? 1,
              episodeNumber: item.episodeNumber ?? 1,
            }
          : {
              category: nextCategory,
              seriesName: undefined,
              seasonNumber: undefined,
              episodeNumber: undefined,
            };

      setLibraryItems((prev) => {
        const next = prev.map((entry) =>
          entry.id === item.id ? { ...entry, ...patch } : entry
        );
        const updated = next.find((i) => i.id === item.id);
        if (updated) {
          void storageService.upsertMediaItem(updated).catch(() => {});
        }
        return next;
      });
      showToast(
        nextCategory === 'series'
          ? `Moved “${item.title}” to Series`
          : `Moved “${item.title}” to Movies`
      );
    },
    [showToast]
  );

  // Remove Library Entry (never touches user files on disk)
  const handleRemoveLibraryItem = useCallback(
    (id: string) => {
      setLibraryItems((prev) => {
        const target = prev.find((i) => i.id === id);
        if (target?.streamUrl?.startsWith('blob:')) {
          URL.revokeObjectURL(target.streamUrl);
        }
        return prev.filter((i) => i.id !== id);
      });
      setMyListIds((prev) => {
        const next = prev.filter((itemId) => itemId !== id);
        void storageService.saveUserList('watch_later', next).catch(() => {});
        return next;
      });
      setFavoriteIds((prev) => {
        const next = prev.filter((itemId) => itemId !== id);
        void storageService.saveUserList('favorites', next).catch(() => {});
        return next;
      });
      void storageService.deleteMediaItem(id).catch(() => {});
      showToast('Removed library entry (original file untouched)');
    },
    [showToast]
  );

  const handleToggleMyList = useCallback(
    (item: MediaItem) => {
      setMyListIds((prev) => {
        const exists = prev.includes(item.id);
        const next = toggleIdInList(prev, item.id);
        void storageService.saveUserList('watch_later', next).catch(() => {});
        showToast(
          exists ? `Removed “${item.title}” from My List` : `Added “${item.title}” to My List`
        );
        return next;
      });
    },
    [showToast]
  );

  const handleToggleFavorite = useCallback(
    (item: MediaItem) => {
      setFavoriteIds((prev) => {
        const exists = prev.includes(item.id);
        const next = toggleIdInList(prev, item.id);
        void storageService.saveUserList('favorites', next).catch(() => {});
        showToast(
          exists ? `Removed “${item.title}” from Favorites` : `Saved “${item.title}” to Favorites`
        );
        return next;
      });
    },
    [showToast]
  );

  // Full Playlists CRUD persisted in IndexedDB
  const handleCreatePlaylist = useCallback(
    (name: string) => {
      const now = Date.now();
      const created: PlaylistItem = {
        id: `pl-${now}`,
        name,
        description: 'Custom user playlist.',
        mediaIds: [],
        createdAt: now,
        updatedAt: now,
      };
      setPlaylists((prev) => {
        const next = [created, ...prev];
        void storageService.saveAllPlaylists(next).catch(() => {});
        return next;
      });
      showToast(`Created playlist “${name}”`);
    },
    [showToast]
  );

  const handleRenamePlaylist = useCallback(
    (id: string, newName: string) => {
      setPlaylists((prev) => {
        const next = prev.map((pl) =>
          pl.id === id ? { ...pl, name: newName, updatedAt: Date.now() } : pl
        );
        void storageService.saveAllPlaylists(next).catch(() => {});
        return next;
      });
      showToast(`Renamed playlist to “${newName}”`);
    },
    [showToast]
  );

  const handleDeletePlaylist = useCallback(
    (id: string) => {
      setPlaylists((prev) => {
        const next = prev.filter((pl) => pl.id !== id);
        void storageService.saveAllPlaylists(next).catch(() => {});
        return next;
      });
      showToast('Playlist deleted');
    },
    [showToast]
  );

  const handleAddMediaToPlaylist = useCallback(
    (playlistId: string, mediaId: string) => {
      setPlaylists((prev) => {
        const next = prev.map((pl) =>
          pl.id === playlistId && !pl.mediaIds.includes(mediaId)
            ? { ...pl, mediaIds: [...pl.mediaIds, mediaId], updatedAt: Date.now() }
            : pl
        );
        void storageService.saveAllPlaylists(next).catch(() => {});
        return next;
      });
      showToast('Added item to playlist');
    },
    [showToast]
  );

  const handleRemoveMediaFromPlaylist = useCallback(
    (playlistId: string, mediaId: string) => {
      setPlaylists((prev) => {
        const next = prev.map((pl) =>
          pl.id === playlistId
            ? { ...pl, mediaIds: pl.mediaIds.filter((id) => id !== mediaId), updatedAt: Date.now() }
            : pl
        );
        void storageService.saveAllPlaylists(next).catch(() => {});
        return next;
      });
      showToast('Removed item from playlist');
    },
    [showToast]
  );

  // Save Poster Studio composed WebP/JPEG blob into IndexedDB cache & update library live
  const handleSaveStudioPoster = useCallback(
    (output: SavedPosterOutput) => {
      const updatedAt = Date.now();
      setLibraryItems((prev) =>
        prev.map((item) =>
          item.id === output.mediaId
            ? {
                ...item,
                customPosterDataUrl: output.dataUrl,
                posterStyle: output.style,
                posterSourceKind: output.sourceKind,
                posterUpdatedAt: updatedAt,
                posterByteSize: output.byteSize,
                posterMimeType: output.mimeType,
              }
            : item
        )
      );
      void storageService
        .savePosterBlob({
          mediaId: output.mediaId,
          blob: output.blob,
          mimeType: output.mimeType,
          byteSize: output.byteSize,
          style: output.style,
          sourceKind: output.sourceKind,
          selectedTimestampSec: output.selectedTimestampSec,
        })
        .catch(() => {});

      const fmt = output.mimeType === 'image/webp' ? 'WebP' : 'JPEG';
      const kb = Math.max(1, Math.round(output.byteSize / 1024));
      showToast(`Poster cached in IndexedDB (${fmt} · ${kb} KB)`);
    },
    [showToast]
  );

  const handleResetItemPoster = useCallback(
    (mediaId: string) => {
      setLibraryItems((prev) =>
        prev.map((item) =>
          item.id === mediaId
            ? {
                ...item,
                customPosterDataUrl: undefined,
                posterStyle: undefined,
                posterSourceKind: undefined,
                posterUpdatedAt: undefined,
                posterByteSize: undefined,
                posterMimeType: undefined,
              }
            : item
        )
      );
      void storageService.deletePoster(mediaId).catch(() => {});
      showToast('Restored default artwork & cleared cached poster');
    },
    [showToast]
  );

  const handleClearPosterCache = useCallback(() => {
    setLibraryItems((prev) =>
      prev.map((item) =>
        item.customPosterDataUrl
          ? {
              ...item,
              customPosterDataUrl: undefined,
              posterStyle: undefined,
              posterSourceKind: undefined,
              posterUpdatedAt: undefined,
              posterByteSize: undefined,
              posterMimeType: undefined,
            }
          : item
      )
    );
    void storageService.clearAllPosters().catch(() => {});
    showToast('Cleared IndexedDB poster cache');
  }, [showToast]);

  const posterCacheStats = useMemo(() => {
    let count = 0;
    let totalBytes = 0;
    libraryItems.forEach((item) => {
      if (item.customPosterDataUrl) {
        count += 1;
        totalBytes += item.posterByteSize ?? 48 * 1024;
      }
    });
    return { count, totalBytes };
  }, [libraryItems]);

  return (
    <I18nProvider language={settings.language}>
      <PlayerProvider
        mediaCatalog={libraryItems}
        progressMap={progressMap}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onSavePlaybackProgress={handleSavePlaybackProgress}
        onAccumulateWatchTime={handleAccumulateWatchTime}
        onMediaCompleted={handleMediaCompleted}
        showToast={showToast}
      >
        <NovaShell
          libraryItems={libraryItems}
          progressMap={progressMap}
          isImporting={isImporting}
          importTarget={importTarget}
          onChangeImportTarget={setImportTarget}
          settings={settings}
          userProfile={userProfile}
          onSaveProfile={handleSaveProfile}
          hardwareSpecs={hardwareSpecs}
          fpsTelemetry={fpsTelemetry}
          effectiveTier={effectiveTier}
          onUpdateSettings={handleUpdateSettings}
          onResetAllSettings={handleResetAllSettings}
          myListIds={myListIds}
          favoriteIds={favoriteIds}
          playlists={playlists}
          onImportFiles={handleImportFiles}
          onRegisterNativeLaunchPath={handleRegisterNativeLaunchPath}
          onRescanLibrary={handleRescanLibrary}
          onUpdateMediaItem={handleUpdateMediaItem}
          onChangeMediaCategory={handleChangeMediaCategory}
          onRemoveLibraryItem={handleRemoveLibraryItem}
          onToggleMyList={handleToggleMyList}
          onToggleFavorite={handleToggleFavorite}
          onCreatePlaylist={handleCreatePlaylist}
          onRenamePlaylist={handleRenamePlaylist}
          onDeletePlaylist={handleDeletePlaylist}
          onAddMediaToPlaylist={handleAddMediaToPlaylist}
          onRemoveMediaFromPlaylist={handleRemoveMediaFromPlaylist}
          posterCacheStats={posterCacheStats}
          onSaveStudioPoster={handleSaveStudioPoster}
          onResetItemPoster={handleResetItemPoster}
          onClearPosterCache={handleClearPosterCache}
          toastMessage={toastMessage}
          showToast={showToast}
        />
      </PlayerProvider>
    </I18nProvider>
  );
}
