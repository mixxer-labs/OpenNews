import assert from 'node:assert/strict';
import test from 'node:test';
import { filterCitedStatements } from './storyCitations';

test('filterCitedStatements keeps only statements citing allowed sources and counts dropped ones', () => {
  const raw =
    'Die Regierung plant ein neues Paket [Tagesschau]. Der Minister trat sofort zurück. Laut Bericht liegt der Entwurf vor [DER SPIEGEL]. Unbelegte Spekulation [UnbekannteQuelle].';
  const result = filterCitedStatements(raw, ['Tagesschau', 'DER SPIEGEL']);
  assert.equal(
    result.text,
    'Die Regierung plant ein neues Paket [Tagesschau]. Laut Bericht liegt der Entwurf vor [DER SPIEGEL].',
  );
  assert.deepEqual(result.citedSources, ['Tagesschau', 'DER SPIEGEL']);
  assert.equal(result.droppedCount, 2);
});

test('filterCitedStatements matches citations case-insensitively and returns empty text when all are uncited', () => {
  const mixed = 'Erster Fakt [tagesschau]. Zweiter Fakt ohne Beleg.';
  const kept = filterCitedStatements(mixed, ['Tagesschau']);
  assert.equal(kept.text, 'Erster Fakt [tagesschau].');
  assert.deepEqual(kept.citedSources, ['Tagesschau']);
  assert.equal(kept.droppedCount, 1);

  const none = filterCitedStatements('Alles ohne Quellenangabe.', ['Tagesschau']);
  assert.equal(none.text, '');
  assert.deepEqual(none.citedSources, []);
  assert.equal(none.droppedCount, 1);
});

test('filterCitedStatements handles multiline bullets cleanly', () => {
  const bullets = '- Punkt eins [ZDFheute]\n- Punkt zwei ohne Quelle\n- Punkt drei [Tagesschau, ZDFheute]';
  const result = filterCitedStatements(bullets, ['ZDFheute', 'Tagesschau']);
  assert.equal(result.droppedCount, 1);
  assert.equal(result.text.includes('Punkt eins'), true);
  assert.equal(result.text.includes('Punkt zwei'), false);
  assert.equal(result.text.includes('Punkt drei'), true);
  assert.deepEqual(result.citedSources, ['ZDFheute', 'Tagesschau']);
});
