import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { officialWallpapers, communityWallpapers, bundledWallpaperIds, getBundledWallpaper } from '../../src/personalized-home-2-0/themes/officialWallpapers.js';
import { resolveThemePreferences } from '../../src/personalized-home-2-0/themes/appearance.js';

test('official and community galleries keep their curated order', () => {
  assert.deepEqual(officialWallpapers.map(item => item.name), [
    '巧克力山', '萤光巨树', '林间泛舟', '雪原孤松', '向阳花海', '代码星流',
    '雪岭晨曦', '花影微光', '晨光草甸', '珠光新视', '微笑新纪', '流金沙丘',
    '云上雪峰', '花海来信', '碧海潮汐', '玄黑流光', '深蓝丝流',
  ]);
  assert.deepEqual(communityWallpapers.map(item => item.name), [
    '流光少女', '流光少年', '落日街角', '夜雨街角', '暮雪街角', '疾风街角',
    '橙境少女', '橙境少年', '赤星黎明', '蔚蓝曙光', '星际信标', '暗夜微光',
  ]);
});

test('only the snow tree uses light mode among the six promoted wallpapers', () => {
  const promoted = officialWallpapers.slice(0, 6);
  assert.deepEqual(promoted.map(item => item.appearance), ['dark', 'dark', 'dark', 'light', 'dark', 'dark']);
  assert.deepEqual(promoted.filter(item => item.mimeType === 'video/mp4').map(item => item.name), ['向阳花海', '代码星流']);
});

test('every bundled wallpaper is visible in a gallery and has media plus a preview', () => {
  const gallery = [...officialWallpapers, ...communityWallpapers];
  assert.equal(new Set(gallery.map(item => item.id)).size, gallery.length);
  assert.deepEqual(new Set(gallery.map(item => item.id)), bundledWallpaperIds);
  for (const item of gallery) {
    assert.equal(getBundledWallpaper(item.id), item);
    for (const url of [item.url, item.preview]) {
      assert.ok(existsSync(new URL(`../../public${url.split('?')[0]}`, import.meta.url)), url);
    }
  }
});

test('removed effect themes fall back to the saved appearance', () => {
  for (const theme of ['ocean-fishing', 'mono-07', 'scroll-suzhou', 'example-wallpaper-blue-meadow']) {
    assert.equal(getBundledWallpaper(theme), undefined);
    assert.equal(resolveThemePreferences({ theme, appearance: 'dark', appearanceVersion: 1 }).theme, 'dark');
  }
});

test('gallery choices and personal uploads survive theme validation', () => {
  for (const theme of [...bundledWallpaperIds, 'wallpaper-11111111-2222-3333-4444-555555555555']) {
    assert.equal(resolveThemePreferences({ theme, appearance: 'system' }, true).theme, theme);
  }
});
