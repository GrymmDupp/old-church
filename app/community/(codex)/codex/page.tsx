import { page, H1, H2, Card, grid, muted, link } from '@/components/community/ui'
import { COLLECTIONS, GROUP_LABELS, ENTRIES, SNAPSHOT } from '@/lib/community/codex'
import { rcategory } from '@/lib/community/resources'
import {
  CANVA_CATEGORY_TILES,
  CANVA_PLANT_PLATES,
  CANVA_WORT_CARDS,
  CANVA_STONE_PLATES,
  categoryTileForCollection,
} from '@/lib/community/canva-assets'

// Collection thumbnails. Several Canva category tiles (herbals, garden, ritual, candles, lapidary)
// are blank white circles, so these five collections use real illustrated plates instead.
const COLLECTION_ART: Record<string, string> = {
  plants: '/canva/compendium/wort_wed/003-horehound.webp',
  trees: '/canva/compendium/plants_a_c/064-birch.webp',
  intentions: '/canva/compendium/category_pics/poppets.webp',
  colors: '/canva/compendium/category_pics/altar.webp',
  minerals: '/canva/compendium/alchemist_stones/001-amethyst.webp',
}
function collectionTile(id: string): { src: string } | undefined {
  if (COLLECTION_ART[id]) return { src: COLLECTION_ART[id] }
  return categoryTileForCollection(id)
}

// Two archive tiles share a label with an earlier tile; name the second one distinctly.
const TILE_LABEL_OVERRIDES: Record<string, string> = {
  'craft-night-2': 'Craft Night (alternate art)',
  'community-2': 'Community (alternate art)',
}
import { CODEX_URL } from '@/lib/community/site'

export const dynamic = 'force-dynamic'

export default function CodexHome() {
  const traditions = rcategory('traditions-paths')
  const counts = new Map<string, number>()
  for (const e of ENTRIES) counts.set(e.collection, (counts.get(e.collection) ?? 0) + 1)
  const groups = Object.keys(GROUP_LABELS)
  return (
    <main style={page}>
      <H1>The Purple Door Compendium</H1>
      <p>
        Welcome to our library of plants, stones, tools, deities, festivals, moons, and magical words. You’re welcome to learn here at your own pace.{' '}
        <a href="/community/search" style={link}>Search by keyword</a> or{' '}
        <a href="/community/intentions" style={link}>Search by Intention</a> (18 intentions, 1,531 verified links).
      </p>

      <Card style={{ borderColor: '#d4a496', background: 'linear-gradient(135deg, #2a1531 0%, #36203e 100%)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <div style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 1.2, color: '#d4a496', fontWeight: 600 }}>
            Illustrated Plate Archives
          </div>
          <div style={{ color: '#fcf4f3', fontSize: 18, fontWeight: 700, marginTop: 2 }}>
            {CANVA_PLANT_PLATES.length} Plants A–C · {CANVA_WORT_CARDS.length} Wortcunning Wednesday · {CANVA_STONE_PLATES.length} Alchemist Stones
          </div>
          <div style={{ ...muted, fontSize: 13, marginTop: 2 }}>
            Search our illustrated pages about herbs, plants, and stones, and enlarge any picture to take a closer look.
          </div>
        </div>
        <a
          href="/community/codex/plates"
          style={{
            display: 'inline-block',
            padding: '8px 16px',
            borderRadius: 'var(--radius)',
            background: '#8f5b52',
            color: '#fcf4f3',
            fontWeight: 600,
            fontSize: 14,
            textDecoration: 'none',
          }}
        >
          Open Plate Galleries →
        </a>
      </Card>

      {groups.map(g => (
        <section key={g}>
          <H2>{GROUP_LABELS[g]}</H2>
          <div style={grid}>
            {COLLECTIONS.filter(c => c.group === g && c.id !== 'guilds').map(c => {
              const tile = collectionTile(c.id)
              return (
                <a key={c.id} href={'/community/codex/' + c.id} style={{ textDecoration: 'none', color: 'inherit' }}>
                  <Card style={{ marginBottom: 0, height: '100%', display: 'flex', gap: 12, alignItems: 'center' }}>
                    {tile ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={tile.src}
                        alt=""
                        width={64}
                        height={64}
                        loading="lazy"
                        style={{ width: 64, height: 64, flex: '0 0 64px', borderRadius: 8, objectFit: 'cover', border: '1px solid #d4a49644' }}
                      />
                    ) : null}
                    <div>
                      <strong style={{ color: '#d4a496' }}>{c.name}</strong> <span style={muted}>({counts.get(c.id) ?? 0})</span>
                      <div style={{ ...muted, fontSize: 13 }}>{c.blurb}</div>
                    </div>
                  </Card>
                </a>
              )
            })}
            {g === 'work' && traditions ? (
              <a href="/community/resources/traditions-paths" style={{ textDecoration: 'none', color: 'inherit' }}>
                <Card style={{ marginBottom: 0, height: '100%', display: 'flex', gap: 12, alignItems: 'center' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/community/glossarium/traditions-paths.webp" alt="" width={64} height={64} loading="lazy" style={{ width: 64, height: 64, flex: '0 0 64px', borderRadius: 8, objectFit: 'cover', border: '1px solid #d4a49644' }} />
                  <div>
                    <strong style={{ color: '#d4a496' }}>{traditions.name}</strong> <span style={muted}>({traditions.count})</span>
                    <div style={{ ...muted, fontSize: 13 }}>Explore Your Path through gentle introductions to different spiritual traditions.</div>
                  </div>
                </Card>
              </a>
            ) : null}
          </div>
        </section>
      ))}

      <section style={{ marginTop: 34 }}>
        <H2>Explore the Compendium by Topic ({CANVA_CATEGORY_TILES.length})</H2>
        <p style={muted}>Choose a picture to explore that part of our collection.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))', gap: 10 }}>
          {CANVA_CATEGORY_TILES.map(t => (
            <div key={t.page} style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8, padding: 6, textAlign: 'center' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={t.src} alt={t.category} width={112} height={112} loading="lazy" style={{ display: 'block', width: '100%', height: 'auto', aspectRatio: '1 / 1', objectFit: 'cover', borderRadius: 6 }} />
              <div style={{ ...muted, fontSize: 11, marginTop: 5, lineHeight: 1.25 }}>{TILE_LABEL_OVERRIDES[t.slug] ?? t.category}</div>
            </div>
          ))}
        </div>
      </section>

      <p style={{ ...muted, marginTop: 28 }}>
        We gathered these pages from <a href={CODEX_URL} style={link} target="_blank" rel="noreferrer">The Purple Door Compendium website</a> on {new Date(SNAPSHOT.fetchedAt).toLocaleDateString('en-US', { timeZone: 'America/Detroit' })}. The guilds have their own <a href="/community/guilds" style={link}>section</a>.
      </p>
    </main>
  )
}
