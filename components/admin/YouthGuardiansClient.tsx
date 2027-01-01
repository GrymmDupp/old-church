'use client'
import { useState } from 'react'
import type { PendingGuardianRow } from '@/lib/data/teen-seekers'

export default function YouthGuardiansClient({ initialRows }: { initialRows: PendingGuardianRow[] }) {
  const [rows, setRows] = useState<PendingGuardianRow[]>(initialRows)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')

  async function confirmRow(minorUserId: string) {
    setBusyId(minorUserId)
    setNotice('')
    try {
      const res = await fetch('/api/admin/youth/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ minorUserId }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setNotice(data.message || 'Could not confirm guardian.')
      } else {
        setRows(prev =>
          prev.map(r =>
            r.minorUserId === minorUserId
              ? { ...r, guardianStatus: 'confirmed', guardianConfirmedAt: new Date().toISOString() }
              : r
          )
        )
        setNotice('Guardian confirmed. The teen account is now active.')
      }
    } finally {
      setBusyId(null)
    }
  }

  async function copyLink(row: PendingGuardianRow) {
    if (!row.token) return
    const url = window.location.origin + '/guardian/confirm?token=' + encodeURIComponent(row.token)
    try {
      await navigator.clipboard.writeText(url)
      setCopiedId(row.minorUserId)
      setTimeout(() => setCopiedId(null), 2500)
    } catch {
      window.prompt('Copy this guardian confirmation link:', url)
    }
  }

  const pending = rows.filter(r => r.guardianStatus === 'pending')
  const confirmed = rows.filter(r => r.guardianStatus === 'confirmed')

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {notice ? (
        <p role="status" style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(184,114,86,0.18)', border: '1px solid #d4a49666', margin: 0 }}>
          {notice}
        </p>
      ) : null}

      <section>
        <h2 style={{ fontFamily: "'Almendra Display', Georgia, serif", fontSize: 24, fontWeight: 400, margin: '0 0 10px' }}>
          Waiting for guardian confirmation ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <p style={{ opacity: 0.8 }}>No teen accounts are waiting right now.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {pending.map(r => (
              <div
                key={r.minorUserId}
                style={{
                  padding: 16,
                  borderRadius: 12,
                  border: '1px solid #d4a49644',
                  background: 'var(--surface, #221c27)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 14,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <strong style={{ fontSize: 16 }}>{r.displayName || 'Unnamed teen'}</strong>{' '}
                  <span style={{ opacity: 0.8, fontSize: 14 }}>({r.email || 'no email'})</span>
                  <div style={{ fontSize: 14, marginTop: 4, opacity: 0.9 }}>
                    Guardian email: <strong>{r.guardianEmail || '—'}</strong> · Birth date: {r.birthDate || '—'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {r.token ? (
                    <button
                      type="button"
                      onClick={() => copyLink(r)}
                      style={{
                        padding: '8px 14px',
                        borderRadius: 8,
                        border: '1px solid #d4a49666',
                        background: 'transparent',
                        color: 'inherit',
                        cursor: 'pointer',
                        fontFamily: "'Newsreader', Georgia, serif",
                        fontSize: 14,
                      }}
                    >
                      {copiedId === r.minorUserId ? 'Link copied!' : 'Copy guardian link'}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={busyId === r.minorUserId}
                    onClick={() => confirmRow(r.minorUserId)}
                    style={{
                      padding: '8px 14px',
                      borderRadius: 8,
                      border: 'none',
                      background: '#b87256',
                      color: '#fff',
                      cursor: 'pointer',
                      fontFamily: "'Newsreader', Georgia, serif",
                      fontSize: 14,
                      fontWeight: 600,
                    }}
                  >
                    {busyId === r.minorUserId ? 'Confirming…' : 'Confirm guardian'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 style={{ fontFamily: "'Almendra Display', Georgia, serif", fontSize: 24, fontWeight: 400, margin: '0 0 10px' }}>
          Confirmed Teen Seekers ({confirmed.length})
        </h2>
        {confirmed.length === 0 ? (
          <p style={{ opacity: 0.8 }}>No confirmed teen accounts yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {confirmed.map(r => (
              <div
                key={r.minorUserId}
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: '1px solid #d4a49633',
                  background: 'var(--surface, #221c27)',
                  fontSize: 14,
                }}
              >
                <strong>{r.displayName || 'Unnamed teen'}</strong> ({r.email || '—'}) · Guardian: {r.guardianEmail || '—'} · Confirmed
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
