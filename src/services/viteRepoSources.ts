// Stubbed for Tauri Windows production builds (ZIP exporter is web-preview only).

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
    packageJsonRaw: '',
    indexHtmlRaw: '',
    viteConfigRaw: '',
    tsconfigJsonRaw: '',
    gitignoreRaw: '',
    envExampleRaw: '',
    publicIconSvgRaw: '',
    tauriConfRaw: '',
    cargoTomlRaw: '',
    buildRsRaw: '',
    mainRsRaw: '',
    commandsRsRaw: '',
    windowsGuideRaw: '',
    tauriIconSvgRaw: '',
    srcCodeRawMap: {},
    optionalRootConfigRawMap: {},
    srcBinaryAssetsUrlMap: {},
  };
}
