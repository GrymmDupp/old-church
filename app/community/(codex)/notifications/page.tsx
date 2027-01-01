import { page, H1, Card, muted, link } from '@/components/community/ui'
import { listMyNotifications } from '@/lib/data/social'
import { relativeTime } from '@/lib/community/social'
import MarkAllReadButton from '@/components/community/social/MarkAllReadButton'

export const dynamic = 'force-dynamic'

export default async function NotificationsPage() {
  const items = await listMyNotifications(60)
  const hasUnread = items.some(n => !n.readAt)

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community" style={link}>Community Home</a> / Activity
      </p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 10 }}>
        <H1>Activity &amp; Notifications</H1>
        {hasUnread && <MarkAllReadButton />}
      </div>
      <p style={muted}>
        Here you’ll find replies, reactions, mentions of your name, sparks added to your altar candles, and private messages.
      </p>

      {items.length === 0 ? (
        <Card>No activity yet. Join the conversation at <a href="/community/hearth" style={link}>The Hearth</a>.</Card>
      ) : (
        <div style={{ display: 'grid', gap: 8 }}>
          {items.map(n => (
            <a
              key={n.id}
              href={n.href || '/community/hearth'}
              style={{
                display: 'grid',
                gap: 4,
                padding: 14,
                borderRadius: 10,
                textDecoration: 'none',
                background: n.readAt ? '#2a1531' : '#36203e',
                border: '1px solid ' + (n.readAt ? 'rgba(212, 164, 150, 0.22)' : '#d4a496'),
                color: '#fcf4f3',
                fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 15 }}>{n.title}</strong>
                <span style={{ fontSize: 12, color: '#d4a496' }}>{relativeTime(n.createdAt)}</span>
              </div>
              {n.body && <span style={{ fontSize: 13, color: '#cbbdd0' }}>{n.body}</span>}
            </a>
          ))}
        </div>
      )}
    </main>
  )
}
