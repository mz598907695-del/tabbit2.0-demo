export type ThemeSource = 'color' | 'gallery';

export function resolveThemeSource(theme: string, source?: string | null): ThemeSource {
  if (source === 'color' || source === 'gallery') return source;
  return ['light', 'dark', 'cream', 'mint'].includes(theme) ? 'color' : 'gallery';
}
