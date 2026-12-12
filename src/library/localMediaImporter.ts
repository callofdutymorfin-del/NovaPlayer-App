import {
  ArtworkVariant,
  ImportCategoryTarget,
  MediaItem,
  PerformanceTier,
  PosterStyleId,
} from '../types/media';
import {
  computeFileFingerprint,
  detectDuplicateMedia,
  detectVideoCapabilities,
  formatDurationLabel,
  formatFileSize,
  isSupportedMediaFile,
  parseFilenameMetadata,
} from './mediaMetadata';
import { generateSmartPosterForVideo } from '../artwork/posterEngine';

export interface ImportedFileResult {
  item: MediaItem;
  posterDataUrl?: string;
  posterBlob?: Blob;
  posterMimeType?: string;
  posterByteSize?: number;
  posterStyle?: PosterStyleId;
  selectedTimestampSec?: number;
  wasDuplicate: boolean;
}

export interface BatchImportSummary {
  imported: ImportedFileResult[];
  skippedUnsupported: number;
  duplicateCount: number;
}

const FALLBACK_ARTWORKS: ArtworkVariant[] = [
  'blade-runner',
  'dark-knight',
  'oppenheimer',
  'stranger-things',
  'music-synth',
  'music-orchestra',
];

async function probeBasicHtml5Metadata(params: {
  objectUrl: string;
  isAudio: boolean;
}): Promise<{ durationSec: number; width: number; height: number }> {
  const { objectUrl, isAudio } = params;

  if (typeof document === 'undefined') {
    return { durationSec: 0, width: 0, height: 0 };
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (res: { durationSec: number; width: number; height: number }) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      mediaEl.src = '';
      mediaEl.load();
      resolve(res);
    };

    const mediaEl = document.createElement(isAudio ? 'audio' : 'video');
    mediaEl.preload = 'metadata';
    mediaEl.muted = true;

    const timer = window.setTimeout(() => {
      finish({ durationSec: 0, width: 0, height: 0 });
    }, 2500);

    mediaEl.onerror = () => {
      finish({ durationSec: 0, width: 0, height: 0 });
    };

    mediaEl.onloadedmetadata = () => {
      const durationSec = Number.isFinite(mediaEl.duration) ? Math.round(mediaEl.duration) : 0;
      const width = !isAudio ? (mediaEl as HTMLVideoElement).videoWidth || 0 : 0;
      const height = !isAudio ? (mediaEl as HTMLVideoElement).videoHeight || 0 : 0;
      finish({ durationSec, width, height });
    };

    mediaEl.src = objectUrl;
  });
}

function getRelativeFolder(file: File): string | undefined {
  const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
  if (!rel || !rel.includes('/')) return undefined;
  const segments = rel.split('/');
  segments.pop();
  return segments.join('/');
}

/**
 * Extracts real metadata from imported local files/folders, respects explicit Movie vs. Series
 * target selection (plus automatic SxxExx / nested Season folder detection), computes honest
 * resolution badges, flags duplicates, and runs the offline Smart Poster Engine.
 */
export async function importLocalMediaBatch(params: {
  files: FileList | File[];
  existingLibrary: MediaItem[];
  autoPosterGeneration: boolean;
  defaultPosterStyle?: PosterStyleId;
  performanceTier?: PerformanceTier;
  frameExtractionQuality?: 'Fast Preview' | 'Balanced HD' | 'Reference 4K';
  targetCategory?: ImportCategoryTarget;
}): Promise<BatchImportSummary> {
  const {
    files,
    existingLibrary,
    autoPosterGeneration,
    defaultPosterStyle = 'dark-premium',
    performanceTier = 'BALANCED',
    frameExtractionQuality = 'Balanced HD',
    targetCategory = 'auto',
  } = params;
  const fileArray = Array.from(files);
  const imported: ImportedFileResult[] = [];
  let skippedUnsupported = 0;
  let duplicateCount = 0;

  const rollingCatalog = [...existingLibrary];

  for (let idx = 0; idx < fileArray.length; idx += 1) {
    const file = fileArray[idx];
    if (!isSupportedMediaFile(file.name, file.type)) {
      skippedUnsupported += 1;
      continue;
    }

    const sourceFolder = getRelativeFolder(file);
    const parsed = parseFilenameMetadata(file.name, file.type, sourceFolder, targetCategory);
    const fingerprint = computeFileFingerprint(file.name, file.size);
    const dupCheck = detectDuplicateMedia(rollingCatalog, file.name, file.size);
    if (dupCheck.isDuplicate) {
      duplicateCount += 1;
    }

    const objectUrl = URL.createObjectURL(file);
    const genres = parsed.isAudio
      ? ['Audio', 'Local Library']
      : parsed.category === 'series'
        ? ['Series', 'Local Library']
        : ['Movie', 'Local Library'];

    let durationSec = 0;
    let width = 0;
    let height = 0;
    let posterDataUrl: string | undefined;
    let posterBlob: Blob | undefined;
    let posterMimeType: string | undefined;
    let posterByteSize: number | undefined;
    let posterStyle: PosterStyleId | undefined;
    let selectedTimestampSec: number | undefined;

    if (!parsed.isAudio && autoPosterGeneration) {
      try {
        const smart = await generateSmartPosterForVideo({
          videoUrl: objectUrl,
          title: parsed.title,
          year: parsed.year,
          genres,
          style: defaultPosterStyle,
          tier: performanceTier,
          qualityOverride: frameExtractionQuality,
        });
        durationSec = smart.extraction.durationSec;
        width = smart.extraction.videoWidth;
        height = smart.extraction.videoHeight;
        if (smart.poster) {
          posterDataUrl = smart.poster.dataUrl;
          posterBlob = smart.poster.blob;
          posterMimeType = smart.poster.mimeType;
          posterByteSize = smart.poster.byteSize;
          posterStyle = smart.poster.style;
          const chosen = smart.extraction.candidates[smart.extraction.bestIndex];
          selectedTimestampSec = chosen?.timestampSec;
        }
      } catch {
        // Fall through to lightweight metadata probe
      }
    }

    if (durationSec === 0 && width === 0) {
      const probed = await probeBasicHtml5Metadata({
        objectUrl,
        isAudio: parsed.isAudio,
      });
      durationSec = probed.durationSec;
      width = probed.width;
      height = probed.height;
    }

    const durationSeconds = durationSec > 0 ? durationSec : 240;
    const capabilities = detectVideoCapabilities({
      fileName: file.name,
      streamInfo: file.type,
      width,
      height,
      isAudio: parsed.isAudio,
    });

    const id = `local-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`;
    const artworkVariant = parsed.isAudio
      ? 'music-synth'
      : FALLBACK_ARTWORKS[idx % FALLBACK_ARTWORKS.length];

    const resolutionText =
      !parsed.isAudio && width > 0 && height > 0
        ? `${width}×${height}`
        : parsed.isAudio
          ? 'Lossless / Local Audio'
          : capabilities.tier
            ? `${capabilities.tier} Container`
            : 'Local Media Container';

    const item: MediaItem = {
      id,
      title: parsed.title,
      year: parsed.year,
      duration: formatDurationLabel(durationSeconds),
      durationSeconds,
      genres,
      category: parsed.category,
      seriesName: parsed.seriesName,
      seasonNumber: parsed.seasonNumber,
      episodeNumber: parsed.episodeNumber,
      rating: 'NR',
      imdbScore: '—',
      badges: capabilities.badges,
      dynamicRange: capabilities.dynamicRange,
      audioCapabilities: capabilities.audioCapabilities,
      synopsis: `Imported local ${parsed.isAudio ? 'audio' : 'video'} file (${file.name} · ${formatFileSize(
        file.size
      )}). Original files on disk are never modified or deleted.`,
      director: sourceFolder ? `Folder: ${sourceFolder}` : 'Local Media Import',
      cast: [],
      codec: `${parsed.extension.toUpperCase() || 'MEDIA'} • ${resolutionText} • ${formatFileSize(
        file.size
      )}`,
      audioFormat: capabilities.audioSummary,
      artworkVariant,
      customPosterDataUrl: posterDataUrl,
      posterStyle,
      posterSourceKind: posterDataUrl ? 'auto-frame' : undefined,
      posterUpdatedAt: posterDataUrl ? Date.now() : undefined,
      posterByteSize,
      posterMimeType,
      streamUrl: objectUrl,
      soundtrackTitle: parsed.title,
      soundtrackArtist: parsed.seriesName || sourceFolder || 'Local Library',
      soundtrackDurationSec: durationSeconds,
      fileName: file.name,
      fileSizeBytes: file.size,
      videoWidth: width || undefined,
      videoHeight: height || undefined,
      resolutionTier: capabilities.tier,
      addedAt: Date.now() + idx,
      isLocalImport: true,
      sourceFolder,
      fingerprint,
      isDuplicate: dupCheck.isDuplicate,
    };

    rollingCatalog.push(item);
    imported.push({
      item,
      posterDataUrl,
      posterBlob,
      posterMimeType,
      posterByteSize,
      posterStyle,
      selectedTimestampSec,
      wasDuplicate: dupCheck.isDuplicate,
    });
  }

  return {
    imported,
    skippedUnsupported,
    duplicateCount,
  };
}
