'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import styles from './CompendiumCard.module.css'

export const COMPENDIUM_CARD_EVENT = 'purple-door-compendium-card'

type CardBasic = { label: string; value: string }
type CardData = {
  key: string
  kind: 'entry' | 'generated' | 'pending'
  name: string
  category: string
  image: string
  alt: string
  summary: string
  basics: CardBasic[]
  toxic: boolean
  warning: string | null
  cultureNotice: string | null
  shop: { text: string; href: string } | null
  href: string
  bookmarkId: string | null
  saved: boolean
  requestSlug: string | null
}

const ENTRY_PATH = new RegExp('^/community/(codex|resources)/([^/]+)/([^/]+)/?$')

export function entryKeyFromHref(href: string): string | null {
  let url: URL
  try { url = new URL(href, window.location.origin) } catch { return null }
  if (url.origin !== window.location.origin) return null
  const m = url.pathname.match(ENTRY_PATH)
  if (!m) return null
  const section = decodeURIComponent(m[2])
  if (m[1] === 'codex' && (section === 'plates' || section === 'guide')) return null
  try { return decodeURIComponent(m[3]) } catch { return m[3] }
}

function urlWithEntry(key: string | null): string {
  const url = new URL(window.location.href)
  if (key) url.searchParams.set('entry', key)
  else url.searchParams.delete('entry')
  return url.pathname + url.search + url.hash
}

export default function CompendiumCard() {
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [card, setCard] = useState<CardData | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading')
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'unsaved' | 'error'>('idle')
  const [saveMessage, setSaveMessage] = useState('')
  const [mounted, setMounted] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const pushedRef = useRef(false)
  const scrollRef = useRef(0)
  const dragStart = useRef<number | null>(null)
  const [dragY, setDragY] = useState(0)
  const cache = useRef(new Map<string, CardData>())
  const openKeyRef = useRef<string | null>(null)
  openKeyRef.current = openKey

  useEffect(() => setMounted(true), [])

  const show = useCallback((key: string, trigger: HTMLElement | null, push: boolean) => {
    scrollRef.current = window.scrollY
    if (trigger) triggerRef.current = trigger
    if (push) {
      const prev = (window.history.state && typeof window.history.state === 'object') ? window.history.state : {}
      window.history.pushState({ ...prev, compendiumCard: true }, '', urlWithEntry(key))
      pushedRef.current = true
    }
    setOpenKey(key)
    setDragY(0)
    setSaveState('idle')
    setSaveMessage('')
  }, [])

  const closeNow = useCallback(() => {
    setOpenKey(null)
    setCard(null)
    setDragY(0)
    const y = scrollRef.current
    const trigger = triggerRef.current
    window.requestAnimationFrame(() => {
      window.scrollTo(0, y)
      trigger?.focus({ preventScroll: true })
    })
  }, [])

  const requestClose = useCallback(() => {
    if (pushedRef.current && window.history.state && window.history.state.compendiumCard) {
      window.history.back()
      return
    }
    if (new URL(window.location.href).searchParams.has('entry')) {
      window.history.replaceState(window.history.state, '', urlWithEntry(null))
    }
    pushedRef.current = false
    closeNow()
  }, [closeNow])

  // Clicks on Compendium entry links open the card instead of leaving the page.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const target = event.target as Element | null
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!anchor || anchor.dataset.noCard !== undefined) return
      if (anchor.target && anchor.target !== '_self') return
      if (anchor.hasAttribute('download')) return
      if (dialogRef.current?.contains(anchor)) return
      const key = entryKeyFromHref(anchor.getAttribute('href') || '')
      if (!key) return
      event.preventDefault()
      event.stopPropagation()
      show(key, anchor, true)
    }
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ entry?: string; trigger?: HTMLElement | null }>).detail
      if (!detail?.entry) return
      const key = entryKeyFromHref(detail.entry) ?? detail.entry
      show(key, detail.trigger ?? null, true)
    }
    document.addEventListener('click', onClick, true)
    window.addEventListener(COMPENDIUM_CARD_EVENT, onOpen)
    return () => {
      document.removeEventListener('click', onClick, true)
      window.removeEventListener(COMPENDIUM_CARD_EVENT, onOpen)
    }
  }, [show])

  // Deep links and the browser back button.
  useEffect(() => {
    const sync = () => {
      const key = new URL(window.location.href).searchParams.get('entry')
      if (key) {
        if (openKeyRef.current !== key) {
          scrollRef.current = window.scrollY
          setOpenKey(key)
          setSaveState('idle')
        }
      } else if (openKeyRef.current) {
        pushedRef.current = false
        closeNow()
      }
    }
    const initial = new URL(window.location.href).searchParams.get('entry')
    if (initial) {
      pushedRef.current = false
      setOpenKey(initial)
    }
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [closeNow])

  useEffect(() => {
    if (!openKey) return
    let active = true
    const cached = cache.current.get(openKey)
    if (cached) {
      setCard(cached)
      setStatus('ready')
      setSaveState(cached.saved ? 'saved' : 'unsaved')
    } else {
      setCard(null)
      setStatus('loading')
    }
    fetch('/api/community/compendium-card?entry=' + encodeURIComponent(openKey), { cache: 'no-store' })
      .then(async res => {
        if (!active) return
        if (res.status === 404) { setStatus('missing'); return }
        if (!res.ok) { if (!cached) setStatus('error'); return }
        const data = await res.json() as CardData
        if (!active) return
        cache.current.set(openKey, data)
        setCard(data)
        setStatus('ready')
        setSaveState(data.saved ? 'saved' : 'unsaved')
        if (data.kind === 'pending' && data.requestSlug) {
          fetch('/api/community/glossarium/request', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ slug: data.requestSlug }),
            keepalive: true,
          }).catch(() => {})
        }
      })
      .catch(() => { if (active && !cached) setStatus('error') })
    return () => { active = false }
  }, [openKey])

  // Focus trap, Esc, and keeping the page from scrolling underneath.
  useEffect(() => {
    if (!openKey) return
    const dialog = dialogRef.current
    const focusables = () => Array.from(dialog?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])') ?? [])
      .filter(el => el.offsetParent !== null || el === dialog)
    window.requestAnimationFrame(() => {
      const first = dialog?.querySelector<HTMLElement>('[data-card-close]') ?? dialog
      first?.focus({ preventScroll: true })
    })
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        requestClose()
        return
      }
      if (event.key !== 'Tab' || !dialog) return
      const items = focusables()
      if (!items.length) { event.preventDefault(); dialog.focus(); return }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey, true)
    const body = document.body
    const y = scrollRef.current
    const prev = { position: body.style.position, top: body.style.top, width: body.style.width }
    body.style.position = 'fixed'
    body.style.top = '-' + y + 'px'
    body.style.width = '100%'
    return () => {
      document.removeEventListener('keydown', onKey, true)
      body.style.position = prev.position
      body.style.top = prev.top
      body.style.width = prev.width
      const restore = () => window.scrollTo(0, scrollRef.current)
      restore()
      window.requestAnimationFrame(restore)
      window.setTimeout(restore, 40)
    }
  }, [openKey, requestClose, status])

  async function toggleSave() {
    if (!card?.bookmarkId || saveState === 'saving') return
    setSaveState('saving')
    setSaveMessage('')
    try {
      const res = await fetch('/api/community/compendium-card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookmarkId: card.bookmarkId }),
      })
      const data = await res.json().catch(() => ({})) as { saved?: boolean; error?: string }
      if (!res.ok) {
        setSaveState(card.saved ? 'saved' : 'unsaved')
        setSaveMessage(data.error || 'We couldn’t save that just now. Please try again.')
        return
      }
      const saved = !!data.saved
      const next = { ...card, saved }
      cache.current.set(card.key, next)
      setCard(next)
      setSaveState(saved ? 'saved' : 'unsaved')
      setSaveMessage(saved ? 'Saved in your Book of Shadows.' : 'Removed from your Book of Shadows.')
    } catch {
      setSaveState(card.saved ? 'saved' : 'unsaved')
      setSaveMessage('We couldn’t save that just now. Please try again.')
    }
  }

  if (!mounted || !openKey) return null

  const titleId = 'compendium-card-title'
  const node = (
    <div className={styles.backdrop} onClick={requestClose}>
      <div
        ref={dialogRef}
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={dragY ? { transform: 'translateY(' + dragY + 'px)' } : undefined}
        onClick={e => e.stopPropagation()}
        onTouchStart={e => {
          if (window.innerWidth > 720) return
          const body = dialogRef.current
          if (body && body.scrollTop > 0) { dragStart.current = null; return }
          dragStart.current = e.touches[0]?.clientY ?? null
        }}
        onTouchMove={e => {
          if (dragStart.current == null) return
          const dy = (e.touches[0]?.clientY ?? dragStart.current) - dragStart.current
          setDragY(dy > 0 ? dy : 0)
        }}
        onTouchEnd={() => {
          if (dragY > 80) requestClose()
          else setDragY(0)
          dragStart.current = null
        }}
      >
        <div className={styles.handle} aria-hidden="true" />
        <button type="button" className={styles.close} data-card-close onClick={requestClose} aria-label="Close">Close</button>
        {status === 'loading' && !card ? <p className={styles.muted} id={titleId}>Opening…</p> : null}
        {status === 'missing' ? (
          <div>
            <h2 id={titleId} className={styles.title}>We couldn’t find that page</h2>
            <p>Try the Compendium search, or close this card and keep reading.</p>
          </div>
        ) : null}
        {status === 'error' && !card ? (
          <div>
            <h2 id={titleId} className={styles.title}>This card didn’t load</h2>
            <p>Please close it and try again in a moment.</p>
          </div>
        ) : null}
        {card ? (
          <>
            <div className={styles.top}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={styles.plate} src={card.image} alt={card.alt} width={112} height={112} referrerPolicy="no-referrer" />
              <div className={styles.heading}>
                <p className={styles.category}>{card.category}</p>
                <h2 id={titleId} className={styles.title}>{card.name}</h2>
                {card.toxic ? <p className={styles.toxic} role="note">Toxic · do not ingest</p> : null}
              </div>
            </div>
            {card.summary ? <p className={styles.summary}>{card.summary}</p> : null}
            {card.kind === 'pending' ? <p className={styles.pending}>We're writing a full page for this one.</p> : null}
            {card.toxic && card.warning ? <p className={styles.warning}>{card.warning}</p> : null}
            {card.cultureNotice ? (
              <p className={styles.culture}><strong>Cultural care · learned, not taken.</strong> {card.cultureNotice.replace(/^Learned, not taken\.\s*/i, '')}</p>
            ) : null}
            {card.basics.length ? (
              <dl className={styles.basics}>
                {card.basics.map(b => (
                  <div key={b.label} className={styles.basic}>
                    <dt>{b.label}</dt>
                    <dd>{b.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {card.shop ? <p className={styles.shop}><a href={card.shop.href} data-no-card>{card.shop.text}</a></p> : null}
            <div className={styles.actions}>
              <a className={styles.primary} href={card.href} data-no-card>Open full page</a>
              {card.bookmarkId ? (
                <button type="button" className={styles.save} aria-pressed={saveState === 'saved'} onClick={toggleSave} disabled={saveState === 'saving'}>
                  {saveState === 'saved' ? 'Saved in my Book of Shadows' : 'Save to my Book of Shadows'}
                </button>
              ) : null}
            </div>
            {saveMessage ? <p className={styles.muted} role="status">{saveMessage}</p> : null}
          </>
        ) : null}
      </div>
    </div>
  )
  return createPortal(node, document.body)
}
