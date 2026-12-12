// Stubbed for Tauri Windows production builds (blueprint ZIP exporter is web-preview only).

export interface BlueprintArchiveEntry {
  path: string;
  content: string;
}

export function getBlueprintArchiveEntries(): BlueprintArchiveEntry[] {
  return [];
}

export async function downloadWindowsBlueprintZip(): Promise<{ fileName: string; byteSize: number }> {
  return {
    fileName: 'NovaPlayer-Windows-Installer-Project.zip',
    byteSize: 0,
  };
}
