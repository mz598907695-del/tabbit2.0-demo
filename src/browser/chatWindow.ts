import { invoke, isTauri } from '@tauri-apps/api/core';
import type { WindowWallpaperState } from '../windowWallpaper';
import { applyExistingTokenMode } from '../windowAppearance';

const native = isTauri();
const token = native
  ? (window as Window & {__TABBIT_CHAT__?:string}).__TABBIT_CHAT__
  : window.opener && /^#chat-([a-f0-9-]{36})$/.exec(location.hash)?.[1];
export const detachedChat = Boolean(token);
const session = token || crypto.randomUUID();
const bus = new BroadcastChannel('tabbit-chat-' + session);
const command = (action:string) => invoke('chat_window', {action, session, dark:document.documentElement.dataset.mode === 'dark'});
let popup: Window | null = null;
let detached = false;
let opening = false;
let timeout = 0;

// The detached window edits a private copy. Keep the owner's copy current even
// when the system close button destroys the webview without a final render.
let snapshot: Record<string, unknown> = {};
const listeners = new Set<() => void>();
export function subscribeChat(listener:()=>void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const readChat = () => snapshot;
export const readChatWallpaper = () => (snapshot.wallpaper as WindowWallpaperState) ?? wallpaper;
export function updateChat(change:Record<string, unknown>) {
  snapshot = {...snapshot, ...change};
  listeners.forEach(listener => listener());
  if (detachedChat) bus.postMessage({type:'change', change});
}

function reset() {
  appearanceObserver?.disconnect();
  appearanceObserver = undefined;
  clearTimeout(timeout);
  opening = detached = false;
  popup = null;
}

let wallpaper: WindowWallpaperState = {wallpaper:null,transition:null};
let appearanceObserver:MutationObserver | undefined;
export function shareChatWallpaper(next:WindowWallpaperState) {
  wallpaper = next;
  if (appearanceObserver) bus.postMessage({type:'wallpaper',wallpaper});
}

const visualTokens = ['--window-theme-fill','--window-theme-gradient','--glass-veil',
  '--glass-edge','--glass-highlight','--wallpaper-opacity','--space-wallpaper-progress','--tab-theme-color'];

function sendSnapshot() {
  const root = document.documentElement;
  const host = document.querySelector<HTMLElement>('.browser-window');
  const appearance = () => ({
    mode:root.dataset.mode, fillMode:root.dataset.windowFillMode,
    vars:Object.fromEntries(visualTokens.map(key=>[key,root.style.getPropertyValue(key)])),
    fill:host?.style.getPropertyValue('--composer-send-fill') || '',
    icon:host?.style.getPropertyValue('--composer-send-icon') || '',
  });
  bus.postMessage({type:'snapshot', snapshot, wallpaper, appearance:appearance()});
  appearanceObserver?.disconnect();
  appearanceObserver = new MutationObserver(()=>bus.postMessage({type:'appearance',appearance:appearance()}));
  appearanceObserver.observe(root,{attributes:true,attributeFilter:['style','data-mode','data-window-fill-mode']});
  if (host) appearanceObserver.observe(host,{attributes:true,attributeFilter:['style']});
}

if (!detachedChat) {
  window.addEventListener('tabbit-chat-closed', reset);
  window.addEventListener('tabbit-dock-chat', reset);
  bus.onmessage = ({data}) => {
    if (data.type === 'request') sendSnapshot();
    if (data.type === 'change') updateChat(data.change);
    if (data.type === 'ready' && opening) {
      clearTimeout(timeout);
      opening = false;
      detached = true;
      window.dispatchEvent(new Event('tabbit-chat-detached'));
    }
    if (data.type === 'dock' && !native) {
      popup?.close();
      window.focus();
      window.dispatchEvent(new Event('tabbit-dock-chat'));
    }
    if (data.type === 'closed' && !native) reset();
    if (data.type === 'manage') window.dispatchEvent(new CustomEvent('tabbit-open-ai-workspace',{detail:data.detail}));
  };
  window.addEventListener('pagehide', () => {
    if (native && (opening || detached)) void command('cancel').catch(()=>{});
    popup?.close();
  });
}

export function focusChatWindow() {
  if (!native && popup?.closed) reset();
  if (!detached && !opening) return false;
  if (native && detached) void command('focus').catch(() => {
    reset();
    window.dispatchEvent(new Event('tabbit-dock-chat'));
  });
  else popup?.focus();
  return true;
}

export async function detachChat() {
  if (focusChatWindow()) return;
  opening = true;
  timeout = window.setTimeout(() => {
    if (native) void command('cancel').catch(()=>{});
    popup?.close();
    reset();
  }, 10000);
  try {
    if (native) await command('open');
    else {
      const url = new URL(location.href);
      url.hash = 'chat-' + session;
      popup = window.open(url, 'chat-' + session, 'popup,width=400,height=600');
      if (!popup) throw new Error('Chat popup blocked');
    }
  } catch (error) {
    reset();
    console.error('Failed to open Chat window',error);
  }
}

export function loadChatWindow() {
  document.title = 'Chat';
  return new Promise<void>(resolve => {
    bus.onmessage = ({data}) => {
      if (data.appearance) {
        const {mode,fillMode,vars,fill,icon} = data.appearance;
        const root = document.documentElement;
        const changed = root.dataset.mode !== mode;
        applyExistingTokenMode(mode);
        if (changed && native) void command('theme');
        root.dataset.windowFillMode = fillMode;
        for (const key of visualTokens) root.style.setProperty(key,vars[key]);
        root.style.setProperty('--composer-send-fill',fill);
        root.style.setProperty('--composer-send-icon',icon);
        const refs = document.querySelector<HTMLElement>('.chat-references');
        if (refs) refs.dataset.theme = mode;
      }
      if (data.type === 'wallpaper') {
        snapshot = {...snapshot, wallpaper:data.wallpaper};
        listeners.forEach(listener => listener());
      }
      if (data.type !== 'snapshot') return;
      snapshot = {...data.snapshot,wallpaper:data.wallpaper};
      resolve();
    };
    bus.postMessage({type:'request'});
    window.addEventListener('tabbit-close-tab', closeChatWindow);
    if (!native) window.addEventListener('pagehide',()=>bus.postMessage({type:'closed'}));
  });
}

export async function showChatWindow() {
  if (native) await command('ready');
  bus.postMessage({type:'ready'});
}

export function dockChat() {
  if (native) void command('dock');
  else bus.postMessage({type:'dock'});
}

export function closeChatWindow() {
  if (native) void command('close');
  else window.close();
}

export function manageSkills() {
  const detail = {page:'skills',filter:'custom'};
  if (detachedChat) bus.postMessage({type:'manage',detail});
  else window.dispatchEvent(new CustomEvent('tabbit-open-ai-workspace',{detail}));
}
