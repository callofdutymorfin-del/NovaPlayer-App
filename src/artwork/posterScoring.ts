import {
  PerformanceTier,
  PosterFrameScore,
  PosterStyleId,
} from '../types/media';

export interface AdaptiveExtractionConfig {
  tier: PerformanceTier;
  candidateCount: number;
  captureWidth: number;
  captureHeight: number;
  analysisWidth: number;
  analysisHeight: number;
  outputWidth: number;
  outputHeight: number;
  maxConcurrentJobs: number;
  compressionQuality: number;
  summaryLabel: string;
}

export interface PosterStyleDefinition {
  id: PosterStyleId;
  name: string;
  shortLabel: string;
  tagline: string;
  accentColor: string;
}

export const POSTER_STYLES: PosterStyleDefinition[] = [
  {
    id: 'original-cinematic',
    name: 'Original Cinematic',
    shortLabel: 'Original',
    tagline: 'Warm/teal subtle grading, soft bottom vignette, crisp title',
    accentColor: '#38BDF8',
  },
  {
    id: 'dark-premium',
    name: 'Dark Premium',
    shortLabel: 'Dark Premium',
    tagline: 'Deep obsidian vignette, subtle purple rim gradient, bold modern title',
    accentColor: '#963CFF',
  },
  {
    id: 'minimal-poster',
    name: 'Minimal Poster',
    shortLabel: 'Minimal',
    tagline: 'Clean framing, wide letter-spaced typography, release year',
    accentColor: '#E2E8F0',
  },
  {
    id: 'dramatic-contrast',
    name: 'Dramatic Contrast',
    shortLabel: 'Dramatic',
    tagline: 'High micro-contrast, deep shadows, dramatic movie-poster typography',
    accentColor: '#F59E0B',
  },
  {
    id: 'artistic-cinematic',
    name: 'Artistic Cinematic',
    shortLabel: 'Artistic',
    tagline: 'Duotone-tinted dark atmosphere with refined metadata badge',
    accentColor: '#C084FC',
  },
];

export const VALID_POSTER_STYLE_IDS: PosterStyleId[] = POSTER_STYLES.map((s) => s.id);

export function normalizePosterStyle(raw: unknown): PosterStyleId {
  if (typeof raw === 'string' && VALID_POSTER_STYLE_IDS.includes(raw as PosterStyleId)) {
    return raw as PosterStyleId;
  }
  if (typeof raw === 'string') {
    const lower = raw.toLowerCase();
    if (lower.includes('minimal')) return 'minimal-poster';
    if (lower.includes('theatrical') || lower.includes('dramatic')) return 'dramatic-contrast';
    if (lower.includes('dark') || lower.includes('premium')) return 'dark-premium';
    if (lower.includes('artistic') || lower.includes('duotone')) return 'artistic-cinematic';
  }
  return 'dark-premium';
}

/**
 * Returns the extraction budget strictly obeying the Adaptive Performance Profile:
 * - LOW_END: 3 candidate frames at lower resolution, 1 job at a time
 * - BALANCED: 5 candidate frames
 * - HIGH_PERFORMANCE: 8 candidate frames at high resolution
 */
export function getAdaptiveExtractionConfig(
  tier: PerformanceTier,
  qualityOverride?: 'Fast Preview' | 'Balanced HD' | 'Reference 4K'
): AdaptiveExtractionConfig {
  const qualityBoost =
    qualityOverride === 'Reference 4K' ? 1.15 : qualityOverride === 'Fast Preview' ? 0.85 : 1;

  if (tier === 'LOW_END') {
    return {
      tier,
      candidateCount: 3,
      captureWidth: 480,
      captureHeight: 270,
      analysisWidth: 80,
      analysisHeight: 45,
      outputWidth: 640,
      outputHeight: 360,
      maxConcurrentJobs: 1,
      compressionQuality: 0.78,
      summaryLabel: 'Low-End · 3 frames · 1 job at a time',
    };
  }

  if (tier === 'HIGH_PERFORMANCE') {
    const outW = Math.round(1280 * Math.min(1.25, qualityBoost));
    const outH = Math.round((outW * 9) / 16);
    return {
      tier,
      candidateCount: 8,
      captureWidth: 1280,
      captureHeight: 720,
      analysisWidth: 128,
      analysisHeight: 72,
      outputWidth: outW,
      outputHeight: outH,
      maxConcurrentJobs: 3,
      compressionQuality: 0.88,
      summaryLabel: 'High Performance · 8 HD frames',
    };
  }

  // BALANCED
  const outW = Math.round(960 * Math.min(1.15, qualityBoost));
  const outH = Math.round((outW * 9) / 16);
  return {
    tier: 'BALANCED',
    candidateCount: 5,
    captureWidth: 854,
    captureHeight: 480,
    analysisWidth: 96,
    analysisHeight: 54,
    outputWidth: outW,
    outputHeight: outH,
    maxConcurrentJobs: 2,
    compressionQuality: 0.84,
    summaryLabel: 'Balanced · 5 frames',
  };
}

/**
 * Computes evenly spaced candidate timestamps across 15% to 80% of video duration
 * (always skipping opening logos/intros and end credits).
 */
export function sampleCandidateTimestamps(durationSec: number, count: number): number[] {
  const safeCount = Math.max(1, Math.min(12, Math.floor(count)));
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return [];
  }

  if (durationSec < 2) {
    // Very short clip: sample safely within [15%, 80%]
    const start = durationSec * 0.15;
    const end = durationSec * 0.8;
    if (safeCount === 1) return [Number(((start + end) / 2).toFixed(2))];
    const step = (end - start) / (safeCount - 1);
    return Array.from({ length: safeCount }, (_, i) => Number((start + step * i).toFixed(2)));
  }

  const startSec = durationSec * 0.15;
  const endSec = durationSec * 0.8;
  if (safeCount === 1) {
    return [Number(((startSec + endSec) / 2).toFixed(2))];
  }

  const step = (endSec - startSec) / (safeCount - 1);
  return Array.from({ length: safeCount }, (_, i) => Number((startSec + step * i).toFixed(2)));
}

/**
 * Pure pixel buffer analyzer (operates on standard RGBA Uint8ClampedArray / Uint8Array).
 * Rejects black screens, overly dark frames, washed-out blank frames, and flat single-color frames.
 * Scores valid frames on:
 *  - Brightness balance (peaks in rich cinematic luminance 0.28..0.62)
 *  - Contrast variance (luminance standard deviation)
 *  - Color richness (mean chroma/saturation & hue spread)
 *  - Edge sharpness (3x3 Sobel + Laplacian gradient magnitude approximation)
 */
export function scoreFramePixels(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number
): PosterFrameScore {
  const pixelCount = Math.floor(width * height);
  if (pixelCount <= 0 || rgba.length < pixelCount * 4) {
    return {
      brightness: 0,
      brightnessBalance: 0,
      contrastVariance: 0,
      colorRichness: 0,
      edgeSharpness: 0,
      compositeScore: 0,
      isRejected: true,
      rejectionReason: 'black-screen',
    };
  }

  const luma = new Float32Array(pixelCount);
  let sumLuma = 0;
  let sumSqLuma = 0;
  let darkPixels = 0;
  let brightPixels = 0;
  let sumSat = 0;
  let sumChroma = 0;

  for (let i = 0; i < pixelCount; i += 1) {
    const offset = i * 4;
    const r = rgba[offset] / 255;
    const g = rgba[offset + 1] / 255;
    const b = rgba[offset + 2] / 255;

    // Rec. 709 perceived luminance
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    luma[i] = y;
    sumLuma += y;
    sumSqLuma += y * y;

    if (y < 0.06) darkPixels += 1;
    if (y > 0.92) brightPixels += 1;

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const chroma = maxC - minC;
    sumChroma += chroma;
    sumSat += maxC > 0.02 ? chroma / maxC : 0;
  }

  const meanLuma = sumLuma / pixelCount;
  const variance = Math.max(0, sumSqLuma / pixelCount - meanLuma * meanLuma);
  const stdDev = Math.sqrt(variance);
  const darkRatio = darkPixels / pixelCount;
  const brightRatio = brightPixels / pixelCount;
  const meanSat = sumSat / pixelCount;
  const meanChroma = sumChroma / pixelCount;

  // Edge sharpness via Sobel + Laplacian approximation on interior pixels
  let edgeAccum = 0;
  let interiorCount = 0;
  if (width >= 3 && height >= 3) {
    for (let y = 1; y < height - 1; y += 1) {
      const row = y * width;
      const prevRow = (y - 1) * width;
      const nextRow = (y + 1) * width;
      for (let x = 1; x < width - 1; x += 1) {
        const tl = luma[prevRow + x - 1];
        const tc = luma[prevRow + x];
        const tr = luma[prevRow + x + 1];
        const ml = luma[row + x - 1];
        const mc = luma[row + x];
        const mr = luma[row + x + 1];
        const bl = luma[nextRow + x - 1];
        const bc = luma[nextRow + x];
        const br = luma[nextRow + x + 1];

        const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        const sobel = Math.sqrt(gx * gx + gy * gy) * 0.25;
        const laplacian = Math.abs(4 * mc - tc - bc - ml - mr);

        edgeAccum += sobel * 0.65 + laplacian * 0.35;
        interiorCount += 1;
      }
    }
  }
  const meanEdge = interiorCount > 0 ? edgeAccum / interiorCount : 0;

  // Rejection gates
  let rejectionReason: PosterFrameScore['rejectionReason'];
  if (meanLuma < 0.045 || darkRatio > 0.9) {
    rejectionReason = 'black-screen';
  } else if (meanLuma < 0.11 && stdDev < 0.09) {
    rejectionReason = 'too-dark';
  } else if (meanLuma > 0.88 || (brightRatio > 0.82 && stdDev < 0.12)) {
    rejectionReason = 'washed-out';
  } else if (stdDev < 0.032 && meanEdge < 0.015) {
    rejectionReason = 'flat-blank';
  }

  // Sub-scores mapped cleanly to 0..100
  // Ideal cinematic brightness centers around 0.42 (rich midtones with dark shadows & highlights)
  const idealLuma = 0.42;
  const lumaDist = Math.abs(meanLuma - idealLuma);
  const brightnessBalance = Math.max(0, Math.min(100, Math.round((1 - lumaDist / 0.44) * 100)));

  // Good cinematic scenes typically have stdDev between 0.16 and 0.32
  const contrastVariance = Math.max(0, Math.min(100, Math.round((stdDev / 0.27) * 100)));

  // Color richness blends saturation + absolute chroma (prevents noisy dark chroma spikes)
  const colorRichness = Math.max(
    0,
    Math.min(100, Math.round((meanSat * 0.6 + meanChroma * 1.1) * 125))
  );

  // Edge sharpness typically peaks around 0.14 - 0.24 for crisp movie frames
  const edgeSharpness = Math.max(0, Math.min(100, Math.round((meanEdge / 0.18) * 100)));

  const rawComposite =
    brightnessBalance * 0.26 +
    contrastVariance * 0.3 +
    colorRichness * 0.2 +
    edgeSharpness * 0.24;

  const isRejected = Boolean(rejectionReason);
  const compositeScore = isRejected
    ? Math.min(22, Math.round(rawComposite * 0.35))
    : Math.max(1, Math.min(100, Math.round(rawComposite)));

  return {
    brightness: Number(meanLuma.toFixed(3)),
    brightnessBalance,
    contrastVariance,
    colorRichness,
    edgeSharpness,
    compositeScore,
    isRejected,
    rejectionReason,
  };
}

/**
 * Selects the highest-scoring cinematic candidate frame, always preferring non-rejected scenes.
 */
export function pickBestCandidateIndex<T extends { score: PosterFrameScore }>(
  candidates: T[]
): number {
  if (candidates.length === 0) return -1;

  let bestValidIdx = -1;
  let bestValidScore = -1;
  let bestFallbackIdx = 0;
  let bestFallbackScore = -1;

  candidates.forEach((cand, idx) => {
    if (cand.score.compositeScore > bestFallbackScore) {
      bestFallbackScore = cand.score.compositeScore;
      bestFallbackIdx = idx;
    }
    if (!cand.score.isRejected && cand.score.compositeScore > bestValidScore) {
      bestValidScore = cand.score.compositeScore;
      bestValidIdx = idx;
    }
  });

  return bestValidIdx !== -1 ? bestValidIdx : bestFallbackIdx;
}

export function formatRejectionLabel(
  reason?: PosterFrameScore['rejectionReason']
): string | null {
  switch (reason) {
    case 'black-screen':
      return 'Black Frame';
    case 'too-dark':
      return 'Too Dark';
    case 'washed-out':
      return 'Washed Out';
    case 'flat-blank':
      return 'Blank Frame';
    default:
      return null;
  }
}

export function formatTimestampMmSs(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
