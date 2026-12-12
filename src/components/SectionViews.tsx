import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Edit2,
  Film,
  FolderOpen,
  FolderPlus,
  Heart,
  Layers,
  Play,
  Plus,
  Search,
  Trash2,
  Tv,
  Upload,
  X,
} from 'lucide-react';
import {
  ImportCategoryTarget,
  MediaCategory,
  MediaItem,
  NavSection,
  PlaybackProgressRecord,
  PlaylistItem,
  ResolutionTier,
} from '../types/media';
import {
  getEffectiveWatchProgress,
  groupSeriesEpisodes,
  resolveItemResolutionTier,
} from '../library/mediaMetadata';
import { useI18n } from '../i18n/I18nContext';
import { TranslationKey } from '../i18n/translations';
import { CapabilityBadges } from './CapabilityBadges';
import { CinematicArtwork } from './CinematicArtwork';

const SECTION_META_KEYS: Record<
  Exclude<NavSection, 'home' | 'series' | 'settings' | 'playlists' | 'library' | 'search'>,
  { titleKey: TranslationKey; subtitleKey: TranslationKey; emptyKey: TranslationKey }
> = {
  movies: {
    titleKey: 'nav.movies',
    subtitleKey: 'library.moviesSubtitle',
    emptyKey: 'library.noMovies',
  },
  'music-videos': {
    titleKey: 'nav.musicVideos',
    subtitleKey: 'library.noMusicVideos',
    emptyKey: 'library.noMusicVideos',
  },
  favorites: {
    titleKey: 'nav.favorites',
    subtitleKey: 'library.noFavorites',
    emptyKey: 'library.noFavorites',
  },
  'watch-later': {
    titleKey: 'nav.watchLater',
    subtitleKey: 'library.noWatchLater',
    emptyKey: 'library.noWatchLater',
  },
};

interface CollectionViewProps {
  section: Exclude<
    NavSection,
    'home' | 'series' | 'settings' | 'playlists' | 'library' | 'search'
  >;
  items: MediaItem[];
  progressMap: Record<string, PlaybackProgressRecord>;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  myListIds: string[];
  favoriteIds: string[];
  onPlayItem: (item: MediaItem) => void;
  onInspectItem: (item: MediaItem) => void;
  onToggleMyList: (item: MediaItem) => void;
  onToggleFavorite: (item: MediaItem) => void;
  onOpenLibrary: () => void;
}

export const CollectionView: React.FC<CollectionViewProps> = ({
  section,
  items,
  progressMap,
  searchQuery,
  onSearchQueryChange,
  myListIds,
  favoriteIds,
  onPlayItem,
  onInspectItem,
  onToggleMyList,
  onToggleFavorite,
  onOpenLibrary,
}) => {
  const { t } = useI18n();
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [selectedResolution, setSelectedResolution] = useState<'All' | ResolutionTier>('All');
  const [sortBy, setSortBy] = useState<'added' | 'title' | 'year' | 'duration'>('added');
  const metaKeys = SECTION_META_KEYS[section];
  const meta = {
    title: t(metaKeys.titleKey),
    subtitle: t(metaKeys.subtitleKey),
    emptyHint: t(metaKeys.emptyKey),
  };

  const genres = useMemo(() => {
    const set = new Set<string>();
    items.forEach((m) => m.genres.forEach((g) => set.add(g)));
    return ['All', ...Array.from(set).sort()];
  }, [items]);

  const visibleItems = useMemo(() => {
    const filtered = items.filter((item) => {
      if (selectedGenre !== 'All' && !item.genres.includes(selectedGenre)) return false;
      if (selectedResolution !== 'All' && resolveItemResolutionTier(item) !== selectedResolution) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'year') return b.year - a.year;
      if (sortBy === 'duration') return b.durationSeconds - a.durationSeconds;
      return (b.addedAt ?? 0) - (a.addedAt ?? 0);
    });
  }, [items, selectedGenre, selectedResolution, sortBy]);

  return (
    <div className="px-7 lg:px-9 pt-20 pb-28 max-w-[1380px]">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span
              aria-hidden="true"
              className="nova-accent-bar w-[3px] h-5 rounded-full"
            />
            <h1 className="text-2xl font-bold tracking-tight text-[#F5F5FA]">{meta.title}</h1>
            <span className="text-xs font-mono tabular-nums text-[#9999AB] ml-1">
              ({visibleItems.length})
            </span>
          </div>
          <p className="text-sm text-[#9999AB]">{meta.subtitle}</p>
        </div>

        {/* Metadata Filter, Search & Sort Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-[#9999AB] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder={`Filter ${meta.title.toLowerCase()}...`}
              aria-label={`Filter ${meta.title}`}
              className="nova-input-accent w-full pl-9 pr-8 py-2 rounded-xl bg-[#11111C] border border-white/[0.1] text-xs text-[#F5F5FA] placeholder:text-[#78788E]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                aria-label="Clear filter"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[#9999AB] hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={selectedResolution}
            onChange={(e) => setSelectedResolution(e.target.value as 'All' | ResolutionTier)}
            aria-label="Filter by resolution"
            className="nova-input-accent px-3 py-2 rounded-xl bg-[#11111C] border border-white/[0.1] text-xs text-white"
          >
            <option value="All">All Resolutions</option>
            <option value="4K">4K</option>
            <option value="2K">2K</option>
            <option value="1080p">1080p</option>
            <option value="720p">720p</option>
            <option value="SD">SD</option>
            <option value="Audio">Audio</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'added' | 'title' | 'year' | 'duration')
            }
            aria-label="Sort category items"
            className="nova-input-accent px-3 py-2 rounded-xl bg-[#11111C] border border-white/[0.1] text-xs text-white"
          >
            <option value="added">Sort: Recently Added</option>
            <option value="title">Sort: Title (A–Z)</option>
            <option value="year">Sort: Release Year</option>
            <option value="duration">Sort: Duration</option>
          </select>
        </div>
      </div>

      {/* Genre Segmented Filter Bar */}
      {genres.length > 2 && (
        <div
          role="group"
          aria-label="Filter by genre"
          className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-2 mb-5"
        >
          {genres.map((genre) => {
            const active = selectedGenre === genre;
            return (
              <button
                key={genre}
                type="button"
                onClick={() => setSelectedGenre(genre)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'nova-active-nav-pill text-white'
                    : 'bg-[#11111C] text-[#B0B0C4] hover:text-white hover:bg-white/[0.08] border border-white/[0.07]'
                }`}
              >
                {genre}
              </button>
            );
          })}
        </div>
      )}

      {/* Grid or Empty State */}
      {visibleItems.length === 0 ? (
        <div className="rounded-2xl bg-[#0D0D18] border border-white/[0.08] p-12 text-center max-w-lg mx-auto mt-8">
          <Film className="w-9 h-9 text-[var(--accent-secondary)] mx-auto mb-3 opacity-85" />
          <h2 className="text-base font-semibold text-white mb-1.5">Nothing here yet</h2>
          <p className="text-sm text-[#9999AB] mb-5">{meta.emptyHint}</p>
          <button
            type="button"
            onClick={() => {
              onSearchQueryChange('');
              setSelectedGenre('All');
              setSelectedResolution('All');
              onOpenLibrary();
            }}
            className="nova-accent-gradient-btn px-5 py-2.5 rounded-xl text-white text-sm font-semibold transition-all"
          >
            {t('nav.mediaLibrary')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {visibleItems.map((item) => {
            const inList = myListIds.includes(item.id);
            const fav = favoriteIds.includes(item.id);
            const progress = getEffectiveWatchProgress(item, progressMap);
            const displayImage = item.customPosterDataUrl || item.image;

            return (
              <article
                key={item.id}
                className="nova-card-hover group rounded-xl overflow-hidden bg-[#11111C] border transition-all duration-200 hover:-translate-y-0.5 flex flex-col"
              >
                <div className="relative aspect-video overflow-hidden">
                  <button
                    type="button"
                    onClick={() => onInspectItem(item)}
                    aria-label={`Inspect ${item.title}`}
                    className="w-full h-full block text-left"
                  >
                    <CinematicArtwork
                      image={displayImage}
                      variant={item.artworkVariant}
                      alt={item.title}
                      className="w-full h-full"
                      imgClassName="object-cover object-center group-hover:scale-105 transition-transform duration-300"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => onPlayItem(item)}
                    aria-label={`Play ${item.title}`}
                    className="nova-play-badge-hover absolute right-3 bottom-3 w-8 h-8 rounded-full bg-white/95 text-[#050509] flex items-center justify-center shadow-lg transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  </button>

                  {progress > 0 && (
                    <div className="absolute bottom-0 inset-x-0 h-[3px] bg-white/15">
                      <div
                        className="nova-progress-fill h-full"
                        style={{ width: `${Math.min(100, progress)}%` }}
                      />
                    </div>
                  )}
                </div>

                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <button
                      type="button"
                      onClick={() => onInspectItem(item)}
                      className="text-left text-[14px] font-semibold text-[#F5F5FA] hover:text-[var(--accent-soft)] transition-colors line-clamp-1"
                    >
                      {item.title}
                    </button>
                    <div className="text-[11.5px] text-[#9999AB] mt-0.5">
                      {item.year} · {item.duration} · {item.genres[0]}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                    <CapabilityBadges badges={item.badges.slice(0, 3)} size="xs" />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleMyList(item)}
                        aria-label={
                          inList
                            ? `Remove ${item.title} from Watch Later`
                            : `Add ${item.title} to Watch Later`
                        }
                        className={`p-1.5 rounded-lg transition-colors ${
                          inList
                            ? 'text-[var(--accent-soft)] bg-[rgba(var(--accent-rgb),0.2)]'
                            : 'text-[#9999AB] hover:text-white hover:bg-white/[0.07]'
                        }`}
                      >
                        {inList ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(item)}
                        aria-label={fav ? `Unfavorite ${item.title}` : `Favorite ${item.title}`}
                        className={`p-1.5 rounded-lg transition-colors ${
                          fav
                            ? 'text-rose-400 bg-rose-500/15'
                            : 'text-[#9999AB] hover:text-white hover:bg-white/[0.07]'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${fav ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface SeriesGroupedViewProps {
  items: MediaItem[];
  progressMap: Record<string, PlaybackProgressRecord>;
  myListIds: string[];
  favoriteIds: string[];
  isImporting: boolean;
  onImportFiles: (files: FileList, target: ImportCategoryTarget) => void;
  onPlayItem: (item: MediaItem) => void;
  onInspectItem: (item: MediaItem) => void;
  onToggleMyList: (item: MediaItem) => void;
  onToggleFavorite: (item: MediaItem) => void;
  onChangeCategory: (item: MediaItem, nextCategory: MediaCategory) => void;
}

export const SeriesGroupedView: React.FC<SeriesGroupedViewProps> = ({
  items,
  progressMap,
  myListIds,
  favoriteIds,
  isImporting,
  onImportFiles,
  onPlayItem,
  onInspectItem,
  onToggleMyList,
  onToggleFavorite,
  onChangeCategory,
}) => {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [selectedSeasons, setSelectedSeasons] = useState<Record<string, number>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const seriesGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? items.filter((item) =>
          [item.seriesName ?? '', item.title, item.fileName ?? '', ...item.genres]
            .join(' ')
            .toLowerCase()
            .includes(q)
        )
      : items;
    return groupSeriesEpisodes(filtered);
  }, [items, query]);

  return (
    <div
      data-testid="series-grouped-view"
      className="px-7 lg:px-9 pt-20 pb-28 max-w-[1380px] space-y-6"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,.mp4,.mkv,.avi,.mov,.webm,.flv,.wmv,.m4v,.ts"
        multiple
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportFiles(e.target.files, 'series');
          }
          e.target.value = '';
        }}
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportFiles(e.target.files, 'series');
          }
          e.target.value = '';
        }}
        className="hidden"
        aria-hidden="true"
      />

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span
              aria-hidden="true"
              className="nova-accent-bar w-[3px] h-5 rounded-full"
            />
            <h1 className="text-2xl font-bold tracking-tight text-[#F5F5FA]">{t('nav.series')}</h1>
            <span className="text-xs font-mono tabular-nums text-[#9999AB] ms-1">
              ({seriesGroups.length} {seriesGroups.length === 1 ? t('library.show') : t('library.shows')} · {items.length}{' '}
              {items.length === 1 ? t('library.episode') : t('library.episodes')})
            </span>
          </div>
          <p className="text-sm text-[#9999AB]">{t('library.seriesSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-[#9999AB] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('library.filterPlaceholder')}
              aria-label={t('nav.series')}
              className="nova-input-accent w-full ps-9 pe-8 py-2 rounded-xl bg-[#11111C] border border-white/[0.1] text-xs text-[#F5F5FA] placeholder:text-[#78788E]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear filter"
                className="absolute end-2 top-1/2 -translate-y-1/2 p-0.5 text-[#9999AB] hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={isImporting}
            onClick={() => fileInputRef.current?.click()}
            className="nova-accent-gradient-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white whitespace-nowrap transition-all disabled:opacity-60"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{t('library.addEpisodes')}</span>
          </button>

          <button
            type="button"
            disabled={isImporting}
            onClick={() => folderInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#11111C] hover:bg-white/[0.09] border border-white/[0.12] text-xs font-medium text-[#F5F5FA] whitespace-nowrap transition-colors disabled:opacity-60"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[var(--accent-soft)]" />
            <span>{t('library.addSeriesFolder')}</span>
          </button>
        </div>
      </div>

      {/* Grouped Series Cards or Empty State */}
      {seriesGroups.length === 0 ? (
        <div className="rounded-2xl bg-[#0D0D18] border border-white/[0.08] p-12 text-center max-w-lg mx-auto mt-8">
          <Tv className="w-9 h-9 text-[var(--accent-secondary)] mx-auto mb-3 opacity-85" />
          <h2 className="text-base font-semibold text-white mb-1.5">{t('nav.series')}</h2>
          <p className="text-sm text-[#9999AB] mb-5">{t('library.noSeries')}</p>
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="nova-accent-gradient-btn px-4 py-2.5 rounded-xl text-white text-sm font-semibold"
            >
              {t('library.addEpisodes')}
            </button>
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.12] text-[#F5F5FA] text-sm font-medium"
            >
              {t('home.addFolder')}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {seriesGroups.map((group) => {
            const activeSeasonNumber =
              selectedSeasons[group.seriesName] ?? group.seasons[0]?.seasonNumber ?? 1;
            const currentSeason =
              group.seasons.find((s) => s.seasonNumber === activeSeasonNumber) ?? group.seasons[0];

            return (
              <section
                key={group.seriesName}
                data-testid={`series-group-${group.seriesName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                className="nova-glass-card rounded-2xl border border-white/[0.09] p-5 space-y-4"
              >
                {/* Series Header + Season Switcher */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.07]">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[rgba(var(--accent-rgb),0.2)] border border-[rgba(var(--accent-secondary-rgb),0.4)] flex items-center justify-center shrink-0">
                      <Layers className="w-4 h-4 text-[var(--accent-soft)]" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-lg font-bold text-[#F5F5FA] truncate">
                        {group.seriesName}
                      </h2>
                      <p className="text-xs text-[#9999AB] font-mono tabular-nums">
                        {group.seasons.length}{' '}
                        {group.seasons.length === 1 ? t('library.season') : t('library.seasons')} · {group.totalEpisodes}{' '}
                        {group.totalEpisodes === 1 ? t('library.episode') : t('library.episodes')} · {group.year}
                      </p>
                    </div>
                  </div>

                  {/* Season Tabs */}
                  <div className="flex items-center gap-1.5 flex-wrap" role="tablist">
                    {group.seasons.map((season) => {
                      const active = season.seasonNumber === currentSeason?.seasonNumber;
                      return (
                        <button
                          key={season.seasonNumber}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() =>
                            setSelectedSeasons((prev) => ({
                              ...prev,
                              [group.seriesName]: season.seasonNumber,
                            }))
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                            active
                              ? 'bg-[var(--accent-primary)] border-[var(--accent-secondary)] text-white'
                              : 'bg-[#0B0B14] border-white/[0.08] text-[#B4B4C6] hover:text-white'
                          }`}
                        >
                          {t('library.season')} {season.seasonNumber}{' '}
                          <span className="opacity-70 font-mono">({season.episodes.length})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Episodes Grid for Selected Season */}
                {currentSeason && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {currentSeason.episodes.map((ep, idx) => {
                      const inList = myListIds.includes(ep.id);
                      const fav = favoriteIds.includes(ep.id);
                      const progress = getEffectiveWatchProgress(ep, progressMap);
                      const epNum = ep.episodeNumber ?? idx + 1;
                      const epCode = `S${String(currentSeason.seasonNumber).padStart(2, '0')}E${String(epNum).padStart(2, '0')}`;

                      return (
                        <article
                          key={ep.id}
                          className="nova-card-hover group rounded-xl overflow-hidden bg-[#0E0E18] border transition-all duration-200 flex flex-col"
                        >
                          <div className="relative aspect-video overflow-hidden">
                            <button
                              type="button"
                              onClick={() => onInspectItem(ep)}
                              aria-label={`Inspect ${ep.title}`}
                              className="w-full h-full block text-left"
                            >
                              <CinematicArtwork
                                image={ep.customPosterDataUrl || ep.image}
                                variant={ep.artworkVariant}
                                alt={ep.title}
                                className="w-full h-full"
                                imgClassName="object-cover object-center group-hover:scale-105 transition-transform duration-300"
                              />
                              <div
                                aria-hidden="true"
                                className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent"
                              />
                            </button>

                            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[rgba(var(--accent-rgb),0.85)] border border-[rgba(var(--accent-secondary-rgb),0.45)] font-mono text-[10.5px] font-semibold text-white">
                              {epCode}
                            </span>

                            <button
                              type="button"
                              onClick={() => onPlayItem(ep)}
                              aria-label={`Play ${ep.title}`}
                              className="nova-play-badge-hover absolute right-3 bottom-3 w-8 h-8 rounded-full bg-white/95 text-[#050509] flex items-center justify-center shadow-lg transition-colors"
                            >
                              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                            </button>

                            {progress > 0 && (
                              <div className="absolute bottom-0 inset-x-0 h-[3px] bg-white/15">
                                <div
                                  className="nova-progress-fill h-full"
                                  style={{ width: `${Math.min(100, progress)}%` }}
                                />
                              </div>
                            )}
                          </div>

                          <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                            <div>
                              <button
                                type="button"
                                onClick={() => onInspectItem(ep)}
                                className="text-left text-[13.5px] font-semibold text-[#F5F5FA] hover:text-[var(--accent-soft)] transition-colors line-clamp-1"
                              >
                                {ep.title}
                              </button>
                              <div className="text-[11px] text-[#9999AB] mt-0.5 font-mono">
                                {ep.duration} · {resolveItemResolutionTier(ep)}
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                              <button
                                type="button"
                                onClick={() => onChangeCategory(ep, 'movie')}
                                className="text-[10.5px] text-[#9999AB] hover:text-[var(--accent-soft)] transition-colors"
                                title={t('library.moveToMovies')}
                              >
                                {t('library.moveToMovies')}
                              </button>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onToggleMyList(ep)}
                                  aria-label={
                                    inList
                                      ? `Remove ${ep.title} from Watch Later`
                                      : `Add ${ep.title} to Watch Later`
                                  }
                                  className={`p-1.5 rounded-lg transition-colors ${
                                    inList
                                      ? 'text-[var(--accent-soft)] bg-[rgba(var(--accent-rgb),0.2)]'
                                      : 'text-[#9999AB] hover:text-white hover:bg-white/[0.07]'
                                  }`}
                                >
                                  {inList ? (
                                    <Check className="w-3.5 h-3.5" />
                                  ) : (
                                    <Plus className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onToggleFavorite(ep)}
                                  aria-label={fav ? `Unfavorite ${ep.title}` : `Favorite ${ep.title}`}
                                  className={`p-1.5 rounded-lg transition-colors ${
                                    fav
                                      ? 'text-rose-400 bg-rose-500/15'
                                      : 'text-[#9999AB] hover:text-white hover:bg-white/[0.07]'
                                  }`}
                                >
                                  <Heart className={`w-3.5 h-3.5 ${fav ? 'fill-current' : ''}`} />
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface PlaylistsViewProps {
  playlists: PlaylistItem[];
  catalog: MediaItem[];
  onCreatePlaylist: (name: string) => void;
  onRenamePlaylist: (playlistId: string, newName: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onAddMediaToPlaylist: (playlistId: string, mediaId: string) => void;
  onRemoveMediaFromPlaylist: (playlistId: string, mediaId: string) => void;
  onPlayItem: (item: MediaItem) => void;
  onInspectItem: (item: MediaItem) => void;
}

export const PlaylistsView: React.FC<PlaylistsViewProps> = ({
  playlists,
  catalog,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onAddMediaToPlaylist,
  onRemoveMediaFromPlaylist,
  onPlayItem,
  onInspectItem,
}) => {
  const { t } = useI18n();
  const [newName, setNewName] = useState('');
  const [error, setError] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [addingToPlaylistId, setAddingToPlaylistId] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setError('Enter a playlist name to create one.');
      return;
    }
    onCreatePlaylist(trimmed);
    setNewName('');
    setError('');
  };

  const commitRename = (playlistId: string) => {
    const trimmed = renameValue.trim();
    if (trimmed) {
      onRenamePlaylist(playlistId, trimmed);
    }
    setRenamingId(null);
    setRenameValue('');
  };

  return (
    <div className="px-7 lg:px-9 pt-20 pb-28 max-w-[1320px] space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="nova-accent-bar w-[3px] h-5 rounded-full" />
            <h1 className="text-2xl font-bold text-[#F5F5FA]">{t('nav.playlists')}</h1>
            <span className="text-xs font-mono text-[#9999AB]">({playlists.length})</span>
          </div>
          <p className="text-sm text-[#9999AB]">
            Create, rename, delete playlists and curate items from your library
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex items-start gap-2">
          <div>
            <input
              type="text"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (error) setError('');
              }}
              placeholder="New playlist name..."
              aria-label="New playlist name"
              className="nova-input-accent w-56 px-3.5 py-2 rounded-xl bg-[#11111C] border border-white/[0.1] text-sm text-white placeholder:text-[#78788E]"
            />
            {error && <p className="text-xs text-rose-400 mt-1">{error}</p>}
          </div>
          <button
            type="submit"
            className="nova-accent-gradient-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-white whitespace-nowrap shrink-0 transition-all"
          >
            <FolderPlus className="w-4 h-4" />
            <span>Create</span>
          </button>
        </form>
      </div>

      {playlists.length === 0 ? (
        <div className="rounded-2xl bg-[#0D0D18] border border-white/[0.08] p-12 text-center max-w-lg mx-auto mt-8">
          <FolderPlus className="w-9 h-9 text-[var(--accent-secondary)] mx-auto mb-3 opacity-85" />
          <h2 className="text-base font-semibold text-white mb-1.5">No playlists yet</h2>
          <p className="text-sm text-[#9999AB]">
            Enter a name above to create your first custom movie or music playlist.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {playlists.map((pl) => {
            const items = pl.mediaIds
              .map((id) => catalog.find((m) => m.id === id))
              .filter((m): m is MediaItem => Boolean(m));
            const lead = items[0];
            const isRenaming = renamingId === pl.id;
            const isAdding = addingToPlaylistId === pl.id;
            const availableToAdd = catalog.filter((m) => !pl.mediaIds.includes(m.id));

            return (
              <div
                key={pl.id}
                data-testid={`playlist-card-${pl.id}`}
                className="rounded-2xl bg-[#11111C] border border-white/[0.08] p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {isRenaming ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(pl.id);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          autoFocus
                          aria-label="Rename playlist input"
                          className="nova-input-accent flex-1 px-2.5 py-1 rounded-lg bg-[#0B0B14] border border-[var(--accent-secondary)] text-sm text-white"
                        />
                        <button
                          type="button"
                          onClick={() => commitRename(pl.id)}
                          className="px-2.5 py-1 rounded-lg bg-[var(--accent-primary)] text-xs font-medium text-white"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <>
                        <h2 className="text-base font-semibold text-white truncate">{pl.name}</h2>
                        <p className="text-xs text-[#9999AB] mt-0.5">
                          {items.length} {items.length === 1 ? 'item' : 'items'} · {pl.description}
                        </p>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {lead && (
                      <button
                        type="button"
                        onClick={() => onPlayItem(lead)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#ECECF4] text-[#050509] text-xs font-semibold"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Play</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setAddingToPlaylistId(isAdding ? null : pl.id)}
                      aria-label={`Add items to ${pl.name}`}
                      title="Add media item"
                      className={`p-1.5 rounded-lg border transition-colors ${
                        isAdding
                          ? 'bg-[rgba(var(--accent-rgb),0.3)] border-[var(--accent-secondary)] text-white'
                          : 'bg-white/[0.05] border-white/[0.08] text-[#C8C8D8] hover:text-white'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(pl.id);
                        setRenameValue(pl.name);
                      }}
                      aria-label={`Rename ${pl.name}`}
                      title="Rename playlist"
                      className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[#C8C8D8] hover:text-white transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePlaylist(pl.id)}
                      aria-label={`Delete ${pl.name}`}
                      title="Delete playlist"
                      className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-rose-500/20 border border-white/[0.08] text-[#C8C8D8] hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline Add Media Item Picker */}
                {isAdding && (
                  <div className="rounded-xl bg-[#0B0B14] border border-[rgba(var(--accent-secondary-rgb),0.35)] p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--accent-tint)]">Add Media to “{pl.name}”</span>
                      <button
                        type="button"
                        onClick={() => setAddingToPlaylistId(null)}
                        className="text-[#9999AB] hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {availableToAdd.length === 0 ? (
                      <p className="text-xs text-[#9999AB]">
                        {catalog.length === 0
                          ? 'Import local media files first to add them to playlists.'
                          : 'All library items are already in this playlist.'}
                      </p>
                    ) : (
                      <div className="max-h-36 overflow-y-auto nova-scroll space-y-1">
                        {availableToAdd.map((media) => (
                          <button
                            key={media.id}
                            type="button"
                            onClick={() => onAddMediaToPlaylist(pl.id, media.id)}
                            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-white/[0.08] text-xs text-left text-[#D8D8E8] hover:text-white transition-colors"
                          >
                            <span className="truncate">{media.title}</span>
                            <span className="text-[11px] text-[var(--accent-soft)] font-medium shrink-0 ml-2">
                              + Add
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {items.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {items.map((m) => (
                      <div
                        key={m.id}
                        className="nova-card-hover group relative aspect-video rounded-lg overflow-hidden border"
                      >
                        <button
                          type="button"
                          onClick={() => onInspectItem(m)}
                          className="w-full h-full block"
                        >
                          <CinematicArtwork
                            image={m.customPosterDataUrl || m.image}
                            variant={m.artworkVariant}
                            alt={m.title}
                            className="w-full h-full"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
                          <span className="absolute bottom-1.5 left-2 right-2 text-[11px] font-medium text-white truncate text-left">
                            {m.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveMediaFromPlaylist(pl.id, m.id)}
                          aria-label={`Remove ${m.title} from ${pl.name}`}
                          title="Remove from playlist"
                          className="absolute top-1 right-1 p-1 rounded-md bg-black/70 hover:bg-rose-500 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#9999AB] py-4 border-t border-white/[0.06]">
                    Empty playlist — click the + button above to add titles from your library.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

