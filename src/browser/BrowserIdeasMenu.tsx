import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type SVGProps } from 'react';
import { createPortal } from 'react-dom';
import {
  Bot, ChartCandlestick, Ellipsis, FileImage, Glasses, Globe, Hand, Languages, Lightbulb,
  Microscope, Pin, PinOff, Plus, Presentation, ScrollText, Store, Type, X,
} from 'lucide-react';
import '../styles/dropdown.css';
import './browser-ideas-menu.css';

type MenuIcon = ComponentType<SVGProps<SVGSVGElement> & { size?: string | number }>;
type Idea = { name:string; Icon:MenuIcon; tone:string; kind?:'script' | 'agent' };

const ideas: Idea[] = [
  { name:'网页主色变主题色', Icon:Lightbulb, tone:'warm', kind:'agent' },
  { name:'总结微信文章', Icon:Lightbulb, tone:'warm' },
  { name:'简体中文转换', Icon:Type, tone:'orange' },
  { name:'快速理解文章', Icon:Lightbulb, tone:'warm' },
  { name:'热剧搜索', Icon:Lightbulb, tone:'warm' },
  { name:'网页局部放大镜', Icon:Glasses, tone:'green', kind:'script' },
  { name:'烟花页面特效', Icon:Lightbulb, tone:'warm', kind:'script' },
  { name:'总结文章', Icon:Languages, tone:'rose' },
  { name:'智能代理妙招', Icon:Hand, tone:'warm', kind:'agent' },
  { name:'小红书生图', Icon:FileImage, tone:'blue', kind:'script' },
  { name:'AI 卡片生成', Icon:Lightbulb, tone:'rose', kind:'agent' },
  { name:'Tabbit 省钱助手', Icon:Store, tone:'amber', kind:'agent' },
  { name:'美团生活助手', Icon:Lightbulb, tone:'rose', kind:'agent' },
  { name:'生成图片', Icon:FileImage, tone:'amber', kind:'agent' },
  { name:'金融市场分析', Icon:ChartCandlestick, tone:'brown', kind:'agent' },
  { name:'深度研究', Icon:Microscope, tone:'blue', kind:'agent' },
  { name:'生成网页', Icon:Globe, tone:'green', kind:'agent' },
  { name:'生成 PPT', Icon:Presentation, tone:'amber', kind:'agent' },
];

export default function BrowserIdeasMenu({ anchor, onClose, onSkills }:{ anchor:HTMLElement; onClose:()=>void; onSkills?:(filter:"custom"|"official")=>void }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left:12, top:48, maxHeight:640 });

  useLayoutEffect(() => {
    const place = () => {
      const bounds = anchor.getBoundingClientRect();
      const width = Math.min(286, window.innerWidth - 24);
      const left = Math.max(12, Math.min(window.innerWidth - width - 12, bounds.right - width));
      const top = Math.max(12, bounds.bottom + 8);
      setPosition({ left, top, maxHeight:Math.max(180, Math.min(600, window.innerHeight - top - 12)) });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [anchor]);

  useEffect(() => {
    const pointerDown = (event:PointerEvent) => {
      if (panelRef.current?.contains(event.target as Node) || anchor.contains(event.target as Node)) return;
      onClose();
    };
    const keyDown = (event:KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onClose();
      anchor.focus({ preventScroll:true });
    };
    document.addEventListener('pointerdown', pointerDown, true);
    window.addEventListener('keydown', keyDown, true);
    return () => {
      document.removeEventListener('pointerdown', pointerDown, true);
      window.removeEventListener('keydown', keyDown, true);
    };
  }, [anchor, onClose]);

  const openSkills = (filter:'custom' | 'official') => {
    if (onSkills) return onSkills(filter);
    onClose();
    window.dispatchEvent(new CustomEvent('tabbit-open-ai-workspace', { detail:{ page:'skills', filter } }));
  };

  const [menu,setMenu]=useState('');
  const [detail,setDetail]=useState('');
  const [pinned,setPinned]=useState<string[]>([]);
  const [hidden,setHidden]=useState<string[]>([]);
  const togglePin=(name:string)=>{
    setPinned(old=>old.includes(name)?old.filter(item=>item!==name):[name,...old]);
    setMenu('');
    panelRef.current?.querySelector('.browser-ideas-list')?.scrollTo(0,0);
  };
  const rows=ideas.filter(item=>!hidden.includes(item.name)).sort((a,b)=>pinned.indexOf(b.name)-pinned.indexOf(a.name));
  const content = <>
    <header className="browser-ideas-header">
      <h2>妙招</h2>
      <button type="button" onClick={() => openSkills('custom')}><Plus size={14}/><span>管理及创建妙招</span></button>
    </header>
    <div className="browser-ideas-list" onScroll={()=>setMenu('')}>
      {rows.map(({ name, Icon, tone, kind }) => <div className="browser-idea-row" key={name}>
        <button type="button" className="browser-idea-main" onClick={()=>setDetail(name)}>
          <span className="browser-idea-icon" data-tone={tone}><Icon size={16}/></span>
          <span>{name}</span>
          {kind === 'script' && <ScrollText className="browser-idea-kind" size={13}/ >}
          {kind === 'agent' && <Bot className="browser-idea-kind" size={13}/ >}
        </button>
        <button type="button" className="browser-idea-more browser-idea-pin" aria-pressed={pinned.includes(name)} aria-label={pinned.includes(name)?'取消置顶':'置顶'} onClick={()=>togglePin(name)}>{pinned.includes(name)?<PinOff/>:<Pin/>}</button>
        <button type="button" className="browser-idea-more" aria-expanded={menu===name} onClick={()=>setMenu(menu===name?'':name)} aria-label={`${name}的更多操作`}><Ellipsis size={14}/></button>
        {menu===name&&<div className="idea-actions" role="menu">
          <button onClick={()=>{setDetail(name);setMenu('')}}>查看详情</button>
          <button onClick={()=>togglePin(name)}>{pinned.includes(name)?'取消置顶':'置顶'}</button>
          <button onClick={()=>{setHidden([...hidden,name]);setMenu('')}}>删除</button>
        </div>}
      </div>)}
    </div>
    {detail&&<div className="idea-details">
      <button aria-label="返回妙招列表" onClick={()=>setDetail('')}><X size={16}/></button>
      <h3>{detail}</h3>
      <p>{rows.find(item=>item.name===detail)?.kind==='script'?'网页脚本':rows.find(item=>item.name===detail)?.kind==='agent'?'智能代理':'对话妙招'}</p>
      <button onClick={()=>openSkills('custom')}>管理妙招</button>
    </div>}
    <footer className="browser-ideas-footer"><button type="button" onClick={() => openSkills('official')}><Store size={16}/><span>妙招广场</span></button></footer>
  </>;
  return createPortal(<div ref={panelRef} className="browser-ideas-menu dropdown-surface" role="dialog" aria-label="妙招"
    style={{ left:position.left, top:position.top, width:Math.min(286, window.innerWidth - 24), maxHeight:position.maxHeight }}>
    {content}
  </div>, document.body);
}
