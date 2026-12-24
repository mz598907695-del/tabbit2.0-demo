import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { beginBrowserLayoutChange } from './browserLayoutMotion';
import './styles/tokens.css';
import './styles/semantic.css';
import './iconfont.css';
import './App.css';
import PersonalizedHome from './personalized-home-2-0';
import GlassControls from './GlassControls';
import VerticalSidebarResizeHandle from './VerticalSidebarResizeHandle';
import SpaceOverview from './browser/SpaceOverview';
import { spaceShortcut } from './browser/spaceShortcuts';
import VerticalSpaceSwipe from './VerticalSpaceSwipe';
import type { SpaceAppearance } from './SpaceIcon';
import SpaceDialog from './SpaceDialog';
import { randomSpaceIcons, spaceIconByName } from './spaceIcons';
import { spaceColors } from './spaceColors';
import { saveColorAppearance } from './personalized-home-2-0/themes/space-appearance-values';
import WallpaperMedia from './personalized-home-2-0/themes/WallpaperMedia';
import { WINDOW_WALLPAPER_EVENT, getWallpaperLayers, type WindowWallpaperState } from './windowWallpaper';
import { SpaceContext, defaultSpaceAppearances } from './browser/SpaceContext';
import { OrganizeTabsMark, VerticalToggleIcon } from './browser/BrowserIcons';
import WindowToolbar, { BookmarksRow } from './browser/BrowserToolbar';
import { BrowserSpaceMenu } from './browser/BrowserMenus';
import HorizontalTabs from './browser/HorizontalTabs';
import { VerticalSidebar, VerticalTabPreview } from './browser/VerticalTabs';
import AgentPage, { agentPageCount, agentTitles } from './browser/AgentPage';
import { appendAgentGroups, agentTabPage, isAgentTab, AGENT_TAB_ID, BOOKMARKS_TAB_ID, SPACE_TABS, spaceTabLayouts, emptySpaceTabs, initialSpaceTab, isNewTabId, isTabGroup } from './browser/tabs-data';
import type { Mode } from './browser/types';
import WorkspaceBookmarksPage from './personalized-home-2-0/ai-workspace/bookmarks/WorkspaceBookmarksPage';

const NewTabPage = memo(function NewTabPage({ hostActive }: { hostActive:boolean }) {
  return <PersonalizedHome hostActive={hostActive}/>;
});

const InternalBookmarksPage = memo(function InternalBookmarksPage() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.mode || 'light');
  useLayoutEffect(() => {
    const root = document.documentElement;
    const sync = () => setTheme(root.dataset.mode || 'light');
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes:true, attributeFilter:['data-mode'] });
    return () => observer.disconnect();
  }, []);
  return <section className="personalized-home bookmark-internal-page" data-theme={theme}><WorkspaceBookmarksPage embedded/></section>;
});

function BrowserContent({ children, isNewTab }: { children:React.ReactNode; isNewTab:boolean }) {
  return <div className={`browser-content-row${isNewTab ? ' is-new-tab' : ''}`}>
    <div className={`content-area ${isNewTab ? "is-new-tab" : ""}`}>
      <div className={`content-container ${isNewTab ? "is-new-tab" : ""}`}>
        <div className="content-viewport">
          <div className="persistent-new-tab" hidden={!isNewTab} inert={!isNewTab}><NewTabPage hostActive={isNewTab}/></div>
          <div className="persistent-browser-page" hidden={isNewTab} inert={isNewTab}>{children}</div>
        </div>
      </div>
    </div>
  </div>;
}

const planKey = 'tabbit-agent-demo-plan';

function App() {
  const [plan, setPlan] = useState(() => localStorage.getItem(planKey) === '2' ? '2' : '1');
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [selectedSpace, selectSpace] = useState(0);
  const [windowWallpaper, setWindowWallpaper] = useState<WindowWallpaperState>({ wallpaper:null, transition:null });
  useLayoutEffect(() => {
    const syncWallpaper = (event: Event) => {
      const detail = (event as CustomEvent<WindowWallpaperState>).detail;
      if (detail) setWindowWallpaper(detail);
    };
    window.addEventListener(WINDOW_WALLPAPER_EVENT, syncWallpaper);
    return () => window.removeEventListener(WINDOW_WALLPAPER_EVENT, syncWallpaper);
  }, []);
  const [spaceAppearances, setSpaceAppearances] = useState<SpaceAppearance[]>(defaultSpaceAppearances);
  const [createSpaceOpen, setCreateSpaceOpen] = useState(false);
  const cancelCreate = useCallback(() => setCreateSpaceOpen(false), []);
  const addSpaces = useCallback((appearances: SpaceAppearance[], preset: typeof spaceColors[number]) => {
    const firstId = spaceAppearances.length;
    // The active palette already includes the wallpaper's analyzed light/dark mode.
    const mode = document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light';
    const presetTint = mode === 'dark' ? preset.darkTint : preset.tint;
    appearances.forEach((appearance, offset) => {
      const id = firstId + offset;
      SPACE_TABS[id] = emptySpaceTabs();
      spaceTabLayouts.delete(id);
      if (appearance.agentRunning || appearance.agentHub) {
        if (!appearance.agentHub) SPACE_TABS[id].loose.push({id:AGENT_TAB_ID, title:appearance.agentPage ? agentTitles[appearance.agentPage] : 'Notion'});
        saveColorAppearance(localStorage, String(id), mode);
        localStorage.setItem(`tabbit-glass-theme:${id}`, mode);
        localStorage.setItem(`tabbit-glass-theme-source:${id}`, 'color');
        localStorage.setItem(`tabbit-glass-theme-appearance:${id}`, mode);
      }
      localStorage.setItem(`tabbit-glass-space:${id}`, JSON.stringify({ color:preset.tintColor, tint:presetTint, clear: false, veil: 0, highlight: 0, edge: 15 }));
      localStorage.setItem(`tabbit-glass-tint:${id}`, String(presetTint));
    });
    setSpaceAppearances(current => {
      // React can replay the initial layout effect when restoring plan 2.
      if (appearances[0]?.agentHub && current.some(space => space.agentHub)) return current;
      return [...current, ...appearances];
    });
    return firstId;
  }, [spaceAppearances.length]);
  const hubId = spaceAppearances.findIndex(space => space.agentHub);
  useLayoutEffect(() => {
    if (plan === '2' && hubId < 0) {
      addSpaces([{ name:'Agent 空间', icon:spaceIconByName['机器人'], agentHub:true, taskCount:0 }], spaceColors[0]);
    }
  }, [plan, hubId, addSpaces]);
  const confirmCreate = (name: string, theme: string, icon: string) => {
    selectSpace(addSpaces([{name, icon}], spaceColors.find(item => item.color === theme) ?? spaceColors[0]));
    setCreateSpaceOpen(false);
  };
  const [editSpaceId, setEditSpaceId] = useState<number | null>(null);
  const cancelEdit = useCallback(() => setEditSpaceId(null), []);
  const confirmEdit = (appearance: SpaceAppearance) => {
    setSpaceAppearances((current) => current.map((space, index) => index === editSpaceId ? {...space, ...appearance} : space));
    setEditSpaceId(null);
  };
  const [deletedSpaces, setDeletedSpaces] = useState<Set<number>>(new Set());
  // Keep each cleanup separate from individual deletions. Undo restores the
  // original IDs, tab layouts and appearances, even after leaving overview.
  const [cleanups, setCleanups] = useState<number[][]>([]);
  const visibleSpaceIds = useMemo(() => {
    const hidden = new Set([...deletedSpaces, ...cleanups.flat()]);
    return spaceAppearances.map((_, index) => index).filter(index => {
      const space = spaceAppearances[index];
      if (space.agentHub) return plan === '2';
      if (space.agentRunning && plan === '2') return false;
      return !hidden.has(index);
    });
  }, [deletedSpaces, cleanups, spaceAppearances, plan]);
  // Keep the most recent batch mounted while overview is open. Undo can
  // reuse both the sidebar layouts and the already-composited thumbnails.
  const [cachedIds, setCachedIds] = useState<number[]>([]);
  const mountedSpaceIds = useMemo(() => cachedIds.length
    ? [...new Set([...cachedIds, ...visibleSpaceIds])].sort((a, b) => a - b)
    : visibleSpaceIds, [cachedIds, visibleSpaceIds]);
  const cleanOtherSpaces = () => {
    const others = visibleSpaceIds.filter(id => id !== selectedSpace && !spaceAppearances[id].agentHub);
    if (!others.length) return;
    setCachedIds(visibleSpaceIds);
    setCleanups(history => [...history, others]);
  };
  const [deleteSpaceId, setDeleteSpaceId] = useState<number | null>(null);
  const cancelDelete = useCallback(() => setDeleteSpaceId(null), []);
  const confirmDelete = () => {
    if (deleteSpaceId === null || spaceAppearances[deleteSpaceId].agentHub) return;
    const position = visibleSpaceIds.indexOf(deleteSpaceId);
    const remaining = visibleSpaceIds.filter((id) => id !== deleteSpaceId);
    if (!remaining.length) return;
    setDeletedSpaces((current) => new Set(current).add(deleteSpaceId));
    selectSpace(remaining[Math.min(position, remaining.length - 1)]);
    setDeleteSpaceId(null);
  };
  const [mode, setMode] = useState<Mode>("vertical");
  const [verticalCollapsed, setVerticalCollapsed] = useState(false);
  const [activeTabs, setActiveTabs] = useState<Record<number, string>>({});
  const activeTab = activeTabs[selectedSpace] ?? initialSpaceTab(selectedSpace);
  const isNewTab = isNewTabId(activeTab);
  const setActiveTab = (id: string) => setActiveTabs((current) => ({ ...current, [selectedSpace]: id }));
  const setVerticalActiveTab = useCallback((spaceId:number, id:string) => setActiveTabs((current) => ({ ...current, [spaceId]:id })), []);
  useEffect(() => {
    const openWorkspace = () => setActiveTabs(current => ({ ...current, [selectedSpace]:"new" }));
    window.addEventListener("tabbit-open-ai-workspace", openWorkspace);
    return () => window.removeEventListener("tabbit-open-ai-workspace", openWorkspace);
  }, [selectedSpace]);
  const [menuOpen, setMenuOpen] = useState(false);
  const showSpaceMenu = () => setMenuOpen((open) => !open);
  const openOverview = useCallback(() => {
    setMenuOpen(false);
    setOverviewOpen(true);
  }, []);
  useEffect(() => {
    const closeMenu = () => setMenuOpen(false);
    window.addEventListener("tabbit-content-pointerdown", closeMenu);
    return () => window.removeEventListener("tabbit-content-pointerdown", closeMenu);
  }, []);
  useEffect(() => {
    const switchSpace = (event: KeyboardEvent) => {
      if (overviewOpen || deleteSpaceId !== null || editSpaceId !== null || createSpaceOpen) return;
      const shortcut = spaceShortcut(event);
      if (shortcut === null) return;
      event.preventDefault();
      if (event.repeat) return;
      if (shortcut === 'overview') return openOverview();
      const target = visibleSpaceIds[shortcut - 1];
      if (target === undefined) return;
      selectSpace(target);
      setMenuOpen(false);
    };
    window.addEventListener("keydown", switchSpace, true);
    return () => window.removeEventListener("keydown", switchSpace, true);
  }, [openOverview, overviewOpen, deleteSpaceId, editSpaceId, createSpaceOpen, visibleSpaceIds]);
  const setAllGroups = (open:boolean) => {
    window.dispatchEvent(new CustomEvent("tabbit-set-all-groups", { detail:{ spaceId:selectedSpace, expanded:open } }));
    setMenuOpen(false);
  };
  const changeMode = (nextMode:Mode) => { setMode(nextMode); setMenuOpen(false); };

  const spaceContext = useMemo(() => ({
    plan, selectedSpace, selectSpace, visibleSpaceIds, spaces:spaceAppearances,
    switchPlan(next: string) {
      if (next === plan) return;
      const ordinary = visibleSpaceIds.find(id => !spaceAppearances[id].agentHub && !spaceAppearances[id].agentRunning);
      if (ordinary === undefined) selectSpace(addSpaces([{...defaultSpaceAppearances[0]}], spaceColors[0]));
      else if (spaceAppearances[selectedSpace].agentHub || spaceAppearances[selectedSpace].agentRunning) selectSpace(ordinary);
      setPlan(next);
      localStorage.setItem(planKey, next);
    },
    startAgentTask(count: number) {
      if (plan === '2') {
        if (hubId < 0) return;
        const offset = spaceAppearances[hubId].taskCount ?? 0;
        const first = appendAgentGroups(hubId, offset, count, agentTitles);
        setActiveTabs(current => ({ ...current, [hubId]:first }));
        setSpaceAppearances(current => current.map((space, id) => id === hubId
          ? { ...space, agentRunning:true, taskCount:offset + count } : space));
        return;
      }
      const names = new Set(visibleSpaceIds.map(id => spaceAppearances[id].name));
      const icons = randomSpaceIcons(count, new Set(visibleSpaceIds.map(id => spaceAppearances[id].icon)));
      const firstPage = spaceAppearances.filter(space => space.agentRunning && !space.agentHub).length;
      const tasks: SpaceAppearance[] = [];
      for (let n = 1; tasks.length < count; n++) {
        const name = n === 1 ? 'Agent 任务' : `Agent 任务 ${n}`;
        if (!names.has(name)) tasks.push({name, icon:icons[tasks.length], agentRunning:true, agentPage:(firstPage + tasks.length) % agentPageCount});
      }
      addSpaces(tasks, spaceColors[0]);
    },
  }), [plan, hubId, selectedSpace, visibleSpaceIds, spaceAppearances, addSpaces]);

  // Both layouts keep the same persistent page hosts; only the browser chrome differs.
  const seedGroup = SPACE_TABS[selectedSpace].groups[activeTab];
  const savedGroup = mode === 'vertical' ? spaceTabLayouts.get(selectedSpace)?.groups[activeTab] : undefined;
  const content = <BrowserContent isNewTab={isNewTab}>
    {isTabGroup(activeTab) ? (
      <section className="group-page">
        <h1><span className="collapsed-group-dot" style={{ background:savedGroup?.color ?? seedGroup?.color }}/>{savedGroup?.label ?? seedGroup?.label}</h1>
      </section>
    ) : activeTab === BOOKMARKS_TAB_ID ? <InternalBookmarksPage/> : isAgentTab(activeTab) ? (
      <AgentPage index={agentTabPage(activeTab, spaceAppearances[selectedSpace].agentPage)}/>
    ) : <section className="website-demo-page"/>}
  </BrowserContent>;

  const verticalControls = <div className="vertical-topbar-controls">
    <button className="vertical-mode-toggle" aria-label={verticalCollapsed ? '展开垂直标签栏' : '收起垂直标签栏'} aria-expanded={!verticalCollapsed} onClick={() => { beginBrowserLayoutChange(); setVerticalCollapsed(value => !value); }}>
      <VerticalToggleIcon/>
    </button>
    <button className="vertical-space-entry" aria-label="空间菜单" onClick={event => { event.stopPropagation(); showSpaceMenu(); }}>
      <OrganizeTabsMark/>
    </button>
  </div>;

  return (
    <SpaceContext.Provider value={spaceContext}>
      <main className={`glass-surface mode-${mode} ${isNewTab ? 'has-new-tab' : ''} ${verticalCollapsed ? 'vertical-collapsed' : ''}`} onClick={() => setMenuOpen(false)}>
        <div className="container-fill" aria-hidden="true">
          <div className="window-theme-fill"/>
          {getWallpaperLayers(windowWallpaper.wallpaper, windowWallpaper.transition).filter(layer => layer.scene.url).map(({ scene, incoming, outgoing }) => (
            <div key={scene.id} className={`container-wallpaper-background${incoming ? ' is-incoming' : ''}${outgoing ? ' is-outgoing' : ''}`}>
              <div className="window-wallpaper-canvas">
                <WallpaperMedia src={scene.url} mimeType={scene.mimeType} posterUrl={scene.posterUrl} data-wallpaper-id={scene.id}/>
              </div>
            </div>
          ))}
        </div>
        <div className="browser-window">
          {mode === 'horizontal' ? (
            <>
              <HorizontalTabs taskCount={spaceAppearances[selectedSpace].taskCount} menuOpen={menuOpen} spaceId={selectedSpace} onSpace={showSpaceMenu} selectedTab={activeTab} setSelectedTab={setActiveTab}/>
              <div className="horizontal-browser">
                <WindowToolbar isNewTab={isNewTab} tabId={activeTab}/>
                {content}
              </div>
            </>
          ) : (
            <>
              <div className="vertical-topbar" data-tauri-drag-region>
                <WindowToolbar isNewTab={isNewTab} tabId={activeTab} showBookmarks={false} leading={verticalControls}/>
              </div>
              <VerticalSpaceSwipe
                onOverview={openOverview}
                renderPreview={id => <VerticalTabPreview spaceId={id} activeTab={activeTabs[id] ?? initialSpaceTab(id)}/>}
                spaces={spaceAppearances} spaceId={selectedSpace} spaceIds={visibleSpaceIds} onSelect={selectSpace} collapsed={verticalCollapsed}
              >
                <div className="vertical-sidebar-stack">
                  {mountedSpaceIds.map(id => (
                    <div key={id} className="vertical-space-sidebar-layer" hidden={id !== selectedSpace} inert={id !== selectedSpace}>
                      <VerticalSidebar key={spaceAppearances[id].taskCount} spaceId={id} activeTab={activeTabs[id] ?? initialSpaceTab(id)} onTab={setVerticalActiveTab} collapsed={id === selectedSpace && verticalCollapsed} active={id === selectedSpace}/>
                    </div>
                  ))}
                </div>
              </VerticalSpaceSwipe>
              <VerticalSidebarResizeHandle collapsed={verticalCollapsed}/>
              <div className="vertical-browser-container">
                <div className="vertical-browser">
                  <BookmarksRow/>
                  {content}
                </div>
              </div>
            </>
          )}
          {menuOpen && <BrowserSpaceMenu
            mode={mode} onMode={changeMode} onClose={() => setMenuOpen(false)} setAll={setAllGroups} onOverview={openOverview}
            onCreate={() => { setMenuOpen(false); setCreateSpaceOpen(true); }}
            onEdit={() => { setMenuOpen(false); if (!spaceAppearances[selectedSpace].agentHub) setEditSpaceId(selectedSpace); }}
            onDelete={() => { setMenuOpen(false); if (!spaceAppearances[selectedSpace].agentHub) setDeleteSpaceId(selectedSpace); }}
          />}
          <GlassControls key={selectedSpace} spaceId={String(selectedSpace)} spaceName={spaceAppearances[selectedSpace].name}/>
          {deleteSpaceId !== null && <SpaceDialog kind="delete" onCancel={cancelDelete} onConfirm={confirmDelete}/>}
          {editSpaceId !== null && <SpaceDialog kind="edit" key={`edit-${editSpaceId}`} space={spaceAppearances[editSpaceId]} onCancel={cancelEdit} onConfirm={confirmEdit}/>}
          {createSpaceOpen && <SpaceDialog kind="create" onCancel={cancelCreate} onConfirm={confirmCreate}/>}
        </div>
        {overviewOpen && <SpaceOverview activeTabs={activeTabs} mountedSpaceIds={mountedSpaceIds}
          onClose={() => { setCachedIds([]); setOverviewOpen(false); }}
          dialogOpen={createSpaceOpen || editSpaceId !== null}
          onCreate={() => setCreateSpaceOpen(true)} onEdit={setEditSpaceId}
          onClean={cleanOtherSpaces} undoCount={cleanups[cleanups.length - 1]?.length ?? 0}
          onUndo={() => { setCachedIds([]); setCleanups(history => history.slice(0, -1)); }}/>}
      </main>
    </SpaceContext.Provider>
  );
}

export default App;
