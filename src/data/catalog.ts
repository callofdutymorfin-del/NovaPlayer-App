import {
  AudioStreamTrack,
  AudioTrack,
  KeyboardShortcutMap,
  MediaItem,
  PlayerSettings,
  PlaylistItem,
} from '../types/media';

export const DEFAULT_AUDIO_STREAMS: AudioStreamTrack[] = [
  {
    id: 'audio-primary',
    label: 'Primary Audio Track (Default)',
    language: 'Original',
    channels: '5.1 / Stereo',
    codec: 'Auto',
  },
  {
    id: 'audio-fa-dub',
    label: 'Persian (فارسی) — Track 2',
    language: 'Persian',
    channels: '5.1 ch',
    codec: 'EAC3 / AAC',
  },
  {
    id: 'audio-commentary',
    label: 'Secondary / Commentary Track',
    language: 'English',
    channels: '2.0 ch',
    codec: 'AAC',
  },
];

// Real library only: zero fake or hardcoded mock movies/tracks/playlists.
export const MEDIA_CATALOG: MediaItem[] = [];
export const INITIAL_QUEUE: AudioTrack[] = [];
export const INITIAL_PLAYLISTS: PlaylistItem[] = [];

export const DEFAULT_SHORTCUTS: KeyboardShortcutMap = {
  playPause: 'Space',
  seekBackward: 'ArrowLeft',
  seekForward: 'ArrowRight',
  volumeUp: 'ArrowUp',
  volumeDown: 'ArrowDown',
  toggleFullscreen: 'F',
  windowModeSquare: '1',
  windowModeStandard: '2',
  windowModeFullscreen: '3',
  toggleMute: 'M',
  toggleSubtitleMenu: 'S',
  toggleAudioMenu: 'A',
  speedDown: '[',
  speedUp: ']',
  nextTrack: 'N',
  prevTrack: 'P',
  toggleQueue: 'Q',
  toggleSidebar: 'B',
  openSearch: '/',
  openSettings: ',',
};

export const DEFAULT_SETTINGS: PlayerSettings = {
  // General
  language: 'en',
  startupView: 'home',
  theme: 'Nova Obsidian',
  accentTheme: 'nova-purple',
  windowSizeMode: 'standard',

  // Performance
  hardwareProfile: 'ADAPTIVE',
  visualEffects: 'ADAPTIVE',
  hardwareDecoding: 'Auto (DXVA2 / D3D11)',
  cacheLimitMb: 2048,
  backgroundConcurrency: 4,
  ambientAuroraGlow: true,

  // Playback
  defaultSpeed: 1,
  resumePlayback: true,
  aspectRatio: 'Auto',
  autoPlayNext: true,
  hdrPassthrough: true,
  defaultQuality: '4K Ultra HD',
  isShuffle: false,
  isRepeat: true,

  // Subtitles
  subtitleLanguage: 'English (CC)',
  subtitleFont: 'Vazirmatn',
  subtitleSize: 'Medium',
  subtitleColor: '#F5F5FA',
  subtitleOutline: 'Drop Shadow',
  subtitlePosition: 'Bottom',
  subtitleDelayMs: 0,
  rtlOptimization: true,

  // Audio
  volume: 80,
  isMuted: false,
  volumeBoost: 100,
  audioDelayMs: 0,
  dolbyAtmosOutput: true,

  // Artwork
  autoPosterGeneration: true,
  defaultPosterStyle: 'dark-premium',
  frameExtractionQuality: 'Balanced HD',

  // Keyboard Shortcuts
  shortcuts: { ...DEFAULT_SHORTCUTS },
};
