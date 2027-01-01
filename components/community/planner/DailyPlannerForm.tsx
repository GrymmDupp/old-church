'use client'

import { useState } from 'react'

type Fields = { intention: string; notes: string; workings: string; gratitude: string }

export default function DailyPlannerForm({ date, initial, bosHref }: { date: string; initial: Fields; bosHref: string | null }) {
  const [fields, setFields] = useState<Fields>(initial)
  const [status, setStatus] = useState<string>('')
  const [savedHref, setSavedHref] = useState<string | null>(bosHref)
  const [busy, setBusy] = useState(false)

  const set = (key: keyof Fields) => (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setFields(prev => ({ ...prev, [key]: e.target.value }))
  }

  const save = async () => {
    setBusy(true)
    setStatus('Saving…')
    try {
      const res = await fetch('/api/community/planner/daily-page', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, ...fields }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setStatus(data.message || 'Could not save.')
        return
      }
      setSavedHref('/community/book-of-shadows?section=' + encodeURIComponent(data.sectionId || ''))
      setStatus('Saved to your Book of Shadows, in Daily Pages.')
    } catch {
      setStatus('We couldn’t save this right now. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const box: React.CSSProperties = {
    width: '100%',
    minHeight: 96,
    padding: '12px 14px',
    borderRadius: 10,
    border: '1px solid rgba(212, 164, 150, 0.45)',
    background: '#2a1531',
    color: '#fcf4f3',
    fontFamily: 'var(--font-body)',
    fontSize: 17,
    lineHeight: 1.45,
  }

  return (
    <section className="daily-planner-write" aria-labelledby="daily-write-title">
      <h2 id="daily-write-title">Write for this day</h2>
      <p>Your words stay private in your Book of Shadows.</p>
      {([
        ['intention', 'Intention'],
        ['notes', 'Notes'],
        ['workings', 'Workings'],
        ['gratitude', 'Gratitude'],
      ] as const).map(([key, label]) => (
        <label key={key} className="daily-planner-field">
          <span>{label}</span>
          <textarea value={fields[key]} onChange={set(key)} style={box} />
        </label>
      ))}
      <button type="button" className="daily-planner-save" onClick={() => void save()} disabled={busy}>
        Save to Book of Shadows
      </button>
      {status && <p role="status" className="daily-planner-status">{status}</p>}
      {savedHref && (
        <p>
          <a href={savedHref}>Open Daily Pages in your Book of Shadows</a>
        </p>
      )}
    </section>
  )
}
