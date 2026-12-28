import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, Copy, Paperclip } from '../icons';
import { Composer } from '../Composer';
import { makeConversationExchange, readConversationMessages, writeConversationMessages } from './workspace-conversation-data';
import './workspace-conversation.css';
import { MessageActions, SessionHeader, UserText } from './ConversationControls';
import { ConfirmDialog } from '../StandardDialog';
import SkillEditor from './SkillEditor';
import { saveSkillDraft } from './skill-management';
import AgentFeedbackCard from './AgentFeedbackCard';

function browserStorage() {
  try { return window.localStorage; } catch { return undefined; }
}

function DemoCodeBlock({ children }) {
  const [collapsed, setCollapsed] = useState(false);

  async function copyCode() {
    try { await navigator.clipboard.writeText(children); } catch { /* Demo only. */ }
  }

  return <div className={`aiw-markdown-code-block${collapsed ? ' is-collapsed' : ''}`}>
    <div className="aiw-markdown-code-header">
      <span className="aiw-markdown-code-language">代码</span>
      <div className="aiw-markdown-code-actions">
        <button className="aiw-markdown-code-copy" type="button" onClick={copyCode} aria-label="复制代码" title="复制代码"><Copy size={14}/></button>
        <button className="aiw-markdown-code-toggle" type="button" onClick={() => setCollapsed(value => !value)} aria-label={collapsed ? '展开代码' : '收起代码'} aria-expanded={!collapsed}><ChevronDown size={14}/></button>
      </div>
    </div>
    {!collapsed && <pre><code>{children}</code></pre>}
  </div>;
}

function AssistantDemo({ type }) {
  if (type === 'tool-comparison') return <>
    <p>这三种方式不是三个平行入口，而是同一件事在不同阶段的承载方式。</p>
    <h3>怎么区分</h3>
    <table><thead><tr><th>方式</th><th>适合场景</th><th>核心价值</th></tr></thead><tbody><tr><td>对话</td><td>快速提问、探索想法</td><td>马上获得反馈</td></tr><tr><td>项目</td><td>长期主题、持续协作</td><td>保留共同上下文</td></tr><tr><td>任务</td><td>目标明确、需要交付</td><td>持续推进并检查结果</td></tr></tbody></table>
    <blockquote>用户首先想到的是“我要完成什么”，而不是“我要使用哪种 AI 工具”。</blockquote>
    <p>因此入口应从用户目标出发，再让系统自然决定使用 <code>对话</code>、<code>项目</code> 还是 <code>任务</code>。</p>
  </>;
  if (type === 'tool-entry') return <>
    <p>建议只保留一个“开始”入口，提交内容后再渐进展示工作方式：</p>
    <ol><li>默认进入对话，降低第一次使用成本。</li><li>识别到长期资料时，提示加入项目。</li><li>识别到明确交付或时间要求时，建议转为任务。</li></ol>
    <DemoCodeBlock>{`用户输入\n  ↓\n先开始对话\n  ├─ 需要长期上下文 → 项目\n  └─ 需要持续执行   → 任务`}</DemoCodeBlock>
    <p>这样既保留了能力差异，也不会让用户在开始之前先理解产品结构。</p>
  </>;
  if (type === 'home-structure') return <>
    <p>可以，把首页收敛成三个层级，让用户先行动，再回到上下文，最后查看结果。</p>
    <h3>1. 开始工作</h3>
    <ul><li>新建对话作为主入口。</li><li>妙招和定时任务放在次级入口。</li></ul>
    <h3>2. 继续工作</h3>
    <p>优先展示置顶项目、最近对话和还没处理完的任务。</p>
    <blockquote>首页只回答一个问题：我现在最值得继续做什么？</blockquote>
    <h3>3. 查看结果</h3>
    <table><thead><tr><th>区域</th><th>保留内容</th><th>处理方式</th></tr></thead><tbody><tr><td>主入口</td><td>新建对话</td><td>持续可见</td></tr><tr><td>进行中</td><td>项目、对话、任务</td><td>按最近使用排序</td></tr><tr><td>结果</td><td>文件、卡片、看板</td><td>集中到输出物</td></tr></tbody></table>
    <p>视觉优先级可以理解为 <code>继续工作 &gt; 开始工作 &gt; 查看结果</code>。</p>
  </>;
  if (type === 'mobile-layout') return <>
    <p>移动端建议采用渐进披露，只保留当前任务需要的信息：</p>
    <ol><li>首屏只放输入框和最近一项工作。</li><li>横向滑动查看其他进行中的内容。</li><li>输出物和历史记录收进二级页面。</li></ol>
    <DemoCodeBlock>{`首页\n├─ 继续上次工作\n├─ 开始新对话\n└─ 更多内容`}</DemoCodeBlock>
    <p>这样首屏不会拥挤，同时仍然保留完整的信息路径。</p>
  </>;
  return null;
}

function AnswerText({ text }) {
  return text.split(/\n{2,}/).map((part, index) => {
    const lines = part.split('\n');
    const ordered = lines.every(line => /^\d+\. /.test(line));
    if (!ordered && !lines.every(line => line.startsWith('• '))) return <p key={index}>{part}</p>;
    const List = ordered ? 'ol' : 'ul';
    return <List key={index}>{lines.map((line, i) => <li key={i}>{line.replace(/^(?:\d+\.|•) /, '')}</li>)}</List>;
  });
}

export function ConversationSession({ sidebar, conversation, active, blocked, onOverlayChange, onNew, onRename, onCreate }) {
  const [editing, setEditing] = useState(null);
  const [selection, setSelection] = useState(null);
  const [skill, setSkill] = useState(null);
  const [notice, setNotice] = useState('');
  const [confirming, setConfirming] = useState(false);
  const local = conversation.type === 'local';
  useEffect(() => {
    if (!active) { setEditing(null); setSkill(null); setSelection(null); setConfirming(false); }
  }, [active]);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(''), 1800);
    return () => clearTimeout(timeout);
  }, [notice]);

  const composerRef = useRef(null);
  const scrollRef = useRef(null);
  const [pageMessages, setPageMessages] = useState(() => sidebar ? null : readConversationMessages(conversation, browserStorage()));
  const messages = sidebar ? sidebar.messages : pageMessages;
  const setMessages = sidebar ? update => sidebar.onChange(update(messages)) : setPageMessages;
  const sequence = useRef(0);
  const reportOverlay = useCallback(open => { if (active && !blocked) onOverlayChange?.(open); }, [active, blocked, onOverlayChange]);

  useEffect(() => { if (pageMessages) writeConversationMessages(conversation.id, pageMessages, browserStorage()); }, [conversation.id, pageMessages]);
  useLayoutEffect(() => {
    if (!active || blocked) composerRef.current?.closeOverlays();
  }, [active, blocked]);
  useLayoutEffect(() => {
    if (active && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [active, messages.length]);

  function sendMessage(payload) {
    const exchangeId = `${conversation.id}-${Date.now()}-${++sequence.current}`;
    setMessages(previous => [...previous, ...makeConversationExchange(payload, exchangeId)]);
    composerRef.current?.startNew();
  }

  function act(message, index, action, model) {
    if (action === 'edit') return setEditing(message.id);
    if (action === 'skill') return setSkill({title:message.text.slice(0,32), prompt:message.text, skillType:'prompt'});
    if (action === 'retry') {
      const updated = {...message, feedbackSubmitted:false, id:crypto.randomUUID(), model:model === '重新生成' ? message.model : model};
      setMessages(items => items.map(item => item === message ? updated : item));
      setNotice('已重新生成示例回答');
      return;
    }
    if (action === '分支') {
      const id = crypto.randomUUID();
      const branch = messages.slice(0,index+1).map(item => ({...item,id:crypto.randomUUID()}));
      if (sidebar) return sidebar.onBranch(branch);
      writeConversationMessages(id, branch, browserStorage());
      onCreate('chats',{...conversation,id,title:conversation.title+' · 分支',pinned:false,date:'刚刚'});
      return;
    }
    setSelection({action, ids:[message.id]});
  }

  function finishSelection() {
    const {action, ids} = selection;
    if (action === '删除') {
      if (!confirming) return setConfirming(true);
      setMessages(items => items.filter(item => !ids.includes(item.id)));
      setConfirming(false);
    } else if (action === '分享') {
      onCreate('shares',{id:crypto.randomUUID(),title:conversation.title,type:'chat',date:'刚刚',views:0,
        enabled:false,description:messages.filter(item=>ids.includes(item.id)).map(item=>item.text).join('\n')});
      setNotice('已保存至分享管理，仅自己可见');
    } else {
      setMessages(items => items.map(item => ids.includes(item.id) ? {...item, starred:true} : item));
      setNotice('已在本次会话中收藏');
    }
    setSelection(null);
  }

  return <section className="aiw-conversation" hidden={!active} inert={!active || undefined} aria-label={conversation.title}>
    {!sidebar && <SessionHeader chat={conversation} onRename={onRename} onNew={onNew}
      onShare={() => setSelection({action:'分享',ids:messages.map(item=>item.id)})}
      onExit={selection ? () => setSelection(null) : null}/>}
    <div ref={scrollRef} className="aiw-conversation-scroll" tabIndex={0} aria-label="对话记录">
      <div className="aiw-conversation-messages" role="log" aria-live={active ? 'polite' : 'off'} aria-relevant="additions">
        {messages.map((message, index) => editing === message.id && !selection ?
          <div className="aiw-conversation-edit" key={message.id} onKeyDown={event => {
            if (event.key === 'Escape' && !event.defaultPrevented) { event.stopPropagation(); setEditing(null); }
          }}>
            {sidebar ? <form onSubmit={event => {
              event.preventDefault();
              const text = event.currentTarget.elements.query.value.trim();
              if (!text) return;
              setMessages(items => items.map(item => item === message ? {...item,text} : item));
              setEditing(null);
            }}>
              <textarea autoFocus name="query" aria-label="编辑消息" defaultValue={message.text}/>
              <button type="submit">保存</button>
            </form> : <Composer conversation initialQuery={message.text} onSubmit={payload => {
              setMessages(items => items.map(item => item === message ? {...item,text:payload.query} : item));
              setEditing(null);
            }}/>}
            <button type="button" onClick={() => setEditing(null)}>取消编辑</button>
          </div> :
          <article key={message.id} data-local={local} data-selecting={!!selection}
            className={`aiw-conversation-message is-${message.role}`}>
          {selection && <input type="checkbox" aria-label={'选择第 '+(index+1)+' 条消息'}
            checked={selection.ids.includes(message.id)} onChange={event => {
              const ids = event.target.checked ? [...selection.ids,message.id] : selection.ids.filter(id=>id!==message.id);
              setSelection({...selection,ids});
            }}/>}
          <div className="aiw-conversation-message-body">
            {!!message.attachments.length && <div className="aiw-conversation-attachments">{message.attachments.map((file, index) => <span key={`${file.name}-${index}`}><Paperclip size={14}/>{file.name}</span>)}</div>}
            {message.reference && <blockquote>{message.reference}</blockquote>}
            {message.text && (message.role === 'user' ? <UserText text={message.text}/>
              : message.demo ? <AssistantDemo type={message.demo}/> : <AnswerText text={message.text}/>)}
          </div>
          {!selection && <MessageActions message={message} first={index===0} local={local && conversation.date}
            onAction={(action, model) => act(message,index,action,model)}/>}
          {!selection && message.role==='assistant' && message===messages.at(-1) &&
            <AgentFeedbackCard sidebar={!!sidebar} messageId={message.id} submitted={message.feedbackSubmitted}
              onSubmitted={sidebar ? () => setMessages(items => items.map(item =>
                item === message ? {...item,feedbackSubmitted:true} : item)) : undefined}/>}
        </article>)}
      </div>
    </div>
    {notice && <div role="status" className="aiw-message-notice">{notice}</div>}
    {confirming && <ConfirmDialog title="删除消息" description="确认删除选中的消息？" danger confirmLabel="删除"
      onClose={()=>setConfirming(false)} onConfirm={finishSelection}/>}
    {skill && <SkillEditor item={skill} onClose={() => setSkill(null)} onSave={form => {
      onCreate('skills',saveSkillDraft(form,null,crypto.randomUUID()));
      setSkill(null);
      setNotice('已保存为妙招');
    }}/>}
    {selection && <div className="aiw-message-selection">
      <button onClick={() => setSelection({...selection,ids:selection.ids.length === messages.length ? [] : messages.map(item=>item.id)})}>{selection.ids.length === messages.length ? '取消全选' : '全选'}</button>
      <span>已选 {selection.ids.length} 条</span>
      <button onClick={() => setSelection(null)}>取消</button>
      <button disabled={!selection.ids.length} onClick={finishSelection}>{selection.action}</button>
    </div>}
    {!sidebar && <><div className="aiw-conversation-footer" hidden={!!selection}>
      <Composer conversation ref={composerRef} onSubmit={sendMessage} onOverlayChange={reportOverlay}/>
    </div>
    <div className="aiw-conversation-disclaimer">内容由 AI 生成仅供参考</div></>}
  </section>;
}

// Do not key this host by the selected conversation. Each visited conversation
// keeps its own Composer mounted, including drafts, files, models and task state.
// Hidden sessions close their portals and are inert; the homepage Composer is
// independent and is never moved, reset or remounted by this component.
export default function WorkspaceConversation({ conversations, conversationId, active = true, blocked = false, onOverlayChange, ...actions }) {
  const [visitedIds, setVisitedIds] = useState(() => conversationId ? [conversationId] : []);
  useEffect(() => {
    if (conversationId) setVisitedIds(previous => previous.includes(conversationId) ? previous : [...previous, conversationId]);
  }, [conversationId]);
  const renderedIds = conversationId && !visitedIds.includes(conversationId) ? [...visitedIds, conversationId] : visitedIds;
  return <div className="aiw-page-host aiw-conversation-host" hidden={!active} inert={!active || blocked || undefined}>
    {renderedIds.map(id => {
      const conversation = conversations.find(item => item.id === id);
      return conversation ? <ConversationSession {...actions} key={id} conversation={conversation} active={active && id === conversationId} blocked={blocked} onOverlayChange={onOverlayChange}/> : null;
    })}
  </div>;
}
