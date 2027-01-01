'use client'
import { useMemo, useState } from 'react'
import type { EzineFile, EzineIssue, EzineNote, EzineSubmission } from '@/lib/data/ezine'
import { EDITOR_STAGES, EZINE_GUILDS, STAGE_LABEL, type EzineStage } from '@/lib/ezine/shared'

const when = (iso: string) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Detroit', dateStyle: 'medium', timeStyle: 'short' }) + ' ET'
const box: React.CSSProperties = { border: '1px solid var(--line)', borderRadius: 'var(--radius)', padding: 14, marginBottom: 12, background: 'var(--surface)' }
const small: React.CSSProperties = { fontSize: 13, color: 'var(--muted)' }
const ctl: React.CSSProperties = { padding: '6px 8px', border: '1px solid var(--line)', borderRadius: 'var(--radius)', background: 'var(--bg)', color: 'var(--fg)', fontFamily: 'inherit' }
const button: React.CSSProperties = { ...ctl, cursor: 'pointer', background: 'var(--btn-bg)', color: 'var(--btn-fg)', border: 'none' }

export default function EzineBoard({ initial, issues, files: initialFiles, notes: initialNotes, demo }: {
  initial: EzineSubmission[]; issues: EzineIssue[]; files: EzineFile[]; notes: EzineNote[]; demo: boolean
}) {
  const [subs, setSubs] = useState(initial)
  const [notes, setNotes] = useState(initialNotes)
  const files = initialFiles
  const [issue, setIssue] = useState('all')
  const [stage, setStage] = useState<'all' | EzineStage>('all')
  const [guild, setGuild] = useState('all')
  const [editor, setEditor] = useState('all')
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [exportStages, setExportStages] = useState<EzineStage[]>(['final_approved'])
  const [drafts, setDrafts] = useState<Record<string, { note: string; vis: 'internal' | 'contributor'; reason: string }>>({})
  const [msg, setMsg] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  const editors = useMemo(() => Array.from(new Set(subs.map(s => s.assignedEditorName).filter(Boolean))) as string[], [subs])
  const inIssue = subs.filter(s => issue === 'all' || (issue === 'none' ? !s.issueId : s.issueId === issue))
  const shown = inIssue.filter(s => (stage === 'all' || s.stage === stage) && (guild === 'all' || s.guild === guild)
    && (editor === 'all' || (editor === 'unclaimed' ? !s.assignedEditorName : s.assignedEditorName === editor)))
  const counts = (st: EzineStage) => inIssue.filter(s => s.stage === st).length
  const d = (id: string) => drafts[id] ?? { note: '', vis: 'internal' as const, reason: '' }
  const setD = (id: string, p: Partial<{ note: string; vis: 'internal' | 'contributor'; reason: string }>) => setDrafts(x => ({ ...x, [id]: { ...d(id), ...p } }))

  async function act(id: string, body: Record<string, unknown>, okText = 'Saved.') {
    setBusy(id)
    setMsg(m => ({ ...m, [id]: '' }))
    try {
      const res = await fetch('/api/ezine/review/' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) setMsg(m => ({ ...m, [id]: data.message || 'Could not save.' }))
      else {
        setSubs(list => list.map(s => s.id === id ? data.submission : s))
        setNotes(n => [...n.filter(x => x.submissionId !== id), ...(data.notes as EzineNote[])])
        setMsg(m => ({ ...m, [id]: okText }))
        if (body.note) setD(id, { note: '' })
      }
    } catch { setMsg(m => ({ ...m, [id]: 'Could not save.' })) }
    setBusy(null)
  }

  async function uploadEditorFile(id: string, f: File) {
    setBusy(id)
    const fd = new FormData()
    fd.set('file', f); fd.set('editorSide', 'true'); fd.set('kind', 'editor_revision')
    const res = await fetch('/api/community/ezine/submissions/' + encodeURIComponent(id) + '/files', { method: 'POST', body: fd })
    const data = await res.json().catch(() => ({}))
    setMsg(m => ({ ...m, [id]: res.ok && data.ok ? 'File attached. Reload to see it in the list.' : (data.message || 'Upload failed.') }))
    setBusy(null)
  }

  const picked = Object.keys(selected).filter(k => selected[k] && shown.some(s => s.id === k))
  const exportHref = '/api/ezine/export?issue=' + encodeURIComponent(issue === 'none' ? 'all' : issue)
    + '&stages=' + exportStages.join(',') + (picked.length ? '&ids=' + picked.join(',') : '')

  return (
    <div>
      <div style={{ ...box, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label>Issue<br />
          <select style={ctl} value={issue} onChange={e => setIssue(e.target.value)}>
            <option value="all">All issues</option>
            {issues.map(i => <option key={i.id} value={i.id}>{(i.monthsLabel ? i.monthsLabel + ' · ' : '') + i.title}</option>)}
            <option value="none">No issue set</option>
          </select>
        </label>
        <label>Stage<br />
          <select style={ctl} value={stage} onChange={e => setStage(e.target.value as 'all' | EzineStage)}>
            <option value="all">All stages ({inIssue.length})</option>
            {EDITOR_STAGES.map(s => <option key={s} value={s}>{STAGE_LABEL[s]} ({counts(s)})</option>)}
          </select>
        </label>
        <label>Guild<br />
          <select style={ctl} value={guild} onChange={e => setGuild(e.target.value)}>
            <option value="all">All guilds</option>
            {EZINE_GUILDS.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
        <label>Editor<br />
          <select style={ctl} value={editor} onChange={e => setEditor(e.target.value)}>
            <option value="all">Anyone</option>
            <option value="unclaimed">Unclaimed</option>
            {editors.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
        {EDITOR_STAGES.map(s => (
          <button key={s} type="button" onClick={() => setStage(stage === s ? 'all' : s)}
            style={{ ...ctl, cursor: 'pointer', borderColor: stage === s ? 'var(--accent)' : 'var(--line)', color: stage === s ? 'var(--accent)' : 'var(--fg)' }}>
            {STAGE_LABEL[s]} · {counts(s)}
          </button>
        ))}
      </div>

      <div style={{ ...box, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <strong style={{ color: 'var(--accent)' }}>.zip issue export</strong>
        {EDITOR_STAGES.map(s => (
          <label key={s} style={{ fontSize: 14 }}>
            <input type="checkbox" checked={exportStages.includes(s)} onChange={e => setExportStages(x => e.target.checked ? [...x, s] : x.filter(y => y !== s))} /> {STAGE_LABEL[s]}
          </label>
        ))}
        <a href={exportHref} style={{ ...button, textDecoration: 'none' }} download>
          Download .zip{picked.length ? ' (' + picked.length + ' selected)' : issue !== 'all' ? ' for this issue' : ''}
        </a>
        <span style={small}>Folders: Issue / Guild / Stage / auto-named piece, with pasted text as .txt, attachments under their Drive-style names, and manifest.csv. Tick pieces below to export only those.</span>
      </div>

      {shown.length === 0 && <p style={small}>No pieces match these filters.</p>}

      {shown.map(s => {
        const sf = files.filter(f => f.submissionId === s.id)
        const sn = notes.filter(n => n.submissionId === s.id)
        const isOpen = open === s.id
        return (
          <article key={s.id} style={box}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <input type="checkbox" aria-label={'Select ' + s.title} checked={!!selected[s.id]} onChange={e => setSelected(x => ({ ...x, [s.id]: e.target.checked }))} style={{ marginTop: 6 }} />
              <div style={{ flex: 1, minWidth: 220 }}>
                <strong style={{ color: 'var(--accent)' }}>{s.title}</strong>{' '}
                <span style={{ ...small, border: '1px solid var(--accent)', borderRadius: 999, padding: '1px 8px' }}>{STAGE_LABEL[s.stage]}</span>
                {s.revisionRequested && <span style={{ ...small, marginLeft: 6, color: '#f0c674' }}>· revision requested</span>}
                <div style={small}>{s.guild} · {s.authorName ?? '—'}{s.penName ? ' (' + s.penName + ')' : ''} · {issues.find(i => i.id === s.issueId)?.monthsLabel ?? 'No issue'} · {s.wordCount} words · v{s.currentVersion}</div>
                <div style={small}><code>{s.driveName}</code> · editor: {s.assignedEditorName ?? 'unclaimed'} · edits: {[s.edit1At && '1st', s.edit2At && '2nd', s.finalEditAt && 'Final'].filter(Boolean).join(', ') || 'none'}{s.readyForPublish ? ' · ready for publish' : ''}</div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {!s.assignedEditorName
                  ? <button type="button" style={button} disabled={busy === s.id} onClick={() => act(s.id, { claim: true }, 'Claimed.')}>Claim for review</button>
                  : <button type="button" style={ctl} disabled={busy === s.id} onClick={() => act(s.id, { claim: false }, 'Released.')}>Release claim</button>}
                <button type="button" style={ctl} onClick={() => setOpen(isOpen ? null : s.id)}>{isOpen ? 'Close' : 'Open'}</button>
              </div>
            </div>

            {isOpen && (
              <div style={{ marginTop: 12, borderTop: '1px solid var(--line)', paddingTop: 10 }}>
                {s.pitchSummary && <p><strong>Pitch:</strong> {s.pitchSummary}{s.targetWordCount ? ' (target ' + s.targetWordCount + ' words)' : ''}</p>}
                {s.bodyText && <div style={{ whiteSpace: 'pre-wrap', maxHeight: 320, overflow: 'auto', padding: 10, border: '1px solid var(--line)', borderRadius: 'var(--radius)' }}>{s.bodyText}</div>}
                <p style={small}>Contributor: {s.contributorEmail ?? '—'} · originality confirmed: {s.originalityConfirmed ? 'yes' : 'no'}{s.heldReason ? ' · held: ' + s.heldReason : ''}{s.archiveReason ? ' · archive reason: ' + s.archiveReason : ''}</p>

                <div><strong>Files</strong>{sf.length === 0 && <span style={small}> · none</span>}
                  <ul>{sf.map(f => <li key={f.id}><a href={'/api/community/ezine/files/' + f.id} style={{ color: 'var(--accent)' }}>{f.storedFilename}</a> <span style={small}>· v{f.version} · {f.kind}{f.originalFilename ? ' · ' + f.originalFilename : ''}</span></li>)}</ul>
                  <label style={small}>Attach edited version / layout file: <input type="file" disabled={demo && false} onChange={e => { const f = e.target.files?.[0]; if (f) uploadEditorFile(s.id, f) }} /></label>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginTop: 10 }}>
                  <label>Move to stage<br />
                    <select style={ctl} value={s.stage} disabled={busy === s.id} onChange={e => act(s.id, { stage: e.target.value, reason: d(s.id).reason }, 'Stage updated.')}>
                      {EDITOR_STAGES.map(st => <option key={st} value={st}>{STAGE_LABEL[st]}</option>)}
                    </select>
                  </label>
                  <label>Reason (hold / archive)<br /><input style={ctl} value={d(s.id).reason} onChange={e => setD(s.id, { reason: e.target.value })} /></label>
                  <label>Issue<br />
                    <select style={ctl} value={s.issueId ?? ''} disabled={busy === s.id} onChange={e => act(s.id, { issueId: e.target.value || null }, 'Issue updated.')}>
                      <option value="">No issue</option>
                      {issues.map(i => <option key={i.id} value={i.id}>{(i.monthsLabel ? i.monthsLabel + ' · ' : '') + i.title}</option>)}
                    </select>
                  </label>
                  <span>
                    <button type="button" style={ctl} disabled={busy === s.id} onClick={() => act(s.id, { signoff: 'edit1' }, '1st edit signed off.')}>1st Edit ✓</button>{' '}
                    <button type="button" style={ctl} disabled={busy === s.id} onClick={() => act(s.id, { signoff: 'edit2' }, '2nd edit signed off.')}>2nd Edit ✓</button>{' '}
                    <button type="button" style={ctl} disabled={busy === s.id} onClick={() => act(s.id, { signoff: 'final_edit' }, 'Final edit signed off.')}>Final Edit ✓</button>{' '}
                    <button type="button" style={ctl} disabled={busy === s.id} onClick={() => act(s.id, { readyForPublish: !s.readyForPublish }, 'Saved.')}>{s.readyForPublish ? 'Unmark ready' : 'Ready for publish'}</button>
                  </span>
                </div>

                <div style={{ marginTop: 10 }}>
                  <strong>Notes</strong>
                  <ul style={{ paddingLeft: 18 }}>
                    {sn.map(n => <li key={n.id} style={{ fontSize: 14 }}>{n.body} <span style={small}>· {n.authorName ?? ''} · {when(n.createdAt)} · {n.kind === 'stage_change' ? 'stage log' : n.visibility === 'contributor' ? 'visible to contributor' : 'internal'}</span></li>)}
                  </ul>
                  <textarea style={{ ...ctl, width: '100%', minHeight: 60, boxSizing: 'border-box' }} value={d(s.id).note} onChange={e => setD(s.id, { note: e.target.value })} placeholder="Editorial note" />
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                    <select style={ctl} value={d(s.id).vis} onChange={e => setD(s.id, { vis: e.target.value as 'internal' | 'contributor' })}>
                      <option value="internal">Internal</option>
                      <option value="contributor">Visible to contributor</option>
                    </select>
                    <button type="button" style={button} disabled={busy === s.id || !d(s.id).note.trim()} onClick={() => act(s.id, { note: d(s.id).note, noteVisibility: d(s.id).vis }, 'Note added.')}>Add note</button>
                    <button type="button" style={ctl} disabled={busy === s.id || !d(s.id).note.trim()} onClick={() => act(s.id, { note: d(s.id).note, revisionRequest: true }, 'Revision requested.')}>Request revision</button>
                  </div>
                </div>
              </div>
            )}
            {msg[s.id] && <div role="status" style={{ ...small, marginTop: 6 }}>{msg[s.id]}</div>}
          </article>
        )
      })}
    </div>
  )
}
