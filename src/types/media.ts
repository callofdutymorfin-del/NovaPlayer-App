export type NavSection =
  | 'home'
  | 'movies'
  | 'series'
  | 'music-videos'
  | 'favorites'
  | 'watch-later'
  | 'playlists'
  | 'library'
  | 'search'
  | 'settings';

export type AppLanguage = 'en' | 'fa';

export type MediaCategory = 'movie' | 'series' | 'music-video';

export type ImportCategoryTarget = 'auto' | 'movie' | 'series';

export type WindowSizeMode = 'compact-square' | 'standard' | 'borderless-fullscreen';

export type AccentThemeId =
  | 'nova-purple'
  | 'crimson-red'
  | 'emerald-green'
  | 'sapphire-blue'
  | 'ocean-teal'
  | 'cinematic-gold'
  | 'velvet-rose';

export type ArtworkVariant =
  | 'dark-knight'
  | 'avengers'
  | 'top-gun'
  | 'joker'
  | 'stranger-things'
  | 'blade-runner'
  | 'oppenheimer'
  | 'music-synth'
  | 'music-orchestra';

export type HeroTitleStyle = 'crimson-batman' | 'amber-dune' | 'arctic-interstellar' | 'steel-inception';

export type ResolutionTier = '4K' | '2K' | '1080p' | '720p' | 'SD' | 'Audio';

export type DynamicRangeBadge = 'HDR' | 'HDR10' | 'Dolby Vision';

export type AudioCapabilityBadge = 'Dolby Atmos' | 'DTS' | '7.1' | '5.1' | 'Stereo';

export type MediaBadge = ResolutionTier | DynamicRangeBadge | AudioCapabilityBadge;

export interface UserProfile {
  displayName: string;
  avatarDataUrl?: string;
  avatarPresetId: string;
  totalWatchSeconds: number;
  completedMediaIds: string[];
  updatedAt: number;
}

export interface MediaItem {
  id: string;
  title: string;
  displayTitlePrefix?: string;
  displayTitleMain?: string;
  titleStyle?: HeroTitleStyle;
  year: number;
  duration: string;
  durationSeconds: number;
  genres: string[];
  category: MediaCategory;
  rating: string;
  imdbScore: string;
  badges: MediaBadge[];
  synopsis: string;
  director: string;
  cast: string[];
  codec: string;
  audioFormat: string;
  image?: string;
  artworkVariant?: ArtworkVariant;
  streamUrl?: string;
  isFeatured?: boolean;
  isContinueWatching?: boolean;
  watchProgress?: number; // 0 to 100
  isTrending?: boolean;
  soundtrackTitle?: string;
  soundtrackArtist?: string;
  soundtrackDurationSec?: number;

  // Series Organization (Movies vs. Series separation)
  seriesName?: string;
  seasonNumber?: number;
  episodeNumber?: number;

  // Local Library, Metadata Extraction & Capability Detection
  fileName?: string;
  filePath?: string;
  fileSizeBytes?: number;
  videoWidth?: number;
  videoHeight?: number;
  resolutionTier?: ResolutionTier;
  dynamicRange?: DynamicRangeBadge[];
  audioCapabilities?: AudioCapabilityBadge[];
  addedAt?: number;
  isLocalImport?: boolean;
  sourceFolder?: string;
  fingerprint?: string;
  isDuplicate?: boolean;
  customPosterDataUrl?: string;

  // Smart Cinematic Poster Engine metadata
  posterStyle?: PosterStyleId;
  posterSourceKind?: 'auto-frame' | 'manual-frame' | 'custom-upload';
  posterUpdatedAt?: number;
  posterByteSize?: number;
  posterMimeType?: string;
}

export type PosterStyleId =
  | 'original-cinematic'
  | 'dark-premium'
  | 'minimal-poster'
  | 'dramatic-contrast'
  | 'artistic-cinematic';

export interface PosterFrameScore {
  brightness: number; // 0..1 average luminance
  brightnessBalance: number; // 0..100 score peaking in cinematic midtones
  contrastVariance: number; // 0..100 luminance spread
  colorRichness: number; // 0..100 saturation & chromatic diversity
  edgeSharpness: number; // 0..100 Sobel/Laplacian gradient magnitude
  compositeScore: number; // 0..100 weighted total
  isRejected: boolean;
  rejectionReason?: 'black-screen' | 'too-dark' | 'washed-out' | 'flat-blank';
}

export interface PosterCandidateFrame {
  id: string;
  timestampSec: number;
  width: number;
  height: number;
  thumbnailDataUrl: string;
  fullFrameDataUrl: string;
  score: PosterFrameScore;
  isCustomCapture?: boolean;
}

export interface PosterCacheEntry {
  mediaId: string;
  blob?: Blob;
  dataUrl?: string;
  mimeType: string;
  byteSize: number;
  style?: PosterStyleId;
  sourceKind?: 'auto-frame' | 'manual-frame' | 'custom-upload';
  selectedTimestampSec?: number;
  updatedAt: number;
}

export interface PlaybackProgressRecord {
  mediaId: string;
  positionSec: number;
  durationSec: number;
  progressPct: number;
  updatedAt: number;
  completed: boolean;
}

export interface WatchHistoryRecord {
  mediaId: string;
  watchedAt: number;
  lastPositionSec: number;
}

export interface SearchFilterState {
  query: string;
  category?: 'All' | MediaCategory;
  genre: string;
  resolution: 'All' | ResolutionTier;
  duration: 'All' | 'Short' | 'Medium' | 'Long';
  watchStatus: 'All' | 'Unwatched' | 'Partially Watched' | 'Favorites';
  sortBy: 'added' | 'title' | 'year' | 'duration';
}

export interface AudioTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  image?: string;
  artworkVariant?: ArtworkVariant;
  mediaId?: string;
  streamUrl?: string;
  mediaKind?: 'video' | 'audio';
  isLocalFile?: boolean;
}

export interface PlaylistItem {
  id: string;
  name: string;
  description: string;
  mediaIds: string[];
  createdAt?: number;
  updatedAt?: number;
}

// Adaptive Performance & Full Settings Types
export type PerformanceTier = 'LOW_END' | 'BALANCED' | 'HIGH_PERFORMANCE';
export type HardwareProfileMode = 'ADAPTIVE' | PerformanceTier;
export type VisualEffectsMode = 'ADAPTIVE' | 'MINIMAL' | 'BALANCED' | 'MAXIMUM';

export type SettingsTab =
  | 'general'
  | 'performance'
  | 'playback'
  | 'subtitles'
  | 'audio'
  | 'artwork'
  | 'shortcuts';

export interface HardwareSpecs {
  cpuCores: number;
  ramGb: number;
  ramEstimated: boolean;
  gpuRenderer: string;
  gpuVendor: string;
  isSoftwareGpu: boolean;
  screenWidth: number;
  screenHeight: number;
  pixelRatio: number;
  osName: string;
  baselineTier: PerformanceTier;
  score: number;
}

export interface FpsTelemetry {
  fps: number;
  frameTimeMs: number;
  activeTier: PerformanceTier;
  lastAdaptedAt: number;
  cooldownRemainingMs: number;
  statusNote: string;
}

// Playback, Subtitles (RTL) & Audio Engine Types
export type AspectRatioMode = 'Auto' | '16:9' | '21:9' | 'Fill' | '4:3';

export type PlaybackSpeed = 0.5 | 0.75 | 1 | 1.25 | 1.5 | 2;

export type SubtitleFontFamily =
  | 'Vazirmatn'
  | 'Tahoma'
  | 'Inter'
  | 'Plus Jakarta Sans'
  | 'Segoe UI'
  | 'Cinema Serif'
  | 'JetBrains Mono';

export interface SubtitleCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  isRtl: boolean;
}

export interface SubtitleTrack {
  id: string;
  label: string;
  language: string;
  isRtlDefault?: boolean;
  isExternal?: boolean;
  cues: SubtitleCue[];
}

export interface AudioStreamTrack {
  id: string;
  label: string;
  language: string;
  channels: string;
  codec: string;
}

export type ShortcutAction =
  | 'playPause'
  | 'seekBackward'
  | 'seekForward'
  | 'volumeUp'
  | 'volumeDown'
  | 'toggleFullscreen'
  | 'windowModeSquare'
  | 'windowModeStandard'
  | 'windowModeFullscreen'
  | 'toggleMute'
  | 'toggleSubtitleMenu'
  | 'toggleAudioMenu'
  | 'speedDown'
  | 'speedUp'
  | 'nextTrack'
  | 'prevTrack'
  | 'toggleQueue'
  | 'toggleSidebar'
  | 'openSearch'
  | 'openSettings';

export type KeyboardShortcutMap = Record<ShortcutAction, string>;

export interface PlayerSettings {
  // General
  language: AppLanguage;
  startupView: 'home' | 'library' | 'watch-later' | 'playlists';
  theme: 'Nova Obsidian' | 'Midnight Violet' | 'OLED True Black';
  accentTheme: AccentThemeId;
  windowSizeMode: WindowSizeMode;

  // Performance
  hardwareProfile: HardwareProfileMode;
  visualEffects: VisualEffectsMode;
  hardwareDecoding: 'Auto (DXVA2 / D3D11)' | 'D3D11VA' | 'NVDEC' | 'Software CPU';
  cacheLimitMb: number;
  backgroundConcurrency: number;
  ambientAuroraGlow: boolean;

  // Playback
  defaultSpeed: PlaybackSpeed;
  resumePlayback: boolean;
  aspectRatio: AspectRatioMode;
  autoPlayNext: boolean;
  hdrPassthrough: boolean;
  defaultQuality: '4K Ultra HD' | '1440p QHD' | '1080p HD';
  isShuffle: boolean;
  isRepeat: boolean;

  // Subtitles
  subtitleLanguage: 'English (CC)' | 'Persian' | 'Arabic' | 'Spanish' | 'Japanese' | 'Off';
  subtitleFont: SubtitleFontFamily;
  subtitleSize: 'Small' | 'Medium' | 'Large' | 'Extra Large';
  subtitleColor: '#F5F5FA' | '#FACC15' | '#67E8F9' | '#FDE68A';
  subtitleOutline: 'Drop Shadow' | 'Crisp Stroke' | 'Opaque Box' | 'None';
  subtitlePosition: 'Bottom' | 'Lower Third' | 'Top';
  subtitleDelayMs: number; // -5000 to +5000 ms
  rtlOptimization: boolean;

  // Audio
  volume: number; // 0 to 100
  isMuted: boolean;
  volumeBoost: number; // 100 to 200%
  audioDelayMs: number; // -500 to +500 ms
  dolbyAtmosOutput: boolean;

  // Artwork
  autoPosterGeneration: boolean;
  defaultPosterStyle: PosterStyleId;
  frameExtractionQuality: 'Fast Preview' | 'Balanced HD' | 'Reference 4K';

  // Keyboard Shortcuts
  shortcuts: KeyboardShortcutMap;
}
