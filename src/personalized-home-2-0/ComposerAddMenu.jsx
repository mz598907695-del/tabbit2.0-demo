import { IDEAS } from './ComposerIdeasMenu';
import { useEffect, useRef, useState } from 'react';
import { IconFont, SiteFavicon } from '../browser/BrowserIcons';
import { ChevronRight, Ellipsis, FilePlus2, Folder, Globe, Lightbulb, Search, X } from "./icons";
import './composer-add-menu.css';

// Prototype reference entries; this page does not read the browser's real tabs or bookmarks.
const TABS = [
  { id: 'tab-dailymotion', title: 'Dailymotion', url: 'https://www.dailymotion.com/', mark: 'd' },
  { id: 'tab-eye-exercises', title: '旧版眼保健操欣赏！（附原声）', url: 'https://www.bilibili.com/', site:'bilibili' },
  { id: 'tab-x', title: 'X - 包罗万象的应用 / X', url: 'https://x.com/', site:'x' },
  { id: 'tab-dler', title: 'dler.pro', url: 'https://dler.pro/' },
  { id: 'tab-github', title: 'GitHub', url: 'https://github.com/', site:'github' },
  { id: 'tab-juejin', title: '稀土掘金', url: 'https://juejin.cn/' },
  { id: 'tab-figma', title: 'Figma', url: 'https://www.figma.com/', site:'figma' },
  { id: 'tab-notion', title: 'Notion', url: 'https://www.notion.so/', site:'notion' },
  { id: 'tab-youtube', title: 'YouTube', url: 'https://www.youtube.com/', site:'youtube' },
].map(tab => ({ ...tab, kind: 'tab' }));

const BOOKMARKS = [
  { id: 'bookmark-github', title: 'GitHub', url: 'https://github.com/', site:'github' },
  { id: 'bookmark-juejin', title: '稀土掘金', url: 'https://juejin.cn/' },
  { id: 'bookmark-dribbble', title: 'Dribbble', url: 'https://dribbble.com/', site:'dribbble' },
  { id: 'bookmark-notion', title: 'Notion', url: 'https://www.notion.so/', site:'notion' },
].map(bookmark => ({ ...bookmark, kind: 'bookmark' }));

function ReferenceIcon({ item }) {
  if (item.site) return <SiteFavicon site={item.site}/>;
  return <span className="tb-context-site-icon" aria-hidden="true">
    <Globe size={16} />
    <img src={`${new URL(item.url).origin}/favicon.ico`} alt="" draggable={false} onError={event => event.currentTarget.remove()} />
  </span>;
}

function ReferenceRow({ item, onSelect }) {
  const type = item.kind === 'bookmark' ? '收藏' : '标签';
  return <button type="button" className="tb-composer-menu-row tb-context-reference" data-composer-menu-item aria-label={`引用${type}：${item.title}`} title={item.title} onClick={() => onSelect([item])}>
    <ReferenceIcon item={item}/>
    <span className="tb-context-reference-title">{item.title}</span>
    <small>– {type}</small>
  </button>;
}

export default function ComposerAddMenu({ onReferences, onFiles, onFolder, onSkill, onManage, customCommands = [], initialCategory = 'all', mode = 'chat', active = true }) {
  const [category, setCategory] = useState(initialCategory);
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);
  const rootRef = useRef(null);
  const listRef = useRef(null);
  const tabRefs = useRef({});
  const search = query.trim().toLocaleLowerCase();
  const matches = item => `${item.title || item.name} ${item.url || ''}`.toLocaleLowerCase().includes(search);
  const tabs = TABS.filter(matches);
  const bookmarks = BOOKMARKS.filter(matches);
  const skills = [...IDEAS,...customCommands].filter(matches);
  const categories = [['all','所有'],['tabs','标签页'],['favorites','收藏'],['skills','妙招'],...(mode==='cloud'?[['connectors','连接器']]:[])];
  const currentCategory = categories.some(([key])=>key===category) ? category : 'all';
  const label = { all:`搜索功能、标签页、收藏和妙招${mode==='cloud'?'和连接器':''}…`, tabs:'搜索标签页…', favorites:'搜索收藏…', skills:'搜索妙招…',connectors:'搜索连接器…' }[currentCategory];
  useEffect(()=>{if(active)inputRef.current?.focus({preventScroll:true});},[active]);
  useEffect(()=>{setCategory(initialCategory);setQuery('');},[initialCategory,mode]);
  useEffect(()=>{if(listRef.current)listRef.current.scrollTop=0;},[query,currentCategory]);
  function selectCategory(next, keyboard = false) {setCategory(next);setQuery('');if(keyboard)tabRefs.current[next]?.focus();}
  function selectReferences(items){onReferences(items.map(({id,title,url,kind})=>({id,title,url,kind})));}
  function keydown(event) {
    if(event.defaultPrevented || event.nativeEvent.isComposing || event.nativeEvent.keyCode===229)return;
    if(event.key==='Escape' && query){event.preventDefault();event.stopPropagation();setQuery('');inputRef.current?.focus();return;}
    if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key) || event.target.closest('[role="tablist"]'))return;
    const items=[...rootRef.current.querySelectorAll('[data-composer-menu-item]:not(:disabled)')];
    const index=items.indexOf(document.activeElement),inSearch=event.target===inputRef.current;
    if(!inSearch&&index<0)return;
    if(inSearch&&!['ArrowDown','ArrowUp'].includes(event.key))return;
    event.preventDefault();event.stopPropagation();
    const next=event.key==='Home'||(inSearch&&event.key==='ArrowDown')?0:event.key==='End'||(inSearch&&event.key==='ArrowUp')?items.length-1:(index+(event.key==='ArrowDown'?1:items.length-1))%items.length;
    items[next]?.focus({preventScroll:true});items[next]?.scrollIntoView({block:'nearest'});
  }
  const showTabs=['all','tabs'].includes(currentCategory);
  const showBookmarks=currentCategory==='favorites'||(currentCategory==='all'&&search);
  const showSkills=['all','skills'].includes(currentCategory);
  const visibleTabs=currentCategory==='all'&&!search?tabs.slice(0,4):tabs;
  return <div className="tb-context-menu-content" ref={rootRef} onKeyDown={keydown} data-category={currentCategory}>
    <label className="tb-dropdown-search"><Search size={14}/><input ref={inputRef} data-composer-initial type="search" aria-label={label} placeholder={label} value={query} onChange={event=>setQuery(event.target.value)}/>{query&&<button type="button" aria-label="清空搜索" onClick={()=>{setQuery('');inputRef.current?.focus();}}><X size={12}/></button>}</label>
    <div className="tb-context-toolbar"><div role="tablist" aria-label="参考内容分类" onKeyDown={event=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
      event.preventDefault();event.stopPropagation();
      const index=categories.findIndex(([key])=>key===currentCategory);
      const next=event.key==='Home'?0:event.key==='End'?categories.length-1:(index+(event.key==='ArrowRight'?1:categories.length-1))%categories.length;
      selectCategory(categories[next][0],true);
    }}>{categories.map(([key,title])=><button ref={node=>{tabRefs.current[key]=node;}} type="button" role="tab" key={key} aria-selected={key===currentCategory} tabIndex={key===currentCategory?0:-1} onClick={()=>selectCategory(key)}>{title}</button>)}</div>{currentCategory==='skills'&&<button type="button" className="tb-context-manage" onClick={onManage}>管理</button>}</div>
    <div ref={listRef} className="tb-context-list" role="tabpanel" aria-label={categories.find(([key])=>key===currentCategory)?.[1]}>
      {currentCategory==='all'&&!search&&<section className="tb-context-group"><div className="tb-composer-menu-heading">添加到对话</div><button type="button" className="tb-composer-menu-row" data-composer-menu-item onClick={onFiles}><FilePlus2 size={16}/><span>上传本地文件</span></button><button type="button" className="tb-composer-menu-row" data-composer-menu-item onClick={onFolder}><Folder size={16}/><span>选择本地文件夹</span></button></section>}
      {showTabs&&<section className="tb-context-group"><div className="tb-composer-menu-heading">标签页</div>{!search&&<button type="button" className="tb-composer-menu-row" data-composer-menu-item onClick={()=>selectReferences(TABS)}><IconFont name="tupian_shuiping_xiangdi"/><span>所有已打开标签页（{TABS.length}）</span></button>}{visibleTabs.map(item=><ReferenceRow key={item.id} item={item} onSelect={selectReferences}/>)}{currentCategory==='all'&&!search&&<button type="button" className="tb-composer-menu-row" data-composer-menu-item onClick={()=>selectCategory('tabs')}><Ellipsis size={16}/><span>查看全部</span><ChevronRight className="menu-end" size={14}/></button>}{!tabs.length&&<p className="tb-context-empty">没有找到相关标签页</p>}</section>}
      {showBookmarks&&<section className="tb-context-group">{currentCategory==='all'&&<div className="tb-composer-menu-heading">收藏</div>}{bookmarks.map(item=><ReferenceRow key={item.id} item={item} onSelect={selectReferences}/>)}{!bookmarks.length&&<p className="tb-context-empty">没有找到相关收藏</p>}</section>}
      {showSkills&&<section className="tb-context-group">{currentCategory==='all'&&<div className="tb-composer-menu-heading">妙招</div>}{skills.map(item=><button type="button" key={item.id} className="tb-composer-menu-row" data-composer-menu-item onClick={()=>onSkill?.(item)}>{item.Icon?<item.Icon size={16}/>:<Lightbulb size={16}/>}<span>{item.name}</span></button>)}{!skills.length&&<p className="tb-context-empty">没有匹配的妙招</p>}</section>}
      {currentCategory==='connectors'&&<p className="tb-context-empty" role="status">暂无连接器</p>}
    </div>
  </div>;
}
