'use client';

import { useEffect, useRef } from 'react';

/** Decorative motion only; the membership controls keep their normal event handling. */
export function useMembershipCardMotion(enabled: boolean) {
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = frameRef.current;
    if (!enabled || !root) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const x = { position: 0, velocity: 0, target: 0 };
    const y = { position: 0, velocity: 0, target: 0 };
    let light = 0;
    let lightTarget = 0;
    let frame = 0;
    let lastTime: number | undefined;
    let rect: DOMRect | null = null;
    let visible = true;

    const write = () => {
      root.style.setProperty('--membership-rotate-x', `${(y.position * 12).toFixed(3)}deg`);
      root.style.setProperty('--membership-rotate-y', `${(-x.position * 12).toFixed(3)}deg`);
      root.style.setProperty('--membership-reflection-x', `${(x.position * -18).toFixed(2)}px`);
      root.style.setProperty('--membership-reflection-y', `${(y.position * -18).toFixed(2)}px`);
      root.style.setProperty('--membership-glare-x', `${(x.position * 48).toFixed(2)}px`);
      root.style.setProperty('--membership-glare-y', `${(y.position * 48).toFixed(2)}px`);
      root.style.setProperty('--membership-glare', light.toFixed(3));
    };

    const reset = () => {
      window.cancelAnimationFrame(frame);
      frame = 0;
      lastTime = undefined;
      rect = null;
      for (const axis of [x, y]) {
        axis.position = axis.velocity = axis.target = 0;
      }
      light = lightTarget = 0;
      write();
      root.removeAttribute('data-motion-active');
    };

    const canAnimate = () => !reduced.matches && finePointer.matches && visible && document.visibilityState !== 'hidden';

    const tick = (time: number) => {
      frame = 0;
      if (!canAnimate()) { reset(); return; }
      const dt = Math.min(.05, lastTime === undefined ? 1 / 60 : (time - lastTime) / 1000);
      lastTime = time;
      // Match the Demo's spring, integrating at 120 Hz to remain stable on slow frames.
      const steps = Math.max(1, Math.ceil(dt * 120));
      const step = dt / steps;
      for (let i = 0; i < steps; i += 1) {
        for (const axis of [x, y]) {
          axis.velocity += (120 * (axis.target - axis.position) - 16 * axis.velocity) * step;
          axis.position += axis.velocity * step;
        }
      }
      light += (lightTarget - light) * (1 - Math.exp(-dt / (lightTarget > light ? .18 : .45)));
      const moving = [x, y].some(axis => Math.abs(axis.target - axis.position) > .0005 || Math.abs(axis.velocity) > .0005)
        || Math.abs(lightTarget - light) > .002;
      if (!moving) {
        for (const axis of [x, y]) { axis.position = axis.target; axis.velocity = 0; }
        light = lightTarget;
      }
      write();
      if (moving) frame = window.requestAnimationFrame(tick);
      else { lastTime = undefined; root.removeAttribute('data-motion-active'); }
    };

    const wake = () => {
      if (frame || !canAnimate()) return;
      root.setAttribute('data-motion-active', 'true');
      frame = window.requestAnimationFrame(tick);
    };

    const aim = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !canAnimate()) return;
      rect ??= root.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      x.target = Math.max(-1, Math.min(1, (event.clientX - rect.left) / rect.width * 2 - 1));
      y.target = Math.max(-1, Math.min(1, (event.clientY - rect.top) / rect.height * 2 - 1));
      lightTarget = 1;
      wake();
    };

    const release = () => {
      x.target = y.target = lightTarget = 0;
      rect = null;
      wake();
    };
    const hasTilt = () =>
      frame !== 0 || x.position !== 0 || y.position !== 0
      || x.target !== 0 || y.target !== 0 || light !== 0 || lightTarget !== 0;
    const onScroll = () => {
      // Scroll always invalidates the cached card rectangle. Only an actually
      // tilted card needs the seven CSS variables rewritten/reset.
      rect = null;
      if (hasTilt()) reset();
    };
    const onVisibility = () => { if (document.visibilityState === 'hidden') reset(); };
    const onPreference = () => { if (!canAnimate()) reset(); };
    const intersection = typeof window.IntersectionObserver === 'function'
      ? new window.IntersectionObserver(entries => {
          visible = entries.some(entry => entry.isIntersecting);
          if (!visible) reset();
        })
      : null;
    intersection?.observe(root);
    root.addEventListener('pointerenter', aim);
    root.addEventListener('pointermove', aim);
    root.addEventListener('pointerleave', release);
    root.addEventListener('pointercancel', release);
    window.addEventListener('blur', reset);
    window.addEventListener('resize', reset);
    window.addEventListener('scroll', onScroll, true);
    document.addEventListener('visibilitychange', onVisibility);
    reduced.addEventListener('change', onPreference);
    finePointer.addEventListener('change', onPreference);

    return () => {
      reset();
      intersection?.disconnect();
      root.removeEventListener('pointerenter', aim);
      root.removeEventListener('pointermove', aim);
      root.removeEventListener('pointerleave', release);
      root.removeEventListener('pointercancel', release);
      window.removeEventListener('blur', reset);
      window.removeEventListener('resize', reset);
      window.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('visibilitychange', onVisibility);
      reduced.removeEventListener('change', onPreference);
      finePointer.removeEventListener('change', onPreference);
    };
  }, [enabled]);

  return frameRef;
}
