import { page, H1, H2, Card, grid, muted, link, input, btn } from '@/components/community/ui'
import { RESOURCE_CATEGORIES, RGROUP_LABELS, PHOTO_STATS, RESOURCES, inCategory } from '@/lib/community/resources'

export const dynamic = 'force-dynamic'

export default function ResourcesHome() {
  const intentions = inCategory('intentions')
  const groups = Object.keys(RGROUP_LABELS)
  return (
    <main style={page}>
      <H1>Resources</H1>
      <p><strong>These shelves are here to help you find your own path, without asking you to follow any single religion or set of rules.</strong></p>
      <p>Explore plants, stones, trees, deities, colors, tools, moons, and the Wheel of the Year, along with photographs for many of them.
        Start with an intention, read one deity, one festival and today’s line of Pause for Peace, then keep your own record in your <a href="/community/journal" style={link}>journal</a>.</p>
      <form action="/community/search" method="get" style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
        <input type="hidden" name="k" value="resource" />
        <input name="q" placeholder="Search all resources" style={input} />
        <button type="submit" style={btn}>Search</button>
      </form>
      <form action="/community/resources/intentions" method="get" style={{ display: 'flex', gap: 8, margin: '0 0 8px' }}>
        <select name="pick" style={input} defaultValue="">
          <option value="" disabled>Search for what you’d like to discover…</option>
          {intentions.map(i => <option key={i.id} value={i.id}>{i.title}</option>)}
        </select>
        <button type="submit" style={btn}>Show matches</button>
      </form>
      {groups.map(g => (
        <section key={g}>
          <H2>{RGROUP_LABELS[g]}</H2>
          <div style={grid}>
            {RESOURCE_CATEGORIES.filter(c => c.group === g).map(c => (
              <a key={c.id} href={'/community/resources/' + c.id} style={{ textDecoration: 'none', color: 'inherit' }}>
                <Card style={{ marginBottom: 0, height: '100%' }}>
                  <strong style={{ color: 'var(--accent)' }}>{c.name}</strong> <span style={muted}>({c.count})</span>
                  <div style={muted}>{c.id === 'traditions-paths' ? 'Explore Your Path through different spiritual traditions.' : c.id === 'worts' ? 'Discover the magical uses, mantras, and stories of each herb.' : c.id === 'intentions' ? 'Choose an intention to discover the things associated with it.' : ''}</div>
                </Card>
              </a>
            ))}
          </div>
        </section>
      ))}
      <H2>Community projects</H2>
      <Card>
        <a href="/community/garden-network" style={{ ...link, fontWeight: 600 }}>The Community Garden Network</a>
        <div style={muted}>Participating families plant, tend, harvest, process, and preserve together across a network of gardens, with preservation and pantry distribution coordinated through The Old Church.</div>
      </Card>
      <H2>Care</H2>
      <ul>
        <li>Plants and other items marked as toxic can injure or even kill. Please don’t treat these notes as instructions for eating, burning, or handling them.</li>
        <li>Some names belong to living peoples and to practices reserved for their communities. Learning about one of these practices doesn’t give anyone permission to perform it.</li>
        <li>Photographs and plain-language summaries on the plant, stone, tree and deity shelves come from English Wikipedia and Wikimedia Commons; each entry keeps its source link.</li>
      </ul>
      <p style={muted}>There are {RESOURCES.length} entries to explore in <a href="/community/codex" style={link}>The Purple Door Compendium</a>. You can also enjoy our original illustrations in the <a href="/community/codex/plates" style={link}>picture gallery</a>.</p>
    </main>
  )
}
