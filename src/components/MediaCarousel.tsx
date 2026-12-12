import React, { useRef } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { MediaItem } from '../types/media';
import { CinematicArtwork } from './CinematicArtwork';

interface MediaCarouselProps {
  title: string;
  items: MediaItem[];
  variant: 'continue-watching' | 'trending';
  onPlayItem: (item: MediaItem) => void;
  onInspectItem: (item: MediaItem) => void;
  onSeeAll: () => void;
}

export const MediaCarousel: React.FC<MediaCarouselProps> = ({
  title,
  items,
  variant,
  onPlayItem,
  onInspectItem,
  onSeeAll,
}) => {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const scrollRow = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 520, behavior: 'smooth' });
  };

  return (
    <section aria-label={title} className="relative px-7 lg:px-9 mb-6">
      {/* Section Header with 3px vertical glowing accent bar & See All -> */}
      <div className="flex items-center justify-between mb-3.5">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="nova-accent-bar w-[3px] h-[18px] rounded-full"
          />
          <h2 className="text-[17px] font-semibold tracking-tight text-[#F5F5FA]">
            {title}
          </h2>
        </div>

        <button
          type="button"
          onClick={onSeeAll}
          className="nova-focus-accent inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#9999AB] hover:text-white transition-colors whitespace-nowrap shrink-0 rounded"
        >
          <span>See All</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Horizontal 16:9 Card Rail with subtle hover scroll chevrons */}
      <div className="relative group/rail">
        <button
          type="button"
          onClick={() => scrollRow(-1)}
          aria-label={`Scroll ${title} left`}
          className="nova-play-badge-hover hidden md:flex absolute left-1.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/75 border border-white/15 backdrop-blur-md items-center justify-center text-white opacity-0 group-hover/rail:opacity-100 focus-visible:opacity-100 transition-all duration-150"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => scrollRow(1)}
          aria-label={`Scroll ${title} right`}
          className="nova-play-badge-hover hidden md:flex absolute right-1.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/75 border border-white/15 backdrop-blur-md items-center justify-center text-white opacity-0 group-hover/rail:opacity-100 focus-visible:opacity-100 transition-all duration-150"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        <div
          ref={scrollerRef}
          className="flex items-stretch gap-3.5 overflow-x-auto scrollbar-none pb-1.5 pt-0.5 -mx-1 px-1"
        >
          {items.map((item) => {
            const progress = item.watchProgress ?? 0;

            return (
              <article
                key={item.id}
                className="nova-card-hover group relative w-[208px] xl:w-[214px] aspect-video shrink-0 rounded-xl overflow-hidden bg-[#11111C] border transition-all duration-200 ease-out hover:scale-[1.03] hover:z-10"
              >
              {/* Main clickable card surface opens details */}
              <button
                type="button"
                onClick={() => onInspectItem(item)}
                aria-label={`View details for ${item.title}`}
                className="nova-focus-accent w-full h-full text-left block"
              >
                <CinematicArtwork
                  image={item.customPosterDataUrl || item.image}
                  variant={item.artworkVariant}
                  alt={item.title}
                  className="w-full h-full"
                  imgClassName="object-cover object-center transition-transform duration-300 ease-out group-hover:scale-105"
                />

                {/* Smooth dark bottom contrast scrim */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/30 to-transparent"
                />

                {/* Card Bottom Text */}
                {variant === 'continue-watching' ? (
                  <div className="absolute left-3 right-12 bottom-3">
                    <div className="text-[13px] font-semibold text-[#F5F5FA] leading-tight line-clamp-2 drop-shadow-sm">
                      {item.title}
                    </div>
                    <div className="mt-0.5 text-[11px] font-mono tabular-nums text-[#B0B0C4]">
                      {progress}%
                    </div>
                  </div>
                ) : (
                  <div className="absolute left-3 right-3 bottom-2.5">
                    <div className="text-[13px] font-semibold text-[#F5F5FA] leading-snug line-clamp-2 drop-shadow-sm">
                      {item.title}
                    </div>
                  </div>
                )}
              </button>

              {/* Continue Watching hollow circular white Play button & bottom accent progress bar */}
              {variant === 'continue-watching' && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlayItem(item);
                    }}
                    aria-label={`Resume ${item.title}`}
                    className="nova-play-badge-hover nova-focus-accent absolute right-2.5 bottom-3 w-7 h-7 rounded-full border border-white/85 bg-black/45 backdrop-blur-sm flex items-center justify-center text-white transition-all duration-150 shadow-md"
                  >
                    <Play className="w-3 h-3 fill-current ml-0.5" />
                  </button>

                  {/* Bottom sleek accent progress track */}
                  <div
                    aria-hidden="true"
                    className="absolute bottom-0 inset-x-0 h-[3px] bg-white/[0.16]"
                  >
                    <div
                      className="nova-progress-fill h-full"
                      style={{ width: `${Math.min(100, Math.max(4, progress))}%` }}
                    />
                  </div>
                </>
              )}

              {/* Subtle play affordance on hover for Trending Now cards */}
              {variant === 'trending' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPlayItem(item);
                  }}
                  aria-label={`Play ${item.title}`}
                  className="nova-play-badge-hover absolute right-2.5 top-2.5 w-7 h-7 rounded-full bg-black/55 border border-white/25 backdrop-blur-md flex items-center justify-center text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-all duration-150"
                >
                  <Play className="w-3 h-3 fill-current ml-0.5" />
                </button>
              )}
            </article>
          );
        })}
        </div>
      </div>
    </section>
  );
};
