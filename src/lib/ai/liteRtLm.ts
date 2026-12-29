import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  getModelSpec,
  isAllowedModelId,
  LITERT_MODEL_CATALOG,
  type LiteRtModelId,
} from './modelCatalog';

export interface LiteRtModelStatus {
  id: LiteRtModelId;
  fileName: string;
  expectedBytes: number;
  license: string;
  sha256: string;
  minRamBytes: number;
  eligible: boolean;
  installed: boolean;
  partialBytes: number;
  recommended: boolean;
}

export interface LiteRtDeviceCapabilities {
  supported: boolean;
  totalRamBytes: number;
  freeStorageBytes: number;
  isWifi: boolean;
  loadedModelId?: string | null;
  backend?: string | null;
  downloading: boolean;
  models: LiteRtModelStatus[];
  platform: 'android' | 'web' | 'ios';
  webFeatures?: {
    jspi: boolean;
    webgpu: boolean;
    opfs: boolean;
  };
}

export interface LiteRtDownloadProgress {
  modelId: string;
  bytes: number;
  totalBytes: number;
  progress: number;
  state: 'downloading' | 'paused' | 'cancelled' | 'verifying' | 'installed' | 'error';
}

export interface LiteRtGenerateResult {
  text: string;
  modelId: string;
  backend: string;
  loadMs: number;
  latencyMs: number;
}

export interface LiteRtLmPlugin {
  getDeviceCapabilities(): Promise<Omit<LiteRtDeviceCapabilities, 'platform' | 'webFeatures'>>;
  downloadModel(options: { modelId: string; wifiOnly?: boolean }): Promise<{
    modelId: string;
    state: string;
    bytes?: number;
    sha256?: string;
  }>;
  pauseDownload(): Promise<{ paused: boolean }>;
  cancelDownload(options: { modelId: string }): Promise<{ cancelled: boolean }>;
  deleteModel(options: { modelId: string }): Promise<{ deleted: boolean }>;
  generate(options: { modelId: string; prompt: string; backend?: 'gpu' | 'cpu' }): Promise<LiteRtGenerateResult>;
  cancel(): Promise<{ cancelled: boolean }>;
  unload(): Promise<{ unloaded: boolean }>;
  addListener?(
    eventName: 'downloadProgress',
    listenerFunc: (event: LiteRtDownloadProgress) => void,
  ): Promise<{ remove: () => void }>;
}

const nativePlugin = registerPlugin<LiteRtLmPlugin>('LiteRtLm');

let pluginOverride: LiteRtLmPlugin | null = null;
let platformOverride: 'android' | 'web' | 'ios' | null = null;

export function setLiteRtLmPluginForTests(
  plugin: LiteRtLmPlugin | null,
  platform?: 'android' | 'web' | 'ios' | null,
): void {
  pluginOverride = plugin;
  platformOverride = platform ?? null;
}

function activePlatform(): 'android' | 'web' | 'ios' {
  if (platformOverride) return platformOverride;
  const p = Capacitor.getPlatform();
  if (p === 'android' || p === 'ios') return p;
  return 'web';
}

function activePlugin(): LiteRtLmPlugin {
  return pluginOverride ?? nativePlugin;
}

export function detectWebLiteRtFeatures(): { jspi: boolean; webgpu: boolean; opfs: boolean } {
  const jspi = typeof WebAssembly !== 'undefined' && 'Suspending' in WebAssembly;
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const webgpu = Boolean(nav && 'gpu' in nav);
  const opfs = Boolean(nav?.storage && typeof nav.storage.getDirectory === 'function');
  return { jspi, webgpu, opfs };
}

export async function getLiteRtCapabilities(): Promise<LiteRtDeviceCapabilities> {
  const platform = activePlatform();
  if (platform === 'android') {
    try {
      const caps = await activePlugin().getDeviceCapabilities();
      return {
        ...caps,
        platform: 'android',
      };
    } catch {
      return {
        supported: false,
        totalRamBytes: 0,
        freeStorageBytes: 0,
        isWifi: false,
        downloading: false,
        models: LITERT_MODEL_CATALOG.map(spec => ({
          id: spec.id,
          fileName: spec.fileName,
          expectedBytes: spec.expectedBytes,
          license: spec.license,
          sha256: spec.sha256,
          minRamBytes: spec.minRamBytes,
          eligible: false,
          installed: false,
          partialBytes: 0,
          recommended: false,
        })),
        platform: 'android',
      };
    }
  }

  const webFeatures = detectWebLiteRtFeatures();
  return {
    supported: false,
    totalRamBytes: 0,
    freeStorageBytes: 0,
    isWifi: true,
    downloading: false,
    models: LITERT_MODEL_CATALOG.map(spec => ({
      id: spec.id,
      fileName: spec.webFileName,
      expectedBytes: spec.webExpectedBytes,
      license: spec.license,
      sha256: spec.webSha256,
      minRamBytes: spec.minRamBytes,
      eligible: webFeatures.jspi && webFeatures.webgpu && webFeatures.opfs,
      installed: false,
      partialBytes: 0,
      recommended: false,
    })),
    platform,
    webFeatures,
  };
}

export function pickInstalledModelId(
  caps: LiteRtDeviceCapabilities,
  preferredModelId?: string | null,
): LiteRtModelId | null {
  if (preferredModelId && isAllowedModelId(preferredModelId)) {
    const match = caps.models.find(m => m.id === preferredModelId && m.installed);
    if (match) return match.id;
  }
  const recommended = caps.models.find(m => m.recommended && m.installed);
  if (recommended) return recommended.id;
  const anyInstalled = caps.models.find(m => m.installed);
  return anyInstalled?.id ?? null;
}

export async function downloadLiteRtModel(
  modelId: LiteRtModelId,
  options: { wifiOnly?: boolean; onProgress?: (progress: LiteRtDownloadProgress) => void } = {},
): Promise<{ modelId: string; state: string; bytes?: number; sha256?: string }> {
  if (!getModelSpec(modelId)) {
    throw new Error('ai_invalid_model');
  }
  if (activePlatform() !== 'android') {
    throw new Error('ai_device_unavailable');
  }
  const plugin = activePlugin();
  let sub: { remove: () => void } | undefined;
  if (options.onProgress && plugin.addListener) {
    sub = await plugin.addListener('downloadProgress', ev => {
      if (ev.modelId === modelId) {
        options.onProgress?.(ev);
      }
    });
  }
  try {
    return await plugin.downloadModel({ modelId, wifiOnly: options.wifiOnly ?? true });
  } finally {
    sub?.remove();
  }
}

export async function pauseLiteRtDownload(): Promise<void> {
  if (activePlatform() !== 'android') return;
  await activePlugin().pauseDownload();
}

export async function cancelLiteRtDownload(modelId: LiteRtModelId): Promise<void> {
  if (activePlatform() !== 'android') return;
  await activePlugin().cancelDownload({ modelId });
}

export async function deleteLiteRtModel(modelId: LiteRtModelId): Promise<boolean> {
  if (activePlatform() !== 'android') return false;
  const res = await activePlugin().deleteModel({ modelId });
  return res.deleted;
}

export async function generateWithLiteRtLm(
  modelId: LiteRtModelId,
  prompt: string,
  backend: 'gpu' | 'cpu' = 'gpu',
): Promise<LiteRtGenerateResult> {
  if (!getModelSpec(modelId)) {
    throw new Error('ai_invalid_model');
  }
  if (activePlatform() !== 'android') {
    throw new Error('ai_device_unavailable');
  }
  return activePlugin().generate({ modelId, prompt, backend });
}
