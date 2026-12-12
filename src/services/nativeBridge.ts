import {
  AspectRatioMode,
  HardwareSpecs,
  MediaItem,
  PerformanceTier,
  PosterStyleId,
  WindowSizeMode,
} from '../types/media';
import { detectSystemHardware } from './hardwareService';
import { storageService } from './storageService';
import { importLocalMediaBatch } from '../library/localMediaImporter';
import { generateSmartPosterForVideo } from '../artwork/posterEngine';

export type RuntimeEnvironment = 'tauri-windows' | 'web-browser';

export type MpvHwdecMode = 'auto-safe' | 'd3d11va' | 'nvdec' | 'qsv' | 'no';

export interface MpvPlaybackOptions {
  hwdec?: MpvHwdecMode;
  startPositionSec?: number;
  volume?: number; // 0..200
  speed?: number; // 0.5..2.0
  aspectRatio?: AspectRatioMode;
  audioDelayMs?: number;
  subtitleFilePath?: string;
  subtitleFont?: string;
  subtitleDelayMs?: number;
  rtlShaping?: boolean; // libass + harfbuzz + fribidi complex shaper
}

export interface MpvPlaybackResult {
  engine: 'libmpv-native' | 'html5-web';
  accepted: boolean;
  hwdecActive: string;
  rtlEngine: string;
  message?: string;
}

export interface MpvCommandResult {
  engine: 'libmpv-native' | 'html5-web';
  command: string;
  ok: boolean;
  data?: unknown;
}

export interface NativeScanResult {
  engine: 'rust-ffprobe' | 'web-html5';
  folderPath: string;
  items: MediaItem[];
  skippedUnsupported: number;
  duplicateCount: number;
}

export interface NativePosterResult {
  engine: 'rust-ffmpeg' | 'web-canvas';
  posterPathOrDataUrl?: string;
  blob?: Blob;
  mimeType?: string;
  byteSize?: number;
  style: PosterStyleId;
  selectedTimestampSec?: number;
}

export interface DbQueryResult<T = Record<string, unknown>> {
  engine: 'sqlite-native' | 'indexeddb-web';
  rows: T[];
  rowsAffected: number;
}

export interface WindowControlCallbacks {
  onWebMinimize?: () => void;
  onWebToggleMaximize?: () => void;
  onWebClose?: () => void;
  onWebSetWindowMode?: (mode: WindowSizeMode) => void;
}

export interface IncomingOpenFileEvent {
  source: 'tauri-cli' | 'tauri-single-instance' | 'web-launch-queue';
  filePaths?: string[];
  files?: File[];
}

export interface WebLaunchQueueFileHandle {
  getFile: () => Promise<File>;
}

export interface WebLaunchParams {
  files?: WebLaunchQueueFileHandle[];
}

export interface WebLaunchQueue {
  setConsumer: (consumer: (params: WebLaunchParams) => void | Promise<void>) => void;
}

export interface TauriInternalsLike {
  invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

export interface WindowWithTauri {
  __TAURI_INTERNALS__?: TauriInternalsLike;
  launchQueue?: WebLaunchQueue;
  addEventListener?: (type: string, listener: EventListenerOrEventListenerObject) => void;
  removeEventListener?: (type: string, listener: EventListenerOrEventListenerObject) => void;
}

/**
 * Detects whether NovaPlayer is running inside the native Tauri 2 Windows shell
 * (`'__TAURI_INTERNALS__' in window`) vs. standard Web Browser preview.
 */
export function isTauriRuntime(win?: WindowWithTauri | null): boolean {
  const target =
    win !== undefined
      ? win
      : typeof window !== 'undefined'
        ? (window as unknown as WindowWithTauri)
        : null;
  if (!target) return false;
  return '__TAURI_INTERNALS__' in target && typeof target.__TAURI_INTERNALS__?.invoke === 'function';
}

export function getRuntimeEnvironment(win?: WindowWithTauri | null): RuntimeEnvironment {
  return isTauriRuntime(win) ? 'tauri-windows' : 'web-browser';
}

export function mapHardwareDecodingToMpvHwdec(
  pref: 'Auto (DXVA2 / D3D11)' | 'D3D11VA' | 'NVDEC' | 'Software CPU'
): MpvHwdecMode {
  switch (pref) {
    case 'D3D11VA':
      return 'd3d11va';
    case 'NVDEC':
      return 'nvdec';
    case 'Software CPU':
      return 'no';
    default:
      return 'auto-safe';
  }
}

async function invokeNative<T>(
  cmd: string,
  args: Record<string, unknown> = {},
  win?: WindowWithTauri | null
): Promise<T> {
  const target =
    win !== undefined
      ? win
      : typeof window !== 'undefined'
        ? (window as unknown as WindowWithTauri)
        : null;
  if (!target?.__TAURI_INTERNALS__?.invoke) {
    throw new Error(`Tauri IPC unavailable for command "${cmd}"`);
  }
  return target.__TAURI_INTERNALS__.invoke<T>(cmd, args);
}

/**
 * Creates a NovaPlayer Native Bridge instance (supports injectable window object for deterministic unit testing).
 */
export function createNativeBridge(injectedWin?: WindowWithTauri | null) {
  const resolveWin = (): WindowWithTauri | null =>
    injectedWin !== undefined
      ? injectedWin
      : typeof window !== 'undefined'
        ? (window as unknown as WindowWithTauri)
        : null;

  const inTauri = () => isTauriRuntime(injectedWin);

  /**
   * 1. Hardware Info -> Rust `sysinfo` + Windows DXGI GPU query (or WebGL/navigator fallback).
   */
  async function getSystemHardwareInfo(): Promise<HardwareSpecs> {
    if (inTauri()) {
      try {
        const hw = await invokeNative<HardwareSpecs | null>('get_system_hardware_info', {}, injectedWin);
        if (hw && typeof hw === 'object' && 'baselineTier' in hw) {
          return hw;
        }
      } catch {
        // Safe fallback to browser telemetry if native plugin hasn't initialized yet
      }
    }
    return detectSystemHardware();
  }

  /**
   * 2. Media Folder Scanner -> Rust recursive `ffprobe` scanner (or HTML5 batch importer fallback).
   */
  async function scanMediaFolder(
    folderPath: string,
    webFallback?: {
      files?: FileList | File[];
      existingLibrary?: MediaItem[];
      autoPosterGeneration?: boolean;
      defaultPosterStyle?: PosterStyleId;
      performanceTier?: PerformanceTier;
      frameExtractionQuality?: 'Fast Preview' | 'Balanced HD' | 'Reference 4K';
    }
  ): Promise<NativeScanResult> {
    if (inTauri()) {
      const nativeItems = await invokeNative<MediaItem[]>(
        'scan_media_folder',
        { path: folderPath },
        injectedWin
      );
      return {
        engine: 'rust-ffprobe',
        folderPath,
        items: nativeItems,
        skippedUnsupported: 0,
        duplicateCount: nativeItems.filter((i) => i.isDuplicate).length,
      };
    }

    if (webFallback?.files && webFallback.files.length > 0) {
      const batch = await importLocalMediaBatch({
        files: webFallback.files,
        existingLibrary: webFallback.existingLibrary ?? [],
        autoPosterGeneration: webFallback.autoPosterGeneration ?? true,
        defaultPosterStyle: webFallback.defaultPosterStyle ?? 'dark-premium',
        performanceTier: webFallback.performanceTier ?? 'BALANCED',
        frameExtractionQuality: webFallback.frameExtractionQuality ?? 'Balanced HD',
      });
      return {
        engine: 'web-html5',
        folderPath,
        items: batch.imported.map((r) => r.item),
        skippedUnsupported: batch.skippedUnsupported,
        duplicateCount: batch.duplicateCount,
      };
    }

    return {
      engine: 'web-html5',
      folderPath,
      items: [],
      skippedUnsupported: 0,
      duplicateCount: 0,
    };
  }

  /**
   * 3. Playback Engine -> `libmpv` native playback with hwdec (d3d11va/nvdec/qsv/auto)
   *    and `libass + harfbuzz + fribidi` Persian/Arabic RTL subtitle shaping.
   */
  async function playWithMpv(
    videoPath: string,
    options: MpvPlaybackOptions = {}
  ): Promise<MpvPlaybackResult> {
    const normalizedOptions: Required<
      Pick<MpvPlaybackOptions, 'hwdec' | 'volume' | 'speed' | 'rtlShaping'>
    > &
      MpvPlaybackOptions = {
      hwdec: options.hwdec ?? 'auto-safe',
      volume: options.volume ?? 100,
      speed: options.speed ?? 1,
      rtlShaping: options.rtlShaping ?? true,
      ...options,
    };

    if (inTauri()) {
      return invokeNative<MpvPlaybackResult>(
        'play_with_mpv',
        { path: videoPath, options: normalizedOptions },
        injectedWin
      );
    }

    return {
      engine: 'html5-web',
      accepted: Boolean(videoPath),
      hwdecActive: 'Browser Media Pipeline',
      rtlEngine: normalizedOptions.rtlShaping ? 'NovaPlayer RTL Overlay (Vazirmatn)' : 'Standard',
      message: 'Routed to unified HTML5 Cinema Player in web preview.',
    };
  }

  async function mpvCommand(
    command: string,
    args: unknown[] = []
  ): Promise<MpvCommandResult> {
    if (inTauri()) {
      return invokeNative<MpvCommandResult>(
        'mpv_command',
        { command, args },
        injectedWin
      );
    }

    return {
      engine: 'html5-web',
      command,
      ok: true,
      data: { handledInWebPlayer: true, args },
    };
  }

  /**
   * 4. Poster Engine -> Rust async `ffmpeg` frame extraction + poster rendering
   *    (or offline HTML5 offscreen <video> + <canvas> Smart Poster Engine in browser).
   */
  async function generatePosterNative(
    videoPath: string,
    style: PosterStyleId,
    options?: {
      title?: string;
      year?: number;
      genres?: string[];
      tier?: PerformanceTier;
      qualityOverride?: 'Fast Preview' | 'Balanced HD' | 'Reference 4K';
    }
  ): Promise<NativePosterResult> {
    if (inTauri()) {
      return invokeNative<NativePosterResult>(
        'generate_poster_native',
        {
          videoPath,
          style,
          title: options?.title ?? '',
          year: options?.year ?? null,
          genres: options?.genres ?? [],
          tier: options?.tier ?? 'BALANCED',
        },
        injectedWin
      );
    }

    const result = await generateSmartPosterForVideo({
      videoUrl: videoPath,
      title: options?.title ?? 'Untitled',
      year: options?.year,
      genres: options?.genres ?? [],
      style,
      tier: options?.tier ?? 'BALANCED',
      qualityOverride: options?.qualityOverride,
    });

    const chosen = result.extraction.candidates[result.extraction.bestIndex];
    return {
      engine: 'web-canvas',
      posterPathOrDataUrl: result.poster?.dataUrl,
      blob: result.poster?.blob,
      mimeType: result.poster?.mimeType,
      byteSize: result.poster?.byteSize,
      style,
      selectedTimestampSec: chosen?.timestampSec,
    };
  }

  /**
   * 5. Native Window Controls & Three Window Size Modes -> Tauri 2 WebviewWindow APIs
   *    (or browser compact-square / standard / borderless fullscreen fallback).
   */
  const windowControls = {
    async minimize(callbacks?: WindowControlCallbacks): Promise<void> {
      if (inTauri()) {
        await invokeNative('window_minimize', {}, injectedWin);
        return;
      }
      callbacks?.onWebMinimize?.();
    },

    async toggleMaximize(callbacks?: WindowControlCallbacks): Promise<boolean> {
      if (inTauri()) {
        return invokeNative<boolean>('window_toggle_maximize', {}, injectedWin);
      }
      callbacks?.onWebToggleMaximize?.();
      return Boolean(typeof document !== 'undefined' && document.fullscreenElement);
    },

    async setWindowMode(
      mode: WindowSizeMode,
      callbacks?: WindowControlCallbacks
    ): Promise<WindowSizeMode> {
      if (inTauri()) {
        return invokeNative<WindowSizeMode>('window_set_mode', { mode }, injectedWin);
      }
      callbacks?.onWebSetWindowMode?.(mode);
      return mode;
    },

    async close(callbacks?: WindowControlCallbacks): Promise<void> {
      if (inTauri()) {
        await invokeNative('window_close', {}, injectedWin);
        return;
      }
      callbacks?.onWebClose?.();
    },

    async isMaximized(): Promise<boolean> {
      if (inTauri()) {
        return invokeNative<boolean>('window_is_maximized', {}, injectedWin);
      }
      return Boolean(typeof document !== 'undefined' && document.fullscreenElement);
    },
  };

  /**
   * 6. Local Database Query Bridge -> Rust `rusqlite` SQLite database (or IndexedDB repository fallback).
   */
  async function dbQuery<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<DbQueryResult<T>> {
    if (inTauri()) {
      return invokeNative<DbQueryResult<T>>(
        'db_query',
        { sql, params },
        injectedWin
      );
    }

    const normalized = sql.trim().toLowerCase();
    const snap = await storageService.hydrateSnapshot();

    if (normalized.includes('from media_items')) {
      return {
        engine: 'indexeddb-web',
        rows: snap.mediaItems as unknown as T[],
        rowsAffected: 0,
      };
    }
    if (normalized.includes('from playlists')) {
      return {
        engine: 'indexeddb-web',
        rows: (snap.playlists ?? []) as unknown as T[],
        rowsAffected: 0,
      };
    }
    if (normalized.includes('from playback_progress')) {
      return {
        engine: 'indexeddb-web',
        rows: Object.values(snap.progressMap) as unknown as T[],
        rowsAffected: 0,
      };
    }

    return {
      engine: 'indexeddb-web',
      rows: [],
      rowsAffected: 0,
    };
  }

  async function dbExecute(
    sql: string,
    params: unknown[] = []
  ): Promise<{ engine: 'sqlite-native' | 'indexeddb-web'; rowsAffected: number }> {
    if (inTauri()) {
      return invokeNative<{ engine: 'sqlite-native'; rowsAffected: number }>(
        'db_execute',
        { sql, params },
        injectedWin
      );
    }
    return {
      engine: 'indexeddb-web',
      rowsAffected: 0,
    };
  }

  /**
   * 7. "Open with NovaPlayer" OS File Association & Web LaunchQueue Listener.
   *    - In Tauri 2: pulls initial CLI args (`get_launch_files`) and listens for `nova://open-file`
   *      events emitted by single-instance second launches.
   *    - In Web Browser: binds `window.launchQueue.setConsumer(...)` File Handling API.
   */
  async function getPendingLaunchFiles(): Promise<string[]> {
    if (!inTauri()) return [];
    try {
      const paths = await invokeNative<string[]>('get_launch_files', {}, injectedWin);
      return Array.isArray(paths) ? paths.filter((p) => typeof p === 'string' && p.length > 0) : [];
    } catch {
      return [];
    }
  }

  function subscribeToIncomingOpenFiles(
    onIncoming: (event: IncomingOpenFileEvent) => void
  ): () => void {
    const win = resolveWin();
    let cancelled = false;

    // 1) Tauri 2 initial CLI launch args ("Open with NovaPlayer")
    if (inTauri()) {
      void getPendingLaunchFiles().then((filePaths) => {
        if (!cancelled && filePaths.length > 0) {
          onIncoming({ source: 'tauri-cli', filePaths });
        }
      });
    }

    // 2) Tauri 2 single-instance / runtime file-open event listener
    const handleCustomOpenEvent = (rawEvent: Event) => {
      if (cancelled) return;
      const detail = (rawEvent as CustomEvent<{ filePaths?: string[]; path?: string }>).detail;
      const paths = Array.isArray(detail?.filePaths)
        ? detail.filePaths
        : typeof detail?.path === 'string'
          ? [detail.path]
          : [];
      if (paths.length > 0) {
        onIncoming({ source: 'tauri-single-instance', filePaths: paths });
      }
    };
    win?.addEventListener?.('nova://open-file', handleCustomOpenEvent);

    // 3) Web File Handling API (`window.launchQueue`)
    if (win?.launchQueue && typeof win.launchQueue.setConsumer === 'function') {
      win.launchQueue.setConsumer(async (launchParams) => {
        if (cancelled || !launchParams?.files?.length) return;
        const resolvedFiles: File[] = [];
        for (const handle of launchParams.files) {
          try {
            const file = await handle.getFile();
            if (file) resolvedFiles.push(file);
          } catch {
            // Skip unreadable file handles cleanly
          }
        }
        if (!cancelled && resolvedFiles.length > 0) {
          onIncoming({ source: 'web-launch-queue', files: resolvedFiles });
        }
      });
    }

    return () => {
      cancelled = true;
      win?.removeEventListener?.('nova://open-file', handleCustomOpenEvent);
    };
  }

  return {
    isTauri: inTauri,
    getRuntimeEnvironment: () => getRuntimeEnvironment(injectedWin),
    getSystemHardwareInfo,
    scanMediaFolder,
    playWithMpv,
    mpvCommand,
    generatePosterNative,
    windowControls,
    dbQuery,
    dbExecute,
    getPendingLaunchFiles,
    subscribeToIncomingOpenFiles,
  };
}

export const nativeBridge = createNativeBridge();
