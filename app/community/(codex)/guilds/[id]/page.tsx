import { notFound } from 'next/navigation'
import { page, H1, H2, Card, Facts, muted, link, btn } from '@/components/community/ui'
import { entry, guildName, shelvesForGuild, upcomingEvents } from '@/lib/community/codex'
import { getMyGuild } from '@/lib/data/community'
import { join, leave } from '../../actions'

export const dynamic = 'force-dynamic'

export default async function GuildPage({ params }: { params: { id: string } }) {
  const g = entry(params.id)
  if (!g || g.collection !== 'guilds') notFound()
  const mine = await getMyGuild()
  const isMine = mine?.guildId === g.id
  const shelves = shelvesForGuild(g.id)
  return (
    <main style={page}>
      <p style={muted}><a href="/community/guilds" style={link}>Guilds</a></p>
      <H1>{g.title}</H1>
      <p>{g.summary}</p>
      <Card><Facts items={g.fields} /></Card>
      {shelves.length ? (
        <>
          <H2>Shelves this guild studies</H2>
          <ul>{shelves.map(s => <li key={s.id}><a href={'/community/codex/' + s.id} style={link}>{s.name}</a></li>)}</ul>
        </>
      ) : null}
      {g.id === 'guilds-artisan-guild' ? <p>This guild leads <a href="/community/wytchcraft-night" style={link}>WytchCraft Night</a>.</p> : null}
      <H2>Membership</H2>
      {isMine ? (
        <form action={leave}>
          <p>You are in the {guildName(g)} Guild as {mine!.rank}.</p>
          <button type="submit" style={{ ...btn, background: '#fff', color: '#4a1942', border: '1px solid #4a1942' }}>Leave this guild</button>
        </form>
      ) : (
        <form action={join}>
          <input type="hidden" name="guildId" value={g.id} />
          <p>{mine ? 'You are in ' + mine.guildName + '. Joining here moves you.' : 'Join one guild when you are ready to be taught.'} You join as an apprentice; rank is confirmed by the Elder Guild.</p>
          <button type="submit" style={btn}>Join {guildName(g)} as an apprentice</button>
        </form>
      )}
    </main>
  )
}
