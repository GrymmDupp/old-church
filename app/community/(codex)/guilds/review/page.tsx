import { page, H1, Card, muted, link } from '@/components/community/ui'
import { getGuildReviewQueue } from '@/lib/data/guild-progression'
import GuildReviewClient from '@/components/community/GuildReviewClient'

export const dynamic = 'force-dynamic'

export default async function CommunityGuildReviewPage() {
  const queue = await getGuildReviewQueue()
  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community/guilds" style={link}>Guilds</a> · Leader Review Queue
      </p>
      <H1>Guild Leader Review Queue</H1>
      {!queue ? (
        <Card>
          <p style={{ margin: 0 }}>
            Guild Leaders at the Journeyman and Master ranks can review members’ progress here. Keep learning in your{' '}
            <a href="/community/guilds" style={link}>guild track</a> — nothing in the Compendium is ever locked behind rank.
          </p>
        </Card>
      ) : (
        <GuildReviewClient
          isAdmin={queue.isAdmin}
          initialContributions={queue.contributions}
          initialAdvancements={queue.advancements}
          leaders={queue.leaders}
        />
      )}
    </main>
  )
}
