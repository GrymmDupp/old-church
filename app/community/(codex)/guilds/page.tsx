import { page, H1, H2, Card, grid, muted, link } from '@/components/community/ui'
import { GUILDS, guildName } from '@/lib/community/codex'
import { SECTIONS } from '@/lib/community/site'
import { getMyGuilds, RANK_LABEL } from '@/lib/data/community'
import { guildInfo, GUILD_INFO } from '@/lib/community/guild-drive'
import { pdGuild } from '@/lib/community/purple-door'
import { canvaGuildArt, CANVA_DOORS } from '@/lib/community/canva-assets'
import Sigil from '@/components/community/Sigil'
import { RANK_LANGUAGE } from '@/components/community/ranks'
import { listGuildPosts } from '@/lib/data/guild-posts'
import { GuildPostsFeed } from '@/components/community/GuildPosts'
import { isGuildSlug } from '@/lib/community/guild-posts'
import { CROSS_GUILD_BADGES, PROGRESSION_COUNTS, resolveBadgeMotifUrl } from '@/lib/community/guild-progression'
import { getAllBadgesSnapshot } from '@/lib/data/guild-badges'
import WortcunningWednesdaySpotlight from '@/components/community/WortcunningWednesdaySpotlight'
import { thisWeeksWortcunning } from '@/lib/community/wortcunning-wednesday'

export const dynamic = 'force-dynamic'

export default async function Guilds({ searchParams }: { searchParams?: { guild?: string | string[] } }) {
  const guildParam = typeof searchParams?.guild === 'string' && isGuildSlug(searchParams.guild) ? searchParams.guild : null
  const [guildPosts, badgeSnap, mine] = await Promise.all([
    listGuildPosts({ guildSlug: guildParam, limit: 20 }),
    getAllBadgesSnapshot(),
    getMyGuilds(),
  ])
  const intro = SECTIONS.find(s => s.slug === 'guilds')!
  const myIds = new Set(mine.map(m => m.guildId))
  const earnedCount = Object.keys(badgeSnap.earnedBadges).length
  return (
    <main style={page}>
      <img src={intro.image} alt="The Guilds of The Purple Door" style={{ width: '100%', maxHeight: 300, objectFit: 'cover', borderRadius: 'var(--radius)' }} />
      <H1>{intro.title}</H1>
      {intro.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      <p style={{ fontWeight: 600 }}>Join a guild when you are ready to be taught; you may belong to more than one. Rank is earned. It is not a button.</p>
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
      <div style={grid}>
        {GUILDS.map(g => {
          const canva = canvaGuildArt(g.id)
          // Note: Writers Guild square crest belongs to the eZine team (/community/library), separate from Lore Guild.
          const iconArt = canva?.square ?? pdGuild(g.id)?.icon ?? guildInfo(g.id)?.art ?? null
          const bannerArt = canva?.bannerWide ?? canva?.banner ?? pdGuild(g.id)?.banner ?? null
          return (
            <a key={g.id} href={'/community/guilds/' + g.id} style={{ textDecoration: 'none', color: 'inherit' }}>
              <Card style={{ marginBottom: 0, height: '100%', padding: 0, overflow: 'hidden', borderColor: myIds.has(g.id) ? '#d4a496' : undefined }}>
                {bannerArt ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={bannerArt}
                    alt={guildName(g) + ' banner'}
                    loading="lazy"
                    style={{ display: 'block', width: '100%', aspectRatio: canva?.bannerWide ? '4 / 1' : '1200 / 626', height: 'auto', objectFit: 'cover', borderBottom: '1px solid var(--line)' }}
                  />
                ) : null}
                <div style={{ display: 'flex', gap: 12, padding: 14 }}>
                  <Sigil name={guildName(g)} art={iconArt} size={64} shape="square" />
                  <div>
                    <strong style={{ color: '#d4a496' }}>{guildName(g)}</strong>
                    <div style={{ ...muted, fontSize: 13 }}>{pdGuild(g.id)?.about ?? pdGuild(g.id)?.description ?? guildInfo(g.id)?.description ?? g.summary}</div>
                    {pdGuild(g.id)?.weeklyWheel ? <div style={{ ...muted, fontSize: 12, marginTop: 4 }}><strong style={{ color: '#d4a496' }}>Weekly Wheel:</strong> {pdGuild(g.id)!.weeklyWheel}</div> : null}
                  </div>
                </div>
              </Card>
            </a>
          )
        })}
      </div>
      {CANVA_DOORS.length > 0 ? (
        <section style={{ marginTop: 28 }}>
          <H2>Guild Door Plates &amp; Key</H2>
          <p style={muted}>Traditional Purple Door archway art and key emblem used across guild halls.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
            {CANVA_DOORS.map(d => (
              <Card key={d.src} style={{ marginBottom: 0, padding: 10, textAlign: 'center' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.src} alt={d.description} loading="lazy" style={{ display: 'block', width: '100%', maxHeight: 240, objectFit: 'contain', borderRadius: 6 }} />
                <div style={{ ...muted, fontSize: 12, marginTop: 6 }}>{d.description}</div>
              </Card>
            ))}
          </div>
        </section>
      ) : null}
      <Card style={{ marginTop: 20, borderColor: '#d4a49655', background: 'var(--raised)' }}>
        <strong style={{ color: '#d4a496' }}>Looking for the Writers Guild?</strong>{' '}
        <span style={muted}>The Writers Guild is our eZine publishing team — visit them in the</span>{' '}
        <a href="/community/library" style={{ ...link, fontWeight: 600 }}>eZine Library →</a>
      </Card>
      {GUILD_INFO.some(x => !(pdGuild(x.id)?.icon ?? x.art)) ? <p style={muted}>Sigil art is shown when it has been added. {GUILD_INFO.filter(x => !(pdGuild(x.id)?.icon ?? x.art)).length} of {GUILD_INFO.length} guilds are waiting on theirs.</p> : null}
      <GuildPostsFeed posts={guildPosts.posts} demo={guildPosts.demo} activeGuild={guildParam} />

      <H2>The ranks</H2>
      <ul>{RANK_LANGUAGE.map(r => <li key={r.name}><strong>{r.name}</strong>: {r.text}</li>)}</ul>
      <p style={muted}>Wording from the Purple Door Compendium. Study tracking, presenting the piece and petitions live on the <a href="https://theoldchurch.grok.me/" style={link} target="_blank" rel="noreferrer">live Compendium</a> for now; here the owner confirms rank.</p>
    </main>
  )
}
