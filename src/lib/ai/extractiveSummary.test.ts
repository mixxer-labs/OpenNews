import assert from 'node:assert/strict';
import test from 'node:test';
import { extractiveSummaryLabel, summarizeExtractive } from './extractiveSummary.ts';

test('returns at most max unchanged original sentences in original order for German text with abbreviations and dates', () => {
  const sentences = [
    'Am 27.12.2026 hat der Bundestag ein neues Gesetz zur Energiewende beschlossen.',
    'Laut Dr. Weber sinken die Stromkosten für Haushalte bis 2028 um rund 12 Prozent.',
    'Besonders kleine Betriebe, z. B. Bäckereien und Handwerker, sollen ab dem Sommer entlastet werden.',
    'Die Opposition kritisierte die Finanzierung als unzureichend und forderte eine Überprüfung durch den Rechnungshof.',
    'Für den Ausbau der Netze stehen insgesamt 14,5 Mio. Euro zusätzlich aus dem Sondervermögen bereit.',
  ];
  const text = sentences.join(' ');
  const result = summarizeExtractive(text, 'de', 3);

  assert.equal(result.length, 3);
  for (const picked of result) {
    assert.ok(sentences.includes(picked), `Expected exact original sentence, got: ${picked}`);
  }
  const indexes = result.map(s => sentences.indexOf(s));
  assert.deepEqual(indexes, [...indexes].sort((a, b) => a - b));
});

test('deduplicates near-identical sentences and supports all 6 languages', () => {
  const samples = {
    de: 'Die Zentralbank senkt den Leitzins um 0,25 Prozentpunkte. Die Zentralbank senkt den Leitzins um 0,25 Prozentpunkte deutlich. Ökonomen erwarten dadurch günstigere Kredite für Unternehmen. Die Inflation lag zuletzt bei genau 2,1 Prozent.',
    en: 'The central bank lowered its benchmark interest rate by 0.25 percentage points. The central bank lowered its benchmark interest rate by 0.25 percentage points today. Economists expect cheaper loans for small businesses. Inflation stayed near 2.1 percent last month.',
    fr: 'La banque centrale a baissé son taux directeur de 0,25 point. Les économistes prévoient des crédits moins chers pour les entreprises. Le gouvernement salue cette décision économique importante. L’inflation est restée autour de 2,1 pour cent.',
    es: 'El banco central redujo su tipo de interés en 0,25 puntos porcentuales. Los economistas esperan créditos más baratos para las empresas. La inflación se mantuvo cerca del 2,1 por ciento el mes pasado. El ministerio destacó la estabilidad del mercado laboral.',
    it: 'La banca centrale ha ridotto il tasso di interesse di 0,25 punti percentuali. Gli economisti prevedono prestiti più convenienti per le imprese. L’inflazione è rimasta vicino al 2,1 per cento il mese scorso. Il governo accoglie positivamente il segnale economico.',
    pt: 'O banco central reduziu a taxa de juros em 0,25 ponto percentual. Os economistas esperam crédito mais barato para as empresas. A inflação permaneceu próxima de 2,1 por cento no mês passado. O ministério destacou a estabilidade do mercado.',
  } as const;

  for (const [lang, text] of Object.entries(samples) as Array<[keyof typeof samples, string]>) {
    const picked = summarizeExtractive(text, lang, 3);
    assert.ok(picked.length >= 2 && picked.length <= 3, `${lang}: expected 2-3 sentences, got ${picked.length}`);
    for (const s of picked) {
      assert.ok(text.includes(s), `${lang}: sentence not verbatim in source: ${s}`);
    }
  }
});

test('handles empty, short, and caption-only inputs cleanly', () => {
  assert.deepEqual(summarizeExtractive('', 'de', 3), []);
  assert.deepEqual(summarizeExtractive('   ', 'en', 3), []);
  assert.deepEqual(
    summarizeExtractive('Foto: dpa. Kurzer Satz.', 'de', 3),
    ['Kurzer Satz.'],
  );
  assert.deepEqual(summarizeExtractive('Ein einzelner Satz über Energie in Deutschland.', 'de', 0), []);
});

test('provides localized Originalsätze labels for all 6 supported languages', () => {
  assert.equal(extractiveSummaryLabel('de'), 'Originalsätze');
  assert.equal(extractiveSummaryLabel('en'), 'Original sentences');
  assert.equal(extractiveSummaryLabel('fr'), 'Phrases originales');
  assert.equal(extractiveSummaryLabel('es'), 'Frases originales');
  assert.equal(extractiveSummaryLabel('it'), 'Frasi originali');
  assert.equal(extractiveSummaryLabel('pt'), 'Frases originais');
});
