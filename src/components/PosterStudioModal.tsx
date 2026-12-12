import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Crown,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Scissors,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  MediaItem,
  PerformanceTier,
  PosterCandidateFrame,
  PosterStyleId,
} from '../types/media';
import {
  formatRejectionLabel,
  formatTimestampMmSs,
  getAdaptiveExtractionConfig,
  POSTER_STYLES,
} from '../artwork/posterScoring';
import {
  captureFrameFromVideoElement,
  composeCinematicPoster,
  ComposedPosterResult,
  extractCandidateFrames,
} from '../artwork/posterEngine';
import { formatFileSize } from '../library/mediaMetadata';

export interface SavedPosterOutput {
  mediaId: string;
  blob: Blob;
  dataUrl: string;
  mimeType: string;
  byteSize: number;
  style: PosterStyleId;
  sourceKind: 'auto-frame' | 'manual-frame' | 'custom-upload';
  selectedTimestampSec?: number;
}

interface PosterStudioModalProps {
  item: MediaItem | null;
  defaultStyle: PosterStyleId;
  performanceTier: PerformanceTier;
  frameExtractionQuality: 'Fast Preview' | 'Balanced HD' | 'Reference 4K';
  onClose: () => void;
  onSavePoster: (output: SavedPosterOutput) => void;
  onResetPoster?: (mediaId: string) => void;
}

export const PosterStudioModal: React.FC<PosterStudioModalProps> = ({
  item,
  defaultStyle,
  performanceTier,
  frameExtractionQuality,
  onClose,
  onSavePoster,
  onResetPoster,
}) => {
  const uploadImageRef = useRef<HTMLInputElement | null>(null);
  const relinkVideoRef = useRef<HTMLInputElement | null>(null);
  const scrubberVideoRef = useRef<HTMLVideoElement | null>(null);

  const [selectedStyle, setSelectedStyle] = useState<PosterStyleId>(
    item?.posterStyle ?? defaultStyle
  );
  const [includeTypography, setIncludeTypography] = useState(true);

  const [isExtracting, setIsExtracting] = useState(false);
  const [extractProgress, setExtractProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });
  const [candidates, setCandidates] = useState<PosterCandidateFrame[]>([]);
  const [bestAutoIndex, setBestAutoIndex] = useState<number>(-1);
  const [selectedFrameId, setSelectedFrameId] = useState<string | null>(null);
  const [extractionSource, setExtractionSource] = useState<'video-frames' | 'still-fallback'>(
    'video-frames'
  );

  // Custom uploaded image overrides candidate selection until user picks a frame again
  const [customUploadDataUrl, setCustomUploadDataUrl] = useState<string | null>(null);
  const [sourceKind, setSourceKind] = useState<'auto-frame' | 'manual-frame' | 'custom-upload'>(
    'auto-frame'
  );

  // Live composed poster output (re-rendered whenever style, frame, or overlay changes)
  const [composedPoster, setComposedPoster] = useState<ComposedPosterResult | null>(null);
  const [isComposing, setIsComposing] = useState(false);

  // Video Frame Scrubber state
  const scrubberPanelRef = useRef<HTMLDivElement | null>(null);
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | undefined>(item?.streamUrl);
  const [isScrubberOpen, setIsScrubberOpen] = useState(false);
  const [scrubberReady, setScrubberReady] = useState(false);
  const [scrubberError, setScrubberError] = useState(false);
  const [scrubberDuration, setScrubberDuration] = useState<number>(item?.durationSeconds || 0);
  const [scrubberTime, setScrubberTime] = useState<number>(0);
  const [scrubberPlaying, setScrubberPlaying] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const extractionConfig = useMemo(
    () => getAdaptiveExtractionConfig(performanceTier, frameExtractionQuality),
    [performanceTier, frameExtractionQuality]
  );

  // Clean up any relinked local video blob URL created inside the modal
  const relinkedBlobUrlRef = useRef<string | null>(null);
  useEffect(() => {
    return () => {
      if (relinkedBlobUrlRef.current) {
        URL.revokeObjectURL(relinkedBlobUrlRef.current);
        relinkedBlobUrlRef.current = null;
      }
    };
  }, []);

  // Reset state whenever a different movie is opened in Poster Studio
  useEffect(() => {
    if (!item) return;
    setSelectedStyle(item.posterStyle ?? defaultStyle);
    setIncludeTypography(true);
    setCustomUploadDataUrl(null);
    setSourceKind(item.posterSourceKind ?? 'auto-frame');
    setActiveVideoUrl(item.streamUrl);
    setIsScrubberOpen(false);
    setScrubberReady(false);
    setScrubberError(false);
    setScrubberPlaying(false);
    setStatusNote(null);
  }, [item, defaultStyle]);

  // Smoothly scroll the scrubber into view when opened so Capture Frame CTA is immediately visible
  useEffect(() => {
    if (isScrubberOpen) {
      window.setTimeout(() => {
        scrubberPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 40);
    }
  }, [isScrubberOpen]);

  // Run automated candidate frame extraction whenever the modal opens or user clicks Regenerate
  const runExtraction = useCallback(
    async (videoUrlOverride?: string) => {
      if (!item) return;
      setIsExtracting(true);
      setExtractProgress({ done: 0, total: extractionConfig.candidateCount });
      setStatusNote(null);

      try {
        const result = await extractCandidateFrames({
          videoUrl: videoUrlOverride ?? activeVideoUrl,
          fallbackImageUrl: item.image || item.customPosterDataUrl,
          fallbackDurationSec: item.durationSeconds || 240,
          tier: performanceTier,
          qualityOverride: frameExtractionQuality,
          onProgress: (done, total) => setExtractProgress({ done, total }),
        });

        setCandidates(result.candidates);
        setBestAutoIndex(result.bestIndex);
        setExtractionSource(result.extractionSource);

        if (result.candidates.length > 0) {
          const chosen = result.candidates[Math.max(0, result.bestIndex)];
          setSelectedFrameId(chosen.id);
          setCustomUploadDataUrl(null);
          setSourceKind('auto-frame');
          if (result.extractionSource === 'video-frames') {
            setStatusNote(
              `Analyzed ${result.candidates.length} real video frames (${extractionConfig.summaryLabel}) and selected the highest-scoring scene.`
            );
          } else {
            setStatusNote(
              `Analyzed ${result.candidates.length} real scene framings (${extractionConfig.summaryLabel}). Connect a local video to scrub raw frames.`
            );
          }
        } else {
          setStatusNote(
            'No video frames could be decoded from this entry. Upload custom artwork or link a local video file to capture frames.'
          );
        }
      } finally {
        setIsExtracting(false);
      }
    },
    [item, activeVideoUrl, performanceTier, frameExtractionQuality, extractionConfig]
  );

  useEffect(() => {
    if (!item) return;
    void runExtraction(item.streamUrl);
    // Intentionally trigger extraction when item id changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  // Selected candidate frame object
  const selectedCandidate = useMemo(
    () => candidates.find((c) => c.id === selectedFrameId) ?? candidates[Math.max(0, bestAutoIndex)] ?? null,
    [candidates, selectedFrameId, bestAutoIndex]
  );

  // Active source image URL fed into the 5-style Cinematic Poster Composer
  const activeSourceImageUrl =
    customUploadDataUrl ?? selectedCandidate?.fullFrameDataUrl ?? item?.customPosterDataUrl ?? item?.image;

  // Re-compose the poster live whenever the style, source frame, or typography toggle changes
  useEffect(() => {
    if (!item || !activeSourceImageUrl) {
      setComposedPoster(null);
      return;
    }

    let cancelled = false;
    setIsComposing(true);

    composeCinematicPoster({
      sourceImageUrl: activeSourceImageUrl,
      meta: {
        title: item.title,
        year: item.year,
        genres: item.genres,
        style: selectedStyle,
        includeTypography,
      },
      tier: performanceTier,
      qualityOverride: frameExtractionQuality,
    })
      .then((res) => {
        if (!cancelled) {
          setComposedPoster(res);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setComposedPoster(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsComposing(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    item,
    activeSourceImageUrl,
    selectedStyle,
    includeTypography,
    performanceTier,
    frameExtractionQuality,
  ]);

  // Keyboard Escape close
  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [item, onClose]);

  const handleUploadCustomImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomUploadDataUrl(reader.result);
        setSourceKind('custom-upload');
        setStatusNote(`Loaded custom artwork “${file.name}” — style preview updates live.`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRelinkVideoFile = (file: File) => {
    if (relinkedBlobUrlRef.current) {
      URL.revokeObjectURL(relinkedBlobUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    relinkedBlobUrlRef.current = nextUrl;
    setActiveVideoUrl(nextUrl);
    setScrubberError(false);
    setScrubberReady(false);
    setIsScrubberOpen(true);
    void runExtraction(nextUrl);
  };

  const handleCaptureScrubberFrame = () => {
    const video = scrubberVideoRef.current;
    if (!video) return;
    video.pause();
    setScrubberPlaying(false);

    const captured = captureFrameFromVideoElement(video, performanceTier);
    if (!captured) {
      setStatusNote('Unable to capture this frame (video may not be decoded or is CORS-restricted).');
      return;
    }

    setCandidates((prev) => [captured, ...prev]);
    setSelectedFrameId(captured.id);
    setCustomUploadDataUrl(null);
    setSourceKind('manual-frame');
    setStatusNote(
      `Captured custom frame at ${formatTimestampMmSs(captured.timestampSec)} (Score ${captured.score.compositeScore}/100).`
    );
  };

  const handleToggleScrubberPlay = () => {
    const video = scrubberVideoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().then(() => setScrubberPlaying(true)).catch(() => {});
    } else {
      video.pause();
      setScrubberPlaying(false);
    }
  };

  const handleScrubTo = (nextSec: number) => {
    const video = scrubberVideoRef.current;
    const clamped = Math.max(0, Math.min(scrubberDuration || 0, nextSec));
    setScrubberTime(clamped);
    if (video) {
      try {
        video.currentTime = clamped;
      } catch {
        // Ignore seek error while metadata is loading
      }
    }
  };

  const handleSave = () => {
    if (!item || !composedPoster) return;
    onSavePoster({
      mediaId: item.id,
      blob: composedPoster.blob,
      dataUrl: composedPoster.dataUrl,
      mimeType: composedPoster.mimeType,
      byteSize: composedPoster.byteSize,
      style: selectedStyle,
      sourceKind,
      selectedTimestampSec: customUploadDataUrl ? undefined : selectedCandidate?.timestampSec,
    });
    onClose();
  };

  if (!item) return null;

  const activeStyleDef = POSTER_STYLES.find((s) => s.id === selectedStyle) ?? POSTER_STYLES[1];
  const formatLabel = composedPoster?.mimeType === 'image/webp' ? 'WebP' : 'JPEG';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="poster-studio-title"
      data-testid="poster-studio-modal"
      onClick={onClose}
      className="fixed inset-0 z-[72] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
    >
      {/* Hidden local image & video relink inputs */}
      <input
        ref={uploadImageRef}
        data-testid="poster-studio-upload-input"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadCustomImage(f);
          e.target.value = '';
        }}
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={relinkVideoRef}
        data-testid="poster-studio-relink-video-input"
        type="file"
        accept="video/*,.mp4,.webm,.mkv,.mov"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleRelinkVideoFile(f);
          e.target.value = '';
        }}
        className="hidden"
        aria-hidden="true"
      />

      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          boxShadow: '0 28px 90px rgba(0, 0, 0, 0.92), 0 0 50px rgba(var(--accent-rgb), 0.22)',
        }}
        className="relative w-full max-w-[1060px] max-h-[92vh] flex flex-col rounded-2xl bg-[#0B0B14] border border-[rgba(var(--accent-secondary-rgb),0.4)] overflow-hidden"
      >
        {/* Top Studio Header */}
        <header className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/[0.08] bg-[#0F0F1C]/90 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="nova-play-btn w-9 h-9 rounded-xl flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id="poster-studio-title" className="text-base sm:text-lg font-bold text-white truncate">
                  Poster Studio
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-[rgba(var(--accent-rgb),0.2)] border border-[rgba(var(--accent-secondary-rgb),0.45)] text-[10.5px] font-mono text-[var(--accent-tint)]">
                  {extractionConfig.summaryLabel}
                </span>
              </div>
              <p className="text-xs text-[#9999AB] truncate">
                {item.title} {item.year ? `(${item.year})` : ''} · Offline real-frame extraction &amp; cinematic grading
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Poster Studio"
            className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.1] flex items-center justify-center text-[#D8D8E8] hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Main Two-Column Studio Workspace */}
        <div className="flex-1 overflow-y-auto nova-scroll p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT STAGE: Live Composed Preview + Video Frame Scrubber */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            {/* Live Poster Preview Frame */}
            <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-[#050509] border border-white/[0.12] shadow-[0_14px_45px_rgba(0,0,0,0.75)]">
              {composedPoster ? (
                <img
                  data-testid="poster-studio-preview"
                  src={composedPoster.dataUrl}
                  alt={`${item.title} — ${activeStyleDef.name} poster preview`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-[#9999AB] gap-2 p-6 text-center">
                  <ImageIcon className="w-9 h-9 text-[var(--accent-secondary)] opacity-70" />
                  <p className="text-xs">
                    {isExtracting
                      ? 'Extracting real video frames...'
                      : 'Select a frame or upload custom artwork to preview your cinematic poster.'}
                  </p>
                </div>
              )}

              {/* Active Extraction / Composition Indicator */}
              {(isExtracting || isComposing) && (
                <div className="absolute top-3 left-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/75 border border-[rgba(var(--accent-secondary-rgb),0.5)] backdrop-blur-md text-xs text-white">
                  <Loader2 className="w-3.5 h-3.5 text-[var(--accent-soft)] animate-spin" />
                  <span>
                    {isExtracting
                      ? `Scoring frames (${extractProgress.done}/${extractProgress.total})…`
                      : 'Composing style…'}
                  </span>
                </div>
              )}

              {/* Live Style & Output Format Badge */}
              {composedPoster && (
                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  <span
                    data-testid="poster-active-style-badge"
                    className="px-2.5 py-1 rounded-lg bg-black/70 border border-white/[0.15] backdrop-blur-md text-[11px] font-medium text-[#F5F5FA]"
                  >
                    {activeStyleDef.name}
                  </span>
                  <span
                    data-testid="poster-output-size-badge"
                    className="px-2 py-1 rounded-lg bg-black/70 border border-white/[0.12] backdrop-blur-md text-[11px] font-mono tabular-nums text-[#C8C8D8]"
                  >
                    {formatLabel} · {formatFileSize(composedPoster.byteSize)}
                  </span>
                </div>
              )}
            </div>

            {/* Preview Controls Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#11111C] border border-white/[0.08]">
              <label className="inline-flex items-center gap-2 text-xs text-[#D8D8E8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeTypography}
                  onChange={(e) => setIncludeTypography(e.target.checked)}
                  className="accent-[var(--accent-primary)] w-3.5 h-3.5 rounded"
                />
                <span>Overlay Title, Release Year &amp; Genre</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsScrubberOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    isScrubberOpen
                      ? 'bg-[var(--accent-primary)] border-[var(--accent-secondary)] text-white'
                      : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.12] text-[#E4E4F0]'
                  }`}
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>{isScrubberOpen ? 'Hide Video Scrubber' : 'Scrub Custom Frame'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => uploadImageRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-xs font-medium text-[#E4E4F0] transition-colors"
                >
                  <Upload className="w-3.5 h-3.5 text-[var(--accent-soft)]" />
                  <span>Upload Image</span>
                </button>
              </div>
            </div>

            {/* Interactive Video Scrubber Panel (Capture Any Exact Movie Frame) */}
            {isScrubberOpen && (
              <div
                ref={scrubberPanelRef}
                data-testid="poster-scrubber-panel"
                className="rounded-xl bg-[#11111C] border border-[rgba(var(--accent-secondary-rgb),0.35)] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white">
                    <Film className="w-3.5 h-3.5 text-[var(--accent-soft)]" />
                    <span>Custom Video Frame Capture</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => relinkVideoRef.current?.click()}
                    className="text-[11px] font-medium text-[var(--accent-soft)] hover:text-white transition-colors"
                  >
                    {activeVideoUrl && !scrubberError ? 'Use Different Video File' : 'Select Local Video File'}
                  </button>
                </div>

                {activeVideoUrl && !scrubberError ? (
                  <>
                    <div className="relative aspect-video w-full max-h-[168px] rounded-lg overflow-hidden bg-black border border-white/[0.08]">
                      <video
                        ref={scrubberVideoRef}
                        src={activeVideoUrl}
                        crossOrigin={activeVideoUrl.startsWith('blob:') ? undefined : 'anonymous'}
                        muted
                        playsInline
                        preload="metadata"
                        onLoadedMetadata={(e) => {
                          const v = e.currentTarget;
                          setScrubberReady(true);
                          setScrubberError(false);
                          if (Number.isFinite(v.duration) && v.duration > 0) {
                            setScrubberDuration(v.duration);
                            const startAt = Math.min(v.duration * 0.25, v.duration - 0.5);
                            v.currentTime = Math.max(0, startAt);
                            setScrubberTime(Math.max(0, startAt));
                          }
                        }}
                        onError={() => {
                          setScrubberError(true);
                          setScrubberReady(false);
                        }}
                        onTimeUpdate={(e) => setScrubberTime(e.currentTarget.currentTime)}
                        onPause={() => setScrubberPlaying(false)}
                        onPlay={() => setScrubberPlaying(true)}
                        className="w-full h-full object-contain bg-black"
                      />
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleToggleScrubberPlay}
                        aria-label={scrubberPlaying ? 'Pause scrubber preview' : 'Play scrubber preview'}
                        className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-white flex items-center justify-center shrink-0"
                      >
                        {scrubberPlaying ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                        )}
                      </button>

                      <span className="font-mono tabular-nums text-[11px] text-[#C8C8D8] w-12 shrink-0">
                        {formatTimestampMmSs(scrubberTime)}
                      </span>

                      <input
                        type="range"
                        min={0}
                        max={Math.max(1, scrubberDuration)}
                        step={0.5}
                        value={Math.min(scrubberTime, Math.max(1, scrubberDuration))}
                        onChange={(e) => handleScrubTo(Number(e.target.value))}
                        aria-label="Scrub video timestamp to capture frame"
                        className="nova-slider flex-1"
                      />

                      <span className="font-mono tabular-nums text-[11px] text-[#9999AB] w-12 text-right shrink-0">
                        {formatTimestampMmSs(scrubberDuration)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleScrubTo(scrubberTime - 5)}
                          className="px-2.5 py-1 rounded-lg bg-[#0B0B14] hover:bg-white/[0.08] border border-white/[0.1] font-mono text-[11px] text-[#C8C8D8]"
                        >
                          -5s
                        </button>
                        <button
                          type="button"
                          onClick={() => handleScrubTo(scrubberTime + 5)}
                          className="px-2.5 py-1 rounded-lg bg-[#0B0B14] hover:bg-white/[0.08] border border-white/[0.1] font-mono text-[11px] text-[#C8C8D8]"
                        >
                          +5s
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={!scrubberReady}
                        onClick={handleCaptureScrubberFrame}
                        className="nova-accent-gradient-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Capture Frame at {formatTimestampMmSs(scrubberTime)}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="rounded-lg bg-[#0B0B14] border border-dashed border-white/[0.14] p-4 text-center space-y-2.5">
                    <p className="text-xs text-[#A8A8BC]">
                      {scrubberError
                        ? 'Remote demo stream is blocked from offline frame scrubbing in this browser. Load any local video file (.mp4, .webm, .mov) to scrub and capture exact frames offline.'
                        : 'This library entry does not have an active local video stream in this browser session.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => relinkVideoRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[rgba(var(--accent-rgb),0.25)] hover:bg-[rgba(var(--accent-rgb),0.4)] border border-[rgba(var(--accent-secondary-rgb),0.5)] text-xs font-medium text-[var(--accent-tint)]"
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>Select Local Video to Scrub</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Selected Frame Quality Telemetry */}
            {selectedCandidate && !customUploadDataUrl && (
              <div
                data-testid="poster-frame-telemetry"
                className="rounded-xl bg-[#11111C] border border-white/[0.08] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#F5F5FA]">
                    Scene Quality Analysis · {formatTimestampMmSs(selectedCandidate.timestampSec)}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-[var(--accent-soft)]">
                    Composite {selectedCandidate.score.compositeScore}/100
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <ScoreBar label="Brightness" value={selectedCandidate.score.brightnessBalance} />
                  <ScoreBar label="Contrast" value={selectedCandidate.score.contrastVariance} />
                  <ScoreBar label="Color Richness" value={selectedCandidate.score.colorRichness} />
                  <ScoreBar label="Sharpness" value={selectedCandidate.score.edgeSharpness} />
                </div>
              </div>
            )}

            {statusNote && (
              <p className="text-[11.5px] text-[#A8A8BC] px-1 leading-relaxed">{statusNote}</p>
            )}
          </div>

          {/* RIGHT INSPECTOR: 5 Poster Styles + Extracted Candidate Frames */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            {/* 5 Cinematic Poster Styles */}
            <section aria-label="Cinematic Poster Styles" className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9999AB] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
                  <span>Poster Style (Live)</span>
                </h3>
                <span className="text-[11px] text-[#7E7E98]">5 Styles</span>
              </div>

              <div className="grid grid-cols-1 gap-2" role="radiogroup" aria-label="Select Poster Style">
                {POSTER_STYLES.map((styleDef) => {
                  const active = selectedStyle === styleDef.id;
                  return (
                    <button
                      key={styleDef.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-testid={`poster-style-${styleDef.id}`}
                      onClick={() => setSelectedStyle(styleDef.id)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                        active
                          ? 'bg-[rgba(var(--accent-rgb),0.2)] border-[var(--accent-secondary)]'
                          : 'bg-[#11111C] hover:bg-white/[0.06] border-white/[0.08]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          aria-hidden="true"
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: styleDef.accentColor }}
                        />
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[#F5F5FA] leading-tight">
                            {styleDef.name}
                          </div>
                          <div className="text-[11px] text-[#9999AB] truncate mt-0.5">
                            {styleDef.tagline}
                          </div>
                        </div>
                      </div>
                      {active && <Check className="w-4 h-4 text-[var(--accent-soft)] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Extracted Candidate Frames (15% - 80%) */}
            <section aria-label="Extracted Candidate Frames" className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9999AB]">
                    Candidate Frames (15%–80%)
                  </h3>
                  <p className="text-[10.5px] text-[#787890] mt-0.5">
                    {extractionSource === 'video-frames'
                      ? 'Real frames scored by brightness, contrast, color & sharpness'
                      : 'Real scene framings analyzed offline'}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isExtracting}
                  onClick={() => void runExtraction()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#11111C] hover:bg-white/[0.08] border border-white/[0.12] text-[11px] font-medium text-[#E4E4F0] shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isExtracting ? 'animate-spin' : ''}`} />
                  <span>Regenerate</span>
                </button>
              </div>

              {candidates.length === 0 ? (
                <div className="rounded-xl bg-[#11111C] border border-white/[0.08] p-5 text-center text-xs text-[#9999AB]">
                  {isExtracting ? 'Extracting candidate scenes...' : 'No candidate frames available yet.'}
                </div>
              ) : (
                <div
                  data-testid="poster-candidates-grid"
                  className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5 max-h-[260px] overflow-y-auto nova-scroll pr-1"
                >
                  {candidates.map((cand, idx) => {
                    const isSelected = !customUploadDataUrl && selectedCandidate?.id === cand.id;
                    const isBestAuto = idx === bestAutoIndex && !cand.isCustomCapture;
                    const rejectionLabel = formatRejectionLabel(cand.score.rejectionReason);

                    return (
                      <button
                        key={cand.id}
                        type="button"
                        data-testid={`poster-candidate-${idx}`}
                        onClick={() => {
                          setSelectedFrameId(cand.id);
                          setCustomUploadDataUrl(null);
                          setSourceKind(isBestAuto ? 'auto-frame' : 'manual-frame');
                        }}
                        className={`group relative aspect-video rounded-lg overflow-hidden border text-left transition-all ${
                          isSelected
                            ? 'border-[var(--accent-secondary)] ring-2 ring-[rgba(var(--accent-rgb),0.6)]'
                            : 'border-white/[0.1] hover:border-white/35'
                        } ${cand.score.isRejected ? 'opacity-65 hover:opacity-95' : ''}`}
                      >
                        <img
                          src={cand.thumbnailDataUrl}
                          alt={`Candidate frame at ${formatTimestampMmSs(cand.timestampSec)}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/35"
                        />

                        {/* Top-left badge: Auto-Best / Custom / Rejected */}
                        <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                          {isBestAuto && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[rgba(var(--accent-rgb),0.9)] text-[9.5px] font-semibold text-white">
                              <Crown className="w-2.5 h-2.5" />
                              Best
                            </span>
                          )}
                          {cand.isCustomCapture && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/85 text-[9.5px] font-semibold text-white">
                              <Camera className="w-2.5 h-2.5" />
                              Custom
                            </span>
                          )}
                          {rejectionLabel && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/85 text-[9.5px] font-semibold text-black">
                              <AlertTriangle className="w-2.5 h-2.5" />
                              {rejectionLabel}
                            </span>
                          )}
                        </div>

                        {/* Bottom timestamp + quality score */}
                        <div className="absolute bottom-1.5 inset-x-1.5 flex items-center justify-between text-[10px] font-mono tabular-nums text-white">
                          <span className="px-1 py-0.5 rounded bg-black/65">
                            {formatTimestampMmSs(cand.timestampSec)}
                          </span>
                          <span className="px-1 py-0.5 rounded bg-black/65 text-[var(--accent-tint)]">
                            {cand.score.compositeScore}/100
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Bottom Studio Action Bar */}
        <footer className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 border-t border-white/[0.08] bg-[#0F0F1C]/95 shrink-0">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-[11.5px] text-[#9999AB]">
              Cached locally in IndexedDB as compressed WebP/JPEG so posters never regenerate unnecessarily.
            </span>
            {item.customPosterDataUrl && onResetPoster && (
              <button
                type="button"
                onClick={() => {
                  onResetPoster(item.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1 text-[11.5px] font-medium text-rose-300 hover:text-rose-200 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Cached Poster</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs sm:text-sm font-medium text-[#D8D8E8] transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!composedPoster || isComposing}
              onClick={handleSave}
              data-testid="poster-studio-save-btn"
              className="nova-accent-gradient-btn inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white transition-all disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>Save Poster</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};

const ScoreBar: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[10.5px]">
      <span className="text-[#9999AB]">{label}</span>
      <span className="font-mono tabular-nums text-[#E4E4F0]">{value}</span>
    </div>
    <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
      <div
        className="nova-progress-fill h-full rounded-full"
        style={{ width: `${Math.max(4, Math.min(100, value))}%` }}
      />
    </div>
  </div>
);
