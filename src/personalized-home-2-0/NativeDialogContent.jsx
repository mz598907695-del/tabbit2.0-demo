import { useRef, useState } from 'react';
import { NameDialog, ConfirmDialog } from './DialogContent';
import { HistoryActionDialog } from './HistoryDialog';

import { BookmarkEditForm, BookmarkTextDialog } from './ai-workspace/bookmarks/BookmarkForm';
import './ai-workspace/bookmarks/workspace-bookmarks.css';
import { PlanDialog, ConnectorDialog } from './ai-workspace/WorkspaceDialogs';
import './ai-workspace/workspace-content.css';
import './ai-workspace/workspace-page-header.css';
import './ai-workspace/workspace-skills.css';

const icons = import.meta.glob('../../public/personalized-home-2-0/asset/official-skills/*.webp', { eager:true, query:'?inline', import:'default' });

export default function NativeDialogContent({ data, onCancel, onAccept }) {
  const [value, setValue] = useState(data.value || '');
  const inputRef = useRef(null);
  if (data.kind === 'bookmark') return <BookmarkEditForm {...data} onClose={onCancel} onSubmit={fields => onAccept(JSON.stringify(fields))}/>;
  if (data.kind === 'copy') return <BookmarkTextDialog {...data} onClose={onCancel}/>;
  if (data.kind === 'usage') return <PlanDialog plans={data.plans} onClose={onCancel}/>;
  if (data.kind === 'connector') {
    const src = icons[`../../public/personalized-home-2-0/asset/official-skills/${data.item.officialIcon}.webp`];
    return <ConnectorDialog {...data} icon={<img className="aiws-connector-image" src={src} width="36" height="36" alt=""/>}
      onToggle={() => onAccept('')} onClose={onCancel}/>;
  }
  if (data.kind === 'history') return <HistoryActionDialog action={{ type:data.type, record:{title:data.title} }}
    onClose={onCancel} onConfirm={onAccept}/>;
  if (data.kind === 'name') return <NameDialog {...data} inputRef={inputRef} value={value}
    onChange={setValue} onClose={onCancel} onSubmit={() => onAccept(value)}/>;
  return <ConfirmDialog {...data} onClose={onCancel} onConfirm={() => onAccept('')}/>;
}
