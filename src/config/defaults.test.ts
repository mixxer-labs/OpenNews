import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BALANCED_TEXT_MIX,
  DEFAULT_AI_MODE,
  DEFAULT_EDITION_SIZE,
  DEFAULT_WIFI_ONLY_DOWNLOADS,
  detectLocaleDefaults,
  EDITION_SIZES,
  resolveAIMode,
  resolveEditionSize,
} from './defaults.ts';

describe('src/config/defaults', () => {
  it('derives balanced German defaults for de-DE without geolocation, pool, or push', () => {
    const defaults = detectLocaleDefaults(['de-DE', 'en-US'], 'Europe/Berlin');
    assert.equal(defaults.language, 'de');
    assert.equal(defaults.region, 'DE');
    assert.deepEqual(defaults.contentLanguages, ['de', 'en']);
    assert.equal(defaults.aiMode, 'auto-private');
    assert.equal(defaults.editionSize, 'normal');
    assert.equal(defaults.editionStoryCount, 10);
    assert.equal(defaults.wifiOnlyDownloads, true);
    assert.equal(defaults.theme, 'system');
    assert.equal(defaults.motion, 'system');
    assert.equal(defaults.textScale, 'normal');
    assert.equal(defaults.requiresGeolocation, false);
    assert.equal(defaults.requiresStoryPool, false);
    assert.equal(defaults.requiresPush, false);
    assert.ok(defaults.topics.includes('politics'));
    assert.ok(defaults.topics.includes('economy'));
    assert.ok(defaults.topics.includes('science'));
    assert.ok(defaults.topics.includes('technology'));
    assert.ok(defaults.topics.includes('sport'));
    // Includes public broadcaster, national, and international sources for DE
    const deMix = BALANCED_TEXT_MIX.DE!;
    for (const id of deMix.publicBroadcaster) assert.ok(defaults.starterSourceIds.includes(id));
    for (const id of deMix.national) assert.ok(defaults.starterSourceIds.includes(id));
    for (const id of deMix.international) assert.ok(defaults.starterSourceIds.includes(id));
  });

  it('infers AT and CH regions from IANA timezone without asking permission', () => {
    const at = detectLocaleDefaults(['de-AT'], 'Europe/Vienna');
    assert.equal(at.region, 'AT');
    assert.ok(at.starterSourceIds.includes('orf'));
    assert.ok(at.starterSourceIds.includes('standard'));

    const ch = detectLocaleDefaults(['de-CH'], 'Europe/Zurich');
    assert.equal(ch.region, 'CH');
    assert.ok(ch.starterSourceIds.includes('srf'));
    assert.ok(ch.starterSourceIds.includes('nzz'));
  });

  it('supports French, English, Spanish, Italian, and Portuguese locales', () => {
    assert.equal(detectLocaleDefaults(['fr-FR'], 'Europe/Paris').region, 'FR');
    assert.equal(detectLocaleDefaults(['en-GB'], 'Europe/London').region, 'UK');
    assert.equal(detectLocaleDefaults(['es-ES'], 'Europe/Madrid').region, 'ES');
    assert.equal(detectLocaleDefaults(['it-IT'], 'Europe/Rome').region, 'IT');
    assert.equal(detectLocaleDefaults(['pt-BR'], 'America/Sao_Paulo').region, 'BR');
  });

  it('maps edition sizes and AI modes safely with private defaults', () => {
    assert.equal(EDITION_SIZES.short.storyCount, 5);
    assert.equal(EDITION_SIZES.normal.storyCount, 10);
    assert.equal(EDITION_SIZES.detailed.storyCount, 20);
    assert.equal(DEFAULT_EDITION_SIZE, 'normal');
    assert.equal(DEFAULT_AI_MODE, 'auto-private');
    assert.equal(DEFAULT_WIFI_ONLY_DOWNLOADS, true);
    assert.equal(resolveEditionSize('short'), 'short');
    assert.equal(resolveEditionSize('invalid'), 'normal');
    assert.equal(resolveAIMode('best-quality'), 'auto-private');
    assert.equal(resolveAIMode('off'), 'off');
    assert.equal(resolveAIMode('cloud-always'), 'auto-private');
  });
});
