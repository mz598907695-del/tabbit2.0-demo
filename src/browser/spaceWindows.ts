import { invoke, isTauri } from '@tauri-apps/api/core';
import type { SpaceAppearance } from '../SpaceIcon';
import { tabStoreFor, emptySpaceTabs, type DemoGroup } from './tabs-data';
import type { Mode } from './types';

const { SPACE_TABS, spaceTabLayouts } = tabStoreFor('2');

type Layout = { tabs:string[]; groups:Record<string, DemoGroup> };
export type SpaceSnapshot = {
  spaces:SpaceAppearance[]; visible:number[]; mode:Mode;
  activeTabs:Record<number,string>; layouts:[number,Layout][];
};
export type SpaceRequest =
  | { type:'select'|'delete'; id:number }
  | { type:'create'; name:string; theme:string; icon:string }
  | { type:'edit'; id:number; appearance:SpaceAppearance }
  | { type:'tasks'; count:number }
  | { type:'exit' }
  | { type:'layout'; id:number; active:string; layout:Layout; taskCount?:number };

const token = (window as Window & {__TABBIT_SPACE__?:string}).__TABBIT_SPACE__
  ?? (!isTauri() && window.opener ? location.hash.slice(1) : '');
const match = /^([a-f0-9-]{36})\/(\d+)$/.exec(token);
export const childId = match ? Number(match[2]) : null;
const session = match?.[1] ?? crypto.randomUUID();
const bus = new BroadcastChannel('tabbit-spaces-' + session);
const popups = new Map<number, Window>();
let snapshot:SpaceSnapshot | undefined;
let onSnapshot:((state:SpaceSnapshot) => void) | undefined;
let onRequest:((request:SpaceRequest) => void) | undefined;
let ready:((state:SpaceSnapshot) => void) | undefined;

function publish() {
  if (snapshot) bus.postMessage({type:'snapshot', state:{...snapshot, layouts:[...spaceTabLayouts]}});
}

bus.onmessage = ({data}) => {
  if (childId === null) {
    if (data.type === 'ready') publish();
    else if (data.type === 'request') onRequest?.(data.request);
  } else if (data.type === 'snapshot') {
    if (ready) ready(data.state);
    else if (onSnapshot) onSnapshot(data.state);
    else snapshot = data.state;
  }
};

export async function loadSpaceWindow() {
  if (childId === null) return;
  const state = await new Promise<SpaceSnapshot>(resolve => {
    ready = resolve;
    bus.postMessage({type:'ready'});
  });
  ready = undefined;
  state.spaces.forEach((_, id) => { SPACE_TABS[id] = emptySpaceTabs(); });
  const layout = new Map(state.layouts).get(childId);
  if (layout) {
    spaceTabLayouts.set(childId, layout);
    SPACE_TABS[childId].groups = layout.groups;
  }
  return state;
}

export function shareSpaces(state:Omit<SpaceSnapshot,'layouts'>) {
  snapshot = {...state, layouts:[]};
  publish();
}

export function listenForSpaces(receive:(state:SpaceSnapshot)=>void, handle:(request:SpaceRequest)=>void) {
  // A task can arrive while the child is still loading its wallpaper assets.
  if (childId !== null && snapshot) {
    receive(snapshot);
    snapshot = undefined;
  }
  onSnapshot = receive;
  onRequest = handle;
  return () => { onSnapshot = undefined; onRequest = undefined; };
}

export function requestSpace(request:SpaceRequest) {
  bus.postMessage({type:'request', request});
}

const opening = new Set<number>();
export async function focusSpace(id:number, mainId:number) {
  if (opening.has(id)) return;
  opening.add(id);
  try {
    if (isTauri()) {
      await invoke('open_space_window', {id:id === mainId ? null : id, session});
    } else if (id === mainId) {
      window.focus();
    } else {
      const existing = popups.get(id);
      if (existing && !existing.closed) return existing.focus();
      const url = new URL(location.href);
      url.hash = session + '/' + id;
      const popup = window.open(url, 'space-' + session + '-' + id, 'popup,width=1200,height=780');
      if (popup) popups.set(id, popup);
    }
  } finally {
    opening.delete(id);
  }
}

export function closeSpaceWindows(id?:number) {
  if (isTauri()) return invoke('close_space_windows', {id:id ?? null});
  for (const [key, popup] of popups) {
    if (id !== undefined && id !== key) continue;
    popup.close();
    popups.delete(key);
  }
}
