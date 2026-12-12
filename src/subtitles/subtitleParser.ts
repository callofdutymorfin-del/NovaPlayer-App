import { SubtitleCue } from '../types/media';

// Covers Arabic, Persian/Farsi, Arabic Supplement, Extended-A, Presentation Forms A/B, and Hebrew
const RTL_CHAR_REGEX = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LTR_CHAR_REGEX = /[A-Za-z\u00C0-\u024F\u0400-\u04FF]/;

/**
 * Detects whether a subtitle string should be rendered in RTL direction.
 * Checks Persian/Arabic/Hebrew codepoints so mixed punctuation & numerals order naturally.
 */
export function detectRtlText(text: string): boolean {
  if (!text) return false;
  let rtlCount = 0;
  let ltrCount = 0;
  for (const ch of text) {
    if (RTL_CHAR_REGEX.test(ch)) rtlCount += 1;
    else if (LTR_CHAR_REGEX.test(ch)) ltrCount += 1;
  }
  return rtlCount > 0 && rtlCount >= ltrCount;
}

/**
 * Parses SRT (HH:MM:SS,mmm) or VTT (HH:MM:SS.mmm or MM:SS.mmm) timestamp strings into seconds.
 */
export function parseSubtitleTimestamp(raw: string): number {
  const cleaned = raw.trim().replace(',', '.');
  const parts = cleaned.split(':');
  if (parts.length < 2 || parts.length > 3) return Number.NaN;

  let hours = 0;
  let minutes = 0;
  let seconds = 0;

  if (parts.length === 3) {
    hours = Number(parts[0]);
    minutes = Number(parts[1]);
    seconds = Number(parts[2]);
  } else {
    minutes = Number(parts[0]);
    seconds = Number(parts[1]);
  }

  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || !Number.isFinite(seconds)) {
    return Number.NaN;
  }
  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * Strips basic HTML / ASS formatting tags (e.g. <i>, <font>, {\an8}) while preserving clean lines.
 */
export function cleanCueText(rawLines: string[]): string {
  return rawLines
    .map((line) =>
      line
        .replace(/\{\\[^}]+\}/g, '')
        .replace(/<\/?[^>]+(>|$)/g, '')
        .trim()
    )
    .filter(Boolean)
    .join('\n');
}

/**
 * Parses SubRip (.srt) text content into structured SubtitleCue[] with automatic RTL detection.
 */
export function parseSrt(content: string): SubtitleCue[] {
  const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];

  for (let i = 0; i < blocks.length; i += 1) {
    const lines = blocks[i]
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) continue;

    // Locate the timing line containing '-->'
    const arrowIdx = lines.findIndex((line) => line.includes('-->'));
    if (arrowIdx < 0) continue;

    const timingLine = lines[arrowIdx];
    const [startRaw, endRest] = timingLine.split('-->');
    if (!startRaw || !endRest) continue;

    const endRaw = endRest.trim().split(/\s+/)[0];
    const startSec = parseSubtitleTimestamp(startRaw);
    const endSec = parseSubtitleTimestamp(endRaw);
    if (!Number.isFinite(startSec) || !Number.isFinite(endSec) || endSec <= startSec) continue;

    const text = cleanCueText(lines.slice(arrowIdx + 1));
    if (!text) continue;

    cues.push({
      id: `srt-${cues.length + 1}`,
      startSec,
      endSec,
      text,
      isRtl: detectRtlText(text),
    });
  }

  return cues.sort((a, b) => a.startSec - b.startSec);
}

/**
 * Parses WebVTT (.vtt) text content into structured SubtitleCue[] with automatic RTL detection.
 */
export function parseVtt(content: string): SubtitleCue[] {
  const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const strippedHeader = normalized.replace(/^WEBVTT[^\n]*\n?/i, '');
  const blocks = strippedHeader.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];

  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed || trimmed.startsWith('NOTE') || trimmed.startsWith('STYLE') || trimmed.startsWith('REGION')) {
      continue;
    }
    const lines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean);
    const arrowIdx = lines.findIndex((line) => line.includes('-->'));
    if (arrowIdx < 0) continue;

    const [startRaw, endRest] = lines[arrowIdx].split('-->');
    if (!startRaw || !endRest) continue;

    const endRaw = endRest.trim().split(/\s+/)[0];
    const startSec = parseSubtitleTimestamp(startRaw);
    const endSec = parseSubtitleTimestamp(endRaw);
    if (!Number.isFinite(startSec) || !Number.isFinite(endSec) || endSec <= startSec) continue;

    const text = cleanCueText(lines.slice(arrowIdx + 1));
    if (!text) continue;

    cues.push({
      id: `vtt-${cues.length + 1}`,
      startSec,
      endSec,
      text,
      isRtl: detectRtlText(text),
    });
  }

  return cues.sort((a, b) => a.startSec - b.startSec);
}

/**
 * Auto-detects .vtt vs .srt based on header or filename and returns parsed cues.
 */
export function parseSubtitleFile(content: string, fileName = ''): SubtitleCue[] {
  const lower = fileName.toLowerCase();
  const startsVtt = content.replace(/^\uFEFF/, '').trimStart().toUpperCase().startsWith('WEBVTT');
  if (lower.endsWith('.vtt') || startsVtt) {
    return parseVtt(content);
  }
  return parseSrt(content);
}

/**
 * Finds all active cues at currentTimeSec applying subtitleDelayMs (-5000ms to +5000ms).
 * Positive delay displays subtitles later (so effective media lookup time is currentTime - delay).
 */
export function findActiveCues(
  cues: SubtitleCue[],
  currentTimeSec: number,
  delayMs = 0
): SubtitleCue[] {
  if (!cues.length || !Number.isFinite(currentTimeSec)) return [];
  const clampedDelayMs = Math.max(-5000, Math.min(5000, delayMs));
  const lookupTime = currentTimeSec - clampedDelayMs / 1000;
  return cues.filter((cue) => lookupTime >= cue.startSec && lookupTime <= cue.endSec);
}

/**
 * Reorders a queue immutably and computes the updated active track index so playback never jumps.
 */
export function reorderQueue<T>(
  items: T[],
  fromIndex: number,
  toIndex: number,
  activeIndex: number
): { nextItems: T[]; nextActiveIndex: number } {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return { nextItems: items, nextActiveIndex: activeIndex };
  }

  const nextItems = [...items];
  const [moved] = nextItems.splice(fromIndex, 1);
  nextItems.splice(toIndex, 0, moved);

  let nextActiveIndex = activeIndex;
  if (activeIndex === fromIndex) {
    nextActiveIndex = toIndex;
  } else if (fromIndex < activeIndex && toIndex >= activeIndex) {
    nextActiveIndex = activeIndex - 1;
  } else if (fromIndex > activeIndex && toIndex <= activeIndex) {
    nextActiveIndex = activeIndex + 1;
  }

  return { nextItems, nextActiveIndex };
}
