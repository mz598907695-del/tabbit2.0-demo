import { useRef } from 'react';

export default function BookmarkColumnResize({ list = false }) {
  const drag = useRef(null);
  function resize(handle, width) {
    const column = handle.parentElement;
    if (!list) {
      column.style.flexBasis = width == null ? '' : Math.min(600, Math.max(200, width)) + 'px';
      return;
    }
    const grid = handle.closest('[role=grid]');
    const total = column.offsetWidth + column.nextElementSibling.offsetWidth;
    const name = Math.min(total - 140, Math.max(140, width));
    grid.style.setProperty('--bookmark-name-width', width == null ? '' : name + 'fr');
    grid.style.setProperty('--bookmark-address-width', width == null ? '' : (total - name) + 'fr');
  }
  return <span className="bkm-column-resize" tabIndex={0} role="separator" aria-orientation="vertical"
    aria-label={list ? '调整名称列宽' : '调整分栏宽度'}
    onPointerDown={event => {
      if (event.button !== 0) return;
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = event.currentTarget.parentElement.offsetWidth - event.clientX;
    }}
    onPointerMove={event => {
      if (drag.current != null) resize(event.currentTarget, drag.current + event.clientX);
    }}
    onLostPointerCapture={() => { drag.current = null; }}
    onDoubleClick={event => resize(event.currentTarget, null)}
    onKeyDown={event => {
      if (!['ArrowLeft', 'ArrowRight', 'Enter'].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      resize(event.currentTarget, event.key === 'Enter' ? null : event.currentTarget.parentElement.offsetWidth + (event.key === 'ArrowLeft' ? -16 : 16));
    }}/>
}
