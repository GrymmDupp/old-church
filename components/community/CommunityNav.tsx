'use client'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import FeedbackButton from '@/components/community/FeedbackButton'

type NavLink = { href: string; label: string }
type Hub = { id: string; label: string; links: NavLink[] }

// Desktop hubs (4 grouped dropdowns). "Home" lives on the Purple Door logo, and
// Sanctuary also stays in the Atmosphere pill + footer, so neither takes a prime tab.
const HUBS: Hub[] = [
  {
    id: 'today', label: 'Today', links: [
      { href: '/community', label: 'Home' },
      { href: '/community/sky', label: 'Sky & Wheel' },
      { href: '/community/planner', label: 'Daily Planner' },
      { href: '/community/start-here', label: 'Start Here' },
    ],
  },
  {
    id: 'compendium', label: 'Compendium', links: [
      { href: '/community/codex', label: 'Compendium' },
      { href: '/community/intentions', label: 'Intentions' },
      { href: '/community/foraging', label: 'Foraging' },
      { href: '/community/library', label: 'Library' },
      { href: '/community/resources', label: 'Resources' },
    ],
  },
  {
    id: 'practice', label: 'Practice', links: [
      { href: '/community/book-of-shadows', label: 'Book of Shadows' },
      { href: '/community/divination', label: 'Divination' },
      { href: '/community/altar', label: 'Altar' },
      { href: '/community/sanctuary', label: 'Sanctuary' },
      { href: '/community/audio', label: 'Audio' },
    ],
  },
  {
    id: 'community', label: 'Community', links: [
      { href: '/community/hearth', label: 'The Hearth' },
      { href: '/community/guilds', label: 'Guilds' },
      { href: '/community/events', label: 'Events' },
      { href: '/community/fundraisers', label: 'Fundraisers' },
      { href: '/community/chat', label: 'Chat' },
      { href: '/community/showcase', label: 'Showcase' },
      { href: '/beyond-the-veil', label: 'Beyond the Veil' },
      { href: '/community/members', label: 'Members' },
    ],
  },
]

// Pages that belong to a hub but are not listed in its dropdown.
const HUB_EXTRA: Record<string, string[]> = {
  today: ['/community/today', '/community/word-of-the-day'],
  compendium: ['/community/search', '/community/correspondences', '/community/learning', '/community/foraging-log'],
  practice: ['/community/journal', '/community/settings/practice'],
  community: ['/community/messages', '/community/notifications', '/community/profile', '/community/ancestors'],
}

const MORE_GROUPS: { label: string; links: NavLink[] }[] = [
  {
    label: 'Practice', links: [
      { href: '/community/book-of-shadows', label: 'Book of Shadows' },
      { href: '/community/divination', label: 'Divination' },
      { href: '/community/altar', label: 'Altar' },
      { href: '/community/sanctuary', label: 'Sanctuary' },
      { href: '/community/audio', label: 'Audio' },
    ],
  },
  {
    label: 'Tools & Library', links: [
      { href: '/community/intentions', label: 'Intentions' },
      { href: '/community/foraging', label: 'Foraging' },
      { href: '/community/planner', label: 'Daily Planner' },
      { href: '/community/library', label: 'Library' },
      { href: '/community/resources', label: 'Resources' },
      { href: '/community/start-here', label: 'Start Here' },
    ],
  },
  {
    label: 'Community', links: [
      { href: '/community/hearth', label: 'The Hearth' },
      { href: '/community/members', label: 'Members' },
      { href: '/community/messages', label: 'Messages' },
      { href: '/community/notifications', label: 'Activity' },
      { href: '/community/chat', label: 'Chat' },
      { href: '/community/showcase', label: 'Showcase' },
      { href: '/beyond-the-veil', label: 'Beyond the Veil' },
    ],
  },
  {
    label: 'Settings', links: [
      { href: '/community/profile', label: 'My Profile & DMs' },
      { href: '/community/settings/practice', label: 'Practice & BoS' },
      { href: '/community/settings/reminders', label: 'Reminders' },
      { href: '/community/settings/privacy', label: 'Broom-Closet Privacy' },
    ],
  },
]

const MOBILE_TABS: NavLink[] = [
  { href: '/community', label: 'Today' },
  { href: '/community/codex', label: 'Compendium' },
  { href: '/community/guilds', label: 'Guilds' },
  { href: '/community/events', label: 'Events' },
  { href: '/community/planner', label: 'Planner' },
]

function norm(p: string) {
  return p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p
}

function matches(pathname: string, href: string) {
  const p = norm(pathname)
  if (href === '/community') return p === '/community'
  return p === href || p.startsWith(href + '/')
}

function hubFor(pathname: string): string | null {
  for (const hub of HUBS) {
    if (hub.links.some(l => matches(pathname, l.href))) return hub.id
    if ((HUB_EXTRA[hub.id] ?? []).some(h => matches(pathname, h))) return hub.id
  }
  return null
}

function TabIcon({ name }: { name: string }) {
  const common = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
  switch (name) {
    case 'Today': // sun over the wheel
      return <svg {...common}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
    case 'Compendium': // open book
      return <svg {...common}><path d="M12 6c-1.8-1.4-4.2-2-8-2v14c3.8 0 6.2.6 8 2 1.8-1.4 4.2-2 8-2V4c-3.8 0-6.2.6-8 2z" /><path d="M12 6v14" /></svg>
    case 'Guilds': // three gathered figures
      return <svg {...common}><circle cx="12" cy="8" r="3" /><path d="M6.5 20a5.5 5.5 0 0 1 11 0" /><circle cx="5" cy="10" r="2" /><path d="M1.5 19a3.8 3.8 0 0 1 4-3.6" /><circle cx="19" cy="10" r="2" /><path d="M22.5 19a3.8 3.8 0 0 0-4-3.6" /></svg>
    case 'Events': // calendar
      return <svg {...common}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
    default: // more
      return <svg {...common}><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
  }
}

/** Desktop: 4 hub dropdowns (click / hover / keyboard). Hidden below 768px. */
export function CommunityHubNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname() ?? ''
  const [open, setOpen] = useState<string | null>(null)
  const navRef = useRef<HTMLElement>(null)
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const menuRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hoverOpened = useRef<string | null>(null)
  const baseId = useId()
  const activeHub = hubFor(pathname)

  const cancelClose = () => { if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null } }

  // Close on route change.
  useEffect(() => { setOpen(null); hoverOpened.current = null }, [pathname])

  // Close on Escape (returning focus to the hub button) or outside click/tap.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const b = btnRefs.current[open]
        setOpen(null); hoverOpened.current = null
        b?.focus()
      }
    }
    const onDown = (e: PointerEvent | MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) { setOpen(null); hoverOpened.current = null }
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown) }
  }, [open])

  useEffect(() => () => cancelClose(), [])

  const focusItem = (hubId: string, index: number) => {
    // Unhide synchronously so the item can take focus before React re-renders.
    const menu = menuRefs.current[hubId]
    if (menu) menu.hidden = false
    setOpen(hubId)
    const items = menuRefs.current[hubId]?.querySelectorAll<HTMLElement>('[role="menuitem"]')
    if (!items || !items.length) return
    const i = (index + items.length) % items.length
    items[i]?.focus()
  }

  const onButtonKey = (e: React.KeyboardEvent, hub: Hub, idx: number) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(hub.id); focusItem(hub.id, 0) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setOpen(hub.id); focusItem(hub.id, -1) }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      const next = HUBS[(idx + (e.key === 'ArrowRight' ? 1 : -1) + HUBS.length) % HUBS.length]
      btnRefs.current[next.id]?.focus()
    }
  }

  const onMenuKey = (e: React.KeyboardEvent, hub: Hub) => {
    const items = Array.from(menuRefs.current[hub.id]?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
    const i = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus() }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus() }
    else if (e.key === 'Home') { e.preventDefault(); items[0]?.focus() }
    else if (e.key === 'End') { e.preventDefault(); items[items.length - 1]?.focus() }
    else if (e.key === 'Tab') { setOpen(null) }
  }

  return (
    <nav ref={navRef} className="codex-nav hub-nav" aria-label="Community">
      {isAdmin && (
        <a href="/admin" className="office-switch office-switch-compact codex-office-nav" title="Return to the owner area">
          <span aria-hidden="true">←</span> Back to Office
        </a>
      )}
      {HUBS.map((hub, idx) => {
        const isOpen = open === hub.id
        const isActive = activeHub === hub.id
        const menuId = `${baseId}-${hub.id}`
        return (
          <div
            key={hub.id}
            className="hub"
            data-open={isOpen ? 'true' : undefined}
            onPointerEnter={e => { if (e.pointerType !== 'mouse') return; cancelClose(); setOpen(hub.id); hoverOpened.current = hub.id }}
            onPointerLeave={e => {
              if (e.pointerType !== 'mouse') return
              cancelClose()
              closeTimer.current = setTimeout(() => {
                // Keep it open if the keyboard moved focus inside this hub.
                const el = navRef.current?.querySelector(`[data-hub="${hub.id}"]`)
                if (el && el.contains(document.activeElement) && document.activeElement !== document.body) return
                setOpen(o => (o === hub.id ? null : o))
                if (hoverOpened.current === hub.id) hoverOpened.current = null
              }, 180)
            }}
            onBlur={e => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(o => (o === hub.id ? null : o))
            }}
          >
            <button
              ref={el => { btnRefs.current[hub.id] = el }}
              type="button"
              className="hub-btn"
              data-hub-btn={hub.id}
              aria-expanded={isOpen}
              aria-haspopup="menu"
              aria-controls={menuId}
              data-active={isActive ? 'true' : undefined}
              onClick={() => {
                cancelClose()
                if (isOpen && hoverOpened.current === hub.id) { hoverOpened.current = null; return } // hover already opened it: keep open
                hoverOpened.current = null
                setOpen(isOpen ? null : hub.id)
              }}
              onKeyDown={e => onButtonKey(e, hub, idx)}
            >
              {hub.label}
              <svg className="hub-caret" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </button>
            <div
              ref={el => { menuRefs.current[hub.id] = el }}
              id={menuId}
              className="hub-menu"
              role="menu"
              aria-label={hub.label}
              data-hub={hub.id}
              hidden={!isOpen}
              onKeyDown={e => onMenuKey(e, hub)}
            >
              {hub.links.map(l => {
                const current = matches(pathname, l.href)
                return (
                  <Link key={l.href} href={l.href} role="menuitem" className="hub-menu-link" aria-current={current ? 'page' : undefined} onClick={() => setOpen(null)}>
                    {l.label}
                  </Link>
                )
              })}
            </div>
          </div>
        )
      })}
    </nav>
  )
}

/** Mobile (<768px): sticky 5-item bottom tab bar + "More" slide-up drawer. */
export function CommunityMobileTabs({ isAdmin = false, inShop = false }: { isAdmin?: boolean; inShop?: boolean }) {
  const pathname = usePathname() ?? ''
  const [moreOpen, setMoreOpen] = useState(false)
  const drawerRef = useRef<HTMLDivElement>(null)
  // Keep the closed (off-screen) drawer out of the tab order and away from screen readers.
  useEffect(() => {
    const d = drawerRef.current
    if (!d) return
    if (moreOpen) d.removeAttribute('inert')
    else d.setAttribute('inert', '')
  }, [moreOpen])
  const moreBtnRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()

  useEffect(() => { setMoreOpen(false) }, [pathname])

  const closeMore = useCallback(() => {
    setMoreOpen(false)
    moreBtnRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!moreOpen) return
    const drawer = drawerRef.current
    drawer?.querySelector<HTMLElement>('.more-close')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); closeMore(); return }
      if (e.key !== 'Tab' || !drawer) return
      const f = Array.from(drawer.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')).filter(el => el.offsetParent !== null)
      if (!f.length) return
      const first = f[0], last = f[f.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // Leaving the mobile breakpoint (rotate / resize) closes the drawer.
    const mq = window.matchMedia('(min-width: 768px)')
    const onMq = () => { if (mq.matches) setMoreOpen(false) }
    mq.addEventListener('change', onMq)
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; mq.removeEventListener('change', onMq) }
  }, [moreOpen, closeMore])

  const inMore = !inShop && MORE_GROUPS.some(g => g.links.some(l => matches(pathname, l.href)))
  const tabActive = (t: NavLink) => {
    if (inMore) return false
    if (t.href === '/community') return hubFor(pathname) === 'today'
    if (t.href === '/community/codex') return matches(pathname, t.href) || hubFor(pathname) === 'compendium'
    return matches(pathname, t.href)
  }
  const moreActive = inMore || hubFor(pathname) === 'practice' || norm(pathname).startsWith('/community/settings')

  return (
    <>
      {moreOpen && <div className="more-backdrop" onClick={closeMore} aria-hidden="true" />}
      <div
        ref={drawerRef}
        id="community-more-drawer"
        className="more-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-open={moreOpen ? 'true' : 'false'}
        aria-hidden={!moreOpen}
      >
        <div className="more-grip" aria-hidden="true" />
        <div className="more-head">
          <h2 id={titleId} className="more-title">More</h2>
          <button type="button" className="more-close" onClick={closeMore} aria-label="Close menu">×</button>
        </div>
        <div className="more-body">
          {MORE_GROUPS.map(g => (
            <section key={g.label} className="more-group" aria-label={g.label}>
              <h3 className="more-group-title">{g.label}</h3>
              <div className="more-links">
                {g.links.map(l => (
                  <Link key={l.href} href={l.href} className="more-link" aria-current={matches(pathname, l.href) ? 'page' : undefined} tabIndex={moreOpen ? 0 : -1} onClick={() => setMoreOpen(false)}>
                    {l.label}
                  </Link>
                ))}
              </div>
              {g.label === 'Settings' && (
                <div className="more-links more-links-extra">
                  <FeedbackButton label="Share Beta Feedback / Report a Bug" className="more-link more-feedback" tabIndex={moreOpen ? 0 : -1} />
                  {isAdmin && (
                    <a href="/admin" className="office-switch office-switch-compact more-office" tabIndex={moreOpen ? 0 : -1}>
                      <span aria-hidden="true">←</span> Back to Office
                    </a>
                  )}
                </div>
              )}
            </section>
          ))}
        </div>
      </div>

      <nav className="mobile-tabs" aria-label="Community">
        {MOBILE_TABS.map(t => {
          const active = !moreOpen && tabActive(t)
          return (
            <Link key={t.href} href={t.href} className="mobile-tab" aria-current={!inShop && matches(pathname, t.href) ? 'page' : undefined} data-active={active ? 'true' : undefined}>
              <TabIcon name={t.label} />
              <span>{t.label}</span>
            </Link>
          )
        })}
        <button
          ref={moreBtnRef}
          type="button"
          className="mobile-tab mobile-tab-more"
          aria-expanded={moreOpen}
          aria-controls="community-more-drawer"
          aria-haspopup="dialog"
          data-active={moreOpen || moreActive ? 'true' : undefined}
          onClick={() => (moreOpen ? closeMore() : setMoreOpen(true))}
        >
          <TabIcon name="More" />
          <span>More</span>
        </button>
      </nav>
    </>
  )
}
