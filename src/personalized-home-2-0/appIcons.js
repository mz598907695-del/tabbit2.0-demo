export const APP_ICON_OPTIONS = [0, 4, 5, 6, 9, 10, 11, 12, 13, 14, 15, 16];

export function normalizeAppIcon(value) {
  return APP_ICON_OPTIONS.includes(value) ? value : 0;
}
