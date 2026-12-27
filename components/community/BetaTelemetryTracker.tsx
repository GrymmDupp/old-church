'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { isBetaEventType, sanitizeLabel, sanitizeRoute, type BetaEventType } from '@/lib/community/beta-telemetry'

// Privacy-safe Beta Interaction Tracking (client side).
// Fire-and-forget: navigator.sendBeacon, falling back to fetch keepalive.
// Records only product-level signals; see lib/community/beta-telemetry.ts.

const ENDPOINT = '/api/community/telemetry'

export function trackBetaEvent(event_type: BetaEventType, label?: string, route?: string) {
  if (typeof window === 'undefined' || !isBetaEventType(event_type)) return
  try {
    const cleanRoute = sanitizeRoute(route ?? window.location.pathname)
    if (!cleanRoute) return
    const cleanLabel = sanitizeLabel(event_type, label)
    if (event_type !== 'page_view' && !cleanLabel) return
    const payload = JSON.stringify({ event_type, route: cleanRoute, label: cleanLabel })
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' })
      if (navigator.sendBeacon(ENDPOINT, blob)) return
    }
    void fetch(ENDPOINT, {
      method: 'POST',
      body: payload,
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      credentials: 'same-origin',
    }).catch(() => {})
  } catch {
    // Telemetry must never break the page.
  }
}

// Ignore noisy, non-actionable browser errors.
function ignorable(msg: string) {
  return /ResizeObserver loop|Loading chunk|ChunkLoadError|AbortError|NEXT_REDIRECT|NEXT_NOT_FOUND/i.test(msg)
}

export default function BetaTelemetryTracker() {
  const pathname = usePathname()
  const lastPath = useRef<string | null>(null)
  const errorCount = useRef(0)

  // page_view on every community route change (path only).
  useEffect(() => {
    if (!pathname || !pathname.startsWith('/community')) return
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    trackBetaEvent('page_view', undefined, pathname)
  }, [pathname])

  // Unhandled client errors.
  useEffect(() => {
    const report = (msg: string) => {
      if (!msg || ignorable(msg) || errorCount.current >= 5) return
      errorCount.current += 1
      trackBetaEvent('ui_error', msg)
    }
    const onError = (e: ErrorEvent) => report(e.message || (e.error instanceof Error ? e.error.message : ''))
    const onRejection = (e: PromiseRejectionEvent) => {
      const r = e.reason
      report(r instanceof Error ? r.message : typeof r === 'string' ? r : '')
    }
    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)
    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
    }
  }, [])

  // feature_tap: community navigation links and controls explicitly marked data-beta-tap="Name".
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null
      if (!target || typeof target.closest !== 'function') return
      const marked = target.closest('[data-beta-tap]')
      if (marked) {
        trackBetaEvent('feature_tap', marked.getAttribute('data-beta-tap') ?? '')
        return
      }
      const navLink = target.closest('.codex-nav a, .codex-tabs a, .codex-drawer a, [data-beta-nav] a')
      if (navLink) {
        const name = (navLink.textContent ?? '').replace(/\s+/g, ' ').trim()
        if (name) trackBetaEvent('feature_tap', 'Nav: ' + name)
      }
    }
    document.addEventListener('click', onClick, { capture: true, passive: true })
    return () => document.removeEventListener('click', onClick, { capture: true })
  }, [])

  return null
}
