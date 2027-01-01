import { page, H1, H2, Card, muted, link } from '@/components/community/ui'
import { START_HERE_GUIDE } from '@/lib/community/start-here'
import StartHereProgress from '@/components/community/StartHereProgress'
import { getMemberPreferences } from '@/lib/data/bos'
import { FIRST_WEEK_STEPS } from '@/lib/community/bos'
import { toggleFirstWeekAction } from '../bos-actions'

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

export default async function StartHerePage() {
  const g = START_HERE_GUIDE
  const prefs = await getMemberPreferences()
  const completed = FIRST_WEEK_STEPS.filter(step => prefs.firstWeekProgress[step.key]).length
  return (
    <main style={page}>
      <p style={muted}><a href="/community" style={link}>Community Home</a> / Start Here &amp; Ethics</p>
      <H1>{g.title}</H1>
      <p style={{ fontSize: 18, marginTop: 0 }}>{g.subtitle}</p>
      {g.audience ? <p style={muted}>For: {g.audience}.</p> : null}

      <section id="first-week" style={{ scrollMarginTop: 24, fontFamily: '"Newsreader", Georgia, serif' }}>
        <Card style={{ padding: 24, margin: '24px 0', background: '#2a1531', borderColor: 'rgba(212, 164, 150, .4)', color: '#fcf4f3' }}>
          <h2 style={{ margin: '0 0 12px', fontFamily: '"Almendra Display", Georgia, serif', color: '#d4a496', fontWeight: 400 }}>Your first week</h2>
          <p style={{ marginTop: 0, fontFamily: '"Newsreader", Georgia, serif' }}>
            {completed === FIRST_WEEK_STEPS.length
              ? 'You have completed all five steps. You can return to any of them whenever you like.'
              : 'You have completed ' + completed + ' of ' + FIRST_WEEK_STEPS.length + ' steps. Mark each step when you finish it, and take as much time as you need.'}
          </p>
          <ul style={{ listStyle: 'none', padding: 0, margin: '20px 0', display: 'grid', gap: 12 }}>
            {FIRST_WEEK_STEPS.map(step => {
              const done = !!prefs.firstWeekProgress[step.key]
              return (
                <li key={step.key} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '14px 0', borderTop: '1px solid rgba(212, 164, 150, .3)', fontFamily: '"Newsreader", Georgia, serif' }}>
                  <a href={step.key === 'start_here' && g.sections[0] ? '#' + g.sections[0].id : step.href} style={{ ...link, color: '#d4a496', display: 'flex', alignItems: 'center', minHeight: 48, flex: '1 1 220px', fontSize: 18, fontFamily: '"Newsreader", Georgia, serif' }}>
                    {step.label}
                  </a>
                  <form action={toggleFirstWeekAction}>
                    <input type="hidden" name="step" value={step.key} />
                    <button type="submit" aria-pressed={done} aria-label={(done ? 'Mark as unfinished: ' : 'Mark as finished: ') + step.label}
                      style={{ minHeight: 48, minWidth: 140, borderRadius: 12, padding: '10px 16px', border: '1px solid #d4a496', background: done ? '#d4a496' : 'transparent', color: done ? '#1e0c23' : '#fcf4f3', fontFamily: '"Newsreader", Georgia, serif', fontSize: 16, cursor: 'pointer' }}>
                      {done ? 'Finished ✓' : 'Mark as finished'}
                    </button>
                  </form>
                </li>
              )
            })}
          </ul>
          {completed < FIRST_WEEK_STEPS.length && (
            <form action={toggleFirstWeekAction}>
              <input type="hidden" name={prefs.firstWeekDismissed ? 'resume' : 'dismiss'} value="true" />
              <button type="submit" style={{ minHeight: 48, borderRadius: 12, padding: '10px 16px', border: '1px solid rgba(212, 164, 150, .5)', background: 'transparent', color: '#fcf4f3', fontFamily: '"Newsreader", Georgia, serif', fontSize: 16, cursor: 'pointer' }}>
                {prefs.firstWeekDismissed ? 'Continue with this checklist' : 'Skip for now and show my guilds'}
              </button>
            </form>
          )}
        </Card>
      </section>

      <StartHereProgress sectionIds={g.sections.map(s => s.id)} />

      <nav aria-label="Guide sections" style={{ marginBottom: 20 }}>
        <ol style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingLeft: 24, margin: 0 }}>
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
