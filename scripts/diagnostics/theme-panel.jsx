// In the dev console: (await import('/scripts/diagnostics/theme-panel.jsx')).checkThemePanel()
import { StrictMode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { ThemePanel } from '/src/personalized-home-2-0/ThemePanel.jsx';
import { runIsolatedCheck } from './frame-check.js';

export function checkThemePanel() {
  return runIsolatedCheck('/scripts/diagnostics/theme-panel.jsx', 'checkThemePanelInDocument');
}

export async function checkThemePanelInDocument() {
  const fixture = document.createElement('section');
  fixture.className = 'personalized-home';
  fixture.style.cssText = 'width:320px;height:600px';
  document.body.append(fixture);
  const root = createRoot(fixture);
  const render = (open, request = 0) => flushSync(() => root.render(
    <StrictMode><ThemePanel open={open} canWarm theme="light" openThemesRequest={request}/></StrictMode>
  ));
  const find = selector => fixture.querySelector(selector);
  const click = selector => flushSync(() => find(selector).click());
  const assert = (value, message) => { if (!value) throw new Error(message); };
  try {
    render(false);
    const deadline = performance.now() + 3000;
    while (!find('.theme-panel') && performance.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 30));
    }
    const settings = find('.overlay-panel-page-settings');
    assert(settings && !fixture.contains(document.activeElement), '预加载未完成或抢走了焦点');
    render(true);
    assert(settings === find('.overlay-panel-page-settings'), '首次展开重建了设置页');
    assert(!find('.overlay-theme-browser img'), '设置页提前加载了图库');

    const gallery = find('.overlay-panel-page-themes');
    const lists = [...fixture.querySelectorAll('.overlay-theme-browser')];
    click('.overlay-gallery-swatch');
    const cover = lists[0].querySelector('img');
    assert(gallery === find('.overlay-panel-page-themes') && !gallery.inert, '切页时替换了滑动容器');
    assert(cover && !lists[1].querySelector('img'), '未按当前分类加载预览');
    click('[role=tab]:nth-child(2)');
    assert(lists[1].querySelector('img') && cover.isConnected && lists[0].inert, '切换分类时未保留原列表');
    click('.overlay-panel-back');
    render(false);
    assert(cover.isConnected && gallery.inert, '退出动画结束前移除了图库');
    render(true, 1);
    assert(!gallery.inert && !gallery.querySelector('video'), '直达图库失败或预览启动了视频');
    return { settingsReused:true, lazyPreviews:true, retainedLists:true };
  } finally {
    flushSync(() => root.unmount());
    fixture.remove();
  }
}
