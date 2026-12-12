import {
  MediaItem,
  PlaybackProgressRecord,
  PlaylistItem,
  PosterCacheEntry,
  PosterStyleId,
  UserProfile,
  WatchHistoryRecord,
} from '../types/media';

const DB_NAME = 'novaplayer_library_db';
const DB_VERSION = 2;

export const STORE_NAMES = {
  mediaItems: 'media_items',
  playbackProgress: 'playback_progress',
  userLists: 'user_lists',
  watchHistory: 'watch_history',
  playlists: 'playlists',
  posters: 'posters',
  userProfile: 'user_profile',
} as const;

export interface PosterSavePayload {
  mediaId: string;
  blob?: Blob;
  dataUrl?: string;
  mimeType: string;
  byteSize: number;
  style?: PosterStyleId;
  sourceKind?: 'auto-frame' | 'manual-frame' | 'custom-upload';
  selectedTimestampSec?: number;
}

export interface PersistedPosterMeta {
  style?: PosterStyleId;
  sourceKind?: 'auto-frame' | 'manual-frame' | 'custom-upload';
  mimeType: string;
  byteSize: number;
  updatedAt: number;
}

export interface PersistedLibrarySnapshot {
  mediaItems: MediaItem[];
  progressMap: Record<string, PlaybackProgressRecord>;
  favoriteIds: string[] | null;
  watchLaterIds: string[] | null;
  watchHistory: WatchHistoryRecord[];
  playlists: PlaylistItem[] | null;
  posters: Record<string, string>;
  posterMetaMap: Record<string, PersistedPosterMeta>;
  userProfile: UserProfile | null;
}

interface UserListRecord {
  listType: 'favorites' | 'watch_later';
  ids: string[];
  updatedAt: number;
}

/**
 * SQLite-aligned repository interface implemented via IndexedDB in the browser preview
 * (1:1 table mapping for Tauri 2 SQLite migration).
 */
export interface NovaStorageRepository {
  hydrateSnapshot(): Promise<PersistedLibrarySnapshot>;
  upsertMediaItem(item: MediaItem): Promise<void>;
  upsertMediaItems(items: MediaItem[]): Promise<void>;
  deleteMediaItem(id: string): Promise<void>;
  savePlaybackProgress(record: PlaybackProgressRecord): Promise<void>;
  saveUserList(listType: 'favorites' | 'watch_later', ids: string[]): Promise<void>;
  recordWatchHistory(entry: WatchHistoryRecord): Promise<void>;
  savePlaylist(playlist: PlaylistItem): Promise<void>;
  saveAllPlaylists(playlists: PlaylistItem[]): Promise<void>;
  deletePlaylist(id: string): Promise<void>;
  savePoster(mediaId: string, dataUrl: string): Promise<void>;
  savePosterBlob(payload: PosterSavePayload): Promise<void>;
  deletePoster(mediaId: string): Promise<void>;
  clearAllPosters(): Promise<void>;
  saveUserProfile(profile: UserProfile): Promise<void>;
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openNovaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAMES.mediaItems)) {
        const store = db.createObjectStore(STORE_NAMES.mediaItems, { keyPath: 'id' });
        store.createIndex('category', 'category', { unique: false });
        store.createIndex('addedAt', 'addedAt', { unique: false });
        store.createIndex('fingerprint', 'fingerprint', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_NAMES.playbackProgress)) {
        const store = db.createObjectStore(STORE_NAMES.playbackProgress, { keyPath: 'mediaId' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_NAMES.userLists)) {
        db.createObjectStore(STORE_NAMES.userLists, { keyPath: 'listType' });
      }
      if (!db.objectStoreNames.contains(STORE_NAMES.watchHistory)) {
        const store = db.createObjectStore(STORE_NAMES.watchHistory, { keyPath: 'mediaId' });
        store.createIndex('watchedAt', 'watchedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_NAMES.playlists)) {
        db.createObjectStore(STORE_NAMES.playlists, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_NAMES.posters)) {
        db.createObjectStore(STORE_NAMES.posters, { keyPath: 'mediaId' });
      }
      if (!db.objectStoreNames.contains(STORE_NAMES.userProfile)) {
        db.createObjectStore(STORE_NAMES.userProfile, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txPromise(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function getAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

function stripTransientUrls(item: MediaItem): MediaItem {
  const clone: MediaItem = { ...item };
  // Never persist ephemeral blob: URLs across browser restarts
  if (clone.streamUrl?.startsWith('blob:')) {
    delete clone.streamUrl;
  }
  if (clone.customPosterDataUrl?.startsWith('blob:')) {
    delete clone.customPosterDataUrl;
  }
  return clone;
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) return dataUrl.length;
  const b64 = dataUrl.slice(commaIdx + 1);
  return Math.round((b64.length * 3) / 4);
}

function inferMimeFromDataUrl(dataUrl: string): string {
  const match = dataUrl.match(/^data:([^;]+);/);
  return match?.[1] || 'image/jpeg';
}

function resolvePosterRecordUrl(record: PosterCacheEntry): string | undefined {
  if (record.blob && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    return URL.createObjectURL(record.blob);
  }
  return record.dataUrl;
}

class IndexedDbStorageRepository implements NovaStorageRepository {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private getDb(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = openNovaDb();
    }
    return this.dbPromise;
  }

  async hydrateSnapshot(): Promise<PersistedLibrarySnapshot> {
    const db = await this.getDb();
    const [mediaRows, progressRows, listRows, historyRows, playlistRows, posterRows, profileRows] =
      await Promise.all([
        getAllFromStore<MediaItem>(db, STORE_NAMES.mediaItems),
        getAllFromStore<PlaybackProgressRecord>(db, STORE_NAMES.playbackProgress),
        getAllFromStore<UserListRecord>(db, STORE_NAMES.userLists),
        getAllFromStore<WatchHistoryRecord>(db, STORE_NAMES.watchHistory),
        getAllFromStore<PlaylistItem>(db, STORE_NAMES.playlists),
        getAllFromStore<PosterCacheEntry>(db, STORE_NAMES.posters),
        db.objectStoreNames.contains(STORE_NAMES.userProfile)
          ? getAllFromStore<UserProfile & { id: string }>(db, STORE_NAMES.userProfile)
          : Promise.resolve([]),
      ]);

    const progressMap: Record<string, PlaybackProgressRecord> = {};
    progressRows.forEach((rec) => {
      progressMap[rec.mediaId] = rec;
    });

    const posters: Record<string, string> = {};
    const posterMetaMap: Record<string, PersistedPosterMeta> = {};
    posterRows.forEach((p) => {
      const resolvedUrl = resolvePosterRecordUrl(p);
      if (resolvedUrl) {
        posters[p.mediaId] = resolvedUrl;
      }
      posterMetaMap[p.mediaId] = {
        style: p.style,
        sourceKind: p.sourceKind,
        mimeType: p.mimeType || (p.blob?.type ?? 'image/webp'),
        byteSize: p.byteSize || p.blob?.size || (p.dataUrl ? estimateDataUrlBytes(p.dataUrl) : 0),
        updatedAt: p.updatedAt,
      };
    });

    const favRecord = listRows.find((r) => r.listType === 'favorites');
    const wlRecord = listRows.find((r) => r.listType === 'watch_later');
    const storedProfile = profileRows.find((r) => r.id === 'primary') ?? profileRows[0] ?? null;

    return {
      mediaItems: mediaRows.map((m) => {
        const pMeta = posterMetaMap[m.id];
        return {
          ...m,
          customPosterDataUrl: posters[m.id] ?? m.customPosterDataUrl,
          posterStyle: pMeta?.style ?? m.posterStyle,
          posterSourceKind: pMeta?.sourceKind ?? m.posterSourceKind,
          posterUpdatedAt: pMeta?.updatedAt ?? m.posterUpdatedAt,
          posterByteSize: pMeta?.byteSize ?? m.posterByteSize,
          posterMimeType: pMeta?.mimeType ?? m.posterMimeType,
        };
      }),
      progressMap,
      favoriteIds: favRecord ? favRecord.ids : null,
      watchLaterIds: wlRecord ? wlRecord.ids : null,
      watchHistory: historyRows.sort((a, b) => b.watchedAt - a.watchedAt),
      playlists: playlistRows.length > 0 ? playlistRows : null,
      posters,
      posterMetaMap,
      userProfile: storedProfile
        ? {
            displayName: storedProfile.displayName,
            avatarDataUrl: storedProfile.avatarDataUrl,
            avatarPresetId: storedProfile.avatarPresetId,
            totalWatchSeconds: storedProfile.totalWatchSeconds,
            completedMediaIds: storedProfile.completedMediaIds ?? [],
            updatedAt: storedProfile.updatedAt,
          }
        : null,
    };
  }

  async upsertMediaItem(item: MediaItem): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_NAMES.mediaItems, 'readwrite');
    tx.objectStore(STORE_NAMES.mediaItems).put(stripTransientUrls(item));
    await txPromise(tx);
  }

  async upsertMediaItems(items: MediaItem[]): Promise<void> {
    if (items.length === 0) return;
    const db = await this.getDb();
    const tx = db.transaction(STORE_NAMES.mediaItems, 'readwrite');
    const store = tx.objectStore(STORE_NAMES.mediaItems);
    items.forEach((item) => store.put(stripTransientUrls(item)));
    await txPromise(tx);
  }

  async deleteMediaItem(id: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(
      [STORE_NAMES.mediaItems, STORE_NAMES.posters, STORE_NAMES.playbackProgress],
      'readwrite'
    );
    tx.objectStore(STORE_NAMES.mediaItems).delete(id);
    tx.objectStore(STORE_NAMES.posters).delete(id);
    tx.objectStore(STORE_NAMES.playbackProgress).delete(id);
    await txPromise(tx);
  }

  async savePlaybackProgress(record: PlaybackProgressRecord): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_NAMES.playbackProgress, 'readwrite');
    tx.objectStore(STORE_NAMES.playbackProgress).put(record);
    await txPromise(tx);
  }

  async saveUserList(listType: 'favorites' | 'watch_later', ids: string[]): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_NAMES.userLists, 'readwrite');
    const payload: UserListRecord = { listType, ids, updatedAt: Date.now() };
    tx.objectStore(STORE_NAMES.userLists).put(payload);
    await txPromise(tx);
  }

  async recordWatchHistory(entry: WatchHistoryRecord): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_NAMES.watchHistory, 'readwrite');
    tx.objectStore(STORE_NAMES.watchHistory).put(entry);
    await txPromise(tx);
  }

  async savePlaylist(playlist: PlaylistItem): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_NAMES.playlists, 'readwrite');
    tx.objectStore(STORE_NAMES.playlists).put(playlist);
    await txPromise(tx);
  }

  async saveAllPlaylists(playlists: PlaylistItem[]): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_NAMES.playlists, 'readwrite');
    const store = tx.objectStore(STORE_NAMES.playlists);
    store.clear();
    playlists.forEach((pl) => store.put(pl));
    await txPromise(tx);
  }

  async deletePlaylist(id: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_NAMES.playlists, 'readwrite');
    tx.objectStore(STORE_NAMES.playlists).delete(id);
    await txPromise(tx);
  }

  async savePoster(mediaId: string, dataUrl: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_NAMES.posters, 'readwrite');
    const record: PosterCacheEntry = {
      mediaId,
      dataUrl,
      mimeType: inferMimeFromDataUrl(dataUrl),
      byteSize: estimateDataUrlBytes(dataUrl),
      updatedAt: Date.now(),
    };
    tx.objectStore(STORE_NAMES.posters).put(record);
    await txPromise(tx);
  }

  async savePosterBlob(payload: PosterSavePayload): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_NAMES.posters, 'readwrite');
    const record: PosterCacheEntry = {
      mediaId: payload.mediaId,
      blob: payload.blob,
      // Store compressed Blob natively in IndexedDB; only keep dataUrl fallback if no Blob provided
      dataUrl: payload.blob ? undefined : payload.dataUrl,
      mimeType: payload.mimeType,
      byteSize: payload.byteSize,
      style: payload.style,
      sourceKind: payload.sourceKind,
      selectedTimestampSec: payload.selectedTimestampSec,
      updatedAt: Date.now(),
    };
    tx.objectStore(STORE_NAMES.posters).put(record);
    await txPromise(tx);
  }

  async deletePoster(mediaId: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_NAMES.posters, 'readwrite');
    tx.objectStore(STORE_NAMES.posters).delete(mediaId);
    await txPromise(tx);
  }

  async clearAllPosters(): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_NAMES.posters, 'readwrite');
    tx.objectStore(STORE_NAMES.posters).clear();
    await txPromise(tx);
  }

  async saveUserProfile(profile: UserProfile): Promise<void> {
    const db = await this.getDb();
    if (!db.objectStoreNames.contains(STORE_NAMES.userProfile)) return;
    const tx = db.transaction(STORE_NAMES.userProfile, 'readwrite');
    tx.objectStore(STORE_NAMES.userProfile).put({ id: 'primary', ...profile });
    await txPromise(tx);
  }
}

/**
 * In-memory fallback repository implementing the exact same contract for Node unit tests
 * or restricted environments where IndexedDB is unavailable.
 */
export class InMemoryStorageRepository implements NovaStorageRepository {
  private media = new Map<string, MediaItem>();
  private progress = new Map<string, PlaybackProgressRecord>();
  private lists = new Map<'favorites' | 'watch_later', string[]>();
  private history = new Map<string, WatchHistoryRecord>();
  private playlists = new Map<string, PlaylistItem>();
  private posters = new Map<string, PosterCacheEntry>();
  private profile: UserProfile | null = null;

  async hydrateSnapshot(): Promise<PersistedLibrarySnapshot> {
    const postersObj: Record<string, string> = {};
    const posterMetaMap: Record<string, PersistedPosterMeta> = {};

    this.posters.forEach((entry, mediaId) => {
      const url = entry.dataUrl ?? (entry.blob ? `blob:memory/${mediaId}` : undefined);
      if (url) postersObj[mediaId] = url;
      posterMetaMap[mediaId] = {
        style: entry.style,
        sourceKind: entry.sourceKind,
        mimeType: entry.mimeType,
        byteSize: entry.byteSize,
        updatedAt: entry.updatedAt,
      };
    });

    return {
      mediaItems: Array.from(this.media.values()).map((m) => {
        const pMeta = posterMetaMap[m.id];
        return {
          ...m,
          customPosterDataUrl: postersObj[m.id] ?? m.customPosterDataUrl,
          posterStyle: pMeta?.style ?? m.posterStyle,
          posterSourceKind: pMeta?.sourceKind ?? m.posterSourceKind,
          posterUpdatedAt: pMeta?.updatedAt ?? m.posterUpdatedAt,
          posterByteSize: pMeta?.byteSize ?? m.posterByteSize,
          posterMimeType: pMeta?.mimeType ?? m.posterMimeType,
        };
      }),
      progressMap: Object.fromEntries(this.progress.entries()),
      favoriteIds: this.lists.get('favorites') ?? null,
      watchLaterIds: this.lists.get('watch_later') ?? null,
      watchHistory: Array.from(this.history.values()).sort((a, b) => b.watchedAt - a.watchedAt),
      playlists: this.playlists.size > 0 ? Array.from(this.playlists.values()) : null,
      posters: postersObj,
      posterMetaMap,
      userProfile: this.profile ? { ...this.profile } : null,
    };
  }

  async upsertMediaItem(item: MediaItem): Promise<void> {
    this.media.set(item.id, stripTransientUrls(item));
  }

  async upsertMediaItems(items: MediaItem[]): Promise<void> {
    items.forEach((item) => this.media.set(item.id, stripTransientUrls(item)));
  }

  async deleteMediaItem(id: string): Promise<void> {
    this.media.delete(id);
    this.posters.delete(id);
    this.progress.delete(id);
  }

  async savePlaybackProgress(record: PlaybackProgressRecord): Promise<void> {
    this.progress.set(record.mediaId, record);
  }

  async saveUserList(listType: 'favorites' | 'watch_later', ids: string[]): Promise<void> {
    this.lists.set(listType, [...ids]);
  }

  async recordWatchHistory(entry: WatchHistoryRecord): Promise<void> {
    this.history.set(entry.mediaId, entry);
  }

  async savePlaylist(playlist: PlaylistItem): Promise<void> {
    this.playlists.set(playlist.id, playlist);
  }

  async saveAllPlaylists(playlists: PlaylistItem[]): Promise<void> {
    this.playlists.clear();
    playlists.forEach((pl) => this.playlists.set(pl.id, pl));
  }

  async deletePlaylist(id: string): Promise<void> {
    this.playlists.delete(id);
  }

  async savePoster(mediaId: string, dataUrl: string): Promise<void> {
    this.posters.set(mediaId, {
      mediaId,
      dataUrl,
      mimeType: inferMimeFromDataUrl(dataUrl),
      byteSize: estimateDataUrlBytes(dataUrl),
      updatedAt: Date.now(),
    });
  }

  async savePosterBlob(payload: PosterSavePayload): Promise<void> {
    this.posters.set(payload.mediaId, {
      mediaId: payload.mediaId,
      blob: payload.blob,
      dataUrl: payload.dataUrl,
      mimeType: payload.mimeType,
      byteSize: payload.byteSize,
      style: payload.style,
      sourceKind: payload.sourceKind,
      selectedTimestampSec: payload.selectedTimestampSec,
      updatedAt: Date.now(),
    });
  }

  async deletePoster(mediaId: string): Promise<void> {
    this.posters.delete(mediaId);
  }

  async clearAllPosters(): Promise<void> {
    this.posters.clear();
  }

  async saveUserProfile(profile: UserProfile): Promise<void> {
    this.profile = { ...profile };
  }
}

export const storageService: NovaStorageRepository = hasIndexedDb()
  ? new IndexedDbStorageRepository()
  : new InMemoryStorageRepository();

