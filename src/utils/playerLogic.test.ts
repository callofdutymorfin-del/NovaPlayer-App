import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterCatalogBySection,
  formatTime,
  getNextTrackIndex,
  mediaToAudioTrack,
  popNavHistory,
  pushNavHistory,
  toggleIdInList,
  wrapIndex,
} from './playerLogic';
import { MediaItem } from '../types/media';

const SAMPLE_LIBRARY: MediaItem[] = [
  {
    id: 'mov-1',
    title: 'Interstellar',
    year: 2014,
    duration: '2h 49m',
    durationSeconds: 10140,
    genres: ['Sci-Fi', 'Drama'],
    category: 'movie',
    rating: 'PG-13',
    imdbScore: '8.7',
    badges: ['4K'],
    synopsis: 'A team of explorers travel through a wormhole in space.',
    director: 'Christopher Nolan',
    cast: [],
    codec: 'MKV',
    audioFormat: 'AAC',
    soundtrackTitle: 'Cornfield Chase',
    soundtrackArtist: 'Hans Zimmer',
    soundtrackDurationSec: 252,
  },
  {
    id: 'mov-2',
    title: 'Inception',
    year: 2010,
    duration: '2h 28m',
    durationSeconds: 8880,
    genres: ['Sci-Fi', 'Thriller'],
    category: 'movie',
    rating: 'PG-13',
    imdbScore: '8.8',
    badges: ['1080p'],
    synopsis: 'A thief steals secrets through dream-sharing technology.',
    director: 'Christopher Nolan',
    cast: [],
    codec: 'MP4',
    audioFormat: 'AAC',
  },
  {
    id: 'ser-1',
    title: 'Dark — S01E01',
    seriesName: 'Dark',
    seasonNumber: 1,
    episodeNumber: 1,
    year: 2017,
    duration: '51m',
    durationSeconds: 3060,
    genres: ['Series', 'Mystery'],
    category: 'series',
    rating: 'TV-MA',
    imdbScore: '8.7',
    badges: ['1080p'],
    synopsis: 'A missing child sets four families on a frantic hunt for answers.',
    director: 'Baran bo Odar',
    cast: [],
    codec: 'MP4',
    audioFormat: 'AAC',
  },
];

test('formatTime formats reference timestamps and edge cases accurately', () => {
  assert.equal(formatTime(84), '1:24');
  assert.equal(formatTime(252), '4:12');
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(-12), '0:00');
  assert.equal(formatTime(605.9), '10:05');
});

test('wrapIndex cycles forward and backward across featured carousel bounds', () => {
  assert.equal(wrapIndex(0, 1, 4), 1);
  assert.equal(wrapIndex(3, 1, 4), 0);
  assert.equal(wrapIndex(0, -1, 4), 3);
  assert.equal(wrapIndex(2, -1, 4), 1);
  assert.equal(wrapIndex(0, 1, 0), 0);
});

test('getNextTrackIndex handles normal, repeat, and shuffle transitions', () => {
  assert.equal(
    getNextTrackIndex({ currentIndex: 4, length: 5, shuffle: false, repeat: true, direction: 1 }),
    0
  );
  assert.equal(
    getNextTrackIndex({ currentIndex: 4, length: 5, shuffle: false, repeat: false, direction: 1 }),
    4
  );
  assert.equal(
    getNextTrackIndex({ currentIndex: 0, length: 5, shuffle: false, repeat: true, direction: -1 }),
    4
  );
  // Shuffle never picks the same index when length > 1
  const shuffled = getNextTrackIndex({
    currentIndex: 1,
    length: 5,
    shuffle: true,
    repeat: false,
    direction: 1,
    randomValue: 0.0,
  });
  assert.notEqual(shuffled, 1);
});

test('toggleIdInList adds and removes items immutably', () => {
  const initial = ['mov-1'];
  const added = toggleIdInList(initial, 'mov-2');
  assert.deepEqual(added, ['mov-2', 'mov-1']);
  assert.deepEqual(initial, ['mov-1']);

  const removed = toggleIdInList(added, 'mov-1');
  assert.deepEqual(removed, ['mov-2']);
});

test('filterCatalogBySection separates movies and series, watch-later, favorites, and search', () => {
  const movies = filterCatalogBySection({
    catalog: SAMPLE_LIBRARY,
    section: 'movies',
    myListIds: [],
    favoriteIds: [],
  });
  assert.equal(movies.length, 2);
  assert.ok(movies.every((m) => m.category === 'movie'));

  const series = filterCatalogBySection({
    catalog: SAMPLE_LIBRARY,
    section: 'series',
    myListIds: [],
    favoriteIds: [],
  });
  assert.equal(series.length, 1);
  assert.equal(series[0].id, 'ser-1');

  const watchLater = filterCatalogBySection({
    catalog: SAMPLE_LIBRARY,
    section: 'watch-later',
    myListIds: ['mov-2', 'ser-1'],
    favoriteIds: [],
  });
  assert.deepEqual(
    watchLater.map((m) => m.id),
    ['mov-2', 'ser-1']
  );

  const favorites = filterCatalogBySection({
    catalog: SAMPLE_LIBRARY,
    section: 'favorites',
    myListIds: [],
    favoriteIds: ['mov-1'],
  });
  assert.deepEqual(
    favorites.map((m) => m.id),
    ['mov-1']
  );

  const searchHits = filterCatalogBySection({
    catalog: SAMPLE_LIBRARY,
    section: 'search',
    query: 'nolan',
    myListIds: [],
    favoriteIds: [],
  });
  assert.equal(searchHits.length, 2);
  assert.ok(searchHits.some((m) => m.id === 'mov-1'));
  assert.ok(searchHits.some((m) => m.id === 'mov-2'));
});

test('mediaToAudioTrack converts library item into valid playable track', () => {
  const track = mediaToAudioTrack(SAMPLE_LIBRARY[0]);
  assert.equal(track.title, 'Cornfield Chase');
  assert.equal(track.artist, 'Hans Zimmer');
  assert.equal(track.durationSec, 10140);
});

test('pushNavHistory and popNavHistory maintain clean back navigation stack with Home fallback', () => {
  let stack = pushNavHistory([], 'home', 'movies');
  assert.deepEqual(stack, ['home']);

  stack = pushNavHistory(stack, 'movies', 'series');
  assert.deepEqual(stack, ['home', 'movies']);

  // Navigating to the same section does not duplicate stack
  stack = pushNavHistory(stack, 'series', 'series');
  assert.deepEqual(stack, ['home', 'movies']);

  stack = pushNavHistory(stack, 'series', 'settings');
  assert.deepEqual(stack, ['home', 'movies', 'series']);

  const step1 = popNavHistory(stack);
  assert.equal(step1.target, 'series');
  assert.deepEqual(step1.nextHistory, ['home', 'movies']);

  const step2 = popNavHistory(step1.nextHistory);
  assert.equal(step2.target, 'movies');
  assert.deepEqual(step2.nextHistory, ['home']);

  const step3 = popNavHistory(step2.nextHistory);
  assert.equal(step3.target, 'home');
  assert.deepEqual(step3.nextHistory, []);

  // Empty history falls back safely to 'home'
  const fallback = popNavHistory([]);
  assert.equal(fallback.target, 'home');
  assert.deepEqual(fallback.nextHistory, []);
});

