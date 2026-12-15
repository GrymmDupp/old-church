import { page, H1, H2, Card, muted, link } from '@/components/community/ui'
import { ISSUES, SERIES, issueLabel } from '@/lib/community/library'

export const dynamic = 'force-dynamic'

export default function Library() {
  return (
    <main style={page}>
      <H1>eZine library</H1>
      <p>The Purple Door eZine, “by Wytches for Wytches”: every published issue and its Alchemy theme. Issues are a paid publication, so only titles and themes are listed here. The issues themselves stay with the owner.</p>
      <p style={muted}>Guild writing waiting for approval is not shown. No issue is linked until the owner marks it shareable.</p>
      {SERIES.map(s => (
        <section key={s.id}>
          <H2>{s.label}</H2>
          <p style={muted}>{s.note}</p>
          {ISSUES.filter(i => i.series === s.id).map(i => (
            <Card key={i.driveName} style={{ marginBottom: 8, padding: 12 }}>
              <strong style={{ color: 'var(--accent)' }}>{i.theme}</strong> <span style={muted}>· {issueLabel(i)}</span>
              {i.topics ? <div style={muted}>In this issue: {i.topics.join(' · ')}</div> : null}
            </Card>
          ))}
        </section>
      ))}
      <p style={muted}>Looking for something to read now? Try the <a href="/community/learning" style={link}>learning shelf</a> or search the <a href="/community/resources" style={link}>resources</a>.</p>
    </main>
  )
}
