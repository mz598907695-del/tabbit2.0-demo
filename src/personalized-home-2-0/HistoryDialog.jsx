import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getHomeRoot } from './home-host';
import warningIcon from '../assets/delete-space-warning.webp';
import '../DeleteSpaceDialog.css';
import '../EditSpaceDialog.css';

export function HistoryActionDialog({ action, onClose, onConfirm }) {
  const dialogRef = useRef(null);
  const [title, setTitle] = useState(action.record.title);
  const titleId = useId();
  const deleting = action.type === 'delete';
  useLayoutEffect(() => {
    const node = dialogRef.current;
    node.showModal();
    node.focus({ preventScroll:true });
    return () => node.close();
  }, [deleting]);
  const descriptionId = `${titleId}-description`;
  return createPortal(<dialog ref={dialogRef} tabIndex={-1} autoFocus className={`delete-space-dialog${deleting ? '' : ' edit-space-dialog'} aiwc-conversation-dialog`} role={deleting ? 'alertdialog' : undefined} aria-label={deleting ? undefined : '重命名会话'} aria-labelledby={deleting ? titleId : undefined} aria-describedby={deleting ? descriptionId : undefined} onCancel={event => { event.preventDefault(); onClose(); }} onKeyDown={event => event.stopPropagation()}>
    <form className="aiwc-conversation-form" onSubmit={event => { event.preventDefault(); if (deleting || title.trim()) onConfirm(title.trim()); }}>
      {deleting ? <div className="delete-space-content">
        <img className="delete-space-warning" src={warningIcon} alt="" draggable="false"/>
        <h2 id={titleId}>删除对话</h2>
        <p id={descriptionId}>确认删除“{action.record.title}”？删除后不可恢复。</p>
      </div> : <>
        <label className="edit-space-field">
          <span className="edit-space-label">重命名会话</span>
          <span className="edit-space-input-row"><input value={title} maxLength={120} onChange={event => setTitle(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault(); }}/></span>
        </label>
      </>}
      <div className={`delete-space-actions${deleting ? '' : ' edit-space-actions'}`}>
        <button type="button" className="delete-space-cancel" onClick={onClose}>取消</button>
        <button type="submit" className={deleting ? 'delete-space-confirm' : 'edit-space-confirm'} disabled={!deleting && !title.trim()}>{deleting ? '确认删除' : '保存'}</button>
      </div>
    </form>
  </dialog>, getHomeRoot());
}
