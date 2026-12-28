import { useLayoutEffect, useRef, useState } from 'react';
import { Bell, ChevronLeft, CreditCard, Megaphone, MessageCircle } from 'lucide-react';
import { NOTIFICATION_TABS } from './notification-data';
import './workspace-notifications.css';

const TAB_ICONS={all:Bell,product:Megaphone,feedback:MessageCircle,billing:CreditCard};

export default function WorkspaceNotifications({ initialEntry, onBack }) {
  const [category,setCategory]=useState(()=>NOTIFICATION_TABS.some(([id])=>id===initialEntry)?initialEntry:'all');
  const tabs = useRef(null);
  useLayoutEffect(() => {
    const list = tabs.current;
    const panel = list.closest('.aiw-notifications-popover');
    // Opening the panel should never move focus to a category.
    function enter(event) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (!['Tab','ArrowRight','ArrowLeft','Home','End'].includes(event.key)) return;
      panel.dataset.keyboard = 'true';
      if (list.contains(event.target) || (event.key==='Tab' && panel.querySelector('.aiwn-back'))) return;
      event.preventDefault();
      const selected = list.querySelector('[aria-selected="true"]');
      selected?.focus({preventScroll:true});
      if (event.key !== 'Tab') move(event, selected);
    }
    function pointer() { delete panel.dataset.keyboard; }
    window.addEventListener('keydown', enter, true);
    panel.addEventListener('pointerdown', pointer, true);
    return () => {
      window.removeEventListener('keydown', enter, true);
      panel.removeEventListener('pointerdown', pointer, true);
    };
  }, []);
  function move(event,button) {
    const index = Array.from(button.parentElement.children).indexOf(button);
    const next=event.key==='ArrowRight'?(index+1)%NOTIFICATION_TABS.length:event.key==='ArrowLeft'?(index+NOTIFICATION_TABS.length-1)%NOTIFICATION_TABS.length:event.key==='Home'?0:event.key==='End'?NOTIFICATION_TABS.length-1:-1;
    if(next<0)return;
    event.preventDefault();setCategory(NOTIFICATION_TABS[next][0]);button.parentElement.children[next]?.focus({preventScroll:true});
  }
  return <>
    <header className="aiwn-toolbar">
      {onBack && <button type="button" className="aiwn-back" aria-label="返回个人资料" onClick={onBack}><ChevronLeft size={18}/></button>}
      <h2>通知</h2>
      <div ref={tabs} className="aiwn-tabs" role="tablist" aria-label="通知分类">
        {NOTIFICATION_TABS.map(([id,label])=>{const Icon=TAB_ICONS[id];return <button key={id} id={`aiwn-tab-${id}`} role="tab" aria-selected={category===id} aria-controls="aiwn-panel" tabIndex={category===id?0:-1} onClick={()=>setCategory(id)} onKeyDown={event=>move(event,event.currentTarget)}><Icon size={18} aria-hidden="true"/><span>{label}</span></button>;})}
      </div>
    </header>
    <div id="aiwn-panel" className="aiwn-list is-empty" role="tabpanel" aria-labelledby={`aiwn-tab-${category}`}>
      <div className="aiwn-empty">
        <span className="aiwn-empty-icon" aria-hidden="true"/>
        <strong>目前一切平静</strong><p>新通知将显示在此处</p>
      </div>
    </div>
  </>;
}
