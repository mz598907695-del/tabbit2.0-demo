import { useState } from 'react';
import { Check, Plus } from '../icons';

import { NativeSheet } from '../StandardDialog';
import { ConnectorDialog } from './WorkspaceDialogs';

export default function ConnectorCard({ item, added, onToggle }) {
  const [details, setDetails] = useState(false);
  const icon = <img className="aiws-connector-image" src={`/personalized-home-2-0/asset/official-skills/${item.officialIcon}.webp`} alt="" width="36" height="36" aria-hidden="true"/>;
  return <article className="aiws-card aiws-connector-card">
    <button type="button" className="aiws-connector-open" aria-label={`查看 ${item.title}连接器详情`} onClick={() => setDetails(true)}>{icon}<span className="aiws-connector-title">{item.title}</span><span className="aiws-connector-description">{item.description}</span></button>
    <div className="aiws-connector-footer"><span>{item.connectionType === 'mcp' ? 'MCP' : '连接器'} · {item.category}</span><button type="button" className="aiws-connector-add" aria-label={`${added ? '移除' : '添加'} ${item.title}连接器`} aria-pressed={added} onClick={onToggle}>{added ? <Check size={14}/> : <Plus size={14}/>}<span>{added ? '已添加' : '添加'}</span></button></div>
    {details && <NativeSheet request={{kind:'connector', item, added}} onClose={() => setDetails(false)}
      onSubmit={() => { onToggle(); setDetails(false); }}>
      <ConnectorDialog item={item} added={added} icon={icon} onClose={() => setDetails(false)} onToggle={() => { onToggle(); setDetails(false); }}/>
    </NativeSheet>}
  </article>;
}
