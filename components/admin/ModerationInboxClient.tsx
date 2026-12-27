'use client'
import { useState } from 'react'
import { flagReasonLabel, memberLabel, relativeTime, type ModerationFlag } from '@/lib/community/social'

export default function ModerationInboxClient({ initialFlags }: { initialFlags: ModerationFlag[] }) {
  const [flags, setFlags] = useState<ModerationFlag[]>(initialFlags)
  const [filter, setFilter] = useState<'open' | 'all'>('open')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')

  const visible = filter === 'open' ? flags.filter(f => f.status === 'open') : flags

  async function act(flag: ModerationFlag, action: 'hide_post' | 'restore_post' | 'hide_comment' | 'restore_comment' | 'mute_member' | 'unmute_member' | 'resolve_flag' | 'dismiss_flag', targetId?: string) {
    setBusyId(flag.id)
    setNotice('')
    try {
      const res = await fetch('/api/admin/moderation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ flagId: flag.id, action, targetId }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setNotice(data.message || 'Action failed.')
        return
      }
      setFlags(prev => prev.map(f => {
        if (action === 'resolve_flag' && f.id === flag.id) return { ...f, status: 'resolved' }
        if (action === 'dismiss_flag' && f.id === flag.id) return { ...f, status: 'dismissed' }
        if ((action === 'hide_post' || action === 'hide_comment') && f.targetId === targetId) return { ...f, targetStatus: 'hidden' }
        if ((action === 'restore_post' || action === 'restore_comment') && f.targetId === targetId) return { ...f, targetStatus: 'published' }
        if (action === 'mute_member' && f.targetAuthorId === targetId && f.targetAuthor) return { ...f, targetAuthor: { ...f.targetAuthor, isMuted: true } }
        if (action === 'unmute_member' && f.targetAuthorId === targetId && f.targetAuthor) return { ...f, targetAuthor: { ...f.targetAuthor, isMuted: false } }
        return f
      }))
      setNotice('Saved.')
    } finally {
      setBusyId(null)
    }
  }

  const btnStyle: React.CSSProperties = {
    background: 'var(--surface, #2a1531)',
    color: 'var(--ink, #fcf4f3)',
    border: '1px solid rgba(212, 164, 150, 0.4)',
    borderRadius: 6,
    padding: '5px 10px',
    fontSize: 13,
    cursor: 'pointer',
    fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
  }

  return (
    <div style={{ display: 'grid', gap: 14, fontFamily: 'var(--font-body, Newsreader, Georgia, serif)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" onClick={() => setFilter('open')} style={{ ...btnStyle, background: filter === 'open' ? '#8f5b52' : undefined }}>
            Open ({flags.filter(f => f.status === 'open').length})
          </button>
          <button type="button" onClick={() => setFilter('all')} style={{ ...btnStyle, background: filter === 'all' ? '#8f5b52' : undefined }}>
            All ({flags.length})
          </button>
        </div>
        {notice && <span style={{ fontSize: 13, color: '#d4a496' }}>{notice}</span>}
      </div>

      {visible.length === 0 ? (
        <div style={{ padding: 20, borderRadius: 10, background: 'var(--surface, #2a1531)', border: '1px solid var(--line, #4b3154)', color: 'var(--muted, #cbbdd0)' }}>
          {filter === 'open' ? 'No open civility flags — everyone is keeping things kind.' : 'No flags have been filed yet.'}
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {visible.map(f => (
            <article key={f.id} style={{ padding: 16, borderRadius: 10, background: 'var(--surface, #2a1531)', border: '1px solid var(--line, #4b3154)', display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, alignItems: 'baseline' }}>
                <div>
                  <strong style={{ color: '#fcf4f3' }}>{flagReasonLabel(f.reasonCode)}</strong>
                  <span style={{ color: '#cbbdd0', fontSize: 13, marginLeft: 8 }}>
                    {f.targetType.replace('_', ' ')} · flagged {relativeTime(f.createdAt)} by {memberLabel(f.reporter)}
                  </span>
                </div>
                <span style={{ fontSize: 12, padding: '2px 8px', borderRadius: 999, border: '1px solid rgba(212,164,150,0.45)', color: f.status === 'open' ? '#d4a496' : '#cbbdd0' }}>
                  {f.status}
                </span>
              </div>

              {f.targetPreview && (
                <blockquote style={{ margin: 0, padding: '8px 12px', borderLeft: '3px solid #8f5b52', background: 'rgba(30,12,35,0.6)', color: '#fcf4f3', fontSize: 14, whiteSpace: 'pre-wrap' }}>
                  {f.targetPreview}
                  {f.targetAuthor && (
                    <div style={{ fontSize: 12, color: '#cbbdd0', marginTop: 4 }}>
                      Author: {memberLabel(f.targetAuthor)}{f.targetAuthor.isMuted ? ' (muted)' : ''}
                    </div>
                  )}
                </blockquote>
              )}

              {f.reason && (
                <p style={{ margin: 0, fontSize: 13, color: '#cbbdd0' }}>
                  <strong style={{ color: '#d4a496' }}>Reporter note:</strong> {f.reason}
                </p>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
                {f.targetType === 'hearth_post' && (
                  <button
                    type="button"
                    disabled={busyId === f.id}
                    onClick={() => act(f, f.targetStatus === 'hidden' ? 'restore_post' : 'hide_post', f.targetId)}
                    style={btnStyle}
                  >
                    {f.targetStatus === 'hidden' ? 'Restore post' : 'Hide post'}
                  </button>
                )}
                {f.targetType === 'comment' && (
                  <button
                    type="button"
                    disabled={busyId === f.id}
                    onClick={() => act(f, f.targetStatus === 'hidden' ? 'restore_comment' : 'hide_comment', f.targetId)}
                    style={btnStyle}
                  >
                    {f.targetStatus === 'hidden' ? 'Restore comment' : 'Hide comment'}
                  </button>
                )}
                {f.targetAuthorId && (
                  <button
                    type="button"
                    disabled={busyId === f.id}
                    onClick={() => act(f, f.targetAuthor?.isMuted ? 'unmute_member' : 'mute_member', f.targetAuthorId!)}
                    style={btnStyle}
                  >
                    {f.targetAuthor?.isMuted ? 'Unmute member' : 'Mute member'}
                  </button>
                )}
                {f.status === 'open' && (
                  <>
                    <button type="button" disabled={busyId === f.id} onClick={() => act(f, 'resolve_flag')} style={{ ...btnStyle, background: '#8f5b52', borderColor: '#d4a496' }}>
                      Mark resolved
                    </button>
                    <button type="button" disabled={busyId === f.id} onClick={() => act(f, 'dismiss_flag')} style={btnStyle}>
                      Dismiss flag
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
