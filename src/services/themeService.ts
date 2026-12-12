import { AccentThemeId } from '../types/media';
import { TranslationKey } from '../i18n/translations';

export interface AccentThemePalette {
  id: AccentThemeId;
  nameKey: TranslationKey;
  primary: string;
  secondary: string;
  soft: string;
  tint: string;
  deep: string;
  primaryRgb: string;
  secondaryRgb: string;
}

export const DEFAULT_ACCENT_THEME_ID: AccentThemeId = 'nova-purple';

export const ACCENT_THEMES: AccentThemePalette[] = [
  {
    id: 'nova-purple',
    nameKey: 'theme.novaPurple',
    primary: '#681BFF',
    secondary: '#963CFF',
    soft: '#C084FC',
    tint: '#E9D5FF',
    deep: '#2E1369',
    primaryRgb: '104, 27, 255',
    secondaryRgb: '150, 60, 255',
  },
  {
    id: 'crimson-red',
    nameKey: 'theme.crimsonRed',
    primary: '#DC2626',
    secondary: '#FF3B5C',
    soft: '#FDA4AF',
    tint: '#FFE4E6',
    deep: '#5C1018',
    primaryRgb: '220, 38, 38',
    secondaryRgb: '255, 59, 92',
  },
  {
    id: 'emerald-green',
    nameKey: 'theme.emeraldGreen',
    primary: '#059669',
    secondary: '#10B981',
    soft: '#6EE7B7',
    tint: '#D1FAE5',
    deep: '#064E3B',
    primaryRgb: '5, 150, 105',
    secondaryRgb: '16, 185, 129',
  },
  {
    id: 'sapphire-blue',
    nameKey: 'theme.sapphireBlue',
    primary: '#2563EB',
    secondary: '#3B82F6',
    soft: '#93C5FD',
    tint: '#DBEAFE',
    deep: '#1E3A8A',
    primaryRgb: '37, 99, 235',
    secondaryRgb: '59, 130, 246',
  },
  {
    id: 'ocean-teal',
    nameKey: 'theme.oceanTeal',
    primary: '#0D9488',
    secondary: '#2DD4BF',
    soft: '#5EEAD4',
    tint: '#CCFBF1',
    deep: '#134E4A',
    primaryRgb: '13, 148, 136',
    secondaryRgb: '45, 212, 191',
  },
  {
    id: 'cinematic-gold',
    nameKey: 'theme.cinematicGold',
    primary: '#D97706',
    secondary: '#F59E0B',
    soft: '#FCD34D',
    tint: '#FEF3C7',
    deep: '#78350F',
    primaryRgb: '217, 119, 6',
    secondaryRgb: '245, 158, 11',
  },
  {
    id: 'velvet-rose',
    nameKey: 'theme.velvetRose',
    primary: '#C026D3',
    secondary: '#E879F9',
    soft: '#F0ABFC',
    tint: '#FAE8FF',
    deep: '#581C87',
    primaryRgb: '192, 38, 211',
    secondaryRgb: '232, 121, 249',
  },
];

const ACCENT_THEME_MAP: Record<AccentThemeId, AccentThemePalette> = ACCENT_THEMES.reduce(
  (acc, theme) => {
    acc[theme.id] = theme;
    return acc;
  },
  {} as Record<AccentThemeId, AccentThemePalette>
);

export function normalizeAccentTheme(raw: unknown): AccentThemeId {
  if (typeof raw === 'string' && raw in ACCENT_THEME_MAP) {
    return raw as AccentThemeId;
  }
  return DEFAULT_ACCENT_THEME_ID;
}

export function getAccentTheme(id: AccentThemeId | string | undefined): AccentThemePalette {
  return ACCENT_THEME_MAP[normalizeAccentTheme(id)];
}

export function buildAccentCssVariables(theme: AccentThemePalette): Record<string, string> {
  return {
    '--accent-primary': theme.primary,
    '--accent-secondary': theme.secondary,
    '--accent-soft': theme.soft,
    '--accent-tint': theme.tint,
    '--accent-deep': theme.deep,
    '--accent-rgb': theme.primaryRgb,
    '--accent-secondary-rgb': theme.secondaryRgb,
    '--accent-glow': `0 0 24px rgba(${theme.primaryRgb}, 0.48)`,
    '--color-nova-accent': theme.primary,
    '--color-nova-violet': theme.secondary,
  };
}

export function applyAccentThemeToRoot(
  themeId: AccentThemeId,
  rootElement: HTMLElement | null = typeof document !== 'undefined' ? document.documentElement : null
): AccentThemePalette {
  const theme = getAccentTheme(themeId);
  if (!rootElement) return theme;

  const vars = buildAccentCssVariables(theme);
  for (const [prop, value] of Object.entries(vars)) {
    rootElement.style.setProperty(prop, value);
  }
  rootElement.setAttribute('data-accent-theme', theme.id);
  return theme;
}
