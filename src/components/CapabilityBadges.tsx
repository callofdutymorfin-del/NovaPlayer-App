import React from 'react';
import { MediaBadge } from '../types/media';

interface CapabilityBadgesProps {
  badges: MediaBadge[];
  size?: 'xs' | 'sm';
  maxCount?: number;
  className?: string;
}

const DolbyDoubleD: React.FC<{ className?: string }> = ({ className = 'w-2.5 h-2' }) => (
  <svg viewBox="0 0 18 11" className={`fill-current shrink-0 ${className}`} aria-hidden="true">
    <path d="M0 0h4.2C6.9 0 8.6 2.1 8.6 5.5S6.9 11 4.2 11H0V0zm2.4 2.1v6.8h1.7c1.4 0 2.1-1.3 2.1-3.4s-.7-3.4-2.1-3.4H2.4zM18 0h-4.2C11.1 0 9.4 2.1 9.4 5.5S11.1 11 13.8 11H18V0zm-2.4 2.1v6.8h-1.7c-1.4 0-2.1-1.3-2.1-3.4s.7-3.4 2.1-3.4h1.7z" />
  </svg>
);

/**
 * Minimal, crisp Apple-TV-style technical capability micro-badges.
 * Renders ONLY real detected capabilities (4K, 2K, 1080p, 720p, SD, HDR, HDR10, Dolby Vision,
 * Dolby Atmos, DTS, 7.1, 5.1, Stereo, Audio) — never invents capabilities not present on the file.
 */
export const CapabilityBadges: React.FC<CapabilityBadgesProps> = ({
  badges,
  size = 'sm',
  maxCount,
  className = '',
}) => {
  if (!badges || badges.length === 0) return null;

  const list = typeof maxCount === 'number' ? badges.slice(0, maxCount) : badges;
  const padClass = size === 'xs' ? 'px-1.5 py-[2px] text-[9.5px]' : 'px-1.5 py-[3px] text-[10.5px]';

  return (
    <div
      dir="ltr"
      data-testid="capability-badges"
      className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}
    >
      {list.map((badge) => {
        const isDolby = badge === 'Dolby Vision' || badge === 'Dolby Atmos';
        const isUltra = badge === '4K';
        const isHdr = badge === 'HDR' || badge === 'HDR10' || badge === 'Dolby Vision';

        const toneClass = isUltra
          ? 'bg-[#2A2008]/90 border-[#EAB308]/45 text-[#FACC15] font-bold'
          : isHdr
            ? 'bg-white/[0.08] border-white/25 text-[#F5F5FA] font-semibold'
            : 'bg-[#121220]/85 border-white/[0.16] text-[#D8D8E6] font-medium';

        return (
          <span
            key={badge}
            className={`inline-flex items-center gap-1 rounded-[5px] border leading-none tracking-wide whitespace-nowrap ${padClass} ${toneClass}`}
          >
            {isDolby && <DolbyDoubleD className={size === 'xs' ? 'w-2.5 h-1.5' : 'w-3 h-2'} />}
            <span>{badge}</span>
          </span>
        );
      })}
    </div>
  );
};
