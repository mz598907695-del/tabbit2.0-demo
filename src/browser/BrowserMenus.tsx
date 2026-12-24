import { useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { menuDocument, nativeMac, setMenuCached } from '../nativeSurfaces';
import { invoke } from '@tauri-apps/api/core';
import { spaceIconOptions } from '../spaceIcons';
import { SpaceContext } from './SpaceContext';
import { isTabGroup, tabStoreFor } from './tabs-data';
import BrowserIdeasMenu from './BrowserIdeasMenu';
import BrowserMoreMenu from './BrowserMoreMenu';
import ProfileMenu from './ProfileMenu';
import SpaceMenu from './SpaceMenu';
import TabListMenu from './TabListMenu';
import { actionIcons } from './actionIcons';
import ChoiceMenu from './ChoiceMenu';
import type { MenuAction, MenuData } from './menuTypes';

let sequence = 0;


export function Popover({anchor, data, onClose, onAction, children}:{
  anchor:HTMLElement|null; data:MenuData; onClose:()=>void; onAction:(action:MenuAction)=>void; children:ReactNode;
}) {
  const [fallback, setFallback] = useState(!nativeMac || !anchor);
  const current = useRef({onClose,onAction,data});
  current.current = {onClose,onAction,data};
  useEffect(()=>{
    if (fallback || !anchor) return;
    const id = ++sequence;
    let active = true;
    const close = () => current.current.onClose();
    const result = (event:Event) => {
      const {session,action} = (event as CustomEvent).detail;
      if (session !== id) return;
      if (action === 'fallback') { setMenuCached(false); setFallback(true); return; }
      if (action === 'escape') anchor.focus({preventScroll:true});
      current.current.onAction(action);
      if (typeof action !== 'object' || !action.keepOpen) close();
    };
    queueMicrotask(async ()=>{
      try {
        const html = await menuDocument();
        if (!active) return;
        const {x,y,width,height} = anchor.getBoundingClientRect();
        await invoke('menu_popover', { session:id, html, data:current.current.data,
          anchor:[x/innerWidth,y/innerHeight,width/innerWidth,height/innerHeight],
          dark:document.documentElement.dataset.mode === 'dark' });
        if (active) setMenuCached(true);
      } catch { if (active) setFallback(true); }
    });
    window.addEventListener('tabbit-menu-result', result);
    window.addEventListener('resize',close);
    return ()=>{
      active = false;
      window.removeEventListener('tabbit-menu-result',result);
      window.removeEventListener('resize',close);
      void invoke('menu_popover',{session:id}).catch(()=>{});
    };
  },[anchor,fallback]);
  return fallback ? children : null;
}

export function ToolbarMenu({kind,anchor,onClose}:{kind:'ideas'|'more'|'profile';anchor:HTMLElement;onClose:()=>void}) {
  const Menu = {ideas:BrowserIdeasMenu, more:BrowserMoreMenu, profile:ProfileMenu}[kind];
  return <Popover anchor={anchor} data={{kind}} onClose={onClose} onAction={action=>{
    if (action === 'custom' || action === 'official') {
      window.dispatchEvent(new CustomEvent('tabbit-open-ai-workspace',{detail:{page:'skills',filter:action}}));
    }
  }}><Menu anchor={anchor} onClose={onClose}/></Popover>;
}

export function BrowserSpaceMenu(props:Omit<ComponentProps<typeof SpaceMenu>, 'hasGroups'>) {
  const {plan, selectedSpace, selectSpace, visibleSpaceIds, spaces} = useContext(SpaceContext);
  const { spaceTabLayouts, initialSpaceTabs } = tabStoreFor(plan);
  const tabs = spaceTabLayouts.get(selectedSpace)?.tabs ?? initialSpaceTabs(selectedSpace);
  // The isolated menu document has no access to runtime-created tab layouts.
  const hasGroups = tabs.some(isTabGroup);
  const data:MenuData = {kind:'space',plan,selectedSpace,visibleSpaceIds,mode:props.mode,hasGroups,
    spaces:spaces.map(({name,icon,agentRunning,agentHub})=>({name,agentRunning,agentHub,icon:spaceIconOptions.find(item=>item.src===icon)?.name ?? icon}))};
  const anchor = document.querySelector<HTMLElement>(props.mode === 'vertical' ? '.vertical-topbar-controls :is(.vertical-space-entry, .space-container)' : '.space-container');
  return <Popover anchor={anchor} data={data} onClose={props.onClose} onAction={action=>{
    if (typeof action === 'number' && visibleSpaceIds.includes(action)) selectSpace(action);
    if (action === 'overview') props.onOverview();
    if (action === 'horizontal' || action === 'vertical') props.onMode(action);
    if (action === 'expand' || action === 'collapse') props.setAll(action === 'expand');
    if (action === 'create') props.onCreate();
    if (action === 'edit') props.onEdit();
    if (action === 'delete') props.onDelete();
  }}><SpaceMenu {...props} hasGroups={hasGroups}/></Popover>;
}

export function BrowserTabList({ anchor, tabs, selectedTab, onSelect, onClose }: {
  anchor: HTMLElement | null; tabs: {id:string; title:string}[]; selectedTab:string;
  onSelect:(id:string)=>void; onClose:()=>void;
}) {
  const icon = anchor?.closest('.space-tab-layer')?.querySelector('.new-tab-page-icon');
  const data: MenuData = {kind:'tabs', tabs, selectedTab, iconColor:icon ? getComputedStyle(icon).backgroundColor : ''};
  const select = (action:MenuAction) => {
    if (typeof action === 'number' && tabs[action]) onSelect(tabs[action].id);
  };
  return <Popover anchor={anchor} data={data} onAction={select} onClose={onClose}>
    <div className="tab-list-dismiss" onClick={onClose}/>
    <TabListMenu data={data} onClose={onClose} onSelect={index => { select(index); onClose(); }}/>
  </Popover>;
}

export function ChoicePopover({anchor, label, heading, options, value, onChange, onClose, className = 'aiwp-sort-menu'}: {
  anchor:HTMLElement|null; label:string; heading:string; options:[string,string][]; value:string;
  onChange:(value:string)=>void; onClose:()=>void; className?:string;
}) {
  const data:MenuData = {kind:'choice', label, heading, className,
    labels:options.map(option=>option[1]), checked:options.findIndex(option=>option[0] === value)};
  const select = (index:MenuAction) => {
    if (typeof index === 'number' && options[index]) onChange(options[index][0]);
  };
  return <Popover anchor={anchor} data={data} onClose={onClose} onAction={select}>
    <ChoiceMenu data={data} onSelect={index => { select(index); onClose(); }}/>
  </Popover>;
}


export function ActionPopover({anchor, label, items, onClose, children}: {
  anchor:HTMLElement|null; label:string; onClose:()=>void; children:ReactNode;
  items:{label:string; Icon?:unknown; iconName?:string; danger?:boolean; disabled?:boolean; onClick:()=>void}[];
}) {
  const rows = items.map(({label,Icon,iconName,danger,disabled}) => ({
    label, iconName, danger, disabled,
    icon: (Object.keys(actionIcons) as (keyof typeof actionIcons)[]).find(key => actionIcons[key] === Icon),
  }));
  return <Popover anchor={anchor} data={{kind:'history', label, rows}} onClose={onClose}
    onAction={index => {
      if (typeof index === 'number' && items[index] && !items[index].disabled) items[index].onClick();
    }}>{children}</Popover>;
}
