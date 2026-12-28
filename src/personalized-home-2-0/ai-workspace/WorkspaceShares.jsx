import {useState} from 'react';
import { ArrowUpRight, Copy, Globe, Lock } from 'lucide-react';
import { HistoryMenu } from './SidebarConversationControls';
import { ConfirmDialog } from '../StandardDialog';
import ManagementGrid from './ManagementGrid';
import { MessageCircle, OutputGlobe, Ellipsis, Share2, Trash2 } from '../icons';
import WorkspaceActionButton from './WorkspaceActionButton';
import ManagementList from './ManagementList';
import './workspace-shares.css';

const TYPE_LABELS = { web:'网页', chat:'对话' };

const shareUrl=item=>item.url || 'https://demo.example/share/'+encodeURIComponent(item.id);

export default function WorkspaceShares({ grid, items, query, onOpen, onUpdate, onDelete, onNotice }) {
  const [menu,setMenu]=useState(null);
  const [deleting,setDeleting]=useState(null);
  const name=item=>{
    const Icon=item.type==='web'?OutputGlobe:MessageCircle;
    return <div className="aiwsh-name"><span className="aiwsh-icon"><Icon size={16}/></span>
      <div><button title={item.title} className="aiwsh-title" onClick={()=>onOpen(item)}>{item.title}</button><p title={shareUrl(item)+' · '+item.date}>{shareUrl(item)} · {item.date}</p></div>
    </div>;
  };
  const status=item=><span className={item.enabled?'aiwsh-status is-active':'aiwsh-status'}>{item.enabled?'公开可见':'仅自己可见'}</span>;
  const action=item=><WorkspaceActionButton title="更多操作" aria-label={item.title+' 更多操作'} aria-haspopup="menu"
    aria-expanded={menu?.item===item} onClick={event=>setMenu({anchor:event.currentTarget,item})}><Ellipsis size={16}/></WorkspaceActionButton>;
  function actions(item){
    const options=[
      {label:'复制链接', Icon:Copy, onClick:async()=>{
        try {
          await navigator.clipboard.writeText(shareUrl(item));
          onNotice('已复制演示分享链接');
        } catch {onNotice('复制失败，请检查剪贴板权限');}
      }},
      {label:'打开分享',Icon:ArrowUpRight,onClick:()=>onOpen(item)},
      {label:item.enabled?'设为仅自己可见':'设为公开可见',Icon:item.enabled?Lock:Globe,onClick:()=>onUpdate({...item,enabled:!item.enabled})},
      {label:'删除分享',Icon:Trash2,danger:true,onClick:()=>setDeleting(item)}
    ];
    return options.map(option=>({...option,onClick:()=>{setMenu(null);option.onClick();}}));
  }
  if (!items.length) return <div className="aiwsh-empty"><Share2 size={32}/><h2>{query ? '没有找到相关分享' : '暂无分享内容'}</h2><p>{query ? '换个关键词，或者切换分类试试。' : '分享网页或对话后，可以在这里统一管理。'}</p></div>;
  return <div className="aiwsh-results">
    {query && <p className="aiw-results-label" role="status">找到 {items.length} 项相关分享</p>}
    {menu&&<HistoryMenu placement="bottom" autoFocus label="分享操作" anchor={menu.anchor} items={actions(menu.item)} onClose={()=>setMenu(null)}/>}
    {deleting&&<ConfirmDialog title="删除分享" description={'确定删除「'+deleting.title+'」的分享吗？'} danger confirmLabel="删除"
      onClose={()=>setDeleting(null)} onConfirm={()=>{onDelete(deleting);setDeleting(null);}}/>}
    {grid ? <ManagementGrid items={items} renderName={name} renderMeta={item=><><span>{TYPE_LABELS[item.type]}</span><span>{item.views} 次</span></>}
      renderStatus={status} renderAction={action} onOpen={onOpen}/>
    : <ManagementList page="shares" label="分享" items={items} onOpen={onOpen}
        columns={['分享内容','类型','浏览量','状态','操作']}
        cells={item=>[name(item),TYPE_LABELS[item.type],item.views+' 次',status(item),action(item)]}/>}
  </div>;
}
