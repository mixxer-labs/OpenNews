import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  clearWebSecretVault,
  hasWebSecretVault,
  isWebKeyPersistenceEnabled,
  readWebSecret,
  saveWebSecretVault,
  unlockWebSecretVault,
  WEB_SECRET_VAULT_KEY,
  writeWebSecret,
} from './webSecretStorage.ts';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return [...store.keys()][index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function withMockWindow<T>(sessionStorage: Storage, localStorage: Storage, fn: () => T): T {
  const origWindow = globalThis.window;
  (globalThis as unknown as { window: { sessionStorage: Storage; localStorage: Storage; crypto?: Crypto } }).window = {
    sessionStorage,
    localStorage,
    crypto: globalThis.crypto,
  };
  try {
    return fn();
  } finally {
    (globalThis as unknown as { window: unknown }).window = origWindow;
  }
}

describe('webSecretStorage', () => {
  it('stores keys strictly in sessionStorage and never writes plaintext keys to localStorage', () => {
    const sessionStorage = createMemoryStorage();
    const localStorage = createMemoryStorage();

    withMockWindow(sessionStorage, localStorage, () => {
      assert.equal(isWebKeyPersistenceEnabled(), false);
      writeWebSecret('ai_api_key', 'AIzaSySessionOnly123');
      writeWebSecret('tts_api_key', 'sk-tts-session');
      assert.equal(readWebSecret('ai_api_key'), 'AIzaSySessionOnly123');
      assert.equal(readWebSecret('tts_api_key'), 'sk-tts-session');
      assert.equal(sessionStorage.getItem('opennews_web_secret_ai_api_key'), 'AIzaSySessionOnly123');
      assert.equal(localStorage.getItem('opennews_web_secret_ai_api_key'), null);
      assert.equal(localStorage.getItem('opennews_web_secret_tts_api_key'), null);
    });
  });

  it('encrypts secrets in localStorage with PBKDF2 + AES-GCM, rejects wrong passphrase, unlocks into sessionStorage, and deletes vault', async () => {
    const sessionStorage = createMemoryStorage();
    const localStorage = createMemoryStorage();
    const origWindow = globalThis.window;
    (globalThis as unknown as { window: { sessionStorage: Storage; localStorage: Storage; crypto?: Crypto } }).window = {
      sessionStorage,
      localStorage,
      crypto: globalThis.crypto,
    };

    try {
      const saveResult = await saveWebSecretVault('correct horse battery staple', {
        aiKey: 'AIzaSySecretVaultValue',
        ttsKey: 'sk-tts-vault-value',
      });
      assert.equal(saveResult.ok, true);
      assert.equal(hasWebSecretVault(), true);
      assert.equal(isWebKeyPersistenceEnabled(), true);

      const rawVault = localStorage.getItem(WEB_SECRET_VAULT_KEY);
      assert.ok(rawVault);
      assert.equal(rawVault.includes('AIzaSySecretVaultValue'), false);
      assert.equal(rawVault.includes('sk-tts-vault-value'), false);
      assert.equal(localStorage.getItem('opennews_web_secret_ai_api_key'), null);
      assert.equal(localStorage.getItem('opennews_web_secret_tts_api_key'), null);

      const parsedVault = JSON.parse(rawVault) as { v: number; kdf: string; iterations: number; salt: string; iv: string; ct: string };
      assert.equal(parsedVault.v, 1);
      assert.equal(parsedVault.kdf, 'PBKDF2-SHA-256');
      assert.equal(parsedVault.iterations, 210_000);
      assert.ok(parsedVault.salt.length > 10);
      assert.ok(parsedVault.iv.length > 10);
      assert.ok(parsedVault.ct.length > 10);

      // Simulate new browser session
      sessionStorage.clear();
      assert.equal(readWebSecret('ai_api_key'), '');

      // Wrong passphrase must fail cleanly without touching sessionStorage
      const wrong = await unlockWebSecretVault('wrong passphrase');
      assert.equal(wrong.ok, false);
      assert.equal(wrong.error, 'invalid');
      assert.equal(readWebSecret('ai_api_key'), '');

      // Correct passphrase unlocks into sessionStorage
      const unlocked = await unlockWebSecretVault('correct horse battery staple');
      assert.equal(unlocked.ok, true);
      assert.deepEqual(unlocked.secrets, {
        aiKey: 'AIzaSySecretVaultValue',
        ttsKey: 'sk-tts-vault-value',
      });
      assert.equal(readWebSecret('ai_api_key'), 'AIzaSySecretVaultValue');
      assert.equal(readWebSecret('tts_api_key'), 'sk-tts-vault-value');

      // Clearing vault removes encrypted blob from localStorage while keeping current session keys
      clearWebSecretVault();
      assert.equal(hasWebSecretVault(), false);
      assert.equal(localStorage.getItem(WEB_SECRET_VAULT_KEY), null);
      assert.equal(readWebSecret('ai_api_key'), 'AIzaSySecretVaultValue');
    } finally {
      (globalThis as unknown as { window: unknown }).window = origWindow;
    }
  });

  it('rejects too-short passphrases when saving the vault', async () => {
    const sessionStorage = createMemoryStorage();
    const localStorage = createMemoryStorage();
    const origWindow = globalThis.window;
    (globalThis as unknown as { window: { sessionStorage: Storage; localStorage: Storage; crypto?: Crypto } }).window = {
      sessionStorage,
      localStorage,
      crypto: globalThis.crypto,
    };
    try {
      const res = await saveWebSecretVault('short', { aiKey: 'AIzaSyTest' });
      assert.equal(res.ok, false);
      assert.equal(hasWebSecretVault(), false);
    } finally {
      (globalThis as unknown as { window: unknown }).window = origWindow;
    }
  });

  it('migrates legacy plaintext keys from opennews_ai_config and opennews_web_secret_* into sessionStorage and scrubs localStorage', () => {
    const sessionStorage = createMemoryStorage();
    const localStorage = createMemoryStorage();
    localStorage.setItem('opennews_persist_web_keys', 'true');
    localStorage.setItem('opennews_ai_config', JSON.stringify({ provider: 'google', apiKey: 'AIzaLegacyKey' }));
    localStorage.setItem('opennews_web_secret_tts_api_key', 'sk-legacy-tts');

    withMockWindow(sessionStorage, localStorage, () => {
      assert.equal(readWebSecret('ai_api_key'), 'AIzaLegacyKey');
      assert.equal(readWebSecret('tts_api_key'), 'sk-legacy-tts');
      assert.equal(sessionStorage.getItem('opennews_web_secret_ai_api_key'), 'AIzaLegacyKey');
      assert.equal(sessionStorage.getItem('opennews_web_secret_tts_api_key'), 'sk-legacy-tts');
      const cleaned = JSON.parse(localStorage.getItem('opennews_ai_config') || '{}') as { apiKey?: string };
      assert.equal(cleaned.apiKey, '');
      assert.equal(localStorage.getItem('opennews_web_secret_tts_api_key'), null);
      assert.equal(localStorage.getItem('opennews_persist_web_keys'), null);
    });
  });
});
