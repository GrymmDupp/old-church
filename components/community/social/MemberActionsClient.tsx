'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import FlagButton from './FlagButton'

export default function MemberActionsClient({
  otherUserId,
  otherAllowsDms,
  meAllowsDms,
  initialBlocked,
}: {
  otherUserId: string
  otherAllowsDms: boolean
  meAllowsDms: boolean
  initialBlocked: boolean
}) {
  const router = useRouter()
  const [blocked, setBlocked] = useState(initialBlocked)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function startDm() {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/community/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otherUserId }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setError(data.message || 'Could not start conversation.')
      } else {
        router.push('/community/messages?thread=' + encodeURIComponent(data.threadId))
      }
    } finally {
      setBusy(false)
    }
  }

  async function toggleBlock() {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/community/blocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otherUserId, block: !blocked }),
      })
      if (res.ok) setBlocked(b => !b)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ display: 'grid', gap: 8, fontFamily: 'var(--font-body, Newsreader, Georgia, serif)' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        {otherAllowsDms && !blocked ? (
          <button
            type="button"
            onClick={startDm}
            disabled={busy}
            style={{
              background: '#8f5b52',
              color: '#fcf4f3',
              border: 'none',
              borderRadius: 8,
              padding: '7px 14px',
              fontSize: 14,
              cursor: 'pointer',
              fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
            }}
          >
            Send Message
          </button>
        ) : (
          <span style={{ fontSize: 13, color: '#cbbdd0' }}>
            {blocked ? 'Blocked' : 'Direct messages turned off'}
          </span>
        )}
        <button
          type="button"
          onClick={toggleBlock}
          disabled={busy}
          style={{
            background: 'transparent',
            color: '#cbbdd0',
            border: '1px solid rgba(212, 164, 150, 0.35)',
            borderRadius: 8,
            padding: '6px 12px',
            fontSize: 13,
            cursor: 'pointer',
            fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
          }}
        >
          {blocked ? 'Unblock' : 'Block'}
        </button>
        <FlagButton targetType="member" targetId={otherUserId} label="Report" subtle={false} />
      </div>
      {otherAllowsDms && !meAllowsDms && !blocked && (
        <span style={{ fontSize: 12, color: '#cbbdd0' }}>
          Tip: turn on DMs in <a href="/community/profile" style={{ color: '#d4a496' }}>My Profile</a> to start a new message.
        </span>
      )}
      {error && <p role="alert" style={{ margin: 0, color: '#f2a69c', fontSize: 13 }}>{error}</p>}
    </div>
  )
}
