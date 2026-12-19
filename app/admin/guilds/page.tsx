import { checkAdmin } from '@/lib/data/admin'
import { AdminDenied, DemoBanner } from '../AdminGate'
import { getGuildReviewQueue } from '@/lib/data/guild-progression'
import GuildReviewClient from '@/components/community/GuildReviewClient'

export const dynamic = 'force-dynamic'

export default async function AdminGuildsPage() {
  const admin = await checkAdmin()
  if (!admin.ok) return <AdminDenied check={admin} />
  const queue = await getGuildReviewQueue()

  return (
    <main style={{ maxWidth: 980, margin: '32px auto', padding: 20, color: 'var(--fg)' }}>
      <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 0 }}>
        <a href="/admin" style={{ color: 'var(--accent)' }}>← Owner area</a>
        {' · '}
        <a href="/community/guilds" style={{ color: 'var(--accent)' }}>View all 16 guilds →</a>
      </p>
      <h1 style={{ margin: '0 0 8px' }}>Guild Progression &amp; Advancement Review</h1>
      <p style={{ color: 'var(--muted)', marginTop: 0 }}>
        Review community guild contributions and rank advancement requests across all 16 guilds. Admins cover Elder Council sign-off for Master ranks. Private member lesson reflections are never visible here.
      </p>
      <DemoBanner show={queue?.source === 'mock'} />
      {queue ? (
        <GuildReviewClient
          isAdmin={queue.isAdmin}
          initialContributions={queue.contributions}
          initialAdvancements={queue.advancements}
          leaders={queue.leaders}
        />
      ) : (
        <p>Could not load review queue.</p>
      )}
    </main>
  )
}
