import { page, H1, H2, Card, grid, muted, link } from '@/components/community/ui'
import { GUILDS, guildName } from '@/lib/community/codex'
import { SECTIONS } from '@/lib/community/site'
import { getMyGuild } from '@/lib/data/community'
import { guildInfo, GUILD_INFO } from '@/lib/community/guild-drive'
import { pdGuild } from '@/lib/community/purple-door'
import Sigil from '@/components/community/Sigil'
import { RANK_LANGUAGE } from '@/components/community/ranks'

export const dynamic = 'force-dynamic'

export default async function Guilds() {
  const intro = SECTIONS.find(s => s.slug === 'guilds')!
  const mine = await getMyGuild()
  return (
    <main style={page}>
      <img src={intro.image} alt="The Guilds of The Purple Door" style={{ width: '100%', maxHeight: 300, objectFit: 'cover', borderRadius: 'var(--radius)' }} />
      <H1>{intro.title}</H1>
      {intro.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      <p style={{ fontWeight: 600 }}>Join one guild when you are ready to be taught. Rank is earned. It is not a button.</p>
      {mine ? <Card><strong>Your guild:</strong> <a href={'/community/guilds/' + mine.guildId} style={link}>{mine.guildName}</a> · {mine.rank}</Card> : null}
      <div style={grid}>
        {GUILDS.map(g => (
          <a key={g.id} href={'/community/guilds/' + g.id} style={{ textDecoration: 'none', color: 'inherit' }}>
            <Card style={{ marginBottom: 0, height: '100%', borderColor: mine?.guildId === g.id ? 'var(--accent)' : undefined }}>
              <div style={{ display: 'flex', gap: 12 }}>
                <Sigil name={guildName(g)} art={guildInfo(g.id)?.art ?? null} size={56} />
                <div>
                  <strong style={{ color: 'var(--accent)' }}>{guildName(g)}</strong>
                  <div style={muted}>{pdGuild(g.id)?.description ?? guildInfo(g.id)?.description ?? g.summary}</div>
                </div>
              </div>
            </Card>
          </a>
        ))}
      </div>
      {GUILD_INFO.some(x => !x.art) ? <p style={muted}>Sigil art is shown when it has been added. {GUILD_INFO.filter(x => !x.art).length} of {GUILD_INFO.length} guilds are waiting on theirs.</p> : null}
      <H2>The ranks</H2>
      <ul>{RANK_LANGUAGE.map(r => <li key={r.name}><strong>{r.name}</strong>: {r.text}</li>)}</ul>
      <p style={muted}>Wording from the Purple Door Codex. Study tracking, presenting the piece and petitions live on the <a href="https://theoldchurch.grok.me/" style={link} target="_blank" rel="noreferrer">live Codex</a> for now; here the owner confirms rank.</p>
    </main>
  )
}
