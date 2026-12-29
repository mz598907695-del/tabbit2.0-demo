import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { Plus, SquarePen, Trash2, Undo2 } from 'lucide-react';

const buttons = {
  create: { label:'新建空间', symbol:'plus', icon:Plus },
  edit: { label:'编辑当前空间', symbol:'square.and.pencil', icon:SquarePen },
  clean: { label:'清理其他空间', symbol:'trash', icon:Trash2 },
  undo: { label:'撤销清理', symbol:'arrow.uturn.backward', icon:Undo2 },
  exit: { label:'退出', symbol:'', icon:null },
};
export type OverviewAction = keyof typeof buttons;
export type ToolbarPoint = { x:number; y:number };
type Props = { canEdit:boolean; canClean:boolean; undoCount:number; onAction:(action:OverviewAction, target:ToolbarPoint)=>void };

export default function OverviewToolbar({canEdit, canClean, undoCount, onAction}:Props) {
  const [native, setNative] = useState(() => isTauri() && navigator.platform.startsWith('Mac'));
  const bar = useRef<HTMLDivElement>(null);
  const handler = useRef(onAction);
  handler.current = onAction;
  const items = useMemo(() => {
    const actions:OverviewAction[] = ['create'];
    if (canEdit) actions.push('edit');
    if (canClean || !undoCount) actions.push('clean');
    if (undoCount) actions.push('undo');
    actions.push('exit');
    return actions.map(action => ({
      action, symbol:buttons[action].symbol,
      label:action === 'undo' ? `撤销清理 (${undoCount})` : buttons[action].label,
      disabled:action === 'clean' && !canClean,
    }));
  }, [canEdit, canClean, undoCount]);

  useLayoutEffect(() => {
    if (!native) return;
    const activate = (event:Event) => {
      const {action, x, y} = (event as CustomEvent<ToolbarPoint & {action:OverviewAction}>).detail;
      handler.current(action, {x:x * innerWidth, y:y * innerHeight});
    };
    const hide = () => { void invoke('overview_toolbar', {items:null}).catch(()=>{}); };
    window.addEventListener('tabbit-overview-action', activate);
    window.addEventListener('pagehide', hide);
    return () => {
      window.removeEventListener('tabbit-overview-action', activate);
      window.removeEventListener('pagehide', hide);
      hide();
    };
  }, [native]);

  useLayoutEffect(() => {
    if (!native) return;
    // AppKit uses the same vertical bounds as the web toolbar and Chat.
    const frame = requestAnimationFrame(() => {
      const {top, height} = bar.current!.getBoundingClientRect();
      void invoke('overview_toolbar', {items, layout:[top, height, innerWidth]}).catch(() => setNative(false));
    });
    return () => cancelAnimationFrame(frame);
  }, [native, items]);

  const renderButton = ({action, label, disabled}:typeof items[number]) => {
    const Icon = buttons[action].icon;
    return <button key={action} type="button" disabled={disabled} data-action={action}
      aria-keyshortcuts={action === 'exit' ? 'Escape' : undefined}
      onClick={event=>{
        const rect = event.currentTarget.getBoundingClientRect();
        onAction(action, {x:rect.left + rect.width / 2, y:rect.top + rect.height / 2});
      }}>
      {Icon ? <Icon/> : <kbd>Esc</kbd>}{label}
    </button>;
  };
  return <div ref={bar} className="overview-bar overview-toolbar" role="group" aria-label="空间操作"
    style={native ? {visibility:'hidden'} : undefined}>
    {!native && items.map(renderButton)}
  </div>;
}
