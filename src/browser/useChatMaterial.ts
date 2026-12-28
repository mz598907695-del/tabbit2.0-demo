import {useLayoutEffect, type RefObject} from 'react';
import {invoke} from '@tauri-apps/api/core';
import {nativeMac} from '../nativeSurfaces';

export function useChatMaterial(composer:RefObject<HTMLFormElement|null>, host:HTMLElement|null, open:boolean) {
  useLayoutEffect(()=>{
    const form = composer.current;
    const side = form?.closest<HTMLElement>('.chat-side');
    const fill = document.querySelector<HTMLElement>('.glass-surface > .container-fill');
    if (!nativeMac || !form || !side || !host || !open) return;
    let active = true;
    let last = '';
    function sync() {
      if (!active || !form || !side) return;
      const {x,y,width,height} = form.getBoundingClientRect();
      const style = getComputedStyle(form);
      const scale = Number(style.getPropertyValue('--content-corner-scale')) || 1;
      const radius = parseFloat(style.borderBottomLeftRadius) / scale;
      const top = form.querySelector('.chat-references[data-open=true]') ? parseFloat(style.borderTopLeftRadius) : radius;
      const opacity = Number(getComputedStyle(side).opacity);
      const layout = [x,y,width,height,innerWidth,radius,opacity,top];
      const key = layout.join(',');
      if (key === last || width < 2 * radius || !height) return;
      last = key;
      void invoke('chat_composer',{layout}).then(()=>{
        if (!active || last !== key) return;
        form.setAttribute('data-native','');
        // Reveal AppKit through the theme layer, retaining a hint of wallpaper.
        if (fill) {
          const path = `M0 ${top} A${top} ${top} 0 0 1 ${top} 0 H${width-top} A${top} ${top} 0 0 1 ${width} ${top}
            V${height-radius} a${radius} ${radius} 0 0 1 -${radius} ${radius} H${radius} a${radius} ${radius} 0 0 1 -${radius} -${radius} Z`;
          const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><path d="${path}" fill-opacity="${opacity * .88}"/></svg>`;
          fill.style.mask = `linear-gradient(black,black) exclude,url("data:image/svg+xml,${encodeURIComponent(svg)}") ${x}px ${y}px / ${width}px ${height}px no-repeat`;
        }
      }).catch(()=>{
        if (active) {
          form.removeAttribute('data-native');
          fill?.style.removeProperty('mask');
        }
      });
    }
    const observer = new ResizeObserver(sync);
    observer.observe(form);
    observer.observe(side);
    side.addEventListener('transitionend',sync);
    window.addEventListener('resize',sync);
    sync();
    return ()=>{
      active = false;
      observer.disconnect();
      side.removeEventListener('transitionend',sync);
      window.removeEventListener('resize',sync);
      form.removeAttribute('data-native');
      fill?.style.removeProperty('mask');
      void invoke('chat_composer',{layout:null}).catch(()=>{});
    };
  },[composer,host,open]);
}
