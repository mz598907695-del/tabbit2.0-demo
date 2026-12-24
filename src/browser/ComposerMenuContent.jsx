import { useState } from 'react';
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

export default function ComposerMenuContent({data, send}) {
  const [selection, setSelection] = useState(data.selection);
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
