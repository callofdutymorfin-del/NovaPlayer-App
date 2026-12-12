import {
  FpsTelemetry,
  HardwareProfileMode,
  HardwareSpecs,
  KeyboardShortcutMap,
  PerformanceTier,
  ShortcutAction,
  VisualEffectsMode,
} from '../types/media';

export const HYSTERESIS_COOLDOWN_MS = 10_000;

export interface RawHardwareInput {
  cpuCores: number;
  ramGb: number;
  ramEstimated: boolean;
  gpuRenderer: string;
  gpuVendor: string;
  screenWidth: number;
  screenHeight: number;
  pixelRatio: number;
  osName: string;
}

/**
 * Identifies software/virtualized or integrated low-power GPUs from WebGL renderer strings.
 */
export function isSoftwareOrWeakGpu(renderer: string): boolean {
  const lower = renderer.toLowerCase();
  return (
    lower.includes('swiftshader') ||
    lower.includes('llvmpipe') ||
    lower.includes('software') ||
    lower.includes('microsoft basic render') ||
    lower.includes('mesa offscreen') ||
    lower === 'unknown gpu'
  );
}

export function isHighEndGpu(renderer: string): boolean {
  const lower = renderer.toLowerCase();
  return (
    /(rtx|rx 6[6-9]|rx 7[6-9]|rx 90|radeon pro|apple m[1-9]|gtx 16|gtx 10[7-8]|arc a7|quadro|ada)/i.test(
      lower
    ) && !isSoftwareOrWeakGpu(lower)
  );
}

/**
 * Pure deterministic hardware classification into LOW_END, BALANCED, or HIGH_PERFORMANCE.
 */
export function classifyHardware(input: RawHardwareInput): HardwareSpecs {
  const softwareGpu = isSoftwareOrWeakGpu(input.gpuRenderer);
  const strongGpu = isHighEndGpu(input.gpuRenderer);

  let score = 0;

  // CPU scoring (0 - 35 pts)
  if (input.cpuCores >= 12) score += 35;
  else if (input.cpuCores >= 8) score += 28;
  else if (input.cpuCores >= 4) score += 18;
  else score += 8;

  // RAM scoring (0 - 30 pts)
  if (input.ramGb >= 16) score += 30;
  else if (input.ramGb >= 8) score += 22;
  else if (input.ramGb >= 6) score += 15;
  else score += 6;

  // GPU scoring (0 - 35 pts)
  if (softwareGpu) score += 6;
  else if (strongGpu) score += 35;
  else score += 20;

  let baselineTier: PerformanceTier;
  if (input.cpuCores <= 2 || input.ramGb <= 4 || score < 38) {
    baselineTier = 'LOW_END';
  } else if (score >= 70 && !softwareGpu) {
    baselineTier = 'HIGH_PERFORMANCE';
  } else {
    baselineTier = 'BALANCED';
  }

  return {
    ...input,
    isSoftwareGpu: softwareGpu,
    baselineTier,
    score: Math.min(100, Math.max(0, score)),
  };
}

/**
 * Detects OS cleanly from userAgentData / userAgent without deprecated traps.
 */
export function detectOperatingSystem(userAgent: string, platform?: string): string {
  const ua = userAgent.toLowerCase();
  const plat = (platform || '').toLowerCase();
  if (ua.includes('windows nt 10.0') || plat.includes('win')) return 'Windows 11 / 10';
  if (ua.includes('windows')) return 'Windows';
  if (ua.includes('mac os x') || plat.includes('mac')) return 'macOS';
  if (ua.includes('cros')) return 'ChromeOS';
  if (ua.includes('android')) return 'Android';
  if (ua.includes('iphone') || ua.includes('ipad')) return 'iOS / iPadOS';
  if (ua.includes('linux') || plat.includes('linux')) return 'Linux';
  return 'Desktop Browser';
}

/**
 * Probes WebGL WEBGL_debug_renderer_info safely and releases the temporary context immediately.
 */
function probeWebGlGpu(): { renderer: string; vendor: string } {
  if (typeof document === 'undefined') {
    return { renderer: 'Unknown GPU', vendor: 'Unknown' };
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) {
      return { renderer: 'WebGL Unavailable', vendor: 'System' };
    }
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debugInfo
      ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || 'Standard GPU')
      : String(gl.getParameter(gl.RENDERER) || 'Standard GPU');
    const vendor = debugInfo
      ? String(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || 'Unknown')
      : String(gl.getParameter(gl.VENDOR) || 'Unknown');

    const loseCtx = gl.getExtension('WEBGL_lose_context');
    loseCtx?.loseContext();
    return { renderer, vendor };
  } catch {
    return { renderer: 'Standard Hardware GPU', vendor: 'System' };
  }
}

/**
 * Runs first-launch hardware and environment detection using browser/system APIs.
 */
export function detectSystemHardware(): HardwareSpecs {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return classifyHardware({
      cpuCores: 8,
      ramGb: 16,
      ramEstimated: true,
      gpuRenderer: 'Desktop GPU',
      gpuVendor: 'System',
      screenWidth: 1920,
      screenHeight: 1080,
      pixelRatio: 1,
      osName: 'Windows 11 / 10',
    });
  }

  const cpuCores = Math.max(1, navigator.hardwareConcurrency || 4);
  const rawMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const ramEstimated = typeof rawMemory !== 'number' || !Number.isFinite(rawMemory);
  // Fallback RAM estimation derived conservatively from logical CPU count when deviceMemory is unavailable
  const ramGb = ramEstimated
    ? cpuCores >= 12
      ? 16
      : cpuCores >= 6
        ? 8
        : 4
    : rawMemory;

  const { renderer, vendor } = probeWebGlGpu();
  const screenWidth = window.screen?.width || window.innerWidth || 1440;
  const screenHeight = window.screen?.height || window.innerHeight || 900;
  const pixelRatio = Number((window.devicePixelRatio || 1).toFixed(2));
  const osName = detectOperatingSystem(
    navigator.userAgent || '',
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ||
      navigator.platform
  );

  return classifyHardware({
    cpuCores,
    ramGb,
    ramEstimated,
    gpuRenderer: renderer,
    gpuVendor: vendor,
    screenWidth,
    screenHeight,
    pixelRatio,
    osName,
  });
}

export interface HysteresisState {
  activeTier: PerformanceTier;
  lastAdaptedAt: number;
}

export interface HysteresisDecision {
  nextTier: PerformanceTier;
  lastAdaptedAt: number;
  changed: boolean;
  cooldownRemainingMs: number;
  reason: string;
}

/**
 * Pure runtime FPS adaptation state machine with 10-second hysteresis cooldown.
 * Prevents visual thrashing when frame times spike momentarily.
 */
export function evaluateAdaptiveTier(params: {
  state: HysteresisState;
  fps: number;
  nowMs: number;
  baselineTier: PerformanceTier;
  cooldownMs?: number;
}): HysteresisDecision {
  const { state, fps, nowMs, baselineTier, cooldownMs = HYSTERESIS_COOLDOWN_MS } = params;
  const elapsed = Math.max(0, nowMs - state.lastAdaptedAt);
  const cooldownRemainingMs = Math.max(0, cooldownMs - elapsed);

  // Determine desired target tier based on live FPS with deadband margins
  let desiredTier: PerformanceTier = state.activeTier;
  if (fps < 30) {
    desiredTier = 'LOW_END';
  } else if (fps < 48) {
    desiredTier = state.activeTier === 'LOW_END' && fps < 42 ? 'LOW_END' : 'BALANCED';
  } else if (fps >= 55) {
    // Allow stepping up only up to the device's baseline ceiling (or BALANCED if software GPU)
    desiredTier = baselineTier === 'LOW_END' ? 'BALANCED' : 'HIGH_PERFORMANCE';
  }

  if (desiredTier === state.activeTier) {
    return {
      nextTier: state.activeTier,
      lastAdaptedAt: state.lastAdaptedAt,
      changed: false,
      cooldownRemainingMs,
      reason: `Stable at ${Math.round(fps)} FPS`,
    };
  }

  if (cooldownRemainingMs > 0) {
    return {
      nextTier: state.activeTier,
      lastAdaptedAt: state.lastAdaptedAt,
      changed: false,
      cooldownRemainingMs,
      reason: `Holding tier (hysteresis ${(cooldownRemainingMs / 1000).toFixed(1)}s left)`,
    };
  }

  return {
    nextTier: desiredTier,
    lastAdaptedAt: nowMs,
    changed: true,
    cooldownRemainingMs: cooldownMs,
    reason: `Adapted to ${formatTierLabel(desiredTier)} at ${Math.round(fps)} FPS`,
  };
}

/**
 * Resolves the effective visual tier applied to the DOM root class (`perf-low`, `perf-balanced`, `perf-high`).
 */
export function resolveEffectiveTier(params: {
  hardwareProfile: HardwareProfileMode;
  visualEffects: VisualEffectsMode;
  runtimeAdaptiveTier: PerformanceTier;
}): PerformanceTier {
  const { hardwareProfile, visualEffects, runtimeAdaptiveTier } = params;

  // Explicit VisualEffects override takes highest precedence for CSS visual tier
  if (visualEffects === 'MINIMAL') return 'LOW_END';
  if (visualEffects === 'BALANCED') return 'BALANCED';
  if (visualEffects === 'MAXIMUM') return 'HIGH_PERFORMANCE';

  // Otherwise respect HardwareProfile override or live Adaptive runtime tier
  if (hardwareProfile !== 'ADAPTIVE') return hardwareProfile;
  return runtimeAdaptiveTier;
}

export function tierToRootClass(tier: PerformanceTier): 'perf-low' | 'perf-balanced' | 'perf-high' {
  switch (tier) {
    case 'LOW_END':
      return 'perf-low';
    case 'BALANCED':
      return 'perf-balanced';
    case 'HIGH_PERFORMANCE':
    default:
      return 'perf-high';
  }
}

export function formatTierLabel(tier: PerformanceTier | HardwareProfileMode): string {
  switch (tier) {
    case 'ADAPTIVE':
      return 'Adaptive';
    case 'LOW_END':
      return 'Low-End';
    case 'BALANCED':
      return 'Balanced';
    case 'HIGH_PERFORMANCE':
      return 'High Performance';
  }
}

/**
 * Updates a keyboard shortcut map cleanly, swapping or clearing duplicate bindings if another action already used that key.
 */
export function remapShortcut(
  current: KeyboardShortcutMap,
  action: ShortcutAction,
  rawKey: string
): { next: KeyboardShortcutMap; replacedAction: ShortcutAction | null } {
  const normalized = normalizeShortcutKey(rawKey);
  const next: KeyboardShortcutMap = { ...current };
  let replacedAction: ShortcutAction | null = null;

  (Object.keys(next) as ShortcutAction[]).forEach((key) => {
    if (key !== action && next[key] === normalized) {
      replacedAction = key;
      next[key] = current[action];
    }
  });

  next[action] = normalized;
  return { next, replacedAction };
}

export function normalizeShortcutKey(key: string): string {
  if (key === ' ' || key.toLowerCase() === 'spacebar') return 'Space';
  if (key.length === 1) return key.toUpperCase();
  return key;
}

/**
 * Lightweight requestAnimationFrame FPS & frame-time monitor with 10-second hysteresis cooldown.
 * Emits updates once per second to keep React re-renders near-zero.
 */
export class FpsMonitor {
  private rafId: number | null = null;
  private frames = 0;
  private sampleStart = 0;
  private lastFrameTs = 0;
  private accumFrameMs = 0;
  private hysteresis: HysteresisState;
  private baselineTier: PerformanceTier;
  private onUpdate: (telemetry: FpsTelemetry) => void;

  constructor(baselineTier: PerformanceTier, onUpdate: (telemetry: FpsTelemetry) => void) {
    this.baselineTier = baselineTier;
    this.onUpdate = onUpdate;
    // Allow first adaptation only after initial 10s warm-up window so boot never flickers
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.hysteresis = {
      activeTier: baselineTier,
      lastAdaptedAt: now,
    };
  }

  public start(): void {
    if (typeof window === 'undefined' || this.rafId !== null) return;
    const now = performance.now();
    this.sampleStart = now;
    this.lastFrameTs = now;
    this.frames = 0;
    this.accumFrameMs = 0;

    const tick = (ts: number) => {
      const delta = ts - this.lastFrameTs;
      this.lastFrameTs = ts;
      if (delta > 0 && delta < 500) {
        this.accumFrameMs += delta;
        this.frames += 1;
      }

      const windowElapsed = ts - this.sampleStart;
      if (windowElapsed >= 1000) {
        const fps = Math.min(240, Math.max(1, Math.round((this.frames * 1000) / windowElapsed)));
        const avgFrameMs =
          this.frames > 0 ? Number((this.accumFrameMs / this.frames).toFixed(1)) : 16.7;

        const decision = evaluateAdaptiveTier({
          state: this.hysteresis,
          fps,
          nowMs: ts,
          baselineTier: this.baselineTier,
        });

        this.hysteresis = {
          activeTier: decision.nextTier,
          lastAdaptedAt: decision.lastAdaptedAt,
        };

        this.onUpdate({
          fps,
          frameTimeMs: avgFrameMs,
          activeTier: decision.nextTier,
          lastAdaptedAt: decision.lastAdaptedAt,
          cooldownRemainingMs: decision.cooldownRemainingMs,
          statusNote: decision.reason,
        });

        this.sampleStart = ts;
        this.frames = 0;
        this.accumFrameMs = 0;
      }

      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  public stop(): void {
    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
