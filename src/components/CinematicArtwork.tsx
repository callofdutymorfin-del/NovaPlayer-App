import React, { useState } from 'react';
import { Film, Music2 } from 'lucide-react';
import { ArtworkVariant } from '../types/media';

interface CinematicArtworkProps {
  image?: string;
  variant?: ArtworkVariant;
  alt: string;
  className?: string;
  imgClassName?: string;
}

const VARIANT_GRADIENTS: Record<ArtworkVariant, { gradient: string; isAudio?: boolean }> = {
  'dark-knight': {
    gradient:
      'radial-gradient(75% 75% at 72% 24%, rgba(150, 60, 255, 0.34), transparent 62%), radial-gradient(65% 65% at 22% 80%, rgba(104, 27, 255, 0.28), transparent 66%), linear-gradient(155deg, #141026 0%, #090913 55%, #050509 100%)',
  },
  avengers: {
    gradient:
      'radial-gradient(70% 70% at 50% 25%, rgba(168, 85, 247, 0.38), transparent 64%), linear-gradient(160deg, #18102C 0%, #0B0A16 58%, #050509 100%)',
  },
  'top-gun': {
    gradient:
      'radial-gradient(68% 68% at 68% 28%, rgba(139, 92, 246, 0.32), transparent 62%), radial-gradient(60% 60% at 25% 76%, rgba(56, 189, 248, 0.16), transparent 66%), linear-gradient(155deg, #131224 0%, #0A0A14 56%, #050509 100%)',
  },
  joker: {
    gradient:
      'radial-gradient(70% 70% at 30% 28%, rgba(192, 132, 252, 0.3), transparent 64%), radial-gradient(60% 60% at 75% 75%, rgba(104, 27, 255, 0.25), transparent 66%), linear-gradient(150deg, #161028 0%, #090912 60%, #050509 100%)',
  },
  'stranger-things': {
    gradient:
      'radial-gradient(70% 70% at 60% 22%, rgba(147, 51, 234, 0.38), transparent 62%), radial-gradient(55% 60% at 24% 80%, rgba(99, 102, 241, 0.24), transparent 68%), linear-gradient(160deg, #170F2B 0%, #0B0A17 58%, #050509 100%)',
  },
  'blade-runner': {
    gradient:
      'radial-gradient(72% 72% at 52% 24%, rgba(104, 27, 255, 0.36), transparent 62%), radial-gradient(58% 62% at 78% 82%, rgba(168, 85, 247, 0.22), transparent 66%), linear-gradient(155deg, #141028 0%, #090914 58%, #050509 100%)',
  },
  oppenheimer: {
    gradient:
      'radial-gradient(68% 68% at 62% 28%, rgba(150, 60, 255, 0.32), transparent 62%), radial-gradient(55% 60% at 24% 78%, rgba(124, 58, 237, 0.26), transparent 68%), linear-gradient(155deg, #151026 0%, #0A0A14 58%, #050509 100%)',
  },
  'music-orchestra': {
    gradient:
      'radial-gradient(72% 72% at 50% 22%, rgba(150, 60, 255, 0.42), transparent 66%), linear-gradient(155deg, #1A1032 0%, #0B0A16 62%, #050509 100%)',
    isAudio: true,
  },
  'music-synth': {
    gradient:
      'radial-gradient(70% 70% at 32% 28%, rgba(104, 27, 255, 0.44), transparent 64%), radial-gradient(60% 60% at 78% 76%, rgba(192, 132, 252, 0.25), transparent 66%), linear-gradient(155deg, #17102E 0%, #0A0A15 60%, #050509 100%)',
    isAudio: true,
  },
};

/**
 * Renders real local media posters / extracted video frames with resilient fallback
 * to a clean obsidian-violet glassmorphic canvas when artwork has not been extracted yet.
 */
export const CinematicArtwork: React.FC<CinematicArtworkProps> = ({
  image,
  variant = 'blade-runner',
  alt,
  className = '',
  imgClassName = 'object-cover object-center',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (image && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#090912] ${className}`}>
        <img
          src={image}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`w-full h-full ${imgClassName}`}
        />
      </div>
    );
  }

  const plate = VARIANT_GRADIENTS[variant] ?? VARIANT_GRADIENTS['blade-runner'];

  return (
    <div
      className={`relative overflow-hidden bg-[#090912] flex items-center justify-center ${className}`}
      role="img"
      aria-label={alt}
      style={{
        background:
          'radial-gradient(75% 75% at 72% 24%, rgba(var(--accent-secondary-rgb), 0.34), transparent 62%), radial-gradient(65% 65% at 22% 80%, rgba(var(--accent-rgb), 0.28), transparent 66%), linear-gradient(155deg, #131122 0%, #090913 55%, #050509 100%)',
      }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.14) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      />
      <div
        className="relative z-10 w-12 h-12 rounded-2xl bg-[#11111C]/75 border border-[rgba(var(--accent-secondary-rgb),0.32)] flex items-center justify-center"
        style={{ boxShadow: '0 0 24px rgba(var(--accent-rgb), 0.3)' }}
      >
        {plate.isAudio ? (
          <Music2 className="w-5 h-5 text-[var(--accent-soft)]" />
        ) : (
          <Film className="w-5 h-5 text-[var(--accent-soft)]" />
        )}
      </div>
    </div>
  );
};
