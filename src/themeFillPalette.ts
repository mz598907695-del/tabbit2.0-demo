import { spaceColors } from './spaceColors';
import fillDefaults from './theme-fill-defaults.json';

export type FillMode = 'light' | 'dark';
export type FillValue = { color:string; opacity:number };
export type FillPalette = Record<string, Record<FillMode, FillValue>>;
export const THEME_FILL_PALETTE_KEY = 'tabbit-theme-fill-palette-v1';
export const THEME_FILL_PALETTE_EVENT = 'tabbit-theme-fill-palette-changed';
export const THEME_FILL_PREVIEW_EVENT = 'tabbit-theme-fill-preview';
export const FILL_CONTROLS_KEY = 'tabbit-window-fill-controls-v2';
type FillControls = { opacity?:number; strength?:number; wallpaperOpacity?:number };

// Existing global values are a read-only fallback for spaces without overrides.
export function fillKey(key:string, spaceId?:string) {
  return spaceId === undefined ? key : key + ':' + spaceId;
}

export function readFillControls(spaceId?:string):FillControls {
  try {
    const saved = JSON.parse(localStorage.getItem(fillKey(FILL_CONTROLS_KEY, spaceId)) ?? localStorage.getItem(FILL_CONTROLS_KEY) ?? '{}');
    const controls:FillControls = {};
    for (const key of ['opacity','strength','wallpaperOpacity'] as const) {
      if (typeof saved?.[key] === 'number' && Number.isFinite(saved[key])) controls[key] = Math.max(0,Math.min(100,saved[key]));
    }
    return controls;
  } catch { return {}; }
}

function saveFillControl(key:keyof FillControls, value:number, spaceId?:string) {
  const controls = readFillControls(spaceId);
  controls[key] = Math.max(0,Math.min(100,value));
  localStorage.setItem(fillKey(FILL_CONTROLS_KEY, spaceId), JSON.stringify(controls));
  window.dispatchEvent(new Event(THEME_FILL_PALETTE_EVENT));
}
export const isFillColor = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
export const DEFAULT_FILL_PALETTE: FillPalette = fillDefaults;

// Displayed percentages directly match the fill alpha percentage.
export const sliderToFillOpacity = (value:number) => Math.max(0, Math.min(100, value));
export const fillOpacityToSlider = (value:number) => Math.max(0, Math.min(100, value));

export function readFillPalette(storage: Pick<Storage, 'getItem'> = localStorage, spaceId?:string): FillPalette {
  let saved: Record<string, Partial<Record<FillMode, string | Partial<FillValue>>>> = {};
  try { saved = JSON.parse(storage.getItem(fillKey(THEME_FILL_PALETTE_KEY, spaceId)) ?? storage.getItem(THEME_FILL_PALETTE_KEY) ?? '{}') || {}; } catch { /* Use defaults. */ }
  return Object.fromEntries(spaceColors.map(preset => {
    const entry = (mode:FillMode):FillValue => {
      const value = saved[preset.name]?.[mode];
      const color = typeof value === 'string' ? value : value?.color;
      const opacity = typeof value === 'object' && value ? value.opacity : undefined;
      return {
        color:isFillColor(color) ? color.toLowerCase() : DEFAULT_FILL_PALETTE[preset.name][mode].color,
        opacity:typeof opacity === 'number' && Number.isFinite(opacity) ? Math.max(0, Math.min(100, opacity)) : DEFAULT_FILL_PALETTE[preset.name][mode].opacity,
      };
    };
    return [preset.name, { light:entry('light'), dark:entry('dark') }];
  }));
}

// Theme identity stays canonical; only the independent window fill changes.
export function resolveFillColor(color: string, mode: FillMode, palette: FillPalette, spaceId?:string): string {
  const preset = spaceColors.find(item => item.tintColor === color.toLowerCase());
  const entry = preset ? palette[preset.name][mode] : undefined;
  const source = entry?.color ?? color;
  return mixFillColor(source,mode,resolveFillStrength(spaceId));
}

function mixFillColor(source:string, mode:FillMode, value:number):string {
  const strength = Math.max(0,Math.min(100,value)) / 100;
  const base = mode === 'light' ? [250,250,250] : [34,33,34];
  return '#' + [1,3,5].map((offset,index) => Math.round(base[index] + (parseInt(source.slice(offset, offset + 2),16) - base[index]) * strength).toString(16).padStart(2,'0')).join('');
}

/** Flatten the full-strength, fully opaque theme under the full authored mask.
 * Strength subsequently mixes these flattened endpoints toward the mode neutral.
 * The result does not depend on either saved opacity slider. */
export function computeMergedGradient(source:string, mode:FillMode, strength=100) {
  const overlay=mode==='light'?245:26;
  const alphas=mode==='light'?[.85,.1]:[.7,.2];
  const stops=alphas.map(alpha=>{
    const hex='#'+[1,3,5].map(offset=>Math.round(overlay*alpha+parseInt(source.slice(offset,offset+2),16)*(1-alpha)).toString(16).padStart(2,'0')).join('');
    return mixFillColor(hex,mode,strength);
  });
  return {top:stops[0],bottom:stops[1]};
}

export function resolveMergedGradient(color:string, mode:FillMode, palette:FillPalette, spaceId?:string) {
  const preset=spaceColors.find(item=>item.tintColor===color.toLowerCase());
  return computeMergedGradient(preset?palette[preset.name][mode].color:color,mode,resolveFillStrength(spaceId));
}

export const DEFAULT_WALLPAPER_OPACITY = 100;

export function resolveWallpaperOpacity(spaceId?:string) {
  return readFillControls(spaceId).wallpaperOpacity ?? DEFAULT_WALLPAPER_OPACITY;
}

export function updateWallpaperOpacity(value:number, spaceId:string) {
  saveFillControl('wallpaperOpacity', value, spaceId);
}

export function resolveFillStrength(spaceId?:string):number {
  return readFillControls(spaceId).strength ?? 0;
}

export function updateFillStrength(strength:number, spaceId?:string) {
  saveFillControl('strength', strength, spaceId);
}

export function resolveFillOpacity(_color:string, _mode:FillMode, _palette:FillPalette, _fallback:number, spaceId?:string):number {
  return readFillControls(spaceId).opacity ?? 20;
}

export function updateFillOpacity(opacity:number, spaceId?:string) {
  saveFillControl('opacity', opacity, spaceId);
}
