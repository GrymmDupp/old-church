'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function MarkAllReadButton() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function markAll() {
    setBusy(true)
    try {
      await fetch('/api/community/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      router.refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      onClick={markAll}
      disabled={busy}
      style={{
        background: '#2a1531',
        color: '#d4a496',
        border: '1px solid rgba(212, 164, 150, 0.45)',
        borderRadius: 8,
        padding: '6px 14px',
        fontSize: 13,
        cursor: 'pointer',
        fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
      }}
    >
      {busy ? 'Marking…' : 'Mark all read'}
    </button>
  )
}
