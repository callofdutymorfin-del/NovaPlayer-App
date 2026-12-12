import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatLocalizedWatchTime,
  getDirectionForLanguage,
  normalizeAppLanguage,
  translate,
  TRANSLATIONS,
  TranslationKey,
} from './translations';

test('English and Persian translation dictionaries have 100% key parity and non-empty values', () => {
  const enKeys = Object.keys(TRANSLATIONS.en).sort();
  const faKeys = Object.keys(TRANSLATIONS.fa).sort();
  assert.deepEqual(faKeys, enKeys);

  for (const key of enKeys as TranslationKey[]) {
    assert.ok(TRANSLATIONS.en[key].trim().length > 0, `Empty en value for ${key}`);
    assert.ok(TRANSLATIONS.fa[key].trim().length > 0, `Empty fa value for ${key}`);
    assert.equal(translate('en', key), TRANSLATIONS.en[key]);
    assert.equal(translate('fa', key), TRANSLATIONS.fa[key]);
  }
});

test('getDirectionForLanguage and normalizeAppLanguage handle English, Persian, and legacy strings', () => {
  assert.equal(getDirectionForLanguage('en'), 'ltr');
  assert.equal(getDirectionForLanguage('fa'), 'rtl');

  assert.equal(normalizeAppLanguage('en'), 'en');
  assert.equal(normalizeAppLanguage('fa'), 'fa');
  assert.equal(normalizeAppLanguage('Persian (فارسی)'), 'fa');
  assert.equal(normalizeAppLanguage('English'), 'en');
  assert.equal(normalizeAppLanguage(undefined), 'en');
});

test('formatLocalizedWatchTime formats minutes and hours cleanly in English and Persian', () => {
  assert.equal(formatLocalizedWatchTime(0, 'en'), '0h 0m watched');
  assert.equal(formatLocalizedWatchTime(900, 'en'), '0h 15m watched');
  assert.equal(formatLocalizedWatchTime(7200, 'en'), '2.0 hrs watched');

  assert.equal(formatLocalizedWatchTime(0, 'fa'), '0 ساعت و 0 دقیقه تماشا شده');
  assert.equal(formatLocalizedWatchTime(900, 'fa'), '0 ساعت و 15 دقیقه تماشا شده');
  assert.equal(formatLocalizedWatchTime(7200, 'fa'), '2.0 ساعت تماشا شده');
});
