import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  ListMusic,
  Maximize,
  Minimize,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  Ratio,
  SkipBack,
  SkipForward,
  Sliders,
  Subtitles,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AspectRatioMode,
  PlaybackSpeed,
  PlayerSettings,
  SubtitleFontFamily,
} from '../types/media';
import { formatTime } from '../utils/playerLogic';
import { useI18n } from '../i18n/I18nContext';
import { CapabilityBadges } from '../components/CapabilityBadges';
import { CinematicArtwork } from '../components/CinematicArtwork';
import { SubtitleOverlay } from '../subtitles/SubtitleOverlay';
import { PLAYBACK_SPEEDS, usePlayer } from './PlayerContext';

interface CinematicPlayerProps {
  settings: PlayerSettings;
  onUpdateSettings: (patch: Partial<PlayerSettings>) => void;
}

const ASPECT_OPTIONS: AspectRatioMode[] = ['Auto', '16:9', '21:9', 'Fill', '4:3'];

const SUBTITLE_FONTS: SubtitleFontFamily[] = [
  'Vazirmatn',
  'Tahoma',
  'Inter',
  'Plus Jakarta Sans',
  'Segoe UI',
  'Cinema Serif',
  'JetBrains Mono',
];

const SUBTITLE_COLORS: Array<{ value: PlayerSettings['subtitleColor']; label: string }> = [
  { value: '#F5F5FA', label: 'Pure White' },
  { value: '#FACC15', label: 'Cinema Gold' },
  { value: '#67E8F9', label: 'Ice Cyan' },
  { value: '#FDE68A', label: 'Warm Ivory' },
];

const AUDIO_EQ_BARS = [
  { maxH: 14, dur: '0.78s', delay: '0.0s' },
  { maxH: 22, dur: '0.62s', delay: '0.1s' },
  { maxH: 28, dur: '0.84s', delay: '0.05s' },
  { maxH: 34, dur: '0.68s', delay: '0.16s' },
  { maxH: 38, dur: '0.58s', delay: '0.08s' },
  { maxH: 30, dur: '0.76s', delay: '0.2s' },
  { maxH: 24, dur: '0.7s', delay: '0.12s' },
  { maxH: 18, dur: '0.88s', delay: '0.24s' },
  { maxH: 26, dur: '0.64s', delay: '0.06s' },
  { maxH: 32, dur: '0.74s', delay: '0.18s' },
  { maxH: 20, dur: '0.82s', delay: '0.14s' },
  { maxH: 14, dur: '0.66s', delay: '0.22s' },
];

function getVideoStageClasses(mode: AspectRatioMode): {
  frameClass: string;
  mediaClass: string;
} {
  switch (mode) {
    case '16:9':
      return {
        frameClass: 'w-full max-w-[177.78vh] aspect-video overflow-hidden',
        mediaClass: 'w-full h-full object-cover',
      };
    case '21:9':
      return {
        frameClass: 'w-full max-w-[233.33vh] aspect-[21/9] overflow-hidden',
        mediaClass: 'w-full h-full object-cover',
      };
    case '4:3':
      return {
        frameClass: 'h-full max-h-full aspect-[4/3] max-w-full overflow-hidden',
        mediaClass: 'w-full h-full object-cover',
      };
    case 'Fill':
      return {
        frameClass: 'w-full h-full overflow-hidden',
        mediaClass: 'w-full h-full object-cover',
      };
    case 'Auto':
    default:
      return {
        frameClass: 'w-full h-full overflow-hidden',
        mediaClass: 'w-full h-full object-contain',
      };
  }
}

export const CinematicPlayer: React.FC<CinematicPlayerProps> = ({
  settings,
  onUpdateSettings,
}) => {
  const {
    videoRef,
    cinemaContainerRef,
    currentTrack,
    activeMediaItem,
    isCinemaOpen,
    isPlaying,
    currentTime,
    duration,
    bufferedEnd,
    volume,
    isMuted,
    playbackSpeed,
    aspectRatio,
    isNativeFullscreen,
    isPiP,
    videoReady,
    streamFallbackActive,
    subtitleTracks,
    activeSubtitleTrackId,
    activeSubtitleTrack,
    audioTracks,
    activeAudioTrackId,
    activeCinemaMenu,
    isQueueOpen,
    togglePlay,
    seek,
    stepFrame,
    setVolume,
    toggleMute,
    setPlaybackSpeed,
    setAspectRatio,
    minimizeToDock,
    toggleNativeFullscreen,
    togglePiP,
    stepTrack,
    importLocalFiles,
    setActiveSubtitleTrackId,
    importSubtitleFile,
    setActiveAudioTrackId,
    setActiveCinemaMenu,
    toggleCinemaMenu,
    setIsQueueOpen,
  } = usePlayer();
  const { t, isRtl } = useI18n();
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  const mediaFileInputRef = useRef<HTMLInputElement | null>(null);
  const subtitleFileInputRef = useRef<HTMLInputElement | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const [controlsVisible, setControlsVisible] = useState(true);
  const [isHoveringHud, setIsHoveringHud] = useState(false);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPct, setHoverPct] = useState(0);
  const [showSpeedPicker, setShowSpeedPicker] = useState(false);
  const [showAspectPicker, setShowAspectPicker] = useState(false);

  // Auto-hide controls & cursor after 2.5s of mouse inactivity when playing
  const scheduleHide = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (
      !isCinemaOpen ||
      !isPlaying ||
      isHoveringHud ||
      activeCinemaMenu !== 'none' ||
      isQueueOpen ||
      showSpeedPicker ||
      showAspectPicker
    ) {
      setControlsVisible(true);
      return;
    }
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 2500);
  }, [
    isCinemaOpen,
    isPlaying,
    isHoveringHud,
    activeCinemaMenu,
    isQueueOpen,
    showSpeedPicker,
    showAspectPicker,
  ]);

  useEffect(() => {
    setControlsVisible(true);
    scheduleHide();
    return () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [scheduleHide]);

  const handlePointerActivity = () => {
    if (!controlsVisible) setControlsVisible(true);
    scheduleHide();
  };

  // Interactive scrubber drag & hover preview
  const computeScrubAtClientX = (clientX: number): { sec: number; pct: number } => {
    const rect = scrubberRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return { sec: 0, pct: 0 };
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return { sec: ratio * duration, pct: ratio * 100 };
  };

  const handleScrubPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const { sec, pct } = computeScrubAtClientX(e.clientX);
    setHoverTime(sec);
    setHoverPct(pct);
    if (e.buttons === 1) {
      seek(sec);
    }
  };

  const handleScrubPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const { sec, pct } = computeScrubAtClientX(e.clientX);
    setHoverTime(sec);
    setHoverPct(pct);
    seek(sec);
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPct = duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0;
  const effectiveVolume = isMuted ? 0 : volume;
  const { frameClass, mediaClass } = getVideoStageClasses(aspectRatio);
  const showLiveVideo =
    videoReady && !streamFallbackActive && currentTrack?.mediaKind !== 'audio';

  return (
    <div
      ref={cinemaContainerRef}
      data-testid="cinema-player-root"
      data-open={isCinemaOpen ? 'true' : 'false'}
      data-controls-visible={controlsVisible ? 'true' : 'false'}
      onPointerMove={isCinemaOpen ? handlePointerActivity : undefined}
      onPointerDown={isCinemaOpen ? handlePointerActivity : undefined}
      className={
        isCinemaOpen
          ? `fixed inset-0 z-50 bg-[#040408] flex flex-col justify-between overflow-hidden select-none ${
              controlsVisible ? 'cursor-default' : 'cursor-none'
            }`
          : 'fixed -left-[9999px] top-0 w-px h-px opacity-0 pointer-events-none overflow-hidden'
      }
      role={isCinemaOpen ? 'dialog' : undefined}
      aria-modal={isCinemaOpen ? true : undefined}
      aria-label={isCinemaOpen ? 'NovaPlayer Full Cinema Player' : undefined}
    >
      {/* Hidden File Inputs for Local Media & External Subtitles */}
      <input
        ref={mediaFileInputRef}
        type="file"
        accept="video/*,audio/*,.mkv,.mp4,.webm,.mp3,.flac,.wav"
        multiple
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            importLocalFiles(e.target.files);
          }
          e.target.value = '';
        }}
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={subtitleFileInputRef}
        type="file"
        accept=".srt,.vtt,text/vtt,application/x-subrip"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void importSubtitleFile(file);
          }
          e.target.value = '';
        }}
        className="hidden"
        aria-hidden="true"
      />

      {/* Video & Theatrical Backdrop Stage */}
      <div
        className="absolute inset-0 flex items-center justify-center bg-[#040408]"
        onClick={() => {
          if (!isCinemaOpen) return;
          if (activeCinemaMenu !== 'none' || showSpeedPicker || showAspectPicker) {
            setActiveCinemaMenu('none');
            setShowSpeedPicker(false);
            setShowAspectPicker(false);
            return;
          }
          togglePlay();
        }}
        onDoubleClick={() => {
          if (isCinemaOpen) void toggleNativeFullscreen();
        }}
      >
        <div
          data-testid="cinema-aspect-frame"
          data-aspect={aspectRatio}
          className={`relative flex items-center justify-center transition-all duration-300 ${frameClass}`}
        >
          {/* Ambient Theatrical Artwork Backdrop (shown for audio files or while video buffers/falls back) */}
          <div
            className={`absolute inset-0 transition-opacity duration-500 ${
              showLiveVideo ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            <CinematicArtwork
              image={activeMediaItem?.customPosterDataUrl || activeMediaItem?.image || currentTrack?.image}
              variant={activeMediaItem?.artworkVariant || currentTrack?.artworkVariant || 'blade-runner'}
              alt={activeMediaItem?.title || currentTrack?.title || 'NovaPlayer'}
              className="w-full h-full"
              imgClassName={`object-cover object-center transition-transform duration-1000 ${
                isPlaying ? 'scale-105' : 'scale-100'
              }`}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#050509] via-black/35 to-[#050509]/70"
            />
          </div>

          {/* Persistent Real HTML5 Video/Audio Playback Element */}
          <video
            ref={videoRef}
            data-testid="cinema-video-element"
            playsInline
            preload="metadata"
            className={`relative z-[1] transition-opacity duration-300 ${mediaClass} ${
              showLiveVideo ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>
      </div>

      {/* Custom High-Precision Subtitle Overlay with True Persian/Arabic RTL Support */}
      {isCinemaOpen && (
        <SubtitleOverlay
          cues={activeSubtitleTrack?.cues ?? []}
          enabled={Boolean(activeSubtitleTrack)}
          currentTime={currentTime}
          settings={settings}
          controlsVisible={controlsVisible}
        />
      )}

      {/* Cinema Top Bar */}
      {isCinemaOpen && (
        <header
          onPointerEnter={() => setIsHoveringHud(true)}
          onPointerLeave={() => setIsHoveringHud(false)}
          className={`relative z-20 flex items-center justify-between gap-4 px-6 sm:px-8 pt-6 pb-10 bg-gradient-to-b from-black/85 via-black/45 to-transparent transition-opacity duration-300 ${
            controlsVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <button
              type="button"
              data-testid="cinema-back-btn"
              onClick={minimizeToDock}
              aria-label={t('nav.back')}
              title={t('nav.back')}
              className="mt-0.5 inline-flex items-center justify-center w-10 h-10 rounded-full bg-black/55 hover:bg-white/15 border border-white/15 backdrop-blur-md text-white shrink-0 transition-colors"
            >
              <BackIcon className="w-4 h-4" />
            </button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--accent-soft)] mb-1">
                <span>{currentTrack?.isLocalFile ? 'Local Media' : 'Cinema Playback'}</span>
                <span className="text-white/30">•</span>
                <span className="font-mono text-[#D8D8E8]" dir="ltr">
                  {aspectRatio}
                </span>
                <span className="text-white/30">•</span>
                <span className="font-mono text-[#D8D8E8]" dir="ltr">
                  {playbackSpeed}×
                </span>
                {activeMediaItem && activeMediaItem.badges.length > 0 && (
                  <>
                    <span className="text-white/30">•</span>
                    <CapabilityBadges badges={activeMediaItem.badges} size="xs" />
                  </>
                )}
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight truncate">
                {activeMediaItem ? activeMediaItem.title : currentTrack?.title || 'No Media Loaded'}
              </h2>
              <p className="text-xs sm:text-sm text-[#B4B4C6] truncate">
                {activeMediaItem
                  ? `${activeMediaItem.year} • ${activeMediaItem.codec} • ${activeMediaItem.audioFormat}`
                  : currentTrack
                    ? `${currentTrack.artist} • ${currentTrack.album}`
                    : t('player.addLocalPrompt')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => mediaFileInputRef.current?.click()}
              aria-label={t('player.openLocalFile')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-black/55 hover:bg-white/15 border border-white/15 backdrop-blur-md text-xs sm:text-sm font-medium text-white transition-colors"
            >
              <FolderOpen className="w-4 h-4 text-[var(--accent-soft)]" />
              <span className="hidden sm:inline">{t('player.openLocalFile')}</span>
            </button>

            <button
              type="button"
              onClick={minimizeToDock}
              aria-label={t('player.miniPlayer')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-black/55 hover:bg-white/15 border border-white/15 backdrop-blur-md text-xs sm:text-sm font-medium text-white transition-colors"
            >
              <Minimize2 className="w-4 h-4" />
              <span className="hidden sm:inline">{t('player.miniPlayer')}</span>
            </button>
          </div>
        </header>
      )}

      {/* Subtitle Popover Menu (S) */}
      {isCinemaOpen && activeCinemaMenu === 'subtitles' && (
        <aside
          data-testid="cinema-subtitle-menu"
          aria-label="Subtitle settings menu"
          onClick={(e) => e.stopPropagation()}
          className="fixed bottom-28 right-6 z-40 w-[370px] max-w-[calc(100vw-2rem)] max-h-[70vh] overflow-y-auto nova-scroll rounded-2xl bg-[#0D0D1A]/95 backdrop-blur-2xl border border-[rgba(var(--accent-secondary-rgb),0.35)] shadow-[0_24px_70px_rgba(0,0,0,0.88)] p-4 space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-2">
              <Subtitles className="w-4 h-4 text-[var(--accent-soft)]" />
              <h3 className="text-sm font-semibold text-white">Subtitles & RTL Engine</h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveCinemaMenu('none')}
              aria-label="Close subtitle menu"
              className="p-1 rounded-lg text-[#9999AB] hover:text-white hover:bg-white/[0.08]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Track List + Load External .SRT/.VTT */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#9999AB]">Subtitle Track</span>
              <button
                type="button"
                onClick={() => subtitleFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[rgba(var(--accent-rgb),0.25)] hover:bg-[rgba(var(--accent-rgb),0.4)] border border-[rgba(var(--accent-secondary-rgb),0.45)] text-[11px] font-medium text-[var(--accent-tint)] transition-colors"
              >
                <Upload className="w-3 h-3" />
                <span>Load .SRT / .VTT</span>
              </button>
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setActiveSubtitleTrackId('off')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors border ${
                  activeSubtitleTrackId === 'off'
                    ? 'bg-[rgba(var(--accent-rgb),0.25)] border-[rgba(var(--accent-secondary-rgb),0.6)] text-white'
                    : 'bg-[#11111C]/70 border-white/[0.06] text-[#C8C8D8] hover:bg-white/[0.06]'
                }`}
              >
                <span>Off</span>
                {activeSubtitleTrackId === 'off' && <Check className="w-3.5 h-3.5 text-[var(--accent-soft)]" />}
              </button>

              {subtitleTracks.map((track) => {
                const active = activeSubtitleTrackId === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => setActiveSubtitleTrackId(track.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors border ${
                      active
                        ? 'bg-[rgba(var(--accent-rgb),0.25)] border-[rgba(var(--accent-secondary-rgb),0.6)] text-white'
                        : 'bg-[#11111C]/70 border-white/[0.06] text-[#C8C8D8] hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="truncate">{track.label}</span>
                      {track.isRtlDefault && (
                        <span className="px-1.5 py-0.5 rounded bg-[rgba(var(--accent-secondary-rgb),0.25)] text-[10px] font-mono text-[var(--accent-tint)] shrink-0">
                          RTL
                        </span>
                      )}
                    </div>
                    {active && <Check className="w-3.5 h-3.5 text-[var(--accent-soft)] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subtitle Sync Delay (-5000ms to +5000ms) */}
          <div className="space-y-2 pt-2 border-t border-white/[0.08]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9999AB]">Subtitle Delay</span>
              <span className="font-mono tabular-nums text-white font-semibold">
                {settings.subtitleDelayMs > 0
                  ? `+${settings.subtitleDelayMs}`
                  : settings.subtitleDelayMs}{' '}
                ms
              </span>
            </div>
            <input
              type="range"
              min={-5000}
              max={5000}
              step={100}
              value={settings.subtitleDelayMs}
              onChange={(e) => onUpdateSettings({ subtitleDelayMs: Number(e.target.value) })}
              aria-label="Subtitle delay milliseconds"
              className="nova-slider w-full"
              style={{
                background: `linear-gradient(90deg, var(--accent-primary) 0%, var(--accent-secondary) ${
                  ((settings.subtitleDelayMs + 5000) / 10000) * 100
                }%, rgba(255,255,255,0.18) ${
                  ((settings.subtitleDelayMs + 5000) / 10000) * 100
                }%, rgba(255,255,255,0.18) 100%)`,
                borderRadius: '999px',
                height: '4px',
              }}
            />
            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    subtitleDelayMs: Math.max(-5000, settings.subtitleDelayMs - 250),
                  })
                }
                className="flex-1 py-1 rounded-lg bg-[#11111C] hover:bg-white/[0.08] border border-white/[0.08] font-mono text-[11px] text-[#D8D8E8]"
              >
                -250ms
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ subtitleDelayMs: 0 })}
                className="px-3 py-1 rounded-lg bg-[#11111C] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] text-[#9999AB] hover:text-white"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    subtitleDelayMs: Math.min(5000, settings.subtitleDelayMs + 250),
                  })
                }
                className="flex-1 py-1 rounded-lg bg-[#11111C] hover:bg-white/[0.08] border border-white/[0.08] font-mono text-[11px] text-[#D8D8E8]"
              >
                +250ms
              </button>
            </div>
          </div>

          {/* Font, Size, Color, Outline, Position & RTL Toggle */}
          <div className="space-y-3 pt-2 border-t border-white/[0.08]">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-[#9999AB] mb-1">Font Family</label>
                <select
                  value={settings.subtitleFont}
                  onChange={(e) =>
                    onUpdateSettings({ subtitleFont: e.target.value as SubtitleFontFamily })
                  }
                  aria-label="Cinema subtitle font family"
                  className="nova-input-accent w-full px-2.5 py-1.5 rounded-lg bg-[#11111C] border border-white/[0.12] text-xs text-white"
                >
                  {SUBTITLE_FONTS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#9999AB] mb-1">Font Size</label>
                <select
                  value={settings.subtitleSize}
                  onChange={(e) =>
                    onUpdateSettings({
                      subtitleSize: e.target.value as PlayerSettings['subtitleSize'],
                    })
                  }
                  aria-label="Cinema subtitle size"
                  className="nova-input-accent w-full px-2.5 py-1.5 rounded-lg bg-[#11111C] border border-white/[0.12] text-xs text-white"
                >
                  <option value="Small">Small</option>
                  <option value="Medium">Medium</option>
                  <option value="Large">Large</option>
                  <option value="Extra Large">Extra Large</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-[#9999AB] mb-1">Outline Style</label>
                <select
                  value={settings.subtitleOutline}
                  onChange={(e) =>
                    onUpdateSettings({
                      subtitleOutline: e.target.value as PlayerSettings['subtitleOutline'],
                    })
                  }
                  aria-label="Cinema subtitle outline"
                  className="nova-input-accent w-full px-2.5 py-1.5 rounded-lg bg-[#11111C] border border-white/[0.12] text-xs text-white"
                >
                  <option value="Drop Shadow">Drop Shadow</option>
                  <option value="Crisp Stroke">Crisp Stroke</option>
                  <option value="Opaque Box">Opaque Box</option>
                  <option value="None">None</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#9999AB] mb-1">Position</label>
                <select
                  value={settings.subtitlePosition}
                  onChange={(e) =>
                    onUpdateSettings({
                      subtitlePosition: e.target.value as PlayerSettings['subtitlePosition'],
                    })
                  }
                  aria-label="Cinema subtitle vertical position"
                  className="nova-input-accent w-full px-2.5 py-1.5 rounded-lg bg-[#11111C] border border-white/[0.12] text-xs text-white"
                >
                  <option value="Bottom">Bottom</option>
                  <option value="Lower Third">Lower Third</option>
                  <option value="Top">Top</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[#9999AB]">Text Color</span>
              <div className="flex items-center gap-2">
                {SUBTITLE_COLORS.map((swatch) => (
                  <button
                    key={swatch.value}
                    type="button"
                    onClick={() => onUpdateSettings({ subtitleColor: swatch.value })}
                    aria-label={`Subtitle color ${swatch.label}`}
                    className={`w-5 h-5 rounded-full border-2 transition-transform ${
                      settings.subtitleColor === swatch.value
                        ? 'border-[var(--accent-secondary)] scale-110'
                        : 'border-white/25'
                    }`}
                    style={{ backgroundColor: swatch.value }}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div>
                <div className="text-xs font-medium text-[#F5F5FA]">Auto RTL (Persian / Arabic)</div>
                <div className="text-[11px] text-[#9999AB]">dir=&quot;rtl&quot; &amp; plaintext bidi shaping</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.rtlOptimization}
                aria-label="Toggle automatic Persian and Arabic RTL subtitle optimization"
                onClick={() => onUpdateSettings({ rtlOptimization: !settings.rtlOptimization })}
                className={`relative w-10 h-5 rounded-full transition-colors ${
                  settings.rtlOptimization ? 'bg-[var(--accent-primary)]' : 'bg-white/[0.15]'
                }`}
              >
                <span
                  className={`block w-3.5 h-3.5 rounded-full bg-white transition-transform ${
                    settings.rtlOptimization ? 'translate-x-5.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Audio Popover Menu (A) */}
      {isCinemaOpen && activeCinemaMenu === 'audio' && (
        <aside
          data-testid="cinema-audio-menu"
          aria-label="Audio settings menu"
          onClick={(e) => e.stopPropagation()}
          className="fixed bottom-28 right-6 z-40 w-[350px] max-w-[calc(100vw-2rem)] rounded-2xl bg-[#0D0D1A]/95 backdrop-blur-2xl border border-[rgba(var(--accent-secondary-rgb),0.35)] shadow-[0_24px_70px_rgba(0,0,0,0.88)] p-4 space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[var(--accent-soft)]" />
              <h3 className="text-sm font-semibold text-white">Audio & Spatial Output</h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveCinemaMenu('none')}
              aria-label="Close audio menu"
              className="p-1 rounded-lg text-[#9999AB] hover:text-white hover:bg-white/[0.08]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Live Playback-Driven Equalizer */}
          <div className="rounded-xl bg-[#070710] border border-white/[0.08] px-4 py-3 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-white">Live Output Monitor</div>
              <div className="text-[11px] text-[#9999AB]">
                {isPlaying && !isMuted ? `${volume}% · Boost ${settings.volumeBoost}%` : isMuted ? 'Muted' : 'Paused'}
              </div>
            </div>
            <div
              data-testid="cinema-audio-equalizer"
              data-playing={isPlaying && !isMuted ? 'true' : 'false'}
              aria-hidden="true"
              className="flex items-end gap-[3px] h-10"
            >
              {AUDIO_EQ_BARS.map((bar, idx) => (
                <span
                  key={idx}
                  className={`nova-eq-bar w-[3px] rounded-full ${
                    isPlaying && !isMuted ? 'eq-bar-active' : 'eq-bar-paused'
                  }`}
                  style={
                    {
                      height: `${bar.maxH}px`,
                      '--eq-dur': bar.dur,
                      '--eq-delay': bar.delay,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          </div>

          {/* Audio Track Selector */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[#9999AB]">Audio Track</div>
            {audioTracks.map((track) => {
              const active = activeAudioTrackId === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => setActiveAudioTrackId(track.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition-colors border ${
                    active
                      ? 'bg-[rgba(var(--accent-rgb),0.25)] border-[rgba(var(--accent-secondary-rgb),0.6)] text-white'
                      : 'bg-[#11111C]/70 border-white/[0.06] text-[#C8C8D8] hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{track.label}</div>
                    <div className="text-[10.5px] font-mono text-[#9999AB]">
                      {track.channels} · {track.codec}
                    </div>
                  </div>
                  {active && <Check className="w-3.5 h-3.5 text-[var(--accent-soft)] shrink-0" />}
                </button>
              );
            })}
          </div>

          {/* Master Volume & Mute */}
          <div className="space-y-2 pt-2 border-t border-white/[0.08]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9999AB]">Master Volume</span>
              <span className="font-mono tabular-nums text-white font-semibold">
                {isMuted ? 'Muted' : `${volume}%`}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                className="p-1.5 rounded-lg bg-[#11111C] hover:bg-white/[0.08] text-white"
              >
                {isMuted || volume === 0 ? <VolumeX className="w-4 h-4 text-[#9999AB]" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={effectiveVolume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Cinema master volume"
                className="nova-slider flex-1"
                style={{
                  background: `linear-gradient(90deg, var(--accent-primary) 0%, var(--accent-secondary) ${effectiveVolume}%, rgba(255,255,255,0.18) ${effectiveVolume}%, rgba(255,255,255,0.18) 100%)`,
                  borderRadius: '999px',
                  height: '4px',
                }}
              />
            </div>
          </div>

          {/* Audio Delay (-500ms to +500ms) */}
          <div className="space-y-2 pt-2 border-t border-white/[0.08]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9999AB]">Audio Sync Delay</span>
              <span className="font-mono tabular-nums text-white font-semibold">
                {settings.audioDelayMs > 0 ? `+${settings.audioDelayMs}` : settings.audioDelayMs} ms
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ audioDelayMs: Math.max(-500, settings.audioDelayMs - 50) })
                }
                className="flex-1 py-1.5 rounded-lg bg-[#11111C] hover:bg-white/[0.08] border border-white/[0.08] font-mono text-[11px] text-[#D8D8E8]"
              >
                -50ms
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ audioDelayMs: 0 })}
                className="px-3 py-1.5 rounded-lg bg-[#11111C] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] text-[#9999AB] hover:text-white"
              >
                0ms
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ audioDelayMs: Math.min(500, settings.audioDelayMs + 50) })
                }
                className="flex-1 py-1.5 rounded-lg bg-[#11111C] hover:bg-white/[0.08] border border-white/[0.08] font-mono text-[11px] text-[#D8D8E8]"
              >
                +50ms
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Cinema Bottom Control Bar (always LTR for natural video timeline scrubbing) */}
      {isCinemaOpen && (
        <footer
          dir="ltr"
          onPointerEnter={() => setIsHoveringHud(true)}
          onPointerLeave={() => setIsHoveringHud(false)}
          onClick={(e) => e.stopPropagation()}
          className={`nova-ltr-timeline relative z-20 px-6 sm:px-8 pb-6 pt-12 bg-gradient-to-t from-black/95 via-black/75 to-transparent space-y-3.5 transition-opacity duration-300 ${
            controlsVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          {/* Interactive Timeline Scrubber with Hover Timestamp Preview */}
          <div className="relative pt-4">
            {hoverTime !== null && (
              <div
                data-testid="scrubber-hover-tooltip"
                style={{ left: `${Math.min(96, Math.max(4, hoverPct))}%` }}
                className="pointer-events-none absolute -top-4 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-[#0E0D1B]/95 border border-[rgba(var(--accent-secondary-rgb),0.5)] font-mono tabular-nums text-[11px] font-semibold text-white shadow-lg"
              >
                {formatTime(hoverTime)}
              </div>
            )}

            <div
              ref={scrubberRef}
              role="slider"
              tabIndex={0}
              aria-label="Cinema timeline scrubber"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              onPointerMove={handleScrubPointerMove}
              onPointerDown={handleScrubPointerDown}
              onPointerLeave={() => setHoverTime(null)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  seek(currentTime - 5);
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  seek(currentTime + 5);
                }
              }}
              className="group relative h-5 flex items-center cursor-pointer"
            >
              <div className="relative w-full h-1.5 group-hover:h-2 rounded-full bg-white/20 transition-all overflow-hidden">
                {/* Buffered range */}
                <div
                  className="absolute inset-y-0 left-0 bg-white/25 rounded-full"
                  style={{ width: `${bufferedPct}%` }}
                />
                {/* Active played gradient */}
                <div
                  className="nova-progress-fill absolute inset-y-0 left-0 rounded-full"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              {/* Scrubber thumb */}
              <span
                aria-hidden="true"
                style={{
                  left: `${progressPct}%`,
                  boxShadow: '0 0 12px rgba(var(--accent-secondary-rgb), 0.95)',
                }}
                className="absolute -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white scale-90 group-hover:scale-110 transition-transform"
              />
            </div>
          </div>

          {/* Transport + Utility Controls Row */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            {/* Left Transport Controls */}
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => stepTrack(-1)}
                aria-label="Previous item"
                className="p-2 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white transition-colors"
              >
                <SkipBack className="w-4 h-4 fill-current" />
              </button>

              {!isPlaying && (
                <button
                  type="button"
                  onClick={() => stepFrame(-1)}
                  aria-label="Step back one frame"
                  title="Previous Frame (-1/24s)"
                  className="inline-flex items-center gap-0.5 px-2.5 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.18] text-xs font-mono text-white transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>1f</span>
                </button>
              )}

              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'Pause cinema playback' : 'Resume cinema playback'}
                className="nova-play-btn w-11 h-11 rounded-full text-white flex items-center justify-center transition-all active:scale-95"
              >
                {isPlaying ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>

              {!isPlaying && (
                <button
                  type="button"
                  onClick={() => stepFrame(1)}
                  aria-label="Step forward one frame"
                  title="Next Frame (+1/24s)"
                  className="inline-flex items-center gap-0.5 px-2.5 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.18] text-xs font-mono text-white transition-colors"
                >
                  <span>1f</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => stepTrack(1)}
                aria-label="Next item"
                className="p-2 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white transition-colors"
              >
                <SkipForward className="w-4 h-4 fill-current" />
              </button>

              {/* Volume + Mute */}
              <div className="hidden sm:flex items-center gap-2 ml-1">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? 'Unmute cinema audio' : 'Mute cinema audio'}
                  className="p-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-white transition-colors"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-[#9999AB]" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={effectiveVolume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  aria-label="Cinema volume"
                  className="nova-slider w-20"
                  style={{
                    background: `linear-gradient(90deg, var(--accent-primary) 0%, var(--accent-secondary) ${effectiveVolume}%, rgba(255,255,255,0.2) ${effectiveVolume}%, rgba(255,255,255,0.2) 100%)`,
                    borderRadius: '999px',
                    height: '4px',
                  }}
                />
              </div>

              <span
                data-testid="cinema-timestamp"
                className="font-mono tabular-nums text-xs text-[#D8D8E8] ml-1 whitespace-nowrap"
              >
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            {/* Right Utility Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Speed Selector */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowSpeedPicker((s) => !s);
                    setShowAspectPicker(false);
                    setActiveCinemaMenu('none');
                  }}
                  aria-label="Playback speed"
                  className="px-2.5 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.15] border border-white/10 font-mono tabular-nums text-xs font-semibold text-white transition-colors"
                >
                  {playbackSpeed}×
                </button>
                {showSpeedPicker && (
                  <div className="absolute bottom-12 right-0 w-24 rounded-xl bg-[#0D0D1A]/95 border border-[rgba(var(--accent-secondary-rgb),0.35)] p-1.5 shadow-2xl space-y-0.5">
                    {PLAYBACK_SPEEDS.map((spd: PlaybackSpeed) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => {
                          setPlaybackSpeed(spd);
                          setShowSpeedPicker(false);
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-lg font-mono text-xs text-left flex items-center justify-between ${
                          playbackSpeed === spd
                            ? 'bg-[rgba(var(--accent-rgb),0.3)] text-white font-semibold'
                            : 'text-[#C8C8D8] hover:bg-white/[0.08]'
                        }`}
                      >
                        <span>{spd}×</span>
                        {playbackSpeed === spd && <Check className="w-3 h-3 text-[var(--accent-soft)]" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Aspect Ratio Selector */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowAspectPicker((s) => !s);
                    setShowSpeedPicker(false);
                    setActiveCinemaMenu('none');
                  }}
                  aria-label="Aspect ratio"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.15] border border-white/10 text-xs font-medium text-white transition-colors"
                >
                  <Ratio className="w-3.5 h-3.5 text-[var(--accent-soft)]" />
                  <span className="hidden md:inline">{aspectRatio}</span>
                </button>
                {showAspectPicker && (
                  <div className="absolute bottom-12 right-0 w-32 rounded-xl bg-[#0D0D1A]/95 border border-[rgba(var(--accent-secondary-rgb),0.35)] p-1.5 shadow-2xl space-y-0.5">
                    {ASPECT_OPTIONS.map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          setAspectRatio(mode);
                          setShowAspectPicker(false);
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-lg text-xs text-left flex items-center justify-between ${
                          aspectRatio === mode
                            ? 'bg-[rgba(var(--accent-rgb),0.3)] text-white font-semibold'
                            : 'text-[#C8C8D8] hover:bg-white/[0.08]'
                        }`}
                      >
                        <span>{mode}</span>
                        {aspectRatio === mode && <Check className="w-3 h-3 text-[var(--accent-soft)]" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Subtitle Menu Button (S) */}
              <button
                type="button"
                onClick={() => {
                  setShowSpeedPicker(false);
                  setShowAspectPicker(false);
                  toggleCinemaMenu('subtitles');
                }}
                aria-label="Open subtitle menu"
                aria-expanded={activeCinemaMenu === 'subtitles'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                  activeCinemaMenu === 'subtitles' || activeSubtitleTrackId !== 'off'
                    ? 'bg-[rgba(var(--accent-rgb),0.3)] border-[rgba(var(--accent-secondary-rgb),0.65)] text-white'
                    : 'bg-white/[0.07] border-white/10 text-[#C8C8D8] hover:text-white'
                }`}
              >
                <Subtitles className="w-4 h-4" />
                <span className="hidden sm:inline">
                  {activeSubtitleTrack?.isRtlDefault ? 'RTL' : activeSubtitleTrack ? 'CC' : 'Off'}
                </span>
              </button>

              {/* Audio Menu Button (A) */}
              <button
                type="button"
                onClick={() => {
                  setShowSpeedPicker(false);
                  setShowAspectPicker(false);
                  toggleCinemaMenu('audio');
                }}
                aria-label="Open audio menu"
                aria-expanded={activeCinemaMenu === 'audio'}
                className={`p-2 rounded-lg border transition-colors ${
                  activeCinemaMenu === 'audio'
                    ? 'bg-[rgba(var(--accent-rgb),0.3)] border-[rgba(var(--accent-secondary-rgb),0.65)] text-white'
                    : 'bg-white/[0.07] border-white/10 text-[#C8C8D8] hover:text-white'
                }`}
              >
                <Sliders className="w-4 h-4" />
              </button>

              {/* Queue Drawer Button (Q) */}
              <button
                type="button"
                onClick={() => {
                  setShowSpeedPicker(false);
                  setShowAspectPicker(false);
                  setActiveCinemaMenu('none');
                  setIsQueueOpen((q) => !q);
                }}
                aria-label="Open playback queue"
                aria-expanded={isQueueOpen}
                className={`p-2 rounded-lg border transition-colors ${
                  isQueueOpen
                    ? 'bg-[rgba(var(--accent-rgb),0.3)] border-[rgba(var(--accent-secondary-rgb),0.65)] text-white'
                    : 'bg-white/[0.07] border-white/10 text-[#C8C8D8] hover:text-white'
                }`}
              >
                <ListMusic className="w-4 h-4" />
              </button>

              {/* Picture-in-Picture */}
              <button
                type="button"
                onClick={() => void togglePiP()}
                aria-label="Toggle Picture-in-Picture"
                aria-pressed={isPiP}
                className={`p-2 rounded-lg border transition-colors ${
                  isPiP
                    ? 'bg-[rgba(var(--accent-rgb),0.3)] border-[rgba(var(--accent-secondary-rgb),0.65)] text-white'
                    : 'bg-white/[0.07] border-white/10 text-[#C8C8D8] hover:text-white'
                }`}
              >
                <PictureInPicture2 className="w-4 h-4" />
              </button>

              {/* Native Fullscreen */}
              <button
                type="button"
                onClick={() => void toggleNativeFullscreen()}
                aria-label={isNativeFullscreen ? 'Exit native fullscreen' : 'Enter native fullscreen'}
                className="p-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.16] border border-white/10 text-white transition-colors"
              >
                {isNativeFullscreen ? (
                  <Minimize className="w-4 h-4" />
                ) : (
                  <Maximize className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
};
