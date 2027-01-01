'use client'
import { useState, useRef } from 'react'
import type { OfficeThreadSummary, OfficeMessageItem } from '@/lib/data/office-messages'

function fmtEastern(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-US', {
      timeZone: 'America/Detroit',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }) + ' ET'
  } catch {
    return iso
  }
}

export default function OfficeMessagesClient({
  role,
  initialThreads,
  initialThreadId,
  initialMessages,
}: {
  role: 'admin' | 'steward'
  initialThreads: OfficeThreadSummary[]
  initialThreadId: string | null
  initialMessages: OfficeMessageItem[]
}) {
  const [threads, setThreads] = useState<OfficeThreadSummary[]>(initialThreads)
  const [activeId, setActiveId] = useState<string | null>(initialThreadId)
  const [messages, setMessages] = useState<OfficeMessageItem[]>(initialMessages)
  const [body, setBody] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const activeThread = threads.find(t => t.id === activeId) ?? null

  async function selectThread(id: string) {
    setActiveId(id)
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/messages/' + encodeURIComponent(id), { cache: 'no-store' })
      const data = await res.json()
      if (data.ok) {
        setMessages(data.messages)
        setThreads(prev => prev.map(t => (t.id === id ? { ...t, unreadCount: 0 } : t)))
      } else {
        setError(data.message || 'Could not load messages.')
      }
    } catch {
      setError('Could not load messages.')
    } finally {
      setLoading(false)
    }
  }

  async function refreshCurrent() {
    if (!activeId) return
    await selectThread(activeId)
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault()
    if (!activeId) return
    if (!body.trim() && !file) {
      setError('Please write a message or attach a file.')
      return
    }
    setSending(true)
    setError(null)
    try {
      let res: Response
      if (file) {
        const fd = new FormData()
        fd.append('threadId', activeId)
        fd.append('body', body)
        fd.append('file', file)
        res = await fetch('/api/admin/messages', { method: 'POST', body: fd })
      } else {
        res = await fetch('/api/admin/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ threadId: activeId, body }),
        })
      }
      const data = await res.json()
      if (!data.ok) {
        setError(data.message || 'Could not send message.')
      } else {
        setBody('')
        setFile(null)
        if (fileRef.current) fileRef.current.value = ''
        await selectThread(activeId)
      }
    } catch {
      setError('Could not send message.')
    } finally {
      setSending(false)
    }
  }

  if (threads.length === 0) {
    return (
      <div className="card" style={{ padding: 24 }}>
        <p style={{ margin: 0, fontSize: 16 }}>
          {role === 'admin'
            ? 'No Steward accounts have an active conversation yet. Once a Steward is assigned, their private Office thread will appear here automatically.'
            : "Your private thread with Grymm & Gussy's Office is being prepared. Refresh this page in a moment."}
        </p>
      </div>
    )
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: threads.length > 1 ? 'minmax(220px, 260px) 1fr' : '1fr', gap: 20, alignItems: 'start' }}>
      {threads.length > 1 && (
        <aside className="card" style={{ padding: 12 }}>
          <h2 style={{ margin: '0 0 10px', fontSize: 18, color: 'var(--accent)' }}>Conversations</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {threads.map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => selectThread(t.id)}
                style={{
                  textAlign: 'left',
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: t.id === activeId ? '2px solid #d4a496' : '1px solid var(--line)',
                  background: t.id === activeId ? 'rgba(143, 91, 82, 0.22)' : 'transparent',
                  color: 'var(--fg)',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 16 }}>{t.otherName}</strong>
                  {t.unreadCount > 0 && (
                    <span style={{ background: '#8f5b52', color: '#fcf4f3', borderRadius: 999, padding: '2px 8px', fontSize: 12 }}>
                      {t.unreadCount} new
                    </span>
                  )}
                </div>
                {t.lastMessagePreview && (
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>{t.lastMessagePreview}</p>
                )}
              </button>
            ))}
          </div>
        </aside>
      )}

      <section className="card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, borderBottom: '1px solid var(--line)', paddingBottom: 12, marginBottom: 16 }}>
          <div>
            <h2 style={{ margin: 0, color: '#d4a496' }}>
              {activeThread ? activeThread.otherName : 'Office Thread'}
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--muted)' }}>
              Private between the two of you only.
            </p>
          </div>
          <button
            type="button"
            onClick={refreshCurrent}
            disabled={loading}
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              border: '1px solid #d4a496',
              background: 'transparent',
              color: 'var(--fg)',
              cursor: 'pointer',
              fontSize: 14,
              fontFamily: 'inherit',
            }}
          >
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 220, maxHeight: 520, overflowY: 'auto', paddingRight: 4, marginBottom: 18 }}>
          {messages.length === 0 ? (
            <p style={{ color: 'var(--muted)', fontSize: 15, margin: '24px 0' }}>
              No messages yet. Write a note below to start your private office thread.
            </p>
          ) : (
            messages.map(m => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.isMine ? 'flex-end' : 'flex-start',
                  maxWidth: '85%',
                  padding: '12px 16px',
                  borderRadius: 12,
                  background: m.isMine ? 'rgba(143, 91, 82, 0.30)' : 'rgba(212, 164, 150, 0.12)',
                  border: m.isMine ? '1px solid #8f5b52' : '1px solid var(--line)',
                }}
              >
                <div style={{ fontSize: 13, color: '#d4a496', marginBottom: 4 }}>
                  <strong>{m.isMine ? 'You' : m.senderName}</strong> · {fmtEastern(m.createdAt)}
                </div>
                {m.body && (
                  <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 16, lineHeight: 1.5 }}>{m.body}</p>
                )}
                {m.attachmentUrl && m.attachmentName && (
                  <div style={{ marginTop: 8 }}>
                    {m.attachmentMime?.startsWith('image/') ? (
                      <a href={m.attachmentUrl} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={m.attachmentUrl}
                          alt={m.attachmentName}
                          style={{ maxWidth: 260, maxHeight: 200, borderRadius: 8, display: 'block', marginBottom: 4 }}
                        />
                        <span style={{ fontSize: 13, color: '#d4a496' }}>Open {m.attachmentName}</span>
                      </a>
                    ) : (
                      <a href={m.attachmentUrl} target="_blank" rel="noreferrer" style={{ color: '#d4a496', fontSize: 14 }}>
                        📎 {m.attachmentName}
                      </a>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {error && (
          <p role="alert" style={{ color: '#f3a6a6', margin: '0 0 12px', fontSize: 14 }}>{error}</p>
        )}

        <form onSubmit={handleSend} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label htmlFor="office-msg-body" style={{ fontSize: 15, fontWeight: 600 }}>Write a message</label>
          <textarea
            id="office-msg-body"
            rows={3}
            value={body}
            onChange={e => setBody(e.target.value)}
            placeholder="Type your note here…"
            style={{
              width: '100%',
              padding: 12,
              borderRadius: 10,
              border: '1px solid var(--line)',
              background: '#1e0c23',
              color: 'var(--fg)',
              fontSize: 16,
              fontFamily: 'inherit',
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <label style={{ fontSize: 14, color: 'var(--muted)' }}>
              Optional attachment:{' '}
              <input
                ref={fileRef}
                type="file"
                onChange={e => setFile(e.target.files?.[0] ?? null)}
                style={{ fontSize: 14, fontFamily: 'inherit' }}
              />
            </label>
            <button
              type="submit"
              disabled={sending}
              style={{
                padding: '12px 24px',
                borderRadius: 10,
                border: 'none',
                background: '#8f5b52',
                color: '#fcf4f3',
                fontSize: 16,
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {sending ? 'Sending…' : 'Send Message'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
