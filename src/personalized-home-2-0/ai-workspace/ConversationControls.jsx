import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GitBranch } from 'lucide-react';
import { Check, ChevronDown, Ellipsis, FolderOpen, Trash2 } from '../icons';
import { MODEL_GROUPS } from '../composer-data';
import { HistoryMenu } from './SidebarConversationControls';
import glyphs from './conversation-glyphs.json';

function Glyph({ name }) {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 1024 1024"><path fill="currentColor" stroke="none" d={glyphs[name]}/></svg>;
}

function Action({ label, icon, children, ...props }) {
  return <button type="button" aria-label={label} title={label} {...props}>{children || <Glyph name={icon}/>}</button>;
}

export function SessionHeader({ chat, onRename, onNew, onShare, onExit }) {
  const [editing, setEditing] = useState(false);
  const local = chat.type === 'local';
  const title = <h1>{chat.title}</h1>;
  return <header className="aiw-session-header">
    <div className="aiw-session-title">
      {local ? <><FolderOpen size={16}/>{title}</> : editing ?
        <input aria-label="会话标题" defaultValue={chat.title} autoFocus maxLength={100}
          onFocus={event => event.target.select()}
          onBlur={event => { onRename(chat.id, {title:event.target.value}); setEditing(false); }}
          onKeyDown={event => {
            if (!event.nativeEvent.isComposing && ['Enter','Escape'].includes(event.key)) {
              event.stopPropagation();
              event.currentTarget.blur();
            }
          }}/> :
        <Action label="编辑标题" onClick={() => setEditing(true)}>{title}</Action>}
    </div>
    {!local && (onExit ? <Action label="退出选择" onClick={onExit}>退出</Action> : <>
      <Action label="新对话" icon="newChat" onClick={() => onNew()}/>
      <Action label="保存和分享" icon="headerShare" onClick={onShare}/>
    </>)}
  </header>;
}

export function UserText({ text }) {
  const ref = useRef(null);
  const [long, setLong] = useState(false);
  const [expanded, setExpanded] = useState(false);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => setLong(ref.current.scrollHeight > 240));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [text]);
  return <>
    <p ref={ref} style={expanded ? undefined : {maxHeight:240,overflow:'hidden'}}>{text}</p>
    {long && <button type="button" className="aiw-text-toggle" aria-expanded={expanded}
      onClick={() => setExpanded(!expanded)}>{expanded ? '收起' : '展开'}<ChevronDown size={14}/></button>}
  </>;
}

export function MessageActions({ message, local, first, onAction }) {
  const [copied, setCopied] = useState(false);
  const [menu, setMenu] = useState(null);
  const user = message.role === 'user';
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1400);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copy(event) {
    const body = event.currentTarget.closest('article').querySelector('.aiw-conversation-message-body');
    try {
      const content = body.cloneNode(true);
      content.querySelectorAll('button,.aiw-markdown-code-header').forEach(node => node.remove());
      await navigator.clipboard.writeText([...content.children].map(node => node.textContent).join('\n\n'));
      setCopied(true);
    } catch { window.getSelection()?.selectAllChildren(body); }
  }
  function open(kind) {
    return event => setMenu({ kind, anchor:event.currentTarget });
  }
  const more = [{label:'分支',Icon:GitBranch},{label:'删除',Icon:Trash2,danger:true}];
  const retry = [{label:'重新生成'}, ...MODEL_GROUPS.flatMap(group => group.models.map(model => ({label:model.name})))];
  return <div className="aiw-message-footer">
    <div className="aiw-message-actions" data-open={!!menu}>
      {local && user && <time>{local}</time>}
      {user && <Action label="保存为妙招" icon="skill" onClick={() => onAction('skill')}/>}
      <Action label={copied ? '已复制' : '复制'} icon="copy" onClick={copy}>{copied && <Check size={16}/>}</Action>
      {user ? <Action label="编辑" icon="edit" onClick={() => onAction('edit')}/> : <>
        {!local && <Action label="收藏" icon="star" onClick={() => onAction('收藏')}/>}
        <Action label="切换模型" icon="retry" aria-expanded={menu?.kind==='model'} onClick={open('model')}/>
        <Action label="分享" icon="share" onClick={() => onAction('分享')}/>
        {!local && <Action label="更多操作" aria-expanded={menu?.kind==='more'} onClick={open('more')}><Ellipsis size={16}/></Action>}
        {local && <time>{local}</time>}
        {message.model && <span>{message.model}</span>}
      </>}
    </div>
    {first && user && message.mode !== '任务' && <a className="aiw-query-search"
      href={'https://www.google.com/search?q='+encodeURIComponent(message.text)} target="_blank" rel="noreferrer">搜索<Glyph name="search"/></a>}
    {menu && <HistoryMenu placement="bottom" autoFocus label={menu.kind==='more'?'更多操作':'切换模型'}
      anchor={menu.anchor} onClose={() => setMenu(null)} items={(menu.kind==='more'?more:retry).map(item => ({
        ...item, onClick:() => { setMenu(null); onAction(menu.kind==='more'?item.label:'retry',item.label); },
      }))}/>}
  </div>;
}
