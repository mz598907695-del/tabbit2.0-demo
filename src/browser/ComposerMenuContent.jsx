import { useState } from 'react';
import ComposerModeIcon from '../personalized-home-2-0/ComposerModeIcon';
import {Check, ChevronLeft, ChevronRight, Lightbulb} from 'lucide-react';
import './chat-settings.css';
import ComposerModelMenu from '../personalized-home-2-0/ComposerModelMenu';
import { setReplyModelMode, toggleReplyModel } from '../personalized-home-2-0/composer-models';
import LocalTaskMenus, { APPROVAL_POLICIES } from '../personalized-home-2-0/LocalTaskMenus';
import '../personalized-home-2-0/composer.css';
import '../personalized-home-2-0/task-mount-menus.css';

function Surface({kind, label, children}) {
  return <div role="menu" aria-label={label} className={`dropdown-surface tb-composer-popover tb-composer-${kind}-menu`}
    onKeyDown={event => {
      const items = [...event.currentTarget.querySelectorAll('[data-composer-menu-item]')];
      const i = items.indexOf(document.activeElement);
      const next = {ArrowUp:i-1,ArrowDown:i+1,Home:0,End:items.length-1}[event.key];
      if (next == null) return;
      event.preventDefault();
      items[(next + items.length) % items.length]?.focus();
    }}>{children}</div>;
}

const modes=[
  ['chat','messageCircle','对话','问答搜索，快速浏览或跳转网页'],
  ['cloud','cloud','云端任务','云端执行，查资料、写文档、操作浏览器'],
  ['local','laptop','本地任务','本机执行，处理文件、代码并操作浏览器']
];

function ChatSettings({data,send}){
  const [permissions,setPermissions]=useState(false);
  return <Surface kind="settings" label="输入设置">
    {permissions ? <>
      <button data-composer-menu-item onClick={()=>setPermissions(false)}><ChevronLeft/>审批策略</button>
      {APPROVAL_POLICIES.map(({id,Icon,name,description},index)=>
        <button key={id} data-composer-menu-item onClick={()=>send(index+4)} aria-pressed={data.policy===index}>
          <Icon size={16}/><span>{name}<small>{description}</small></span>{data.policy===index&&<Check/>}
        </button>)}
    </> : <>
      {modes.map(([key,icon,name,description],index)=>
        <button key={key} data-composer-menu-item onClick={()=>send(index)} aria-pressed={data.mode===key}>
          <ComposerModeIcon name={icon}/><span>{name}{data.mode===key&&<Check/>}<small>{description}</small></span>
        </button>)}
      {data.mode==='local'&&<button data-composer-menu-item onClick={()=>setPermissions(true)}>
        <span>审批策略 · {APPROVAL_POLICIES[data.policy].name}</span><ChevronRight/>
      </button>}
      <div className="dropdown-divider-container"><div className="dropdown-divider"/></div>
      <button data-composer-menu-item onClick={()=>send(3)}><Lightbulb/>妙招</button>
    </>}
  </Surface>;
}

export default function ComposerMenuContent({data, send}) {
  const [selection, setSelection] = useState(data.selection);
  if (data.kind === 'chatSettings') return <ChatSettings data={data} send={send}/>;
  if (data.kind === 'approval') {
    return <LocalTaskMenus Popover={Surface} approvalPolicy={data.policy} onClose={() => {}}
      onApprovalPolicyChange={policy => send(APPROVAL_POLICIES.findIndex(p => p.id === policy))}/>;
  }
  function update(next, keepOpen) {
    setSelection(next);
    send({selection:next, keepOpen});
  }
  return <Surface kind="model" label="选择模型">
    <ComposerModelMenu selection={selection}
      onSelect={name => update(toggleReplyModel(selection, name), selection.multiple)}
      onModeChange={multiple => update(setReplyModelMode(selection, multiple), true)}/>
  </Surface>;
}
