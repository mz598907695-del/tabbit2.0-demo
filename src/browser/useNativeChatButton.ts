import { useLayoutEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { nativeMac } from '../nativeSurfaces';

export function useNativeChatButton(mode: string, overview: boolean, chatOpen: boolean) {
  const selector = overview ? (chatOpen ? null : '.space-overview > .chat-button') : '.address-row .chat-button';
  useLayoutEffect(() => {
    if (!nativeMac || !selector) return;
    const button = document.querySelector<HTMLButtonElement>(selector);
    if (!button) return;
    const row = button.closest('.address-row');

    let active = true;
    let previous = '';
    const sync = () => {
      const { left, top, width, height } = button.getBoundingClientRect();
      const layout = width && height ? [left, top, width, height, window.innerWidth] : null;
      // AppKit measures from the bottom even on height-only window resizes.
      const key = JSON.stringify([layout,window.innerHeight]);
      if (key === previous) return;
      previous = key;
      void invoke('chat_button', { layout }).then(() => {
        if (active) button.toggleAttribute('data-native', !!layout);
      }).catch(() => button.removeAttribute('data-native'));
    };
    const size = new ResizeObserver(sync);
    size.observe(button);
    if (row) size.observe(row);
    const layout = new MutationObserver(sync);
    layout.observe(document.documentElement, { attributes:true, attributeFilter:['data-side-by-side'] });
    window.addEventListener('resize', sync);
    sync();
    return () => {
      active = false;
      size.disconnect();
      layout.disconnect();
      window.removeEventListener('resize', sync);
      button.removeAttribute('data-native');
      void invoke('chat_button', { layout:null }).catch(() => {});
    };
  }, [mode, selector]);
}
