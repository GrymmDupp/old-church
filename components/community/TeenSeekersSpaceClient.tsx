'use client'
import { useRef, useState } from 'react'
import type { TeenSeekersPost } from '@/lib/data/teen-seekers'
import { checkMinorPostSafety } from '@/lib/community/minor-safety-check'
import MinorSafetyWarning from '@/components/community/MinorSafetyWarning'

const BADGE_LABEL: Record<TeenSeekersPost['authorRoleBadge'], string> = {
  teen: 'Teen Seeker',
  guardian: 'Guardian',
  steward: 'Steward',
  admin: 'Church Admin',
}

export default function TeenSeekersSpaceClient({
  initialPosts,
  currentUserId,
  isMinor,
  canModerate,
}: {
  initialPosts: TeenSeekersPost[]
  currentUserId: string
  isMinor: boolean
  canModerate: boolean
}) {
  const [posts, setPosts] = useState<TeenSeekersPost[]>(initialPosts)
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [warningReasons, setWarningReasons] = useState<string[] | null>(null)
  const [reportedIds, setReportedIds] = useState<Record<string, boolean>>({})
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  async function submitPost() {
    if (busy || !body.trim()) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/community/teen-seekers/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setError(data.message || 'Could not post right now.')
      } else {
        setPosts(prev => [data.post, ...prev])
        setBody('')
        setWarningReasons(null)
      }
    } finally {
      setBusy(false)
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!body.trim() || busy) return
    if (isMinor && !warningReasons) {
      const check = checkMinorPostSafety(body)
      if (check.matched) {
        setWarningReasons(check.reasons)
        return
      }
    }
    void submitPost()
  }

  async function handleDelete(postId: string) {
    const res = await fetch('/api/community/teen-seekers/posts/' + encodeURIComponent(postId), {
      method: 'DELETE',
    })
    if (res.ok) {
      setPosts(prev => prev.filter(p => p.id !== postId))
    } else {
      setError('Could not delete that post right now.')
    }
  }

  async function handleReport(postId: string) {
    const reason = window.prompt('Tell our stewards what is wrong with this post (optional):') ?? ''
    const res = await fetch('/api/community/flags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetType: 'teen_seekers_post',
        targetId: postId,
        reasonCode: 'other_safety',
        reason: reason.trim() || 'Reported from Teen Seekers board',
      }),
    })
    if (res.ok) {
      setReportedIds(prev => ({ ...prev, [postId]: true }))
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <label htmlFor="teen-seekers-body" style={{ fontSize: 15, fontWeight: 600 }}>
          Share a thought, question, or project with Teen Seekers
        </label>
        <textarea
          ref={textareaRef}
          id="teen-seekers-body"
          rows={3}
          maxLength={2000}
          placeholder="Say hello, share what you are learning, or ask a question…"
          value={body}
          onChange={e => {
            setBody(e.target.value)
            if (warningReasons) setWarningReasons(null)
          }}
          style={{
            width: '100%',
            padding: '10px 12px',
            borderRadius: 10,
            border: '1px solid #d4a49655',
            background: 'var(--bg, #17131a)',
            color: 'var(--fg, #f2e8eb)',
            fontFamily: "'Newsreader', Georgia, serif",
            fontSize: 15,
            lineHeight: 1.5,
          }}
        />
        {warningReasons ? (
          <MinorSafetyWarning
            reasons={warningReasons}
            busy={busy}
            onChangeIt={() => {
              setWarningReasons(null)
              textareaRef.current?.focus()
            }}
            onPostAnyway={() => {
              void submitPost()
            }}
          />
        ) : (
          <div>
            <button
              type="submit"
              disabled={busy || !body.trim()}
              style={{
                padding: '9px 18px',
                borderRadius: 9,
                border: 'none',
                background: '#b87256',
                color: '#fff',
                fontFamily: "'Newsreader', Georgia, serif",
                fontSize: 15,
                fontWeight: 600,
                cursor: busy || !body.trim() ? 'default' : 'pointer',
                opacity: busy || !body.trim() ? 0.6 : 1,
              }}
            >
              {busy ? 'Posting…' : 'Post to Teen Seekers'}
            </button>
          </div>
        )}
        {error ? <p role="alert" style={{ color: '#f4a29e', margin: 0, fontSize: 14 }}>{error}</p> : null}
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {posts.length === 0 ? (
          <p style={{ opacity: 0.78, margin: 0 }}>
            No posts yet. Be the first to say hello in Teen Seekers!
          </p>
        ) : (
          posts.map(p => {
            const canDelete = canModerate || p.userId === currentUserId
            return (
              <article
                key={p.id}
                style={{
                  padding: '14px 16px',
                  borderRadius: 12,
                  border: '1px solid #d4a49633',
                  background: 'var(--bg, #17131a)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong>{p.authorName}</strong>
                    <span
                      style={{
                        fontSize: 12,
                        padding: '2px 8px',
                        borderRadius: 999,
                        border: '1px solid #d4a49655',
                        color: '#d4a496',
                      }}
                    >
                      {BADGE_LABEL[p.authorRoleBadge]}
                    </span>
                  </div>
                  <span style={{ fontSize: 12.5, opacity: 0.7 }}>
                    {new Date(p.createdAt).toLocaleString('en-US', {
                      timeZone: 'America/Detroit',
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p style={{ margin: '0 0 10px', whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>{p.body}</p>
                <div style={{ display: 'flex', gap: 12, fontSize: 13 }}>
                  {p.userId !== currentUserId ? (
                    reportedIds[p.id] ? (
                      <span style={{ opacity: 0.75 }}>Reported to stewards</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleReport(p.id)}
                        style={{ background: 'none', border: 'none', padding: 0, color: '#d4a496', cursor: 'pointer', fontFamily: "'Newsreader', Georgia, serif", fontSize: 13 }}
                      >
                        Report
                      </button>
                    )
                  ) : null}
                  {canDelete ? (
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      style={{ background: 'none', border: 'none', padding: 0, color: '#f4a29e', cursor: 'pointer', fontFamily: "'Newsreader', Georgia, serif", fontSize: 13 }}
                    >
                      Delete
                    </button>
                  ) : null}
                </div>
              </article>
            )
          })
        )}
      </div>
    </div>
  )
}
