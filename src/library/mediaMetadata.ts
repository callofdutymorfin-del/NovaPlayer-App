import {
  ArtworkVariant,
  AudioCapabilityBadge,
  DynamicRangeBadge,
  ImportCategoryTarget,
  MediaBadge,
  MediaCategory,
  MediaItem,
  PlaybackProgressRecord,
  ResolutionTier,
  SearchFilterState,
} from '../types/media';

const AUDIO_EXTENSIONS = new Set([
  'mp3',
  'wav',
  'flac',
  'ogg',
  'm4a',
  'aac',
  'opus',
  'wma',
  'aiff',
]);

const VIDEO_EXTENSIONS = new Set([
  'mp4',
  'mkv',
  'webm',
  'mov',
  'avi',
  'flv',
  'm4v',
  'wmv',
  'ts',
  'mpg',
  'mpeg',
]);

const RELEASE_NOISE_REGEX =
  /\b(2160p|1440p|1080p|720p|480p|4k|uhd|hdr10\+?|hdr|dv|dolby\.?vision|atmos|bluray|blu-ray|bdrip|brrip|web-dl|webrip|hdrip|remux|x264|x265|h\.?264|h\.?265|hevc|av1|aac|ac3|dts-hd|dts|truehd|flac|10bit|8bit|proper|repack|extended|directors\.?cut|unrated|yify|rarbg)\b/gi;

export interface ParsedFilenameInfo {
  title: string;
  year: number;
  extension: string;
  isAudio: boolean;
  category: MediaCategory;
  seasonEpisode?: string;
  seriesName?: string;
  seasonNumber?: number;
  episodeNumber?: number;
}

export interface SeriesSeasonGroup {
  seasonNumber: number;
  episodes: MediaItem[];
}

export interface SeriesGroup {
  seriesName: string;
  posterImage?: string;
  artworkVariant?: ArtworkVariant;
  year: number;
  genres: string[];
  totalEpisodes: number;
  seasons: SeriesSeasonGroup[];
}

export function isSupportedMediaFile(fileName: string, mimeType = ''): boolean {
  if (mimeType.startsWith('video/') || mimeType.startsWith('audio/')) return true;
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  return VIDEO_EXTENSIONS.has(ext) || AUDIO_EXTENSIONS.has(ext);
}

function cleanHumanTitle(raw: string): string {
  let cleaned = raw
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
    .replace(/[._]+/g, ' ')
    .replace(RELEASE_NOISE_REGEX, ' ')
    .replace(/[-]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!cleaned) return '';
  if (cleaned === cleaned.toLowerCase() || cleaned === cleaned.toUpperCase()) {
    cleaned = cleaned.replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
  return cleaned;
}

function parseFolderSeriesHints(relativeFolderPath?: string): {
  folderSeriesName?: string;
  folderSeasonNumber?: number;
} {
  if (!relativeFolderPath) return {};
  const segments = relativeFolderPath
    .split(/[\\/]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length === 0) return {};

  // Check if any folder segment looks like "Season 1", "Season 02", or "S01"
  let folderSeasonNumber: number | undefined;
  let seasonIdx = -1;
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const m = segments[i].match(/^(?:season\s*|s)(\d{1,2})$/i);
    if (m) {
      folderSeasonNumber = Number(m[1]);
      seasonIdx = i;
      break;
    }
  }

  if (seasonIdx > 0) {
    const parentName = cleanHumanTitle(segments[seasonIdx - 1]);
    return {
      folderSeriesName: parentName || undefined,
      folderSeasonNumber,
    };
  }

  // If nested under 2+ folders (e.g. "Series/Dark/episode1.mp4"), use the leaf folder if not generic
  const lastSegment = segments[segments.length - 1];
  const genericRoots = new Set(['series', 'movies', 'videos', 'downloads', 'media', 'tv']);
  if (!genericRoots.has(lastSegment.toLowerCase())) {
    return {
      folderSeriesName: cleanHumanTitle(lastSegment) || undefined,
      folderSeasonNumber,
    };
  }

  return { folderSeasonNumber };
}

/**
 * Parses a local media filename (and optional folder path + explicit target category)
 * into clean Title, Release Year, Category, and Series/Season/Episode metadata.
 */
export function parseFilenameMetadata(
  fileName: string,
  mimeType = '',
  relativeFolderPath?: string,
  targetCategory: ImportCategoryTarget = 'auto'
): ParsedFilenameInfo {
  const parts = fileName.split('.');
  const extension = parts.length > 1 ? (parts.pop() || '').toLowerCase() : '';
  const baseName = parts.join('.') || fileName;
  const isAudio = mimeType.startsWith('audio/') || AUDIO_EXTENSIONS.has(extension);

  // Detect S01E02 or 1x04
  const seMatch = baseName.match(/\bS(\d{1,2})[\s._-]*E(\d{1,2})\b/i);
  const xMatch = !seMatch ? baseName.match(/\b(\d{1,2})x(\d{2})\b/i) : null;
  const wordMatch =
    !seMatch && !xMatch
      ? baseName.match(/\b(?:season[\s._-]*(\d{1,2})[\s._-]*)?(?:episode|ep)[\s._-]*(\d{1,3})\b/i)
      : null;

  let seasonNumber: number | undefined;
  let episodeNumber: number | undefined;
  let episodeMatchIndex: number | undefined;

  if (seMatch) {
    seasonNumber = Number(seMatch[1]);
    episodeNumber = Number(seMatch[2]);
    episodeMatchIndex = seMatch.index;
  } else if (xMatch) {
    seasonNumber = Number(xMatch[1]);
    episodeNumber = Number(xMatch[2]);
    episodeMatchIndex = xMatch.index;
  } else if (wordMatch) {
    seasonNumber = wordMatch[1] ? Number(wordMatch[1]) : undefined;
    episodeNumber = Number(wordMatch[2]);
    episodeMatchIndex = wordMatch.index;
  }

  const folderHints = parseFolderSeriesHints(relativeFolderPath);
  if (seasonNumber === undefined && folderHints.folderSeasonNumber !== undefined) {
    seasonNumber = folderHints.folderSeasonNumber;
  }

  const seasonEpisode =
    seasonNumber !== undefined && episodeNumber !== undefined
      ? `S${String(seasonNumber).padStart(2, '0')}E${String(episodeNumber).padStart(2, '0')}`
      : episodeNumber !== undefined
        ? `E${String(episodeNumber).padStart(2, '0')}`
        : undefined;

  // Find release year (prefer the LAST plausible 4-digit year 1920..2035)
  const yearMatches = Array.from(
    baseName.matchAll(/(?:^|[\s._\-([]+)((?:19[2-9]\d|20[0-3]\d))(?=$|[\s._\-)\]]+)/g)
  );
  const currentYear = new Date().getFullYear();
  let year = currentYear;
  let cutIndex = baseName.length;

  if (yearMatches.length > 0) {
    const chosen = yearMatches[yearMatches.length - 1];
    const parsedYear = Number(chosen[1]);
    if (parsedYear >= 1920 && parsedYear <= 2035) {
      year = parsedYear;
      const matchStart = chosen.index ?? 0;
      if (matchStart > 1) {
        cutIndex = matchStart;
      }
    }
  }

  if (typeof episodeMatchIndex === 'number' && episodeMatchIndex > 1) {
    cutIndex = Math.min(cutIndex, episodeMatchIndex);
  }

  let cleaned = cleanHumanTitle(baseName.slice(0, cutIndex));
  if (!cleaned) {
    cleaned = cleanHumanTitle(baseName) || 'Untitled Media';
  }

  const hasAutoSeriesSignal =
    Boolean(seasonEpisode) ||
    /\b(season|episode|ep\d+)\b/i.test(baseName) ||
    folderHints.folderSeasonNumber !== undefined;

  let category: MediaCategory = 'movie';
  if (isAudio) {
    category = 'music-video';
  } else if (targetCategory === 'movie') {
    category = 'movie';
  } else if (targetCategory === 'series') {
    category = 'series';
  } else if (hasAutoSeriesSignal) {
    category = 'series';
  } else if (/\b(concert|live|music[\s._-]*video|mv)\b/i.test(baseName)) {
    category = 'music-video';
  }

  let seriesName: string | undefined;
  if (category === 'series') {
    // Prefer extracted show title before SxxExx; if filename was just "ep01" or "01", fall back to parent show folder
    const filenameLooksGenericEpisode = /^(?:(?:ep|episode)\s*\d*|s\d+[\s._-]*e\d+|\d{1,3})$/i.test(
      cleaned
    );
    seriesName =
      !filenameLooksGenericEpisode && cleaned
        ? cleaned
        : folderHints.folderSeriesName || cleaned || 'Untitled Series';
    if (seasonNumber === undefined) {
      seasonNumber = 1;
    }
  }

  return {
    title:
      category === 'series' && seasonEpisode
        ? `${seriesName || cleaned} — ${seasonEpisode}`
        : cleaned,
    year,
    extension,
    isAudio,
    category,
    seasonEpisode,
    seriesName,
    seasonNumber: category === 'series' ? seasonNumber : undefined,
    episodeNumber: category === 'series' ? episodeNumber : undefined,
  };
}

/**
 * Groups Series items cleanly by Series Name -> Season -> Episode order
 * so episodes never clutter Movies or appear scattered.
 */
export function groupSeriesEpisodes(items: MediaItem[]): SeriesGroup[] {
  const seriesOnly = items.filter((item) => item.category === 'series');
  const bySeries = new Map<string, MediaItem[]>();

  seriesOnly.forEach((item) => {
    const inferredName =
      item.seriesName?.trim() ||
      item.title.split(/\s+[—–-]\s+S?\d/i)[0]?.trim() ||
      item.title;
    const key = inferredName.toLowerCase();
    const list = bySeries.get(key) ?? [];
    list.push({ ...item, seriesName: inferredName });
    bySeries.set(key, list);
  });

  const groups: SeriesGroup[] = [];
  bySeries.forEach((episodes) => {
    const lead = episodes[0];
    const seasonMap = new Map<number, MediaItem[]>();

    episodes.forEach((ep) => {
      const sNum = ep.seasonNumber && ep.seasonNumber > 0 ? ep.seasonNumber : 1;
      const list = seasonMap.get(sNum) ?? [];
      list.push(ep);
      seasonMap.set(sNum, list);
    });

    const seasons: SeriesSeasonGroup[] = Array.from(seasonMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([seasonNumber, eps]) => ({
        seasonNumber,
        episodes: [...eps].sort((a, b) => {
          const epA = a.episodeNumber ?? Number.MAX_SAFE_INTEGER;
          const epB = b.episodeNumber ?? Number.MAX_SAFE_INTEGER;
          if (epA !== epB) return epA - epB;
          return a.title.localeCompare(b.title);
        }),
      }));

    const coverItem =
      episodes.find((e) => Boolean(e.customPosterDataUrl || e.image)) ?? lead;

    groups.push({
      seriesName: lead.seriesName || lead.title,
      posterImage: coverItem.customPosterDataUrl || coverItem.image,
      artworkVariant: coverItem.artworkVariant,
      year: lead.year,
      genres: lead.genres,
      totalEpisodes: episodes.length,
      seasons,
    });
  });

  return groups.sort((a, b) => a.seriesName.localeCompare(b.seriesName));
}

/**
 * Classifies actual pixel resolution into honest resolution tiers (4K, 2K, 1080p, 720p, SD, Audio).
 * NEVER fabricates HDR or Dolby badges on standard files.
 */
export function classifyResolutionBadge(params: {
  width?: number;
  height?: number;
  isAudio?: boolean;
}): { tier: ResolutionTier; badges: MediaBadge[] } {
  const { width = 0, height = 0, isAudio = false } = params;
  if (isAudio) {
    return { tier: 'Audio', badges: ['Audio'] };
  }
  if (width >= 3840 || height >= 2000) {
    return { tier: '4K', badges: ['4K'] };
  }
  if (width >= 2560 || height >= 1400) {
    return { tier: '2K', badges: ['2K'] };
  }
  if (width >= 1920 || height >= 1000) {
    return { tier: '1080p', badges: ['1080p'] };
  }
  if (width >= 1280 || height >= 680) {
    return { tier: '720p', badges: ['720p'] };
  }
  if (width > 0 || height > 0) {
    return { tier: 'SD', badges: ['SD'] };
  }
  return { tier: '1080p', badges: ['1080p'] };
}

export interface DetectedVideoCapabilities {
  tier?: ResolutionTier;
  dynamicRange: DynamicRangeBadge[];
  audioCapabilities: AudioCapabilityBadge[];
  badges: MediaBadge[];
  audioSummary: string;
}

/**
 * Inspects actual video dimensions, stream/color-space/audio-track metadata, and explicit
 * technical filename indicators to produce honest Apple-TV-style capability micro-badges.
 * Never invents HDR, Dolby Vision, Atmos, DTS, or surround badges that do not match the file.
 */
export function detectVideoCapabilities(params: {
  fileName?: string;
  streamInfo?: string;
  width?: number;
  height?: number;
  isAudio?: boolean;
  audioChannels?: number;
  colorTransfer?: 'sdr' | 'pq' | 'hlg' | 'dolby-vision';
}): DetectedVideoCapabilities {
  const {
    fileName = '',
    streamInfo = '',
    width = 0,
    height = 0,
    isAudio = false,
    audioChannels,
    colorTransfer,
  } = params;

  const metaText = `${fileName} ${streamInfo}`.trim();
  const badges: MediaBadge[] = [];
  const dynamicRange: DynamicRangeBadge[] = [];
  const audioCapabilities: AudioCapabilityBadge[] = [];

  // 1. Resolution tier
  let tier: ResolutionTier | undefined;
  if (isAudio) {
    tier = 'Audio';
  } else if (width > 0 || height > 0) {
    tier = classifyResolutionBadge({ width, height, isAudio: false }).tier;
  } else if (/\b(2160p|4k|uhd)\b/i.test(metaText)) {
    tier = '4K';
  } else if (/\b(1440p|2k|qhd)\b/i.test(metaText)) {
    tier = '2K';
  } else if (/\b1080p\b/i.test(metaText)) {
    tier = '1080p';
  } else if (/\b720p\b/i.test(metaText)) {
    tier = '720p';
  } else if (/\b(480p|576p|sd)\b/i.test(metaText)) {
    tier = 'SD';
  }

  if (tier) {
    badges.push(tier);
  }

  // 2. Dynamic Range (video only — strictly detected)
  if (!isAudio) {
    if (colorTransfer === 'dolby-vision' || /\b(dolby[\s._-]*vision|dovi|dv)\b/i.test(metaText)) {
      dynamicRange.push('Dolby Vision');
    }
    if (colorTransfer === 'pq' || /\bhdr10\+?\b/i.test(metaText)) {
      dynamicRange.push('HDR10');
    } else if (
      colorTransfer === 'hlg' ||
      (/\b(hdr|hlg|bt\.?2020)\b/i.test(metaText) && !dynamicRange.includes('Dolby Vision'))
    ) {
      dynamicRange.push('HDR');
    }
    badges.push(...dynamicRange);
  }

  // 3. Audio Capabilities (strictly detected)
  if (/\b(dolby[\s._-]*atmos|atmos)\b/i.test(metaText)) {
    audioCapabilities.push('Dolby Atmos');
  }
  if (/\b(dts[\s._-]*x|dts[\s._-]*hd|dts)\b/i.test(metaText)) {
    audioCapabilities.push('DTS');
  }

  if (
    audioChannels === 8 ||
    /(?:^|[\s._\-([]+)(?:ddp?|e?ac3|aac|dts|truehd|flac)?7\.1(?=$|[\s._\-)\]]+)/i.test(metaText)
  ) {
    audioCapabilities.push('7.1');
  } else if (
    audioChannels === 6 ||
    /(?:^|[\s._\-([]+)(?:ddp?|e?ac3|aac|dts|truehd|flac)?5\.1(?=$|[\s._\-)\]]+)/i.test(metaText)
  ) {
    audioCapabilities.push('5.1');
  } else if (
    audioChannels === 2 ||
    /(?:^|[\s._\-([]+)(?:stereo|(?:ddp?|e?ac3|aac|flac)?2\.0)(?=$|[\s._\-)\]]+)/i.test(metaText)
  ) {
    audioCapabilities.push('Stereo');
  }

  badges.push(...audioCapabilities);

  const audioSummary =
    audioCapabilities.length > 0
      ? audioCapabilities.join(' · ')
      : isAudio
        ? 'Local Audio Stream'
        : 'Embedded Audio Track';

  return {
    tier,
    dynamicRange,
    audioCapabilities,
    badges,
    audioSummary,
  };
}

/**
 * Computes a deterministic duplicate fingerprint from filename + byte size.
 */
export function computeFileFingerprint(fileName: string, fileSizeBytes: number): string {
  return `${fileName.trim().toLowerCase()}::${Math.max(0, Math.round(fileSizeBytes))}`;
}

/**
 * Checks whether an incoming file matches an existing library item by filename + file size.
 */
export function detectDuplicateMedia(
  existingItems: MediaItem[],
  fileName: string,
  fileSizeBytes: number
): { isDuplicate: boolean; matchedItem?: MediaItem } {
  const targetFp = computeFileFingerprint(fileName, fileSizeBytes);
  const matchedItem = existingItems.find((item) => {
    if (item.fingerprint && item.fingerprint === targetFp) return true;
    if (
      item.fileName &&
      typeof item.fileSizeBytes === 'number' &&
      computeFileFingerprint(item.fileName, item.fileSizeBytes) === targetFp
    ) {
      return true;
    }
    return false;
  });

  return {
    isDuplicate: Boolean(matchedItem),
    matchedItem,
  };
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function formatDurationLabel(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds > 0 && minutes < 10 ? `${seconds}s` : ''}`.trim();
  return `${seconds}s`;
}

export function resolveItemResolutionTier(item: MediaItem): ResolutionTier {
  if (item.resolutionTier) return item.resolutionTier;
  if (item.badges.includes('4K')) return '4K';
  if (item.badges.includes('1080p')) return '1080p';
  if (item.badges.includes('720p')) return '720p';
  if (item.badges.includes('Audio')) return 'Audio';
  if (item.badges.includes('SD')) return 'SD';
  return '1080p';
}

export function getEffectiveWatchProgress(
  item: MediaItem,
  progressMap: Record<string, PlaybackProgressRecord>
): number {
  const saved = progressMap[item.id];
  if (saved) return saved.progressPct;
  return typeof item.watchProgress === 'number' ? item.watchProgress : 0;
}

/**
 * Full search, multi-facet filtering, and sorting engine for SearchView and category pages.
 */
export function filterAndSortMedia(params: {
  items: MediaItem[];
  filters: SearchFilterState;
  progressMap: Record<string, PlaybackProgressRecord>;
  favoriteIds: string[];
}): MediaItem[] {
  const { items, filters, progressMap, favoriteIds } = params;
  const q = filters.query.trim().toLowerCase();

  const filtered = items.filter((item) => {
    // Category filter (Movies / Series / Music Videos only)
    if (filters.category && filters.category !== 'All' && item.category !== filters.category) {
      return false;
    }

    // Query matches Title, Series Name, Filename, Year, Genre, Director, Cast, Badges
    if (q) {
      const haystack = [
        item.title,
        item.seriesName ?? '',
        item.fileName ?? '',
        String(item.year),
        item.director,
        ...item.genres,
        ...item.cast,
        ...item.badges,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    // Genre filter
    if (filters.genre !== 'All' && !item.genres.includes(filters.genre)) {
      return false;
    }

    // Resolution filter
    if (filters.resolution !== 'All') {
      if (resolveItemResolutionTier(item) !== filters.resolution) return false;
    }

    // Duration bucket filter (Short < 45m, Medium 45m..120m, Long > 120m)
    if (filters.duration !== 'All') {
      const mins = item.durationSeconds / 60;
      if (filters.duration === 'Short' && mins >= 45) return false;
      if (filters.duration === 'Medium' && (mins < 45 || mins > 120)) return false;
      if (filters.duration === 'Long' && mins <= 120) return false;
    }

    // Watch status / Favorites filter
    if (filters.watchStatus !== 'All') {
      const pct = getEffectiveWatchProgress(item, progressMap);
      if (filters.watchStatus === 'Unwatched' && pct > 2) return false;
      if (filters.watchStatus === 'Partially Watched' && (pct <= 2 || pct >= 95)) return false;
      if (filters.watchStatus === 'Favorites' && !favoriteIds.includes(item.id)) return false;
    }

    return true;
  });

  // Sort immutably
  return [...filtered].sort((a, b) => {
    switch (filters.sortBy) {
      case 'title':
        return a.title.localeCompare(b.title);
      case 'year':
        return b.year - a.year;
      case 'duration':
        return b.durationSeconds - a.durationSeconds;
      case 'added':
      default:
        return (b.addedAt ?? 0) - (a.addedAt ?? 0);
    }
  });
}
