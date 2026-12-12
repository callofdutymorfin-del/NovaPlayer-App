import JSZip from 'jszip';
import tauriConfRaw from '../../src-tauri-blueprint/tauri.conf.json?raw';
import cargoTomlRaw from '../../src-tauri-blueprint/Cargo.toml?raw';
import buildRsRaw from '../../src-tauri-blueprint/build.rs?raw';
import mainRsRaw from '../../src-tauri-blueprint/src/main.rs?raw';
import commandsRsRaw from '../../src-tauri-blueprint/src/commands.rs?raw';
import windowsGuideRaw from '../../src-tauri-blueprint/WINDOWS_BUILD_GUIDE.md?raw';
import iconSvgRaw from '../../src-tauri-blueprint/icons/novaplayer-icon.svg?raw';

export interface BlueprintArchiveEntry {
  path: string;
  content: string;
}

const README_EXPORT = `NovaPlayer — Ready-to-Build Tauri 2 Windows Blueprint
=====================================================

Contents:
  src-tauri/tauri.conf.json          Tauri 2 window, fileAssociations (.mp4/.mkv/.avi/.mov/.webm/.flv/.wmv/.m4v/.ts), icons, NSIS/MSI config
  src-tauri/Cargo.toml               Rust dependencies (tauri 2, single-instance, rusqlite, sysinfo, Windows DXGI)
  src-tauri/build.rs                 Standard Tauri 2 build script
  src-tauri/src/main.rs              CLI "Open with NovaPlayer" handler, single-instance router, SQLite & Semaphore bootstrap
  src-tauri/src/commands.rs          Native commands (DXGI hardware info, ffprobe scanner, libmpv hwdec + RTL, ffmpeg poster worker, 3 window modes, SQLite)
  src-tauri/icons/novaplayer-icon.svg Official NovaPlayer layered glowing purple Play-triangle SVG logo
  src-tauri/WINDOWS_BUILD_GUIDE.md   Step-by-step instructions to generate icons and compile .exe / .msi installers

Quick Start on Windows:
  1. Extract this folder into the root of your exported NovaPlayer repository.
  2. Run: npm install && npm install -D @tauri-apps/cli@^2
  3. Generate Windows .ico/.png icons: npx tauri icon src-tauri/icons/novaplayer-icon.svg
  4. Place mpv-2.dll, ffmpeg.exe, ffprobe.exe in src-tauri/binaries/ and Vazirmatn-Regular.ttf in src-tauri/fonts/.
  5. Build installers: npx tauri build
`;

export function getBlueprintArchiveEntries(): BlueprintArchiveEntry[] {
  return [
    { path: 'README-EXPORT.txt', content: README_EXPORT },
    { path: 'src-tauri/tauri.conf.json', content: tauriConfRaw },
    { path: 'src-tauri/Cargo.toml', content: cargoTomlRaw },
    { path: 'src-tauri/build.rs', content: buildRsRaw },
    { path: 'src-tauri/src/main.rs', content: mainRsRaw },
    { path: 'src-tauri/src/commands.rs', content: commandsRsRaw },
    { path: 'src-tauri/icons/novaplayer-icon.svg', content: iconSvgRaw },
    { path: 'src-tauri/WINDOWS_BUILD_GUIDE.md', content: windowsGuideRaw },
  ];
}

/**
 * Generates a ready-to-build Windows Tauri 2 Blueprint ZIP archive using JSZip
 * and triggers a clean browser download.
 * NOTE: Caller UI strictly hides this export in real compiled Tauri Windows builds.
 */
export async function downloadWindowsBlueprintZip(): Promise<{ fileName: string; byteSize: number }> {
  const zip = new JSZip();
  for (const entry of getBlueprintArchiveEntries()) {
    zip.file(entry.path, entry.content);
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const fileName = 'NovaPlayer-Windows-Installer-Project.zip';
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return { fileName, byteSize: blob.size };
}
