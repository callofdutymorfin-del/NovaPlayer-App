import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronLeft, ChevronRight, Info, Play, Plus } from 'lucide-react';
import { HeroTitleStyle, MediaItem, PerformanceTier } from '../types/media';
import { CinematicArtwork } from './CinematicArtwork';
import { CapabilityBadges } from './CapabilityBadges';
import { useI18n } from '../i18n/I18nContext';

interface HeroBannerProps {
  featuredItems: MediaItem[];
  activeIndex: number;
  onSelectIndex: (index: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onPlay: (item: MediaItem) => void;
  onToggleMyList: (item: MediaItem) => void;
  onOpenMoreInfo: (item: MediaItem) => void;
  isInMyList: boolean;
  performanceTier?: PerformanceTier;
}

const StylizedMovieTitle: React.FC<{
  prefix?: string;
  main: string;
  style?: HeroTitleStyle;
}> = ({ prefix, main, style = 'crimson-batman' }) => {
  if (style === 'crimson-batman') {
    return (
      <div className="select-none mb-3.5">
        {prefix && (
          <div className="text-[16px] font-cinema font-bold tracking-[0.26em] text-[#E52424] pl-[98px] -mb-3 drop-shadow-[0_2px_12px_rgba(220,38,38,0.6)]">
            {prefix}
          </div>
        )}
        <h1
          className="font-cinema font-bold uppercase text-[68px] sm:text-[82px] leading-[0.86] tracking-[0.04em] bg-gradient-to-b from-[#FF2E2E] via-[#DC1919] to-[#7F0909] bg-clip-text text-transparent drop-shadow-[0_10px_30px_rgba(220,20,20,0.42)]"
        >
          {main}
        </h1>
      </div>
    );
  }

  if (style === 'amber-dune') {
    return (
      <div className="select-none mb-3">
        {prefix && (
          <div className="text-[13px] font-semibold uppercase tracking-[0.42em] text-[#F59E0B] mb-1">
            {prefix}
          </div>
        )}
        <h1 className="font-cinema font-bold uppercase text-[56px] sm:text-[68px] leading-[0.9] tracking-[0.06em] bg-gradient-to-b from-[#FEF3C7] via-[#F59E0B] to-[#B45309] bg-clip-text text-transparent drop-shadow-[0_8px_24px_rgba(245,158,11,0.3)]">
          {main}
        </h1>
      </div>
    );
  }

  if (style === 'arctic-interstellar') {
    return (
      <div className="select-none mb-3">
        {prefix && (
          <div className="text-[11px] font-semibold uppercase tracking-[0.34em] text-[#93C5FD]/90 mb-1.5">
            {prefix}
          </div>
        )}
        <h1 className="font-cinema font-bold uppercase text-[52px] sm:text-[64px] leading-[0.92] tracking-[0.12em] bg-gradient-to-b from-white via-[#DBEAFE] to-[#94A3B8] bg-clip-text text-transparent drop-shadow-[0_8px_24px_rgba(147,197,253,0.28)]">
          {main}
        </h1>
      </div>
    );
  }

  return (
    <div className="select-none mb-3">
      {prefix && (
        <div className="text-[11px] font-semibold uppercase tracking-[0.36em] text-[#94A3B8] mb-1.5">
          {prefix}
        </div>
      )}
      <h1 className="font-cinema font-bold uppercase text-[56px] sm:text-[68px] leading-[0.92] tracking-[0.1em] bg-gradient-to-b from-[#F8FAFC] via-[#CBD5E1] to-[#64748B] bg-clip-text text-transparent">
        {main}
      </h1>
    </div>
  );
};

export const HeroBanner: React.FC<HeroBannerProps> = ({
  featuredItems,
  activeIndex,
  onSelectIndex,
  onPrev,
  onNext,
  onPlay,
  onToggleMyList,
  onOpenMoreInfo,
  isInMyList,
  performanceTier = 'HIGH_PERFORMANCE',
}) => {
  const { t, isRtl } = useI18n();
  const item = featuredItems[activeIndex] ?? featuredItems[0];
  if (!item) return null;

  const isLow = performanceTier === 'LOW_END';
  const isBalanced = performanceTier === 'BALANCED';

  return (
    <section
      aria-label="Featured showcase"
      className="relative w-full min-h-[395px] lg:h-[420px] overflow-hidden flex items-end"
    >
      {/* Full-bleed dark cinematic artwork fading smoothly into #050509 on left and bottom */}
      <AnimatePresence mode="wait">
        <motion.div
          key={item.id}
          initial={isLow ? { opacity: 0.7 } : { opacity: 0, scale: isBalanced ? 1.01 : 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={isLow ? { opacity: 0.7 } : { opacity: 0, scale: 0.99 }}
          transition={{
            duration: isLow ? 0.08 : isBalanced ? 0.25 : 0.45,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="absolute inset-0"
        >
          <CinematicArtwork
            image={item.customPosterDataUrl || item.image}
            variant={item.artworkVariant}
            alt={`${item.title} cinematic artwork`}
            className="w-full h-full"
            imgClassName="object-cover object-[72%_20%]"
          />
          {/* Left-to-right seamless dark fade into #050509 */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, #050509 0%, #050509 22%, rgba(5,5,9,0.88) 38%, rgba(5,5,9,0.42) 56%, rgba(5,5,9,0.06) 80%, rgba(5,5,9,0.18) 100%)',
            }}
          />
          {/* Bottom-to-top fade into #050509 */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(0deg, #050509 0%, rgba(5,5,9,0.88) 14%, rgba(5,5,9,0.22) 38%, rgba(5,5,9,0) 60%)',
            }}
          />
          {/* Top bar contrast vignette */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#050509]/70 to-transparent"
          />
        </motion.div>
      </AnimatePresence>

      {/* Foreground Hero Content */}
      <div className="relative z-10 w-full px-7 lg:px-9 pb-7 pt-20 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={item.id}
            initial={isLow ? { opacity: 0.85 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={isLow ? { opacity: 0.85 } : { opacity: 0, y: -8 }}
            transition={{
              duration: isLow ? 0.08 : isBalanced ? 0.2 : 0.3,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="max-w-[540px]"
          >
            <StylizedMovieTitle
              prefix={item.displayTitlePrefix}
              main={item.displayTitleMain || item.title}
              style={item.titleStyle}
            />

            {/* Metadata row + real detected capability micro-badges */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px] text-[#C8C8D8] mb-3">
              <span className="font-medium tabular-nums">
                {item.year}
                <span className="mx-1.5 text-[#78788C]">•</span>
                {item.duration}
                <span className="mx-1.5 text-[#78788C]">•</span>
                {item.genres.join(', ')}
              </span>

              <CapabilityBadges badges={item.badges} size="sm" className="ms-0.5" />
            </div>

            {/* 2-line movie synopsis */}
            <p className="text-[13.5px] leading-[1.58] text-[#9999AB] max-w-[440px] line-clamp-2 mb-5">
              {item.synopsis}
            </p>

            {/* Primary & Secondary Action Row */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onPlay(item)}
                className="nova-focus-accent inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-white hover:bg-[#ECECF4] active:scale-[0.98] text-[#050509] text-[13.5px] font-semibold whitespace-nowrap shrink-0 shadow-[0_6px_26px_rgba(255,255,255,0.18)] transition-all duration-150"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{t('home.play')}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleMyList(item)}
                aria-pressed={isInMyList}
                className={`nova-focus-accent inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-all duration-150 ${
                  isInMyList
                    ? 'nova-active-pill-glow bg-[rgba(var(--accent-rgb),0.25)] border border-[rgba(var(--accent-secondary-rgb),0.65)] text-white'
                    : 'nova-glass-btn hover:bg-[#222236]/90 border border-white/[0.12] text-[#F5F5FA]'
                }`}
              >
                {isInMyList ? (
                  <>
                    <Check className="w-4 h-4 text-[var(--accent-soft)]" />
                    <span>{t('home.inMyList')}</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    <span>{t('home.addToMyList')}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onOpenMoreInfo(item)}
                className="nova-glass-btn nova-focus-accent inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg hover:bg-[#222236]/90 border border-white/[0.12] text-[#F5F5FA] text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-all duration-150"
              >
                <Info className="w-4 h-4" />
                <span>{t('home.moreInfo')}</span>
              </button>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Bottom-Right Carousel Pagination Dots + Circular Glass Arrows */}
        <div className="flex items-center gap-4 self-end shrink-0 pb-1">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Featured slides">
            {featuredItems.map((slide, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Show featured movie ${slide.title}`}
                  onClick={() => onSelectIndex(idx)}
                  className={`nova-focus-accent h-1.5 rounded-full transition-all duration-200 ${
                    active ? 'w-5 bg-white shadow-[0_0_10px_rgba(255,255,255,0.75)]' : 'w-1.5 bg-white/30 hover:bg-white/60'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous featured movie"
              className="nova-focus-accent w-8 h-8 rounded-full bg-[#141422]/75 hover:bg-[#232338]/90 border border-white/[0.14] backdrop-blur-md flex items-center justify-center text-[#E2E2F0] hover:text-white transition-all duration-150"
            >
              <ChevronLeft className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Next featured movie"
              className="nova-focus-accent w-8 h-8 rounded-full bg-[#141422]/75 hover:bg-[#232338]/90 border border-white/[0.14] backdrop-blur-md flex items-center justify-center text-[#E2E2F0] hover:text-white transition-all duration-150"
            >
              <ChevronRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
