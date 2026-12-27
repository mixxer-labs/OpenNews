import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { handleAiProxy } from './aiProxyHandler.ts';

describe('aiProxyHandler privacy invariants', () => {
  it('never logs API key or prompt and sets Cache-Control: no-store', async () => {
    const logged: string[] = [];
    const origLog = console.log;
    const origWarn = console.warn;
    const origError = console.error;
    const capture = (...args: unknown[]) => logged.push(args.map(String).join(' '));
    console.log = capture;
    console.warn = capture;
    console.error = capture;

    const secretKey = 'sk-secret-canary-do-not-log-12345';
    const secretPrompt = 'VERTRAULICHER_ARTIKELTEXT_CANARY_98765';

    try {
      const result = await handleAiProxy(
        {
          provider: 'openai',
          apiKey: secretKey,
          model: 'gpt-6-luna',
          prompt: secretPrompt,
          expectJson: true,
        },
        {
          fetchPublic: async () => new Response(
            JSON.stringify({
              error: { message: `Invalid API key ${secretKey} provided` },
            }),
            { status: 401, headers: { 'Content-Type': 'application/json' } },
          ),
          readPublicText: async resp => resp.text(),
        },
      );

      assert.equal(result.headers?.['Cache-Control'], 'no-store');
      const serializedResult = JSON.stringify(result);
      assert.equal(serializedResult.includes(secretKey), false, 'API key must not leak in response');
      assert.equal(serializedResult.includes(secretPrompt), false, 'Prompt must not leak in response');
      assert.equal(logged.join('\n').includes(secretKey), false, 'API key must not be logged');
      assert.equal(logged.join('\n').includes(secretPrompt), false, 'Prompt must not be logged');
    } finally {
      console.log = origLog;
      console.warn = origWarn;
      console.error = origError;
    }
  });
});
