import {useLayoutEffect, useRef} from 'react';
import {createPortal} from 'react-dom';
import {Popover} from './BrowserMenus';
import ChatHistoryMenu from './ChatHistoryMenu';
import ComposerMenuContent from './ComposerMenuContent';

export default function ChatPopover({anchor,data,onAction,onClose}) {
  return <Popover anchor={anchor} data={data} onAction={onAction} onClose={onClose}>
    <WebMenu anchor={anchor} data={data} onClose={onClose} send={action=>{
      onAction(action);
      if (!action?.keepOpen) onClose();
    }}/>
  </Popover>;
}

function WebMenu({anchor,data,onClose,send}) {
  const ref=useRef(null);
  useLayoutEffect(()=>{
    const el=ref.current;
    const bounds=anchor.getBoundingClientRect();
    el.style.left=Math.max(8,Math.min(innerWidth-el.offsetWidth-8,bounds.right-el.offsetWidth))+'px';
    el.style.top=(bounds.top>innerHeight/2?Math.max(8,bounds.top-el.offsetHeight-6):bounds.bottom+6)+'px';
    const dismiss=e=>{
      if (!el.contains(e.target)&&!anchor.contains(e.target)) onClose();
    };
    const key=e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();anchor.focus({preventScroll:true})}
    };
    window.addEventListener('pointerdown',dismiss,true);
    window.addEventListener('keydown',key,true);
    window.addEventListener('resize',onClose);
    return ()=>{
      window.removeEventListener('pointerdown',dismiss,true);
      window.removeEventListener('keydown',key,true);
      window.removeEventListener('resize',onClose);
    };
  },[anchor,onClose]);
  return createPortal(<div ref={ref} className="chat-menu-fallback personalized-home" data-theme={document.documentElement.dataset.mode}>
    {data.kind==='chatHistory'?<ChatHistoryMenu data={data} onSelect={send}/>:
      <ComposerMenuContent data={data} send={send}/>}
  </div>,anchor.closest('dialog') ?? document.body);
}
