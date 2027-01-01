'use client'
import BosIcon from '@/components/community/BosIcon'
import { useState } from 'react'
import ReactionBar from '@/components/community/social/ReactionBar'
import CommentThread from '@/components/community/social/CommentThread'
import type { ShowcaseItem } from '@/lib/data/bos-sharing'

export default function ShowcaseClient({
  initialItems,
  isAdmin,
}: {
  initialItems: ShowcaseItem[]
  isAdmin: boolean
}) {
  const [items, setItems] = useState<ShowcaseItem[]>(initialItems)
  const [reportingId, setReportingId] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [statusMsg, setStatusMsg] = useState('')

  async function submitReport(shareId: string) {
    setStatusMsg('')
    const res = await fetch('/api/community/showcase/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shareId, reason: reason || 'Flagged for community review' }),
    })
    const data = await res.json().catch(() => ({}))
    if (res.ok && data.ok) {
      setStatusMsg('Thank you — flagged for Grymm & Gussy to review.')
      setReportingId(null)
      setReason('')
    } else {
      setStatusMsg(data.message || 'Could not submit report.')
    }
  }

  async function toggleHide(shareId: string, hide: boolean) {
    const res = await fetch('/api/community/showcase/report', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shareId, hidden: hide, reason: hide ? 'Hidden by moderator' : '' }),
    })
    const data = await res.json().catch(() => ({}))
    if (res.ok && data.ok) {
      setItems(prev => prev.map(i => (i.shareId === shareId ? { ...i, hidden: hide } : i)))
      setStatusMsg(hide ? 'Item hidden from the Showcase.' : 'Item restored to the Showcase.')
    }
  }

  return (
    <div>
      {statusMsg && (
        <div style={{ padding: '10px 14px', borderRadius: 8, border: '1px solid var(--accent)', background: 'var(--raised)', marginBottom: 16, fontSize: 14 }}>
          {statusMsg}
        </div>
      )}

      {items.length === 0 ? (
        <div style={{ padding: 20, borderRadius: 10, border: '1px solid var(--line)', background: 'var(--surface)' }}>
          <p style={{ margin: 0, color: 'var(--muted)' }}>
            No pieces have been shared to this Showcase view yet. Members can explicitly share artwork, sketches, PDFs, or audio recordings from{' '}
            <a href="/community/book-of-shadows" style={{ color: 'var(--accent)' }}>their Book of Shadows</a>.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 16 }}>
          {items.map(item => (
            <article
              key={item.shareId}
              style={{
                padding: 16,
                borderRadius: 10,
                border: '1px solid ' + (item.hidden ? 'var(--danger)' : 'var(--line)'),
                background: 'var(--surface)',
                opacity: item.hidden ? 0.7 : 1,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <strong style={{ fontSize: 16 }}>{item.title || 'Shared Piece'}</strong>
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                    {item.creditName || 'Community Member'}
                    {item.guildId && <> · {item.guildId.replace('guild--', '').replace(/-/g, ' ')}</>}
                    {item.hidden && <> · <span style={{ color: 'var(--danger)' }}>Hidden</span></>}
                  </div>
                </div>
                <span style={{ fontSize: 11, textTransform: 'uppercase', padding: '2px 7px', borderRadius: 999, border: '1px solid var(--line)', color: 'var(--muted)' }}>
                  {item.kind}
                </span>
              </div>

              {item.kind === 'image' && !item.uploadId.startsWith('demo-') && (
                <a href={'/api/community/uploads/' + item.uploadId + '/file'} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={'/api/community/uploads/' + item.uploadId + '/file'}
                    alt={item.altText || item.title || 'Community Showcase piece'}
                    style={{ width: '100%', maxHeight: 220, objectFit: 'cover', borderRadius: 6 }}
                  />
                </a>
              )}

              {item.kind === 'audio' && !item.uploadId.startsWith('demo-') && (
                <audio controls preload="none" src={'/api/community/uploads/' + item.uploadId + '/file'} style={{ width: '100%' }} />
              )}

              {item.kind === 'pdf' && !item.uploadId.startsWith('demo-') && (
                <a
                  href={'/api/community/uploads/' + item.uploadId + '/file'}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: 'var(--accent)', fontSize: 14 }}
                >
                  <BosIcon name="document" />Open / Download PDF
                </a>
              )}

              {item.uploadId.startsWith('demo-') && (
                <div style={{ padding: 12, borderRadius: 6, background: 'var(--raised)', fontSize: 13, color: 'var(--muted)' }}>
                  <><BosIcon name={item.kind === 'audio' ? 'audio' : 'image'} />{item.kind === 'audio' ? 'Sample community audio share (demo preview)' : 'Sample community botanical study (demo preview)'}</>
                </div>
              )}

              {item.caption && <p style={{ margin: 0, fontSize: 14 }}>{item.caption}</p>}

              <ReactionBar
                targetType="showcase"
                targetId={item.shareId}
                href="/community/showcase"
                compact
              />
              <CommentThread
                targetType="showcase"
                targetId={item.shareId}
                href="/community/showcase"
                isAdmin={isAdmin}
              />

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 'auto', paddingTop: 6, borderTop: '1px solid var(--line)' }}>
                <button
                  type="button"
                  onClick={() => setReportingId(reportingId === item.shareId ? null : item.shareId)}
                  style={{ background: 'none', border: 'none', color: 'var(--muted)', fontSize: 12, cursor: 'pointer', padding: 0 }}
                >
                  Flag / Report
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => toggleHide(item.shareId, !item.hidden)}
                    style={{ background: 'none', border: 'none', color: item.hidden ? 'var(--accent)' : 'var(--danger)', fontSize: 12, cursor: 'pointer', padding: 0, marginLeft: 'auto' }}
                  >
                    {item.hidden ? 'Unhide' : 'Hide (Admin)'}
                  </button>
                )}
              </div>

              {reportingId === item.shareId && (
                <div style={{ display: 'grid', gap: 6 }}>
                  <input
                    value={reason}
                    onChange={e => setReason(e.target.value)}
                    placeholder="Reason for flagging (optional)"
                    style={{ padding: 6, fontSize: 13, borderRadius: 6, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--fg)' }}
                  />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => submitReport(item.shareId)}
                      style={{ padding: '5px 10px', fontSize: 12, borderRadius: 6, border: 'none', background: 'var(--btn-bg)', color: 'var(--btn-fg)', cursor: 'pointer' }}
                    >
                      Submit Report
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportingId(null)}
                      style={{ padding: '5px 10px', fontSize: 12, borderRadius: 6, border: '1px solid var(--line)', background: 'transparent', color: 'var(--muted)', cursor: 'pointer' }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
