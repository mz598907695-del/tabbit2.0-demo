import { useLayoutEffect, useRef } from 'react';
import { createPromotionClock } from '../personalized-home-2-0/promotion-clock';
import { guideSlides } from './release-guide-state';
import GuideArtwork from './GuideArtwork';
import './release-guide.css';

const loopSeconds = 6;

export default function ReleaseGuide({page, select}) {
  const artwork = useRef(null);
  const progress = useRef(null);
  const segments = useRef(null);
  const last = page === guideSlides.length - 1;
  const {title, description} = guideSlides[page];

  useLayoutEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    // Only the illustration loops. Reading time and navigation belong to the user.
    const clock = createPromotionClock({
      count:1, duration:loopSeconds * 1000, onIndexChange:() => {},
      onProgress(_, fraction) {
        artwork.current?.paint(motion.matches ? 2.98 : fraction * loopSeconds);
        if (progress.current) {
          progress.current.style.transform = 'scaleX(' + (motion.matches ? 1 : Math.max(.1, fraction)) + ')';
        }
      },
    });
    const visibility = () => clock.setPaused('hidden', document.hidden);
    const preference = () => clock.setPaused('motion', motion.matches);
    visibility();
    preference();
    document.addEventListener('visibilitychange', visibility);
    motion.addEventListener('change', preference);
    clock.start();
    return () => {
      clock.dispose();
      document.removeEventListener('visibilitychange', visibility);
      motion.removeEventListener('change', preference);
    };
  }, [page]);

  function onKeyDown(event) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopPropagation();
    const delta = event.key === 'ArrowLeft' ? -1 : 1;
    const next = (page + delta + guideSlides.length) % guideSlides.length;
    select(next);
    if (segments.current.contains(event.target)) segments.current.children[next].focus();
  }

  return <aside className="release-guide" aria-label="新功能引导" onKeyDown={onKeyDown}>
    <div className="release-guide-scroll">
      <div className="release-guide-hero">
        <GuideArtwork ref={artwork} index={page}/>
        <div ref={segments} className="release-guide-pages" role="group" aria-label="选择新功能">
          {guideSlides.map((feature, index) =>
            <button type="button" key={feature.title} aria-label={feature.title} aria-pressed={page === index}
              onClick={() => select(index)}>
              <span>{page === index && <i ref={progress}/>}</span>
            </button>
          )}
        </div>
      </div>
      <div className="release-guide-body">
        <div aria-live="polite" aria-atomic="true">
          <div key={page} className="release-guide-caption">
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
        </div>
        <button type="button" className="release-guide-action" onClick={() => select(last ? null : page + 1)}>
          {last ? '开始使用' : '下一个'}
        </button>
      </div>
    </div>
  </aside>;
}
