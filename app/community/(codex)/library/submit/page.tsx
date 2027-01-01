import { page, H1, H2, Card, muted, link, btn } from '@/components/community/ui'
import SubmissionForm from '@/components/community/SubmissionForm'
import { getEzineActor, listIssues, defaultIssueId, listMySubmissions } from '@/lib/data/ezine'
import { STAGE_PILL, guildSigil } from '@/lib/ezine/shared'
import { dataSource } from '@/lib/data/source'

export const dynamic = 'force-dynamic'

const when = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('en-US', { timeZone: 'America/Detroit', dateStyle: 'medium' }) : ''

// eZine contributor desk: new submission + "My Submissions". Community members only (layout guard).
export default async function ContributorDesk({ searchParams }: { searchParams: { new?: string } }) {
  const actor = await getEzineActor()
  const demo = dataSource() === 'mock'
  if (actor.kind === 'signed_out' || actor.kind === 'denied' || (actor.kind === 'user' && actor.isAdmin)) {
    return (
      <main style={page}>
        <H1>eZine contributor desk</H1>
        <p>{actor.kind === 'signed_out' ? 'Please sign in with your community account to submit to the eZine.' : 'You’ll need a community member account to send us something for the eZine.'}</p>
        {actor.kind === 'user' && actor.isAdmin && <p><a href="/admin/ezine" style={link}>Open the eZine editor dashboard →</a></p>}
      </main>
    )
  }
  const [issues, mine] = await Promise.all([listIssues(), listMySubmissions()])
  const def = defaultIssueId(issues)
  const current = issues.find(i => i.id === def)
  const name = actor.kind === 'user' ? (actor.name ?? '') : 'Demo member'
  const showForm = searchParams.new === '1' || mine.length === 0

  return (
    <main style={page}>
      <p style={muted}><a href="/community/library" style={link}>eZine library</a></p>
      <H1>eZine contributor desk</H1>
      {demo && <p style={{ background: 'var(--raised, var(--surface))', border: '1px solid var(--line)', padding: '8px 12px', borderRadius: 'var(--radius)', fontSize: 14 }}>You’re viewing a preview with sample pieces, and any changes you make here won’t be kept.</p>}
      <p>Send pitches, articles, artwork, photos and puzzles to the Purple Door eZine. You can follow your piece here as our editors read and prepare it for publication.</p>
      {current && (
        <Card style={{ padding: 14 }}>
          <strong style={{ color: 'var(--accent)' }}>Now accepting: {current.title}</strong> <span style={muted}>· {current.monthsLabel}</span>
          {(current.softDeadline || current.hardDeadline) && <div style={muted}>Soft deadline {current.softDeadline ?? '—'} · Hard deadline {current.hardDeadline ?? '—'}</div>}
        </Card>
      )}
      {actor.kind === 'user' && actor.isEditor && <p><a href="/community/library/editor" style={link}>You are an eZine editor: open the editor board →</a></p>}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 10 }}>
        <H2>My Submissions</H2>
        {!showForm && <a href="/community/library/submit?new=1" style={{ ...btn, textDecoration: 'none' }}>+ New submission</a>}
      </div>
      {mine.length === 0 ? <p style={muted}>You haven’t started a piece yet. Whenever you’re ready, you can begin with the form on this page.</p> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {mine.map(s => (
            <a key={s.id} href={'/community/library/submit/' + s.id} className="card" style={{ display: 'flex', gap: 12, alignItems: 'center', textDecoration: 'none', color: 'var(--fg)', padding: 12, minWidth: 0, maxWidth: '100%' }}>
              {guildSigil(s.guild) ? <img src={guildSigil(s.guild)!} alt="" width={40} height={40} style={{ borderRadius: 8 }} /> : <span style={{ width: 40, textAlign: 'center' }}>✦</span>}
              <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                <strong style={{ color: 'var(--accent)' }}>{s.title}</strong>
                {s.revisionRequested && <span className="ez-badge" style={{ marginLeft: 8, borderColor: '#f0c674', color: '#f0c674' }}>Editor requested changes</span>}
                <div style={muted}>{s.guild} · {issues.find(i => i.id === s.issueId)?.title ?? 'No issue'} · {s.wordCount} words · updated {when(s.updatedAt)}</div>
                <div style={muted}><code style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{s.driveName}</code></div>
              </span>
              <span className="ez-badge">{STAGE_PILL[s.stage]}</span>
            </a>
          ))}
        </div>
      )}

      {showForm && (
        <>
          <H2>New submission</H2>
          <p style={muted}>If you’d like to share an idea before you start writing, choose “Pitch / Idea.” You can save a draft at any time, and the editors won’t see it until you submit it.</p>
          <SubmissionForm issues={issues} defaultIssue={def} defaultName={name} />
        </>
      )}

      <H2>Writers Guidelines</H2>
      <Card>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 15 }}>
          <thead><tr><th style={{ textAlign: 'left', color: 'var(--accent)' }}>Article type</th><th style={{ textAlign: 'left', color: 'var(--accent)' }}>Suggested words</th></tr></thead>
          <tbody>
            <tr><td>Quick Tips / News Briefs</td><td>300–600</td></tr>
            <tr><td>Department Articles (columns, short reviews, basic how-tos)</td><td>700–1,100</td></tr>
            <tr><td>Standard Feature Articles</td><td>1,200–1,800</td></tr>
            <tr><td>Long-Form Features</td><td>2,000–3,500+</td></tr>
          </tbody>
        </table>
        <ul style={{ ...muted, paddingLeft: 18 }}>
          <li>Pitch your topic and target word count before writing, so the editor can agree on length.</li>
          <li>Write in your own voice. Plagiarized work will not be published; AI is fine for research, but not for writing your article. Cite sources for excerpts.</li>
          <li>Single spaced. Include the title, date, writer and guild.</li>
          <li>Missing the hard deadline without clearing it with the editing team means the piece will not run in that issue.</li>
        </ul>
      </Card>
    </main>
  )
}
