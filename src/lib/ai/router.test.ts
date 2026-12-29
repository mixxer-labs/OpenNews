import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AIProviderConfig } from '../../types/news.ts';
import { resolveProviderForCapability } from './router.ts';

const deviceConfig: AIProviderConfig = {
  provider: 'device',
  model: 'local',
  autoSummarize: true,
};

describe('local AI capability router', () => {
  it('prefers litert-lm over android-nano and extractive when available', () => {
    const decision = resolveProviderForCapability({
      capability: 'summarize',
      language: 'de',
      platform: 'android',
      mode: 'auto-private',
      config: deviceConfig,
      availability: {
        litertLm: { summarize: 'available' },
        androidNano: { summarize: 'available' },
      },
    });
    assert.equal(decision.providerId, 'litert-lm');
    assert.equal(decision.where, 'device');
    assert.deepEqual(decision.fallbackChain, ['litert-lm', 'android-nano', 'extractive']);
  });

  it('prefers chrome-builtin over extractive on web when litert-lm is unavailable', () => {
    const decision = resolveProviderForCapability({
      capability: 'summarize',
      language: 'de',
      platform: 'web',
      mode: 'auto-private',
      config: deviceConfig,
      availability: {
        litertLm: { summarize: 'unavailable' },
        chromeBuiltin: { summarize: 'available' },
      },
    });
    assert.equal(decision.providerId, 'chrome-builtin');
    assert.equal(decision.where, 'device');
    assert.deepEqual(decision.fallbackChain, ['chrome-builtin', 'extractive']);
  });

  it('falls back to extractive when no local model is ready', () => {
    const decision = resolveProviderForCapability({
      capability: 'summarize',
      language: 'de',
      platform: 'web',
      mode: 'auto-private',
      config: deviceConfig,
    });
    assert.equal(decision.providerId, 'extractive');
    assert.equal(decision.where, 'device');
  });

  it('uses extractive or none when AI mode is off', () => {
    const summary = resolveProviderForCapability({
      capability: 'summarize',
      language: 'de',
      platform: 'android',
      mode: 'off',
      config: deviceConfig,
    });
    assert.equal(summary.providerId, 'extractive');

    const ask = resolveProviderForCapability({
      capability: 'askStory',
      language: 'de',
      platform: 'android',
      mode: 'off',
      config: deviceConfig,
    });
    assert.equal(ask.providerId, 'none');
  });

  it('routes speak strictly to system-tts', () => {
    const decision = resolveProviderForCapability({
      capability: 'speak',
      language: 'de',
      platform: 'android',
      mode: 'off',
      config: deviceConfig,
    });
    assert.equal(decision.providerId, 'system-tts');
    assert.equal(decision.where, 'device');
  });
});
