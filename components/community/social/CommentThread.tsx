'use client'
import { useEffect, useState } from 'react'
import {
  memberHandle,
  memberLabel,
  memberProfileHref,
  relativeTime,
  type CommentTargetType,
  type SocialComment,
} from '@/lib/community/social'
import ReactionBar from './ReactionBar'
import FlagButton from './FlagButton'

export default function CommentThread({
  targetType,
  targetId,
  targetOwnerId,
  href,
  initialComments,
  defaultExpanded = false,
  title,
  placeholder = 'Write a reply… (use @craftname to mention someone)',
  currentUserId,
  isAdmin = false,
  initialCount,
}: {
  targetType: CommentTargetType
  targetId: string
  targetOwnerId?: string | null
  href?: string | null
  initialComments?: SocialComment[]
  defaultExpanded?: boolean
  title?: string
  placeholder?: string
  currentUserId?: string | null
  isAdmin?: boolean
  initialCount?: number
}) {
  const [open, setOpen] = useState(defaultExpanded)
  const [comments, setComments] = useState<SocialComment[]>(initialComments ?? [])
  const [loaded, setLoaded] = useState(Boolean(initialComments))
  const [loading, setLoading] = useState(false)
  const [body, setBody] = useState('')
  const [replyTo, setReplyTo] = useState<SocialComment | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [count, setCount] = useState(initialComments ? initialComments.length : (initialCount ?? 0))

  useEffect(() => {
    if (!open || loaded) return
    let active = true
    setLoading(true)
    fetch('/api/community/comments?targetType=' + encodeURIComponent(targetType) + '&targetId=' + encodeURIComponent(targetId))
      .then(r => r.json())
      .then(d => {
        if (!active) return
        if (d?.ok && Array.isArray(d.comments)) {
          setComments(d.comments)
          setCount(d.comments.filter((c: SocialComment) => c.status === 'published').length)
        }
        setLoaded(true)
      })
      .catch(() => { if (active) setLoaded(true) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [open, loaded, targetType, targetId])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy || !body.trim()) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/community/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType,
          targetId,
          parentId: replyTo ? (replyTo.parentId || replyTo.id) : null,
          body,
          targetOwnerId: targetOwnerId ?? null,
          href: href ?? null,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setError(data.message || 'Could not post comment.')
      } else {
        setComments(prev => [...prev, data.comment])
        setCount(c => c + 1)
        setBody('')
        setReplyTo(null)
      }
    } catch {
      setError('We couldn’t post your comment right now. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: string) {
    const res = await fetch('/api/community/comments/' + encodeURIComponent(id), { method: 'DELETE' })
    if (res.ok) {
      setComments(prev => prev.filter(c => c.id !== id && c.parentId !== id))
      setCount(c => Math.max(0, c - 1))
    }
  }

  const topLevel = comments.filter(c => !c.parentId)
  const repliesByParent = new Map<string, SocialComment[]>()
  for (const c of comments) {
    if (c.parentId) {
      const list = repliesByParent.get(c.parentId) ?? []
      list.push(c)
      repliesByParent.set(c.parentId, list)
    }
  }

  function renderComment(c: SocialComment, isReply = false) {
    const canDelete = Boolean(isAdmin || (currentUserId && c.userId === currentUserId))
    return (
      <div
        key={c.id}
        style={{
          marginLeft: isReply ? 22 : 0,
          paddingLeft: isReply ? 12 : 0,
          borderLeft: isReply ? '2px solid rgba(212, 164, 150, 0.25)' : 'none',
          paddingTop: 8,
          paddingBottom: 6,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            <span aria-hidden="true">{c.author?.avatarSigil || '🕯️'}</span>
            <a href={memberProfileHref(c.author)} style={{ color: '#fcf4f3', fontWeight: 600, textDecoration: 'none' }}>
              {memberLabel(c.author)}
            </a>
            {memberHandle(c.author) && (
              <span style={{ color: '#d4a496', fontSize: 12 }}>{memberHandle(c.author)}</span>
            )}
            <span style={{ color: '#cbbdd0', fontSize: 12 }}>· {relativeTime(c.createdAt)}</span>
            {c.status === 'hidden' && (
              <span style={{ color: '#f2a69c', fontSize: 11, border: '1px solid #f2a69c', borderRadius: 999, padding: '1px 6px' }}>Hidden</span>
            )}
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {!isReply && (
              <button
                type="button"
                onClick={() => { setReplyTo(c); setOpen(true) }}
                style={{ background: 'transparent', border: 'none', color: '#d4a496', fontSize: 12, cursor: 'pointer', padding: '2px 4px', fontFamily: 'var(--font-body, Newsreader, Georgia, serif)' }}
              >
                Reply
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={() => remove(c.id)}
                style={{ background: 'transparent', border: 'none', color: '#f2a69c', fontSize: 12, cursor: 'pointer', padding: '2px 4px', fontFamily: 'var(--font-body, Newsreader, Georgia, serif)' }}
              >
                Delete
              </button>
            )}
            <FlagButton targetType="comment" targetId={c.id} />
          </div>
        </div>
        <p style={{ margin: '4px 0 6px', fontSize: 14, color: '#fcf4f3', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>
          {c.body}
        </p>
        <ReactionBar
          targetType="comment"
          targetId={c.id}
          targetOwnerId={c.userId}
          href={href}
          initial={c.reactions}
          compact
        />
        {(repliesByParent.get(c.id) ?? []).map(rep => renderComment(rep, true))}
      </div>
    )
  }

  return (
    <div style={{ marginTop: 8 }}>
      {!defaultExpanded ? (
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          style={{
            background: 'transparent',
            border: 'none',
            color: '#d4a496',
            fontSize: 13,
            padding: '4px 0',
            cursor: 'pointer',
            fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
          }}
        >
          {open ? 'Hide replies' : (count > 0 ? count + (count === 1 ? ' reply' : ' replies') : 'Reply / Comment')}
        </button>
      ) : title ? (
        <h3 style={{ margin: '0 0 8px', fontFamily: 'var(--font-display, "Almendra Display", Georgia, serif)', fontSize: 22, color: '#fcf4f3' }}>
          {title}
        </h3>
      ) : null}

      {open && (
        <div
          style={{
            marginTop: 8,
            padding: 12,
            borderRadius: 10,
            background: 'rgba(30, 12, 35, 0.72)',
            border: '1px solid rgba(212, 164, 150, 0.2)',
            fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
          }}
        >
          {loading ? (
            <p style={{ margin: 0, color: '#cbbdd0', fontSize: 13 }}>Loading replies…</p>
          ) : topLevel.length === 0 ? (
            <p style={{ margin: '0 0 10px', color: '#cbbdd0', fontSize: 13 }}>No one has replied yet. You’re welcome to start the conversation.</p>
          ) : (
            <div style={{ display: 'grid', gap: 6, marginBottom: 10 }}>
              {topLevel.map(c => renderComment(c))}
            </div>
          )}

          <form onSubmit={submit} style={{ display: 'grid', gap: 6 }}>
            {replyTo && (
              <div style={{ fontSize: 12, color: '#d4a496', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Replying to {memberLabel(replyTo.author)}</span>
                <button type="button" onClick={() => setReplyTo(null)} style={{ background: 'transparent', border: 'none', color: '#cbbdd0', cursor: 'pointer', fontSize: 12 }}>Cancel</button>
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <textarea
                value={body}
                onChange={e => setBody(e.target.value)}
                maxLength={1500}
                rows={2}
                placeholder={placeholder}
                style={{
                  flex: '1 1 220px',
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
              <button
                type="submit"
                disabled={busy || !body.trim()}
                style={{
                  background: '#8f5b52',
                  color: '#fcf4f3',
                  border: 'none',
                  borderRadius: 8,
                  padding: '8px 14px',
                  fontSize: 14,
                  cursor: busy || !body.trim() ? 'default' : 'pointer',
                  opacity: busy || !body.trim() ? 0.6 : 1,
                  fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
                }}
              >
                {busy ? 'Posting…' : 'Post'}
              </button>
            </div>
            {error && <p role="alert" style={{ margin: 0, color: '#f2a69c', fontSize: 12 }}>{error}</p>}
          </form>
        </div>
      )}
    </div>
  )
}
