import { ChoicePopover } from "../browser/BrowserMenus";
import { SpaceContext } from "../browser/SpaceContext";
import { lazy, Suspense, useContext, useEffect, useRef, useState } from 'react';
import { ReleaseGuideContext } from '../updates/AutoUpdate';
import { PaletteIcon } from './PaletteIcon';
import { PromotionCarousel } from './PromotionCarousel';
import { PageIndicator } from './PageIndicator';

const ReleaseGuide = lazy(() => import('../updates/ReleaseGuide'));

export function ThemeEntry({ triggerRef, expanded, onClick }) {
  return <aside className="corner-tools" aria-label="首页设置">
    <button type="button" className="theme-button" ref={triggerRef} data-popover-trigger
      aria-label="主题" title="主题" aria-expanded={expanded} aria-controls="theme-settings-panel" onClick={onClick}
    >
      <PaletteIcon size={16} aria-hidden="true"/>
    </button>
  </aside>;
}

const plans = [['1', '方案 1 · 多任务多空间'], ['2', '方案 2 · 多任务单空间']];

function DemoPlanSwitch() {
  const { plan, switchPlan } = useContext(SpaceContext);
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  useEffect(() => {
    if (!open) return;
    const outside = event => {
      if (!trigger.current?.parentElement.contains(event.target)) setOpen(false);
    };
    const escape = event => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return <div className="demo-plan-switch">
    <button type="button" ref={trigger} className="demo-plan-button" data-popover-trigger
      aria-haspopup="menu" aria-expanded={open} title="切换演示方案" onClick={() => setOpen(value => !value)}>
      方案 {plan}
      <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="m2.5 7.5 3.5-3.5 3.5 3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    </button>
    {open && <ChoicePopover anchor={trigger.current} label="切换演示方案" heading="演示方案"
      options={plans} value={plan} onClose={() => setOpen(false)} onChange={switchPlan}/>}
  </div>;
}

export function HomeCornerControls({ showPlanSwitch, showReleaseGuide, promotionProps }) {
  const guide = useContext(ReleaseGuideContext);
  // Finishing the tour should leave the corner clear until the user returns.
  const [finishedHere, setFinishedHere] = useState(false);
  useEffect(() => { if (!showPlanSwitch) setFinishedHere(false); }, [showPlanSwitch]);
  if (showReleaseGuide && guide) {
    return <Suspense fallback={null}>
      <div className="release-guide-stack">
        <DemoPlanSwitch/>
        <ReleaseGuide page={guide.page} select={next => {
          if (next === null) setFinishedHere(true);
          guide.select(next);
        }}/>
      </div>
    </Suspense>;
  }
  return <>
    {showPlanSwitch && <DemoPlanSwitch/>}
    {!guide && !finishedHere && promotionProps && <aside className="corner-promotion" aria-label="首页活动">
      <PromotionCarousel {...promotionProps}/>
    </aside>}
  </>;
}

export default function HomeControls({ pageProps, announcement }) {
  return <>
    {pageProps && <PageIndicator {...pageProps}/>}
    <span className="page-indicator-sr-only" role="status" aria-live="polite">{announcement}</span>
  </>;
}
