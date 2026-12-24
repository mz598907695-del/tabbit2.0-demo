import test from 'node:test';
import assert from 'node:assert/strict';
import { appearanceProgress, appearanceColorMix, appearanceFillMix, readSpaceAppearance, saveColorAppearance } from '../../src/personalized-home-2-0/themes/space-appearance-values.js';

const storage = values => ({ getItem:key => values[key] ?? null });

test('gallery appearance belongs to the destination space, while legacy color spaces retain their previous appearance', () => {
  const saved = storage({
    'tabbit-glass-theme:1':'wallpaper-example', 'tabbit-glass-theme-appearance:1':'dark',
    'tabbit-glass-theme:2':'light', 'tabbit-glass-theme-appearance:2':'dark',
    'tabbit-color-window-appearance-v1':'light',
  });
  assert.equal(readSpaceAppearance(saved, '1'), 'dark');
  assert.equal(readSpaceAppearance(saved, '2'), 'light');
});

test('system color mode and absent gallery preferences have deterministic fallbacks', () => {
  assert.equal(readSpaceAppearance(storage({}), '0', true), 'dark');
  assert.equal(readSpaceAppearance(storage({}), '0', false), 'light');
  assert.equal(readSpaceAppearance(storage({'tabbit-glass-theme:0':'wallpaper-example'}), '0', true), 'dark');
});

test('gesture progress stays finite and bounded', () => {
  assert.equal(appearanceProgress(-1), 0);
  assert.equal(appearanceProgress(1.3), 1);
  assert.equal(appearanceProgress(NaN), 0);
  assert.equal(appearanceProgress(.35), .35);
});

test('solid and gradient surface fills share two continuous color stops', () => {
  const mixed = appearanceFillMix('rgba(255, 255, 255, .8)', 'linear-gradient(#33333366, #3333334d)');
  assert.ok(mixed.includes('rgba(255, 255, 255, .8), #33333366'));
  assert.ok(mixed.includes('rgba(255, 255, 255, .8), #3333334d'));
  assert.ok(mixed.endsWith('100%)'));
  assert.equal(appearanceColorMix('#fff', '#fff'), '#fff');
});

test('the window veil blends the light ten-percent endpoint into the dark gradient', () => {
  const mixed = appearanceFillMix('linear-gradient(180deg, rgba(245, 245, 245, .85) 0%, rgba(245, 245, 245, .1) 100%)', 'linear-gradient(rgba(26, 26, 26, .7), rgba(26, 26, 26, .2))');
  assert.ok(mixed.endsWith('100%)'));
  assert.ok(!mixed.includes('calc(99%'));
  assert.ok(mixed.includes('rgba(245, 245, 245, .1), rgba(26, 26, 26, .2)'));
});

test('color appearance is isolated, including an explicit system choice', () => {
  const values = new Map([['tabbit-color-window-appearance-v1', 'dark']]);
  const store = { getItem:key => values.get(key) ?? null, setItem:(key,value) => values.set(key,value) };
  saveColorAppearance(store, '0', 'light');
  saveColorAppearance(store, '1', 'system');
  assert.equal(readSpaceAppearance(store, '0', true), 'light');
  assert.equal(readSpaceAppearance(store, '1', true), 'dark');
  assert.equal(readSpaceAppearance(store, '1', false), 'light');
  assert.equal(readSpaceAppearance(store, '2', false), 'dark');
});
