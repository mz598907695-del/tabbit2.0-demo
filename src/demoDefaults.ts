import snapshot from './demo-defaults.json';
import glassBaseline from './glass-space-baseline.json';
import { FILL_CONTROLS_KEY, fillKey } from './themeFillPalette';
import { spaceColors } from './spaceColors';

type DemoStorage = Pick<Storage, 'getItem' | 'setItem'>;
export const baseGlassSettings = { color:spaceColors[0].tintColor, tint:spaceColors[0].tint, clear:false, veil:0, highlight:0, edge:15 };
export const GLASS_THEME_EVENT = 'tabbit-glass-theme-selected';
export const GLASS_SPACE_THEME_EVENT = 'tabbit-glass-space-theme';
export function themedGlassSettings(color:string, tint = spaceColors.find(item => item.tintColor === color.toLowerCase())?.tint ?? 50) {
  return { ...baseGlassSettings, color:/^#[0-9a-f]{6}$/i.test(color) ? color : baseGlassSettings.color, tint:Number.isFinite(tint) ? Math.max(0,Math.min(100,tint)) : 50 };
}
const defaults:Record<string,string> = snapshot.storage;
const marker = 'tabbit-demo-defaults-version';

export function defaultSpaceGlass(spaceId:string) {
  if (spaceId === '0') return { ...baseGlassSettings };
  if (spaceId === '3') return themedGlassSettings(spaceColors[7].tintColor, spaceColors[7].tint);
  const spaces:Record<string,typeof baseGlassSettings> = glassBaseline.spaces;
  return themedGlassSettings(spaces[spaceId]?.color || baseGlassSettings.color);
}

// A new space can reuse a previous session's numeric ID. Give it its own
// color mode and controls before switching, without changing any other space.
export function initializeNewSpaceTheme(storage:DemoStorage, spaceId:string, color:string) {
  const controls = { opacity:20, strength:80 };
  storage.setItem('tabbit-color-window-appearance-v1:' + spaceId, 'light');
  storage.setItem('tabbit-glass-theme:' + spaceId, 'light');
  storage.setItem('tabbit-glass-theme-source:' + spaceId, 'color');
  storage.setItem('tabbit-glass-theme-appearance:' + spaceId, 'light');
  storage.setItem('tabbit-glass-space:' + spaceId, JSON.stringify(themedGlassSettings(color, controls.opacity)));
  storage.setItem('tabbit-glass-tint:' + spaceId, String(controls.opacity));
  storage.setItem(fillKey(FILL_CONTROLS_KEY, spaceId), JSON.stringify(controls));
}

function savedObject(value:string|null) {
  try {
    const data = JSON.parse(value ?? '{}');
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch { return {}; }
}

// Apply the launch preset once across both plans, before either window paints.
function migrateLaunchPreset(storage:DemoStorage) {
  const marker = 'tabbit-launch-preset-version';
  if (storage.getItem(marker) === '1') return;
  const preferencesKey = 'personalized-home-2-0-preferences';
  const preferences = savedObject(storage.getItem(preferencesKey));
  const active = storage.getItem('tabbit-agent-demo-plan') === '2' ? 'plan2-0' : '0';
  for (const id of ['0','plan2-0']) {
    const appearanceKey = 'tabbit-color-window-appearance-v1:' + id;
    const appearance = storage.getItem(appearanceKey) ?? storage.getItem('tabbit-color-window-appearance-v1')
      ?? storage.getItem('tabbit-window-appearance-v1') ?? 'dark';
    const theme = appearance === 'light' ? 'light' : 'dark';
    storage.setItem(appearanceKey, appearance);
    storage.setItem('tabbit-glass-theme:' + id, theme);
    storage.setItem('tabbit-glass-theme-source:' + id, 'color');
    storage.setItem('tabbit-glass-space:' + id, JSON.stringify({...baseGlassSettings, tint:0}));
    storage.setItem('tabbit-glass-tint:' + id, '0');
    const key = fillKey(FILL_CONTROLS_KEY,id);
    const controls = savedObject(storage.getItem(key) ?? storage.getItem(FILL_CONTROLS_KEY));
    storage.setItem(key, JSON.stringify({...controls,opacity:0}));
    if (id === active) {
      storage.setItem('tabbit-window-appearance-v1', appearance);
      storage.setItem(preferencesKey, JSON.stringify({
        ...preferences, theme, appearance, appearanceVersion:1, themeSource:'color', sideBySide:true,
      }));
    }
  }
  storage.setItem(marker, '1');
}

export function initializeDemoDefaults(storage:DemoStorage, migrateLegacy = false) {
  try {
    if (storage.getItem('tabbit-color-window-appearance-v1:plan2-0') === null) {
      storage.setItem('tabbit-color-window-appearance-v1:plan2-0', 'dark');
      storage.setItem('tabbit-glass-theme:plan2-0', 'dark');
    }
    const installed = storage.getItem(marker);
    // Seed both the first paint and per-space appearance without overriding an explicit system preference.
    if (!installed && storage.getItem('personalized-home-2-0-preferences') === null) {
      const mode = storage.getItem('tabbit-color-window-appearance-v1:0')
        ?? storage.getItem('tabbit-color-window-appearance-v1') ?? storage.getItem('tabbit-window-appearance-v1') ?? 'dark';
      if (storage.getItem('tabbit-window-appearance-v1') === null) storage.setItem('tabbit-window-appearance-v1', mode);
      if (storage.getItem('tabbit-color-window-appearance-v1:0') === null) storage.setItem('tabbit-color-window-appearance-v1:0', mode);
      if (storage.getItem('tabbit-glass-theme:0') === null) storage.setItem('tabbit-glass-theme:0', mode === 'dark' ? 'dark' : 'light');
    }
    const legacyBlank = migrateLegacy && !installed && Array.from({length:5}, (_,i) => {
      const saved = storage.getItem(`tabbit-glass-space:${i}`);
      if (!saved) return true;
      try { const value = JSON.parse(saved); return Object.entries(baseGlassSettings).every(([key, expected]) => value[key] === expected); }
      catch { return false; }
    }).every(Boolean);
    if (legacyBlank) {
      const previous = Object.fromEntries(Object.keys(defaults).map(key => [key,storage.getItem(key)]));
      storage.setItem(`tabbit-demo-defaults-backup:${snapshot.version}`, JSON.stringify(previous));
    }
    for (const [key,value] of Object.entries(defaults)) {
      if (legacyBlank || storage.getItem(key) === null) storage.setItem(key,value);
    }
    storage.setItem(marker,snapshot.version);
    migrateLaunchPreset(storage);
    const fourthSpacePresetVersion = 'tabbit-fourth-space-preset-version';
    if (storage.getItem(fourthSpacePresetVersion) !== '1') {
      const settings = defaultSpaceGlass('3');
      storage.setItem('tabbit-glass-space:3', JSON.stringify(settings));
      storage.setItem('tabbit-glass-tint:3', String(settings.tint));
      storage.setItem('tabbit-glass-enabled:3', 'true');
      storage.setItem(fourthSpacePresetVersion, '1');
    }
  } catch { /* Storage restrictions must not prevent the demo from opening. */ }
}
