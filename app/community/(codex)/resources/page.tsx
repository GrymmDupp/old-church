import { page, H1, H2, Card, grid, muted, link, input, btn } from '@/components/community/ui'
import { RESOURCE_CATEGORIES, RGROUP_LABELS, PHOTO_STATS, RESOURCES, inCategory } from '@/lib/community/resources'

export const dynamic = 'force-dynamic'

export default function ResourcesHome() {
  const intentions = inCategory('intentions')
  const groups = Object.keys(RGROUP_LABELS)
  return (
    <main style={page}>
      <H1>Resources</H1>
      <p><strong>A shelf for finding your own path. Not one religion. Not a set of orders.</strong></p>
      <p>The Purple Door Data Base: plants, stones, trees, deities, colors, tools, moons and the wheel, with photographs where the book has them.
        Start with an intention, read one deity, one festival and today’s line of Pause for Peace, then keep your own record in your <a href="/community/journal" style={link}>journal</a>.</p>
      <form action="/community/search" method="get" style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
        <input type="hidden" name="k" value="resource" />
        <input name="q" placeholder="Search all resources" style={input} />
        <button type="submit" style={btn}>Search</button>
      </form>
      <form action="/community/resources/intentions" method="get" style={{ display: 'flex', gap: 8, margin: '0 0 8px' }}>
        <select name="pick" style={input} defaultValue="">
          <option value="" disabled>Choose the thing you are actually seeking…</option>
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
                  <div style={muted}>{c.id === 'worts' ? 'Magickal attribute, mantra and lore per herb' : c.id === 'intentions' ? 'Pick an intention; see what the book connects to it' : ''}</div>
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
        <li>Rows marked toxic can injure or kill. This is not instructions for ingesting, burning, or handling them.</li>
        <li>Some names belong to living peoples and closed practices. Learning a name is not permission to use the rite.</li>
        <li>Photographs and plain-language summaries on the plant, stone, tree and deity shelves come from English Wikipedia and Wikimedia Commons; each entry keeps its source link.</li>
      </ul>
      <p style={muted}>{RESOURCES.length} entries · {PHOTO_STATS.withPhoto} with a public photograph · {PHOTO_STATS.withPlate} with an original plate imported · Compendium plates come from the cleaned Canva library (<a href="/community/codex/plates" style={link}>plate gallery</a>). Wording from the Purple Door Data Base, <a href="/community/codex" style={link}>also in the Compendium</a>.</p>
    </main>
  )
}
