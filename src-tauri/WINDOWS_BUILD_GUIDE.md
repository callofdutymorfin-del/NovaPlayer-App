# NovaPlayer — Tauri 2 Windows Packaging & Native Build Guide

This blueprint turns the NovaPlayer web application into a native **Windows 10 / 11 desktop media player** (`.msi` and `.exe` NSIS installers) backed by **Tauri 2**, **libmpv** (with `d3d11va`/`nvdec`/`qsv` hardware decoding & `libass + harfbuzz + fribidi` Persian/Arabic RTL subtitles), **FFmpeg / FFprobe**, Windows **Open With NovaPlayer** file associations, and local **SQLite**.

---

## 1. Prerequisites on Windows 10 / 11

Install the following once on your build machine:

1. **Node.js 20+ LTS** — https://nodejs.org/
2. **Rust Toolchain (MSVC)** — https://rustup.rs/
   - During setup, ensure the **Desktop development with C++** workload (Windows 10/11 SDK + MSVC v143) from Visual Studio Build Tools is installed.
3. **WebView2 Runtime** — Pre-installed on Windows 11 (and bundled via Tauri's bootstrapper for Windows 10).

Verify your environment in PowerShell:
```powershell
node -v
cargo --version
rustc --version
```

---

## 2. Activate the Tauri 2 Backend Folder & Generate Official App Icon

1. Export/unzip the NovaPlayer project to your Windows PC and install frontend dependencies:
   ```powershell
   npm install
   ```
2. Install the Tauri 2 CLI as a dev dependency:
   ```powershell
   npm install -D @tauri-apps/cli@^2
   ```
3. Copy the ready-to-use blueprint folder to `src-tauri`:
   ```powershell
   Copy-Item -Recurse -Force src-tauri-blueprint src-tauri
   ```
4. Generate all Windows `.ico` / `.png` / taskbar icons from the official **NovaPlayer glowing purple Play-triangle SVG**:
   ```powershell
   npx tauri icon src-tauri/icons/novaplayer-icon.svg
   ```
   This automatically populates `src-tauri/icons/icon.ico`, `32x32.png`, `128x128.png`, and `128x128@2x.png` referenced in `tauri.conf.json`.

---

## 3. Place Native Windows Media Binaries

Create `src-tauri/binaries/` and `src-tauri/fonts/`:

```text
src-tauri/
├── binaries/
│   ├── mpv-2.dll        # libmpv shared library (with libass + harfbuzz + fribidi)
│   ├── ffmpeg.exe       # Async poster frame extraction & WebP encoding
│   └── ffprobe.exe      # Recursive media metadata & honest resolution scanner
├── fonts/
│   └── Vazirmatn-Regular.ttf
├── icons/
│   ├── novaplayer-icon.svg  # Official source logo icon
│   └── icon.ico             # Generated via `npx tauri icon`
├── src/
│   ├── main.rs
│   └── commands.rs
├── build.rs
├── Cargo.toml
└── tauri.conf.json
```

### Where to obtain verified 64-bit Windows binaries
- **`mpv-2.dll` (libmpv)**: Download `mpv-dev-x86_64-*.7z` from **shinchiro/mpv-winbuild-cmake** releases on GitHub, extract `libmpv-2.dll`, and rename/copy it to `src-tauri/binaries/mpv-2.dll`. These builds include `libass`, `harfbuzz`, and `fribidi` compiled in for crisp Persian/Arabic RTL shaping.
- **`ffmpeg.exe` & `ffprobe.exe`**: Download the Windows `x86_64` static Essentials/GPL release from **gyan.dev** or **BtbN/FFmpeg-Builds**, extract `bin/ffmpeg.exe` and `bin/ffprobe.exe` into `src-tauri/binaries/`.
- **`Vazirmatn-Regular.ttf`**: Download from the official Vazirmatn font release and place inside `src-tauri/fonts/`.

---

## 4. Windows File Associations ("Open with NovaPlayer") & Window Modes

### Native "Open with NovaPlayer" Integration
`tauri.conf.json` registers Windows `fileAssociations` for `.mp4`, `.m4v`, `.mkv`, `.avi`, `.mov`, `.webm`, `.flv`, `.wmv`, and `.ts`.
- **Cold launch**: `src/main.rs` captures `std::env::args()` media paths and exposes them via `get_launch_files`.
- **Running instance**: `tauri-plugin-single-instance` intercepts second launches (double-clicking a video in Windows Explorer while NovaPlayer is open), emits `nova://open-file`, and focuses the window so playback begins immediately.

### Three Native Window Modes (`window_set_mode`)
- **Square / Compact Mini Mode (`1`)**: 620×620 compact always-on-top floating player hub.
- **Full Size Standard Windowed (`2`)**: 1440×900 desktop window with custom frameless titlebar controls.
- **Borderless Fullscreen (`3`)**: Native edge-to-edge borderless fullscreen display.

### Frontend ↔ Rust Native Routing
`src/services/nativeBridge.ts` detects `'__TAURI_INTERNALS__' in window`:
- **In Web Browser Preview**: Uses HTML5 `<video>`, offscreen `<canvas>` Smart Poster Engine, IndexedDB, and shows the Web-Preview-Only **Developer / Export** card at the bottom of **Settings**.
- **In Installed Tauri 2 Windows App**: Automatically omits the **Developer / Export** `.zip` card from Settings and routes commands directly to Rust (`sysinfo` + DXGI GPU, `ffprobe.exe`, `libmpv`, `ffmpeg.exe`, `window_set_mode`, `get_launch_files`, and local SQLite).

---

## 5. Run Locally & Build the Official Windows Installer (Not Portable)

### Development Mode (Hot Frontend + Native Rust Shell)
```powershell
npx tauri dev
```

### Production Windows Installer Build (NSIS Setup `.exe` + WiX `.msi`)
```powershell
npx tauri build
```

NovaPlayer is packaged strictly as a **proper Windows Installer** (never a portable-only zip):
- **NSIS Windows Setup Wizard (`.exe`)**: `src-tauri/target/release/bundle/nsis/NovaPlayer_1.0.0_x64-setup.exe`
- **WiX MSI Installer (`.msi`)**: `src-tauri/target/release/bundle/msi/NovaPlayer_1.0.0_x64_en-US.msi`

Running the installer provides a complete native Windows setup experience:
- **Start Menu (`NovaPlayer`) & Desktop Shortcuts**
- **Clean Windows Apps & Features Uninstaller**
- **Automatic Windows `Open with NovaPlayer` File Associations** (`.mp4`, `.mkv`, `.avi`, `.mov`, `.webm`, `.flv`, `.wmv`, `.m4v`, `.ts`)
- **Official Glowing Purple Play-Triangle Icon** applied to the installer wizard, installed `.exe`, Start Menu, Desktop shortcut, and Windows Taskbar
- Bundled `mpv-2.dll`, `ffmpeg.exe`, `ffprobe.exe`, and `Vazirmatn-Regular.ttf` without ever modifying user media files on disk.

