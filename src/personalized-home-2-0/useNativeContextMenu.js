import { useLayoutEffect, useState } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';

const enabled = isTauri() && navigator.platform.startsWith('Mac');

export const widgetIcon = {glyph:'\ue47a'};
const imageCache = new Map();
function menuImage(icon) {
  if (!icon?.glyph) return;
  if (imageCache.has(icon)) return imageCache.get(icon);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.translate(16,16);
  ctx.rotate((icon.rotation || 0)*Math.PI/180);
  ctx.font = '32px TabbitVoiceLine';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon.glyph, 0, 0);
  const png = canvas.toDataURL().split(',')[1];
  imageCache.set(icon, png);
  return png;
}

// Keep callbacks in their owning page. AppKit receives only the menu tree
// and returns the selected index after native menu tracking has ended.
export function useNativeContextMenu(menu, makeRows, onClose) {
  const [failed, setFailed] = useState(null);
  const native = Boolean(enabled && menu && failed !== menu);
  useLayoutEffect(() => {
    if (!native) return;
    let active = true;
    const actions = [];
    function encode(items) {
      return items.filter(Boolean).map(item => {
        if (item.separator) return {separator:true};
        const {label, symbol, danger, disabled, checked, hint, children, action, shortcut} = item;
        const key = shortcut?.match(/^⌘(?:\/Ctrl)? ([A-Z])$/)?.[1].toLowerCase();
        return {label, image:menuImage(item.icon), symbol, danger, disabled, checked, hint, key,
          id:actions.push(action)-1, children:children && encode(children)};
      });
    }
    queueMicrotask(async () => {
      if (!active) return;
      let result;
      try {
        await document.fonts.load('16px TabbitVoiceLine').catch(() => {});
        if (!active) return;
        result = await invoke('context_menu', {
          rows:encode(makeRows()), point:[menu.x/innerWidth,menu.y/innerHeight],
          dark:document.documentElement.dataset.mode === 'dark',
        });
      } catch { result = -2; }
      if (!active) return;
      if (result === -2) { setFailed(menu); return; }
      onClose(result >= 0 || Boolean(menu.keyboard));
      actions[result]?.();
    });
    return () => { active = false; };
  }, [menu, native]);
  return native;
}
