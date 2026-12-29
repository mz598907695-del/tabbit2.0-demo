import {invoke} from '@tauri-apps/api/core';
import {TauriEvent} from '@tauri-apps/api/event';
import {getCurrentWebview} from '@tauri-apps/api/webview';
import {useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore} from 'react';
import {nativeMac} from '../nativeSurfaces';
import {SpaceContext} from './SpaceContext';
import {INTERNAL_TAB_EVENT, isNewTabId} from './tabs-data';
import {localFileURL, websiteURL} from './siteAddress';
import {fileIcon} from './fileIcon';
import {TabFavicon} from './BrowserIcons';

type Page = {
  key:string; url:string; title:string; icon?:string; loading?:boolean;
  back?:boolean; forward?:boolean; error?:boolean; secureFailure?:boolean; home?:boolean;
  fileError?:string;
};
type Pages = Record<string,Page>;
let pages:Pages = {};
const listeners = new Set<()=>void>();
function listen(listener:()=>void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function update(key:string, page?:Page) {
  pages = {...pages};
  if (page) pages[key] = page;
  else delete pages[key];
  listeners.forEach(fn=>fn());
}
const prefix = (plan:string|undefined, space:number) => (plan ?? '1')+':'+space+':';
export function pageAt(plan:string, space:number, tab:string) {
  const page = pages[prefix(plan,space)+tab];
  return page?.home ? undefined : page;
}

export function requestPagePreview(key:string, target:HTMLImageElement) {
  target.dataset.previewKey=key;
  void command(key,'preview');
}

export function closeSpacePages(plan:string,space:number) {
  const scope=prefix(plan,space);
  for (const key of Object.keys(pages)) if (key.startsWith(scope)) {
    update(key);
    void command(key,'close');
  }
  profiles.delete(scope);
}

function command(key:string,action:string,params:object={}) {
  return invoke('browser_page',{request:{key,action,...params}}).catch(error=>{
    console.error('Browser page command failed',action,error);
    if (pages[key] && !['hide','preview'].includes(action)) update(key,{...pages[key],loading:false,error:true});
  });
}

// Default spaces survive launches. User-created demo spaces are session-only
// and their numeric IDs can be reused after a restart.
const profiles = new Map<string,string>();
function profile(scope:string, persistent:boolean) {
  let id = profiles.get(scope);
  if (id) return id;
  const storageKey = 'tabbit-browser-profile:'+scope;
  id = crypto.randomUUID();
  if (persistent) {
    const saved = localStorage.getItem(storageKey);
    if (saved && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(saved)) id = saved;
    else localStorage.setItem(storageKey,id);
  }
  profiles.set(scope,id);
  return id;
}

export function useWebTabs(spaceId?:number, planId?:string) {
  const {plan:contextPlan,selectedSpace} = useContext(SpaceContext);
  const plan = planId ?? contextPlan;
  const space = spaceId ?? selectedSpace;
  const scope = prefix(plan,space);
  const state = useSyncExternalStore(listen,()=>pages);
  function get(id:string) { return state[scope+id]; }
  function visible(id:string) { const item = get(id); return item?.home ? undefined : item; }
  function close(id:string) {
    const key = scope+id;
    if (!pages[key]) return;
    update(key);
    void command(key,'close');
  }
  function load(id:string, url:string, newTab:boolean) {
    const local = url.startsWith('file:');
    const current = pages[scope+id];
    // Keep file permissions and normal web history in separate native views.
    if (newTab || !id || !isNewTabId(id) || (current && !current.home && (local || current.url.startsWith('file:')))) {
      id = crypto.randomUUID();
      window.dispatchEvent(new CustomEvent(INTERNAL_TAB_EVENT,{detail:{id}}));
    }
    const key = scope+id;
    const title = local ? fileName(url) : new URL(url).host;
    if (local) void command(key,'loadFile',{url});
    else void command(key,'load',{url,store:profile(scope,space===0),fromHome:!!pages[key]?.home});
    update(key,{key,url,title,loading:true,error:false});
    return true;
  }
  function navigate(id:string, address:string, newTab=false) {
    const url = websiteURL(address);
    if (!url) return false;
    if (nativeMac) return load(id,url,newTab);
    window.open(url,'_blank','noopener,noreferrer');
    return true;
  }
  function openFile(id:string, path:string, newTab=false) {
    const url = localFileURL(path);
    return !!url && nativeMac && load(id,url,newTab);
  }
  function control(id:string, action:'back'|'forward'|'reload') {
    const page = get(id);
    if (!page) return;
    if (action==='back' && !page.back) return update(page.key,{...page,home:true});
    if (action==='forward' && page.home) return update(page.key,{...page,home:false});
    if (action==='reload' && page.error) update(page.key,{...page,error:false,loading:true});
    void command(page.key,action);
  }
  return {get,visible,close,navigate,openFile,control};
}

function fileName(url:string) {
  return decodeURIComponent(new URL(url).pathname.split('/').pop() || '本地文件');
}

export function localTabIcon(page?:Page) {
  return page?.url.startsWith('file:') ? fileIcon(page.url) : undefined;
}

export function SiteIcon({id, page}:{id:string;page?:Page}) {
  if (!page) return <TabFavicon id={id}/>;
  const file = localTabIcon(page);
  if (file) return <img className="tab-icon" src={file} alt="" draggable={false}/>;
  const src = page.icon && websiteURL(page.icon);
  return <WebsiteFavicon key={src} src={src}/>;
}

function WebsiteFavicon({src}:{src?:string|null}) {
  const [ready, setReady] = useState(false);
  return <span className="tab-icon website-favicon" aria-hidden="true">
    {!ready && <span className="favicon-loading"/>}
    {src && <img src={src} hidden={!ready} alt="" draggable={false} referrerPolicy="no-referrer"
      onLoad={()=>setReady(true)} onError={()=>setReady(false)}/>}
  </span>;
}

export function useBrowserNavigation(tab:string,plan:string,selectedSpace:number) {
  const tabs = useWebTabs(selectedSpace,plan);
  const openFile = useRef(tabs.openFile);
  openFile.current = tabs.openFile;
  useEffect(()=>{
    if (!nativeMac) return;
    const pick = ()=>{ if (!document.querySelector('dialog[open]:not(.space-overview)')) void command('','pickFiles'); };
    const openFiles = (urls:string[])=>{
      if (!Array.isArray(urls) || !urls.length) return;
      for (const url of urls) openFile.current('',url,true);
      document.querySelector('dialog.space-overview[open]')?.dispatchEvent(new Event('cancel',{cancelable:true}));
    };
    const files = (event:Event)=>openFiles((event as CustomEvent<string[]>).detail);
    // With Tauri's unstable feature the shell is a child WebView. Its drops
    // target the WebView, not the window. macOS reports positions in points.
    type Drop = {paths:string[]; position:{x:number;y:number}};
    const unlisten = getCurrentWebview().listen<Drop>(TauriEvent.DRAG_DROP,({payload})=>{
      if (!payload.paths.length || document.querySelector('dialog[open]:not(.space-overview)')) return;
      const target = document.elementFromPoint(payload.position.x,payload.position.y);
      if (target?.closest('input[type=file],.chat-composer,.tb-composer-plus,.theme-panel,.board-library-import-card')) return;
      openFiles(payload.paths);
    });
    window.addEventListener('tabbit-pick-files',pick);
    window.addEventListener('tabbit-local-files',files);
    return ()=>{
      window.removeEventListener('tabbit-pick-files',pick);
      window.removeEventListener('tabbit-local-files',files);
      void unlisten.then(stop=>stop());
    };
  },[]);
  useLayoutEffect(()=>{
    if (!nativeMac) return;
    const site = (event:Event)=>{
      const data = (event as CustomEvent<Page & {
        open?:string; child?:string; closePopup?:boolean; downloadOnly?:boolean; preview?:string; shortcut?:string;
      }>).detail;
      const page = pages[data.key];
      if (data.open && data.child) {
        // WebKit already owns this navigation. Loading the URL again would
        // discard POST data and disconnect the page from window.opener.
        const scope = prefix(plan,selectedSpace);
        const url = websiteURL(data.open);
        if (!page || page.home || page.key!==scope+tab || !data.child.startsWith(scope) || !url) {
          void command(data.child,'close');
          return;
        }
        const id = data.child.slice(scope.length);
        update(data.child,{key:data.child,url,title:new URL(url).host,loading:true});
        window.dispatchEvent(new CustomEvent(INTERNAL_TAB_EVENT,{detail:{id}}));
        return;
      }
      if (!page) return;
      if (data.downloadOnly) {
        // A file URL entered on the home page never commits a document.
        update(data.key);
        void command(data.key,'close');
        return;
      }
      if (data.preview) {
        for (const image of Array.from(document.querySelectorAll<HTMLImageElement>('img[data-preview-key]'))) {
          if (image.dataset.previewKey===page.key) image.src='data:image/jpeg;base64,'+data.preview;
        }
        return;
      }
      if (data.shortcut) {
        if (page.key!==prefix(plan,selectedSpace)+tab || page.home) return;
        const key=data.shortcut;
        const cmd=['l','t','r'].includes(key);
        window.dispatchEvent(new KeyboardEvent('keydown',{key,metaKey:cmd,altKey:!cmd,
          code:/^[1-9]$/.test(key)?'Digit'+key:'Key'+key.toUpperCase(),cancelable:true}));
        return;
      }
      if (data.closePopup) {
        if (page.key===prefix(plan,selectedSpace)+tab && !page.home && !document.querySelector('dialog[open]'))
          window.dispatchEvent(new Event('tabbit-close-tab'));
        return;
      }
      if (page.url.startsWith('file:') ? localFileURL(data.url) : websiteURL(data.url)) update(data.key,{...page,...data});
    };
    const open = (event:Event)=>{
      if (tabs.navigate('', (event as CustomEvent<string>).detail,true)) event.preventDefault();
    };
    const anchor = (event:MouseEvent)=>{
      if (event.defaultPrevented || event.altKey || !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>('a[href]');
      if (link && !link.matches('.shortcut,[download]') && /^https?:/i.test(link.getAttribute('href') ?? '') &&
          tabs.navigate('',link.href,true)) event.preventDefault();
    };
    const keys = (event:KeyboardEvent)=>{
      if (!event.metaKey || event.altKey || event.shiftKey || event.isComposing) return;
      const key = event.key.toLowerCase();
      if (key==='l') {
        const field=document.querySelector<HTMLInputElement>('.browser-window .address-input');
        field?.focus();
        field?.select();
      }
      else if (key==='r' && tabs.visible(tab)) tabs.control(tab,'reload');
      else if (key==='t') {
        window.dispatchEvent(new CustomEvent(INTERNAL_TAB_EVENT,{detail:{id:crypto.randomUUID()}}));
        window.dispatchEvent(new Event('tabbit-new-session'));
      } else return;
      event.preventDefault();
    };
    window.addEventListener('tabbit-site',site);
    window.addEventListener('tabbit-open-website',open);
    window.addEventListener('click',anchor);
    window.addEventListener('keydown',keys);
    return ()=>{
      window.removeEventListener('tabbit-site',site);
      window.removeEventListener('tabbit-open-website',open);
      window.removeEventListener('click',anchor);
      window.removeEventListener('keydown',keys);
    };
  });
  useEffect(()=>{
    const cleanup = ()=>Object.keys(pages).forEach(key=>void command(key,'close'));
    window.addEventListener('pagehide',cleanup);
    return ()=>window.removeEventListener('pagehide',cleanup);
  },[]);
  return tabs.visible(tab);
}

// The native view follows the existing viewport, including sidebar animations.
export function WebPage({page,covered}:{page:Page;covered:boolean}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if (covered || page.error || !ref.current) return;
    const viewport = ref.current.closest<HTMLElement>('.content-viewport')!;
    let last = '';
    const snapshot = ref.current.querySelector('img')!;
    const layerSelector = 'dialog[open],.tab-drag-preview,.chat-menu-fallback,.browser-window .dropdown-panel,.browser-window .dropdown-surface';
    const place = ()=>{
      const rect = viewport.getBoundingClientRect();
      const css = getComputedStyle(viewport);
      const layout = [rect.left/innerWidth,rect.top/innerHeight,rect.right/innerWidth,rect.bottom/innerHeight,
        parseFloat(css.borderTopLeftRadius)||0,parseFloat(css.borderBottomLeftRadius)||0];
      const hidden = !rect.width || !rect.height || Array.from(document.querySelectorAll<HTMLElement>(layerSelector))
        .some(node=>node.getClientRects().length && !node.closest('.chat-composer,.persistent-new-tab'));
      const next = hidden ? '' : layout.join(',');
      if (last!==next) {
        last=next;
        snapshot.hidden=!hidden;
        if (hidden) requestPagePreview(page.key,snapshot);
        void command(page.key,hidden?'hide':'frame',{layout});
      }
    };
    const resize = new ResizeObserver(place);
    resize.observe(viewport);
    const overlays = new MutationObserver(records=>{
      if (records.some(record=>record.type==='attributes' || [...Array.from(record.addedNodes),...Array.from(record.removedNodes)]
          .some(node=>node instanceof Element && (node.matches(layerSelector) || node.querySelector(layerSelector))))) place();
    });
    overlays.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
    overlays.observe(document.documentElement,{attributes:true,attributeFilter:['data-side-by-side']});
    window.addEventListener('resize',place);
    place();
    return ()=>{
      resize.disconnect();
      overlays.disconnect();
      window.removeEventListener('resize',place);
      void command(page.key,'hide');
    };
  },[page.key,covered,page.error]);
  return <div ref={ref} style={{flex:1,position:'relative',display:'grid',placeItems:'center'}}>
    <img hidden alt="" style={{position:'absolute',inset:0,width:'100%',height:'100%'}}/>
    {page.error && <div role="alert" style={{textAlign:'center'}}>
      <p>{page.url.startsWith('file:') ? page.fileError || '无法打开本地文件' : page.secureFailure ? '无法建立安全连接' : '无法打开网页'}</p>
      <p>{page.url.startsWith('file:') ? fileName(page.url) : new URL(page.url).hostname}</p>
      <button style={{color:'inherit',padding:'6px 16px',borderRadius:18,background:'var(--color-fill-a3)',border:0,cursor:'pointer'}} onClick={()=>command(page.key,'reload')}>重试</button>
    </div>}
  </div>;
}
