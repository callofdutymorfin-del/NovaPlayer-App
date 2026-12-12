import React, { useMemo, useState } from 'react';
import {
  Check,
  Film,
  Heart,
  Play,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  MediaItem,
  PlaybackProgressRecord,
  ResolutionTier,
  SearchFilterState,
} from '../types/media';
import {
  filterAndSortMedia,
  getEffectiveWatchProgress,
  resolveItemResolutionTier,
} from '../library/mediaMetadata';
import { useI18n } from '../i18n/I18nContext';
import { CapabilityBadges } from './CapabilityBadges';
import { CinematicArtwork } from './CinematicArtwork';

interface SearchViewProps {
  items: MediaItem[];
  initialQuery: string;
  onQueryChange: (q: string) => void;
  progressMap: Record<string, PlaybackProgressRecord>;
  myListIds: string[];
  favoriteIds: string[];
  onPlayItem: (item: MediaItem) => void;
  onInspectItem: (item: MediaItem) => void;
  onToggleMyList: (item: MediaItem) => void;
  onToggleFavorite: (item: MediaItem) => void;
}

const DEFAULT_FILTERS: Omit<SearchFilterState, 'query'> = {
  category: 'All',
  genre: 'All',
  resolution: 'All',
  duration: 'All',
  watchStatus: 'All',
  sortBy: 'added',
};

export const SearchView: React.FC<SearchViewProps> = ({
  items,
  initialQuery,
  onQueryChange,
  progressMap,
  myListIds,
  favoriteIds,
  onPlayItem,
  onInspectItem,
  onToggleMyList,
  onToggleFavorite,
}) => {
  const { t } = useI18n();
  const [category, setCategory] = useState<SearchFilterState['category']>(DEFAULT_FILTERS.category);
  const [genre, setGenre] = useState<string>(DEFAULT_FILTERS.genre);
  const [resolution, setResolution] = useState<'All' | ResolutionTier>(DEFAULT_FILTERS.resolution);
  const [duration, setDuration] = useState<SearchFilterState['duration']>(DEFAULT_FILTERS.duration);
  const [watchStatus, setWatchStatus] = useState<SearchFilterState['watchStatus']>(
    DEFAULT_FILTERS.watchStatus
  );
  const [sortBy, setSortBy] = useState<SearchFilterState['sortBy']>(DEFAULT_FILTERS.sortBy);

  const genres = useMemo(() => {
    const set = new Set<string>();
    items.forEach((m) => m.genres.forEach((g) => set.add(g)));
    return ['All', ...Array.from(set).sort()];
  }, [items]);

  const results = useMemo(
    () =>
      filterAndSortMedia({
        items,
        filters: {
          query: initialQuery,
          category,
          genre,
          resolution,
          duration,
          watchStatus,
          sortBy,
        },
        progressMap,
        favoriteIds,
      }),
    [items, initialQuery, category, genre, resolution, duration, watchStatus, sortBy, progressMap, favoriteIds]
  );

  const hasActiveFilters =
    Boolean(initialQuery.trim()) ||
    category !== 'All' ||
    genre !== 'All' ||
    resolution !== 'All' ||
    duration !== 'All' ||
    watchStatus !== 'All';

  const resetAll = () => {
    onQueryChange('');
    setCategory('All');
    setGenre('All');
    setResolution('All');
    setDuration('All');
    setWatchStatus('All');
    setSortBy('added');
  };

  return (
    <div className="px-7 lg:px-9 pt-20 pb-28 max-w-[1380px] space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span
              aria-hidden="true"
              className="nova-accent-bar w-[3px] h-5 rounded-full"
            />
            <h1 className="text-2xl font-bold tracking-tight text-[#F5F5FA]">{t('nav.search')}</h1>
            <span
              data-testid="search-results-count"
              className="text-xs font-mono tabular-nums text-[#9999AB] ms-1"
            >
              ({results.length})
            </span>
          </div>
          <p className="text-sm text-[#9999AB]">
            Instant search by title, filename, release year, genre, resolution, duration, or watch status.
          </p>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#11111C] hover:bg-white/[0.08] border border-white/[0.1] text-xs font-medium text-[#C8C8D8] hover:text-white self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        )}
      </div>

      {/* Main Search Input + Multi-Facet Filter Bar */}
      <div className="nova-glass-card rounded-2xl border border-white/[0.09] p-4 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--accent-secondary)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            autoFocus
            value={initialQuery}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search by title, filename (.mkv / .mp4), year (2024), genre, or director…"
            aria-label="Instant media search"
            data-testid="advanced-search-input"
            className="nova-input-accent w-full pl-11 pr-10 py-3 rounded-xl bg-[#090913] border border-white/[0.12] text-sm text-white placeholder:text-[#78788E] transition-all"
          />
          {initialQuery && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Clear search text"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#9999AB] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {/* Category Filter */}
          <div>
            <label htmlFor="filter-category" className="block text-[11px] font-medium text-[#9999AB] mb-1">
              Category
            </label>
            <select
              id="filter-category"
              value={category ?? 'All'}
              onChange={(e) => setCategory(e.target.value as SearchFilterState['category'])}
              className="nova-input-accent w-full px-3 py-2 rounded-xl bg-[#0B0B14] border border-white/[0.1] text-xs text-white"
            >
              <option value="All">All Categories</option>
              <option value="movie">Movies</option>
              <option value="series">Series</option>
              <option value="music-video">Music Videos</option>
            </select>
          </div>

          {/* Resolution Filter */}
          <div>
            <label htmlFor="filter-resolution" className="block text-[11px] font-medium text-[#9999AB] mb-1">
              Resolution
            </label>
            <select
              id="filter-resolution"
              value={resolution}
              onChange={(e) => setResolution(e.target.value as 'All' | ResolutionTier)}
              className="nova-input-accent w-full px-3 py-2 rounded-xl bg-[#0B0B14] border border-white/[0.1] text-xs text-white"
            >
              <option value="All">All Resolutions</option>
              <option value="4K">4K Ultra HD</option>
              <option value="2K">2K QHD</option>
              <option value="1080p">1080p Full HD</option>
              <option value="720p">720p HD</option>
              <option value="SD">SD</option>
              <option value="Audio">Audio Only</option>
            </select>
          </div>

          {/* Duration Filter */}
          <div>
            <label htmlFor="filter-duration" className="block text-[11px] font-medium text-[#9999AB] mb-1">
              Duration
            </label>
            <select
              id="filter-duration"
              value={duration}
              onChange={(e) => setDuration(e.target.value as SearchFilterState['duration'])}
              className="nova-input-accent w-full px-3 py-2 rounded-xl bg-[#0B0B14] border border-white/[0.1] text-xs text-white"
            >
              <option value="All">Any Duration</option>
              <option value="Short">Short (&lt; 45 min)</option>
              <option value="Medium">Feature (45–120 min)</option>
              <option value="Long">Epic (&gt; 2 hours)</option>
            </select>
          </div>

          {/* Watch Status Filter */}
          <div>
            <label htmlFor="filter-watch-status" className="block text-[11px] font-medium text-[#9999AB] mb-1">
              Watch Status
            </label>
            <select
              id="filter-watch-status"
              value={watchStatus}
              onChange={(e) => setWatchStatus(e.target.value as SearchFilterState['watchStatus'])}
              className="nova-input-accent w-full px-3 py-2 rounded-xl bg-[#0B0B14] border border-white/[0.1] text-xs text-white"
            >
              <option value="All">All Statuses</option>
              <option value="Unwatched">Unwatched</option>
              <option value="Partially Watched">Partially Watched</option>
              <option value="Favorites">Favorites Only</option>
            </select>
          </div>

          {/* Genre Filter */}
          <div>
            <label htmlFor="filter-genre" className="block text-[11px] font-medium text-[#9999AB] mb-1">
              Genre
            </label>
            <select
              id="filter-genre"
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="nova-input-accent w-full px-3 py-2 rounded-xl bg-[#0B0B14] border border-white/[0.1] text-xs text-white"
            >
              {genres.map((g) => (
                <option key={g} value={g}>
                  {g === 'All' ? 'All Genres' : g}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Filter */}
          <div>
            <label htmlFor="filter-sort" className="block text-[11px] font-medium text-[#9999AB] mb-1">
              Sort By
            </label>
            <select
              id="filter-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SearchFilterState['sortBy'])}
              className="nova-input-accent w-full px-3 py-2 rounded-xl bg-[#0B0B14] border border-white/[0.1] text-xs text-white"
            >
              <option value="added">Recently Added</option>
              <option value="title">Title (A–Z)</option>
              <option value="year">Release Year (Newest)</option>
              <option value="duration">Duration (Longest)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results Grid */}
      {results.length === 0 ? (
        <div className="rounded-2xl bg-[#0D0D18] border border-white/[0.08] p-12 text-center max-w-lg mx-auto">
          <Film className="w-9 h-9 text-[var(--accent-secondary)] mx-auto mb-3 opacity-85" />
          <h2 className="text-base font-semibold text-white mb-1.5">No matching media found</h2>
          <p className="text-sm text-[#9999AB] mb-5">
            Try clearing a resolution, duration, or watch status filter, or searching another title.
          </p>
          <button
            type="button"
            onClick={resetAll}
            className="px-5 py-2.5 rounded-xl bg-white hover:bg-[#ECECF4] text-[#050509] text-sm font-semibold transition-colors"
          >
            Reset Search Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {results.map((item) => {
            const inList = myListIds.includes(item.id);
            const fav = favoriteIds.includes(item.id);
            const progress = getEffectiveWatchProgress(item, progressMap);
            const resTier = resolveItemResolutionTier(item);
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

                  {item.badges.length > 0 ? (
                    <div className="absolute top-2.5 start-2.5">
                      <CapabilityBadges badges={item.badges.slice(0, 2)} size="xs" />
                    </div>
                  ) : (
                    <span className="absolute top-2.5 start-2.5 px-1.5 py-0.5 rounded bg-black/70 border border-white/20 text-[10px] font-mono font-semibold text-[#E4E4F0]">
                      {resTier}
                    </span>
                  )}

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
                    <div className="text-[11.5px] text-[#9999AB] mt-0.5 truncate">
                      {item.year} · {item.duration} · {item.genres[0] || item.category}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                    <span className="text-[11px] font-mono text-[#B0B0C4]">
                      {progress > 0 ? `${progress}% watched` : 'Unwatched'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleMyList(item)}
                        aria-label={inList ? `Remove ${item.title} from Watch Later` : `Add ${item.title} to Watch Later`}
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
