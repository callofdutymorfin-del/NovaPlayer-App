import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyHardware,
  detectOperatingSystem,
  evaluateAdaptiveTier,
  HYSTERESIS_COOLDOWN_MS,
  remapShortcut,
  resolveEffectiveTier,
  tierToRootClass,
} from './hardwareService';
import { KeyboardShortcutMap } from '../types/media';

test('classifyHardware accurately distinguishes LOW_END, BALANCED, and HIGH_PERFORMANCE systems', () => {
  const lowEnd = classifyHardware({
    cpuCores: 2,
    ramGb: 4,
    ramEstimated: false,
    gpuRenderer: 'Intel HD Graphics 4000',
    gpuVendor: 'Intel',
    screenWidth: 1366,
    screenHeight: 768,
    pixelRatio: 1,
    osName: 'Windows 11 / 10',
  });
  assert.equal(lowEnd.baselineTier, 'LOW_END');

  const balanced = classifyHardware({
    cpuCores: 6,
    ramGb: 8,
    ramEstimated: false,
    gpuRenderer: 'Intel Iris Xe Graphics',
    gpuVendor: 'Intel',
    screenWidth: 1920,
    screenHeight: 1080,
    pixelRatio: 1,
    osName: 'Windows 11 / 10',
  });
  assert.equal(balanced.baselineTier, 'BALANCED');

  const highPerf = classifyHardware({
    cpuCores: 16,
    ramGb: 32,
    ramEstimated: false,
    gpuRenderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4080 Direct3D11)',
    gpuVendor: 'NVIDIA',
    screenWidth: 3840,
    screenHeight: 2160,
    pixelRatio: 1.5,
    osName: 'Windows 11 / 10',
  });
  assert.equal(highPerf.baselineTier, 'HIGH_PERFORMANCE');
  assert.equal(highPerf.isSoftwareGpu, false);
});

test('evaluateAdaptiveTier enforces 10-second hysteresis cooldown to prevent rapid flickering', () => {
  const initial = { activeTier: 'HIGH_PERFORMANCE' as const, lastAdaptedAt: 1000 };

  // FPS drops sharply 3 seconds later -> MUST hold tier because 10s cooldown has not elapsed
  const duringCooldown = evaluateAdaptiveTier({
    state: initial,
    fps: 22,
    nowMs: 4000,
    baselineTier: 'HIGH_PERFORMANCE',
  });
  assert.equal(duringCooldown.changed, false);
  assert.equal(duringCooldown.nextTier, 'HIGH_PERFORMANCE');
  assert.equal(duringCooldown.cooldownRemainingMs, 7000);

  // Sustained low FPS after full 10s cooldown -> adapts cleanly to LOW_END
  const afterCooldown = evaluateAdaptiveTier({
    state: initial,
    fps: 24,
    nowMs: 1000 + HYSTERESIS_COOLDOWN_MS + 50,
    baselineTier: 'HIGH_PERFORMANCE',
  });
  assert.equal(afterCooldown.changed, true);
  assert.equal(afterCooldown.nextTier, 'LOW_END');
  assert.equal(afterCooldown.cooldownRemainingMs, HYSTERESIS_COOLDOWN_MS);
});

test('resolveEffectiveTier honors visual effects overrides, hardware profile overrides, and adaptive fallback', () => {
  assert.equal(
    resolveEffectiveTier({
      hardwareProfile: 'ADAPTIVE',
      visualEffects: 'MINIMAL',
      runtimeAdaptiveTier: 'HIGH_PERFORMANCE',
    }),
    'LOW_END'
  );
  assert.equal(
    resolveEffectiveTier({
      hardwareProfile: 'LOW_END',
      visualEffects: 'MAXIMUM',
      runtimeAdaptiveTier: 'LOW_END',
    }),
    'HIGH_PERFORMANCE'
  );
  assert.equal(
    resolveEffectiveTier({
      hardwareProfile: 'BALANCED',
      visualEffects: 'ADAPTIVE',
      runtimeAdaptiveTier: 'HIGH_PERFORMANCE',
    }),
    'BALANCED'
  );
  assert.equal(
    resolveEffectiveTier({
      hardwareProfile: 'ADAPTIVE',
      visualEffects: 'ADAPTIVE',
      runtimeAdaptiveTier: 'HIGH_PERFORMANCE',
    }),
    'HIGH_PERFORMANCE'
  );
  assert.equal(tierToRootClass('LOW_END'), 'perf-low');
  assert.equal(tierToRootClass('BALANCED'), 'perf-balanced');
  assert.equal(tierToRootClass('HIGH_PERFORMANCE'), 'perf-high');
});

test('detectOperatingSystem recognizes Windows, macOS, and Linux user agents', () => {
  assert.equal(detectOperatingSystem('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'Windows 11 / 10');
  assert.equal(detectOperatingSystem('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_2)'), 'macOS');
  assert.equal(detectOperatingSystem('Mozilla/5.0 (X11; Linux x86_64)'), 'Linux');
});

test('remapShortcut swaps duplicate bindings cleanly without losing any action', () => {
  const base: KeyboardShortcutMap = {
    playPause: 'Space',
    seekBackward: 'ArrowLeft',
    seekForward: 'ArrowRight',
    volumeUp: 'ArrowUp',
    volumeDown: 'ArrowDown',
    toggleFullscreen: 'F',
    toggleMute: 'M',
    toggleSubtitleMenu: 'S',
    toggleAudioMenu: 'A',
    speedDown: '[',
    speedUp: ']',
    nextTrack: 'N',
    prevTrack: 'P',
    toggleQueue: 'Q',
    toggleSidebar: 'B',
    openSearch: '/',
    openSettings: ',',
    windowModeSquare: '1',
    windowModeStandard: '2',
    windowModeFullscreen: '3',
  };

  const { next, replacedAction } = remapShortcut(base, 'playPause', 'k');
  assert.equal(next.playPause, 'K');
  assert.equal(replacedAction, null);

  // Binding toggleMute to 'F' should swap with toggleFullscreen
  const swapped = remapShortcut(next, 'toggleMute', 'f');
  assert.equal(swapped.next.toggleMute, 'F');
  assert.equal(swapped.next.toggleFullscreen, 'M');
  assert.equal(swapped.replacedAction, 'toggleFullscreen');
});
