import { ChoicePopover } from '../../browser/BrowserMenus';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb, ListFilter, OutputSort, OutputGridView, OutputListView, Plus, Search } from '../icons';
import { UserRound } from 'lucide-react';
import { SKILL_CATEGORIES, SKILL_TYPES, skillSections } from './workspace-skills';
import { MagazineSkillCover } from './skill-covers/MagazineSkillCover';
import card from './skill-covers/Marketplace.module.css';
import './workspace-skills.css';
import SegmentedControl from './SegmentedControl';
import WorkspaceSecondaryPage from './WorkspaceSecondaryPage';
import ConnectorCard from './ConnectorCard';
import { CONNECTOR_CATEGORIES, CONNECTOR_STORAGE_KEY, connectorSections, readConnectorIds } from './workspace-connectors';

function authorAvatar(name) {
  const seed = [...name].reduce((sum, character) => sum + character.charCodeAt(0), 0);
  const colors = ['#c5d5ea', '#e8cbb8', '#c9d9c3', '#d8c8e8', '#edd7aa'];
  const clothes = ['#42648b', '#a46d57', '#53785b', '#7b5c96', '#9e813c'];
  const index = seed % colors.length;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="${colors[index]}"/><path d="M5 48c0-14 8-19 19-19s19 5 19 19" fill="${clothes[index]}"/><ellipse cx="24" cy="21" rx="10" ry="12" fill="#efc6a5"/><path d="M14 22V16c0-13 21-14 21 0v7l-4-9c-5 5-12 4-17 8" fill="${seed % 2 ? '#4b3530' : '#282d35'}"/><circle cx="20" cy="22" r="1" fill="#42352f"/><circle cx="28" cy="22" r="1" fill="#42352f"/><path d="M21 28q3 2 6 0" fill="none" stroke="#b77c67" stroke-linecap="round"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export default function WorkspaceSkills({ active = true, items, ui, setUI, onCreate, onOpen, onUpdate, authorFilter = null, onClearAuthor, onAuthor }) {
  const resource = authorFilter ? 'skills' : ui.skillResource || 'skills';
  const isConnector = resource === 'connectors';
  const scope = isConnector || authorFilter ? 'discover' : ui.skillScope || 'discover';
  const resourceLabel = isConnector ? '连接器' : '妙招';
  const sort = ui.skillSort || 'latest';
  const [layout, setLayout] = useState(() => { try { return localStorage.getItem('tabbit.skills.layout.v1') === 'list' ? 'list' : 'grid'; } catch { return 'grid'; } });
  function changeLayout(value) { setLayout(value); try { localStorage.setItem('tabbit.skills.layout.v1', value); } catch { /* keep the current view for this session */ } }
  const listView = !isConnector && layout === 'list';
  const connectorCategory = ui.connectorCategory || 'all';
  const [addedConnectors, setAddedConnectors] = useState(readConnectorIds);
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef(null), sortButton = useRef(null);
  useEffect(() => {
    try { localStorage.setItem(CONNECTOR_STORAGE_KEY, JSON.stringify(addedConnectors)); } catch { /* session-only fallback */ }
  }, [addedConnectors]);
  function toggleConnector(id) { setAddedConnectors(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]); }
  useEffect(() => {
    if (!sortOpen) return;
    sortRef.current?.querySelector('[aria-checked="true"]')?.focus();
    const outside = event => { if (!sortRef.current?.contains(event.target)) setSortOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [sortOpen]);
  useEffect(() => { if (!active) { setSortOpen(false); setFilterOpen(false); setSearchOpen(false); } }, [active]);
  const [searchOpen,setSearchOpen] = useState(false);
  const [filterOpen,setFilterOpen] = useState(false);
  const anchor=authorFilter?'all':scope==='mine'?ui.skillMine||'all':ui.skillCategory||'all';
  const [scrolled,setScrolled] = useState(false);
  const [edges,setEdges] = useState({left:false,right:false});
  const headerRef=useRef(null), panelRef=useRef(null), tabsRef=useRef(null), searchWrapRef=useRef(null), searchRef=useRef(null), searchButton=useRef(null), filterRef=useRef(null), filterButton=useRef(null);
  const groups=useMemo(() => isConnector ? connectorSections({scope,query:ui.query,sort,added:addedConnectors,category:connectorCategory}) : skillSections(items,{scope,kind:ui.kind,query:ui.query,sort,authorFilter}),[items,scope,ui.kind,ui.query,sort,isConnector,addedConnectors,connectorCategory,authorFilter]);
  const authorName = authorFilter === 'Tabbit 官方' ? '官方' : authorFilter;
  const authorCount = useMemo(() => authorFilter ? skillSections(items,{authorFilter})[0].items.length : 0, [items,authorFilter]);
  const categories=authorFilter ? [['all','全部妙招']] : isConnector ? CONNECTOR_CATEGORIES : scope==='mine' ? [['all','全部'],['official','官方预装'],['installed','已安装'],['custom','我创建的']] : [['all','全部'],...SKILL_CATEGORIES];
  const sections=isConnector || (scope==='mine' && anchor==='all') ? groups : groups.filter(section=>section.id===anchor);
  function measureEdges() { const node=tabsRef.current; if(node) setEdges({left:node.scrollLeft>1,right:node.scrollWidth-node.clientWidth>node.scrollLeft+1}); }
  useLayoutEffect(()=>{
    if(!active) return;
    const header=headerRef.current;
    const observer=new ResizeObserver(()=>{
      header.closest('.aiw-content')?.style.setProperty('--aiw-page-header-height',header.offsetHeight+'px');
      measureEdges();
    });
    observer.observe(header);
    return ()=>observer.disconnect();
  },[active,authorFilter]);
  useEffect(()=>{
    panelRef.current?.scrollTo({top:0});
    revealCategory(tabsRef.current?.querySelector('[aria-current], [aria-pressed=true]'));
    measureEdges();
  },[anchor,scope,resource,ui.kind,ui.query,sort,connectorCategory,authorFilter]);
  useEffect(() => {
    if(!searchOpen) return;
    function outside(event) { if(!searchWrapRef.current?.contains(event.target)) setSearchOpen(false); }
    function escape(event) { if(event.key==='Escape') { event.stopPropagation(); setSearchOpen(false); requestAnimationFrame(() => searchButton.current?.focus()); } }
    document.addEventListener('pointerdown',outside); document.addEventListener('keydown',escape,true);
    return () => { document.removeEventListener('pointerdown',outside); document.removeEventListener('keydown',escape,true); };
  },[searchOpen]);
  useEffect(() => {
    if(!filterOpen) return;
    function outside(event) { if(!filterRef.current?.contains(event.target)) setFilterOpen(false); }
    function escape(event) { if(event.key==='Escape') { event.stopPropagation(); setFilterOpen(false); filterButton.current?.focus(); } }
    document.addEventListener('pointerdown',outside); document.addEventListener('keydown',escape,true);
    return () => { document.removeEventListener('pointerdown',outside); document.removeEventListener('keydown',escape,true); };
  },[filterOpen]);
  function revealCategory(node) {
    const strip=tabsRef.current;
    if(!strip || !node) return;
    const bounds=strip.getBoundingClientRect();
    const tab=node.getBoundingClientRect();
    const max=strip.scrollWidth-strip.clientWidth;
    // Keep visible tabs still; leave room for the overlaid paging arrows.
    const left=bounds.left+(strip.scrollLeft>1?36:0);
    const right=bounds.right+(max-strip.scrollLeft>1?-36:0);
    const delta=tab.left<left?tab.left-left:tab.right>right?tab.right-right:0;
    const next=Math.max(0,Math.min(max,strip.scrollLeft+delta));
    if(Math.abs(next-strip.scrollLeft)>1) strip.scrollTo({
      left:next,
      behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',
    });
  }
  function switchResource(value) { onClearAuthor?.(); setUI({skillResource:value,kind:'all',query:''}); setFilterOpen(false); setSortOpen(false); setSearchOpen(false); panelRef.current?.scrollTo({top:0}); }
  function switchScope(value) { onClearAuthor?.(); setUI({skillScope:value,skillMine:'all',skillCategory:'all'}); panelRef.current?.scrollTo({top:0}); }
  function arrowKeys(event) {
    const buttons=[...event.currentTarget.querySelectorAll('[role="tab"]')];
    const i=buttons.indexOf(document.activeElement); let next;
    if(event.key==='ArrowRight') next=(i+1)%buttons.length;
    if(event.key==='ArrowLeft') next=(i-1+buttons.length)%buttons.length;
    if(event.key==='Home') next=0;
    if(event.key==='End') next=buttons.length-1;
    if(next!==undefined) { event.preventDefault(); buttons[next].focus(); buttons[next].click(); }
  }
  function toggleSearch() {
    setSearchOpen(true);
    requestAnimationFrame(() => searchRef.current?.focus());
  }
  const content = <>
    <div className={`aiwp-page-header aiws-header${authorFilter ? ' aiws-author-header' : ''}`} data-scrolled={scrolled} ref={headerRef}>
      {authorFilter ? <header className="aiws-author-profile">
        <img className="aiws-profile-avatar" src={authorAvatar(authorName)} alt={`${authorName}的头像`}/>
        <h1 tabIndex={-1}>{authorName}</h1>
        <p><strong>{authorCount}</strong> 个妙招</p>
      </header> : <header className="aiwp-heading"><div className="aiwp-heading-copy"><h1>妙招 · 连接器</h1></div><div className="aiwp-heading-actions">
        {!isConnector && <button className="aiwp-primary" onClick={onCreate}><Plus size={16}/>创建妙招</button>}
      </div></header>}
      <div className="aiws-toolbar">
        <div className="aiws-toolbar-navigation">
        {authorFilter ? <h2 className="aiws-author-library-title">{ui.query || ui.kind !== 'all' ? `找到 ${sections[0].items.length} 个妙招` : '全部妙招'}</h2> : <SegmentedControl className="aiws-resource-switch" label="内容类型" value={resource} controlsId="aiws-panel" onChange={switchResource} options={[{value:'skills',label:'妙招',Icon:Lightbulb},{value:'connectors',label:'连接器',iconClass:'icon-badiaodianyuanchatou'}]}/>}
        {!isConnector && !authorFilter && <><span className="aiws-toolbar-divider" aria-hidden="true"/>
        <div className="aiws-segments" role="tablist" aria-label={`${resourceLabel}范围`} onKeyDown={arrowKeys}>{[['discover','发现','zhinanzhen'],['mine','我的','ren']].map(([value,label,icon]) => <button key={value} role="tab" id={`aiws-scope-${value}`} aria-controls="aiws-panel" aria-selected={scope===value} tabIndex={scope===value?0:-1} onClick={() => switchScope(value)}><span className={`iconfont icon-${icon}`} aria-hidden="true"/><span className="aiws-tab-label">{label}</span></button>)}</div></>}
        </div>
        <div className="aiwp-toolbar-actions">
        {searchOpen ? <div className="aiws-inline-search" role="search" ref={searchWrapRef}>
          <Search size={16} aria-hidden="true"/>
          <input ref={searchRef} aria-label={`搜索${resourceLabel}内容`} placeholder="搜索名称、简介或作者…" value={ui.query} onChange={event=>setUI({query:event.target.value})}/>
        </div> : <button ref={searchButton} className="aiwp-icon-button aiws-search-button" aria-label={`搜索${resourceLabel}`} aria-expanded={false} aria-pressed={Boolean(ui.query)} onClick={toggleSearch}><Search size={16}/></button>}
          {!isConnector && <div className="aiws-filter" ref={filterRef}><button ref={filterButton} className="aiwp-icon-button" aria-label="筛选妙招类型" title="筛选妙招类型" aria-haspopup="true" aria-expanded={filterOpen} aria-pressed={ui.kind!=='all'} onClick={() => { setFilterOpen(!filterOpen); setSortOpen(false); }}><ListFilter size={16}/></button>
            {filterOpen && <ChoicePopover anchor={filterButton.current} label="类型筛选" heading="类型" className="aiws-filter-popover"
              options={SKILL_TYPES} value={ui.kind} onChange={kind => setUI({kind})}
              onClose={() => { setFilterOpen(false); filterButton.current?.focus(); }}/>}
          </div>}
          <div className="aiwp-sort-control" ref={sortRef} onBlur={event => { if ((event.relatedTarget || event.currentTarget.querySelector('.dropdown-panel')) && !event.currentTarget.contains(event.relatedTarget)) setSortOpen(false); }} onKeyDown={event => { if (event.key === 'Escape' && sortOpen) { event.stopPropagation(); setSortOpen(false); sortButton.current?.focus(); } }}>
            <button ref={sortButton} type="button" className="aiwp-icon-button" aria-label={`妙招排序方式`} title={`排序：${sort === 'hot' ? '最热' : '最新'}`} aria-haspopup="menu" aria-expanded={sortOpen} aria-pressed={sort !== 'latest'} onClick={() => { setSortOpen(!sortOpen); setFilterOpen(false); }}><OutputSort size={16}/></button>
            {sortOpen && <ChoicePopover anchor={sortButton.current} label="妙招排序" heading="排序"
              options={[['latest','最新'],['hot','最热']]} value={sort} onChange={skillSort => setUI({skillSort})}
              onClose={() => { setSortOpen(false); sortButton.current?.focus(); }}/>}
          </div>
          {!isConnector && <><span className="aiws-toolbar-divider" aria-hidden="true"/>
          <div className="aiws-layout-switch" role="group" aria-label="妙招布局">
            <button className="aiwp-icon-button" aria-label="卡片视图" title="卡片视图" aria-pressed={!listView} onClick={() => changeLayout('grid')}><OutputGridView size={16}/></button>
            <button className="aiwp-icon-button" aria-label="列表视图" title="列表视图" aria-pressed={listView} onClick={() => changeLayout('list')}><OutputListView size={16}/></button>
          </div>
          </>}
        </div>
      </div>
      {!authorFilter && <nav className="aiws-categories" data-left={edges.left} data-right={edges.right} aria-label={isConnector ? '连接器分类' : '妙招分类'}>
        <div className="aiws-category-scroll" ref={tabsRef} onScroll={measureEdges}>{categories.map(([value,label]) => <button key={value} data-skill-category={value} aria-current={!isConnector && anchor===value?'location':undefined} aria-pressed={isConnector ? connectorCategory===value : undefined} onClick={event=>{setUI(isConnector?{connectorCategory:value}:scope==='mine'?{skillMine:value}:{skillCategory:value});revealCategory(event.currentTarget);}}><span className="aiws-tab-label">{label}</span></button>)}</div>
        {edges.left && <button className="aiwp-tab-arrow aiws-scroll-arrow is-left" aria-label="向左查看更多分类" onClick={()=>tabsRef.current?.scrollBy({left:-320,behavior:'smooth'})}><ChevronLeft size={16}/></button>}
        {edges.right && <button className="aiwp-tab-arrow aiws-scroll-arrow is-right" aria-label="向右查看更多分类" onClick={()=>tabsRef.current?.scrollBy({left:320,behavior:'smooth'})}><ChevronRight size={16}/></button>}
      </nav>}
    </div>
    <div id="aiws-panel" ref={panelRef} onScroll={event=>setScrolled(event.currentTarget.scrollTop>1)} role="tabpanel" aria-label={authorFilter ? `${authorFilter} 的妙招` : isConnector ? '连接器' : undefined} aria-labelledby={isConnector || authorFilter ? undefined : `aiws-scope-${scope}`} data-layout={layout} className="aiws-sections">
      {!isConnector && !authorFilter && scope==='discover' && anchor==='all' && !ui.query && ui.kind==='all' && <div className="aiws-banner"><img src="/personalized-home-2-0/asset/skills-banner.webp" alt="开学没招，Tabbit 给你妙招，看看大学生都在用什么招" width="2400" height="400"/></div>}
      {scope==='discover' && sections.every(section=>!section.items.length) ? <div className="aiws-empty"><Search size={24}/><h2>{`没有找到相关${resourceLabel}`}</h2><p>{'试试其他关键词或类型。'}</p><button className="aiw-button" onClick={()=>setUI({query:'',kind:'all',connectorCategory:'all',skillCategory:'all'})}>{'清除筛选'}</button></div> : sections.map(section => <section key={section.id} id={`aiws-section-${section.id}`} data-skill-section={section.id} className="aiws-section" aria-label={section.label}>
        {scope==='mine' && anchor==='all' && <div className="aiws-section-heading"><h2>{section.label}</h2><span>{section.items.length}</span></div>}
        {!section.items.length && <div className="aiws-module-empty"><p>{ui.query || ui.kind!=='all' ? `没有符合筛选条件的${resourceLabel}` : isConnector ? '还没有添加连接器' : section.id==='custom' ? '还没有创建妙招' : '还没有安装妙招'}</p><button className="aiw-button" onClick={()=>{if(ui.query || ui.kind!=='all')setUI({query:'',kind:'all',connectorCategory:'all',skillCategory:'all'});else if(section.id==='custom')onCreate();else switchScope('discover');}}>{ui.query || ui.kind!=='all'?'清除筛选':section.id==='custom'?'创建妙招':'去发现'}</button></div>}
        <div className={isConnector?'aiws-cards':card.grid} data-skill-layout={listView?'list':'card'}>{section.items.map(item=>{
          if (isConnector) return <ConnectorCard key={item.id} item={item} added={addedConnectors.includes(item.id)} onToggle={() => toggleConnector(item.id)}/>;

          const author = item.author === 'Tabbit 官方' ? '官方' : item.author;
          const mine=scope==='mine';
          const category=(mine?SKILL_TYPES:SKILL_CATEGORIES).find(([value])=>value===(mine?item.skillType:item.category))?.[1] || '';
          const label=category && item.type!=='official' && <span className={card.type}>{category}</span>;
          const cover=<div className={card.art} aria-hidden="true"><MagazineSkillCover skillId={item.id} title={item.title} category={category}/></div>;
          const title=<button className={card.title} onClick={()=>onOpen(item)} title={item.title}>{item.title}</button>;
          const actionLabel=item.type==='custom'?'查看我的妙招':item.installed?'已安装':'安装';
          const action=!mine && <button className={card.action} data-install={actionLabel==='安装'} aria-label={actionLabel+' '+item.title} disabled={item.installed && item.type!=='custom'}
            onClick={()=>item.type==='custom'?onOpen(item):onUpdate({...item,installed:true})}>{actionLabel}</button>;
          return <article className={card.card} key={item.id} data-disabled={mine && item.enabled===false} data-skill-card-id={item.id} onClick={event=>{if(!event.target.closest('button,a,input')) onOpen(item)}}>
            <div className={card.main}>
              {listView?cover:<div className={card.cover}>{cover}{action}</div>}
              <div className={card.copy}>{listView?<div className={card.listTitle}>{title}{label}</div>:title}<p title={item.description}>{item.description}</p></div>
            </div>
            {(!mine || item.type!=='official') && <div className={card.meta} data-management={mine}>
              {!listView && !mine && <button className={card.authorEntry} onClick={()=>onAuthor?.(item.author)} title={author}><img className={card.avatar} src={authorAvatar(author)} alt=""/><span className={card.author}>{author}</span></button>}
              {!listView && label}
              {!mine && Number.isFinite(item.installCount) && <span className={card.usage} aria-label={item.installCount+' 人安装'}><UserRound size={14}/>{Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(item.installCount)}</span>}
              {mine && item.type==='custom' && <span>{item.publication?.status==='published'?'已发布':'未发布'}</span>}
              {mine && <button role="switch" aria-checked={item.enabled!==false} aria-label={(item.enabled===false?'启用 ':'停用 ')+item.title} className="aiws-enable-switch" onClick={()=>onUpdate({...item,enabled:item.enabled===false})}><span/></button>}
            </div>}
            {listView&&action}
          </article>;
        })}</div>
      </section>)}
    </div>
  </>;
  return authorFilter ? <WorkspaceSecondaryPage key={authorFilter} title={`${authorName}的个人主页`} backLabel="返回妙招" onBack={onClearAuthor} active={active} className="aiws-author-page">{content}</WorkspaceSecondaryPage> : content;
}
