import {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Puzzle} from 'lucide-react';
import {nativeMac} from '../nativeSurfaces';
import {Popover} from './BrowserMenus';
import {extensions, ToolbarPanel, type ToolData} from './ToolbarPanels';
import type {MenuAction} from './menuTypes';
import './browser-extensions.css';

export function useToolbarPanel() {
  const [open,setOpen]=useState<{anchor:HTMLElement;kind:ToolData['kind']}>();
  const [pins,setPins]=useState([0]);
  const [prefs,setPrefs]=useState<Record<string,string>>({});
  function toggle(anchor:HTMLElement,kind:ToolData['kind']) {
    setOpen(current=>current?.anchor===anchor?undefined:{anchor,kind});
  }
  function send(action:MenuAction) {
    if(typeof action==='object'){
      if('pins' in action) setPins(action.pins);
      if('prefs' in action) setPrefs(action.prefs);
    } else setOpen(undefined);
  }
  function panel(address:string) {
    if(!open) return null;
    let site='当前网站';
    try {site=new URL(address).hostname||site} catch { /* New tab */ }
    const data:ToolData=open.kind==='extensions'?{kind:'extensions',pins}:{kind:'translate',prefs,site};
    return <Popover key={open.kind} data={data} anchor={open.anchor} onClose={()=>setOpen(undefined)} onAction={send}>
      <PanelFallback anchor={open.anchor} data={data} send={send}/>
    </Popover>;
  }
  return {pins,toggle,panel,kind:open?.kind};
}

function PanelFallback({anchor,data,send}:{anchor:HTMLElement;data:ToolData;send:(action:MenuAction)=>void}){
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    function outside(e:PointerEvent){if(!e.composedPath().includes(anchor)&&!e.composedPath().includes(ref.current!)) send('close')}
    function key(e:KeyboardEvent){if(e.key==='Escape'){send('escape');anchor.focus()}}
    window.addEventListener('pointerdown',outside,true);
    window.addEventListener('keydown',key);
    return ()=>{window.removeEventListener('pointerdown',outside,true);window.removeEventListener('keydown',key)};
  },[anchor,send]);
  const rect=anchor.getBoundingClientRect();
  return createPortal(<div ref={ref} style={{position:'fixed',top:rect.bottom+6,right:Math.max(8,innerWidth-rect.right-50),zIndex:3000}}>
    <ToolbarPanel data={data} send={send}/>
  </div>,document.body);
}

export default function BrowserExtensions({tools}:{tools:ReturnType<typeof useToolbarPanel>}) {
  return <div className="toolbar-extensions" data-tauri-drag-region role="group" aria-label="插件">
    {tools.pins.map(id=>{
      const [name,icon]=extensions[id];
      const filePicker = nativeMac && name==='本地文件';
      return <button key={id} type="button" className="toolbar-icon-button" aria-label={name} title={filePicker?'打开本地文件 (⌘O)':name}
        onClick={e=>filePicker ? window.dispatchEvent(new Event('tabbit-pick-files')) : tools.toggle(e.currentTarget,'extensions')}>
        <img src={icon} alt="" width="16" height="16" draggable="false"/>
      </button>
    })}
    <button type="button" className="toolbar-icon-button" aria-label="扩展程序" aria-haspopup="dialog" aria-expanded={tools.kind==='extensions'} title="扩展程序" onClick={e=>tools.toggle(e.currentTarget,'extensions')}><Puzzle aria-hidden="true"/></button>
  </div>;
}
