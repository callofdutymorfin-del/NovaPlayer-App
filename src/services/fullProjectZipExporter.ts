import JSZip from 'jszip';

export interface ProjectArchiveTextEntry {
  path: string;
  content: string;
}

export interface ProjectArchiveBinaryEntry {
  path: string;
  data: Uint8Array | ArrayBuffer;
}

export interface FullProjectRepoInputs {
  packageJsonRaw: string;
  indexHtmlRaw: string;
  viteConfigRaw: string;
  tsconfigJsonRaw: string;
  gitignoreRaw?: string;
  envExampleRaw?: string;
  publicIconSvgRaw?: string;
  tauriConfRaw: string;
  cargoTomlRaw: string;
  buildRsRaw: string;
  mainRsRaw: string;
  commandsRsRaw: string;
  windowsGuideRaw?: string;
  tauriIconSvgRaw: string;
  srcCodeRawMap: Record<string, string>;
  optionalRootConfigRawMap?: Record<string, string>;
}

export const FULL_PROJECT_ZIP_FILENAME = 'NovaPlayer-Full-Project.zip';

/**
 * Generates an updated package.json string for the exported repository,
 * ensuring `"tauri": "tauri"` and `"@tauri-apps/cli"` are present so
 * `npm install && npm run tauri build` works immediately on Windows & CI.
 */
export function buildExportPackageJson(packageJsonRaw: string): string {
  const parsed = JSON.parse(packageJsonRaw) as {
    name?: string;
    private?: boolean;
    version?: string;
    type?: string;
    scripts?: Record<string, string>;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
    [key: string]: unknown;
  };

  const next = {
    ...parsed,
    name: !parsed.name || parsed.name === 'react-example' ? 'novaplayer' : parsed.name,
    version: !parsed.version || parsed.version === '0.0.0' ? '1.0.0' : parsed.version,
    scripts: {
      ...(parsed.scripts ?? {}),
      tauri: parsed.scripts?.tauri || 'tauri',
    },
    devDependencies: {
      ...(parsed.devDependencies ?? {}),
      '@tauri-apps/cli': parsed.devDependencies?.['@tauri-apps/cli'] || '^2.5.0',
    },
  };

  return `${JSON.stringify(next, null, 2)}\n`;
}

/**
 * Ensures exported `src-tauri/tauri.conf.json` bundles cleanly out-of-the-box
 * in GitHub Actions without failing on absent optional external binaries while
 * keeping all Windows NSIS/MSI settings, icon paths, and fileAssociations intact.
 */
export function buildExportTauriConfJson(tauriConfRaw: string): string {
  const parsed = JSON.parse(tauriConfRaw) as {
    bundle?: {
      resources?: Record<string, string> | string[];
      [key: string]: unknown;
    };
    [key: string]: unknown;
  };

  const next = {
    ...parsed,
    bundle: {
      ...(parsed.bundle ?? {}),
      resources: {
        'icons/novaplayer-icon.svg': 'icons/novaplayer-icon.svg',
      },
    },
  };

  return `${JSON.stringify(next, null, 2)}\n`;
}

/**
 * Returns the ready-to-run GitHub Actions Windows build workflow placed at
 * `.github/workflows/build-windows.yml`.
 */
export function buildGitHubActionsWorkflowYml(): string {
  return `name: Build NovaPlayer Windows Installers

on:
  push:
    branches: [main, master]
    tags:
      - 'v*'
  pull_request:
    branches: [main, master]
  workflow_dispatch:

jobs:
  build-windows:
    permissions:
      contents: write
    runs-on: windows-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js 20
        uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm

      - name: Setup Rust stable toolchain
        uses: dtolnay/rust-toolchain@stable

      - name: Rust cache
        uses: swatinem/rust-cache@v2
        with:
          workspaces: src-tauri

      - name: Install npm dependencies
        run: npm install

      - name: Generate Windows icons from novaplayer-icon.svg
        run: npx tauri icon src-tauri/icons/novaplayer-icon.svg

      - name: Build Windows installers (.exe & .msi)
        run: npm run tauri build

      - name: Upload NSIS (.exe) installer artifact
        uses: actions/upload-artifact@v4
        with:
          name: NovaPlayer-Windows-NSIS-Installer
          path: src-tauri/target/release/bundle/nsis/*.exe
          if-no-files-found: error

      - name: Upload WiX (.msi) installer artifact
        uses: actions/upload-artifact@v4
        with:
          name: NovaPlayer-Windows-MSI-Installer
          path: src-tauri/target/release/bundle/msi/*.msi
          if-no-files-found: error
`;
}

/**
 * Normalizes Vite `import.meta.glob` keys (e.g. `/src/App.tsx` -> `src/App.tsx`)
 * so every file sits cleanly at the root of the ZIP archive.
 */
export function normalizeArchiveRelativePath(globKey: string): string {
  return globKey.replace(/^\/+/, '');
}

/**
 * Builds the deterministic list of text files placed at the root of
 * `NovaPlayer-Full-Project.zip`.
 */
export function assembleFullProjectTextEntries(
  input: FullProjectRepoInputs
): ProjectArchiveTextEntry[] {
  const entries: ProjectArchiveTextEntry[] = [];
  const seen = new Set<string>();

  const pushEntry = (path: string, content: string) => {
    const cleanPath = normalizeArchiveRelativePath(path);
    if (!cleanPath || seen.has(cleanPath)) return;
    seen.add(cleanPath);
    entries.push({ path: cleanPath, content });
  };

  // 1. Root configuration files
  pushEntry('package.json', buildExportPackageJson(input.packageJsonRaw));
  pushEntry('index.html', input.indexHtmlRaw);
  pushEntry('vite.config.ts', input.viteConfigRaw);
  pushEntry('tsconfig.json', input.tsconfigJsonRaw);
  if (input.gitignoreRaw) {
    pushEntry('.gitignore', input.gitignoreRaw);
  }
  if (input.envExampleRaw) {
    pushEntry('.env.example', input.envExampleRaw);
  }
  if (input.publicIconSvgRaw) {
    pushEntry('public/novaplayer-icon.svg', input.publicIconSvgRaw);
  }

  // Optional tailwind / postcss configs if present in project root
  if (input.optionalRootConfigRawMap) {
    for (const [globPath, content] of Object.entries(input.optionalRootConfigRawMap)) {
      if (typeof content === 'string') {
        pushEntry(globPath, content);
      }
    }
  }

  // 2. Complete frontend src/ directory
  const sortedSrcPaths = Object.keys(input.srcCodeRawMap).sort();
  for (const globPath of sortedSrcPaths) {
    const content = input.srcCodeRawMap[globPath];
    if (typeof content === 'string') {
      pushEntry(globPath, content);
    }
  }

  // 3. Complete src-tauri/ native Windows backend
  pushEntry('src-tauri/Cargo.toml', input.cargoTomlRaw);
  pushEntry('src-tauri/tauri.conf.json', buildExportTauriConfJson(input.tauriConfRaw));
  pushEntry('src-tauri/build.rs', input.buildRsRaw);
  pushEntry('src-tauri/src/main.rs', input.mainRsRaw);
  pushEntry('src-tauri/src/commands.rs', input.commandsRsRaw);
  pushEntry('src-tauri/icons/novaplayer-icon.svg', input.tauriIconSvgRaw);
  if (input.windowsGuideRaw) {
    pushEntry('src-tauri/WINDOWS_BUILD_GUIDE.md', input.windowsGuideRaw);
  }

  // 4. GitHub Actions Windows installer CI workflow
  pushEntry('.github/workflows/build-windows.yml', buildGitHubActionsWorkflowYml());

  return entries;
}

/**
 * Fetches binary assets (such as bundled poster artwork in `src/assets/images/`)
 * from their Vite-served URLs so they are preserved byte-for-byte in the ZIP.
 */
async function collectBinaryAssetEntries(
  assetUrlMap: Record<string, string>
): Promise<ProjectArchiveBinaryEntry[]> {
  const entries: ProjectArchiveBinaryEntry[] = [];
  const pairs = Object.entries(assetUrlMap).sort(([a], [b]) => a.localeCompare(b));

  await Promise.all(
    pairs.map(async ([globPath, url]) => {
      try {
        const res = await fetch(url);
        if (!res.ok) return;
        const buffer = await res.arrayBuffer();
        entries.push({
          path: normalizeArchiveRelativePath(globPath),
          data: buffer,
        });
      } catch {
        // Non-fatal if an offline asset URL cannot be fetched during export
      }
    })
  );

  return entries;
}

export async function buildFullProjectZipBlob(): Promise<{
  blob: Blob;
  fileName: string;
  fileCount: number;
}> {
  const { collectViteRepoSources } = await import('./viteRepoSources');
  const collected = collectViteRepoSources();

  const textEntries = assembleFullProjectTextEntries(collected);
  const binaryEntries = await collectBinaryAssetEntries(collected.srcBinaryAssetsUrlMap);

  const zip = new JSZip();
  for (const entry of textEntries) {
    zip.file(entry.path, entry.content);
  }
  for (const bin of binaryEntries) {
    zip.file(bin.path, bin.data);
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return {
    blob,
    fileName: FULL_PROJECT_ZIP_FILENAME,
    fileCount: textEntries.length + binaryEntries.length,
  };
}

/**
 * One-Click Full Project ZIP exporter for Web Preview.
 * Packages root configs, complete `src/`, `src-tauri/`, and `.github/workflows/build-windows.yml`
 * into `NovaPlayer-Full-Project.zip` and triggers a browser download.
 */
export async function downloadFullProjectZip(): Promise<{
  fileName: string;
  byteSize: number;
  fileCount: number;
}> {
  const { blob, fileName, fileCount } = await buildFullProjectZipBlob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return {
    fileName,
    byteSize: blob.size,
    fileCount,
  };
}
