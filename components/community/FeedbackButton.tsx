'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const CATEGORIES: { value: string; label: string }[] = [
  { value: 'bug', label: 'Bug' },
  { value: 'typo', label: 'Typo / correction' },
  { value: 'missing_entry', label: 'Missing Compendium entry' },
  { value: 'feedback', label: 'General feedback' },
]

// Unobtrusive "Report an issue / Feedback" link shown in the community footer on every /community page.
// Opens a small dialog that captures the current page path, the category and the member's message.
export default function FeedbackButton({ label = 'Report an issue / Feedback', className = 'fb-report-link', tabIndex, onOpen }: { label?: string; className?: string; tabIndex?: number; onOpen?: () => void } = {}) {
  const [open, setOpen] = useState(false)
  const [pageUrl, setPageUrl] = useState('')
  const [category, setCategory] = useState('bug')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<null | { demo: boolean }>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const firstFieldRef = useRef<HTMLSelectElement>(null)
  const openerRef = useRef<HTMLButtonElement>(null)

  function openDialog() {
    onOpen?.()
    setPageUrl(window.location.pathname + window.location.search)
    setError('')
    setDone(null)
    setOpen(true)
  }

  function close() {
    setOpen(false)
    setMessage('')
    setCategory('bug')
    setError('')
    setDone(null)
    openerRef.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    firstFieldRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    if (message.trim().length < 3) { setError('Please write a few words about the issue.'); return }
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/community/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pageUrl, category, message }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) setError(data.message || 'Sorry, your report could not be sent. Please try again.')
      else setDone({ demo: !!data.demo })
    } catch {
      setError('Sorry, your report could not be sent. Please check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button ref={openerRef} type="button" className={className} tabIndex={tabIndex} onClick={openDialog}>
        {label}
      </button>
      {open && typeof document !== 'undefined' && createPortal(
        <div className="fb-report-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close() }}>
          <div ref={dialogRef} className="fb-report-dialog" role="dialog" aria-modal="true" aria-labelledby="fb-report-title">
            <button type="button" className="fb-report-close" onClick={close} aria-label="Close">×</button>
            {done ? (
              <div className="fb-report-thanks" role="status">
                <h2 id="fb-report-title">Thank you!</h2>
                <p>Your report was sent to Gussy &amp; Grymm. We read every one.</p>
                {done.demo && <p className="fb-report-muted">Demo mode: saved in this demo session only.</p>}
                <button type="button" className="fb-report-submit" onClick={close}>Close</button>
              </div>
            ) : (
              <form onSubmit={submit}>
                <h2 id="fb-report-title">Report an issue / Feedback</h2>
                <p className="fb-report-muted">Spotted a bug, a typo, or a missing Compendium entry? Tell us and we’ll take a look.</p>
                <label htmlFor="fb-report-page">Page</label>
                <input id="fb-report-page" value={pageUrl} readOnly aria-readonly="true" className="fb-report-page" />
                <label htmlFor="fb-report-category">What kind of report?</label>
                <select ref={firstFieldRef} id="fb-report-category" value={category} onChange={e => setCategory(e.target.value)}>
                  {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
                <label htmlFor="fb-report-message">Your message</label>
                <textarea id="fb-report-message" rows={5} maxLength={4000} value={message} onChange={e => setMessage(e.target.value)}
                  placeholder="What happened, or what would you like to see?" required />
                {error && <p className="fb-report-error" role="alert">{error}</p>}
                <div className="fb-report-actions">
                  <button type="button" className="fb-report-cancel" onClick={close}>Cancel</button>
                  <button type="submit" className="fb-report-submit" disabled={busy}>{busy ? 'Sending…' : 'Send report'}</button>
                </div>
              </form>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
