'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import FeedbackButton from './FeedbackButton'

export default function FloatingFeedback() {
  const [mounted, setMounted] = useState(false)
  const [bottom, setBottom] = useState<number | null>(null)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (!mounted) return
    let frame = 0
    const observed = new Set<Element>()
    const resize = new ResizeObserver(() => schedule())

    function update() {
      frame = 0
      const mobile = window.matchMedia('(max-width: 767px)').matches
      let offset = mobile ? 74 : 24
      const controls = Array.from(document.querySelectorAll('.mobile-tabs, .pwa-install-banner'))
      for (const el of Array.from(observed)) {
        if (!controls.includes(el)) {
          resize.unobserve(el)
          observed.delete(el)
        }
      }
      let highest: number | null = null
      for (const el of controls) {
        if (!observed.has(el)) {
          resize.observe(el)
          observed.add(el)
        }
        const rect = el.getBoundingClientRect()
        const style = getComputedStyle(el)
        if (rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden') {
          const distance = window.innerHeight - rect.top + 12
          highest = highest === null ? distance : Math.max(highest, distance)
        }
      }
      if (highest !== null) offset = Math.max(mobile ? 12 : 24, highest)
      offset = Math.ceil(offset)
      setBottom(prev => prev === offset ? prev : offset)
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update)
    }

    const mutations = new MutationObserver(schedule)
    mutations.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] })
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, { passive: true })
    window.visualViewport?.addEventListener('resize', schedule)
    update()
    return () => {
      window.cancelAnimationFrame(frame)
      mutations.disconnect()
      resize.disconnect()
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule)
      window.visualViewport?.removeEventListener('resize', schedule)
    }
  }, [mounted])

  if (!mounted) return null
  return createPortal(
    <div className="calm-feedback" style={bottom === null ? undefined : { bottom }}>
      <FeedbackButton label="Share feedback" className="calm-feedback-button" />
    </div>,
    document.body,
  )
}
