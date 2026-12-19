import { page, H1, H2, Card, muted, link } from '@/components/community/ui'
import { GUILD_INFO } from '@/lib/community/guild-drive'
import { PATH_JOURNAL } from '@/lib/community/library'
import { ROOT_AND_REDE_ENABLED } from '@/lib/features'

export const dynamic = 'force-dynamic'

const RHYTHM = ['Tarot Tuesday', 'Wortcunning Wednesday', 'Theosophy Thursday', 'Weekly Focus']

export default function Learning() {
  const quests = GUILD_INFO.filter(g => g.charmQuest)
  return (
    <main style={page}>
      <H1>Learning</H1>
      <p>Where to start learning at the Purple Door. Guilds teach; your own journal keeps the record.</p>
      <H2>Charm Quests</H2>
      <p style={muted}>Three charms per guild, each a set of requirements. Outlines are published for these guilds so far.</p>
      {quests.map(g => (
        <Card key={g.id} style={{ marginBottom: 10, padding: 14 }}>
          <a href={'/community/guilds/' + g.id} style={{ ...link, fontWeight: 600 }}>{g.name} Guild</a>
          <ul style={{ margin: '6px 0 0' }}>{g.charmQuest!.charms.map(c => <li key={c.name}>{c.name} <span style={muted}>({c.requirements.length} requirements)</span></li>)}</ul>
        </Card>
      ))}
      {ROOT_AND_REDE_ENABLED ? (
        <>
          <H2>Root and Rede weekly rhythm</H2>
          <p>Root and Rede is a Purple Door curriculum. Its daily working pages (the January 2024 sheet) follow a weekly rhythm: {RHYTHM.join(', ')}. The curriculum and its materials stay with the owner; ask about the next session.</p>
        </>
      ) : null}
      <H2>Path journal</H2>
      <p>{PATH_JOURNAL.intro}</p>
      <ol>{PATH_JOURNAL.columns.map(c => <li key={c}>{c}</li>)}</ol>
      <p><a href="/community/journal" style={link}>Open your journal with these prompts</a></p>
      <H2>Keep reading</H2>
      <ul>
        <li><a href="/community/resources" style={link}>Resources</a>: plants, stones, trees, deities, colors, tools, moons and the wheel</li>
        <li><a href="/community/library" style={link}>eZine library</a></li>
        <li><a href="/community/codex" style={link}>The Compendium</a></li>
      </ul>
    </main>
  )
}
