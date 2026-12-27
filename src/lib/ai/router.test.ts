import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AIProviderConfig } from '../../types/news.ts';
import { resolveProviderForCapability } from './router.ts';

const deviceConfig: AIProviderConfig = {
  provider: 'device',
  apiKey: '',
  model: 'gemini-nano',
  autoSummarize: true,
};

const cloudConfig: AIProviderConfig = {
  provider: 'google',
  apiKey: 'test-key-not-real',
  model: 'gemini-flash-latest',
  autoSummarize: true,
};

const customConfig: AIProviderConfig = {
  provider: 'custom',
  apiKey: '',
  model: 'qwen2.5:7b',
  customEndpoint: 'http://localhost:11434/v1/chat/completions',
  autoSummarize: true,
};

describe('AI capability router', () => {
  it('prefers android-nano over cloud in auto-private mode', () => {
    const decision = resolveProviderForCapability({
      capability: 'summarize',
      language: 'de',
      platform: 'android',
      mode: 'auto-private',
      config: cloudConfig,
      availability: { androidNano: { summarize: 'available' } },
      hasCloudConsent: true,
    });
    assert.equal(decision.providerId, 'android-nano');
    assert.equal(decision.where, 'device');
    assert.deepEqual(decision.fallbackChain, ['android-nano', 'byok-cloud', 'extractive']);
  });

  it('prefers chrome-builtin over cloud on web in auto-private mode', () => {
    const decision = resolveProviderForCapability({
      capability: 'askStory',
      language: 'de',
      platform: 'web',
      mode: 'auto-private',
      config: cloudConfig,
      availability: { chromeBuiltin: { askStory: 'available' } },
      hasCloudConsent: true,
    });
    assert.equal(decision.providerId, 'chrome-builtin');
    assert.equal(decision.where, 'device');
    assert.deepEqual(decision.fallbackChain, ['chrome-builtin', 'byok-cloud']);
  });

  it('uses own-endpoint before byok-cloud in auto-private mode when consented', () => {
    const decision = resolveProviderForCapability({
      capability: 'summarize',
      language: 'de',
      platform: 'web',
      mode: 'auto-private',
      config: customConfig,
      availability: { chromeBuiltin: { summarize: 'unavailable' } },
      hasCustomEndpointConsent: true,
    });
    assert.equal(decision.providerId, 'own-endpoint');
    assert.equal(decision.where, 'own-endpoint');
  });

  it('never routes to cloud without explicit consent', () => {
    const decision = resolveProviderForCapability({
      capability: 'askStory',
      language: 'de',
      platform: 'web',
      mode: 'auto-private',
      config: cloudConfig,
      availability: { chromeBuiltin: { askStory: 'unavailable' } },
      hasCloudConsent: false,
    });
    assert.equal(decision.providerId, 'byok-cloud');
    assert.equal(decision.availability, 'unavailable');
    assert.equal(decision.requiresConsent, true);

    const summaryDecision = resolveProviderForCapability({
      capability: 'summarize',
      language: 'de',
      platform: 'web',
      mode: 'auto-private',
      config: cloudConfig,
      hasCloudConsent: false,
    });
    assert.equal(summaryDecision.providerId, 'extractive');
    assert.equal(summaryDecision.where, 'device');
  });

  it('prefers byok-cloud over device in best-quality opt-in mode when consented', () => {
    const decision = resolveProviderForCapability({
      capability: 'summarize',
      language: 'de',
      platform: 'android',
      mode: 'best-quality',
      config: cloudConfig,
      availability: { androidNano: { summarize: 'available' } },
      hasCloudConsent: true,
    });
    assert.equal(decision.providerId, 'byok-cloud');
    assert.equal(decision.where, 'cloud');
    assert.deepEqual(decision.fallbackChain, ['byok-cloud', 'android-nano', 'extractive']);
  });

  it('restricts off mode to extractive or system-tts only', () => {
    const summary = resolveProviderForCapability({
      capability: 'summarize',
      language: 'de',
      platform: 'web',
      mode: 'off',
      config: cloudConfig,
      hasCloudConsent: true,
    });
    assert.equal(summary.providerId, 'extractive');

    const ask = resolveProviderForCapability({
      capability: 'askStory',
      language: 'de',
      platform: 'web',
      mode: 'off',
      config: cloudConfig,
      hasCloudConsent: true,
    });
    assert.equal(ask.providerId, 'none');

    const speak = resolveProviderForCapability({
      capability: 'speak',
      language: 'de',
      platform: 'web',
      mode: 'off',
      config: cloudConfig,
    });
    assert.equal(speak.providerId, 'system-tts');
  });

  it('flags downloadable on-device models when no extractive fallback exists', () => {
    const decision = resolveProviderForCapability({
      capability: 'translate',
      language: 'en',
      platform: 'web',
      mode: 'auto-private',
      config: deviceConfig,
      availability: { chromeBuiltin: { translate: 'downloadable' } },
    });
    assert.equal(decision.providerId, 'chrome-builtin');
    assert.equal(decision.availability, 'downloadable');
    assert.equal(decision.requiresDownload, true);
  });

  it('routes embed to android-nano when available and extractive otherwise', () => {
    const nano = resolveProviderForCapability({
      capability: 'embed',
      language: 'de',
      platform: 'android',
      mode: 'auto-private',
      config: deviceConfig,
      availability: { androidNano: { embed: 'available' } },
    });
    assert.equal(nano.providerId, 'android-nano');

    const desktop = resolveProviderForCapability({
      capability: 'embed',
      language: 'de',
      platform: 'web',
      mode: 'auto-private',
      config: deviceConfig,
    });
    assert.equal(desktop.providerId, 'extractive');
  });
});
