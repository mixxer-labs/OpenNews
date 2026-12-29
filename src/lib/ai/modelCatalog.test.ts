import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatModelBytes,
  getModelSpec,
  hasEnoughStorage,
  isAllowedModelId,
  LITERT_MODEL_CATALOG,
  MIN_RAM_E2B_BYTES,
  MIN_RAM_E4B_BYTES,
  recommendedModelId,
  STORAGE_SAFETY_MARGIN_BYTES,
} from './modelCatalog';

test('LITERT_MODEL_CATALOG contains only pinned Apache-2.0 Gemma 4 E2B and E4B models', () => {
  assert.deepEqual(
    LITERT_MODEL_CATALOG.map(m => m.id),
    ['gemma-4-e2b-it', 'gemma-4-e4b-it'],
  );
  for (const model of LITERT_MODEL_CATALOG) {
    assert.equal(model.license, 'Apache-2.0');
    assert.match(model.commit, /^[0-9a-f]{40}$/);
    assert.match(model.sha256, /^[0-9a-f]{64}$/);
    assert.match(model.webSha256, /^[0-9a-f]{64}$/);
    assert.ok(model.url.startsWith('https://huggingface.co/litert-community/'));
    assert.ok(model.url.includes(model.commit));
    assert.ok(model.webUrl.includes(model.commit));
    assert.ok(model.expectedBytes > 1_000_000_000);
  }
  assert.equal(isAllowedModelId('gemma-4-e2b-it'), true);
  assert.equal(isAllowedModelId('gemma-4-e4b-it'), true);
  assert.equal(isAllowedModelId('embeddinggemma-2-text-270m'), false);
  assert.equal(isAllowedModelId('untrusted-model'), false);
  assert.equal(getModelSpec('gemma-4-e4b-it')?.minRamBytes, MIN_RAM_E4B_BYTES);
});

test('hasEnoughStorage enforces the 512 MB safety margin', () => {
  const required = 2_000_000_000;
  assert.equal(hasEnoughStorage(required, required), false);
  assert.equal(hasEnoughStorage(required + STORAGE_SAFETY_MARGIN_BYTES - 1, required), false);
  assert.equal(hasEnoughStorage(required + STORAGE_SAFETY_MARGIN_BYTES, required), true);
  assert.equal(hasEnoughStorage(0, required), false);
  assert.equal(hasEnoughStorage(-100, required), false);
});

test('recommendedModelId recommends E2B only when RAM and storage suffice', () => {
  const e2b = LITERT_MODEL_CATALOG[0];
  const sufficientStorage = e2b.expectedBytes + STORAGE_SAFETY_MARGIN_BYTES + 1;
  assert.equal(recommendedModelId(MIN_RAM_E2B_BYTES - 1, sufficientStorage), null);
  assert.equal(recommendedModelId(12 * 1024 ** 3, e2b.expectedBytes), null);
  assert.equal(recommendedModelId(8 * 1024 ** 3, sufficientStorage), 'gemma-4-e2b-it');
  assert.equal(recommendedModelId(16 * 1024 ** 3, sufficientStorage), 'gemma-4-e2b-it');
});

test('formatModelBytes formats MB and GB cleanly', () => {
  assert.equal(formatModelBytes(0), '0 MB');
  assert.equal(formatModelBytes(512 * 1024 * 1024), '512 MB');
  assert.equal(formatModelBytes(2481831936), '2.31 GB');
});
