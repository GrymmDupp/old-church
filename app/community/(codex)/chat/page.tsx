import { page, H1, Card, muted, link } from '@/components/community/ui'
import { listChannels } from '@/lib/data/chat'

export const dynamic = 'force-dynamic'

export default async function ChatHome() {
  const channels = await listChannels()
  return (
    <main style={page}>
      <H1>Community chat</H1>
      <p style={muted}>For community members only. Couples, wedding guests and vendors working a wedding do not see this.</p>
      {channels.length === 0 ? <p>No channels yet.</p> : channels.map(c => (
        <a key={c.id} href={'/community/chat/' + c.id} style={{ textDecoration: 'none', color: 'inherit' }}>
          <Card style={{ marginBottom: 12 }}>
            <strong style={{ color: 'var(--accent)' }}># {c.name}</strong>
            {c.description ? <div style={muted}>{c.description}</div> : null}
          </Card>
        </a>
      ))}
      <p style={muted}><a href="/community/soul-care-sunday" style={link}>About Soul Care Sunday</a></p>
    </main>
  )
}
