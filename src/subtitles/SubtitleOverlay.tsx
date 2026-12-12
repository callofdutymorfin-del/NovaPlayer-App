import React, { useMemo } from 'react';
import { PlayerSettings, SubtitleCue } from '../types/media';
import { findActiveCues } from './subtitleParser';

interface SubtitleOverlayProps {
  cues: SubtitleCue[];
  currentTime: number;
  enabled: boolean;
  settings: PlayerSettings;
  controlsVisible?: boolean;
}

export function resolveSubtitleFontStack(font: PlayerSettings['subtitleFont']): string {
  switch (font) {
    case 'Vazirmatn':
      return '"Vazirmatn", "Tahoma", sans-serif';
    case 'Tahoma':
      return '"Tahoma", "Vazirmatn", sans-serif';
    case 'Inter':
      return '"Inter", "Plus Jakarta Sans", sans-serif';
    case 'Segoe UI':
      return '"Segoe UI", "Vazirmatn", sans-serif';
    case 'Cinema Serif':
      return 'Georgia, "Times New Roman", serif';
    case 'JetBrains Mono':
      return 'var(--font-mono)';
    case 'Plus Jakarta Sans':
    default:
      return '"Plus Jakarta Sans", "Vazirmatn", sans-serif';
  }
}

export const SubtitleOverlay: React.FC<SubtitleOverlayProps> = ({
  cues,
  currentTime,
  enabled,
  settings,
  controlsVisible = true,
}) => {
  const activeCues = useMemo(() => {
    if (!enabled) return [];
    return findActiveCues(cues, currentTime, settings.subtitleDelayMs);
  }, [cues, currentTime, enabled, settings.subtitleDelayMs]);

  if (!enabled || activeCues.length === 0) return null;

  const positionClass =
    settings.subtitlePosition === 'Top'
      ? 'top-20'
      : settings.subtitlePosition === 'Lower Third'
        ? controlsVisible
          ? 'bottom-40'
          : 'bottom-24'
        : controlsVisible
          ? 'bottom-32'
          : 'bottom-10';

  const sizeClass =
    settings.subtitleSize === 'Small'
      ? 'text-sm sm:text-base'
      : settings.subtitleSize === 'Large'
        ? 'text-xl sm:text-2xl'
        : settings.subtitleSize === 'Extra Large'
          ? 'text-2xl sm:text-3xl'
          : 'text-base sm:text-xl';

  const outlineClass =
    settings.subtitleOutline === 'Opaque Box'
      ? 'bg-black/82 px-4 py-1.5 rounded-lg'
      : settings.subtitleOutline === 'Crisp Stroke'
        ? 'px-2 py-0.5 [text-shadow:_-1.5px_-1.5px_0_#000,_1.5px_-1.5px_0_#000,_-1.5px_1.5px_0_#000,_1.5px_1.5px_0_#000,_0_2px_6px_rgba(0,0,0,0.95)]'
        : settings.subtitleOutline === 'Drop Shadow'
          ? 'bg-black/38 px-3.5 py-1 rounded-md [text-shadow:0_2px_10px_rgba(0,0,0,0.95),0_0_4px_rgba(0,0,0,0.9)]'
          : 'px-2 py-0.5';

  return (
    <div
      data-testid="subtitle-overlay"
      aria-live="off"
      className={`pointer-events-none absolute inset-x-0 ${positionClass} z-20 flex flex-col items-center gap-1.5 px-6 sm:px-14 text-center transition-[bottom] duration-200`}
    >
      {activeCues.map((cue) => {
        const useRtl = cue.isRtl && settings.rtlOptimization;
        const fontFamily =
          useRtl && settings.subtitleFont !== 'Tahoma'
            ? `"Vazirmatn", ${resolveSubtitleFontStack(settings.subtitleFont)}`
            : resolveSubtitleFontStack(settings.subtitleFont);

        return (
          <div
            key={cue.id}
            dir={useRtl ? 'rtl' : 'ltr'}
            data-rtl={useRtl ? 'true' : 'false'}
            className={`max-w-[820px] font-medium leading-[1.6] whitespace-pre-line ${sizeClass} ${outlineClass}`}
            style={{
              color: settings.subtitleColor,
              fontFamily,
              unicodeBidi: 'plaintext',
            }}
          >
            {cue.text}
          </div>
        );
      })}
    </div>
  );
};
