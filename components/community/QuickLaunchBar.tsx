import type { ExperienceMode } from '@/lib/community/bos'

interface QuickTile {
  href: string
  icon: string
  label: string
  neutralLabel: string
  hint: string
}

const TILES: QuickTile[] = [
  {
    href: '/community/sanctuary',
    icon: '🕯',
    label: 'The Sanctuary',
    neutralLabel: 'Quiet Room',
    hint: 'Customizable calm room, synthesized soundscape & Sit a while',
  },
  {
    href: '/community/sky',
    icon: '☽',
    label: 'Today’s Sky',
    neutralLabel: 'Today',
    hint: 'Moon phase, sun sign & Sabbat countdown',
  },
  {
    href: '/community/divination',
    icon: '✦',
    label: 'Daily Draw',
    neutralLabel: 'Daily Reflection',
    hint: 'Tarot or Elder Futhark pull & gentle patterns',
  },
  {
    href: '/community/book-of-shadows',
    icon: '❖',
    label: 'Book of Shadows',
    neutralLabel: 'Journal',
    hint: 'Private entries, sections & offline drafts',
  },
  {
    href: '/community/intentions',
    icon: '✧',
    label: 'Search by Intention',
    neutralLabel: 'Reference Index',
    hint: '18 intentions across 905 Compendium entries',
  },
  {
    href: '/community/foraging',
    icon: '❀',
    label: 'Foraging Log',
    neutralLabel: 'Field Notes',
    hint: 'Private plant sightings & toxic warnings',
  },
]

export default function QuickLaunchBar({
  experienceMode,
  neutralInApp = false,
}: {
  experienceMode: ExperienceMode
  neutralInApp?: boolean
}) {
  const showHints = experienceMode === 'new_witch'
  return (
    <section aria-label="Quick launch" style={{ margin: '16px 0 22px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
        <strong style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--muted)' }}>
          Quick Launch
        </strong>
        {experienceMode === 'elder' && (
          <a href="/community/guilds" style={{ fontSize: 12, color: 'var(--accent)', textDecoration: 'none' }}>
            Guild Stewardship →
          </a>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
        {TILES.map(t => (
          <a
            key={t.href}
            href={t.href}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              padding: '12px 14px',
              borderRadius: 'var(--radius)',
              border: '1px solid var(--line)',
              background: 'var(--surface)',
              textDecoration: 'none',
              color: 'var(--fg)',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, color: 'var(--accent)', fontSize: 15 }}>
              <span aria-hidden="true">{t.icon}</span>
              <span>{neutralInApp ? t.neutralLabel : t.label}</span>
            </span>
            {showHints && <span style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.4 }}>{t.hint}</span>}
          </a>
        ))}
      </div>
    </section>
  )
}
