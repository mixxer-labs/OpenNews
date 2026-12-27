import { isSecureSecretsSupported } from './secureSecrets';

export type WebSecretKeyName = 'ai_api_key' | 'tts_api_key';

export const WEB_SECRET_VAULT_KEY = 'opennews_web_secret_vault_v1';
const LEGACY_PERSIST_FLAG_KEY = 'opennews_persist_web_keys';
const STORAGE_PREFIX = 'opennews_web_secret_';
const VAULT_ITERATIONS = 210_000;
const MIN_PASSPHRASE_LENGTH = 8;

interface EncryptedWebSecretVault {
  v: 1;
  kdf: 'PBKDF2-SHA-256';
  iterations: number;
  salt: string;
  iv: string;
  ct: string;
}

interface VaultPayload {
  aiKey: string;
  ttsKey: string;
}

function getSession(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function getLocal(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function getCrypto(): Crypto | null {
  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle) return window.crypto;
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) return globalThis.crypto;
    return null;
  } catch {
    return null;
  }
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveVaultKey(
  cryptoApi: Crypto,
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
  usage: 'encrypt' | 'decrypt',
): Promise<CryptoKey> {
  const rawKey = new TextEncoder().encode(passphrase);
  const baseKey = await cryptoApi.subtle.importKey('raw', rawKey, 'PBKDF2', false, ['deriveKey']);
  return cryptoApi.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    [usage],
  );
}

function scrubConfigKeyInLocal(storageKey: string): string {
  const local = getLocal();
  if (!local) return '';
  try {
    const raw = local.getItem(storageKey);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const legacyKey = typeof parsed?.apiKey === 'string' ? parsed.apiKey.trim() : '';
    if (parsed && typeof parsed === 'object' && legacyKey) {
      local.setItem(storageKey, JSON.stringify({ ...parsed, apiKey: '' }));
      return legacyKey;
    }
  } catch {
    // Ignore malformed entries
  }
  return '';
}

function scrubLegacyPlaintextFromLocal(): void {
  const local = getLocal();
  if (!local) return;
  try {
    local.removeItem(LEGACY_PERSIST_FLAG_KEY);
    local.removeItem(`${STORAGE_PREFIX}ai_api_key`);
    local.removeItem(`${STORAGE_PREFIX}tts_api_key`);
    scrubConfigKeyInLocal('opennews_ai_config');
    scrubConfigKeyInLocal('opennews_tts_config');
  } catch {
    // Ignore storage restrictions
  }
}

export function isWebVaultSupported(): boolean {
  return !isSecureSecretsSupported() && getCrypto() !== null;
}

export function hasWebSecretVault(): boolean {
  if (isSecureSecretsSupported()) return false;
  try {
    return Boolean(getLocal()?.getItem(WEB_SECRET_VAULT_KEY));
  } catch {
    return false;
  }
}

export function isWebKeyPersistenceEnabled(): boolean {
  return hasWebSecretVault();
}

export function readWebSecret(name: WebSecretKeyName): string {
  if (isSecureSecretsSupported()) return '';
  const session = getSession();
  const local = getLocal();
  const key = `${STORAGE_PREFIX}${name}`;

  try {
    // Ensure legacy plaintext opt-in flag never remains active
    if (local?.getItem(LEGACY_PERSIST_FLAG_KEY) !== null) {
      local?.removeItem(LEGACY_PERSIST_FLAG_KEY);
    }

    const fromSession = session?.getItem(key)?.trim();
    if (fromSession) {
      local?.removeItem(key);
      return fromSession;
    }

    // One-time migration: move any legacy plaintext key out of localStorage into sessionStorage
    const fromLocal = local?.getItem(key)?.trim();
    if (fromLocal) {
      session?.setItem(key, fromLocal);
      local?.removeItem(key);
      return fromLocal;
    }

    const legacyConfigKey = name === 'ai_api_key' ? 'opennews_ai_config' : 'opennews_tts_config';
    const legacyKey = scrubConfigKeyInLocal(legacyConfigKey);
    if (legacyKey) {
      session?.setItem(key, legacyKey);
      return legacyKey;
    }
  } catch {
    // Ignore storage restrictions cleanly
  }
  return '';
}

export function writeWebSecret(name: WebSecretKeyName, value: string): void {
  if (isSecureSecretsSupported()) return;
  const session = getSession();
  const local = getLocal();
  const key = `${STORAGE_PREFIX}${name}`;
  const trimmed = value.trim();

  try {
    if (trimmed) {
      session?.setItem(key, trimmed);
    } else {
      session?.removeItem(key);
    }
    // Never store plaintext API keys in localStorage
    local?.removeItem(key);
    local?.removeItem(LEGACY_PERSIST_FLAG_KEY);
  } catch {
    // Ignore storage quota or private-mode restrictions cleanly
  }
}

export async function saveWebSecretVault(
  passphrase: string,
  secrets: { aiKey?: string; ttsKey?: string },
): Promise<{ ok: boolean; error?: 'unsupported' | 'passphrase' | 'empty' | 'storage' }> {
  if (isSecureSecretsSupported()) return { ok: false, error: 'unsupported' };
  const cryptoApi = getCrypto();
  const local = getLocal();
  if (!cryptoApi || !local) return { ok: false, error: 'unsupported' };
  if (passphrase.trim().length < MIN_PASSPHRASE_LENGTH) return { ok: false, error: 'passphrase' };

  const payload: VaultPayload = {
    aiKey: (secrets.aiKey ?? '').trim(),
    ttsKey: (secrets.ttsKey ?? '').trim(),
  };
  if (!payload.aiKey && !payload.ttsKey) return { ok: false, error: 'empty' };

  try {
    const salt = new Uint8Array(new ArrayBuffer(16));
    const iv = new Uint8Array(new ArrayBuffer(12));
    cryptoApi.getRandomValues(salt);
    cryptoApi.getRandomValues(iv);

    const key = await deriveVaultKey(cryptoApi, passphrase, salt, VAULT_ITERATIONS, 'encrypt');
    const encoded = new TextEncoder().encode(JSON.stringify(payload));
    const encrypted = await cryptoApi.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);

    const envelope: EncryptedWebSecretVault = {
      v: 1,
      kdf: 'PBKDF2-SHA-256',
      iterations: VAULT_ITERATIONS,
      salt: toBase64(salt),
      iv: toBase64(iv),
      ct: toBase64(new Uint8Array(encrypted)),
    };

    local.setItem(WEB_SECRET_VAULT_KEY, JSON.stringify(envelope));
    scrubLegacyPlaintextFromLocal();
    return { ok: true };
  } catch {
    return { ok: false, error: 'storage' };
  }
}

export async function unlockWebSecretVault(
  passphrase: string,
): Promise<{ ok: boolean; secrets?: VaultPayload; error?: 'unsupported' | 'missing' | 'invalid' }> {
  if (isSecureSecretsSupported()) return { ok: false, error: 'unsupported' };
  const cryptoApi = getCrypto();
  const local = getLocal();
  if (!cryptoApi || !local) return { ok: false, error: 'unsupported' };

  const raw = local.getItem(WEB_SECRET_VAULT_KEY);
  if (!raw) return { ok: false, error: 'missing' };

  try {
    const parsed = JSON.parse(raw) as Partial<EncryptedWebSecretVault>;
    if (
      parsed.v !== 1
      || parsed.kdf !== 'PBKDF2-SHA-256'
      || typeof parsed.iterations !== 'number'
      || !Number.isFinite(parsed.iterations)
      || parsed.iterations < 100_000
      || typeof parsed.salt !== 'string'
      || typeof parsed.iv !== 'string'
      || typeof parsed.ct !== 'string'
    ) {
      return { ok: false, error: 'invalid' };
    }

    const salt = fromBase64(parsed.salt);
    const iv = fromBase64(parsed.iv);
    const ct = fromBase64(parsed.ct);
    const key = await deriveVaultKey(cryptoApi, passphrase, salt, parsed.iterations, 'decrypt');
    const decrypted = await cryptoApi.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
    const payload = JSON.parse(new TextDecoder().decode(decrypted)) as Partial<VaultPayload>;

    const secrets: VaultPayload = {
      aiKey: typeof payload.aiKey === 'string' ? payload.aiKey.trim() : '',
      ttsKey: typeof payload.ttsKey === 'string' ? payload.ttsKey.trim() : '',
    };
    writeWebSecret('ai_api_key', secrets.aiKey);
    writeWebSecret('tts_api_key', secrets.ttsKey);
    return { ok: true, secrets };
  } catch {
    return { ok: false, error: 'invalid' };
  }
}

export function clearWebSecretVault(): void {
  if (isSecureSecretsSupported()) return;
  try {
    getLocal()?.removeItem(WEB_SECRET_VAULT_KEY);
    scrubLegacyPlaintextFromLocal();
  } catch {
    // Ignore storage restrictions
  }
}
