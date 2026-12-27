import { loadBetaPulse } from '@/lib/data/beta-pulse'

// Compact Beta Pulse card for Grymm's Office (/admin).
// Hearth Copper & Rose Clay: #d4a496, #8f5b52, #1e0c23, #2a1531, Almendra Display.

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { timeZone: 'America/Detroit', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

const display = '"Almendra Display", "Cormorant Garamond", Georgia, serif'
const h3: React.CSSProperties = { margin: '0 0 6px', fontSize: 15, color: '#d4a496', fontFamily: display, fontWeight: 600 }
const muted: React.CSSProperties = { margin: 0, color: '#cbbdd0', fontSize: 13 }
const list: React.CSSProperties = { listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4, fontSize: 14 }
const row: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', gap: 10 }

function Count({ n }: { n: number }) {
  return <span style={{ color: '#d4a496', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{n}</span>
}

export default async function BetaPulseCard() {
  const p = await loadBetaPulse().catch(() => null)
  if (!p) return null
  const none = (text: string) => <p style={muted}>{text}</p>
  const pre = 'No tracking data yet. Interaction tracking starts once the beta tracking update is applied.'

  return (
    <section
      aria-labelledby="beta-pulse-title"
      style={{
        margin: '20px 0', padding: 18, borderRadius: 12,
        background: '#2a1531', border: '1px solid rgba(212, 164, 150, 0.35)', color: '#fcf4f3',
        fontFamily: display,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <h2 id="beta-pulse-title" style={{ margin: 0, color: '#d4a496', fontSize: 24 }}>Beta Pulse</h2>
        <a href="/admin/feedback" style={{ background: '#8f5b52', color: '#fcf4f3', padding: '6px 12px', borderRadius: 8, textDecoration: 'none', fontSize: 14, fontWeight: 600 }}>
          Review tester feedback →
        </a>
      </div>
      <p style={{ ...muted, margin: '4px 0 14px' }}>
        Last 7 days of privacy-safe, product-level signals from beta testers. Private Book of Shadows, journal, foraging and chat content is never recorded.
        {p.demo ? ' (Demo mode: interaction tracking is off.)' : ''}
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 16 }}>
        <div>
          <h3 style={h3}>Tester feedback</h3>
          <p style={{ margin: '0 0 6px', fontSize: 14 }}>
            <strong>{p.feedback.total7d}</strong> in the last 7 days · <strong>{p.feedback.open}</strong> open
          </p>
          {p.feedback.latest.length === 0 ? none('No tester feedback yet.') : (
            <ul style={list}>
              {p.feedback.latest.map(f => (
                <li key={f.id}>
                  <a href="/admin/feedback" style={{ color: '#fcf4f3', textDecoration: 'none' }}>
                    <span style={{ color: '#d4a496' }}>{f.category}</span> · {f.message}
                    <span style={{ ...muted, display: 'block' }}>{fmt(f.createdAt)} · {f.status}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 style={h3}>Top visited pages</h3>
          {!p.trackingReady ? none(pre) : p.topPages.length === 0 ? none('No page visits recorded yet.') : (
            <ul style={list}>
              {p.topPages.map(t => <li key={t.key} style={row}><span style={{ overflowWrap: 'anywhere' }}>{t.key}</span><Count n={t.count} /></li>)}
            </ul>
          )}
        </div>

        <div>
          <h3 style={h3}>Zero-result Compendium searches</h3>
          {!p.trackingReady ? none(pre) : p.emptySearches.length === 0 ? none('No empty searches recorded yet.') : (
            <ul style={list}>
              {p.emptySearches.map(t => <li key={t.key} style={row}><span style={{ overflowWrap: 'anywhere' }}>“{t.key}”</span><Count n={t.count} /></li>)}
            </ul>
          )}
        </div>

        <div>
          <h3 style={h3}>Recent errors{p.trackingReady && p.errorCount7d > 0 ? ' (' + p.errorCount7d + ')' : ''}</h3>
          {!p.trackingReady ? none(pre) : p.errors.length === 0 ? none('No client errors recorded.') : (
            <ul style={list}>
              {p.errors.map((e, i) => (
                <li key={i}>
                  <span style={{ overflowWrap: 'anywhere' }}>{e.label ?? 'Error'}</span>
                  <span style={{ ...muted, display: 'block' }}>{e.route} · {fmt(e.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
