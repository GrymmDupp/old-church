'use client'
import { useMemo, useRef, useState } from 'react'
import {
  ACCEPT_ATTR, ARTICLE_TYPES, EZINE_GUILDS, PIECE_TYPES, PIECE_TYPE_LABEL, WORD_TIERS,
  countWords, detroitDate, driveName, tierStatus,
  type ArticleType, type PieceType,
} from '@/lib/ezine/shared'
import type { EzineIssue, EzineSubmission } from '@/lib/data/ezine'
import { btn, input, muted, link, card } from './ui'

const label: React.CSSProperties = { display: 'block', fontWeight: 600, margin: '14px 0 4px', color: 'var(--accent)' }

export default function SubmissionForm({ issues, defaultIssue, existing, defaultName }: {
  issues: EzineIssue[]; defaultIssue: string | null; existing?: EzineSubmission | null; defaultName: string
}) {
  const e = existing ?? null
  const editable = !e || ['draft', 'submitted', 'in_review'].includes(e.stage)
  const [type, setType] = useState<PieceType>(e?.type ?? 'article')
  const [articleType, setArticleType] = useState<ArticleType | ''>(e?.articleType ?? 'feature')
  const [guild, setGuild] = useState(e?.guild ?? '')
  const [issueId, setIssueId] = useState(e?.issueId ?? defaultIssue ?? '')
  const [title, setTitle] = useState(e?.title ?? '')
  const [authorName, setAuthorName] = useState(e?.authorName ?? defaultName)
  const [penName, setPenName] = useState(e?.penName ?? '')
  const [body, setBody] = useState(e?.bodyText ?? '')
  const [pitch, setPitch] = useState(e?.pitchSummary ?? '')
  const [target, setTarget] = useState(e?.targetWordCount ? String(e.targetWordCount) : '')
  const [original, setOriginal] = useState(e?.originalityConfirmed ?? false)
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
  const [savedId, setSavedId] = useState<string | null>(e?.id ?? null)
  const fileRef = useRef<HTMLInputElement>(null)

  const words = countWords(body)
  const tier = tierStatus(words, articleType || null)
  const autoName = useMemo(() => driveName(detroitDate(), authorName, penName, title), [authorName, penName, title])
  const isText = type === 'article' || type === 'pitch' || type === 'puzzle' || type === 'other'

  async function uploadFiles(id: string, revision: boolean) {
    for (const f of files) {
      const fd = new FormData()
      fd.set('file', f)
      if (revision) fd.set('revision', 'true')
      const res = await fetch('/api/community/ezine/submissions/' + encodeURIComponent(id) + '/files', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) throw new Error(f.name + ': ' + (data.message || 'upload failed'))
    }
  }

  async function save(submit: boolean) {
    setMsg(null)
    if (!title.trim()) return setMsg({ tone: 'err', text: 'Please give your piece a title.' })
    if (!guild) return setMsg({ tone: 'err', text: 'Please choose a guild or Special Features.' })
    if (submit && !original) return setMsg({ tone: 'err', text: 'Please tick the originality confirmation before submitting.' })
    if (submit && !body.trim() && files.length === 0 && !(e && e.wordCount > 0)) {
      // artwork can be file-only; text pieces need text or a file
      if (isText && type !== 'pitch') return setMsg({ tone: 'err', text: 'Please paste your text or attach a file before submitting.' })
    }
    setBusy(submit ? 'submit' : 'save')
    try {
      const res = await fetch('/api/community/ezine/submissions', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: savedId, type, articleType: articleType || null, guild, issueId: issueId || null, title, authorName, penName,
          bodyText: body, pitchSummary: pitch, targetWordCount: target, originalityConfirmed: original, submit,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) throw new Error(data.message || 'Could not save.')
      const id = data.submission.id as string
      setSavedId(id)
      if (files.length) await uploadFiles(id, !!e && e.stage !== 'draft')
      window.location.href = '/community/library/submit/' + encodeURIComponent(id) + (submit ? '?submitted=1' : '?saved=1')
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'We couldn’t save this right now. Please try again.' })
      setBusy(null)
    }
  }

  if (!editable) return <p style={muted}>This piece is past editing ({e?.stage}). Contact your editor if something needs to change.</p>

  return (
    <div style={card}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
        <div>
          <label style={label} htmlFor="ez-type">Type</label>
          <select id="ez-type" style={input} value={type} onChange={ev => setType(ev.target.value as PieceType)}>
            {PIECE_TYPES.map(t => <option key={t} value={t}>{PIECE_TYPE_LABEL[t]}</option>)}
          </select>
        </div>
        <div>
          <label style={label} htmlFor="ez-guild">Guild</label>
          <select id="ez-guild" style={input} value={guild} onChange={ev => setGuild(ev.target.value)} required>
            <option value="">Choose a guild…</option>
            {EZINE_GUILDS.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
        <div>
          <label style={label} htmlFor="ez-issue">Issue / season</label>
          <select id="ez-issue" style={input} value={issueId} onChange={ev => setIssueId(ev.target.value)}>
            <option value="">No issue yet</option>
            {issues.map(i => <option key={i.id} value={i.id}>{(i.monthsLabel ? i.monthsLabel + ' · ' : '') + i.title}</option>)}
          </select>
        </div>
        <div>
          <label style={label} htmlFor="ez-article-type">Article length</label>
          <select id="ez-article-type" style={input} value={articleType} onChange={ev => setArticleType(ev.target.value as ArticleType | '')}>
            <option value="">Not applicable (art, photo)</option>
            {ARTICLE_TYPES.map(t => <option key={t} value={t}>{WORD_TIERS[t].label} · {WORD_TIERS[t].range} words</option>)}
          </select>
        </div>
      </div>

      <label style={label} htmlFor="ez-title">Title</label>
      <input id="ez-title" style={input} value={title} maxLength={200} onChange={ev => setTitle(ev.target.value)} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
        <div>
          <label style={label} htmlFor="ez-author">Author name</label>
          <input id="ez-author" style={input} value={authorName} maxLength={120} onChange={ev => setAuthorName(ev.target.value)} />
        </div>
        <div>
          <label style={label} htmlFor="ez-pen">Pen name (optional)</label>
          <input id="ez-pen" style={input} value={penName} maxLength={120} onChange={ev => setPenName(ev.target.value)} />
        </div>
      </div>

      {type === 'pitch' && (
        <>
          <label style={label} htmlFor="ez-pitch">Pitch summary</label>
          <textarea id="ez-pitch" style={{ ...input, minHeight: 80 }} value={pitch} onChange={ev => setPitch(ev.target.value)} />
          <label style={label} htmlFor="ez-target">Target word count</label>
          <input id="ez-target" style={input} type="number" min={1} value={target} onChange={ev => setTarget(ev.target.value)} />
        </>
      )}

      <label style={label} htmlFor="ez-body">Your text (paste or type; single spaced)</label>
      <textarea id="ez-body" style={{ ...input, minHeight: 260, lineHeight: 1.5 }} value={body} onChange={ev => setBody(ev.target.value)}
        placeholder="Paste your article here, or attach a file below." />
      <div aria-live="polite" data-testid="ez-wordcount" style={{ marginTop: 6, fontSize: 14, color: tier.tone === 'ok' ? '#9fd39f' : tier.tone === 'warn' ? '#f0c674' : 'var(--muted)' }}>
        {tier.text}
        <span style={{ ...muted, marginLeft: 10 }}>
          Guides: {ARTICLE_TYPES.map(t => WORD_TIERS[t].range).join(' · ')} words
        </span>
      </div>

      <label style={label} htmlFor="ez-files">{e && e.stage !== 'draft' ? 'Upload a revision or more files' : 'Or attach files'} (Word, PDF, RTF, text, images, ZIP · up to 25 MB each)</label>
      <input id="ez-files" ref={fileRef} type="file" multiple accept={ACCEPT_ATTR} style={{ color: 'var(--fg)' }}
        onChange={ev => setFiles(Array.from(ev.target.files ?? []))} />
      {files.length > 0 && <div style={muted}>{files.length} file{files.length > 1 ? 's' : ''} ready to upload: {files.map(f => f.name).join(', ')}</div>}
      {(type === 'artwork' || type === 'photo') && <div style={muted}>Artwork: consult Gussy about margins, etc.</div>}

      <p style={{ ...muted, marginTop: 14 }}>
        We’ve chosen this name for your file: <code data-testid="ez-autoname" style={{ color: 'var(--accent)' }}>{autoName}</code>
      </p>

      <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', margin: '10px 0' }}>
        <input id="ez-original" type="checkbox" checked={original} onChange={ev => setOriginal(ev.target.checked)} style={{ marginTop: 5 }} />
        <span>I confirm this piece is my own original work, written in my own words (AI was not used to write it), and sources are cited for any excerpts.</span>
      </label>

      {msg && <p role="alert" style={{ color: msg.tone === 'err' ? '#f0a0a0' : '#9fd39f' }}>{msg.text}</p>}

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
        {(!e || e.stage === 'draft') && (
          <button type="button" style={{ ...btn, background: 'transparent', color: 'var(--accent)', border: '1px solid var(--accent)' }} disabled={!!busy} onClick={() => save(false)}>
            {busy === 'save' ? 'Saving…' : 'Save draft'}
          </button>
        )}
        <button type="button" style={btn} disabled={!!busy} onClick={() => save(true)}>
          {busy === 'submit' ? 'Sending…' : !e || e.stage === 'draft' ? 'Submit to 01_Submissions & Pitches' : 'Save changes'}
        </button>
        <a href="/community/library/submit" style={{ ...link, alignSelf: 'center' }}>Cancel</a>
      </div>
    </div>
  )
}
