import { Dialog, BookmarkEditForm, BookmarkTextDialog as CopyText } from './BookmarkForm';
import { ConfirmDialog, NativeSheet } from '../../StandardDialog';
import { useState } from 'react';
import { Check, ChevronRight, Folder, FolderPlus, Search, X } from '../../icons';

import { canMoveTo, folderPath, liveNodes, ordered, makeId } from './bookmark-model';

export function BookmarkEditDialog({ action, library, onClose, onSubmit }) {
  const path = ['收藏', ...folderPath(library.nodes, action.parentId).map(node => node.title)].join(' / ');
  const [retry, setRetry] = useState(null);
  const {title, url, note, description, excerpt, later, kind} = action.node || {};
  const form = {type:action.type, kind:action.kind, ids:action.ids,
    node:action.node && {title, url, note, description, excerpt, later, kind}};
  return <NativeSheet request={{kind:'bookmark', action:form, path}} onClose={onClose} onSubmit={value => {
    const fields = JSON.parse(value);
    try { onSubmit(fields); }
    catch (error) { setRetry({fields, error:error.message}); }
  }}>
    <BookmarkEditForm action={action} path={path} onClose={onClose} onSubmit={onSubmit}
      initialError={retry?.error} draft={retry?.fields}/>
  </NativeSheet>;
}

export function BookmarkTextDialog(props) {
  return <NativeSheet request={{kind:'copy', title:props.title, value:props.value}} onClose={props.onClose}>
    <CopyText {...props}/>
  </NativeSheet>;
}

export function BookmarkMoveDialog({ action, library, recentFolders, onClose, onMove, onCreate }) {
  const [query, setQuery] = useState(''), [target, setTarget] = useState(action.parentId || library.rootIds.folders), [expanded, setExpanded] = useState(() => new Set(folderPath(library.nodes, action.parentId).map(node => node.id)));
  const [creating, setCreating] = useState(false), [name, setName] = useState(''), [error, setError] = useState('');
  const folders = ordered(liveNodes(library).filter(node => node.kind === 'folder'));
  const allowed = id => canMoveTo(library, action.ids, id);
  const filtered = query.trim() ? folders.filter(node => node.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) : null;
  const path = id => ['收藏', ...folderPath(library.nodes, id).map(node => node.title)].join(' / ');
  function item(node, depth = 0) {
    const children = folders.filter(child => child.parentId === node.id);
    return <div key={node.id}><div className={`bkm-picker-row${target === node.id ? ' is-selected' : ''}`} style={{ paddingLeft: `${8 + depth * 16}px` }}>
      <button className="bkm-icon bkm-disclosure" aria-label={`${expanded.has(node.id) ? '收起' : '展开'} ${node.title}`} disabled={!children.length || !!filtered} onClick={() => setExpanded(previous => { const next = new Set(previous); next.has(node.id) ? next.delete(node.id) : next.add(node.id); return next; })}><ChevronRight size={14} style={{ transform: expanded.has(node.id) ? 'rotate(90deg)' : undefined }}/></button>
      <button disabled={!allowed(node.id)} title={!allowed(node.id) ? '不能移入自身或子文件夹' : path(node.id)} className="bkm-picker-target" onClick={() => { setTarget(node.id); setError(''); }}><Folder size={17}/><span>{node.title}{filtered && <small>{path(node.parentId)}</small>}</span>{target === node.id && <Check size={15}/>}</button>
    </div>{!filtered && expanded.has(node.id) && children.map(child => item(child, depth + 1))}</div>;
  }
  return <Dialog title={`移动 ${action.ids.length} 项`} onClose={onClose}><div className="bkm-search bkm-picker-search"><Search size={16}/><input data-autofocus aria-label="搜索目标文件夹" placeholder="搜索文件夹" value={query} onChange={event => setQuery(event.target.value)}/>{query && <button className="bkm-icon" aria-label="清空目录搜索" onClick={() => setQuery('')}><X size={14}/></button>}</div>
    {!query && recentFolders.filter(id => folders.some(node => node.id === id) && allowed(id)).length > 0 && <div className="bkm-recent-targets"><span>最近使用</span>{recentFolders.filter(id => folders.some(node => node.id === id) && allowed(id)).slice(0, 3).map(id => <button key={id} title={path(id)} onClick={() => setTarget(id)}>{folders.find(node => node.id === id).title}</button>)}</div>}
    <div className="bkm-folder-picker" aria-label="目标文件夹">
      {(filtered || folders.filter(node => !node.parentId)).map(node => item(node))}
      {filtered?.length === 0 && <p className="bkm-dialog-caption">没有找到文件夹，可以在下方新建。</p>}
    </div>
    <p className="bkm-destination" title={path(target)}>移动到：{path(target)}</p>
    {creating && <form className="bkm-inline-create" onSubmit={event => { event.preventDefault(); try { const id = makeId(); onCreate({ id, title: name, parentId: target }); setExpanded(previous => new Set([...previous, ...(target ? [target] : [])])); setTarget(id); setCreating(false); setName(''); setError(''); } catch (err) { setError(err.message); } }}>
      <input aria-label="新文件夹名称" placeholder="新文件夹名称" value={name} onChange={event => setName(event.target.value)} autoFocus required maxLength={240}/><button className="bkm-button" type="submit">创建</button><button className="bkm-icon" aria-label="取消新建文件夹" type="button" onClick={() => setCreating(false)}><X size={16}/></button>
    </form>}
    {error && <p role="alert" className="bkm-error">{error}</p>}
    <div className="bkm-dialog-actions bkm-move-actions">{!creating && <button className="bkm-text-button bkm-move-create" aria-label="在此处新建文件夹" title="在此处新建文件夹" disabled={!allowed(target)} onClick={() => setCreating(true)}><FolderPlus size={16}/><span className="bkm-create-label">在此处新建文件夹</span><span className="bkm-create-label-short" aria-hidden="true">新建</span></button>}<button className="bkm-button" onClick={onClose}>取消</button><button className="bkm-button is-primary" disabled={!allowed(target) || creating} onClick={() => { try { onMove(target); } catch (err) { setError(err.message); } }}>移动到这里</button></div>
  </Dialog>;
}

export function BookmarkConfirmDialog({ action, onClose, onConfirm }) {
  const [error, setError] = useState('');
  return <ConfirmDialog title={action.title} description={[action.message, action.detail].filter(Boolean).join('\n')} error={error} danger={Boolean(action.danger)} confirmLabel={action.confirmLabel} onClose={onClose} onConfirm={() => { try { onConfirm(); } catch (err) { setError(err.message); } }}/>;
}
