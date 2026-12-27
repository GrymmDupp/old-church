'use client'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { FLAG_INTRO_COPY, FLAG_REASONS, type FlagReasonCode, type FlagTargetType } from '@/lib/community/social'

export default function FlagButton({
  targetType,
  targetId,
  label = 'Flag',
  subtle = true,
}: {
  targetType: FlagTargetType
  targetId: string
  label?: string
  subtle?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [reasonCode, setReasonCode] = useState<FlagReasonCode>('verbal_abuse')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/community/flags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetType, targetId, reasonCode, reason }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setError(data.message || 'Could not send flag right now.')
      } else {
        setDone(true)
      }
    } catch {
      setError('Could not send flag. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  function close() {
    setOpen(false)
    setDone(false)
    setReason('')
    setError('')
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          background: subtle ? 'transparent' : 'rgba(54, 32, 62, 0.9)',
          border: subtle ? '1px solid transparent' : '1px solid rgba(212, 164, 150, 0.35)',
          borderRadius: 6,
          color: '#cbbdd0',
          fontSize: 12,
          padding: subtle ? '2px 6px' : '5px 10px',
          cursor: 'pointer',
          fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
        }}
        title="Flag verbal abuse, bullying, harassment, threats, or spam"
      >
        {label}
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <div
          onMouseDown={e => { if (e.target === e.currentTarget) close() }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(15, 6, 18, 0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="flag-dialog-title"
            style={{
              width: '100%',
              maxWidth: 460,
              background: '#1e0c23',
              border: '1px solid #8f5b52',
              borderRadius: 12,
              padding: 22,
              color: '#fcf4f3',
              boxShadow: '0 24px 64px rgba(0,0,0,0.65)',
              fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h2 id="flag-dialog-title" style={{ margin: 0, fontFamily: 'var(--font-display, "Almendra Display", Georgia, serif)', fontSize: 24, color: '#fcf4f3' }}>
                Flag for Civility
              </h2>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                style={{ background: 'transparent', border: 'none', color: '#cbbdd0', fontSize: 22, cursor: 'pointer', lineHeight: 1 }}
              >
                ×
              </button>
            </div>

            {done ? (
              <div role="status">
                <p style={{ color: '#d4a496', marginTop: 8 }}>Thanks for flagging this. Gussy &amp; Grymm will take a look when they check in.</p>
                <button
                  type="button"
                  onClick={close}
                  style={{
                    marginTop: 10,
                    background: '#8f5b52',
                    color: '#fcf4f3',
                    border: 'none',
                    borderRadius: 8,
                    padding: '8px 18px',
                    fontSize: 14,
                    cursor: 'pointer',
                    fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
                  }}
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
                <p style={{ margin: 0, fontSize: 14, color: '#cbbdd0', lineHeight: 1.5 }}>
                  {FLAG_INTRO_COPY}
                </p>
                <label style={{ display: 'grid', gap: 4, fontSize: 14 }}>
                  <span>Reason</span>
                  <select
                    value={reasonCode}
                    onChange={e => setReasonCode(e.target.value as FlagReasonCode)}
                    style={{
                      background: '#2a1531',
                      color: '#fcf4f3',
                      border: '1px solid #8f5b52',
                      borderRadius: 8,
                      padding: '8px 10px',
                      fontSize: 14,
                      fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
                    }}
                  >
                    {FLAG_REASONS.map(r => (
                      <option key={r.code} value={r.code}>{r.label}</option>
                    ))}
                  </select>
                </label>
                <label style={{ display: 'grid', gap: 4, fontSize: 14 }}>
                  <span>Details <span style={{ color: '#cbbdd0', fontSize: 12 }}>(optional)</span></span>
                  <textarea
                    value={reason}
                    onChange={e => setReason(e.target.value)}
                    maxLength={1000}
                    rows={3}
                    placeholder="Brief context if helpful…"
                    style={{
                      background: '#2a1531',
                      color: '#fcf4f3',
                      border: '1px solid rgba(212, 164, 150, 0.35)',
                      borderRadius: 8,
                      padding: '8px 10px',
                      fontSize: 14,
                      fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
                      resize: 'vertical',
                    }}
                  />
                </label>
                {error && <p role="alert" style={{ margin: 0, color: '#f2a69c', fontSize: 13 }}>{error}</p>}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                  <button
                    type="button"
                    onClick={close}
                    style={{
                      background: 'transparent',
                      color: '#cbbdd0',
                      border: '1px solid rgba(212, 164, 150, 0.35)',
                      borderRadius: 8,
                      padding: '8px 14px',
                      cursor: 'pointer',
                      fontSize: 14,
                      fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    style={{
                      background: '#8f5b52',
                      color: '#fcf4f3',
                      border: 'none',
                      borderRadius: 8,
                      padding: '8px 16px',
                      cursor: 'pointer',
                      fontSize: 14,
                      fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
                    }}
                  >
                    {busy ? 'Sending…' : 'Send flag'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
