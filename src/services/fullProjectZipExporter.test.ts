import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  assembleFullProjectTextEntries,
  buildExportPackageJson,
  buildExportTauriConfJson,
  buildGitHubActionsWorkflowYml,
  FULL_PROJECT_ZIP_FILENAME,
  normalizeArchiveRelativePath,
} from './fullProjectZipExporter';

test('buildExportPackageJson injects @tauri-apps/cli and tauri script cleanly', () => {
  const raw = JSON.stringify({
    name: 'react-example',
    private: true,
    version: '0.0.0',
    scripts: {
      dev: 'vite --port=3000',
      build: 'vite build',
    },
    dependencies: {
      react: '^19.0.1',
    },
    devDependencies: {
      typescript: '^7.0.2',
    },
  });

  const parsed = JSON.parse(buildExportPackageJson(raw)) as {
    name: string;
    version: string;
    scripts: Record<string, string>;
    devDependencies: Record<string, string>;
    dependencies: Record<string, string>;
  };

  assert.equal(parsed.name, 'novaplayer');
  assert.equal(parsed.version, '1.0.0');
  assert.equal(parsed.scripts.tauri, 'tauri');
  assert.equal(parsed.scripts.build, 'vite build');
  assert.ok(parsed.devDependencies['@tauri-apps/cli']);
  assert.equal(parsed.dependencies.react, '^19.0.1');
});

test('buildGitHubActionsWorkflowYml configures Windows CI with npm install, icon generation, tauri build, and artifacts', () => {
  const yml = buildGitHubActionsWorkflowYml();
  assert.ok(yml.includes('runs-on: windows-latest'));
  assert.ok(yml.includes('npm install'));
  assert.ok(yml.includes('npx tauri icon src-tauri/icons/novaplayer-icon.svg'));
  assert.ok(yml.includes('npm run tauri build'));
  assert.ok(yml.includes('src-tauri/target/release/bundle/nsis/*.exe'));
  assert.ok(yml.includes('src-tauri/target/release/bundle/msi/*.msi'));
});

test('assembleFullProjectTextEntries outputs root package.json, src/, src-tauri/, and .github/ ready for JSZip', async () => {
  const samplePackage = JSON.stringify({
    name: 'react-example',
    version: '0.0.0',
    scripts: { dev: 'vite', build: 'vite build' },
    dependencies: { jszip: '^3.10.2' },
    devDependencies: {},
  });
  const sampleTauriConf = JSON.stringify({
    productName: 'NovaPlayer',
    bundle: {
      targets: ['nsis', 'msi'],
      resources: {
        'binaries/mpv-2.dll': 'binaries/mpv-2.dll',
        'icons/novaplayer-icon.svg': 'icons/novaplayer-icon.svg',
      },
    },
  });

  const entries = assembleFullProjectTextEntries({
    packageJsonRaw: samplePackage,
    indexHtmlRaw: '<!doctype html><html></html>',
    viteConfigRaw: 'export default {};',
    tsconfigJsonRaw: '{}',
    gitignoreRaw: 'node_modules/\n',
    publicIconSvgRaw: '<svg></svg>',
    tauriConfRaw: sampleTauriConf,
    cargoTomlRaw: '[package]\nname = "novaplayer"\n',
    buildRsRaw: 'fn main() { tauri_build::build() }\n',
    mainRsRaw: 'fn main() {}\n',
    commandsRsRaw: '// commands\n',
    tauriIconSvgRaw: '<svg></svg>',
    srcCodeRawMap: {
      '/src/App.tsx': 'export function App() { return null; }',
      '/src/index.css': '@import "tailwindcss";',
      '/src/main.tsx': 'import "./App";',
    },
    optionalRootConfigRawMap: {
      '/tailwind.config.js': 'module.exports = {};',
    },
  });

  const zip = new JSZip();
  for (const e of entries) {
    zip.file(e.path, e.content);
  }
  const buffer = await zip.generateAsync({ type: 'uint8array' });
  const reloaded = await JSZip.loadAsync(buffer);
  const paths = Object.keys(reloaded.files).filter((k) => !reloaded.files[k].dir);

  assert.equal(FULL_PROJECT_ZIP_FILENAME, 'NovaPlayer-Full-Project.zip');
  assert.equal(normalizeArchiveRelativePath('/src/App.tsx'), 'src/App.tsx');
  assert.ok(paths.includes('package.json'));
  assert.ok(paths.includes('index.html'));
  assert.ok(paths.includes('vite.config.ts'));
  assert.ok(paths.includes('tsconfig.json'));
  assert.ok(paths.includes('tailwind.config.js'));
  assert.ok(paths.includes('public/novaplayer-icon.svg'));
  assert.ok(paths.includes('src/App.tsx'));
  assert.ok(paths.includes('src/index.css'));
  assert.ok(paths.includes('src/main.tsx'));
  assert.ok(paths.includes('src-tauri/Cargo.toml'));
  assert.ok(paths.includes('src-tauri/tauri.conf.json'));
  assert.ok(paths.includes('src-tauri/build.rs'));
  assert.ok(paths.includes('src-tauri/src/main.rs'));
  assert.ok(paths.includes('src-tauri/src/commands.rs'));
  assert.ok(paths.includes('src-tauri/icons/novaplayer-icon.svg'));
  assert.ok(paths.includes('.github/workflows/build-windows.yml'));

  const exportedConf = JSON.parse(buildExportTauriConfJson(sampleTauriConf)) as {
    bundle: { resources: Record<string, string> };
  };
  assert.deepEqual(exportedConf.bundle.resources, {
    'icons/novaplayer-icon.svg': 'icons/novaplayer-icon.svg',
  });
});
