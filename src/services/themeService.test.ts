import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCENT_THEMES,
  applyAccentThemeToRoot,
  buildAccentCssVariables,
  DEFAULT_ACCENT_THEME_ID,
  getAccentTheme,
  normalizeAccentTheme,
} from './themeService';

test('ACCENT_THEMES provides the 7 curated cinematic palettes in expected order', () => {
  assert.equal(ACCENT_THEMES.length, 7);
  assert.deepEqual(
    ACCENT_THEMES.map((t) => t.id),
    [
      'nova-purple',
      'crimson-red',
      'emerald-green',
      'sapphire-blue',
      'ocean-teal',
      'cinematic-gold',
      'velvet-rose',
    ]
  );

  const novaPurple = getAccentTheme('nova-purple');
  assert.equal(novaPurple.primary, '#681BFF');
  assert.equal(novaPurple.secondary, '#963CFF');
  assert.equal(novaPurple.primaryRgb, '104, 27, 255');
});

test('normalizeAccentTheme safely falls back to nova-purple for unknown inputs', () => {
  assert.equal(normalizeAccentTheme('crimson-red'), 'crimson-red');
  assert.equal(normalizeAccentTheme('invalid-theme'), DEFAULT_ACCENT_THEME_ID);
  assert.equal(normalizeAccentTheme(undefined), DEFAULT_ACCENT_THEME_ID);
  assert.equal(normalizeAccentTheme(null), DEFAULT_ACCENT_THEME_ID);
});

test('buildAccentCssVariables produces complete CSS custom properties for any theme', () => {
  const gold = getAccentTheme('cinematic-gold');
  const vars = buildAccentCssVariables(gold);
  assert.equal(vars['--accent-primary'], '#D97706');
  assert.equal(vars['--accent-secondary'], '#F59E0B');
  assert.equal(vars['--accent-rgb'], '217, 119, 6');
  assert.equal(vars['--accent-glow'], '0 0 24px rgba(217, 119, 6, 0.48)');
  assert.equal(vars['--color-nova-accent'], '#D97706');
  assert.equal(vars['--color-nova-violet'], '#F59E0B');
});

test('applyAccentThemeToRoot sets CSS variables and data-accent-theme attribute on mock root element', () => {
  const storedVars = new Map<string, string>();
  const storedAttrs = new Map<string, string>();
  const mockRoot = {
    style: {
      setProperty: (k: string, v: string) => {
        storedVars.set(k, v);
      },
    },
    setAttribute: (k: string, v: string) => {
      storedAttrs.set(k, v);
    },
  } as unknown as HTMLElement;

  const applied = applyAccentThemeToRoot('emerald-green', mockRoot);
  assert.equal(applied.id, 'emerald-green');
  assert.equal(storedAttrs.get('data-accent-theme'), 'emerald-green');
  assert.equal(storedVars.get('--accent-primary'), '#059669');
  assert.equal(storedVars.get('--accent-secondary'), '#10B981');
  assert.equal(storedVars.get('--accent-rgb'), '5, 150, 105');
});
