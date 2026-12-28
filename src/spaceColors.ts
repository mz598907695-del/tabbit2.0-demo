export const spaceColors = [
  { name:"默认", color:"#a3a3a3", tintColor:"#f2f7ff", tint:60, darkTint:40 },
  { name:"橙色", faviconLight:"#FF8928", faviconDark:"#FFD7B7", color:"#ff8a27", tintColor:"#ffaa00", tint:60, darkTint:40, linkColor:"var(--color-orange-6)", accentToken:"var(--color-orange-4)" },
  { name:"黄色", faviconLight:"#D9A200", faviconDark:"#FFECA6", color:"#ffc401", tintColor:"#ffe007", tint:60, darkTint:40, linkColor:"var(--color-yellow-6)", accentToken:"var(--color-yellow-4)" },
  { name:"绿色", faviconLight:"#55A536", faviconDark:"#B7EFC5", color:"#63be3c", tintColor:"#6deb36", tint:60, darkTint:40, linkColor:"var(--color-green-6)", accentToken:"var(--color-green-4)" },
  { name:"青色", faviconLight:"#00A9B2", faviconDark:"#A6F0F4", color:"#00bfc9", tintColor:"#00c7fc", tint:60, darkTint:40, linkColor:"var(--color-cyan-6)", accentToken:"var(--color-cyan-4)" },
  { name:"蓝色", faviconLight:"#0077D9", faviconDark:"#A6DAFF", color:"#008fff", tintColor:"#47b2ff", tint:60, darkTint:40, linkColor:"var(--color-blue-6)", accentToken:"var(--color-blue-4)" },
  { name:"紫色", faviconLight:"#A55FFF", faviconDark:"#DFC8FF", color:"#9547ff", tintColor:"#b188ff", tint:60, darkTint:40, linkColor:"var(--color-purple-6)", accentToken:"var(--color-purple-4)" },
  { name:"粉色", faviconLight:"#FB4B9D", faviconDark:"#FDBBDB", color:"#e43dbb", tintColor:"#ffbfe0", tint:60, darkTint:40, linkColor:"var(--color-hotpink-6)", accentToken:"var(--color-hotpink-4)" },
];

export function brandMarkColor(spaceColor: string) {
  return spaceColors.find((preset, index) => index > 0 && preset.tintColor === spaceColor.toLowerCase())?.color;
}

export function presetTintForMode(color: string, dark: boolean) {
  const preset = spaceColors.find(item => item.tintColor === color.toLowerCase());
  return preset ? (dark ? preset.darkTint : preset.tint) : undefined;
}

// Match tab-web's workspace favicon palette without changing the homepage accent.
export function workspaceFaviconColor(color: string, dark: boolean, wallpaper: boolean) {
  const preset = spaceColors.find(item => item.tintColor === color.toLowerCase());
  if (wallpaper) return dark ? '#FFFFFF' : '#000000';
  if (preset === spaceColors[0]) return dark ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)';
  const ink = (dark ? preset?.faviconDark : preset?.faviconLight) ?? color;
  return dark ? ink + 'CC' : ink;
}
