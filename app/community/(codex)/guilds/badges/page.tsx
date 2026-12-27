import { page, H1, muted, link } from '@/components/community/ui'
import { listAllBadgeDefs, PROGRESSION_COUNTS } from '@/lib/community/guild-progression'
import { getAllBadgesSnapshot } from '@/lib/data/guild-badges'
import GuildBadgesShowcase from '@/components/community/GuildBadgesShowcase'

export const dynamic = 'force-dynamic'

export default async function GuildBadgesPage() {
  const [badges, snap] = await Promise.all([
    Promise.resolve(listAllBadgeDefs()),
    getAllBadgesSnapshot(),
  ])

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community/guilds" style={link}>Guilds</a>
        {' · Badges & Milestones'}
      </p>
      <H1>Guild Badges &amp; Milestones</H1>
      <p style={{ marginTop: 0 }}>
        Explore all {PROGRESSION_COUNTS.rankBadges} rank badges across the 16 Purple Door guilds plus the {PROGRESSION_COUNTS.crossGuildBadges} cross-guild milestone badges, styled in Hearth Copper &amp; Rose Clay.
      </p>
      <GuildBadgesShowcase
        badges={badges}
        earnedBadges={snap.earnedBadges}
        migrationPending={snap.migrationPending}
        counts={PROGRESSION_COUNTS}
      />
    </main>
  )
}
