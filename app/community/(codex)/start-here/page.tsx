import { page, H1, H2, Card, muted, link } from '@/components/community/ui'
import { START_HERE_GUIDE } from '@/lib/community/start-here'
import StartHereProgress from '@/components/community/StartHereProgress'

export const dynamic = 'force-dynamic'

function calloutStyle(type: string): React.CSSProperties {
  if (type === 'warning') {
    return { borderLeft: '4px solid var(--danger)', background: 'var(--raised)', padding: '10px 14px', borderRadius: 'var(--radius)', margin: '10px 0' }
  }
  if (type === 'care') {
    return { borderLeft: '4px solid var(--warn)', background: 'var(--raised)', padding: '10px 14px', borderRadius: 'var(--radius)', margin: '10px 0' }
  }
  return { borderLeft: '4px solid var(--accent)', background: 'var(--raised)', padding: '10px 14px', borderRadius: 'var(--radius)', margin: '10px 0' }
}

function calloutLabel(type: string): string {
  if (type === 'warning') return 'Safety warning'
  if (type === 'care') return 'Cultural care'
  return 'Note'
}

export default function StartHerePage() {
  const g = START_HERE_GUIDE
  return (
    <main style={page}>
      <p style={muted}><a href="/community" style={link}>Community Home</a> / Start Here &amp; Ethics</p>
      <p style={{ marginTop: 0 }}><a href="/community/welcome?revisit=1" style={link}>Revisit the welcome entrance →</a></p>
      <H1>{g.title}</H1>
      <p style={{ fontSize: 18, marginTop: 0 }}>{g.subtitle}</p>
      {g.audience ? <p style={muted}>For: {g.audience}.</p> : null}

      <StartHereProgress sectionIds={g.sections.map(s => s.id)} />

      <nav aria-label="Guide sections" style={{ marginBottom: 20 }}>
        <ol style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px', paddingLeft: 20, margin: 0 }}>
          {g.sections.map(s => (
            <li key={s.id}><a href={'#' + s.id} style={link}>{s.title}</a></li>
          ))}
        </ol>
      </nav>

      {g.sections.map(s => (
        <section key={s.id} id={s.id} style={{ scrollMarginTop: 24 }}>
          <Card>
            <div style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              Step {s.order} of {g.sections.length}
            </div>
            <H2>{s.title}</H2>
            {s.body.map((p, i) => <p key={i}>{p}</p>)}
            {s.callouts?.map((c, i) => (
              <div key={i} role={c.type === 'warning' ? 'alert' : 'note'} style={calloutStyle(c.type)}>
                <strong style={{ color: c.type === 'warning' ? 'var(--danger)' : c.type === 'care' ? 'var(--warn)' : 'var(--accent)' }}>
                  {calloutLabel(c.type)}:
                </strong>{' '}
                {c.text}
              </div>
            ))}
            {s.links?.length ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                {s.links.map((l, i) => {
                  const href = (l.app_href || l.href || '/community').replace('/community/correspondences', '/community/intentions')
                  return (
                    <a
                      key={i}
                      href={href}
                      style={{
                        display: 'inline-block',
                        padding: '6px 12px',
                        borderRadius: 'var(--radius)',
                        border: '1px solid var(--line)',
                        background: 'var(--raised)',
                        color: 'var(--accent)',
                        textDecoration: 'none',
                        fontSize: 14,
                      }}
                    >
                      {l.label} →
                    </a>
                  )
                })}
              </div>
            ) : null}
          </Card>
        </section>
      ))}
    </main>
  )
}
