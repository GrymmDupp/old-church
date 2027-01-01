import { notFound } from 'next/navigation'
import { page, H1, muted, link } from '@/components/community/ui'
import { entry, guildName } from '@/lib/community/codex'
import { getGuildLearningSnapshot } from '@/lib/data/guild-progression'
import { resolveCodexLink, resolveZineLink, type ResolvedCodexLink } from '@/lib/community/guild-curriculum'
import GuildLearnClient from '@/components/community/GuildLearnClient'

export const dynamic = 'force-dynamic'

export default async function GuildLearnPage({ params }: { params: { id: string } }) {
  const g = entry(params.id)
  if (!g || g.collection !== 'guilds') notFound()
  const snap = await getGuildLearningSnapshot(g.id)
  if (!snap) notFound()

  const codexLinks: Record<string, ResolvedCodexLink> = {}
  const zineLinks: Record<string, { id: string; title: string; href: string }> = {}
  for (const tr of snap.curriculum.tracks) {
    for (const l of tr.lessons) {
      for (const cid of l.codexEntryIds) {
        if (!codexLinks[cid]) codexLinks[cid] = resolveCodexLink(cid)
      }
      for (const zid of l.ezineArticleIds) {
        if (!zineLinks[zid]) {
          const z = resolveZineLink(zid)
          if (z) zineLinks[zid] = z
        }
      }
    }
  }

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community/guilds" style={link}>Guilds</a>
        {' · '}
        <a href={'/community/guilds/' + g.id} style={link}>{g.title}</a>
        {' · Learn & Grow'}
      </p>
      <H1>{g.title} — Learning &amp; Progression</H1>
      <GuildLearnClient
        curriculum={snap.curriculum}
        guildDisplayName={guildName(g) + ' Guild'}
        membership={snap.membership}
        initialProgress={snap.progress}
        initialContributions={snap.contributions}
        initialAdvancements={snap.advancementRequests}
        codexLinks={codexLinks}
        zineLinks={zineLinks}
        canReviewThisGuild={snap.canReviewThisGuild}
      />
    </main>
  )
}
