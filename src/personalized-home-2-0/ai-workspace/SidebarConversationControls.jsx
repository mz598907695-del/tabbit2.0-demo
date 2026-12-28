import { useNativeContextMenu } from '../useNativeContextMenu';
import { ActionPopover } from '../../browser/BrowserMenus';
import { ArrowUpRight } from 'lucide-react';
import { openBookmarkTab } from './bookmarks/open-bookmarks';
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NativeSheet } from '../StandardDialog';
import { HistoryActionDialog as WebHistory } from '../HistoryDialog';
import '../../DeleteSpaceDialog.css';
import '../../EditSpaceDialog.css';
import { BatchListChecks, ChevronRight, Ellipsis, Plus } from '../icons';
import '../context-menu.css';
import '../../styles/dropdown.css';
import './workspace-checkbox.css';
import SidebarAnimatedIcon from './SidebarAnimatedIcon';
import ComposerModeIcon from '../ComposerModeIcon';
import SegmentedControl from './SegmentedControl';

const sourceOptions = [
  {value:'local', label:'本地', Icon:props=><ComposerModeIcon name="laptop" {...props}/>},
  {value:'cloud', label:'云端', Icon:props=><ComposerModeIcon name="cloud" {...props}/>}
];

export function HistorySourceTabs({ editing, onBatchEdit, hasChats, source, onSourceChange, controlsId, search, onSearchChange }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const triggerRef = useRef(null);
  const searchId = useId();
  function closeSearch() { setSearchOpen(false); onSearchChange(''); requestAnimationFrame(() => triggerRef.current?.focus()); }
  return <div className="aiwc-source-switch" data-search-open={searchOpen || undefined}>
    {!searchOpen && <SegmentedControl className="aiwc-source-tabs" label="最近对话来源" value={source} controlsId={controlsId} onChange={onSourceChange} options={sourceOptions}/>}
    <SidebarTooltipButton label={editing?'取消':'批量编辑'} className="aiwc-small-icon aiwc-batch-trigger" data-history-actions aria-label={editing?'取消批量编辑':'批量编辑会话'} aria-pressed={editing} disabled={!editing&&!hasChats} onClick={onBatchEdit}><BatchListChecks size={14}/></SidebarTooltipButton>
    {searchOpen
      ? <HistorySearch id={searchId} source={source} value={search} onChange={onSearchChange} onClose={closeSearch}/>
      : <button ref={triggerRef} type="button" className="aiwc-small-icon aiwc-search-trigger" aria-label="搜索会话" title="搜索会话" aria-expanded="false" aria-controls={searchId} onClick={() => setSearchOpen(true)}><ComposerModeIcon name="search" size={14}/></button>}
  </div>;
}

function SidebarTooltipButton({ label, children, disabled, ...props }) {
  const id = useId();
  const buttonRef = useRef(null);
  const timerRef = useRef(null);
  const [tooltip, setTooltip] = useState(null);
  function hideTooltip() {
    window.clearTimeout(timerRef.current);
    setTooltip(null);
  }
  function showTooltip(delay = 400) {
    if (disabled) return;
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      setTooltip({ x:Math.max(48, Math.min(innerWidth - 48, rect.left + rect.width / 2)), y:rect.top - 6 });
    }, delay);
  }
  useEffect(() => () => window.clearTimeout(timerRef.current), []);
  return <>
    <button {...props} ref={buttonRef} type="button" disabled={disabled} aria-describedby={tooltip ? id : undefined} onPointerEnter={() => showTooltip()} onPointerLeave={hideTooltip} onPointerCancel={hideTooltip} onPointerDown={hideTooltip} onFocus={event => { if (event.currentTarget.matches(':focus-visible')) showTooltip(0); }} onBlur={hideTooltip}>{children}</button>
    {tooltip && createPortal(<span id={id} role="tooltip" className="space-tooltip" style={{ left:tooltip.x, top:tooltip.y }}>{label}</span>, document.body)}
  </>;
}

function HistorySearch({ id, source, value, onChange, onClose }) {
  const inputRef = useRef(null);
  useLayoutEffect(() => { inputRef.current?.focus(); }, []);
  return <div id={id} className="aiwc-history-search" role="search" aria-label="搜索侧栏会话">
    <ComposerModeIcon name="search" size={14}/>
    <input ref={inputRef} type="search" aria-label="搜索会话" placeholder={source==='local'?'搜索本地任务':'搜索对话'} value={value} autoComplete="off" spellCheck={false} onChange={event => onChange(event.target.value)} onKeyDown={event => {
      if (event.key === 'Escape' && !event.nativeEvent.isComposing) { event.preventDefault(); event.stopPropagation(); onClose(); }
    }}/>
    <button type="button" className="aiwc-small-icon" aria-label={value ? '清空会话搜索' : '关闭会话搜索'} onClick={() => { if (value) { onChange(''); inputRef.current?.focus(); } else onClose(); }}><ComposerModeIcon name="close" size={14}/></button>
  </div>;
}

export function HistoryGroup({ currentSource, title, records, onNavigate, activeConversationId, editing, selectedIds, onSelect, onMenu, menuId, onNewChat, source, panelId, searching = false }) {
  const [expanded, setExpanded] = useState(true);
  const generatedListId = useId();
  const listId = panelId || generatedListId;
  const isExpanded = editing || searching || expanded;
  return <section className="aiwc-history-group" data-source={source} aria-label={title}>
    <div className="aiwc-group-header">
      <button type="button" className="aiwc-group-heading" aria-expanded={isExpanded} aria-controls={listId} disabled={editing || searching} onClick={() => setExpanded(value => !value)}>
        <span>{title}</span><ChevronRight className="aiwc-group-chevron" size={14} strokeWidth={1.8} aria-hidden="true"/>
      </button>
      {onNewChat && <SidebarTooltipButton label="新建对话" className="aiwc-small-icon" aria-label="新建对话" onClick={onNewChat}><Plus size={14} aria-hidden="true"/></SidebarTooltipButton>}

    </div>
    <div className="aiwc-history-collapse" data-expanded={isExpanded} inert={!isExpanded} aria-hidden={!isExpanded || undefined}>
    <div id={listId} className="aiwc-history-list" role={source ? 'tabpanel' : undefined} aria-label={source ? `${source === 'cloud' ? '云端' : '本地'}最近对话` : undefined}>
      {records.length ? records.map(record => <div className="aiwc-history-row" key={record.id} data-chat-id={record.id} data-current={record.id === activeConversationId || undefined} data-selected={editing && selectedIds.has(record.id) || undefined}>
        {editing ? <label className="aiwc-history-selection">
          <input className="aiw-checkbox" type="checkbox" disabled={record.type !== currentSource} checked={selectedIds.has(record.id)} onChange={() => onSelect(record.id)} aria-label={`选择 ${record.title}`}/>
          <span title={record.title}>{record.title}</span>
        </label> : <>
          <button type="button" className="aiwc-history-item" title={record.title} aria-current={record.id === activeConversationId ? 'page' : undefined} onClick={() => onNavigate('chats', `detail:${record.id}`)}>{record.title}</button>
          <button type="button" className="aiwc-small-icon aiwc-row-more" aria-label={`${record.title}的更多操作`} title="更多操作" aria-haspopup="menu" aria-expanded={menuId === record.id} onClick={event => onMenu(event.currentTarget, record)}><Ellipsis size={14}/></button>
        </>}
      </div>) : <p className="aiwc-empty" role="status">{searching ? '未找到匹配的会话' : title === '置顶' ? '暂无置顶对话' : `暂无${source === 'cloud' ? '云端' : '本地'}对话`}</p>}
    </div>
    </div>
  </section>;
}

// A top-layer popover escapes the scroll container without changing row geometry.
export function HistoryMenu(props) {
  const native = useNativeContextMenu(props.point, () => props.items.map(item => ({
    label:item.label, symbol:'pin.slash', action:item.onClick,
  })), props.onClose);
  if (native) return null;
  const menu = <WebHistoryMenu {...props}/>;
  if (props.placement !== 'bottom' || !props.autoFocus) return menu;
  return <ActionPopover {...props} onClose={() => props.onClose(false)}>{menu}</ActionPopover>;
}

function WebHistoryMenu({ anchor, point, label, items, onClose, placement = 'bottom', autoFocus = true, onPointerEnter, onPointerLeave }) {
  const menuRef = useRef(null);
  const iconSize = 16;
  const [hoveredItem, setHoveredItem] = useState(null);
  const [focusedItem, setFocusedItem] = useState(null);
  useLayoutEffect(() => {
    const node = menuRef.current;
    node.showPopover();
    const rect = anchor.getBoundingClientRect();
    const bounds = node.getBoundingClientRect();
    const preferredLeft = placement === 'point' ? point.x + 4 : placement === 'right' ? rect.right + 4 : rect.left;
    const fallbackLeft = placement === 'point' ? point.x - bounds.width - 4 : placement === 'right' ? rect.left - bounds.width - 4 : rect.right - bounds.width;
    const left = preferredLeft + bounds.width <= innerWidth - 8 ? preferredLeft : fallbackLeft;
    node.style.left = `${Math.max(8, Math.min(left, innerWidth - bounds.width - 8))}px`;
    const firstItem = node.querySelector('[role="menuitem"]');
    const firstRowOffset = firstItem ? firstItem.getBoundingClientRect().top - bounds.top : 0;
    node.style.top = `${Math.max(8, Math.min((placement === 'point' ? point.y + 4 : placement === 'right' ? rect.top - firstRowOffset : rect.bottom + 4), innerHeight - bounds.height - 8))}px`;
    if (autoFocus) node.querySelector('[role="menuitem"]:not(:disabled)')?.focus({ preventScroll: true });
    const outside = event => { if (!node.contains(event.target) && !anchor.contains(event.target)) onClose(false); };
    const scroll = event => { if (!node.contains(event.target)) onClose(false); };
    const dismiss = () => onClose(false);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', dismiss);
    window.addEventListener('blur', dismiss);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('blur', dismiss);
      if (node.matches(':popover-open')) node.hidePopover();
    };
  }, [anchor, point, onClose, placement, autoFocus]);
  return <div ref={menuRef} popover="manual" className="aiwc-history-menu dropdown-panel aiwc-navigation-menu" data-placement={placement} onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave} role="menu" aria-label={label} onKeyDown={event => {
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); onClose(true); }
    else if (event.key === 'Tab') { event.preventDefault(); onClose(true); }
    else if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const buttons = [...event.currentTarget.querySelectorAll('[role="menuitem"]:not(:disabled)')];
      const index = buttons.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : buttons.length - 1)) % buttons.length;
      buttons[next]?.focus();
    }
  }}>
    {items.map(({ label: text, Icon, iconName, animatedKind, danger, disabled, href, onClick, trailingAction, secondaryAction }, index) => {
      const Tag = href ? 'a' : 'button';
      const item = <Tag {...(href ? { href, target: '_blank', rel: 'noopener noreferrer' } : { type: 'button', disabled })} role="menuitem" className={danger ? 'danger' : undefined} onClick={onClick} onPointerEnter={event => { if (event.pointerType !== 'touch') setHoveredItem(text); }} onPointerLeave={() => setHoveredItem(null)} onPointerCancel={() => setHoveredItem(null)} onFocus={event => setFocusedItem(event.currentTarget.matches(':focus-visible') ? text : null)} onBlur={() => setFocusedItem(null)}><span className="dropdown-item-content">{animatedKind ? <SidebarAnimatedIcon kind={animatedKind} size={iconSize} active={hoveredItem === text || focusedItem === text}/> : iconName ? <span className={`iconfont icon-${iconName}`} aria-hidden="true"/> : Icon && <Icon size={iconSize}/>}<span>{text}</span></span></Tag>;
      return <Fragment key={text}>
        {danger && index > 0 && <div className="dropdown-divider-container" role="separator"><div className="dropdown-divider"/></div>}
        {trailingAction ? <div className="aiwc-menu-action-row" role="none">{item}{secondaryAction && <button type="button" onClick={openBookmarkTab} className="aiwc-menu-jump" role="menuitem" aria-label={secondaryAction.label} title={secondaryAction.label}><ArrowUpRight size={14} aria-hidden="true"/></button>}<button type="button" role="menuitem" className="aiwc-menu-pin" aria-label={trailingAction.label} title={trailingAction.title} data-pinned={trailingAction.active || undefined} onClick={trailingAction.onClick}><span className={`iconfont icon-${trailingAction.iconName}`} aria-hidden="true"/></button></div> : item}
      </Fragment>;
    })}
  </div>;
}

export function HistoryActionDialog({ action, onClose, onConfirm }) {
  const request = {kind:'history', type:action.type, title:action.record.title};
  return <NativeSheet request={request} onClose={onClose} onSubmit={onConfirm}>
    <WebHistory action={action} onClose={onClose} onConfirm={onConfirm}/>
  </NativeSheet>;
}
