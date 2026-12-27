import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CUSTOM_ENDPOINT_PRESETS, isPrivateLanIpv4, validateCustomAIEndpoint } from './customEndpoint.ts';

describe('customEndpoint validation', () => {
  it('provides Ollama, LM Studio, and OpenAI-compatible presets', () => {
    assert.deepEqual(CUSTOM_ENDPOINT_PRESETS.map(p => p.id), ['ollama', 'lmstudio', 'openai-compat']);
  });

  it('allows localhost HTTP on desktop and rejects public HTTP', () => {
    assert.equal(validateCustomAIEndpoint('http://localhost:11434/v1/chat/completions', { isAndroid: false }).allowed, true);
    assert.equal(validateCustomAIEndpoint('http://127.0.0.1:1234/v1/chat/completions', { isAndroid: false }).allowed, true);
    assert.equal(validateCustomAIEndpoint('http://example.com/v1/chat/completions', { isAndroid: false }).allowed, false);
    assert.equal(validateCustomAIEndpoint('https://openrouter.ai/api/v1/chat/completions', { isAndroid: false }).allowed, true);
  });

  it('explains localhost pitfall on Android and requires explicit opt-in for RFC1918 LAN HTTP', () => {
    const localhost = validateCustomAIEndpoint('http://localhost:11434/v1/chat/completions', { isAndroid: true });
    assert.equal(localhost.allowed, false);
    assert.equal(localhost.reason, 'android_localhost');

    const lanBlocked = validateCustomAIEndpoint('http://192.168.1.42:11434/v1/chat/completions', {
      isAndroid: true,
      allowLanHttpOnAndroid: false,
    });
    assert.equal(lanBlocked.allowed, false);
    assert.equal(lanBlocked.reason, 'android_lan_requires_opt_in');

    const lanOptIn = validateCustomAIEndpoint('http://192.168.1.42:11434/v1/chat/completions', {
      isAndroid: true,
      allowLanHttpOnAndroid: true,
    });
    assert.equal(lanOptIn.allowed, true);
    assert.ok(lanOptIn.warning);

    // Public HTTP stays blocked even with LAN opt-in
    const publicHttp = validateCustomAIEndpoint('http://8.8.8.8:11434/v1/chat/completions', {
      isAndroid: true,
      allowLanHttpOnAndroid: true,
    });
    assert.equal(publicHttp.allowed, false);
  });

  it('detects RFC1918 IPv4 ranges accurately', () => {
    assert.equal(isPrivateLanIpv4('10.0.0.5'), true);
    assert.equal(isPrivateLanIpv4('172.16.0.1'), true);
    assert.equal(isPrivateLanIpv4('172.31.255.254'), true);
    assert.equal(isPrivateLanIpv4('172.32.0.1'), false);
    assert.equal(isPrivateLanIpv4('192.168.178.10'), true);
    assert.equal(isPrivateLanIpv4('1.1.1.1'), false);
  });
});
