import ChatHistoryMenu from './ChatHistoryMenu';
import {ToolbarPanel} from './ToolbarPanels';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import '../styles/tokens.css';
import '../styles/semantic.css';
import '../iconfont.css';
import BrowserIdeasMenu from './BrowserIdeasMenu';
import BrowserMoreMenu from './BrowserMoreMenu';
import ProfileMenu from './ProfileMenu';
import WorkspaceNotifications from '../personalized-home-2-0/ai-workspace/WorkspaceNotifications';
import SpaceMenu from './SpaceMenu';
import TabListMenu from './TabListMenu';
import ComposerMenuContent from './ComposerMenuContent';
import ChoiceMenu from './ChoiceMenu';
import { spaceShortcut } from './spaceShortcuts';
import { SpaceContext } from './SpaceContext';
import { spaceIconByName } from '../spaceIcons';
import type { MenuAction, MenuData } from './menuTypes';
import openAiIcon from '../../public/personalized-home-2-0/asset/icons/svg_a13912b3.svg?inline';
import './menuDocument.css';

declare const webkit:{messageHandlers:{menu:{postMessage:(action:MenuAction|'notifications')=>void}}};
// The isolated WebKit document cannot load public assets by root-relative URLs.
const siteImages = import.meta.glob<string>('../../public/site-icons/*.png', { eager:true, query:'?inline', import:'default' });
const fileImages = import.meta.glob<string>('../../public/file-icons/*.svg', { eager:true, query:'?inline', import:'default' });
const root = createRoot(document.getElementById('menu')!);
const send = (action:MenuAction) => webkit.messageHandlers.menu.postMessage(action);
const onClose = () => send('close');
const props = {anchor:document.body, onClose};

function Content({data}:{data:MenuData}) {
  switch (data.kind) {
    case 'chatHistory': return <ChatHistoryMenu data={data} onSelect={send}/>;
    case 'translate':
    case 'extensions': return <ToolbarPanel data={data} send={send}/>;
    case 'ideas': return <BrowserIdeasMenu {...props} onSkills={send}/>;
    case 'more': return <BrowserMoreMenu {...props}/>;
    case 'profile': return <ProfileMenu {...props} onNotifications={() => webkit.messageHandlers.menu.postMessage('notifications')}/>;
    case 'notifications': return <section id="aiw-notifications-dropdown" role="dialog" aria-label="通知"
      className="dropdown-surface aiw-notifications-popover">
      <WorkspaceNotifications initialEntry={data.initialEntry} onBack={data.fromProfile ? () => send('escape') : undefined}/>
    </section>;
    case 'chatSettings':
    case 'approval':
    case 'model': return <ComposerMenuContent data={data} send={send}/>;
    case 'history':
    case 'choice': return <ChoiceMenu data={data} onSelect={send}/>;
    case 'tabs': return <TabListMenu data={data} onSelect={send} onClose={onClose}/>;
    case 'space': {
      const spaces = data.spaces.map(({name,icon,agentRunning,agentHub}) => ({name, agentRunning, agentHub, icon:spaceIconByName[icon] || icon}));
      return <SpaceContext.Provider value={{ ...data, spaces, selectSpace:send }}>
        <SpaceMenu mode={data.mode} hasGroups={data.hasGroups} onMode={send} onClose={onClose} onOverview={()=>send('overview')}
          setAll={open=>send(open?'expand':'collapse')} onCreate={()=>send('create')}
          onEdit={()=>send('edit')} onDelete={()=>send('delete')}/>
      </SpaceContext.Provider>;
    }
  }
}

// AppKit measures the actual menu before showing it, then caps it to the display.
Object.assign(window, {renderMenu(data:MenuData, dark:boolean) {
  document.documentElement.dataset.mode = dark ? 'dark' : 'light';
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  const host = document.getElementById('menu')!;
  host.classList.toggle('personalized-home', data.kind === 'notifications' || data.kind === 'model' || data.kind === 'chatSettings' || data.kind === 'approval');
  host.dataset.theme = dark ? 'dark' : 'light';
  if (data.kind === 'tabs') {
    document.documentElement.style.setProperty('--workspace-favicon', data.iconColor);
    for (const tab of data.tabs) if (tab.fileIcon) tab.fileIcon = fileImages['../../public'+tab.fileIcon];
  }
  flushSync(()=>root.render(<Content data={data}/>));
  const menu = document.querySelector<HTMLElement>('.dropdown-panel,.dropdown-surface')!;
  if (data.kind === 'chatHistory') return Math.ceil(menu.getBoundingClientRect().height);
  if (data.kind === 'notifications') return 460;
  if (data.kind === 'model' || data.kind === 'chatSettings' || data.kind === 'approval') {
    menu.querySelectorAll<HTMLImageElement>('.tb-model-openai').forEach(img => { img.src = openAiIcon; });
    (menu.querySelector<HTMLElement>('[aria-checked=true]') || menu.querySelector('button'))?.focus({preventScroll:true});
    return Math.ceil(menu.getBoundingClientRect().height);
  }
  if (data.kind === 'history') menu.querySelector<HTMLElement>('button:not(:disabled)')?.focus({preventScroll:true});
  if (data.kind === 'choice') menu.querySelector<HTMLElement>('[aria-checked=true]')?.focus({preventScroll:true});
  if (data.kind === 'tabs') {
    menu.querySelectorAll<HTMLImageElement>('img[data-site]').forEach(img => {
      const base = '../../public/site-icons/' + img.dataset.site;
      const source = (dark && siteImages[base+'-dark.png']) || siteImages[base+'.png'];
      if (source) img.src = source;
    });
    return Math.min(480, menu.scrollHeight);
  }
  return data.kind === 'ideas' ? 600 : menu.scrollHeight;
}, clearMenu() { flushSync(()=>root.render(null)); }});
window.addEventListener('keydown', event=>{
  if (spaceShortcut(event) === 'overview' && document.querySelector('.space-menu [aria-keyshortcuts="Alt+S"]')) {
    event.preventDefault();
    if (!event.repeat) send('overview');
    return;
  }
  if (event.key === 'Escape') {
    event.stopImmediatePropagation();
    send('escape');
  }
}, true);
