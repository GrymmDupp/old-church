'use client'
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type MutableRefObject } from 'react'
import { createPortal } from 'react-dom'
import { ToxicBadge } from './CareNotices'

export interface PreviewMatch {
  entry_id: string
  name: string
  href: string
  evidence?: string
  matched_field?: string
  toxic?: boolean
  cultural_care_notice?: string | null
  categoryKey: string
  categoryLabel: string
  image: string | null
  fallbackImage: string | null
  swatch: string | null
  summary: string | null
  warning: string | null
  reason?: string | null
}

const CARD_CATEGORY: Record<string, string> = {
  plants: 'Herb',
  crystals: 'Crystal',
  colors: 'Color',
  deities: 'Deity',
  moons: 'Moon',
  mantras: 'Mantra',
  emotions: 'Emotion',
  tools: 'Tool',
  sabbats: 'Sabbat',
  tree_calendar: 'Tree',
  zodiac: 'Zodiac',
  terms: 'Term',
  astrology: 'Astrology',
  divination: 'Divination',
  animals: 'Animal',
  musicians: 'Music',
  artisan: 'Sacred craft',
  forager: 'Foraging',
  eco: 'Earth care',
  ancestor: 'Ancestors',
  oracle: 'Intuition',
  healer: 'Soul care',
  warrior: 'Protection and courage',
  witchling: 'Family practice',
  elder: 'Mentorship',
}

/** Set after Esc closes a preview: blocks hover-opening any card until the pointer actually moves. */
let hoverBlockedUntilPointerMoves = false
if (typeof window !== 'undefined') {
  window.addEventListener('pointermove', () => {
    hoverBlockedUntilPointerMoves = false
  }, { passive: true })
}

const COPPER = '#d4a496'
const CLAY = '#8f5b52'

/** Simple line emblems per category family, drawn in rose copper. */
function emblemPath(categoryKey: string): string {
  switch (categoryKey) {
    case 'plants':
    case 'forager':
    case 'eco':
    case 'tree_calendar':
    case 'witchling':
      return 'M32 52 C32 38 32 26 32 14 M32 40 C22 38 16 30 16 22 C26 22 32 30 32 40 Z M32 32 C42 30 48 22 48 14 C38 14 32 22 32 32 Z M22 54 H42'
    case 'crystals':
      return 'M22 14 H42 L52 28 L32 54 L12 28 Z M12 28 H52 M22 14 L32 28 L42 14 M32 28 V54'
    case 'deities':
    case 'ancestor':
      return 'M32 10 L36 26 L52 30 L36 34 L32 50 L28 34 L12 30 L28 26 Z M20 54 H44'
    case 'moons':
    case 'astrology':
    case 'zodiac':
      return 'M40 12 A20 20 0 1 0 40 52 A15 15 0 1 1 40 12 Z'
    case 'tools':
    case 'artisan':
    case 'warrior':
      return 'M32 10 V40 M24 18 H40 M26 40 H38 L36 54 H28 Z'
    case 'divination':
    case 'oracle':
      return 'M20 12 H44 V52 H20 Z M26 22 H38 M26 30 H38 M26 38 H34'
    case 'mantras':
    case 'emotions':
    case 'musicians':
    case 'healer':
      return 'M14 32 Q23 16 32 32 T50 32 M14 42 Q23 26 32 42 T50 42'
    default:
      return 'M18 14 H46 V50 H18 Z M24 22 H40 M24 30 H40 M24 38 H36'
  }
}

export function ItemVisual({
  match,
  size,
  large = false,
}: {
  match: PreviewMatch
  size: number
  large?: boolean
}) {
  const [failed, setFailed] = useState(false)
  const frame: CSSProperties = {
    width: size,
    height: size,
    flex: '0 0 auto',
    borderRadius: large ? 12 : 8,
    overflow: 'hidden',
    border: '1px solid rgba(212, 164, 150, 0.45)',
    background: 'linear-gradient(160deg, rgba(116, 107, 142, 0.35), rgba(139, 91, 82, 0.35))',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  }

  if (match.image && !failed) {
    return (
      <span style={frame} data-visual="item">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={match.image}
          alt={match.name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      </span>
    )
  }

  if (match.swatch) {
    return (
      <span style={{ ...frame, background: match.swatch }} data-visual="swatch" role="img" aria-label={match.name + ' color swatch'} />
    )
  }

  return (
    <span style={frame} data-visual="emblem" role="img" aria-label={match.categoryLabel + ' emblem'}>
      <svg viewBox="0 0 64 64" width={size * 0.78} height={size * 0.78} aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="none" stroke={COPPER} strokeWidth="1.2" opacity="0.7" />
        <path d={emblemPath(match.categoryKey)} fill="none" stroke={COPPER} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

type BosState = 'idle' | 'saving' | 'saved' | 'error'

function QuickPreview({
  match,
  intentionKey,
  intentionLabel,
  id,
  anchor,
  pinned,
  onPointerEnter,
  onPointerLeave,
  onClose,
  popRef,
}: {
  match: PreviewMatch
  intentionKey: string
  intentionLabel: string
  id: string
  anchor: DOMRect
  pinned: boolean
  onPointerEnter: () => void
  onPointerLeave: () => void
  onClose: () => void
  popRef: MutableRefObject<HTMLDivElement | null>
}) {
  const [bos, setBos] = useState<BosState>('idle')
  const [bosMsg, setBosMsg] = useState<string>('')
  const [pos, setPos] = useState<{ top: number; left: number; width: number; placement: 'below' | 'above' | 'right' | 'left' | 'dock' } | null>(null)

  const [maxH, setMaxH] = useState<number | null>(null)

  useLayoutEffect(() => {
    const el = popRef.current
    const vw = window.innerWidth
    const vh = window.innerHeight
    const width = Math.min(360, vw - 16)
    const inner = el?.firstElementChild as HTMLElement | null
    const natural = (inner?.scrollHeight ?? 380) + 8
    const margin = 8
    const gap = 6
    let left = anchor.left
    if (left + width > vw - 8) left = vw - 8 - width
    if (left < 8) left = 8
    const spaceBelow = vh - margin - (anchor.bottom + gap)
    const spaceAbove = anchor.top - gap - margin
    let placement: 'below' | 'above' | 'right' | 'left' | 'dock'
    let top: number
    let avail: number
    const spaceRight = vw - margin - (anchor.right + gap)
    const spaceLeft = anchor.left - gap - margin
    if (natural <= spaceBelow) placement = 'below'
    else if (natural <= spaceAbove) placement = 'above'
    else if (spaceRight >= width + 8 || spaceLeft >= width + 8) {
      placement = spaceRight >= width + 8 ? 'right' : 'left'
    } else placement = spaceAbove > spaceBelow ? 'above' : 'below'
    if (placement === 'right' || placement === 'left') {
      left = placement === 'right' ? anchor.right + gap : anchor.left - gap - width
      avail = vh - margin * 2
      const h = Math.min(natural, avail)
      top = Math.min(Math.max(margin, anchor.top), vh - margin - h)
    } else {
      avail = Math.max(160, placement === 'below' ? spaceBelow : spaceAbove)
      const h = Math.min(natural, avail)
      top = placement === 'below' ? anchor.bottom + gap : Math.max(margin, anchor.top - gap - h)
    }
    if (vw < 640) {
      // Phones: dock the preview to the bottom edge so every action stays visible and tappable.
      const h = Math.min(natural, vh - margin * 2)
      setMaxH(vh - margin * 2)
      setPos({ top: vh - margin - h, left: Math.max(8, (vw - width) / 2), width, placement: 'dock' })
      return
    }
    setMaxH(avail)
    setPos({ top, left, width, placement })
  }, [anchor, popRef, match.entry_id])

  async function addToBos() {
    if (bos === 'saving') return
    setBos('saving')
    setBosMsg('')
    const lines = [
      '**' + match.name + '** (' + match.categoryLabel + ') · from Search by Intention: ' + intentionLabel,
      '',
      match.summary ?? '',
      match.reason && match.reason !== match.summary ? '\n' + match.reason : '',
      match.toxic ? '\n⚠ Toxic · do not ingest.' + (match.warning ? ' ' + match.warning : '') : '',
      match.cultural_care_notice ? '\nCultural care · learned, not taken.' : '',
      '',
      '[Open the Compendium entry](' + match.href + ')',
      '',
      'My notes:',
    ].filter((l, i, arr) => !(l === '' && arr[i - 1] === ''))
    try {
      const res = await fetch('/api/community/bos/entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: match.name + ' · ' + intentionLabel,
          body: lines.join('\n'),
          entryType: 'note',
          tagsRaw: ['intention', intentionLabel, match.name, match.categoryLabel].join(', '),
          linkedEntryIds: [match.entry_id],
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.ok) {
        setBos('saved')
        setBosMsg('Saved to your Book of Shadows.')
      } else {
        setBos('error')
        setBosMsg(data.message || 'Could not save right now.')
      }
    } catch {
      setBos('error')
      setBosMsg('We couldn’t save this right now. Please try again.')
    }
  }

  const workingHref =
    '/community/sanctuary/working-table?add=' + encodeURIComponent(match.entry_id) + '&intention=' + encodeURIComponent(intentionKey)
  const bosPrefillHref =
    '/community/journal?prompt=' +
    encodeURIComponent(match.name + ' (' + match.categoryLabel + ') · ' + intentionLabel + (match.summary ? '\n\n' + match.summary : '') + '\n\nMy notes: ')

  const actionBase: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '7px 11px',
    borderRadius: 999,
    fontSize: 13,
    fontWeight: 600,
    textDecoration: 'none',
    cursor: 'pointer',
    fontFamily: 'inherit',
    border: '1px solid ' + COPPER,
    lineHeight: 1.2,
  }

  const node = (
    <div
      ref={popRef}
      id={id}
      role="dialog"
      aria-label={match.name + ' quick preview'}
      data-testid="intention-popover"
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      style={{
        position: 'fixed',
        top: pos?.top ?? -9999,
        left: pos?.left ?? -9999,
        width: pos?.width ?? 340,
        zIndex: 1200,
        visibility: pos ? 'visible' : 'hidden',
        // Pointer-safe bridge: transparent padding covers the gap back to the card.
        paddingTop: pos?.placement === 'below' ? 8 : 0,
        paddingBottom: pos?.placement === 'above' ? 8 : 0,
        marginTop: pos?.placement === 'below' ? -8 : 0,
        marginBottom: pos?.placement === 'above' ? -8 : 0,
        paddingLeft: pos?.placement === 'right' ? 8 : 0,
        paddingRight: pos?.placement === 'left' ? 8 : 0,
        marginLeft: pos?.placement === 'right' ? -8 : 0,
        marginRight: pos?.placement === 'left' ? -8 : 0,
      }}
    >
      <div
        style={{
          background: 'rgba(30, 12, 35, 0.97)',
          color: '#fcf4f3',
          border: '1px solid ' + COPPER,
          borderRadius: 14,
          boxShadow: '0 18px 40px rgba(0,0,0,0.55)',
          padding: 12,
          maxHeight: maxH ? Math.max(150, maxH - 8) : 'calc(100vh - 24px)',
          overflowY: 'auto',
        }}
      >
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <ItemVisual match={match} size={92} large />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
              <h4 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 500, color: COPPER, lineHeight: 1.1 }}>
                {match.name}
              </h4>
              {pinned ? (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close preview"
                  style={{ background: 'transparent', border: '1px solid rgba(212,164,150,.5)', color: COPPER, borderRadius: 999, width: 26, height: 26, cursor: 'pointer', lineHeight: 1 }}
                >
                  ×
                </button>
              ) : null}
            </div>
            <span
              style={{
                display: 'inline-block',
                marginTop: 6,
                padding: '2px 9px',
                borderRadius: 999,
                fontSize: 11,
                letterSpacing: 0.4,
                textTransform: 'uppercase',
                background: 'rgba(139, 91, 82, 0.45)',
                border: '1px solid rgba(212,164,150,.5)',
                color: '#f3d9d1',
              }}
            >
              {match.categoryLabel}
            </span>
            {match.toxic ? (
              <div style={{ marginTop: 6 }}>
                <ToxicBadge />
              </div>
            ) : null}
          </div>
        </div>

        {match.summary ? (
          <p style={{ margin: '8px 0 0', fontSize: 13.5, lineHeight: 1.45 }}>{match.summary}</p>
        ) : null}
        {match.reason && match.reason !== match.summary ? (
          <p style={{ margin: '6px 0 0', fontSize: 13, color: '#dfd0df' }}>
            {match.reason}
          </p>
        ) : null}
        {match.toxic ? (
          <p role="note" style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--danger)', borderLeft: '3px solid var(--danger)', paddingLeft: 8 }}>
            {match.warning ?? 'Toxic / baneful. Do not ingest.'}
          </p>
        ) : null}
        {match.cultural_care_notice ? (
          <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--warn)' }}>Cultural care · learned, not taken</p>
        ) : null}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          <button
            type="button"
            onClick={addToBos}
            disabled={bos === 'saving' || bos === 'saved'}
            data-action="add-to-bos"
            style={{ ...actionBase, background: CLAY, color: '#fcf4f3', opacity: bos === 'saving' ? 0.7 : 1 }}
          >
            {bos === 'saved' ? 'Added to Book of Shadows' : bos === 'saving' ? 'Saving…' : 'Add to Book of Shadows'}
          </button>
          <a href={workingHref} data-action="add-to-working" style={{ ...actionBase, background: 'transparent', color: '#f3d9d1' }}>
            Add to Working / Spell
          </a>
          <a href={match.href} data-action="open-compendium" style={{ ...actionBase, background: 'transparent', color: '#f3d9d1' }}>
            Open full Compendium entry
          </a>
        </div>
        {bosMsg ? (
          <p role="status" style={{ margin: '8px 0 0', fontSize: 13, color: bos === 'error' ? 'var(--danger)' : COPPER }}>
            {bosMsg}{' '}
            {bos === 'saved' ? <a href="/community/book-of-shadows" style={{ color: COPPER }}>Open Book of Shadows</a> : null}
            {bos === 'error' ? <a href={bosPrefillHref} style={{ color: COPPER }}>Open a prefilled Book of Shadows entry instead</a> : null}
          </p>
        ) : null}
      </div>
    </div>
  )

  return createPortal(node, document.body)
}

export default function IntentionMatchCard({
  match,
  intentionKey,
  intentionLabel,
  open,
  pinned,
  onOpen,
  onClose,
  onTogglePin,
}: {
  match: PreviewMatch
  intentionKey: string
  intentionLabel: string
  open: boolean
  pinned: boolean
  onOpen: (pinned: boolean) => void
  onClose: () => void
  onTogglePin: () => void
}) {
  const reactId = useId()
  const popId = 'intention-preview-' + reactId.replace(/:/g, '')
  const cardRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const popRef = useRef<HTMLDivElement | null>(null)
  const openTimer = useRef<number | null>(null)
  const closeTimer = useRef<number | null>(null)
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
    const [mounted, setMounted] = useState(false)
  // After Esc / closing while the pointer is still over the card or preview, don't let hover reopen it
  // until the pointer has left (closing can uncover the card under the cursor and fire pointerenter).
  const suppressHover = useRef(false)
  const skipFocusOpen = useRef(false)

  useEffect(() => setMounted(true), [])

  const clearTimers = () => {
    if (openTimer.current) window.clearTimeout(openTimer.current)
    if (closeTimer.current) window.clearTimeout(closeTimer.current)
    openTimer.current = null
    closeTimer.current = null
  }
  useEffect(() => clearTimers, [])

  const measure = useCallback(() => {
    const el = cardRef.current
    if (el) setAnchor(el.getBoundingClientRect())
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    measure()
    const onMove = () => measure()
    window.addEventListener('scroll', onMove, true)
    window.addEventListener('resize', onMove)
    return () => {
      window.removeEventListener('scroll', onMove, true)
      window.removeEventListener('resize', onMove)
    }
  }, [open, measure])

  // Esc or outside tap closes.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        clearTimers()
        suppressHover.current = true
        hoverBlockedUntilPointerMoves = true
        skipFocusOpen.current = true
        onClose()
        triggerRef.current?.focus({ preventScroll: true })
        skipFocusOpen.current = false
      }
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (cardRef.current?.contains(t) || popRef.current?.contains(t)) return
      clearTimers()
      onClose()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open, onClose])

  const fineHover = (e: React.PointerEvent) => e.pointerType === 'mouse'

  const scheduleClose = () => {
    if (pinned) return
    if (closeTimer.current) window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => {
      // Keep open while keyboard focus is inside the card or popover.
      const a = document.activeElement
      if (a && (cardRef.current?.contains(a) || popRef.current?.contains(a))) return
      onClose()
    }, 260)
  }
  const cancelClose = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current)
    closeTimer.current = null
  }

  return (
    <div
      ref={cardRef}
      data-intention-card={match.entry_id}
      onPointerEnter={e => {
        if (!fineHover(e) || suppressHover.current || hoverBlockedUntilPointerMoves) return
        cancelClose()
        if (openTimer.current) window.clearTimeout(openTimer.current)
        openTimer.current = window.setTimeout(() => onOpen(false), 160)
      }}
      onPointerLeave={e => {
        if (!fineHover(e)) return
        const to = e.relatedTarget as Node | null
        if (!to || !popRef.current?.contains(to)) suppressHover.current = false
        if (openTimer.current) window.clearTimeout(openTimer.current)
        scheduleClose()
      }}
      style={{
        position: 'relative',
        background: 'var(--surface)',
        border: '1px solid ' + (open ? COPPER : match.toxic ? 'var(--danger)' : match.cultural_care_notice ? 'var(--warn)' : 'var(--line)'),
        borderRadius: 'var(--radius)',
        boxShadow: open ? '0 0 0 1px ' + COPPER : undefined,
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? popId : undefined}
        aria-haspopup="dialog"
        onClick={() => {
          clearTimers()
          if (open && pinned) suppressHover.current = true
          onTogglePin()
        }}
        onFocus={e => {
          // Keyboard focus opens the preview; pointer focus is handled by click/hover.
          if (!skipFocusOpen.current && e.currentTarget.matches(':focus-visible')) onOpen(true)
        }}
        style={{
          display: 'flex',
          gap: 12,
          alignItems: 'flex-start',
          width: '100%',
          textAlign: 'left',
          background: 'transparent',
          border: 'none',
          color: 'inherit',
          padding: '10px 12px',
          cursor: 'pointer',
          font: 'inherit',
        }}
      >
        <ItemVisual match={match} size={68} />
        <span style={{ minWidth: 0, flex: 1 }}>
          <span style={{ display: 'block', fontWeight: 600, color: 'var(--ink)' }}>
            {match.name}
            {match.toxic ? <ToxicBadge /> : null}
          </span>
          <span style={{ display: 'block', fontSize: 13, color: '#dfd0df', marginTop: 4 }}>
            {CARD_CATEGORY[match.categoryKey] ?? match.categoryLabel}
          </span>
          {match.reason ? (
            <span style={{ display: 'block', fontSize: 14, color: '#fcf4f3', marginTop: 4, lineHeight: 1.4 }}>
              {match.reason}
            </span>
          ) : null}
          {match.cultural_care_notice ? (
            <span style={{ display: 'block', fontSize: 12, color: 'var(--warn)', marginTop: 6 }}>
              Cultural care · learned, not taken
            </span>
          ) : null}
          <span style={{ display: 'block', fontSize: 12, color: COPPER, marginTop: 6, opacity: 0.9 }}>
            Quick preview
          </span>
        </span>
      </button>

      {mounted && open && anchor ? (
        <QuickPreview
          match={match}
          intentionKey={intentionKey}
          intentionLabel={intentionLabel}
          id={popId}
          anchor={anchor}
          pinned={pinned}
          popRef={popRef}
          onClose={() => {
            clearTimers()
            onClose()
          }}
          onPointerEnter={cancelClose}
          onPointerLeave={() => {
            suppressHover.current = false
            scheduleClose()
          }}
        />
      ) : null}
    </div>
  )
}
