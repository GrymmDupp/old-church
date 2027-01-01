import { notFound } from 'next/navigation'
import { ChatSeen } from '@/components/community/ChatHubClient'
import { getViewer, DEMO_COMMUNITY_USER } from '@/lib/data/community'
import { getMinorProfileStatus } from '@/lib/data/teen-seekers'
import { page, H1, Card, muted, link, btn, input } from '@/components/community/ui'
import ChatLive from '@/components/community/ChatLive'
import ChatComposer from '@/components/community/ChatComposer'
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
  const [messages, viewer, minorStatus] = await Promise.all([listMessages(ch.id), getViewer(), getMinorProfileStatus()])
  return (
    <main style={page}>
      <ChatSeen userId={viewer.kind === 'member' ? viewer.userId : DEMO_COMMUNITY_USER} room={'channel:' + ch.id} />
      <ChatLive channelId={ch.id} />

      <p style={muted}><a href="/community/chat" style={link}>All chats</a></p>
      <H1># {ch.name}</H1>
      {ch.description ? <p style={muted}>{ch.description}</p> : null}
      <p style={muted}>{isSupabaseConfigured() ? 'New messages will appear here as soon as someone sends them.' : 'You’re looking at a preview of this chat, and messages sent here won’t be kept.'} Times are Eastern.</p>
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
            <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontFamily: "var(--font-body), 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif" }}>{m.body}</div>
          </Card>
        ))}
      </div>
      <ChatComposer channelId={ch.id} channelName={ch.name} maxLen={MAX_LEN} action={sendChat} isMinor={Boolean(minorStatus?.isMinor)} />
      {searchParams.error ? <p style={{ color: 'var(--danger)' }}>{searchParams.error}</p> : null}
    </main>
  )
}
