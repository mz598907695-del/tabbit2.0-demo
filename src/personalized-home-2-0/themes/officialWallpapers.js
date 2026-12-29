import { convertFileSrc, isTauri } from '@tauri-apps/api/core';
import { resolveResource } from '@tauri-apps/api/path';

// Curated from wallpapers previously shown in 我的. Existing IDs keep saved space themes intact.
const base = '/personalized-home-2-0/asset/wallpapers/official';
// Bundled themes default to dark unless listed here. No asset:// pixel reads are needed.
const lightWallpaperIds = new Set([
  'wallpaper-9c679257-ff48-4ef6-9010-a0c763b6d712',
  'wallpaper-71e830d1-94f5-402a-b8c4-8cf06cfc3cb9',
  'wallpaper-914b554f-53e8-40d6-ae8f-0d4576db336a',
  'wallpaper-ada8a9d4-5749-4e74-b359-bca9a6a68551',
]);
const presetWallpaperAppearance = id => lightWallpaperIds.has(id) ? 'light' : 'dark';
// A replacement keeps its theme ID while refreshing full images and previews.
const wallpaper = (id, name, category, file, mimeType = file.endsWith('.webp') ? 'image/webp' : 'image/jpeg', revision = '', weather = null) => {
  const version = revision ? `?v=${revision}` : '';
  const preview = `${base}/previews/${file.replace(/\.[^.]+$/, '.webp')}${version}`;
  return {
    id, name, category, url:`${base}/${file}${version}`, mimeType,
    appearance:presetWallpaperAppearance(id),
    preview,
    ...(mimeType.startsWith('video/') ? { posterUrl:preview } : {}),
    ...(weather ? { weather } : {}),
  };
};

// Stable IDs and asset locations keep saved spaces valid across gallery categories.
const bundledWallpapers = [
  wallpaper("wallpaper-c238148d-37d3-4b19-8194-760d87d2e4f4", "巧克力山", "自然风景", "wallpaper-c238148d-37d3-4b19-8194-760d87d2e4f4.webp"),
  wallpaper("wallpaper-57557fb2-6e93-4443-9890-59c81264ab59", "萤光巨树", "奇幻场景", "wallpaper-57557fb2-6e93-4443-9890-59c81264ab59.webp"),
  wallpaper("wallpaper-16b66a16-33ae-46f1-8b5b-86807d0b0854", "林间泛舟", "奇幻场景", "wallpaper-16b66a16-33ae-46f1-8b5b-86807d0b0854.webp"),
  wallpaper("wallpaper-9c679257-ff48-4ef6-9010-a0c763b6d712", "雪原孤松", "自然风景", "wallpaper-9c679257-ff48-4ef6-9010-a0c763b6d712.webp"),
  wallpaper("wallpaper-16b7ae93-84c2-4d71-a942-758db96899bd", "向阳花海", "自然风景", "wallpaper-16b7ae93-84c2-4d71-a942-758db96899bd.mp4", "video/mp4"),
  wallpaper("wallpaper-cb7ad613-a24e-44f3-93bb-1b983a2324f5", "代码星流", "抽象光影", "wallpaper-cb7ad613-a24e-44f3-93bb-1b983a2324f5.mp4", "video/mp4"),
  wallpaper("wallpaper-a99f72df-6696-4599-9559-ef53261c9fd7", "雪岭晨曦", "自然风景", "wallpaper-a99f72df-6696-4599-9559-ef53261c9fd7.webp"),
  wallpaper("wallpaper-f1214a36-d1e4-464c-b76e-2e911b7850f5", "碧海潮汐", "自然风景", "wallpaper-f1214a36-d1e4-464c-b76e-2e911b7850f5.mp4", "video/mp4", "b8de6c47b6d3"),
  wallpaper("wallpaper-ebfd6d00-b4a3-4683-8904-0455ed34f23d", "流光少女", "人物肖像", "wallpaper-ebfd6d00-b4a3-4683-8904-0455ed34f23d.mp4", "video/mp4", "d4a0e0b43b40"),
  wallpaper("wallpaper-d7c1327b-5768-4120-baec-5bbe58778a61", "流光少年", "人物肖像", "wallpaper-d7c1327b-5768-4120-baec-5bbe58778a61.mp4", "video/mp4", "dd94b7c0b1e3"),
  wallpaper("wallpaper-e4078eca-33d0-4eae-950f-6e0f239a48a1", "花影微光", "自然风景", "wallpaper-e4078eca-33d0-4eae-950f-6e0f239a48a1.mp4", "video/mp4", "b31e953d0d1e"),
  wallpaper("wallpaper-8bf04438-e011-40ed-80ff-b5e9e6e4ba8f", "晨光草甸", "自然风景", "wallpaper-8bf04438-e011-40ed-80ff-b5e9e6e4ba8f.mp4", "video/mp4", "0c7b2ab9de60"),
  wallpaper("wallpaper-12d03c16-5b1a-4480-8803-00afe56b6d18", "落日街角", "城市街景", "wallpaper-12d03c16-5b1a-4480-8803-00afe56b6d18.mp4", "video/mp4", "8c9e9251c0b7"),
  wallpaper("wallpaper-335e69d7-7f96-497a-8328-df1397dd0d57", "夜雨街角", "城市街景", "wallpaper-335e69d7-7f96-497a-8328-df1397dd0d57.mp4", "video/mp4", "b24a8d613864", "rain"),
  wallpaper("wallpaper-0df7b01b-dc20-4234-a074-2c660b13ee5b", "暮雪街角", "城市街景", "wallpaper-0df7b01b-dc20-4234-a074-2c660b13ee5b.mp4", "video/mp4", "a712096bfd80", "snow"),
  { ...wallpaper("wallpaper-c0ba91ff-e37a-4646-b6ba-ff6eef308909", "疾风街角", "城市街景", "wallpaper-c0ba91ff-e37a-4646-b6ba-ff6eef308909.mp4", "video/mp4", "75922fbdcaab"), brandMotion:'wind' },
  wallpaper("wallpaper-d60fa6ca-945e-42a8-bbd1-8f73298b37e0", "珠光新视", "艺术再造", "wallpaper-d60fa6ca-945e-42a8-bbd1-8f73298b37e0.mp4", "video/mp4", "b41b8bca4974"),
  wallpaper("wallpaper-7ce1ca01-47cc-41a1-ad3a-9c5090e655c3", "微笑新纪", "艺术再造", "wallpaper-7ce1ca01-47cc-41a1-ad3a-9c5090e655c3.mp4", "video/mp4", "f95fbd7aef25"),
  wallpaper("wallpaper-153798ec-ac60-4000-bd1a-70a9467233d9", "橙境少女", "人物肖像", "wallpaper-153798ec-ac60-4000-bd1a-70a9467233d9.webp", "image/webp"),
  wallpaper("wallpaper-44aa32a3-dbb4-4ccc-9dd4-6ed289278716", "橙境少年", "人物肖像", "wallpaper-44aa32a3-dbb4-4ccc-9dd4-6ed289278716.webp", "image/webp"),
  wallpaper("wallpaper-492a873c-f9f9-40f0-b170-72a78436b390", "赤星黎明", "宇宙星空", "wallpaper-492a873c-f9f9-40f0-b170-72a78436b390.webp"),
  wallpaper("wallpaper-71a99cfa-b837-41c7-b25f-6b06df632529", "蔚蓝曙光", "宇宙星空", "wallpaper-71a99cfa-b837-41c7-b25f-6b06df632529.webp"),
  wallpaper("wallpaper-81240eca-be1f-40ed-91fb-db894d1d69da", "星际信标", "宇宙星空", "wallpaper-81240eca-be1f-40ed-91fb-db894d1d69da.webp", "image/webp"),
  wallpaper("wallpaper-4e5b58b9-4704-4d45-b62f-cd6c7b703946", "暗夜微光", "抽象光影", "wallpaper-4e5b58b9-4704-4d45-b62f-cd6c7b703946.webp"),
  wallpaper("wallpaper-b5768511-c446-4fe5-902f-54b517a922e7", "玄黑流光", "抽象光影", "wallpaper-b5768511-c446-4fe5-902f-54b517a922e7.webp"),
  wallpaper("wallpaper-7a25b4d0-0cb6-4e43-a700-5690acfd4508", "深蓝丝流", "抽象光影", "wallpaper-7a25b4d0-0cb6-4e43-a700-5690acfd4508.webp", "image/webp"),
  wallpaper("wallpaper-71e830d1-94f5-402a-b8c4-8cf06cfc3cb9", "流金沙丘", "自然风景", "wallpaper-71e830d1-94f5-402a-b8c4-8cf06cfc3cb9.webp"),
  wallpaper("wallpaper-914b554f-53e8-40d6-ae8f-0d4576db336a", "云上雪峰", "自然风景", "wallpaper-914b554f-53e8-40d6-ae8f-0d4576db336a.webp"),
  wallpaper("wallpaper-ada8a9d4-5749-4e74-b359-bca9a6a68551", "花海来信", "品牌意象", "wallpaper-ada8a9d4-5749-4e74-b359-bca9a6a68551.webp", "image/webp", "7ce008fc3c0f"),
];

// Official gallery order follows the curated selection; remaining bundled themes
// stay available in Community without changing their IDs or media paths.
const officialNames = [
  '巧克力山', '萤光巨树', '林间泛舟', '雪原孤松', '向阳花海', '代码星流',
  '雪岭晨曦', '花影微光', '晨光草甸', '珠光新视', '微笑新纪', '流金沙丘',
  '云上雪峰', '花海来信', '碧海潮汐', '玄黑流光', '深蓝丝流',
];
export const officialWallpapers = officialNames.map(name => bundledWallpapers.find(item => item.name === name));
export const communityWallpapers = bundledWallpapers.filter(item => !officialNames.includes(item.name));
const communityWallpaperIds = new Set(communityWallpapers.map(item => item.id));
export const isCommunityWallpaperTheme = id => communityWallpaperIds.has(id);

export const officialWallpaperIds = new Set(officialWallpapers.map(item => item.id));
export const bundledWallpaperIds = new Set(bundledWallpapers.map(item => item.id));

// Older installations may still have IndexedDB backups of retired presets.
// Exclude them from 我的 without deleting any local records.
export const promotedWallpaperIds = new Set([
  ...bundledWallpaperIds,
  'wallpaper-89022284-83ea-4ed2-8c70-e9680652932b',
  'wallpaper-42051f26-79a1-4126-a648-126a3de5e0bb',
  'wallpaper-78b4ff74-ee45-4f03-83d4-935f04879b47',
  'wallpaper-db1431d6-d55f-4637-8c1b-dc0f44576b0a',
  'wallpaper-69fe63dc-e1bc-41dc-900f-89275397be26',
  'wallpaper-26afb3f6-45b8-40f5-bbb1-ce6a843fe6a2',
  'wallpaper-631eb344-d546-4d85-8dad-c6ca35580c31',
  'wallpaper-478de1bd-4d92-41c8-bd64-72bd976ab3f9',
  'wallpaper-332d88d4-0459-4e8b-a343-5f0035eb03ab',
  'wallpaper-e9ebdc5c-ec5b-4d87-b916-b1ad69fc2c0a',
  'wallpaper-b52d186e-e328-4379-b715-37eb122c3dca',
  'wallpaper-040c4db9-37e5-4f0f-a6ff-d5fbe51fb3e9',
  'wallpaper-0af445ba-2bf4-4a34-886a-62aed9879bef',
  'wallpaper-8c6413cf-e932-4f4d-940e-924d8600c484',
  'wallpaper-01a67213-86df-4270-abef-f0fe521671c9',
  'wallpaper-e3a448d2-084d-4724-a6ee-6b21a9440f1e',
  'wallpaper-9402e2a8-2e52-409c-a48e-0459a96876e4',
  'wallpaper-fff99ed7-a448-4379-aa98-1bc0e0cbffa1',
  'wallpaper-1536accc-25cb-4533-9894-029700d2731e',
  'wallpaper-04aa9988-7d83-4863-9cc5-2fa5af1412b3',
  'wallpaper-dc3f84cd-17b1-4367-b246-022427e68fe0',
]);

export const getBundledWallpaper = id => bundledWallpapers.find(item => item.id === id);
export const isBundledWallpaperTheme = id => bundledWallpaperIds.has(id);
export const isOfficialWallpaperTheme = id => officialWallpaperIds.has(id);

// Release builds keep wallpaper media outside the embedded frontend archive.
// MP4s need byte ranges, while previews use the same resource origin so WebKit
// does not have to resolve gallery images through the frontend protocol.
export async function prepareOfficialWallpaperMedia() {
  if (import.meta.env.DEV || !isTauri()) return;
  const wallpapers = bundledWallpapers;
  const videos = wallpapers.filter(item => item.mimeType.startsWith('video/'));
  const resolved = await Promise.all(videos.map(async item => {
    const source = new URL(item.url, window.location.origin);
    const file = source.pathname.slice(source.pathname.lastIndexOf('/') + 1);
    const path = await resolveResource(`wallpapers/official/${file}`);
    return [item, `${convertFileSrc(path)}${source.search}`];
  }));
  for (const [item, url] of resolved) item.url = url;
  const previews = await Promise.all(wallpapers.map(async item => {
    const source = new URL(item.preview, window.location.origin);
    const file = source.pathname.slice(source.pathname.lastIndexOf('/') + 1);
    const path = await resolveResource(`wallpapers/official/previews/${file}`);
    return [item, convertFileSrc(path)];
  }));
  for (const [item, url] of previews) {
    item.preview = url;
    if (item.posterUrl) item.posterUrl = url;
  }
}
