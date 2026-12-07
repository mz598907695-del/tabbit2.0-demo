'use client'

import { useLayoutEffect, useRef } from 'react'

export function useHomeEmptyBoardPlacement(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const content = ref.current
    if (!enabled || !content) return
    const canvas = content.closest<HTMLElement>('.workspace-board')
    const surface = content.closest<HTMLElement>('.home-content')
    const viewport = content.closest<HTMLElement>('.home-scroll')
    const doc = content.ownerDocument
    const pager = content.closest('.personalized-home')?.querySelector<HTMLElement>('.page-indicator')
    const win = doc.defaultView
    if (!canvas || !surface || !viewport || !pager || !win) return
    let active = true
    let floating = false
    const write = (name: string, value: string) => {
      if (content.style.getPropertyValue(name) !== value) content.style.setProperty(name, value)
    }
    const measure = (reconsiderPlacement = true) => {
      if (!active) return
      const canvasTop = canvas.getBoundingClientRect().top
      const pagerTop = pager.getBoundingClientRect().top
      const targetTop = pagerTop - 24 - content.getBoundingClientRect().height
      if (reconsiderPlacement) {
        const header = surface.querySelector<HTMLElement>('.promotion-inline-carousel')
        const headerBounds = header?.getBoundingClientRect()
        const composerBounds = doc.querySelector<HTMLElement>('.tb-composer-wrap')?.getBoundingClientRect()
        const upperBottom = headerBounds?.height ? headerBounds.bottom
          : composerBounds?.height ? composerBounds.bottom : canvasTop - 24
        // Scroll must not turn overflow into newly available layout space.
        const naturalTop = upperBottom + viewport.scrollTop + 24
        floating = targetTop >= naturalTop
        content.setAttribute('data-home-empty-placement', floating ? 'floating' : 'flow')
        write('--home-empty-flow-gap', `${Math.max(0, upperBottom + 24 - canvasTop)}px`)
      }
      if (floating) write('--home-empty-top', `${targetTop - canvasTop}px`)
    }
    const resize = () => measure()
    const scroll = () => { if (floating) measure(false) }
    const observer = new ResizeObserver(resize)
    for (const element of [content, canvas, surface, viewport, pager]) observer.observe(element)
    const composer = doc.querySelector<HTMLElement>('.tb-composer-wrap')
    if (composer) observer.observe(composer)
    win.addEventListener('resize', resize)
    viewport.addEventListener('scroll', scroll, { passive: true })
    measure()
    return () => {
      active = false
      observer.disconnect()
      win.removeEventListener('resize', resize)
      viewport.removeEventListener('scroll', scroll)
    }
  }, [enabled])
  return ref
}
