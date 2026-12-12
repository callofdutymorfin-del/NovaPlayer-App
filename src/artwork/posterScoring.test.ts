import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAdaptiveExtractionConfig,
  normalizePosterStyle,
  pickBestCandidateIndex,
  POSTER_STYLES,
  sampleCandidateTimestamps,
  scoreFramePixels,
} from './posterScoring';

function makeSolidFrame(w: number, h: number, r: number, g: number, b: number): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i += 1) {
    buf[i * 4] = r;
    buf[i * 4 + 1] = g;
    buf[i * 4 + 2] = b;
    buf[i * 4 + 3] = 255;
  }
  return buf;
}

function makeRichCinematicFrame(w: number, h: number): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const idx = (y * w + x) * 4;
      // Rich teal-and-amber scene with crisp high-contrast architectural silhouettes
      const horizon = y < h * 0.55;
      const stripe = (x + y) % 7 < 3;
      const heroGlow = Math.hypot(x - w * 0.52, y - h * 0.42) < w * 0.18;
      if (heroGlow) {
        buf[idx] = 235;
        buf[idx + 1] = 165;
        buf[idx + 2] = 68;
      } else if (horizon) {
        buf[idx] = stripe ? 32 : 76;
        buf[idx + 1] = stripe ? 88 : 148;
        buf[idx + 2] = stripe ? 132 : 186;
      } else {
        buf[idx] = stripe ? 24 : 185;
        buf[idx + 1] = stripe ? 28 : 92;
        buf[idx + 2] = stripe ? 44 : 158;
      }
      buf[idx + 3] = 255;
    }
  }
  return buf;
}

test('adaptive performance extraction config obeys tier candidate counts and concurrency', () => {
  const low = getAdaptiveExtractionConfig('LOW_END');
  const balanced = getAdaptiveExtractionConfig('BALANCED');
  const high = getAdaptiveExtractionConfig('HIGH_PERFORMANCE');

  assert.equal(low.candidateCount, 3);
  assert.equal(low.maxConcurrentJobs, 1);
  assert.ok(low.captureWidth < balanced.captureWidth);

  assert.equal(balanced.candidateCount, 5);
  assert.equal(high.candidateCount, 8);
  assert.ok(high.captureWidth > balanced.captureWidth);
});

test('candidate timestamps stay strictly within 15% to 80% of duration', () => {
  const duration = 1200; // 20 minutes
  const stamps = sampleCandidateTimestamps(duration, 5);
  assert.equal(stamps.length, 5);
  assert.equal(stamps[0], 180); // 15%
  assert.equal(stamps[stamps.length - 1], 960); // 80%
  for (let i = 1; i < stamps.length; i += 1) {
    assert.ok(stamps[i] > stamps[i - 1], 'timestamps must be strictly ascending');
  }
});

test('pixel scoring rejects black, overly dark, washed-out, and flat gray frames', () => {
  const black = scoreFramePixels(makeSolidFrame(48, 27, 4, 4, 6), 48, 27);
  assert.equal(black.isRejected, true);
  assert.equal(black.rejectionReason, 'black-screen');

  const dark = scoreFramePixels(makeSolidFrame(48, 27, 20, 22, 26), 48, 27);
  assert.equal(dark.isRejected, true);
  assert.equal(dark.rejectionReason, 'too-dark');

  const washed = scoreFramePixels(makeSolidFrame(48, 27, 245, 246, 248), 48, 27);
  assert.equal(washed.isRejected, true);
  assert.equal(washed.rejectionReason, 'washed-out');

  const flatGray = scoreFramePixels(makeSolidFrame(48, 27, 128, 128, 128), 48, 27);
  assert.equal(flatGray.isRejected, true);
  assert.equal(flatGray.rejectionReason, 'flat-blank');
});

test('pixel scoring rewards cinematic contrast, color richness, and edge sharpness', () => {
  const rich = scoreFramePixels(makeRichCinematicFrame(64, 36), 64, 36);
  const black = scoreFramePixels(makeSolidFrame(64, 36, 0, 0, 0), 64, 36);

  assert.equal(rich.isRejected, false);
  assert.ok(rich.compositeScore >= 65, `expected rich score >= 65, got ${rich.compositeScore}`);
  assert.ok(rich.contrastVariance >= 45);
  assert.ok(rich.colorRichness >= 40);
  assert.ok(rich.edgeSharpness >= 40);

  const bestIdx = pickBestCandidateIndex([
    { score: black },
    { score: rich },
    { score: scoreFramePixels(makeSolidFrame(64, 36, 250, 250, 250), 64, 36) },
  ]);
  assert.equal(bestIdx, 1);
});

test('5 poster styles are defined and legacy style labels migrate cleanly', () => {
  assert.equal(POSTER_STYLES.length, 5);
  assert.equal(normalizePosterStyle('original-cinematic'), 'original-cinematic');
  assert.equal(normalizePosterStyle('Minimalist Dark'), 'minimal-poster');
  assert.equal(normalizePosterStyle('Theatrical Key Art'), 'dramatic-contrast');
  assert.equal(normalizePosterStyle('unknown-legacy'), 'dark-premium');
});
