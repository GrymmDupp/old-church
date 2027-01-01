import type { ExperienceMode } from '@/lib/community/bos'

// Inline SVG icons (emoji glyphs rendered blank on some devices until an emoji font loaded).
function QuickIcon({ name }: { name: string }) {
  const common = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: '#d4a496', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
  switch (name) {
    case 'candle':
      return <svg {...common}><path d="M12 2c1.6 1.8 2.2 3 1.2 4.4-.5.7-1.9.7-2.4 0C9.8 5 10.4 3.8 12 2z" fill="#d4a496" /><rect x="9" y="8" width="6" height="13" rx="1.5" /><path d="M7 21h10" /></svg>
    case 'moon':
      return <svg {...common}><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="#d4a496" stroke="none" /></svg>
    case 'star':
      return <svg {...common}><path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z" fill="#d4a496" stroke="none" /></svg>
    case 'book':
      return <svg {...common}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" /><path d="M4 5.5v16" /><path d="M8 7h8M8 10h8" /></svg>
    case 'spark':
      return <svg {...common}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /><path d="M11 8v6M8 11h6" /></svg>
    case 'flower':
      return <svg {...common}><circle cx="12" cy="12" r="2.2" fill="#d4a496" /><path d="M12 9.8C12 6 10.5 4 12 2c1.5 2 0 4 0 7.8zM14.2 12c3.8 0 5.8-1.5 7.8 0-2 1.5-4 0-7.8 0zM12 14.2c0 3.8 1.5 5.8 0 7.8-1.5-2 0-4 0-7.8zM9.8 12C6 12 4 13.5 2 12c2-1.5 4 0 7.8 0z" /></svg>
    default:
      return <svg {...common}><circle cx="12" cy="12" r="7" /></svg>
  }
}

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
    icon: 'candle',
    label: 'The Sanctuary',
    neutralLabel: 'Quiet Room',
    hint: 'A peaceful room you can decorate, with soothing sounds for a quiet rest',
  },
  {
    href: '/community/sky',
    icon: 'moon',
    label: 'Today’s Sky',
    neutralLabel: 'Today',
    hint: 'Moon phase, sun sign & Sabbat countdown',
  },
  {
    href: '/community/divination',
    icon: 'star',
    label: 'Daily Draw',
    neutralLabel: 'Daily Reflection',
    hint: 'Draw tarot cards or runes and notice the patterns in your readings',
  },
  {
    href: '/community/book-of-shadows',
    icon: 'book',
    label: 'Book of Shadows',
    neutralLabel: 'Journal',
    hint: 'Write your private reflections, even when you’re offline',
  },
  {
    href: '/community/intentions',
    icon: 'spark',
    label: 'Search by Intention',
    neutralLabel: 'Reference Index',
    hint: '18 intentions across 905 Compendium entries',
  },
  {
    href: '/community/foraging',
    icon: 'flower',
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
              <QuickIcon name={t.icon} />
              <span>{neutralInApp ? t.neutralLabel : t.label}</span>
            </span>
            {showHints && <span style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.4 }}>{t.hint}</span>}
          </a>
        ))}
      </div>
    </section>
  )
}
