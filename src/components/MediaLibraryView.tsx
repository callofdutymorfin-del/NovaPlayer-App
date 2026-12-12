import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit3,
  FileVideo,
  FolderInput,
  FolderOpen,
  Heart,
  Image as ImageIcon,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ImportCategoryTarget,
  MediaCategory,
  MediaItem,
  PlaybackProgressRecord,
} from '../types/media';
import {
  formatFileSize,
  getEffectiveWatchProgress,
  resolveItemResolutionTier,
} from '../library/mediaMetadata';
import { useI18n } from '../i18n/I18nContext';
import { CinematicArtwork } from './CinematicArtwork';

interface MediaLibraryViewProps {
  items: MediaItem[];
  progressMap: Record<string, PlaybackProgressRecord>;
  myListIds: string[];
  favoriteIds: string[];
  isImporting: boolean;
  importTarget: ImportCategoryTarget;
  onChangeImportTarget: (target: ImportCategoryTarget) => void;
  onImportFiles: (files: FileList, target: ImportCategoryTarget) => void;
  onRescanLibrary: () => void;
  onUpdateMediaItem: (id: string, patch: Partial<MediaItem>, newPosterDataUrl?: string) => void;
  onRemoveLibraryItem: (id: string) => void;
  onPlayItem: (item: MediaItem) => void;
  onInspectItem: (item: MediaItem) => void;
  onToggleMyList: (item: MediaItem) => void;
  onToggleFavorite: (item: MediaItem) => void;
  onOpenPosterStudio: (item: MediaItem) => void;
}

type LibraryScope = 'all' | 'movies' | 'series' | 'duplicates';

export const MediaLibraryView: React.FC<MediaLibraryViewProps> = ({
  items,
  progressMap,
  myListIds,
  favoriteIds,
  isImporting,
  importTarget,
  onChangeImportTarget,
  onImportFiles,
  onRescanLibrary,
  onUpdateMediaItem,
  onRemoveLibraryItem,
  onPlayItem,
  onInspectItem,
  onToggleMyList,
  onToggleFavorite,
  onOpenPosterStudio,
}) => {
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const [scope, setScope] = useState<LibraryScope>('all');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'added' | 'title' | 'year' | 'duration'>('added');
  const [editingItem, setEditingItem] = useState<MediaItem | null>(null);

  const moviesCount = useMemo(() => items.filter((i) => i.category === 'movie').length, [items]);
  const seriesCount = useMemo(() => items.filter((i) => i.category === 'series').length, [items]);
  const duplicateCount = useMemo(() => items.filter((i) => i.isDuplicate).length, [items]);

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = items.filter((item) => {
      if (scope === 'movies' && item.category !== 'movie') return false;
      if (scope === 'series' && item.category !== 'series') return false;
      if (scope === 'duplicates' && !item.isDuplicate) return false;
      if (!q) return true;
      return [
        item.title,
        item.seriesName ?? '',
        item.fileName ?? '',
        String(item.year),
        item.director,
        ...item.genres,
        ...item.badges,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'year') return b.year - a.year;
      if (sortBy === 'duration') return b.durationSeconds - a.durationSeconds;
      return (b.addedAt ?? 0) - (a.addedAt ?? 0);
    });
  }, [items, scope, query, sortBy]);

  return (
    <div className="px-7 lg:px-9 pt-20 pb-28 max-w-[1380px] space-y-6">
      {/* Hidden File & Folder Inputs */}
      <input
        ref={fileInputRef}
        data-testid="library-import-files-input"
        type="file"
        accept="video/*,audio/*,.mkv,.mp4,.webm,.mov,.avi,.flv,.wmv,.m4v,.ts,.mp3,.flac,.wav,.m4a"
        multiple
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportFiles(e.target.files, importTarget);
          }
          e.target.value = '';
        }}
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={folderInputRef}
        data-testid="library-import-folder-input"
        type="file"
        multiple
        {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportFiles(e.target.files, importTarget);
          }
          e.target.value = '';
        }}
        className="hidden"
        aria-hidden="true"
      />

      {/* Header + Import / Folder / Rescan Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 mb-1">
            <span
              aria-hidden="true"
              className="nova-accent-bar w-[3px] h-5 rounded-full"
            />
            <h1 className="text-2xl font-bold tracking-tight text-[#F5F5FA]">
              {t('nav.mediaLibrary')}
            </h1>
            <span className="text-xs font-mono tabular-nums text-[#9999AB] ms-1">
              ({items.length})
            </span>
          </div>
          <p className="text-sm text-[#9999AB]">{t('home.dropHint')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Import Destination Selector (Auto / Movies / Series) */}
          <div
            data-testid="library-import-target"
            role="group"
            aria-label="Import category target"
            className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-[#0C0C16] border border-white/[0.1]"
          >
            {(
              [
                { id: 'auto', label: t('home.autoDetect') },
                { id: 'movie', label: t('nav.movies') },
                { id: 'series', label: t('nav.series') },
              ] as Array<{ id: ImportCategoryTarget; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={importTarget === opt.id}
                onClick={() => onChangeImportTarget(opt.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  importTarget === opt.id
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'text-[#B0B0C4] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={isImporting}
            onClick={() => fileInputRef.current?.click()}
            className="nova-accent-gradient-btn inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all disabled:opacity-60"
          >
            <FolderOpen className="w-4 h-4" />
            <span>{isImporting ? t('home.importing') : t('home.addFiles')}</span>
          </button>

          <button
            type="button"
            disabled={isImporting}
            onClick={() => folderInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#11111C] hover:bg-white/[0.1] border border-white/[0.12] text-xs sm:text-sm font-medium text-[#F5F5FA] whitespace-nowrap shrink-0 transition-colors disabled:opacity-60"
          >
            <FolderInput className="w-4 h-4 text-[var(--accent-soft)]" />
            <span>{t('home.addFolder')}</span>
          </button>

          <button
            type="button"
            onClick={onRescanLibrary}
            aria-label="Rescan media library"
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#11111C] hover:bg-white/[0.1] border border-white/[0.12] text-xs sm:text-sm font-medium text-[#D8D8E8] hover:text-white whitespace-nowrap shrink-0 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Rescan</span>
          </button>
        </div>
      </div>

      {/* Duplicate Indicator Notice (when duplicates exist) */}
      {duplicateCount > 0 && (
        <div
          data-testid="library-duplicate-banner"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-400/35 text-xs text-amber-200"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong>{duplicateCount}</strong> duplicate{' '}
              {duplicateCount === 1 ? 'entry' : 'entries'} detected by filename &amp; file size.
              Removing duplicates only clears the library entry—your original files stay untouched.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setScope(scope === 'duplicates' ? 'all' : 'duplicates')}
            className="px-3 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-100 font-medium whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            {scope === 'duplicates' ? 'Show All Items' : 'View Duplicates'}
          </button>
        </div>
      )}

      {/* Filter Scope Tabs + Search + Sort Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'all', label: `All Media (${items.length})` },
              { id: 'movies', label: `Movies (${moviesCount})` },
              { id: 'series', label: `Series (${seriesCount})` },
              { id: 'duplicates', label: `Duplicates (${duplicateCount})` },
            ] as Array<{ id: LibraryScope; label: string }>
          ).map((tab) => {
            const active = scope === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border ${
                  active
                    ? 'bg-[var(--accent-primary)] border-[var(--accent-secondary)] text-white'
                    : 'bg-[#11111C] border-white/[0.08] text-[#B0B0C4] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#9999AB] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter title, filename, year..."
              aria-label="Filter media library"
              className="nova-input-accent w-full pl-9 pr-3 py-2 rounded-xl bg-[#11111C] border border-white/[0.1] text-xs text-[#F5F5FA] placeholder:text-[#78788E]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'added' | 'title' | 'year' | 'duration')
            }
            aria-label="Sort media library"
            className="nova-input-accent px-3 py-2 rounded-xl bg-[#11111C] border border-white/[0.1] text-xs text-white"
          >
            <option value="added">Sort: Recently Added</option>
            <option value="title">Sort: Title (A–Z)</option>
            <option value="year">Sort: Release Year</option>
            <option value="duration">Sort: Duration</option>
          </select>
        </div>
      </div>

      {/* Media Grid */}
      {visibleItems.length === 0 ? (
        <div className="rounded-2xl bg-[#0D0D18] border border-dashed border-white/[0.14] p-12 text-center max-w-xl mx-auto">
          <FileVideo className="w-10 h-10 text-[var(--accent-secondary)] mx-auto mb-3 opacity-85" />
          <h2 className="text-base font-semibold text-white mb-1.5">
            {scope === 'movies'
              ? 'No movies imported yet'
              : scope === 'series'
                ? 'No series episodes imported yet'
                : scope === 'duplicates'
                  ? 'No duplicate entries found'
                  : 'Your library is empty'}
          </h2>
          <p className="text-sm text-[#9999AB] mb-5">
            Click Import Files / Import Folder above or drop video and audio files anywhere on NovaPlayer.
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-5 py-2.5 rounded-xl bg-white hover:bg-[#ECECF4] text-[#050509] text-sm font-semibold transition-colors"
          >
            Import Local Files
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {visibleItems.map((item) => {
            const inList = myListIds.includes(item.id);
            const fav = favoriteIds.includes(item.id);
            const progress = getEffectiveWatchProgress(item, progressMap);
            const resTier = resolveItemResolutionTier(item);
            const displayImage = item.customPosterDataUrl || item.image;

            return (
              <article
                key={item.id}
                data-testid={`library-card-${item.id}`}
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

                  {/* Top-left honest resolution + category + optional Duplicate badge */}
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                        resTier === '4K'
                          ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                          : 'bg-black/70 border-white/20 text-[#E4E4F0]'
                      }`}
                    >
                      {resTier}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[rgba(var(--accent-rgb),0.7)] border border-[rgba(var(--accent-secondary-rgb),0.45)] text-white">
                      {item.category === 'series'
                        ? item.seasonNumber && item.episodeNumber
                          ? `S${String(item.seasonNumber).padStart(2, '0')}E${String(item.episodeNumber).padStart(2, '0')}`
                          : 'Series'
                        : item.category === 'music-video'
                          ? 'Music'
                          : 'Movie'}
                    </span>
                    {item.isDuplicate && (
                      <span
                        data-testid="duplicate-badge"
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/60 text-[10px] font-semibold text-amber-200"
                      >
                        <AlertTriangle className="w-2.5 h-2.5" />
                        Duplicate
                      </span>
                    )}
                  </div>

                  {/* Play button */}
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

                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                  <div>
                    <button
                      type="button"
                      onClick={() => onInspectItem(item)}
                      className="text-left text-[14px] font-semibold text-[#F5F5FA] hover:text-[var(--accent-soft)] transition-colors line-clamp-1"
                    >
                      {item.title}
                    </button>
                    <div className="text-[11.5px] text-[#9999AB] mt-0.5 truncate">
                      {item.year} · {item.duration}
                      {item.fileSizeBytes ? ` · ${formatFileSize(item.fileSizeBytes)}` : ` · ${item.genres[0] || item.category}`}
                    </div>
                    {item.fileName && (
                      <div className="text-[10.5px] font-mono text-[#7C7C96] truncate mt-0.5" title={item.fileName}>
                        {item.fileName}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                    <span className="text-[11px] font-mono text-[#B0B0C4] truncate">
                      {item.badges.slice(0, 3).join(' · ')}
                    </span>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenPosterStudio(item)}
                        aria-label={`Open Poster Studio for ${item.title}`}
                        title="Poster Studio (Extract Frames & Styles)"
                        className="p-1.5 rounded-lg text-[var(--accent-soft)] hover:text-white hover:bg-[rgba(var(--accent-rgb),0.25)] transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingItem(item)}
                        aria-label={`Edit metadata for ${item.title}`}
                        title="Edit Metadata & Artwork"
                        className="p-1.5 rounded-lg text-[#9999AB] hover:text-white hover:bg-white/[0.08] transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleMyList(item)}
                        aria-label={inList ? `Remove ${item.title} from Watch Later` : `Add ${item.title} to Watch Later`}
                        className={`p-1.5 rounded-lg transition-colors ${
                          inList
                            ? 'text-[var(--accent-soft)] bg-[rgba(var(--accent-rgb),0.2)]'
                            : 'text-[#9999AB] hover:text-white hover:bg-white/[0.08]'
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
                            : 'text-[#9999AB] hover:text-white hover:bg-white/[0.08]'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${fav ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveLibraryItem(item.id)}
                        aria-label={`Remove ${item.title} from library`}
                        title="Remove entry from library (source file untouched)"
                        className="p-1.5 rounded-lg text-[#9999AB] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Metadata Editor Modal */}
      {editingItem && (
        <MetadataEditorModal
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onOpenPosterStudio={() => {
            const target = editingItem;
            setEditingItem(null);
            onOpenPosterStudio(target);
          }}
          onSave={(patch, newPosterDataUrl) => {
            onUpdateMediaItem(editingItem.id, patch, newPosterDataUrl);
            setEditingItem(null);
          }}
        />
      )}
    </div>
  );
};

interface MetadataEditorModalProps {
  item: MediaItem;
  onClose: () => void;
  onOpenPosterStudio: () => void;
  onSave: (patch: Partial<MediaItem>, newPosterDataUrl?: string) => void;
}

const MetadataEditorModal: React.FC<MetadataEditorModalProps> = ({
  item,
  onClose,
  onOpenPosterStudio,
  onSave,
}) => {
  const artworkInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState(item.title);
  const [year, setYear] = useState(String(item.year));
  const [category, setCategory] = useState<MediaCategory>(item.category);
  const [seriesName, setSeriesName] = useState(item.seriesName || item.title);
  const [seasonNumber, setSeasonNumber] = useState(String(item.seasonNumber ?? 1));
  const [episodeNumber, setEpisodeNumber] = useState(String(item.episodeNumber ?? 1));
  const [genresText, setGenresText] = useState(item.genres.join(', '));
  const [synopsis, setSynopsis] = useState(item.synopsis);
  const [posterPreview, setPosterPreview] = useState<string | undefined>(
    item.customPosterDataUrl
  );

  const handleArtworkFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPosterPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedYear = Number(year);
    const parsedSeason = Math.max(1, Math.round(Number(seasonNumber) || 1));
    const parsedEpisode = Math.max(1, Math.round(Number(episodeNumber) || 1));
    const cleanedGenres = genresText
      .split(',')
      .map((g) => g.trim())
      .filter(Boolean);

    onSave(
      {
        title: title.trim() || item.title,
        year: Number.isFinite(parsedYear) && parsedYear >= 1900 && parsedYear <= 2100 ? parsedYear : item.year,
        category,
        seriesName: category === 'series' ? seriesName.trim() || title.trim() || item.title : undefined,
        seasonNumber: category === 'series' ? parsedSeason : undefined,
        episodeNumber: category === 'series' ? parsedEpisode : undefined,
        genres: cleanedGenres.length > 0 ? cleanedGenres : ['Uncategorized'],
        synopsis: synopsis.trim(),
        customPosterDataUrl: posterPreview,
      },
      posterPreview
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="metadata-editor-title"
      data-testid="metadata-editor-modal"
      onClick={onClose}
      className="fixed inset-0 z-[65] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[540px] max-h-[88vh] overflow-y-auto nova-scroll rounded-2xl bg-[#0D0D1A] border border-[rgba(var(--accent-secondary-rgb),0.4)] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.88)] space-y-5"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <h2 id="metadata-editor-title" className="text-lg font-bold text-white">
              Edit Media Metadata
            </h2>
            <p className="text-xs text-[#9999AB] mt-0.5">
              Changes are saved to NovaPlayer’s local library database without modifying your source file.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close metadata editor"
            className="p-1.5 rounded-lg text-[#9999AB] hover:text-white hover:bg-white/[0.08]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Manual Artwork Upload Preview */}
        <div className="flex items-center gap-4">
          <div className="w-36 aspect-video rounded-xl overflow-hidden border border-white/15 shrink-0 bg-[#070710]">
            <CinematicArtwork
              image={posterPreview || item.image}
              variant={item.artworkVariant}
              alt={title}
              className="w-full h-full"
            />
          </div>
          <div className="space-y-2 flex-1 min-w-0">
            <div className="text-xs font-semibold text-[#F5F5FA] flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-[var(--accent-soft)]" />
              <span>Custom Poster Artwork</span>
            </div>
            <p className="text-[11px] text-[#9999AB]">
              Upload a custom JPG/PNG/WebP still to cache in IndexedDB.
            </p>
            <input
              ref={artworkInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleArtworkFile(f);
                e.target.value = '';
              }}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenPosterStudio}
                className="nova-accent-gradient-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-all"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Open Poster Studio</span>
              </button>
              <button
                type="button"
                onClick={() => artworkInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[rgba(var(--accent-rgb),0.2)] hover:bg-[rgba(var(--accent-rgb),0.35)] border border-[rgba(var(--accent-secondary-rgb),0.45)] text-xs font-medium text-[var(--accent-tint)] transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Artwork</span>
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-3.5">
          <div>
            <label htmlFor="meta-title" className="block text-xs font-medium text-[#C8C8D8] mb-1">
              Title
            </label>
            <input
              id="meta-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="nova-input-accent w-full px-3.5 py-2 rounded-xl bg-[#11111C] border border-white/[0.12] text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="meta-year" className="block text-xs font-medium text-[#C8C8D8] mb-1">
                Release Year
              </label>
              <input
                id="meta-year"
                type="number"
                min={1900}
                max={2100}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="nova-input-accent w-full px-3.5 py-2 rounded-xl bg-[#11111C] border border-white/[0.12] text-sm text-white font-mono"
              />
            </div>

            <div>
              <label htmlFor="meta-category" className="block text-xs font-medium text-[#C8C8D8] mb-1">
                Category
              </label>
              <select
                id="meta-category"
                data-testid="meta-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as MediaCategory)}
                className="nova-input-accent w-full px-3.5 py-2 rounded-xl bg-[#11111C] border border-white/[0.12] text-sm text-white"
              >
                <option value="movie">Movie</option>
                <option value="series">Series</option>
                <option value="music-video">Music Video / Audio</option>
              </select>
            </div>
          </div>

          {category === 'series' && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[#090913] border border-[rgba(var(--accent-secondary-rgb),0.25)]">
              <div className="sm:col-span-2">
                <label htmlFor="meta-series-name" className="block text-xs font-medium text-[#C8C8D8] mb-1">
                  Series Name
                </label>
                <input
                  id="meta-series-name"
                  data-testid="meta-series-name"
                  type="text"
                  value={seriesName}
                  onChange={(e) => setSeriesName(e.target.value)}
                  placeholder="Show Title"
                  className="nova-input-accent w-full px-3 py-1.5 rounded-lg bg-[#11111C] border border-white/[0.12] text-xs text-white"
                />
              </div>
              <div>
                <label htmlFor="meta-season-num" className="block text-xs font-medium text-[#C8C8D8] mb-1">
                  Season #
                </label>
                <input
                  id="meta-season-num"
                  data-testid="meta-season-number"
                  type="number"
                  min={1}
                  max={99}
                  value={seasonNumber}
                  onChange={(e) => setSeasonNumber(e.target.value)}
                  className="nova-input-accent w-full px-3 py-1.5 rounded-lg bg-[#11111C] border border-white/[0.12] text-xs text-white font-mono"
                />
              </div>
              <div>
                <label htmlFor="meta-episode-num" className="block text-xs font-medium text-[#C8C8D8] mb-1">
                  Episode #
                </label>
                <input
                  id="meta-episode-num"
                  data-testid="meta-episode-number"
                  type="number"
                  min={1}
                  max={999}
                  value={episodeNumber}
                  onChange={(e) => setEpisodeNumber(e.target.value)}
                  className="nova-input-accent w-full px-3 py-1.5 rounded-lg bg-[#11111C] border border-white/[0.12] text-xs text-white font-mono"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="meta-genres" className="block text-xs font-medium text-[#C8C8D8] mb-1">
              Genres (comma-separated)
            </label>
            <input
              id="meta-genres"
              type="text"
              value={genresText}
              onChange={(e) => setGenresText(e.target.value)}
              placeholder="Sci-Fi, Thriller, Drama"
              className="nova-input-accent w-full px-3.5 py-2 rounded-xl bg-[#11111C] border border-white/[0.12] text-sm text-white"
            />
          </div>

          <div>
            <label htmlFor="meta-synopsis" className="block text-xs font-medium text-[#C8C8D8] mb-1">
              Description / Synopsis
            </label>
            <textarea
              id="meta-synopsis"
              rows={3}
              value={synopsis}
              onChange={(e) => setSynopsis(e.target.value)}
              className="nova-input-accent w-full px-3.5 py-2 rounded-xl bg-[#11111C] border border-white/[0.12] text-sm text-white resize-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-sm text-[#D8D8E8]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="nova-accent-gradient-btn px-5 py-2 rounded-xl text-sm font-semibold text-white"
          >
            Save Metadata
          </button>
        </div>
      </form>
    </div>
  );
};
