'use client'
import { useState } from 'react'

export default function GuardianConfirmClient({
  token,
  teenName,
  alreadyConfirmed,
}: {
  token: string
  teenName: string
  alreadyConfirmed: boolean
}) {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(alreadyConfirmed)
  const [message, setMessage] = useState(
    alreadyConfirmed ? 'This teen account is already confirmed and active.' : ''
  )
  const [error, setError] = useState('')

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setError('')
    setMessage('')
    setBusy(true)
    try {
      const res = await fetch('/api/guardian/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, email }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setError(data.message || 'Could not confirm right now.')
      } else {
        setDone(true)
        setMessage(data.message || 'Confirmed! Your teen’s account is now active.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      {!done ? (
        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label htmlFor="guardian-email-verify" style={{ fontSize: 15, fontWeight: 600 }}>
            Enter your email address to confirm {teenName}&apos;s account
          </label>
          <input
            id="guardian-email-verify"
            type="email"
            required
            placeholder="parent@example.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            style={{
              padding: '10px 12px',
              borderRadius: 8,
              border: '1px solid #d4a49666',
              background: '#17131a',
              color: '#f2e8eb',
              fontFamily: "'Newsreader', Georgia, serif",
              fontSize: 16,
            }}
          />
          <button
            type="submit"
            disabled={busy}
            style={{
              padding: '11px 18px',
              borderRadius: 10,
              border: 'none',
              background: '#b87256',
              color: '#fff',
              fontFamily: "'Newsreader', Georgia, serif",
              fontSize: 16,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {busy ? 'Confirming…' : 'Confirm my teen’s account'}
          </button>
        </form>
      ) : null}
      {error ? (
        <p role="alert" style={{ marginTop: 12, color: '#f4a29e', fontSize: 15 }}>
          {error}
        </p>
      ) : null}
      {message ? (
        <p role="status" style={{ marginTop: 12, color: '#d4e8c4', fontSize: 15, lineHeight: 1.5 }}>
          {message}
        </p>
      ) : null}
    </div>
  )
}
