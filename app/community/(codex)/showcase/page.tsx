import { page, H1, Card, muted, link } from '@/components/community/ui'
import { getViewer } from '@/lib/data/community'
import { listCommunityShowcase } from '@/lib/data/bos-sharing'
import ShowcaseClient from '@/components/community/ShowcaseClient'

export const dynamic = 'force-dynamic'

const GUILD_FILTERS = [
  { id: '', label: 'All Guilds' },
  { id: 'guild--herbalist', label: 'Herbalist' },
  { id: 'guild--artisan', label: 'Artisan' },
  { id: 'guild--musicians', label: 'Musicians' },
  { id: 'guild--alchemist', label: 'Alchemist' },
  { id: 'guild--lore', label: 'Lore' },
  { id: 'guild--divination', label: 'Divination' },
  { id: 'guild--astrology', label: 'Astrology' },
  { id: 'guild--forager', label: 'Forager' },
  { id: 'guild--healer', label: 'Healer' },
  { id: 'guild--ancestor', label: 'Ancestor' },
  { id: 'guild--animal', label: 'Animal' },
  { id: 'guild--eco', label: 'Eco' },
  { id: 'guild--elder', label: 'Elder' },
  { id: 'guild--oracle', label: 'Oracle' },
  { id: 'guild--warrior', label: 'Warrior' },
  { id: 'guild--witchling', label: 'Witchling' },
]

export default async function CommunityShowcasePage({
  searchParams,
}: {
  searchParams?: { guild?: string }
}) {
  const v = await getViewer()
  const isAdmin = v.kind === 'demo' || (v.kind === 'member' && v.role === 'admin')
  const activeGuild = searchParams?.guild ?? ''
  const items = await listCommunityShowcase({
    guildId: activeGuild || null,
    includeHiddenForAdmin: isAdmin,
  })

  return (
    <main style={page}>
      <H1>Community Showcase</H1>
      <p style={muted}>
        Enjoy the artwork, plant sketches, recordings, and study notes that your fellow members have chosen to share from their Books of Shadows. Only signed-in community members can view this gallery.
      </p>

      <Card style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 14 }}>
          Would you like to share something you’ve made? Everything you upload starts out private, and you can stop sharing a piece at any time.
        </span>
        <a href="/community/book-of-shadows" style={{ ...link, fontWeight: 600 }}>
          Share from Book of Shadows →
        </a>
      </Card>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 }}>
        {GUILD_FILTERS.map(g => {
          const active = activeGuild === g.id
          return (
            <a
              key={g.id || 'all'}
              href={g.id ? '/community/showcase?guild=' + encodeURIComponent(g.id) : '/community/showcase'}
              style={{
                padding: '5px 11px',
                borderRadius: 999,
                border: '1px solid ' + (active ? 'var(--accent)' : 'var(--line)'),
                background: active ? 'var(--raised)' : 'var(--surface)',
                color: active ? 'var(--accent)' : 'var(--fg)',
                fontSize: 13,
                textDecoration: 'none',
                fontWeight: active ? 600 : 400,
              }}
            >
              {g.label}
            </a>
          )
        })}
      </div>

      <ShowcaseClient initialItems={items} isAdmin={isAdmin} />
    </main>
  )
}
