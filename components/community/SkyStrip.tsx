'use client'
import { useEffect, useState } from 'react'
import { getSkySnapshot, MOON_IMAGE, type SkySnapshot } from '@/lib/community/sky'

export default function SkyStrip({ initial }: { initial: SkySnapshot }) {
  const [sky, setSky] = useState<SkySnapshot>(initial)

  useEffect(() => {
    // Refresh at local midnight so the strip stays accurate if left open.
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || initial.timeZone
    setSky(getSkySnapshot(new Date(), tz))
    const now = new Date()
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 1, 0)
    const ms = Math.max(60000, nextMidnight.getTime() - now.getTime())
    const timer = setTimeout(() => setSky(getSkySnapshot(new Date(), tz)), ms)
    return () => clearTimeout(timer)
  }, [initial.timeZone])

  const sabbatText = sky.nextSabbat
    ? sky.nextSabbat.daysUntil === 0
      ? `${sky.nextSabbat.name} is today`
      : sky.nextSabbat.daysUntil === 1
        ? `${sky.nextSabbat.name} tomorrow`
        : `${sky.nextSabbat.name} in ${sky.nextSabbat.daysUntil} days`
    : 'Wheel of the Year'

  const tileStyle: React.CSSProperties = {
    display: 'block',
    textDecoration: 'none',
    color: 'inherit',
    background: 'var(--surface)',
    border: '1px solid var(--line)',
    borderRadius: 'var(--radius)',
    padding: '12px 14px',
  }

  return (
    <section aria-label="Today's Sky and Wheel of the Week" style={{ marginBottom: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
        <strong style={{ fontSize: 13, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--accent)' }}>
          Today’s Sky &amp; Wheel of the Week
        </strong>
        <a href="/community/sky" style={{ color: 'var(--accent)', fontSize: 13 }}>Full sky &amp; wheel →</a>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 10 }}>
        <a href={sky.moon.codexHref} style={tileStyle}>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>Tonight’s Moon</div>
          <div style={{ fontSize: 16, fontWeight: 600, marginTop: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={MOON_IMAGE[sky.moon.phase]}
              alt=""
              aria-hidden="true"
              width={26}
              height={26}
              style={{ width: 26, height: 26, objectFit: 'contain', borderRadius: '50%', flexShrink: 0 }}
            />
            <span>{sky.moon.phase}</span>
          </div>
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>{sky.moon.illuminationPct}% illuminated</div>
        </a>

        <a href={sky.sun.codexHref} style={tileStyle}>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>Sun Sign</div>
          <div style={{ fontSize: 16, fontWeight: 600, marginTop: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/planner-2027/planet-sun.png"
              alt=""
              aria-hidden="true"
              width={22}
              height={22}
              style={{ width: 22, height: 22, objectFit: 'contain', flexShrink: 0 }}
            />
            <span>Sun in {sky.sun.sign}</span>
          </div>
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>Tropical zodiac · {sky.sun.longitude.toFixed(1)}°</div>
        </a>

        <a href={sky.nextSabbat?.codexHref ?? '/community/wheel-of-the-year'} style={tileStyle}>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>Next Sabbat</div>
          <div style={{ fontSize: 16, fontWeight: 600, marginTop: 2 }}>{sabbatText}</div>
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>{sky.nextSabbat?.date ?? ''}</div>
        </a>

        <a href={'/community/guilds/' + (sky.wheel.guilds[0]?.id ?? '')} style={tileStyle}>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>Wheel of the Week</div>
          <div style={{ fontSize: 16, fontWeight: 600, marginTop: 2 }}>{sky.wheel.theme}</div>
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>{sky.wheel.guilds.map(g => g.name).join(', ')}</div>
        </a>
      </div>
    </section>
  )
}
