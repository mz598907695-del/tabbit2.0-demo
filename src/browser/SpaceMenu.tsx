import './space-menu.css';
import './space-activity.css';
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import DropdownPanel from '../DropdownPanel';
import SpaceIcon from '../SpaceIcon';
import verticalTabsIcon from '../assets/vertical-tabs.svg';
import collapseTabsIcon from '../assets/collapse-tabs.svg';
import expandTabsIcon from '../assets/expand-tabs.svg';
import { SpaceContext } from './SpaceContext';
import { spaceTooltipCenter } from './spaceTooltip';
import { IconFont, OrganizeTabsMark, SpaceOverviewIcon, TokenIcon } from './BrowserIcons';
import type { Mode } from './types';

export function SpaceContainer({ selectedSpace, expanded, onClick }: { selectedSpace: number; expanded?: boolean; onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void }) {
  const { spaces, visibleSpaceIds } = useContext(SpaceContext);
  const singleSpace = visibleSpaceIds.length === 1;
  const space = spaces[selectedSpace];
  // Overview thumbnails have no click handler and should not all show the same activity.
  const running = onClick && visibleSpaceIds.some(id => id !== selectedSpace && spaces[id].agentRunning);
  const showLight = running && !expanded;
  const previousSpace = useRef(selectedSpace);
  const contentRef = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const previous = previousSpace.current;
    previousSpace.current = selectedSpace;
    const content = contentRef.current;
    if (!content || previous === selectedSpace || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const direction = selectedSpace > previous ? 1 : -1;
    const styles = getComputedStyle(content);
    const animation = content.animate([
      { transform: `translateX(${direction * 12}px)`, opacity: 0 },
      { transform: "translateX(0)", opacity: 1 }
    ], { duration: parseFloat(styles.getPropertyValue("--space-switch-duration")) || 400, easing: styles.getPropertyValue("--motion-easing-standard").trim() || "ease-out" });
    return () => animation.cancel();
  }, [selectedSpace, singleSpace]);
  return <button className={`space-container ${singleSpace ? "single-space" : ""} ${showLight ? "space-task-light" : ""}`} data-agent-running={running || undefined}
    aria-expanded={expanded} aria-label={singleSpace ? "空间菜单" : undefined} aria-description={running ? "Agent 任务执行中" : undefined} onClick={onClick}>
    {singleSpace ? <OrganizeTabsMark className="space-icon"/> : <span className="space-content-clip"><span className="space-content" ref={contentRef}>
      <SpaceIcon className="space-icon" space={space}/>
      <span>{space.name}</span>
    </span></span>}
  </button>;
}

export default function SpaceMenu({ hasGroups, mode, onMode, onClose, setAll, onDelete, onEdit, onCreate, onOverview }: { hasGroups: boolean; mode: Mode; onMode: (mode: Mode) => void; onClose: () => void; setAll: (open: boolean) => void; onDelete: () => void; onEdit: () => void; onCreate: () => void; onOverview: () => void }) {
  const { plan, selectedSpace, selectSpace, visibleSpaceIds, spaces } = useContext(SpaceContext);
  const [tip, setTip] = useState<{ index: number; button: HTMLButtonElement } | null>(null);
  const tipSlot = tip ? visibleSpaceIds.indexOf(tip.index) : -1;
  const tipRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const tooltip = tipRef.current;
    if (!tip || !tooltip) return;
    const rect = tip.button.getBoundingClientRect();
    tooltip.style.left = `${spaceTooltipCenter(tip.button, tooltip)}px`;
    const height = tooltip.getBoundingClientRect().height;
    tooltip.style.top = `${rect.top >= height + 12 ? rect.top - 8 : rect.bottom + 8 + height}px`;
  }, [tip]);
  const tipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTip = () => {
    if (tipTimer.current !== null) clearTimeout(tipTimer.current);
    tipTimer.current = null;
    setTip(null);
  };
  useEffect(() => () => { if (tipTimer.current !== null) clearTimeout(tipTimer.current); }, []);
  const showTip = (element: HTMLButtonElement, index: number) => {
    hideTip();
    tipTimer.current = setTimeout(() => {
      tipTimer.current = null;
      if (element.isConnected) setTip({ index, button: element });
    }, 400);
  };
  return <DropdownPanel className="space-menu" label="空间菜单" onClose={onClose}>
    <div className="space-icon-grid">
      {visibleSpaceIds.map((index, slot) => {
        const space = spaces[index];
        return <button key={index} className={`${index === selectedSpace ? "selected" : ""} ${space.agentRunning ? "space-task-light" : ""}`}
          data-agent-running={space.agentRunning || undefined} aria-label={space.name}
          aria-keyshortcuts={slot < 9 ? `Alt+${slot + 1}` : undefined}
          aria-description={space.agentRunning ? "Agent 任务执行中" : undefined} aria-pressed={index === selectedSpace}
          onClick={() => { selectSpace(index); hideTip(); onClose(); }}
          aria-describedby={tip?.index === index ? "space-tooltip" : undefined}
          onMouseEnter={event => showTip(event.currentTarget, index)} onMouseLeave={hideTip}
          onFocus={event => showTip(event.currentTarget, index)} onBlur={hideTip}>
          <SpaceIcon space={space}/>
        </button>;
      })}
      <button className="space-add" aria-label="添加空间" onClick={onCreate}><IconFont name="jiahao"/></button>
    </div>
    {tip && tipSlot >= 0 && createPortal(<div ref={tipRef} id="space-tooltip" role="tooltip" className="space-tooltip space-title-tooltip">
      <span>{spaces[tip.index].name}</span>
      {tipSlot < 9 && <span className="space-tooltip-keys" aria-hidden="true"><kbd>⌥</kbd><kbd>{tipSlot + 1}</kbd></span>}
    </div>, document.body)}
    {plan !== "2" && <button onClick={onOverview} aria-keyshortcuts="Alt+S" aria-haspopup="dialog">
      <span className="dropdown-item-content"><SpaceOverviewIcon size={16}/><span>空间总览</span></span>
      <span className="dropdown-shortcut" aria-hidden="true"><kbd>⌥</kbd><kbd>S</kbd></span>
    </button>}
    <div className="dropdown-divider-container"><div className="dropdown-divider"/></div>
    <button><span className="dropdown-item-content"><OrganizeTabsMark/><span>智能标签整理</span></span></button>
    <button onClick={() => { onMode(mode === "horizontal" ? "vertical" : "horizontal"); onClose(); }}><span className="dropdown-item-content"><TokenIcon src={verticalTabsIcon}/><span>切换为{mode === "horizontal" ? "垂直" : "水平"}标签栏</span></span></button>
    <button><span className="dropdown-item-content"><IconFont name="sort"/><span>标签页排序</span></span><span className="dropdown-item-trailing"><IconFont name="jiantou-v-xiangyou" className="menu-end"/></span></button>
    {hasGroups && <>
      <button onClick={() => setAll(false)}><span className="dropdown-item-content"><TokenIcon src={collapseTabsIcon}/><span>收起所有标签组</span></span></button>
      <button onClick={() => setAll(true)}><span className="dropdown-item-content"><TokenIcon src={expandTabsIcon}/><span>展开所有标签组</span></span></button>
    </>}
    <div className="dropdown-divider-container"><div className="dropdown-divider"/></div>
    <button><span className="dropdown-item-content"><IconFont name="new-window"/><span>新建独立窗口</span></span><span className="dropdown-shortcut"><kbd>⌘</kbd><kbd>N</kbd></span></button>
    <button><span className="dropdown-item-content"><IconFont name="incognito"/><span>新建无痕窗口</span></span><span className="dropdown-shortcut"><kbd>⇧</kbd><kbd>⌘</kbd><kbd>N</kbd></span></button>
    <div className="dropdown-divider-container"><div className="dropdown-divider"/></div>
    {!spaces[selectedSpace].agentHub && <button onClick={onEdit}><span className="dropdown-item-content"><IconFont name="edit"/><span>编辑空间</span></span></button>}
    <button><span className="dropdown-item-content"><IconFont name="shezhi_chilun"/><span>空间管理</span></span></button>
    {!spaces[selectedSpace].agentHub && visibleSpaceIds.length > 1 && <button className="danger" onClick={onDelete}><span className="dropdown-item-content"><IconFont name="trash"/><span>删除当前空间</span></span></button>}
  </DropdownPanel>;
}
