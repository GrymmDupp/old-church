import { page, H1, H2, Card, grid, muted, link } from '@/components/community/ui'
import { GUILDS, guildName } from '@/lib/community/codex'
import { SECTIONS } from '@/lib/community/site'
import { getMyGuilds, RANK_LABEL } from '@/lib/data/community'
import { guildInfo, GUILD_INFO } from '@/lib/community/guild-drive'
import { pdGuild } from '@/lib/community/purple-door'
import Sigil from '@/components/community/Sigil'
import { RANK_LANGUAGE } from '@/components/community/ranks'
import { listGuildPosts } from '@/lib/data/guild-posts'
import { GuildPostsFeed } from '@/components/community/GuildPosts'
import { isGuildSlug } from '@/lib/community/guild-posts'

export const dynamic = 'force-dynamic'

export default async function Guilds({ searchParams }: { searchParams?: { guild?: string | string[] } }) {
  const guildParam = typeof searchParams?.guild === 'string' && isGuildSlug(searchParams.guild) ? searchParams.guild : null
  const guildPosts = await listGuildPosts({ guildSlug: guildParam, limit: 20 })
  const intro = SECTIONS.find(s => s.slug === 'guilds')!
  const mine = await getMyGuilds()
  const myIds = new Set(mine.map(m => m.guildId))
  return (
    <main style={page}>
      <img src={intro.image} alt="The Guilds of The Purple Door" style={{ width: '100%', maxHeight: 300, objectFit: 'cover', borderRadius: 'var(--radius)' }} />
      <H1>{intro.title}</H1>
      {intro.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      <p style={{ fontWeight: 600 }}>Join a guild when you are ready to be taught; you may belong to more than one. Rank is earned. It is not a button.</p>
      {mine.length ? <Card><strong>{mine.length === 1 ? 'Your guild:' : 'Your guilds:'}</strong> {mine.map((m, i) => <span key={m.guildId}>{i ? ' · ' : ''}<a href={'/community/guilds/' + m.guildId} style={link}>{m.guildName}</a> ({RANK_LABEL[m.rank]})</span>)}</Card> : null}
      <div style={grid}>
        {GUILDS.map(g => (
          <a key={g.id} href={'/community/guilds/' + g.id} style={{ textDecoration: 'none', color: 'inherit' }}>
            <Card style={{ marginBottom: 0, height: '100%', borderColor: myIds.has(g.id) ? 'var(--accent)' : undefined }}>
              <div style={{ display: 'flex', gap: 12 }}>
                <Sigil name={guildName(g)} art={pdGuild(g.id)?.icon ?? guildInfo(g.id)?.art ?? null} size={84} shape="square" />
                <div>
                  <strong style={{ color: 'var(--accent)' }}>{guildName(g)}</strong>
                  <div style={muted}>{pdGuild(g.id)?.about ?? pdGuild(g.id)?.description ?? guildInfo(g.id)?.description ?? g.summary}</div>
                  {pdGuild(g.id)?.weeklyWheel ? <div style={{ ...muted, marginTop: 4 }}><strong style={{ color: 'var(--accent)' }}>Weekly Wheel:</strong> {pdGuild(g.id)!.weeklyWheel}</div> : null}
                </div>
              </div>
            </Card>
          </a>
        ))}
      </div>
      {GUILD_INFO.some(x => !(pdGuild(x.id)?.icon ?? x.art)) ? <p style={muted}>Sigil art is shown when it has been added. {GUILD_INFO.filter(x => !(pdGuild(x.id)?.icon ?? x.art)).length} of {GUILD_INFO.length} guilds are waiting on theirs.</p> : null}
      <GuildPostsFeed posts={guildPosts.posts} demo={guildPosts.demo} activeGuild={guildParam} />

      <H2>The ranks</H2>
      <ul>{RANK_LANGUAGE.map(r => <li key={r.name}><strong>{r.name}</strong>: {r.text}</li>)}</ul>
      <p style={muted}>Wording from the Purple Door Compendium. Study tracking, presenting the piece and petitions live on the <a href="https://theoldchurch.grok.me/" style={link} target="_blank" rel="noreferrer">live Compendium</a> for now; here the owner confirms rank.</p>
    </main>
  )
}
