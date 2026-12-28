import {useState} from 'react';
import {Search} from 'lucide-react';
import './chat-history-menu.css';

export type ChatHistoryData = {
  kind:'chatHistory';
  search:boolean;
  rows:{title:string;date:string}[];
};

export default function ChatHistoryMenu({data,onSelect}:{data:ChatHistoryData;onSelect:(index:number)=>void}) {
  const [query,setQuery]=useState('');
  const rows=data.rows.map((row,index)=>({...row,index})).filter(row=>row.title.toLowerCase().includes(query.trim().toLowerCase()));
  const title=data.search?'对话目录与搜索':'历史对话';
  return <section className="dropdown-surface chat-history-menu" role="dialog" aria-label={title}>
    {data.search ? <label><Search size={15}/><input autoFocus type="search" placeholder="搜索对话" aria-label="搜索对话"
      value={query} onChange={event=>setQuery(event.target.value)} onKeyDown={event=>{
        if(event.key==='Enter'&&!event.nativeEvent.isComposing&&rows.length) onSelect(rows[0].index);
      }}/></label> : <h2>{title}</h2>}
    <div className="chat-history-list">
      {rows.map(({title,date,index})=><button key={index} onClick={()=>onSelect(index)}><span>{title}</span><time>{date}</time></button>)}
      {!rows.length && <p>没有找到对话</p>}
    </div>
  </section>;
}
