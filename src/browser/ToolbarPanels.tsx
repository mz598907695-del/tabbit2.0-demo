import {useState} from 'react';
import {ArrowRight, ChevronDown, EllipsisVertical, Languages, Pin, PinOff, Settings, X} from 'lucide-react';
import type {MenuAction} from './menuTypes';
import './toolbar-panels.css';

import folder from '../assets/pinned-extension.svg?inline';
import notion from '../assets/extension-icons/notion.png?inline';
import momentum from '../assets/extension-icons/momentum.png?inline';
import phantom from '../assets/extension-icons/phantom.png?inline';

export const extensions = [
  ['本地文件',folder], ['Notion Web Clipper',notion], ['Momentum',momentum], ['Phantom',phantom]
] as const;

function ManageIcon() {
  return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
    <path d="M7 4.5h7M2 11.5h7"/><circle cx="4.5" cy="4.5" r="2.2"/><circle cx="11.5" cy="11.5" r="2.2"/>
  </svg>;
}

export type ToolData = {kind:'extensions'; pins:number[]} | {kind:'translate'; site:string; prefs:Record<string,string>};
type Send=(action:MenuAction)=>void;

export function ToolbarPanel({data,send}:{data:ToolData;send:Send}) {
  return data.kind==='extensions' ? <Extensions initial={data.pins} send={send}/> : <Translation site={data.site} initial={data.prefs} send={send}/>;
}

function Extensions({initial,send}:{initial:number[];send:Send}) {
  const [pins,setPins]=useState(initial);
  const [manage,setManage]=useState(false);
  const [details,setDetails]=useState(-1);
  function toggle(id:number) {
    const next=pins.includes(id)?pins.filter(item=>item!==id):[...pins,id];
    setPins(next);
    send({pins:next,keepOpen:true});
  }
  return <section className="dropdown-surface tool-panel extensions-panel" role="dialog" aria-label="扩展程序">
    <header>{manage?'管理扩展程序':'扩展程序'}<button aria-label="关闭" onClick={()=>send('close')}><X/></button></header>
    <div className="extensions-list">
      {!manage && <><strong>完全访问权限</strong><p>这些扩展程序可以查看和更改此网站上的信息。</p></>}
      {extensions.map(([name,icon],id)=>{
        const pinned=pins.includes(id);
        const showDetails=()=>setDetails(details===id?-1:id);
        return <div key={name}>
          <div className="extension-entry">
            <button onClick={showDetails}><img src={icon} alt="" width="16" height="16" draggable="false"/>{name}</button>
            <button aria-label={(pinned?'取消固定':'固定')+name} aria-pressed={pinned} onClick={()=>toggle(id)}>{pinned?<PinOff/>:<Pin/>}</button>
            <button aria-label={name+'更多选项'} aria-expanded={details===id} onClick={showDetails}><EllipsisVertical/></button>
          </div>
          {(details===id||manage)&&<p>完全访问权限 · {pinned?'已固定到工具栏':'未固定'}</p>}
        </div>;
      })}
    </div>
    <button className="tool-outline" onClick={()=>{setManage(!manage);setDetails(-1)}}><ManageIcon/>{manage?'返回扩展程序':'管理扩展程序'}</button>
  </section>;
}

function Translation({site,initial,send}:{site:string;initial:Record<string,string>;send:Send}) {
  const [prefs,setPrefs]=useState(initial);
  const [view,setView]=useState('翻译');
  const [text,setText]=useState('');
  const languages=['Simplified Chinese (简体中文)','English (英语)','Japanese (日语)','French (法语)','Korean (韩语)'];
  function update(key:string,value:string){
    const next={...prefs,[key]:value};
    setPrefs(next);
    send({prefs:next,keepOpen:true});
  }
  function select(key:string,options:string[]){
    return <label className="tool-select"><select aria-label={key} value={prefs[key]??options[0]} onChange={e=>update(key,e.target.value)}>{options.map(v=><option key={v}>{v}</option>)}</select><ChevronDown/></label>;
  }
  function check(key:string,label:string,disabled=false){
    return <label className="tool-check"><input type="checkbox" disabled={disabled} checked={prefs[key]==='1'} onChange={e=>update(key,e.target.checked?'1':'0')}/>{label}</label>;
  }
  const lang=prefs['来源语言']??languages[0], name=lang.match(/\(([^)]+)\)/)?.[1]??'中文';
  return <section className="dropdown-surface tool-panel translation-panel" role="dialog" aria-label="翻译此页">
    {view!=='翻译'?<>
      <header>{view}<button aria-label="返回" onClick={()=>setView('翻译')}><X/></button></header>
      {view==='快速翻译'?<>
        <textarea autoFocus placeholder="输入要翻译的内容" value={text} onChange={e=>setText(e.target.value)}/>
        <p>{text.trim() ? ({hello:'你好',world:'世界','你好':'Hello'} as Record<string,string>)[text.trim().toLowerCase()]??'演示词典支持 hello、world、你好' : '翻译结果'}</p>
      </>:<>{check('prompt','询问是否翻译外语网页')}{check('selection','选中文字时显示快速翻译')}</>}
    </>:<>
      <div>{select('来源语言',[languages[0]+' (auto)',...languages])}<ArrowRight/>{select('目标语言',languages)}</div>
      <div><span>翻译模式</span>{select('翻译模式',['仅显示翻译','双语对照'])}</div>
      <button className="tool-translate" onClick={()=>update('translated',prefs.translated==='1'?'0':'1')}>{prefs.translated==='1'?'显示原文':'翻译'}</button>
      <p>自动翻译</p>
      {check('lang:'+name,'总是翻译'+name+'网页',lang.startsWith(prefs['目标语言']??languages[0]))}
      {check('site:'+site,'总是翻译 '+site)}
      <div className="tool-shortcut">{select('段落翻译快捷键',['鼠标悬停 + Ctrl 来翻译段落','鼠标悬停 + Shift 来翻译段落','鼠标悬停来翻译段落'])}<button role="switch" aria-label="翻译段落" aria-checked={prefs.hover==='1'} onClick={()=>update('hover',prefs.hover==='1'?'0':'1')}/></div>
      <div><span>站点规则</span>{select('站点规则:'+site,['默认','始终翻译','从不翻译'])}</div>
      <div><button className="tool-outline" onClick={()=>setView('快速翻译')}><Languages/>快速翻译</button><button className="tool-outline" aria-label="翻译设置" onClick={()=>setView('翻译设置')}><Settings/></button></div>
    </>}
  </section>;
}
