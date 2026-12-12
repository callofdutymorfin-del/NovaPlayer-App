import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createNativeBridge,
  getRuntimeEnvironment,
  IncomingOpenFileEvent,
  isTauriRuntime,
  mapHardwareDecodingToMpvHwdec,
  WindowWithTauri,
} from './nativeBridge';

test('isTauriRuntime accurately detects __TAURI_INTERNALS__ vs web browser environment', () => {
  assert.equal(isTauriRuntime({}), false);
  assert.equal(getRuntimeEnvironment({}), 'web-browser');

  const tauriWin: WindowWithTauri = {
    __TAURI_INTERNALS__: {
      invoke: async <T>() => ({}) as T,
    },
  };
  assert.equal(isTauriRuntime(tauriWin), true);
  assert.equal(getRuntimeEnvironment(tauriWin), 'tauri-windows');
});

test('nativeBridge routes operations, window size modes, and OS Open With files cleanly in Tauri', async () => {
  const calls: Array<{ cmd: string; args?: Record<string, unknown> }> = [];
  const listeners = new Map<string, EventListener>();

  const mockWin: WindowWithTauri = {
    __TAURI_INTERNALS__: {
      invoke: async <T>(cmd: string, args?: Record<string, unknown>) => {
        calls.push({ cmd, args });
        if (cmd === 'get_system_hardware_info') {
          return {
            cpuCores: 16,
            ramGb: 32,
            ramEstimated: false,
            gpuRenderer: 'NVIDIA GeForce RTX 4080',
            gpuVendor: 'NVIDIA',
            isSoftwareGpu: false,
            screenWidth: 3840,
            screenHeight: 2160,
            pixelRatio: 1.5,
            osName: 'Windows 11',
            baselineTier: 'HIGH_PERFORMANCE',
            score: 96,
          } as T;
        }
        if (cmd === 'scan_media_folder') {
          return [] as T;
        }
        if (cmd === 'play_with_mpv') {
          return {
            engine: 'libmpv-native',
            accepted: true,
            hwdecActive: 'nvdec',
            rtlEngine: 'libass + harfbuzz + fribidi',
          } as T;
        }
        if (cmd === 'mpv_command') {
          return { engine: 'libmpv-native', command: 'cycle', ok: true } as T;
        }
        if (cmd === 'generate_poster_native') {
          return {
            engine: 'rust-ffmpeg',
            posterPathOrDataUrl: 'C:\\NovaPlayer\\posters\\movie.webp',
            mimeType: 'image/webp',
            byteSize: 44100,
            style: 'dark-premium',
          } as T;
        }
        if (cmd === 'window_toggle_maximize') {
          return true as T;
        }
        if (cmd === 'window_set_mode') {
          return (args?.mode ?? 'standard') as T;
        }
        if (cmd === 'get_launch_files') {
          return ['D:\\Movies\\Arrival.2016.mkv'] as T;
        }
        if (cmd === 'db_query') {
          return { engine: 'sqlite-native', rows: [{ id: 'm1' }], rowsAffected: 0 } as T;
        }
        return undefined as T;
      },
    },
    addEventListener: (type, listener) => {
      if (typeof listener === 'function') {
        listeners.set(type, listener);
      }
    },
    removeEventListener: (type) => {
      listeners.delete(type);
    },
  };

  const bridge = createNativeBridge(mockWin);
  assert.equal(bridge.isTauri(), true);

  const hw = await bridge.getSystemHardwareInfo();
  assert.equal(hw.gpuRenderer, 'NVIDIA GeForce RTX 4080');
  assert.equal(hw.baselineTier, 'HIGH_PERFORMANCE');

  const scan = await bridge.scanMediaFolder('D:\\Movies');
  assert.equal(scan.engine, 'rust-ffprobe');

  const mpv = await bridge.playWithMpv('D:\\Movies\\Arrival.mkv', {
    hwdec: mapHardwareDecodingToMpvHwdec('NVDEC'),
    rtlShaping: true,
  });
  assert.equal(mpv.engine, 'libmpv-native');
  assert.equal(mpv.hwdecActive, 'nvdec');

  const cmdRes = await bridge.mpvCommand('cycle', ['pause']);
  assert.equal(cmdRes.ok, true);

  const poster = await bridge.generatePosterNative('D:\\Movies\\Arrival.mkv', 'dark-premium', {
    title: 'Arrival',
    year: 2016,
    tier: 'HIGH_PERFORMANCE',
  });
  assert.equal(poster.engine, 'rust-ffmpeg');

  await bridge.windowControls.minimize();
  const isMax = await bridge.windowControls.toggleMaximize();
  assert.equal(isMax, true);
  await bridge.windowControls.setWindowMode('compact-square');
  await bridge.windowControls.setWindowMode('borderless-fullscreen');
  await bridge.windowControls.close();

  const receivedEvents: IncomingOpenFileEvent[] = [];
  const unsub = bridge.subscribeToIncomingOpenFiles((event) => {
    receivedEvents.push(event);
  });
  // Flush microtask for getPendingLaunchFiles()
  await new Promise((resolve) => setTimeout(resolve, 10));

  assert.equal(receivedEvents.length, 1);
  assert.equal(receivedEvents[0].source, 'tauri-cli');
  assert.deepEqual(receivedEvents[0].filePaths, ['D:\\Movies\\Arrival.2016.mkv']);

  // Simulate second-instance Open With event
  const openListener = listeners.get('nova://open-file');
  assert.ok(openListener);
  openListener({
    detail: { path: 'D:\\Series\\Dark.S01E01.mp4' },
  } as unknown as Event);

  assert.equal(receivedEvents.length, 2);
  assert.equal(receivedEvents[1].source, 'tauri-single-instance');
  assert.deepEqual(receivedEvents[1].filePaths, ['D:\\Series\\Dark.S01E01.mp4']);
  unsub();

  const dbRes = await bridge.dbQuery('SELECT * FROM media_items');
  assert.equal(dbRes.engine, 'sqlite-native');
  assert.equal(dbRes.rows.length, 1);

  assert.ok(calls.some((c) => c.cmd === 'window_set_mode' && c.args?.mode === 'compact-square'));
  assert.ok(calls.some((c) => c.cmd === 'get_launch_files'));
});

test('nativeBridge falls back cleanly to Web/HTML5/IndexedDB and Web launchQueue in browser', async () => {
  const receivedFiles: string[] = [];
  const fakeFile = new File(['abc'], 'Launched.Film.2024.mp4', { type: 'video/mp4' });
  const mockWebWin: WindowWithTauri = {
    launchQueue: {
      setConsumer: (consumer) => {
        void consumer({
          files: [{ getFile: async () => fakeFile }],
        });
      },
    },
  };

  const bridge = createNativeBridge(mockWebWin);
  assert.equal(bridge.isTauri(), false);

  const unsub = bridge.subscribeToIncomingOpenFiles((event) => {
    if (event.files) {
      receivedFiles.push(...event.files.map((f) => f.name));
    }
  });
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.deepEqual(receivedFiles, ['Launched.Film.2024.mp4']);
  unsub();

  let webModeApplied = '';
  await bridge.windowControls.setWindowMode('compact-square', {
    onWebSetWindowMode: (mode) => {
      webModeApplied = mode;
    },
  });
  assert.equal(webModeApplied, 'compact-square');

  const dbRes = await bridge.dbQuery('SELECT * FROM media_items');
  assert.equal(dbRes.engine, 'indexeddb-web');
  assert.ok(Array.isArray(dbRes.rows));
});
