import ManagementList from './ManagementList';
import ManagementGrid from './ManagementGrid';
import { AlarmClock, Pause, Start } from '../icons';
import './workspace-files.css';
import './workspace-tasks.css';
import WorkspaceActionButton from './WorkspaceActionButton';

const status = item => <span className={`aiwt-status ${item.type === 'active' ? 'is-active' : ''}`}>{item.type === 'active' ? '生效中' : '已暂停'}</span>;

export default function WorkspaceTasks({ grid, items, query, onOpen, onUpdate }) {
  if (!items.length) return <div className="aiwt-empty"><span className="aiwt-empty-icon" aria-hidden="true"/><div className="aiwt-empty-copy"><h2>{query ? '没有找到相关任务' : '暂无定时任务'}</h2><p>{query ? '换个关键词，或者切换分类试试。' : '创建一个任务，安排下一次行动。'}</p></div></div>;
  const name=item=><div className="aiwt-name"><span className="aiwt-icon"><AlarmClock size={16}/></span><div><button title={item.title} className="aiwt-title" onClick={() => onOpen(item)}>{item.title}</button><p title={item.description} className="aiwt-description">{item.description}</p></div></div>;
  const action=item=><WorkspaceActionButton title={item.type === 'active' ? '暂停任务' : '恢复任务'} aria-label={`${item.type === 'active' ? '暂停' : '恢复'} ${item.title}`} onClick={() => onUpdate({ ...item, type: item.type === 'active' ? 'paused' : 'active' })}>{item.type === 'active' ? <Pause size={16}/> : <Start size={16}/>}</WorkspaceActionButton>;
  return <div className="aiwt-results">
    {query && <p className="aiw-results-label" role="status">找到 {items.length} 项相关任务</p>}
    {grid ? <ManagementGrid items={items} onOpen={onOpen} renderName={name} renderStatus={status} renderAction={action}
      renderMeta={item=><><span>{item.schedule}</span><span>下次执行：{item.type==='active'?item.date:'—'}</span></>}/>
    : <ManagementList page="tasks" label="定时任务" items={items} onOpen={onOpen}
        columns={['任务名称','安排','下次执行','状态','操作']}
        cells={item=>[name(item),item.schedule,item.type==='active'?item.date:'暂无安排',status(item),action(item)]}/>}
  </div>;
}
