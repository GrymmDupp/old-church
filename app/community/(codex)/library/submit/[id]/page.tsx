import { notFound } from 'next/navigation'
import { page, H1, H2, Card, muted, link } from '@/components/community/ui'
import SubmissionForm from '@/components/community/SubmissionForm'
import { getSubmissionDetail, listIssues } from '@/lib/data/ezine'
import { STAGE_LABEL, STAGE_PILL, PIECE_TYPE_LABEL } from '@/lib/ezine/shared'

export const dynamic = 'force-dynamic'

const when = (iso: string | null) => iso ? new Date(iso).toLocaleString('en-US', { timeZone: 'America/Detroit', dateStyle: 'medium', timeStyle: 'short' }) + ' ET' : ''

// One of the contributor's own pieces: status, versions, editor feedback visible to them, and editing / revisions.
export default async function PiecePage({ params, searchParams }: { params: { id: string }; searchParams: { submitted?: string; saved?: string } }) {
  const d = await getSubmissionDetail(params.id)
  if (!d) notFound()
  const s = d.submission
  if (!d.isOwner && !d.canReview) notFound()
  const issues = await listIssues()
  const feedback = d.notes.filter(n => n.visibility === 'contributor')
  const timeline = d.notes.filter(n => n.kind === 'stage_change')
  const editable = d.isOwner && ['draft', 'submitted', 'in_review'].includes(s.stage)

  return (
    <main style={page}>
      <p style={muted}><a href="/community/library/submit" style={link}>← My Submissions</a></p>
      {searchParams.submitted === '1' && <p role="status" style={{ color: '#9fd39f' }}>Thank you! We’ve received your piece, and our editors will take a look.</p>}
      {searchParams.saved === '1' && <p role="status" style={{ color: '#9fd39f' }}>We’ve saved your changes.</p>}
      <H1>{s.title}</H1>
      <p>
        <span className="ez-badge">{STAGE_PILL[s.stage]}</span>{' '}
        {s.revisionRequested && <span className="ez-badge" style={{ borderColor: '#f0c674', color: '#f0c674' }}>Editor requested changes</span>}
      </p>
      {d.canReview && !d.isOwner && <p style={muted}>Viewing as editor. Use the <a href="/admin/ezine" style={link}>editor dashboard</a> to review.</p>}
      <Card>
        <div style={muted}>{PIECE_TYPE_LABEL[s.type]} · {s.guild} · {issues.find(i => i.id === s.issueId)?.title ?? 'No issue'} · {s.wordCount} words · version {s.currentVersion}</div>
        <div style={muted}>Writer: {s.authorName ?? '—'}{s.penName ? ' (' + s.penName + ')' : ''}</div>
        <div style={muted}>File name: <code style={{ color: 'var(--accent)' }}>{s.driveName}</code></div>
        <div style={muted}>Stage: {STAGE_LABEL[s.stage]}{s.submittedAt ? ' · submitted ' + when(s.submittedAt) : ''}</div>
      </Card>

      {feedback.length > 0 && (
        <>
          <H2>Editor feedback</H2>
          {feedback.map(n => (
            <Card key={n.id} style={{ padding: 14 }}>
              {n.kind === 'revision_request' && <strong style={{ color: '#f0c674' }}>Revision requested · </strong>}
              <span>{n.body}</span>
              <div style={muted}>{n.authorName ?? 'Editor'} · {when(n.createdAt)}</div>
            </Card>
          ))}
        </>
      )}

      <H2>Files</H2>
      {d.files.length === 0 ? <p style={muted}>No files attached.</p> : (
        <ul>
          {d.files.map(f => (
            <li key={f.id}><a href={'/api/community/ezine/files/' + f.id} style={link}>{f.storedFilename}</a> <span style={muted}>· v{f.version} · {f.kind}{f.originalFilename ? ' · uploaded as ' + f.originalFilename : ''}</span></li>
          ))}
        </ul>
      )}

      {timeline.length > 0 && (
        <>
          <H2>Status timeline</H2>
          <ul style={muted}>
            {timeline.map(n => <li key={n.id}>{when(n.createdAt)} · {STAGE_PILL[(n.toStage ?? 'draft') as keyof typeof STAGE_PILL] ?? n.toStage}</li>)}
          </ul>
        </>
      )}

      {s.bodyText && !editable && (
        <>
          <H2>Your text</H2>
          <Card><div style={{ whiteSpace: 'pre-wrap' }}>{s.bodyText}</div></Card>
        </>
      )}

      {editable && (
        <>
          <H2>{s.stage === 'draft' ? 'Edit draft' : 'Edit or upload a revision'}</H2>
          {s.stage !== 'draft' && <p style={muted}>Uploading a new file saves another version of your piece. Your piece will stay at its current stage until an editor moves it forward.</p>}
          <SubmissionForm issues={issues} defaultIssue={s.issueId} existing={s} defaultName={s.authorName ?? ''} />
        </>
      )}
    </main>
  )
}
