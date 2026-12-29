import {useWebTabs} from './WebPage';
import {resolveAddress} from './siteAddress';
import { ToolbarMenu } from './BrowserMenus';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { tabAddressFor } from '../tabAddresses';
import profileAvatar from '../assets/profile-avatar.webp';
import { SpaceContext } from './SpaceContext';
import { IconFont, SiteFavicon } from './BrowserIcons';
import BrowserExtensions, {useToolbarPanel} from './BrowserExtensions';

const bookmarks: { label: string; folder?: boolean; site?: string }[] = [
  { label: "美团", folder: true }, { label: "个人收藏", folder: true },
  { label: "Notion", site: "notion" }, { label: "Vercel", site: "vercel" },
  { label: "purposetalent", site: "purposetalent" }, { label: "trickle", site: "trickle" },
  { label: "Grok", site: "grok" }, { label: "Claude", site: "claude" },
];

export function ChatButton({chatOpen,onChat}: {chatOpen:boolean; onChat:()=>void}) {
  return <button className="chat-button" aria-label={chatOpen?"关闭对话面板":"Chat"} aria-expanded={chatOpen} onClick={onChat}><span className="chat-button-icon" aria-hidden="true"/><span>Chat</span></button>;
}

export default function WindowToolbar({ chatOpen,onChat,isNewTab, tabId, leading, showBookmarks = true }: { chatOpen:boolean; onChat:()=>void; isNewTab: boolean; tabId: string; leading?:React.ReactNode; showBookmarks?:boolean }) {
  const { plan, selectedSpace } = useContext(SpaceContext);
  const tools = useToolbarPanel();
  const tabs = useWebTabs();
  const page = tabs.visible(tabId);
  const address = page?.url ?? tabAddressFor(tabId);
  const addressKey = `${plan}:${selectedSpace}:${tabId}`;
  const inputRef = useRef<HTMLInputElement>(null);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const ideasButtonRef = useRef<HTMLButtonElement>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [ideasOpen, setIdeasOpen] = useState(false);
  const closeIdeas = useCallback(() => setIdeasOpen(false), []);

  const addressDrag = useRef<{x:number; y:number} | null>(null);
  const addressWasDragged = useRef(false);
  useEffect(() => {
    // Drag regions can suppress the browser's default focus transfer.
    const blurOutside = (event:PointerEvent) => {
      const field = inputRef.current?.closest('.address-field');
      const focused = document.activeElement;
      if (field && focused instanceof HTMLElement && field.contains(focused) && !event.composedPath().includes(field)) {
        focused.blur();
      }
    };
    window.addEventListener("pointerdown", blurOutside, true);
    const move = (event:PointerEvent) => {
      const start = addressDrag.current;
      if (!start || !(event.buttons & 1)) return;
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 4) return;
      addressDrag.current = null;
      addressWasDragged.current = true;
      getCurrentWindow().startDragging().catch(error => console.warn("Address bar window drag failed", error));
    };
    const end = () => { addressDrag.current = null; };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    window.addEventListener("blur", end);
    return () => {
      window.removeEventListener("pointerdown", blurOutside, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("blur", end);
    };
  }, []);

  const [draft,setDraft] = useState<{key:string;value:string}>();
  useEffect(()=>{setDraft(undefined);},[addressKey]);
  const resetAddress = () => { setDraft(undefined); inputRef.current?.setCustomValidity(''); };
  return <>
    <div className="address-row" data-tauri-drag-region>
      {leading}
      <div className="nav-actions address-actions-left" data-tauri-drag-region>
        <button aria-label="后退" disabled={!page} onClick={()=>tabs.control(tabId,'back')}><span className="navigation-arrow is-back" aria-hidden="true"/></button>
        <button aria-label="前进" disabled={!page?.forward && !tabs.get(tabId)?.home} onClick={()=>tabs.control(tabId,'forward')}><span className="navigation-arrow" aria-hidden="true"/></button>
        <button aria-label="刷新" disabled={isNewTab} onClick={()=>tabs.control(tabId,'reload')}><IconFont name="nav-refresh"/></button>
      </div>
      <div className="address-field" onPointerDown={event => {
        addressWasDragged.current = false;
        if (event.button !== 0 || !("__TAURI_INTERNALS__" in window) || (event.target as HTMLElement).closest("button") || document.activeElement === inputRef.current) return;
        event.preventDefault();
        addressDrag.current = {x:event.clientX, y:event.clientY};
      }} onClick={event => {
        if (addressWasDragged.current) { addressWasDragged.current = false; return; }
        if (!(event.target as HTMLElement).closest("button")) inputRef.current?.focus();
      }}>
        <input ref={inputRef} className="address-input" aria-label="地址栏" placeholder="搜索或输入网址" value={draft?.key===addressKey ? draft.value : address}
          onFocus={event => { if (event.currentTarget.value) event.currentTarget.select(); }}
          onChange={event=>{event.target.setCustomValidity(''); setDraft({key:addressKey,value:event.target.value});}}
          onBlur={resetAddress}
          onKeyDown={event=>{
            if(event.nativeEvent.isComposing) return;
            if(event.key==='Escape') { resetAddress(); event.currentTarget.blur(); }
            if(event.key!=='Enter') return;
            event.preventDefault();
            const url=resolveAddress(event.currentTarget.value);
            const open = url?.startsWith('file:') ? tabs.openFile : tabs.navigate;
            if(!url || !open(tabId,url,event.metaKey || event.ctrlKey)) {
              event.currentTarget.setCustomValidity(url ? '请在 Mac 桌面版中打开本地文件' : '请输入网址、本地文件路径或搜索关键词');
              event.currentTarget.reportValidity();
              return;
            }
            event.currentTarget.blur();
          }} spellCheck={false} autoComplete="off"/>
        <div className="address-field-actions">
          <button type="button" aria-label="收藏当前页面"><IconFont name="xingxing"/></button>
          <button type="button" aria-label="翻译此页" title="翻译此页" aria-haspopup="dialog" aria-expanded={tools.kind==='translate'} onClick={e=>tools.toggle(e.currentTarget,'translate')}><IconFont name="yuyan_zhongwen_yingwen"/></button>
        </div>
      </div>
      <div className="toolbar-actions address-actions-right" data-tauri-drag-region>
        <div className="toolbar-primary" data-tauri-drag-region>
          <BrowserExtensions tools={tools}/>
          <span className="toolbar-extensions-divider" data-tauri-drag-region aria-hidden="true"/>
          <button ref={profileButtonRef} className="toolbar-icon-button" aria-label="个人资料" aria-haspopup="dialog" aria-expanded={profileOpen} onClick={() => { setMoreOpen(false); setIdeasOpen(false); setProfileOpen(open => !open); }}><img className="toolbar-avatar" src={profileAvatar} alt="" draggable={false}/></button>
          <button ref={moreButtonRef} className="toolbar-icon-button" aria-label="更多" aria-haspopup="menu" aria-expanded={moreOpen} onClick={() => { setProfileOpen(false); setIdeasOpen(false); setMoreOpen(open => !open); }}><IconFont name="dian_shenglvehao"/></button>
        </div>
        <button ref={ideasButtonRef} className="toolbar-icon-button" aria-label="妙招" aria-haspopup="dialog" aria-expanded={ideasOpen} onClick={() => { setProfileOpen(false); setMoreOpen(false); setIdeasOpen(open => !open); }}><IconFont name="dengpao_xiangfa"/></button>
        <ChatButton chatOpen={chatOpen} onChat={onChat}/>
      </div>
      {tools.panel(address)}
      {profileOpen && profileButtonRef.current && <ToolbarMenu kind="profile" anchor={profileButtonRef.current} onClose={() => setProfileOpen(false)}/>}
      {moreOpen && moreButtonRef.current && <ToolbarMenu kind="more" anchor={moreButtonRef.current} onClose={() => setMoreOpen(false)}/>}
      {ideasOpen && ideasButtonRef.current && <ToolbarMenu kind="ideas" anchor={ideasButtonRef.current} onClose={closeIdeas}/>}
    </div>
    {showBookmarks && <BookmarksRow/>}
  </>;
}

export function BookmarksRow() {
  const tabs=useWebTabs();
  return (
  <div className="bookmarks-bar">
    <div className="bookmarks-clip">
      <div className="bookmarks-row" data-tauri-drag-region>
        {bookmarks.map((bookmark) => <button type="button" className="bookmark" key={bookmark.label}
          onClick={()=>{if(bookmark.site) tabs.navigate('',tabAddressFor('home:'+bookmark.site),true);}}>
          {bookmark.folder ? <IconFont name="wenjianjia_3"/> : <SiteFavicon site={bookmark.site ?? ""}/>}<span>{bookmark.label}</span>
        </button>)}
      </div>
    </div>
  </div>
); }
