import { page, H1, H2, Card, grid, muted, link } from '@/components/community/ui'
import { COLLECTIONS, GROUP_LABELS, ENTRIES, SNAPSHOT } from '@/lib/community/codex'
import { CODEX_URL } from '@/lib/community/site'

export const dynamic = 'force-dynamic'

export default function CodexHome() {
  const counts = new Map<string, number>()
  for (const e of ENTRIES) counts.set(e.collection, (counts.get(e.collection) ?? 0) + 1)
  const groups = Object.keys(GROUP_LABELS)
  return (
    <main style={page}>
      <H1>The Purple Door Compendium</H1>
      <p>A reference library for the path: plants, stones, tools, deities, festivals, moons and the words we use. <a href="/community/search" style={link}>Search by keyword</a> or <a href="/community/intentions" style={link}>Search by Intention</a> (18 intentions, 1,531 verified links).</p>
      {groups.map(g => (
        <section key={g}>
          <H2>{GROUP_LABELS[g]}</H2>
          <div style={grid}>
            {COLLECTIONS.filter(c => c.group === g && c.id !== 'guilds').map(c => (
              <a key={c.id} href={'/community/codex/' + c.id} style={{ textDecoration: 'none', color: 'inherit' }}>
                <Card style={{ marginBottom: 0, height: '100%' }}>
                  <strong style={{ color: 'var(--accent)' }}>{c.name}</strong> <span style={muted}>({counts.get(c.id) ?? 0})</span>
                  <div style={muted}>{c.blurb}</div>
                </Card>
              </a>
            ))}
          </div>
        </section>
      ))}
      <p style={{ ...muted, marginTop: 28 }}>
        Snapshot of <a href={CODEX_URL} style={link} target="_blank" rel="noreferrer">{CODEX_URL}</a> taken {new Date(SNAPSHOT.fetchedAt).toLocaleDateString('en-US', { timeZone: 'America/Detroit' })}. The guilds have their own <a href="/community/guilds" style={link}>section</a>.
      </p>
    </main>
  )
}
