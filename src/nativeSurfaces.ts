import { invoke, isTauri } from '@tauri-apps/api/core';

export const nativeMac = isTauri() && navigator.platform.startsWith('Mac');
let cachedSheet = false;
let cachedMenu = false;
let hotMenu: string | undefined;

if (import.meta.hot) {
  import.meta.hot.accept('virtual:menu-document', next => {
    hotMenu = next?.default;
    cachedMenu = false;
  });
}

export async function menuDocument() {
  return cachedMenu ? null : hotMenu ?? (await import('virtual:menu-document')).default;
}
export function setMenuCached(value:boolean) { cachedMenu = value; }

export async function openSheet(request:object, active:()=>boolean) {
  const html = cachedSheet ? '' : (await import('virtual:space-dialog-document')).default;
  if (!active()) return null;
  try {
    const result = await invoke<[string,number]|null>('space_dialog', {html, request});
    cachedSheet = true;
    return result;
  } catch (error) {
    cachedSheet = false;
    throw error;
  }
}

// Send the two self-contained documents once, outside the click path.
// A click during startup can still supply its own document.
export function warmSurfaces() {
  if (!nativeMac) return;
  void menuDocument().then(async html => {
    // A dev reload keeps the native panel alive. Only a real open replaces
    // its existing document, so prefetch the module but defer the handoff.
    if (cachedMenu || import.meta.env.DEV) return;
    await invoke('menu_popover', {session:0, html, data:{kind:'warm'}});
    cachedMenu = true;
  }).catch(() => {});
  void import('virtual:space-dialog-document').then(async ({default:html}) => {
    if (cachedSheet) return;
    await invoke('space_dialog', {html, request:{kind:'warm'}});
    cachedSheet = true;
  }).catch(() => {});
}
