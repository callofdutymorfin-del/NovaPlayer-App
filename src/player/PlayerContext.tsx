import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { DEFAULT_AUDIO_STREAMS } from '../data/catalog';
import {
  AspectRatioMode,
  AudioStreamTrack,
  AudioTrack,
  MediaItem,
  PlaybackProgressRecord,
  PlaybackSpeed,
  PlayerSettings,
  SubtitleTrack,
} from '../types/media';
import { getNextTrackIndex, mediaToAudioTrack } from '../utils/playerLogic';
import { BUILTIN_SUBTITLE_TRACKS } from '../subtitles/demoSubtitles';
import { parseSubtitleFile, reorderQueue } from '../subtitles/subtitleParser';

export type CinemaMenuType = 'none' | 'subtitles' | 'audio' | 'queue';

export const PLAYBACK_SPEEDS: PlaybackSpeed[] = [0.5, 0.75, 1, 1.25, 1.5, 2];
export const FRAME_STEP_SECONDS = 1 / 24;

interface PlayerContextValue {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  cinemaContainerRef: React.RefObject<HTMLDivElement | null>;

  // Track & Queue State
  queue: AudioTrack[];
  currentTrackIndex: number;
  currentTrack: AudioTrack | null;
  activeMediaItem: MediaItem | null;

  // Core Synchronized Transport State
  isCinemaOpen: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  bufferedEnd: number;
  volume: number;
  isMuted: boolean;
  playbackSpeed: PlaybackSpeed;
  aspectRatio: AspectRatioMode;
  isShuffle: boolean;
  isRepeat: boolean;
  isNativeFullscreen: boolean;
  isPiP: boolean;
  videoReady: boolean;
  streamFallbackActive: boolean;

  // Subtitles State
  subtitleTracks: SubtitleTrack[];
  activeSubtitleTrackId: string;
  activeSubtitleTrack: SubtitleTrack | null;

  // Audio Streams State
  audioTracks: AudioStreamTrack[];
  activeAudioTrackId: string;

  // Popovers & Drawers
  isQueueOpen: boolean;
  activeCinemaMenu: CinemaMenuType;

  // Transport Actions
  togglePlay: () => void;
  setPlaying: (playing: boolean) => void;
  seek: (seconds: number) => void;
  seekBy: (deltaSeconds: number) => void;
  stepFrame: (direction: -1 | 1) => void;
  setVolume: (vol: number) => void;
  adjustVolume: (delta: number) => void;
  toggleMute: () => void;
  setPlaybackSpeed: (speed: PlaybackSpeed) => void;
  stepSpeed: (direction: -1 | 1) => void;
  setAspectRatio: (mode: AspectRatioMode) => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;

  // Cinema & Window Actions
  openCinema: () => void;
  minimizeToDock: () => void;
  toggleNativeFullscreen: () => Promise<void>;
  togglePiP: () => Promise<void>;

  // Queue & Media Import Actions
  playMedia: (item: MediaItem, openCinemaPlayer?: boolean) => void;
  selectQueueIndex: (index: number) => void;
  stepTrack: (direction: 1 | -1) => void;
  reorderQueueItem: (fromIndex: number, toIndex: number) => void;
  removeQueueItem: (index: number) => void;
  importLocalFiles: (files: FileList | File[]) => void;

  // Subtitle & Audio Menu Actions
  setActiveSubtitleTrackId: (id: string) => void;
  importSubtitleFile: (file: File) => Promise<void>;
  setActiveAudioTrackId: (id: string) => void;
  setIsQueueOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setActiveCinemaMenu: React.Dispatch<React.SetStateAction<CinemaMenuType>>;
  toggleCinemaMenu: (menu: Exclude<CinemaMenuType, 'none'>) => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

interface PlayerProviderProps {
  mediaCatalog: MediaItem[];
  progressMap: Record<string, PlaybackProgressRecord>;
  settings: PlayerSettings;
  onUpdateSettings: (patch: Partial<PlayerSettings>) => void;
  onSavePlaybackProgress: (record: PlaybackProgressRecord) => void;
  onAccumulateWatchTime: (deltaSeconds: number) => void;
  onMediaCompleted: (mediaId: string) => void;
  showToast: (message: string) => void;
  children: React.ReactNode;
}

function inferMediaKind(file: File): 'video' | 'audio' {
  if (file.type.startsWith('audio/')) return 'audio';
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac', 'opus'].includes(ext)) {
    return 'audio';
  }
  return 'video';
}

function stripFileExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '');
}

export const PlayerProvider: React.FC<PlayerProviderProps> = ({
  mediaCatalog,
  progressMap,
  settings,
  onUpdateSettings,
  onSavePlaybackProgress,
  onAccumulateWatchTime,
  onMediaCompleted,
  showToast,
  children,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cinemaContainerRef = useRef<HTMLDivElement | null>(null);
  const objectUrlsRef = useRef<string[]>([]);
  const latestTimeRef = useRef<number>(0);
  const latestDurationRef = useRef<number>(0);

  // Clean real-library-only initial state (no mock tracks or fake timers)
  const [queue, setQueue] = useState<AudioTrack[]>([]);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [activeMediaItem, setActiveMediaItem] = useState<MediaItem | null>(null);

  const [isCinemaOpen, setIsCinemaOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState<number>(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolumeState] = useState<number>(settings.volume);
  const [isMuted, setIsMuted] = useState<boolean>(settings.isMuted);
  const [playbackSpeed, setPlaybackSpeedState] = useState<PlaybackSpeed>(settings.defaultSpeed);
  const [aspectRatio, setAspectRatioState] = useState<AspectRatioMode>(settings.aspectRatio);
  const [isShuffle, setIsShuffle] = useState<boolean>(settings.isShuffle);
  const [isRepeat, setIsRepeat] = useState<boolean>(settings.isRepeat);

  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isPiP, setIsPiP] = useState(false);
  const [hasActivatedMediaEngine, setHasActivatedMediaEngine] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [streamFallbackActive, setStreamFallbackActive] = useState(false);

  // Subtitles & Audio tracks
  const [subtitleTracks, setSubtitleTracks] = useState<SubtitleTrack[]>(BUILTIN_SUBTITLE_TRACKS);
  const [activeSubtitleTrackId, setActiveSubtitleTrackId] = useState<string>('off');
  const [audioTracks] = useState<AudioStreamTrack[]>(DEFAULT_AUDIO_STREAMS);
  const [activeAudioTrackId, setActiveAudioTrackId] = useState<string>(DEFAULT_AUDIO_STREAMS[0].id);

  // Overlays
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [activeCinemaMenu, setActiveCinemaMenu] = useState<CinemaMenuType>('none');

  const currentTrack: AudioTrack | null = queue[currentTrackIndex] ?? null;
  const duration = currentTrack ? Math.max(1, mediaDuration || currentTrack.durationSec || 1) : 0;

  // Revoke any local File ObjectURLs on unmount
  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrlsRef.current = [];
    };
  }, []);

  // Keep player settings in sync when updated in Settings or restored from localStorage
  useEffect(() => {
    setPlaybackSpeedState(settings.defaultSpeed);
  }, [settings.defaultSpeed]);

  useEffect(() => {
    setAspectRatioState(settings.aspectRatio);
  }, [settings.aspectRatio]);

  useEffect(() => {
    setVolumeState(settings.volume);
  }, [settings.volume]);

  useEffect(() => {
    setIsMuted(settings.isMuted);
  }, [settings.isMuted]);

  useEffect(() => {
    setIsShuffle(settings.isShuffle);
  }, [settings.isShuffle]);

  useEffect(() => {
    setIsRepeat(settings.isRepeat);
  }, [settings.isRepeat]);

  // Keep native fullscreen and PiP listeners synced
  useEffect(() => {
    const onFsChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onEnterPiP = () => setIsPiP(true);
    const onLeavePiP = () => setIsPiP(false);
    video.addEventListener('enterpictureinpicture', onEnterPiP);
    video.addEventListener('leavepictureinpicture', onLeavePiP);
    return () => {
      video.removeEventListener('enterpictureinpicture', onEnterPiP);
      video.removeEventListener('leavepictureinpicture', onLeavePiP);
    };
  }, []);

  // Synchronize HTML5 <video> element source when track changes & media engine is active
  const activeStreamUrl =
    hasActivatedMediaEngine && currentTrack ? currentTrack.streamUrl : undefined;
  const activeTrackId = currentTrack?.id ?? null;

  useEffect(() => {
    const video = videoRef.current;
    setVideoReady(false);
    setStreamFallbackActive(false);
    setBufferedEnd(0);
    setMediaDuration(currentTrack?.durationSec ?? 0);

    if (!video) return;
    if (!activeStreamUrl) {
      video.pause();
      video.removeAttribute('src');
      video.load();
      return;
    }

    video.src = activeStreamUrl;
    video.load();
    video.playbackRate = playbackSpeed;
    video.volume = Math.min(1, Math.max(0, (volume / 100) * (settings.volumeBoost / 100)));
    video.muted = isMuted;

    if (isPlaying) {
      video.play().catch(() => {
        setStreamFallbackActive(true);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStreamUrl, activeTrackId]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeStreamUrl) return;
    video.playbackRate = playbackSpeed;
  }, [playbackSpeed, activeStreamUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const boosted = Math.min(1, Math.max(0, (volume / 100) * (settings.volumeBoost / 100)));
    video.volume = boosted;
    video.muted = isMuted;
  }, [volume, isMuted, settings.volumeBoost]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeStreamUrl || streamFallbackActive) return;

    if (isPlaying) {
      if (video.paused) {
        video.play().catch(() => {
          setStreamFallbackActive(true);
        });
      }
    } else if (!video.paused) {
      video.pause();
    }
  }, [isPlaying, activeStreamUrl, streamFallbackActive]);

  const stepTrack = useCallback(
    (direction: 1 | -1) => {
      if (queue.length === 0) return;
      setCurrentTrackIndex((prevIdx) => {
        const nextIdx = getNextTrackIndex({
          currentIndex: prevIdx,
          length: queue.length,
          shuffle: isShuffle,
          repeat: isRepeat,
          direction,
        });
        const nextTrack = queue[nextIdx];
        if (nextTrack?.mediaId) {
          const linked = mediaCatalog.find((m) => m.id === nextTrack.mediaId) ?? null;
          setActiveMediaItem(linked);
        } else {
          setActiveMediaItem(null);
        }
        return nextIdx;
      });
      setCurrentTime(0);
      setIsPlaying(true);
    },
    [queue, isShuffle, isRepeat, mediaCatalog]
  );

  // Listen to native <video> metadata, timeupdate, progress, ended, and error events
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleLoadedMetadata = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        setMediaDuration(video.duration);
        setQueue((prev) =>
          prev.map((item, idx) =>
            idx === currentTrackIndex && item.isLocalFile
              ? { ...item, durationSec: Math.round(video.duration) }
              : item
          )
        );
      }
      setVideoReady(true);
      setStreamFallbackActive(false);
    };

    const handleCanPlay = () => {
      setVideoReady(true);
      setStreamFallbackActive(false);
    };

    const handleTimeUpdate = () => {
      if (!video.paused && !streamFallbackActive) {
        setCurrentTime(video.currentTime);
      }
    };

    const handleProgress = () => {
      if (video.buffered.length > 0) {
        setBufferedEnd(video.buffered.end(video.buffered.length - 1));
      }
    };

    const handleEnded = () => {
      const finishedMediaId = activeMediaItem?.id || currentTrack?.mediaId;
      if (finishedMediaId) {
        onMediaCompleted(finishedMediaId);
      }
      if (settings.autoPlayNext && queue.length > 1) {
        stepTrack(1);
      } else {
        setIsPlaying(false);
      }
    };

    const handleError = () => {
      if (activeStreamUrl) {
        setVideoReady(false);
        setStreamFallbackActive(true);
      }
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('progress', handleProgress);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleError);

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('progress', handleProgress);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleError);
    };
  }, [
    activeStreamUrl,
    currentTrackIndex,
    settings.autoPlayNext,
    stepTrack,
    streamFallbackActive,
    activeMediaItem?.id,
    currentTrack?.mediaId,
    onMediaCompleted,
    queue.length,
  ]);

  useEffect(() => {
    latestTimeRef.current = currentTime;
    latestDurationRef.current = duration;
  }, [currentTime, duration]);

  // Accumulate real watch time for the User Profile every 2 seconds while actively playing
  useEffect(() => {
    if (!isPlaying || !currentTrack) return;
    const interval = window.setInterval(() => {
      onAccumulateWatchTime(2);
    }, 2000);
    return () => window.clearInterval(interval);
  }, [isPlaying, currentTrack, onAccumulateWatchTime]);

  // Auto-save playback progress every 3 seconds while playing (powers Continue Watching & Resume)
  useEffect(() => {
    const mediaId = activeMediaItem?.id || currentTrack?.mediaId;
    if (!mediaId || !hasActivatedMediaEngine) return;

    const persistNow = () => {
      const pos = latestTimeRef.current;
      const dur = Math.max(1, latestDurationRef.current);
      const pct = Math.min(100, Math.max(1, Math.round((pos / dur) * 100)));
      const completed = pct >= 95;
      onSavePlaybackProgress({
        mediaId,
        positionSec: Math.round(pos),
        durationSec: Math.round(dur),
        progressPct: pct,
        updatedAt: Date.now(),
        completed,
      });
      if (completed) {
        onMediaCompleted(mediaId);
      }
    };

    if (!isPlaying) {
      persistNow();
      return;
    }

    const interval = window.setInterval(persistNow, 3000);
    return () => window.clearInterval(interval);
  }, [
    isPlaying,
    activeMediaItem?.id,
    currentTrack?.mediaId,
    hasActivatedMediaEngine,
    onSavePlaybackProgress,
    onMediaCompleted,
  ]);

  // Internal fallback clock only when a real track is loaded and <video> cannot natively decode (e.g. non-browser codec container)
  const useInternalClock =
    Boolean(currentTrack) && (!activeStreamUrl || !videoReady || streamFallbackActive);

  useEffect(() => {
    if (!isPlaying || !useInternalClock || !currentTrack) return;
    const tickMs = 200;
    const interval = window.setInterval(() => {
      setCurrentTime((prev) => {
        const nextVal = prev + (tickMs / 1000) * playbackSpeed;
        if (nextVal >= duration) {
          const finishedMediaId = activeMediaItem?.id || currentTrack.mediaId;
          if (finishedMediaId) {
            onMediaCompleted(finishedMediaId);
          }
          if (settings.autoPlayNext && queue.length > 1) {
            stepTrack(1);
            return 0;
          }
          setIsPlaying(false);
          return duration;
        }
        return nextVal;
      });
    }, tickMs);
    return () => window.clearInterval(interval);
  }, [
    isPlaying,
    useInternalClock,
    currentTrack,
    playbackSpeed,
    duration,
    settings.autoPlayNext,
    stepTrack,
    queue.length,
    activeMediaItem?.id,
    onMediaCompleted,
  ]);

  // Transport controls
  const togglePlay = useCallback(() => {
    if (!currentTrack) return;
    setHasActivatedMediaEngine(true);
    setIsPlaying((prev) => !prev);
  }, [currentTrack]);

  const setPlaying = useCallback(
    (playing: boolean) => {
      if (playing && !currentTrack) return;
      if (playing) setHasActivatedMediaEngine(true);
      setIsPlaying(playing);
    },
    [currentTrack]
  );

  const seek = useCallback(
    (seconds: number) => {
      if (!currentTrack) return;
      const clamped = Math.max(0, Math.min(duration, seconds));
      setCurrentTime(clamped);
      const video = videoRef.current;
      if (video && activeStreamUrl && videoReady && !streamFallbackActive) {
        try {
          video.currentTime = clamped;
        } catch {
          // Ignore seek errors before metadata ready
        }
      }
    },
    [currentTrack, duration, activeStreamUrl, videoReady, streamFallbackActive]
  );

  const seekBy = useCallback(
    (deltaSeconds: number) => {
      if (!currentTrack) return;
      setCurrentTime((prev) => {
        const clamped = Math.max(0, Math.min(duration, prev + deltaSeconds));
        const video = videoRef.current;
        if (video && activeStreamUrl && videoReady && !streamFallbackActive) {
          try {
            video.currentTime = clamped;
          } catch {
            // Ignore seek errors
          }
        }
        return clamped;
      });
    },
    [currentTrack, duration, activeStreamUrl, videoReady, streamFallbackActive]
  );

  const stepFrame = useCallback(
    (direction: -1 | 1) => {
      if (!currentTrack) return;
      setIsPlaying(false);
      const video = videoRef.current;
      if (video && !video.paused) {
        video.pause();
      }
      setCurrentTime((prev) => {
        const clamped = Math.max(0, Math.min(duration, prev + direction * FRAME_STEP_SECONDS));
        if (video && activeStreamUrl && videoReady && !streamFallbackActive) {
          try {
            video.currentTime = clamped;
          } catch {
            // Ignore seek error
          }
        }
        return clamped;
      });
    },
    [currentTrack, duration, activeStreamUrl, videoReady, streamFallbackActive]
  );

  const setVolume = useCallback(
    (vol: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(vol)));
      setVolumeState(clamped);
      const nextMuted = clamped > 0 ? false : isMuted;
      if (clamped > 0) setIsMuted(false);
      onUpdateSettings({ volume: clamped, isMuted: nextMuted });
    },
    [isMuted, onUpdateSettings]
  );

  const adjustVolume = useCallback(
    (delta: number) => {
      const next = Math.max(0, Math.min(100, Math.round(volume + delta)));
      setVolumeState(next);
      const nextMuted = next > 0 ? false : isMuted;
      if (next > 0) setIsMuted(false);
      onUpdateSettings({ volume: next, isMuted: nextMuted });
    },
    [volume, isMuted, onUpdateSettings]
  );

  const toggleMute = useCallback(() => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    onUpdateSettings({ isMuted: nextMuted });
  }, [isMuted, onUpdateSettings]);

  const setPlaybackSpeed = useCallback(
    (speed: PlaybackSpeed) => {
      setPlaybackSpeedState(speed);
      onUpdateSettings({ defaultSpeed: speed });
    },
    [onUpdateSettings]
  );

  const stepSpeed = useCallback(
    (direction: -1 | 1) => {
      const idx = PLAYBACK_SPEEDS.indexOf(playbackSpeed);
      const currentIdx = idx === -1 ? 2 : idx;
      const nextIdx = Math.max(0, Math.min(PLAYBACK_SPEEDS.length - 1, currentIdx + direction));
      const nextSpeed = PLAYBACK_SPEEDS[nextIdx];
      setPlaybackSpeed(nextSpeed);
      showToast(`Playback speed ${nextSpeed}×`);
    },
    [playbackSpeed, setPlaybackSpeed, showToast]
  );

  const setAspectRatio = useCallback(
    (mode: AspectRatioMode) => {
      setAspectRatioState(mode);
      onUpdateSettings({ aspectRatio: mode });
    },
    [onUpdateSettings]
  );

  const toggleShuffle = useCallback(() => {
    const next = !isShuffle;
    setIsShuffle(next);
    onUpdateSettings({ isShuffle: next });
  }, [isShuffle, onUpdateSettings]);

  const toggleRepeat = useCallback(() => {
    const next = !isRepeat;
    setIsRepeat(next);
    onUpdateSettings({ isRepeat: next });
  }, [isRepeat, onUpdateSettings]);

  const openCinema = useCallback(() => {
    if (!currentTrack) return;
    setHasActivatedMediaEngine(true);
    setIsCinemaOpen(true);
    setActiveCinemaMenu('none');
  }, [currentTrack]);

  const minimizeToDock = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    setActiveCinemaMenu('none');
    setIsCinemaOpen(false);
  }, []);

  const toggleNativeFullscreen = useCallback(async () => {
    const container = cinemaContainerRef.current ?? document.documentElement;
    try {
      if (!document.fullscreenElement) {
        await container.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      showToast('Fullscreen unavailable in embedded preview');
    }
  }, [showToast]);

  const togglePiP = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if ('requestPictureInPicture' in video && videoReady) {
        await video.requestPictureInPicture();
      } else {
        showToast('Picture-in-Picture requires an active video stream');
      }
    } catch {
      showToast('Picture-in-Picture is blocked in this browser session');
    }
  }, [showToast, videoReady]);

  // Queue & Local Media Import
  const playMedia = useCallback(
    (item: MediaItem, openCinemaPlayer = false) => {
      setHasActivatedMediaEngine(true);
      setActiveMediaItem(item);

      const saved = progressMap[item.id];
      const resumeSec =
        settings.resumePlayback &&
        saved &&
        saved.positionSec > 5 &&
        !saved.completed
          ? saved.positionSec
          : 0;

      setQueue((prev) => {
        const existingIdx = prev.findIndex((t) => t.mediaId === item.id);
        const refreshedTrack = mediaToAudioTrack(item);
        if (existingIdx >= 0) {
          setCurrentTrackIndex(existingIdx);
          return prev.map((t, idx) => (idx === existingIdx ? refreshedTrack : t));
        }
        setCurrentTrackIndex(0);
        return [refreshedTrack, ...prev];
      });

      setCurrentTime(resumeSec);
      setIsPlaying(true);

      if (openCinemaPlayer) {
        setIsCinemaOpen(true);
        setActiveCinemaMenu('none');
      } else {
        showToast(
          resumeSec > 5 ? `Resuming “${item.title}”` : `Now playing “${item.title}”`
        );
      }
    },
    [progressMap, settings.resumePlayback, showToast]
  );

  const selectQueueIndex = useCallback(
    (index: number) => {
      const chosen = queue[index];
      if (!chosen) return;
      setHasActivatedMediaEngine(true);
      setCurrentTrackIndex(index);
      if (chosen.mediaId) {
        const linked = mediaCatalog.find((m) => m.id === chosen.mediaId) ?? null;
        setActiveMediaItem(linked);
      } else {
        setActiveMediaItem(null);
      }
      setCurrentTime(0);
      setIsPlaying(true);
    },
    [queue, mediaCatalog]
  );

  const reorderQueueItem = useCallback(
    (fromIndex: number, toIndex: number) => {
      const { nextItems, nextActiveIndex } = reorderQueue(
        queue,
        fromIndex,
        toIndex,
        currentTrackIndex
      );
      setQueue(nextItems);
      setCurrentTrackIndex(nextActiveIndex);
    },
    [queue, currentTrackIndex]
  );

  const removeQueueItem = useCallback((index: number) => {
    setQueue((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) {
        setIsPlaying(false);
        setIsCinemaOpen(false);
        setActiveMediaItem(null);
        setCurrentTrackIndex(0);
        setCurrentTime(0);
        return [];
      }
      setCurrentTrackIndex((curr) => {
        if (curr === index) return Math.min(curr, next.length - 1);
        if (index < curr) return curr - 1;
        return curr;
      });
      return next;
    });
  }, []);

  const importLocalFiles = useCallback(
    (files: FileList | File[]) => {
      const fileArray = Array.from(files);
      if (fileArray.length === 0) return;

      const importedTracks: AudioTrack[] = fileArray.map((file, idx) => {
        const objectUrl = URL.createObjectURL(file);
        objectUrlsRef.current.push(objectUrl);
        const mediaKind = inferMediaKind(file);
        return {
          id: `local-${Date.now()}-${idx}`,
          title: stripFileExtension(file.name),
          artist: mediaKind === 'video' ? 'Local Video File' : 'Local Audio File',
          album: file.type || 'Local Media',
          durationSec: 240,
          artworkVariant: mediaKind === 'video' ? 'blade-runner' : 'music-synth',
          streamUrl: objectUrl,
          mediaKind,
          isLocalFile: true,
        };
      });

      setHasActivatedMediaEngine(true);
      setQueue((prev) => [...importedTracks, ...prev]);
      setCurrentTrackIndex(0);
      setActiveMediaItem(null);
      setCurrentTime(0);
      setIsPlaying(true);

      if (importedTracks[0].mediaKind === 'video') {
        setIsCinemaOpen(true);
      }
      showToast(
        importedTracks.length === 1
          ? `Loaded local file “${importedTracks[0].title}”`
          : `Added ${importedTracks.length} local media files to queue`
      );
    },
    [showToast]
  );

  // Subtitles Import
  const importSubtitleFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const cues = parseSubtitleFile(text, file.name);
        if (cues.length === 0) {
          showToast('No valid cues found in subtitle file');
          return;
        }
        const rtlCount = cues.filter((c) => c.isRtl).length;
        const isRtlDefault = rtlCount > cues.length / 2;
        const parsedTrack: SubtitleTrack = {
          id: `ext-sub-${Date.now()}`,
          label: `${stripFileExtension(file.name)} (${isRtlDefault ? 'RTL' : 'External'})`,
          language: isRtlDefault ? 'RTL' : 'External',
          isRtlDefault,
          isExternal: true,
          cues,
        };
        setSubtitleTracks((prev) => [...prev, parsedTrack]);
        setActiveSubtitleTrackId(parsedTrack.id);
        showToast(
          `Loaded ${cues.length} cues from “${file.name}”${
            isRtlDefault ? ' (RTL detected)' : ''
          }`
        );
      } catch {
        showToast('Could not parse subtitle file');
      }
    },
    [showToast]
  );

  const toggleCinemaMenu = useCallback((menu: Exclude<CinemaMenuType, 'none'>) => {
    setActiveCinemaMenu((prev) => (prev === menu ? 'none' : menu));
  }, []);

  const activeSubtitleTrack = useMemo(
    () =>
      activeSubtitleTrackId === 'off'
        ? null
        : subtitleTracks.find((t) => t.id === activeSubtitleTrackId) ?? null,
    [subtitleTracks, activeSubtitleTrackId]
  );

  const value: PlayerContextValue = {
    videoRef,
    cinemaContainerRef,
    queue,
    currentTrackIndex,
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
    isShuffle,
    isRepeat,
    isNativeFullscreen,
    isPiP,
    videoReady,
    streamFallbackActive,
    subtitleTracks,
    activeSubtitleTrackId,
    activeSubtitleTrack,
    audioTracks,
    activeAudioTrackId,
    isQueueOpen,
    activeCinemaMenu,
    togglePlay,
    setPlaying,
    seek,
    seekBy,
    stepFrame,
    setVolume,
    adjustVolume,
    toggleMute,
    setPlaybackSpeed,
    stepSpeed,
    setAspectRatio,
    toggleShuffle,
    toggleRepeat,
    openCinema,
    minimizeToDock,
    toggleNativeFullscreen,
    togglePiP,
    playMedia,
    selectQueueIndex,
    stepTrack,
    reorderQueueItem,
    removeQueueItem,
    importLocalFiles,
    setActiveSubtitleTrackId,
    importSubtitleFile,
    setActiveAudioTrackId,
    setIsQueueOpen,
    setActiveCinemaMenu,
    toggleCinemaMenu,
  };

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
};

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer must be used within a PlayerProvider');
  }
  return ctx;
}
