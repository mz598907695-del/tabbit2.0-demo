import { Fragment, useImperativeHandle, useRef, type Ref } from 'react';
import {
  ArrowLeft, ArrowRight, ArrowUp, AtSign, EllipsisVertical, MessageCircle,
  PanelLeft, Plus, Puzzle, Search, SquarePen, Star, Trash2,
} from 'lucide-react';
import { SpaceOverviewIcon } from '../browser/BrowserIcons';
import { processedSiteIcons } from '../siteIcons';
import { spaceIconByName } from '../spaceIcons';
import './guide-artwork.css';

export type ArtworkHandle = { paint:(seconds:number) => void };
type Scene = 'spaces' | 'layout' | 'web';

const work = 1;
const spaces = [
  { icon:spaceIconByName['书本'], tabs:['claude','google','dribbble','notion'] },
  { icon:spaceIconByName['公文包'], tabs:['notion','figma','github','claude'] },
  { icon:spaceIconByName['灯泡'], tabs:['dribbble','claude','figma','google'] },
];
const bookmarks = ['notion','figma','claude','github'];
const cardX = (index:number) => 51 + index * 79;

function MiniBrowser({ scene, index = work }:{ scene:Scene; index?:number }) {
  const tabs = spaces[index].tabs;
  return <div className="mini-space">
    <div className="mini-window">
      <div className="ms-side">
        <div className="ms-controls"><i/><i/><i/><PanelLeft/></div>
        <span className="ms-tab ms-current"><i/><b/></span>
        {tabs.map(id => <span className="ms-tab" key={id}><img alt="" src={processedSiteIcons[id]}/><b/></span>)}
        <div className="ms-switch">
          {spaces.map(({icon}, i) => i === index ? <img alt="" key={i} src={icon}/> : <i key={i}/>)}
          <span><SpaceOverviewIcon size={10}/></span>
        </div>
      </div>
      <div className="ms-page">
        {scene === 'layout' && <div className="ms-surface"/>}
        <div className="ms-tools">
          <ArrowLeft/><ArrowRight/>
          <b>
            {scene === 'layout' && <><Search/><span/><Star/></>}
            {scene === 'web' && <><span/><em/></>}
          </b>
          <Puzzle/><i/><EllipsisVertical/>
        </div>
        {scene === 'layout' && <div className="ms-bookmarks">
          {bookmarks.map(id => <span key={id}><img alt="" src={processedSiteIcons[id]}/><b/></span>)}
        </div>}
        <div className="ms-center">
          <div className="ms-logo"/>
          <div className="ms-composer"><b/><span><AtSign/><MessageCircle/></span><i><ArrowUp/></i></div>
          <div className="ms-sites">{tabs.map(id => <img key={id} alt="" src={processedSiteIcons[id]}/>)}</div>
        </div>
        {scene === 'web' && <div className="web-article">
          <div className="web-head"><i/><b/><b/><b/></div>
          <div className="web-land"><i/></div>
          <div className="web-copy"><b/><i/><i/></div>
        </div>}
      </div>
    </div>
  </div>;
}

function SpaceOverview() {
  return <>
    <div className="ms-menu"><Plus/><SquarePen/><Trash2/></div>
    <div className="ms-tip">{spaces.map(({icon}) => <img key={icon} alt="" src={icon}/>)}</div>
    <div className="ms-touch"/>
    <svg className="ms-cursor" viewBox="0 0 16 20">
      <path fill="#18191b" stroke="white" strokeWidth="1.4" strokeLinejoin="round"
        d="M1 1v14.2l4.1-3.3 3.1 6.9 3.3-1.5-3.2-6.8h5.9z"/>
    </svg>
    {spaces.map(({icon}, index) => <Fragment key={icon}>
      <MiniBrowser scene="spaces" index={index}/>
      <div className="ms-name" style={{ left:cardX(index) }}><img alt="" src={icon}/></div>
      <div className="ms-outline" style={{ left:cardX(index) }}/>
    </Fragment>)}
  </>;
}

const lerp = (start:number, end:number, amount:number) => start + (end - start) * amount;
function ease(t:number, start:number, end:number) {
  const x = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

// Sample the same cubic-bezier curves the browser uses for opening and closing the overview.
function cubic(x1:number, y1:number, x2:number, y2:number) {
  const point = (v:number, a:number, b:number) => 3*v*(1-v)*((1-v)*a+v*b) + v*v*v;
  return (t:number, start:number, end:number) => {
    if (t <= start) return 0;
    if (t >= end) return 1;
    const x = (t-start) / (end-start);
    let lo = 0, hi = 1;
    for (let i=0; i<16; i++) {
      const mid = (lo+hi)/2;
      if (point(mid,x1,x2) < x) lo = mid;
      else hi = mid;
    }
    return point((lo+hi)/2,y1,y2);
  };
}
const focusEase = cubic(.40,0,.22,1);
const foldEase = cubic(.42,.04,.24,1);
const growEase = cubic(.38,.06,.24,1);

// Cache only the current scene's styles at mount. Paint never reads layout or updates React state.
const styleOf = (root:Element, selector:string) => root.querySelector<HTMLElement | SVGElement>(selector)!.style;
const transform = (x:number,y:number,scale:number) => `translate3d(${x}px,${y}px,0) scale(${scale})`;

function spaceMotion(root:HTMLElement) {
  const haze = styleOf(root,'.ms-haze'), menu = styleOf(root,'.ms-menu'), tip = styleOf(root,'.ms-tip');
  const pointer = styleOf(root,'.ms-cursor'), touch = styleOf(root,'.ms-touch');
  const labels = root.querySelectorAll<HTMLElement>('.ms-name');
  const outlines = root.querySelectorAll<HTMLElement>('.ms-outline');
  const panes = Array.from(root.querySelectorAll<HTMLElement>('.mini-space'), (node,i) => ({
    shell:node.style, label:labels[i].style, outline:outlines[i].style, entry:styleOf(node,'.ms-switch span'),
  }));

  // The 200 × 120 miniature is centered on a 260 × 120 stage. Anchor the zoom on the four rings.
  const cx = 130, cy = 60, full = .91, small = .34, zoom = 1.65;
  const iconX = 18 + 48*zoom, iconY = 78;
  const focusX = iconX + (100-48)*zoom, focusY = iconY + (60-106)*zoom;
  let previous = 0, from = work;
  return (t:number) => {
    // Start each six-second loop on the space selected by the previous one.
    if (previous > 5.3 && t < .5) from = (from + 1) % spaces.length;
    previous = t;
    const to = (from + 1) % spaces.length;
    const focus = focusEase(t,.28,1.2), fold = foldEase(t,1.82,2.61), grow = growEase(t,4.53,5.2);
    const active = ease(t,1.01,1.27) * (1-ease(t,1.76,1.95));
    const click = ease(t,1.55,1.68) - ease(t,1.7,1.88);
    const confirm = ease(t,4.20,4.34) - ease(t,4.37,4.53);
    const reveal = ease(t,2.32,2.69) * (1-ease(t,4.42,4.66));
    const controls = ease(t,2.15,2.68) * (1-ease(t,4.41,4.76));
    const mark = ease(t,2.35,2.72) * (1-ease(t,4.42,4.62));
    const select = ease(t,3.6,3.96);
    panes.forEach(({ shell, label, entry, outline },i) => {
      const origin = i === from, target = i === to;
      let x:number, y:number, scale:number, opacity = 1;
      if (origin) {
        x = lerp(lerp(cx,focusX,focus),cardX(i),fold);
        y = lerp(lerp(cy,focusY,focus),cy,fold);
        scale = lerp(lerp(full,zoom,focus),small,fold);
      } else {
        // The two other spaces emerge from their own dots and settle on the same baseline.
        const delay = target ? .055 : 0;
        const f = focusEase(t,1.965+delay,2.63+delay);
        const lift = Math.sin(f * Math.PI);
        x = lerp(18+(10+11*i)*zoom,cardX(i),f);
        y = lerp(iconY,cy,f) - lift*9;
        scale = small * (.13 + .87*f + .058*lift);
        opacity = ease(t,2.02+delay,2.25+delay);
      }
      if (target) {
        x = lerp(x,cx,grow);
        y = lerp(y,cy,grow);
        scale = lerp(scale,full,grow);
      } else {
        const out = focusEase(t,4.53,4.97);
        x = lerp(x,cx,out*.28);
        y += out*7;
        scale *= 1-.29*out;
        opacity *= 1-ease(t,4.53,4.86);
      }
      shell.transform = transform(x-scale*100,y-scale*60,scale);
      shell.opacity = String(opacity);
      shell.zIndex = origin && t < 2.7 ? '3' : target ? '2' : '1';
      label.opacity = String(reveal);
      label.transform = `translate3d(-50%,${(1-reveal)*3}px,0)`;
      outline.opacity = String(mark * (origin ? 1-select : target ? select : 0));
      entry.setProperty('--active',String(origin ? active : 0));
      entry.transform = `scale(${origin ? 1-.12*click : 1})`;
    });

    haze.opacity = String(ease(t,1.8,2.46) * (1-ease(t,4.52,5.08)));
    menu.opacity = String(controls);
    menu.transform = `translate3d(-50%,${-5*(1-controls)}px,0)`;
    const appear = ease(t,1.075,1.32) * (1-ease(t,1.7,1.9));
    tip.opacity = String(appear);
    tip.transform = `translateY(${3*(1-appear)}px)`;

    const enter = ease(t,.42,1.25), hold = focusEase(t,1.87,2.63), travel = focusEase(t,3.06,4.09);
    const x = lerp(lerp(lerp(163,iconX,enter),cardX(from),hold),cardX(to),travel);
    const y = lerp(lerp(lerp(51,iconY,enter)-7*Math.sin(enter*Math.PI),cy,hold),cy,travel)-10*Math.sin(travel*Math.PI);
    pointer.opacity = String(ease(t,.33,.62) * (1-ease(t,4.46,4.73)));
    pointer.transform = transform(x-1,y-1,1-.23*(click+confirm));
    const tap = t < 2.6 ? ease(t,1.66,2.06) : ease(t,4.32,4.71);
    touch.opacity = String(tap === 0 ? 0 : .48*(1-tap));
    touch.transform = transform(t < 2.6 ? iconX : cardX(to),t < 2.6 ? iconY : cy,tap*1.65+.24);
  };
}

function layoutMotion(root:HTMLElement) {
  const shell = styleOf(root,'.mini-space'), controls = styleOf(root,'.ms-controls svg');
  const tools = styleOf(root,'.ms-tools'), favorites = styleOf(root,'.ms-bookmarks'), frame = styleOf(root,'.ms-surface');
  return (t:number) => {
    const zoom = focusEase(t,.42,1.38) * (1-growEase(t,3.45,4.37));
    const attach = foldEase(t,1.3,2.62) * (1-focusEase(t,5.1,5.92));
    const address = focusEase(t,1.23,2.47) * (1-focusEase(t,5.17,5.94));
    const settled = ease(t,1.93,2.63) * (1-ease(t,5.08,5.58));
    const scale = lerp(.91,1.22,zoom);
    root.style.setProperty('--closeup',String(zoom));
    shell.transform = transform(130-100*scale,lerp(5.4,.5,zoom),scale);
    // Keep the sidebar in place as the content surface expands to include both rows.
    controls.transform = `translateX(${lerp(-17,0,address)}px)`;
    tools.left = lerp(-24,0,address)+'px';
    tools.top = lerp(-2,0,address)+'px';
    favorites.left = lerp(-5,0,attach)+'px';
    favorites.top = lerp(15,18,attach)+'px';
    frame.top = lerp(32,0,attach)+'px';
    tools.setProperty('--divider',String(settled));
    favorites.setProperty('--divider',String(settled));
    tools.setProperty('--field',String(address));
  };
}

function webMotion(root:HTMLElement) {
  const shell = styleOf(root,'.mini-space'), field = styleOf(root,'.ms-tools b');
  const main = styleOf(root,'.ms-center'), article = styleOf(root,'.web-article');
  return (t:number) => {
    const typing = ease(t,.3,.7) * (1-ease(t,2.2,2.65));
    const on = focusEase(t,2.19,2.84) * (1-ease(t,5.18,5.7));
    const length = focusEase(t,.62,1.95) * (1-ease(t,5.18,5.69));
    field.setProperty('--typed',length*42+'px');
    field.setProperty('--caret',String(typing));
    field.boxShadow = `0 0 0 1px rgba(41,101,230,${typing*.6})`;
    main.opacity = String(1-on);
    article.opacity = String(on);
    article.transform = `translateY(${(1-on)*6}px)`;
    const focus = focusEase(t,.28,1.04) * (1-focusEase(t,2.3,3.05));
    root.style.setProperty('--closeup',String(focus));
    const scale = lerp(.91,1.63,focus);
    // Center the address field without dropping the top edge of the browser.
    shell.transform = transform(130-lerp(100,124.5,focus)*scale,5.4,scale);
  };
}

const scenes = ['spaces','layout','web'] as const;
const motion = { spaces:spaceMotion, layout:layoutMotion, web:webMotion };

export default function GuideArtwork({ index, ref }:{ index:number; ref:Ref<ArtworkHandle> }) {
  const root = useRef<HTMLDivElement>(null);
  const scene = scenes[index];
  useImperativeHandle(ref, () => {
    const paint = motion[scene](root.current!);
    paint(0);
    return { paint };
  }, [scene]);
  return <div key={scene} ref={root} className="guide-artwork" data-scene={scene} aria-hidden="true">
    {scene === 'spaces' && <div className="ms-haze"/>}
    <div className="deck">
      {scene === 'spaces' ? <SpaceOverview/> : <MiniBrowser scene={scene}/>}
    </div>
  </div>;
}
