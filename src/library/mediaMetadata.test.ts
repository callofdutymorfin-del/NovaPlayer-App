import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyResolutionBadge,
  computeFileFingerprint,
  detectDuplicateMedia,
  detectVideoCapabilities,
  filterAndSortMedia,
  formatDurationLabel,
  formatFileSize,
  groupSeriesEpisodes,
  parseFilenameMetadata,
} from './mediaMetadata';
import { MediaItem } from '../types/media';

test('parseFilenameMetadata extracts clean title, release year, series details, and respects targetCategory', () => {
  const movie = parseFilenameMetadata('Blade.Runner.2049.2017.2160p.BluRay.x265.mkv');
  assert.equal(movie.title, 'Blade Runner 2049');
  assert.equal(movie.year, 2017);
  assert.equal(movie.category, 'movie');
  assert.equal(movie.isAudio, false);

  const series = parseFilenameMetadata('Stranger.Things.S04E07.1080p.WEB-DL.mp4');
  assert.equal(series.title, 'Stranger Things — S04E07');
  assert.equal(series.category, 'series');
  assert.equal(series.seriesName, 'Stranger Things');
  assert.equal(series.seasonNumber, 4);
  assert.equal(series.episodeNumber, 7);

  // Nested folder series detection: SeriesName/Season 2/Episode 03.mkv
  const nestedSeries = parseFilenameMetadata(
    'Episode.03.1080p.mkv',
    '',
    'Severance/Season 2',
    'auto'
  );
  assert.equal(nestedSeries.category, 'series');
  assert.equal(nestedSeries.seriesName, 'Severance');
  assert.equal(nestedSeries.seasonNumber, 2);
  assert.equal(nestedSeries.episodeNumber, 3);

  // Explicit targetCategory overrides auto-detection
  const forcedMovie = parseFilenameMetadata('Special.S01E01.mp4', '', undefined, 'movie');
  assert.equal(forcedMovie.category, 'movie');
  assert.equal(forcedMovie.seriesName, undefined);

  const forcedSeries = parseFilenameMetadata('Pilot.Film.2024.mp4', '', undefined, 'series');
  assert.equal(forcedSeries.category, 'series');
  assert.equal(forcedSeries.seasonNumber, 1);

  const audio = parseFilenameMetadata('Hans_Zimmer_-_Time_(2010).flac');
  assert.equal(audio.isAudio, true);
  assert.equal(audio.category, 'music-video');
  assert.equal(audio.year, 2010);
});

test('groupSeriesEpisodes organizes series items by Series Name -> Season -> Episode order', () => {
  const mkEp = (
    id: string,
    seriesName: string,
    seasonNumber: number,
    episodeNumber: number
  ): MediaItem => ({
    id,
    title: `${seriesName} — S${String(seasonNumber).padStart(2, '0')}E${String(episodeNumber).padStart(2, '0')}`,
    seriesName,
    seasonNumber,
    episodeNumber,
    year: 2020,
    duration: '48m',
    durationSeconds: 2880,
    genres: ['Series'],
    category: 'series',
    rating: 'NR',
    imdbScore: '—',
    badges: ['1080p'],
    synopsis: '',
    director: '',
    cast: [],
    codec: 'MP4',
    audioFormat: 'AAC',
  });

  const groups = groupSeriesEpisodes([
    mkEp('e3', 'Dark', 2, 1),
    mkEp('e2', 'Dark', 1, 2),
    mkEp('e1', 'Dark', 1, 1),
    mkEp('a1', 'Andor', 1, 1),
  ]);

  assert.equal(groups.length, 2);
  assert.equal(groups[0].seriesName, 'Andor');
  assert.equal(groups[1].seriesName, 'Dark');
  assert.equal(groups[1].seasons.length, 2);
  assert.equal(groups[1].seasons[0].seasonNumber, 1);
  assert.deepEqual(
    groups[1].seasons[0].episodes.map((ep) => ep.id),
    ['e1', 'e2']
  );
  assert.equal(groups[1].seasons[1].seasonNumber, 2);
  assert.deepEqual(
    groups[1].seasons[1].episodes.map((ep) => ep.id),
    ['e3']
  );
});

test('classifyResolutionBadge assigns honest 4K/1080p/720p/SD/Audio badges and never fakes HDR/Dolby', () => {
  const uhd = classifyResolutionBadge({ width: 3840, height: 2160 });
  assert.equal(uhd.tier, '4K');
  assert.deepEqual(uhd.badges, ['4K']);

  const fhd = classifyResolutionBadge({ width: 1920, height: 1080 });
  assert.equal(fhd.tier, '1080p');
  assert.deepEqual(fhd.badges, ['1080p']);

  const hd = classifyResolutionBadge({ width: 1280, height: 720 });
  assert.equal(hd.tier, '720p');
  assert.deepEqual(hd.badges, ['720p']);

  const audio = classifyResolutionBadge({ isAudio: true });
  assert.equal(audio.tier, 'Audio');
  assert.deepEqual(audio.badges, ['Audio']);
});

test('detectDuplicateMedia identifies duplicates by normalized filename and byte size', () => {
  const existing: MediaItem[] = [
    {
      id: 'local-1',
      title: 'Arrival',
      year: 2016,
      duration: '12m',
      durationSeconds: 720,
      genres: ['Sci-Fi'],
      category: 'movie',
      rating: 'NR',
      imdbScore: '—',
      badges: ['1080p'],
      synopsis: '',
      director: 'Local Import',
      cast: [],
      codec: 'MP4',
      audioFormat: 'Stereo',
      fileName: 'Arrival.2016.mp4',
      fileSizeBytes: 52428800,
      fingerprint: computeFileFingerprint('Arrival.2016.mp4', 52428800),
    },
  ];

  const dup = detectDuplicateMedia(existing, 'arrival.2016.mp4', 52428800);
  assert.equal(dup.isDuplicate, true);
  assert.equal(dup.matchedItem?.id, 'local-1');

  const diffSize = detectDuplicateMedia(existing, 'Arrival.2016.mp4', 999999);
  assert.equal(diffSize.isDuplicate, false);
});

test('filterAndSortMedia filters by filename, category, resolution, duration, watch status, and favorites', () => {
  const items: MediaItem[] = [
    {
      id: 'm1',
      title: 'Arrival',
      fileName: 'arrival_4k_master.mkv',
      year: 2016,
      duration: '1h 56m',
      durationSeconds: 6960,
      genres: ['Sci-Fi', 'Drama'],
      category: 'movie',
      rating: 'PG-13',
      imdbScore: '7.9',
      badges: ['4K'],
      resolutionTier: '4K',
      synopsis: '',
      director: 'Denis Villeneuve',
      cast: [],
      codec: 'HEVC',
      audioFormat: 'Atmos',
      addedAt: 200,
    },
    {
      id: 's1',
      title: 'Dark — S01E01',
      seriesName: 'Dark',
      seasonNumber: 1,
      episodeNumber: 1,
      fileName: 'dark_s01e01_720p.mp4',
      year: 2017,
      duration: '18m',
      durationSeconds: 1080,
      genres: ['Series'],
      category: 'series',
      rating: 'NR',
      imdbScore: '—',
      badges: ['720p'],
      resolutionTier: '720p',
      synopsis: '',
      director: 'Baran bo Odar',
      cast: [],
      codec: 'H.264',
      audioFormat: 'AAC',
      addedAt: 300,
    },
  ];

  const progressMap = {
    m1: {
      mediaId: 'm1',
      positionSec: 1800,
      durationSec: 6960,
      progressPct: 26,
      updatedAt: 1000,
      completed: false,
    },
  };

  // Search by filename + resolution 4K + Partially Watched + movie category
  const partial4k = filterAndSortMedia({
    items,
    filters: {
      query: 'master.mkv',
      category: 'movie',
      genre: 'All',
      resolution: '4K',
      duration: 'Medium',
      watchStatus: 'Partially Watched',
      sortBy: 'added',
    },
    progressMap,
    favoriteIds: ['s1'],
  });
  assert.equal(partial4k.length, 1);
  assert.equal(partial4k[0].id, 'm1');

  // Filter Series + Short + Unwatched + Favorites
  const shortSeriesFav = filterAndSortMedia({
    items,
    filters: {
      query: '',
      category: 'series',
      genre: 'All',
      resolution: '720p',
      duration: 'Short',
      watchStatus: 'Favorites',
      sortBy: 'year',
    },
    progressMap,
    favoriteIds: ['s1'],
  });
  assert.equal(shortSeriesFav.length, 1);
  assert.equal(shortSeriesFav[0].id, 's1');

  assert.equal(formatFileSize(1024 * 1024 * 150), '150.0 MB');
  assert.equal(formatDurationLabel(7500), '2h 5m');
});

test('detectVideoCapabilities accurately extracts real resolution, HDR/Dolby Vision, and Atmos/DTS/5.1/7.1/Stereo without fabricating badges', () => {
  // 4K + Dolby Vision + HDR10 + Dolby Atmos
  const uhdMaster = detectVideoCapabilities({
    fileName: 'Arrival.2016.2160p.UHD.BluRay.HDR10.DoVi.TrueHD.Atmos.mkv',
    width: 3840,
    height: 2160,
  });
  assert.equal(uhdMaster.tier, '4K');
  assert.deepEqual(uhdMaster.dynamicRange, ['Dolby Vision', 'HDR10']);
  assert.deepEqual(uhdMaster.audioCapabilities, ['Dolby Atmos']);
  assert.deepEqual(uhdMaster.badges, ['4K', 'Dolby Vision', 'HDR10', 'Dolby Atmos']);

  // 2K + DTS + 5.1
  const qhdDts = detectVideoCapabilities({
    fileName: 'Interstellar.2014.1440p.DTS-HD.5.1.mkv',
    width: 2560,
    height: 1440,
  });
  assert.equal(qhdDts.tier, '2K');
  assert.deepEqual(qhdDts.dynamicRange, []);
  assert.deepEqual(qhdDts.audioCapabilities, ['DTS', '5.1']);
  assert.deepEqual(qhdDts.badges, ['2K', 'DTS', '5.1']);

  // 1080p + 7.1
  const fhdSurround = detectVideoCapabilities({
    fileName: 'Dune.2021.1080p.DDP7.1.mp4',
  });
  assert.equal(fhdSurround.tier, '1080p');
  assert.deepEqual(fhdSurround.audioCapabilities, ['7.1']);

  // Plain standard video file: NEVER fabricates HDR, Dolby Vision, Atmos, DTS, or surround badges
  const plain = detectVideoCapabilities({
    fileName: 'HomeClip.2024.mp4',
    width: 1280,
    height: 720,
    audioChannels: 2,
  });
  assert.equal(plain.tier, '720p');
  assert.deepEqual(plain.dynamicRange, []);
  assert.deepEqual(plain.audioCapabilities, ['Stereo']);
  assert.deepEqual(plain.badges, ['720p', 'Stereo']);

  // Unprobed plain file without tags: no fabricated badges at all
  const unknown = detectVideoCapabilities({
    fileName: 'Untitled.Clip.mp4',
  });
  assert.deepEqual(unknown.dynamicRange, []);
  assert.deepEqual(unknown.audioCapabilities, []);
  assert.deepEqual(unknown.badges, []);
});

