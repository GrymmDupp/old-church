'use client'
import { useEffect, useRef, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_KEY = 'pd_install_dismissed_at'
const VISITS_KEY = 'pd_community_visits'
const PREFS_KEY = 'pd_privacy_prefs_v1'

export default function PrivacyAndPwaBar({
  initialQuickHide = false,
  initialAutoHide = false,
  neutralInApp = false,
}: {
  initialQuickHide?: boolean
  initialAutoHide?: boolean
  neutralInApp?: boolean
}) {
  const [hidden, setHidden] = useState(false)
  const [autoHide, setAutoHide] = useState(initialAutoHide)
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showIosBanner, setShowIosBanner] = useState(false)
  const [showAndroidBanner, setShowAndroidBanner] = useState(false)
  const lastEsc = useRef<number>(0)

  // Sync localStorage prefs fallback
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (typeof parsed.autoHideOnBackground === 'boolean') setAutoHide(parsed.autoHideOnBackground)
      }
    } catch { /* ignore */ }
  }, [])

  // Register Service Worker on community pages
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => { /* ignore in dev */ })
  }, [])

  // Quick-Hide trigger: pauses audio/video and shows neutral cover immediately
  function triggerQuickHide() {
    document.querySelectorAll('audio, video').forEach(el => {
      try { (el as HTMLMediaElement).pause() } catch { /* ignore */ }
    })
    window.dispatchEvent(new CustomEvent('pd:quick-hide'))
    setHidden(true)
  }

  // Keyboard shortcuts: Esc twice within 600ms OR Ctrl/Cmd + .
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === '.') {
        e.preventDefault()
        triggerQuickHide()
        return
      }
      if (e.key === 'Escape') {
        const now = Date.now()
        if (now - lastEsc.current < 600) {
          triggerQuickHide()
          lastEsc.current = 0
        } else {
          lastEsc.current = now
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Optional auto-hide when tab is backgrounded
  useEffect(() => {
    if (!autoHide) return
    function onVis() {
      if (document.visibilityState === 'hidden') triggerQuickHide()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [autoHide])

  // Gentle install banner (only after 2nd visit, respects 30-day dismissal)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
    if (isStandalone) return

    let visits = 1
    try {
      visits = Number(localStorage.getItem(VISITS_KEY) || '0') + 1
      localStorage.setItem(VISITS_KEY, String(visits))
      const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || '0')
      if (dismissedAt && Date.now() - dismissedAt < 30 * 86400000) return
    } catch { /* ignore */ }

    const onBip = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      if (visits >= 2) setShowAndroidBanner(true)
    }
    window.addEventListener('beforeinstallprompt', onBip)

    const ua = navigator.userAgent
    const isIosSafari = /iPhone|iPad|iPod/i.test(ua) && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua)
    if (isIosSafari && visits >= 2) setShowIosBanner(true)

    return () => window.removeEventListener('beforeinstallprompt', onBip)
  }, [])

  function dismissInstall() {
    setShowAndroidBanner(false)
    setShowIosBanner(false)
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())) } catch { /* ignore */ }
  }

  async function handleInstall() {
    if (!deferredPrompt) return
    await deferredPrompt.prompt()
    await deferredPrompt.userChoice
    setDeferredPrompt(null)
    setShowAndroidBanner(false)
  }

  return (
    <>
      {/* Discreet Quick-Hide control in the community header bar */}
      <button
        type="button"
        onClick={triggerQuickHide}
        title="Quick-Hide screen (shortcut: Esc twice or Ctrl/Cmd + .)"
        aria-label="Quick-Hide screen"
        style={{
          background: 'transparent',
          color: 'var(--muted)',
          border: '1px solid var(--line)',
          borderRadius: 'var(--radius)',
          padding: '4px 8px',
          fontSize: 12,
          cursor: 'pointer',
          whiteSpace: 'nowrap',
        }}
      >
        {initialQuickHide || neutralInApp ? '🌿 Hide' : '🌿 Quick-Hide'}
      </button>

      {/* Gentle PWA install banner (non-blocking) */}
      {(showAndroidBanner || showIosBanner) && !hidden ? (
        <aside
          aria-label="Install app"
          className="pwa-install-banner"
          style={{
            position: 'fixed',
            bottom: 14,
            right: 14,
            left: 14,
            maxWidth: 440,
            margin: '0 auto',
            zIndex: 40,
            background: 'var(--raised)',
            color: 'var(--ink)',
            border: '1px solid var(--accent)',
            borderRadius: 'var(--radius)',
            padding: '12px 14px',
            boxShadow: '0 8px 28px rgba(0,0,0,0.45)',
            fontSize: 14,
          }}
        >
          <strong>{neutralInApp ? 'Add Field Notes to your home screen' : 'Add Purple Door to your home screen'}</strong>
          {showIosBanner ? (
            <p style={{ margin: '6px 0 8px', color: 'var(--muted)', fontSize: 13 }}>
              In Safari, tap the <strong>Share</strong> button, then choose <strong>Add to Home Screen</strong> for offline Compendium reading.
            </p>
          ) : (
            <p style={{ margin: '6px 0 8px', color: 'var(--muted)', fontSize: 13 }}>
              Read the Compendium and toxic-plant guides offline anytime.
            </p>
          )}
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            {showAndroidBanner ? (
              <button
                type="button"
                onClick={handleInstall}
                className="pwa-install-btn"
                style={{ background: 'var(--accent)', color: 'var(--bg)', border: 'none', borderRadius: 'var(--radius)', padding: '6px 12px', fontWeight: 600, cursor: 'pointer', fontSize: 13 }}
              >
                Install
              </button>
            ) : null}
            <button
              type="button"
              onClick={dismissInstall}
              style={{ background: 'transparent', color: 'var(--muted)', border: '1px solid var(--line)', borderRadius: 'var(--radius)', padding: '6px 10px', cursor: 'pointer', fontSize: 13 }}
            >
              Not now
            </button>
            <a href="/community/settings/privacy" style={{ color: 'var(--accent)', fontSize: 12, marginLeft: 'auto' }}>
              Prefer a neutral name &amp; icon?
            </a>
          </div>
        </aside>
      ) : null}

      {/* Fullscreen benign Quick-Hide cover */}
      {hidden ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Field Notes"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: '#f5f3ee',
            color: '#2c3531',
            padding: '28px 20px',
            overflowY: 'auto',
            fontFamily: 'system-ui, -apple-system, sans-serif',
          }}
        >
          <div style={{ maxWidth: 680, margin: '0 auto' }}>
            <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #d7d2c8', paddingBottom: 12, marginBottom: 20 }}>
              <strong style={{ fontSize: 18 }}>Field Notes</strong>
              <span style={{ fontSize: 13, color: '#6b7570' }}>Personal Reference</span>
            </header>
            <section style={{ background: '#fff', border: '1px solid #e1ddd4', borderRadius: 8, padding: 16, marginBottom: 14 }}>
              <h2 style={{ fontSize: 15, margin: '0 0 8px' }}>Weekend Errands</h2>
              <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7, fontSize: 14 }}>
                <li>Pick up potting soil &amp; winter birdseed</li>
                <li>Return library books before Tuesday</li>
                <li>Check tire pressure before freezing weather</li>
                <li>Grocery list: oats, apples, rosemary, olive oil, bread</li>
              </ul>
            </section>
            <section style={{ background: '#fff', border: '1px solid #e1ddd4', borderRadius: 8, padding: 16, marginBottom: 24 }}>
              <h2 style={{ fontSize: 15, margin: '0 0 8px' }}>Seasonal Garden Checklist</h2>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: '#4d5853' }}>
                Mulch perennial beds after the first hard frost. Clean and oil pruning shears before storing for winter. Label saved seed packets with harvest date.
              </p>
            </section>
            <button
              type="button"
              onClick={() => setHidden(false)}
              style={{
                background: 'transparent',
                color: '#7c8580',
                border: '1px solid #d7d2c8',
                borderRadius: 6,
                padding: '6px 12px',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              Return
            </button>
          </div>
        </div>
      ) : null}
    </>
  )
}
