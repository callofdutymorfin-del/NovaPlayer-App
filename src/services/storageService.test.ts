import test from 'node:test';
import assert from 'node:assert/strict';
import { InMemoryStorageRepository } from './storageService';
import { MediaItem, UserProfile } from '../types/media';

test('storage repository persists media metadata, posters, playback progress, lists, playlists, and user profile', async () => {
  const repo = new InMemoryStorageRepository();

  const item: MediaItem = {
    id: 'local-42',
    title: 'Cinema Demo',
    year: 2025,
    duration: '14m',
    durationSeconds: 840,
    genres: ['Sci-Fi'],
    category: 'movie',
    rating: 'NR',
    imdbScore: '—',
    badges: ['1080p'],
    resolutionTier: '1080p',
    synopsis: 'Local test video.',
    director: 'Local Media Import',
    cast: [],
    codec: 'MP4 • 1920×1080',
    audioFormat: 'AAC',
    streamUrl: 'blob:http://localhost:3000/ephemeral-id',
    fileName: 'Cinema.Demo.2025.mp4',
    fileSizeBytes: 1234567,
    isLocalImport: true,
    addedAt: 1000,
  };

  const profile: UserProfile = {
    displayName: 'Alex Mercer',
    avatarPresetId: 'obsidian-violet',
    totalWatchSeconds: 4320,
    completedMediaIds: ['local-42'],
    updatedAt: 5000,
  };

  await repo.upsertMediaItem(item);
  await repo.savePoster('local-42', 'data:image/jpeg;base64,AAA');
  await repo.savePlaybackProgress({
    mediaId: 'local-42',
    positionSec: 210,
    durationSec: 840,
    progressPct: 25,
    updatedAt: 2000,
    completed: false,
  });
  await repo.saveUserList('favorites', ['local-42']);
  await repo.saveUserList('watch_later', ['local-42']);
  await repo.saveUserProfile(profile);
  await repo.savePlaylist({
    id: 'pl-test',
    name: 'Weekend Picks',
    description: 'Custom',
    mediaIds: ['local-42'],
  });

  const snap = await repo.hydrateSnapshot();
  assert.equal(snap.mediaItems.length, 1);
  // Ephemeral blob URLs are stripped before storage
  assert.equal(snap.mediaItems[0].streamUrl, undefined);
  assert.equal(snap.mediaItems[0].customPosterDataUrl, 'data:image/jpeg;base64,AAA');
  assert.equal(snap.progressMap['local-42'].progressPct, 25);
  assert.deepEqual(snap.favoriteIds, ['local-42']);
  assert.deepEqual(snap.watchLaterIds, ['local-42']);
  assert.equal(snap.userProfile?.displayName, 'Alex Mercer');
  assert.equal(snap.userProfile?.totalWatchSeconds, 4320);
  assert.equal(snap.playlists?.[0].name, 'Weekend Picks');

  // Deleting library entry cleans up entry, poster, and progress cleanly
  await repo.deleteMediaItem('local-42');
  const afterDel = await repo.hydrateSnapshot();
  assert.equal(afterDel.mediaItems.length, 0);
  assert.equal(afterDel.progressMap['local-42'], undefined);
  assert.equal(afterDel.posters['local-42'], undefined);
});

test('storage repository caches compressed WebP/JPEG poster blobs with style metadata and supports clearing cache', async () => {
  const repo = new InMemoryStorageRepository();
  const fakeWebpBlob = new Blob([new Uint8Array([82, 73, 70, 70, 1, 2, 3, 4])], {
    type: 'image/webp',
  });

  await repo.savePosterBlob({
    mediaId: 'local-poster-1',
    blob: fakeWebpBlob,
    mimeType: 'image/webp',
    byteSize: fakeWebpBlob.size,
    style: 'dramatic-contrast',
    sourceKind: 'manual-frame',
    selectedTimestampSec: 142.5,
  });

  const snap = await repo.hydrateSnapshot();
  assert.ok(snap.posters['local-poster-1']);
  assert.equal(snap.posterMetaMap['local-poster-1'].style, 'dramatic-contrast');
  assert.equal(snap.posterMetaMap['local-poster-1'].mimeType, 'image/webp');
  assert.equal(snap.posterMetaMap['local-poster-1'].byteSize, 8);
  assert.equal(snap.posterMetaMap['local-poster-1'].sourceKind, 'manual-frame');

  await repo.clearAllPosters();
  const cleared = await repo.hydrateSnapshot();
  assert.equal(Object.keys(cleared.posters).length, 0);
});
