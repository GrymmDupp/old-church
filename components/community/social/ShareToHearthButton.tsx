'use client'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { GUILD_POST_GUILDS } from '@/lib/community/guild-posts'
import { WHEEL_TAGS, type HearthSourceKind } from '@/lib/community/social'

export default function ShareToHearthButton({
  label = 'Share to the Hearth',
  defaultBody,
  sourceKind,
  sourceMeta,
  defaultGuildSlug = '',
  defaultWheelTag = '',
  privacyNote,
  compact = false,
}: {
  label?: string
  defaultBody: string
  sourceKind: HearthSourceKind
  sourceMeta?: Record<string, unknown> | null
  defaultGuildSlug?: string
  defaultWheelTag?: string
  privacyNote?: string
  compact?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [body, setBody] = useState(defaultBody)
  const [guildSlug, setGuildSlug] = useState(defaultGuildSlug)
  const [wheelTag, setWheelTag] = useState(defaultWheelTag)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  function openModal() {
    setBody(defaultBody)
    setDone(false)
    setError('')
    setOpen(true)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy || !body.trim()) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/community/hearth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body,
          guildSlug: guildSlug || null,
          wheelTag: wheelTag || null,
          sourceKind,
          sourceMeta: sourceMeta ?? null,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setError(data.message || 'Could not share to the Hearth.')
      } else {
        setDone(true)
      }
    } catch {
      setError('Could not share right now. Try again shortly.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        style={{
          background: 'rgba(143, 91, 82, 0.25)',
          color: '#fcf4f3',
          border: '1px solid #d4a496',
          borderRadius: 8,
          padding: compact ? '4px 10px' : '7px 14px',
          fontSize: compact ? 12 : 14,
          cursor: 'pointer',
          fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
        }}
      >
        {label}
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <div
          onMouseDown={e => { if (e.target === e.currentTarget) setOpen(false) }}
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
            aria-labelledby="share-hearth-title"
            style={{
              width: '100%',
              maxWidth: 500,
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
              <h2 id="share-hearth-title" style={{ margin: 0, fontFamily: 'var(--font-display, "Almendra Display", Georgia, serif)', fontSize: 24 }}>
                Share to the Hearth
              </h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" style={{ background: 'transparent', border: 'none', color: '#cbbdd0', fontSize: 22, cursor: 'pointer' }}>×</button>
            </div>
            {done ? (
              <div role="status">
                <p style={{ color: '#d4a496' }}>Shared! Neighbors can now see and react to it at the Hearth.</p>
                <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                  <a href="/community/hearth" style={{ background: '#8f5b52', color: '#fcf4f3', borderRadius: 8, padding: '8px 16px', textDecoration: 'none', fontSize: 14 }}>View at the Hearth →</a>
                  <button type="button" onClick={() => setOpen(false)} style={{ background: 'transparent', color: '#cbbdd0', border: '1px solid rgba(212,164,150,0.35)', borderRadius: 8, padding: '8px 14px', cursor: 'pointer', fontSize: 14 }}>Close</button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
                {privacyNote && (
                  <p style={{ margin: 0, fontSize: 13, color: '#d4a496', background: 'rgba(143,91,82,0.18)', border: '1px solid rgba(212,164,150,0.35)', borderRadius: 8, padding: '8px 10px' }}>
                    {privacyNote}
                  </p>
                )}
                <label style={{ display: 'grid', gap: 4, fontSize: 14 }}>
                  <span>Your note</span>
                  <textarea
                    value={body}
                    onChange={e => setBody(e.target.value)}
                    rows={4}
                    maxLength={3000}
                    required
                    style={{
                      background: '#2a1531',
                      color: '#fcf4f3',
                      border: '1px solid rgba(212,164,150,0.35)',
                      borderRadius: 8,
                      padding: '8px 10px',
                      fontSize: 14,
                      fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
                      resize: 'vertical',
                    }}
                  />
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                  <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                    <span>Guild tag (optional)</span>
                    <select value={guildSlug} onChange={e => setGuildSlug(e.target.value)} style={{ background: '#2a1531', color: '#fcf4f3', border: '1px solid rgba(212,164,150,0.35)', borderRadius: 8, padding: '7px 10px', fontSize: 13, fontFamily: 'var(--font-body, Newsreader, Georgia, serif)' }}>
                      <option value="">None</option>
                      {GUILD_POST_GUILDS.map(g => <option key={g.slug} value={g.slug}>{g.name} Guild</option>)}
                    </select>
                  </label>
                  <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
                    <span>Wheel / theme (optional)</span>
                    <select value={wheelTag} onChange={e => setWheelTag(e.target.value)} style={{ background: '#2a1531', color: '#fcf4f3', border: '1px solid rgba(212,164,150,0.35)', borderRadius: 8, padding: '7px 10px', fontSize: 13, fontFamily: 'var(--font-body, Newsreader, Georgia, serif)' }}>
                      <option value="">None</option>
                      {WHEEL_TAGS.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </label>
                </div>
                {error && <p role="alert" style={{ margin: 0, color: '#f2a69c', fontSize: 13 }}>{error}</p>}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button type="button" onClick={() => setOpen(false)} style={{ background: 'transparent', color: '#cbbdd0', border: '1px solid rgba(212,164,150,0.35)', borderRadius: 8, padding: '8px 14px', cursor: 'pointer', fontSize: 14, fontFamily: 'var(--font-body, Newsreader, Georgia, serif)' }}>Cancel</button>
                  <button type="submit" disabled={busy} style={{ background: '#8f5b52', color: '#fcf4f3', border: 'none', borderRadius: 8, padding: '8px 16px', cursor: 'pointer', fontSize: 14, fontFamily: 'var(--font-body, Newsreader, Georgia, serif)' }}>
                    {busy ? 'Sharing…' : 'Post to the Hearth'}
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
