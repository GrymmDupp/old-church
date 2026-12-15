import { notFound } from 'next/navigation'
import { page, H1, Card, muted, link, btn, input } from '@/components/community/ui'
import ChatLive from '@/components/community/ChatLive'
import { getChannel, listMessages } from '@/lib/data/chat'
import { isSupabaseConfigured } from '@/lib/supabase/env'
import { MAX_LEN } from '@/lib/community/chat-rules'
import { sendChat, removeChat } from '../../actions'
import { TZ } from '@/lib/community/codex'

export const dynamic = 'force-dynamic'

const when = (iso: string) => new Date(iso).toLocaleString('en-US', { timeZone: TZ, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

export default async function Channel({ params, searchParams }: { params: { channel: string }; searchParams: { error?: string } }) {
  const ch = await getChannel(params.channel)
  if (!ch) notFound()
  const messages = await listMessages(ch.id)
  return (
    <main style={page}>
      <ChatLive channelId={ch.id} />
      <p style={muted}><a href="/community/chat" style={link}>All channels</a></p>
      <H1># {ch.name}</H1>
      {ch.description ? <p style={muted}>{ch.description}</p> : null}
      <p style={muted}>{isSupabaseConfigured() ? 'Live: new messages appear as they are posted.' : 'Demo mode: refreshes every 10 seconds; messages are kept in memory only.'} Times are Eastern.</p>
      <div style={{ margin: '16px 0' }}>
        {messages.length === 0 ? <p style={muted}>Nothing here yet. Be the first to say something kind.</p> : messages.map(m => (
          <Card key={m.id} style={{ marginBottom: 8, padding: 12, borderColor: m.mine ? 'var(--accent)' : undefined }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'baseline' }}>
              <strong>{m.authorName}</strong>
              <span style={muted}>{when(m.createdAt)}</span>
              {m.mine ? (
                <form action={removeChat} style={{ marginLeft: 'auto' }}>
                  <input type="hidden" name="id" value={m.id} /><input type="hidden" name="channel" value={ch.id} />
                  <button type="submit" style={{ ...btn, background: 'var(--surface)', color: 'var(--danger)', border: '1px solid var(--danger)', padding: '3px 10px', fontSize: 13 }}>Delete</button>
                </form>
              ) : null}
            </div>
            <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.body}</div>
          </Card>
        ))}
      </div>
      <form action={sendChat}>
        <input type="hidden" name="channel" value={ch.id} />
        <textarea name="body" required maxLength={MAX_LEN} rows={3} placeholder={'Say something to #' + ch.name} style={{ ...input, resize: 'vertical' }} />
        {searchParams.error ? <p style={{ color: 'var(--danger)' }}>{searchParams.error}</p> : null}
        <p style={muted}>Up to {MAX_LEN} characters. Be kind; do not share other people’s private details. The owner can remove messages.</p>
        <button type="submit" style={btn}>Post</button>
      </form>
    </main>
  )
}
