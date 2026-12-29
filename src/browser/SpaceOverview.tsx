import {pageAt,requestPagePreview} from './WebPage';
import { useContext, useLayoutEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { waitForWallpaperMedia } from '../personalized-home-2-0/themes/wallpaper-video';
import { SpaceContext } from './SpaceContext';
import { spaceShortcut } from './spaceShortcuts';
import AgentPage from './AgentPage';
import { isAgentTab, agentTabPage, BOOKMARKS_TAB_ID, isNewTabId, tabStoreFor } from './tabs-data';
import { defaultSpaceGlass } from '../demoDefaults';
import { readFillPalette, resolveFillOpacity, resolveWallpaperOpacity, resolveMergedGradient } from '../themeFillPalette';
import { getBundledWallpaper } from '../personalized-home-2-0/themes/officialWallpapers';
import { readSpaceAppearance } from '../personalized-home-2-0/themes/space-appearance-values';
import { resolveThemeSource } from '../themeSelection';
import { brandMarkColor, spaceColors, workspaceFaviconColor } from '../spaceColors';
import { tabAddressFor } from '../tabAddresses';
import SpaceIcon from '../SpaceIcon';
import { ChatButton } from './BrowserToolbar';
import { HorizontalTabPreview } from './HorizontalTabs';
import OverviewToolbar, { type OverviewAction, type ToolbarPoint } from './OverviewToolbar';
import { observeOverviewGlow } from './overviewGlow';
import './SpaceOverview.css';

const easing = 'cubic-bezier(.2,.78,.22,1)';
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Copy the rendered shell without mounting extra home pages, media players or event handlers.
function makeTemplate(browser: HTMLElement) {
  const shell = browser.cloneNode(true) as HTMLElement;
  shell.querySelectorAll('.app-update-notice, .release-guide-stack, .chat-mount').forEach(node => node.remove());
  // AppKit surfaces are outside the DOM. Use the web styles in snapshots.
  shell.querySelector('.chat-button[data-native]')?.removeAttribute('data-native');
  shell.querySelectorAll('.horizontal-tabs, .vertical-space-sidebar-layer, .glass-debug, .space-menu, .browser-theme-panel-host, .vertical-space-preview, .wallpaper-background-layers, .aiw-nav-host[aria-hidden="true"], .aiw-page-host[hidden], .space-indicator-tooltip, video, iframe, [role="dialog"]').forEach(node => node.remove());
  return shell;
}

// Freeze one decoded frame so zooming never scales a playing video or a live blur.
function wallpaperFrame(media: HTMLVideoElement | HTMLImageElement) {
  if (media instanceof HTMLImageElement) return media.cloneNode(false) as HTMLImageElement;
  if (media.readyState < 2 || !media.videoWidth) return null;
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(media.videoWidth, innerWidth * 2);
  canvas.height = Math.round(canvas.width * media.videoHeight / media.videoWidth);
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.drawImage(media, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function markCurrentSpace(switcher: Element, id: number) {
  switcher.querySelectorAll('[data-space-dot]').forEach(dot => {
    const current = dot.getAttribute('data-space-dot') === String(id);
    dot.querySelector<HTMLElement>('.space-indicator-image')!.style.cssText = current ? 'opacity:1' : 'opacity:0';
    dot.querySelector('i')!.style.cssText = current ? 'opacity:0' : 'opacity:1';
  });
}

const { SPACE_TABS, spaceTabLayouts, initialSpaceTab } = tabStoreFor('1');

function renderThumbnail(host: HTMLElement, template: HTMLElement, layer: Element | undefined, id: number, tab: string, liveMedia: HTMLVideoElement | HTMLImageElement | null) {
  const shell = template.cloneNode(true) as HTMLElement;
  if (layer) {
    const sidebar = layer.cloneNode(true) as HTMLElement;
    sidebar.hidden = false;
    shell.querySelector('.vertical-sidebar-stack')!.append(sidebar);
    markCurrentSpace(shell, id);
  }
  shell.querySelectorAll('[data-tauri-drag-region]').forEach(node => node.removeAttribute('data-tauri-drag-region'));
  shell.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
  const site = pageAt('1',id,tab);
  shell.querySelector<HTMLInputElement>('.address-input')!.value = site?.url ?? tabAddressFor(tab);
  const home = shell.querySelector<HTMLElement>('.persistent-new-tab')!;
  const page = shell.querySelector<HTMLElement>('.persistent-browser-page')!;
  home.hidden = !!site || !isNewTabId(tab);
  page.hidden = !home.hidden;
  if (home.hidden) {
    home.remove();
    if (site) {
      const image = new Image();
      image.alt = site.title;
      image.style.cssText = 'width:100%;height:100%;min-height:0;object-fit:cover;object-position:top left';
      page.replaceChildren(image);
      requestPagePreview(site.key,image);
    } else if (tab !== BOOKMARKS_TAB_ID) {
      page.replaceChildren();
      const group = (spaceTabLayouts.get(id) ?? SPACE_TABS[id]).groups[tab];
      if (group) {
        page.classList.add('group-page');
        const title = document.createElement('h1');
        title.textContent = group.label;
        page.append(title);
      }
    }
  } else {
    page.remove();
  }
  const wallpaper = getBundledWallpaper(localStorage.getItem('tabbit-glass-theme:' + id));
  const frame = liveMedia && wallpaperFrame(liveMedia);
  if (wallpaper || frame) {
    host.dataset.wallpaper = '';
    const still = frame || new Image();
    if (!frame && wallpaper && still instanceof HTMLImageElement) still.src = wallpaper.preview;
    still.className = 'overview-wallpaper';
    still.removeAttribute('style');
    if (!home.hidden) {
      const clip = document.createElement('div');
      clip.className = 'overview-wallpaper-clip';
      clip.append(still);
      home.prepend(clip);
    } else {
      shell.prepend(still);
    }
    if (wallpaper) shell.style.setProperty('--overview-cover', 'url("' + wallpaper.preview + '")');
  }
  let color = defaultSpaceGlass(String(id)).color;
  try {
    const saved = JSON.parse(localStorage.getItem('tabbit-glass-space:' + id) || '{}');
    if (/^#[0-9a-f]{6}$/i.test(saved.color)) color = saved.color;
  } catch { /* Retain the preset for unreadable settings. */ }
  const spaceId = String(id);
  const mode = readSpaceAppearance(localStorage, spaceId, matchMedia('(prefers-color-scheme: dark)').matches);
  const accent = spaceColors.find(preset => preset.tintColor === color.toLowerCase())?.color ?? color;
  host.dataset.mode = mode;
  host.style.setProperty('--tab-theme-color', accent);
  const isWallpaper = resolveThemeSource(localStorage.getItem('tabbit-glass-theme:' + spaceId) || mode, localStorage.getItem('tabbit-glass-theme-source:' + spaceId)) === 'gallery';
  host.style.setProperty('--workspace-favicon', workspaceFaviconColor(color, mode === 'dark', isWallpaper));
  const logoColor = brandMarkColor(color);
  const homeStyle = shell.querySelector<HTMLElement>('.new-tab-page')?.style;
  homeStyle?.setProperty('--composer-send-fill', logoColor ?? null);
  homeStyle?.setProperty('--composer-send-icon', logoColor ? 'var(--color-text-white)' : null);
  shell.querySelectorAll<HTMLElement>('.brand-mark-default, .brand-mark-tinted').forEach(mark => {
    mark.classList.toggle('brand-mark-tinted', Boolean(logoColor));
    mark.classList.toggle('brand-mark-default', !logoColor);
    mark.style.setProperty('--brand-mark-color', logoColor ?? null);
  });
  shell.querySelectorAll<HTMLElement>('.home').forEach(node => {
    node.dataset.themeSource = isWallpaper ? 'gallery' : 'color';
    node.dataset.surfaceThemeColor = accent;
    node.dataset.backgroundTheme = localStorage.getItem('tabbit-glass-theme:' + spaceId) || mode;
  });
  shell.querySelectorAll<HTMLElement>('[data-theme]').forEach(node => { node.dataset.theme = mode; });
  const palette = readFillPalette(localStorage, spaceId);
  const { top, bottom } = resolveMergedGradient(color, mode, palette, spaceId);
  const opacity = resolveFillOpacity(color, mode, palette, 20, spaceId);
  shell.style.setProperty('--wallpaper-opacity', String(resolveWallpaperOpacity(spaceId) / 100));
  const base = mode === 'dark' ? '#141414' : '#fff';
  const stop = (value:string) => 'color-mix(in srgb, ' + value + ' ' + opacity + '%, ' + base + ')';
  shell.style.background = 'linear-gradient(' + stop(top) + ',' + stop(bottom) + ')';
  host.replaceChildren(shell);
}

type Props = {
  activeTabs: Record<number, string>;
  mountedSpaceIds: number[];
  chatOpen: boolean;
  onToggleChat: () => void;
  onClose: () => void;
  dialogOpen: boolean;
  onCreate: () => void;
  onEdit: (spaceId: number) => void;
  onClean: () => void;
  onUndo: () => void;
  undoCount: number;
};

// One damped oscillation, normalized to stop at the destination with zero
// velocity. The first peak carries the card about 5% past its resting point.
function spring(t: number) {
  const angle = 2 * Math.PI * Math.min(1, Math.max(0, t));
  const decay = .95;
  const displacement = Math.exp(-decay * angle) * (Math.cos(angle) + decay * Math.sin(angle));
  return (1 - displacement) / (1 - Math.exp(-decay * 2 * Math.PI));
}

// Both directions use the expanded grid as their layout. The compact layout
// has one centered card after cleanup, or the measured survivors before undo.
function animateCleanup(panel: HTMLDialogElement, items: HTMLButtonElement[], target: ToolbarPoint,
    beforeUndo?: Map<string, DOMRect>) {
  const gridElement = panel.querySelector('.overview-grid')!;
  const grid = getComputedStyle(gridElement);
  const bounds = gridElement.getBoundingClientRect();
  const centerX = bounds.left + bounds.width / 2;
  const centerY = (panel.clientHeight + parseFloat(grid.paddingTop) - parseFloat(grid.paddingBottom)) / 2;
  const height = items[0].getBoundingClientRect().height;
  const stackX = (centerX + target.x) / 2;
  const stackY = (target.y + centerY - height / 2) / 2 + 10;
  const timing: KeyframeAnimationOptions = {
    duration: 540, fill: 'both', direction: beforeUndo ? 'reverse' : 'normal',
  };
  // Measure the whole grid before starting any animations. The gathering and
  // flight overlap so the stack keeps moving instead of stopping at a keyframe.
  const layout = items.map(card => ({
    card, rect:card.getBoundingClientRect(), kept:beforeUndo?.get(card.dataset.id!),
    moving:beforeUndo ? !beforeUndo.has(card.dataset.id!) : !card.hasAttribute('aria-current'),
  }));
  const count = layout.filter(item => item.moving).length;
  const smooth = (t:number) => {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
  };
  // Sample once for the compositor. A small wind-up becomes the landing
  // rebound when the same keyframes play backwards on undo.
  const path = Array.from({length:49}, (_, i) => {
    const t = i / 48;
    const windup = Math.sin(Math.PI * Math.min(1, t / .2)) ** 2;
    const gather = spring((t - .09) / .78);
    const fly = smooth((t - .43) / .57);
    const fold = gather * (1 - fly);
    const scale = (1 + .035 * windup - .39 * gather) * (1 - .97 * fly);
    const swing = Math.sin(Math.PI * Math.min(1, t / .5)) ** 2;
    return { shift:spring(t), windup, fold, fly, swing, scale, opacity:1 - smooth((t - .86) / .14) };
  });
  let index = 0;
  return layout.flatMap(({card, rect, kept, moving}) => {
    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    if (!moving) {
      const dx = (kept ? kept.x + kept.width / 2 : centerX) - x;
      const dy = (kept ? kept.y + kept.height / 2 : centerY) - y;
      return [card.animate(path.map(({shift}) => ({
        transform:`translate3d(${dx * shift}px,${dy * shift}px,0)`,
      })), timing)];
    }
    const spread = count === 1 ? 0 : index++ * 2 / (count - 1) - 1;
    const lean = Math.max(-1, Math.min(1, (x - stackX) / rect.width));
    const frames = path.map(({windup, fold, fly, swing, scale, opacity}) => {
      const dx = (stackX + spread * 10 - x) * fold + (target.x - x) * fly + lean * 8 * windup;
      const dy = (stackY + spread * 4 - y) * fold + (target.y - y) * fly + 7 * windup - 18 * swing;
      const angle = spread * 5 * fold + lean * 7 * swing;
      return {
        transform:`translate3d(${dx}px,${dy}px,0) scale(${scale}) rotate(${angle}deg)`,
        opacity,
      };
    });
    return [
      card.animate(frames, timing),
      card.querySelector('.overview-name')!.animate([
        {opacity:1}, {opacity:0, offset:.22}, {opacity:0},
      ], timing),
    ];
  });
}

export default function SpaceOverview({ activeTabs, mountedSpaceIds, chatOpen, onToggleChat, onClose, dialogOpen, onCreate, onEdit, onClean, onUndo, undoCount }: Props) {
  const { selectedSpace, selectSpace, visibleSpaceIds, spaces } = useContext(SpaceContext);
  const dialog = useRef<HTMLDialogElement>(null);
  const closing = useRef(false);
  const optionReleased = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const opening = useRef<Animation[]>([]);
  const settleCleanup = useRef<(() => void) | null>(null);
  const lastTarget = useRef<ToolbarPoint | null>(null);
  const cachedScroll = useRef(0);
  const [taskHosts, setTaskHosts] = useState<Map<number, Element>>(() => new Map());
  const [horizontalHosts, setHorizontalHosts] = useState<Map<number, Element>>(() => new Map());
  useLayoutEffect(() => observeOverviewGlow(dialog.current!), [visibleSpaceIds]);
  const cards = () => Array.from(dialog.current!.querySelectorAll<HTMLButtonElement>('.overview-card'));

  // The icon lifts first, then the preview unfolds along the same path.
  function animateCard(card: HTMLElement, index: number, returning = false) {
    const rect = card.getBoundingClientRect();
    const browser = dialog.current!.parentElement!.querySelector(':scope > .browser-window')!;
    const anchor = browser.querySelector('.space-switcher:not([hidden]) [data-space-dot="' + card.dataset.id + '"]')
      ?? browser.querySelector('.vertical-space-entry, .horizontal-tabs .space-container .space-icon')!;
    const dot = anchor.getBoundingClientRect();
    const x = dot.x + dot.width / 2 - rect.x - rect.width / 2;
    const y = dot.y + dot.height / 2 - rect.y - rect.height / 2;
    const move = (dx: number, dy: number) => 'translate(' + dx + 'px,' + dy + 'px)';
    const timing: KeyframeAnimationOptions = {
      duration: returning ? 360 : 430,
      delay: (returning ? 0 : 90) + Math.min(index, 7) * (returning ? 10 : 18),
      direction: returning ? 'reverse' : 'normal', fill: returning ? 'both' : 'backwards',
    };
    return [
      card.animate([
        { offset:0, transform:move(x,y), easing:'cubic-bezier(.4,0,.65,.8)' },
        { offset:.23, transform:move(x * .94,y * .82 - Math.sign(y) * 36), easing:'cubic-bezier(.27,.6,.28,1)' },
        { offset:.82, transform:move(-x * .006,-5), easing:'ease-out' },
        { transform:move(0,0) },
      ], timing),
      card.querySelector('.overview-seed')!.animate([
        { offset:0, transform: 'scale(.15)', opacity:1 },
        { offset:.18, transform:'scale(.86)', opacity:1 },
        { offset:.32, transform:'scale(1.18)', opacity:1 },
        { offset:.49, transform:'scale(1.4)', opacity:0 },
        { transform:'scale(1.4)', opacity:0 },
      ], timing),
      card.querySelector('.overview-image')!.animate([
        { offset:0, transform:'scale(.03)', opacity:0, borderRadius:'50%' },
        { offset:.29, transform:'scale(.09,.18)', opacity:0, borderRadius:'50%' },
        { offset:.46, transform:'scale(.42,.56)', opacity:1, borderRadius:'36px', easing:'cubic-bezier(.22,.7,.3,1)' },
        { offset:.81, transform:'scale(1.025)', opacity:1, borderRadius:'inherit', easing:'ease-out' },
        { transform:'scale(1)', opacity:1, borderRadius:'inherit' },
      ], timing),
      card.querySelector('.overview-name')!.animate([
        { opacity:0 }, { offset:.65, opacity:0 }, { opacity:1 },
      ], timing),
    ];
  }

  // Keep the live page and its glass fill aligned until the thumbnail takes over.
  function animateOverview(target: number, returning = false) {
    const panel = dialog.current!;
    const surface = panel.parentElement!;
    const spaceWidth = panel.querySelector('.overview-stage')!.getBoundingClientRect().width;
    const items = cards();
    const current = items.find(card => Number(card.dataset.id) === target)!;
    const rect = current.getBoundingClientRect();
    const animations = items.flatMap((card, index) =>
      card === current ? [] : animateCard(card, index, returning));
    const small = 'translate(' + rect.x + 'px,' + rect.y + 'px) scale(' + rect.width / spaceWidth + ')';
    const full = 'translate(0px,0px) scale(1)';
    const timing: KeyframeAnimationOptions = {
      duration: returning ? 420 : 500, delay: returning ? 40 : 0, fill: returning ? 'both' : 'backwards',
    };
    const image = current.querySelector<HTMLElement>('.overview-image')!;
    const radius = parseFloat(getComputedStyle(current).borderTopLeftRadius);
    if (image.hasAttribute('data-wallpaper')) {
      // The border scales with the preview. Compensate in local pixels so its
      // visible radius decreases from the card radius to zero at the window edge.
      const zoom = Array.from({ length: 13 }, (_, index) => {
        const progress = returning ? index / 12 : 1 - index / 12;
        const scaleX = 1 + (spaceWidth / rect.width - 1) * progress;
        const scaleY = 1 + (innerHeight / rect.height - 1) * progress;
        return {
          transformOrigin:'top left',
          transform:`translate3d(${-rect.x * progress}px,${-rect.y * progress}px,0) scale(${scaleX},${scaleY})`,
          borderRadius:radius * (1 - progress) / scaleX + 'px',
          outlineWidth:'0px',
          boxShadow:'none',
        };
      });
      animations.push(image.animate(zoom, {
        ...timing, easing: returning ? 'cubic-bezier(.38,.06,.24,1)' : 'cubic-bezier(.42,.04,.24,1)',
      }));
      animations.push(current.querySelector('.overview-name')!.animate(
        returning ? [{opacity:1}, {opacity:0, offset:.15}, {opacity:0}]
          : [{opacity:0}, {opacity:0, offset:.8}, {opacity:1}], timing));
      return animations;
    }
    const from = returning ? small : full;
    const to = returning ? full : small;
    const cardFrames = returning
      ? [{ opacity:1 }, { opacity:0, offset:.16 }, { opacity:0 }]
      : [{ opacity:0 }, { opacity:0, offset:.8 }, { opacity:1 }];
    animations.push(current.animate(cardFrames, timing));
    for (const node of Array.from(surface.querySelectorAll(':scope > .browser-window, :scope > .container-fill'))) {
      const largeFrame = { transformOrigin:'top left', borderRadius:'0px', opacity:1 };
      const smallFrame = { transformOrigin:'top left', borderRadius:radius * spaceWidth / rect.width + 'px', opacity:1 };
      const frames = returning ? [
        { ...smallFrame, transform:from, opacity:0 },
        { ...smallFrame, transform:from, offset:.12, easing },
        { ...largeFrame, transform:to },
      ] : [
        { ...largeFrame, transform:from, easing:'cubic-bezier(.42,.04,.24,1)' },
        { ...smallFrame, transform:to, offset:.88 },
        { ...smallFrame, transform:to, opacity:0 },
      ];
      // The live layers settle on their underlying CSS. Only the outgoing cards
      // need to keep their last frame while React removes the dialog.
      animations.push(node.animate(frames, { ...timing, fill:'backwards' }));
    }
    return animations;
  }

  useLayoutEffect(() => {
    const panel = dialog.current!;
    const browser = panel.parentElement!.querySelector<HTMLElement>('.browser-window')!;
    let template: HTMLElement | undefined;
    const liveMedia = panel.parentElement!.querySelector<HTMLVideoElement | HTMLImageElement>(
      ':scope > .container-fill .container-wallpaper-background:not(.is-outgoing) [data-wallpaper-id]');
    const layers = browser.querySelectorAll('.vertical-space-sidebar-layer');
    const items = cards();
    const liveSwitcher = browser.querySelector('.space-switcher');
    items.forEach(card => {
      const id = Number(card.dataset.id);
      const host = card.querySelector<HTMLElement>('.overview-image')!;
      if (!host.firstElementChild) {
        template ??= makeTemplate(browser);
        renderThumbnail(host, template, layers[mountedSpaceIds.indexOf(id)], id, activeTabs[id] ?? initialSpaceTab(id), id === selectedSpace ? liveMedia : null);
      } else if (liveSwitcher) {
        // Only the switcher can change while the overview stays open.
        const switcher = host.querySelector('.space-switcher')!;
        if (settleCleanup.current && switcher.childElementCount === liveSwitcher.childElementCount) return;
        const copy = liveSwitcher.cloneNode(true) as HTMLElement;
        markCurrentSpace(copy, id);
        copy.querySelectorAll('.space-indicator-tooltip').forEach(node => node.remove());
        copy.removeAttribute('data-tauri-drag-region');
        switcher.replaceWith(copy);
      }
    });
    const pages = new Map<number, Element>();
    for (const card of items) {
      const id = Number(card.dataset.id);
      if (isAgentTab(activeTabs[id] ?? initialSpaceTab(id))) {
        pages.set(id, card.querySelector('.overview-image .persistent-browser-page')!);
      }
    }
    setTaskHosts(pages);
    // Horizontal mode only mounts the current strip. Render each preview in
    // its own cloned shell, keeping cached strips mounted through cleanup.
    if (!liveSwitcher) {
      const hosts = new Map<number, Element>();
      panel.querySelectorAll<HTMLButtonElement>('.overview-grid > button').forEach(card => {
        hosts.set(Number(card.dataset.id), card.querySelector('.overview-image > .browser-window')!);
      });
      setHorizontalHosts(hosts);
    }
    // Refresh changed space lists without replaying the entry animation.
    if (panel.open) {
      opening.current.forEach(animation => animation.finish());
      opening.current = [];
      // A completed flight has already positioned the grid at its destination.
      if (!settleCleanup.current) items[visibleSpaceIds.indexOf(selectedSpace)].scrollIntoView({block:'nearest'});
    }
  }, [visibleSpaceIds, mountedSpaceIds]);

  useLayoutEffect(() => {
    const panel = dialog.current!;
    const items = cards();
    document.body.dataset.spaceOverview = 'open';
    panel.showModal();
    const surface = panel.parentElement!;
    const stage = panel.querySelector<HTMLElement>('.overview-stage')!;
    let spaceWidth = 0;
    let resizeFrame = 0;
    const resize = () => {
      resizeFrame = 0;
      settleCleanup.current?.();
      // The live window, wallpaper and thumbnails all use the space to the
      // left of Chat. Measure layout width before any card transforms.
      spaceWidth = stage.getBoundingClientRect().width;
      surface.style.setProperty('--overview-space-width', spaceWidth + 'px');
      const scale = parseFloat(getComputedStyle(cards()[0]).width) / spaceWidth;
      panel.style.setProperty('--preview-scale', String(scale));
      panel.style.setProperty('--preview-height', scale * innerHeight + 'px');
    };
    resize();
    // Resizing the live window also notifies its own layout observers. Keep
    // those writes outside the ResizeObserver delivery cycle.
    const observer = new ResizeObserver(([entry]) => {
      if (!resizeFrame && entry.contentRect.width !== spaceWidth) resizeFrame = requestAnimationFrame(resize);
    });
    observer.observe(stage);
    items[visibleSpaceIds.indexOf(selectedSpace)].focus();
    window.addEventListener('resize', resize);
    opening.current = reducedMotion() ? [] : animateOverview(selectedSpace);
    // Give WebKit a paint to composite the thumbnails before the window starts moving.
    opening.current.forEach(animation => animation.pause());
    const wallpaperZoom = items[visibleSpaceIds.indexOf(selectedSpace)].querySelector('.overview-image[data-wallpaper]');
    // A large wallpaper decode can consume most of the animation on WebKit.
    // Keep the dots and the full-size preview on one clock, limiting skipped motion.
    let elapsed = 0;
    let last = 0;
    let frame = 0;
    const advance = (now: number) => {
      if (closing.current) return;
      if (last) elapsed += Math.min(now - last, 40);
      last = now;
      for (const animation of opening.current) animation.currentTime = elapsed;
      if (elapsed < 500) frame = requestAnimationFrame(advance);
      else opening.current.forEach(animation => {
        if (elapsed >= Number(animation.effect?.getComputedTiming().endTime)) animation.finish();
        else animation.play();
      });
    };
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(now => {
        if (closing.current) return;
        if (wallpaperZoom) advance(now);
        else opening.current.forEach(animation => animation.play());
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(resizeFrame);
      observer.disconnect();
      opening.current.forEach(animation => animation.cancel());
      window.removeEventListener('resize', resize);
      panel.close();
      surface.style.removeProperty('--overview-space-width');
      delete document.body.dataset.spaceOverview;
    };
  }, []);

  function cancelQuickSwitch() {
    optionReleased.current = true;
    const panel = dialog.current;
    if (!panel?.hasAttribute('data-switching')) return;
    delete panel.dataset.switching;
    panel.querySelector<HTMLButtonElement>('.overview-card[aria-current]')?.focus();
  }

  // Only S presses in the original Option hold cycle spaces. A fresh
  // Option+S closes the overview, including when it was opened by mouse.
  useLayoutEffect(() => {
    if (dialogOpen || leaving) return;
    const panel = dialog.current!;
    const isOption = (event: KeyboardEvent) =>
      event.key === 'Alt' || event.code === 'AltLeft' || event.code === 'AltRight';
    const cycle = (event: KeyboardEvent) => {
      if (isOption(event) && !event.repeat) optionReleased.current = true;
      if (event.defaultPrevented || spaceShortcut(event) !== 'overview') return;
      event.preventDefault();
      if (event.repeat || closing.current) return;
      if (optionReleased.current) {
        void finish();
        return;
      }
      if (settleCleanup.current || visibleSpaceIds.length < 2) return;
      opening.current.forEach(animation => animation.finish());
      opening.current = [];
      const items = cards();
      const focused = items.indexOf(document.activeElement as HTMLButtonElement);
      const index = focused < 0 ? visibleSpaceIds.indexOf(selectedSpace) : focused;
      panel.dataset.switching = '';
      items[(index + 1) % items.length].focus();
    };
    const release = (event: KeyboardEvent) => {
      if (!isOption(event) || event.altKey) return;
      optionReleased.current = true;
      if (!panel.hasAttribute('data-switching')) return;
      // WebKit can clear :focus while the native popover hands focus back.
      const target = cards().find(card => card === document.activeElement);
      if (target) void finish(Number(target.dataset.id));
      else cancelQuickSwitch();
    };
    window.addEventListener('keydown', cycle, true);
    window.addEventListener('keyup', release, true);
    window.addEventListener('blur', cancelQuickSwitch);
    return () => {
      window.removeEventListener('keydown', cycle, true);
      window.removeEventListener('keyup', release, true);
      window.removeEventListener('blur', cancelQuickSwitch);
    };
  });

  async function finish(id?: number) {
    if (closing.current) return;
    if (settleCleanup.current && id !== undefined) return;
    settleCleanup.current?.();
    closing.current = true;
    setLeaving(true);
    opening.current.forEach(animation => animation.finish());
    const panel = dialog.current!;
    const target = id ?? selectedSpace;
    const card = cards().find(item => Number(item.dataset.id) === target)!;
    const wallpaper = card.querySelector('.overview-image[data-wallpaper]');
    const motion = !reducedMotion();
    if (motion && wallpaper) {
      // Finish the zoom before mounting the destination video. Keep the expanded
      // thumbnail above the window until both wallpaper surfaces can take over.
      card.style.zIndex = '1';
      panel.dataset.expanding = '';
      const animations = animateOverview(target, true);
      await Promise.allSettled(animations.map(animation => animation.finished));
      if (!panel.isConnected) return;
      if (target !== selectedSpace) flushSync(() => selectSpace(target));
      document.body.dataset.spaceOverview = 'returning';
      const media = panel.parentElement!.querySelectorAll<HTMLVideoElement | HTMLImageElement>(
        ':scope > .container-fill [data-wallpaper-id], :scope > .browser-window [data-wallpaper-id]');
      await Promise.allSettled(Array.from(media, waitForWallpaperMedia));
      if (!panel.isConnected) return;
      await card.animate([{ opacity:1 }, { opacity:0 }], { duration:120, fill:'forwards' }).finished.catch(() => {});
    } else {
      if (id !== undefined) selectSpace(id);
      if (motion) {
        document.body.dataset.spaceOverview = 'returning';
        const animations = animateOverview(target, true);
        await Promise.allSettled(animations.map(animation => animation.finished));
      }
    }
    onClose();
  }

  const canClean = visibleSpaceIds.some(id => id !== selectedSpace && !spaces[id].agentHub);
  function changeSpaces(undo:boolean, target:ToolbarPoint) {
    if (undo ? !undoCount : !canClean) return;
    if (reducedMotion() || mountedSpaceIds.some(id => spaces[id].agentHub && id !== selectedSpace)) {
      if (undo) onUndo(); else onClean();
      return;
    }
    const panel = dialog.current!;
    opening.current.forEach(animation => animation.finish());
    opening.current = [];
    const beforeUndo = undo ? new Map(cards().map(card => [card.dataset.id!, card.getBoundingClientRect()])) : undefined;
    // Reuse the last batch until the reverse flight finishes. Older batches
    // must be restored first so we can measure their expanded positions.
    const cached = undo && mountedSpaceIds.length > visibleSpaceIds.length;
    if (!undo) {
      cachedScroll.current = panel.scrollTop;
      if (document.activeElement?.matches('.overview-card:not([aria-current])')) {
        panel.querySelector<HTMLButtonElement>('.overview-card[aria-current]')?.focus({preventScroll:true});
      }
    }
    if (undo && !cached) flushSync(onUndo);
    if (cached) {
      panel.dataset.cleaning = 'restore';
      panel.scrollTop = cachedScroll.current;
    }
    const items = cached ? Array.from(panel.querySelectorAll<HTMLButtonElement>('.overview-grid > button')) : cards();
    const animations = animateCleanup(panel, items, target, beforeUndo);
    // On cleanup the grid is already expanded. Lock interaction only after
    // measuring it to avoid a forced style pass in the click handler.
    if (!cached) panel.dataset.cleaning = 'move';
    const settle = () => {
      if (settleCleanup.current !== settle) return;
      animations.forEach(animation => animation.cancel());
      delete panel.dataset.cleaning;
      if (panel.isConnected && (cached || !undo)) flushSync(undo ? onUndo : onClean);
      settleCleanup.current = null;
    };
    settleCleanup.current = settle;
    void Promise.allSettled(animations.map(animation => animation.finished)).then(settle);
  }

  function editCard(id: number) {
    if (spaces[id].agentHub) return;
    if (closing.current || dialogOpen || settleCleanup.current) return;
    cancelQuickSwitch();
    onEdit(id);
  }

  function runAction(action: OverviewAction, target:ToolbarPoint) {
    if (closing.current || dialogOpen || (settleCleanup.current && action !== 'exit')) return;
    cancelQuickSwitch();
    switch (action) {
      case 'create': onCreate(); break;
      case 'edit': editCard(selectedSpace); break;
      case 'clean':
      case 'undo':
        lastTarget.current = target;
        changeSpaces(action === 'undo', target);
        break;
      case 'exit': void finish(); break;
    }
  }

  return <dialog className="space-overview" ref={dialog} aria-label="空间总览" data-tauri-drag-region
    onCancel={event => { event.preventDefault(); void finish(); }}
    onKeyDown={event => {
      if (undoCount && (event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (!event.repeat) runAction('undo', lastTarget.current ?? {x:innerWidth / 2, y:38});
        return;
      }
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      if (settleCleanup.current) return;
      const items = cards();
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      items[(index + (event.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length].focus();
    }}>
    {!dialogOpen && !leaving && <OverviewToolbar canEdit={!spaces[selectedSpace].agentHub} canClean={canClean} undoCount={undoCount} onAction={runAction}/>}
    {!chatOpen && <ChatButton chatOpen={false} onChat={() => { cancelQuickSwitch(); onToggleChat(); }}/>}
    <div className="overview-stage" data-tauri-drag-region>
    <div className="overview-grid" data-tauri-drag-region>
      {mountedSpaceIds.map(id => {
        const visible = visibleSpaceIds.includes(id);
        const running = visible && spaces[id].agentRunning;
        return <button key={id} data-id={id} aria-hidden={!visible} tabIndex={visible ? 0 : -1}
          className={visible ? 'overview-card' : undefined}
          aria-current={selectedSpace === id ? 'page' : undefined} aria-label={spaces[id].name}
          aria-description={running ? "Agent 任务执行中" : undefined}
          aria-keyshortcuts={spaces[id].agentHub ? undefined : 'F2'}
          onKeyDown={event => {
            if (event.key === 'F2') {
              event.preventDefault();
              editCard(id);
            }
          }}
          onClick={() => void finish(id)}>
          <div className={running ? "overview-image is-running" : "overview-image"} inert aria-hidden="true"/>
          <span className="overview-seed" aria-hidden="true"><SpaceIcon space={spaces[id]}/></span>
          <span className="overview-name" title={spaces[id].agentHub ? undefined : "编辑空间"} onClick={spaces[id].agentHub ? undefined : event => {
            event.stopPropagation();
            editCard(id);
          }}>
            {running && <span className="overview-task-status">进行中</span>}
            <SpaceIcon space={spaces[id]}/>{spaces[id].name}
          </span>
        </button>;
      })}
    </div>
    </div>
    {Array.from(taskHosts, ([id, host]) => createPortal(
      <AgentPage index={agentTabPage(activeTabs[id] ?? initialSpaceTab(id), spaces[id].agentPage)}/>, host, 'task-' + id
    ))}
    {Array.from(horizontalHosts, ([id, host]) => createPortal(
      <HorizontalTabPreview spaceId={id} selectedTab={activeTabs[id] ?? initialSpaceTab(id)}/>, host, id
    ))}
  </dialog>;
}
