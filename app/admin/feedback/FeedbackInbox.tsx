'use client'
import { useMemo, useState } from 'react'
import type { FeedbackItem, FeedbackStatus } from '@/lib/data/feedback'

const CATEGORY_LABEL: Record<string, string> = {
  bug: 'Bug',
  typo: 'Typo / correction',
  missing_entry: 'Missing Compendium entry',
  feedback: 'General feedback',
}
const STATUSES: FeedbackStatus[] = ['open', 'reviewed', 'resolved']
const STATUS_LABEL: Record<FeedbackStatus, string> = { open: 'Open', reviewed: 'Reviewed', resolved: 'Resolved' }

const when = (iso: string) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Detroit', dateStyle: 'medium', timeStyle: 'short' }) + ' ET'

export default function FeedbackInbox({ initial }: { initial: FeedbackItem[] }) {
  const [items, setItems] = useState(initial)
  const [status, setStatus] = useState<'all' | FeedbackStatus>('open')
  const [category, setCategory] = useState('all')
  const [notes, setNotes] = useState<Record<string, string>>(() => Object.fromEntries(initial.map(i => [i.id, i.adminNotes ?? ''])))
  const [saving, setSaving] = useState<string | null>(null)
  const [msg, setMsg] = useState<Record<string, string>>({})

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: items.length, open: 0, reviewed: 0, resolved: 0 }
    for (const i of items) c[i.status]++
    return c
  }, [items])

  const shown = items.filter(i => (status === 'all' || i.status === status) && (category === 'all' || i.category === category))

  async function patch(id: string, body: { status?: FeedbackStatus; adminNotes?: string }) {
    setSaving(id)
    setMsg(m => ({ ...m, [id]: '' }))
    try {
      const res = await fetch('/api/admin/feedback/' + encodeURIComponent(id), {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) setMsg(m => ({ ...m, [id]: data.message || 'Could not save.' }))
      else {
        setItems(list => list.map(i => (i.id === id ? data.item : i)))
        setMsg(m => ({ ...m, [id]: 'Saved.' }))
      }
    } catch {
      setMsg(m => ({ ...m, [id]: 'Could not save. Check your connection.' }))
    } finally {
      setSaving(null)
    }
  }

  const chip = (active: boolean): React.CSSProperties => ({
    background: active ? 'var(--accent)' : 'var(--surface)', color: active ? 'var(--btn-fg)' : 'var(--fg)',
    border: '1px solid ' + (active ? 'var(--accent)' : 'var(--line)'), borderRadius: 999, padding: '4px 12px', cursor: 'pointer', font: 'inherit', fontSize: 14,
  })

  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', margin: '12px 0' }} role="group" aria-label="Filter by status">
        {(['open', 'reviewed', 'resolved', 'all'] as const).map(s => (
          <button key={s} type="button" style={chip(status === s)} aria-pressed={status === s} onClick={() => setStatus(s)}>
            {s === 'all' ? 'All' : STATUS_LABEL[s]} ({counts[s]})
          </button>
        ))}
        <label htmlFor="fb-cat-filter" style={{ marginLeft: 'auto', fontSize: 14, color: 'var(--muted)' }}>Category</label>
        <select id="fb-cat-filter" value={category} onChange={e => setCategory(e.target.value)}>
          <option value="all">All categories</option>
          {Object.entries(CATEGORY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>

      {shown.length === 0 ? (
        <p style={{ color: 'var(--muted)' }}>{items.length === 0 ? 'No community reports yet.' : 'No reports match these filters.'}</p>
      ) : shown.map(i => (
        <article key={i.id} className="card" style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', fontSize: 14 }}>
            <span style={{ border: '1px solid var(--accent)', color: 'var(--accent)', borderRadius: 999, padding: '1px 10px', fontSize: 13 }}>{CATEGORY_LABEL[i.category] ?? i.category}</span>
            <a href={i.pageUrl} style={{ color: 'var(--accent)', overflowWrap: 'anywhere' }}>{i.pageUrl}</a>
            <span style={{ color: 'var(--muted)', marginLeft: 'auto' }}>{when(i.createdAt)}</span>
          </div>
          <p style={{ margin: '8px 0 4px', fontSize: 14, color: 'var(--muted)' }}>
            From {i.userName || 'Member'}{i.userEmail ? ' · ' + i.userEmail : ''}{i.userId ? '' : ' · account removed'}
          </p>
          <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', margin: '6px 0 12px' }}>{i.message}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }} role="group" aria-label="Status">
            <span style={{ fontSize: 14, color: 'var(--muted)' }}>Status:</span>
            {STATUSES.map(s => (
              <button key={s} type="button" style={chip(i.status === s)} aria-pressed={i.status === s} disabled={saving === i.id || i.status === s}
                onClick={() => patch(i.id, { status: s })}>{STATUS_LABEL[s]}</button>
            ))}
            {i.resolvedAt && <span style={{ fontSize: 13, color: 'var(--muted)' }}>Resolved {when(i.resolvedAt)}</span>}
          </div>
          <label htmlFor={'note-' + i.id} style={{ display: 'block', fontSize: 14, color: 'var(--muted)', marginTop: 10 }}>Owner note (private)</label>
          <textarea id={'note-' + i.id} rows={2} maxLength={4000} value={notes[i.id] ?? ''} onChange={e => setNotes(n => ({ ...n, [i.id]: e.target.value }))} style={{ width: '100%' }} />
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 6 }}>
            <button type="button" disabled={saving === i.id || (notes[i.id] ?? '') === (i.adminNotes ?? '')} onClick={() => patch(i.id, { adminNotes: notes[i.id] ?? '' })}
              style={{ background: 'var(--surface)', color: 'var(--fg)', border: '1px solid var(--line)', borderRadius: 'var(--radius)', padding: '4px 12px', cursor: 'pointer', font: 'inherit' }}>
              {saving === i.id ? 'Saving…' : 'Save note'}
            </button>
            {msg[i.id] && <span role="status" style={{ fontSize: 14, color: 'var(--muted)' }}>{msg[i.id]}</span>}
          </div>
        </article>
      ))}
    </>
  )
}
