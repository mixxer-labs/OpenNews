import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseProviderModelsResponse, resolveModelsListEndpoint } from './modelDiscovery.ts';

describe('modelDiscovery', () => {
  it('parses Google models fixture and filters non-chat models', () => {
    const models = parseProviderModelsResponse('google', {
      models: [
        { name: 'models/gemini-flash-lite-latest', displayName: 'Gemini Flash Lite', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/gemini-flash-latest', displayName: 'Gemini Flash', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/text-embedding-004', displayName: 'Embed', supportedGenerationMethods: ['embedContent'] },
        { name: 'models/imagen-3', displayName: 'Imagen', supportedGenerationMethods: ['generateContent'] },
      ],
    });
    assert.equal(models.length, 2);
    assert.equal(models[0].id, 'gemini-flash-lite-latest');
    assert.equal(models[0].tier, 'fast');
    assert.equal(models[1].tier, 'balanced');
  });

  it('parses OpenAI, Anthropic, Mistral, and Ollama model list fixtures', () => {
    const openai = parseProviderModelsResponse('openai', {
      data: [
        { id: 'gpt-6-luna' },
        { id: 'whisper-1' },
        { id: 'gpt-6.2-sol' },
      ],
    });
    assert.deepEqual(openai.map(m => m.id), ['gpt-6-luna', 'gpt-6.2-sol']);
    assert.equal(openai[0].tier, 'balanced');
    assert.equal(openai[1].tier, 'best');

    const anthropic = parseProviderModelsResponse('anthropic', {
      data: [
        { id: 'claude-haiku-5-5', display_name: 'Claude Haiku 5.5' },
        { id: 'claude-opus-5-5', display_name: 'Claude Opus 5.5' },
      ],
    });
    assert.equal(anthropic[0].tier, 'fast');
    assert.equal(anthropic[1].tier, 'best');

    const ollama = parseProviderModelsResponse('custom', {
      models: [{ name: 'qwen2.5:7b' }, { name: 'nomic-embed-text:latest' }],
    });
    assert.deepEqual(ollama.map(m => m.id), ['qwen2.5:7b']);
    assert.equal(ollama[0].tier, 'fast');
  });

  it('derives OpenAI-compatible and Ollama model list URLs cleanly', () => {
    assert.equal(
      resolveModelsListEndpoint('custom', 'http://localhost:11434/v1/chat/completions'),
      'http://localhost:11434/v1/models',
    );
    assert.equal(
      resolveModelsListEndpoint('custom', 'http://localhost:11434/api/chat'),
      'http://localhost:11434/api/tags',
    );
    assert.equal(resolveModelsListEndpoint('device'), null);
  });
});
