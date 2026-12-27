import type { CSSProperties } from 'react'
import type { WortcunningFeature } from '@/lib/community/wortcunning-wednesday'

const ROSE = '#d4a496'
const COPPER = '#8f5b52'
const IVORY = '#fcf4f3'

const chip: CSSProperties = {
  display: 'inline-block',
  padding: '3px 10px',
  borderRadius: 999,
  border: '1px solid ' + ROSE + '88',
  background: 'var(--surface)',
  color: IVORY,
  fontSize: 13,
  textDecoration: 'none',
  lineHeight: 1.4,
  // Almendra Display hairlines read faint at chip sizes; a same-colour stroke fills them in.
  WebkitTextStroke: '0.3px currentColor',
}

const navLink: CSSProperties = {
  ...chip,
  background: COPPER,
  border: '1px solid ' + ROSE,
  color: IVORY,
  fontWeight: 600,
}

function SafetyBadge({ text }: { text: string }) {
  const strong = /toxic|do not ingest|never ingest|caution/i.test(text)
  return (
    <p
      data-wortcunning-safety
      style={{
        margin: '10px 0 0',
        display: 'inline-block',
        padding: '4px 10px',
        borderRadius: 8,
        fontSize: 13,
        lineHeight: 1.45,
        color: IVORY,
        background: strong ? '#7a2f3a' : COPPER,
        border: '1px solid ' + ROSE + '66',
      }}
    >
      {text}
    </p>
  )
}

function GuildLinks({ feature, currentGuild }: { feature: WortcunningFeature; currentGuild?: string }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }} aria-label="Guilds sharing this week's wort">
      {feature.guilds.map(g => (
        <a
          key={g.slug}
          href={g.href}
          data-wortcunning-guild={g.slug}
          aria-current={g.slug === currentGuild ? 'page' : undefined}
          style={{
            ...chip,
            background: g.slug === currentGuild ? COPPER : 'var(--surface)',
            color: IVORY,
          }}
        >
          {g.name}
        </a>
      ))}
    </div>
  )
}

export default function WortcunningWednesdaySpotlight({
  feature,
  variant = 'full',
  guildSlug,
  upcoming = [],
}: {
  feature: WortcunningFeature
  variant?: 'full' | 'compact'
  /** When rendered on a guild detail page, that guild's chip is highlighted. */
  guildSlug?: string
  /** Next few weeks in the rotation, for archive browsing on the plates page. */
  upcoming?: WortcunningFeature[]
}) {
  const compact = variant === 'compact'
  const platesHref = '/community/codex/plates?tab=worts'
  const heading =
    feature.offset === 0
      ? "This Week's Wortcunning Wednesday"
      : feature.offset === 1
        ? "Next Wednesday's Wortcunning Wednesday"
        : 'Wortcunning Wednesday · ' + feature.whenLabel

  return (
    <section
      data-wortcunning-spotlight={variant}
      data-wortcunning-slug={feature.slug}
      aria-label={heading + ': ' + feature.name}
      style={{
        border: '1px solid ' + ROSE,
        borderRadius: 'var(--radius)',
        background: 'linear-gradient(135deg, var(--raised), var(--surface))',
        padding: compact ? 14 : 18,
        margin: compact ? '0 0 18px' : '0 0 22px',
        boxShadow: '0 0 0 1px ' + COPPER + '33 inset',
      }}
    >
      <div style={{ display: 'flex', gap: compact ? 14 : 20, alignItems: compact ? 'center' : 'flex-start', flexWrap: 'wrap' }}>
        <a href={platesHref} style={{ flex: compact ? '0 0 150px' : '0 1 320px', maxWidth: compact ? 150 : 340, width: '100%' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={feature.src}
            alt={'Wortcunning Wednesday plate: ' + feature.name}
            width={800}
            height={600}
            style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 8, border: '1px solid ' + ROSE + '66' }}
          />
        </a>
        <div style={{ flex: '1 1 280px', minWidth: 0 }}>
          <div style={{ ...chip, background: COPPER, color: IVORY, border: '1px solid ' + ROSE, fontWeight: 700, letterSpacing: 0.3 }}>
            Wortcunning Wednesday
          </div>
          <h2 style={{ color: ROSE, fontSize: compact ? 20 : 26, margin: '8px 0 2px', lineHeight: 1.2 }}>{heading}</h2>
          <div style={{ color: IVORY, fontSize: compact ? 18 : 22, fontWeight: 600 }}>{feature.name}</div>
          <div style={{ color: IVORY, fontSize: 13.5, marginTop: 2 }}>
            {feature.whenLabel} · week of {feature.weekLabel} · a new wort every Wednesday
          </div>
          {feature.keywords.length ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {feature.keywords.map(k => (
                <span key={k} style={{ ...chip, fontSize: 12 }}>{k}</span>
              ))}
            </div>
          ) : null}
          {!compact ? <p style={{ margin: '10px 0 0', lineHeight: 1.55 }}>{feature.summary}</p> : (
            <p style={{ margin: '8px 0 0', lineHeight: 1.5, fontSize: 14 }}>{feature.summary}</p>
          )}
          {feature.safety ? <SafetyBadge text={feature.safety} /> : null}
          <div style={{ marginTop: 10, fontSize: 13.5, color: ROSE, fontWeight: 700 }}>Shared across the guilds</div>
          <GuildLinks feature={feature} currentGuild={guildSlug} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 12, fontSize: 14 }}>
            {feature.compendiumHref ? (
              <a href={feature.compendiumHref} style={{ color: ROSE, fontWeight: 600 }}>Open the Compendium entry →</a>
            ) : null}
            <a href={platesHref + '#wortcunning-archive'} style={{ color: ROSE, fontWeight: 600 }}>
              Explore all 30 Wortcunning Wednesday plates →
            </a>
          </div>
        </div>
      </div>

      {!compact ? (
        <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid ' + ROSE + '44' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <a href={'/community/codex/plates?tab=worts&ww=' + (feature.offset - 1)} style={navLink} rel="nofollow">← Previous week</a>
            {feature.offset !== 0 ? (
              <a href={platesHref} style={navLink}>This week</a>
            ) : null}
            <a href={'/community/codex/plates?tab=worts&ww=' + (feature.offset + 1)} style={navLink} rel="nofollow">Next Wednesday →</a>
          </div>
          {upcoming.length ? (
            <div style={{ marginTop: 10 }}>
              <div style={{ fontSize: 13.5, color: ROSE, fontWeight: 700, marginBottom: 6 }}>Coming up in the rotation</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {upcoming.map(u => (
                  <a
                    key={u.offset}
                    href={'/community/codex/plates?tab=worts&ww=' + u.offset}
                    data-wortcunning-upcoming={u.slug}
                    style={{ ...chip, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u.src} alt="" width={36} height={27} loading="lazy" style={{ width: 36, height: 27, objectFit: 'cover', borderRadius: 4 }} />
                    <span>{u.whenLabel}: {u.name}</span>
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
