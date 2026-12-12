import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Film, Heart, Play, Plus, Sparkles, Star, Tv, Volume2, X } from 'lucide-react';
import { MediaCategory, MediaItem } from '../types/media';
import { CinematicArtwork } from './CinematicArtwork';
import { CapabilityBadges } from './CapabilityBadges';
import { useI18n } from '../i18n/I18nContext';

interface MoreInfoModalProps {
  item: MediaItem | null;
  isInMyList: boolean;
  isFavorite: boolean;
  onClose: () => void;
  onPlay: (item: MediaItem) => void;
  onToggleMyList: (item: MediaItem) => void;
  onToggleFavorite: (item: MediaItem) => void;
  onOpenPosterStudio: (item: MediaItem) => void;
  onChangeCategory?: (item: MediaItem, nextCategory: MediaCategory) => void;
}

export const MoreInfoModal: React.FC<MoreInfoModalProps> = ({
  item,
  isInMyList,
  isFavorite,
  onClose,
  onPlay,
  onToggleMyList,
  onToggleFavorite,
  onOpenPosterStudio,
  onChangeCategory,
}) => {
  const { t } = useI18n();
  return (
    <AnimatePresence>
      {item && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="more-info-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{
              boxShadow: '0 24px 80px rgba(0, 0, 0, 0.85), 0 0 40px rgba(var(--accent-rgb), 0.2)',
            }}
            className="relative w-full max-w-[760px] max-h-[88vh] overflow-y-auto nova-scroll rounded-2xl bg-[#0D0D18] border border-white/[0.12]"
          >
            {/* Hero Visual Header */}
            <div className="relative h-[270px] sm:h-[310px] w-full overflow-hidden">
              <CinematicArtwork
                image={item.customPosterDataUrl || item.image}
                variant={item.artworkVariant}
                alt={item.title}
                className="w-full h-full"
                imgClassName="object-cover object-[70%_20%]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#0D0D18] via-[#0D0D18]/40 to-transparent"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label={t('window.close')}
                className="nova-focus-accent absolute top-4 end-4 w-9 h-9 rounded-full bg-black/60 hover:bg-white/15 border border-white/15 backdrop-blur-md flex items-center justify-center text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="absolute bottom-5 left-6 right-6">
                <h2
                  id="more-info-title"
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-white mb-2"
                >
                  {item.title}
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#C8C8D8]">
                  <span className="font-mono tabular-nums">{item.year}</span>
                  <span aria-hidden="true">•</span>
                  <span>{item.duration}</span>
                  <span aria-hidden="true">•</span>
                  <span>{item.rating}</span>
                  {item.imdbScore && item.imdbScore !== '—' && (
                    <>
                      <span aria-hidden="true">•</span>
                      <span className="inline-flex items-center gap-1 text-[#FACC15] font-mono tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        {item.imdbScore}
                      </span>
                    </>
                  )}
                  <CapabilityBadges badges={item.badges} size="sm" />
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 pt-4 space-y-6">
              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onPlay(item);
                    onClose();
                  }}
                  className="nova-focus-accent inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-white hover:bg-[#ECECF4] text-[#050509] text-sm font-semibold transition-colors"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {item.watchProgress
                      ? `${t('home.resume')} (${item.watchProgress}%)`
                      : t('home.playNow')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleMyList(item)}
                  aria-pressed={isInMyList}
                  className={`nova-focus-accent inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border transition-colors ${
                    isInMyList
                      ? 'bg-[rgba(var(--accent-rgb),0.25)] border-[rgba(var(--accent-secondary-rgb),0.65)] text-white'
                      : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.12] text-[#F5F5FA]'
                  }`}
                >
                  {isInMyList ? <Check className="w-4 h-4 text-[var(--accent-soft)]" /> : <Plus className="w-4 h-4" />}
                  <span>{isInMyList ? t('home.inMyList') : t('home.addToMyList')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleFavorite(item)}
                  aria-pressed={isFavorite}
                  aria-label={isFavorite ? t('library.favorited') : t('library.favorite')}
                  className={`nova-focus-accent inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border transition-colors ${
                    isFavorite
                      ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                      : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.12] text-[#F5F5FA]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-400 text-rose-400' : ''}`} />
                  <span>{isFavorite ? t('library.favorited') : t('library.favorite')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPosterStudio(item);
                  }}
                  data-testid="more-info-poster-studio-btn"
                  className="nova-focus-accent inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[rgba(var(--accent-rgb),0.2)] hover:bg-[rgba(var(--accent-rgb),0.35)] border border-[rgba(var(--accent-secondary-rgb),0.5)] text-sm font-medium text-[var(--accent-tint)] transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[var(--accent-soft)]" />
                  <span>{t('library.posterStudio')}</span>
                </button>

                {onChangeCategory && item.category !== 'music-video' && (
                  <button
                    type="button"
                    data-testid="more-info-toggle-category-btn"
                    onClick={() =>
                      onChangeCategory(item, item.category === 'series' ? 'movie' : 'series')
                    }
                    className="nova-focus-accent inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-sm font-medium text-[#E4E4F0] transition-colors"
                  >
                    {item.category === 'series' ? (
                      <>
                        <Film className="w-4 h-4 text-[var(--accent-soft)]" />
                        <span>{t('library.moveToMovies')}</span>
                      </>
                    ) : (
                      <>
                        <Tv className="w-4 h-4 text-[var(--accent-soft)]" />
                        <span>{t('library.moveToSeries')}</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Synopsis & Metadata Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-2 space-y-3">
                  <p className="text-[14.5px] leading-[1.65] text-[#C8C8D8]">{item.synopsis}</p>
                  <div className="text-xs text-[#9999AB] pt-1">
                    <span className="text-[#F5F5FA] font-medium">{t('library.genres')}:</span>{' '}
                    {item.genres.join(' · ')}
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <div className="text-[#9999AB] mb-0.5">{t('library.category')}</div>
                    <div className="text-[#F5F5FA] font-medium">
                      {item.category === 'series'
                        ? `${t('nav.series')}${item.seriesName ? ` · ${item.seriesName}` : ''}${
                            item.seasonNumber ? ` · S${String(item.seasonNumber).padStart(2, '0')}` : ''
                          }${
                            item.episodeNumber ? `E${String(item.episodeNumber).padStart(2, '0')}` : ''
                          }`
                        : item.category === 'music-video'
                          ? t('nav.musicVideos')
                          : t('nav.movies')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#9999AB] mb-0.5">{t('library.source')}</div>
                    <div className="text-[#F5F5FA] font-medium">{item.director}</div>
                  </div>
                </div>
              </div>

              {/* Technical Playback Metadata Strip */}
              <div className="pt-4 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="flex items-center gap-2.5 text-[#B4B4C6]">
                  <Film className="w-4 h-4 text-[var(--accent-secondary)] shrink-0" />
                  <span>
                    <strong className="text-[#F5F5FA] font-medium">{t('library.videoStream')}:</strong>{' '}
                    <span dir="ltr">{item.codec}</span>
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-[#B4B4C6]">
                  <Volume2 className="w-4 h-4 text-[var(--accent-secondary)] shrink-0" />
                  <span>
                    <strong className="text-[#F5F5FA] font-medium">{t('library.audioMaster')}:</strong>{' '}
                    <span dir="ltr">{item.audioFormat}</span>
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
