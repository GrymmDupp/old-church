'use client'
import { useState } from 'react'
import { AVATAR_SIGILS, memberProfileHref, validateCraftName, type MemberProfile } from '@/lib/community/social'

export default function ProfileEditorClient({ initial }: { initial: MemberProfile | null }) {
  const [displayName, setDisplayName] = useState(initial?.displayName ?? '')
  const [craftName, setCraftName] = useState(initial?.craftName ?? '')
  const [bio, setBio] = useState(initial?.bio ?? '')
  const [avatarSigil, setAvatarSigil] = useState(initial?.avatarSigil ?? '🕯️')
  const [usdaZone, setUsdaZone] = useState(initial?.usdaZone ?? '')
  const [allowDms, setAllowDms] = useState(Boolean(initial?.allowDms))
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  const fieldStyle: React.CSSProperties = {
    background: '#2a1531',
    color: '#fcf4f3',
    border: '1px solid rgba(212, 164, 150, 0.35)',
    borderRadius: 8,
    padding: '9px 12px',
    fontSize: 14,
    width: '100%',
    fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const craftErr = validateCraftName(craftName)
    if (craftErr) {
      setStatus({ kind: 'err', text: craftErr })
      return
    }
    setBusy(true)
    setStatus(null)
    try {
      const res = await fetch('/api/community/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName, craftName, bio, avatarSigil, usdaZone, allowDms }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setStatus({ kind: 'err', text: data.message || 'Could not save profile.' })
      } else {
        setStatus({ kind: 'ok', text: 'Profile saved.' })
      }
    } catch {
      setStatus({ kind: 'err', text: 'We couldn’t connect just now. Please check your internet connection and try again.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} style={{ display: 'grid', gap: 16, maxWidth: 600, fontFamily: 'var(--font-body, Newsreader, Georgia, serif)' }}>
      <div style={{ display: 'grid', gap: 6 }}>
        <span style={{ fontSize: 14, color: '#fcf4f3' }}>Avatar sigil</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {AVATAR_SIGILS.map(sig => (
            <button
              key={sig}
              type="button"
              onClick={() => setAvatarSigil(sig)}
              aria-pressed={avatarSigil === sig}
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                fontSize: 20,
                cursor: 'pointer',
                background: avatarSigil === sig ? '#8f5b52' : '#2a1531',
                border: '1px solid ' + (avatarSigil === sig ? '#fcf4f3' : 'rgba(212, 164, 150, 0.3)'),
              }}
            >
              {sig}
            </button>
          ))}
        </div>
      </div>

      <label style={{ display: 'grid', gap: 4, fontSize: 14 }}>
        <span>Display name</span>
        <input value={displayName} onChange={e => setDisplayName(e.target.value)} maxLength={80} placeholder="How neighbors should address you" style={fieldStyle} />
      </label>

      <label style={{ display: 'grid', gap: 4, fontSize: 14 }}>
        <span>Craft name / @handle <span style={{ color: '#cbbdd0', fontSize: 12 }}>(optional, unique, 3–30 chars)</span></span>
        <input value={craftName} onChange={e => setCraftName(e.target.value)} maxLength={30} placeholder="hearthkeeper" style={fieldStyle} />
        <span style={{ color: '#cbbdd0', fontSize: 12 }}>Letters, numbers, dots, underscores, or dashes. Others can @mention you with this handle.</span>
      </label>

      <label style={{ display: 'grid', gap: 4, fontSize: 14 }}>
        <span>Short bio <span style={{ color: '#cbbdd0', fontSize: 12 }}>(max 400 chars)</span></span>
        <textarea value={bio} onChange={e => setBio(e.target.value)} maxLength={400} rows={3} placeholder="A few lines about your practice, garden, or favorite guilds…" style={{ ...fieldStyle, resize: 'vertical' }} />
      </label>

      <label style={{ display: 'grid', gap: 4, fontSize: 14, maxWidth: 200 }}>
        <span>USDA Hardiness Zone <span style={{ color: '#cbbdd0', fontSize: 12 }}>(optional)</span></span>
        <select value={usdaZone} onChange={e => setUsdaZone(e.target.value)} style={fieldStyle}>
          <option value="">Not set</option>
          {['3a','3b','4a','4b','5a','5b','6a','6b','7a','7b','8a','8b','9a','9b','10a','10b'].map(z => (
            <option key={z} value={z}>Zone {z}</option>
          ))}
        </select>
      </label>

      <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: 14, borderRadius: 10, background: '#2a1531', border: '1px solid rgba(212, 164, 150, 0.3)', cursor: 'pointer' }}>
        <input type="checkbox" checked={allowDms} onChange={e => setAllowDms(e.target.checked)} style={{ marginTop: 3 }} />
        <span style={{ fontSize: 14, lineHeight: 1.45 }}>
          <strong style={{ color: '#fcf4f3' }}>Allow Direct Messages from community members</strong>
          <br />
          <span style={{ color: '#cbbdd0', fontSize: 13 }}>
            OFF by default. When turned on, other members who also opt in can start a private 1-to-1 conversation with you. Your email address is never shown.
          </span>
        </span>
      </label>

      {status && (
        <p role={status.kind === 'err' ? 'alert' : 'status'} style={{ margin: 0, color: status.kind === 'err' ? '#f2a69c' : '#d4a496', fontSize: 14 }}>
          {status.text}
        </p>
      )}

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="submit"
          disabled={busy}
          style={{
            background: '#8f5b52',
            color: '#fcf4f3',
            border: 'none',
            borderRadius: 8,
            padding: '10px 22px',
            fontSize: 15,
            fontWeight: 600,
            cursor: 'pointer',
            fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
          }}
        >
          {busy ? 'Saving…' : 'Save profile'}
        </button>
        {initial && (
          <a href={memberProfileHref({ craftName: craftName || initial.craftName, userId: initial.userId })} style={{ color: '#d4a496', fontSize: 14 }}>
            View my public profile →
          </a>
        )}
      </div>
    </form>
  )
}
