'use client'
import { useState } from 'react'
import type { MemberUploadItem } from '@/lib/data/bos'
import type { UploadShareItem, ShareTier } from '@/lib/data/bos-sharing'

const TIER_LABEL: Record<ShareTier, string> = {
  guild_submission: 'Guild Leader Review',
  community_showcase: 'Community Showcase',
  ezine_pitch: 'eZine Pitch (copied to eZine)',
}

const GUILD_OPTIONS: { id: string; label: string }[] = [
  { id: 'guild--alchemist', label: 'Alchemist Guild' },
  { id: 'guild--ancestor', label: 'Ancestor Guild' },
  { id: 'guild--animal', label: 'Animal Guild' },
  { id: 'guild--artisan', label: 'Artisan Guild' },
  { id: 'guild--astrology', label: 'Astrology Guild' },
  { id: 'guild--divination', label: 'Divination Guild' },
  { id: 'guild--eco', label: 'Eco Guild' },
  { id: 'guild--elder', label: 'Elder Guild' },
  { id: 'guild--forager', label: 'Forager Guild' },
  { id: 'guild--healer', label: 'Healer Guild' },
  { id: 'guild--herbalist', label: 'Herbalist Guild' },
  { id: 'guild--lore', label: 'Lore Guild' },
  { id: 'guild--musicians', label: 'Musicians Guild' },
  { id: 'guild--oracle', label: 'Oracle Guild' },
  { id: 'guild--warrior', label: 'Warrior Guild' },
  { id: 'guild--witchling', label: 'Witchling Guild' },
]

export default function BosSharePanel({
  uploads,
  initialShares,
}: {
  uploads: MemberUploadItem[]
  initialShares: UploadShareItem[]
}) {
  const [shares, setShares] = useState<UploadShareItem[]>(initialShares)
  const [selectedUpload, setSelectedUpload] = useState<string>(uploads[0]?.id ?? '')
  const [tier, setTier] = useState<ShareTier>('community_showcase')
  const [guildId, setGuildId] = useState<string>('guild--herbalist')
  const [creditName, setCreditName] = useState('')
  const [caption, setCaption] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  async function handleShare(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedUpload) return
    setBusy(true)
    setMsg('')
    setErr('')
    try {
      const res = await fetch('/api/community/bos/shares', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uploadId: selectedUpload,
          tier,
          guildId,
          creditName,
          caption,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setErr(data.message || 'Could not share this upload.')
        return
      }
      setShares(prev => [data.share, ...prev])
      setMsg(data.note || 'Shared.')
      setCaption('')
    } catch {
      setErr('The connection was interrupted while sharing. Please check your internet connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  async function handleRevoke(shareId: string) {
    setBusy(true)
    setErr('')
    try {
      const res = await fetch('/api/community/bos/shares?id=' + encodeURIComponent(shareId), { method: 'DELETE' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setErr(data.message || 'Could not revoke share.')
        return
      }
      setShares(prev => prev.filter(s => s.id !== shareId))
      setMsg('Share revoked. Your file remains private in your Book of Shadows.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <details style={{ marginBottom: 20, border: '1px solid var(--line)', borderRadius: 10, padding: '12px 16px', background: 'var(--surface)' }}>
      <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
        My Uploads &amp; Optional Sharing ({uploads.length} files · {shares.length} active {shares.length === 1 ? 'share' : 'shares'})
      </summary>
      <p style={{ fontSize: 13, color: 'var(--muted)', margin: '8px 0 12px' }}>
        Every upload starts strictly <strong>private</strong> in your Book of Shadows. You can explicitly share a chosen file to your Guild, the{' '}
        <a href="/community/showcase" style={{ color: 'var(--accent)' }}>Community Showcase</a>, or pitch a copy to the Purple Door eZine (editors never access your private Book of Shadows). Revoke any share anytime.
      </p>

      {uploads.length === 0 ? (
        <p style={{ fontSize: 13, color: 'var(--muted)' }}>
          When you attach a picture, PDF, or audio recording to a Book of Shadows entry, you’ll find it here.
        </p>
      ) : (
        <form onSubmit={handleShare} style={{ display: 'grid', gap: 10, padding: 12, borderRadius: 8, border: '1px solid var(--line)', background: 'var(--raised)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            <label style={{ fontSize: 13 }}>
              Choose private upload
              <select
                value={selectedUpload}
                onChange={e => setSelectedUpload(e.target.value)}
                style={{ width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)' }}
              >
                {uploads.map(u => (
                  <option key={u.id} value={u.id}>
                    [{u.kind.toUpperCase()}] {u.title || u.originalName || u.id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ fontSize: 13 }}>
              Share destination
              <select
                value={tier}
                onChange={e => setTier(e.target.value as ShareTier)}
                style={{ width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)' }}
              >
                <option value="community_showcase">Community Showcase (community members only)</option>
                <option value="guild_submission">Guild Submission (Guild Leaders &amp; Elders)</option>
                <option value="ezine_pitch">Pitch to Purple Door eZine (copies file to eZine)</option>
              </select>
            </label>

            <label style={{ fontSize: 13 }}>
              Guild
              <select
                value={guildId}
                onChange={e => setGuildId(e.target.value)}
                style={{ width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)' }}
              >
                {GUILD_OPTIONS.map(g => (
                  <option key={g.id} value={g.id}>{g.label}</option>
                ))}
              </select>
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            <label style={{ fontSize: 13 }}>
              Credit name (optional — pen name or guild handle)
              <input
                value={creditName}
                onChange={e => setCreditName(e.target.value)}
                maxLength={80}
                placeholder="e.g. Rowan (Herbalist Guild)"
                style={{ width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)' }}
              />
            </label>
            <label style={{ fontSize: 13 }}>
              Caption or note (optional)
              <input
                value={caption}
                onChange={e => setCaption(e.target.value)}
                maxLength={500}
                placeholder="A brief note about this piece"
                style={{ width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)' }}
              />
            </label>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="submit"
              disabled={busy || !selectedUpload}
              style={{ padding: '8px 16px', borderRadius: 6, border: 'none', background: 'var(--btn-bg)', color: 'var(--btn-fg)', cursor: 'pointer', fontWeight: 600 }}
            >
              {busy ? 'Sharing…' : 'Create Explicit Share'}
            </button>
            {msg && <span style={{ fontSize: 13, color: 'var(--accent)' }}>{msg}</span>}
            {err && <span style={{ fontSize: 13, color: 'var(--danger)' }}>{err}</span>}
          </div>
        </form>
      )}

      {shares.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <strong style={{ fontSize: 13 }}>Your active shares</strong>
          <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
            {shares.map(s => {
              const up = uploads.find(u => u.id === s.uploadId)
              return (
                <div
                  key={s.id}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 6,
                    border: '1px solid var(--line)',
                    fontSize: 13,
                  }}
                >
                  <div>
                    <strong>{up?.title || up?.originalName || 'Upload'}</strong> ·{' '}
                    <span style={{ color: 'var(--accent)' }}>{TIER_LABEL[s.tier]}</span>
                    {s.guildId && <span style={{ color: 'var(--muted)' }}> · {s.guildId.replace('guild--', '')}</span>}
                    {s.creditName && <span style={{ color: 'var(--muted)' }}> · credited as {s.creditName}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevoke(s.id)}
                    disabled={busy}
                    style={{ padding: '4px 10px', fontSize: 12, color: 'var(--danger)', background: 'transparent', border: '1px solid var(--line)', borderRadius: 6, cursor: 'pointer' }}
                  >
                    Revoke share
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </details>
  )
}
