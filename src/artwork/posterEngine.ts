import {
  PerformanceTier,
  PosterCandidateFrame,
  PosterStyleId,
} from '../types/media';
import {
  AdaptiveExtractionConfig,
  getAdaptiveExtractionConfig,
  pickBestCandidateIndex,
  sampleCandidateTimestamps,
  scoreFramePixels,
} from './posterScoring';

export interface ExtractionResult {
  candidates: PosterCandidateFrame[];
  bestIndex: number;
  durationSec: number;
  videoWidth: number;
  videoHeight: number;
  config: AdaptiveExtractionConfig;
  extractionSource: 'video-frames' | 'still-fallback';
}

export interface ComposedPosterResult {
  blob: Blob;
  dataUrl: string;
  mimeType: string;
  byteSize: number;
  width: number;
  height: number;
  style: PosterStyleId;
}

export interface PosterCompositionMeta {
  title: string;
  year?: number;
  genres?: string[];
  style: PosterStyleId;
  includeTypography?: boolean;
}

// ---------------------------------------------------------------------------
// Adaptive Async Job Queue (enforces 1 concurrent job on LOW_END hardware)
// ---------------------------------------------------------------------------
interface QueuedJob {
  run: () => void;
}

let activeJobCount = 0;
const pendingQueue: QueuedJob[] = [];

function pumpQueue(maxConcurrency: number) {
  while (activeJobCount < maxConcurrency && pendingQueue.length > 0) {
    const next = pendingQueue.shift();
    if (!next) break;
    activeJobCount += 1;
    next.run();
  }
}

export function enqueueAdaptivePosterJob<T>(
  tier: PerformanceTier,
  task: () => Promise<T>
): Promise<T> {
  const { maxConcurrentJobs } = getAdaptiveExtractionConfig(tier);
  return new Promise<T>((resolve, reject) => {
    const execute = () => {
      task()
        .then(resolve)
        .catch(reject)
        .finally(() => {
          activeJobCount = Math.max(0, activeJobCount - 1);
          pumpQueue(maxConcurrentJobs);
        });
    };
    pendingQueue.push({ run: execute });
    pumpQueue(maxConcurrentJobs);
  });
}

function yieldToUi(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => window.setTimeout(resolve, 0));
    } else {
      setTimeout(resolve, 0);
    }
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image source'));
    img.src = src;
  });
}

function seekVideoTo(video: HTMLVideoElement, targetTime: number, timeoutMs = 3500): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.onseeked = null;
      video.onerror = null;
      resolve(ok);
    };

    const timer = window.setTimeout(() => done(false), timeoutMs);
    video.onseeked = () => done(true);
    video.onerror = () => done(false);

    try {
      const clamped = Math.max(0, Math.min(Math.max(0, (video.duration || targetTime) - 0.05), targetTime));
      if (Math.abs(video.currentTime - clamped) < 0.04 && video.readyState >= 2) {
        done(true);
        return;
      }
      video.currentTime = clamped;
    } catch {
      done(false);
    }
  });
}

function loadVideoMetadata(video: HTMLVideoElement, src: string, timeoutMs = 4500): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.onloadeddata = null;
      video.onloadedmetadata = null;
      video.onerror = null;
      resolve(ok);
    };

    const timer = window.setTimeout(() => done(false), timeoutMs);
    video.onloadedmetadata = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0 && Number.isFinite(video.duration)) {
        done(true);
      }
    };
    video.onloadeddata = () => done(video.videoWidth > 0 && video.videoHeight > 0);
    video.onerror = () => done(false);

    if (!src.startsWith('blob:') && !src.startsWith('data:')) {
      video.crossOrigin = 'anonymous';
    }
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = src;
    video.load();
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  focalX = 0.5,
  focalY = 0.5,
  zoom = 1
) {
  if (srcW <= 0 || srcH <= 0) return;
  const baseScale = Math.max(dstW / srcW, dstH / srcH) * zoom;
  const drawW = srcW * baseScale;
  const drawH = srcH * baseScale;
  const dx = (dstW - drawW) * focalX;
  const dy = (dstH - drawH) * focalY;
  ctx.drawImage(source, dx, dy, drawW, drawH);
}

/**
 * Extracts and scores candidate frames from a real video source across 15%..80% of duration,
 * strictly respecting the Adaptive Performance Profile (3 / 5 / 8 candidates, bounded concurrency).
 * Falls back gracefully to analyzing real scene crops of an existing still if video decoding/CORS is unavailable.
 */
export async function extractCandidateFrames(params: {
  videoUrl?: string;
  fallbackImageUrl?: string;
  fallbackDurationSec?: number;
  tier: PerformanceTier;
  qualityOverride?: 'Fast Preview' | 'Balanced HD' | 'Reference 4K';
  onProgress?: (completed: number, total: number) => void;
}): Promise<ExtractionResult> {
  const {
    videoUrl,
    fallbackImageUrl,
    fallbackDurationSec = 240,
    tier,
    qualityOverride,
    onProgress,
  } = params;

  const config = getAdaptiveExtractionConfig(tier, qualityOverride);

  if (typeof document === 'undefined') {
    return {
      candidates: [],
      bestIndex: -1,
      durationSec: fallbackDurationSec,
      videoWidth: 0,
      videoHeight: 0,
      config,
      extractionSource: 'still-fallback',
    };
  }

  return enqueueAdaptivePosterJob(tier, async () => {
    // 1. Primary path: Real offscreen <video> frame extraction + pixel scoring
    if (videoUrl) {
      const video = document.createElement('video');
      try {
        const loaded = await loadVideoMetadata(video, videoUrl);
        if (loaded && video.videoWidth > 0 && video.videoHeight > 0) {
          const durationSec = Number.isFinite(video.duration) && video.duration > 0
            ? video.duration
            : fallbackDurationSec;
          const timestamps = sampleCandidateTimestamps(durationSec, config.candidateCount);

          const analysisCanvas = document.createElement('canvas');
          analysisCanvas.width = config.analysisWidth;
          analysisCanvas.height = config.analysisHeight;
          const analysisCtx = analysisCanvas.getContext('2d', { willReadFrequently: true });

          const captureCanvas = document.createElement('canvas');
          captureCanvas.width = config.captureWidth;
          captureCanvas.height = config.captureHeight;
          const captureCtx = captureCanvas.getContext('2d');

          const thumbCanvas = document.createElement('canvas');
          thumbCanvas.width = 320;
          thumbCanvas.height = 180;
          const thumbCtx = thumbCanvas.getContext('2d');

          const candidates: PosterCandidateFrame[] = [];
          let pixelReadbackFailed = false;

          for (let i = 0; i < timestamps.length; i += 1) {
            const ts = timestamps[i];
            const seekOk = await seekVideoTo(video, ts);
            if (!seekOk) {
              onProgress?.(i + 1, timestamps.length);
              await yieldToUi();
              continue;
            }

            if (analysisCtx && captureCtx && thumbCtx) {
              try {
                drawCover(
                  analysisCtx,
                  video,
                  video.videoWidth,
                  video.videoHeight,
                  config.analysisWidth,
                  config.analysisHeight
                );
                const imgData = analysisCtx.getImageData(
                  0,
                  0,
                  config.analysisWidth,
                  config.analysisHeight
                );
                const score = scoreFramePixels(
                  imgData.data,
                  config.analysisWidth,
                  config.analysisHeight
                );

                drawCover(
                  captureCtx,
                  video,
                  video.videoWidth,
                  video.videoHeight,
                  config.captureWidth,
                  config.captureHeight
                );
                drawCover(
                  thumbCtx,
                  video,
                  video.videoWidth,
                  video.videoHeight,
                  thumbCanvas.width,
                  thumbCanvas.height
                );

                const fullFrameDataUrl = captureCanvas.toDataURL('image/jpeg', 0.9);
                const thumbnailDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.72);

                candidates.push({
                  id: `frame-${i}-${Math.round(ts * 10)}`,
                  timestampSec: ts,
                  width: video.videoWidth,
                  height: video.videoHeight,
                  thumbnailDataUrl,
                  fullFrameDataUrl,
                  score,
                });
              } catch {
                // Tainted canvas (e.g., CORS restriction on remote stream)
                pixelReadbackFailed = true;
                break;
              }
            }

            onProgress?.(i + 1, timestamps.length);
            await yieldToUi();
          }

          if (!pixelReadbackFailed && candidates.length > 0) {
            const bestIndex = pickBestCandidateIndex(candidates);
            return {
              candidates,
              bestIndex,
              durationSec: Math.round(durationSec),
              videoWidth: video.videoWidth,
              videoHeight: video.videoHeight,
              config,
              extractionSource: 'video-frames' as const,
            };
          }
        }
      } finally {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
    }

    // 2. Fallback path: If video stream is unavailable offline or expired across browser reload,
    // extract scored cinematic framing candidates from the item's existing real still artwork.
    if (fallbackImageUrl) {
      try {
        const img = await loadImageElement(fallbackImageUrl);
        const timestamps = sampleCandidateTimestamps(
          Math.max(120, fallbackDurationSec),
          config.candidateCount
        );
        const focalPresets: Array<{ fx: number; fy: number; zoom: number }> = [
          { fx: 0.5, fy: 0.45, zoom: 1.0 },
          { fx: 0.65, fy: 0.3, zoom: 1.12 },
          { fx: 0.35, fy: 0.55, zoom: 1.15 },
          { fx: 0.55, fy: 0.25, zoom: 1.2 },
          { fx: 0.42, fy: 0.4, zoom: 1.08 },
          { fx: 0.72, fy: 0.42, zoom: 1.18 },
          { fx: 0.28, fy: 0.32, zoom: 1.14 },
          { fx: 0.5, fy: 0.62, zoom: 1.1 },
        ];

        const analysisCanvas = document.createElement('canvas');
        analysisCanvas.width = config.analysisWidth;
        analysisCanvas.height = config.analysisHeight;
        const analysisCtx = analysisCanvas.getContext('2d', { willReadFrequently: true });

        const captureCanvas = document.createElement('canvas');
        captureCanvas.width = config.captureWidth;
        captureCanvas.height = config.captureHeight;
        const captureCtx = captureCanvas.getContext('2d');

        const thumbCanvas = document.createElement('canvas');
        thumbCanvas.width = 320;
        thumbCanvas.height = 180;
        const thumbCtx = thumbCanvas.getContext('2d');

        const candidates: PosterCandidateFrame[] = [];
        for (let i = 0; i < timestamps.length; i += 1) {
          const preset = focalPresets[i % focalPresets.length];
          if (analysisCtx && captureCtx && thumbCtx) {
            drawCover(
              analysisCtx,
              img,
              img.naturalWidth,
              img.naturalHeight,
              config.analysisWidth,
              config.analysisHeight,
              preset.fx,
              preset.fy,
              preset.zoom
            );
            const imgData = analysisCtx.getImageData(
              0,
              0,
              config.analysisWidth,
              config.analysisHeight
            );
            const score = scoreFramePixels(
              imgData.data,
              config.analysisWidth,
              config.analysisHeight
            );

            drawCover(
              captureCtx,
              img,
              img.naturalWidth,
              img.naturalHeight,
              config.captureWidth,
              config.captureHeight,
              preset.fx,
              preset.fy,
              preset.zoom
            );
            drawCover(
              thumbCtx,
              img,
              img.naturalWidth,
              img.naturalHeight,
              thumbCanvas.width,
              thumbCanvas.height,
              preset.fx,
              preset.fy,
              preset.zoom
            );

            candidates.push({
              id: `still-${i}-${Math.round(timestamps[i])}`,
              timestampSec: timestamps[i],
              width: img.naturalWidth,
              height: img.naturalHeight,
              thumbnailDataUrl: thumbCanvas.toDataURL('image/jpeg', 0.72),
              fullFrameDataUrl: captureCanvas.toDataURL('image/jpeg', 0.9),
              score,
            });
          }
          onProgress?.(i + 1, timestamps.length);
          await yieldToUi();
        }

        return {
          candidates,
          bestIndex: pickBestCandidateIndex(candidates),
          durationSec: Math.max(120, fallbackDurationSec),
          videoWidth: img.naturalWidth,
          videoHeight: img.naturalHeight,
          config,
          extractionSource: 'still-fallback' as const,
        };
      } catch {
        // Unable to load fallback still
      }
    }

    return {
      candidates: [],
      bestIndex: -1,
      durationSec: fallbackDurationSec,
      videoWidth: 0,
      videoHeight: 0,
      config,
      extractionSource: 'still-fallback' as const,
    };
  });
}

/**
 * Captures a single real frame from a live <video> element at its current timestamp
 * (used by the interactive Poster Studio scrubber).
 */
export function captureFrameFromVideoElement(
  video: HTMLVideoElement,
  tier: PerformanceTier
): PosterCandidateFrame | null {
  if (typeof document === 'undefined' || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  const config = getAdaptiveExtractionConfig(tier);
  const analysisCanvas = document.createElement('canvas');
  analysisCanvas.width = config.analysisWidth;
  analysisCanvas.height = config.analysisHeight;
  const analysisCtx = analysisCanvas.getContext('2d', { willReadFrequently: true });

  const captureCanvas = document.createElement('canvas');
  captureCanvas.width = config.captureWidth;
  captureCanvas.height = config.captureHeight;
  const captureCtx = captureCanvas.getContext('2d');

  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = 320;
  thumbCanvas.height = 180;
  const thumbCtx = thumbCanvas.getContext('2d');

  if (!analysisCtx || !captureCtx || !thumbCtx) return null;

  try {
    drawCover(
      analysisCtx,
      video,
      video.videoWidth,
      video.videoHeight,
      config.analysisWidth,
      config.analysisHeight
    );
    const imgData = analysisCtx.getImageData(0, 0, config.analysisWidth, config.analysisHeight);
    const score = scoreFramePixels(imgData.data, config.analysisWidth, config.analysisHeight);

    drawCover(
      captureCtx,
      video,
      video.videoWidth,
      video.videoHeight,
      config.captureWidth,
      config.captureHeight
    );
    drawCover(
      thumbCtx,
      video,
      video.videoWidth,
      video.videoHeight,
      thumbCanvas.width,
      thumbCanvas.height
    );

    const ts = Number((video.currentTime || 0).toFixed(2));
    return {
      id: `custom-${Date.now()}-${Math.round(ts * 10)}`,
      timestampSec: ts,
      width: video.videoWidth,
      height: video.videoHeight,
      thumbnailDataUrl: thumbCanvas.toDataURL('image/jpeg', 0.74),
      fullFrameDataUrl: captureCanvas.toDataURL('image/jpeg', 0.92),
      score,
      isCustomCapture: true,
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 5-Style Cinematic Poster Composer
// ---------------------------------------------------------------------------

function wrapTitleLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['UNTITLED'];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        const rest = [current, ...words.slice(i + 1)].join(' ');
        lines.push(rest);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines;
}

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  letterSpacing: number,
  align: 'left' | 'center'
) {
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) + Math.max(0, chars.length - 1) * letterSpacing;

  let cursorX = align === 'center' ? x - totalWidth / 2 : x;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, cursorX, y);
    cursorX += widths[idx] + letterSpacing;
  });
  ctx.textAlign = prevAlign;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function renderPosterOntoCanvas(
  canvas: HTMLCanvasElement,
  sourceImage: HTMLImageElement,
  meta: PosterCompositionMeta
) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { title, year, genres = [], style, includeTypography = true } = meta;
  const cleanGenre = genres.filter((g) => g.toLowerCase() !== 'local library').slice(0, 2).join(' · ') || genres[0] || '';
  const metaLine = [year ? String(year) : '', cleanGenre].filter(Boolean).join('  •  ');
  const scale = w / 960;

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // 1. Draw the actual movie frame with style-calibrated optical filter
  switch (style) {
    case 'original-cinematic':
      ctx.filter = 'contrast(1.07) saturate(1.12) brightness(1.01)';
      break;
    case 'dark-premium':
      ctx.filter = 'contrast(1.12) saturate(1.04) brightness(0.92)';
      break;
    case 'minimal-poster':
      ctx.filter = 'contrast(1.05) saturate(0.88) brightness(0.96)';
      break;
    case 'dramatic-contrast':
      ctx.filter = 'contrast(1.32) saturate(0.84) brightness(0.92)';
      break;
    case 'artistic-cinematic':
      ctx.filter = 'contrast(1.18) saturate(0.72) brightness(0.93)';
      break;
  }

  drawCover(ctx, sourceImage, sourceImage.naturalWidth || w, sourceImage.naturalHeight || h, w, h);
  ctx.filter = 'none';

  // 2. Apply style-specific cinematic color grading & atmospheric vignettes
  if (style === 'original-cinematic') {
    // Subtle warm highlights + deep teal shadows
    const tealGrad = ctx.createLinearGradient(0, h, w, 0);
    tealGrad.addColorStop(0, 'rgba(6, 48, 66, 0.34)');
    tealGrad.addColorStop(0.55, 'rgba(14, 34, 48, 0.08)');
    tealGrad.addColorStop(1, 'rgba(245, 166, 72, 0.16)');
    ctx.fillStyle = tealGrad;
    ctx.fillRect(0, 0, w, h);

    // Soft bottom vignette
    const botVig = ctx.createLinearGradient(0, h * 0.36, 0, h);
    botVig.addColorStop(0, 'rgba(5, 5, 9, 0)');
    botVig.addColorStop(0.58, 'rgba(5, 8, 15, 0.42)');
    botVig.addColorStop(1, 'rgba(4, 6, 12, 0.90)');
    ctx.fillStyle = botVig;
    ctx.fillRect(0, 0, w, h);
  } else if (style === 'dark-premium') {
    // Deep obsidian vignette + NovaPlayer subtle purple rim gradient
    const radial = ctx.createRadialGradient(w * 0.5, h * 0.42, w * 0.12, w * 0.5, h * 0.5, w * 0.72);
    radial.addColorStop(0, 'rgba(5, 5, 9, 0.04)');
    radial.addColorStop(0.68, 'rgba(5, 5, 12, 0.48)');
    radial.addColorStop(1, 'rgba(5, 5, 9, 0.88)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, w, h);

    const purpleRim = ctx.createLinearGradient(0, h, w * 0.9, 0);
    purpleRim.addColorStop(0, 'rgba(104, 27, 255, 0.34)');
    purpleRim.addColorStop(0.35, 'rgba(104, 27, 255, 0.06)');
    purpleRim.addColorStop(0.78, 'rgba(150, 60, 255, 0.04)');
    purpleRim.addColorStop(1, 'rgba(150, 60, 255, 0.24)');
    ctx.fillStyle = purpleRim;
    ctx.fillRect(0, 0, w, h);

    const bottomFade = ctx.createLinearGradient(0, h * 0.42, 0, h);
    bottomFade.addColorStop(0, 'rgba(5, 5, 9, 0)');
    bottomFade.addColorStop(0.6, 'rgba(5, 5, 9, 0.55)');
    bottomFade.addColorStop(1, 'rgba(5, 5, 9, 0.94)');
    ctx.fillStyle = bottomFade;
    ctx.fillRect(0, 0, w, h);
  } else if (style === 'minimal-poster') {
    // Clean gallery framing with calm bottom dark feathering
    const calmGrad = ctx.createLinearGradient(0, h * 0.48, 0, h);
    calmGrad.addColorStop(0, 'rgba(8, 8, 12, 0)');
    calmGrad.addColorStop(0.62, 'rgba(8, 8, 12, 0.46)');
    calmGrad.addColorStop(1, 'rgba(6, 6, 10, 0.88)');
    ctx.fillStyle = calmGrad;
    ctx.fillRect(0, 0, w, h);

    // Minimalist hairline frame
    const inset = Math.round(18 * scale);
    ctx.strokeStyle = 'rgba(245, 245, 250, 0.24)';
    ctx.lineWidth = Math.max(1, 1.25 * scale);
    ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  } else if (style === 'dramatic-contrast') {
    // Deep theatrical top + bottom shadows + subtle amber edge flare
    const topDark = ctx.createLinearGradient(0, 0, 0, h * 0.35);
    topDark.addColorStop(0, 'rgba(3, 3, 6, 0.72)');
    topDark.addColorStop(1, 'rgba(3, 3, 6, 0)');
    ctx.fillStyle = topDark;
    ctx.fillRect(0, 0, w, h * 0.35);

    const botDark = ctx.createLinearGradient(0, h * 0.34, 0, h);
    botDark.addColorStop(0, 'rgba(3, 3, 6, 0)');
    botDark.addColorStop(0.55, 'rgba(4, 4, 8, 0.62)');
    botDark.addColorStop(1, 'rgba(2, 2, 5, 0.96)');
    ctx.fillStyle = botDark;
    ctx.fillRect(0, 0, w, h);

    const warmFlare = ctx.createRadialGradient(w * 0.84, h * 0.18, 0, w * 0.84, h * 0.18, w * 0.45);
    warmFlare.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
    warmFlare.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = warmFlare;
    ctx.fillRect(0, 0, w, h);
  } else if (style === 'artistic-cinematic') {
    // Duotone-tinted dark atmosphere: deep violet shadows + subtle rose/amber highlights
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const duoMul = ctx.createLinearGradient(0, 0, w, h);
    duoMul.addColorStop(0, 'rgba(126, 98, 220, 0.82)');
    duoMul.addColorStop(0.5, 'rgba(180, 145, 235, 0.9)');
    duoMul.addColorStop(1, 'rgba(232, 168, 130, 0.84)');
    ctx.fillStyle = duoMul;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    const artShade = ctx.createLinearGradient(0, h * 0.3, 0, h);
    artShade.addColorStop(0, 'rgba(12, 8, 26, 0.12)');
    artShade.addColorStop(0.6, 'rgba(11, 8, 24, 0.56)');
    artShade.addColorStop(1, 'rgba(8, 6, 18, 0.94)');
    ctx.fillStyle = artShade;
    ctx.fillRect(0, 0, w, h);
  }

  // 3. Typography & Metadata Overlay (Title, Release Year, Genre)
  if (includeTypography) {
    const padX = Math.round(44 * scale);
    const padBottom = Math.round(38 * scale);

    if (style === 'minimal-poster') {
      // Centered wide letter-spaced uppercase title + year/genre
      ctx.textBaseline = 'alphabetic';
      const upperTitle = title.toUpperCase().slice(0, 34);
      const fontSize = Math.round((upperTitle.length > 20 ? 30 : 38) * scale);
      ctx.font = `500 ${fontSize}px "Plus Jakarta Sans", "Inter", system-ui, sans-serif`;
      ctx.fillStyle = '#F5F5FA';
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = 16 * scale;
      drawSpacedText(ctx, upperTitle, w / 2, h - padBottom - Math.round(28 * scale), 6.5 * scale, 'center');
      ctx.shadowBlur = 0;

      if (metaLine) {
        ctx.font = `500 ${Math.round(13 * scale)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = 'rgba(220, 220, 235, 0.82)';
        drawSpacedText(ctx, metaLine.toUpperCase(), w / 2, h - padBottom + Math.round(2 * scale), 3.2 * scale, 'center');
      }
    } else if (style === 'dramatic-contrast') {
      // Bold theatrical uppercase poster lockup with amber hairline
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      const fontSize = Math.round((title.length > 20 ? 44 : 56) * scale);
      ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", "Inter", system-ui, sans-serif`;
      const lines = wrapTitleLines(ctx, title.toUpperCase(), w - padX * 2, 2);
      const lineHeight = fontSize * 1.06;

      // Amber accent rule above title
      const topY = h - padBottom - Math.round(26 * scale) - lines.length * lineHeight;
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(padX, topY - Math.round(12 * scale), Math.round(52 * scale), Math.max(2, Math.round(3 * scale)));

      const titleGrad = ctx.createLinearGradient(0, topY, 0, h - padBottom);
      titleGrad.addColorStop(0, '#FFFFFF');
      titleGrad.addColorStop(1, '#D8D8E6');
      ctx.fillStyle = titleGrad;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 22 * scale;
      ctx.shadowOffsetY = 4 * scale;

      lines.forEach((line, idx) => {
        ctx.fillText(line, padX, topY + (idx + 1) * lineHeight - Math.round(6 * scale));
      });
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      if (metaLine) {
        ctx.font = `600 ${Math.round(14 * scale)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = '#FCD34D';
        ctx.fillText(metaLine.toUpperCase(), padX, h - padBottom + Math.round(4 * scale));
      }
    } else if (style === 'artistic-cinematic') {
      // Refined frosted metadata badge at top-left + atmospheric title at bottom-left
      if (metaLine) {
        ctx.font = `600 ${Math.round(13 * scale)}px "JetBrains Mono", monospace`;
        const badgeText = metaLine.toUpperCase();
        const textW = ctx.measureText(badgeText).width;
        const bx = padX;
        const by = Math.round(32 * scale);
        const bw = textW + Math.round(26 * scale);
        const bh = Math.round(30 * scale);

        drawRoundedRectPath(ctx, bx, by, bw, bh, Math.round(8 * scale));
        ctx.fillStyle = 'rgba(13, 10, 28, 0.68)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
        ctx.lineWidth = Math.max(1, 1.2 * scale);
        ctx.stroke();

        ctx.fillStyle = '#F3E8FF';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, bx + Math.round(13 * scale), by + bh / 2 + 1);
      }

      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      const fontSize = Math.round((title.length > 22 ? 40 : 48) * scale);
      ctx.font = `700 ${fontSize}px Georgia, "Plus Jakarta Sans", serif`;
      const lines = wrapTitleLines(ctx, title, w - padX * 2, 2);
      const lineHeight = fontSize * 1.12;
      const startY = h - padBottom - (lines.length - 1) * lineHeight;

      ctx.fillStyle = '#FAF5FF';
      ctx.shadowColor = 'rgba(20, 8, 46, 0.9)';
      ctx.shadowBlur = 18 * scale;
      lines.forEach((line, idx) => {
        ctx.fillText(line, padX, startY + idx * lineHeight);
      });
      ctx.shadowBlur = 0;
    } else if (style === 'dark-premium') {
      // Bold modern title + vertical purple NovaPlayer light bar + clean metadata
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      const fontSize = Math.round((title.length > 22 ? 40 : 50) * scale);
      ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", "Inter", system-ui, sans-serif`;
      const lines = wrapTitleLines(ctx, title, w - padX * 2 - Math.round(18 * scale), 2);
      const lineHeight = fontSize * 1.08;
      const blockBottom = h - padBottom - Math.round(24 * scale);
      const blockTop = blockBottom - lines.length * lineHeight + Math.round(10 * scale);

      // Glowing vertical accent bar
      const barGrad = ctx.createLinearGradient(0, blockTop, 0, h - padBottom + Math.round(6 * scale));
      barGrad.addColorStop(0, '#C084FC');
      barGrad.addColorStop(1, '#681BFF');
      ctx.fillStyle = barGrad;
      drawRoundedRectPath(
        ctx,
        padX,
        blockTop,
        Math.max(3, Math.round(5 * scale)),
        h - padBottom + Math.round(6 * scale) - blockTop,
        3 * scale
      );
      ctx.fill();

      const textX = padX + Math.round(18 * scale);
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.88)';
      ctx.shadowBlur = 20 * scale;
      lines.forEach((line, idx) => {
        ctx.fillText(line, textX, blockTop + (idx + 1) * lineHeight - Math.round(8 * scale));
      });
      ctx.shadowBlur = 0;

      if (metaLine) {
        ctx.font = `500 ${Math.round(14 * scale)}px "Inter", system-ui, sans-serif`;
        ctx.fillStyle = '#D8B4FE';
        ctx.fillText(metaLine, textX, h - padBottom + Math.round(4 * scale));
      }
    } else {
      // original-cinematic: crisp editorial title + clean year/genre
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      const fontSize = Math.round((title.length > 22 ? 38 : 46) * scale);
      ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "Inter", system-ui, sans-serif`;
      const lines = wrapTitleLines(ctx, title, w - padX * 2, 2);
      const lineHeight = fontSize * 1.1;
      const startY = h - padBottom - Math.round(26 * scale) - (lines.length - 1) * lineHeight;

      ctx.fillStyle = '#F8FAFC';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.82)';
      ctx.shadowBlur = 16 * scale;
      lines.forEach((line, idx) => {
        ctx.fillText(line, padX, startY + idx * lineHeight);
      });
      ctx.shadowBlur = 0;

      if (metaLine) {
        ctx.font = `500 ${Math.round(14 * scale)}px "Inter", system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(226, 232, 240, 0.86)';
        ctx.fillText(metaLine, padX, h - padBottom + Math.round(2 * scale));
      }
    }
  }

  ctx.restore();
}

function canvasToCompressedBlob(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<{ blob: Blob; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const tryJpeg = () => {
      canvas.toBlob(
        (jpegBlob) => {
          if (jpegBlob) {
            resolve({ blob: jpegBlob, mimeType: 'image/jpeg' });
          } else {
            reject(new Error('Canvas blob encoding failed'));
          }
        },
        'image/jpeg',
        quality
      );
    };

    canvas.toBlob(
      (webpBlob) => {
        if (webpBlob && webpBlob.type === 'image/webp' && webpBlob.size > 0) {
          resolve({ blob: webpBlob, mimeType: 'image/webp' });
        } else {
          tryJpeg();
        }
      },
      'image/webp',
      quality
    );
  });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read blob as data URL'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Renders the chosen real frame onto a poster canvas in one of the 5 Cinematic Poster Styles
 * and encodes a compressed WebP (or JPEG fallback) Blob ready for IndexedDB caching.
 */
export async function composeCinematicPoster(params: {
  sourceImageUrl: string;
  meta: PosterCompositionMeta;
  tier: PerformanceTier;
  qualityOverride?: 'Fast Preview' | 'Balanced HD' | 'Reference 4K';
}): Promise<ComposedPosterResult> {
  const { sourceImageUrl, meta, tier, qualityOverride } = params;
  const config = getAdaptiveExtractionConfig(tier, qualityOverride);

  const img = await loadImageElement(sourceImageUrl);
  const canvas = document.createElement('canvas');
  canvas.width = config.outputWidth;
  canvas.height = config.outputHeight;

  renderPosterOntoCanvas(canvas, img, meta);

  const { blob, mimeType } = await canvasToCompressedBlob(canvas, config.compressionQuality);
  const dataUrl = await blobToDataUrl(blob);

  return {
    blob,
    dataUrl,
    mimeType,
    byteSize: blob.size,
    width: canvas.width,
    height: canvas.height,
    style: meta.style,
  };
}

/**
 * End-to-end automated pipeline used when importing a local video file without artwork:
 * extracts candidate frames across 15%-80%, scores them, selects the best non-rejected scene,
 * and composes the final compressed WebP/JPEG poster in the user's default Poster Style.
 */
export async function generateSmartPosterForVideo(params: {
  videoUrl: string;
  title: string;
  year?: number;
  genres?: string[];
  style: PosterStyleId;
  tier: PerformanceTier;
  qualityOverride?: 'Fast Preview' | 'Balanced HD' | 'Reference 4K';
}): Promise<{
  poster?: ComposedPosterResult;
  extraction: ExtractionResult;
}> {
  const extraction = await extractCandidateFrames({
    videoUrl: params.videoUrl,
    tier: params.tier,
    qualityOverride: params.qualityOverride,
  });

  if (extraction.bestIndex < 0 || !extraction.candidates[extraction.bestIndex]) {
    return { extraction };
  }

  const bestFrame = extraction.candidates[extraction.bestIndex];
  const poster = await composeCinematicPoster({
    sourceImageUrl: bestFrame.fullFrameDataUrl,
    meta: {
      title: params.title,
      year: params.year,
      genres: params.genres,
      style: params.style,
      includeTypography: true,
    },
    tier: params.tier,
    qualityOverride: params.qualityOverride,
  });

  return { poster, extraction };
}
