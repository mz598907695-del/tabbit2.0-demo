import {useChatMaterial} from './useChatMaterial';
import { detachedChat, detachChat, dockChat, showChatWindow, manageSkills, subscribeChat, readChat, updateChat } from './chatWindow';
import {createPortal} from 'react-dom';
import ComposerAddMenu from '../personalized-home-2-0/ComposerAddMenu';
import ChatPopover from './ChatPopover';
import PanelCloseButton from '../personalized-home-2-0/PanelCloseButton';
import {readModelSelection} from '../personalized-home-2-0/composer-models';
import {useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore} from 'react';
import {ArrowUp} from '../personalized-home-2-0/icons';
import {Cpu, X} from 'lucide-react';
import ComposerModeIcon from '../personalized-home-2-0/ComposerModeIcon';
import {ConversationSession} from '../personalized-home-2-0/ai-workspace/WorkspaceConversation';
import {initialConversationMessages, makeConversationExchange} from '../personalized-home-2-0/ai-workspace/workspace-conversation-data';
import {INITIAL_DATA, readWorkspaceData} from '../personalized-home-2-0/ai-workspace/workspace-data';
import './chat-sidebar.css';

const MIN_CHAT_WIDTH = 300;

function browserChatHost(origin) {
  return (document.documentElement.dataset.sideBySide==='true' && origin.closest('.vertical-workarea'))
    || origin.closest('.browser-content-row');
}

function DockedIcon(){return <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 18 18"
      aria-hidden="true"

    >
      <path
        d="M14.999997940395355,15.749998761581422C16.242639940395357,15.749998761581422,17.249997940395357,14.74263976158142,17.249997940395357,13.499998761581422L17.249997940395357,4.49999956158142C17.249997940395357,3.257359161581421,16.242639940395357,2.249999761581421,14.999997940395355,2.249999761581421L2.999999740395355,2.249999761581421C1.7573590403953552,2.249999761581421,0.7499999403953552,3.257359061581421,0.7499999403953552,4.49999956158142L0.7499999403953552,13.499998761581422C0.7499999403953552,14.74263976158142,1.7573593403953551,15.749998761581422,2.999999740395355,15.749998761581422L14.999997940395355,15.749998761581422ZM14.999997940395355,3.7499996615814206C15.414211940395354,3.7499996615814206,15.749997940395355,4.085785861581421,15.749997940395355,4.49999956158142L15.749997940395355,13.499998761581422C15.749997940395355,13.914212761581421,15.414211940395354,14.249998761581422,14.999997940395355,14.249998761581422L2.999999740395355,14.249998761581422C2.585785940395355,14.249998761581422,2.249999840395355,13.914212761581421,2.249999840395355,13.499998761581422L2.249999840395355,4.49999956158142C2.249999840395355,4.085786061581421,2.5857861403953555,3.7499996615814206,2.999999740395355,3.7499996615814206L14.999997940395355,3.7499996615814206ZM14.999999940395355,5.249999761581421C14.999999940395355,4.835786061581421,14.664212940395355,4.499999761581421,14.249999940395355,4.499999761581421L11.999999940395355,4.499999761581421C11.585786940395355,4.499999761581421,11.249999940395355,4.835786061581421,11.249999940395355,5.249999761581421L11.249999940395355,12.749998761581422C11.249999940395355,13.16421176158142,11.585786940395355,13.499998761581422,11.999999940395355,13.499998761581422L14.249999940395355,13.499998761581422C14.664212940395355,13.499998761581422,14.999999940395355,13.16421176158142,14.999999940395355,12.749998761581422L14.999999940395355,5.249999761581421Z"
        fillRule="evenodd"
        fill="currentColor"
      />
    </svg>}

function ScreenShotIcon(){return <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      width="16"
      height="16"
      viewBox="0 0 20 20"
      aria-hidden="true"

    >
      <g>
        <g>
          <path d="M16.666658235954287,4.16648268699646L16.666658235954287,5.83314918699646C16.666658235954287,6.29338668699646,17.039755235954285,6.66648268699646,17.499992235954284,6.66648268699646C17.960229235954284,6.66648268699646,18.333325235954284,6.29338668699646,18.333325235954284,5.83314918699646L18.333325235954284,4.16648268699646C18.333325235954284,3.5034410869964603,18.069743235954284,2.86774518699646,17.600903235954284,2.39890456699646C17.132063235954284,1.93006366699646,16.496366235954284,1.66648268699646,15.833325235954284,1.66648268699646L4.166659235954285,1.66648268699646C3.5036180359542843,1.66648268699646,2.867922035954285,1.93006351699646,2.3990811159542846,2.39890456699646C1.9302400659542847,2.8677454869964603,1.6666592359542847,3.5034414869964596,1.6666592359542847,4.16648268699646L1.6666592359542847,15.83314868699646C1.6666592359542847,16.49618968699646,1.9302402159542846,17.13188668699646,2.3990811159542846,17.60072668699646C2.8679217359542846,18.06956668699646,3.503617635954285,18.33314868699646,4.166659235954285,18.33314868699646L5.8333257359542845,18.33314868699646C6.293563235954284,18.33314868699646,6.666659235954285,17.96005268699646,6.666659235954285,17.49981568699646C6.666659235954285,17.03957868699646,6.293563235954284,16.666481686996462,5.8333257359542845,16.666481686996462L4.166659235954285,16.666481686996462C3.9456459359542846,16.666481686996462,3.7337469359542848,16.57862168699646,3.5774665359542848,16.42234068699646C3.421186135954285,16.26606168699646,3.3333258359542848,16.05416268699646,3.3333258359542848,15.83314868699646L3.3333258359542848,4.16648268699646C3.3333258359542848,3.94546868699646,3.4211862359542846,3.73357008699646,3.5774665359542848,3.57728998699646C3.733746635954285,3.42100968699646,3.945645235954285,3.33314928699646,4.166659235954285,3.33314928699646L15.833325235954284,3.33314928699646C16.054339235954284,3.33314928699646,16.266238235954283,3.42100958699646,16.422517235954285,3.57728998699646C16.578798235954284,3.73357038699646,16.666658235954287,3.94546938699646,16.666658235954287,4.16648268699646ZM8.577384835954284,8.577552586996461C8.902821935954286,8.252115486996459,9.430333535954285,8.252115486996459,9.755770535954285,8.577552586996461L15.590731235954285,14.41332668699646C15.916971235954284,14.25728968699646,16.280812235954286,14.16674468699646,16.666577235954286,14.16674468699646C18.047289235954285,14.16674468699646,19.166577235954286,15.28603368699646,19.166577235954286,16.66674468699646C19.166543235954286,18.04742768699646,18.047267235954283,19.16674568699646,16.666577235954286,19.16674568699646C15.285886235954285,19.16674568699646,14.166611235954285,18.04742768699646,14.166577235954284,16.66674468699646C14.166577235954284,16.28138668699646,14.256617235954284,15.91769068699646,14.412346235954285,15.59171268699646L13.333244235954284,14.51179668699646L12.253329235954284,15.59171268699646C12.409153235954285,15.91777168699646,12.499911235954285,16.28126168699646,12.499911235954285,16.66674468699646C12.499877235954285,18.04742768699646,11.380601735954285,19.16674568699646,9.999911235954285,19.16674568699646C8.619220135954285,19.16674568699646,7.499945035954284,18.04742768699646,7.4999112359542845,16.66674468699646C7.4999112359542845,15.28603368699646,8.619199135954284,14.16674468699646,9.999911235954285,14.16674468699646C10.385414935954286,14.16674468699646,10.748871635954284,14.257487686996459,11.074943435954285,14.41332668699646L12.154858235954284,13.33341168699646L8.577384835954284,9.75593738699646C8.251967335954284,9.43052028699646,8.252005935954283,8.902993886996459,8.577384835954284,8.577552586996461ZM16.910718235954285,8.577552586996461C17.236160235954287,8.25217648699646,17.763686235954285,8.25213598699646,18.089102235954286,8.577552586996461C18.414385235954285,8.902980086996461,18.414435235954286,9.43054078699646,18.089102235954286,9.75593738699646L16.255607235954287,11.58943438699646C15.930204235954285,11.91469368699646,15.402625235954284,11.91469368699646,15.077222235954284,11.58943438699646C14.751830235954285,11.26404168699646,14.751917235954284,10.73649568699646,15.077222235954284,10.41104868699646L16.910718235954285,8.577552586996461ZM9.999911235954285,15.83341168699646C9.539673735954285,15.83341168699646,9.166577735954284,16.206508686996457,9.166577735954284,16.66674468699646C9.166611535954285,17.12695368699646,9.539694635954284,17.500077686996462,9.999911235954285,17.500077686996462C10.460127735954284,17.500077686996462,10.833210835954285,17.12695368699646,10.833244235954284,16.66674468699646C10.833244235954284,16.206508686996457,10.460148735954284,15.83341168699646,9.999911235954285,15.83341168699646ZM16.666577235954286,15.83341168699646C16.206339235954285,15.83341168699646,15.833244235954284,16.206508686996457,15.833244235954284,16.66674468699646C15.833277235954284,17.12695368699646,16.206360235954286,17.500077686996462,16.666577235954286,17.500077686996462C17.126794235954286,17.500077686996462,17.499877235954287,17.12695368699646,17.499910235954285,16.66674468699646C17.499910235954285,16.206508686996457,17.126814235954285,15.83341168699646,16.666577235954286,15.83341168699646Z" fillRule="evenodd" fill="currentColor" />
        </g>
      </g>
    </svg>}

export default function ChatSidebar({open,onClose,overview=false}) {
  const [width,setWidth]=useState(MIN_CHAT_WIDTH);
  const [initialSelection] = useState(readModelSelection);
  const {draft='',history=INITIAL_DATA.chats,current=null,selection=initialSelection,mode='chat',policy=0,reference=''} =
    useSyncExternalStore(subscribeChat, readChat);
  const [panel,setPanel]=useState('');
  const anchor=useRef(null);
  const closePanel=useCallback(()=>setPanel(''),[]);
  useLayoutEffect(()=>{if(!open) closePanel()},[open,closePanel]);
  const model=selection.multiple?selection.models.length+' 个模型':selection.models[0]==='Auto'?'默认':selection.models[0];
  const [category,setCategory]=useState('');
  const referenceFrame=useRef(null);
  const [retainedCategory,setRetainedCategory]=useState('');
  useLayoutEffect(()=>{
    if(category){setRetainedCategory(category);return;}
    if(!retainedCategory) return;
    // Keep results mounted during collapse, including when the transition reverses.
    const animations=referenceFrame.current?.getAnimations() ?? [];
    if(!animations.length){setRetainedCategory('');return;}
    let cancelled=false;
    Promise.allSettled(animations.map(animation=>animation.finished)).then(()=>{
      if(!cancelled) setRetainedCategory('');
    });
    return ()=>{cancelled=true};
  },[category,retainedCategory]);
  const fileInput=useRef(null);
  const folderInput=useRef(null);
  const composer=useRef(null);
  useLayoutEffect(()=>{
    if(!open) setCategory('');
    if(!category) return;
    const outside=e=>{if(!composer.current?.contains(e.target)) setCategory('')};
    window.addEventListener('pointerdown',outside,true);
    return ()=>window.removeEventListener('pointerdown',outside,true);
  },[category,open]);
  function addReference(label){
    updateChat({reference:label});
    setCategory('');
    input.current?.focus({preventScroll:true});
  }
  function filePicked(event){
    const files=[...event.target.files];
    if(files.length) addReference(files[0].webkitRelativePath?.split('/')[0] || files.map(file=>file.name).join('、'));
    event.target.value='';
  }
  const input=useRef(null);
  const resize=useRef(null);
  function trigger(name){
    return {'aria-haspopup':name==='历史'||name==='搜索'?'dialog':'menu','aria-expanded':panel===name,onClick:event=>{
      setCategory('');
      anchor.current=event.currentTarget;
      setPanel(previous=>previous===name?'':name);
    }};
  }
  function saveThread(item, change = {}){
    updateChat({history:[item,...history.filter(row=>row.id!==item.id)],current:item,...change});
  }
  function createWorkspaceItem(collection,item){
    const key='personalized-home-2-0-ai-workspace-demo-v1';
    const data=readWorkspaceData();
    data[collection].unshift(item);
    const newValue=JSON.stringify(data);
    localStorage.setItem(key,newValue);
    // Other windows receive this automatically. Notify the workspace in this window too.
    window.dispatchEvent(new StorageEvent('storage',{key,newValue}));
  }
  const messages=current && (current.messages ?? initialConversationMessages(current));
  function submit(e){
    e.preventDefault();
    if(!draft.trim()) return;
    const query=draft.trim();
    const thread=current ?? {id:crypto.randomUUID(),title:query,type:mode==='local'?'local':'cloud'};
    const exchange=makeConversationExchange({query,reference,mode:mode==='chat'?'对话':'任务'},crypto.randomUUID());
    saveThread({...thread,date:'刚刚',messages:[...(messages ?? []),...exchange]},{draft:'',reference:''});
    setPanel('');
  }
  const limit=value=>setWidth(Math.min(600,Math.max(MIN_CHAT_WIDTH,value)));
  function panelData(){
    if(panel==='历史'||panel==='搜索') return {kind:'chatHistory',search:panel==='搜索',rows:history.map(({title,date})=>({title,date}))};
    if(panel==='切换模型') return {kind:'model',selection};
    return {kind:'chatSettings',mode,policy};
  }
  function select(action){
    if(action?.selection) updateChat({selection:action.selection});
    if(typeof action!=='number') return;
    if(panel==='历史'||panel==='搜索') updateChat({current:history[action]});
    else if(action===3){setCategory('skills');return}
    else if(action>=4) updateChat({policy:action-4});
    else updateChat({mode:['chat','cloud','local'][action]});
    input.current?.focus({preventScroll:true});
  }
  const marker=useRef(null);
  // Move the same portal into the modal layer. Keeping its container stable
  // preserves the conversation, editor and scroll position across switches.
  const [mount]=useState(()=>{
    const node=document.createElement('div');
    node.className='chat-mount';
    return node;
  });
  const [host,setHost]=useState(null);
  const [theme,setTheme]=useState(document.documentElement.dataset.mode);
  useLayoutEffect(()=>{
    const observer=new MutationObserver(()=>setTheme(document.documentElement.dataset.mode));
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-mode']});
    return ()=>observer.disconnect();
  },[]);
  useLayoutEffect(()=>{
    const locate=()=>{
      const origin=marker.current;
      const target=detachedChat ? origin.closest('.chat-window')
        : overview ? origin.closest('.glass-surface').querySelector(':scope > .space-overview')
        : browserChatHost(origin);
      if (!target || target===mount.parentElement) return;
      target.append(mount);
      setHost(target);
      closePanel();
    };
    locate();
    const observer=new MutationObserver(locate);
    if (!overview && !detachedChat) observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-side-by-side']});
    return ()=>{observer.disconnect();mount.remove();};
  },[overview,mount,closePanel]);
  // The normal host determines the inset and width limit in each tab layout.
  useLayoutEffect(()=>{
    if (!overview) return;
    const origin=marker.current;
    const browser=origin.closest('.browser-window');
    const area=browserChatHost(origin);
    const sync=()=>{
      mount.style.setProperty('--chat-inset',innerHeight-area.clientHeight+'px');
      const leftInset=browser.clientWidth-area.clientWidth;
      mount.style.setProperty('--chat-limit',(innerWidth-leftInset)*.55+'px');
    };
    sync();
    const observer=new ResizeObserver(sync);
    observer.observe(area);
    return ()=>observer.disconnect();
  },[overview,mount]);
  useChatMaterial(composer,host,open);
  useLayoutEffect(()=>{
    if(detachedChat && host) void showChatWindow();
  },[host]);
  return <><span hidden ref={marker}/>{host && createPortal(
    <aside className="chat-side" data-tauri-drag-region data-open={open} aria-hidden={!open} inert={!open} aria-label="Chat 侧栏" data-detached={detachedChat} style={{'--chat-width':width+'px'}}
    onKeyDown={e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!e.nativeEvent.isComposing){e.preventDefault();e.stopPropagation();if(category){setCategory('');input.current?.focus()}else if(panel)setPanel('');else onClose()}}}>
    <div className="chat-inner" data-tauri-drag-region>
    {!detachedChat && <div className="chat-resize" role="separator" aria-label="调整 Chat 侧栏宽度" aria-orientation="vertical" tabIndex={0} aria-valuenow={width} aria-valuemin={MIN_CHAT_WIDTH} aria-valuemax={600}
      onPointerDown={e=>{resize.current={x:e.clientX,width:e.currentTarget.parentElement.offsetWidth};e.currentTarget.setPointerCapture(e.pointerId)}}
      onLostPointerCapture={()=>resize.current=null}
      onPointerMove={e=>{if(resize.current)limit(resize.current.width+resize.current.x-e.clientX)}}
      onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')limit(width+(e.key==='ArrowLeft'?12:-12))}}/>}
    <header data-tauri-drag-region>
      {current&&<button title="新对话" onClick={()=>{updateChat({current:null});setPanel('')}}><ComposerModeIcon name="newChat"/></button>}
      <button title="历史对话" aria-pressed={panel==='历史'} {...trigger('历史')}><ComposerModeIcon name="icon-shizhong_3"/></button>
      <button title="对话目录与搜索" aria-pressed={panel==='搜索'} {...trigger('搜索')}><ComposerModeIcon name="icon-sousuo"/></button>
      <button title={detachedChat?'停靠':'弹出独立窗口'} onClick={detachedChat?dockChat:detachChat}>{detachedChat?<DockedIcon/>:<ComposerModeIcon name="icon-xuanfu"/>}</button>
      <PanelCloseButton label={detachedChat?'关闭 Chat 窗口':'关闭 Chat 侧栏'} onClose={onClose}/>
    </header>
    <div className={current ? "chat-scroll chat-thread personalized-home" : "chat-scroll"} data-theme={theme} data-tauri-drag-region>
      {!current && panel!=='搜索' && panel!=='历史' && <span className="chat-empty-logo" aria-hidden="true"/>}
      {current&&<ConversationSession key={current.id} conversation={current} active={open}
        onCreate={createWorkspaceItem} sidebar={{
          messages,
          onChange:next=>saveThread({...current,messages:next}),
          onBranch:branch=>saveThread({...current,id:crypto.randomUUID(),title:current.title+' · 分支',date:'刚刚',messages:branch})
        }}/>}
    </div>
    {open && panel && <ChatPopover key={panel} anchor={anchor.current} data={panelData()} onAction={select} onClose={closePanel}/>}
    <form className="chat-composer" ref={composer} onSubmit={submit}>
      <input hidden ref={fileInput} type="file" multiple onChange={filePicked}/>
      <input hidden ref={folderInput} type="file" webkitdirectory="" onChange={filePicked}/>
      <div ref={referenceFrame} inert={!category} aria-hidden={!category} className="chat-references personalized-home" data-theme={theme} data-open={Boolean(category)}>
        <div className="chat-references-body" onKeyDown={event=>{
          if(event.key==='Enter' && event.target.type==='search' && !event.nativeEvent.isComposing) event.preventDefault();
        }}>
          {(category||retainedCategory)&&<ComposerAddMenu active={Boolean(category)} mode={mode} initialCategory={category||retainedCategory}
            onReferences={items=>addReference(items.length===1?items[0].title:`${items.length} 个标签页`)}
            onFiles={()=>fileInput.current?.click()} onFolder={()=>folderInput.current?.click()}
            onSkill={item=>addReference(item.name)}
            onManage={()=>{setCategory('');manageSkills()}}/>}
        </div>
      </div>
      {reference&&<button type="button" className="chat-reference-chip" onClick={()=>updateChat({reference:''})}><span>{reference}</span><X/></button>}
      <textarea ref={input} value={draft} onFocus={()=>setCategory('')} onChange={e=>updateChat({draft:e.target.value})} placeholder={mode==='chat'?'在页面划词，或截图提问':mode==='cloud'?'描述你的云端任务':'描述你的本地任务'} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&!e.shiftKey)submit(e)}}/>
      <footer>
        <button type="button" title="添加引用内容" aria-expanded={Boolean(category)} onClick={()=>{closePanel();setCategory(category?'':'all')}}><ComposerModeIcon name={category?'close':'icon-tiji'}/></button>
        <button type="button" title="输入设置" {...trigger('输入设置')}><ComposerModeIcon name="icon-kongzhi"/></button>
        <button type="button" title={'切换模型 · '+model} {...trigger('切换模型')}><Cpu/></button>
        <button type="button" title="截图对话" onClick={()=>{updateChat({reference:'页面截图（演示）'});input.current.focus()}}><ScreenShotIcon/></button>
        <button type="submit" title="发送"><ArrowUp/></button>
      </footer>
    </form>
    </div>
  </aside>,mount)}</>;
}
