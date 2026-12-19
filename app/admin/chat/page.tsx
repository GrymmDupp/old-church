import { checkAdmin } from '@/lib/data/admin'
import { adminRecentMessages } from '@/lib/data/chat'
import { AdminDenied } from '../AdminGate'
import { removeAdminChat } from './actions'

export const dynamic = 'force-dynamic'

// Owner moderation for Community Chat. The owner is not routed into /community, so removal happens here.
export default async function AdminChat() {
  const admin = await checkAdmin()
  if (!admin.ok) return <AdminDenied check={admin} />
  const msgs = await adminRecentMessages(100)
  return (
    <main style={{ maxWidth: 800, margin: '32px auto', padding: 20, color: 'var(--fg)' }}>
      <a href="/admin" style={{ color: 'var(--accent)' }}>← Owner area</a>
      <h1>Community chat moderation</h1>
      <p>Latest {msgs.length} messages across channels. Removing a message deletes it for everyone.</p>
      {msgs.length === 0 ? <p>No messages yet.</p> : msgs.map(m => (
        <div key={m.id} style={{ border: '1px solid var(--line)', background: 'var(--surface)', borderRadius: 'var(--radius)', padding: 12, marginBottom: 8 }}>
          <strong>{m.authorName}</strong> <span style={{ color: 'var(--muted)', fontSize: 14 }}>in # {m.channelName} · {new Date(m.createdAt).toLocaleString('en-US', { timeZone: 'America/Detroit' })} (Eastern)</span>
          <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontFamily: "inherit, 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji'" }}>{m.body}</div>
          <form action={removeAdminChat}>
            <input type="hidden" name="id" value={m.id} />
            <button type="submit" style={{ background: 'var(--surface)', color: 'var(--danger)', border: '1px solid var(--danger)', borderRadius: 'var(--radius)', padding: '3px 10px', cursor: 'pointer' }}>Remove</button>
          </form>
        </div>
      ))}
    </main>
  )
}
