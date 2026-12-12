import React from 'react';
import {
  FolderPlus,
  ListMusic,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AudioTrack } from '../types/media';
import { formatTime } from '../utils/playerLogic';
import { CinematicArtwork } from './CinematicArtwork';
import { useI18n } from '../i18n/I18nContext';

interface MiniPlayerProps {
  track: AudioTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration?: number;
  volume: number;
  isMuted: boolean;
  isShuffle: boolean;
  isRepeat: boolean;
  isQueueOpen: boolean;
  ambientGlow: boolean;
  isCompactSquare?: boolean;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onSeek: (seconds: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
  onToggleQueue: () => void;
  onOpenFullscreen: () => void;
  onOpenLibrary?: () => void;
}

const EQ_BARS = [
  { maxH: 10, dur: '0.85s', delay: '0.0s' },
  { maxH: 15, dur: '0.68s', delay: '0.12s' },
  { maxH: 22, dur: '0.92s', delay: '0.05s' },
  { maxH: 26, dur: '0.74s', delay: '0.2s' },
  { maxH: 30, dur: '0.62s', delay: '0.08s' },
  { maxH: 24, dur: '0.88s', delay: '0.18s' },
  { maxH: 18, dur: '0.76s', delay: '0.26s' },
  { maxH: 14, dur: '0.95s', delay: '0.1s' },
  { maxH: 10, dur: '0.72s', delay: '0.22s' },
];

export const MiniPlayer: React.FC<MiniPlayerProps> = ({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  isShuffle,
  isRepeat,
  isQueueOpen,
  ambientGlow,
  isCompactSquare = false,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onToggleRepeat,
  onToggleQueue,
  onOpenFullscreen,
  onOpenLibrary,
}) => {
  const { t } = useI18n();
  const effectiveVolume = isMuted ? 0 : volume;
  const effectiveDuration = track ? Math.max(1, duration ?? track.durationSec) : 0;
  const progressPct =
    track && effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;
  const hasTrack = track !== null;

  return (
    <div
      className={`${
        isCompactSquare ? 'absolute bottom-2.5 left-2.5 right-2.5' : 'fixed bottom-3 left-3 right-3'
      } z-40 pointer-events-none`}
    >
      {/* Subtle ambient wave glow behind the bottom mini-player */}
      {ambientGlow && (
        <div
          aria-hidden="true"
          className="nova-aurora-layer absolute -inset-x-2 -bottom-2 h-24 rounded-3xl pointer-events-none"
          style={{
            background:
              'radial-gradient(40% 100% at 16% 85%, rgba(var(--accent-rgb), 0.34), transparent 72%), radial-gradient(38% 100% at 50% 95%, rgba(var(--accent-secondary-rgb), 0.24), transparent 70%), radial-gradient(35% 90% at 86% 90%, rgba(var(--accent-rgb), 0.22), transparent 70%)',
          }}
        />
      )}

      <footer
        aria-label="Media mini player"
        className={`nova-glass-dock pointer-events-auto relative ${
          isCompactSquare ? 'h-[66px] px-3 gap-2.5' : 'h-[74px] px-4 sm:px-5 gap-4'
        } w-full rounded-2xl border border-[rgba(var(--accent-secondary-rgb),0.3)] flex items-center justify-between overflow-hidden`}
      >
        {/* Subtle internal silk arc on bottom-left */}
        {ambientGlow && (
          <div
            aria-hidden="true"
            className="nova-aurora-layer pointer-events-none absolute -left-8 -bottom-10 w-80 h-28 rounded-full blur-2xl"
            style={{ backgroundColor: 'rgba(var(--accent-rgb), 0.25)' }}
          />
        )}

        {/* Left: Artwork Thumbnail + Title/Artist + Equalizer */}
        <div
          className={`relative z-10 flex items-center gap-3 min-w-0 ${
            isCompactSquare ? 'flex-1' : 'w-[250px] lg:w-[320px] shrink-0'
          }`}
        >
          <div
            className={`${
              isCompactSquare ? 'w-10 h-10' : 'w-12 h-12'
            } rounded-xl overflow-hidden border border-white/15 shrink-0 shadow-[0_4px_16px_rgba(0,0,0,0.65)] bg-[#0C0C18] flex items-center justify-center`}
          >
            {track ? (
              <CinematicArtwork
                image={track.image}
                variant={track.artworkVariant}
                alt={`${track.title} cover art`}
                className="w-full h-full"
                imgClassName="object-cover object-center"
              />
            ) : (
              <svg viewBox="0 0 40 40" className="w-6 h-6 opacity-85" aria-hidden="true">
                <path
                  d="M11 8.5 C11 6.3 13.4 4.9 15.3 6.1 L34.2 17.6 C36.0 18.7 36.0 21.3 34.2 22.4 L15.3 33.9 C13.4 35.1 11 33.7 11 31.5 Z"
                  style={{ fill: 'var(--accent-primary)' }}
                />
                <path d="M16.5 13.6 L28.4 20.0 L16.5 26.4 Z" style={{ fill: 'var(--accent-tint)' }} />
              </svg>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold text-[#F5F5FA] truncate">
              {track ? track.title : t('player.readyToPlay')}
            </div>
            <div className="text-[11px] text-[#9999AB] truncate mt-0.5">
              {track ? track.artist : t('player.addLocalPrompt')}
            </div>
          </div>

          {/* Animated Theme-Aware Vertical-Bar Audio Equalizer Visualizer */}
          {!isCompactSquare && hasTrack && (
            <div
              aria-hidden="true"
              data-testid="audio-equalizer"
              data-playing={isPlaying ? 'true' : 'false'}
              className="hidden sm:flex items-end gap-[2.5px] h-7 px-2 shrink-0"
            >
              {EQ_BARS.map((bar, idx) => (
                <span
                  key={idx}
                  className={`nova-eq-bar w-[2.5px] rounded-full ${
                    isPlaying ? 'eq-bar-active' : 'eq-bar-paused'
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
          )}
        </div>

        {/* Center: Transport Controls (always LTR media transport order) */}
        <div
          dir="ltr"
          className={`relative z-10 flex items-center ${
            isCompactSquare ? 'gap-1.5' : 'gap-3 sm:gap-4'
          } shrink-0`}
        >
          {!isCompactSquare && (
            <button
              type="button"
              disabled={!hasTrack}
              onClick={onToggleShuffle}
              aria-label="Toggle shuffle"
              aria-pressed={isShuffle}
              className={`nova-focus-accent hidden sm:inline-flex p-1.5 rounded-lg transition-colors disabled:opacity-35 disabled:pointer-events-none ${
                isShuffle ? 'text-[var(--accent-soft)]' : 'text-[#9999AB] hover:text-white'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            disabled={!hasTrack}
            onClick={onPrevTrack}
            aria-label="Previous track"
            className="nova-focus-accent p-1.5 rounded-lg text-[#D8D8E8] hover:text-white disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            disabled={!hasTrack}
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause playback' : 'Play'}
            className={`nova-play-btn ${
              isCompactSquare ? 'w-9 h-9' : 'w-11 h-11'
            } rounded-full active:scale-95 disabled:opacity-40 disabled:pointer-events-none text-white flex items-center justify-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`}
          >
            {isPlaying ? (
              <Pause className={`${isCompactSquare ? 'w-4 h-4' : 'w-5 h-5'} fill-current`} />
            ) : (
              <Play className={`${isCompactSquare ? 'w-4 h-4' : 'w-5 h-5'} fill-current ml-0.5`} />
            )}
          </button>

          <button
            type="button"
            disabled={!hasTrack}
            onClick={onNextTrack}
            aria-label="Next track"
            className="nova-focus-accent p-1.5 rounded-lg text-[#D8D8E8] hover:text-white disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>

          {!isCompactSquare && (
            <button
              type="button"
              disabled={!hasTrack}
              onClick={onToggleRepeat}
              aria-label="Toggle repeat"
              aria-pressed={isRepeat}
              className={`nova-focus-accent hidden sm:inline-flex p-1.5 rounded-lg transition-colors disabled:opacity-35 disabled:pointer-events-none ${
                isRepeat ? 'text-[var(--accent-soft)]' : 'text-[#9999AB] hover:text-white'
              }`}
            >
              <Repeat className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Center-Right: Interactive Progress Scrubber + Timestamps (always LTR) */}
        {!isCompactSquare && (
          <div className="nova-ltr-timeline relative z-10 hidden md:flex items-center gap-3 flex-1 max-w-[340px]">
            <input
              type="range"
              min={0}
              max={Math.max(1, Math.floor(effectiveDuration))}
              value={hasTrack ? Math.min(Math.floor(effectiveDuration), Math.floor(currentTime)) : 0}
              disabled={!hasTrack}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Playback progress"
              className="nova-slider w-full h-2 disabled:opacity-40"
              style={{
                background: `linear-gradient(90deg, var(--accent-primary) 0%, var(--accent-secondary) ${progressPct}%, rgba(255,255,255,0.16) ${progressPct}%, rgba(255,255,255,0.16) 100%)`,
                borderRadius: '999px',
                height: '4px',
              }}
            />
            <span
              data-testid="player-timestamp"
              className="font-mono tabular-nums text-[12px] text-[#C8C8D8] whitespace-nowrap shrink-0"
            >
              {hasTrack
                ? `${formatTime(currentTime)} / ${formatTime(effectiveDuration)}`
                : '0:00 / 0:00'}
            </span>
          </div>
        )}

        {/* Right: Volume Slider + Queue + Fullscreen / Add Media */}
        <div className="relative z-10 flex items-center gap-2 sm:gap-3 shrink-0">
          {!isCompactSquare && (
            <div dir="ltr" className="hidden lg:flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                className="nova-focus-accent p-1 rounded-lg text-[#C8C8D8] hover:text-white transition-colors"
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
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label="Volume"
                className="nova-slider w-20"
                style={{
                  background: `linear-gradient(90deg, var(--accent-primary) 0%, var(--accent-secondary) ${effectiveVolume}%, rgba(255,255,255,0.18) ${effectiveVolume}%, rgba(255,255,255,0.18) 100%)`,
                  borderRadius: '999px',
                  height: '4px',
                }}
              />
            </div>
          )}

          {!hasTrack && onOpenLibrary && !isCompactSquare ? (
            <button
              type="button"
              onClick={onOpenLibrary}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[rgba(var(--accent-rgb),0.25)] hover:bg-[rgba(var(--accent-rgb),0.4)] border border-[rgba(var(--accent-secondary-rgb),0.45)] text-[12px] font-medium text-[var(--accent-tint)] whitespace-nowrap transition-colors"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>{t('player.addMedia')}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={onToggleQueue}
            aria-label="Toggle playback queue"
            aria-expanded={isQueueOpen}
            className={`nova-focus-accent p-2 rounded-lg transition-colors ${
              isQueueOpen
                ? 'bg-[rgba(var(--accent-rgb),0.3)] text-[var(--accent-soft)]'
                : 'text-[#C8C8D8] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={!hasTrack}
            onClick={onOpenFullscreen}
            aria-label="Open cinema fullscreen player"
            className="nova-focus-accent p-2 rounded-lg text-[#C8C8D8] hover:text-white hover:bg-white/[0.06] disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </div>
  );
};
