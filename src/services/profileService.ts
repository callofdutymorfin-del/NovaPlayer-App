import { UserProfile } from '../types/media';

export const PROFILE_STORAGE_KEY = 'novaplayer:profile:v1';

export interface AvatarPreset {
  id: string;
  label: string;
  gradient: string;
  ringColor: string;
  textColor: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'obsidian-violet',
    label: 'Nova Accent',
    gradient: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-deep) 58%, #120B24 100%)',
    ringColor: 'rgba(var(--accent-secondary-rgb), 0.72)',
    textColor: '#F5F5FA',
  },
  {
    id: 'amethyst-glow',
    label: 'Amethyst Prism',
    gradient: 'linear-gradient(135deg, #963CFF 0%, #5B21B6 60%, #1E1038 100%)',
    ringColor: 'rgba(192, 132, 252, 0.75)',
    textColor: '#FFFFFF',
  },
  {
    id: 'midnight-indigo',
    label: 'Midnight Indigo',
    gradient: 'linear-gradient(135deg, #4338CA 0%, #1E1B4B 65%, #090914 100%)',
    ringColor: 'rgba(129, 140, 248, 0.65)',
    textColor: '#E0E7FF',
  },
  {
    id: 'eclipse-plum',
    label: 'Eclipse Plum',
    gradient: 'linear-gradient(135deg, #7E22CE 0%, #3B0764 60%, #0D0716 100%)',
    ringColor: 'rgba(168, 85, 247, 0.68)',
    textColor: '#F3E8FF',
  },
  {
    id: 'carbon-chrome',
    label: 'Obsidian Slate',
    gradient: 'linear-gradient(135deg, #27273D 0%, #151524 60%, #07070D 100%)',
    ringColor: 'rgba(150, 60, 255, 0.5)',
    textColor: '#E4E4F0',
  },
  {
    id: 'nebula-orchid',
    label: 'Nebula Orchid',
    gradient: 'linear-gradient(135deg, #A21CAF 0%, #681BFF 58%, #160A2E 100%)',
    ringColor: 'rgba(217, 70, 239, 0.65)',
    textColor: '#FAF5FF',
  },
];

export const DEFAULT_USER_PROFILE: UserProfile = {
  displayName: 'Guest',
  avatarPresetId: AVATAR_PRESETS[0].id,
  totalWatchSeconds: 0,
  completedMediaIds: [],
  updatedAt: 0,
};

export function getAvatarPreset(presetId?: string): AvatarPreset {
  return AVATAR_PRESETS.find((p) => p.id === presetId) ?? AVATAR_PRESETS[0];
}

export function getProfileInitials(displayName: string): string {
  const cleaned = displayName.trim();
  if (!cleaned) return 'G';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
}

/**
 * Formats accumulated watch seconds into a crisp minimal display string:
 * - 0s -> "0h 0m watched"
 * - < 1 hour -> "0h 24m watched"
 * - >= 1 hour -> "12.4 hrs watched"
 */
export function formatWatchTimeLabel(totalWatchSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalWatchSeconds) ? totalWatchSeconds : 0));
  if (safe < 3600) {
    const mins = Math.floor(safe / 60);
    return `0h ${mins}m watched`;
  }
  const hours = safe / 3600;
  return `${hours.toFixed(1)} hrs watched`;
}

export function accumulateWatchSeconds(profile: UserProfile, deltaSeconds: number): UserProfile {
  const safeDelta = Number.isFinite(deltaSeconds) && deltaSeconds > 0 ? deltaSeconds : 0;
  if (safeDelta <= 0) return profile;
  return {
    ...profile,
    totalWatchSeconds: Math.round((profile.totalWatchSeconds + safeDelta) * 10) / 10,
    updatedAt: Date.now(),
  };
}

export function markMediaCompletedInProfile(profile: UserProfile, mediaId: string): UserProfile {
  if (!mediaId || profile.completedMediaIds.includes(mediaId)) {
    return profile;
  }
  return {
    ...profile,
    completedMediaIds: [...profile.completedMediaIds, mediaId],
    updatedAt: Date.now(),
  };
}

export function normalizeUserProfile(raw: Partial<UserProfile> | null | undefined): UserProfile {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_USER_PROFILE };
  }
  const displayName =
    typeof raw.displayName === 'string' && raw.displayName.trim().length > 0
      ? raw.displayName.trim().slice(0, 40)
      : DEFAULT_USER_PROFILE.displayName;
  const avatarPresetId = AVATAR_PRESETS.some((p) => p.id === raw.avatarPresetId)
    ? (raw.avatarPresetId as string)
    : DEFAULT_USER_PROFILE.avatarPresetId;
  const totalWatchSeconds =
    typeof raw.totalWatchSeconds === 'number' && Number.isFinite(raw.totalWatchSeconds)
      ? Math.max(0, raw.totalWatchSeconds)
      : 0;
  const completedMediaIds = Array.isArray(raw.completedMediaIds)
    ? Array.from(new Set(raw.completedMediaIds.filter((id): id is string => typeof id === 'string')))
    : [];

  return {
    displayName,
    avatarDataUrl: typeof raw.avatarDataUrl === 'string' && raw.avatarDataUrl.startsWith('data:image/')
      ? raw.avatarDataUrl
      : undefined,
    avatarPresetId,
    totalWatchSeconds,
    completedMediaIds,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
  };
}

export function loadProfileFromStorage(): UserProfile {
  if (typeof window === 'undefined') return { ...DEFAULT_USER_PROFILE };
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_USER_PROFILE };
    return normalizeUserProfile(JSON.parse(raw) as Partial<UserProfile>);
  } catch {
    return { ...DEFAULT_USER_PROFILE };
  }
}

export function saveProfileToStorage(profile: UserProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota errors cleanly
  }
}

/**
 * Resizes and compresses a locally chosen avatar image into a crisp 256×256 square DataURL
 * so it persists reliably in both localStorage and IndexedDB.
 */
export async function compressAvatarImageFile(file: File): Promise<string> {
  if (typeof document === 'undefined') {
    throw new Error('Image compression requires a browser DOM');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected avatar image'));
      el.src = objectUrl;
    });

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D unavailable');
    }

    // Center-crop to square
    const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = ((img.naturalWidth || img.width) - side) / 2;
    const sy = ((img.naturalHeight || img.height) - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

    const webp = canvas.toDataURL('image/webp', 0.84);
    if (webp.startsWith('data:image/webp')) return webp;
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
