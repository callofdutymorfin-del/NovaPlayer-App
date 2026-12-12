import { AudioTrack, MediaItem, NavSection } from '../types/media';

/**
 * Formats seconds as M:SS (e.g. 84 -> "1:24", 252 -> "4:12").
 */
export function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Wraps an index circularly within [0, length - 1].
 */
export function wrapIndex(currentIndex: number, delta: number, length: number): number {
  if (length <= 0) return 0;
  return ((currentIndex + delta) % length + length) % length;
}

/**
 * Picks the next track index honoring shuffle and repeat modes.
 */
export function getNextTrackIndex(params: {
  currentIndex: number;
  length: number;
  shuffle: boolean;
  repeat: boolean;
  direction: 1 | -1;
  randomValue?: number;
}): number {
  const { currentIndex, length, shuffle, repeat, direction, randomValue = Math.random() } = params;
  if (length <= 1) return 0;
  if (shuffle && direction === 1) {
    const offset = 1 + Math.floor(Math.min(0.999999, Math.max(0, randomValue)) * (length - 1));
    return (currentIndex + offset) % length;
  }
  const raw = currentIndex + direction;
  if (repeat) {
    return wrapIndex(currentIndex, direction, length);
  }
  if (raw < 0) return 0;
  if (raw >= length) return length - 1;
  return raw;
}

/**
 * Toggles an ID inside a string array cleanly without mutating the source array.
 */
export function toggleIdInList(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [id, ...list];
}

/**
 * Filters the media catalog for a given sidebar/top-nav section and optional search query.
 * Movies and Series remain strictly separated; TV Shows and History routes are removed.
 */
export function filterCatalogBySection(params: {
  catalog: MediaItem[];
  section: NavSection;
  query?: string;
  myListIds: string[];
  favoriteIds: string[];
}): MediaItem[] {
  const { catalog, section, query = '', myListIds, favoriteIds } = params;
  const trimmed = query.trim().toLowerCase();

  let base: MediaItem[];
  switch (section) {
    case 'movies':
      base = catalog.filter((m) => m.category === 'movie');
      break;
    case 'series':
      base = catalog.filter((m) => m.category === 'series');
      break;
    case 'music-videos':
      base = catalog.filter((m) => m.category === 'music-video');
      break;
    case 'favorites':
      base = favoriteIds
        .map((id) => catalog.find((m) => m.id === id))
        .filter((m): m is MediaItem => Boolean(m));
      break;
    case 'watch-later':
      base = myListIds
        .map((id) => catalog.find((m) => m.id === id))
        .filter((m): m is MediaItem => Boolean(m));
      break;
    case 'library':
    case 'search':
    case 'home':
    default:
      base = catalog;
      break;
  }

  if (!trimmed) return base;

  return base.filter((item) => {
    const haystack = [
      item.title,
      item.seriesName ?? '',
      item.fileName ?? '',
      item.director,
      String(item.year),
      ...item.genres,
      ...item.cast,
      ...item.badges,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(trimmed);
  });
}

/**
 * Converts a MediaItem into an AudioTrack so playing any imported item updates the Mini-Player and Cinema Player.
 */
export function mediaToAudioTrack(item: MediaItem): AudioTrack {
  const isAudio = item.resolutionTier === 'Audio' || item.badges.includes('Audio');
  return {
    id: `media-track-${item.id}`,
    title: item.soundtrackTitle || item.title,
    artist: item.seriesName
      ? `${item.seriesName}${item.seasonNumber ? ` · Season ${item.seasonNumber}` : ''}`
      : item.soundtrackArtist || item.director || 'Local Library',
    album: `${item.title} (${item.year})`,
    durationSec: item.durationSeconds || item.soundtrackDurationSec || 240,
    image: item.customPosterDataUrl || item.image,
    artworkVariant: item.artworkVariant,
    mediaId: item.id,
    streamUrl: item.streamUrl,
    mediaKind: isAudio ? 'audio' : 'video',
    isLocalFile: item.isLocalImport,
  };
}

/**
 * Pushes the current section onto the navigation history stack when navigating to a new section.
 */
export function pushNavHistory(
  history: NavSection[],
  current: NavSection,
  next: NavSection,
  maxDepth = 25
): NavSection[] {
  if (current === next) return history;
  const updated = [...history, current];
  return updated.length > maxDepth ? updated.slice(updated.length - maxDepth) : updated;
}

/**
 * Pops the previous section from the navigation history stack, falling back to 'home' if empty.
 */
export function popNavHistory(history: NavSection[]): {
  target: NavSection;
  nextHistory: NavSection[];
} {
  if (history.length === 0) {
    return { target: 'home', nextHistory: [] };
  }
  const nextHistory = history.slice(0, -1);
  return {
    target: history[history.length - 1],
    nextHistory,
  };
}

