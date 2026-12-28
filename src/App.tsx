import {useBrowserNavigation, WebPage, pageAt, closeSpacePages} from './browser/WebPage';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { beginBrowserLayoutChange } from './browserLayoutMotion';
import './styles/tokens.css';
import './styles/semantic.css';
import './iconfont.css';
import './App.css';
import PersonalizedHome from './personalized-home-2-0';
import GlassControls from './GlassControls';
import VerticalSidebarResizeHandle from './VerticalSidebarResizeHandle';
import { childId, closeSpaceWindows, focusSpace, listenForSpaces, requestSpace, shareSpaces, type SpaceSnapshot } from './browser/spaceWindows';
import SpaceOverview from './browser/SpaceOverview';
import { useNativeChatButton } from './browser/useNativeChatButton';
import { spaceShortcut } from './browser/spaceShortcuts';
import VerticalSpaceSwipe from './VerticalSpaceSwipe';
import type { SpaceAppearance } from './SpaceIcon';
import { SpaceContainer } from './browser/SpaceMenu';
import SpaceDialog from './SpaceDialog';
import { randomSpaceIcons, spaceIconByName } from './spaceIcons';
import { spaceColors } from './spaceColors';
import { readSpaceAppearance, saveColorAppearance } from './personalized-home-2-0/themes/space-appearance-values';
import WindowBackground from './WindowBackground';
import { WindowWallpaperContext, type WindowWallpaperState } from './windowWallpaper';
import { SpaceContext, defaultSpaceAppearances } from './browser/SpaceContext';
import { OrganizeTabsMark, VerticalToggleIcon } from './browser/BrowserIcons';
import {RightPanelContext, type RightPanel} from './browser/RightPanelContext';
import ChatSidebar from './browser/ChatSidebar';
import { focusChatWindow, shareChatWallpaper } from './browser/chatWindow';
import WindowToolbar, { BookmarksRow } from './browser/BrowserToolbar';
import { BrowserSpaceMenu } from './browser/BrowserMenus';
import HorizontalTabs from './browser/HorizontalTabs';
import { VerticalSidebar, VerticalTabPreview } from './browser/VerticalTabs';
import AgentPage, { agentPageCount, agentTitles } from './browser/AgentPage';
import { tabStoreFor, agentTabPage, isAgentTab, AGENT_TAB_ID, BOOKMARKS_TAB_ID, emptySpaceTabs, isNewTabId, isTabGroup } from './browser/tabs-data';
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

function BrowserContent({ children, isNewTab, chat }: { chat:React.ReactNode; children:React.ReactNode; isNewTab:boolean }) {
  return <div className={`browser-content-row${isNewTab ? ' is-new-tab' : ''}`} data-tauri-drag-region>
    <div className={`content-area ${isNewTab ? "is-new-tab" : ""}`} data-tauri-drag-region>
      <div className={`content-container ${isNewTab ? "is-new-tab" : ""}`} data-tauri-drag-region>
        <div className="content-viewport">
          <div className="persistent-new-tab" hidden={!isNewTab} inert={!isNewTab}><NewTabPage hostActive={isNewTab}/></div>
          <div className="persistent-browser-page" hidden={isNewTab} inert={isNewTab}>{children}</div>
        </div>
      </div>
    </div>
    {chat}
  </div>;
}

const planKey = 'tabbit-agent-demo-plan';

// Keep both sessions alive without mounting two browser windows or sharing mutable state.
function usePlanState<T>(plan:string, create:()=>T) {
  const multiSpace = useState(create);
  const groupedTasks = useState(create);
  return plan === '2' ? groupedTasks : multiSpace;
}

const storageId = (plan:string, id:number) => plan === '2' ? 'plan2-' + id : String(id);

function App({initialSpace}: {initialSpace?:SpaceSnapshot}) {
  const [remoteIds, setRemoteIds] = useState(initialSpace?.visible);
  const [plan, setPlan] = useState(() => (initialSpace || localStorage.getItem(planKey) === '2') ? '2' : '1');
  const { SPACE_TABS, spaceTabLayouts, initialSpaceTab, appendAgentGroups } = tabStoreFor(plan);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [selectedSpace, selectSpace] = usePlanState(plan, () => childId ?? 0);
  const visitSpace = useCallback((id:number) => {
    if (plan !== '2') return selectSpace(id);
    if (childId !== null) return requestSpace({type:'select', id});
    void focusSpace(id, selectedSpace);
  }, [plan, selectedSpace]);
  const [windowWallpaper, setWindowWallpaper] = useState<WindowWallpaperState>({ wallpaper:null, transition:null });
  useLayoutEffect(() => shareChatWallpaper(windowWallpaper), [windowWallpaper]);
  const [spaceAppearances, setSpaceAppearances] = usePlanState<SpaceAppearance[]>(plan, () => initialSpace?.spaces ?? defaultSpaceAppearances.map(space => ({...space})));
  const [createSpaceOpen, setCreateSpaceOpen] = useState(false);
  const cancelCreate = useCallback(() => setCreateSpaceOpen(false), []);
  const addSpaces = useCallback((appearances: SpaceAppearance[], preset: typeof spaceColors[number]) => {
    const firstId = spaceAppearances.length;
    // The other plan can still be painted when its replacement first mounts.
    const mode = readSpaceAppearance(localStorage, storageId(plan, selectedSpace), matchMedia('(prefers-color-scheme: dark)').matches);
    const presetTint = mode === 'dark' ? preset.darkTint : preset.tint;
    appearances.forEach((appearance, offset) => {
      const id = firstId + offset;
      const key = storageId(plan, id);
      SPACE_TABS[id] = emptySpaceTabs();
      spaceTabLayouts.delete(id);
      if (appearance.agentRunning || appearance.agentHub) {
        if (!appearance.agentHub) SPACE_TABS[id].loose.push({id:AGENT_TAB_ID, title:appearance.agentPage ? agentTitles[appearance.agentPage] : 'Notion'});
        saveColorAppearance(localStorage, key, mode);
        localStorage.setItem(`tabbit-glass-theme:${key}`, mode);
        localStorage.setItem(`tabbit-glass-theme-source:${key}`, 'color');
        localStorage.setItem(`tabbit-glass-theme-appearance:${key}`, mode);
      }
      localStorage.setItem(`tabbit-glass-space:${key}`, JSON.stringify({ color:preset.tintColor, tint:presetTint, clear: false, veil: 0, highlight: 0, edge: 15 }));
      localStorage.setItem(`tabbit-glass-tint:${key}`, String(presetTint));
    });
    setSpaceAppearances(current => {
      // React can replay the initial layout effect when restoring plan 2.
      if (appearances[0]?.agentHub && current.some(space => space.agentHub)) return current;
      return [...current, ...appearances];
    });
    return firstId;
  }, [plan, selectedSpace, spaceAppearances.length, SPACE_TABS, spaceTabLayouts]);
  const hubId = spaceAppearances.findIndex(space => space.agentHub);
  useLayoutEffect(() => {
    if (plan === '2' && hubId < 0) {
      addSpaces([{ name:'Agent 空间', icon:spaceIconByName['机器人'], agentHub:true, taskCount:0 }], spaceColors[0]);
    }
  }, [plan, hubId, addSpaces]);
  const confirmCreate = (name: string, theme: string, icon: string) => {
    if (childId !== null) requestSpace({type:'create', name, theme, icon});
    else visitSpace(addSpaces([{name, icon}], spaceColors.find(item => item.color === theme) ?? spaceColors[0]));
    setCreateSpaceOpen(false);
  };
  const [editSpaceId, setEditSpaceId] = useState<number | null>(null);
  const cancelEdit = useCallback(() => setEditSpaceId(null), []);
  const confirmEdit = (appearance: SpaceAppearance) => {
    if (childId !== null) requestSpace({type:'edit', id:childId, appearance});
    else setSpaceAppearances((current) => current.map((space, index) => index === editSpaceId ? {...space, ...appearance} : space));
    setEditSpaceId(null);
  };
  const [deletedSpaces, setDeletedSpaces] = usePlanState(plan, () => new Set<number>());
  // Keep each cleanup separate from individual deletions. Undo restores the
  // original IDs, tab layouts and appearances, even after leaving overview.
  const [cleanups, setCleanups] = usePlanState<number[][]>(plan, () => []);
  const visibleSpaceIds = useMemo(() => {
    if (remoteIds) return remoteIds;
    const hidden = new Set([...deletedSpaces, ...cleanups.flat()]);
    return spaceAppearances.map((_, index) => index).filter(index => !hidden.has(index));
  }, [remoteIds, deletedSpaces, cleanups, spaceAppearances]);
  // Keep the most recent batch mounted while overview is open. Undo can
  // reuse both the sidebar layouts and the already-composited thumbnails.
  const [cachedIds, setCachedIds] = useState<number[]>([]);
  const mountedSpaceIds = useMemo(() => plan === '2' ? [selectedSpace] : cachedIds.length
    ? [...new Set([...cachedIds, ...visibleSpaceIds])].sort((a, b) => a - b)
    : visibleSpaceIds, [plan, selectedSpace, cachedIds, visibleSpaceIds]);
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
    if (childId !== null) {
      requestSpace({type:'delete', id:childId});
      setDeleteSpaceId(null);
      return;
    }
    const position = visibleSpaceIds.indexOf(deleteSpaceId);
    const remaining = visibleSpaceIds.filter((id) => id !== deleteSpaceId);
    if (!remaining.length) return;
    closeSpacePages(plan,deleteSpaceId);
    setDeletedSpaces((current) => new Set(current).add(deleteSpaceId));
    const next = remaining[Math.min(position, remaining.length - 1)];
    if (plan === '2') void closeSpaceWindows(next);
    selectSpace(next);
    setDeleteSpaceId(null);
  };
  const [mode, setMode] = useState<Mode>(initialSpace?.mode ?? "vertical");
  useNativeChatButton(mode, overviewOpen);
  const [verticalCollapsed, setVerticalCollapsed] = useState(false);
  const [activeTabs, setActiveTabs] = usePlanState<Record<number, string>>(plan, () => initialSpace?.activeTabs ?? {});
  const activeTab = activeTabs[selectedSpace] ?? initialSpaceTab(selectedSpace);
  const rightPanel = useState<RightPanel>(null);
  const chatOpen = rightPanel[0] === 'chat';
  const setRightPanel = rightPanel[1];
  useEffect(() => {
    const detach = () => {
      beginBrowserLayoutChange(260);
      setRightPanel(panel => panel === 'chat' ? null : panel);
    };
    const dock = () => {
      beginBrowserLayoutChange(260);
      setRightPanel('chat');
    };
    window.addEventListener('tabbit-chat-detached', detach);
    window.addEventListener('tabbit-dock-chat', dock);
    return () => {
      window.removeEventListener('tabbit-chat-detached', detach);
      window.removeEventListener('tabbit-dock-chat', dock);
    };
  }, [setRightPanel]);
  const toggleChat = () => {
    if (!chatOpen && focusChatWindow()) return;
    beginBrowserLayoutChange(260);
    rightPanel[1](panel => panel === 'chat' ? null : 'chat');
  };
  const website = useBrowserNavigation(activeTab,plan,selectedSpace);
  const isNewTab = !website && isNewTabId(activeTab);
  const setActiveTab = (id: string) => setActiveTabs((current) => ({ ...current, [selectedSpace]: id }));
  const setVerticalActiveTab = useCallback((spaceId:number, id:string) => setActiveTabs((current) => ({ ...current, [spaceId]:id })), []);
  useEffect(() => {
    const openWorkspace = () => {
      const home = pageAt(plan,selectedSpace,'new') ? crypto.randomUUID() : 'new';
      window.dispatchEvent(new CustomEvent('tabbit-open-internal-tab',{detail:{id:home}}));
    };
    window.addEventListener("tabbit-open-ai-workspace", openWorkspace);
    return () => window.removeEventListener("tabbit-open-ai-workspace", openWorkspace);
  }, [selectedSpace,plan]);
  const [menuOpen, setMenuOpen] = useState(false);
  const showSpaceMenu = () => setMenuOpen((open) => !open);
  const openOverview = useCallback(() => {
    if (plan === '2') return;
    setMenuOpen(false);
    setOverviewOpen(true);
  }, [plan]);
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
      visitSpace(target);
      setMenuOpen(false);
    };
    window.addEventListener("keydown", switchSpace, true);
    return () => window.removeEventListener("keydown", switchSpace, true);
  }, [openOverview, overviewOpen, deleteSpaceId, editSpaceId, createSpaceOpen, visibleSpaceIds, visitSpace]);
  const setAllGroups = (open:boolean) => {
    window.dispatchEvent(new CustomEvent("tabbit-set-all-groups", { detail:{ spaceId:selectedSpace, expanded:open } }));
    setMenuOpen(false);
  };
  const changeMode = (nextMode:Mode) => { setMode(nextMode); setMenuOpen(false); };

  const spaceContext = useMemo(() => ({
    plan, selectedSpace, selectSpace:visitSpace, visibleSpaceIds, spaces:spaceAppearances,
    switchPlan(next: string) {
      if (next === plan) return;
      if (childId !== null) return requestSpace({type:'exit'});
      if (next === '1') void closeSpaceWindows();
      setPlan(next);
      localStorage.setItem(planKey, next);
    },
    startAgentTask(count: number) {
      if (plan === '2') {
        if (childId !== null) return requestSpace({type:'tasks', count});
        if (hubId < 0) return;
        const offset = spaceAppearances[hubId].taskCount ?? 0;
        const first = appendAgentGroups(hubId, offset, count, agentTitles);
        setActiveTabs(current => ({ ...current, [hubId]:first }));
        setSpaceAppearances(current => current.map((space, id) => id === hubId
          ? { ...space, agentRunning:true, taskCount:offset + count } : space));
        visitSpace(hubId);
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
  }), [plan, hubId, selectedSpace, visibleSpaceIds, spaceAppearances, addSpaces, visitSpace]);

  // Only the main window allocates IDs and appends tasks. Child windows own
  // their local tab selection and report it for the next time they open.
  useLayoutEffect(() => {
    if (childId === null && plan === '2') {
      shareSpaces({spaces:spaceAppearances, visible:visibleSpaceIds, mode, activeTabs});
    }
  }, [plan, spaceAppearances, visibleSpaceIds, mode, activeTabs]);

  useLayoutEffect(() => {
    if (plan !== '2') return;
    return listenForSpaces(state => {
      if (childId === null) return;
      state.spaces.forEach((_, id) => { SPACE_TABS[id] ??= emptySpaceTabs(); });
      const offset = spaceAppearances[childId].taskCount ?? 0;
      const count = (state.spaces[childId]?.taskCount ?? 0) - offset;
      if (count > 0) setActiveTab(appendAgentGroups(childId, offset, count, agentTitles));
      setSpaceAppearances(state.spaces);
      setRemoteIds(state.visible);
    }, request => {
      if (childId !== null) return;
      switch (request.type) {
        case 'tasks': spaceContext.startAgentTask(request.count); break;
        case 'select': if (visibleSpaceIds.includes(request.id)) visitSpace(request.id); break;
        case 'create': confirmCreate(request.name, request.theme, request.icon); break;
        case 'exit':
          void focusSpace(selectedSpace, selectedSpace);
          spaceContext.switchPlan('1');
          break;
        case 'edit':
          if (!spaceAppearances[request.id]?.agentHub) setSpaceAppearances(current => current.map((space, id) =>
            id === request.id ? {...space, name:request.appearance.name, icon:request.appearance.icon} : space));
          break;
        case 'delete':
          if (request.id === selectedSpace || spaceAppearances[request.id]?.agentHub) break;
          setDeletedSpaces(current => new Set(current).add(request.id));
          void closeSpaceWindows(request.id);
          break;
        case 'layout':
          if (spaceAppearances[request.id]?.taskCount !== request.taskCount) break;
          spaceTabLayouts.set(request.id, request.layout);
          setActiveTabs(current => current[request.id] === request.active ? current : {...current, [request.id]:request.active});
          break;
      }
    });
  });

  useEffect(() => {
    if (childId === null) return;
    const report = () => {
      const layout = spaceTabLayouts.get(selectedSpace);
      if (layout) requestSpace({type:'layout', id:selectedSpace, active:activeTab, layout, taskCount:spaceAppearances[selectedSpace].taskCount});
    };
    report();
    window.addEventListener('pagehide', report);
    window.addEventListener('tabbit-layout-change', report);
    return () => {
      window.removeEventListener('pagehide', report);
      window.removeEventListener('tabbit-layout-change', report);
    };
  }, [activeTab, selectedSpace, spaceAppearances[selectedSpace].taskCount]);

  // Both layouts keep the same persistent page hosts; only the browser chrome differs.
  const seedGroup = SPACE_TABS[selectedSpace].groups[activeTab];
  const savedGroup = mode === 'vertical' ? spaceTabLayouts.get(selectedSpace)?.groups[activeTab] : undefined;
  const content = <RightPanelContext.Provider value={rightPanel}><WindowWallpaperContext.Provider value={setWindowWallpaper}><BrowserContent isNewTab={isNewTab} chat={<ChatSidebar covered={overviewOpen} open={chatOpen} onClose={toggleChat}/>}>
    {website ? <WebPage page={website} covered={overviewOpen}/> : isTabGroup(activeTab) ? (
      <section className="group-page">
        <h1><span className="collapsed-group-dot" style={{ background:savedGroup?.color ?? seedGroup?.color }}/>{savedGroup?.label ?? seedGroup?.label}</h1>
      </section>
    ) : activeTab === BOOKMARKS_TAB_ID ? <InternalBookmarksPage/> : isAgentTab(activeTab) ? (
      <AgentPage index={agentTabPage(activeTab, spaceAppearances[selectedSpace].agentPage)}/>
    ) : <section className="website-demo-page"/>}
  </BrowserContent></WindowWallpaperContext.Provider></RightPanelContext.Provider>;

  const verticalControls = <div className="vertical-topbar-controls" data-tauri-drag-region>
    <button className="vertical-mode-toggle" aria-label={verticalCollapsed ? '展开垂直标签栏' : '收起垂直标签栏'} aria-expanded={!verticalCollapsed} onClick={() => { beginBrowserLayoutChange(); setVerticalCollapsed(value => !value); }}>
      <VerticalToggleIcon/>
    </button>
    {childId === null ? (
      <button className="vertical-space-entry" aria-label="空间菜单" aria-expanded={menuOpen}
        onClick={event => { event.stopPropagation(); showSpaceMenu(); }}>
        <OrganizeTabsMark/>
      </button>
    ) : (
      <SpaceContainer selectedSpace={selectedSpace} expanded={menuOpen}
        onClick={event => { event.stopPropagation(); showSpaceMenu(); }}/>
    )}
  </div>;

  return (
    <SpaceContext.Provider value={spaceContext}>
      <main className={`glass-surface mode-${mode} ${isNewTab ? 'has-new-tab' : ''} ${verticalCollapsed ? 'vertical-collapsed' : ''}`} data-tauri-drag-region onClick={() => setMenuOpen(false)}>
        <WindowBackground {...windowWallpaper}/>
        <div className="browser-window" data-tauri-drag-region>
          {mode === 'horizontal' ? (
            <>
              <HorizontalTabs key={plan} taskCount={spaceAppearances[selectedSpace].taskCount} menuOpen={menuOpen} spaceId={selectedSpace} onSpace={showSpaceMenu} selectedTab={activeTab} setSelectedTab={setActiveTab}/>
              <div className="horizontal-browser" data-tauri-drag-region>
                <WindowToolbar chatOpen={chatOpen} onChat={toggleChat} isNewTab={isNewTab} tabId={activeTab}/>
                {content}
              </div>
            </>
          ) : (
            <>
              <VerticalSpaceSwipe key={plan}
                onOverview={openOverview}
                renderPreview={id => <VerticalTabPreview spaceId={id} activeTab={activeTabs[id] ?? initialSpaceTab(id)}/>}
                spaces={spaceAppearances} spaceId={selectedSpace} spaceIds={visibleSpaceIds} onSelect={visitSpace} collapsed={verticalCollapsed}
              >
                <div className="vertical-sidebar-stack" data-tauri-drag-region>
                  {mountedSpaceIds.map(id => (
                    <div key={id} className="vertical-space-sidebar-layer" data-tauri-drag-region hidden={id !== selectedSpace} inert={id !== selectedSpace}>
                      <VerticalSidebar key={spaceAppearances[id].taskCount} spaceId={id} activeTab={activeTabs[id] ?? initialSpaceTab(id)} onTab={setVerticalActiveTab} collapsed={id === selectedSpace && verticalCollapsed} active={id === selectedSpace}/>
                    </div>
                  ))}
                </div>
              </VerticalSpaceSwipe>
              <VerticalSidebarResizeHandle collapsed={verticalCollapsed}/>
              <div className="vertical-workarea" data-tauri-drag-region>
                <div className="vertical-pane" data-tauri-drag-region>
                  <div className="vertical-topbar" data-tauri-drag-region>
                    <WindowToolbar chatOpen={chatOpen} onChat={toggleChat} isNewTab={isNewTab} tabId={activeTab} showBookmarks={false} leading={verticalControls}/>
                  </div>
                  <div className="vertical-browser-container" data-tauri-drag-region>
                    <div className="vertical-browser" data-tauri-drag-region>
                      <BookmarksRow/>
                      {content}
                    </div>
                  </div>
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
          <GlassControls key={mode + ":" + storageId(plan, selectedSpace)} spaceId={storageId(plan, selectedSpace)} spaceName={spaceAppearances[selectedSpace].name}/>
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
