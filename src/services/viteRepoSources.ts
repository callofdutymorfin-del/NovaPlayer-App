// Vite build-time raw source & asset capture for One-Click Full Project ZIP export.
// Kept in a dedicated module so pure archive assembly logic can be unit-tested in Node.

import packageJsonRaw from '../../package.json?raw';
import indexHtmlRaw from '../../index.html?raw';
import viteConfigRaw from '../../vite.config.ts?raw';
import tsconfigJsonRaw from '../../tsconfig.json?raw';
import gitignoreRaw from '../../.gitignore?raw';
import envExampleRaw from '../../.env.example?raw';
import publicIconSvgRaw from '../../public/novaplayer-icon.svg?raw';

import tauriConfRaw from '../../src-tauri-blueprint/tauri.conf.json?raw';
import cargoTomlRaw from '../../src-tauri-blueprint/Cargo.toml?raw';
import buildRsRaw from '../../src-tauri-blueprint/build.rs?raw';
import mainRsRaw from '../../src-tauri-blueprint/src/main.rs?raw';
import commandsRsRaw from '../../src-tauri-blueprint/src/commands.rs?raw';
import windowsGuideRaw from '../../src-tauri-blueprint/WINDOWS_BUILD_GUIDE.md?raw';
import tauriIconSvgRaw from '../../src-tauri-blueprint/icons/novaplayer-icon.svg?raw';
import { viteRepoSourcesRaw } from './viteRepoSourcesSelf';

const srcCodeRawMap = import.meta.glob<string>(
  ['/src/**/*.ts', '/src/**/*.tsx', '/src/**/*.css'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  }
);

const optionalRootConfigRawMap = import.meta.glob<string>(
  ['/tailwind.config.{js,cjs,mjs,ts}', '/postcss.config.{js,cjs,mjs,ts}'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  }
);

const srcBinaryAssetsUrlMap = import.meta.glob<string>(
  '/src/assets/**/*.{jpg,jpeg,png,webp,svg}',
  {
    query: '?url',
    import: 'default',
    eager: true,
  }
);

export interface CollectedViteRepoSources {
  packageJsonRaw: string;
  indexHtmlRaw: string;
  viteConfigRaw: string;
  tsconfigJsonRaw: string;
  gitignoreRaw: string;
  envExampleRaw: string;
  publicIconSvgRaw: string;
  tauriConfRaw: string;
  cargoTomlRaw: string;
  buildRsRaw: string;
  mainRsRaw: string;
  commandsRsRaw: string;
  windowsGuideRaw: string;
  tauriIconSvgRaw: string;
  srcCodeRawMap: Record<string, string>;
  optionalRootConfigRawMap: Record<string, string>;
  srcBinaryAssetsUrlMap: Record<string, string>;
}

export function collectViteRepoSources(): CollectedViteRepoSources {
  return {
    packageJsonRaw,
    indexHtmlRaw,
    viteConfigRaw,
    tsconfigJsonRaw,
    gitignoreRaw,
    envExampleRaw,
    publicIconSvgRaw,
    tauriConfRaw,
    cargoTomlRaw,
    buildRsRaw,
    mainRsRaw,
    commandsRsRaw,
    windowsGuideRaw,
    tauriIconSvgRaw,
    srcCodeRawMap: {
      ...srcCodeRawMap,
      '/src/services/viteRepoSources.ts': viteRepoSourcesRaw,
    },
    optionalRootConfigRawMap,
    srcBinaryAssetsUrlMap,
  };
}
