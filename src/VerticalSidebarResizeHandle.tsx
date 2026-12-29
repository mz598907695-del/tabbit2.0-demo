import { useLayoutEffect, useRef, useState } from 'react';
import { setNativeCursor } from './nativeCursor';

const STORAGE_KEY = 'tabbit-vertical-sidebar-width';
const MIN_WIDTH = 200;
export default function VerticalSidebarResizeHandle({ collapsed }: { collapsed:boolean }) {
  const handle = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointerId:number; x:number; width:number } | null>(null);
  const preferred = useRef(MIN_WIDTH);
  const [width, setWidth] = useState(MIN_WIDTH);
  const [maximum, setMaximum] = useState(420);
  function apply(value:number) {
    const shell = handle.current?.parentElement;
    if (!shell) return MIN_WIDTH;
    const panel = shell.querySelector<HTMLElement>('.vertical-workarea > .browser-theme-panel-host');
    const panelOpen = panel?.dataset.open === 'true' && panel.getClientRects().length > 0;
    // Overview sizes the live space independently of the global Chat column.
    const max = Math.max(MIN_WIDTH, Math.min(420, shell.parentElement!.clientWidth - (panelOpen ? 740 : 480)));
    const next = Math.max(MIN_WIDTH, Math.min(max, value));
    if (shell.style.getPropertyValue('--vertical-sidebar-width') !== `${next}px`) shell.style.setProperty('--vertical-sidebar-width', `${next}px`);
    setMaximum(max); setWidth(next);
    return next;
  }
  function save(value:number) {
    preferred.current = value;
    try { localStorage.setItem(STORAGE_KEY, String(value)); } catch { /* Keep the session value. */ }
  }
  useLayoutEffect(() => {
    const shell = handle.current!.parentElement!;
    try {
      const defaultKey = STORAGE_KEY + '-default';
      if (localStorage.getItem(defaultKey) !== String(MIN_WIDTH)) {
        localStorage.setItem(STORAGE_KEY, String(MIN_WIDTH));
        localStorage.setItem(defaultKey, String(MIN_WIDTH));
      }
      const value = Number(localStorage.getItem(STORAGE_KEY));
      if (value >= MIN_WIDTH && value <= 420) preferred.current = value;
    } catch { /* Default width. */ }
    const update = () => { if (!drag.current) apply(preferred.current); };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(shell);
    // The pane also resizes when the customisation column opens or closes.
    const pane = shell.querySelector('.vertical-pane');
    if (pane) observer.observe(pane);
    return () => { observer.disconnect(); shell.classList.remove('is-vertical-resizing'); setNativeCursor('default'); };
  }, []);
  function finish(cancel = false) {
    const start = drag.current;
    if (!start) return;
    drag.current = null;
    if (cancel) apply(start.width); else save(width);
    handle.current?.parentElement?.classList.remove('is-vertical-resizing');
    if (handle.current?.hasPointerCapture(start.pointerId)) handle.current.releasePointerCapture(start.pointerId);
    setNativeCursor(handle.current?.matches(':hover') ? 'colResize' : 'default');
  }
  return <div ref={handle} className="vertical-sidebar-resizer" role="separator" aria-label="调整垂直标签栏宽度" aria-orientation="vertical" aria-valuemin={MIN_WIDTH} aria-valuemax={maximum} aria-valuenow={width} aria-hidden={collapsed || undefined} inert={collapsed} tabIndex={collapsed ? -1 : 0}
    onPointerEnter={() => { if (!collapsed) setNativeCursor('colResize'); }}
    onPointerLeave={() => { if (!drag.current) setNativeCursor('default'); }}
    onPointerDown={event => {
      if (event.button !== 0 || collapsed) return;
      event.preventDefault(); event.stopPropagation();
      drag.current = { pointerId:event.pointerId, x:event.clientX, width };
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.parentElement?.classList.add('is-vertical-resizing');
      setNativeCursor('colResize');
    }}
    onPointerMove={event => { if (drag.current) apply(drag.current.width + event.clientX - drag.current.x); }}
    onPointerUp={() => finish()} onPointerCancel={() => finish(true)} onLostPointerCapture={() => finish(true)}
    onDoubleClick={() => save(apply(MIN_WIDTH))}
    onKeyDown={event => {
      if (event.key === 'Escape') { finish(true); return; }
      if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault(); save(apply(width + (event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 32 : 8)));
    }}/>
}
