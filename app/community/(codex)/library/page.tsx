import { page, H1, H2, Card, muted, link } from '@/components/community/ui'
import { ISSUES, SERIES, issueLabel } from '@/lib/community/library'
import { ZINE_ISSUES } from '@/lib/community/purple-door'

export const dynamic = 'force-dynamic'

export default function Library() {
  return (
    <main style={page}>
      <H1>eZine library</H1>
      <p>The Purple Door eZine, “by Wytches for Wytches”: every published issue and its Alchemy theme. Issues are a paid publication, so only titles and themes are listed here. The issues themselves stay with the owner.</p>
      <p style={muted}>Guild writing waiting for approval is not shown.</p>

      <H2>Published issues with Drive copies</H2>
      <p style={muted}>{ZINE_ISSUES.length} dated issues from the Purple Door magazine and eZine, newest first. Each link opens the issue in Google Drive.
        {' '}{ZINE_ISSUES.filter(z => z.files.some(f => f.public === false) && !z.files.some(f => f.public)).length} of them are not shared publicly yet, so Drive may ask you to sign in or request access.</p>
      {ZINE_ISSUES.map(z => {
        return (
          <Card key={z.id} style={{ marginBottom: 8, padding: 12 }}>
            <strong style={{ color: 'var(--accent)' }}>{z.edition || z.title}</strong> <span style={muted}>· {z.title}</span>
            <div style={{ marginTop: 4 }}>
              {z.files.length === 0 ? <span style={muted}>No Drive copy listed.</span> : z.files.map((f, i) => (
                <span key={f.href}>{i ? ' · ' : ''}<a href={f.href} style={link} target="_blank" rel="noreferrer">Open {f.kind.toUpperCase()}</a>{f.public === false ? <span style={muted}> (not shared publicly yet)</span> : null}</span>
              ))}
            </div>
          </Card>
        )
      })}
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
