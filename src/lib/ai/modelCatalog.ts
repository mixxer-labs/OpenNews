export type LiteRtModelId = 'gemma-4-e2b-it' | 'gemma-4-e4b-it';

export interface LiteRtModelSpec {
  readonly id: LiteRtModelId;
  readonly displayName: string;
  readonly fileName: string;
  readonly webFileName: string;
  readonly url: string;
  readonly webUrl: string;
  readonly expectedBytes: number;
  readonly webExpectedBytes: number;
  readonly sha256: string;
  readonly webSha256: string;
  readonly license: 'Apache-2.0';
  readonly minRamBytes: number;
  readonly commit: string;
  readonly summaryKey: 'e2b' | 'e4b';
}

export const STORAGE_SAFETY_MARGIN_BYTES = 512 * 1024 * 1024;
export const MIN_RAM_E2B_BYTES = 5 * 1024 * 1024 * 1024;
export const MIN_RAM_E4B_BYTES = 10 * 1024 * 1024 * 1024;

/**
 * Curated, pinned LiteRT-LM model catalog (Apache-2.0, ungated Hugging Face repos).
 * EmbeddingGemma 2 Text 270M is intentionally omitted (see D-014): existing local
 * DACH clustering already achieves P/R=1.00 in 15.4 ms without a 165 MB download.
 */
export const LITERT_MODEL_CATALOG: readonly LiteRtModelSpec[] = [
  {
    id: 'gemma-4-e2b-it',
    displayName: 'Gemma 4 E2B IT',
    fileName: 'gemma-4-E2B-it.litertlm',
    webFileName: 'gemma-4-E2B-it-web.litertlm',
    commit: 'c6a1202a829ddd234650c1adaebfa7215c935c8b',
    url: 'https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/c6a1202a829ddd234650c1adaebfa7215c935c8b/gemma-4-E2B-it.litertlm',
    webUrl: 'https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/c6a1202a829ddd234650c1adaebfa7215c935c8b/gemma-4-E2B-it-web.litertlm',
    expectedBytes: 2481831936,
    webExpectedBytes: 2008432640,
    sha256: '3bbd6af6e175fec302cf1a0ebbbf13a0dd15a446215e20abec980042d9f27415',
    webSha256: '3a08e8d94e23b814ae5414469c370c503813949acb8ceaa17e4ebf8a35af35b5',
    license: 'Apache-2.0',
    minRamBytes: MIN_RAM_E2B_BYTES,
    summaryKey: 'e2b',
  },
  {
    id: 'gemma-4-e4b-it',
    displayName: 'Gemma 4 E4B IT',
    fileName: 'gemma-4-E4B-it.litertlm',
    webFileName: 'gemma-4-E4B-it-web.litertlm',
    commit: 'b36a48015f01c40eb6f973fc4dd3b7e67d1f734e',
    url: 'https://huggingface.co/litert-community/gemma-4-E4B-it-litert-lm/resolve/b36a48015f01c40eb6f973fc4dd3b7e67d1f734e/gemma-4-E4B-it.litertlm',
    webUrl: 'https://huggingface.co/litert-community/gemma-4-E4B-it-litert-lm/resolve/b36a48015f01c40eb6f973fc4dd3b7e67d1f734e/gemma-4-E4B-it-web.litertlm',
    expectedBytes: 3486040064,
    webExpectedBytes: 2969059328,
    sha256: '5fe10535721076d52470ace26f54952b1648fbbaf5e56f707e5432a74dc5bd1d',
    webSha256: '3904d826d5dddd25ea173e85204caec09e68ba038116e9b992b69cbdc94f57a0',
    license: 'Apache-2.0',
    minRamBytes: MIN_RAM_E4B_BYTES,
    summaryKey: 'e4b',
  },
];

export function getModelSpec(modelId: string | undefined | null): LiteRtModelSpec | undefined {
  if (!modelId) return undefined;
  return LITERT_MODEL_CATALOG.find(item => item.id === modelId);
}

export function isAllowedModelId(modelId: string | undefined | null): modelId is LiteRtModelId {
  return Boolean(getModelSpec(modelId));
}

export function hasEnoughStorage(freeBytes: number, requiredBytes: number): boolean {
  if (!Number.isFinite(freeBytes) || !Number.isFinite(requiredBytes) || freeBytes <= 0 || requiredBytes < 0) {
    return false;
  }
  return freeBytes >= requiredBytes + STORAGE_SAFETY_MARGIN_BYTES;
}

export function recommendedModelId(totalRamBytes: number, freeStorageBytes: number): LiteRtModelId | null {
  const e2b = LITERT_MODEL_CATALOG[0];
  if (totalRamBytes < e2b.minRamBytes) return null;
  if (!hasEnoughStorage(freeStorageBytes, e2b.expectedBytes)) return null;
  return e2b.id;
}

export function formatModelBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  const mb = bytes / (1024 * 1024);
  return `${Math.round(mb)} MB`;
}
