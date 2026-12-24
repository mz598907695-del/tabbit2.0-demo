import { useId, useLayoutEffect, useRef, useState } from 'react';
import { X } from '../../icons';

export function Dialog({ title, onClose, children, wide = false }) {
  const ref = useRef(null), titleId = useId();
  useLayoutEffect(() => {
    const trigger = document.activeElement, node = ref.current;
    node.showModal();
    (node.querySelector('[data-autofocus]') || node.querySelector('input,button'))?.focus();
    return () => { node.close(); if (trigger?.isConnected) trigger.focus({ preventScroll: true }); };
  }, []);
  return <dialog ref={ref} className={`bkm-dialog${wide ? ' is-wide' : ''}`} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); onClose(); }} onKeyDown={event => event.stopPropagation()}
    onClick={event => { if (event.target === ref.current) { const rect = ref.current.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose(); } }}>
    <div className="bkm-dialog-heading"><h2 id={titleId}>{title}</h2><button className="bkm-icon" aria-label="关闭弹窗" onClick={onClose}><X size={18}/></button></div>{children}
  </dialog>;
}

export function BookmarkEditForm({ action, path, onClose, onSubmit, initialError, draft = action.node }) {
  const [title, setTitle] = useState(draft?.title || ''), [url, setUrl] = useState(draft?.url || '');
  const [note, setNote] = useState(draft?.note || draft?.description || ''), [excerpt, setExcerpt] = useState(draft?.excerpt || '');
  const [error, setError] = useState(initialError || '');
  const folder = action.kind === 'folder' || action.node?.kind === 'folder', grouping = action.type === 'group';
  const heading = grouping ? '放入新文件夹' : action.node ? folder ? '重命名文件夹' : '编辑收藏' : folder ? '新建文件夹' : '添加收藏';
  return <Dialog title={heading} onClose={onClose}><form onSubmit={event => {
    event.preventDefault();
    try { onSubmit({ title, url, note, excerpt, later: action.node?.later }); } catch (err) { setError(err.message); }
  }}>
    {!action.node && <p className="bkm-dialog-caption">{grouping ? `将选中的 ${action.ids.length} 项整理到` : '保存到'}：{path}</p>}
    <label>名称<input data-autofocus value={title} onChange={event => setTitle(event.target.value)} maxLength={240} placeholder={folder ? '文件夹名称' : '收藏标题'} required/></label>
    {!folder && <><label>网址<input value={url} onChange={event => setUrl(event.target.value)} placeholder="https://" type="url" required/></label>
      <label>收藏理由 <span>可选</span><textarea value={note} onChange={event => setNote(event.target.value)} rows={2} placeholder="为什么值得收藏？下次什么时候用？" maxLength={4000}/></label>
      <label>摘录 <span>可选</span><textarea value={excerpt} onChange={event => setExcerpt(event.target.value)} rows={2} placeholder="留下值得回看的片段" maxLength={12000}/></label>
      </>}
    {error && <p className="bkm-error" role="alert">{error}</p>}
    <div className="bkm-dialog-actions"><button type="button" className="bkm-button" onClick={onClose}>取消</button><button className="bkm-button is-primary" type="submit">{grouping ? '创建并移动' : action.node ? '保存' : '创建'}</button></div>
  </form></Dialog>;
}

export function BookmarkTextDialog({ title, value, onClose }) {
  return <Dialog title={title} onClose={onClose}><p className="bkm-dialog-caption">浏览器没有允许自动复制。选中下方内容后按 ⌘/Ctrl+C。</p><textarea data-autofocus className="bkm-copy-fallback" readOnly value={value} onFocus={event => event.target.select()}/><div className="bkm-dialog-actions"><button className="bkm-button" onClick={onClose}>完成</button></div></Dialog>;
}
