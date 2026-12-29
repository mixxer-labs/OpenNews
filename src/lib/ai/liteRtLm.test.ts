import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cancelLiteRtDownload,
  deleteLiteRtModel,
  downloadLiteRtModel,
  generateWithLiteRtLm,
  getLiteRtCapabilities,
  pauseLiteRtDownload,
  pickInstalledModelId,
  setLiteRtLmPluginForTests,
  type LiteRtDownloadProgress,
  type LiteRtLmPlugin,
} from './liteRtLm';
import { LITERT_MODEL_CATALOG } from './modelCatalog';

function createMockPlugin(): LiteRtLmPlugin & {
  calls: string[];
  emitProgress?: (event: LiteRtDownloadProgress) => void;
} {
  const state = {
    calls: [] as string[],
    emitProgress: undefined as ((event: LiteRtDownloadProgress) => void) | undefined,
  };
  return {
    get calls() {
      return state.calls;
    },
    get emitProgress() {
      return state.emitProgress;
    },
    async getDeviceCapabilities() {
      state.calls.push('caps');
      return {
        supported: true,
        totalRamBytes: 15 * 1024 ** 3,
        freeStorageBytes: 100 * 1024 ** 3,
        isWifi: true,
        downloading: false,
        models: LITERT_MODEL_CATALOG.map((spec, idx) => ({
          id: spec.id,
          fileName: spec.fileName,
          expectedBytes: spec.expectedBytes,
          license: spec.license,
          sha256: spec.sha256,
          minRamBytes: spec.minRamBytes,
          eligible: true,
          installed: idx === 0,
          partialBytes: 0,
          recommended: idx === 0,
        })),
      };
    },
    async downloadModel({ modelId, wifiOnly }) {
      state.calls.push(`download:${modelId}:${wifiOnly}`);
      state.emitProgress?.({ modelId, bytes: 100, totalBytes: 200, progress: 50, state: 'downloading' });
      return { modelId, state: 'installed', bytes: 200 };
    },
    async pauseDownload() {
      state.calls.push('pause');
      return { paused: true };
    },
    async cancelDownload({ modelId }) {
      state.calls.push(`cancel:${modelId}`);
      return { cancelled: true };
    },
    async deleteModel({ modelId }) {
      state.calls.push(`delete:${modelId}`);
      return { deleted: true };
    },
    async generate({ modelId, prompt, backend }) {
      state.calls.push(`gen:${modelId}:${backend}:${prompt.length}`);
      return { text: '{"bullets":["Fakt 1"]}', modelId, backend: backend ?? 'gpu', loadMs: 10, latencyMs: 50 };
    },
    async cancel() {
      state.calls.push('cancelGen');
      return { cancelled: true };
    },
    async unload() {
      state.calls.push('unload');
      return { unloaded: true };
    },
    async addListener(_eventName, listener) {
      state.emitProgress = listener;
      return {
        remove: () => {
          state.emitProgress = undefined;
        },
      };
    },
  };
}

test('liteRtLm bridge queries capabilities, streams progress, downloads, generates, pauses, cancels, and deletes on Android', async () => {
  const mock = createMockPlugin();
  setLiteRtLmPluginForTests(mock, 'android');
  try {
    const caps = await getLiteRtCapabilities();
    assert.equal(caps.platform, 'android');
    assert.equal(caps.supported, true);
    assert.equal(pickInstalledModelId(caps), 'gemma-4-e2b-it');
    assert.equal(pickInstalledModelId(caps, 'gemma-4-e4b-it'), 'gemma-4-e2b-it');

    const progress: number[] = [];
    const dl = await downloadLiteRtModel('gemma-4-e2b-it', {
      wifiOnly: true,
      onProgress: ev => progress.push(ev.progress),
    });
    assert.equal(dl.state, 'installed');
    assert.deepEqual(progress, [50]);

    const res = await generateWithLiteRtLm('gemma-4-e2b-it', 'Hallo', 'gpu');
    assert.equal(res.backend, 'gpu');
    assert.ok(res.text.includes('Fakt 1'));

    await pauseLiteRtDownload();
    await cancelLiteRtDownload('gemma-4-e2b-it');
    assert.equal(await deleteLiteRtModel('gemma-4-e2b-it'), true);

    assert.ok(mock.calls.includes('download:gemma-4-e2b-it:true'));
    assert.ok(mock.calls.includes('pause'));
    assert.ok(mock.calls.includes('cancel:gemma-4-e2b-it'));
    assert.ok(mock.calls.includes('delete:gemma-4-e2b-it'));
  } finally {
    setLiteRtLmPluginForTests(null, null);
  }
});

test('liteRtLm returns honest unavailable capabilities on non-Android environments', async () => {
  setLiteRtLmPluginForTests(null, 'web');
  try {
    const caps = await getLiteRtCapabilities();
    assert.equal(caps.platform, 'web');
    assert.equal(caps.supported, false);
    assert.ok(caps.webFeatures);
    await assert.rejects(() => downloadLiteRtModel('gemma-4-e2b-it'), /ai_device_unavailable/);
    await assert.rejects(() => generateWithLiteRtLm('gemma-4-e2b-it', 'Test'), /ai_device_unavailable/);
  } finally {
    setLiteRtLmPluginForTests(null, null);
  }
});
