import { Composer } from './Composer';
import { useRef } from 'react';
import { useWindBrandMotion } from './themes/useWindBrandMotion';
import WorkspaceBoard from './board/WorkspaceBoard';
import { PromotionInlineCarousel } from './PromotionInlineCarousel';
import { brandMarkColor } from '../spaceColors';
import { UpdateNotice } from '../updates/AutoUpdate';

function BrandMark({ spaceColor }) {
  const color = brandMarkColor(spaceColor);
  if (color) return <span className="brand-mark brand-mark-tinted" style={{ '--brand-mark-color':color }} aria-hidden="true" />;
  return <span className="brand-mark brand-mark-default" aria-hidden="true" />;
}

export default function HomeContent({ active, pageWidth, showShortcuts, onToggleShortcuts, spaceColor = '#f2f7ff', wallpaper, composerProps, promotionProps, boardProps }) {
  const windRef = useRef(null);
  useWindBrandMotion(windRef, wallpaper);
  return <div className="home-scroll" data-tauri-drag-region>
    <section className="home-content" data-tauri-drag-region data-page-width={pageWidth} aria-label="搜索和常用网站">
      {active && <UpdateNotice/>}
      <button
        type="button" className="brand-toggle" aria-label="显示快捷方式与小组件"
        aria-pressed={showShortcuts} onClick={onToggleShortcuts}
        title={showShortcuts ? '点击隐藏快捷方式与小组件' : '点击显示快捷方式与小组件'}
      >
        <span ref={windRef} className="brand-wind-motion" aria-hidden="true"><BrandMark spaceColor={spaceColor}/></span>
      </button>
      {/* Feed bounds provide the composer's sticky scroll and glass geometry. */}
      <div className="home-feed" data-tauri-drag-region>
        <Composer {...composerProps} home/>
        {promotionProps && <PromotionInlineCarousel {...promotionProps}/>}
        <WorkspaceBoard {...boardProps} active={active}/>
      </div>
    </section>
  </div>;
}
