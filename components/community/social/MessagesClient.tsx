'use client'
import { useEffect, useState } from 'react'
import { memberHandle, memberLabel, memberProfileHref, relativeTime, type DmMessage, type DmThreadSummary } from '@/lib/community/social'
import FlagButton from './FlagButton'
import { checkMinorPostSafety } from '@/lib/community/minor-safety-check'
import MinorSafetyWarning from '@/components/community/MinorSafetyWarning'

export default function MessagesClient({
  initialThreads,
  initialThreadId,
  initialMessages,
  currentUserId,
  allowDms,
  isMinor = false,
}: {
  initialThreads: DmThreadSummary[]
  initialThreadId: string | null
  initialMessages: DmMessage[]
  currentUserId: string
  allowDms: boolean
  isMinor?: boolean
}) {
  const [threads, setThreads] = useState<DmThreadSummary[]>(initialThreads)
  const [activeId, setActiveId] = useState<string | null>(initialThreadId)
  const [messages, setMessages] = useState<DmMessage[]>(initialMessages)
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [warningReasons, setWarningReasons] = useState<string[] | null>(null)

  const activeThread = threads.find(t => t.id === activeId) ?? null

  useEffect(() => {
    if (!activeId || activeId === initialThreadId) return
    fetch('/api/community/messages/' + encodeURIComponent(activeId))
      .then(r => r.json())
      .then(d => {
        if (d?.ok && Array.isArray(d.messages)) {
          setMessages(d.messages)
          setThreads(prev => prev.map(t => t.id === activeId ? { ...t, unreadCount: 0 } : t))
        }
      })
  }, [activeId, initialThreadId])

  async function doSend() {
    if (!activeId || busy || !body.trim()) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/community/messages/' + encodeURIComponent(activeId), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setError(data.message || 'Could not send message.')
      } else {
        setMessages(prev => [...prev, data.message])
        setThreads(prev => prev.map(t => t.id === activeId ? { ...t, lastMessage: { body: data.message.body, senderId: currentUserId, createdAt: data.message.createdAt } } : t))
        setBody('')
        setWarningReasons(null)
      }
    } finally {
      setBusy(false)
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (!activeId || busy || !body.trim()) return
    if (isMinor && !warningReasons) {
      const check = checkMinorPostSafety(body)
      if (check.matched) {
        setWarningReasons(check.reasons)
        return
      }
    }
    await doSend()
  }


  async function toggleBlock(otherUserId: string, block: boolean) {
    const res = await fetch('/api/community/blocks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ otherUserId, block }),
    })
    if (res.ok) {
      setThreads(prev => prev.map(t => t.otherUserId === otherUserId ? { ...t, blockedByMe: block, blockedEitherWay: block } : t))
    }
  }

  return (
    <div style={{ display: 'grid', gap: 16, fontFamily: 'var(--font-body, Newsreader, Georgia, serif)' }}>
      <div style={{ padding: 12, borderRadius: 10, background: '#2a1531', border: '1px solid rgba(212, 164, 150, 0.3)', fontSize: 13, color: '#cbbdd0', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <span>
          Direct messages are <strong style={{ color: '#fcf4f3' }}>{allowDms ? 'ON' : 'OFF'}</strong> for your account. Both members must opt in to start a conversation.
        </span>
        <a href="/community/profile" style={{ color: '#d4a496' }}>Privacy settings →</a>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14, alignItems: 'start' }}>
        <div style={{ background: '#2a1531', border: '1px solid rgba(212, 164, 150, 0.28)', borderRadius: 12, overflow: 'hidden' }}>
          <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(212, 164, 150, 0.22)', color: '#fcf4f3', fontWeight: 600 }}>
            Conversations
          </div>
          {threads.length === 0 ? (
            <p style={{ margin: 0, padding: 16, fontSize: 13, color: '#cbbdd0' }}>
              No conversations yet. Visit the <a href="/community/members" style={{ color: '#d4a496' }}>Member Directory</a> to message neighbors who have DMs turned on.
            </p>
          ) : threads.map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveId(t.id)}
              style={{
                width: '100%',
                textAlign: 'left',
                background: t.id === activeId ? '#36203e' : 'transparent',
                border: 'none',
                borderBottom: '1px solid rgba(212, 164, 150, 0.14)',
                padding: '12px 14px',
                cursor: 'pointer',
                color: '#fcf4f3',
                fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 600 }}>{t.otherProfile?.avatarSigil || '🕯️'} {memberLabel(t.otherProfile)}</span>
                {t.unreadCount > 0 && (
                  <span style={{ background: '#8f5b52', color: '#fcf4f3', borderRadius: 999, padding: '1px 7px', fontSize: 11 }}>{t.unreadCount}</span>
                )}
              </div>
              {t.lastMessage && (
                <div style={{ fontSize: 12, color: '#cbbdd0', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {t.lastMessage.body}
                </div>
              )}
            </button>
          ))}
        </div>

        <div style={{ background: '#2a1531', border: '1px solid rgba(212, 164, 150, 0.28)', borderRadius: 12, padding: 16, minHeight: 280, display: 'grid', gridTemplateRows: 'auto 1fr auto', gap: 12 }}>
          {!activeThread ? (
            <p style={{ color: '#cbbdd0', margin: 0, fontSize: 14 }}>Select a conversation to read or reply.</p>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, paddingBottom: 10, borderBottom: '1px solid rgba(212, 164, 150, 0.22)' }}>
                <div>
                  <a href={memberProfileHref(activeThread.otherProfile)} style={{ color: '#fcf4f3', fontWeight: 600, textDecoration: 'none' }}>
                    {activeThread.otherProfile?.avatarSigil || '🕯️'} {memberLabel(activeThread.otherProfile)}
                  </a>
                  {memberHandle(activeThread.otherProfile) && (
                    <span style={{ color: '#d4a496', fontSize: 12, marginLeft: 6 }}>{memberHandle(activeThread.otherProfile)}</span>
                  )}
                </div>
                <div style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() => toggleBlock(activeThread.otherUserId, !activeThread.blockedByMe)}
                    style={{ background: 'transparent', border: '1px solid rgba(212, 164, 150, 0.35)', borderRadius: 6, color: '#cbbdd0', fontSize: 12, padding: '3px 8px', cursor: 'pointer', fontFamily: 'var(--font-body, Newsreader, Georgia, serif)' }}
                  >
                    {activeThread.blockedByMe ? 'Unblock' : 'Block'}
                  </button>
                  <FlagButton targetType="member" targetId={activeThread.otherUserId} label="Report" subtle={false} />
                </div>
              </div>

              <div style={{ display: 'grid', gap: 8, maxHeight: 380, overflowY: 'auto', alignContent: 'start' }}>
                {messages.length === 0 ? (
                  <p style={{ margin: 0, color: '#cbbdd0', fontSize: 13 }}>Write a friendly message to say hello.</p>
                ) : messages.map(m => {
                  const mine = m.senderId === currentUserId
                  return (
                    <div
                      key={m.id}
                      style={{
                        justifySelf: mine ? 'end' : 'start',
                        maxWidth: '82%',
                        padding: '8px 12px',
                        borderRadius: 10,
                        background: mine ? '#8f5b52' : '#1e0c23',
                        border: '1px solid ' + (mine ? '#d4a496' : 'rgba(212, 164, 150, 0.25)'),
                        color: '#fcf4f3',
                        fontSize: 14,
                        lineHeight: 1.45,
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {m.body}
                      <div style={{ fontSize: 11, color: mine ? '#fcf4f3cc' : '#cbbdd0', marginTop: 4, display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                        <span>{relativeTime(m.createdAt)}</span>
                        {!mine && <FlagButton targetType="dm_message" targetId={m.id} label="Flag" />}
                      </div>
                    </div>
                  )
                })}
              </div>

              <form onSubmit={send} style={{ display: 'grid', gap: 6 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    value={body}
                    onChange={e => { setBody(e.target.value); if (warningReasons) setWarningReasons(null) }}
                    maxLength={2000}
                    placeholder={activeThread.blockedByMe ? 'Unblock to message this member' : 'Write a message…'}
                    disabled={activeThread.blockedByMe}
                    style={{
                      flex: 1,
                      background: '#1e0c23',
                      color: '#fcf4f3',
                      border: '1px solid rgba(212, 164, 150, 0.35)',
                      borderRadius: 8,
                      padding: '8px 12px',
                      fontSize: 14,
                      fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
                    }}
                  />
                  <button
                    type="submit"
                    disabled={busy || !body.trim() || activeThread.blockedByMe}
                    style={{
                      background: '#8f5b52',
                      color: '#fcf4f3',
                      border: 'none',
                      borderRadius: 8,
                      padding: '8px 16px',
                      fontSize: 14,
                      cursor: busy || !body.trim() || activeThread.blockedByMe ? 'default' : 'pointer',
                      fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
                    }}
                  >
                    Send
                  </button>
                </div>
                {warningReasons ? (
                  <MinorSafetyWarning
                    reasons={warningReasons}
                    busy={busy}
                    onChangeIt={() => setWarningReasons(null)}
                    onPostAnyway={() => { void doSend() }}
                  />
                ) : null}
                {error && <p role="alert" style={{ margin: 0, color: '#f2a69c', fontSize: 12 }}>{error}</p>}
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
