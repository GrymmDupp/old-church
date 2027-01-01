'use client'
import { useEffect, useRef, useState } from 'react'
import { relativeTime, type CommunityNotification } from '@/lib/community/social'

export default function NotificationBell({ initialUnread = 0 }: { initialUnread?: number }) {
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(initialUnread)
  const [items, setItems] = useState<CommunityNotification[]>([])
  const [loaded, setLoaded] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  async function toggleOpen() {
    const next = !open
    setOpen(next)
    if (next && !loaded) {
      const res = await fetch('/api/community/notifications').catch(() => null)
      const data = await res?.json().catch(() => ({}))
      if (data?.ok) {
        setItems(data.notifications ?? [])
        setUnread(data.unreadCount ?? 0)
        setLoaded(true)
      }
    }
  }

  async function markAllRead() {
    await fetch('/api/community/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
    setUnread(0)
    setItems(prev => prev.map(i => ({ ...i, readAt: i.readAt || new Date().toISOString() })))
  }

  return (
    <div ref={wrapRef} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
      <button
        type="button"
        onClick={toggleOpen}
        aria-label={'Activity notifications' + (unread ? ', ' + unread + ' unread' : '')}
        aria-expanded={open}
        style={{
          position: 'relative',
          background: '#2a1531',
          border: '1px solid rgba(212, 164, 150, 0.35)',
          borderRadius: 999,
          width: 34,
          height: 34,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fcf4f3',
          cursor: 'pointer',
          padding: 0,
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && (
          <span
            style={{
              position: 'absolute',
              top: -4,
              right: -4,
              minWidth: 17,
              height: 17,
              borderRadius: 999,
              background: '#8f5b52',
              border: '1px solid #fcf4f3',
              color: '#fcf4f3',
              fontSize: 10,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 4px',
            }}
          >
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Recent activity"
          style={{
            position: 'absolute',
            top: 42,
            right: 0,
            width: 310,
            maxWidth: 'calc(100vw - 24px)',
            background: '#1e0c23',
            border: '1px solid #8f5b52',
            borderRadius: 12,
            boxShadow: '0 18px 48px rgba(0,0,0,0.72)',
            zIndex: 900,
            overflow: 'hidden',
            fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderBottom: '1px solid rgba(212, 164, 150, 0.25)' }}>
            <strong style={{ color: '#fcf4f3', fontSize: 14 }}>Activity</strong>
            {unread > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                style={{ background: 'transparent', border: 'none', color: '#d4a496', fontSize: 12, cursor: 'pointer', fontFamily: 'var(--font-body, Newsreader, Georgia, serif)' }}
              >
                Mark all read
              </button>
            )}
          </div>
          <div style={{ maxHeight: 320, overflowY: 'auto' }}>
            {items.length === 0 ? (
              <p style={{ margin: 0, padding: 16, fontSize: 13, color: '#cbbdd0' }}>You don’t have any notifications right now. We’ll let you know here when something new happens.</p>
            ) : items.slice(0, 8).map(n => (
              <a
                key={n.id}
                href={n.href || '/community/notifications'}
                onClick={() => setOpen(false)}
                style={{
                  display: 'block',
                  padding: '10px 14px',
                  textDecoration: 'none',
                  borderBottom: '1px solid rgba(212, 164, 150, 0.14)',
                  background: n.readAt ? '#1e0c23' : '#2a1531',
                }}
              >
                <div style={{ color: '#fcf4f3', fontSize: 13, lineHeight: 1.35 }}>{n.title}</div>
                {n.body && <div style={{ color: '#cbbdd0', fontSize: 12, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.body}</div>}
                <div style={{ color: '#d4a496', fontSize: 11, marginTop: 3 }}>{relativeTime(n.createdAt)}</div>
              </a>
            ))}
          </div>
          <a
            href="/community/notifications"
            onClick={() => setOpen(false)}
            style={{ display: 'block', textAlign: 'center', padding: '9px 12px', fontSize: 13, color: '#d4a496', textDecoration: 'none', borderTop: '1px solid rgba(212, 164, 150, 0.25)', background: '#1e0c23' }}
          >
            See all activity →
          </a>
        </div>
      )}
    </div>
  )
}
