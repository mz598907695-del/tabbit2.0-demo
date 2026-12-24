import { memo, useLayoutEffect, useRef, type CSSProperties } from 'react';
import './task-tab-motion.css';

// 任务标签动画对比 · 方案 2. Each theme's 8×8 sheet contains 61.12
// frames of the original sweep, played at 70% of its 60 fps rate.
const sweep = Array.from({length:62}, (_, frame) => ({
  offset:frame/61.12, easing:'steps(1,end)',
  backgroundPosition:`${frame%8*100/7}% ${Math.floor(frame/8)*100/7}%`,
}));
const perimeter = (w:number,h:number,r:number) => 2*(w+h-4*r)+2*Math.PI*r;
const baseline = perimeter(234,32,16);
const segments = Array.from({length:40}, (_,i) => {
  const u = (i+.5)/40;
  const a = u < .5 ? 'var(--trail-start)' : 'var(--trail-mid)';
  const b = u < .5 ? 'var(--trail-mid)' : 'var(--trail-end)';
  return <rect key={i} className="task-trail-segment" pathLength={1000}
    stroke={`color-mix(in srgb, ${a}, ${b} ${(u*2%1)*100}%)`}
    opacity={Math.min(1,u/.45,(1-u)/.45)}
    style={{'--segment':i} as CSSProperties}/>;
});

export default memo(function TaskTabMotion() {
  const layer = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const node = layer.current!;
    const plane = node.querySelector('span > i')!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const animation = plane.animate(sweep, {duration:61.12/60*1000/.7, iterations:Infinity});
    const sync = () => {
      if (reduced.matches) { animation.pause(); animation.currentTime = 580; }
      else animation.play();
    };
    sync();
    reduced.addEventListener('change',sync);
    const observer = new ResizeObserver(() => {
      const w = node.clientWidth, h = node.clientHeight;
      if (!w || !h) return;
      const r = Math.min(w/2,h/2,parseFloat(getComputedStyle(node).borderRadius));
      node.style.setProperty('--lap', Math.max(1000,4000*perimeter(w,h,r)/baseline)+'ms');
    });
    observer.observe(node);
    return () => { animation.cancel(); observer.disconnect(); reduced.removeEventListener('change',sync); };
  }, []);
  return <span ref={layer} className="task-tab-motion" aria-hidden="true">
    <span><i/></span>
    <svg width="100%" height="100%" fill="none" strokeWidth=".5">
      <rect className="task-trail-base" opacity=".08"/>
      <g style={{filter:'blur(4.5px)'}}>{segments}</g>
      {segments}
    </svg>
  </span>;
});
