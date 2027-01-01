import { page, H1, H2, Card, grid, muted, link } from '@/components/community/ui'
import { GUILDS, guildName } from '@/lib/community/codex'
import { SECTIONS } from '@/lib/community/site'
import { getMyGuilds, RANK_LABEL } from '@/lib/data/community'
import { getMinorProfileStatus } from '@/lib/data/teen-seekers'
import { guildInfo, GUILD_INFO } from '@/lib/community/guild-drive'
import { pdGuild } from '@/lib/community/purple-door'
import { canvaGuildArt } from '@/lib/community/canva-assets'
import Sigil from '@/components/community/Sigil'
import { RANK_LANGUAGE } from '@/components/community/ranks'
import { listGuildPosts } from '@/lib/data/guild-posts'
import { GuildPostsFeed } from '@/components/community/GuildPosts'
import { isGuildSlug } from '@/lib/community/guild-posts'
import { CROSS_GUILD_BADGES, PROGRESSION_COUNTS, resolveBadgeMotifUrl } from '@/lib/community/guild-progression'
import { getAllBadgesSnapshot } from '@/lib/data/guild-badges'
import GuildCardGrid from '@/components/community/GuildCardGrid'
import { join, leave } from '../actions'
import WortcunningWednesdaySpotlight from '@/components/community/WortcunningWednesdaySpotlight'
import { thisWeeksWortcunning } from '@/lib/community/wortcunning-wednesday'

export const dynamic = 'force-dynamic'

export default async function Guilds({ searchParams }: { searchParams?: { guild?: string | string[]; guildError?: string; joined?: string } }) {
  const guildParam = typeof searchParams?.guild === 'string' && isGuildSlug(searchParams.guild) ? searchParams.guild : null
  const [guildPosts, badgeSnap, mine, minorStatus] = await Promise.all([
    listGuildPosts({ guildSlug: guildParam, limit: 20 }),
    getAllBadgesSnapshot(),
    getMyGuilds(),
    getMinorProfileStatus(),
  ])
  const intro = SECTIONS.find(s => s.slug === 'guilds')!
  const myIds = new Set(mine.map(m => m.guildId))
  const earnedCount = Object.keys(badgeSnap.earnedBadges).length
  return (
    <main style={page}>
      <img src={intro.image} alt="The Guilds of The Purple Door" style={{ width: '100%', maxHeight: 300, objectFit: 'cover', borderRadius: 'var(--radius)' }} />
      <H1>{intro.title}</H1>
      {intro.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      <p style={{ fontWeight: 600 }}>You’re welcome to join a guild whenever you’re ready to learn, and you may join more than one. You’ll earn each new rank through learning and practice.</p>
      {mine.length ? <Card><strong>{mine.length === 1 ? 'Your guild:' : 'Your guilds:'}</strong> {mine.map((m, i) => <span key={m.guildId}>{i ? ' · ' : ''}<a href={'/community/guilds/' + m.guildId} style={link}>{m.guildName}</a> ({RANK_LABEL[m.rank]})</span>)}</Card> : null}
      <Card style={{ borderColor: '#d4a49666', background: 'var(--raised)', marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
          <div>
            <strong style={{ color: '#d4a496', fontSize: 16 }}>Badges &amp; Milestones</strong>
            <div style={{ ...muted, fontSize: 13 }}>
              {earnedCount} / {PROGRESSION_COUNTS.totalBadges} earned · {PROGRESSION_COUNTS.lessons} lessons · {PROGRESSION_COUNTS.tasks} hands-on tasks across 16 guilds. Nothing in The Purple Door Compendium is ever locked behind ranks.
            </div>
          </div>
          <a href="/community/guilds/badges" style={{ ...link, fontWeight: 700, whiteSpace: 'nowrap' }}>
            Open Full Badge Showcase →
          </a>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 10 }}>
          {CROSS_GUILD_BADGES.map(b => {
            const isEarned = Boolean(badgeSnap.earnedBadges[b.slug])
            return (
              <a
                key={b.slug}
                href="/community/guilds/badges"
                style={{
                  textDecoration: 'none',
                  color: 'inherit',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: 6,
                  padding: '10px 8px',
                  borderRadius: 10,
                  border: '1px solid ' + (isEarned ? b.tier_color : b.tier_color + '44'),
                  background: 'var(--surface)',
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resolveBadgeMotifUrl(b.motif_hint)}
                  alt={b.name}
                  width={b.motif_hint.includes('moon-cycle-strip') ? 96 : 44}
                  height={44}
                  loading="lazy"
                  style={{ width: b.motif_hint.includes('moon-cycle-strip') ? 96 : 44, height: 44, objectFit: 'contain' }}
                />
                <span style={{ fontSize: 11.5, lineHeight: 1.25, color: isEarned ? b.tier_color : 'var(--fg)' }}>{b.name}</span>
              </a>
            )
          })}
        </div>
      </Card>
      <WortcunningWednesdaySpotlight feature={thisWeeksWortcunning()} variant="compact" />
      <H2>The 16 Guilds</H2>
      <p style={muted}>Choose a guild to learn more about it, or to join or leave that guild.</p>
      {typeof searchParams?.guildError === 'string' ? <p role="alert" style={{ color: 'var(--danger)' }}>{searchParams.guildError}</p> : null}
      {typeof searchParams?.joined === 'string' ? <p role="status" style={{ color: '#d4a496', fontWeight: 600 }}>Welcome! Your guild membership is saved.</p> : null}
      <GuildCardGrid
        joinAction={join}
        leaveAction={leave}
        guilds={[
          ...GUILDS.map(g => {
            const canva = canvaGuildArt(g.id)
            const m = mine.find(x => x.guildId === g.id)
            return {
              id: g.id,
              name: guildName(g),
              description: pdGuild(g.id)?.about ?? pdGuild(g.id)?.description ?? guildInfo(g.id)?.description ?? g.summary ?? '',
              weeklyWheel: pdGuild(g.id)?.weeklyWheel ?? null,
              icon: canva?.square ?? pdGuild(g.id)?.icon ?? guildInfo(g.id)?.art ?? null,
              joined: !!m,
              rankLabel: m ? RANK_LABEL[m.rank] : null,
            }
          }),
          (() => {
            const m = mine.find(x => x.guildId === 'guilds-teen-seekers')
            return {
              id: 'guilds-teen-seekers',
              name: 'Teen Seekers (Ages 14–17)',
              description: 'A separate, steward-moderated youth group outside the Witchling Guild for teens ages 14–17 with guardian confirmation, no private teen–adult DMs, and a private group board.',
              weeklyWheel: null,
              icon: '/canva/guilds/square/witchling-square.webp',
              joined: !!m,
              rankLabel: m ? RANK_LABEL[m.rank] : null,
              href: '/community/guilds/teen-seekers',
              isYouthGroup: true,
              canJoin: Boolean(minorStatus?.isConfirmedTeen),
              joinNote: minorStatus?.canAccessTeenSeekers
                ? 'Only confirmed teens (ages 14–17) join as members. You can view and participate in the Teen Seekers space.'
                : 'Joining is reserved for confirmed teens ages 14–17. Families with children ages 3–13 belong in the Witchling Guild.',
            }
          })(),
        ]}
      />
      <Card style={{ marginTop: 20, borderColor: '#d4a49655', background: 'var(--raised)' }}>
        <strong style={{ color: '#d4a496' }}>Looking for the Writers Guild?</strong>{' '}
        <span style={muted}>The Writers Guild is our eZine publishing team — visit them in the</span>{' '}
        <a href="/community/library" style={{ ...link, fontWeight: 600 }}>eZine Library →</a>
      </Card>
      {null}
      <GuildPostsFeed posts={guildPosts.posts} demo={guildPosts.demo} activeGuild={guildParam} />

      <H2>The ranks</H2>
      <ul>{RANK_LANGUAGE.map(r => <li key={r.name}><strong>{r.name}</strong>: {r.text}</li>)}</ul>
      <p style={muted}>Gussy and Grymm confirm your guild rank. Visit the <a href="https://theoldchurch.grok.me/" style={link} target="_blank" rel="noreferrer">Purple Door Compendium website</a> to follow your studies, present your work, or send a request to advance.</p>
    </main>
  )
}
